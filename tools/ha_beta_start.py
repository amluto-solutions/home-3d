"""Install Home 3D in a real, empty Home Assistant and look whether it starts. Runs inside Home Assistant's own image.

Usage (see ha_beta.sh): python ha_beta_start.py <folder with custom_components> [--keep] [--broken=voice,pets]
It starts Home Assistant, makes a user with a random password, adds Home 3D the way a person does (the config flow),
asks for the plan and the page, loads the entry again and reads the log. --keep leaves it running; --broken spoils
the files of these parts first, and expects that they failed, only they, and that the house works.
"""

from __future__ import annotations

import asyncio
import json
from pathlib import Path
import secrets
import shutil
import sys
import time

import aiohttp

URL = "http://127.0.0.1:8123"
CONFIG = Path("/config")
# a file of each part (custom_components/home_3d/parts.py)
FILES = {"locate": "locate/engine.py", "pets": "pets.py", "agent": "agent/tools.py", "voice": "voice.py"}


async def main() -> int:
    source = Path(sys.argv[1]) / "custom_components" / "home_3d"
    broken = next((a.split("=", 1)[1].split(",") for a in sys.argv[2:] if a.startswith("--broken=")), [])
    shutil.copytree(source, CONFIG / "custom_components" / "home_3d", dirs_exist_ok=True)
    for part in broken:
        file = CONFIG / "custom_components" / "home_3d" / FILES[part]
        file.write_text("from homeassistant.core import gone_in_a_later_version\n")
    (CONFIG / "www").mkdir(exist_ok=True)
    (CONFIG / "configuration.yaml").write_text("default_config:\n")
    log = (CONFIG / "start.log").open("w")
    home = await asyncio.create_subprocess_exec(
        sys.executable, "-m", "homeassistant", "--config", str(CONFIG), stdout=log, stderr=log
    )
    try:
        await look(broken)
        print("Home 3D starts")
        if "--keep" in sys.argv:
            await home.wait()
        return 0
    except Exception as err:
        print(f"FAILED: {type(err).__name__}: {err}")
        lines = (CONFIG / "start.log").read_text(errors="replace").splitlines()
        print("\n".join([line for line in lines if "home_3d" in line][-60:] or lines[-60:]))
        return 1
    finally:
        if home.returncode is None:
            home.terminate()


async def look(broken: list[str]) -> None:
    async with aiohttp.ClientSession() as web:
        end = time.monotonic() + 240
        while True:
            try:
                async with web.get(f"{URL}/api/onboarding") as answer:
                    if answer.status == 200:
                        break
            except aiohttp.ClientError:
                pass
            if time.monotonic() > end:
                raise TimeoutError("Home Assistant did not start")
            await asyncio.sleep(1)

        async def post(path: str, *, form: dict | None = None, body: dict | None = None) -> dict:
            async with web.post(f"{URL}{path}", data=form, json=body) as answer:
                if answer.status >= 400:
                    raise RuntimeError(f"{path} answered {answer.status}: {(await answer.text())[:300]}")
                return await answer.json()

        client = {"client_id": f"{URL}/"}
        user = {"name": "Test", "username": "test", "password": secrets.token_urlsafe(16), "language": "en"}
        code = (await post("/api/onboarding/users", body={**client, **user}))["auth_code"]
        token = (await post("/auth/token", form={**client, "grant_type": "authorization_code", "code": code}))
        if "--keep" in sys.argv:
            # /local/signin.html signs a browser in to this throw-away home
            signed = json.dumps(json.dumps({**token, "clientId": f"{URL}/"}))
            (CONFIG / "www" / "signin.html").write_text(
                f"<script>const t=JSON.parse({signed});t.hassUrl=location.origin;t.clientId=location.origin+'/';"
                "t.expires=Date.now()+1.7e6;localStorage.hassTokens=JSON.stringify(t);location='/home_3d'</script>"
            )
        web.headers["Authorization"] = f"Bearer {token['access_token']}"
        flow = await post("/api/config/config_entries/flow", body={"handler": "home_3d"})
        done = await post(f"/api/config/config_entries/flow/{flow['flow_id']}", body={})
        assert done["type"] == "create_entry", done

        async with web.ws_connect(f"{URL}/api/websocket", max_msg_size=0) as ws:
            await ws.receive_json()
            await ws.send_json({"type": "auth", "access_token": token["access_token"]})
            assert (await ws.receive_json())["type"] == "auth_ok"
            number = 0

            async def ask(kind: str, **more: object) -> dict:
                nonlocal number
                number += 1
                await ws.send_json({"id": number, "type": kind, **more})
                while (answer := await ws.receive_json()).get("id") != number or answer["type"] != "result":
                    pass
                assert answer["success"], (kind, answer)
                return answer["result"]

            entry = done["result"]["entry_id"]
            for again in (False, True):
                if again:
                    await post(f"/api/config/config_entries/entry/{entry}/reload")
                entries = await ask("config_entries/get", domain="home_3d")
                assert [e["state"] for e in entries] == ["loaded"], entries
                plan = await ask("home_3d/building/get")
                print(f"Home Assistant {(await ask('get_config'))['version']}, Home 3D {plan['version']}: loaded")
                assert "home_3d" in await ask("get_panels"), "no page in the sidebar"
                issues = {
                    i["issue_id"] for i in (await ask("repairs/list_issues"))["issues"] if i["domain"] == "home_3d"
                }
                assert issues == {f"part_{part}" for part in broken}, f"on the Repairs page: {sorted(issues)}"
        async with web.get(f"{URL}/api/home_3d/files/home-3d.js") as answer:
            assert answer.status == 200, "the page is not served"
    text = (CONFIG / "start.log").read_text(errors="replace")
    # Home Assistant always warns that a custom integration is not tested by it
    bad = [
        line for line in text.splitlines()
        if "home_3d" in line and ("ERROR" in line or "WARNING" in line) and "has not been tested" not in line
    ]
    assert broken or not bad, "in the log:\n" + "\n".join(bad)


sys.exit(asyncio.run(main()))
