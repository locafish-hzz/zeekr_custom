# Zeekr Custom Integration

Home Assistant custom integration for Zeekr vehicles, with model-aware support
for the **Zeekr 7X** and the **Zeekr 001**.

Cloud-polling, read-only — exposes vehicle telemetry (range, SOC, tire
pressure/temperature, doors, charging state, …) and a 3D dashboard card with
live state animation.

> ⚠️ Read-only. No remote commands (lock/unlock, start/stop charging, climate).
> The integration only reads from the Zeekr cloud.

> **Fork notice** — this project is a fork of
> [invoker-karl/zeekr_custom](https://github.com/invoker-karl/zeekr_custom).
> It adds Zeekr 001 support (model-aware entity profiles, the 001 3D viewer,
> the `zeekr_custom.reload_model` service, …). See
> [`CHANGELOG.md`](CHANGELOG.md) for the full list of changes.

---

## Features

**Model-aware entities**

Each vehicle is assigned a capability profile from its `appModelCode`
(`zeekr_api/vehicle_profile.py`).  Features a car does not have (e.g. an
openable sunroof, a rear sunshade, seat ventilation) simply do not produce
entities, so the entity list stays clean and nothing stays permanently
`unknown`.

| Model code | Name | sunroof | rear sunshade | EC roof | old platform |
|---|---|---|---|---|---|
| `CX1E` | Zeekr 7X | no (fixed panoramic roof) | yes | no | no |
| `DC1E` | Zeekr 001 | no | no | yes (optional) | no |
| `001`* | Zeekr 001 | no | no | yes | yes |
| unknown | — | yes | yes | — | no (safe default) |

\* legacy dataset aliases `00124` / `00125` / `00126` / `00126_new`.

**Sensors**
- State of charge (%), range (km), total odometer (km), average consumption (kWh/100km)
- Cabin & exterior temperature, driver/passenger seat heating level
- 4-tire pressure & temperature
- Charging voltage / current / state / time-to-full
- 12V battery voltage
- Service-due remaining days & distance
- Trip distance

**Binary sensors**
- Lock state
- 4 doors (individual + aggregate)
- 4 windows (individual + aggregate)
- Trunk, hood, charging plug, engine running
- Model-specific: sunroof, rear sunshade, defrost, steering wheel heating
- Equipment-dependent: steering wheel heating, seat ventilation

The `model` sensor shows `"<name>（<code>）"`, e.g. `Zeekr 001（DC1E）`.

**3D Lovelace card**
- Live state animation: doors / hood / trunk open, mirrors fold on lock, charge port flap
- Custom Three.js + GLB renderer, no external dependencies
- Auto-selected viewer by vehicle profile (`model_url`), 7X and 001 supported
- Auto cache-busting (no need to bump URL versions when updating)

**Service: `zeekr_custom.reload_model`**
- Hard-reloads every 3D card's viewer iframe (bypasses HTTP cache). Run it after
  replacing a GLB or the viewer's `index.html` — no HA restart or browser reload
  required.

**Sample dashboard**
- 3-column sections layout: KPI + status + SOC trend / 3D model + 4-tire health / cabin & maintenance + conditional charging info

---

## Installation

### Via HACS (recommended)

1. HACS → Integrations → ⋮ → Custom repositories
2. Add `https://github.com/locafish-hzz/zeekr_custom` as type **Integration**
3. Install **Zeekr Custom Integration**
4. Restart Home Assistant

### Manual

Copy the integration files into `/config/custom_components/zeekr_custom/`:

```
__init__.py        base.py            binary_sensor.py
config_flow.py     const.py           coordinator.py
cover.py           manifest.json      sensor.py
services.py        services.yaml      translations/
zeekr_api/         brand/             www/
```

The integration serves its bundled `www/` directory itself at
`/zeekr_custom_static/` during setup. Do **not** copy the dashboard assets into
`/config/www/`.

If upgrading from the old layout, update the Lovelace resources below to the
new URLs and remove the duplicate `/config/www/zeekr_7x/` and
`/config/www/zeekr_001/` copies (keep `/config/www/` itself if other
integrations use it).

Restart Home Assistant.

---

## Configure the integration

1. **Settings → Devices & services → Add integration → "Zeekr"**
2. Enter your Zeekr account phone number, request SMS code, enter the code

The integration creates one device per vehicle. Entities are named after the
vehicle's VIN slug, e.g. `binary_sensor.<vin_slug>_lock`.

---

## Bundled default models

`www/model/` contains default-configuration viewers (v28 official defaults) for:

- `001`, `7X` (existing hand-tuned viewers)
- `007`, `7X26`, `8X`, `009`, `9X`, `00124`, `00125`, `00126`, `00725`, `00726`, `00925`, `00926`, `cc1e` (CC1E / 007GT)
- Example: `/zeekr_custom_static/model/zeekr_007/index.html`; `cc1e` is also addressable through the `007GT` alias in `model_viewer_url()`.

Default means the official config's `initPrefab` main body + `nextPrefab` interior + the wheel / paint / interior option selected by `defaultCodes` (v28 applies those official material and texture overrides). The new-model viewer is a generic static viewer; movable-part rules and model-specific caliper/roof extra actions are not implemented yet. The official dump has no `00927` assets or config entry — `00926` was generated as the available adjacent year; `00927` needs the official asset dump before it can be generated.

---

## Configure the dashboard

### 1. Add the 3D card as a Lovelace resource

**Settings → Dashboards → Resources → Add**:

- URL: `/zeekr_custom_static/shared/zeekr-3d-card.js`
- Type: **JavaScript module**

This single shared card module works for every model (7X and 001).

The card resolves the viewer from the entity's `model_url` attribute
automatically, so a single card definition works for both models:

```yaml
type: custom:zeekr-3d-card
entity: sensor.<vin_slug>_display_state
# optional: url: /zeekr_custom_static/model/zeekr_001/index.html
```

### 2. Find your VIN slug

**Developer Tools → States** → search for `binary_sensor.` and look for one of
the integration's entities, e.g. `binary_sensor.xiang_xxxxxx_xxxxxxxxxxxxxxxxx_lock`.
The middle part (`xiang_xxxxxx_xxxxxxxxxxxxxxxxx`) is your VIN slug.

### 3. Render the dashboard template with your VIN slug

Open `docs/lovelace_zeekr_7x_dashboard_template.yaml` in any text editor and
**find-and-replace** all occurrences of `<YOUR_VIN_SLUG>` (33 places) with your
VIN slug. Save as a new file (e.g. `my_dashboard.yaml`).

PowerShell one-liner:
```powershell
(Get-Content docs/lovelace_zeekr_7x_dashboard_template.yaml) `
  -replace '<YOUR_VIN_SLUG>', 'xiang_xxxxxx_xxxxxxxxxxxxxxxxx' `
  | Set-Content my_dashboard.yaml
```

### 4. Paste into Home Assistant

**Settings → Dashboards → New dashboard → ⋮ → Take control → ⋮ → Raw
configuration editor** → paste the rendered yaml → Save → Ctrl+Shift+R.

---

## Required HACS frontend cards

The dashboard template uses these HACS frontend cards (all popular):

- [`button-card`](https://github.com/custom-cards/button-card)
- [`mini-graph-card`](https://github.com/kalkih/mini-graph-card)
- [`card-mod`](https://github.com/thomasloven/lovelace-card-mod)

---

## Project layout

```
zeekr_custom/
├── __init__.py            integration entry, devices, service wiring
├── config_flow.py         SMS login / token login / options / reauth
├── coordinator.py         data update coordinator (default 30s polling)
├── const.py               PLATFORMS = sensor + binary_sensor
├── manifest.json          integration metadata
├── services.py            zeekr_custom.reload_model service
├── services.yaml          service description
├── sensor.py / binary_sensor.py / cover.py    entity platforms
├── base.py                ZeekrCarEntity base class
├── translations/zh-Hans.json   Chinese strings
├── brand/                 integration icons/logos
├── zeekr_api/
│   ├── controller.py      auth scheduling
│   ├── client_old.py      legacy models  (HMAC-SHA1)
│   ├── client_new.py      new models     (HMAC-SHA256 + AES-CBC X-VIN)
│   ├── client_main.py     main account auth
│   ├── car.py             Car data model
│   ├── web_assets.py      bundled `www/` static route + viewer URLs
│   └── vehicle_profile.py model capability profiles (7X/001/…)
├── docs/                  usage notes, dashboard template, designs
└── www/
    ├── shared/
    │   ├── vendor/        three.module.js, GLTFLoader.js, OrbitControls.js
    │   ├── utils/         BufferGeometryUtils.js
    │   ├── viewer/        runtime.js, state.js, ui.js, model-profile.js
    │   └── zeekr-3d-card.js   shared Lovelace iframe wrapper card
    └── model/
        ├── zeekr_7x/      index.html, profile.js, zeekr_7x.glb, zeekr_7x_test.glb
        └── zeekr_001/     index.html, profile.js, zeekr_001.glb, scene_bg.webp
```

---

## Vehicle compatibility

The reverse-engineered API client supports both old and new Zeekr cloud
platforms. Tested on:

- ✅ Zeekr 7X (`CX1E`, new platform, panoramic glass roof variant)
- ✅ Zeekr 001 (`DC1E`, new platform client) — model-aware profiles gate the
  entity set to what the car actually exposes and ship a dedicated 001 viewer

See [`docs/zeekr_001_support.md`](docs/zeekr_001_support.md) for the 001
details (profile flags, the EC panorama roof, lock/plug quirks) and how to
export the 001 GLB from a Laya3D scene.

---

## Acknowledgments

- Reverse-engineered from the Zeekr Life iOS app
- Based on Three.js for 3D rendering, GLB model converted from app's local assets
- Inspired by similar HACS integrations: tesla_custom, kia_uvo
- Original project: [invoker-karl/zeekr_custom](https://github.com/invoker-karl/zeekr_custom)

---

## License

MIT — see [LICENSE](LICENSE).
