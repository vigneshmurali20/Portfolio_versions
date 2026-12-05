// Hero background layer: a chromatic point-cloud city that flies.
//
// One strip of towers, streets and neon streams past the camera. While the page
// loads the camera runs at street level, down a boulevard between the towers;
// when the loader lifts it climbs out over the rooftops and settles into the
// aerial view behind the headline and portrait, still drifting forward.
//
// Look: facades are scanned point clouds in cool blue-white, with warm and cyan
// windows, magenta/orange signs, thin neon beams and a glowing river. The cloud
// is drawn three times, once per colour channel, with each channel pushed a
// little along the radius, which gives the chromatic fringing of a fast lens.
// Everything is points, so the layer stays light and the copy stays readable.
//
// Units: the scene lives in half the hero height (the field is scaled to it).
// The camera sits 3.73 units in front of the origin with a 30deg fov.
export function createHeroWorld({ THREE, scene, reduced }) {
  const field = new THREE.Group();
  field.name = 'hero-chromatic-city';
  scene.add(field);

  const mobile = matchMedia('(max-width: 860px)').matches;
  const budget = mobile ? 0.5 : 1;
  const CAM = 1 / Math.tan(Math.PI / 12); // camera distance in units, 3.73

  let seed = 20261205;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

  // ground plane XZ, towers up +Y, the strip runs away along -Z and wraps
  const PITCH = 0.62, BLOCK = 0.44;
  const COLS = mobile ? 11 : 17; // cell columns either side of the boulevard
  const ROWS = mobile ? 30 : 42;
  const L = ROWS * PITCH;

  const COOL = [0.55, 0.74, 1], ICE = [0.86, 0.94, 1], CYAN = [0.2, 0.85, 1];
  const WARM = [1, 0.62, 0.28], MAG = [1, 0.28, 0.72], RED = [1, 0.25, 0.2];
  const P = [], C = [], S = [], K = [];
  // kind: 0 ground, 1 facade, 2 lit window, 3 roof, 4 streetlight, 5 river, 6 beam, 7 sign
  const add = (x, y, z, v, kind, size = 1, tint = COOL) => {
    P.push(x, y, z); C.push(v * tint[0], v * tint[1], v * tint[2]);
    S.push(size * (0.75 + rnd() * 0.5)); K.push(kind);
  };

  const sStep = 0.052 / Math.sqrt(budget), floor = 0.07;
  const litTints = [WARM, WARM, WARM, CYAN, ICE, MAG];
  const face = (ax, az, bx, bz, H, tone, lights) => {
    const len = Math.hypot(bx - ax, bz - az);
    for (let s = 0; s <= len; s += sStep) {
      const t = s / len, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
      for (let y = 0; y <= H; y += floor) {
        if (rnd() < 0.24) continue; // scan dropout
        const lit = lights && rnd() < 0.045;
        if (lit) add(x, y, z, 1.15, 2, 1.7, litTints[(rnd() * litTints.length) | 0]);
        else add(x, y, z, tone * (0.5 + rnd() * 0.4), 1, 1);
      }
    }
    for (let y = 0; y <= H; y += floor * 0.5) { // hard edges read brightest
      add(ax, y, az, tone * 1.15, 1, 1.05);
      add(bx, y, bz, tone * 1.15, 1, 1.05);
    }
  };

  const signs = [];
  const building = (x0, z0, w, d, H) => {
    const tone = 0.78 + Math.min(0.5, H * 0.3);
    face(x0, z0, x0 + w, z0, H, tone * 0.8, H > 0.25);       // back
    face(x0, z0 + d, x0 + w, z0 + d, H, tone, H > 0.25);     // front, toward the camera
    face(x0, z0, x0, z0 + d, H, tone * 0.85, H > 0.25);      // left
    face(x0 + w, z0, x0 + w, z0 + d, H, tone * 0.85, H > 0.25); // right
    const rs = 0.1 / Math.sqrt(budget);
    for (let a = 0; a <= w; a += rs) for (let b = 0; b <= d; b += rs) {
      if (rnd() < 0.4) continue;
      const edge = a < rs || b < rs || a > w - rs || b > d - rs;
      add(x0 + a, H, z0 + b, edge ? tone : tone * 0.4, 3, edge ? 1.05 : 0.8);
    }
    // neon beam from the tallest roofs, like the antennas in the reference
    if (H > 1.35 && rnd() < 0.7) {
      const bx = x0 + w / 2, bz = z0 + d / 2, top = H + 0.9 + rnd() * 1.2;
      for (let y = H; y <= top; y += 0.04) add(bx, y, bz, 0.9 * (1 - (y - H) / (top - H) * 0.6), 6, 1.1, rnd() < 0.5 ? CYAN : ICE);
    }
    // a glowing sign on some faces that look onto the boulevard
    if (H > 0.5 && rnd() < 0.18 && Math.abs(x0 + w / 2) < 3.2) signs.push({ x: x0 + w / 2, z: z0 + d + 0.002, y: H * (0.35 + rnd() * 0.4) });
  };

  for (let gx = -COLS; gx <= COLS; gx++) {
    if (gx === 0) continue; // the boulevard
    for (let gz = 0; gz < ROWS; gz++) {
      const cx = gx * PITCH, cz = -gz * PITCH;
      const ax = Math.abs(cx);
      if (rnd() < 0.06 + ax * 0.012) continue; // empty lots
      const peak = Math.exp(-(ax * ax) / 11);
      const w = BLOCK * (0.72 + rnd() * 0.26), d = BLOCK * (0.72 + rnd() * 0.26);
      let H = 0.05 + rnd() * 0.13 + peak * (0.35 + rnd() * 1.15) * (rnd() < 0.85 ? 1 : 0.35);
      if (ax < 4.8 && rnd() < 0.045) H += 1.3 + rnd() * 1.1; // hero towers
      building(cx - w / 2, cz - d / 2, w, d, H);
    }
  }
  for (const s of signs) {
    const tint = [MAG, WARM, CYAN, RED][(rnd() * 4) | 0], sw = 0.12 + rnd() * 0.1, sh = 0.2 + rnd() * 0.3;
    for (let a = 0; a <= sw; a += 0.022) for (let b = 0; b <= sh; b += 0.022) add(s.x - sw / 2 + a, s.y + b, s.z, 1.1, 7, 1.5, tint);
  }

  // ground scan, the boulevard's lamps and lane marks, and the neon river
  for (let i = 0; i < Math.round(9000 * budget); i++) add((rnd() - 0.5) * 2 * COLS * PITCH, 0, -rnd() * L, 0.3 + rnd() * 0.25, 0, 0.9);
  for (let z = 0; z > -L; z -= 0.32) {
    for (const x of [-0.27, 0.27]) add(x, 0.12, z, 1.3, 4, 2.3, WARM);
    for (let k = 0; k < 6; k++) add(0, 0.002, z - k * 0.025, 0.8, 1, 0.9, ICE);
  }
  const riverX = (z) => 3.1 + Math.sin(z * 0.55) * 0.9 + Math.sin(z * 1.7) * 0.18;
  for (let z = 0; z > -L; z -= 0.012 / Math.sqrt(budget)) {
    const w = 0.1 + Math.sin(z * 0.9) * 0.035;
    for (let k = 0; k < 3; k++) add(riverX(z) + (rnd() - 0.5) * w, 0.004, z, 0.9 + rnd() * 0.5, 5, 1.35, CYAN);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geometry.setAttribute('aColor', new THREE.Float32BufferAttribute(C, 3));
  geometry.setAttribute('aSize', new THREE.Float32BufferAttribute(S, 1));
  geometry.setAttribute('aKind', new THREE.Float32BufferAttribute(K, 1));

  const shared = {
    uTime: { value: 0 }, uPx: { value: 1 }, uShift: { value: 0 }, uL: { value: L }, uDist: { value: 1000 },
    uAppear: { value: reduced ? 1 : 0 }, uMask: { value: 0 }, uFade: { value: 1 }, uCA: { value: 0.02 }, uGain: { value: 1 },
  };
  const vertexShader = `
    uniform float uTime; uniform float uPx; uniform float uShift; uniform float uL; uniform float uDist;
    uniform float uAppear; uniform float uMask; uniform float uFade; uniform float uCA; uniform float uGain; uniform float uChan;
    attribute vec3 aColor; attribute float aSize; attribute float aKind;
    varying vec3 vColor; varying float vAlpha;
    void main() {
      vec3 p = position;
      p.z = mod(p.z + uShift, uL) - uL; // the strip wraps, so the flight never ends
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vec4 clip = projectionMatrix * mv;
      float depth = max(-mv.z, 1.0);
      float dn = depth / uDist;
      vec2 ndc = clip.xy / max(clip.w, 0.0001);
      // chromatic aberration: red pushed outward, blue pulled in, growing toward the edges
      float k = (uChan - 1.0) * uCA * (0.5 + length(ndc));
      clip.xy += ndc * k * clip.w;
      gl_Position = clip;
      gl_PointSize = clamp(aSize * uPx * 5.5 / max(dn, 0.0001), 1.0, 11.0 * uPx);
      float near = smoothstep(0.03, 0.14, dn);
      float fog = exp(-max(0.0, dn - 1.1) * 0.34);
      // a scan line sweeps away down the strip
      float wave = -mod(uTime * 2.4, 22.0);
      float pulse = exp(-pow(p.z - wave, 2.0) * 2.2);
      float s = fract(sin(dot(p.xz, vec2(12.9898, 78.233)) + p.y * 3.1) * 43758.5453);
      float flick = (aKind > 1.5 && aKind < 2.5) ? step(0.22, fract(s * 7.0 + uTime * 0.06 * s)) : 1.0;
      // landed: keep the plane behind the copy and the portrait
      float mask = mix(1.0, 0.14 + 0.86 * exp(-pow((ndc.x - 0.12) / 0.7, 2.0)) * exp(-pow((ndc.y + 0.1) / 1.1, 2.0)), uMask);
      vColor = aColor * (1.0 + pulse * 0.9);
      float a = aKind < 0.5 ? 0.4 : aKind < 1.5 ? 0.55 : aKind < 2.5 ? 0.95 : aKind < 3.5 ? 0.5 : aKind < 4.5 ? 0.9 : aKind < 5.5 ? 0.85 : aKind < 6.5 ? 0.5 : 0.9;
      vAlpha = a * near * fog * mask * uAppear * uFade * uGain * flick;
    }`;
  const fragmentShader = `
    uniform float uChan; varying vec3 vColor; varying float vAlpha;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      if (d > 0.5) discard;
      float a = vAlpha * (1.0 - smoothstep(0.2, 0.5, d));
      vec3 c = vColor * vec3(uChan < 0.5 ? 1.0 : 0.0, (uChan > 0.5 && uChan < 1.5) ? 1.0 : 0.0, uChan > 1.5 ? 1.0 : 0.0);
      gl_FragColor = vec4(c, a);
    }`;
  const materials = [0, 1, 2].map((chan) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { ...shared, uChan: { value: chan } }, vertexShader, fragmentShader,
  }));
  materials.forEach((m) => { const pts = new THREE.Points(geometry, m); pts.frustumCulled = false; field.add(pts); });
  const setU = (name, v) => materials.forEach((m) => { m.uniforms[name].value = v; });
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

  let height = 1, scale = 1, last = 0, shift = 0, born = -1;
  return {
    group: field,
    resize(w, h) {
      height = h; scale = h / 2;
      field.scale.setScalar(scale);
      setU('uDist', scale * CAM);
      setU('uPx', Math.min(devicePixelRatio || 1, mobile ? 1.25 : 2));
    },
    // intro 0 = street-level flight under the loader, 1 = landed aerial view
    update(time, progress, intro) {
      const t = reduced ? 0 : time;
      if (born < 0) born = t;
      const dt = last ? Math.min(0.05, Math.max(0, t - last)) : 0.016;
      last = t;
      const f = reduced ? 1 : smooth(0, 1, intro);
      // altitude and pitch; scrolling drops the camera toward the streets
      const H = lerp(0.13, 2.3, f) * lerp(1, 0.4, progress);
      const th = lerp(0, 0.2, f) + progress * 0.18;
      shift += dt * lerp(1.5, 0.24, f);
      field.rotation.x = th;
      field.position.set(0, -H * Math.cos(th) * scale, (lerp(CAM - 0.25, CAM - 0.3, f) - H * Math.sin(th)) * scale);
      setU('uTime', t);
      setU('uShift', shift);
      setU('uMask', f);
      setU('uAppear', reduced ? 1 : smooth(0, 1, (t - born) / 1.1));
      setU('uFade', 1 - smooth(0.4, 1, progress));
      setU('uCA', lerp(0.011, 0.008, f)); // the fringe is strongest at speed
      setU('uGain', lerp(0.8, 1.0, f));
    },
    destroy() {
      geometry.dispose();
      materials.forEach((m) => m.dispose());
      scene.remove(field);
    },
  };
}
