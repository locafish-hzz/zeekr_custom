
import * as THREE from "three";
import { GLTFLoader } from "three/addons/GLTFLoader.js";
import { defineModelProfile } from "../../shared/viewer/model-profile.js";
import { bindViewerMessages, displayModeFromSearch } from "../../shared/viewer/state.js";
import { createIndicatorChip, setText } from "../../shared/viewer/ui.js";
import { createViewerRuntime, resizeViewer, startViewerLoop } from "../../shared/viewer/runtime.js";

const profile = defineModelProfile({
  id: "zeekr_001",
  title: "极氪 001",
  modelFiles: ["./zeekr_001.glb", "./zeekr_001.gltf"],
  extraModelFiles: ["./zeekr_001_wheels.glb", "./zeekr_001_interior.glb"],
});

const canvas = document.getElementById("scene");
const modelNameEl = document.getElementById("modelName");
const chipsEl = document.getElementById("chips");

function setStatus(text) { setText("status", text); }

const state = {
  doorDriverFront: null,
  doorPassengerFront: null,
  doorDriverRear: null,
  doorPassengerRear: null,
  backDoor: null,
  hood: null,
  chargePortFlapOpen: null,
  chargePortOpen: null,
  windows: null,
  windowDriverFront: null,
  windowPassengerFront: null,
  windowDriverRear: null,
  windowPassengerRear: null,
  sunroofOpenPercent: null,
  rearSunshadeOpenPercent: null,
  lock: null,
  chargeState: null,
  frontLeftSeatHeatLevel: null,
  frontRightSeatHeatLevel: null,
  rearLeftSeatHeatLevel: null,
  rearRightSeatHeatLevel: null,
  steeringWheelHeatLevel: null,
  frontLeftSeatVentLevel: null,
  frontRightSeatVentLevel: null,
  rearLeftSeatVentLevel: null,
  rearRightSeatVentLevel: null,
  model: null,
  modelName: null,
  displayTitle: null
};

const booleanish = new Set([
  "doorDriverFront",
  "doorPassengerFront",
  "doorDriverRear",
  "doorPassengerRear",
  "backDoor",
  "hood",
  "chargePortFlapOpen",
  "chargePortOpen",
  "lock"
]);

function applySensorValue(key, value) {
  if (key === null || key === undefined || value === undefined) return;
  if (booleanish.has(key)) {
    const v = String(value).trim().toLowerCase();
    state[key] = v === "on" || v === "true" || v === "yes" || v === "1";
    return;
  }
  if (key === "chargeState" || key === "model" || key === "modelName" || key === "displayTitle") {
    state[key] = value;
    return;
  }
  const n = Number(value);
  state[key] = Number.isFinite(n) ? n : value;
}

function mergeState(input) {
  if (!input) return;
  const attrs = input.attributes || input;
  if (!attrs || typeof attrs !== "object") return;
  Object.entries(attrs).forEach(([key, value]) => {
    const direct = {
      door_driver_front: "doorDriverFront",
      door_passenger_front: "doorPassengerFront",
      door_driver_rear: "doorDriverRear",
      door_passenger_rear: "doorPassengerRear",
      back_door: "backDoor",
      hood: "hood",
      charge_port_flap_open: "chargePortFlapOpen",
      charge_port_open: "chargePortOpen",
      windows: "windows",
      window_driver_front: "windowDriverFront",
      window_passenger_front: "windowPassengerFront",
      window_driver_rear: "windowDriverRear",
      window_passenger_rear: "windowPassengerRear",
      sunroof_open_percent: "sunroofOpenPercent",
      rear_sunshade_open_percent: "rearSunshadeOpenPercent",
      lock: "lock",
      charge_state: "chargeState",
      front_left_seat_heat_level: "frontLeftSeatHeatLevel",
      front_right_seat_heat_level: "frontRightSeatHeatLevel",
      rear_left_seat_heat_level: "rearLeftSeatHeatLevel",
      rear_right_seat_heat_level: "rearRightSeatHeatLevel",
      steering_wheel_heat_level: "steeringWheelHeatLevel",
      front_left_seat_vent_level: "frontLeftSeatVentLevel",
      front_right_seat_vent_level: "frontRightSeatVentLevel",
      rear_left_seat_vent_level: "rearLeftSeatVentLevel",
      rear_right_seat_vent_level: "rearRightSeatVentLevel",
      model: "model",
      model_name: "modelName",
      display_title: "displayTitle"
    }[key];
    if (direct) applySensorValue(direct, value);
  });
}

const params = new URLSearchParams(window.location.search);
const displayMode = displayModeFromSearch();
const displayProgressOverride = params.get("progress");
// v21: default keeps the materials exported in the GLB (original paint colour,
// glass, lights, interior).  ?restyle=1 re-enables the old hard-coded red look.
const RESTYLE = params.get("restyle") === "1";
function isDisplayMode() { return Boolean(displayMode); }
function displayProgress() {
  if (displayProgressOverride !== null && displayProgressOverride !== undefined && displayProgressOverride !== "") {
    const parsed = Number(displayProgressOverride);
    if (Number.isFinite(parsed)) return parsed;
  }
  return isCompleteState() ? 1 : 0;
}
function isCompleteState() {
  return ["door_open", "charging", "trunk_open", "windows_open", "mirror_fold", "heat", "vent", "hood_open", "charge_flap_open"].includes(displayMode);
}
function booleanState(v) { return v === true || v === 1; }

const displayPresets = {
  parked:      { title: "驻车状态", lock: true },
  door_open:   { title: "车门打开", doorDriverFront: true, doorPassengerFront: true, doorDriverRear: true, doorPassengerRear: true, lock: false },
  charging:    { title: "充电中", chargeState: "charging" },
  trunk_open:  { title: "后备箱开启", backDoor: true },
  windows_open:{ title: "车窗打开", windows: true, windowDriverFront: 50, windowPassengerFront: 50, windowDriverRear: 50, windowPassengerRear: 50 },
  mirror_fold: { title: "后视镜折叠", lock: true },
  heat:        { title: "座椅加热", frontLeftSeatHeatLevel: 3, frontRightSeatHeatLevel: 3, rearLeftSeatHeatLevel: 3, rearRightSeatHeatLevel: 3, steeringWheelHeatLevel: 3 },
  vent:        { title: "座椅通风", frontLeftSeatVentLevel: 3, frontRightSeatVentLevel: 3, rearLeftSeatVentLevel: 3, rearRightSeatVentLevel: 3 },
  hood_open:   { title: "引擎盖开启", hood: true },
  charge_flap_open: { title: "充电口开启", chargePortFlapOpen: true }
};

