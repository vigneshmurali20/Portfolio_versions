// Hero background layer: an isometric scanned city laid flat on a plane behind
// the page. The grid is projected isometrically in 2D, so it reads as a plan
// view of the district rather than a receding perspective. Points fade out in
// the areas where the headline, the body copy and the portrait sit, so the
// layer stays behind them.
//
// Units: the scene lives in half the hero height, so it never stretches.
export function createHeroWorld({ THREE, scene, reduced }) {
  const field = new THREE.Group();
  field.name = 'hero-iso-city';
  scene.add(field);

  const mobile = matchMedia('(max-width: 860px)').matches;
  const budget = mobile ? 0.55 : 1;

  let seed = 20261114;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

  // isometric projection: ground grid (gx, gz), height y in the same units
  const T = 0.046; // size of one grid cell
  const COS = Math.cos(Math.PI / 6), SIN = Math.sin(Math.PI / 6);
  const proj = (gx, gz, y = 0) => [(gx - gz) * COS * T, -(gx + gz) * SIN * T + y, 0];

  const COOL = [0.78, 0.9, 1], WARM = [1, 0.62, 0.28], LIT = [1, 0.9, 0.72], RED = [1, 0.22, 0.2];
  const P = [], C = [], S = [], K = [];
  // kind: 0 street, 1 facade, 2 lit window, 3 roof, 4 streetlight, 5 perimeter
  const add = (p, v, kind, size = 1, tint = COOL) => {
    P.push(p[0], p[1], p[2]);
    C.push(v * tint[0], v * tint[1], v * tint[2]);
    S.push(size * (0.7 + rnd() * 0.6));
    K.push(kind);
  };

  /* ---------------------------------------------------------- buildings */
  const GRID = 14; // grid cells in each direction from the centre
  const roofs = [];
  // a vertical face between two ground points, floors and window columns
  const face = (ax, az, bx, bz, H, tone, lights) => {
    const len = Math.hypot(bx - ax, bz - az);
    const floor = 0.05, stepS = 0.035 / Math.sqrt(budget);
    for (let s = 0; s <= len; s += stepS) {
      const t = s / len, gx = ax + (bx - ax) * t, gz = az + (bz - az) * t;
      for (let y = 0; y <= H; y += floor) {
        if (rnd() < 0.2) continue; // scan dropout
        const lit = lights && rnd() < 0.02;
        add(proj(gx, gz, y), lit ? 1.1 : tone * (0.5 + rnd() * 0.35), lit ? 2 : 1, lit ? 1.5 : 0.9, lit ? LIT : COOL);
      }
    }
    // hard vertical edges read brightest in a scan
    for (let y = 0; y <= H; y += floor * 0.7) {
      add(proj(ax, az, y), tone * 1.1, 1, 1);
      add(proj(bx, bz, y), tone * 1.1, 1, 1);
    }
  };
  const building = (gx0, gz0, w, d, H) => {
    const dist = Math.hypot(gx0 + w / 2, gz0 + d / 2);
    const tone = 0.75 + Math.min(0.6, H * 0.5);
    // the two faces that turn toward the viewer in the isometric view
    face(gx0 + w, gz0, gx0 + w, gz0 + d, H, tone, H > 0.3);
    face(gx0, gz0 + d, gx0 + w, gz0 + d, H, tone * 0.7, H > 0.3);
    // roof: a sparse grid of points, edges brighter
    const rs = 0.09 / Math.sqrt(budget);
    for (let a = 0; a <= w; a += rs) {
      for (let b = 0; b <= d; b += rs) {
        if (rnd() < 0.35) continue;
        const edge = a < rs || b < rs || a > w - rs || b > d - rs;
        add(proj(gx0 + a, gz0 + b, H), edge ? tone : tone * 0.45, 3, edge ? 1 : 0.8);
      }
    }
    roofs.push({ x: proj(gx0 + w / 2, gz0 + d / 2, H)[0], y: proj(gx0 + w / 2, gz0 + d / 2, H)[1], gx: gx0 + w / 2, gz: gz0 + d / 2, h: H, dist });
  };

  // a district on a grid: towers peak at the centre, lower toward the edges
  const BLOCK = 0.72, STREET = 0.28, PITCH = BLOCK + STREET;
  for (let gx = -GRID; gx < GRID; gx++) {
    for (let gz = -GRID; gz < GRID; gz++) {
      const cx = gx * PITCH + STREET / 2, cz = gz * PITCH + STREET / 2;
      const dist = Math.hypot(cx, cz) / (GRID * PITCH);
      if (dist > 0.8) continue;
      const peak = Math.exp(-dist * dist * 9);
      // a few blocks are empty lots, which keeps the grid from looking stamped
      if (rnd() < 0.12 + dist * 0.25) continue;
      const w = BLOCK * (0.7 + rnd() * 0.25), d = BLOCK * (0.7 + rnd() * 0.25);
      const H = 0.04 + rnd() * 0.12 + peak * (0.45 + rnd() * 0.9) * (rnd() < 0.85 ? 1 : 0.35);
      building(cx, cz, w, d, H);
    }
  }

  /* ----------------------------------------------- streets and lights */
  const sStep = 0.05 / Math.sqrt(budget);
  const street = (p) => {
    if (rnd() < 0.08) add([p[0], p[1] + 0.005, p[2]], 1.2 + rnd() * 0.5, 4, 2.2, WARM);
    else if (rnd() < 0.5) add(p, 0.35 + rnd() * 0.2, 0, 1);
  };
  for (let g = -GRID; g <= GRID; g++) {
    const edge = g * PITCH - STREET / 2 + STREET / 2;
    for (let t = -GRID * PITCH; t < GRID * PITCH; t += sStep) {
      street(proj(edge, t)); // streets running along gz
      street(proj(t, edge)); // streets running along gx
    }
  }
  // a red perimeter line rings the core district, drawn along a street
  const R = 0.5 * GRID * PITCH * 0.42;
  const ring = [[-R, -R], [R, -R], [R, R], [-R, R], [-R, -R]];
  for (let i = 0; i < ring.length - 1; i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    for (let s = 0; s <= len; s += 0.016) {
      const t = s / len;
      add(proj(ax + (bx - ax) * t, az + (bz - az) * t, 0.004), 0.95, 5, 1.2, RED);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geometry.setAttribute('aColor', new THREE.Float32BufferAttribute(C, 3));
  geometry.setAttribute('aSize', new THREE.Float32BufferAttribute(S, 1));
  geometry.setAttribute('aKind', new THREE.Float32BufferAttribute(K, 1));

  const uniforms = {
    uTime: { value: 0 }, uDist: { value: 1000 }, uPx: { value: 1 }, uIntro: { value: reduced ? 1 : 0 },
  };
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms,
    vertexShader: `
      uniform float uTime; uniform float uDist; uniform float uPx; uniform float uIntro;
      attribute vec3 aColor; attribute float aSize; attribute float aKind;
      varying vec3 vColor; varying float vAlpha;
      void main() {
        vec3 p = position;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vec4 clip = projectionMatrix * mv;
        gl_Position = clip;
        vec2 ndc = clip.xy / max(clip.w, 0.0001);
        float depth = -mv.z;
        gl_PointSize = max(1.2, aSize * uPx * 4.2);
        // the scan resolves outward from the centre on load
        float r = length(p.xy);
        float built = smoothstep(r - 0.25, r, uIntro * 1.6 - 0.1);
        // a scan sweep passes over the plan every few seconds
        float sweep = mod(uTime * 0.35, 2.4) - 0.2;
        float pulse = exp(-pow(r - sweep, 2.0) * 9.0);
        // lit windows flicker
        float s = fract(sin(dot(p.xy, vec2(12.9898, 78.233))) * 43758.5453);
        float flick = (aKind > 1.5 && aKind < 2.5) ? step(0.25, fract(s * 7.0 + uTime * 0.05 * s)) : 1.0;
        // keep the plane behind the copy and the portrait: strongest low and
        // centre, faded out across the headline column and the portrait
        float mask = 0.03 + 0.97 * exp(-pow((ndc.x - 0.2) / 0.36, 2.0)) * exp(-pow((ndc.y + 0.35) / 0.5, 2.0));
        vColor = aColor * (1.0 + pulse * (aKind < 0.5 ? 1.4 : 0.5));
        float a = 0.55 * (aKind < 0.5 ? 0.42 : aKind < 1.5 ? 0.5 : aKind < 2.5 ? 0.85 : aKind < 3.5 ? 0.42 : aKind < 4.5 ? 0.75 : 0.8);
        vAlpha = a * mask * built * flick;
      }`,
    fragmentShader: `
      varying vec3 vColor; varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        gl_FragColor = vec4(vColor, vAlpha * (1.0 - smoothstep(0.25, 0.5, d)));
      }`,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  field.add(points);

  /* -------------------------------------------- surveillance network */
  // hubs on the tallest towers; nearby rooftops wire into the closest hub
  const tall = roofs.filter((r) => r.dist < 0.45).sort((a, b) => b.h - a.h);
  const hubs = [];
  for (const r of tall) {
    if (hubs.length >= (mobile ? 3 : 4)) break;
    if (hubs.every((h) => Math.hypot(h.x - r.x, h.y - r.y) > 0.25)) hubs.push(r);
  }
  const leaves = roofs.filter((r) => r.dist < 0.4 && !hubs.includes(r)).sort(() => rnd() - 0.5).slice(0, mobile ? 8 : 13);
  const links = [];
  leaves.forEach((l) => {
    let best = hubs[0], bd = Infinity;
    hubs.forEach((h) => { const d = Math.hypot(h.x - l.x, h.y - l.y); if (d < bd) { bd = d; best = h; } });
    if (best) links.push([best, l]);
  });
  for (let i = 0; i < hubs.length; i++) for (let j = i + 1; j < hubs.length; j++) if (j === i + 1 || rnd() < 0.4) links.push([hubs[i], hubs[j]]);
  const at = (r) => [r.x, r.y + 0.02, 0.01]; // nodes hover just above the roofs

  const lineV = [];
  links.forEach(([a, b]) => lineV.push(...at(a), ...at(b)));
  const lineGeometry = new THREE.BufferGeometry();
  lineGeometry.setAttribute('position', new THREE.Float32BufferAttribute(lineV, 3));
  const lineMaterial = new THREE.LineBasicMaterial({ color: 0xe6eef2, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  field.add(new THREE.LineSegments(lineGeometry, lineMaterial));

  // diamond outline markers; hubs larger and in the one cyan accent
  const nodeP = [], nodeS = [], nodeH = [];
  hubs.forEach((h) => { nodeP.push(...at(h)); nodeS.push(16); nodeH.push(1); });
  leaves.forEach((l) => { nodeP.push(...at(l)); nodeS.push(9); nodeH.push(0); });
  const nodeGeometry = new THREE.BufferGeometry();
  nodeGeometry.setAttribute('position', new THREE.Float32BufferAttribute(nodeP, 3));
  nodeGeometry.setAttribute('aSize', new THREE.Float32BufferAttribute(nodeS, 1));
  nodeGeometry.setAttribute('aHub', new THREE.Float32BufferAttribute(nodeH, 1));
  const nodeUniforms = { uAlpha: { value: 0 }, uPx: uniforms.uPx, uTime: uniforms.uTime };
  const nodeMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: nodeUniforms,
    vertexShader: `
      uniform float uPx; uniform float uTime; attribute float aSize; attribute float aHub; varying float vHub;
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uPx * (1.0 + aHub * 0.15 * sin(uTime * 2.0 + position.x * 5.0));
        vHub = aHub;
      }`,
    fragmentShader: `
      uniform float uAlpha; varying float vHub;
      void main() {
        vec2 q = abs(gl_PointCoord - 0.5);
        float d = q.x + q.y;
        if (d > 0.5) discard;
        float ring = smoothstep(0.32, 0.38, d);
        vec3 c = mix(vec3(0.92, 0.95, 0.96), vec3(0.42, 0.86, 0.92), vHub);
        gl_FragColor = vec4(c, ring * uAlpha);
      }`,
  });
  const nodes = new THREE.Points(nodeGeometry, nodeMaterial);
  nodes.frustumCulled = false;
  field.add(nodes);

  // data pulses travel from each rooftop into its hub
  const pulseA = [], pulseB = [], pulseO = [];
  links.forEach(([a, b]) => {
    const n = 1 + (rnd() < 0.4 ? 1 : 0);
    for (let i = 0; i < n; i++) { pulseA.push(...at(a)); pulseB.push(...at(b)); pulseO.push(rnd()); }
  });
  const pulseGeometry = new THREE.BufferGeometry();
  pulseGeometry.setAttribute('position', new THREE.Float32BufferAttribute(pulseA, 3));
  pulseGeometry.setAttribute('aEnd', new THREE.Float32BufferAttribute(pulseB, 3));
  pulseGeometry.setAttribute('aOffset', new THREE.Float32BufferAttribute(pulseO, 1));
  const pulseMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: nodeUniforms,
    vertexShader: `
      uniform float uPx; uniform float uTime; attribute vec3 aEnd; attribute float aOffset; varying float vA;
      void main() {
        float t = fract(uTime * 0.18 + aOffset);
        vec3 p = mix(aEnd, position, t);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = 4.0 * uPx;
        vA = sin(t * 3.14159);
      }`,
    fragmentShader: `
      uniform float uAlpha; varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5) discard;
        gl_FragColor = vec4(0.75, 0.95, 1.0, (1.0 - d * 2.0) * vA * uAlpha);
      }`,
  });
  const pulses = new THREE.Points(pulseGeometry, pulseMaterial);
  pulses.frustumCulled = false;
  field.add(pulses);

  let height = 1;
  return {
    group: field,
    resize(w, h) {
      height = h;
      const s = h / 2;
      field.scale.setScalar(s);
      uniforms.uDist.value = s / Math.tan(Math.PI / 12);
      uniforms.uPx.value = Math.min(devicePixelRatio || 1, mobile ? 1.25 : 2);
      // the plan sits behind the portrait, so keep it centred on the screen
      field.position.x = 0;
      field.position.y = -0.12 * s;
    },
    update(time, progress, intro) {
      const t = reduced ? 0 : time;
      uniforms.uTime.value = t;
      uniforms.uIntro.value = intro;
      // as the page scrolls the plan drifts down and away, the way the journey takes over
      field.position.y = (-0.12 - progress * 0.35) * (height / 2);
      field.position.z = -progress * 0.6 * (height / 2);
      const net = Math.max(0, intro * 1.4 - 0.4) * (1 - progress);
      lineMaterial.opacity = 0.16 * net;
      nodeUniforms.uAlpha.value = 0.85 * net;
    },
    destroy() {
      [geometry, lineGeometry, nodeGeometry, pulseGeometry].forEach((g) => g.dispose());
      [material, lineMaterial, nodeMaterial, pulseMaterial].forEach((m) => m.dispose());
      scene.remove(field);
    },
  };
}
