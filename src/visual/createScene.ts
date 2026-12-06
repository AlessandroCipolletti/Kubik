import * as THREE from "three";
import {
  getViewportSize,
  isCoarsePointer,
  onViewportChange,
} from "./viewport";

export interface SceneBundle {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  /** Call after adding the cube if you need an immediate reframe. */
  reframe: () => void;
  setCubeScale: (size: number) => void;
  dispose: () => void;
}

let cubeScale = 3;

function fitCamera(camera: THREE.PerspectiveCamera, width: number, height: number): void {
  const aspect = width / Math.max(height, 1);
  camera.aspect = aspect;

  // Portrait phones: wider FOV + pull back so the cube clears the HUD.
  // Landscape / desktop: tighter cinematic framing.
  let fov: number;
  let distance: number;
  let targetY: number;

  if (aspect < 0.7) {
    fov = 50;
    distance = 12.2;
    targetY = -0.55;
  } else if (aspect < 1) {
    fov = 46;
    distance = 11.0;
    targetY = -0.35;
  } else if (aspect < 1.3) {
    fov = 44;
    distance = 9.6;
    targetY = 0.05;
  } else {
    fov = 42;
    distance = 9.0;
    targetY = 0.1;
  }

  // Larger NxN cubes keep a ~3-unit footprint, but pull back slightly for clarity.
  distance *= 0.9 + cubeScale * 0.035;

  camera.fov = fov;
  const dir = new THREE.Vector3(0.58, 0.44, 0.68).normalize();
  camera.position.copy(dir.multiplyScalar(distance));
  camera.lookAt(0, targetY, 0);
  camera.updateProjectionMatrix();
}

export function createScene(canvas: HTMLCanvasElement): SceneBundle {
  const coarse = isCoarsePointer();
  const { width, height } = getViewportSize();

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: !coarse,
    alpha: true,
    powerPreference: coarse ? "low-power" : "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, coarse ? 1.5 : 2));
  renderer.setSize(width, height, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(42, width / Math.max(height, 1), 0.1, 100);
  fitCamera(camera, width, height);

  const hemi = new THREE.HemisphereLight(0xb9c7e0, 0x1a1f2b, 1.15);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xfff2dd, 2.2);
  key.position.set(6, 10, 4);
  key.castShadow = true;
  const shadowSize = coarse ? 1024 : 2048;
  key.shadow.mapSize.set(shadowSize, shadowSize);
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 30;
  key.shadow.camera.left = -8;
  key.shadow.camera.right = 8;
  key.shadow.camera.top = 8;
  key.shadow.camera.bottom = -8;
  key.shadow.bias = -0.0002;
  scene.add(key);

  const fill = new THREE.DirectionalLight(0x8eb7ff, 0.55);
  fill.position.set(-5, 3, -2);
  scene.add(fill);

  const rim = new THREE.DirectionalLight(0x7fd0c5, 0.35);
  rim.position.set(-2, 1, 6);
  scene.add(rim);

  const ground = new THREE.Mesh(
    new THREE.CircleGeometry(4.5, coarse ? 48 : 64),
    new THREE.ShadowMaterial({ opacity: 0.35 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -1.75;
  ground.receiveShadow = true;
  scene.add(ground);

  const reframe = () => {
    const size = getViewportSize();
    camera.aspect = size.width / Math.max(size.height, 1);
    fitCamera(camera, size.width, size.height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, isCoarsePointer() ? 1.5 : 2));
    renderer.setSize(size.width, size.height, false);
  };

  const stopViewport = onViewportChange(reframe);

  return {
    renderer,
    scene,
    camera,
    reframe,
    setCubeScale: (size: number) => {
      cubeScale = size;
      reframe();
    },
    dispose: () => {
      stopViewport();
      renderer.dispose();
    },
  };
}
