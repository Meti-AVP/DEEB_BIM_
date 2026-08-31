import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, Group, LineBasicMaterial, LineSegments } from "three";
import { PALETTE, TOWER, seeded } from "./palette";

type Disposable = { dispose(): void };

/**
 * Thin circuit "base plate": a square outline, a faint grid and ~90 orthogonal traces
 * with 45-degree bends and small square end-nodes, avoiding the tower footprint.
 */
export function buildBase(): { group: Group; disposables: Disposable[]; hot: LineBasicMaterial } {
  const group = new Group();
  const disposables: Disposable[] = [];
  const rnd = seeded(20260827);
  const half = 3.6;
  const keep = Math.max(TOWER.width, TOWER.depth) / 2 + 0.35;
  const y = 0;

  // outline + inner rings
  const rings: number[] = [];
  for (const r of [half, half - 0.18, keep + 0.1]) {
    rings.push(-r, y, -r, r, y, -r, r, y, -r, r, y, r, r, y, r, -r, y, r, -r, y, r, -r, y, -r);
  }
  // faint grid
  const grid: number[] = [];
  const step = 0.6;
  for (let i = -half + step; i < half; i += step) {
    grid.push(-half, y, i, half, y, i, i, y, -half, i, y, half);
  }

  // traces
  const trace: number[] = [];
  const hotTrace: number[] = [];
  const seg = (arr: number[], ax: number, az: number, bx: number, bz: number) => arr.push(ax, y, az, bx, y, bz);
  const node = (arr: number[], x: number, z: number, s = 0.06) => {
    seg(arr, x - s, z - s, x + s, z - s);
    seg(arr, x + s, z - s, x + s, z + s);
    seg(arr, x + s, z + s, x - s, z + s);
    seg(arr, x - s, z + s, x - s, z - s);
  };
  const inside = (x: number, z: number) => Math.abs(x) < keep && Math.abs(z) < keep;
  const outside = (x: number, z: number) => Math.abs(x) > half - 0.25 || Math.abs(z) > half - 0.25;

  let made = 0;
  let guard = 0;
  while (made < 96 && guard++ < 2000) {
    const arr = rnd() < 0.14 ? hotTrace : trace;
    let x = (rnd() * 2 - 1) * (half - 0.4);
    let z = (rnd() * 2 - 1) * (half - 0.4);
    if (inside(x, z)) continue;
    const alongX = rnd() < 0.5;
    const dir = rnd() < 0.5 ? -1 : 1;
    const l1 = 0.35 + rnd() * 1.1;
    const bend = 0.22 + rnd() * 0.2;
    const l2 = 0.3 + rnd() * 1.0;
    const side = rnd() < 0.5 ? -1 : 1;
    const pts: [number, number][] = [[x, z]];
    if (alongX) {
      x += dir * l1;
      pts.push([x, z]);
      x += dir * bend;
      z += side * bend;
      pts.push([x, z]);
      x += dir * l2;
      pts.push([x, z]);
    } else {
      z += dir * l1;
      pts.push([x, z]);
      z += dir * bend;
      x += side * bend;
      pts.push([x, z]);
      z += dir * l2;
      pts.push([x, z]);
    }
    if (pts.some(([px, pz]) => inside(px, pz) || outside(px, pz))) continue;
    for (let i = 1; i < pts.length; i++) seg(arr, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1]);
    node(arr, pts[0][0], pts[0][1], 0.045);
    node(arr, pts[3][0], pts[3][1]);
    made++;
  }

  const mk = (data: number[], mat: LineBasicMaterial) => {
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(data, 3));
    disposables.push(g, mat);
    return new LineSegments(g, mat);
  };
  group.add(mk(rings, new LineBasicMaterial({ color: PALETTE.edge, transparent: true, opacity: 0.22 })));
  group.add(mk(grid, new LineBasicMaterial({ color: PALETTE.edgeDim, transparent: true, opacity: 0.08 })));
  group.add(mk(trace, new LineBasicMaterial({ color: PALETTE.edge, transparent: true, opacity: 0.3 })));
  const hot = new LineBasicMaterial({
    color: PALETTE.orangeSoft,
    transparent: true,
    opacity: 0.7,
    blending: AdditiveBlending,
    depthWrite: false,
  });
  group.add(mk(hotTrace, hot));
  return { group, disposables, hot };
}