function displayState() {
  const preset = displayPresets[displayMode] || { title: "实时状态" };
  return { ...state, ...preset, displayTitle: preset.title };
}

let scene, camera, renderer, controls;
let modelRoot, modelBox;
const clock = new THREE.Clock();
let baseRy = 0; // 模块级：animate 渲染循环需要访问（gltf 回调内只赋值不声明）
const appState = { current: 0, target: 0, idleT: 0 };
const lampLogic = { prev: {}, throttle: 0, lamps: [], headMeshes: [], tailMeshes: [] };
const chargeChipState = { lastHtml: "", created: false, display: "none", left: "", top: "", width: "", height: "", transform: "", chargePortFlapOpen: false, projected: false };


function mountScene() {
  const cameraPos = displayCameraFor(displayMode);
  ({ scene, camera, renderer, controls } = createViewerRuntime({
    canvas,
    renderer: {
      alpha: true,
      antialias: true,
      toneMapping: THREE.ACESFilmicToneMapping,
      toneMappingExposure: 1.0,
    },
    camera: {
      fov: 42,
      aspect: window.innerWidth / window.innerHeight,
      near: 0.1,
      far: 180,
      position: [cameraPos.x, cameraPos.y, cameraPos.z],
    },
    controls: {
      enableDamping: true,
      dampingFactor: 0.08,
      enablePan: false,
      minDistance: 5.6,
      maxDistance: 13.2,
      minPolarAngle: 0.30,
      maxPolarAngle: 1.42,
      target: [0, 0.78, 0],
    },
  }));
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (!displayMode) {
    // v22 app default scene framing: pan view slightly so the car is centred
    // in the 16:9 frame and stays clear of the left chip column.
    camera.position.x += 0.2;
    camera.position.z -= 0.23;
    controls.target.x = 0.2;
    controls.target.z = -0.23;
  }
  // v21: flatter, brighter key/fill balance so the imported Laya PBR
  // materials show their real (light) colours instead of red-showroom contrast.
  scene.add(new THREE.HemisphereLight(0xffffff, 0x46505e, 1.2));
  const key = new THREE.DirectionalLight(0xffffff, 0.8);
  key.position.set(5.6, 9.2, -6.2);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xdfe8ff, 0.4);
  rim.position.set(-6.4, 5.2, 6.6);
  scene.add(rim);
  const softFront = new THREE.DirectionalLight(0xffffff, 0.2);
  softFront.position.set(0, 3.2, -8.4);
  scene.add(softFront);
  const softBack = new THREE.DirectionalLight(0xffffff, 0.2);
  softBack.position.set(0, 3.6, 8.2);
  scene.add(softBack);
  // 顶光:部分件(noflip绕序反)法线朝下,垂直向下的光直接命中,救活引擎盖/车顶等水平面
  const topLight = new THREE.DirectionalLight(0xffffff, 0.5);
  topLight.position.set(0, 14, 0.01);
  scene.add(topLight);
  buildSkyEnvironment(renderer);
  buildContactShadowOverlay();
  // 在这里调用（mountScene 由文末 loadOriginalModel 调用，此时 chipEls 等已初始化）
  setupChips();
}

// v21: synthetic equirectangular sky used only as an environment map for
// metallic paint/clearcoat/chrome reflections.  It is not drawn as background
// (v22 scene uses the official app loading/bg.png via CSS).  PMREMGenerator converts it to the
// prefiltered mip chain expected by MeshStandard/Physical materials.
function buildSkyEnvironment(renderer) {
  try {
    const c = document.createElement("canvas");
    c.width = 512;
    c.height = 256;
    const g = c.getContext("2d");
    const grad = g.createLinearGradient(0, 0, 0, c.height);
    grad.addColorStop(0, "#5cb3ec");
    grad.addColorStop(0.40, "#b9e3ff");
    grad.addColorStop(0.50, "#f7fcff");
    grad.addColorStop(0.58, "#d5e7f3");
    grad.addColorStop(1, "#7d98ab");
    g.fillStyle = grad;
    g.fillRect(0, 0, c.width, c.height);
    // Soft sun/key-light highlight (gives metal a highlight rather than a flat sky).
    const blob = g.createRadialGradient(155, 66, 4, 155, 66, 92);
    blob.addColorStop(0, "rgba(255,255,255,0.96)");
    blob.addColorStop(0.35, "rgba(255,255,255,0.55)");
    blob.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = blob;
    g.fillRect(0, 0, c.width, c.height);
    const tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    const pmrem = new THREE.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const env = pmrem.fromEquirectangular(tex).texture;
    scene.environment = env;
    scene.environmentIntensity = 0.25;
    scene.userData.skyEnv = env;
    tex.dispose();
    pmrem.dispose();
  } catch (e) {
    console.warn("[sky-env] failed", e);
  }
}

function displayCameraFor(mode) {
  switch (mode) {
    case "door_open":  return { x: 5.2, y: 2.45, z: -4.55 };
    case "trunk_open": return { x: -4.2, y: 2.85, z: 4.95 };
    case "charging":   return { x: 4.35, y: 2.25, z: -3.65 };
    case "windows_open": return { x: 4.75, y: 2.25, z: -4.75 };
    case "hood_open":  return { x: 3.15, y: 2.15, z: -4.95 };
    case "mirror_fold":return { x: 4.7, y: 2.1, z: -4.3 };
    // v22 app default scene: azimuth 229.24° (official MotionList["001"].rotationYAxis),
    // horizontal radius 6.94, target still (0,0.78,0) for the viewer's fitModel coordinates.
    default:           return { x: -5.257, y: 2.2, z: -4.531 };
  }
}

function buildGround() {
  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(72, 72),
    new THREE.MeshStandardMaterial({ color: 0xe6ebf2, roughness: 1, metalness: 0 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0.004;
  scene.add(ground);
  const grid = new THREE.GridHelper(110, 110, 0xd3dae3, 0xdfe5ec);
  grid.position.y = 0.012;
  grid.material.transparent = true;
  grid.material.opacity = 0.32;
  grid.material.depthWrite = false;
  scene.add(grid);
}

function buildContactShadowOverlay() {
  const tex = makeContactShadowTexture();
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.30, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 3.0), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, 0.018, 0.05);
  mesh.renderOrder = 1;
  scene.add(mesh);
}

