/*
 * The journey backdrop: one fixed Three.js particle field behind the whole
 * page, in the same scan language as the hero. Each layer of the site has
 * its own formation:
 *
 *   0 surface  (hero, marquee)                drifting scan dust
 *   1 work     (case studies, clients, impact, disciplines)  a data grid with bars
 *   2 systems  (toolbox, AI lab, showreel)    a layered network of nodes
 *   3 person   (about, testimonials)          contour terrain
 *   4 signal   (contact, footer)              a tunnel converging on a point
 *
 * Between layers sit the .descent bands. While one crosses the middle of
 * the screen the camera dives: the current formation streams past the lens
 * and the next one rises out of the depth. Inside a layer the field holds
 * still apart from a slow drift, so it never competes with reading.
 *
 * Without WebGL (or on save-data) the page keeps its plain dark background.
 */

import { createHeroWorld } from './cityCloud.js';

const WORLDS = ['heaven', 'earth', 'ocean', 'abyss', 'hell'];

/* ------------------------------------------------------------ formations */
// Each returns n points (x, y, z) in units where the visible half-height at
// z = 0 is about 2.8 (camera at z = 6, 50deg fov), plus a brightness each.
function formations(n) {
  let s = 4242;
  const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const g = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
  const make = (fn) => {
    const pos = new Float32Array(n * 3), lum = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const [x, y, z, l] = fn(i);
      pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; lum[i] = l;
    }
    return { pos, lum };
  };

  // surface: the hero's city, carried on behind the page: dark towers with edge
  // lines and window rows, a bright downtown, dim toward the edges
  const city = make(() => {
    if (rnd() < 0.08) return [g() * 9, g() * 4, -rnd() * 14 + 2, 0.2 + rnd() * 0.3]; // dust
    const cx = Math.round(g() * 10), cz = Math.round(-rnd() * 17);
    const x = cx * 0.46, z = cz * 0.46 - 2.5, base = -1.7;
    const d = Math.hypot(x / 3.2, (z + 6) / 3.0), core = Math.exp(-d * d * 1.6);
    let h = 0.06 + rnd() * rnd() * 0.26 + core * rnd() * rnd() * 2.6;
    if (core > 0.5 && rnd() < 0.07) h += 0.8 + rnd() * 1.2; // spires
    const lum = 0.22 + 0.78 * Math.min(1, core * 1.5);
    const w = 0.3, r = rnd();
    if (r < 0.4) return [x + (rnd() < 0.5 ? 0 : w), base + rnd() * h, z + (rnd() < 0.5 ? 0 : w), lum]; // corner edges
    if (r < 0.6) return [x + rnd() * w, base + h, z + (rnd() < 0.5 ? 0 : w), lum]; // roof outline
    const fy = Math.floor(rnd() * h / 0.07) * 0.07; // window rows facing the camera
    return [x + rnd() * w, base + fy, z + w, lum * (rnd() < 0.25 ? 1.1 : 0.5)];
  });

  // work: a city-like data grid; streets as lines, some cells rise as bars
  const cellH = (cx, cz) => {
    const v = Math.sin(cx * 0.9) * Math.cos(cz * 0.7) + Math.sin(cx * 0.31 + cz * 0.43) * 1.2;
    return v > 0.6 ? (v - 0.6) * 1.8 : 0;
  };
  const grid = make(() => {
    const cx = Math.floor(g() * 13), cz = Math.floor(-rnd() * 22);
    const x = cx * 0.55, z = cz * 0.55 + 1.5, base = -1.6;
    const h = cellH(cx, cz);
    if (h > 0 && rnd() < 0.55) {
      const edge = rnd() < 0.5;
      const bx = x + (edge ? (rnd() < 0.5 ? 0 : 0.36) : rnd() * 0.36), bz = z + (edge ? (rnd() < 0.5 ? 0 : 0.36) : rnd() * 0.36);
      return [bx, base + rnd() * h, bz, edge ? 0.95 : 0.55];
    }
    // street lines
    return rnd() < 0.5 ? [x + rnd() * 0.55, base, z, 0.35 + rnd() * 0.25] : [x, base, z + rnd() * 0.55, 0.35 + rnd() * 0.25];
  });

  // systems: layers of nodes, points cluster on nodes and run along edges
  const layers = [7, 11, 14, 11, 7];
  const nodes = layers.map((count, li) => Array.from({ length: count }, (_, k) => {
    const a = (k / count) * Math.PI * 2 + li;
    return [(li - 2) * 2.1, Math.sin(a) * (0.6 + count * 0.12), Math.cos(a) * (0.6 + count * 0.12) - 3];
  }));
  const network = make(() => {
    const li = Math.floor(rnd() * layers.length), node = nodes[li][Math.floor(rnd() * layers[li])];
    if (rnd() < 0.5 || li === layers.length - 1) {
      const r = Math.pow(rnd(), 2) * 0.16;
      const a = rnd() * Math.PI * 2, b = Math.acos(2 * rnd() - 1);
      return [node[0] + r * Math.sin(b) * Math.cos(a), node[1] + r * Math.cos(b), node[2] + r * Math.sin(b) * Math.sin(a), 0.9];
    }
    const next = nodes[li + 1][Math.floor(rnd() * layers[li + 1])], t = rnd();
    return [node[0] + (next[0] - node[0]) * t, node[1] + (next[1] - node[1]) * t, node[2] + (next[2] - node[2]) * t, 0.3];
  });

  // person: contour terrain, ridge lines receding into the dark
  const terrain = make(() => {
    const row = Math.floor(rnd() * 46), z = 2 - row * 0.42, x = (rnd() * 2 - 1) * 9;
    const y = -1.4 + Math.sin(x * 0.6 + row * 0.35) * 0.45 + Math.sin(x * 1.7 - row * 0.2) * 0.18 + Math.exp(-((x - 1.5) ** 2) / 3 - ((row - 18) ** 2) / 60) * 1.6;
    return [x, y, z, 0.35 + rnd() * 0.5];
  });

  // signal: a tunnel of rings converging on a bright point far ahead
  const tunnel = make(() => {
    const t = Math.pow(rnd(), 0.7), a = rnd() * Math.PI * 2 + t * 6;
    const r = 2.6 * (1 - t * 0.92) + g() * 0.04;
    return [Math.cos(a) * r, Math.sin(a) * r * 0.85, 3 - t * 26, 0.3 + t * 0.7];
  });

  return [city, grid, network, terrain, tunnel];
}

