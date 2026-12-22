/* Zeta-Gebirge: 3D-Fläche über der komplexen Ebene.
   Landscape.mount(container, { bruno, mode: 'series'|'full', part: 're'|'im'|'abs', toggleMode, toggleParts })
   Braucht window.Zeta (zeta.js) und THREE r128, beide vorher geladen.
   Ein einziger WebGL-Renderer zeichnet alle Instanzen; das Bild wird in die jeweilige 2D-Leinwand kopiert. */
(function () {
  "use strict";
  // Sprache der Seite: <html lang>. T(deutsch, englisch) wählt den passenden Text.
  const EN = document.documentElement.lang === "en";
  const T = (de, en) => (EN ? en : de);

  // D beschreibt den gezeigten Ausschnitt der Ebene
  function build(D) {
  const PI = Math.PI;
  const S0 = D.s[0], S1 = D.s[1], T0 = D.t[0], T1 = D.t[1];      // Ausschnitt der Ebene
  const SX = 1.6, ST = D.st, SY = D.sy;          // Maßstab: Realteil, Imaginärteil, Höhe
  const CAP = D.cap;                                // größte dargestellte Höhe vor SY
  const EPS = 0.08;                             // Radius, in dem der Pol gekappt wird
  const GAP = 0.001;                            // Abstand der beiden Randspalten von sigma = 1
  const PARTS = [["re", T("Realteil", "Real part")], ["im", T("Imaginärteil", "Imaginary part")], ["abs", T("Betrag", "Absolute value")]];
  const MODES = [["series", T("Nur die Summe", "Only the sum")], ["full", T("Mit Fortsetzung", "With the continuation")]];
  const DPR = Math.min(window.devicePixelRatio || 1, 2);

  const wx = (s) => (s - 1) * SX;
  const wz = (t) => -(t - 14) * ST;             // von oben gesehen liegt i wie üblich oben
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = (u) => u * u * (3 - 2 * u);
  const motionQuery = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };

  // ---------- Höhe ----------
  // monotone Stauchung, bei kleinen Werten fast unverändert
  const squash = (v) => CAP * Math.tanh(Math.asinh(v) / CAP);

  // Höhen [re, im, abs] an einer Stelle, am Pol weich gekappt (gleiche Formel wie im Shader)
  function heights(s, t) {
    const z = window.Zeta.zeta(s, t), x = s - 1, r2 = x * x + t * t;
    if (r2 > 1) return [squash(z[0]), squash(z[1]), squash(Math.hypot(z[0], z[1]))];
    const q = Math.max(r2, 1e-12), k = 1 / (r2 + EPS * EPS);
    const gr = z[0] - x / q, gi = z[1] + t / q;
    return [squash(gr + x * k), squash(gi - t * k),
      squash(Math.hypot(1 + x * gr - t * gi, x * gi + t * gr) * Math.sqrt(k))];
  }

  // ---------- Raster, einmal für alle Instanzen ----------
  let gridGeo = null, fitSamples = null;

  function steps(from, to, center, fine, coarse, reach) {
    const out = [from];
    const dir = Math.sign(to - from);
    let v = from;
    for (;;) {
      v += dir * (fine + (coarse - fine) * Math.min(1, Math.abs(v - center) / reach));
      if ((to - v) * dir < fine * 0.7) break;
      out.push(v);
    }
    out.push(to);
    return out;
  }

  function buildGrid() {
    if (gridGeo) return gridGeo;
    // Spalten: links bis knapp vor 1, rechts ab knapp nach 1 (dazwischen steht die Schnittkante)
    const left = steps(1 - GAP, S0, 1, 0.016, 0.065, 0.9).reverse();
    const right = steps(1 + GAP, S1, 1, 0.016, 0.075, 1);
    const cols = left.concat(right);
    const rows = steps(0, T0, 0, 0.022, 0.1, 2).reverse().concat(steps(0, T1, 0, 0.022, 0.1, 2).slice(1));
    const nc = cols.length, nr = rows.length;
    const st = new Float32Array(nc * nr * 3), g = new Float32Array(nc * nr * 2), dg = new Float32Array(nc * nr * 2);

    // gespeichert wird g = zeta - 1/(s-1): überall glatt, der Pol kommt im Shader dazu
    for (let j = 0, i = 0; j < nr; j++) {
      for (let c = 0; c < nc; c++, i++) {
        const s = cols[c], t = rows[j], z = window.Zeta.zeta(s, t), x = s - 1, r2 = x * x + t * t;
        st[3 * i] = s; st[3 * i + 1] = t; st[3 * i + 2] = c < left.length ? 0 : 1;
        g[2 * i] = z[0] - x / r2;
        g[2 * i + 1] = z[1] + t / r2;
      }
    }
    // komplexe Ableitung g' aus Differenzen in Richtung sigma, ungleiche Abstände
    for (let j = 0; j < nr; j++) {
      for (let c = 0; c < nc; c++) {
        const i = j * nc + c, m = clamp(c, 1, nc - 2), o = j * nc + m;
        const a = cols[m] - cols[m - 1], b = cols[m + 1] - cols[m], x = cols[c] - cols[m];
        for (let k = 0; k < 2; k++) {
          const l = (g[2 * o + k] - g[2 * (o - 1) + k]) / a, r = (g[2 * (o + 1) + k] - g[2 * o + k]) / b;
          dg[2 * i + k] = (l * b + r * a) / (a + b) + (2 * x * (r - l)) / (a + b);
        }
      }
    }
    const idx = new Uint32Array((nc - 1) * (nr - 1) * 6);
    for (let j = 0, k = 0; j < nr - 1; j++) {
      for (let c = 0; c < nc - 1; c++) {
        const a = j * nc + c, b = a + 1, d = a + nc, e = d + 1;
        idx[k++] = a; idx[k++] = b; idx[k++] = d;
        idx[k++] = b; idx[k++] = e; idx[k++] = d;
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(st, 3));
    geo.setAttribute("aG", new THREE.BufferAttribute(g, 2));
    geo.setAttribute("aDG", new THREE.BufferAttribute(dg, 2));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));

    // grobe Stützpunkte, um die Kamera einzupassen
    fitSamples = [];
    for (let s = S0; s <= S1; s += 0.5) for (let t = T0; t <= T1; t += 1.5) fitSamples.push({ s, t, h: heights(s, t) });
    fitSamples.push({ s: 1 + EPS, t: 0, h: heights(1 + EPS, 0) });
    return (gridGeo = geo);
  }

  // ---------- Fläche ----------
  const HEIGHT_GLSL = `
    uniform vec3 uPart;      // Gewichte Realteil, Imaginärteil, Betrag
    uniform float uFull;     // 0 = nur die Summe, 1 = mit Fortsetzung
    float squash(float v) {
      float a = log(abs(v) + sqrt(v * v + 1.0)) / ${CAP.toFixed(1)};
      float e = exp(-2.0 * a);
      return sign(v) * ${CAP.toFixed(1)} * (1.0 - e) / (1.0 + e);
    }
    float heightOf(vec2 s, vec2 g) {
      vec2 d = vec2(s.x - 1.0, s.y);
      float k = 1.0 / (dot(d, d) + ${(EPS * EPS).toFixed(6)});
      vec2 w = vec2(1.0 + d.x * g.x - d.y * g.y, d.x * g.y + d.y * g.x);
      return uPart.x * squash(g.x + d.x * k) + uPart.y * squash(g.y - d.y * k) + uPart.z * squash(length(w) * sqrt(k));
    }`;

  const VERT = `
    attribute vec2 aG, aDG;
    varying vec3 vS;
    varying vec2 vG, vDG;
    ${HEIGHT_GLSL}
    void main() {
      vS = position; vG = aG; vDG = aDG;
      float h = heightOf(position.xy, aG) * mix(uFull, 1.0, position.z);
      vec3 p = vec3((position.x - 1.0) * ${SX.toFixed(3)}, h * ${SY.toFixed(3)}, -(position.y - 14.0) * ${ST.toFixed(3)});
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    }`;

  const FRAG = `
    varying vec3 vS;
    varying vec2 vG, vDG;
    uniform vec3 cLow, cHigh, cFloor, cLine, cInk, cAccent;
    uniform float uPx, uGrid, uLine;
    uniform vec3 uShadow;    // Bruno: sigma, t, Stärke
    ${HEIGHT_GLSL}
    float rate(float c) { return max(length(vec2(dFdx(c), dFdy(c))), 1e-6); }
    // Linie bei c = 0: w CSS-Pixel breit, an streifend gesehenen Stellen höchstens cap breit
    float line(float c, float w, float cap) {
      return clamp(w * uPx * 0.5 + 0.5 - abs(c) / rate(c), 0.0, 1.0) * (1.0 - smoothstep(cap * 0.6, cap, abs(c)));
    }
    float every(float c, float n) { return (fract(c / n + 0.5) - 0.5) * n; }
    float gridLine(float c, float n) {
      float f = rate(c);
      return clamp(uPx * 0.45 + 0.3 - abs(every(c, n)) / f, 0.0, 1.0) * clamp(1.6 - 9.0 * f / uPx * 1.5 / n, 0.0, 1.0);
    }
    float at(vec2 d) {                     // Höhe in der Nachbarschaft, g linear fortgesetzt
      return heightOf(vS.xy + d, vG + vec2(vDG.x * d.x - vDG.y * d.y, vDG.y * d.x + vDG.x * d.y));
    }
    void main() {
      float amount = mix(uFull, 1.0, vS.z);
      float e = 0.006;
      float hs = (at(vec2(e, 0.0)) - at(vec2(-e, 0.0))) / (2.0 * e) * ${(SY / SX).toFixed(4)} * amount;
      float ht = (at(vec2(0.0, e)) - at(vec2(0.0, -e))) / (2.0 * e) * ${(SY / ST).toFixed(4)} * amount;
      vec3 n = normalize(vec3(-hs, 1.0, ht));
      float wall = step(0.002, vS.z) * step(vS.z, 0.998);
      n = normalize(mix(n, vec3(-0.6, 0.5, 0.6), wall));

      float d = dot(n, normalize(vec3(0.62, 0.62, -0.5)));
      float shade = smoothstep(-0.55, 0.98, d);
      float h = at(vec2(0.0)) * amount;
      shade = clamp(shade * (0.92 + 0.045 * h), 0.0, 1.0);
      vec3 col = mix(cLow, cHigh, shade);

      float floorAmt = (1.0 - vS.z) * (1.0 - uFull);
      col = mix(col, cFloor, floorAmt);

      float g = max(gridLine(vS.x, 0.5), gridLine(vS.y, 2.0)) * (1.0 - wall);
      col = mix(col, cLine, g * uGrid * (1.0 - 0.45 * floorAmt));

      vec2 b = (vS.xy - uShadow.xy) * vec2(${SX.toFixed(2)}, ${ST.toFixed(2)});
      col *= 1.0 - uShadow.z * 0.42 * exp(-dot(b, b) * 9.0);

      // Rand der Summe, reelle Achse, kritische Linie
      col = mix(col, cInk, 0.35 * line(vS.x - 1.0, 0.8, 0.05) * step(0.998, vS.z) * (1.0 - uFull));
      col = mix(col, cInk, line(vS.y, uLine, 0.2) * step(${(D.axis === "all" ? -99 : 1 + EPS).toFixed(3)}, vS.x));
      col = mix(col, cAccent, line(vS.x - 0.5, uLine, 0.07) * uFull);
      gl_FragColor = vec4(col, 1.0);
    }`;

  // ---------- Farben aus den Design-Variablen ----------
  function readTheme(el) {
    const cs = getComputedStyle(el);
    const v = (name, fallback) => new THREE.Color(cs.getPropertyValue("--gg-" + name).trim() || fallback);
    const bg = v("bg", "#FFFFFF"), dark = bg.r + bg.g + bg.b < 1.5;
    return {
      dark, bg, ink: v("heading", "#2E3235"), hair: v("hairline-strong", "#B4B4B4"),
      accent: v("accent", "#2F6B4F"), floor: v("bg-2", "#F3F5F7"),
      low: new THREE.Color(dark ? "#1F2122" : "#5E6367"),
      high: new THREE.Color(dark ? "#A6A9AC" : "#F1F2F3"),
      line: new THREE.Color(dark ? "#101112" : "#4C5154")
    };
  }

  // ---------- Bruno (aus dem Bruno-Design übernommen, nur die benötigten Teile) ----------
  function makeKit(colors) {
    const seg = 24, hseg = 17, cache = {}, group = new THREE.Group();
    const mat = (role) => cache[role] ||
      (cache[role] = new THREE.MeshStandardMaterial({ color: new THREE.Color(colors[role]), roughness: 0.8, metalness: 0 }));
    const G = {
      sphere: (r) => new THREE.SphereGeometry(r, seg, hseg),
      box: (w, h, d) => new THREE.BoxGeometry(w, h, d),
      cyl: (rt, rb, h) => new THREE.CylinderGeometry(rt, rb, h, seg),
      cone: (r, h) => new THREE.ConeGeometry(r, h, seg),
      torus: (R0, r) => new THREE.TorusGeometry(R0, r, 12, 36)
    };
    function add(geo, role, o) {
      o = o || {};
      const m = new THREE.Mesh(geo, mat(role));
      if (o.p) m.position.set(o.p[0], o.p[1], o.p[2]);
      if (o.r) m.rotation.set(o.r[0], o.r[1], o.r[2]);
      if (o.s) m.scale.set(o.s[0], o.s[1], o.s[2]);
      (o.parent || group).add(m);
      return m;
    }
    function eyes(o) {
      for (const s of [-1, 1]) {
        add(G.sphere(o.r), "ink", { p: [s * o.dx, o.y, o.z] });
        add(G.sphere(o.r * 0.35), "light", { p: [s * o.dx + o.r * 0.3, o.y + o.r * 0.35, o.z + o.r * 0.75] });
      }
    }
    function limb(a, b, r, role, parent) {
      const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A);
      const m = add(G.cyl(r, r, d.length()), role, { p: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], parent });
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
      add(G.sphere(r), role, { p: a, parent });
      add(G.sphere(r), role, { p: b, parent });
    }
    function pivot(name, p, r) {
      const g = new THREE.Group();
      g.name = name;
      g.position.set(...p);
      if (r) g.rotation.set(...r);
      group.add(g);
      return g;
    }
    return { G, add, eyes, limb, pivot, group, mat };
  }

  function between(mesh, A, B) {
    const d = B.clone().sub(A);
    mesh.position.copy(A).add(B).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize());
    mesh.scale.set(1, d.length(), 1);
  }

  function buildBruno(accent) {
    const k = makeKit({ primary: "#E4E5E6", secondary: "#888888", light: "#FFFFFF", ink: "#2E3235", accent: "#2F6B4F" });
    k.mat("accent").color.copy(accent);
    k.add(k.G.sphere(0.5), "primary", { p: [0, 0.95, 0], s: [1, 1.1, 0.9] });
    k.add(k.G.sphere(0.36), "light", { p: [0, 0.9, 0.27], s: [1, 1.15, 0.6] });
    k.add(k.G.sphere(0.4), "primary", { p: [0, 1.7, 0] });
    for (const s of [-1, 1]) k.add(k.G.sphere(0.13), "primary", { p: [s * 0.3, 2.02, 0], s: [1, 1, 0.6] });
    k.add(k.G.sphere(0.17), "light", { p: [0, 1.6, 0.33], s: [1.2, 0.85, 1] });
    k.add(k.G.sphere(0.065), "ink", { p: [0, 1.67, 0.49], s: [1.3, 0.9, 1] });
    k.eyes({ y: 1.8, z: 0.34, dx: 0.15, r: 0.055 });
    k.add(k.G.torus(0.3, 0.07), "accent", { p: [0, 1.36, 0.02], r: [PI / 2, 0, 0] });
    k.add(k.G.cone(0.1, 0.22), "accent", { p: [0.08, 1.24, 0.3], r: [0.3, 0, PI] });
    k.add(k.G.box(0.62, 0.66, 0.32), "secondary", { p: [0, 1.05, -0.56] });
    for (const s of [-1, 1]) k.add(k.G.box(0.08, 0.5, 0.05), "secondary", { p: [s * 0.22, 1.18, 0.35], r: [-0.45, 0, 0] });
    k.add(k.G.cyl(0.1, 0.1, 0.62), "accent", { p: [0, 1.44, -0.55], r: [0, 0, PI / 2] });
    const armL = k.pivot("armL", [-0.45, 1.2, 0]);
    k.limb([0, 0, 0], [-0.1, -0.25, 0.25], 0.11, "primary", armL);
    k.add(k.G.sphere(0.13), "secondary", { p: [-0.1, -0.28, 0.32], parent: armL });
    const armR = k.pivot("armR", [0.45, 1.2, 0]);
    k.limb([0, 0, 0], [0.1, -0.3, -0.2], 0.11, "primary", armR);
    k.add(k.G.sphere(0.13), "secondary", { p: [0.11, -0.34, -0.25], parent: armR });
    const legL = k.pivot("legL", [-0.22, 0.55, 0], [-0.29, 0, 0]);
    k.limb([0, 0, 0], [-0.03, -0.4, 0], 0.13, "primary", legL);
    k.add(k.G.box(0.26, 0.16, 0.38), "ink", { p: [-0.03, -0.47, 0.08], parent: legL });
    const legR = k.pivot("legR", [0.22, 0.55, 0], [0.2, 0, 0]);
    k.limb([0, 0, 0], [0.04, -0.4, 0], 0.13, "primary", legR);
    k.add(k.G.box(0.26, 0.16, 0.38), "ink", { p: [0.04, -0.47, 0.08], parent: legR });
    k.add(k.G.sphere(0.09), "primary", { p: [0, 0.75, -0.45] });
    const pole = k.add(k.G.cyl(0.022, 0.022, 1), "ink");
    between(pole, new THREE.Vector3(-0.66, 0.02, 0.5), new THREE.Vector3(-0.57, 1.37, 0.34));

    // Gehbewegung, vereinfacht: Beine, Arme, leichtes Wippen; der Stock folgt der linken Pfote
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    function walk(phase) {
      const s = Math.sin(phase), c = Math.cos(phase);
      legL.rotation.x = -0.45 * s;
      legR.rotation.x = 0.45 * s;
      armL.rotation.x = 0.25 * s;
      armR.rotation.x = -0.3 * s;
      k.group.position.y = 0.035 * Math.abs(c);
      const grip = V(-0.1, -0.24, 0.33).applyAxisAngle(V(1, 0, 0), armL.rotation.x).add(armL.position);
      const tip = V(grip.x - 0.08, 0.03 + 0.1 * Math.max(0, -c), grip.z + 0.05 + 0.3 * -s);
      const dir = tip.clone().sub(grip).setLength(1.08);
      between(pole, grip.clone().add(dir), grip.clone().addScaledVector(dir, -0.13));
    }
    const holder = new THREE.Group();
    holder.add(k.group);
    return { holder, walk, accent: k.mat("accent") };
  }

  // Weg entlang der kritischen Linie, je Darstellung, einmal für alle Instanzen
  const WALK0 = 3, WALK1 = 30, WSTEP = 0.1;
  let track = null;
  function buildTrack() {
    if (track) return track;
    const n = Math.round((T1 - T0) / WSTEP) + 1, raw = [];
    for (let i = 0; i < n; i++) raw.push(heights(0.5, T0 + i * WSTEP));
    // geglättet, damit der Bär auf einem Grat nicht zittert
    track = raw.map((_, i) => [0, 1, 2].map((k) => {
      let sum = 0, w = 0;
      for (let d = -6; d <= 6; d++) {
        const q = Math.exp(-(d * d) / 14);
        sum += q * raw[clamp(i + d, 0, n - 1)][k];
        w += q;
      }
      return Math.max(sum / w, raw[i][k] - 0.05);
    }));
    return track;
  }

  // ---------- gemeinsamer Renderer ----------
  let shared = null, sharedSize = [0, 0], failed = false;
  function renderer(w, h) {
    if (!shared) {
      shared = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      shared.setPixelRatio(1);
      shared.setClearColor(0x000000, 0);
      shared.setScissorTest(true);
      shared.domElement.addEventListener("webglcontextrestored", () => views.forEach((v) => v.redraw()));
    }
    if (w > sharedSize[0] || h > sharedSize[1]) {
      sharedSize = [Math.max(w, sharedSize[0]), Math.max(h, sharedSize[1])];
      shared.setSize(sharedSize[0], sharedSize[1], false);
    }
    return shared;
  }
  function available() {
    if (failed || !window.THREE || !window.Zeta) return false;
    try { renderer(2, 2); return true; } catch (e) { failed = true; return false; }
  }

  // ---------- eine Schleife für alle, läuft nur bei Bedarf ----------
  const views = new Set();
  let frame = 0;
  function wake() { if (!frame) frame = requestAnimationFrame(tick); }
  function tick(now) {
    frame = 0;
    let again = false;
    views.forEach((v) => { if (v.visible && v.step(now)) again = true; });
    if (again) wake();
  }

  // ---------- CSS ----------
  function addStyle() {
    if (document.getElementById("ls-style")) return;
    const st = document.createElement("style");
    st.id = "ls-style";
    st.textContent = `
      .ls-root { position: relative; width: 100%; color: var(--gg-text-2, #6B6F73); font: 400 13px/1.5 var(--gg-font-body, system-ui, sans-serif) }
      .ls-controls { display: flex; flex-wrap: wrap; gap: 16px 40px; margin: 0 0 8px }
      .ls-group-title { flex-basis: 100%; color: var(--gg-heading, #2E3235); font-weight: 600; font-size: 14px }
      .ls-state { margin: 0 0 8px; min-height: 4.8em; max-width: 720px; color: var(--gg-text, #444); font: 400 15px/1.6 var(--gg-font-body, system-ui, sans-serif) }
      .ls-root .ls-foot--long { flex-direction: column; align-items: flex-start; font-size: 14px }
      .ls-foot--long .ls-key { align-items: baseline }
      .ls-foot--long .ls-key i { transform: translateY(-4px) }
      .ls-foot--long .ls-key--dot i { transform: none }
      .ls-foot--long .ls-note { flex-basis: auto; max-width: 720px }
      .ls-group { display: flex; flex-wrap: wrap; gap: 4px }
      .ls-root .ls-btn { box-sizing: border-box; height: auto; min-height: 40px; padding: 0 12px; background: transparent; color: var(--gg-text-2, #6B6F73);
        border: 1px solid transparent; border-radius: var(--gg-radius-m, 6px); font: 600 14px var(--gg-font-body, system-ui, sans-serif); cursor: pointer }
      .ls-root .ls-btn:hover { background: var(--gg-bg-2, #F3F5F7) }
      .ls-root .ls-btn[aria-pressed="true"] { color: var(--gg-heading, #2E3235); background: var(--gg-bg-2, #F3F5F7); border-color: var(--gg-hairline-strong, #B4B4B4) }
      .ls-stage { position: relative; overflow: hidden }
      .ls-canvas { display: block; width: 100%; height: 100%; touch-action: pan-y; cursor: grab }
      .ls-canvas:active { cursor: grabbing }
      .ls-canvas:focus-visible { outline: 2px solid var(--gg-accent, #2F6B4F); outline-offset: -2px }
      .ls-label { position: absolute; left: 0; top: 0; white-space: nowrap; pointer-events: none; user-select: none; -webkit-user-select: none;
        font-size: 13px; line-height: 16px; font-variant-numeric: tabular-nums; color: var(--gg-text-2, #6B6F73) }
      .ls-label--axis { color: var(--gg-heading, #2E3235); font-weight: 600 }
      .ls-label--mark { color: var(--gg-heading, #2E3235); font-weight: 700; font-size: 14px;
        text-shadow: 0 0 3px var(--gg-bg, #fff), 0 0 3px var(--gg-bg, #fff), 0 0 3px var(--gg-bg, #fff) }
      .ls-label--gap { color: var(--gg-heading, #2E3235); font-size: 14px; line-height: 20px; text-align: center; white-space: normal; width: max-content }
      .ls-foot { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 20px; margin: 8px 0 0 }
      .ls-key { display: inline-flex; align-items: center; gap: 8px }
      .ls-key[hidden] { display: none }
      .ls-key i { flex: none; width: 18px; height: 3px; background: var(--gg-heading, #2E3235) }
      .ls-key--accent i { background: var(--gg-accent, #2F6B4F) }
      .ls-key--dot i { width: 10px; height: 10px; border-radius: 50%; margin: 0 4px }
      .ls-note { flex-basis: 100% }
      .ls-missing { margin: 0; padding: 12px 0; color: var(--gg-text, #444); font: 400 16px/1.6 var(--gg-font-body, system-ui, sans-serif) }`;
    document.head.appendChild(st);
  }
  function el(tag, cls, parent, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined) e.textContent = text;
    if (parent) parent.appendChild(e);
    return e;
  }

  // ---------- Einbau ----------
  function mount(container, opts) {
    opts = Object.assign({ bruno: false, mode: "full", part: "re", toggleMode: false, toggleParts: false }, opts);
    addStyle();
    const root = el("div", "ls-root", container);
    if (!available()) {
      el("p", "ls-missing", root, T("Hier stünde das Zeta-Gebirge in 3D. Dein Browser kann es gerade nicht zeichnen.", "This is where the 3D zeta landscape would be. Your browser can’t draw it right now."));
      return null;
    }

    let mode = opts.mode, part = opts.part;
    const weightsOf = (p) => PARTS.map((q) => (q[0] === p ? 1 : 0));
    let weights = weightsOf(part), full = mode === "full" ? 1 : 0;
    let anim = null;                                    // laufende Überblendung
    let paused = false;

    // Bedienung
    const buttons = [], long = opts.toggleMode || opts.toggleParts || D.wide;
    if (opts.toggleMode || opts.toggleParts) {
      const bar = el("div", "ls-controls", root);
      const group = (label, items, get, set) => {
        const g = el("div", "ls-group", bar);
        g.setAttribute("role", "group");
        g.setAttribute("aria-label", label);
        el("div", "ls-group-title", g, label);
        for (const [id, name] of items) {
          const b = el("button", "gg-btn gg-btn--small ls-btn", g, name);
          b.type = "button";
          b.addEventListener("click", () => { set(id); change(); });
          buttons.push(() => b.setAttribute("aria-pressed", String(get() === id)));
        }
      };
      if (opts.toggleMode) group(T("Welches Gebirge?", "Which landscape?"), MODES, () => mode, (m) => (mode = m));
      if (opts.toggleParts) group(T("Was zeigt die Höhe?", "What does the height show?"), PARTS, () => part, (p) => (part = p));
    }
    const state = opts.toggleMode || opts.toggleParts ? el("p", "ls-state", root) : null;
    if (state) state.setAttribute("aria-live", "polite");
    const stage = el("div", "ls-stage", root);
    const canvas = el("canvas", "ls-canvas", stage);
    canvas.tabIndex = 0;
    canvas.setAttribute("role", "img");
    const ctx = canvas.getContext("2d");

    // Bildunterschrift mit Legende
    const foot = el("div", "ls-foot" + (long ? " ls-foot--long" : ""), root);
    const key = (cls, text) => {
      const k = el("span", "ls-key " + cls, foot);
      el("i", "", k);
      el("span", "", k, text);
      return k;
    };
    key("", D.wide ? T("Die reelle Achse. Links von 0 liegen darauf die Nullstellen −2, −4, −6 und so weiter.", "The real axis. Left of 0 it carries the zeros −2, −4, −6 and so on.") : long ? T("Die Kurve aus Kapitel 1. Hier ist s eine reelle Zahl größer als 1.", "The curve from chapter 1. Here s is a real number greater than 1.") : T("Kurve aus Kapitel 1 (s reell, größer als 1)", "Curve from chapter 1 (s real, greater than 1)"));
    const keyCrit = key("ls-key--accent", D.wide ? T("Die kritische Linie. Hier hat s den Realteil ½.", "The critical line. Here s has real part ½.") : long ? T("Die kritische Linie. Hier hat s den Realteil ½. Sie spielt im nächsten Kapitel die Hauptrolle.", "The critical line. Here s has real part ½. It plays the lead in the next chapter.") : T("kritische Linie, Realteil ½", "critical line, real part ½"));
    const keyZero = key("ls-key--accent ls-key--dot", long ? T("Nullstellen. Hier berührt das Gebirge den Boden, denn ζ(s) ist null.", "Zeros. Here the landscape touches the ground, because ζ(s) is zero.") : T("Nullstellen", "Zeros"));
    if (opts.bruno && !motionQuery.matches) {
      const b = el("button", "gg-btn gg-btn--small ls-btn", foot, T("Bruno anhalten", "Pause Bruno"));
      b.type = "button";
      b.addEventListener("click", () => {
        paused = !paused;
        b.textContent = paused ? T("Bruno weitergehen lassen", "Let Bruno walk on") : T("Bruno anhalten", "Pause Bruno");
        lastTime = 0;
        redraw();
      });
    }
    el("span", "ls-note", foot, long
      ? T("Hohe Stellen sind flacher gezeichnet, als sie wirklich sind. Bei s = 1 wäre die Spitze unendlich hoch, deshalb ist sie abgeschnitten. Zum Drehen ziehst du das Gebirge mit der Maus oder nimmst die Pfeiltasten.", "High places are drawn flatter than they really are. At s = 1 the peak would be infinitely high, so it is cut off. To turn the landscape, drag it with the mouse or use the arrow keys.")
      : T("Hohe Stellen sind flacher gezeichnet, die Spitze bei s = 1 ist abgeschnitten. Drehen: ziehen oder Pfeiltasten.", "High places are drawn flatter, the peak at s = 1 is cut off. Turn: drag or arrow keys."));

    // Szene
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 1, 200);
    const uniforms = {
      uPart: { value: new THREE.Vector3() }, uFull: { value: full }, uPx: { value: DPR }, uGrid: { value: 0.2 }, uLine: { value: 3 },
      uShadow: { value: new THREE.Vector3(0.5, 0, 0) },
      cLow: { value: null }, cHigh: { value: null }, cFloor: { value: null }, cLine: { value: null }, cInk: { value: null }, cAccent: { value: null }
    };
    const surface = new THREE.Mesh(buildGrid(), new THREE.ShaderMaterial({
      uniforms, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, extensions: { derivatives: true }
    }));
    surface.frustumCulled = false;
    scene.add(surface);

    // Rahmen auf Höhe null
    const frameGeo = new THREE.BufferGeometry().setFromPoints(
      [[S0, T0], [S1, T0], [S1, T1], [S0, T1]].map(([s, t]) => new THREE.Vector3(wx(s), 0, wz(t))));
    const frameMat = new THREE.LineBasicMaterial();
    scene.add(new THREE.LineLoop(frameGeo, frameMat));

    // Nullstellen
    const dotMat = new THREE.MeshBasicMaterial({ transparent: true, depthTest: false });
    const dots = D.zeros.map(([s, t]) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), dotMat);
      m.position.set(wx(s), 0, wz(t));
      m.renderOrder = 2;
      scene.add(m);
      return m;
    });

    // Bruno
    let bruno = null, brunoT = 15.5, brunoDir = -1, brunoYaw = 0, phase = 0.9;
    let lastTime = 0;
    if (opts.bruno) {
      buildTrack();
      bruno = buildBruno(new THREE.Color("#2F6B4F"));
      scene.add(bruno.holder);
      scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8a8a, 0.75));
      const sun = new THREE.DirectionalLight(0xffffff, 0.55);
      sun.position.set(3, 5, 6);
      scene.add(sun);
    }
    const brunoScale = () => (W < 520 ? 1.75 : 1.25);

    // Beschriftung
    const labels = [];
    const label = (cls, text, place) => {
      const e = el("span", "ls-label " + cls, stage, text);
      e.setAttribute("aria-hidden", "true");
      labels.push({ e, place });
      return e;
    };
    // Achsen stehen immer an den Kanten, die der Kamera zugewandt sind
    const edgeS = () => (Math.sin(az) >= 0 ? S1 : S0), edgeT = () => (Math.cos(az) >= 0 ? T0 : T1);
    const outS = (d) => edgeS() + Math.sign(edgeS()) * d, outT = (d) => (edgeT() === T0 ? T0 - d : T1 + d);
    for (const s of D.sTicks) label("", String(s).replace("-", "−"), () => [s, outT(1.5)]);
    for (const t of D.tTicks) label("", t ? t + "i" : "0", () => [outS(0.45), t]);
    label("ls-label--axis", T("Realteil", "Real part"), () => [1, outT(W < 520 ? 4.6 : 4)]);
    label("ls-label--axis", T("Imaginärteil", "Imaginary part"), () => [outS(W < 520 ? 2 : 1.15), 15]);
    for (const [s, t, str] of D.marks || []) label("ls-label--mark", str, () => [s, t]);
    const gapLabel = label("ls-label--gap", T("Hier liefert die Summe keinen Wert", "The sum gives no value here"), () => [W < 520 ? -0.9 : -1, 9]);

    // Kamera
    let W = 0, H = 0, az = 0.9, elev = 0.6, touched = false;
    const target = new THREE.Vector3(), tmp = new THREE.Vector3();
    let dist = 40;

    function placeCamera() {
      cam.position.set(Math.sin(az) * Math.cos(elev), Math.sin(elev), Math.cos(az) * Math.cos(elev)).multiplyScalar(dist).add(target);
      cam.lookAt(target);
      cam.updateMatrixWorld();
    }
    const toPx = (x, y, z) => {
      tmp.set(x, y, z).project(cam);
      return [(tmp.x * 0.5 + 0.5) * W, (0.5 - tmp.y * 0.5) * H];
    };
    // Abstand und Blickpunkt so wählen, dass Fläche und Beschriftung das Bild füllen
    function fit() {
      const pts = [], pad = [];
      for (const p of fitSamples) {
        // beim Umschalten soll das Bild ruhig stehen: dann immer Platz für die ganze Fläche lassen
        const room = p.s > 1 || opts.toggleMode ? 1 : full;
        const h = (p.h[0] * weights[0] + p.h[1] * weights[1] + p.h[2] * weights[2]) * room;
        pts.push([wx(p.s), h * SY, wz(p.t)]);
        pad.push([4, 4]);
      }
      if (bruno) for (let t = WALK0; t <= WALK1; t += 3) {
        pts.push([wx(0.5), trackAt(t) * SY + 2.2 * brunoScale(), wz(t)]);
        pad.push([10, 4]);
      }
      for (const l of labels) {
        if (l.e === gapLabel) continue;
        const [s, t] = l.place();
        pts.push([wx(s), 0, wz(t)]);
        pad.push([l.w / 2 + 2, 9]);
      }
      for (let i = 0; i < 9; i++) {
        placeCamera();
        let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
        pts.forEach((p, k) => {
          const q = toPx(p[0], p[1], p[2]);
          x0 = Math.min(x0, q[0] - pad[k][0]); x1 = Math.max(x1, q[0] + pad[k][0]);
          y0 = Math.min(y0, q[1] - pad[k][1]); y1 = Math.max(y1, q[1] + pad[k][1]);
        });
        const perPx = (2 * dist * Math.tan((cam.fov * PI) / 360)) / H;
        const e = cam.matrixWorld.elements, dx = ((x0 + x1) / 2 - W / 2) * perPx, dy = (H / 2 - (y0 + y1) / 2) * perPx;
        target.x += e[0] * dx + e[4] * dy;
        target.y += e[1] * dx + e[5] * dy;
        target.z += e[2] * dx + e[6] * dy;
        dist = clamp(dist * Math.max((x1 - x0) / W, (y1 - y0) / H), 12, 120);
      }
      placeCamera();
    }

    // Höhe unter Bruno bei der aktuellen Überblendung
    function trackAt(t) {
      const x = clamp((t - T0) / WSTEP, 0, track.length - 1.001), i = Math.floor(x), f = x - i;
      let h = 0;
      for (let k = 0; k < 3; k++) h += weights[k] * (track[i][k] * (1 - f) + track[i + 1][k] * f);
      return h;
    }
    function placeBruno() {
      const slope = ((trackAt(brunoT + 0.4) - trackAt(brunoT - 0.4)) / 0.8) * (SY / ST) * full;
      const k = brunoScale();
      bruno.holder.scale.setScalar(k);
      bruno.holder.position.set(wx(0.5), trackAt(brunoT) * SY * full, wz(brunoT));
      // Blick in Laufrichtung, leicht zur Kamera gedreht, und etwas in den Hang gelehnt
      bruno.holder.rotation.set(Math.atan(slope) * 0.3, brunoYaw, 0, "XYZ");
      bruno.walk(phase);
      uniforms.uShadow.value.set(0.5, brunoT, 1);
    }

    let theme = null;
    function applyTheme() {
      theme = readTheme(root);
      uniforms.cLow.value = theme.low; uniforms.cHigh.value = theme.high; uniforms.cFloor.value = theme.floor;
      uniforms.cLine.value = theme.line; uniforms.cInk.value = theme.dark ? new THREE.Color("#FFFFFF") : theme.ink;
      uniforms.cAccent.value = theme.accent;
      uniforms.uGrid.value = theme.dark ? 0.42 : 0.2;
      frameMat.color.copy(theme.hair);
      dotMat.color.copy(theme.accent);
      if (bruno) bruno.accent.color.copy(theme.accent);
      redraw();
    }

    function draw() {
      if (!W || !H) return;
      uniforms.uPart.value.fromArray(weights);
      uniforms.uFull.value = full;
      fit();
      if (bruno) placeBruno();
      const zeroAmt = weights[2] * full;
      dotMat.opacity = zeroAmt;
      const perPx = (2 * dist * Math.tan((cam.fov * PI) / 360)) / H;
      dots.forEach((d) => { d.visible = zeroAmt > 0.01; d.scale.setScalar(5.5 * perPx); });

      const w = canvas.width, h = canvas.height, r = renderer(w, h);
      r.setViewport(0, 0, w, h);
      r.setScissor(0, 0, w, h);
      r.render(scene, cam);
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(r.domElement, 0, sharedSize[1] - h, w, h, 0, 0, w, h);

      for (const l of labels) {
        const [s, t] = l.place(), p = toPx(wx(s), 0, wz(t));
        l.e.style.transform = `translate(${p[0].toFixed(1)}px, ${p[1].toFixed(1)}px) translate(-50%, -50%)`;
      }
      gapLabel.style.opacity = Math.max(0, 1 - 2.5 * full).toFixed(2);
    }

    // ein Bild; Rückgabe: braucht es ein weiteres?
    let dirty = true;
    function step(now) {
      const dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 0;
      let more = false;
      if (anim) {
        if (!anim.t0) anim.t0 = now;
        const u = Math.min(1, (now - anim.t0) / anim.ms), k = smooth(u);
        weights = anim.w0.map((a, i) => a + (anim.w1[i] - a) * k);
        full = anim.f0 + (anim.f1 - anim.f0) * k;
        dirty = true;
        if (u < 1) more = true; else anim = null;
      }
      if (bruno && !paused && !motionQuery.matches) {
        const v = 0.42;                                   // Welteinheiten pro Sekunde
        brunoT += (brunoDir * v * dt) / ST;
        if (brunoT < WALK0) brunoDir = 1;
        if (brunoT > WALK1) brunoDir = -1;
        phase += ((2 * PI) / 1.1) * 0.6 * dt;
        const goal = yawFor(brunoDir);
        brunoYaw += (goal - brunoYaw) * Math.min(1, dt * 2.5);
        dirty = more = true;
      }
      lastTime = more ? now : 0;
      if (dirty) { dirty = false; draw(); }
      return more;
    }
    // +z ist kleiner werdendes t; ein Stück zur Kamera gedreht, damit man das Gesicht sieht
    function yawFor(dir) { return dir < 0 ? 0.35 : PI - 0.5; }
    brunoYaw = yawFor(brunoDir);

    function redraw() { dirty = true; wake(); }

    function describe() {
      buttons.forEach((f) => f());
      const what = part === "abs" ? T("der Betrag", "the absolute value") : part === "im" ? T("der Imaginärteil", "the imaginary part") : T("der Realteil", "the real part");
      canvas.setAttribute("aria-label",
        T(`Drehbares 3D-Gebirge über der komplexen Ebene. Die Höhe ist ${what} der Zeta-Funktion. `, `Rotatable 3D landscape over the complex plane. The height is ${what} of the zeta function. `) +
        (mode === "series"
          ? T("Nur rechts von Realteil 1 gibt es eine Fläche. Links davon liefert die Summe keinen Wert, dort ist leerer Boden.", "There is a surface only to the right of real part 1. To the left the sum gives no value, and the ground there is empty.")
          : T("Die Fläche reicht auch links von Realteil 1 weiter. Bei s = 1 steht der Pol.", "The surface also continues to the left of real part 1. The pole stands at s = 1.")) +
        (part === "abs" && mode === "full" ? (D.wide ? T(" Nullstellen, an denen sie den Boden berührt: −2, −4 und −6 auf der reellen Achse sowie 14,1, 21,0 und 25,0 auf der kritischen Linie.", " Zeros where it touches the ground: −2, −4 and −6 on the real axis and 14.1, 21.0 and 25.0 on the critical line.") : T(" Auf der kritischen Linie berührt sie bei 14,1, 21,0, 25,0 und 30,4 den Boden: das sind Nullstellen.", " On the critical line it touches the ground at 14.1, 21.0, 25.0 and 30.4: these are zeros.")) : "") +
        T(" Pfeiltasten drehen die Ansicht.", " Arrow keys turn the view."));
      if (state) state.textContent =
        (mode === "series"
          ? T("Du siehst nur den Teil, in dem die Summe einen Wert hat. ", "You see only the part where the sum has a value. ")
          : T("Du siehst das ganze Gebirge: rechts die Summe, links davon das Stück, das erst durch die Fortsetzung dazukommt. ", "You see the whole landscape: the sum on the right, and to its left the piece that only the continuation adds. ")) +
        (part === "abs"
          ? T("Die Höhe ist der Betrag von ζ(s), also die Länge des Pfeils von 0 zu ζ(s). Er ist nie negativ.", "The height is the absolute value of ζ(s), which is the length of the arrow from 0 to ζ(s). It is never negative.")
          : T(`Die Höhe ist ${what} von ζ(s).`, `The height is ${what} of ζ(s).`));
      keyCrit.hidden = mode === "series";
      keyZero.hidden = !(part === "abs" && mode === "full");
    }
    function change() {
      describe();
      const w1 = weightsOf(part), f1 = mode === "full" ? 1 : 0;
      if (motionQuery.matches) { weights = w1; full = f1; anim = null; }
      else anim = { t0: 0, ms: f1 !== full ? 1100 : 500, w0: weights, w1, f0: full, f1 };
      redraw();
    }

    // Drehen
    let drag = null;
    const turn = (da, de) => {
      touched = true;
      az += da;
      elev = clamp(elev + de, 0.22, 1.25);
      redraw();
    };
    canvas.addEventListener("pointerdown", (e) => {
      if (e.button) return;
      drag = [e.clientX, e.clientY];
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!drag) return;
      turn(-(e.clientX - drag[0]) * 0.007, e.pointerType === "touch" ? 0 : (e.clientY - drag[1]) * 0.005);
      drag = [e.clientX, e.clientY];
    });
    for (const n of ["pointerup", "pointercancel"]) canvas.addEventListener(n, () => (drag = null));
    canvas.addEventListener("keydown", (e) => {
      const k = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, 0.08], ArrowDown: [0, -0.08] }[e.key];
      if (!k || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      turn(k[0], k[1]);
    });

    function resize() {
      const w = Math.round(stage.clientWidth);
      if (!w) return;
      const small = opts.small && opts.small(), narrow = w < 520 && !small, h = small ? Math.round(w * 0.62) : narrow ? Math.round(clamp(w * 1.02, 320, 440)) : Math.round(clamp(w * 0.56, 320, 540));
      if (w === W && h === H) return;
      W = w; H = h;
      stage.style.height = H + "px";
      canvas.width = Math.round(W * DPR);
      canvas.height = Math.round(H * DPR);
      cam.aspect = W / H;
      cam.updateProjectionMatrix();
      uniforms.uLine.value = narrow ? 2.4 : 3;
      gapLabel.style.maxWidth = narrow ? "96px" : "none";
      gapLabel.style.fontSize = narrow ? "13px" : "";
      for (const l of labels) l.w = l.e.offsetWidth;
      if (!touched) { az = narrow ? 0.5 : 1.05; elev = narrow ? 0.86 : 0.62; }
      redraw();
    }

    const view = { visible: false, step, redraw, applyTheme };
    views.add(view);
    describe();
    applyTheme();
    resize();
    new ResizeObserver(resize).observe(stage);
    new IntersectionObserver((es) => {
      view.visible = es[es.length - 1].isIntersecting;
      lastTime = 0;
      if (view.visible) wake();
    }, { rootMargin: "80px" }).observe(stage);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => {
      for (const l of labels) l.w = l.e.offsetWidth;
      redraw();
    });
    return { redraw };
  }

  // Themenwechsel: System oder data-theme
  const retheme = () => views.forEach((v) => v.applyTheme());
  if (window.matchMedia) {
    const mq = matchMedia("(prefers-color-scheme: dark)");
    if (mq.addEventListener) mq.addEventListener("change", retheme);
  }
  new MutationObserver(retheme).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  return { mount };
  }

  const standard = build({
    s: [-2, 4], t: [-4, 32], st: 0.5, sy: 0.78, cap: 4, sTicks: [-2, 0, 1, 2, 4], tTicks: [0, 10, 20, 30],
    zeros: [[0.5, 14.134725], [0.5, 21.02204], [0.5, 25.010858], [0.5, 30.424876]]
  });
  // Weiter Ausschnitt nach links, damit auch −2, −4 und −6 zu sehen sind
  const wide = build({
    wide: true, axis: "all", s: [-7, 4], t: [-2, 27], st: 0.55, sy: 0.6, cap: 6, sTicks: [-6, -4, -2, 0, 1, 2, 4], tTicks: [0, 10, 20],
    zeros: [[-2, 0], [-4, 0], [-6, 0], [0.5, 14.134725], [0.5, 21.02204], [0.5, 25.010858]],
    marks: [[-2, 1.5, "−2"], [-4, 1.5, "−4"], [-6, 1.5, "−6"]]
  });
  window.Landscape = { mount: standard.mount, mountZeros: (c) => wide.mount(c, { mode: "full", part: "abs" }) };
})();
