// Low-poly house model shared by the WebGL hero (via inline JSON written by build.mjs)
// and the static SVG fallback (reduced motion, no WebGL, no JavaScript).
// Faces are flat polygons; WebGL triangulates them, the SVG draws them with painter's ordering.

const C = {
  plinth: '#2E4A40', walls: '#EEE7D7', roof: '#C8995A', chimney: '#A87A44',
  door: '#1D3830', glass: '#F2CF8C', trunk: '#6B5134', leaf: '#4F7D66', leaf2: '#5E8E74', path: '#D9CCB0'
};

// Box helper: returns faces (outward winding, counter-clockwise seen from outside).
function box([x0, y0, z0], [x1, y1, z1], color, group, skipBottom = true) {
  const f = [
    [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], // front +z
    [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], // back -z
    [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], // right +x
    [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], // left -x
    [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], // top +y
    [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]] // bottom -y
  ];
  return (skipBottom ? f.slice(0, 5) : f).map((v) => ({ v, color, group }));
}
// Flat decal on an axis-aligned wall: axis 'z+' etc, rectangle in the other two axes.
function decal(axis, at, [a0, b0], [a1, b1], color, group, emissive = false) {
  let v;
  if (axis === 'z+') v = [[a0, b0, at], [a1, b0, at], [a1, b1, at], [a0, b1, at]];
  if (axis === 'z-') v = [[a1, b0, at], [a0, b0, at], [a0, b1, at], [a1, b1, at]];
  if (axis === 'x+') v = [[at, b0, a1], [at, b0, a0], [at, b1, a0], [at, b1, a1]];
  if (axis === 'x-') v = [[at, b0, a0], [at, b0, a1], [at, b1, a1], [at, b1, a0]];
  return { v, color, group, emissive, decal: true };
}
function cone(cx, cz, y0, y1, r, sides, color, group) {
  const faces = [];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2, b = ((i + 1) / sides) * Math.PI * 2;
    faces.push({ v: [[cx + r * Math.sin(a), y0, cz + r * Math.cos(a)], [cx + r * Math.sin(b), y0, cz + r * Math.cos(b)], [cx, y1, cz]], color, group });
  }
  const base = [];
  for (let i = sides - 1; i >= 0; i--) { const a = (i / sides) * Math.PI * 2; base.push([cx + r * Math.sin(a), y0, cz + r * Math.cos(a)]); }
  faces.push({ v: base, color, group });
  return faces;
}