// one colour per formation: cool scan white, ice blue, cyan, warm white, ember
const TINTS = [[0.55, 0.8, 1], [0.78, 0.9, 1], [0.45, 0.88, 0.95], [0.95, 0.9, 0.82], [1, 0.55, 0.32]];

export function createWorld({ reduced }) {
  const root = document.documentElement;
  const canvas = document.querySelector('[data-world-canvas]');

  // Every section is a stop: the backdrop changes at each section edge, not only at
  // the five layer changes. Each stop has its own city look (angle, district, tint);
  // the layer (particle formation) changes only where data-world changes.
  let secs = [];
  const measure = () => {
    const hero = document.querySelector('main .hero') || document.querySelector('main section');
    const rest = [...document.querySelectorAll('main section:not(.hero), footer')].filter((e) => e !== hero && e.dataset.world);
    secs = [hero, ...rest].filter(Boolean).map((el) => ({ el, world: Math.max(0, WORLDS.indexOf(el.dataset.world)) }));
    if (secs[0]) secs[0].world = 0;
  };
  // Live, not cached: pins, lazy images and fonts keep changing the layout, so each
  // section's top is read from the page every time. frac runs 0 -> 1 while the edge of
  // section cur + 1 travels from the bottom of the screen to the top.
  const liveState = () => {
    let cur = 0;
    for (let k = 1; k < secs.length; k++) {
      const top = secs[k].el.getBoundingClientRect().top;
      if (top <= 0) cur = k;
      else if (top < innerHeight) return { cur, edge: top, frac: 1 - top / innerHeight };
      else break;
    }
    return { cur, edge: -1, frac: 0 };
  };
  let current = -1;
  const label = () => {
    if (!secs.length) return;
    const st = liveState();
    const now = secs[Math.min(secs.length - 1, st.cur + (st.frac > 0.5 ? 1 : 0))].world;
    if (now !== current) { current = now; root.dataset.worldNow = WORLDS[now]; }
  };
  measure(); label();
  addEventListener('scroll', label, { passive: true });
  addEventListener('resize', () => { measure(); label(); });
  addEventListener('load', () => { measure(); label(); });
  new ResizeObserver(() => { measure(); label(); }).observe(document.body);

  if (!canvas || navigator.connection?.saveData) return;
  const start = () => import('three').then((THREE) => run(THREE)).catch((err) => console.warn('Journey backdrop disabled:', err));
  if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 2500 });
  else setTimeout(start, 1200);

  function run(THREE) {
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'low-power' });
    } catch { return; }
    const mobile = matchMedia('(max-width: 860px)').matches;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile ? 1.25 : 1.5));
    renderer.setClearColor(0x030404, 1);
    renderer.autoClear = false;
    const scene = new THREE.Scene();
    // the hero's city, carried behind every layer with its own look per layer
    const cityScene = new THREE.Scene();
    const city = createHeroWorld({ THREE, scene: cityScene, reduced });
    const cityCam = new THREE.PerspectiveCamera(30, 1, 1, 10000);
    const LOOKS = [
      { yaw: 0, tilt: 0, cy: 0, gain: 0, tint: [1, 1, 1] },
      { yaw: 0.16, tilt: -0.02, cy: -0.05, gain: 0.5, tint: [0.85, 0.95, 1.1] },
      { yaw: 0.34, tilt: 0.03, cy: -0.12, gain: 0.42, tint: [0.7, 1, 1.1] },
      { yaw: 0.54, tilt: -0.04, cy: -0.05, gain: 0.42, tint: [1.1, 0.98, 0.85] },
      { yaw: 0.76, tilt: -0.07, cy: 0, gain: 0.55, tint: [1.2, 0.75, 0.55] },
    ];
    const mixLook = (w) => {
      const i = Math.min(LOOKS.length - 2, Math.floor(w)), fr = Math.min(1, Math.max(0, w - i));
      const e = fr, A = LOOKS[i], B = LOOKS[i + 1], l = (x, y) => x + (y - x) * e;
      return {
        yaw: l(A.yaw, B.yaw), tilt: l(A.tilt, B.tilt), cy: l(A.cy, B.cy), gain: l(A.gain, B.gain),
        tint: [0, 1, 2].map((c) => l(A.tint[c], B.tint[c])),
        vac: 0.6, pulse: Math.sin(Math.PI * fr), waveR: fr * city.radius * 1.5,
      };
    };
    const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 80);
    camera.position.set(0, 0, 6);

    const N = mobile ? 9000 : 20000;
    const F = formations(N);
    const seeds = new Float32Array(N);
    for (let i = 0; i < N; i++) seeds[i] = Math.random();
    const geometry = new THREE.BufferGeometry();
    const posA = new THREE.BufferAttribute(new Float32Array(N * 3), 3);
    const posB = new THREE.BufferAttribute(new Float32Array(N * 3), 3);
    const lumA = new THREE.BufferAttribute(new Float32Array(N), 1);
    const lumB = new THREE.BufferAttribute(new Float32Array(N), 1);
    geometry.setAttribute('position', posA);
    geometry.setAttribute('aTo', posB);
    geometry.setAttribute('aLumA', lumA);
    geometry.setAttribute('aLumB', lumB);
    geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    const uniforms = {
      uMix: { value: 0 }, uTime: { value: 0 }, uPx: { value: renderer.getPixelRatio() },
      uTintA: { value: new THREE.Color() }, uTintB: { value: new THREE.Color() }, uH: { value: 800 },
      uRole: { value: 0 },
    };
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms,
      vertexShader: `
        uniform float uMix; uniform float uTime; uniform float uPx; uniform float uH; uniform float uRole;
        uniform vec3 uTintA; uniform vec3 uTintB;
        attribute vec3 aTo; attribute float aLumA; attribute float aLumB; attribute float aSeed;
        varying vec3 vColor; varying float vAlpha;
        void main() {
          // The dive. Both formations are drawn during a cut (uRole 0 = the
          // outgoing one, 1 = the incoming one). The incoming formation waits
          // DIVE units further ahead; as you scroll, both move toward the lens
          // by exactly the same eased amount, so the outgoing points stream
          // past the camera while the incoming ones arrive in place, in sync,
          // like one camera flying forward through both.
          const float DIVE = 14.0;
          float t = uMix;
          float e = t * t * (3.0 - 2.0 * t);
          bool incoming = uRole > 0.5;
          vec3 p = incoming ? aTo : position;
          // the outgoing formation ignites from its centre outward as the cut begins
          vec2 ctr = vec2(0.0, -6.0);
          float rr = length(p.xz - ctr) / 9.0;
          float front = t * 1.6;
          float lit = incoming ? 0.0 : smoothstep(front, front - 0.5, rr) * sin(t * 3.14159);
          p.z += incoming ? -(1.0 - e) * DIVE : e * DIVE;
          p.y += sin(uTime * 0.3 + aSeed * 40.0) * 0.02;   // idle breathing
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float depth = max(0.2, -mv.z);
          // points stretch a little with speed, most at the middle of the cut
          float speed = sin(t * 3.14159);
          gl_PointSize = clamp((1.6 + aSeed * 1.2) * uPx * (uH / 900.0) * 7.0 / depth * (1.0 + speed * 0.8), 1.0, 26.0);
          vColor = (incoming ? uTintB : uTintA) * (incoming ? aLumB : aLumA) * (1.0 + 2.2 * lit);
          float fog = 1.0 - smoothstep(14.0, 30.0, depth);
          float near = smoothstep(0.3, 1.6, depth);       // fade as they pass the lens
          // a hand-over in opacity centred on the cut, the same curve mirrored
          float hand = incoming ? smoothstep(0.15, 0.6, t) : 1.0 - smoothstep(0.4, 0.85, t);
          // bright centre, dim edges, like the scan reference
          vec2 nd = gl_Position.xy / gl_Position.w;
          float vig = mix(0.3, 1.0, exp(-dot(nd * vec2(0.8, 1.0), nd * vec2(0.8, 1.0)) * 0.9));
          vAlpha = fog * near * 0.75 * hand * vig;
        }`,
      fragmentShader: `
        varying vec3 vColor; varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          gl_FragColor = vec4(vColor, vAlpha * (1.0 - smoothstep(0.15, 0.5, d)));
        }`,
    });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    scene.add(points);
    // the incoming formation: same geometry, drawn with uRole = 1
    const incomingMaterial = material.clone();
    incomingMaterial.uniforms = { ...uniforms, uRole: { value: 1 } };
    const incoming = new THREE.Points(geometry, incomingMaterial);
    incoming.frustumCulled = false;
    incoming.visible = false;
    scene.add(incoming);

    let base = -1;
    let lastBeam = null;
    const load = (i) => {
      const a = F[i], b = F[Math.min(i + 1, F.length - 1)];
      posA.array.set(a.pos); posB.array.set(b.pos); lumA.array.set(a.lum); lumB.array.set(b.lum);
      posA.needsUpdate = posB.needsUpdate = lumA.needsUpdate = lumB.needsUpdate = true;
      uniforms.uTintA.value.setRGB(...TINTS[i]);
      uniforms.uTintB.value.setRGB(...TINTS[Math.min(i + 1, TINTS.length - 1)]);
    };

    const size = () => {
      renderer.setSize(innerWidth, innerHeight, false);
      camera.aspect = innerWidth / innerHeight;
      camera.updateProjectionMatrix();
      uniforms.uH.value = innerHeight;
      city.resize(innerWidth, innerHeight);
      cityCam.aspect = innerWidth / innerHeight;
      cityCam.position.set(0, 0, (innerHeight / 2) / Math.tan(Math.PI / 12));
      cityCam.lookAt(0, 0, 0);
      cityCam.updateProjectionMatrix();
    };
    size();
    addEventListener('resize', size);

    // Section-cut glitch: during a cut the frame is drawn to a target, then to the
    // screen through a chromatic split with horizontal tears (as in the reference).
    // Outside a cut the scenes draw straight to the canvas, so it costs nothing.
    const gRT = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: true });
    const gScene = new THREE.Scene();
    const gCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const gMat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false,
      uniforms: { tMap: { value: gRT.texture }, uG: { value: 0 }, uT: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `
        uniform sampler2D tMap; uniform float uG; uniform float uT; varying vec2 vUv;
        float h(float n) { return fract(sin(n * 91.345) * 47453.5453); }
        void main() {
          float band = floor(vUv.y * 34.0), tick = floor(uT * 14.0);
          float r = h(band + tick * 7.13);
          float tear = step(0.8, r) * (r - 0.8) * 5.0;        // a few rows slide sideways
          float dx = (tear * 0.09 + (h(tick) - 0.5) * 0.01) * uG;
          float split = (0.004 + 0.012 * h(tick + 3.0)) * uG;
          vec2 uv = vec2(vUv.x + dx, vUv.y);
          vec3 c = vec3(texture2D(tMap, uv + vec2(split, 0.0)).r, texture2D(tMap, uv).g, texture2D(tMap, uv - vec2(split, 0.0)).b);
          c *= 1.0 - 0.14 * uG * step(0.5, fract(vUv.y * 360.0));    // scanlines
          c += uG * 0.05 * step(0.93, r);                              // flicker on torn rows
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    gScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), gMat));
    gScene.children[0].frustumCulled = false;
    const sizeRT = () => { const v = renderer.getDrawingBufferSize(new THREE.Vector2()); gRT.setSize(v.x, v.y); };
    sizeRT();
    addEventListener('resize', sizeRT);

    const pointer = { x: 0, y: 0 }, look = { x: 0, y: 0 };
    addEventListener('pointermove', (e) => { pointer.x = e.clientX / innerWidth * 2 - 1; pointer.y = 1 - e.clientY / innerHeight * 2; }, { passive: true });

    root.classList.add('world-live');
    let last = 0, raf = 0;
    const frame = (now) => {
      raf = requestAnimationFrame(frame);
      if (document.hidden) return;
      if (now - last < 1000 / 45) return; // cap the backdrop at ~45 fps
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      let st = liveState();
      if (reduced) st = { cur: Math.min(secs.length - 1, st.cur + (st.frac > 0.5 ? 1 : 0)), edge: -1, frac: 0 };
      const cur = st.cur, nxt = Math.min(secs.length - 1, cur + 1);
      const wc = secs[cur].world, wn = secs[nxt].world;
      if (wc !== base) { base = wc; load(wc); }
      const wipe = !reduced && st.edge > 0 && nxt !== cur;
      // the incoming section's top edge glows while the beam sits on it
      const bel = wipe ? secs[nxt].el : null;
      if (bel) bel.style.setProperty('--beam', Math.max(0, 1 - Math.abs(st.frac - 0.5) * 4).toFixed(3));
      if (lastBeam && lastBeam !== bel) lastBeam.style.setProperty('--beam', '0');
      lastBeam = bel;
      uniforms.uTime.value = reduced ? 0 : now / 1000;
      // a slow drift and pointer parallax; reading inside a layer moves the
      // camera forward a little so the field never feels frozen
      look.x += (pointer.x - look.x) * Math.min(1, dt * 2);
      look.y += (pointer.y - look.y) * Math.min(1, dt * 2);
      const t = reduced ? 0 : now / 1000;
      camera.position.x = look.x * 0.35 + Math.sin(t * 0.07) * 0.3;
      camera.position.y = look.y * 0.2 + 0.4;
      camera.lookAt(0, -0.3, -4);
      points.rotation.y = reduced ? 0 : Math.sin(t * 0.03) * 0.08;
      incoming.rotation.y = points.rotation.y;
      // The cut is a wipe that rides the new section's top edge: above the edge the
      // previous layer, below it the next one, so the backdrop changes exactly where
      // the content changes and never before or after it.
      const frac = st.frac;
      const gl = reduced ? 0 : Math.pow(Math.sin(Math.PI * frac), 12) * (wc !== wn ? 1 : 0.5);
      const useRT = gl > 0.03;
      const H = innerHeight, Wd = innerWidth, pr = renderer.getPixelRatio();
      const region = (y0, h) => { // y0 from the top of the screen, in css px
        if (useRT) { gRT.scissorTest = true; gRT.scissor.set(0, Math.round((H - y0 - h) * pr), Math.round(Wd * pr), Math.round(h * pr)); }
        else { renderer.setScissorTest(true); renderer.setScissor(0, H - y0 - h, Wd, h); }
      };
      const draw = (mm, lk) => {
        uniforms.uMix.value = mm; incoming.visible = mm > 0;
        renderer.clear();
        renderer.render(scene, camera);
        if (lk.gain > 0.01) {
          city.setLook(lk);
          city.update(now / 1000, 0, 1);
          renderer.render(cityScene, cityCam);
        }
      };
      const lookAt = (k, fr) => {
        const sct = secs[k], B = LOOKS[Math.min(sct.world, LOOKS.length - 1)], v = (a) => Math.sin(k * a);
        return {
          yaw: B.yaw + 0.12 * v(2.1), tilt: B.tilt + 0.02 * v(1.7), cy: B.cy + 0.03 * v(1.3),
          gain: B.gain, tint: B.tint.map((c, n) => c * (1 + 0.07 * v(1.9 + n))), vac: 0.6,
          dz: k * 0.9, pulse: Math.sin(Math.PI * fr), waveR: fr * city.radius * 1.5,
        };
      };
      if (useRT) renderer.setRenderTarget(gRT);
      if (wipe) {
        const edge = Math.min(H, Math.max(0, st.edge));
        if (edge > 0) { region(0, edge); draw(0, lookAt(cur, frac)); }
        if (edge < H) { region(edge, H - edge); draw(wn !== wc ? 1 : 0, lookAt(nxt, frac)); }
        if (useRT) gRT.scissorTest = false; else renderer.setScissorTest(false);
      } else {
        draw(0, lookAt(cur, 0));
      }
      if (useRT) {
        renderer.setRenderTarget(null);
        gMat.uniforms.uG.value = gl; gMat.uniforms.uT.value = now / 1000;
        renderer.clear();
        renderer.render(gScene, gCam);
      }
    };
    raf = requestAnimationFrame(frame);
  }
}
