/* Sechs SVG-Zeichnungen zur Zeta-Funktion: window.Figures.<name>(div).
   Braucht window.Zeta.zeta(sigma, t) -> [re, im] aus zeta.js.
   Alle Farben stehen als var(--gg-...) im SVG. Ein Themenwechsel wirkt dadurch sofort, ohne Neuzeichnen. */
(function () {
  'use strict';

  const NS = 'http://www.w3.org/2000/svg';
  const TAU = 2 * Math.PI;
  // Sprache der Seite: <html lang>. T(deutsch, englisch) wählt den passenden Text.
  const EN = document.documentElement.lang === 'en';
  const T = (de, en) => (EN ? en : de);
  // deutscher oder englischer Dezimaltrenner in einer fertig formatierten Zahl
  const dec = (s) => (EN ? s : s.replace('.', ','));

  const CSS = `
.fig-root { display: block; width: 100%; min-width: 0; color: var(--gg-text); font: 400 15px/1.6 var(--gg-font-body) }
.fig-root, .fig-root * { box-sizing: border-box }
.fig-controls { display: flex; flex-wrap: wrap; gap: 8px 32px; margin: 0 0 12px; align-items: end }
.fig-slider { flex: 1 1 240px; min-width: 0; max-width: 460px }
.fig-slider label { display: flex; justify-content: space-between; gap: 12px; font: 600 14px/1.4 var(--gg-font-body); color: var(--gg-heading) }
.fig-slider label span:last-child { font-variant-numeric: tabular-nums; white-space: nowrap }
.fig-slider input { display: block; width: 100%; height: 40px; margin: 0; accent-color: var(--gg-accent); cursor: pointer }
.fig-buttons { display: flex; flex-wrap: wrap; gap: 8px }
.fig-root .gg-btn { min-height: 40px }
.fig-root .gg-btn[aria-pressed="true"] { background: var(--gg-bg-3); border-color: var(--gg-text-2) }
.fig-panels { display: grid; grid-template-columns: minmax(0, 1fr); gap: 24px 40px }
.fig-wide > .fig-two { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) }
.fig-title { font: 600 14px/1.45 var(--gg-font-body); color: var(--gg-heading); margin: 0 0 6px }
.fig-title span { display: block; font-weight: 400; color: var(--gg-text-2) }
.fig-title sup { line-height: 0 }
.fig-svg { display: block; width: 100%; touch-action: pan-y; user-select: none; -webkit-user-select: none }
.fig-svg text { font: 400 13px var(--gg-font-body); fill: var(--gg-text); font-variant-numeric: tabular-nums;
  paint-order: stroke; stroke: var(--gg-bg); stroke-width: 4px; stroke-linejoin: round }
.fig-svg text.fig-dim { fill: var(--gg-text-2) }
.fig-svg text.fig-key { fill: var(--gg-accent); font-weight: 700 }
.fig-svg text.fig-strong { fill: var(--gg-heading); font-weight: 600 }
.fig-root .fig-formula { margin: 12px 0 0; max-width: none; font: 500 18px/1.5 var(--gg-font-heading); color: var(--gg-heading); font-variant-numeric: tabular-nums }
.fig-formula b { font-weight: 600; color: var(--gg-accent) }
.fig-root .fig-text { margin: 10px 0 0; max-width: var(--gg-column, 720px) }
.fig-sub { margin-top: 24px; padding-top: 16px; border-top: 1px solid var(--gg-hairline) }
.fig-root .fig-readout { display: flex; flex-wrap: wrap; gap: 4px 24px; margin: 0; max-width: none; font: 600 22px/40px var(--gg-font-heading); color: var(--gg-heading); font-variant-numeric: tabular-nums }
.fig-readout span { white-space: nowrap }
.fig-readout b { color: var(--gg-accent) }
.fig-fade { animation: fig-fade 220ms var(--gg-ease, ease-out) }
@keyframes fig-fade { from { opacity: 0 } to { opacity: 1 } }
@media (prefers-reduced-motion: reduce) { .fig-fade { animation: none } }
`;

  /* ---------- Helfer ---------- */

  let uid = 0;

  function injectCss() {
    if (document.getElementById('fig-style')) return;
    const st = document.createElement('style');
    st.id = 'fig-style';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  function html(tag, cls, parent, content) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (content != null) e.innerHTML = content;
    if (parent) parent.appendChild(e);
    return e;
  }

  function svg(tag, attrs, parent) {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  const V = {
    bg: 'var(--gg-bg)', band: 'var(--gg-bg-2)', head: 'var(--gg-heading)', grey: 'var(--gg-text-2)',
    pale: 'var(--gg-hairline-strong)', hair: 'var(--gg-hairline)', key: 'var(--gg-accent)', soft: 'var(--gg-accent-soft)'
  };

  function line(p, x1, y1, x2, y2, stroke, w) {
    return svg('line', { x1, y1, x2, y2, stroke: stroke || V.hair, 'stroke-width': w || 1 }, p);
  }
  function dot(p, cx, cy, r, fill, stroke) {
    return svg('circle', { cx, cy, r, fill, stroke: stroke || 'none' }, p);
  }
  function text(p, x, y, str, cls, anchor) {
    const e = svg('text', { x, y, 'text-anchor': anchor || 'start' }, p);
    if (cls) e.setAttribute('class', cls);
    e.textContent = str;
    return e;
  }
  function path(p, d, stroke, w) {
    return svg('path', { d, fill: 'none', stroke, 'stroke-width': w || 1.5, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }, p);
  }
  function toPath(pts) {
    return pts.map((q, i) => (i ? 'L' : 'M') + q[0].toFixed(2) + ' ' + q[1].toFixed(2)).join('');
  }
  function arrow(p, x1, y1, x2, y2, color, w, head) {
    const len = Math.hypot(x2 - x1, y2 - y1);
    line(p, x1, y1, x2, y2, color, w);
    if (len < 7) return;
    const a = Math.atan2(y2 - y1, x2 - x1), s = Math.min(head || 9, len * 0.4);
    const q = (d) => [x2 - s * Math.cos(a + d), y2 - s * Math.sin(a + d)];
    svg('path', { d: toPath([q(0.42), [x2, y2], q(-0.42)]) + 'Z', fill: color }, p);
  }

  /* Setzt Beschriftungen nacheinander an die erste freie von mehreren Stellen. */
  function labeler(w, h) {
    const boxes = [];
    const hit = (a, b) => a.x < b.x + b.width + 3 && b.x < a.x + a.width + 3 && a.y < b.y + b.height && b.y < a.y + a.height;
    const api = {
      block(x, y, width, height) { boxes.push({ x, y, width, height }); },
      add(node) { boxes.push(node.getBBox()); return node; },
      place(p, str, cls, spots, optional) {
        const node = text(p, 0, 0, str, cls);
        for (const [x, y, anchor] of spots) {
          node.setAttribute('x', x); node.setAttribute('y', y); node.setAttribute('text-anchor', anchor || 'start');
          const b = node.getBBox();
          if (b.x < 1 || b.y < 1 || b.x + b.width > w - 1 || b.y + b.height > h - 1) continue;
          if (boxes.some((o) => hit(b, o))) continue;
          boxes.push(b);
          return node;
        }
        node.remove();
        if (!optional) console.warn('Figures: kein Platz für Beschriftung', str);
        return null;
      }
    };
    return api;
  }
  /* Acht Stellen rund um einen Punkt */
  function around(x, y, r) {
    return [[x + r, y - r + 2], [x + r, y + r + 8], [x - r, y - r + 2, 'end'], [x - r, y + r + 8, 'end'],
      [x, y - r - 5, 'middle'], [x, y + r + 15, 'middle'], [x + r + 3, y + 4], [x - r - 3, y + 4, 'end']];
  }

  function num(x, digits) {
    let s = Math.abs(x).toFixed(digits);
    if (x < 0 && Number(s) !== 0) s = '−' + s;
    return dec(s);
  }
  /* Kürzeste Schreibweise ohne Nullen am Ende */
  function short(x) {
    let s = Math.abs(x).toFixed(2).replace(/\.?0+$/, '');
    if (x < 0 && Number(s) !== 0) s = '−' + s;
    return dec(s);
  }
  function complex(re, im, digits) {
    return num(re, digits) + (Number(im.toFixed(digits)) < 0 ? ' − ' : ' + ') + num(Math.abs(im), digits) + 'i';
  }
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const zeta = (sigma, t) => window.Zeta.zeta(sigma, t);

  function slider(parent, o) {
    const id = 'fig-in-' + (++uid);
    const wrap = html('div', 'fig-slider', parent);
    const lab = html('label', '', wrap);
    lab.htmlFor = id;
    html('span', '', lab, o.label);
    const val = html('span', '', lab);
    const input = html('input', '', wrap);
    Object.assign(input, { id, type: 'range', min: o.min, max: o.max, step: o.step, value: o.value });
    const show = () => {
      const v = Number(input.value);
      val.textContent = o.format(v);
      input.setAttribute('aria-valuetext', o.format(v));
    };
    input.addEventListener('input', () => { show(); o.change(Number(input.value)); });
    show();
    return {
      input,
      set(v) { input.value = v; show(); o.change(Number(input.value)); }
    };
  }

  function button(parent, label, click) {
    const b = html('button', 'gg-btn gg-btn--small gg-btn--secondary', parent, label);
    b.type = 'button';
    b.addEventListener('click', click);
    return b;
  }

  function panel(parent, title, sub) {
    const box = html('div', 'fig-panel', parent);
    const head = html('p', 'fig-title', box, title);
    if (sub) html('span', '', head, sub);
    const s = svg('svg', { class: 'fig-svg', role: 'img', focusable: 'false' }, box);
    return { box, head, svg: s };
  }

  /* Leert ein SVG und setzt es auf w mal h Pixel. Eine Einheit ist immer genau ein Pixel. */
  function reset(p, height) {
    const w = Math.floor(p.box.clientWidth), h = Math.round(typeof height === 'function' ? height(w) : height);
    p.svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    p.svg.style.height = h + 'px';
    const layer = svg('g', {});
    if (p.layer) p.svg.replaceChild(layer, p.layer); else p.svg.insertBefore(layer, p.svg.firstChild);
    p.layer = layer;
    return { w, h, g: layer };
  }
  function clipped(g, x, y, width, height) {
    const id = 'fig-clip-' + (++uid);
    const c = svg('clipPath', { id }, g);
    svg('rect', { x, y, width, height }, c);
    return svg('g', { 'clip-path': `url(#${id})` }, g);
  }

  /* Gemeinsamer Rahmen: build() baut die Bedienung und liefert die Zeichenfunktion. */
  function mount(div, build) {
    injectCss();
    div.textContent = '';
    const root = html('div', 'fig-root', div);
    let width = 0, queued = false, draw = null;
    const run = () => {
      queued = false;
      width = root.clientWidth;
      if (!width || !draw) return;
      root.classList.toggle('fig-wide', width >= 640);
      draw(width);
    };
    const redraw = () => { if (!queued) { queued = true; requestAnimationFrame(run); } };
    draw = build(root, redraw);
    run();
    new ResizeObserver(() => { if (root.clientWidth !== width) redraw(); }).observe(root);
    // Webschriften ändern die Textbreiten, darum danach einmal neu setzen
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(redraw);
    return root;
  }

  /* Ziehen und Zeigen auf einem SVG, Koordinaten in Pixeln */
  function pointer(s, onMove, hover) {
    let down = false;
    const send = (e) => { const r = s.getBoundingClientRect(); onMove(e.clientX - r.left, e.clientY - r.top); };
    s.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      down = true;
      try { s.setPointerCapture(e.pointerId); } catch (_) { /* Zeiger schon weg */ }
      send(e);
    });
    s.addEventListener('pointermove', (e) => { if (down || (hover && e.pointerType === 'mouse')) send(e); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((n) => s.addEventListener(n, () => { down = false; }));
  }

  /* ---------- 0. Die laufende Summe für s = 2 ---------- */

  function terms(div) {
    return mount(div, (root) => {
      const POINTS = 20, LIMIT = Math.PI * Math.PI / 6;
      const P = panel(html('div', 'fig-panels', root), T('So wächst die Summe', 'How the sum grows'), T('Jeder Punkt: eine Zahl mehr dazugezählt', 'Each dot: one more number added'));
      const sums = [];
      for (let n = 1, acc = 0; n <= POINTS; n++) sums.push(acc += 1 / (n * n));

      return () => {
        const { w, h, g } = reset(P, 260);
        const x0 = 26, x1 = w - 10, y0 = h - 40, y1 = 16;
        const X = (n) => x0 + (n - 0.5) / POINTS * (x1 - x0), Y = (v) => y0 - v / 2 * (y0 - y1);
        [0, 1, 2].forEach((v) => {
          line(g, x0, Y(v), x1, Y(v), v ? V.hair : V.pale);
          text(g, x0 - 7, Y(v) + 4, String(v), 'fig-dim', 'end');
        });
        [1, 5, 10, 15, 20].forEach((n) => text(g, X(n), y0 + 18, String(n), 'fig-dim', 'middle'));
        text(g, x1, y0 + 36, T('so viele Zahlen addiert', 'how many numbers were added'), 'fig-dim', 'end');
        line(g, x0, Y(LIMIT), x1, Y(LIMIT), V.key, 2);
        text(g, x1, Y(LIMIT) - 10, T('Grenze: 1,6449…', 'Limit: 1.6449…'), 'fig-key', 'end');
        path(g, toPath(sums.map((v, i) => [X(i + 1), Y(v)])), V.grey, 2);
        sums.forEach((v, i) => dot(g, X(i + 1), Y(v), 3.5, V.head));
        P.svg.setAttribute('aria-label', T('Die Summe nach 1 bis 20 Zahlen. Sie steigt erst schnell, dann kaum noch und nähert sich von unten der Grenze 1,6449.', 'The sum after 1 to 20 numbers. It rises fast at first, then hardly at all, and approaches the limit 1.6449 from below.'));
      };
    });
  }

  /* ---------- Eine komplexe Zahl als Punkt ---------- */

  function plane(div) {
    return mount(div, (root) => {
      const P = panel(html('div', 'fig-panels', root), T('Die Zahl s = 2 + 3i als Punkt oder Pfeil', 'The number s = 2 + 3i as a point or an arrow'));
      P.box.style.maxWidth = '460px';

      return () => {
        const { w, h, g } = reset(P, (b) => Math.min(b * 0.9, 380));
        const u = Math.min((w - 40) / 5, (h - 70) / 4.3);
        const X = (v) => 36 + (v + 0.8) * u, Y = (v) => h - 50 - (v + 0.2) * u;
        arrow(g, X(-0.8), Y(0), X(4), Y(0), V.grey, 1.5);
        arrow(g, X(0), Y(-0.3), X(0), Y(3.75), V.grey, 1.5);
        for (let k = 1; k <= 3; k++) {
          line(g, X(k), Y(0) - 4, X(k), Y(0) + 4, V.grey);
          text(g, X(k), Y(0) + 19, String(k), 'fig-dim', 'middle');
          line(g, X(0) - 4, Y(k), X(0) + 4, Y(k), V.grey);
          text(g, X(0) - 9, Y(k) + 4, k === 1 ? 'i' : k + 'i', 'fig-dim', 'end');
        }
        line(g, X(2), Y(0), X(2), Y(3), V.pale, 1.5);
        line(g, X(0), Y(3), X(2), Y(3), V.pale, 1.5);
        const len = Math.hypot(2, 3) * u, f = 1 - 8 / len;
        arrow(g, X(0), Y(0), X(2 * f), Y(3 * f), V.key, 3, 13);
        dot(g, X(2), Y(3), 7, V.key, V.bg);
        text(g, X(1) - 6, Y(1.5) - 4, T('Pfeil', 'arrow'), 'fig-key', 'end');
        text(g, X(2) + 12, Y(3) - 6, 's = 2 + 3i', 'fig-key');
        text(g, X(1), Y(3) - 8, T('2 nach rechts', '2 to the right'), 'fig-dim', 'middle');
        text(g, X(2) + 8, Y(1.5), T('3 nach oben', '3 up'), 'fig-dim');
        text(g, X(4), Y(0) + 38, T('Realteil (reelle Zahlen)', 'real part (real numbers)'), 'fig-strong', 'end');
        text(g, X(0) + 10, Y(3.75) + 4, T('Imaginärteil', 'imaginary part'), 'fig-strong');
        P.svg.setAttribute('aria-label', T('Zwei Achsen. Waagerecht der Realteil, senkrecht der Imaginärteil. Der Punkt s = 2 + 3i liegt 2 nach rechts und 3 nach oben. Ein Pfeil führt vom Nullpunkt dorthin.', 'Two axes. Real part horizontally, imaginary part vertically. The point s = 2 + 3i lies 2 to the right and 3 up. An arrow leads there from zero.'));
      };
    });
  }

  /* ---------- Die Summe für s = 2 in der Ebene ---------- */

  function sum2(div, opt) {
    const reell = !!(opt && opt.reell); // Kapitel 1: nur die Zahlengerade, noch ohne Imaginärteil
    return mount(div, (root) => {
      const P = panel(html('div', 'fig-panels', root), reell ? T('ζ(2) auf der Zahlengeraden', 'ζ(2) on the number line') : T('ζ(2) in der Ebene', 'ζ(2) in the plane'), T('Ein Pfeil für jeden Summanden, einer an den anderen gehängt', 'One arrow for each term, joined end to end'));
      P.box.style.maxWidth = '620px';

      return () => {
        const { w, g } = reset(P, reell ? 124 : 200);
        const u = (w - 52) / 2, X = (v) => 26 + v * u, y = reell ? 56 : 130;
        line(g, 0, y, w, y, V.pale);
        if (reell) line(g, X(0), y - 6, X(0), y + 6, V.grey);
        else line(g, X(0), 16, X(0), 188, V.pale);
        [1, 2].forEach((k) => {
          line(g, X(k), y - 4, X(k), y + 4, V.grey);
          text(g, X(k), y + 22, String(k), 'fig-dim', 'middle');
        });
        text(g, X(0) - 7, y + 22, '0', 'fig-dim', 'end');
        if (!reell) {
          text(g, X(0) - 7, y - 56, 'i', 'fig-dim', 'end');
          line(g, X(0) - 3, y - 60, X(0) + 3, y - 60, V.grey);
        }
        let sum = 0;
        for (let n = 1; n <= 60; n++) {
          const next = sum + 1 / (n * n);
          arrow(g, X(sum), y, X(next), y, n % 2 ? V.head : V.grey, 4, 10);
          if (n < 6) line(g, X(next), y - 7, X(next), y + 7, V.head);
          sum = next;
        }
        const mid = (a, b) => X((a + b) / 2);
        text(g, mid(0, 1), y - 14, '1', 'fig-strong', 'middle');
        text(g, mid(1, 1.25), y - 14, dec('0.25'), 'fig-strong', 'middle');
        line(g, mid(1.25, 1.361), y - 8, mid(1.25, 1.361), y - 32, V.pale);
        text(g, mid(1.25, 1.361), y - 37, dec('0.111'), 'fig-strong', 'middle');
        const end = Math.PI * Math.PI / 6;
        dot(g, X(end), y, 6, V.key, V.bg);
        line(g, X(end), y + 8, X(end), y + 34, V.key);
        text(g, X(end), y + 50, T('ζ(2) ≈ 1,645', 'ζ(2) ≈ 1.645'), 'fig-key', 'middle');
        if (!reell) {
          text(g, w - 2, y + 66, T('Realteil', 'real part'), 'fig-dim', 'end');
          text(g, X(0) + 8, 24, T('Imaginärteil', 'imaginary part'), 'fig-dim');
        }
        P.svg.setAttribute('aria-label', T('Pfeile der Längen 1, 0,25, 0,111 und so weiter liegen hintereinander auf der Zahlengeraden und enden bei ungefähr 1,645.', 'Arrows of length 1, 0.25, 0.111 and so on lie one after another on the number line and end at about 1.645.'));
      };
    });
  }

  /* ---------- Die Summe für s = 2 + 3i, ohne Bedienung ---------- */

  function sumComplex(div) {
    return mount(div, (root) => {
      const P = panel(html('div', 'fig-panels', root), T('ζ(2 + 3i) in der Ebene', 'ζ(2 + 3i) in the plane'), T('Dieselben Pfeillängen wie vorher, aber jeder in eine andere Richtung', 'The same arrow lengths as before, but each in a different direction'));
      P.box.style.maxWidth = '620px';
      const S = [[0, 0]];
      for (let n = 1; n <= 200; n++) {
        const len = 1 / (n * n), a = -3 * Math.log(n), p = S[n - 1];
        S.push([p[0] + len * Math.cos(a), p[1] + len * Math.sin(a)]);
      }
      const end = zeta(2, 3);

      return () => {
        const { w, g } = reset(P, (b) => 64 + 0.36 * (b - 40) / 1.3);
        const u = (w - 40) / 1.3, X = (v) => 26 + v * u, Y = (v) => 40 - v * u;
        line(g, 0, Y(0), w, Y(0), V.pale);
        line(g, X(0), 10, X(0), Y(-0.36), V.pale);
        line(g, X(1), Y(0) - 4, X(1), Y(0) + 4, V.grey);
        text(g, X(0) - 7, Y(0) + 18, '0', 'fig-dim', 'end');
        text(g, w - 2, Y(0) - 8, T('Realteil', 'real part'), 'fig-dim', 'end');
        text(g, X(0) + 8, 18, T('Imaginärteil', 'imaginary part'), 'fig-dim');
        for (let n = 1; n < S.length; n++) {
          arrow(g, X(S[n - 1][0]), Y(S[n - 1][1]), X(S[n][0]), Y(S[n][1]), n % 2 ? V.head : V.grey, n < 5 ? 3 : 1.5, 10);
        }
        text(g, X(0.5), Y(0) - 8, '1', 'fig-strong', 'middle');
        text(g, X((S[1][0] + S[2][0]) / 2) + 9, Y((S[1][1] + S[2][1]) / 2) + 4, dec('0.25'), 'fig-strong');
        text(g, X((S[2][0] + S[3][0]) / 2), Y((S[2][1] + S[3][1]) / 2) + 19, dec('0.111'), 'fig-strong', 'middle');
        dot(g, X(end[0]), Y(end[1]), 5, V.key, V.bg);
        line(g, X(end[0]) - 6, Y(end[1]), X(0.42), Y(end[1]), V.key);
        text(g, X(0.42) - 6, Y(end[1]) + 4, 'ζ(2 + 3i)', 'fig-key', 'end');
        P.svg.setAttribute('aria-label', T('Pfeile der Längen 1, 0,25, 0,111 und so weiter, in verschiedene Richtungen aneinandergehängt. Die Kette endet ungefähr bei ', 'Arrows of length 1, 0.25, 0.111 and so on, joined in different directions. The chain ends at about ') + complex(end[0], end[1], 3) + '.');
      };
    });
  }

  /* ---------- 1. Zeta reell ---------- */

  function real(div) {
    return mount(div, (root, redraw) => {
      const S_MAX = 6, Y_MAX = 5, BARS = 12;
      let s = 2, map = null;
      const ctl = html('div', 'fig-controls', root);
      const sl = slider(ctl, { label: T('Schiebe s', 'Slide s'), min: 1.05, max: 6, step: 0.05, value: s, format: (v) => num(v, 2), change: (v) => { s = v; redraw(); } });
      const readout = html('p', 'fig-readout', ctl);
      sl.input.previousElementSibling.lastElementChild.hidden = true; // Wert steht groß daneben
      const panels = html('div', 'fig-panels fig-two', root);
      const L = panel(panels, T('Die Summanden', 'The terms'), T('Balken n hat die Höhe ', 'Bar n has the height ') + '<math displaystyle="true"><mfrac><mrow><mn>1</mn></mrow><mrow><msup><mi>n</mi><mi>s</mi></msup></mrow></mfrac></math>');
      const R = panel(panels, T('Die Summe aller Balken: ζ(s)', 'The sum of all bars: ζ(s)'), T('Für jedes s über 1 genau ein Wert', 'Exactly one value for each s above 1'));
      const formula = html('p', 'fig-formula', root);
      const note = html('p', 'fig-text', root);
      pointer(R.svg, (x) => { if (map) sl.set(clamp(map(x), 1.05, 6)); });

      const curve = [];
      for (let x = 1.12; x <= S_MAX + 1e-9; x += x < 1.6 ? 0.01 : 0.04) curve.push([x, zeta(x, 0)[0]]);
      curve.push([S_MAX, zeta(S_MAX, 0)[0]]);

      return () => {
        const value = zeta(s, 0)[0];
        const term = (n) => Math.pow(n, -s);
        readout.innerHTML = `<span>s = ${num(s, 2)}</span><span>ζ(${num(s, 2)}) ≈ <b>${num(value, 3)}</b></span>`;

        { // Balken
          const { w, h, g } = reset(L, 260);
          const x0 = 34, x1 = w - 22, y0 = h - 30, y1 = 14, step = (x1 - x0) / BARS;
          [0, 0.5, 1].forEach((v) => {
            const y = y0 - v * (y0 - y1);
            line(g, x0, y, x1, y, v ? V.hair : V.pale);
            text(g, x0 - 7, y + 4, short(v), 'fig-dim', 'end');
          });
          for (let n = 1; n <= BARS; n++) {
            const bh = term(n) * (y0 - y1), x = x0 + (n - 1) * step;
            svg('rect', { x: x + step * 0.17, y: y0 - bh, width: step * 0.66, height: bh, fill: V.grey }, g);
            text(g, x + step / 2, y0 + 19, String(n), 'fig-dim', 'middle');
          }
          text(g, x1 + 10, y0 + 19, '…', 'fig-dim', 'middle');
          L.svg.setAttribute('aria-label', T(`Balkendiagramm der ersten ${BARS} Summanden für s = ${num(s, 2)}. Der erste Balken hat die Höhe 1, der zweite ${num(term(2), 3)}, der dritte ${num(term(3), 3)}.`,
            `Bar chart of the first ${BARS} terms for s = ${num(s, 2)}. The first bar has height 1, the second ${num(term(2), 3)}, the third ${num(term(3), 3)}.`));
        }

        { // Kurve
          const { w, h, g } = reset(R, 260);
          const x0 = 24, x1 = w - 12, y0 = h - 30, y1 = 28;
          const X = (v) => x0 + v / S_MAX * (x1 - x0), Y = (v) => y0 - v / Y_MAX * (y0 - y1);
          map = (px) => (px - x0) / (x1 - x0) * S_MAX;
          for (let v = 0; v <= Y_MAX; v++) {
            line(g, x0, Y(v), x1, Y(v), v ? V.hair : V.pale);
            text(g, x0 - 7, Y(v) + 4, String(v), 'fig-dim', 'end');
          }
          for (let v = 0; v <= S_MAX; v++) text(g, X(v), y0 + 19, v === S_MAX ? 's = 6' : String(v), 'fig-dim', v === S_MAX ? 'end' : 'middle');
          line(g, X(1), y0, X(1), 8, V.head);
          const lab = labeler(w, h);
          lab.add(text(g, X(1) + 7, 17, T('hier wird die Summe unendlich', 'here the sum becomes infinite'), ''));
          const c = clipped(g, x0, y1, x1 - x0, y0 - y1);
          path(c, toPath(curve.map((q) => [X(q[0]), Y(q[1])])), V.grey, 2);
          const name = `ζ(${short(s)}) ≈ `;
          if (value <= Y_MAX) {
            const px = X(s), py = Y(value);
            line(g, px, py, px, y0, V.pale);
            dot(g, px, py, 6, V.key, V.bg);
            lab.place(g, name + num(value, 3), 'fig-key', [[px + 9, py - 12], [px + 4, py - 14, 'end'], [px + 12, py + 4]]);
          } else { // Punkt liegt über dem Bildrand: Pfeil statt falscher Position
            const px = X(1 + 1 / Y_MAX) + 6;
            svg('path', { d: `M${px - 6} ${y1 + 13}L${px} ${y1 + 2}L${px + 6} ${y1 + 13}Z`, fill: V.key }, g);
            lab.place(g, name + num(value, 2) + T(', weit oberhalb', ', far above'), 'fig-key', [[px + 13, y1 + 14]]);
          }
          R.svg.setAttribute('aria-label', T(`Kurve der Zeta-Funktion für s über 1. Sie fällt von unendlich bei s = 1 gegen 1. Bei s = ${num(s, 2)} ist der Wert ungefähr ${num(value, 3)}.`,
            `Curve of the zeta function for s above 1. It falls from infinity at s = 1 towards 1. At s = ${num(s, 2)} the value is about ${num(value, 3)}.`));
        }

        // Bei ganzem s als Brüche, sonst als Dezimalzahlen
        const whole = Math.abs(s - Math.round(s)) < 1e-9;
        const parts = [2, 3, 4].map((n) => (whole ? `<math displaystyle="true"><mfrac><mn>1</mn><mn>${Math.pow(n, Math.round(s))}</mn></mfrac></math>` : num(term(n), 3)));
        formula.innerHTML = `1 + ${parts.join(' + ')} + … ≈ <b>${num(value, 3)}</b>`;
        let partial = 0;
        for (let n = 1; n <= BARS; n++) partial += term(n);
        note.textContent = T(`Die ersten ${BARS} Balken ergeben zusammen ${num(partial, 3)}. Alle unendlich vielen zusammen ergeben ${num(value, 3)}.`,
          `The first ${BARS} bars add up to ${num(partial, 3)}. All infinitely many together add up to ${num(value, 3)}.`)
          + (s < 1.3 ? T(' So nah an 1 steckt fast alles in den vielen winzigen Balken danach.', ' This close to 1, almost everything is in the many tiny bars that follow.') : '');
      };
    });
  }

  /* ---------- 2. Pfeile aneinandergehängt ---------- */

  function spiral(div) {
    return mount(div, (root, redraw) => {
      const N = 2000;
      let sigma = 1.3, t = 2;
      const ctl = html('div', 'fig-controls', root);
      slider(ctl, { label: T('Realteil r', 'Real part r'), min: 0.3, max: 3, step: 0.05, value: sigma, format: (v) => num(v, 2), change: (v) => { sigma = v; redraw(); } });
      slider(ctl, { label: T('Imaginärteil t', 'Imaginary part t'), min: 0, max: 30, step: 0.1, value: t, format: (v) => num(v, 1), change: (v) => { t = v; redraw(); } });
      const P = panel(html('div', 'fig-panels', root), T('Jeder Summand ist ein Pfeil', 'Each term is an arrow'), T('Pfeil n beginnt dort, wo Pfeil n − 1 endet', 'Arrow n starts where arrow n − 1 ends'));
      const formula = html('p', 'fig-formula', root);
      const note = html('p', 'fig-text', root);

      return () => {
        // Maßstab hängt nur von der Breite ab, nie von den Reglern
        const { w, h, g } = reset(P, (b) => clamp(b * 0.85, 270, 430));
        const u = Math.min(w / 3.2, h / 2.5);
        const cx = w / 2 - 0.75 * u, cy = h / 2;
        const X = (re) => cx + re * u, Y = (im) => cy - im * u;
        const lab = labeler(w, h);
        const converges = sigma > 1 + 1e-9;

        line(g, 0, cy, w, cy); line(g, cx, 0, cx, h);
        for (let k = Math.ceil(-cx / u); k <= (w - cx) / u; k++) {
          line(g, X(k), cy - 3, X(k), cy + 3, V.pale);
          if (k && X(k) > 12 && X(k) < w - 12) lab.add(text(g, X(k), cy + 18, num(k, 0), 'fig-dim', 'middle'));
        }
        for (let k = -1; k <= 1; k += 2) {
          line(g, cx - 3, Y(k), cx + 3, Y(k), V.pale);
          lab.add(text(g, cx - 8, Y(k) + 4, (k < 0 ? '−' : '') + 'i', 'fig-dim', 'end'));
        }

        const pts = [[0, 0]];
        let re = 0, im = 0;
        for (let n = 1; n <= N; n++) {
          const len = Math.pow(n, -sigma), a = -t * Math.log(n);
          re += len * Math.cos(a); im += len * Math.sin(a);
          pts.push([re, im]);
        }
        const S = pts.map((q) => [X(q[0]), Y(q[1])]);
        // Große Pfeile einzeln, danach nur noch der Linienzug
        let big = 1;
        while (big < 60 && Math.pow(big + 1, -sigma) * u > 7) big++;
        path(g, toPath(S.slice(big)), V.pale, 1.25);
        for (let n = 1; n <= big; n++) arrow(g, S[n - 1][0], S[n - 1][1], S[n][0], S[n][1], n === 1 ? V.head : V.grey, n === 1 ? 2 : 1.5);

        let target = null;
        if (converges) {
          target = zeta(sigma, t);
          const x = X(target[0]), y = Y(target[1]);
          if (x > 8 && x < w - 8 && y > 8 && y < h - 8) {
            lab.block(x - 7, y - 7, 14, 14);
            dot(g, x, y, 6, V.key, V.bg);
            lab.place(g, T('Ziel ζ(s)', 'target ζ(s)'), 'fig-key', around(x, y, 9).concat(around(x, y, 24)));
          } else {
            arrow(g, w - 40, cy - 24, w - 8, cy - 24, V.key, 2);
            lab.place(g, T('Ziel ζ(s) weiter rechts, bei ', 'target ζ(s) further right, at ') + num(target[0], 2), 'fig-key', [[w - 48, cy - 20, 'end'], [w - 8, cy - 40, 'end']]);
          }
        }
        // Pfeilnummern nur dort, wo sie keinen anderen Pfeil verdecken
        for (let n = 1; n <= Math.min(big, 25); n++) {
          const [ax, ay] = S[n - 1], [bx, by] = S[n], k = Math.ceil(Math.hypot(bx - ax, by - ay) / 6);
          for (let i = 0; i <= k; i++) lab.block(ax + (bx - ax) * i / k, ay + (by - ay) * i / k, 0, 0);
        }
        for (let n = 1; n <= Math.min(big, 6); n++) {
          const [ax, ay] = S[n - 1], [bx, by] = S[n], l = Math.hypot(bx - ax, by - ay);
          if (l < 16) break;
          const nx = -(by - ay) / l, ny = (bx - ax) / l, up = ny > 0 ? -1 : 1, spots = [];
          for (const f of [0.5, 0.35, 0.65]) for (const d of [up, -up]) {
            const off = n === 1 ? 16 : 14;
            spots.push([ax + f * (bx - ax) + d * nx * off, ay + f * (by - ay) + d * ny * off + 4, 'middle']);
          }
          lab.place(g, n === 1 ? 'n = 1' : String(n), n === 1 ? 'fig-strong' : 'fig-dim', spots, true);
        }

        const sText = t < 0.05 ? short(sigma) : `${short(sigma)} + ${short(t)}i`;
        const total = Math.round((t * Math.log(2)) * 180 / Math.PI);
        const turns = Math.floor(total / 360), deg = total % 360;
        const second = t < 0.05
          ? T('Bei t = 0 wird kein Pfeil gedreht. Alle liegen auf einer Geraden, das ist die Summe der reellen Zeta-Funktion. ', 'At t = 0 no arrow is turned. They all lie on one straight line, which is the sum of the real zeta function. ')
          : T(`Der Pfeil für n\u00a0=\u00a02 ist ${num(Math.pow(2, -sigma), 2)} lang und im Uhrzeigersinn gedreht: ${turns ? (turns === 1 ? '1 volle Runde und ' : turns + ' volle Runden und ') : ''}${num(deg, 0)}°. `,
            `The arrow for n\u00a0=\u00a02 has length ${num(Math.pow(2, -sigma), 2)} and is turned clockwise by ${turns ? (turns === 1 ? '1 full turn and ' : turns + ' full turns and ') : ''}${num(deg, 0)}°. `);
        if (converges) {
          formula.innerHTML = `ζ(${sText}) ≈ <b>${t < 0.05 ? num(target[0], 3) : complex(target[0], target[1], 3)}</b>`;
          const gap = Math.hypot(re - target[0], im - target[1]);
          note.textContent = second + (gap > 0.2
            ? T(`Der Weg kommt an, aber extrem langsam: Selbst ${N} Pfeile reichen noch lange nicht.`, `The path does arrive, but extremely slowly: even ${N} arrows are far from enough.`)
            : T(`Der Weg läuft auf einen festen Punkt zu. Nach ${N} Pfeilen fehlen ${gap < 0.001 ? 'weniger als 0,001' : 'noch ' + num(gap, 3)}.`,
              `The path heads for a fixed point. After ${N} arrows it is ${gap < 0.001 ? 'less than 0.001' : 'still ' + num(gap, 3)} short.`));
        } else {
          formula.textContent = T(`s = ${sText}: Die Summe hat keinen Wert`, `s = ${sText}: the sum has no value`);
          const where = t < 0.05 ? T('Der Weg läuft immer weiter nach rechts, über jede Grenze.', 'The path keeps running to the right, past every bound.')
            : Math.abs(sigma - 1) < 1e-9 ? T('Der Weg dreht endlos seine Runden und kommt nirgends an.', 'The path goes round and round forever and arrives nowhere.')
            : T('Der Weg kreist und holt dabei immer weiter aus.', 'The path circles and swings out further and further.');
          note.textContent = second + where + T(' Es gibt keinen Zielpunkt. Gezeichnet sind ' + N + ' Pfeile.', ' There is no target point. ' + N + ' arrows are drawn.');
        }
        P.svg.setAttribute('aria-label', T(`Kette von Pfeilen in der komplexen Ebene für s = ${sText}. `, `Chain of arrows in the complex plane for s = ${sText}. `) + (converges ? T(`Sie läuft auf ${complex(target[0], target[1], 3)} zu.`, `It heads for ${complex(target[0], target[1], 3)}.`) : T('Sie läuft auf keinen Punkt zu.', 'It heads for no point.')));
      };
    });
  }

  /* ---------- 3. Reelle Fortsetzungen ---------- */

  // Bekannte Kurve, auf der ganzen Achse glatt
  const base = (x) => 0.9 * Math.sin(1.25 * x + 0.5) + 0.12 * x;
  // Zusatz a·e^(-1/x)·g(x): bei 0 verschwinden der Wert und alle Ableitungen
  const bump = (x) => (x > 0 ? Math.exp(-1 / x) : 0);
  const EXTRAS = [
    (x) => 0 * x,
    (x) => 2.6 + 0 * x,
    (x) => -2.2 + 0.3 * x,
    (x) => 3.4 * Math.sin(2.6 * x),
    (x) => 1.5 * x,
    (x) => -3 * Math.cos(2 * x),
    (x) => -1.5 * x + 1.2 * Math.sin(4 * x)
  ];
  const variant = (k, x) => base(x) + bump(x) * EXTRAS[k](x);

  function realContinuation(div) {
    return mount(div, (root) => {
      const P = panel(html('div', 'fig-panels', root), T('Eine glatte Kurve, viele glatte Fortsetzungen', 'One smooth curve, many smooth continuations'), T('Links von 0 ist die Kurve bekannt, rechts nicht', 'The curve is known left of 0, not to the right'));
      const note = html('p', 'fig-text', root);
      const A = -3.2, B = 3.2;
      const sample = (f, a, b) => Array.from({ length: 161 }, (_, i) => { const x = a + (b - a) * i / 160; return [x, f(x)]; });
      const known = sample(base, A, 0);
      const lines = EXTRAS.map((_, k) => sample((x) => variant(k, x), 0, B));
      const ys = known.concat(...lines).map((q) => q[1]);
      const lo = Math.min(...ys), hi = Math.max(...ys);

      return () => {
        const { w, h, g } = reset(P, (b) => clamp(b * 0.62, 260, 360));
        const top = 32, bottom = h - 26;
        const X = (v) => (v - A) / (B - A) * w, Y = (v) => bottom - (v - lo) / (hi - lo) * (bottom - top);
        const d = (pts) => toPath(pts.map((q) => [X(q[0]), Y(q[1])]));
        line(g, X(0), 24, X(0), h - 22, V.pale);
        text(g, X(0) - 10, 15, T('bekannt', 'known'), 'fig-strong', 'end');
        text(g, X(0) + 10, 15, T('frei wählbar', 'free to choose'), 'fig-strong');
        text(g, X(0), h - 6, 'x = 0', 'fig-dim', 'middle');
        path(g, d(known), V.head, 2.5);
        lines.forEach((pts) => path(g, d(pts), V.key, 2));
        dot(g, X(0), Y(base(0)), 4.5, V.head, V.bg);
        note.textContent = T(`Jede der ${lines.length} grünen Fortsetzungen passt bei 0 perfekt, ohne Knick und ohne Ruck. Es gibt unendlich viele weitere.`,
          `Each of the ${lines.length} green continuations fits perfectly at 0, with no kink and no jolt. There are infinitely many more.`);
        P.svg.setAttribute('aria-label', T(`Eine bekannte glatte Kurve links von 0 und ${lines.length} verschiedene glatte Fortsetzungen rechts davon.`, `A known smooth curve left of 0 and ${lines.length} different smooth continuations to the right.`));
      };
    });
  }

  /* ---------- 4. Aus allen Richtungen ---------- */

  const Z0 = [0.5, 0.5];
  const MAPS = [
    {
      name: T('Quadrat', 'Square'), title: 'f(z) = z²', f: (x, y) => [x * x - y * y, 2 * x * y],
      view: { c: [1, 1], r: 1.35 }, limit: [1, 1]
    },
    {
      name: T('Spiegelung', 'Mirror'), title: 'f(x + iy) = x − iy', f: (x, y) => [x, -y],
      view: { c: [0, 0], r: 1.35 }, circle: { c: [0, 0], r: 1 }
    },
    {
      name: T('Stauchung', 'Squash'), title: 'f(x + iy) = x + iy/2', f: (x, y) => [x, y / 2],
      view: { c: [0.75, 0], r: 0.45 }, circle: { c: [0.75, 0], r: 0.25 }
    }
  ];
  // Gemessene Steigung (f(z + h) − f(z)) / h für den Schritt der Länge r in Richtung a
  function slope(f, a, r) {
    const hx = r * Math.cos(a), hy = r * Math.sin(a);
    const p = f(Z0[0] + hx, Z0[1] + hy), q = f(Z0[0], Z0[1]);
    const dx = p[0] - q[0], dy = p[1] - q[1], n = r * r;
    return [(dx * hx + dy * hy) / n, (dy * hx - dx * hy) / n];
  }

  function directions(div) {
    return mount(div, (root, redraw) => {
      const COUNT = 16;
      let m = 0, r = 0.5, deg = 30, centre = [0, 0];
      const top = html('div', 'fig-controls', root);
      const group = html('div', 'fig-buttons', top);
      group.setAttribute('role', 'group');
      group.setAttribute('aria-label', T('Abbildung wählen', 'Choose a map'));
      const buttons = MAPS.map((M, i) => button(group, `${M.name}: ${M.title}`, () => { m = i; redraw(); }));
      const ctl = html('div', 'fig-controls', root);
      slider(ctl, { label: T('Abstand h', 'Distance h'), min: 0.02, max: 1, step: 0.02, value: r, format: (v) => num(v, 2), change: (v) => { r = v; redraw(); } });
      const dir = slider(ctl, { label: T('Grüne Richtung', 'Green direction'), min: 0, max: 359, step: 1, value: deg, format: (v) => num(v, 0) + '°', change: (v) => { deg = v; redraw(); } });

      const panels = html('div', 'fig-panels fig-two', root);
      const L = panel(panels, T('Man nähert sich z aus jeder Richtung', 'Approaching z from every direction'), T('16 Richtungen, die grüne lässt sich drehen', '16 directions, you can turn the green one'));
      const R = panel(panels, T('Die Steigung, die man dabei misst', 'The slope you measure on the way'), ' ');
      const hint = R.head.querySelector('span');
      const formula = html('p', 'fig-formula', root);
      const note = html('p', 'fig-text', root);
      const sub = html('div', 'fig-sub', root);
      const Q = panel(sub, T('Zum Vergleich: die reelle Zahlengerade', 'For comparison: the real number line'), T('Hier gibt es nur zwei Richtungen. Beispiel f(x)\u00a0=\u00a0x² bei x\u00a0=\u00a00,5', 'There are only two directions here. Example: f(x)\u00a0=\u00a0x² at x\u00a0=\u00a00.5'));

      // Griff bleibt beim Neuzeichnen stehen, damit das Ziehen per Finger nicht abreißt
      const grip = svg('circle', { r: 22, fill: 'transparent', style: 'touch-action:none;cursor:grab' }, L.svg);
      pointer(L.svg, (x, y) => {
        const a = Math.atan2(centre[1] - y, x - centre[0]) * 180 / Math.PI;
        dir.set(Math.round(a + 360) % 360);
      });

      return () => {
        const M = MAPS[m], a = deg * Math.PI / 180;
        buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === m)));
        hint.textContent = M.limit ? T('Ein Punkt pro Richtung. Kleineres h, engerer Kreis', 'One dot per direction. Smaller h, tighter circle') : T('Ein Punkt pro Richtung. Für jedes h derselbe Kreis', 'One dot per direction. The same circle for every h');
        const H = (b) => clamp(b * 0.86, 270, 370);

        { // Fächer um z
          const { w, h, g } = reset(L, H);
          const cx = w / 2, cy = h / 2, u = (Math.min(w, h) / 2 - 24);
          const IN = 26; // freier Platz um z, damit die Pfeilspitzen nicht verklumpen
          centre = [cx, cy];
          for (let k = 0; k < COUNT; k++) {
            const b = k * TAU / COUNT, c = Math.cos(b), s = -Math.sin(b);
            line(g, cx + IN * c, cy + IN * s, cx + u * c, cy + u * s, V.hair);
            // Pfeil beginnt außen auf dem Abstand h und zeigt auf z
            if (r * u > IN + 8) arrow(g, cx + r * u * c, cy + r * u * s, cx + IN * c, cy + IN * s, V.pale, 1.25, 7);
            dot(g, cx + r * u * c, cy + r * u * s, Math.min(3.5, 1.5 + r * 6), V.grey);
          }
          const c = Math.cos(a), s = -Math.sin(a);
          line(g, cx + IN * c, cy + IN * s, cx + u * c, cy + u * s, V.key);
          if (r * u > IN + 8) arrow(g, cx + r * u * c, cy + r * u * s, cx + IN * c, cy + IN * s, V.key, 2.5);
          dot(g, cx + r * u * c, cy + r * u * s, 5, V.key, V.bg);
          dot(g, cx + u * c, cy + u * s, 8, V.bg, V.key).setAttribute('stroke-width', 2);
          grip.setAttribute('cx', cx + u * c); grip.setAttribute('cy', cy + u * s);
          dot(g, cx, cy, 5, V.head, V.bg);
          // Bei kleinem h rücken die Punkte an z heran, dann steht der Name weiter außen
          const zd = r * u > IN + 4 ? 15 : IN + 12, zb = (Math.floor(((deg + 180) % 360) / 22.5) + 0.5) * TAU / COUNT;
          text(g, cx + zd * Math.cos(zb), cy - zd * Math.sin(zb) + 4, 'z', 'fig-strong', 'middle');
          text(g, 2, 14, T('Abstand h = ', 'Distance h = ') + num(r, 2), 'fig-dim');
          L.svg.setAttribute('aria-label', T(`Punkt z mit 16 Pfeilen aus allen Richtungen, Abstand ${num(r, 2)}. Die hervorgehobene Richtung ist ${deg} Grad.`, `Point z with 16 arrows from all directions, distance ${num(r, 2)}. The highlighted direction is ${deg} degrees.`));
        }

        const act = slope(M.f, a, r);
        { // Steigungen
          const { w, h, g } = reset(R, H);
          const u = (Math.min(w, h) / 2 - 8) / M.view.r;
          const X = (v) => w / 2 + (v - M.view.c[0]) * u, Y = (v) => h / 2 - (v - M.view.c[1]) * u;
          const lab = labeler(w, h);
          // Achsen, Beschriftung an ganzen beziehungsweise halben Werten
          const ax = Y(0), ay = X(0), tick = M.view.r < 1 ? 0.5 : 1;
          if (ay > 0) line(g, ay, 0, ay, h);
          line(g, 0, ax, w, ax);
          for (let v = -4; v <= 4; v += tick) {
            if (v && X(v) > 16 && X(v) < w - 16) { line(g, X(v), ax - 3, X(v), ax + 3, V.pale); lab.add(text(g, X(v), ax + 18, short(v), 'fig-dim', 'middle')); }
            if (v && Y(v) > 14 && Y(v) < h - 14 && ay > 0) {
              line(g, ay - 3, Y(v), ay + 3, Y(v), V.pale);
              const i = Math.abs(v) === 1 ? 'i' : num(Math.abs(v), 1).replace(/[.,]0$/, '') + 'i';
              lab.add(text(g, ay - 8, Y(v) + 4, (v < 0 ? '−' : '') + i, 'fig-dim', 'end'));
            }
          }
          if (ay > 8) lab.add(text(g, ay - 7, ax + 18, '0', 'fig-dim', 'end'));
          if (M.limit) {
            [1, 0.5, 0.25, 0.125].forEach((q) => svg('circle', { cx: X(M.limit[0]), cy: Y(M.limit[1]), r: q * u, fill: 'none', stroke: V.pale }, g));
          } else {
            svg('circle', { cx: X(M.circle.c[0]), cy: Y(M.circle.c[1]), r: M.circle.r * u, fill: 'none', stroke: V.pale }, g);
          }
          for (let k = 0; k < COUNT; k++) {
            const q = slope(M.f, k * TAU / COUNT, r);
            dot(g, X(q[0]), Y(q[1]), 4, V.grey, V.bg);
          }
          const px = X(act[0]), py = Y(act[1]);
          if (M.limit) {
            const lx = X(M.limit[0]), ly = Y(M.limit[1]);
            path(g, `M${lx - 5} ${ly}H${lx + 5}M${lx} ${ly - 5}V${ly + 5}`, V.head, 1.5);
            const far = Math.max(r * u + 12, 16);
            lab.block(px - 6, py - 6, 12, 12);
            lab.place(g, r > 0.4 ? '1 + i' : T('alle treffen sich bei 1 + i', 'they all meet at 1 + i'), 'fig-strong',
              r > 0.4 ? [[lx, ly + 20, 'middle'], [lx, ly - 12, 'middle']] : [[lx, ly + far + 12, 'middle'], [lx, ly - far, 'middle']]);
          } else {
            const mid = X(M.circle.c[0]), my = Y(M.circle.c[1]);
            lab.place(g, T('für jedes h', 'for every h'), 'fig-strong', [[mid, my - 26, 'middle']]);
            lab.place(g, T('derselbe Kreis', 'the same circle'), 'fig-strong', [[mid, my - 10, 'middle']]);
          }
          dot(g, px, py, 6, V.key, V.bg);
          R.svg.setAttribute('aria-label', M.limit
            ? T(`Gemessene Steigungen für ${M.title}: 16 Punkte auf einem Kreis mit Radius ${num(r, 2)} um 1 + i. Der Kreis schrumpft mit h.`, `Measured slopes for ${M.title}: 16 dots on a circle of radius ${num(r, 2)} around 1 + i. The circle shrinks with h.`)
            : T(`Gemessene Steigungen für ${M.title}: Die Punkte liegen auf einem Kreis mit Radius ${short(M.circle.r)}, der bei kleinerem h gleich groß bleibt.`, `Measured slopes for ${M.title}: the dots lie on a circle of radius ${short(M.circle.r)}, which stays the same size as h gets smaller.`));
        }

        formula.innerHTML = T(`Aus Richtung ${deg}° gemessen: Steigung ≈ `, `Measured from direction ${deg}°: slope ≈ `) + `<b>${complex(act[0], act[1], 2)}</b>`;
        note.textContent = M.limit
          ? T(`Die 16 Werte sind noch verschieden: Bei h\u00a0=\u00a0${num(r, 2)} liegt jeder genau ${num(r, 2)} neben 1\u00a0+\u00a0i. Mach h kleiner, dann rücken alle dort zusammen. Diese Abbildung ist komplex differenzierbar.`,
              `The 16 values still differ: at h\u00a0=\u00a0${num(r, 2)} each is exactly ${num(r, 2)} away from 1\u00a0+\u00a0i. Make h smaller and they all close in on it. This map is complex differentiable.`)
          : T(`Jede Richtung meldet eine andere Steigung, egal wie nah man herangeht. Nur genau gegenüberliegende Richtungen sind sich einig, darum sieht man 8 graue Punkte statt 16. Reell ist diese Abbildung völlig glatt. Komplex differenzierbar ist sie nicht.`,
              `Every direction reports a different slope, however close you get. Only exactly opposite directions agree, which is why you see 8 grey dots instead of 16. As a real map this one is perfectly smooth. It is not complex differentiable.`);

        { // Zahlengerade
          const { w, h, g } = reset(Q, 84);
          const cx = w / 2, y = 60, reach = Math.min(w / 2 - 14, 300);
          line(g, 0, y, w, y, V.pale);
          arrow(g, cx - r * reach, y, cx - 7, y, V.grey, 2);
          arrow(g, cx + r * reach, y, cx + 7, y, V.grey, 2);
          dot(g, cx - r * reach, y, 4, V.grey); dot(g, cx + r * reach, y, 4, V.grey);
          dot(g, cx, y, 5, V.head, V.bg);
          text(g, cx, y + 20, 'x', 'fig-strong', 'middle');
          text(g, cx - 18, 16, T('von links', 'from the left'), 'fig-dim', 'end');
          text(g, cx + 18, 16, T('von rechts', 'from the right'), 'fig-dim');
          text(g, cx - 18, 36, T('Steigung ', 'slope ') + num(1 - r, 2), '', 'end');
          text(g, cx + 18, 36, T('Steigung ', 'slope ') + num(1 + r, 2), '');
          text(g, cx, Q.svg.viewBox.baseVal.height - 4 || 92, T('Je kleiner h, desto näher an 1', 'The smaller h, the closer to 1'), 'fig-dim', 'middle');
          Q.svg.setAttribute('aria-label', T(`Zahlengerade mit zwei Richtungen. Von links gemessen ist die Steigung ${num(1 - r, 2)}, von rechts ${num(1 + r, 2)}. Beide nähern sich 1.`, `Number line with two directions. Measured from the left the slope is ${num(1 - r, 2)}, from the right ${num(1 + r, 2)}. Both approach 1.`));
        }
      };
    });
  }

  /* ---------- 4b. Ein winziges F: was komplex differenzierbar erlaubt ---------- */

  function tinyF(div) {
    return mount(div, (root) => {
      const P = panel(html('div', 'fig-panels', root), T('Was wird aus einem winzigen F?', 'What becomes of a tiny F?'), T('Stark vergrößert gezeichnet', 'Drawn greatly enlarged'));
      // Umriss eines F um den Nullpunkt, y nach oben
      const F = [[-0.6, -1], [-0.6, 1], [0.6, 1], [0.6, 0.6], [-0.2, 0.6], [-0.2, 0.2], [0.35, 0.2], [0.35, -0.2], [-0.2, -0.2], [-0.2, -1]];
      const c = Math.cos(Math.PI / 6), n = Math.sin(Math.PI / 6), q = 1.35;
      const cells = [
        { t: T('Vorher', 'Before'), u: T('das gezeichnete F', 'the F you drew'), f: (x, y) => [x, y], col: V.head },
        { t: T('Erlaubt ✓', 'Allowed ✓'), u: T('gedreht und vergrößert', 'turned and enlarged'), f: (x, y) => [q * (c * x - n * y), q * (n * x + c * y)], col: V.key },
        { t: T('Verboten ✗', 'Forbidden ✗'), u: T('gestaucht', 'squashed'), f: (x, y) => [x, 0.45 * y], col: V.grey },
        { t: T('Verboten ✗', 'Forbidden ✗'), u: T('gespiegelt', 'mirrored'), f: (x, y) => [-x, y], col: V.grey }
      ];
      return () => {
        const { w, g } = reset(P, (b) => (b < 600 ? 400 : 210));
        const cols = w < 600 ? 2 : 4, cw = w / cols, ch = 200;
        cells.forEach((C, k) => {
          const cx = (k % cols + 0.5) * cw, top = Math.floor(k / cols) * ch, cy = top + 122, u = 42;
          text(g, cx, top + 18, C.t, 'fig-strong', 'middle');
          text(g, cx, top + 36, C.u, 'fig-dim', 'middle');
          const pts = F.map(([x, y]) => { const p = C.f(x, y); return [cx + u * p[0], cy - u * p[1]]; });
          svg('path', { d: toPath(pts) + 'Z', fill: C.col }, g);
        });
        P.svg.setAttribute('aria-label', T('Vier Bilder eines F. Vorher aufrecht. Erlaubt: gedreht und vergrößert. Verboten: gestaucht. Verboten: gespiegelt.', 'Four pictures of an F. Before: upright. Allowed: turned and enlarged. Forbidden: squashed. Forbidden: mirrored.'));
      };
    });
  }

  /* ---------- 5. Kreis für Kreis um den Pol ---------- */

  // Jeder Mittelpunkt liegt im vorigen Kreis, jeder Kreis reicht genau bis zum Pol
  const CENTRES = [[2, 0], [2, 0.9], [1.2, 1.9], [0.55, 2.1], [-1, 1.2]];
  const STEPS = [
    T('Rechts der Linie liefert die Summe alle Werte. Um den Punkt 2 legen wir einen Kreis. Er reicht genau bis zum Pol bei 1.', 'To the right of the line the sum gives all the values. We draw a circle around the point 2. It reaches exactly to the pole at 1.'),
    T('Der neue Mittelpunkt liegt im ersten Kreis. Dort sind alle Werte bekannt. Sie legen den zweiten Kreis eindeutig fest, und der ragt schon über die Linie hinaus.', 'The new centre lies inside the first circle. All values are known there. They fix the second circle completely, and it already reaches past the line.'),
    T('Wieder liegt der Mittelpunkt im vorigen Kreis. Wieder gibt es für das neue Stück nur eine Möglichkeit.', 'Again the centre lies inside the previous circle. Again there is only one possibility for the new piece.'),
    T('Der Weg führt oben um den Pol herum. Jedes Stück legt das nächste eindeutig fest.', 'The path leads over the top of the pole. Each piece completely fixes the next.'),
    T('Links angekommen. Hier hat die Summe keinen Wert. Trotzdem liegt jeder Wert fest, zum Beispiel ζ(0) = −½ und ζ(−1) = −¹⁄₁₂. Das sind Werte der Fortsetzung, nicht der Summe.', 'We have arrived on the left. The sum has no value here. Still, every value is fixed, for example ζ(0) = −½ and ζ(−1) = −¹⁄₁₂. These are values of the continuation, not of the sum.')
  ];

  function discs(div) {
    return mount(div, (root, redraw) => {
      const LAST = CENTRES.length - 1;
      let step = 0;
      const go = (k) => { step = clamp(k, 0, LAST); redraw(); };
      const row = html('div', 'fig-buttons', html('div', 'fig-controls', root));
      const back = button(row, T('Zurück', 'Back'), () => go(step - 1));
      const next = button(row, T('Weiter', 'Next'), () => go(step + 1));
      const again = button(row, T('Von vorn', 'Start over'), () => go(0));
      const P = panel(html('div', 'fig-panels', root), T('Die komplexe Ebene rund um den Pol', 'The complex plane around the pole'), T('Graue Fläche: Hier hat die Summe einen Wert', 'Grey area: the sum has a value here'));
      const formula = html('p', 'fig-formula', root);
      const note = html('p', 'fig-text', root);
      formula.setAttribute('aria-live', 'polite');
      note.setAttribute('aria-live', 'polite');

      return () => {
        // aria-disabled statt disabled, damit der Tastaturfokus nicht verloren geht
        back.setAttribute('aria-disabled', String(step === 0));
        again.setAttribute('aria-disabled', String(step === 0));
        next.setAttribute('aria-disabled', String(step === LAST));

        const { w, h, g } = reset(P, (b) => clamp(b * 0.86, 280, 470));
        const u = Math.min(w / 7.4, (h - 16) / 6.5);
        const X = (v) => w / 2 + (v + 0.15) * u, Y = (v) => h - 8 - (v + 1.95) * u;
        const lab = labeler(w, h);
        svg('rect', { x: X(1), y: 0, width: w - X(1), height: h, fill: V.band }, g);
        const rad = (c) => Math.hypot(c[0] - 1, c[1]);
        const circle = (c, fill, stroke, sw, op) => svg('circle', { cx: X(c[0]), cy: Y(c[1]), r: rad(c) * u, fill, 'fill-opacity': op, stroke, 'stroke-width': sw }, g);

        CENTRES.forEach((c, k) => { if (k > step) circle(c, 'none', V.hair, 1, 1); });
        CENTRES.forEach((c, k) => { if (k < step) circle(c, V.grey, V.pale, 1, 0.13); });
        circle(CENTRES[step], V.key, V.key, 2, 0.14).setAttribute('class', 'fig-fade');

        line(g, 0, Y(0), w, Y(0), V.pale);
        line(g, X(0), 0, X(0), h, V.pale);
        line(g, X(1), 0, X(1), h, V.grey);
        for (let v = Math.ceil((8 - X(0)) / u); X(v) < w - 8; v++) {
          if (!v || v === 1) continue;
          line(g, X(v), Y(0) - 3, X(v), Y(0) + 3, V.grey);
          lab.add(text(g, X(v), Y(0) + 18, num(v, 0), 'fig-dim', 'middle'));
        }
        lab.add(text(g, X(0) - 5, Y(0) + 18, '0', 'fig-dim', 'end'));
        for (let v = 1; v <= 3; v++) {
          line(g, X(0) - 3, Y(v), X(0) + 3, Y(v), V.grey);
        }

        // Weg der Mittelpunkte und Radius zum Pol
        const S = CENTRES.map((c) => [X(c[0]), Y(c[1])]);
        path(g, toPath(S.slice(0, step + 1)), V.grey, 1.5);
        line(g, S[step][0], S[step][1], X(1), Y(0), V.key, 1.5);
        S.forEach((q, k) => { if (k <= step) { dot(g, q[0], q[1], k === step ? 5 : 3.5, k === step ? V.key : V.grey, V.bg); lab.block(q[0] - 5, q[1] - 5, 10, 10); } });
        // Pol: offener Ring, denn hier gibt es keinen Wert
        dot(g, X(1), Y(0), 5, V.bg, V.head).setAttribute('stroke-width', 2);
        lab.block(X(1) - 6, Y(0) - 6, 12, 12);
        lab.place(g, T('Pol bei 1', 'pole at 1'), 'fig-strong', [[X(1) + 6, Y(0) + 36]]);

        if (step === LAST) {
          [[0, 'ζ(0) = −½', X(0) - 4, 'start', 56], [-1, 'ζ(−1) = −¹⁄₁₂', X(-1) + 12, 'end', 38]].forEach(([v, str, x, anchor, dy]) => {
            line(g, X(v), Y(0), X(v), Y(0) + dy - 12, V.pale);
            dot(g, X(v), Y(0), 5, V.head, V.bg);
            lab.place(g, str, 'fig-strong', [[x, Y(0) + dy, anchor]]);
          });
        }
        S.forEach((q, k) => { if (k === step) lab.place(g, T('Kreis ', 'circle ') + (k + 1), 'fig-key', around(q[0], q[1], 7), true); });

        const c = CENTRES[step];
        formula.textContent = T(`Kreis ${step + 1} von ${LAST + 1}: Mittelpunkt `, `Circle ${step + 1} of ${LAST + 1}: centre `) + `${c[1] ? short(c[0]) + ' + ' + short(c[1]) + 'i' : short(c[0])}, ` + T('Radius ', 'radius ') + num(rad(c), 2);
        note.textContent = STEPS[step];
        P.svg.setAttribute('aria-label', T(`Komplexe Ebene mit Pol bei 1. Zu sehen ist Kreis ${step + 1} von ${LAST + 1}, er reicht bis zum Pol.`, `Complex plane with a pole at 1. Shown is circle ${step + 1} of ${LAST + 1}; it reaches to the pole.`));
      };
    });
  }

  /* ---------- 5b. Ein Fleck legt die ganze Ebene fest ---------- */

  function patch(div) {
    return mount(div, (root) => {
      const P = panel(html('div', 'fig-panels', root), T('Ein kleiner Fleck legt alles fest', 'A small patch fixes everything'), T('Die Ebene der Eingaben s', 'The plane of inputs s'));
      return () => {
        const { w, h, g } = reset(P, (b) => clamp(b * 0.55, 270, 400));
        const u = Math.min(w / 9, h / 5.4), cy = h / 2;
        const X = (v) => w / 2 + (v - 0.6) * u;
        svg('rect', { x: 0, y: 0, width: w, height: h, fill: V.key, 'fill-opacity': 0.1 }, g);
        line(g, 0, cy, w, cy, V.pale);
        line(g, X(0), 0, X(0), h, V.pale);
        const px = X(2.6), r = u;
        // Pfeile vom Fleck in alle Richtungen, die Achse nach links bleibt wegen s = 1 frei
        [0, 45, 90, 135, 225, 270, 315].forEach((d) => {
          const c = Math.cos(d * TAU / 360), n = -Math.sin(d * TAU / 360), far = d === 135 || d === 225 ? 2.5 : 1.7;
          arrow(g, px + (r + 6) * c, cy + (r + 6) * n, px + far * u * c, cy + far * u * n, V.key, 2);
        });
        svg('circle', { cx: px, cy, r, fill: V.key }, g);
        const inside = (y, str) => { const t = text(g, px, y, str, '', 'middle'); t.style.fill = V.bg; t.style.stroke = 'none'; t.style.fontWeight = 600; };
        inside(cy - 3, T('bekannt', 'known'));
        dot(g, X(1), cy, 5, V.bg, V.head).setAttribute('stroke-width', 2);
        text(g, X(1) - 8, cy + 22, 's = 1', 'fig-strong', 'end');
        text(g, X(-0.35), cy - 1.75 * u, T('nur eine', 'only one'), 'fig-strong', 'end');
        text(g, X(-0.35), cy - 1.75 * u + 18, T('Fortsetzung', 'continuation'), 'fig-strong', 'end');
        P.svg.setAttribute('aria-label', T('Die komplexe Ebene. Auf einem kleinen runden Fleck ist die Funktion bekannt. Pfeile zeigen in alle Richtungen: Überall sonst gibt es nur eine mögliche Fortsetzung. Bei s = 1 ist ein Loch.', 'The complex plane. The function is known on a small round patch. Arrows point in all directions: everywhere else there is only one possible continuation. There is a hole at s = 1.'));
      };
    });
  }

  /* ---------- 6. Kritische Linie ---------- */

  const ZEROS = [14.134725, 21.02204, 25.010858, 30.424876, 32.935062];

  function criticalLine(div) {
    return mount(div, (root) => {
      const T_MAX = 35;
      const abs = (v) => { const z = zeta(0.5, v); return Math.hypot(z[0], z[1]); };
      const P = panel(html('div', 'fig-panels', root), T('Schnitt durch das Gebirge entlang der grünen Linie', 'Cut through the landscape along the green line'), T('Nach rechts: der Imaginärteil t. Nach oben: der Betrag von ζ(½ + t · i)', 'To the right: the imaginary part t. Upwards: the absolute value of ζ(½ + t · i)'));
      html('p', 'fig-text', root, T(`Wo die Kurve den Boden berührt, liegt eine Nullstelle: Dort sind der Realteil und der Imaginärteil von ζ(½\u00a0+\u00a0t\u00a0·\u00a0i) beide null. Bis t\u00a0=\u00a0${T_MAX} sind es fünf. Die erste liegt bei s\u00a0≈\u00a0½\u00a0+\u00a014,13\u00a0·\u00a0i.`,
        `Where the curve touches the ground there is a zero: there the real part and the imaginary part of ζ(½\u00a0+\u00a0t\u00a0·\u00a0i) are both zero. Up to t\u00a0=\u00a0${T_MAX} there are five. The first is at s\u00a0≈\u00a0½\u00a0+\u00a014.13\u00a0·\u00a0i.`));

      const ts = [];
      for (let k = 0; k <= T_MAX * 20; k++) ts.push(k / 20);
      const curve = ts.concat(ZEROS).sort((a, b) => a - b).map((v) => [v, abs(v)]);
      const top = Math.ceil(Math.max(...curve.map((q) => q[1])) * 2) / 2;

      return () => {
        const { w, h, g } = reset(P, (b) => clamp(b * 0.5, 270, 340));
        const x0 = 24, x1 = w - 14, y0 = h - 64, y1 = 12;
        const X = (v) => x0 + v / T_MAX * (x1 - x0), Y = (v) => y0 - v / top * (y0 - y1);
        for (let v = 0; v <= top; v++) {
          line(g, x0, Y(v), x1, Y(v), v ? V.hair : V.pale);
          text(g, x0 - 7, Y(v) + 4, String(v), 'fig-dim', 'end');
        }
        for (let v = 0; v <= T_MAX; v += 10) text(g, X(v), y0 + 18, v ? String(v) : 't = 0', 'fig-dim', v ? 'middle' : 'start');
        path(g, toPath(curve.map((q) => [X(q[0]), Y(q[1])])), V.key, 2);
        const tight = X(ZEROS[4]) - X(ZEROS[3]) < 48;
        ZEROS.forEach((z, k) => {
          const y = y0 + (tight && k % 2 ? 56 : 38);
          line(g, X(z), y0, X(z), y - 13, V.pale);
          dot(g, X(z), y0, 4.5, V.key, V.bg);
          text(g, X(z), y, num(z, tight ? 1 : 2), 'fig-key', 'middle');
        });

        P.svg.setAttribute('aria-label', T(`Kurve des Betrags von Zeta auf der kritischen Linie für t von 0 bis ${T_MAX}. Sie berührt fünfmal die Null: bei `, `Curve of the absolute value of zeta on the critical line for t from 0 to ${T_MAX}. It touches zero five times: at `) + ZEROS.map((z) => num(z, 2)).join('; ') + '.');
      };
    });
  }

  /* ---------- 7. Primzahltreppe und Nullstellen ---------- */

  // Riemanns Formel für die Anzahl der Primzahlen bis x, x = 2 bis 50 in Schritten von 0,2,
  // vorab berechnet mit 0, 10 und 40 Nullstellen(paaren)
  const RIEMANN = [
    [T('Ohne Nullstellen', 'Without zeros'), T('Nur die Grundkurve, sie trifft nur ungefähr', 'Just the base curve, only roughly right'), [0.53,0.79,1.0,1.19,1.34,1.49,1.62,1.74,1.86,1.97,2.07,2.17,2.27,2.37,2.46,2.55,2.64,2.72,2.81,2.89,2.97,3.05,3.13,3.21,3.29,3.36,3.44,3.51,3.59,3.66,3.73,3.81,3.88,3.95,4.02,4.09,4.16,4.23,4.29,4.36,4.43,4.5,4.56,4.63,4.69,4.76,4.83,4.89,4.95,5.02,5.08,5.14,5.21,5.27,5.33,5.4,5.46,5.52,5.58,5.64,5.7,5.76,5.83,5.89,5.95,6.01,6.07,6.13,6.19,6.25,6.3,6.36,6.42,6.48,6.54,6.6,6.66,6.71,6.77,6.83,6.88,6.94,7.0,7.06,7.11,7.17,7.23,7.28,7.34,7.39,7.45,7.51,7.56,7.62,7.67,7.73,7.78,7.84,7.89,7.95,8.0,8.06,8.11,8.17,8.22,8.28,8.33,8.38,8.44,8.49,8.54,8.6,8.65,8.71,8.76,8.81,8.87,8.92,8.97,9.02,9.08,9.13,9.18,9.23,9.29,9.34,9.39,9.44,9.49,9.55,9.6,9.65,9.7,9.75,9.8,9.86,9.91,9.96,10.01,10.06,10.11,10.16,10.21,10.27,10.32,10.37,10.42,10.47,10.52,10.57,10.62,10.67,10.72,10.77,10.82,10.87,10.92,10.97,11.02,11.07,11.12,11.17,11.22,11.27,11.32,11.37,11.42,11.47,11.52,11.56,11.61,11.66,11.71,11.76,11.81,11.86,11.91,11.96,12.01,12.05,12.1,12.15,12.2,12.25,12.3,12.35,12.39,12.44,12.49,12.54,12.59,12.63,12.68,12.73,12.78,12.83,12.87,12.92,12.97,13.02,13.06,13.11,13.16,13.21,13.26,13.3,13.35,13.4,13.44,13.49,13.54,13.59,13.63,13.68,13.73,13.77,13.82,13.87,13.91,13.96,14.01,14.05,14.1,14.15,14.2,14.24,14.29,14.33,14.38,14.43,14.47,14.52,14.57,14.61,14.66,14.71,14.75,14.8,14.84,14.89,14.94]],
    [T('Mit den ersten 10 Nullstellen', 'With the first 10 zeros'), T('Die Wellen beginnen, die Stufen nachzuzeichnen', 'The waves begin to trace the steps'), [0.35,0.94,1.18,1.02,0.85,1.47,1.98,1.98,2.09,1.99,2.07,2.09,2.03,1.91,2.04,2.54,2.97,3.01,2.85,2.81,2.94,3.02,2.94,2.89,3.09,3.52,3.89,4.04,4.04,4.05,4.12,4.2,4.18,4.08,4.0,3.99,4.05,4.11,4.11,4.05,3.95,3.88,3.9,4.01,4.24,4.52,4.79,5.0,5.08,5.05,4.95,4.85,4.83,4.92,5.14,5.42,5.7,5.91,6.03,6.05,6.01,5.96,5.92,5.92,5.94,5.97,5.99,5.98,5.95,5.92,5.91,5.95,6.04,6.19,6.37,6.57,6.74,6.87,6.95,6.98,6.99,6.99,7.01,7.07,7.18,7.34,7.52,7.72,7.9,8.04,8.13,8.17,8.16,8.11,8.04,7.97,7.92,7.89,7.91,7.96,8.05,8.15,8.27,8.39,8.51,8.61,8.69,8.76,8.81,8.85,8.89,8.92,8.96,8.99,9.02,9.05,9.07,9.08,9.09,9.08,9.06,9.04,9.01,8.99,8.97,8.96,8.96,8.97,9.0,9.04,9.1,9.16,9.24,9.32,9.4,9.49,9.57,9.66,9.75,9.84,9.93,10.03,10.13,10.24,10.35,10.47,10.59,10.72,10.83,10.94,11.04,11.13,11.2,11.24,11.27,11.28,11.27,11.24,11.2,11.15,11.1,11.05,11.0,10.97,10.95,10.94,10.95,10.98,11.03,11.09,11.17,11.25,11.35,11.44,11.53,11.62,11.7,11.77,11.82,11.87,11.9,11.93,11.95,11.95,11.96,11.97,11.97,11.99,12.01,12.04,12.08,12.14,12.2,12.28,12.38,12.48,12.59,12.71,12.83,12.95,13.07,13.19,13.3,13.4,13.5,13.58,13.66,13.72,13.78,13.82,13.86,13.89,13.92,13.94,13.96,13.98,14.01,14.03,14.06,14.09,14.13,14.17,14.22,14.27,14.33,14.38,14.44,14.51,14.57,14.63,14.68,14.74,14.79,14.84,14.88,14.92,14.96,14.99,15.02,15.04,15.06]],
    [T('Mit den ersten 40 Nullstellen', 'With the first 40 zeros'), T('Fast schon die Treppe', 'Almost the staircase already'), [0.36,0.84,1.26,1.14,0.84,1.32,1.96,2.01,2.04,2.12,2.1,2.06,2.14,2.07,2.09,2.49,2.91,2.92,2.82,2.78,2.86,2.85,2.89,3.0,2.87,3.49,4.12,4.01,4.12,3.99,4.12,4.18,4.13,4.15,4.02,4.14,4.21,4.08,4.05,4.11,4.1,4.06,4.09,4.03,4.04,4.56,5.08,5.04,4.92,5.0,4.97,4.93,4.99,4.89,4.88,5.38,5.92,5.97,5.84,5.89,5.94,5.85,5.83,5.92,5.91,5.85,5.89,5.93,5.84,5.76,5.87,6.01,5.94,5.78,5.92,6.41,6.87,7.01,6.93,6.91,7.0,7.03,6.93,6.88,7.09,7.51,7.9,8.09,8.08,8.02,8.0,8.03,8.05,8.05,8.04,8.04,8.05,8.07,8.09,8.1,8.07,8.02,7.98,8.01,8.19,8.5,8.84,9.09,9.18,9.13,9.03,8.94,8.93,8.98,9.04,9.08,9.1,9.1,9.09,9.07,9.01,8.94,8.87,8.86,8.92,9.04,9.16,9.24,9.24,9.17,9.06,8.97,8.97,9.07,9.26,9.52,9.77,9.97,10.08,10.1,10.06,10.01,9.99,10.07,10.24,10.49,10.76,10.98,11.12,11.16,11.13,11.08,11.03,11.04,11.08,11.14,11.19,11.2,11.16,11.09,11.02,10.99,11.0,11.05,11.12,11.16,11.16,11.11,11.03,10.95,10.91,10.94,11.05,11.23,11.44,11.66,11.84,11.97,12.05,12.09,12.1,12.1,12.11,12.11,12.11,12.09,12.06,12.01,11.96,11.93,11.94,11.99,12.1,12.26,12.43,12.61,12.77,12.89,12.98,13.03,13.07,13.11,13.17,13.25,13.36,13.5,13.64,13.79,13.91,14.01,14.08,14.11,14.1,14.08,14.04,13.99,13.95,13.91,13.9,13.92,13.96,14.03,14.13,14.25,14.39,14.53,14.66,14.77,14.86,14.92,14.96,14.97,14.96,14.95,14.95,14.96,14.98,15.01,15.05,15.09,15.12]]
  ];
  const PRIMES = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47];

  // Beitrag der ersten drei Nullstellen zur Treppe, x = 2 bis 50 in Schritten von 0,2, vorab berechnet
  const WAVES = [[0.016,0.16,-0.005,-0.191,-0.169,0.021,0.207,0.259,0.161,-0.017,-0.182,-0.267,-0.254,-0.164,-0.04,0.075,0.15,0.174,0.149,0.092,0.024,-0.037,-0.076,-0.086,-0.065,-0.02,0.041,0.106,0.165,0.209,0.233,0.232,0.207,0.161,0.098,0.024,-0.054,-0.131,-0.201,-0.26,-0.304,-0.331,-0.341,-0.335,-0.314,-0.28,-0.237,-0.188,-0.135,-0.083,-0.033,0.012,0.051,0.081,0.103,0.117,0.121,0.118,0.108,0.092,0.072,0.049,0.025,0.001,-0.021,-0.041,-0.057,-0.068,-0.075,-0.076,-0.071,-0.061,-0.046,-0.026,-0.002,0.026,0.057,0.09,0.124,0.159,0.193,0.226,0.257,0.285,0.311,0.332,0.349,0.362,0.37,0.374,0.372,0.366,0.355,0.34,0.321,0.299,0.273,0.244,0.213,0.179,0.145,0.109,0.073,0.038,0.002,-0.032,-0.066,-0.097,-0.127,-0.154,-0.179,-0.201,-0.22,-0.236,-0.25,-0.26,-0.267,-0.271,-0.273,-0.271,-0.267,-0.26,-0.251,-0.24,-0.227,-0.212,-0.196,-0.179,-0.161,-0.142,-0.123,-0.103,-0.084,-0.064,-0.045,-0.027,-0.01,0.007,0.022,0.036,0.048,0.06,0.069,0.077,0.083,0.088,0.091,0.092,0.092,0.089,0.086,0.08,0.074,0.065,0.056,0.045,0.034,0.021,0.007,-0.007,-0.022,-0.038,-0.053,-0.07,-0.086,-0.102,-0.118,-0.134,-0.15,-0.165,-0.18,-0.194,-0.207,-0.219,-0.231,-0.241,-0.251,-0.26,-0.267,-0.273,-0.278,-0.282,-0.285,-0.286,-0.286,-0.285,-0.283,-0.28,-0.275,-0.269,-0.262,-0.254,-0.245,-0.235,-0.224,-0.213,-0.2,-0.187,-0.173,-0.158,-0.143,-0.127,-0.111,-0.094,-0.078,-0.061,-0.044,-0.026,-0.009,0.008,0.025,0.041,0.058,0.074,0.09,0.105,0.12,0.134,0.147,0.16,0.173,0.184,0.195,0.205,0.215,0.223,0.231,0.237,0.243,0.248,0.252,0.255,0.257,0.259,0.259,0.259,0.257,0.255,0.252,0.248,0.243],[-0.139,0.189,0.08,-0.204,-0.126,0.093,0.109,-0.011,-0.043,0.061,0.164,0.14,-0.006,-0.171,-0.254,-0.222,-0.115,-0.002,0.062,0.064,0.026,-0.015,-0.025,0.01,0.08,0.163,0.231,0.263,0.249,0.191,0.105,0.01,-0.076,-0.138,-0.168,-0.166,-0.139,-0.096,-0.05,-0.011,0.014,0.019,0.006,-0.022,-0.06,-0.101,-0.138,-0.165,-0.177,-0.174,-0.155,-0.122,-0.079,-0.031,0.017,0.061,0.096,0.12,0.131,0.128,0.113,0.086,0.052,0.012,-0.029,-0.068,-0.103,-0.131,-0.15,-0.159,-0.157,-0.146,-0.126,-0.098,-0.065,-0.028,0.01,0.048,0.083,0.114,0.139,0.158,0.17,0.175,0.173,0.165,0.151,0.133,0.112,0.09,0.066,0.044,0.023,0.005,-0.009,-0.019,-0.024,-0.024,-0.019,-0.009,0.004,0.022,0.042,0.064,0.088,0.112,0.135,0.157,0.177,0.194,0.208,0.218,0.224,0.225,0.222,0.214,0.202,0.186,0.166,0.143,0.117,0.089,0.059,0.029,-0.002,-0.032,-0.062,-0.09,-0.116,-0.14,-0.161,-0.178,-0.193,-0.204,-0.211,-0.215,-0.215,-0.212,-0.206,-0.196,-0.184,-0.17,-0.154,-0.136,-0.116,-0.096,-0.075,-0.055,-0.034,-0.015,0.004,0.021,0.037,0.051,0.064,0.074,0.082,0.087,0.091,0.092,0.091,0.087,0.082,0.075,0.066,0.056,0.045,0.032,0.019,0.005,-0.009,-0.023,-0.038,-0.051,-0.064,-0.077,-0.088,-0.098,-0.107,-0.115,-0.12,-0.125,-0.127,-0.128,-0.127,-0.125,-0.12,-0.114,-0.107,-0.098,-0.087,-0.076,-0.063,-0.049,-0.034,-0.019,-0.003,0.014,0.03,0.047,0.063,0.079,0.095,0.11,0.124,0.137,0.149,0.161,0.171,0.179,0.186,0.192,0.196,0.199,0.2,0.199,0.197,0.193,0.188,0.181,0.173,0.164,0.153,0.141,0.128,0.113,0.098,0.082,0.065,0.048,0.03,0.012,-0.006,-0.025,-0.044,-0.062,-0.08,-0.098,-0.116,-0.133,-0.149],[0.201,-0.154,-0.082,0.12,-0.008,0.001,0.147,0.075,-0.151,-0.231,-0.108,0.031,0.052,-0.0,-0.007,0.075,0.187,0.237,0.183,0.057,-0.071,-0.141,-0.136,-0.081,-0.022,0.005,-0.013,-0.063,-0.119,-0.151,-0.146,-0.102,-0.034,0.035,0.086,0.104,0.088,0.043,-0.015,-0.072,-0.113,-0.129,-0.116,-0.08,-0.027,0.031,0.084,0.123,0.144,0.144,0.128,0.1,0.066,0.034,0.01,-0.002,0.0,0.016,0.042,0.076,0.112,0.144,0.17,0.184,0.185,0.172,0.146,0.11,0.065,0.016,-0.032,-0.078,-0.117,-0.146,-0.165,-0.172,-0.168,-0.154,-0.132,-0.103,-0.072,-0.04,-0.009,0.017,0.038,0.053,0.06,0.06,0.053,0.041,0.023,0.003,-0.018,-0.039,-0.059,-0.075,-0.087,-0.093,-0.094,-0.089,-0.079,-0.063,-0.043,-0.02,0.005,0.032,0.058,0.082,0.104,0.122,0.136,0.145,0.148,0.146,0.138,0.125,0.106,0.084,0.058,0.029,-0.001,-0.032,-0.063,-0.093,-0.121,-0.147,-0.169,-0.188,-0.203,-0.213,-0.218,-0.22,-0.217,-0.21,-0.2,-0.187,-0.171,-0.153,-0.134,-0.114,-0.094,-0.075,-0.056,-0.039,-0.025,-0.012,-0.002,0.005,0.009,0.011,0.009,0.005,-0.002,-0.011,-0.022,-0.035,-0.049,-0.063,-0.078,-0.093,-0.108,-0.122,-0.134,-0.145,-0.155,-0.162,-0.167,-0.17,-0.17,-0.168,-0.163,-0.156,-0.146,-0.134,-0.12,-0.105,-0.088,-0.069,-0.05,-0.03,-0.009,0.011,0.032,0.051,0.07,0.088,0.105,0.12,0.133,0.144,0.153,0.16,0.165,0.168,0.168,0.167,0.163,0.157,0.149,0.14,0.129,0.117,0.103,0.089,0.074,0.058,0.042,0.026,0.01,-0.006,-0.021,-0.035,-0.049,-0.061,-0.072,-0.081,-0.09,-0.096,-0.101,-0.104,-0.105,-0.105,-0.103,-0.099,-0.094,-0.087,-0.078,-0.068,-0.057,-0.045,-0.031,-0.017,-0.002,0.013,0.029,0.045,0.062,0.078,0.094,0.11,0.125]];

  function primeWaves(div) {
    return mount(div, (root) => {
      const P = panel(html('div', 'fig-panels', root), T('Die Wellen der ersten drei Nullstellen', 'The waves of the first three zeros'), T('Stark überhöht gezeichnet, in Wirklichkeit sind sie höchstens etwa 0,4 hoch', 'Height greatly exaggerated; in reality they are at most about 0.4 high'));
      return () => {
        const { w, h, g } = reset(P, () => 300);
        const x0 = 24, x1 = w - 8, row = (h - 24) / 3;
        const X = (v) => x0 + v / 50 * (x1 - x0);
        WAVES.forEach((a, k) => {
          const y = row * (k + 0.5) + 10, u = (row / 2 - 14) / 0.4;
          line(g, x0, y, x1, y, V.pale);
          text(g, x0 - 7, y + 4, '0', 'fig-dim', 'end');
          path(g, toPath(a.map((v, i) => [X(2 + i * 0.2), y - v * u])), V.key, 2);
          text(g, x0, y - row / 2 + 12, T(`${k + 1}. Nullstelle, bei t = `, `Zero ${k + 1}, at t = `) + num(ZEROS[k], 2), 'fig-dim');
        });
        for (let v = 10; v <= 50; v += 10) text(g, X(v), h - 4, String(v), 'fig-dim', v === 50 ? 'end' : 'middle');
        P.svg.setAttribute('aria-label', T('Drei Wellenlinien, je eine für die ersten drei Nullstellen. Sie schwingen um null und werden nach rechts hin langsamer.', 'Three wavy lines, one for each of the first three zeros. They swing around zero and slow down towards the right.'));
      };
    });
  }

  function primeStairs(div) {
    return mount(div, (root) => {
      const box = html('div', 'fig-panels', root);
      const Ps = RIEMANN.map((r) => panel(box, r[0], r[1]));
      return () => Ps.forEach((P, k) => {
        const { w, h, g } = reset(P, (b) => clamp(b * 0.3, 190, 250));
        const x0 = 24, x1 = w - 8, y0 = h - 24, y1 = 8;
        const X = (v) => x0 + v / 50 * (x1 - x0), Y = (v) => y0 - v / 16 * (y0 - y1);
        for (let v = 0; v <= 15; v += 5) {
          line(g, x0, Y(v), x1, Y(v), v ? V.hair : V.pale);
          text(g, x0 - 7, Y(v) + 4, String(v), 'fig-dim', 'end');
        }
        for (let v = 10; v <= 50; v += 10) text(g, X(v), y0 + 18, String(v), 'fig-dim', v === 50 ? 'end' : 'middle');
        const st = [[0, 0]];
        PRIMES.forEach((p, n) => st.push([p, n], [p, n + 1]));
        st.push([50, 15]);
        path(g, toPath(st.map((q) => [X(q[0]), Y(q[1])])), V.grey, 2);
        path(g, toPath(RIEMANN[k][2].map((v, i) => [X(2 + i * 0.2), Y(v)])), V.key, 2);
        P.svg.setAttribute('aria-label', `${RIEMANN[k][0]}: ` + T('graue Treppe mit der Anzahl der Primzahlen bis 50, dazu Riemanns Näherung in Grün.', 'grey staircase counting the primes up to 50, with Riemann\'s approximation in green.') + ` ${RIEMANN[k][1]}.`);
      });
    });
  }

  window.Figures = { sumComplex, sum2, plane, terms, real, spiral, realContinuation, directions, tinyF, discs, patch, criticalLine, primeWaves, primeStairs };
  // Nur für Prüfungen: die gezeichneten Formeln
  window.Figures._math = { base, bump, variant, count: EXTRAS.length, slope, MAPS, Z0, CENTRES, ZEROS };
})();
