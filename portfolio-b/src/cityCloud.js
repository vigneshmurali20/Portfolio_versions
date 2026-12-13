// Hero and page backdrop: the city as a scanned point cloud.
//
// Every building is built from points, the way a lidar scan reads: crisp edge
// lines, a window lattice with floor lines and a few lit windows, roof equipment,
// antennas. The ground carries dotted avenues, rings, overpasses, a river and
// parks. One Points draw call, one fixed budget, plus a ground plate.
//
// Interaction: the pointer sends ripples through the city and picks the building
// under it (it lights up and a tag reads out its height). Every few seconds one
// or two towers light up on their own. Scrolling ignites the whole city outward
// before a section hands over.
//
// Flight: under the loader the camera skims the towers, then climbs to the
// oblique view and turns slowly on its own axis.
//
// Technique borrowed from a LiDAR-style template audited for this site: primitives
// that sample edges, lattices and lines into one budgeted buffer, small
// fixed-size points with strong edge density, per-point colour and pulse, shader
// scan bands and ripples. All data and code here are our own.
//
// Units: the scene lives in half the hero height (the field is scaled to it).
// The camera sits 3.73 units in front of the origin with a 30deg fov.
export function createHeroWorld({ THREE, scene, reduced }) {
  const field = new THREE.Group();
  field.name = 'hero-city-cloud';
  scene.add(field);

  const mobile = matchMedia('(max-width: 860px)').matches;
  const CAM = 1 / Math.tan(Math.PI / 12);

  let seed = 20261205;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

  // map: XZ ground, towers up +Y. Z wraps so the flight never ends. Sizes are whole
  // multiples of the avenue spacing so the wrap seam stays on the grid.
  const P = mobile ? 0.19 : 0.14;
  const HS = P / 0.085; // heights scale with the block pitch
  const COLS = 9 * (mobile ? 5 : 8), ROWS = 8 * (mobile ? 4 : 6);
  const W = COLS * P, D = ROWS * P;
  const TAU = Math.PI * 2;
  const riverX = (z) => 1.5 + 0.8 * Math.sin((TAU * z) / D) + 0.28 * Math.sin((TAU * 2 * z) / D + 1.1);
  const DT = { x: 0.35, z: -0.1, r: 1.35 }; // downtown

  const COOL = [0.5, 0.74, 1], ICE = [0.82, 0.93, 1], CYAN = [0.2, 0.88, 1];
  const MAG = [1, 0.3, 0.72], ORG = [1, 0.55, 0.22], YEL = [1, 0.86, 0.3], LIME = [0.65, 0.95, 0.4];

  // ---------- layout: buildings as stacked boxes sharing an id ----------
  const parts = [], bld = [];
  let nid = 0;
  const coreAt = (x, z) => { const dd = Math.hypot((x - DT.x) / DT.r, (z - DT.z) / (DT.r * 0.9)); return Math.exp(-dd * dd * 1.6); };
  const riverNear = (x, z, m) => Math.abs(x - riverX(z)) < m;
  const styles = new Map(), parks = [];
  const styleOf = (bi, bj) => {
    const k = bi * 1000 + bj;
    if (!styles.has(k)) {
      const cx = (bi * 9 + 5) * P - W / 2, cz = (bj * 8 + 4.5) * P - D / 2;
      const r = rnd();
      const st = coreAt(cx, cz) > 0.22 || riverNear(cx, cz, 0.7) ? 0 : r < 0.16 ? 1 : r < 0.27 ? 2 : 0;
      if (st === 2) parks.push([bi * 9 * P - W / 2 + P * 1.2, bj * 8 * P - D / 2 + P * 1.2, (bi * 9 + 9) * P - W / 2 - P * 0.2, (bj * 8 + 8) * P - D / 2 - P * 0.2]);
      styles.set(k, st);
    }
    return styles.get(k);
  };
  const part = (id, x, z, w, h, d, t, glow, kind) => parts.push({ id, x, z, w, h, d, t, glow, kind });
  for (let i = 0; i < COLS; i++) {
    for (let j = 0; j < ROWS; j++) {
      if (i % 9 === 0 || j % 8 === 0) continue;
      const bi = Math.floor(i / 9), bj = Math.floor(j / 8), st = styleOf(bi, bj);
      const x = (i + 0.5) * P - W / 2, z = (j + 0.5) * P - D / 2;
      if (st === 2) continue;
      if (st === 1) {
        if (i % 9 !== 1 || j % 8 !== 1) continue;
        const cx = (bi * 9 + 5) * P - W / 2, cz = (bj * 8 + 4.5) * P - D / 2;
        const t = rnd() < 0.3 ? CYAN : COOL, id = nid++;
        part(id, cx, cz, P * 7.2, (0.012 + rnd() * 0.012) * HS, P * 6.2, t, 0, 'slab');
        for (let k = 0; k < 3; k++) part(id, cx + (rnd() - 0.5) * P * 4.2, cz + (rnd() - 0.5) * P * 3.4, P * (1.2 + rnd() * 1.6), (0.03 + rnd() * 0.05) * HS, P * (1.2 + rnd() * 1.4), t, 0, 'box');
        continue;
      }
      if (riverNear(x, z, 0.16) || rnd() < 0.05) continue;
      const core = coreAt(x, z);
      let h = 0.02 + rnd() * rnd() * 0.075 + core * rnd() * rnd() * 0.5;
      if (core > 0.55 && rnd() < 0.08) h += 0.25 + rnd() * 0.25; // spires
      const w = P * (0.66 + rnd() * 0.26), d = P * (0.66 + rnd() * 0.26);
      const tall = Math.min(1, h / 0.34);
      h *= HS;
      const glow = Math.min(1, (core > 0.3 ? 0.25 + core * 0.35 : 0) * (0.3 + 0.7 * tall) + (tall > 0.6 ? 0.55 : 0));
      const r = rnd();
      const t = r < 0.05 ? MAG : r < 0.09 ? ORG : r < 0.2 ? CYAN : tall > 0.5 ? ICE : COOL;
      const id = nid++;
      if (h > 0.075 * HS) { // podium plus a set-back tower
        part(id, x, z, w, h * 0.42, d, t, glow * 0.4, 'box');
        part(id, x, z, w * 0.68, h, d * 0.68, t, glow, 'tower');
      } else part(id, x, z, w, h, d, t, glow * 0.5, 'box');
      bld.push({ id, x, z, h, glow });
    }
  }

  // ---------- point budget ----------
  const BUDGET = mobile ? 70000 : 230000;
  const FIXED = mobile ? 14000 : 52000;           // roads, rings, river, ground dots
  const target = BUDGET - FIXED;
  let lam = mobile ? 70 : 120, cell = mobile ? 0.026 : 0.0145;
  {
    let est = 0;
    for (const p of parts) {
      const E = 4 * (p.w + p.d) + 4 * p.h, A = 2 * (p.w + p.d) * p.h;
      est += lam * E + Math.min(400, 0.55 * A / (cell * cell)) + 0.4 * p.w * p.d / (cell * cell * 2.2);
    }
    const f = Math.min(1.7, Math.max(0.12, target / (est * 0.6))); // 0.6: the estimate runs high, lattice cells are skipped and clipped
    lam *= f; cell /= Math.sqrt(f);
  }

  // ---------- point writer ----------
  const A = { pos: [], col: [], meta: [], id: [], zc: [], glow: [], kind: [] };
  const emit = (x, y, z, zc, c, a, size, pulse, id, glow, kind) => {
    A.pos.push(x, y, z); A.col.push(c[0], c[1], c[2], a); A.meta.push(size, pulse);
    A.id.push(id); A.zc.push(zc); A.glow.push(glow); A.kind.push(kind);
  };
  const edgeLine = (x0, y0, z0, x1, y1, z1, zc, c, a, size, id, glow) => {
    const len = Math.hypot(x1 - x0, y1 - y0, z1 - z0), n = Math.max(2, Math.round(len * lam));
    for (let k = 0; k < n; k++) { const u = (k + 0.5) / n; emit(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, z0 + (z1 - z0) * u, zc, c, a, size, 0, id, glow, 1); }
  };
  // building outlines are real lines (as in the reference), not dotted points
  const L = { pos: [], col: [], id: [], zc: [], glow: [] };
  const lineSeg = (x0, y0, z0, x1, y1, z1, zc, c, a, id, glow) => {
    L.pos.push(x0, y0, z0, x1, y1, z1);
    for (let k = 0; k < 2; k++) { L.col.push(c[0], c[1], c[2], a); L.id.push(id); L.zc.push(zc); L.glow.push(glow); }
  };
  const boxEdges = (p, y0, y1, a) => {
    const x0 = p.x - p.w / 2, x1 = p.x + p.w / 2, z0 = p.z - p.d / 2, z1 = p.z + p.d / 2, b = y0 + 0.0012;
    for (const yy of [b, y1]) {
      lineSeg(x0, yy, z0, x1, yy, z0, p.z, p.t, a, p.id, p.glow); lineSeg(x1, yy, z0, x1, yy, z1, p.z, p.t, a, p.id, p.glow);
      lineSeg(x1, yy, z1, x0, yy, z1, p.z, p.t, a, p.id, p.glow); lineSeg(x0, yy, z1, x0, yy, z0, p.z, p.t, a, p.id, p.glow);
    }
    for (const [vx, vz] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) lineSeg(vx, b, vz, vx, y1, vz, p.z, p.t, a, p.id, p.glow);
  };
  // a face as a window lattice: floor lines full and bright, windows irregular, a few lit
  const face = (p, along, fixed, sign, wFace) => {
    const nx = Math.floor(wFace / cell), ny = Math.floor(p.h / cell);
    for (let j = 1; j < ny; j++) {
      const y = j * (p.h / ny), floor = j % 4 === 0;
      for (let i = 1; i < nx; i++) {
        if (!floor && rnd() > 0.5) continue;
        const u = -wFace / 2 + i * (wFace / nx);
        const lit = !floor && rnd() < 0.085 && p.glow > 0.05;
        const ax = along === 'x' ? p.x + u : p.x + sign * fixed, az = along === 'x' ? p.z + sign * fixed : p.z + u;
        emit(ax, y, az, p.z, lit ? ICE : p.t, lit ? 0.85 : floor ? 0.4 : 0.2, lit ? 1.7 : 1, lit ? 0.2 + rnd() * 0.8 : 0, p.id, p.glow, lit ? 2 : 1);
      }
    }
  };
  for (const p of parts) {
    const hh = p.kind === 'slab' ? p.h : p.h;
    boxEdges(p, 0, hh, p.kind === 'tower' ? 1 : 0.85, 1.15);
    if (p.kind !== 'slab' && p.h > 0.04) {
      face(p, 'x', p.d / 2, 1, p.w); face(p, 'x', p.d / 2, -1, p.w);
      face(p, 'z', p.w / 2, 1, p.d); face(p, 'z', p.w / 2, -1, p.d);
    }
    // roof lattice, sparse
    const rx = Math.floor(p.w / (cell * 1.5)), rz = Math.floor(p.d / (cell * 1.5));
    for (let i = 1; i < rx; i++) for (let j = 1; j < rz; j++) {
      if (rnd() > 0.45) continue;
      emit(p.x - p.w / 2 + i * (p.w / rx), hh, p.z - p.d / 2 + j * (p.d / rz), p.z, p.t, 0.3, 0.9, 0, p.id, p.glow, 1);
    }
    if (p.kind === 'slab') { // panel seams across the big roof
      for (let k = 1; k < 6; k++) edgeLine(p.x - p.w / 2 + (k * p.w) / 6, hh, p.z - p.d / 2, p.x - p.w / 2 + (k * p.w) / 6, hh, p.z + p.d / 2, p.z, p.t, 0.22, 0.9, p.id, 0);
    }
    if (p.kind === 'tower') {
      if (p.h > 0.22) { // crown set-back and antenna with a beacon
        boxEdges({ ...p, w: p.w * 0.5, d: p.d * 0.5 }, p.h, p.h + 0.025, 0.85, 1.1);
        const ah = 0.05 + rnd() * 0.12;
        edgeLine(p.x, p.h + 0.025, p.z, p.x, p.h + 0.025 + ah, p.z, p.z, ICE, 0.9, 1, p.id, p.glow);
        emit(p.x, p.h + 0.025 + ah, p.z, p.z, MAG, 1, 2.2, 0.3 + rnd() * 0.6, p.id, p.glow, 2);
      } else if (rnd() < 0.6) { // rooftop plant
        boxEdges({ ...p, x: p.x + (rnd() - 0.5) * p.w * 0.3, z: p.z + (rnd() - 0.5) * p.d * 0.3, w: p.w * 0.35, d: p.d * 0.35 }, p.h, p.h + 0.01, 0.8, 1);
      }
    }
  }
  // parks: lime outline and a scatter of tree dots
  parks.forEach(([x0, z0, x1, z1]) => {
    const e = (a, b, c, d) => { const n = Math.round(Math.hypot(c - a, d - b) * lam * 0.5); for (let k = 0; k < n; k++) { const u = (k + 0.5) / n; const zz = b + (d - b) * u; emit(a + (c - a) * u, 0.002, zz, zz, LIME, 0.5, 1, 0, -1, 0, 0); } };
    e(x0, z0, x1, z0); e(x1, z0, x1, z1); e(x1, z1, x0, z1); e(x0, z1, x0, z0);
    for (let k = 0; k < 16; k++) { const tx = x0 + rnd() * (x1 - x0), tz = z0 + rnd() * (z1 - z0); for (let q = 0; q < 5; q++) emit(tx + (rnd() - 0.5) * 0.01, 0.004 + q * 0.004, tz + (rnd() - 0.5) * 0.01, tz, LIME, 0.55, 1, 0, -1, 0, 0); }
  });

  // ---------- ground: dotted avenues, rings, overpasses, river, routes ----------
  const sp = mobile ? 0.02 : 0.012;
  const dots = (x0, y0, z0, x1, y1, z1, c, a, size = 0.9, kind = 0) => {
    const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0, z1 - z0) / sp));
    for (let k = 0; k < n; k++) { const u = k / n, zz = z0 + (z1 - z0) * u; emit(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, zz, zz, c, a, size, 0, -1, 0, kind); }
  };
  for (let i = 0; i < COLS; i += 9) dots(i * P - W / 2, 0.001, -D / 2, i * P - W / 2, 0.001, D / 2, CYAN, 0.28);
  for (let j = 0; j < ROWS; j += 8) dots(-W / 2, 0.001, j * P - D / 2, W / 2, 0.001, j * P - D / 2, CYAN, 0.28);
  [0.75, 1.5, 2.3].forEach((r, ri) => {
    const steps = 220;
    for (let s = 0; s < steps; s++) {
      const a0 = (s / steps) * TAU, a1 = ((s + 1) / steps) * TAU, f = (a) => [DT.x + Math.cos(a) * r * 1.7, DT.z + Math.sin(a) * r * 1.15];
      const p0 = f(a0), p1 = f(a1);
      if (Math.abs(p0[1]) > D / 2 || Math.abs(p1[1]) > D / 2) continue;
      dots(p0[0], 0.002, p0[1], p1[0], 0.002, p1[1], ri === 1 ? ICE : COOL, ri === 1 ? 0.4 : 0.28);
    }
  });
  const arc = (ax, az, bx, bz, lift, col, a) => {
    const N = 40;
    for (const off of [-0.01, 0.01]) for (let q = 0; q < N; q++) {
      const u0 = q / N, u1 = (q + 1) / N, y = (u) => 0.004 + lift * Math.sin(Math.PI * u);
      dots(ax + (bx - ax) * u0 + off, y(u0), az + (bz - az) * u0, ax + (bx - ax) * u1 + off, y(u1), az + (bz - az) * u1, col, a);
    }
  };
  arc(-4.6, 0.9, 4.4, -1.6, 0.05, ICE, 0.34); arc(-3.8, -2.2, 3.6, 2.4, 0.06, ICE, 0.3);
  arc(-1.4, 2.7, 2.5, -2.7, 0.045, COOL, 0.34); arc(-4.8, 2.0, 0.2, 0.1, 0.035, COOL, 0.3);
  for (const off of [-0.16, 0.16]) for (let z = -D / 2; z < D / 2 - 0.01; z += 0.1) dots(riverX(z) + off, 0.003, z, riverX(z + 0.1) + off, 0.003, z + 0.1, CYAN, 0.5);
  for (let k = 0; k < (mobile ? 1600 : 4200); k++) { const z = (rnd() - 0.5) * D, x = riverX(z) + (rnd() - 0.5) * 0.3; emit(x, 0.004, z, z, CYAN, 0.35 + rnd() * 0.5, 1.1 + rnd() * 0.7, 0, -1, 0, 0); }
  const route = (col, a, x, z, steps) => {
    let dir = 0;
    for (let s = 0; s < steps; s++) {
      const len = P * (3 + ((rnd() * 5) | 0));
      const nx = dir ? x + (rnd() < 0.5 ? len : -len) : x, nz = dir ? z : z + (rnd() < 0.5 ? len : -len);
      if (Math.abs(nz) < D / 2 - 0.2 && Math.abs(nx) < W / 2 - 0.4) { dots(x, 0.004, z, nx, 0.004, nz, col, a, 1.2, 2); x = nx; z = nz; }
      dir ^= 1;
    }
  };
  route(YEL, 0.8, -1.2, 0.6, 14); route(YEL, 0.7, 2.1, 1.3, 10); route(MAG, 0.6, -2.8, -0.8, 10); route(CYAN, 0.7, 0.8, -1.9, 10);
  for (let k = 0; k < (mobile ? 3000 : 9000); k++) { // fine ground scatter, like survey noise
    const a = rnd() * TAU, r = Math.sqrt(rnd()) * D * 0.5, x = Math.cos(a) * r, z = Math.sin(a) * r;
    emit(x, 0.0005, z, z, COOL, 0.1 + rnd() * 0.08, 0.8, 0, -1, 0, 0);
  }

  const N = A.id.length;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(A.pos, 3));
  geometry.setAttribute('aCol', new THREE.Float32BufferAttribute(A.col, 4));
  geometry.setAttribute('aMeta', new THREE.Float32BufferAttribute(A.meta, 2));
  geometry.setAttribute('aId', new THREE.Float32BufferAttribute(A.id, 1));
  geometry.setAttribute('aZc', new THREE.Float32BufferAttribute(A.zc, 1));
  geometry.setAttribute('aGlow', new THREE.Float32BufferAttribute(A.glow, 1));
  geometry.setAttribute('aKind', new THREE.Float32BufferAttribute(A.kind, 1));
  const rr = new Float32Array(N * 2);
  for (let i = 0; i < rr.length; i++) rr[i] = rnd();
  geometry.setAttribute('aRand', new THREE.BufferAttribute(rr, 2));

  const gGeo = new THREE.PlaneGeometry(W, D);
  gGeo.rotateX(-Math.PI / 2);

  // ---------- shaders ----------
  const shared = {
    uTime: { value: 0 }, uPx: { value: 1 }, uShift: { value: 0 }, uL: { value: D }, uDist: { value: 1000 },
    uAppear: { value: reduced ? 1 : 0 }, uMask: { value: 0 }, uFade: { value: 1 }, uGain: { value: 1 },
    uVac: { value: 1 }, uLitA: { value: -1 }, uLitB: { value: -1 }, uEnvA: { value: 0 }, uEnvB: { value: 0 },
    uHover: { value: -1 }, uHoverEnv: { value: 0 }, uRipple: { value: new THREE.Vector4(0, 0, 0, 0) },
    uSweep: { value: new THREE.Vector2(-9, 0) }, uSize: { value: 2.1 },
    uP: { value: P }, uW: { value: W }, uR: { value: D * 0.5 }, uWaveR: { value: -5 }, uPulse: { value: 1 },
    uTint: { value: new THREE.Color(1, 1, 1) }, uHeat: { value: 0 }, uDT: { value: new THREE.Vector2(DT.x, DT.z) }, uSpray: { value: new THREE.Vector3(0.45, 0.92, 1) },
  };
  const head = `
    uniform float uTime; uniform float uPx; uniform float uShift; uniform float uL; uniform float uDist;
    uniform float uAppear; uniform float uMask; uniform float uFade; uniform float uGain; uniform float uVac;
    uniform float uR; uniform float uWaveR; uniform float uPulse; uniform vec3 uTint;
    varying float vA; varying vec3 vC;
    float wrapZ(float zc) { return mod(zc + uShift + uL * 0.5, uL) - uL * 0.5; }
    // shared visibility: radial map edge, fog, empty top, copy dimming, bright centre / dim edges
    float vis(vec4 clip, vec2 xz, float dn, float keep) {
      vec2 ndc = clip.xy / clip.w;
      float edge = 1.0 - smoothstep(0.66, 0.98, length(xz) / uR);
      float fog = mix(1.0, 0.3, smoothstep(1.3, 2.7, dn));
      float vac = mix(mix(1.0, 0.05, uVac), 1.0, smoothstep(0.62, -0.18, ndc.y));
      float copy = exp(-pow((ndc.x + 0.5) / 0.5, 2.0)) * smoothstep(-0.5, 0.15, ndc.y) * 0.7;
      float mask = mix(1.0, 1.0 - copy, uMask);
      float cen = mix(0.8, 1.0, exp(-pow((ndc.x - 0.05) / 0.85, 2.0) - pow((ndc.y + 0.3) / 0.7, 2.0)));
      cen = mix(1.0, cen, uVac);
      return edge * fog * vac * mask * mix(cen, 1.0, keep) * uAppear * uFade * uGain;
    }`;
  const ptVS = head + `
    uniform float uLitA; uniform float uLitB; uniform float uEnvA; uniform float uEnvB;
    uniform float uHover; uniform float uHoverEnv; uniform vec4 uRipple; uniform vec2 uSweep;
    uniform float uSize; uniform vec3 uSpray;
    attribute vec4 aCol; attribute vec2 aMeta; attribute float aId; attribute float aZc;
    attribute float aGlow; attribute float aKind; attribute vec2 aRand;
    void main() {
      float zl = wrapZ(aZc);
      vec3 p = vec3(position.x, position.y, zl + (position.z - aZc));
      // ripples lift the points they pass
      float rd = distance(p.xz, uRipple.xy);
      float fr = (rd - uRipple.z) / 0.16;
      float front = exp(-fr * fr) * uRipple.w;
      float back = exp(-pow((rd - uRipple.z + 0.28) / 0.28, 2.0)) * uRipple.w;
      p.y += front * 0.012;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vec4 clip = projectionMatrix * mv;
      gl_Position = clip;
      float dn = -mv.z / uDist;
      // emission: glow of the tower, plus the scroll wave going outward
      float rad = length(vec2(position.x, zl));
      float wf = exp(-pow((rad - uWaveR) / 0.3, 2.0));
      float passed = smoothstep(uWaveR + 0.2, uWaveR - 0.6, rad) * step(0.0, uWaveR);
      float E = clamp(aGlow + (passed * 0.8 + wf * 0.7) * uPulse, 0.0, 1.4);
      float sel = (abs(aId - uLitA) < 0.5 ? uEnvA : 0.0) + (abs(aId - uLitB) < 0.5 ? uEnvB : 0.0)
                + (abs(aId - uHover) < 0.5 ? uHoverEnv : 0.0);
      sel = clamp(sel, 0.0, 1.0) * step(-0.5, aId);
      vec4 col = aCol;
      float isB = step(-0.5, aId);
      col.a *= mix(1.0, 0.8 + 0.4 * E, isB);
      col.rgb = mix(col.rgb, vec3(0.9, 0.97, 1.0), clamp(E, 0.0, 1.0) * 0.35 * isB);
      float size = aMeta.x;
      // lit windows and beacons breathe
      float pulseOn = step(0.0005, aMeta.y);
      float wave = 0.5 + 0.5 * sin(uTime * (0.6 + 0.9 * fract(aMeta.y * 7.31)) + aMeta.y * 6.2831853);
      size *= 1.0 + pulseOn * (wave * 0.9 - 0.15);
      col.a = mix(col.a, col.a * (0.5 + 0.5 * wave), pulseOn);
      // selected tower: signal colour, full alpha, bigger points
      col.rgb = mix(col.rgb, uSpray, sel * 0.85);
      col.a = max(col.a, sel * 0.95);
      size *= 1.0 + sel * 0.45;
      // ripple front and wake
      col.rgb = mix(col.rgb, vec3(1.0, 0.98, 0.92), front * 0.9);
      col.rgb = mix(col.rgb, uSpray, back * 0.5);
      col.a = min(1.0, col.a + (front + back * 0.5) * 0.5);
      size *= 1.0 + front * 0.8;
      // idle scan band sweeping the map
      float band = exp(-pow((dot(p.xz, vec2(0.6, 0.8)) - uSweep.x) / 0.22, 2.0)) * uSweep.y;
      col.rgb = mix(col.rgb, vec3(1.0, 0.98, 0.92), band * 0.5);
      col.a = min(1.0, col.a + band * 0.3);
      // occasional glints on hot points
      float glintClock = fract(uTime * (0.07 + aRand.y * 0.05) + aRand.x * 13.7);
      float glint = step(1.5, aKind) * step(aRand.y, 0.35) * smoothstep(0.0, 0.01, glintClock) * (1.0 - smoothstep(0.01, 0.04, glintClock));
      col.rgb = mix(col.rgb, vec3(1.0), glint);
      col.a = max(col.a, glint * 0.95);
      size *= 1.0 + glint * 1.2;
      float px = uSize * size * uPx / max(dn, 0.0001);
      gl_PointSize = clamp(px, 1.0, 11.0 * uPx);
      vC = col.rgb * uTint;
      vA = col.a * vis(clip, vec2(position.x, zl), dn, sel) * clamp(px, 0.3, 1.0);
    }`;
  const ptFS = `
    varying float vA; varying vec3 vC;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      if (d > 0.5) discard;
      float a = vA * (1.0 - smoothstep(0.3, 0.5, d));
      gl_FragColor = vec4(vC, a);
    }`;
  const gVS = head + `
    varying vec2 vG;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vec4 clip = projectionMatrix * mv;
      gl_Position = clip;
      vG = vec2(position.x, position.z - uShift);
      vC = vec3(0.1, 0.5, 0.9);
      vA = vis(clip, position.xz, -mv.z / uDist, 0.0);
    }`;
  const gFS = `
    uniform float uP; uniform float uW; uniform vec3 uTint; uniform float uHeat; uniform vec2 uDT; uniform float uTime; uniform float uR; uniform float uFade; uniform float uAppear; uniform float uGain;
    varying float vA; varying vec3 vC; varying vec2 vG;
    // purple -> red -> amber -> pale yellow, like the density map in the reference
    vec3 heatRamp(float t) {
      vec3 a = vec3(0.16, 0.02, 0.38), b = vec3(0.85, 0.18, 0.42), c = vec3(1.0, 0.62, 0.15), d = vec3(1.0, 0.96, 0.6);
      return t < 0.4 ? mix(a, b, t / 0.4) : t < 0.75 ? mix(b, c, (t - 0.4) / 0.35) : mix(c, d, (t - 0.75) / 0.25);
    }
    void main() {
      vec2 c = vec2((vG.x + uW * 0.5) / uP, vG.y / uP);
      vec2 f = abs(fract(c + 0.5) - 0.5);
      float line = 1.0 - smoothstep(0.0, 0.05, min(f.x, f.y));
      float major = 1.0 - smoothstep(0.0, 0.08, min(abs(fract(c.x / 9.0 + 0.5) - 0.5) * 9.0, abs(fract(c.y / 8.0 + 0.5) - 0.5) * 8.0));
      float a = (line * 0.045 + major * 0.1 + 0.016) * vA;
      // heat map: avenues carry the load, downtown is the hottest, streets pulse with flow
      vec2 q = vG / uP;
      float roadX = 1.0 - smoothstep(0.0, 0.7, abs(fract(q.x / 9.0 + 0.5) - 0.5) * 9.0);
      float roadZ = 1.0 - smoothstep(0.0, 0.7, abs(fract(q.y / 8.0 + 0.5) - 0.5) * 8.0);
      float road = max(roadX, roadZ);
      float core = exp(-dot(vG - uDT, vG - uDT) / 1.8);
      float flow = 0.5 + 0.5 * sin(dot(vG, vec2(7.0, 5.0)) - uTime * 2.2);
      float heat = clamp(0.06 + road * (0.35 + 0.5 * core) + core * 0.25 + road * flow * 0.12, 0.0, 1.0);
      vec3 hc = heatRamp(heat) * (0.35 + heat * 0.9);
      float edgeF = 1.0 - smoothstep(0.5, 0.95, length(vG) / uR);
      float ha = uHeat * (0.25 + heat * 0.75) * edgeF * uFade * uAppear * min(1.0, uGain * 1.6) * 0.85;
      gl_FragColor = vec4(mix(vC * uTint, hc, clamp(uHeat * 1.3, 0.0, 1.0)), a + ha);
    }`;
  const mk = (vertexShader, fragmentShader, depth = false) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: depth, blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide, uniforms: shared, vertexShader, fragmentShader,
  });
  const ground = new THREE.Mesh(gGeo, mk(gVS, gFS, true)); ground.renderOrder = 1.5;
  const points = new THREE.Points(geometry, mk(ptVS, ptFS, true)); points.renderOrder = 2;
  [ground, points].forEach((o) => { o.frustumCulled = false; field.add(o); });

  // ---------- occluders: depth-only solid boxes under every building ----------
  // Learned from the Tokyo reference: the buildings are opaque, so the lines of the far
  // side of a block never show through the near side. The boxes write depth but no
  // colour; the point cloud then depth-tests against them. Inset so the surface points
  // sit just in front of the solid.
  const INSET = 0.003;
  const oPos = [], oZc = [], oIdx = [];
  for (const p of parts) {
    const x0 = p.x - p.w / 2 + INSET, x1 = p.x + p.w / 2 - INSET, z0 = p.z - p.d / 2 + INSET, z1 = p.z + p.d / 2 - INSET, y1 = Math.max(0.001, p.h - INSET);
    const b = oPos.length / 3;
    for (const [vx, vy, vz] of [[x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]]) { oPos.push(vx, vy, vz); oZc.push(p.z); }
    // 4 sides + roof
    for (const f of [[0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7], [4, 5, 6, 7]]) oIdx.push(b + f[0], b + f[1], b + f[2], b + f[0], b + f[2], b + f[3]);
  }
  const oGeo = new THREE.BufferGeometry();
  oGeo.setAttribute('position', new THREE.Float32BufferAttribute(oPos, 3));
  oGeo.setAttribute('aZc', new THREE.Float32BufferAttribute(oZc, 1));
  oGeo.setIndex(oIdx);
  const occluder = new THREE.Mesh(oGeo, new THREE.ShaderMaterial({
    colorWrite: false, depthWrite: true, depthTest: true, side: THREE.DoubleSide, uniforms: shared,
    vertexShader: head + `
      attribute float aZc;
      void main() {
        vec3 p = vec3(position.x, position.y, wrapZ(aZc) + (position.z - aZc));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: 'void main() { gl_FragColor = vec4(0.0); }',
  }));
  occluder.renderOrder = 1; occluder.frustumCulled = false; field.add(occluder);

  // ---------- traffic and crowd: streaks that flow along the avenues ----------
  // Cars run both lanes of every avenue (warm head, red tail by direction); a crowd
  // churns through the crossing nearest downtown, like the scramble crossing in the video.
  const T = { a: [], b: [], s: [], v: [], r: [], pos: [] };
  const car = (axis, fixed, v) => { T.a.push(axis); T.b.push(fixed); T.s.push(rnd()); T.v.push(v); T.r.push(rnd()); T.pos.push(0, 0, 0); };
  const dens = mobile ? 8 : 18;
  for (let i = 0; i < COLS; i += 9) for (const lane of [-1, 1]) {
    const n = Math.round(D * dens);
    for (let k = 0; k < n; k++) car(0, i * P - W / 2 + lane * P * 0.2, lane * (0.5 + rnd() * 0.5));
  }
  for (let j = 0; j < ROWS; j += 8) for (const lane of [-1, 1]) {
    const n = Math.round(W * dens);
    for (let k = 0; k < n; k++) car(1, j * P - D / 2 + lane * P * 0.2, lane * (0.5 + rnd() * 0.5));
  }
  let cross = { x: 0, z: 0, d: 1e9 };
  for (let i = 0; i < COLS; i += 9) for (let j = 0; j < ROWS; j += 8) {
    const cx = i * P - W / 2, cz = j * P - D / 2, d = Math.hypot(cx - DT.x, cz - DT.z);
    if (d < cross.d) cross = { x: cx, z: cz, d };
  }
  const CROWD = mobile ? 500 : 1500;
  for (let k = 0; k < CROWD; k++) car(2, (rnd() - 0.5) * 2, (rnd() < 0.5 ? -1 : 1) * (0.25 + rnd() * 0.35));
  const tGeo = new THREE.BufferGeometry();
  tGeo.setAttribute('position', new THREE.Float32BufferAttribute(T.pos, 3));
  tGeo.setAttribute('aA', new THREE.Float32BufferAttribute(T.a, 1));
  tGeo.setAttribute('aB', new THREE.Float32BufferAttribute(T.b, 1));
  tGeo.setAttribute('aS', new THREE.Float32BufferAttribute(T.s, 1));
  tGeo.setAttribute('aV', new THREE.Float32BufferAttribute(T.v, 1));
  tGeo.setAttribute('aR', new THREE.Float32BufferAttribute(T.r, 1));
  shared.uCross = { value: new THREE.Vector3(cross.x, cross.z, P * 0.85) };
  const trVS = head + `
    uniform vec3 uCross; uniform float uSize; uniform float uW;
    attribute float aA; attribute float aB; attribute float aS; attribute float aV; attribute float aR;
    void main() {
      vec3 p; float zc;
      if (aA < 0.5) {                       // runs along Z
        zc = aS * uL - uL * 0.5 + aV * uTime;
        p = vec3(aB, 0.0035, wrapZ(zc));
      } else if (aA < 1.5) {                // runs along X
        float x = mod(aS * uW + aV * uTime, uW) - uW * 0.5;
        zc = aB;
        p = vec3(x, 0.0035, wrapZ(zc));
      } else {                              // crowd in the crossing
        float h = floor(aR * 4.0) * 0.7853982;
        vec2 dir = vec2(cos(h), sin(h)), per = vec2(-dir.y, dir.x);
        float along = (fract(aS + aV * uTime * 0.35) * 2.0 - 1.0) * uCross.z;
        float side = aB * uCross.z * 0.42;
        vec2 o = dir * along + per * side;
        zc = uCross.y;
        p = vec3(uCross.x + o.x, 0.004, wrapZ(zc) + o.y);
      }
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vec4 clip = projectionMatrix * mv;
      gl_Position = clip;
      float dn = -mv.z / uDist;
      float crowd = step(1.5, aA);
      vec3 head = vec3(1.0, 0.86, 0.62), tail = vec3(1.0, 0.28, 0.2), ice = vec3(0.82, 0.93, 1.0);
      vec3 col = mix(aV > 0.0 ? head : tail, ice, crowd);
      float tw = 0.65 + 0.35 * sin(uTime * 6.0 + aR * 40.0);
      float px = uSize * (1.9 + crowd * 0.3) * uPx / max(dn, 0.0001);
      gl_PointSize = clamp(px, 1.5, 6.0 * uPx);
      vC = col * uTint;
      vA = mix(1.0, 0.7 * tw, crowd) * vis(clip, p.xz, dn, 0.0) * clamp(px, 0.3, 1.0);
    }`;
  const traffic = new THREE.Points(tGeo, mk(trVS, ptFS, true));
  traffic.renderOrder = 2; traffic.frustumCulled = false; field.add(traffic);

  // ---------- outlines ----------
  const lGeo = new THREE.BufferGeometry();
  lGeo.setAttribute('position', new THREE.Float32BufferAttribute(L.pos, 3));
  lGeo.setAttribute('aCol', new THREE.Float32BufferAttribute(L.col, 4));
  lGeo.setAttribute('aId', new THREE.Float32BufferAttribute(L.id, 1));
  lGeo.setAttribute('aZc', new THREE.Float32BufferAttribute(L.zc, 1));
  lGeo.setAttribute('aGlow', new THREE.Float32BufferAttribute(L.glow, 1));
  const lnVS = head + `
    uniform float uLitA; uniform float uLitB; uniform float uEnvA; uniform float uEnvB;
    uniform float uHover; uniform float uHoverEnv; uniform vec3 uSpray; uniform vec4 uRipple;
    attribute vec4 aCol; attribute float aId; attribute float aZc; attribute float aGlow;
    void main() {
      float zl = wrapZ(aZc);
      vec3 p = vec3(position.x, position.y, zl + (position.z - aZc));
      float rd = distance(p.xz, uRipple.xy);
      float front = exp(-pow((rd - uRipple.z) / 0.16, 2.0)) * uRipple.w;
      p.y += front * 0.012;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vec4 clip = projectionMatrix * mv;
      gl_Position = clip;
      float dn = -mv.z / uDist;
      float rad = length(vec2(position.x, zl));
      float E = clamp(aGlow + (smoothstep(uWaveR + 0.2, uWaveR - 0.6, rad) * step(0.0, uWaveR) * 0.8 + exp(-pow((rad - uWaveR) / 0.3, 2.0)) * 0.7) * uPulse, 0.0, 1.4);
      float sel = clamp((abs(aId - uLitA) < 0.5 ? uEnvA : 0.0) + (abs(aId - uLitB) < 0.5 ? uEnvB : 0.0) + (abs(aId - uHover) < 0.5 ? uHoverEnv : 0.0), 0.0, 1.0);
      vec3 col = mix(aCol.rgb, vec3(0.9, 0.97, 1.0), clamp(E, 0.0, 1.0) * 0.4);
      col = mix(col, uSpray, sel * 0.85);
      col = mix(col, vec3(1.0, 0.98, 0.92), front * 0.9);
      vC = col * uTint;
      vA = min(1.0, aCol.a * (0.85 + 0.35 * E) + sel * 0.4) * vis(clip, vec2(position.x, zl), dn, sel);
    }`;
  const lnFS = 'varying float vA; varying vec3 vC; void main() { gl_FragColor = vec4(vC, vA); }';
  const outlines = new THREE.LineSegments(lGeo, mk(lnVS, lnFS, true));
  outlines.renderOrder = 2; outlines.frustumCulled = false; field.add(outlines);

  // selection markers: a ground ring and a beam around each lit tower
  const ringPts = [];
  const rs = 0.085;
  for (const [x0, z0, x1, z1] of [[-rs, -rs, rs, -rs], [rs, -rs, rs, rs], [rs, rs, -rs, rs], [-rs, rs, -rs, -rs]]) ringPts.push(x0, 0.003, z0, x1, 0.003, z1);
  ringPts.push(0, 0, 0, 0, 0.4, 0);
  const sels = [0, 1].map(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(ringPts, 3));
    const m = new THREE.LineBasicMaterial({ color: 0x66f2ff, transparent: true, opacity: 0, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending });
    const l = new THREE.LineSegments(g, m);
    l.frustumCulled = false; l.renderOrder = 3; l.visible = false;
    field.add(l);
    return l;
  });

  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const wrapJs = (zc, sh) => ((((zc + sh + D / 2) % D) + D) % D) - D / 2;

  // two staggered highlight slots
  const slots = [{ b: null, t0: -99 }, { b: null, t0: -99 }];
  const LIFE = 3.4;
  const picks = bld.filter((b) => b.h > 0.05 * HS && Math.abs(b.x) < 1.7);
  const choose = (sh, yaw) => {
    const cs = Math.cos(yaw), sn = Math.sin(yaw);
    const ok = picks.filter((p) => { const z = wrapJs(p.z, sh), zp = -p.x * sn + z * cs, xp = p.x * cs + z * sn; return zp > 0.25 && zp < 1.2 && Math.abs(xp) < 1.7; });
    return ok.length ? ok[(rnd() * ok.length) | 0] : null;
  };

  // ---------- pointer interaction ----------
  const v3 = new THREE.Vector3(), ray = new THREE.Raycaster(), inv = new THREE.Matrix4();
  let shiftNow = 0, hoverTarget = -1, rippleT0 = -99, rippleStr = 1, now = 0;
  const groundAt = (nx, ny, camera) => {
    field.updateMatrixWorld(true);
    ray.setFromCamera({ x: nx, y: ny }, camera);
    inv.copy(field.matrixWorld).invert();
    const o = ray.ray.origin.clone().applyMatrix4(inv), d = ray.ray.direction.clone().transformDirection(inv);
    if (Math.abs(d.y) < 1e-5) return null;
    const t = -o.y / d.y;
    return t > 0 ? { x: o.x + d.x * t, z: o.z + d.z * t } : null;
  };
  const pickAt = (nx, ny, camera, aspect) => {
    field.updateMatrixWorld(true);
    let best = null, bd = 0.075;
    for (const b of bld) {
      if (b.h < 0.035 * HS) continue;
      v3.set(b.x, b.h * 0.7, wrapJs(b.z, shiftNow)).applyMatrix4(field.matrixWorld).project(camera);
      if (v3.z > 1) continue;
      const d = Math.hypot((v3.x - nx) * aspect, v3.y - ny) - b.h * 0.12;
      if (d < bd) { bd = d; best = { b, sx: v3.x, sy: v3.y }; }
    }
    return best;
  };
  let tag = null;
  const bindPointer = ({ camera, element }) => {
    if (reduced) return () => {};
    tag = document.createElement('div');
    tag.className = 'city-tag';
    tag.setAttribute('aria-hidden', 'true');
    document.body.appendChild(tag);
    let px = 0, py = 0, inside = false, queued = false, lastRip = 0, lastX = 0, lastY = 0;
    const run = () => {
      queued = false;
      const r = element.getBoundingClientRect();
      if (!inside || r.height < 10) { hoverTarget = -1; tag.classList.remove('on'); return; }
      const nx = ((px - r.left) / r.width) * 2 - 1, ny = 1 - ((py - r.top) / r.height) * 2;
      const hit = pickAt(nx, ny, camera, r.width / r.height);
      hoverTarget = hit ? hit.b.id : -1;
      if (hit) {
        const floors = Math.round(hit.b.h * 90) + 2;
        tag.textContent = `B-${String(hit.b.id).padStart(4, '0')} / ${Math.round(hit.b.h * 260 + 8)} M / ${floors} FL`;
        tag.style.transform = `translate(${r.left + (hit.sx * 0.5 + 0.5) * r.width + 14}px, ${r.top + (0.5 - hit.sy * 0.5) * r.height - 30}px)`;
        tag.classList.add('on');
      } else tag.classList.remove('on');
      const g = groundAt(nx, ny, camera), t = performance.now();
      if (g && t - lastRip > 420 && Math.hypot(px - lastX, py - lastY) > 40) { rippleT0 = now; rippleStr = 0.45; shared.uRipple.value.x = g.x; shared.uRipple.value.y = g.z; lastRip = t; lastX = px; lastY = py; }
    };
    const move = (e) => {
      const r = element.getBoundingClientRect();
      inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom && !e.target.closest?.('a,button,input,textarea,[data-cursor-hover]');
      px = e.clientX; py = e.clientY;
      if (!queued) { queued = true; requestAnimationFrame(run); }
    };
    const click = (e) => {
      const r = element.getBoundingClientRect();
      if (e.clientY < r.top || e.clientY > r.bottom || e.target.closest?.('a,button,input,textarea')) return;
      const g = groundAt(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2, camera);
      if (g) { rippleT0 = now; rippleStr = 1; shared.uRipple.value.x = g.x; shared.uRipple.value.y = g.z; }
    };
    const leave = () => { inside = false; hoverTarget = -1; tag.classList.remove('on'); };
    addEventListener('pointermove', move, { passive: true });
    addEventListener('click', click);
    document.addEventListener('pointerleave', leave);
    return () => { removeEventListener('pointermove', move); removeEventListener('click', click); document.removeEventListener('pointerleave', leave); tag.remove(); };
  };

  // optional per-layer look, set by the page backdrop (world.js) so the same city
  // carries through every section: { yaw, tilt, cy, gain, tint, pulse, waveR, vac }
  let look = null;
  let scale = 1, last = 0, shift = 0, shiftRaw = 0, landA = null, landTo = 0, yawAcc = 0.1, born = -1, sweepT = 0;
  return {
    group: field,
    radius: D * 0.5,
    pointCount: N,
    bindPointer,
    setLook(l) { look = l; },
    resize(w, h) {
      scale = h / 2;
      field.scale.setScalar(scale);
      shared.uDist.value = scale * CAM;
      shared.uPx.value = Math.min(devicePixelRatio || 1, mobile ? 1.25 : 2);
    },
    // intro 0 = skimming the towers under the loader, 1 = landed oblique view
    update(time, progress, intro) {
      const t = reduced ? 0 : time;
      now = t;
      if (born < 0) born = t;
      const dt = last ? Math.min(0.05, Math.max(0, t - last)) : 0.016;
      last = t;
      const f = reduced ? 1 : smooth(0, 1, intro);
      const dive = progress;
      const a = lerp(0.13, 0.2, f) - dive * 0.15;
      const dC = lerp(3.7, 6.0, f) - dive * 0.9;
      const cy = lerp(0.3, 0.1, f) - dive * 0.06;
      if (f < 0.001) { shiftRaw += dt * 1.9; shift = shiftRaw; }
      else {
        if (landA === null) { landA = shiftRaw; landTo = Math.ceil(landA / D) * D; }
        shift = lerp(landA, landTo, f);
      }
      if (look && look.dz) shift += look.dz; // each section shows a different district
      shiftNow = shift;
      yawAcc = 0.1 + Math.sin(t * 0.05) * 0.035; // near-straight: avenues stay close to the screen axes, with a slow sway
      const yaw = yawAcc + dive * 0.7 + (look ? look.yaw : 0);
      field.rotation.set(a + (look ? look.tilt : 0), yaw, 0);
      field.position.set(0, ((cy + (look ? look.cy : 0)) * dC) / CAM * scale, (CAM - dC) * scale);

      if (f > 0.85 && !reduced) {
        slots.forEach((s, k) => {
          if (!s.b || t - s.t0 > LIFE) {
            if (!s.b && t - born < 2.2 + k * 1.4) return;
            s.b = choose(shift, yaw); s.t0 = s.b ? t : -99;
          }
        });
      }
      slots.forEach((s, k) => {
        const u = s.b ? (t - s.t0) / LIFE : 2;
        const env = u >= 0 && u <= 1 ? smooth(0, 0.12, u) * (1 - smooth(0.55, 1, u)) : 0;
        const key = k ? 'B' : 'A';
        shared['uLit' + key].value = s.b ? s.b.id : -1;
        shared['uEnv' + key].value = env;
        const sel = sels[k];
        sel.visible = env > 0.01 && f > 0.85 && !look;
        if (sel.visible) {
          sel.position.set(s.b.x, 0, wrapJs(s.b.z, shift));
          sel.material.opacity = env * 0.9 * (1 - smooth(0.1, 0.4, progress));
        }
      });

      // hover glow eases in and out; the ripple expands and fades
      if (hoverTarget >= 0) shared.uHover.value = hoverTarget;
      shared.uHoverEnv.value += ((hoverTarget >= 0 ? 1 : 0) - shared.uHoverEnv.value) * Math.min(1, dt * 9);
      const ra = t - rippleT0;
      shared.uRipple.value.z = ra * 1.1;
      shared.uRipple.value.w = ra < 3 ? Math.exp(-ra * 0.95) * rippleStr : 0;
      // an idle scan band crosses the map now and then
      sweepT += dt * f;
      const cyc = (sweepT % 14) / 14;
      shared.uSweep.value.set(lerp(-D * 0.6, D * 0.6, cyc), smooth(0, 0.08, cyc) * (1 - smooth(0.85, 1, cyc)) * f * (look ? 0 : 1));

      shared.uTime.value = t;
      shared.uHeat.value = look ? Math.min(1, look.pulse * 1.1) : 0;
      shared.uShift.value = shift;
      shared.uMask.value = look ? 0 : f;
      shared.uVac.value = look ? look.vac : f;
      shared.uAppear.value = reduced ? 1 : smooth(0, 1, (t - born) / 1.1);
      shared.uFade.value = 1 - smooth(0.72, 1, progress);
      shared.uWaveR.value = progress < 0.02 ? -5 : lerp(0, D * 0.5 * 1.4, smooth(0.02, 0.72, progress));
      shared.uGain.value = look ? look.gain : lerp(0.7, 1.15, f);
      shared.uPulse.value = look ? look.pulse : 1;
      if (look) { shared.uWaveR.value = look.waveR; shared.uTint.value.setRGB(look.tint[0], look.tint[1], look.tint[2]); }
      if (tag && progress > 0.25) tag.classList.remove('on');
    },
    destroy() {
      geometry.dispose(); gGeo.dispose();
      [ground, points, traffic, occluder, outlines].forEach((o) => { o.geometry !== geometry && o.geometry.dispose(); o.material.dispose(); });
      sels.forEach((l) => { l.geometry.dispose(); l.material.dispose(); });
      tag?.remove();
      scene.remove(field);
    },
  };
}