function makeContactShadowTexture() {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = size; c.height = size;
  const g = c.getContext("2d");
  g.clearRect(0, 0, size, size);
  const blob = (x, y, rx, ry, alpha) => {
    const grad = g.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry));
    grad.addColorStop(0, `rgba(0,0,0,${alpha})`);
    grad.addColorStop(0.55, `rgba(0,0,0,${alpha * 0.55})`);
    grad.addColorStop(1, "rgba(0,0,0,0)");
    g.save();
    g.translate(x, y);
    g.scale(rx / Math.max(rx, ry), ry / Math.max(rx, ry));
    g.translate(-x, -y);
    g.fillStyle = grad;
    g.beginPath();
    g.arc(x, y, Math.max(rx, ry), 0, Math.PI * 2);
    g.fill();
    g.restore();
  };
  blob(128, 128, 108, 44, 0.55);
  blob(128, 128, 90, 34, 0.35);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const rad = (deg) => THREE.MathUtils.degToRad(deg);

// ================= 可动部件（001 命名） =================
// 年款变体：?variant=old（22款默认）/ new
const VARIANT = (params.get("variant") || "old").toLowerCase();
const VS = VARIANT === "new" ? "_new" : "_old";

function normalizePartName(raw) {
  const name = String(raw || "").toLowerCase().trim();
  const map = {
    door_lf: "lf_door", door_rf: "rf_door", door_lb: "lb_door", door_rb: "rb_door",
    glass_lf: "lf_door_glass", glass_rf: "rf_door_glass",
    glass_lb: "lb_door_glass", glass_rb: "rb_door_glass",
    trunk: "trunk_cheqi", hood: "car_body_yinqingai",
    charge_rf: "car_body_chongdiankou",
    mirror_lf: "lf_door_daochejing", mirror_rf: "rf_door_daochejing"
  };
  return map[name] || name;
}

const partNames = [
  "lf_door" + VS, "rf_door" + VS, "lb_door" + VS, "rb_door" + VS,
  "lf_door_glass", "rf_door_glass", "lb_door_glass", "rb_door_glass",
  "trunk_cheqi", "car_body_yinqingai",
  "car_body_chongdiankou",
  "lf_door_daochejing", "rf_door_daochejing"
];

const movableParts = new Map();

// 车门铰链自动重定位：001 的车门节点原点不在铰链轴上（app 是代码驱动开门），
// 需要按包围盒前缘（车头=-Z 侧）重建 pivot，否则开门时门板绕错误点甩出去
function repivotDoor(root, name) {
  // 001 场景结构：门板/玻璃/内饰/饰板是与门组平级的兄弟节点，必须以"门区"整体收集
  // 命名陷阱：左后门同时存在 lb_door_* 和 lr_door_* 两套前缀（资源命名不一致）
  const prefix = name.replace(/_(old|new|jichuban|xingnengban)$/, '');
  const prefixes = prefix === 'lb_door' ? ['lb_door', 'lr_door'] : [prefix];
  const existing = root.getObjectByName(prefix + '_pivot');
  if (existing) return existing;
  root.updateWorldMatrix(true, true);
  const parts = [];
  root.traverse(o => {
    if (o.name && prefixes.some(p => o.name.startsWith(p)) && !o.name.endsWith('_geo') && !o.name.endsWith('_pivot') && o !== root) parts.push(o);
  });
  if (!parts.length) return null;
  const box = new THREE.Box3();
  parts.forEach(o => box.expandByObject(o));
  if (box.isEmpty()) return null;
  const center = box.getCenter(new THREE.Vector3());
  // 实测（GLB 世界坐标）：未镜像时前灯 -X、镜像后（默认 mirror）车头 +X。
  // 铰链（前缘）在车头一侧 → 随镜像状态切换 min/max。?hinge=max/min 可手动指定。
  const mirrorOn = params.get("mirror") !== "0";
  const hingeParam = params.get("hinge");
  const hingeX = hingeParam === "max" ? box.max.x
              : hingeParam === "min" ? box.min.x
              : (mirrorOn ? box.max.x : box.min.x);
  const hingeWorld = new THREE.Vector3(hingeX, center.y, center.z);
  const parent = parts[0].parent;
  const pivot = new THREE.Group();
  pivot.name = prefix + '_pivot';
  parent.add(pivot);
  parent.updateWorldMatrix(true, false);
  pivot.position.copy(parent.worldToLocal(hingeWorld.clone()));
  parts.forEach(o => { if (!o.userData.__repivoted) { pivot.attach(o); o.userData.__repivoted = true; } });
  return pivot;
}

function markPart(root, name) {
  const norm = normalizePartName(name);
  // 四个车门：重定位铰链后，动画作用在 pivot 上
  const isDoor = /^[lr][fb]_door(_old|_new|_jichuban|_xingnengban)?$/.test(norm);
  let node = root.getObjectByName(norm) || root.getObjectByName(name);
  if (isDoor) {
    const pivoted = repivotDoor(root, norm);
    if (pivoted) node = pivoted;
  }
  if (!node) {
    root.traverse(o => {
      if (node) return;
      if (o.name && (o.name === norm || o.name.startsWith(norm))) node = o;
    });
  }
  if (!node) { console.warn("[model] Missing part", name); window.__missingParts = (window.__missingParts||[]).concat(name); return; }
  movableParts.set(norm, { node, basePosition: node.position.clone(), baseQuaternion: node.quaternion.clone() });
}

function setupMovableParts(root) {
  partNames.forEach((name) => markPart(root, name));
  const missing = window.__missingParts || [];
  console.log('[parts] 已装配 ' + movableParts.size + ' 个部件' + (missing.length ? '，缺失: ' + missing.join(',') : ''));
}

function setPartTarget(name, progress, transform = {}) {
  const norm = normalizePartName(name);
  const part = movableParts.get(norm);
  if (!part) return;
  const p = Math.max(0, Math.min(1, progress || 0));
  if (transform.rotation) {
    const [rx, ry, rz] = transform.rotation.map((v) => v * p);
    const e = new THREE.Euler(rad(rx), rad(ry), rad(rz), "XYZ"); // 关键：角度→弧度
    const q = new THREE.Quaternion().setFromEuler(e);
    part.node.quaternion.copy(part.baseQuaternion).multiply(q);
  }
  if (transform.position) {
    const [px, py, pz] = transform.position.map((v) => v * p);
    part.node.position.set(
      part.basePosition.x + px,
      part.basePosition.y + py,
      part.basePosition.z + pz
    );
  }
}

