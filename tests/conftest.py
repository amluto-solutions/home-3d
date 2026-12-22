"""Fixtures for Home 3D tests."""

from __future__ import annotations

from collections.abc import Generator
from pathlib import Path
import sys
from unittest.mock import AsyncMock, patch

from homeassistant.core import HomeAssistant
import pytest

# the tools' own modules (pack_source, build_bundled, ...) are imported by their names
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "tools"))


@pytest.fixture(autouse=True)
def auto_enable_custom_integrations(enable_custom_integrations):
    """Enable loading custom integrations in all tests."""
    return


@pytest.fixture(autouse=True)
def no_pack_list(monkeypatch: pytest.MonkeyPatch) -> None:
    """There is no pack list v2 (#727), so a check asks only about its packs; tests/test_pack_list.py has one. And no
    commit is known from another test."""
    from custom_components.home_3d import pack_github, pack_index

    pack_github._ON_MAIN.clear()
    monkeypatch.setattr(pack_index, "DEFAULT_LIST_URL", None)


@pytest.fixture(autouse=True)
def mock_frontend(hass: HomeAssistant) -> Generator[dict[str, object]]:
    """Stand in for the frontend and panel_custom components (hass_frontend is not installed in tests)."""
    hass.config.components.update({"frontend", "panel_custom"})
    with (
        patch("homeassistant.components.frontend.add_extra_js_url") as add_js,
        patch("homeassistant.components.frontend.remove_extra_js_url") as remove_js,
        patch("homeassistant.components.frontend.async_remove_panel") as remove_panel,
        patch("homeassistant.components.panel_custom.async_register_panel", new_callable=AsyncMock) as register,
    ):
        yield {"add_js": add_js, "remove_js": remove_js, "remove_panel": remove_panel, "register": register}
