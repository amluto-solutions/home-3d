"""Own 3D models (#633): a GLB or glTF an admin uploads as the look of one of the household's own items. The file is
checked as data (nothing outside it is named, no compressed geometry, a triangle cap), kept under its content hash in
.storage (so Home Assistant's backups carry it), served to signed-in users only and deleted with the item."""

from __future__ import annotations

import base64
import json
from pathlib import Path
import struct

from homeassistant.core import HomeAssistant
import pytest

from custom_components.home_3d import models, packs
from custom_components.home_3d.models import MAX_MODEL_BYTES, MAX_TRIANGLES, ModelError, check_model
from tests.test_init import _setup


@pytest.fixture(autouse=True)
def own_models_dir(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    """Model files go to a folder of the test's own (the test config's .storage is shared by every test run)."""
    folder = tmp_path / "home_3d_models"
    monkeypatch.setattr("custom_components.home_3d.models.models_dir", lambda hass: folder)
    return folder


# one triangle: three float positions (36 bytes)
_POSITIONS = struct.pack("<9f", 0, 0, 0, 1, 0, 0, 0, 1, 0)


def _doc(**extra: object) -> dict:
    doc = {
        "asset": {"version": "2.0"},
        "scenes": [{"nodes": [0]}],
        "nodes": [{"name": "Door", "mesh": 0}],
        "meshes": [{"primitives": [{"attributes": {"POSITION": 0}}]}],
        "accessors": [
            {"bufferView": 0, "componentType": 5126, "count": 3, "type": "VEC3", "min": [0, 0, 0], "max": [1, 1, 0]}
        ],
        "bufferViews": [{"buffer": 0, "byteLength": 36}],
        "buffers": [{"byteLength": 36}],
    }
    doc.update(extra)
    return doc


def glb(doc: dict | None = None, binary: bytes = _POSITIONS) -> bytes:
    """A binary glTF of `doc` (padded as the format asks) with its binary chunk."""
    text = json.dumps(doc or _doc()).encode()
    text += b" " * (-len(text) % 4)
    binary += b"\0" * (-len(binary) % 4)
    length = 12 + 8 + len(text) + 8 + len(binary)
    return (
        struct.pack("<4sII", b"glTF", 2, length)
        + struct.pack("<II", len(text), 0x4E4F534A)
        + text
        + struct.pack("<II", len(binary), 0x004E4942)
        + binary
    )


def gltf_embedded() -> bytes:
    doc = _doc(
        buffers=[
            {"byteLength": 36, "uri": "data:application/octet-stream;base64," + base64.b64encode(_POSITIONS).decode()}
        ]
    )
    return json.dumps(doc).encode()


def test_a_glb_and_an_embedded_gltf_are_taken() -> None:
    assert check_model(glb()) == {"kind": "glb", "triangles": 1, "heavy": False}
    assert check_model(gltf_embedded())["kind"] == "gltf"


def test_a_mesh_used_by_several_nodes_counts_each_time() -> None:
    doc = _doc(nodes=[{"mesh": 0}, {"mesh": 0}, {"children": [0, 1]}])
    assert check_model(glb(doc))["triangles"] == 2


@pytest.mark.parametrize(
    ("data", "code"),
    [
        (b"not a model at all", "not_gltf"),
        (b"glTF" + struct.pack("<II", 1, 12), "not_gltf"),
        (glb()[:-4], "not_gltf"),
        # external buffers and pictures are never fetched
        (glb(_doc(buffers=[{"byteLength": 36, "uri": "door.bin"}])), "external"),
        (glb(_doc(buffers=[{"byteLength": 36, "uri": "https://example.com/door.bin"}])), "external"),
        (glb(_doc(images=[{"uri": "wood.png"}])), "external"),
        (glb(_doc(images=[{"uri": "data:text/html;base64,PGI+"}])), "external"),
        (json.dumps(_doc()).encode(), "external"),
        # compressed geometry needs a decoder this version does not load
        (glb(_doc(extensionsRequired=["KHR_draco_mesh_compression"])), "compressed"),
        (glb(_doc(extensionsRequired=["EXT_meshopt_compression"])), "compressed"),
        (glb(_doc(extensionsRequired=["EXT_something_new"])), "unsupported"),
        (glb(_doc(asset={"version": "1.0"})), "not_gltf"),
        (glb(_doc(meshes=[{"primitives": [{"attributes": {"POSITION": 0}, "mode": 1}]}])), "empty"),
    ],
)
def test_a_file_that_is_not_a_safe_model_is_refused(data: bytes, code: str) -> None:
    with pytest.raises(ModelError) as err:
        check_model(data)
    assert err.value.code == code


def test_too_many_triangles_or_bytes_are_refused() -> None:
    many = _doc()
    many["accessors"][0]["count"] = (MAX_TRIANGLES + 1) * 3
    with pytest.raises(ModelError) as err:
        check_model(glb(many))
    assert err.value.code == "too_many_triangles"
    heavy = _doc()
    heavy["accessors"][0]["count"] = 200_000 * 3
    assert check_model(glb(heavy))["heavy"] is True
    with pytest.raises(ModelError) as err:
        check_model(b"\0" * (MAX_MODEL_BYTES + 1))
    assert err.value.code == "too_large"


ITEM = {
    "id": "own_chair",
    "name": {"en": "Own chair"},
    "size": [0.5, 0.5, 0.9],
    "group": "seating",
    "parts": [
        {"shape": "box", "x": 0, "z": 0, "w": 1, "d": 1, "y": 0, "h": 1, "color": "body"},
        {
            "shape": "box",
            "x": 0,
            "z": 0.4,
            "w": 1,
            "d": 0.2,
            "y": 0,
            "h": 1,
            "color": "body",
            "node": "Door",
            "bind": {"slot": "door", "kind": "open", "hinge": "left", "piece": 1},
        },
    ],
    "slots": [{"id": "door", "kind": "contact"}],
}


def test_a_model_item_is_one_of_the_households_own_never_a_packs() -> None:
    item = {**ITEM, "model": {"file": "0" * 32 + ".glb", "up": "z", "turn": 90, "box": [50, 50, 90], "units": "cm"}}
    assert packs.verify_item(item, custom=True)["model"]["up"] == "z"
    with pytest.raises(packs.PackError) as err:
        packs.verify_item(item)
    assert err.value.code == "not_data"
    # a node needs a model, and a model's file is a stored one's name, nothing else
    with pytest.raises(packs.PackError):
        packs.verify_item(ITEM, custom=True)
    with pytest.raises(packs.PackError):
        packs.verify_item({**item, "model": {"file": "../secrets.yaml"}}, custom=True)
    with pytest.raises(packs.PackError):
        packs.verify_item({**item, "model": {"file": "0" * 32 + ".glb", "turn": 45}}, custom=True)


async def test_an_admin_uploads_a_model_everyone_signed_in_reads_it(
    hass: HomeAssistant, hass_client, hass_client_no_auth, hass_read_only_access_token
) -> None:
    await _setup(hass)
    admin = await hass_client()
    res = await admin.post("/api/home_3d/models", data=glb())
    assert res.status == 200, await res.text()
    stored = await res.json()
    assert stored["triangles"] == 1
    name = stored["file"]
    assert name.endswith(".glb")
    assert (models.models_dir(hass) / name).read_bytes() == glb()
    # the same file again is the same name
    assert (await (await admin.post("/api/home_3d/models", data=glb())).json())["file"] == name

    got = await admin.get(f"/api/home_3d/models/{name}")
    assert got.status == 200
    assert await got.read() == glb()
    assert got.headers["Content-Type"] == "model/gltf-binary"
    assert got.headers["X-Content-Type-Options"] == "nosniff"

    viewer = await hass_client(hass_read_only_access_token)
    assert (await viewer.get(f"/api/home_3d/models/{name}")).status == 200
    refused = await viewer.post("/api/home_3d/models", data=glb())
    assert refused.status == 403
    nobody = await hass_client_no_auth()
    assert (await nobody.get(f"/api/home_3d/models/{name}")).status == 401
    # nothing but a stored model's name is served
    assert (await admin.get("/api/home_3d/models/..%2Fhome_3d.building")).status in (400, 404)
    assert (await admin.get("/api/home_3d/models/" + "1" * 32 + ".glb")).status == 404


async def test_a_bad_upload_says_why(hass: HomeAssistant, hass_client) -> None:
    await _setup(hass)
    admin = await hass_client()
    res = await admin.post("/api/home_3d/models", data=glb(_doc(extensionsRequired=["KHR_draco_mesh_compression"])))
    assert res.status == 400
    assert (await res.json())["code"] == "compressed"
    assert not models.models_dir(hass).exists() or not any(models.models_dir(hass).iterdir())


async def test_the_model_goes_with_its_item(hass: HomeAssistant, hass_client, hass_ws_client) -> None:
    await _setup(hass)
    admin = await hass_client()
    name = (await (await admin.post("/api/home_3d/models", data=glb())).json())["file"]
    other = (await (await admin.post("/api/home_3d/models", data=gltf_embedded())).json())["file"]
    ws = await hass_ws_client(hass)
    item = {**ITEM, "model": {"file": name}}
    await ws.send_json_auto_id({"type": "home_3d/items/save", "item": item})
    result = await ws.receive_json()
    assert result["success"], result
    assert result["result"]["item"]["model"] == {"file": name}
    # an upload no item names yet stays a day (an item being made is not saved yet)
    files = {p.name for p in Path(models.models_dir(hass)).iterdir()}
    assert files == {name, other}
    # an item that changes to another model lets its old one go at once
    await ws.send_json_auto_id({"type": "home_3d/items/save", "item": {**item, "model": {"file": other}}})
    assert (await ws.receive_json())["success"]
    assert {p.name for p in Path(models.models_dir(hass)).iterdir()} == {other}

    await ws.send_json_auto_id({"type": "home_3d/items/remove", "item_id": "own_chair"})
    assert (await ws.receive_json())["success"]
    assert not (models.models_dir(hass) / other).exists()