// ================= 官方 ActionList 校准的参数 =================
// 数据来自极氪 App 的 prod/json/config_*.json 的 ActionList（车型 001）：
//   door001:  Door_LF/RF/RB/LB open/close 绝对角度 (y 120/240/240/120, close 180)
//             Hood open x=-60 close x=0, Trunk open x=60 close x=0
//   glass001: Glass_LF/RF/RB/LB (Rotation,Move) init -> target
//   cover001: Cover_RF/LF (Rotation,Move) close -> open
// viewer 在 copyTransform 里做了 flipZ（左手系→右手系）并整体 ry=270，所以官方
// 的增量在 y/z 轴上取反。URL `?official=0` 可退回旧的手调数值做 A/B 对比。
const USE_OFFICIAL = params.get("official") !== "0";
const DOOR_SIGN = params.get("door") === "pos" ? 1 : -1; // 不勾 flipZ 导出的 GLB 需要取反

// 官方角度增量（度）—— 已按 viewer 的坐标约定取反
const PART_DELTA_OFFICIAL = {
  lf_door: [0, DOOR_SIGN * -60, 0],   // Door_LF: 120-180 = -60
  rf_door: [0, DOOR_SIGN * 60, 0],    // Door_RF: 240-180 = +60
  lb_door: [0, DOOR_SIGN * -60, 0],   // Door_LB: 120-180 = -60
  rb_door: [0, DOOR_SIGN * 60, 0],    // Door_RB: 240-180 = +60
  trunk_cheqi: [-60, 0, 0], // Trunk: 0 -> 60，flipZ 后取反 -60
  car_body_yinqingai: [60, 0, 0], // Hood: 0 -> -60，flipZ 后取反 +60
  car_body_chongdiankou: [0, 99.1, 17.7], // Cover_LF (001 充电口在左前): (180,0) -> (80.873,-17.678)，flipZ 后取反 y +99.1 z +17.7
};
// 车窗（Glass_LF/RF）：官方是 Rotation+Move 的 init -> target
const GLASS_MOVE_OFFICIAL = {
  lf_door_glass: [0, -0.42, 0],   // Glass_LF 近似下沉位移（官方 target: x -0.066 y 0.144 z -0.545）
  rf_door_glass: [0, -0.42, 0],
  lb_door_glass: [0, -0.34, 0],
  rb_door_glass: [0, -0.34, 0],
};
const GLASS_ROT_OFFICIAL = {
  lf_door_glass: [-20.4, 0, 0],   // Glass_LF: x 0 -> -20.439
  rf_door_glass: [13.9, 0, 0],    // Glass_RF: x 0 -> +13.903
};

function applyModelState(nextState, progress = appState.target) {
  const p = Math.max(0, Math.min(1, progress));
  const OFFICIAL = USE_OFFICIAL;
  // 车门：官方 Door_LF/RF/RB/LB 的 open-close 角度增量（按 viewer 坐标取反后
  // 为 ±60），旧手调值是 ±62/±56。
  if (OFFICIAL) {
    setPartTarget("lf_door" + VS, booleanState(nextState.doorDriverFront) ? p : 0, { rotation: PART_DELTA_OFFICIAL.lf_door });
    setPartTarget("rf_door" + VS, booleanState(nextState.doorPassengerFront) ? p : 0, { rotation: PART_DELTA_OFFICIAL.rf_door });
    setPartTarget("lb_door" + VS, booleanState(nextState.doorDriverRear) ? p : 0, { rotation: PART_DELTA_OFFICIAL.lb_door });
    setPartTarget("rb_door" + VS, booleanState(nextState.doorPassengerRear) ? p : 0, { rotation: PART_DELTA_OFFICIAL.rb_door });
  } else {
    setPartTarget("lf_door" + VS, booleanState(nextState.doorDriverFront) ? p : 0, { rotation: [0, 62, 0] });
    setPartTarget("rf_door" + VS, booleanState(nextState.doorPassengerFront) ? p : 0, { rotation: [0, -62, 0] });
    setPartTarget("lb_door" + VS, booleanState(nextState.doorDriverRear) ? p : 0, { rotation: [0, 56, 0] });
    setPartTarget("rb_door" + VS, booleanState(nextState.doorPassengerRear) ? p : 0, { rotation: [0, -56, 0] });
  }
  // 车窗（门玻璃）：官方是 Rotation+Move 的 init -> target
  if (OFFICIAL) {
    const wLF = (nextState.windows ?? nextState.windowDriverFront) ? p : 0;
    const wRF = (nextState.windows ?? nextState.windowPassengerFront) ? p : 0;
    const wLB = (nextState.windows ?? nextState.windowDriverRear) ? p : 0;
    const wRB = (nextState.windows ?? nextState.windowPassengerRear) ? p : 0;
    setPartTarget("lf_door_glass", wLF, { rotation: GLASS_ROT_OFFICIAL.lf_door_glass, position: GLASS_MOVE_OFFICIAL.lf_door_glass });
    setPartTarget("rf_door_glass", wRF, { rotation: GLASS_ROT_OFFICIAL.rf_door_glass, position: GLASS_MOVE_OFFICIAL.rf_door_glass });
    setPartTarget("lb_door_glass", wLB, { position: GLASS_MOVE_OFFICIAL.lb_door_glass });
    setPartTarget("rb_door_glass", wRB, { position: GLASS_MOVE_OFFICIAL.rb_door_glass });
  } else {
    setPartTarget("lf_door_glass", (nextState.windows ?? nextState.windowDriverFront) ? p : 0, { position: [0, -0.42, 0] });
    setPartTarget("rf_door_glass", (nextState.windows ?? nextState.windowPassengerFront) ? p : 0, { position: [0, -0.42, 0] });
    setPartTarget("lb_door_glass", (nextState.windows ?? nextState.windowDriverRear) ? p : 0, { position: [0, -0.34, 0] });
    setPartTarget("rb_door_glass", (nextState.windows ?? nextState.windowPassengerRear) ? p : 0, { position: [0, -0.34, 0] });
  }
  // 后备箱 / 引擎盖 / 充电口盖：官方 Trunk x=60、Hood x=-60、Cover_RF y/z
  if (OFFICIAL) {
    setPartTarget("trunk_cheqi", booleanState(nextState.backDoor) ? p : 0, { rotation: PART_DELTA_OFFICIAL.trunk_cheqi });
    setPartTarget("car_body_yinqingai", booleanState(nextState.hood) ? p : 0, { rotation: PART_DELTA_OFFICIAL.car_body_yinqingai });
    setPartTarget("car_body_chongdiankou", booleanState(nextState.chargePortFlapOpen || nextState.chargePortOpen) ? p : 0, { rotation: PART_DELTA_OFFICIAL.car_body_chongdiankou });
  } else {
    setPartTarget("trunk_cheqi", booleanState(nextState.backDoor) ? p : 0, { rotation: [-52, 0, 0] });
    setPartTarget("car_body_yinqingai", booleanState(nextState.hood) ? p : 0, { rotation: [42, 0, 0] });
    setPartTarget("car_body_chongdiankou", booleanState(nextState.chargePortFlapOpen || nextState.chargePortOpen) ? p : 0, { rotation: [0, -48, 0] });
  }
  // 锁车后视镜折叠（官方 ActionList 无 mirror 条目，保留手调值）
  const fold = booleanState(nextState.lock) ? p : 0;
  setPartTarget("lf_door_daochejing", fold, { rotation: [0, -36, 0] });
  setPartTarget("rf_door_daochejing", fold, { rotation: [0, 36, 0] });
}