export function houseFaces() {
  const W = 1, D = 0.75, H = 1.1, ridge = 1.72, eave = 1.02, over = 0.16, ez = D + over;
  const faces = [];
  faces.push(...box([-1.7, -0.14, -1.35], [1.7, 0, 1.35], C.plinth, 'plinth'));
  faces.push({ v: [[-0.22, 0.004, 1.35], [0.22, 0.004, 1.35], [0.22, 0.004, D], [-0.22, 0.004, D]], color: C.path, group: 'plinth', decal: true });
  faces.push(...box([-W, 0, -D], [W, H, D], C.walls, 'house'));
  // gables (walls colour) at both ends
  faces.push({ v: [[W, H, D], [W, H, -D], [W, ridge - 0.04, 0]], color: C.walls, group: 'house' });
  faces.push({ v: [[-W, H, -D], [-W, H, D], [-W, ridge - 0.04, 0]], color: C.walls, group: 'house' });
  // door and windows
  faces.push(decal('z+', D + 0.006, [-0.17, 0], [0.17, 0.64], C.door, 'house'));
  for (const x of [-0.72, 0.38]) faces.push(decal('z+', D + 0.006, [x, 0.42], [x + 0.34, 0.8], C.glass, 'house', true));
  for (const x of [-0.72, 0.38]) faces.push(decal('z-', -D - 0.006, [x, 0.42], [x + 0.34, 0.8], C.glass, 'house', true));
  faces.push(decal('x+', W + 0.006, [-0.2, 0.42], [0.2, 0.8], C.glass, 'house', true));
  faces.push(decal('x-', -W - 0.006, [-0.2, 0.42], [0.2, 0.8], C.glass, 'house', true));
  // chimney, drawn before the roof so the front slope covers its base
  faces.push(...box([0.42, 1.25, -0.48], [0.66, 1.98, -0.22], C.chimney, 'chimney'));
  // roof slopes (front +z, back -z) with overhang on all sides
  const rx = W + over;
  faces.push({ v: [[-rx, eave, ez], [rx, eave, ez], [rx, ridge, 0], [-rx, ridge, 0]], color: C.roof, group: 'roof' });
  faces.push({ v: [[rx, eave, -ez], [-rx, eave, -ez], [-rx, ridge, 0], [rx, ridge, 0]], color: C.roof, group: 'roof' });
  // fascia boards give the roof a visible thickness along the eaves and the gable rakes
  const t = 0.08, fas = C.chimney;
  faces.push({ v: [[-rx, eave - t, ez], [rx, eave - t, ez], [rx, eave, ez], [-rx, eave, ez]], color: fas, group: 'roof' });
  faces.push({ v: [[rx, eave - t, -ez], [-rx, eave - t, -ez], [-rx, eave, -ez], [rx, eave, -ez]], color: fas, group: 'roof' });
  for (const sx of [1, -1]) {
    const x = sx * rx;
    const front = [[x, eave - t, ez], [x, ridge - t, 0], [x, ridge, 0], [x, eave, ez]];
    const back = [[x, ridge - t, 0], [x, eave - t, -ez], [x, eave, -ez], [x, ridge, 0]];
    faces.push({ v: sx > 0 ? front : front.slice().reverse(), color: fas, group: 'roof' });
    faces.push({ v: sx > 0 ? back : back.slice().reverse(), color: fas, group: 'roof' });
  }
  // tree
  faces.push(...box([-1.36, 0, 0.74], [-1.24, 0.32, 0.86], C.trunk, 'tree'));
  faces.push(...cone(-1.3, 0.8, 0.26, 0.95, 0.32, 7, C.leaf, 'tree'));
  faces.push(...cone(-1.3, 0.8, 0.6, 1.25, 0.24, 7, C.leaf2, 'tree'));
  return faces;
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const r3 = (n) => Math.round(n * 1000) / 1000;
export const faceNormal = (v) => norm(cross(sub(v[1], v[0]), sub(v[2], v[0])));

// Flat arrays for WebGL: positions, normals, colours (rgb + emissive flag).
export function triangles(faces) {
  const p = [], n = [], c = [];
  for (const f of faces) {
    const nn = faceNormal(f.v);
    const col = [...hex(f.color), f.emissive ? 1 : 0];
    for (let i = 1; i < f.v.length - 1; i++) {
      for (const vert of [f.v[0], f.v[i], f.v[i + 1]]) { p.push(...vert.map(r3)); n.push(...nn.map(r3)); c.push(...col.map(r3)); }
    }
  }
  return { p, n, c };
}

// Shared camera and light, also used by hero3d.js (kept in sync by hand: same numbers).
export const CAMERA = { yaw: -0.62, pitch: 0.42, dist: 7.6, targetY: 0.62, fov: 30 };
export const LIGHT = norm([-0.45, 0.85, 0.55]);

export function svgFallback(faces, { yaw = CAMERA.yaw, pitch = CAMERA.pitch } = {}) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
  const rot = ([x, y, z]) => { const x1 = cy * x + sy * z, z1 = -sy * x + cy * z; return [x1, cp * y - sp * z1, sp * y + cp * z1]; };
  const toView = (v) => { const [x, y, z] = rot(v); return [x, y - CAMERA.targetY * cp, z - CAMERA.dist - CAMERA.targetY * sp]; };
  const f = 1 / Math.tan((CAMERA.fov * Math.PI) / 360);
  const S = 160; // half the image height, matching WebGL's projection for the same aspect ratio
  const proj = ([x, y, z]) => [r3(200 + (S * f * x) / -z), r3(160 - (S * f * y) / -z)];
  const order = { plinth: 0, house: 1, chimney: 2, roof: 3 };
  const prepared = faces
    .map((face, i) => {
      const vv = face.v.map(toView);
      const nn = norm(rot(faceNormal(face.v)));
      const centre = vv.reduce((a, b) => [a[0] + b[0] / vv.length, a[1] + b[1] / vv.length, a[2] + b[2] / vv.length], [0, 0, 0]);
      const visible = dot(nn, [-centre[0], -centre[1], -centre[2]]) > 0;
      const k = face.emissive ? 1 : Math.min(1.05, 0.52 + 0.58 * Math.max(0, dot(nn, LIGHT)));
      const rgb = hex(face.color).map((x) => Math.round(Math.min(255, x * 255 * k)));
      return { i, face, vv, centre, visible, fill: `rgb(${rgb.join(',')})` };
    })
    .filter((p) => p.visible);
  // Houses and the tree are ordered by distance; inside the house a fixed order keeps the roof over the chimney base.
  const groupDepth = (g) => { const items = prepared.filter((p) => p.face.group === g); return items.reduce((a, p) => a + p.centre[2], 0) / items.length; };
  const houseDepth = groupDepth('house'), treeDepth = groupDepth('tree');
  const rank = (p) => {
    const g = p.face.group;
    if (g === 'plinth') return [0, p.face.decal ? 1 : 0, 0];
    if (g === 'tree') return [treeDepth < houseDepth ? 1 : 2, 0, p.centre[2]];
    return [treeDepth < houseDepth ? 2 : 1, order[g] + (p.face.decal ? 0.5 : 0), p.centre[2]];
  };
  prepared.sort((a, b) => { const ra = rank(a), rb = rank(b); return ra[0] - rb[0] || ra[1] - rb[1] || ra[2] - rb[2]; });
  const polys = prepared.map((p) => `<polygon points="${p.vv.map(proj).map((q) => q.join(',')).join(' ')}" fill="${p.fill}" stroke="${p.fill}" stroke-width="0.6" stroke-linejoin="round"/>`).join('');
  return `<svg class="house-svg" viewBox="0 0 400 320" role="img" aria-label="Illustration of a small house with lit windows">${polys}</svg>`;
}
