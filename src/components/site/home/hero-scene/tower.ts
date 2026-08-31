import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshStandardMaterial,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
} from "three";
import { PALETTE, TOWER, TOWER_HEIGHT, makeGlowTexture } from "./palette";

type Disposable = { dispose(): void };

/**
 * Isometric wireframe tower: outer frame + floor rings + mullions + elevator core,
 * two slightly scaled additive orange copies (fake bloom), translucent floor slabs and a
 * glass skin that catch the two rim lights, and the two glyph glows
 * (orange on the left face like the logo's "D", cyan on the right face like the "B").
 */
export function buildTower(): { group: Group; disposables: Disposable[] } {
  const group = new Group();
  const disposables: Disposable[] = [];
  const { width: W, depth: D, floors, floorHeight: FH, coreSize } = TOWER;
  const H = TOWER_HEIGHT;
  const hx = W / 2;
  const hz = D / 2;

  // ---- primary frame lines
  const frame: number[] = [];
  const push = (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => {
    frame.push(ax, ay, az, bx, by, bz);
  };
  const corners = [
    [-hx, -hz],
    [hx, -hz],
    [hx, hz],
    [-hx, hz],
  ] as const;
  for (const [x, z] of corners) push(x, 0, z, x, H, z);
  for (let f = 0; f <= floors; f++) {
    const y = f * FH;
    push(-hx, y, -hz, hx, y, -hz);
    push(hx, y, -hz, hx, y, hz);
    push(hx, y, hz, -hx, y, hz);
    push(-hx, y, hz, -hx, y, -hz);
  }

  // ---- secondary lines (mullions + core), dimmer
  const dim: number[] = [];
  const pushDim = (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => {
    dim.push(ax, ay, az, bx, by, bz);
  };
  pushDim(0, 0, -hz, 0, H, -hz);
  pushDim(0, 0, hz, 0, H, hz);
  pushDim(-hx, 0, 0, -hx, H, 0);
  pushDim(hx, 0, 0, hx, H, 0);
  const c = coreSize / 2;
  const coreH = H + FH * 0.35;
  const coreCorners = [
    [-c, -c],
    [c, -c],
    [c, c],
    [-c, c],
  ] as const;
  for (const [x, z] of coreCorners) pushDim(x, 0, z, x, coreH, z);
  for (const y of [0, coreH]) {
    pushDim(-c, y, -c, c, y, -c);
    pushDim(c, y, -c, c, y, c);
    pushDim(c, y, c, -c, y, c);
    pushDim(-c, y, c, -c, y, -c);
  }

  const frameGeo = new BufferGeometry();
  frameGeo.setAttribute("position", new Float32BufferAttribute(frame, 3));
  const dimGeo = new BufferGeometry();
  dimGeo.setAttribute("position", new Float32BufferAttribute(dim, 3));
  disposables.push(frameGeo, dimGeo);

  const edgeMat = new LineBasicMaterial({ color: PALETTE.edge, transparent: true, opacity: 0.85 });
  const dimMat = new LineBasicMaterial({ color: PALETTE.edgeDim, transparent: true, opacity: 0.42 });
  const glowMat = new LineBasicMaterial({
    color: PALETTE.orangeSoft,
    transparent: true,
    opacity: 0.26,
    blending: AdditiveBlending,
    depthWrite: false,
  });
  disposables.push(edgeMat, dimMat, glowMat);

  group.add(new LineSegments(frameGeo, edgeMat));
  group.add(new LineSegments(dimGeo, dimMat));
  const glow = new LineSegments(frameGeo, glowMat);
  glow.scale.setScalar(1.014);
  glow.position.y = -0.005;
  group.add(glow);
  const glow2 = new LineSegments(frameGeo, glowMat);
  glow2.scale.setScalar(1.03);
  glow2.position.y = -0.01;
  group.add(glow2);

  // ---- floor slabs: translucent, lit by the orange + cyan rim lights
  const slabGeo = new BoxGeometry(W * 0.96, 0.035, D * 0.96);
  const slabMat = new MeshStandardMaterial({
    color: 0x1a1d26,
    emissive: 0x0b0c11,
    metalness: 0.35,
    roughness: 0.45,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    side: DoubleSide,
  });
  disposables.push(slabGeo, slabMat);
  for (let f = 1; f <= floors; f++) {
    const slab = new Mesh(slabGeo, slabMat);
    slab.position.y = f * FH;
    group.add(slab);
  }
  // glass skin: near-invisible faces that pick up the tints
  const skinGeo = new BoxGeometry(W * 0.995, H, D * 0.995);
  const skinMat = new MeshStandardMaterial({
    color: 0x0f1219,
    metalness: 0.6,
    roughness: 0.3,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });
  disposables.push(skinGeo, skinMat);
  const skin = new Mesh(skinGeo, skinMat);
  skin.position.y = H / 2;
  group.add(skin);

  // ---- glyph glows (echo of the logo: orange on the left face, cyan on the right face)
  const tex = new CanvasTexture(makeGlowTexture(128, 0.08));
  tex.colorSpace = SRGBColorSpace;
  disposables.push(tex);
  const mkGlow = (color: number, opacity: number, size: number) => {
    const m = new SpriteMaterial({ map: tex, color, transparent: true, opacity, blending: AdditiveBlending, depthWrite: false });
    disposables.push(m);
    const s = new Sprite(m);
    s.scale.set(size, size, 1);
    return s;
  };
  const d = mkGlow(PALETTE.orange, 0.7, 1.5);
  d.position.set(-0.25, FH * 2.9, hz + 0.02);
  group.add(d);
  const dCore = mkGlow(PALETTE.orangeLight, 0.55, 0.5);
  dCore.position.copy(d.position);
  group.add(dCore);
  const b = mkGlow(PALETTE.cyan, 0.5, 1.15);
  b.position.set(hx + 0.02, FH * 1.25, 0.25);
  group.add(b);
  const bCore = mkGlow(PALETTE.cyanLight, 0.4, 0.38);
  bCore.position.copy(b.position);
  group.add(bCore);

  // ---- ground contact glow
  const contact = mkGlow(PALETTE.orange, 0.32, 5.5);
  contact.position.set(0, 0.02, 0);
  group.add(contact);

  return { group, disposables };
}
