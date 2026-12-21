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
- `www/shared/`: shared Three.js `vendor/` + `utils/`, generic `viewer/{runtime,state,ui,model-profile}.js`, `viewer/laya-default.js|css` (default-model viewer), and the single `zeekr-3d-card.js` used by all models.
- `www/model/zeekr_7x/`: thin viewer entry (`index.html`), 7X `profile.js` and GLBs, served at `/zeekr_custom_static/model/zeekr_7x/`.
- `www/model/zeekr_001/`: thin viewer entry (`index.html`), 001 `profile.js` + GLB + scene background; GLB must be exported separately and is not committed.
- `www/model/zeekr_<code>/`: default-config thin viewers for 007, 7X26, 8X, 009, 9X, 00124/5/6, 00725/6, 00925/6, cc1e (CC1E/007GT); each has index.html, profile.js, zeekr_<code>.glb (v28 official defaults). `00927` is absent from official assets.
- `zeekr_api/web_assets.py`: registers the bundled `www/` static route (`/zeekr_custom_static`) and builds the viewer URLs used by `model_url`.
- `docs/`: usage notes, Lovelace examples, and asset previews. `docs/zeekr_001_support.md` covers the model-aware profile/gating and the 001 viewer.
- `zeekr_api/vehicle_profile.py`: model capability profiles (`CX1E` = 7X, `001*` = 001) — the single source of truth for which entities a vehicle gets and its `model_url`.

## Avoid scanning these by default

- `tmp_chrome_profile*/` and `tmp_edge_profile*/`: browser cache/profile folders from visual checks. They are large and noisy.
- `__pycache__/`: generated Python bytecode.
- `tmp_*`: screenshots, temporary servers, and probe outputs unless the current task explicitly needs them.

## Mandatory workflow: plan + spec before changing code

Before changing any code (runtime Python, frontend JS/HTML/CSS/assets, tests,
`tools/` scripts, or behavior-affecting JSON/YAML configuration), first create
or update the **daily document** under `docs/superpowers/`, following the
format of the existing files there. All same-date tasks share one document:
`docs/superpowers/YYYY-MM-DD.md` (do **not** create separate per-task files
under `plans/` or `specs/` anymore).

Inside the daily document, add a task's pair of sections (usually before the
first code edit):

1. **Technical specification** — a section headed
   `## [设计规格] <标题>` with an explicit anchor
   `<a id="<slug>-design"></a>` before it.
   - Start with the title/date/scope/author/status header block.
   - Include at least: TL;DR, goals & non-goals, architecture and data flow,
     detailed design and contracts (APIs, data fields, UI/postMessage state),
     error handling, testing/acceptance criteria, and risks/limitations.
2. **Execution plan** — a section headed
   `## [实施计划] <标题>` with an explicit anchor `<a id="<slug>-plan"></a>`.
   - Include **Goal**, **Architecture**, **Tech Stack** and **Spec 引用**
     (link to the matching design anchor in the same daily document).
   - Add a **File Structure** table (file → what changes → responsibility).
   - Organize the work into phases and numbered `### Task ...` sections.
   - Each task lists `**Files:**` and checkbox steps (`- [ ] **Step ...**`)
     with exact commands/snippets and a verification/acceptance check.

Also add a row for the new task to the daily document's **任务索引** table.

Rules:

- Write both sections (design + plan) **before the first code edit**; the plan
  must reference the matching design anchor.
- Small changes still need both sections, but they may be concise (scope,
  files, steps, verification, risks).
- If scope or design changes during implementation, update both sections
  before continuing.
- The spec/plan pair is required per task; do not silently reuse an old pair
  for an unrelated change. Documentation-only edits (e.g. fixing a `.md` typo)
  are exempt.
- Same-date tasks stay in one `YYYY-MM-DD.md`; do not reintroduce
  `docs/superpowers/plans/` or `docs/superpowers/specs/` split files.
- Per user request, adjacent dates may be consolidated into one start-date
  document: currently `docs/superpowers/2026-12-20.md` contains both
  2026-12-20 and 2026-12-21 tasks (with an 原日期 column in the task index).
- Consolidated documents may group tasks by feature/module; keep existing
  task anchor ids (`<slug>-design` / `<slug>-plan`) so historical links remain valid.

## Current organization intent

- Runtime integration code lives at the repository root plus `zeekr_api/` and `translations/`.
- Dashboard examples and generated assets live in `docs/` and the integration-bundled `www/{shared,model}/` (served under `/zeekr_custom_static/`).
- The 3D model page is `www/model/zeekr_7x/index.html` (001: `www/model/zeekr_001/index.html`); it loads `shared/vendor` + `shared/utils` and shared `shared/viewer/{runtime,state,ui,model-profile}.js`, while the sibling `profile.js` holds model-specific loader/material/part rules.

## Verification

- Syntax check Python without touching browser profiles:
  `python -m compileall -q . -x "tmp_.*|__pycache__"` (use `py -3.12` — the code uses PEP 604 `X | None` annotations; local 3.9 cannot import `zeekr_api.car`).
- For Home Assistant behavior, test inside a real Home Assistant custom_components deployment because HA packages are not vendored in this workspace.
- For 3D/Lovelace visual work, serve the workspace locally and open the model viewer page rather than using a browser profile directory committed into the project.
