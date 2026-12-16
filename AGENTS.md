# Project Notes for Coding Agents

This workspace is a Home Assistant custom integration named `zeekr_custom`, with optional dashboard assets for Zeekr 7X visual cards.

## High-signal paths

- `manifest.json`: Home Assistant integration metadata.
- `__init__.py`: config entry setup, controller creation, coordinator wiring, unload handling.
- `config_flow.py`: login/config/options flow.
- `coordinator.py`: periodic vehicle refresh orchestration.
- `base.py`: shared Home Assistant entity base class.
- `sensor.py`, `binary_sensor.py`, `cover.py`, `device_tracker.py`: platform entities.
- `zeekr_api/`: Zeekr API client, controller, vehicle model, and protocol helpers.
- `translations/zh-Hans.json`: Home Assistant UI translations.
- `services.py` / `services.yaml`: `zeekr_custom.reload_model` service (bus event → 3D cards hard-reload their iframe).
- `www/zeekr_7x/`: Lovelace/web assets intended to be copied or served from Home Assistant `www`.
- `www/zeekr_001/`: Zeekr 001 3D viewer + card (same shape as `www/zeekr_7x/`; the GLB must be exported separately and is not committed).
- `docs/`: usage notes, Lovelace examples, and asset previews. `docs/zeekr_001_support.md` covers the model-aware profile/gating and the 001 viewer.
- `../tools/`: local generation/probing/deploy helpers (sibling of this repo). Treat these as development utilities, not runtime integration code.
- `zeekr_api/vehicle_profile.py`: model capability profiles (`CX1E` = 7X, `001*` = 001) — the single source of truth for which entities a vehicle gets and its `model_url`.

## Avoid scanning these by default

- `tmp_chrome_profile*/` and `tmp_edge_profile*/`: browser cache/profile folders from visual checks. They are large and noisy.
- `__pycache__/` and `../tools/__pycache__/`: generated Python bytecode.
- `tmp_*`: screenshots, temporary servers, and probe outputs unless the current task explicitly needs them.

## Current organization intent

- Runtime integration code lives at the repository root plus `zeekr_api/` and `translations/`.
- Dashboard examples and generated assets live in `docs/` and `www/zeekr_7x/`.
- The 3D model page is `www/zeekr_7x/model/index.html`; it depends on local vendored Three.js files under `www/zeekr_7x/model/vendor/` and `utils/`.

## Verification

- Syntax check Python without touching browser profiles:
  `python -m compileall -q . -x "tmp_.*|__pycache__"` (use `py -3.12` — the code uses PEP 604 `X | None` annotations; local 3.9 cannot import `zeekr_api.car`).
- For Home Assistant behavior, test inside a real Home Assistant custom_components deployment because HA packages are not vendored in this workspace.
- For 3D/Lovelace visual work, serve the workspace locally and open the model viewer page rather than using a browser profile directory committed into the project.

## Deploying to Home Assistant

The live HA host is reachable over SSH/SFTP (`../tools/ha_ssh.py`) and the
deployment is scripted in `../tools/deploy_ha.py`:

- `py -3.12 ../tools/deploy_ha.py --dry-run` — list files that would be copied.
- `py -3.12 ../tools/deploy_ha.py` — copy runtime integration files to
  `<HA_CONFIG>/custom_components/zeekr_custom/` and dashboard assets to
  `<HA_CONFIG>/www/`.
- `py -3.12 ../tools/ha_ssh.py run "docker restart homeassistant"` — reload HA.

Credentials are NOT hard-coded: set `HA_SSH_HOST` / `HA_SSH_USER` /
`HA_SSH_PASSWORD` (and optionally `HA_CONFIG`, default HA config
`/vol1/docker/homeassistant`) env vars before running the tools.
Do not commit credentials to the repo.

