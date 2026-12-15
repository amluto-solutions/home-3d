"""Own 3D models (#633): a GLB or glTF file an admin uploads as the look of one of the household's own items.

A model is data only. The file is checked before it is kept: a binary glTF (.glb, version 2) with its JSON and binary
chunks inside the file, or a glTF JSON file whose buffers and pictures are all embedded as `data:` URIs. Nothing it
names may be fetched from elsewhere (no external buffers or images), compressed geometry (Draco, meshopt) and Basis
textures are refused with a clear reason, and so is a model with more triangles than a wall tablet can draw. The browser
makes a compressed or a large file into a plain one before it is uploaded (#651, frontend/src/models/convert), and a
second, light version of it for the Tablet quality: both are checked here like any file. The file is
kept under its content hash in `.storage/home_3d_models` (so Home Assistant's backups carry it) and served to signed-in
users only. A model no custom item and no plan uses any more is deleted with the item.
"""

from __future__ import annotations

import base64
import binascii
from collections.abc import Iterable
import hashlib
import json
import logging
import os
from pathlib import Path
import re
import struct
import threading
import time
from typing import Any

from aiohttp import web
from homeassistant.components.http import KEY_HASS_USER, HomeAssistantView
from homeassistant.core import HomeAssistant
from homeassistant.helpers.http import KEY_HASS
from homeassistant.helpers.storage import STORAGE_DIR

from .const import DOMAIN
from .packs import MODEL_FILE

_LOGGER = logging.getLogger(__name__)

# where the files are kept: under Home Assistant's .storage, so its backups include them
MODELS_DIR = f"{DOMAIN}_models"
# the largest file taken (bytes) and the most triangles a model may have (the frontend warns from 150 000 on)
MAX_MODEL_BYTES = 10 * 1024 * 1024
MAX_TRIANGLES = 500_000
WARN_TRIANGLES = 150_000
# the most all stored model files together may take (bytes): an upload past it is refused, so neither a restore (#653)
# nor many uploads fill the disk
MAX_STORE_BYTES = 512 * 1024 * 1024
# a model's file name: its content hash and its kind; the item names it (`model.file`, packs.py MODEL_FILE)
_MODEL_FILE = re.compile(MODEL_FILE)
# an upload nobody saved an item with is removed at the next start after this long
UPLOAD_GRACE_SECONDS = 24 * 3600

_GLB_MAGIC = b"glTF"
_CHUNK_JSON = 0x4E4F534A
_CHUNK_BIN = 0x004E4942
# extensions that pack the geometry or the pictures: decoding them needs code this version does not load
COMPRESSED = frozenset(
    {"KHR_draco_mesh_compression", "EXT_meshopt_compression", "KHR_meshopt_compression", "KHR_texture_basisu"}
)
# extensions a file may require that the frontend reads (or may ignore without drawing it wrong)
READ_REQUIRED = frozenset(
    {"KHR_mesh_quantization", "KHR_texture_transform", "KHR_materials_unlit", "KHR_materials_emissive_strength"}
)
_DATA_BUFFER = re.compile(r"^data:application/(?:octet-stream|gltf-buffer);base64,", re.IGNORECASE)
_DATA_IMAGE = re.compile(r"^data:image/(?:png|jpeg|webp);base64,", re.IGNORECASE)
# bytes of an accessor's values: by component type, and how many its type has
_COMPONENTS = {5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4}
_VALUES = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT2": 4, "MAT3": 9, "MAT4": 16}
# triangles per index of a primitive's draw mode (4 triangles, 5 strip, 6 fan); points and lines have none
_TRIANGLE_MODES = (4, 5, 6)


class ModelError(Exception):
    """A file that is not taken as a model; `code` says why (the frontend shows a text for it)."""

    def __init__(self, code: str, detail: str = "") -> None:
        """Keep the reason."""
        super().__init__(f"{code}: {detail}" if detail else code)
        self.code = code
        self.detail = detail


def _json_doc(text: bytes) -> dict[str, Any]:
    try:
        doc = json.loads(text.decode("utf-8"))
    except (UnicodeDecodeError, ValueError, RecursionError) as err:
        raise ModelError("not_gltf", "the glTF JSON does not read") from err
    if not isinstance(doc, dict):
        raise ModelError("not_gltf", "the glTF JSON is no object")
    return doc


def _list(doc: dict[str, Any], key: str) -> list[Any]:
    value = doc.get(key, [])
    if not isinstance(value, list):
        raise ModelError("not_gltf", f'"{key}" is no list')
    return value


def _count(value: Any) -> int:
    if isinstance(value, bool) or not isinstance(value, int) or value < 0:
        raise ModelError("not_gltf", "a count is no whole number")
    return value


