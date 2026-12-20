"""Services for the Zeekr integration.

``zeekr_custom.reload_model`` signals every zeekr-3d-card to hard-reload its
iframe (bypassing HTTP cache).  Use this after replacing a GLB / index.html
under ``/config/custom_components/zeekr_custom/www/zeekr_<model>/model/`` so the dashboard picks the new
files without a full browser reload.
"""

from __future__ import annotations

import logging

import voluptuous as vol

from homeassistant.core import (
    HomeAssistant,
    ServiceCall,
    ServiceResponse,
    SupportsResponse,
)

from .const import DOMAIN

_LOGGER = logging.getLogger(__name__)

SERVICE_RELOAD_MODEL = "reload_model"

ATTR_CACHE_BUST = "cache_bust"

# Event type on the HA bus that zeekr-3d-card subscribes to via
# `hass.connection.subscribeEvents(...)`.  Must match the string used in
# www/zeekr_7x/zeekr-3d-card.js and www/zeekr_001/zeekr-3d-card.js.
EVENT_MODEL_RELOAD = f"{DOMAIN}_model_reload"

# Monotonic counter handed to the frontend cards.  Cards listen for this
# event and re-set their iframe src with a new cache-busting timestamp.
# Incremented per call so repeated calls always produce a different value.
# Kept in a dict so the nested service handler can mutate it without needing
# ``nonlocal`` (which does not work for module-level names).
_cache_bust = {"counter": 0}

SERVICE_SCHEMA = vol.Schema(
    {
        vol.Optional(ATTR_CACHE_BUST): vol.Coerce(int),
    }
)


async def async_setup_services(hass: HomeAssistant) -> None:
    """Register the zeekr_custom services (idempotent)."""
    if hass.services.has_service(DOMAIN, SERVICE_RELOAD_MODEL):
        return

    async def async_reload_model(call: ServiceCall) -> ServiceResponse:
        """Broadcast a model-reload request to all zeekr-3d-cards."""
        _cache_bust["counter"] += 1
        cache_bust = call.data.get(ATTR_CACHE_BUST, _cache_bust["counter"])

        # The HA bus event is not delivered to the browser by default; the
        # frontend's `hass.connection.subscribeEvents("zeekr_custom_model_reload")`
        # delivers it to zeekr-3d-card.js, which hard-reloads the iframe.
        hass.bus.async_fire(
            EVENT_MODEL_RELOAD,
            {"cache_bust": cache_bust},
        )
        _LOGGER.info(
            "zeekr_custom.reload_model: requested 3D model reload (cache_bust=%s)",
            cache_bust,
        )
        return {"cache_bust": cache_bust}

    hass.services.async_register(
        DOMAIN,
        SERVICE_RELOAD_MODEL,
        async_reload_model,
        schema=SERVICE_SCHEMA,
        supports_response=SupportsResponse.OPTIONAL,
    )


async def async_unload_services(hass: HomeAssistant) -> None:
    """Remove the zeekr_custom services."""
    hass.services.async_remove(DOMAIN, SERVICE_RELOAD_MODEL)
