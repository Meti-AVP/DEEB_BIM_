import {
  AmbientLight,
  DirectionalLight,
  Fog,
  Group,
  MathUtils,
  PerspectiveCamera,
  Scene,
  Vector3,
  WebGLRenderer,
} from "three";
import { PALETTE, TOWER_HEIGHT } from "./palette";
import { buildTower } from "./tower";
import { buildBase } from "./base";
import { buildParticles } from "./particles";

export type HeroSceneOptions = {
  /** Static single frame, no RAF loop, no parallax. */
  reducedMotion: boolean;
  /** Called once when the WebGL context is lost; the caller swaps in the image fallback. */
  onContextLost: () => void;
};

export type HeroSceneHandle = {
  dispose(): void;
  /** Frames rendered so far (exposed for perf checks: the loop must stop when offscreen). */
  readonly frames: number;
};

const MAX_ROTATION_SPEED = MathUtils.degToRad(4); // rad / s (spec cap is 8 deg/s; calmer is better)
const VIEW_DIR = new Vector3(1, 0.82, 1).normalize();
const LOOK_AT = new Vector3(0, TOWER_HEIGHT * 0.36, 0);

/**
 * Vanilla three.js runtime for the hero. Everything (renderer, geometries, materials, textures,
 * observers, listeners) is torn down in `dispose()`. Returns `null` when WebGL is unavailable.
 */
export function createHeroScene(canvas: HTMLCanvasElement, opts: HeroSceneOptions): HeroSceneHandle | null {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
      failIfMajorPerformanceCaveat: false,
    });
  } catch {
    return null;
  }

  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const finePointer = window.matchMedia("(pointer: fine)").matches;
  const dprCap = coarse ? 1 : 1.5;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
  renderer.setClearColor(0x000000, 0);

  const scene = new Scene();
  scene.fog = new Fog(PALETTE.surface0, 7.5, 14.5);

  const camera = new PerspectiveCamera(30, 1, 0.1, 40);

  // ---- lights: orange rim from the left/back, cyan key from the opposite side
  scene.add(new AmbientLight(0xffffff, 0.35));
  const orangeLight = new DirectionalLight(PALETTE.orangeSoft, 2.6);
  orangeLight.position.set(-4, 3.5, 5);
  scene.add(orangeLight);
  const cyanLight = new DirectionalLight(PALETTE.cyan, 1.6);
  cyanLight.position.set(5, 4.5, -3);
  scene.add(cyanLight);

  // ---- content
  const world = new Group();
  scene.add(world);
  const tower = buildTower();
  const base = buildBase();
  const particles = buildParticles(coarse ? 420 : 720);
  world.add(tower.group, base.group, particles.points);
  world.rotation.y = MathUtils.degToRad(-12);

  // ---- sizing
  let width = 1;
  let height = 1;
  const fit = () => {
    const rect = canvas.getBoundingClientRect();
    width = Math.max(1, Math.round(rect.width));
    height = Math.max(1, Math.round(rect.height));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // keep the tower fully framed on portrait / narrow boxes
    const dist = 11.2 * (camera.aspect < 1.05 ? 1.05 / camera.aspect : 1);
    camera.position.copy(VIEW_DIR).multiplyScalar(dist);
    camera.lookAt(LOOK_AT);
    camera.updateProjectionMatrix();
  };
  fit();

  // ---- state
  let frames = 0;
  let raf = 0;
  let running = false;
  let visible = true;
  let disposed = false;
  let last = performance.now();
  let elapsed = 0;
  const parallax = { x: 0, y: 0, tx: 0, ty: 0 };
  let scrollTilt = 0;
  const camBase = new Vector3();

  const render = () => {
    camBase.copy(camera.position);
    // parallax: rotate the camera a few degrees around the look-at point
    const yaw = parallax.x * MathUtils.degToRad(3.5);
    const pitch = -parallax.y * MathUtils.degToRad(2.5);
    const p = camera.position.clone().sub(LOOK_AT);
    p.applyAxisAngle(new Vector3(0, 1, 0), yaw);
    const right = new Vector3().crossVectors(p, new Vector3(0, 1, 0)).normalize();
    p.applyAxisAngle(right, pitch);
    camera.position.copy(p.add(LOOK_AT));
    camera.lookAt(LOOK_AT);
    renderer.render(scene, camera);
    camera.position.copy(camBase);
    frames++;
  };

  const tick = (now: number) => {
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    elapsed += dt;

    world.rotation.y += MAX_ROTATION_SPEED * dt;
    tower.group.position.y = Math.sin(elapsed * (Math.PI * 2) / 6) * 0.05;
    tower.group.rotation.y = scrollTilt;
    particles.points.rotation.y -= MAX_ROTATION_SPEED * 0.35 * dt;
    particles.update(elapsed);
    base.hot.opacity = 0.55 + Math.sin(elapsed * 1.4) * 0.18;

    // ease the pointer parallax
    parallax.x += (parallax.tx - parallax.x) * Math.min(1, dt * 4);
    parallax.y += (parallax.ty - parallax.y) * Math.min(1, dt * 4);

    render();
    raf = requestAnimationFrame(tick);
  };

  const start = () => {
    if (running || disposed || opts.reducedMotion) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(tick);
  };
  const stop = () => {
    running = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  };
  const sync = () => {
    if (visible && !document.hidden) start();
    else stop();
  };

  // ---- observers + listeners
  const ro = new ResizeObserver(() => {
    fit();
    if (!running) render();
  });
  ro.observe(canvas);

  const io = new IntersectionObserver(
    (entries) => {
      visible = entries.some((e) => e.isIntersecting);
      sync();
    },
    { threshold: 0.02 },
  );
  io.observe(canvas);

  const onVisibility = () => sync();
  document.addEventListener("visibilitychange", onVisibility);

  const onMove = (e: PointerEvent) => {
    parallax.tx = (e.clientX / window.innerWidth - 0.5) * 2;
    parallax.ty = (e.clientY / window.innerHeight - 0.5) * 2;
  };
  const onLeave = () => {
    parallax.tx = 0;
    parallax.ty = 0;
  };
  if (finePointer && !opts.reducedMotion) {
    window.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);
  }

  const onScroll = () => {
    scrollTilt = MathUtils.degToRad(Math.min(18, window.scrollY * 0.035));
  };
  if (!opts.reducedMotion) window.addEventListener("scroll", onScroll, { passive: true });

  const onLost = (e: Event) => {
    e.preventDefault();
    stop();
    opts.onContextLost();
  };
  canvas.addEventListener("webglcontextlost", onLost);

  // first frame (also the only frame under reduced motion)
  render();
  sync();

  return {
    get frames() {
      return frames;
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      stop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("scroll", onScroll);
      canvas.removeEventListener("webglcontextlost", onLost);
      for (const d of [...tower.disposables, ...base.disposables, ...particles.disposables]) d.dispose();
      scene.clear();
      renderer.dispose();
    },
  };
}