def triangles(doc: dict[str, Any]) -> int:
    """How many triangles the model draws: every triangle primitive of every mesh, as often as nodes use the mesh."""
    accessors = _list(doc, "accessors")
    meshes = _list(doc, "meshes")
    per_mesh: list[int] = []
    for mesh in meshes:
        total = 0
        for prim in (mesh or {}).get("primitives", []) if isinstance(mesh, dict) else []:
            if not isinstance(prim, dict):
                continue
            mode = prim.get("mode", 4)
            if mode not in _TRIANGLE_MODES:
                continue
            index = prim.get("indices")
            if index is None:
                index = (prim.get("attributes") or {}).get("POSITION")
            if not isinstance(index, int) or not 0 <= index < len(accessors) or not isinstance(accessors[index], dict):
                raise ModelError("not_gltf", "a primitive names no accessor")
            n = _count(accessors[index].get("count", 0))
            total += n // 3 if mode == 4 else max(0, n - 2)
        per_mesh.append(total)
    used = [0] * len(meshes)
    for node in _list(doc, "nodes"):
        mesh = node.get("mesh") if isinstance(node, dict) else None
        if isinstance(mesh, int) and 0 <= mesh < len(meshes):
            used[mesh] += 1
    return sum(t * n for t, n in zip(per_mesh, used, strict=True))


def check_document(doc: dict[str, Any], binary: int | None) -> dict[str, Any]:
    """The checks on a model's JSON (`binary`: the size of a GLB's binary chunk, None for a .gltf); raises ModelError.
    Returns what the frontend shows: the triangle count and whether it is over the warning line."""
    asset = doc.get("asset")
    if not isinstance(asset, dict) or not str(asset.get("version", "")).startswith("2"):
        raise ModelError("not_gltf", "only glTF 2.0 is read")
    required = doc.get("extensionsRequired", [])
    if not isinstance(required, list):
        raise ModelError("not_gltf", '"extensionsRequired" is no list')
    packed = sorted(COMPRESSED & set(required))
    if packed:
        raise ModelError("compressed", ", ".join(packed))
    unknown = sorted(str(e) for e in required if e not in READ_REQUIRED)
    if unknown:
        raise ModelError("unsupported", ", ".join(unknown)[:200])
    for i, buffer in enumerate(_list(doc, "buffers")):
        if not isinstance(buffer, dict):
            raise ModelError("not_gltf", "a buffer is no object")
        uri = buffer.get("uri")
        if uri is None:
            # only a GLB's first buffer is its binary chunk
            if binary is None or i != 0 or _count(buffer.get("byteLength", 0)) > binary:
                raise ModelError("external", "a buffer is outside the file")
        elif not isinstance(uri, str) or not _DATA_BUFFER.match(uri):
            raise ModelError("external", "a buffer is outside the file")
    for image in _list(doc, "images"):
        if not isinstance(image, dict):
            raise ModelError("not_gltf", "an image is no object")
        uri = image.get("uri")
        if uri is not None and (not isinstance(uri, str) or not _DATA_IMAGE.match(uri)):
            raise ModelError("external", "a picture is outside the file")
        if uri is None and not isinstance(image.get("bufferView"), int):
            raise ModelError("not_gltf", "a picture has no data")
    count = triangles(doc)
    if count > MAX_TRIANGLES:
        raise ModelError("too_many_triangles", f"{count} triangles, at most {MAX_TRIANGLES}")
    if count == 0:
        raise ModelError("empty", "the model has no triangles")
    return {"triangles": count, "heavy": count > WARN_TRIANGLES}


def _buffer_sizes(doc: dict[str, Any], binary: int) -> list[int]:
    """The bytes each buffer has in the file; an embedded one must decode (a broken one would only fail in the
    browser)."""
    sizes = []
    for buffer in _list(doc, "buffers"):
        uri = buffer.get("uri")
        if uri is None:
            sizes.append(binary)
            continue
        try:
            sizes.append(len(base64.b64decode(uri[uri.index(",") + 1 :], validate=True)))
        except (binascii.Error, ValueError) as err:
            raise ModelError("not_gltf", "an embedded buffer does not decode") from err
    return sizes