// ================= 状态灯 chips =================
const chipDefs = [
  { key: "doorDriverFront", label: "左前门" },
  { key: "doorPassengerFront", label: "右前门" },
  { key: "doorDriverRear", label: "左后门" },
  { key: "doorPassengerRear", label: "右后门" },
  { key: "backDoor", label: "后备箱" },
  { key: "hood", label: "引擎盖" },
  { key: "chargePortFlapOpen", label: "充电口" },
  { key: "windows", label: "车窗" },
  { key: "sunroof", label: "天幕" },
  { key: "lock", label: "锁车", warn: true },
  { key: "heat", label: "加热" },
  { key: "vent", label: "通风" }
];
const chipEls = {};

function writeChips(s) {
  const nextSunroof = typeof s.sunroofOpenPercent === "number" && s.sunroofOpenPercent > 0;
  const nextHeat =
    [s.frontLeftSeatHeatLevel, s.frontRightSeatHeatLevel, s.rearLeftSeatHeatLevel, s.rearRightSeatHeatLevel].some(
      (v) => typeof v === "number" && v > 0
    ) || (typeof s.steeringWheelHeatLevel === "number" && s.steeringWheelHeatLevel > 0);
  const nextVent =
    [s.frontLeftSeatVentLevel, s.frontRightSeatVentLevel, s.rearLeftSeatVentLevel, s.rearRightSeatVentLevel].some(
      (v) => typeof v === "number" && v > 0
    );
  chipDefs.forEach((def) => {
    const el = chipEls[def.key];
    if (!el) return;
    let on = false;
    switch (def.key) {
      case "sunroof": on = nextSunroof; break;
      case "heat": on = nextHeat; break;
      case "vent": on = nextVent; break;
      default: on = booleanState(s[def.key]);
    }
    el.classList.toggle("on", on);
  });
}

function clearChips() { chipsEl.innerHTML = ""; Object.keys(chipEls).forEach(k => delete chipEls[k]); }

function createChip(label) {
  return createIndicatorChip(chipsEl, label);
}

function setupChips() {
  clearChips();
  chargeChipState.created = false;
  chargeChipState.lastHtml = "";
  chipDefs.forEach((def) => {
    const { dot } = createChip(def.label);
    dot.classList.toggle("warn", Boolean(def.warn));
    chipEls[def.key] = dot;
  });
}

function updateChargeChipContent(energyState, driveState) {
  if (!chargeChipState.created) return;
  const percent = Number(energyState.batteryLevel);
  const range = Number(energyState.range);
  const power = Number(energyState.chargePower);
  const addedKm = Number(energyState.addedRange);
  const mins = Number(energyState.remainingChargeTime);
  const parts = [];
  if (Number.isFinite(percent)) parts.push(`${percent.toFixed(0)}%`);
  if (Number.isFinite(range)) parts.push(`${range.toFixed(0)}km`);
  if (Number.isFinite(power)) parts.push(`${power.toFixed(1)}kW`);
  if (Number.isFinite(addedKm) && addedKm > 0.05) parts.push(`+${addedKm.toFixed(1)}km`);
  if (Number.isFinite(mins) && mins >= 1) parts.push(`${Math.round(mins)}min`);
  if (!parts.length && driveState) parts.push(driveState);
  const html = parts.join(" · ");
  if (html === chargeChipState.lastHtml) return;
  const chip = document.getElementById("chargeChip");
  const text = chip && chip.querySelector("span:last-child");
  if (text) text.textContent = html;
  chargeChipState.lastHtml = html;
}

function removeChargeChipDom() {
  const chip = document.getElementById("chargeChip");
  if (chip) chip.remove();
  chargeChipState.created = false;
  chargeChipState.lastHtml = "";
  chargeChipState.display = "none";
  chargeChipState.left = "";
  chargeChipState.top = "";
  chargeChipState.width = "";
  chargeChipState.height = "";
  chargeChipState.transform = "";
  chargeChipState.projected = false;
}

function buildChargeChip() {
  const { dot } = createChip("充电中");
  dot.classList.add("on");
  dot.id = "chargeDot";
  const chip = dot.parentElement;
  chip.id = "chargeChip";
  chip.style.position = "fixed";
  chip.style.display = "none";
  chargeChipState.created = true;
}

function positionChargeChip() {
  const chargeChipEl = document.getElementById("chargeChip");
  if (!chargeChipEl) return;
  const world = new THREE.Vector3(-1.78, 1.09, -1.45);
  if (modelRoot) world.applyMatrix4(modelRoot.matrixWorld);
  const projected = world.clone().project(camera);
  const sx = (projected.x * 0.5 + 0.5) * window.innerWidth;
  const sy = (-projected.y * 0.5 + 0.5) * window.innerHeight;
  chargeChipEl.style.left = `${Math.round(sx + 6)}px`;
  chargeChipEl.style.top = `${Math.round(sy - 30)}px`;
}

function syncChargeChip(energyState, driveState, dt) {
  const charging = energyState.chargeState === "charging" || energyState.chargeState === "preheating";
  if (!charging) { removeChargeChipDom(); return; }
  if (!chargeChipState.created) buildChargeChip();
  const chargeChipEl = document.getElementById("chargeChip");
  if (!chargeChipEl) return;
  chargeChipState.chargePortFlapOpen = energyState.chargePortFlapOpen;
  chargeChipEl.style.display = "inline-flex";
  positionChargeChip();
  updateChargeChipContent(energyState, driveState);
}

// ================= 材质重涂（001 命名适配） =================
function shouldSkipMeshMaterial(meshName, materialName) {
  if (/^qiandang_/i.test(meshName)) return true;
  if (/logo/i.test(materialName) && /deng/i.test(materialName)) return true;
  return false;
}

