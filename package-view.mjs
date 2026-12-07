import { Box3, DirectionalLight, Group, HemisphereLight, ACESFilmicToneMapping, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from './assets/three/three.module.min.js';
import { GLTFLoader } from './assets/three/GLTFLoader.js';

export async function loadPackage(view, initialProgress, modelPath = './assets/NUANCE_package.glb') {
  const canvas = view.querySelector('canvas');
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!context) throw new Error('WebGL 2 unavailable');

  const { scene: model } = await new GLTFLoader().loadAsync(new URL(modelPath, import.meta.url).href);
  model.traverse((object) => {
    if (!object.isMesh || !/^(Front artwork|Rear product|Erythritol recessed artwork|Erythritol printed rear)/.test(object.material.name)) return;
    object.material.polygonOffset = true;
    object.material.polygonOffsetFactor = -1;
    object.material.polygonOffsetUnits = -1;
  });
  const bounds = new Box3().setFromObject(model);
  const size = bounds.getSize(new Vector3());
  const subject = new Group();
  model.position.sub(bounds.getCenter(new Vector3()));
  subject.add(model);
  const scene = new Scene();
  const isMonkFruit = modelPath.endsWith("/nuance-monk-fruit.glb");
  const ambient = new HemisphereLight(0xfff5ec, 0xbc9e88, isMonkFruit ? 1.15 : .50);
  const key = new DirectionalLight(0xffedde, 2);
  const fill = new DirectionalLight(0xf1edff, .55);
  const rim = new DirectionalLight(0xffd6b3, .65);
  fill.position.set(-4, 2, 3);
  rim.position.set(2, 4, -5);
  scene.add(subject, ambient, key, fill, rim);

  // The uploaded models use different units, so clipping follows the package bounds.
  const camera = new PerspectiveCamera(34, 1, size.y / 2000, size.y * 80);
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = isMonkFruit ? 1.75 : 1;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65));
  const tangent = Math.tan(camera.fov * Math.PI / 360);
  let width = 0;
  let height = 0;
  let lastProgress = -1;
  let lastOrbit = 0;
  let lastPitch = 0;
  let lastFront = false;

  function render(progress, orbit = lastOrbit, pitch = lastPitch) {
    if (context.isContextLost()) return;
    const front = view.closest(".is-purchase-open") !== null;
    const nextWidth = view.clientWidth;
    const nextHeight = view.clientHeight;
    if (!nextWidth || !nextHeight) return;
    if (width === nextWidth && height === nextHeight && progress === lastProgress && orbit === lastOrbit && pitch === lastPitch && front === lastFront) return;
    if (width !== nextWidth || height !== nextHeight) {
      width = nextWidth;
      height = nextHeight;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    }
    lastProgress = progress;
    lastOrbit = orbit;
    lastPitch = pitch;
    lastFront = front;
    const faceDistance = size.z / 2 + Math.min(size.x / (2.2 * tangent * camera.aspect), size.y * .45 / (2 * tangent));
    const fullDistance = size.z / 2 + Math.max(size.y / (1.34 * tangent), size.x / (1.4 * tangent * camera.aspect));
    const distance = faceDistance + (fullDistance - faceDistance) * Math.pow(progress, .76);
    const yaw = front ? 0 : -.26 * progress + orbit;
    const focusY = front ? 0 : size.y * .22 * (1 - progress);
    camera.position.set(Math.sin(yaw) * distance, front ? 0 : focusY + size.y * .09 * progress * (1 - progress) + Math.sin(pitch) * distance, Math.cos(yaw) * distance);
    camera.lookAt(0, focusY, 0);

    // Keep the key above screen-right as its angle grazes different faces.
    const sweep = Math.sin(yaw + .55);
    const back = (1 - Math.cos(yaw)) / 2;
    const keyAngle = yaw + 1.03 + .32 * sweep;
    key.position.set(5 * Math.sin(keyAngle), 5.8 + (front ? 0 : pitch), 5 * Math.cos(keyAngle));
    key.intensity = 3.35 + 1.05 * sweep;
    fill.intensity = .21 + .14 * back;
    rim.intensity = .42 + .34 * back;
    renderer.render(scene, camera);
  }

  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    view.classList.remove('has-model');
  });
  canvas.addEventListener('webglcontextrestored', () => {
    const progress = lastProgress;
    lastProgress = -1;
    render(progress);
    view.classList.add('has-model');
  });
  render(initialProgress());
  view.classList.add('has-model');
  return render;
}