def check_layout(doc: dict[str, Any], sizes: list[int]) -> None:
    """Every buffer view lies inside its buffer (`sizes`: their bytes) and every accessor inside its view (#651), so no
    file claims more data than it has; raises ModelError."""
    views = []
    for view in _list(doc, "bufferViews"):
        if not isinstance(view, dict):
            raise ModelError("not_gltf", "a buffer view is no object")
        buffer = view.get("buffer")
        length = _count(view.get("byteLength", 0))
        if isinstance(buffer, bool) or not isinstance(buffer, int) or not 0 <= buffer < len(sizes):
            raise ModelError("not_gltf", "a buffer view names no buffer")
        if _count(view.get("byteOffset", 0)) + length > sizes[buffer]:
            raise ModelError("not_gltf", "a buffer view lies outside its buffer")
        views.append((length, _count(view.get("byteStride", 0))))
    for image in _list(doc, "images"):
        at = image.get("bufferView")
        if image.get("uri") is None and not 0 <= at < len(views):
            raise ModelError("not_gltf", "a picture has no data")
    for accessor in _list(doc, "accessors"):
        if not isinstance(accessor, dict):
            raise ModelError("not_gltf", "an accessor is no object")
        count = _count(accessor.get("count", 0))
        if count > MAX_TRIANGLES * 3:
            raise ModelError("too_many_triangles", f"an accessor of {count}")
        at = accessor.get("bufferView")
        if at is None:
            continue
        if isinstance(at, bool) or not isinstance(at, int) or not 0 <= at < len(views):
            raise ModelError("not_gltf", "an accessor names no buffer view")
        component, kind = accessor.get("componentType"), accessor.get("type")
        size = _COMPONENTS.get(component, 0) if isinstance(component, int) else 0
        size *= _VALUES.get(kind, 0) if isinstance(kind, str) else 0
        if not size:
            raise ModelError("not_gltf", "an accessor has no type")
        length, stride = views[at]
        if count and _count(accessor.get("byteOffset", 0)) + (stride or size) * (count - 1) + size > length:
            raise ModelError("not_gltf", "an accessor lies outside its buffer view")


def check_model(data: bytes) -> dict[str, Any]:
    """A model file as uploaded: its kind ("glb" or "gltf") and triangle count; raises ModelError."""
    if len(data) > MAX_MODEL_BYTES:
        raise ModelError("too_large", f"{len(data)} bytes, at most {MAX_MODEL_BYTES}")
    if data[:4] == _GLB_MAGIC:
        if len(data) < 20:
            raise ModelError("not_gltf", "the file ends early")
        version, length = struct.unpack_from("<II", data, 4)
        if version != 2:
            raise ModelError("not_gltf", f"GLB version {version}; only 2 is read")
        if length != len(data):
            raise ModelError("not_gltf", "the GLB's length does not match the file")
        json_len, json_type = struct.unpack_from("<II", data, 12)
        if json_type != _CHUNK_JSON or 20 + json_len > length:
            raise ModelError("not_gltf", "the GLB has no JSON chunk")
        doc = _json_doc(data[20 : 20 + json_len])
        at = 20 + json_len
        binary: int | None = None
        if at + 8 <= length:
            bin_len, bin_type = struct.unpack_from("<II", data, at)
            if bin_type != _CHUNK_BIN or at + 8 + bin_len > length:
                raise ModelError("not_gltf", "the GLB's second chunk is no binary chunk")
            binary = bin_len
        result = check_document(doc, binary if binary is not None else 0)
        check_layout(doc, _buffer_sizes(doc, binary or 0))
        return {"kind": "glb", **result}
    text = data.lstrip(b"\xef\xbb\xbf \t\r\n")
    if not text.startswith(b"{"):
        raise ModelError("not_gltf", "neither a GLB nor glTF JSON")
    doc = _json_doc(text)
    result = check_document(doc, None)
    check_layout(doc, _buffer_sizes(doc, 0))
    return {"kind": "gltf", **result}


def models_dir(hass: HomeAssistant) -> Path:
    """The folder the model files are kept in."""
    return Path(hass.config.path(STORAGE_DIR, MODELS_DIR))


def model_files(item: Any) -> tuple[str, ...]:
    """The model files an item uses: its `model.file` and its light version's (#651); none without a model."""
    model = item.get("model") if isinstance(item, dict) else None
    if not isinstance(model, dict):
        return ()
    light = model.get("light")
    files = (model.get("file"), light.get("file") if isinstance(light, dict) else None)
    return tuple(f for f in files if isinstance(f, str) and _MODEL_FILE.match(f))


# uploads are written one at a time, so two at once cannot both take the last room (MAX_STORE_BYTES)
_WRITING = threading.Lock()


def _write(folder: Path, name: str, data: bytes) -> None:
    """Write a model file whole or not at all (in the executor); raises ModelError when the store is full."""
    with _WRITING:
        _write_locked(folder, name, data)


def _write_locked(folder: Path, name: str, data: bytes) -> None:
    folder.mkdir(parents=True, exist_ok=True)
    target = folder / name
    if target.is_file():
        # uploaded again: its grace starts anew (_prune), or a restore's file could go before its item is saved
        os.utime(target)
        return
    used = sum(path.stat().st_size for path in folder.iterdir() if path.is_file())
    if used + len(data) > MAX_STORE_BYTES:
        raise ModelError("store_full", f"the stored model files take {used} bytes, at most {MAX_STORE_BYTES}")
    tmp = folder / f".{name}.tmp"
    tmp.write_bytes(data)
    os.replace(tmp, target)