// v21 default: keep the exported Laya material colours/maps, but apply a few
// renderer-side calibration tweaks (our synthetic sky + Three PBR lighting are
// not identical to Laya's own shader/lighting).
function tuneImportedMaterials(o) {
  if (!o.isMesh) return;
  const mats = Array.isArray(o.material) ? o.material : [o.material];
  mats.forEach((m) => {
    if (!m || m.userData.__tuned) return;
    if (m.isMeshPhysicalMaterial && m.clearcoat > 0.5) {
      // carpaintURP paint: satin base + subtle clear coat (matches Laya view)
      m.metalness = 0.04;
      m.roughness = 0.55;
      m.clearcoat = 0.18;
      m.clearcoatRoughness = 0.25;
      m.envMapIntensity = 0.5;
    } else if (m.transparent) {
      // Glass/transparent lenses: the Laya build renders them dark, not sky-blue.
      m.metalness = 0.0;
      m.roughness = 0.35;
      m.envMapIntensity = 0.2;
      m.opacity = Math.min(1, m.opacity + 0.04);
    } else if (m.isMeshStandardMaterial && m.color.r < 0.05 && m.metalness < 0.3 && m.roughness < 0.2) {
      // Glossy black PBR trim: Laya smoothness=1 would otherwise become a
      // near-mirror in Three and reflect the whole sky; keep it dark satin.
      m.roughness = 0.35;
    }
    // The GLB contains mirrored/negative-scale door parts whose winding is
    // reversed: keep the previous restyle's DoubleSide safety net.
    m.side = THREE.DoubleSide;
    m.needsUpdate = true;
    m.userData.__tuned = true;
  });
}

function restyle001Material(o) {
  if (!o.isMesh) return;
  const meshName = (o.name || "").toLowerCase();
  const mats = Array.isArray(o.material) ? o.material : [o.material];
  mats.forEach((m, i) => {
    if (!m || m.userData.__restyled) return;
    const materialName = (m.name || "").toLowerCase();
    const key = `${meshName} ${materialName}`;
    if (shouldSkipMeshMaterial(meshName, materialName)) return;
    const cloned = m.clone();
    cloned.side = THREE.DoubleSide; // 负缩放镜像件(rf_door_new等)绕序反，双面渲染兜底
    // 001 车漆：车身主体 car_body_cheshen + 各部件 *_cheqi（车门漆/尾门漆等）
    // 车漆：覆盖件全名单（引擎盖yinqingai/后保houbao/侧裙cequn都补上）
    const isBlackPlastic = /black_plastic|_jichu|guan_?ban|lunmei|fangca|rod/i.test(key); // 注意:_A1只是分区标记不代表黑色,已移除
    const isRoof = /top_cheqi|cheqi_or_black_plastic|roof|chengxiang/i.test(key);
    const isHood = /yinqingai|_hood|hood/i.test(key);
    const isPaint = isHood || (!isBlackPlastic && !isRoof && /car_paint|cheshen|cheqi|youqi|yinqingai|houbao|baoxian|cequn/i.test(key));
    // 车灯（缺失件修复：灯罩基色为黑，需显式涂色否则黑车上不可见）
    const isHeadLight = /qiandadeng_light|headlamp|deng_pao/i.test(key) && !/glass|boli/i.test(key);
    const isTailLight = /weideng_red|weideng_light|weideng_yake/i.test(key);
    const isDoorGuard = /guard|fangca|xiaban/i.test(key);
    const isGlassTop = /top_glass|glass_top|tianmu|skylight/i.test(key);
    const isGlass = isGlassTop || /glass|boli|dangfeng/i.test(key);
    const isBlackRoof = isRoof; // 撞色黑顶
    const isTyre = /luntai|tyre|tire/i.test(key);
    const isWheelCenter = /lunguluosi|lunxin|hubcap|center/i.test(key);
    const isWheelMetal = /lungujinshu|lunguhei|rims|rim_|alloy/i.test(key);
    const isWheelDark = /wheel|wheelhub|lungu/i.test(key) && !isWheelMetal && !isWheelCenter;
    // 能量光刃三件式:银主辐 + 黑金属 + bianse撞色件
    const isGuangrenBianse = /guangreng_bianse/i.test(key);
    const isGuangrenSilver = /hub_metal_guangreng/i.test(key) && !/bianse/i.test(key);
    const isGuangrenBlack = /hub_black_metal_guangreng/i.test(key);
    // 幻影轮辐(来自 zeekr_001_wheels.glb)
    const isHuanyingSilver = /hub_metal_huguang|hub_metal_|huguanghuanying/i.test(key) && !/black/i.test(key) && !/guangreng/i.test(key);
    const isHuanyingGun = /hub_black_metal|black_metal_huguang/i.test(key) && !/guangreng/i.test(key);
    const isCaliper = /kaqian|qianzhi|caliper|shachepan_gaopei_plastic_red|sihuosai/i.test(key);
    const isInterior = /neishi(?!jingshu)|qinfu|_ins|_ins_|interior/i.test(key);
    const isInteriorMetal = /neishijingshu|interior_metal/i.test(key);
    if (isPaint) {
      cloned.map = null; cloned.needsUpdate = true;
      cloned.color.set("#e01e37"); // 龙血红亮版
      cloned.roughness = 0.36;
      cloned.metalness = 0.55; // 无环境贴图时高金属会发黑,降到0.55保颗粒感
    } else if (isHeadLight) {
      cloned.map = null; cloned.needsUpdate = true; // 去掉黑色灯罩贴图
      cloned.color.set("#e8ecf0");  // 大灯组:浅灰白灯罩(未点亮)
      cloned.roughness = 0.25;
      cloned.metalness = 0.3;
    } else if (isTailLight) {
      cloned.map = null; cloned.needsUpdate = true;
      cloned.color.set("#7a1518");  // 尾灯:深红
      cloned.roughness = 0.3;
      cloned.metalness = 0.4;
    } else if (isDoorGuard) {
      cloned.color.set("#1a1b1d");  // 门下饰板:亮黑塑料
      cloned.roughness = 0.45;
      cloned.metalness = 0.3;
    } else if (isBlackRoof) {
      cloned.map = null; cloned.needsUpdate = true;
      cloned.color.set("#101114"); // YOU版撞色车顶:亮黑
      cloned.roughness = 0.25;
      cloned.metalness = 0.6;
    } else if (isGlassTop) {
      cloned.color.set("#2f3b46");
      cloned.roughness = 0.12;
      cloned.metalness = 0.35;
    } else if (isGlass) {
      cloned.color.set("#111417");
      cloned.roughness = 0.18;
      cloned.metalness = 0.4;
    } else if (isTyre) {
      cloned.color.set("#0d0d0d");
      cloned.roughness = 0.92;
      cloned.metalness = 0.05;
    } else if (isWheelCenter) {
      cloned.color.set("#0b0b0c");
      cloned.roughness = 0.52;
      cloned.metalness = 0.92;
    } else if (isWheelMetal) {
      cloned.color.set("#34373a");
      cloned.roughness = 0.4;
      cloned.metalness = 1.0;
    } else if (isWheelDark) {
      cloned.color.set("#121315");
      cloned.roughness = 0.56;
      cloned.metalness = 0.95;
    } else if (isGuangrenBianse) {
      cloned.map = null; cloned.needsUpdate = true;
      cloned.color.set("#e01e37"); // 光刃撞色嵌件:车身同色龙血红
      cloned.roughness = 0.14;
      cloned.metalness = 0.7;
    } else if (isGuangrenSilver) {
      cloned.map = null; cloned.needsUpdate = true;
      cloned.color.set("#dadee0"); // 光刃主辐:高亮银
      cloned.roughness = 0.24;
      cloned.metalness = 0.7;
    } else if (isGuangrenBlack) {
      cloned.map = null; cloned.needsUpdate = true;
      cloned.color.set("#2a2c2e"); // 光刃黑金属:深枪灰
      cloned.roughness = 0.3;
      cloned.metalness = 0.65;
    } else if (isHuanyingSilver) {
      cloned.map = null; cloned.needsUpdate = true;
      cloned.color.set("#c8ccd0");  // 幻影轮辐:高亮银
      cloned.roughness = 0.28;
      cloned.metalness = 1.0;
    } else if (isHuanyingGun) {
      cloned.map = null; cloned.needsUpdate = true;
      cloned.color.set("#3c4043");  // 幻影轮辐:枪灰
      cloned.roughness = 0.35;
      cloned.metalness = 1.0;
    } else if (isCaliper) {
      cloned.color.set("#7a1f1f");
      cloned.roughness = 0.4;
      cloned.metalness = 0.45;
    } else if (isInterior) {
      cloned.color.set("#24262a");
      cloned.roughness = 0.74;
      cloned.metalness = 0.06;
    } else if (isInteriorMetal) {
      cloned.color.set("#b9bdc2");
      cloned.roughness = 0.36;
      cloned.metalness = 1.0;
    }
    if (Array.isArray(o.material)) o.material[i] = cloned; else o.material = cloned;
    cloned.userData.__restyled = true;
  });
}

