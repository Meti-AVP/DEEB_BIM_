import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  Points,
  PointsMaterial,
  SRGBColorSpace,
} from "three";
import { PALETTE, TOWER_HEIGHT, makeGlowTexture, seeded } from "./palette";

type Disposable = { dispose(): void };

export type ParticleField = {
  points: Points;
  disposables: Disposable[];
  /** Advance the slow drift. `t` in seconds. */
  update(t: number): void;
};

/** ~700 softly glowing points drifting around the tower: mostly orange, a few cyan sparks. */
export function buildParticles(count = 720): ParticleField {
  const rnd = seeded(7);
  const positions = new Float32Array(count * 3);
  const base = new Float32Array(count * 3);
  const phase = new Float32Array(count);
  const speed = new Float32Array(count);
  const colors = new Float32Array(count * 3);
  const orange = new Color(PALETTE.orangeSoft);
  const orangeDim = new Color(PALETTE.orange).multiplyScalar(0.75);
  const cyan = new Color(PALETTE.cyan);
  const warm = new Color(PALETTE.edge).multiplyScalar(0.7);

  for (let i = 0; i < count; i++) {
    // annulus around the tower, denser near the base
    const a = rnd() * Math.PI * 2;
    const r = 1.9 + Math.pow(rnd(), 0.7) * 3.4;
    const y = -0.4 + Math.pow(rnd(), 1.4) * (TOWER_HEIGHT + 1.8);
    base[i * 3] = Math.cos(a) * r;
    base[i * 3 + 1] = y;
    base[i * 3 + 2] = Math.sin(a) * r;
    phase[i] = rnd() * Math.PI * 2;
    speed[i] = 0.25 + rnd() * 0.35;
    const k = rnd();
    const c = k < 0.05 ? cyan : k < 0.3 ? orange : k < 0.55 ? warm : orangeDim;
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  positions.set(base);

  const geo = new BufferGeometry();
  const posAttr = new BufferAttribute(positions, 3);
  geo.setAttribute("position", posAttr);
  geo.setAttribute("color", new BufferAttribute(colors, 3));
  const tex = new CanvasTexture(makeGlowTexture(32, 0.2));
  tex.colorSpace = SRGBColorSpace;
  const mat = new PointsMaterial({
    size: 0.11,
    map: tex,
    vertexColors: true,
    transparent: true,
    opacity: 1,
    sizeAttenuation: true,
    blending: AdditiveBlending,
    depthWrite: false,
  });
  const points = new Points(geo, mat);
  points.frustumCulled = false;

  return {
    points,
    disposables: [geo, mat, tex],
    update(t) {
      for (let i = 0; i < count; i++) {
        const p = phase[i] + t * speed[i];
        positions[i * 3 + 1] = base[i * 3 + 1] + Math.sin(p) * 0.16;
        positions[i * 3] = base[i * 3] + Math.cos(p * 0.6) * 0.05;
      }
      posAttr.needsUpdate = true;
    },
  };
}
