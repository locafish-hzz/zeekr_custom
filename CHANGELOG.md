# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

> This fork is maintained at [locafish-hzz/zeekr_custom](https://github.com/locafish-hzz/zeekr_custom),
> forked from [invoker-karl/zeekr_custom](https://github.com/invoker-karl/zeekr_custom).

### Added

- **Zeekr 001 support**: model-aware vehicle profiles (`zeekr_api/vehicle_profile.py`).
  `ZeekrCar.profile` now describes which features a model/trim exposes, and the
  entity platforms only create the entities that apply (no more permanently
  `unknown` sunroof/sunshade/ventilation sensors on cars without them).
  `001` (and the legacy dataset aliases `00124`/`00125`/`00126`) are recognised
  as the old-platform model; `ZeekrCar.model_name` maps them to "Zeekr 001".
- **001 3D viewer** (`www/model/zeekr_001/index.html`): 001 part naming,
  material restyling, door-hinge repivoting, and the same postMessage state
  contract as the 7X viewer. Drop `zeekr_001.glb` (and optional
  `zeekr_001_wheels.glb` / `zeekr_001_interior.glb`) into that folder.
- `zeekr-3d-card.js` now resolves the viewer URL from the vehicle's
  `model_url` attribute (published by the vehicle profile) when no explicit
  `url` is configured, falling back to a `model_name` guess
  (7X → `/zeekr_custom_static/model/zeekr_7x/index.html`, 001 →
  `/zeekr_custom_static/model/zeekr_001/index.html`).
- **`zeekr_custom.reload_model` service** (`services.py`, `services.yaml`):
  fires a `zeekr_custom_model_reload` bus event that the 3D cards pick up via
  `hass.connection.subscribeEvents(...)` and use to hard-reload their iframe
  (new `_t=<timestamp>-<cache_bust>`), without a HA restart or full browser
  reload.  Use it after replacing a GLB / index.html.
- `VehicleProfile.model_url`: the integration-served path of the model's 3D
  viewer (`/zeekr_custom_static/...`), surfaced as the `model_url` attribute on
  `display_state`.
- **`DC1E` 001 support** (the 001's `appModelCode` on the new platform), with
  the field quirks observed on a real car:
  - no openable sunroof / no rear sunshade — those telemetry fields carry the
    optional **EC panorama roof** ("EC 天幕"), not a sunroof.  `has_sunroof` /
    `has_rear_sunshade` are `False` and the EC roof is not exposed as an
    entity (only `ZeekrCar.ec_roof_position`).
  - `centralLockingStatus == "2"` means *locked* on this car
    (`VehicleProfile.lock_status_locked_values`, default now `("2",)`).
  - `electricVehicleStatus.isPluggedIn` is missing; `is_plugged_in` falls back
    to `statusOfChargerConnection` so the plugged-in binary sensor is always
    `已插枪 / 未插枪` instead of `unknown`
    (`VehicleProfile.has_is_plugged_in_field`).
  - the `model` sensor shows `"<name>（<code>）"` (e.g. `Zeekr 001（DC1E）`).
- Docs: `docs/zeekr_001_support.md` covering profiles, entity gating and how to
  export the 001 GLB from the Laya3D dump.

### Changed

- **Bundled web assets:** the integration now registers its packaged `www/`
  directory at `/zeekr_custom_static/` during setup. Viewer URLs, card JS
  fallbacks and docs no longer use `/local/zeekr_*`; copying the old viewer
  folders into `/config/www` is no longer needed and the old copies can be
  removed. Update the existing Lovelace resource to
  `/zeekr_custom_static/shared/zeekr-3d-card.js` (old `/local/zeekr_*`
  resources stop working once the duplicate is removed).
- **Shared viewer layout:** Three.js `vendor/` + `utils/` now live once under
  `www/shared/`, together with generic `viewer/{runtime,state,ui,model-profile}.js`.
  Each model is a thin `www/model/<model>/index.html` entry with a sibling
  `profile.js` (model-specific loader/material/part rules), and one shared
  `www/shared/zeekr-3d-card.js` replaces both card copies.
- **Multi-model default exports (v27):** `laya2gltf.html` auto-attaches
  `nextPrefab` + the default wheel selected by `defaultCodes` for 007, 7X26,
  8X, 009, 9X, 00124/5/6, 00725/6 and 00925/6; new thin
  `www/model/zeekr_<code>/` viewers use `shared/viewer/laya-default.js`.
  Official resources contain no 00927 — `zeekr_00926` was generated; CC1E is
  exposed as `zeekr_cc1e` (title 极氪 007GT). These are default prefab exports
  only (no per-model paint/interior/caliper action UI yet).
- **Converter UI v28 + model-linked orders:** the page now has a single model
  dropdown that auto-loads the selected model; the quick-path buttons, Load
  button, flip-Z / include-textures checkboxes and official-display JSON UI
  were removed (no-flip + textures are fixed). The order row is linked to the
  selected model: 001 keeps its curated actual-order controls; other models get
  official paint / wheel / interior options and defaults, applied via object
  material and interior-texture overrides. The 13 default GLBs were re-exported
  as `laya2gltf-v28` with official default paint/interior/wheel.
- `display_state` respects the profile: the 7X-only sunroof reality check only
  runs when the profile declares a sunroof, and `rear_sunshade_open` is only
  reported for models that have a rear sunshade.

## [0.0.1] - 2026-05-06

Initial public release of `zeekr_custom` for Home Assistant.

### Added

- **Integration platforms**: `sensor`, `binary_sensor` (read-only)
- **Sensors**: state of charge, range, total odometer, average consumption,
  4-tire pressure & temperature, cabin & exterior temperature, driver/passenger
  seat heating level, 12V battery voltage, service-due remaining days/distance,
  charging voltage/current/state/time-to-full, sunshade position, trip distance
- **Binary sensors**: lock, 4 doors (individual + aggregate), 4 windows
  (individual + aggregate), sunroof, rear sunshade, trunk, hood, charging plug,
  defrost, steering wheel heating, engine running
- **3D Lovelace card** (`zeekr-3d-card.js`):
  - Three.js + GLB renderer with live state animation
    (door / hood / trunk opens, mirrors fold on lock, charge port flap)
  - Panoramic glass roof rendered as light bluish-grey reflective material
    matching the real Zeekr 7X (instead of the GLB's default deep transparent
    glass which read as "open sunroof")
  - Auto cache-busting: iframe URL gets a `&_t=Date.now()` suffix so updates
    to `model/index.html` are picked up on a normal page reload
- **Sample dashboard**: 3-column Lovelace template
  (`docs/lovelace_zeekr_7x_dashboard_template.yaml`) with KPI glance,
  status entities, 24h SOC trend, 3D banner, 4-tire health, cabin & maintenance,
  conditional charging info
- **Reverse-engineered Zeekr cloud API client** (`zeekr_api/`):
  - HMAC-SHA256 + AES-CBC X-VIN signing for new platform (Zeekr 7X)
  - HMAC-SHA1 signing for legacy platform
  - SMS-code login + main-token login flows
  - asyncio.Lock-based serialization to prevent token-refresh stampede
- **Config flow**: SMS login, options flow, reauth (bound to original
  `entry_id` so reauth cannot redirect to a different entry sharing the
  same mobile)
- **Coordinator**: 60s polling, raises `ConfigEntryAuthFailed` on auth error
  (triggers HA's "Reconfigure" prompt) and `UpdateFailed` on transient errors
- **Documentation**: README, `docs/ha_usage.md`, dashboard template, sample
  reverse-engineering notes
- **HACS metadata**: `hacs.json` with `content_in_root: true`
- **CI**: `.github/workflows/validate.yml` runs hassfest + HACS validation
  on push, PR, and nightly schedule

### Notes

- 7X panoramic glass roof has no openable sunroof; the rear sunshade entity
  is what users actually control. The integration's `display_state` reflects
  this priority order with `rear_sunshade_open` ahead of `sunroof_open`,
  and the latter is gated by `sunroof_position > 0` to filter stale boolean
  status from cars without a real sunroof.
- Entity IDs are derived from the vehicle's VIN slug; the dashboard template
  uses `<YOUR_VIN_SLUG>` placeholder which users replace after install.
- Read-only at this version. No remote commands (lock/unlock, climate,
  charge start/stop) are implemented yet.

[Unreleased]: https://github.com/locafish-hzz/zeekr_custom/compare/v0.0.1...HEAD
[0.0.1]: https://github.com/locafish-hzz/zeekr_custom/releases/tag/v0.0.1
