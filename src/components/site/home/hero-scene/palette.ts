/** Zandvoort palette used by the hero scene (kept in sync with globals.css tokens). */
export const PALETTE = {
  surface0: 0x07080c,
  edge: 0xf5f2ee,
  edgeDim: 0x8b857d,
  orange: 0xff5a2a,
  orangeSoft: 0xff7a4f,
  orangeLight: 0xffc7b0,
  cyan: 0x22d3ee,
  cyanLight: 0xbdf3fb,
} as const;

/** Tower proportions (mirrors the logo mark: 3 visible faces, 4 floors, one mullion per half-face). */
export const TOWER = {
  width: 2,
  depth: 2,
  floors: 4,
  floorHeight: 0.78,
  coreSize: 0.72,
} as const;

export const TOWER_HEIGHT = TOWER.floors * TOWER.floorHeight;

/** Tiny deterministic PRNG so the base plate / point cloud look the same on every load. */
export function seeded(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Soft radial dot texture drawn on a canvas (no external assets). */
export function makeGlowTexture(size = 64, inner = 0.15): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  if (ctx) {
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(inner, "rgba(255,255,255,0.85)");
    g.addColorStop(0.5, "rgba(255,255,255,0.22)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  return c;
}
