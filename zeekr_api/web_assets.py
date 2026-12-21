"""Bundled web assets served by the integration.

The dashboard cards and 3D viewers live in
``custom_components/zeekr_custom/www``.  Home Assistant only serves the
config-root ``www`` directory at ``/local`` by default, so the integration
registers its own bundled directory under a dedicated URL prefix instead of
requiring a duplicate copy under ``/config/www``.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any

WEB_ASSET_URL_PATH = "/zeekr_custom_static"
WWW_PATH = Path(__file__).resolve().parent.parent / "www"
_STATIC_REGISTERED_KEY = "zeekr_custom_static_registered"

_VIEWER_RELATIVE_PATHS = {
    "7x": "model/zeekr_7x/index.html",
    "001": "model/zeekr_001/index.html",
    "007": "model/zeekr_007/index.html",
    "7x26": "model/zeekr_7x26/index.html",
    "8x": "model/zeekr_8x/index.html",
    "009": "model/zeekr_009/index.html",
    "9x": "model/zeekr_9x/index.html",
    "00124": "model/zeekr_00124/index.html",
    "00125": "model/zeekr_00125/index.html",
    "00126": "model/zeekr_00126/index.html",
    "00725": "model/zeekr_00725/index.html",
    "00726": "model/zeekr_00726/index.html",
    "00925": "model/zeekr_00925/index.html",
    "00926": "model/zeekr_00926/index.html",
    "cc1e": "model/zeekr_cc1e/index.html",
    "007gt": "model/zeekr_cc1e/index.html",
}


def model_viewer_url(model_key: str) -> str:
    """Return the HA-relative URL of a bundled 3D viewer."""
    model_key = str(model_key).strip().lower()
    try:
        relative_path = _VIEWER_RELATIVE_PATHS[model_key]
    except KeyError as err:
        raise ValueError(f"Unknown model viewer: {model_key!r}") from err
    return f"{WEB_ASSET_URL_PATH}/{relative_path}"


async def async_register_static_assets(
    hass: Any, static_path_config_cls: Any = None
) -> None:
    """Serve the integration's bundled ``www`` directory once per HA instance.

    HA 2024.7+ exposes the async static-path API; older supported releases
    (hacs.json allows 2024.1+) only expose the synchronous
    ``register_static_path`` method.  Calling this helper for every config
    entry is safe: the registration flag lives in ``hass.data`` under a
    separate key (not under ``hass.data[DOMAIN]``, whose dict holds config
    entry state and gates service unload).
    """
    if hass.data.get(_STATIC_REGISTERED_KEY):
        return
    if not WWW_PATH.is_dir():
        raise FileNotFoundError(f"Bundled web directory not found: {WWW_PATH}")

    http = hass.http
    register_many = getattr(http, "async_register_static_paths", None)
    if register_many is not None:
        if static_path_config_cls is None:
            from homeassistant.components.http import StaticPathConfig

            static_path_config_cls = StaticPathConfig
        await register_many(
            [static_path_config_cls(WEB_ASSET_URL_PATH, str(WWW_PATH), False)]
        )
    else:
        http.register_static_path(WEB_ASSET_URL_PATH, str(WWW_PATH), False)
    hass.data[_STATIC_REGISTERED_KEY] = True