// ================= 年款变体 & 轮毂变体 =================
function setupWheelVariant(root) {
  // YOU版=old年款：隐藏其他年款变体，避免新旧车门重叠；隐藏低配刹车盘
  root.traverse(o => {
    if (!o.name) return;
    const n = o.name;
    // 年款变体隐藏，但排除独立轮毂总成(001_Tire_*，命名自带 xingnengban 等字样)
    const isTirePrefab = /Tire|tire|_luntai|hub_shachepan/i.test(n);
    if (VARIANT === 'old') {
      if (!isTirePrefab && /_new|_jichuban|_xingnengban/i.test(n)) o.visible = false;
    } else {
      if (!isTirePrefab && /_old|_jichuban|_xingnengban/i.test(n)) o.visible = false;
    }
  });
}

function fitModel(root) {
  modelBox = new THREE.Box3().setFromObject(root);
  const size = modelBox.getSize(new THREE.Vector3());
  const center = modelBox.getCenter(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z);
  const target = 5.8;
  const scale = target / maxDim;
  root.scale.setScalar(scale);
  root.position.x = -center.x * scale;
  root.position.z = -center.z * scale;
  const scaledMinY = modelBox.min.y * scale;
  root.position.y = -scaledMinY + 0.02;
  document.body.style.setProperty("--shift-x", `${root.position.x.toFixed(2)}px`);
}

function handleModelMessage(payload) {
  mergeState(payload || {});
  if (state.displayTitle) modelNameEl.textContent = state.displayTitle;
  else if (state.modelName) modelNameEl.textContent = state.modelName;
  else if (state.model) modelNameEl.textContent = state.model;
  const energyState = { chargeState: state.chargeState, batteryLevel: state.batteryLevel, range: state.range, chargePower: state.chargePower, addedRange: state.addedKm, remainingChargeTime: state.remainingChargeTime, chargePortFlapOpen: state.chargePortFlapOpen };
  if (isDisplayMode()) {
    applyModelState(displayState(), displayProgress());
    writeChips(displayState());
    syncChargeChip(energyState, state.driveState, 0);
    return;
  }
  const dA = Math.abs(appState.target - appState.current);
  if (dA < 0.02) applyModelState(state, appState.target);
}

