"""Vehicle capability profiles.


The Zeekr cloud returns different telemetry fields for different vehicle
generations (old platform vs. new platform) and different trim levels.  This
module keeps that knowledge in one place so the entity platforms can decide
*which entities to create* instead of unconditionally creating ~50 entities
per vehicle (most of which would stay ``unknown`` for a 001).

A profile is keyed by the ``appModelCode`` value returned by the vehicle list
API, e.g. ``CX1E`` for the 7X.  Unknown model codes fall back to
``DEFAULT_PROFILE`` which assumes the most common field set.
"""

from __future__ import annotations

from dataclasses import dataclass

from .web_assets import model_viewer_url

# appModelCode -> marketing name.  Extend as new models are confirmed.
MODEL_NAMES: dict[str, str] = {
    "CX1E": "Zeekr 7X",
    # DC1E is the internal codename of the Zeekr 001 (ex Lynk & Co ZERO).
    "DC1E": "Zeekr 001",
    "001": "Zeekr 001",
    # Legacy dataset aliases for the 001 (see PROFILES below).
    "00124": "Zeekr 001",
    "00125": "Zeekr 001",
    "00126": "Zeekr 001",
    "00126_new": "Zeekr 001",
}


@dataclass(frozen=True)
class VehicleProfile:
    """Capability flags for a vehicle model/trim."""

    code: str
    name: str
    # Which fields the vehicle actually exposes.
    has_sunroof: bool = False
    has_rear_sunshade: bool = False
    # Adjustable EC (electrochromic) panorama roof — "EC 天幕".  The Zeekr 001
    # exposes its dimming state through the same `sunroofOpenStatus` /
    # `sunroofPos` fields that other models use for an openable sunroof.
    has_ec_roof: bool = False
    has_rear_seat_heating: bool = True
    has_seat_ventilation: bool = True
    has_steering_wheel_heating: bool = True
    has_defrost: bool = False
    has_engine_hood: bool = True
    has_charge_lid: bool = True
    has_service_interval: bool = True
    # The raw values of ``drivingSafetyStatus.centralLockingStatus`` that mean
    # "locked".  The DC1E 001 reports "2" while locked (observed on a real
    # car: centralLockingStatus == "2" when the car is unlocked-not / locked),
    # so "2" is treated as locked by default.  Other codes are accepted too.
    lock_status_locked_values: tuple[str, ...] = ("2",)
    # Whether the vehicle reports ``electricVehicleStatus.isPluggedIn``.  When
    # the field is missing we fall back to ``statusOfChargerConnection``.
    has_is_plugged_in_field: bool = False
    # Home Assistant URL of the integration-served 3D viewer for this model,
    # e.g. "/zeekr_custom_static/model/zeekr_7x/index.html".  Empty means
    # "no dedicated viewer"; the dashboard card then falls back to its own
    # heuristic.
    model_url: str = ""
    # Model codes are not guaranteed to be unique across platform generations.
    # ``is_old_platform`` means the vehicle is served by the legacy client.
    is_old_platform: bool = False


# 7X: panoramic glass roof (no openable sunroof), rear sunshade, new platform.
PROFILE_7X = VehicleProfile(
    code="CX1E",
    name="Zeekr 7X",
    has_sunroof=False,
    has_rear_sunshade=True,
    has_engine_hood=True,
    has_charge_lid=True,
    model_url=model_viewer_url("7x"),
    is_old_platform=False,
)

# Zeekr 001 (2021-2023).  No openable sunroof and no rear sunshade: the
# `sunroof*` telemetry fields actually carry the adjustable EC panorama roof
# ("EC 天幕", an option on 2021-2023 trims).  `rear_sunshade*` fields are
# stale/meaningless on the 001 and are not exposed.
PROFILE_001 = VehicleProfile(
    code="001",
    name="Zeekr 001",
    has_sunroof=False,
    has_rear_sunshade=False,
    has_ec_roof=True,
    has_engine_hood=True,
    has_charge_lid=True,
    model_url=model_viewer_url("001"),
    is_old_platform=True,
)

# DC1E is the 001 codename, but served by the new platform client here.
PROFILE_001_NEW = VehicleProfile(
    code="DC1E",
    name="Zeekr 001",
    has_sunroof=False,
    has_rear_sunshade=False,
    has_ec_roof=True,
    has_engine_hood=True,
    has_charge_lid=True,
    # The DC1E reports centralLockingStatus "2" while locked.
    lock_status_locked_values=("2",),
    # The DC1E has no electricVehicleStatus.isPluggedIn field; the charge
    # connection is reported through statusOfChargerConnection instead.
    has_is_plugged_in_field=False,
    model_url=model_viewer_url("001"),
    is_old_platform=False,
)

PROFILES: dict[str, VehicleProfile] = {
    PROFILE_7X.code: PROFILE_7X,
    PROFILE_001.code: PROFILE_001,
    PROFILE_001_NEW.code: PROFILE_001_NEW,
    # Legacy client aliases some 001 datasets under these model codes.
    "00124": PROFILE_001,
    "00125": PROFILE_001,
    "00126": PROFILE_001,
    "00126_new": PROFILE_001,
}

# Used when the model code is unknown: assume the "full" new-platform trim so
# nothing silently disappears for a new model.
DEFAULT_PROFILE = VehicleProfile(
    code="UNKNOWN",
    name="Zeekr",
    has_sunroof=True,
    has_rear_sunshade=True,
    has_engine_hood=True,
    has_charge_lid=True,
)


def get_profile(model_code: str | None) -> VehicleProfile:
    """Return the profile for an ``appModelCode`` (or the safe default)."""
    if not model_code:
        return DEFAULT_PROFILE
    return PROFILES.get(model_code, DEFAULT_PROFILE)


def model_name_for(model_code: str | None) -> str:
    """Return the marketing name for a model code.

    The label is ``"<name>（<code>）"`` when the code maps to a known marketing
    name (e.g. ``"Zeekr 001（DC1E）"``), so the model sensor shows both the
    friendly name and the raw ``appModelCode``.  Unknown codes are returned
    verbatim.
    """
    if not model_code:
        return ""
    name = MODEL_NAMES.get(model_code)
    if not name:
        return model_code
    return f"{name}（{model_code}）"