async def async_store_model(hass: HomeAssistant, data: bytes) -> dict[str, Any]:
    """Check a model and keep it under its content hash; what the item editor needs to name it. Raises ModelError."""
    found = await hass.async_add_executor_job(check_model, data)
    name = f"{hashlib.sha256(data).hexdigest()[:32]}.{found['kind']}"
    await hass.async_add_executor_job(_write, models_dir(hass), name, data)
    return {"file": name, "bytes": len(data), "triangles": found["triangles"], "heavy": found["heavy"]}


def _missing(folder: Path, files: Iterable[str]) -> list[str]:
    return sorted({f for f in files if not (folder / f).is_file()})


async def async_missing_models(hass: HomeAssistant, files: Iterable[str]) -> list[str]:
    """Which of these model files are not stored here (a restored item may name one its backup left out, #653)."""
    return await hass.async_add_executor_job(_missing, models_dir(hass), list(files))


def _prune(folder: Path, keep: set[str], grace: float, drop: set[str]) -> list[str]:
    """Remove the model files not in `keep` that are older than `grace` seconds or named in `drop` (in the executor);
    the names removed."""
    if not folder.is_dir():
        return []
    now = time.time()
    removed = []
    for path in folder.iterdir():
        if not path.is_file() or path.name in keep:
            continue
        if not _MODEL_FILE.match(path.name) and not path.name.endswith(".tmp"):
            continue
        if path.name not in drop and grace and now - path.stat().st_mtime < grace:
            continue
        path.unlink(missing_ok=True)
        removed.append(path.name)
    return removed


async def async_prune_models(
    hass: HomeAssistant, keep: Iterable[str], grace: float = UPLOAD_GRACE_SECONDS, drop: Iterable[str] = ()
) -> list[str]:
    """Delete the model files nothing uses (`keep`: the ones in use). `grace` keeps uploads younger than that (an item
    being made in the editor is not saved yet), except those in `drop` (the model of an item just removed or
    changed)."""
    removed = await hass.async_add_executor_job(_prune, models_dir(hass), set(keep), grace, set(drop))
    if removed:
        _LOGGER.debug("Removed %d model file(s) no item uses", len(removed))
    return removed


async def _read_limited(request: web.Request, limit: int) -> bytes | None:
    """The request's body, None when it is longer than `limit` (read no further than one byte past it)."""
    if request.content_length is not None and request.content_length > limit:
        return None
    chunks: list[bytes] = []
    size = 0
    async for chunk in request.content.iter_chunked(64 * 1024):
        size += len(chunk)
        if size > limit:
            return None
        chunks.append(chunk)
    return b"".join(chunks)


class ModelUploadView(HomeAssistantView):
    """POST a model file (the request body is the file): admins only. Answers the stored file's name."""

    url = "/api/home_3d/models"
    name = f"api:{DOMAIN}:models"
    requires_auth = True

    async def post(self, request: web.Request) -> web.Response:
        hass: HomeAssistant = request.app[KEY_HASS]
        user = request.get(KEY_HASS_USER)
        if user is None or not user.is_admin:
            return self.json_message("Only an admin uploads a model", 403, "unauthorized")
        data = await _read_limited(request, MAX_MODEL_BYTES)
        if data is None:
            return self.json_message(f"At most {MAX_MODEL_BYTES} bytes", 413, "too_large")
        try:
            stored = await async_store_model(hass, data)
        except ModelError as err:
            return self.json_message(err.detail or err.code, 413 if err.code == "store_full" else 400, err.code)
        return self.json(stored)


class ModelFileView(HomeAssistantView):
    """GET a stored model file, for signed-in users; kept by the browser (its name is its content)."""

    url = "/api/home_3d/models/{name}"
    name = f"api:{DOMAIN}:model"
    requires_auth = True

    async def get(self, request: web.Request, name: str) -> web.StreamResponse:
        if not _MODEL_FILE.match(name):
            raise web.HTTPNotFound
        hass: HomeAssistant = request.app[KEY_HASS]
        path = models_dir(hass) / name
        if not await hass.async_add_executor_job(path.is_file):
            raise web.HTTPNotFound
        kind = "model/gltf-binary" if name.endswith(".glb") else "model/gltf+json"
        return web.FileResponse(
            path,
            headers={
                "Content-Type": kind,
                "Cache-Control": "private, max-age=31536000, immutable",
                "X-Content-Type-Options": "nosniff",
                "Content-Disposition": "attachment",
            },
        )