function loadOriginalModel() {
  mountScene();
  setStatus("正在加载模型…");
  const loader = new GLTFLoader();
  const paths = profile.modelFiles;
  const tryLoad = (i) => {
    if (i >= paths.length) {
      setStatus("未找到 " + profile.modelFiles.join(" / ") + (window.__glbError ? " | 错误: " + String(window.__glbError).slice(0, 300) : ""));
      return;
    }
    loader.load(paths[i], (gltf) => {
      const sceneRoot = gltf.scene || gltf.scenes[0];
      // 车头朝向：实测 ry=270 与极氪app一致（noflip版GLB）
      // 朝向：实时状态（无 display）默认 ry=0，display 展示模式默认 ry=270（与 displayCameraFor 配套）
      const ryDeg = Number(params.get("ry") || (displayMode ? "270" : "0"));
      baseRy = ryDeg * Math.PI / 180; // 赋值给模块级变量
      sceneRoot.rotation.y = baseRy;
      // 左右镜像修正：车头朝 -X 时“横向”是 Z 轴；若模型整体左右反了，
      // 用 ?mirror=1 额外对 Z 取反（默认不翻转）。
      // 镜像修正：默认对 X 取反（前后镜像）——?mirror=z 走 z 轴，?mirror=0 关闭
      const mirrorMode = params.get("mirror") || "0";
      if (mirrorMode === "x") sceneRoot.scale.x = -sceneRoot.scale.x;
      else if (mirrorMode === "z" || mirrorMode === "1") sceneRoot.scale.z = -sceneRoot.scale.z;
      scene.add(sceneRoot);
      modelRoot = sceneRoot;
      // 摘除展厅地台 car_Plane（否则包围盒以地台为底，车身悬空）
      const plane = sceneRoot.getObjectByName('car_Plane');
      if (plane) plane.removeFromParent();
      // v24: brake assemblies are chosen and pruned at export time
      // (hub_shachepan_* must stay visible). Only hide the old display props.
      sceneRoot.traverse(o => { if (/^Cylinder002|^Cube001/.test(o.name)) o.visible = false; });
      // ?geoflip=1：抵消 GLB 的镜像（等价于导出时不勾 flipZ）——把每个
      // 几何的 z 取反 + 翻转三角形绕序 + 法线 z 取反。
      if (params.get("geoflip") === "1") {
        sceneRoot.traverse(o => {
          if (!o.isMesh || !o.geometry) return;
          const g = o.geometry;
          const pos = g.getAttribute("position");
          if (pos) { for (let i=2;i<pos.array.length;i+=3) pos.array[i] = -pos.array[i]; pos.needsUpdate = true; }
          const nm = g.getAttribute("normal");
          if (nm) { for (let i=2;i<nm.array.length;i+=3) nm.array[i] = -nm.array[i]; nm.needsUpdate = true; }
          const idx = g.index;
          if (idx) { for (let i=0;i<idx.array.length;i+=3) { const t=idx.array[i+1]; idx.array[i+1]=idx.array[i+2]; idx.array[i+2]=t; } idx.needsUpdate = true; }
          g.computeBoundingBox(); g.computeBoundingSphere();
        });
      }
      setupMovableParts(sceneRoot);
      if (displayMode) applyModelState(displayState(), 1);
      setupWheelVariant(sceneRoot);
      sceneRoot.traverse(tuneImportedMaterials);
      if (RESTYLE) sceneRoot.traverse(restyle001Material);
      fitModel(sceneRoot);
      // 双加载：22寸轮毂 + 内饰（独立GLB，失败不影响主模型）
      const loadExtra = (url) => {
        new GLTFLoader().load(url, (g) => {
          const r = g.scene || g.scenes[0];
          // 不再额外旋转：r 挂在 sceneRoot 下已继承 baseRy，双重旋转会导致轮位跑偏
          r.rotation.y = 0;
          sceneRoot.add(r);
          r.traverse(tuneImportedMaterials);
          if (RESTYLE) r.traverse(restyle001Material);
          setStatus((displayMode ? (displayPresets[displayMode]?.title || "展示模式") : "实时状态") + ' + ' + url.split('/').pop().replace('.glb',''));
        }, undefined, () => {});
      };
      for (const extraUrl of profile.extraModelFiles || []) {
        loadExtra(extraUrl);
      }
      const _missing = window.__missingParts || [];
      // 车灯件诊断
      let _lampInfo = [];
      // 整车包围盒（对比参照）
      const _carBox = new THREE.Box3().setFromObject(sceneRoot);
      const _carC = _carBox.getCenter(new THREE.Vector3());
      _lampInfo.push('车中心(' + _carC.x.toFixed(1) + ',' + _carC.y.toFixed(1) + ',' + _carC.z.toFixed(1) + ')');
      // 引擎盖法线修正:该件绕序反致法线朝下,翻转恢复光照
      ['car_body_yinqingai_001','car_body_yinqingai_001_A1','car_body_yinqingai_002','car_body_yinqingai_003'].forEach(n => {
        const o = sceneRoot.getObjectByName(n);
        if (!o) return;
        o.traverse(m => {
          if (m.isMesh) {
            if (!m.geometry.getAttribute('normal')) m.geometry.computeVertexNormals();
            const nm = m.geometry.getAttribute('normal');
            for (let i=0;i<nm.array.length;i++) nm.array[i] = -nm.array[i];
            nm.needsUpdate = true;
          }
        });
      });
      ['car_body_yinqingai_001','car_body_yinqingai_001_A1','car_body_black_Hood_plastic'].forEach(n => {
        const o = sceneRoot.getObjectByName(n);
        if (!o) { _lampInfo.push('盖:' + n + '无'); return; }
        const m = o.isMesh ? o.material : (o.children[0] && o.children[0].material);
        const col = m && m.color ? '#' + m.color.getHexString() : '?';
        _lampInfo.push('盖:' + (o.visible ? '见' : '藏') + col);
      });
      ['qiandadeng_Light','qiandadeng_Light_white','qiandadeng_glass','weideng_glass','weideng_red_plastic'].forEach(n => {
        const o = sceneRoot.getObjectByName(n);
        if (!o) { _lampInfo.push(n + ':无'); return; }
        const b = new THREE.Box3().setFromObject(o);
        const s = b.getSize(new THREE.Vector3());
        const c = b.getCenter(new THREE.Vector3());
        _lampInfo.push(n + ':' + (o.visible ? '可见' : '隐藏') + ' ' + Math.max(s.x,s.y,s.z).toFixed(2) + 'm @(' + c.x.toFixed(1) + ',' + c.y.toFixed(1) + ',' + c.z.toFixed(1) + ')');
      });
      setStatus((displayMode ? (displayPresets[displayMode]?.title || "展示模式") : "实时状态")
        + ' | 部件 ' + movableParts.size + (_missing.length ? ' 缺:' + _missing.join(',') : '')
        + ' | 灯: ' + _lampInfo.join(' '));
      if (isDisplayMode()) { writeChips(displayState()); }
      startViewerLoop(renderer, animate);
    }, undefined, (err) => {
      const msg = String((err && (err.message || err)) || "未知");
      window.__glbError = (window.__glbError ? window.__glbError + " || " : "") + paths[i].split("/").pop() + ": " + msg.slice(0, 200);
      console.error("[glb-load-error]", paths[i], err);
      tryLoad(i + 1);
    });
  };
  tryLoad(0);
}

function animate() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const diff = appState.target - appState.current;
  if (Math.abs(diff) > 0.001) {
    appState.current += diff * Math.min(1, dt * 6.5);
    applyModelState(isDisplayMode() ? displayState() : state, appState.current);
  }
  appState.idleT += dt;
  if (modelRoot && !displayMode) {
    modelRoot.rotation.y = baseRy + Math.sin(appState.idleT * 0.3) * 0.02;
    modelRoot.position.x += Math.sin(appState.idleT * 0.5) * 0.0005;
  }
  controls.update();
  if (chargeChipState.created) positionChargeChip();
  const energyState = { chargeState: state.chargeState, batteryLevel: state.batteryLevel, range: state.range, chargePower: state.chargePower, addedRange: state.addedKm, remainingChargeTime: state.remainingChargeTime, chargePortFlapOpen: state.chargePortFlapOpen };
  syncChargeChip(energyState, state.driveState, dt);
  renderer.render(scene, camera);
}

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  resizeViewer(renderer, camera, w, h);
}
window.addEventListener("resize", resize);

bindViewerMessages(handleModelMessage);

loadOriginalModel();
