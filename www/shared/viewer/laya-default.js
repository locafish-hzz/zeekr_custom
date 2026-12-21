/**
 * Generic default-configuration viewer for exported Laya car models.
 *
 * The per-model `profile.js` only supplies metadata + GLB candidates.  This
 * module intentionally has no model-specific part/material/wheel rules: those
 * stay in the dedicated 001/7X profile.js files until a new model is adapted.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/GLTFLoader.js";
import { defineModelProfile } from "./model-profile.js";
import { setText, setHidden } from "./ui.js";
import { createViewerRuntime, resizeViewer, startViewerLoop } from "./runtime.js";

function tuneDefaultLayaMaterials(o) {
  if (!o.isMesh) return;
  const mats = Array.isArray(o.material) ? o.material : [o.material];
  for (const m of mats) {
    if (!m || m.userData.__tuned) continue;
    if (m.isMeshPhysicalMaterial && m.clearcoat > 0.5) {
      m.metalness = 0.04;
      m.roughness = 0.55;
      m.clearcoat = 0.18;
      m.clearcoatRoughness = 0.25;
      m.envMapIntensity = 0.5;
    } else if (m.transparent) {
      m.metalness = 0.0;
      m.roughness = 0.35;
      m.envMapIntensity = 0.2;
      m.opacity = Math.min(1, m.opacity + 0.04);
    } else if (m.isMeshStandardMaterial && m.color.r < 0.05 && m.metalness < 0.3 && m.roughness < 0.2) {
      m.roughness = 0.35;
    }
    m.side = THREE.DoubleSide;
    m.needsUpdate = true;
    m.userData.__tuned = true;
  }
}

function buildSkyEnvironment(scene, renderer) {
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
    scene.environment = pmrem.fromEquirectangular(tex).texture;
    scene.environmentIntensity = 0.25;
    tex.dispose();
    pmrem.dispose();
  } catch (e) {
    console.warn("[sky-env] failed", e);
  }
}

function addDefaultLights(scene) {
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
  const topLight = new THREE.DirectionalLight(0xffffff, 0.5);
  topLight.position.set(0, 14, 0.01);
  scene.add(topLight);
}

function addContactShadow(scene) {
  const size = 256;
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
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
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.30, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(5.8, 3.0), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, 0.018, 0.05);
  mesh.renderOrder = 1;
  scene.add(mesh);
}

export function createDefaultLayaViewer(profileInput) {
  const profile = defineModelProfile(profileInput);
  document.title = `${profile.title} 3D`;
  setText("modelName", profile.title);
  setText("status", "正在加载模型…");
  const canvas = document.getElementById("stage");
  const params = new URLSearchParams(window.location.search);
  const cameraPos = [-5.057, 2.2, -4.761];
  const { renderer, scene, camera, controls } = createViewerRuntime({
    canvas,
    renderer: {
      alpha: true,
      antialias: true,
      toneMapping: THREE.ACESFilmicToneMapping,
      toneMappingExposure: 1.0,
    },
    camera: {
      fov: 42,
      aspect: window.innerWidth / Math.max(1, window.innerHeight),
      near: 0.1,
      far: 180,
      position: cameraPos,
    },
    controls: {
      enableDamping: true,
      dampingFactor: 0.08,
      enablePan: false,
      minDistance: 5.6,
      maxDistance: 13.2,
      minPolarAngle: 0.30,
      maxPolarAngle: 1.42,
      target: [0.2, 0.78, -0.23],
    },
  });
  renderer.setSize(window.innerWidth, window.innerHeight);
  buildSkyEnvironment(scene, renderer);
  addDefaultLights(scene);
  addContactShadow(scene);

  const loader = new GLTFLoader();
  const paths = profile.modelFiles || [];
  const errors = [];
  async function loadModel() {
    for (const path of paths) {
      try {
        const gltf = await loader.loadAsync(path);
        const root = gltf.scene || gltf.scenes[0];
        const box = new THREE.Box3().setFromObject(root);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());
        const scale = 5.8 / Math.max(size.x || 1, size.y || 1, size.z || 1);
        root.scale.setScalar(scale);
        root.position.set(-center.x * scale, -box.min.y * scale + 0.02, -center.z * scale);
        root.rotation.y = Number(params.get("ry") || "0") * Math.PI / 180;
        root.traverse(tuneDefaultLayaMaterials);
        scene.add(root);
        setHidden("missingModel", true);
        setText("status", `默认配置 | ${profile.id} | generator ${String(gltf.asset?.generator || "")}`);
        window.__glbError = null;
        return;
      } catch (err) {
        const msg = String((err && (err.message || err)) || "未知");
        errors.push(`${path}: ${msg.slice(0, 200)}`);
        console.error("[glb-load-error]", path, err);
      }
    }
    window.__glbError = errors.join(" || ");
    setHidden("missingModel", false);
    setText("missingPath", paths.join(" / "));
    setText("status", "未找到默认模型文件");
  }

  function animate() {
    controls.update();
    renderer.render(scene, camera);
  }
  function resize() {
    resizeViewer(renderer, camera, window.innerWidth, window.innerHeight);
  }
  window.addEventListener("resize", resize);
  startViewerLoop(renderer, animate);
  loadModel();
}
