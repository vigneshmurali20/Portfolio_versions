// Hero background layer: a holographic city map seen from an oblique angle.
//
// A dense field of small translucent towers, with a taller downtown cluster, laid
// out like a map: avenues, ring roads, a glowing river, neon routes and thin
// beams rising into the dark. The top of the screen is left empty (a vacuum) so
// the headline stays readable; the city fills the lower part end to end.
//
// Flight: while the page loads the camera skims low through the towers, and when
// the loader lifts it climbs to the oblique view and keeps drifting forward.
// Scrolling dives the camera back toward the rooftops as the city fades out.
//
// Everything is additive and unlit, three small draw calls: instanced boxes,
// line segments (roads, routes, beams) and points (ground dots, river).
//
// Units: the scene lives in half the hero height (the field is scaled to it).
// The camera sits 3.73 units in front of the origin with a 30deg fov.
export function createHeroWorld({ THREE, scene, reduced }) {
  const field = new THREE.Group();
  field.name = 'hero-city-map';
  scene.add(field);

  const mobile = matchMedia('(max-width: 860px)').matches;
  const CAM = 1 / Math.tan(Math.PI / 12);

  let seed = 20261205;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

  // map: XZ ground, towers up +Y. Z wraps so the flight never ends.
  const P = mobile ? 0.13 : 0.085;            // block pitch
  const W = mobile ? 6.4 : 10.6;              // map width  (x: -W/2..W/2)
  const D = mobile ? 5.2 : 7.0;              // map depth  (z: -D/2..D/2), the wrap period
  const COLS = Math.round(W / P), ROWS = Math.round(D / P);
  const TAU = Math.PI * 2;
  const riverX = (z) => 1.5 + 0.8 * Math.sin((TAU * z) / D) + 0.28 * Math.sin((TAU * 2 * z) / D + 1.1);
  const DT = { x: 0.35, z: -0.1, r: 1.35 }; // downtown

  const BLUE = [0.34, 0.66, 1], ICE = [0.78, 0.92, 1], CYAN = [0.12, 0.86, 1];
  const YEL = [1, 0.86, 0.18], ORG = [1, 0.5, 0.2];

  // ---------- towers ----------
  const boxes = [];
  for (let i = 0; i < COLS; i++) {
    for (let j = 0; j < ROWS; j++) {
      if (i % 9 === 0 || j % 8 === 0) continue; // avenues
      const x = (i + 0.5) * P - W / 2, z = (j + 0.5) * P - D / 2;
      if (Math.abs(x - riverX(z)) < 0.16) continue; // river
      if (rnd() < 0.05) continue; // empty lots
      const dd = Math.hypot((x - DT.x) / DT.r, (z - DT.z) / (DT.r * 0.9));
      const core = Math.exp(-dd * dd * 1.6);
      let h = 0.02 + rnd() * rnd() * 0.075 + core * rnd() * rnd() * 0.5;
      if (core > 0.55 && rnd() < 0.08) h += 0.25 + rnd() * 0.25; // spires
      const w = P * (0.62 + rnd() * 0.28), d = P * (0.62 + rnd() * 0.28);
      const tall = Math.min(1, h / 0.34);
      const t = tall > 0.5 ? ICE : rnd() < 0.07 ? CYAN : BLUE;
      boxes.push([x, z, w, h, d, t[0], t[1], t[2], tall]);
    }
  }
  const n = boxes.length;
  const aPos = new Float32Array(n * 2), aDim = new Float32Array(n * 3), aTint = new Float32Array(n * 4);
  boxes.forEach((b, k) => {
    aPos.set([b[0], b[1]], k * 2); aDim.set([b[2], b[3], b[4]], k * 3); aTint.set([b[5], b[6], b[7], b[8]], k * 4);
  });
  const unit = new THREE.BoxGeometry(1, 1, 1);
  unit.translate(0, 0.5, 0);
  const boxGeo = new THREE.InstancedBufferGeometry();
  boxGeo.index = unit.index;
  boxGeo.setAttribute('position', unit.getAttribute('position'));
  boxGeo.setAttribute('normal', unit.getAttribute('normal'));
  boxGeo.setAttribute('uv', unit.getAttribute('uv'));
  boxGeo.setAttribute('aPos', new THREE.InstancedBufferAttribute(aPos, 2));
  boxGeo.setAttribute('aDim', new THREE.InstancedBufferAttribute(aDim, 3));
  boxGeo.setAttribute('aTint', new THREE.InstancedBufferAttribute(aTint, 4));
  boxGeo.instanceCount = n;

  // ---------- lines: roads, rings, routes, beams ----------
  const lv = [], lc = [], lz = [];
  const seg = (x0, y0, z0, x1, y1, z1, c, a0, a1 = a0) => {
    const zc = (z0 + z1) / 2;
    lv.push(x0, y0, z0, x1, y1, z1);
    lc.push(c[0], c[1], c[2], a0, c[0], c[1], c[2], a1);
    lz.push(zc, zc);
  };
  // avenues
  for (let i = 0; i < COLS; i += 9) {
    const x = i * P - W / 2;
    for (let z = -D / 2; z < D / 2 - 0.01; z += 0.55) seg(x, 0.001, z, x, 0.001, z + 0.55, BLUE, 0.3);
  }
  for (let j = 0; j < ROWS; j += 8) {
    const z = j * P - D / 2;
    seg(-W / 2, 0.001, z, W / 2, 0.001, z, BLUE, 0.3);
  }
  // ring roads around downtown, and the river banks
  [0.75, 1.5, 2.3].forEach((r, ri) => {
    const steps = 140;
    for (let s = 0; s < steps; s++) {
      const a0 = (s / steps) * TAU, a1 = ((s + 1) / steps) * TAU;
      const f = (a) => [DT.x + Math.cos(a) * r * 1.7, DT.z + Math.sin(a) * r * 1.15];
      const p0 = f(a0), p1 = f(a1);
      if (Math.abs(p0[1]) > D / 2 || Math.abs(p1[1]) > D / 2) continue;
      seg(p0[0], 0.002, p0[1], p1[0], 0.002, p1[1], ri === 1 ? ICE : BLUE, ri === 1 ? 0.42 : 0.28);
    }
  });
  for (const off of [-0.16, 0.16]) {
    for (let z = -D / 2; z < D / 2 - 0.01; z += 0.1) seg(riverX(z) + off, 0.003, z, riverX(z + 0.1) + off, 0.003, z + 0.1, CYAN, 0.55);
  }
  // neon routes along the grid, yellow and orange
  const route = (col, a, x, z, steps) => {
    let dir = 0;
    for (let s = 0; s < steps; s++) {
      const len = P * (3 + ((rnd() * 5) | 0));
      const nx = dir ? x + (rnd() < 0.5 ? len : -len) : x, nz = dir ? z : z + (rnd() < 0.5 ? len : -len);
      if (Math.abs(nz) < D / 2 - 0.2 && Math.abs(nx) < W / 2 - 0.4) {
        const dz = nz - z, parts = Math.max(1, Math.round(Math.abs(dz) / 0.5));
        for (let q = 0; q < parts; q++) seg(x + (nx - x) * (q / parts), 0.004, z + dz * (q / parts), x + (nx - x) * ((q + 1) / parts), 0.004, z + dz * ((q + 1) / parts), col, a);
        x = nx; z = nz;
      }
      dir ^= 1;
    }
  };
  route(YEL, 0.8, -1.2, 0.6, 16); route(YEL, 0.7, 2.1, 1.3, 12); route(ORG, 0.6, -2.8, -0.8, 12); route(YEL, 0.7, 0.8, -1.9, 12);
  // beams: from the tallest roofs, and a few free-standing needles into the dark
  boxes.forEach((b) => { if (b[3] > 0.33 && rnd() < 0.55) seg(b[0], b[3], b[1], b[0], b[3] + 0.3 + rnd() * 0.5, b[1], ICE, 0.7, 0); });
  for (let k = 0; k < 16; k++) { const x = (rnd() - 0.5) * W * 0.9, z = (rnd() - 0.5) * D * 0.9; seg(x, 0, z, x, 0.9 + rnd() * 0.7, z, ICE, 0.5, 0); }
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(lv, 3));
  lineGeo.setAttribute('aCol', new THREE.Float32BufferAttribute(lc, 4));
  lineGeo.setAttribute('aC', new THREE.Float32BufferAttribute(lz, 1));

  // ---------- points: ground dots, river glow ----------
  const pv = [], pc = [], ps = [];
  for (let i = 0; i < COLS; i++) for (let j = 0; j < ROWS; j++) {
    if (rnd() < 0.35) continue;
    pv.push(i * P - W / 2, 0, j * P - D / 2); pc.push(...BLUE, 0.28 + rnd() * 0.2); ps.push(0.7);
  }
  for (let k = 0; k < (mobile ? 1600 : 3600); k++) {
    const z = (rnd() - 0.5) * D, x = riverX(z) + (rnd() - 0.5) * 0.3;
    pv.push(x, 0.004, z); pc.push(...CYAN, 0.5 + rnd() * 0.5); ps.push(1.2 + rnd() * 0.8);
  }
  const ptGeo = new THREE.BufferGeometry();
  ptGeo.setAttribute('position', new THREE.Float32BufferAttribute(pv, 3));
  ptGeo.setAttribute('aCol', new THREE.Float32BufferAttribute(pc, 4));
  ptGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(ps, 1));

  // ---------- shaders ----------
  const shared = {
    uTime: { value: 0 }, uPx: { value: 1 }, uShift: { value: 0 }, uL: { value: D }, uDist: { value: 1000 },
    uAppear: { value: reduced ? 1 : 0 }, uMask: { value: 0 }, uFade: { value: 1 }, uGain: { value: 1 },
    uVac: { value: 1 },
  };
  const head = `
    uniform float uTime; uniform float uPx; uniform float uShift; uniform float uL; uniform float uDist;
    uniform float uAppear; uniform float uMask; uniform float uFade; uniform float uGain; uniform float uVac;
    varying float vA; varying vec3 vC;
    float wrapZ(float zc) { return mod(zc + uShift + uL * 0.5, uL) - uL * 0.5; }
    // shared visibility: wrap-edge fade, depth fog, vacuum at the top, copy dimming
    float vis(vec4 clip, float zl, float dn) {
      vec2 ndc = clip.xy / clip.w;
      float edge = 1.0 - smoothstep(0.36, 0.5, abs(zl) / uL);
      float fog = mix(1.0, 0.25, smoothstep(1.3, 2.7, dn));
      float vac = mix(mix(1.0, 0.05, uVac), 1.0, smoothstep(0.62, -0.18, ndc.y));
      float copy = exp(-pow((ndc.x + 0.5) / 0.5, 2.0)) * smoothstep(-0.5, 0.15, ndc.y) * 0.62;
      float mask = mix(1.0, 1.0 - copy, uMask);
      return edge * fog * vac * mask * uAppear * uFade * uGain;
    }`;
  const boxVS = head + `
    attribute vec2 aPos; attribute vec3 aDim; attribute vec4 aTint;
    varying vec2 vUv; varying vec3 vN; varying float vY; varying float vTall;
    void main() {
      float zl = wrapZ(aPos.y);
      vec3 p = vec3(aPos.x, 0.0, zl) + position * aDim;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vec4 clip = projectionMatrix * mv;
      gl_Position = clip;
      float dn = -mv.z / uDist;
      vUv = uv; vN = normal; vY = position.y; vTall = aTint.w; vC = aTint.rgb;
      float pulse = 0.85 + 0.15 * sin(uTime * 1.3 + aPos.x * 7.0 + aPos.y * 5.0);
      vA = vis(clip, zl, dn) * mix(1.0, pulse, aTint.w);
    }`;
  const boxFS = `
    varying float vA; varying vec3 vC; varying vec2 vUv; varying vec3 vN; varying float vY; varying float vTall;
    void main() {
      if (vN.y < -0.5) discard;
      bool top = vN.y > 0.5;
      float e = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
      float edge = 1.0 - smoothstep(0.0, 0.09, e);
      float k = 1.0 + vTall * 1.1;
      float fill = top ? 0.3 : 0.08 + 0.2 * vY;
      float a = (fill * k + edge * (0.34 + 0.35 * vTall)) * vA;
      vec3 c = mix(vC, vec3(0.9, 0.97, 1.0), edge * 0.35 + (top ? 0.2 : 0.0));
      gl_FragColor = vec4(c * a, a);
    }`;
  const lineVS = head + `
    attribute vec4 aCol; attribute float aC;
    void main() {
      float zl = wrapZ(aC);
      vec3 p = position; p.z = zl + (position.z - aC);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vec4 clip = projectionMatrix * mv;
      gl_Position = clip;
      vC = aCol.rgb; vA = aCol.a * vis(clip, zl, -mv.z / uDist);
    }`;
  const lineFS = `
    varying float vA; varying vec3 vC;
    void main() { gl_FragColor = vec4(vC * vA, vA); }`;
  const ptVS = head + `
    attribute vec4 aCol; attribute float aSize;
    void main() {
      float zl = wrapZ(position.z);
      vec4 mv = modelViewMatrix * vec4(position.x, position.y, zl, 1.0);
      vec4 clip = projectionMatrix * mv;
      gl_Position = clip;
      float dn = -mv.z / uDist;
      gl_PointSize = clamp(aSize * uPx * 2.2 / max(dn, 0.0001), 1.0, 6.0 * uPx);
      vC = aCol.rgb; vA = aCol.a * vis(clip, zl, dn);
    }`;
  const ptFS = `
    varying float vA; varying vec3 vC;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      float a = vA * (1.0 - smoothstep(0.15, 0.5, d));
      gl_FragColor = vec4(vC * a, a);
    }`;
  const mk = (vertexShader, fragmentShader) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide, uniforms: shared, vertexShader, fragmentShader,
  });
  const boxMesh = new THREE.Mesh(boxGeo, mk(boxVS, boxFS));
  const lines = new THREE.LineSegments(lineGeo, mk(lineVS, lineFS));
  const points = new THREE.Points(ptGeo, mk(ptVS, ptFS));
  [boxMesh, lines, points].forEach((o) => { o.frustumCulled = false; field.add(o); });

  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

  let scale = 1, last = 0, shift = 0, born = -1;
  return {
    group: field,
    resize(w, h) {
      scale = h / 2;
      field.scale.setScalar(scale);
      shared.uDist.value = scale * CAM;
      shared.uPx.value = Math.min(devicePixelRatio || 1, mobile ? 1.25 : 2);
    },
    // intro 0 = skimming the towers under the loader, 1 = landed oblique view
    update(time, progress, intro) {
      const t = reduced ? 0 : time;
      if (born < 0) born = t;
      const dt = last ? Math.min(0.05, Math.max(0, t - last)) : 0.016;
      last = t;
      const f = reduced ? 1 : smooth(0, 1, intro);
      const dive = progress; // scrolling drops toward the rooftops
      const a = lerp(0.13, 0.56, f) - dive * 0.25;           // view elevation
      const dC = lerp(3.7, 5.3, f) - dive * 1.5;             // distance to the map centre
      const cy = lerp(0.3, -0.02, f) - dive * 0.1;           // where the centre sits on screen
      shift += dt * lerp(1.9, 0.14, f);
      field.rotation.x = a;
      field.position.set(0, (cy * dC) / CAM * scale, (CAM - dC) * scale);
      shared.uTime.value = t;
      shared.uShift.value = shift;
      shared.uMask.value = f;
      shared.uVac.value = f;
      shared.uAppear.value = reduced ? 1 : smooth(0, 1, (t - born) / 1.1);
      shared.uFade.value = 1 - smooth(0.45, 1, progress);
      shared.uGain.value = lerp(0.5, 1.0, f);
    },
    destroy() {
      boxGeo.dispose(); unit.dispose(); lineGeo.dispose(); ptGeo.dispose();
      [boxMesh, lines, points].forEach((o) => o.material.dispose());
      scene.remove(field);
    },
  };
}
