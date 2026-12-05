// Hero background layer: a dark cyberpunk city grid seen from an oblique angle.
//
// Towers are dark glass with thin edge lines, floor bands and a few lit windows,
// stepped (podium + tower) and placed on a fine street grid. The ground is its own
// layer, a dark plate with the grid etched into it. Brightness is held at the
// centre of the map and falls off toward the edges, and the top of the screen is
// left empty so the headline reads.
//
// Interaction: every couple of seconds one or two towers light up like a selected
// building (bright body, ground ring, beam), then settle back to dark.
//
// Flight: under the loader the camera skims low through the towers, then climbs to
// the oblique view when the loader lifts and keeps drifting. Scrolling dives the
// camera toward the rooftops while the city fades.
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

  // map: XZ ground, towers up +Y. Z wraps so the flight never ends. Sizes are whole
  // multiples of the avenue spacing so the wrap seam stays on the grid.
  const P = mobile ? 0.13 : 0.085;           // block pitch
  const COLS = 9 * (mobile ? 6 : 14), ROWS = 8 * (mobile ? 5 : 10);
  const W = COLS * P, D = ROWS * P;          // D is the wrap period
  const TAU = Math.PI * 2;
  const riverX = (z) => 1.5 + 0.8 * Math.sin((TAU * z) / D) + 0.28 * Math.sin((TAU * 2 * z) / D + 1.1);
  const DT = { x: 0.35, z: -0.1, r: 1.35 }; // downtown

  const BLUE = [0.3, 0.55, 0.95], ICE = [0.7, 0.88, 1], CYAN = [0.1, 0.85, 1];
  const MAG = [1, 0.22, 0.7], ORG = [1, 0.5, 0.18], YEL = [1, 0.86, 0.18];

  // ---------- towers ----------
  const boxes = [], picks = [];
  let id = 0;
  const push = (x, z, w, h, d, t, tall, bid) => boxes.push([x, z, w, h, d, t[0], t[1], t[2], tall, bid]);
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
      const w = P * (0.66 + rnd() * 0.26), d = P * (0.66 + rnd() * 0.26);
      const tall = Math.min(1, h / 0.34);
      const r = rnd();
      const t = r < 0.05 ? MAG : r < 0.09 ? ORG : r < 0.2 ? CYAN : tall > 0.5 ? ICE : BLUE;
      const bid = id++;
      if (h > 0.075) { // podium plus a set-back tower
        push(x, z, w, h * 0.42, d, t, tall * 0.5, bid);
        push(x, z, w * 0.68, h, d * 0.68, t, tall, bid);
      } else push(x, z, w, h, d, t, tall, bid);
      if (h > 0.05 && Math.abs(x) < 1.7) picks.push({ id: bid, x, z, h });
    }
  }
  const n = boxes.length;
  const aPos = new Float32Array(n * 2), aDim = new Float32Array(n * 3), aTint = new Float32Array(n * 4), aId = new Float32Array(n);
  boxes.forEach((b, k) => {
    aPos.set([b[0], b[1]], k * 2); aDim.set([b[2], b[3], b[4]], k * 3); aTint.set([b[5], b[6], b[7], b[8]], k * 4); aId[k] = b[9];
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
  boxGeo.setAttribute('aId', new THREE.InstancedBufferAttribute(aId, 1));
  boxGeo.instanceCount = n;

  // ---------- lines: avenues, rings, river banks, routes, beams ----------
  const lv = [], lc = [], lz = [];
  const seg = (x0, y0, z0, x1, y1, z1, c, a0, a1 = a0) => {
    const zc = (z0 + z1) / 2;
    lv.push(x0, y0, z0, x1, y1, z1);
    lc.push(c[0], c[1], c[2], a0, c[0], c[1], c[2], a1);
    lz.push(zc, zc);
  };
  for (let i = 0; i < COLS; i += 9) {
    const x = i * P - W / 2;
    for (let z = -D / 2; z < D / 2 - 0.01; z += 0.55) seg(x, 0.001, z, x, 0.001, Math.min(z + 0.55, D / 2), CYAN, 0.2);
  }
  for (let j = 0; j < ROWS; j += 8) {
    const z = j * P - D / 2;
    seg(-W / 2, 0.001, z, W / 2, 0.001, z, CYAN, 0.2);
  }
  [0.75, 1.5, 2.3].forEach((r, ri) => {
    const steps = 140;
    for (let s = 0; s < steps; s++) {
      const a0 = (s / steps) * TAU, a1 = ((s + 1) / steps) * TAU;
      const f = (a) => [DT.x + Math.cos(a) * r * 1.7, DT.z + Math.sin(a) * r * 1.15];
      const p0 = f(a0), p1 = f(a1);
      if (Math.abs(p0[1]) > D / 2 || Math.abs(p1[1]) > D / 2) continue;
      seg(p0[0], 0.002, p0[1], p1[0], 0.002, p1[1], ri === 1 ? ICE : BLUE, ri === 1 ? 0.3 : 0.2);
    }
  });
  for (const off of [-0.16, 0.16]) {
    for (let z = -D / 2; z < D / 2 - 0.01; z += 0.1) seg(riverX(z) + off, 0.003, z, riverX(z + 0.1) + off, 0.003, z + 0.1, CYAN, 0.5);
  }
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
  route(YEL, 0.7, -1.2, 0.6, 14); route(YEL, 0.6, 2.1, 1.3, 10); route(MAG, 0.5, -2.8, -0.8, 10); route(CYAN, 0.6, 0.8, -1.9, 10);
  boxes.forEach((b) => { if (b[3] > 0.33 && rnd() < 0.4) seg(b[0], b[3], b[1], b[0], b[3] + 0.25 + rnd() * 0.4, b[1], ICE, 0.5, 0); });
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(lv, 3));
  lineGeo.setAttribute('aCol', new THREE.Float32BufferAttribute(lc, 4));
  lineGeo.setAttribute('aC', new THREE.Float32BufferAttribute(lz, 1));

  // ---------- points: river glow ----------
  const pv = [], pc = [], ps = [];
  for (let k = 0; k < (mobile ? 1200 : 2800); k++) {
    const z = (rnd() - 0.5) * D, x = riverX(z) + (rnd() - 0.5) * 0.3;
    pv.push(x, 0.004, z); pc.push(...CYAN, 0.4 + rnd() * 0.5); ps.push(1.1 + rnd() * 0.7);
  }
  const ptGeo = new THREE.BufferGeometry();
  ptGeo.setAttribute('position', new THREE.Float32BufferAttribute(pv, 3));
  ptGeo.setAttribute('aCol', new THREE.Float32BufferAttribute(pc, 4));
  ptGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(ps, 1));

  // ground plate
  const gGeo = new THREE.PlaneGeometry(W, D);
  gGeo.rotateX(-Math.PI / 2);

  // ---------- shaders ----------
  const shared = {
    uTime: { value: 0 }, uPx: { value: 1 }, uShift: { value: 0 }, uL: { value: D }, uDist: { value: 1000 },
    uAppear: { value: reduced ? 1 : 0 }, uMask: { value: 0 }, uFade: { value: 1 }, uGain: { value: 1 },
    uVac: { value: 1 }, uLitA: { value: -1 }, uLitB: { value: -1 }, uEnvA: { value: 0 }, uEnvB: { value: 0 },
    uP: { value: P }, uW: { value: W },
  };
  const head = `
    uniform float uTime; uniform float uPx; uniform float uShift; uniform float uL; uniform float uDist;
    uniform float uAppear; uniform float uMask; uniform float uFade; uniform float uGain; uniform float uVac;
    varying float vA; varying vec3 vC;
    float wrapZ(float zc) { return mod(zc + uShift + uL * 0.5, uL) - uL * 0.5; }
    // shared visibility: wrap-edge fade, fog, empty top, copy dimming, bright centre / dim edges
    float vis(vec4 clip, float zl, float dn, float keep) {
      vec2 ndc = clip.xy / clip.w;
      float edge = 1.0 - smoothstep(0.36, 0.5, abs(zl) / uL);
      float fog = mix(1.0, 0.3, smoothstep(1.3, 2.7, dn));
      float vac = mix(mix(1.0, 0.05, uVac), 1.0, smoothstep(0.62, -0.18, ndc.y));
      float copy = exp(-pow((ndc.x + 0.5) / 0.5, 2.0)) * smoothstep(-0.5, 0.15, ndc.y) * 0.7;
      float mask = mix(1.0, 1.0 - copy, uMask);
      float cen = mix(0.4, 1.0, exp(-pow((ndc.x - 0.05) / 0.85, 2.0) - pow((ndc.y + 0.3) / 0.7, 2.0)));
      cen = mix(1.0, cen, uVac);
      return edge * fog * vac * mask * mix(cen, 1.0, keep) * uAppear * uFade * uGain;
    }`;
  const boxVS = head + `
    uniform float uLitA; uniform float uLitB; uniform float uEnvA; uniform float uEnvB;
    attribute vec2 aPos; attribute vec3 aDim; attribute vec4 aTint; attribute float aId;
    varying vec2 vUv; varying vec3 vN; varying float vY; varying float vTall; varying float vLit;
    varying vec2 vWin; varying float vH; varying float vDn; varying float vId;
    void main() {
      float zl = wrapZ(aPos.y);
      vec3 p = vec3(aPos.x, 0.0, zl) + position * aDim;
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vec4 clip = projectionMatrix * mv;
      gl_Position = clip;
      float dn = -mv.z / uDist;
      vUv = uv; vN = normal; vY = position.y; vTall = aTint.w; vC = aTint.rgb;
      vH = position.y * aDim.y; vId = aId; vDn = dn;
      vWin = vec2(uv.x * (abs(normal.x) > 0.5 ? aDim.z : aDim.x), 0.0);
      vLit = (abs(aId - uLitA) < 0.5 ? uEnvA : 0.0) + (abs(aId - uLitB) < 0.5 ? uEnvB : 0.0);
      vA = vis(clip, zl, dn, clamp(vLit, 0.0, 1.0));
    }`;
  const boxFS = `
    uniform float uTime;
    varying float vA; varying vec3 vC; varying vec2 vUv; varying vec3 vN; varying float vY; varying float vTall;
    varying float vLit; varying vec2 vWin; varying float vH; varying float vDn; varying float vId;
    void main() {
      if (vN.y < -0.5) discard;
      bool top = vN.y > 0.5;
      float e = min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y));
      float edge = 1.0 - smoothstep(0.0, 0.07, e);
      float detail = smoothstep(2.3, 1.3, vDn);
      // floor bands and windows
      float fy = fract(vH * 46.0), fx = fract(vWin.x * 46.0);
      float band = smoothstep(0.86, 1.0, fy) * detail;
      vec2 cell = floor(vec2(vWin.x * 46.0, vH * 46.0));
      float rr = fract(sin(dot(cell, vec2(12.9898, 78.233)) + vId * 3.7) * 43758.5453);
      float win = step(0.28, fx) * step(fx, 0.72) * step(0.2, fy) * step(fy, 0.62) * step(0.78, rr) * detail;
      win *= 0.65 + 0.35 * sin(uTime * (1.0 + rr * 2.0) + rr * 40.0);
      if (top) { band = 0.0; win = 0.0; }
      float lit = clamp(vLit, 0.0, 1.0);
      float body = top ? 0.16 : 0.05 + 0.1 * vY;
      float a = body + edge * (0.38 + 0.3 * vTall) + band * 0.12 + win * 0.7;
      a += lit * ((top ? 0.7 : 0.3 + 0.35 * vY) + edge * 1.1 + band * 0.4 + win * 0.6);
      vec3 base = mix(vC, vec3(0.75, 0.93, 1.0), edge * 0.3);
      vec3 c = mix(base, vec3(0.45, 0.95, 1.0), lit * 0.8);
      a *= vA;
      gl_FragColor = vec4(c * a, a);
    }`;
  const gVS = head + `
    varying vec2 vG;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vec4 clip = projectionMatrix * mv;
      gl_Position = clip;
      vG = vec2(position.x, position.z - uShift);
      vC = vec3(0.1, 0.5, 0.9);
      vA = vis(clip, position.z, -mv.z / uDist, 0.0);
    }`;
  const gFS = `
    uniform float uP; uniform float uW;
    varying float vA; varying vec3 vC; varying vec2 vG;
    void main() {
      vec2 c = vec2((vG.x + uW * 0.5) / uP, vG.y / uP);
      vec2 f = abs(fract(c + 0.5) - 0.5);
      float line = 1.0 - smoothstep(0.0, 0.06, min(f.x, f.y));
      float major = 1.0 - smoothstep(0.0, 0.1, min(abs(fract(c.x / 9.0 + 0.5) - 0.5) * 9.0, abs(fract(c.y / 8.0 + 0.5) - 0.5) * 8.0));
      float dots = (1.0 - smoothstep(0.0, 0.12, length(f))) * 0.7;
      float a = (line * 0.05 + major * 0.12 + dots * 0.07 + 0.012) * vA;
      gl_FragColor = vec4(vC * a, a);
    }`;
  const lineVS = head + `
    attribute vec4 aCol; attribute float aC;
    void main() {
      float zl = wrapZ(aC);
      vec3 p = position; p.z = zl + (position.z - aC);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vec4 clip = projectionMatrix * mv;
      gl_Position = clip;
      vC = aCol.rgb; vA = aCol.a * vis(clip, zl, -mv.z / uDist, 0.0);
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
      vC = aCol.rgb; vA = aCol.a * vis(clip, zl, dn, 0.0);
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
  const ground = new THREE.Mesh(gGeo, mk(gVS, gFS)); ground.renderOrder = 0;
  const lines = new THREE.LineSegments(lineGeo, mk(lineVS, lineFS)); lines.renderOrder = 1;
  const points = new THREE.Points(ptGeo, mk(ptVS, ptFS)); points.renderOrder = 1;
  const boxMesh = new THREE.Mesh(boxGeo, mk(boxVS, boxFS)); boxMesh.renderOrder = 2;
  [ground, lines, points, boxMesh].forEach((o) => { o.frustumCulled = false; field.add(o); });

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
  const choose = (sh) => {
    const ok = picks.filter((p) => { const z = wrapJs(p.z, sh); return z > 0.25 && z < 1.2; });
    return ok.length ? ok[(rnd() * ok.length) | 0] : null;
  };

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

      // selection: light up one or two towers at a time once landed
      if (f > 0.85 && !reduced) {
        slots.forEach((s, k) => {
          if (!s.b || t - s.t0 > LIFE) {
            if (!s.b && t - born < 2.2 + k * 1.4) return;
            s.b = choose(shift); s.t0 = s.b ? t : -99;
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
        sel.visible = env > 0.01 && f > 0.85;
        if (sel.visible) {
          sel.position.set(s.b.x, 0, wrapJs(s.b.z, shift));
          sel.material.opacity = env * 0.9 * (1 - smooth(0.45, 1, progress));
        }
      });

      shared.uTime.value = t;
      shared.uShift.value = shift;
      shared.uMask.value = f;
      shared.uVac.value = f;
      shared.uAppear.value = reduced ? 1 : smooth(0, 1, (t - born) / 1.1);
      shared.uFade.value = 1 - smooth(0.45, 1, progress);
      shared.uGain.value = lerp(0.6, 1.0, f);
    },
    destroy() {
      boxGeo.dispose(); unit.dispose(); lineGeo.dispose(); ptGeo.dispose(); gGeo.dispose();
      [ground, lines, points, boxMesh].forEach((o) => o.material.dispose());
      sels.forEach((l) => { l.geometry.dispose(); l.material.dispose(); });
      scene.remove(field);
    },
  };
}
