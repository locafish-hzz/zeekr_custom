/**
 * Shared Three.js viewer runtime: renderer, scene/camera/OrbitControls,
 * resize and the frame loop.  Model-specific lights, ground, camera values
 * and loading/material rules stay in each model's profile.js.
 */
import * as THREE from "three";
import { OrbitControls } from "three/addons/OrbitControls.js";

export function createRenderer(canvas, options = {}) {
  const params = {
    canvas,
    antialias: options.antialias ?? true,
    alpha: options.alpha ?? true,
  };
  if (options.powerPreference) {
    params.powerPreference = options.powerPreference;
  }
  const renderer = new THREE.WebGLRenderer(params);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, options.maxPixelRatio ?? 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  if (options.shadowMap) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = options.shadowMapType ?? THREE.PCFSoftShadowMap;
  }
  if (options.toneMapping !== undefined) {
    renderer.toneMapping = options.toneMapping;
    renderer.toneMappingExposure = options.toneMappingExposure ?? 1.0;
  }
  return renderer;
}

export function createViewerRuntime({
  canvas,
  renderer: rendererOptions = {},
  fog = null,
  camera = {},
  controls = {},
}) {
  const renderer = createRenderer(canvas, rendererOptions);
  const scene = new THREE.Scene();
  if (fog) {
    scene.fog = new THREE.Fog(fog.color, fog.near, fog.far);
  }
  const aspect = camera.aspect ?? window.innerWidth / Math.max(1, window.innerHeight);
  const cam = new THREE.PerspectiveCamera(
    camera.fov ?? 42,
    aspect,
    camera.near ?? 0.1,
    camera.far ?? 180,
  );
  if (Array.isArray(camera.position)) {
    cam.position.set(...camera.position);
  }
  const orbit = new OrbitControls(cam, canvas);
  const { target, ...settings } = controls;
  for (const [key, value] of Object.entries(settings)) {
    if (value !== undefined) orbit[key] = value;
  }
  if (Array.isArray(target)) {
    orbit.target.set(...target);
  }
  return { renderer, scene, camera: cam, controls: orbit };
}

export function resizeViewer(renderer, camera, width, height, updateStyle = true) {
  renderer.setSize(width, height, updateStyle);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}

export function startViewerLoop(renderer, frame) {
  renderer.setAnimationLoop(frame);
}
