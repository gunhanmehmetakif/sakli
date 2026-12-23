// The 3D sheet on the review desk. One world unit is one CSS pixel at z = 0, so it lines up with the page.
window.Sahne = (() => {
const { $, clamp, reduced } = App;
const lerp = (a, b, k) => a + (b - a) * k, outC = k => 1 - Math.pow(1 - k, 3);
const ioC = k => k < .5 ? 4*k*k*k : 1 - Math.pow(-2*k + 2, 3) / 2, seg = (t, a, b) => clamp((t - a) / (b - a));
const PETROL = "#0c4a48";
let G = null, raf = 0, run = null;

function init() {
  if (G || !window.THREE) return !!G;
  try {
    const T = THREE, r = new T.WebGLRenderer({ canvas: $("gl"), alpha: true, antialias: true });
    r.setPixelRatio(Math.min(devicePixelRatio, 2));
    r.shadowMap.enabled = true; r.shadowMap.type = T.VSMShadowMap;
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, 50, 6000);
    const amb = new T.AmbientLight(0xffffff, 1.62), key = new T.DirectionalLight(0xffffff, 1.68);
    key.position.set(-300, 440, 1150); key.castShadow = true;
    key.shadow.mapSize.set(512, 512); key.shadow.radius = 13; key.shadow.blurSamples = 25; key.shadow.bias = -.0005;
    Object.assign(key.shadow.camera, { left: -900, right: 900, top: 900, bottom: -900, near: 10, far: 3000 });
    const table = new T.Mesh(new T.PlaneGeometry(6000, 6000), new T.ShadowMaterial({ color: 0x0b211f, opacity: .2, depthWrite: false }));
    table.receiveShadow = true; table.renderOrder = -1;
    scene.add(amb, key, key.target, table);
    G = { T, r, scene, cam, amb, key, sheet: null };
    $("gl").addEventListener("webglcontextlost", () => { G = null; $("gl").style.display = "none"; if (run) finish(); });
    size(document.documentElement.clientWidth, innerHeight);
  } catch (e) { G = null; }
  return !!G;
}
function size(w, h) {
  G.W = w; G.H = h; G.r.setSize(w, h); G.cam.aspect = w / h;
  G.cam.position.set(0, 0, h / 2 / Math.tan(Math.PI / 12)); G.cam.updateProjectionMatrix();
}
const wave = (x, y, w, h) => { const u = x / w, v = y / h, c = Math.max(0, u - v - .5); return (Math.sin(u * 4 + v * 1.3 + .5) + 1) * 13 + c * c * 300 + Math.pow(Math.max(0, -u + v - .62), 2) * 200; };
const texture = c => { const t = new G.T.CanvasTexture(c); t.colorSpace = G.T.SRGBColorSpace; t.anisotropy = G.r.capabilities.getMaxAnisotropy(); return t; };
function board(w, h, k) { const c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); const x = c.getContext("2d"); x.scale(k, k); return [c, x]; }
function word(x, s, rc, cs, ox, oy) {
  x.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; x.fillStyle = cs.color;
  const m = x.measureText(s), a = m.fontBoundingBoxAscent, d = m.fontBoundingBoxDescent;
  x.fillText(s, rc.left - ox, rc.top - oy + (rc.height - a - d) / 2 + a);
}
// Draw the first page exactly where the browser laid its words out. A line may also break after a hyphen.
function drawPaper(paper, box, w, h, k) {
  const page = paper.querySelector(".sheet");
  if (page) { // a PDF: its own picture is the paper
    const [c, x] = board(w, h, k); x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); x.imageSmoothingQuality = "high"; x.drawImage(page.querySelector("img"), 0, 0, w, h);
    return { c, bands: [...page.querySelectorAll(".pbox:not(.open)")].slice(0, 120).map(tk => ({ tk, b: tk.getBoundingClientRect() })) };
  }
  const [c, x] = board(w, h, k), rg = document.createRange(), bands = [];
  x.fillStyle = "#fff"; x.fillRect(0, 0, w, h);
  const limit = box.top + h - 30;
  outer: for (const line of paper.querySelectorAll(".line")) {
    const lr = line.getBoundingClientRect();
    if (lr.top > limit) break;
    const cell = line.closest("td"); // a table: thin grid, text cut at the cell
    x.save();
    if (cell) { const q = cell.getBoundingClientRect(), bg = getComputedStyle(cell).backgroundColor; x.beginPath(); x.rect(q.left - box.left, q.top - box.top, q.width, q.height); if (bg !== "rgba(0, 0, 0, 0)") { x.fillStyle = bg; x.fill(); } x.strokeStyle = "#d5dad6"; x.lineWidth = 1; x.stroke(); x.clip(); }
    const walk = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
    for (let n; (n = walk.nextNode());) {
      if (n.parentElement.classList.contains("lab")) continue;
      const cs = getComputedStyle(n.parentElement);
      for (const m of n.data.matchAll(/[^\s-]*-|[^\s-]+/g)) {
        rg.setStart(n, m.index); rg.setEnd(n, m.index + m[0].length);
        const r = rg.getBoundingClientRect();
        if (r.bottom > box.top + h) { x.restore(); break outer; }
        word(x, m[0], r, cs, box.left, box.top);
      }
    }
    x.restore();
    for (const tk of line.querySelectorAll(".tok:not(.open)")) {
      const b = tk.getBoundingClientRect();
      if (b.bottom < box.top + h && bands.length < 80) bands.push({ tk, b });
    }
  }
  return { c, bands };
}
function makeSheet(w, h, canvas, tokens, box, k) {
  const T = G.T, group = new T.Group(), mat = o => new T.MeshLambertMaterial(o);
  const side = mat({ color: 0xe9ece8 }), geo = new T.BoxGeometry(w, h, 3, 32, 40, 1);
  geo.userData.o = geo.attributes.position.array.slice();
  const mesh = new T.Mesh(geo, [side, side, side, side, mat(canvas ? { map: texture(canvas) } : { color: 0xffffff }), side]);
  mesh.castShadow = true; mesh.frustumCulled = false; group.add(mesh);
  const none = new T.MeshBasicMaterial({ visible: false });
  const veilMat = mat({ color: 0xffffff, transparent: true }), veil = new T.Mesh(geo, [none, none, none, none, veilMat, none]);
  veil.position.z = .4; veil.frustumCulled = false; veil.visible = false; group.add(veil);
  const bands = tokens.map(({ tk, b, label }) => {
    const [lc, lx] = board(b.width, b.height, k); lx.fillStyle = tk && tk.classList.contains("pbox") ? getComputedStyle(tk).backgroundColor : PETROL; lx.fillRect(0, 0, b.width, b.height);
    if (tk) { const lab = tk.querySelector(".lab"); const rg = document.createRange(); rg.selectNodeContents(lab); word(lx, lab.textContent, rg.getBoundingClientRect(), getComputedStyle(lab), b.left, b.top); }
    const g = new T.BoxGeometry(1, 1, 1, 14, 1, 1); g.userData.o = g.attributes.position.array.slice();
    const face = mat({ map: texture(lc), transparent: true, opacity: 0 });
    const m1 = new T.Mesh(g, mat({ color: 0x1b2422 })), m2 = new T.Mesh(g, [none, none, none, none, face, none]);
    m2.position.z = .8; m1.frustumCulled = m2.frustumCulled = m1.visible = m2.visible = false; group.add(m1, m2);
    return { id: tk && tk.dataset.id, m1, m2, face, g, x: b.left - box.left - w / 2, y: h / 2 - (b.top - box.top) - b.height / 2, w: b.width, h: b.height };
  });
  const gc = document.createElement("canvas"); gc.width = 256; gc.height = 128;
  const gx = gc.getContext("2d"), im = gx.createImageData(256, 128);
  for (let j = 0; j < 128; j++) for (let i = 0; i < 256; i++) {
    const e = Math.min(1, Math.min(i, 255 - i) / 26), core = Math.exp(-Math.pow((j - 104) / 2.2, 2)), tail = j < 104 ? Math.pow(j / 104, 2.6) * .62 : Math.exp(-(j - 104) / 7) * .5, o = (j * 256 + i) * 4;
    im.data[o] = im.data[o + 1] = im.data[o + 2] = 255; im.data[o + 3] = 255 * e * Math.min(1, core + tail);
  }
  gx.putImageData(im, 0, 0);
  const beam = new T.Mesh(new T.PlaneGeometry(w + 130, 190), new T.MeshBasicMaterial({ map: texture(gc), transparent: true, depthTest: false, depthWrite: false }));
  beam.renderOrder = 5; beam.visible = false; group.add(beam);
  return { group, geo, bands, beam, veil, veilMat, w, h, curl: null };
}
function drop() {
  if (!G || !G.sheet) return;
  G.scene.remove(G.sheet.group);
  G.sheet.group.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) [].concat(o.material).forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); });
  G.sheet = null;
}
function setSheet(s) { drop(); G.sheet = s; G.scene.add(s.group); }
function bend(s, curl) {
  if (s.curl === curl) return; s.curl = curl;
  const p = s.geo.attributes.position, o = s.geo.userData.o;
  for (let i = 0; i < o.length; i += 3) p.array[i + 2] = o[i + 2] - 1.5 + curl * wave(o[i], o[i + 1], s.w, s.h);
  p.needsUpdate = true; s.geo.computeVertexNormals();
}
function layBand(s, b, p, lab, curl) {
  b.m1.visible = p > 0; b.m2.visible = lab > 0; b.face.opacity = lab;
  if (p <= 0) return;
  const a = b.g.attributes.position, o = b.g.userData.o;
  for (let i = 0; i < o.length; i += 3) {
    const u = o[i] + .5, x = b.x + u * b.w * p, y = b.y + o[i + 1] * b.h;
    a.array[i] = x; a.array[i + 1] = y;
    a.array[i + 2] = curl * wave(x, y, s.w, s.h) + .3 + (o[i + 2] + .5) * 1.2 + (1 - p) * u * u * 70;
  }
  a.needsUpdate = true; b.g.computeVertexNormals();
}
function pose(s, p) { s.group.position.set(p.x, p.y, p.z); s.group.rotation.set(p.rx, p.ry, p.rz); s.group.scale.setScalar(p.s); bend(s, p.c); }
const mix = (a, b, k) => Object.fromEntries(Object.keys(a).map(n => [n, lerp(a[n], b[n], k)]));
function light(k) { G.amb.intensity = 1.62 * k; G.key.intensity = 1.68 * k; }
const poses = b => {
  const c = { x: b.left + b.width / 2 - G.W / 2, y: G.H / 2 - b.top - b.h / 2 };
  // A page taller than the desk is first shown whole, then grows to reading size.
  const d = $("desk").getBoundingClientRect(), top = d.top + 62, room = d.bottom - 14 - top, tall = b.h > room + 40, s = tall ? Math.min(.88, room * .95 / b.h) : .88, y = tall ? G.H / 2 - top - room / 2 : c.y;
  return { flat: { ...c, z: 0, rx: 0, ry: 0, rz: 0, s: 1, c: 0 }, laid: { ...c, y, z: 96, rx: -.27, ry: .06, rz: -.03, s, c: 1.3 },
    away: { x: c.x + 130, y: y + G.H * .7, z: 560, rx: -.95, ry: -.25, rz: .26, s, c: 2.3 } };
};
const pageBox = paper => { const page = paper.querySelector(".sheet"); if (page) { const q = page.getBoundingClientRect(); return { left: q.left, top: q.top, width: q.width, h: q.height }; } const r = paper.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, h: Math.min(r.height, parseFloat(getComputedStyle(paper).minHeight) || r.height) }; };

/* wait(): a blank sheet lands and a light moves over it until the text arrives.
   play(): the real text appears, the light passes once, bands turn into labels, the sheet becomes the page. */
function wait(paper) {
  stop();
  run = { paper, phase: "wait", t0: null, box: pageBox(paper) };
  paper.inert = true;
  if (reduced) { paper.classList.add("scanning"); return; }
  if (init()) {
    size(document.documentElement.clientWidth, innerHeight);
    setSheet(makeSheet(run.box.width, run.box.h, null, [], run.box, 1));
    paper.style.opacity = 0; $("gl").style.display = "block"; light(1);
  } else paper.classList.add("scanning", "sweep");
  kick();
}
function play(paper, onHit) {
  if (reduced || document.hidden || !paper.querySelector(".line, .sheet")) { stop(); return Promise.resolve(); }
  if (!run) wait(paper);
  return new Promise(done => {
    const mine = run; mine.done = done; // finish() works from now on
    const start = () => {
      if (run !== mine) return done();
      run.onHit = onHit; run.phase = "play"; run.t0 = null; run.n = -1;
      const box = run.box = pageBox(paper);
      if (G) {
        const k = Math.min(2, 2600 / box.h, Math.max(1.3, devicePixelRatio)), d = drawPaper(paper, box, box.width, box.h, k);
        setSheet(makeSheet(box.width, box.h, d.c, d.bands, box, k));
        run.toks = d.bands.map(b => b.tk);
      } else {
        paper.classList.remove("sweep");
        run.toks = [...paper.querySelectorAll(".tok:not(.open), .pbox:not(.open)")].slice(0, 120).filter(t => t.getBoundingClientRect().bottom < box.top + box.h);
        run.toks.forEach(t => t.classList.add("bare"));
        run.line = App.el("i", "beam"); paper.append(run.line);
      }
      run.at = run.toks.map(t => { const r = t.getBoundingClientRect(); return S0 + (r.top + r.height / 2 - box.top) / box.h * (S1 - S0) + (r.left - box.left) / box.width * .12; });
      kick();
    };
    // Let the blank sheet finish landing first.
    const left = run.t0 == null ? LAND : LAND - (performance.now() - run.t0) / 1000;
    left > 0 ? setTimeout(start, left * 1000) : start();
  });
}
const LAND = .8, S0 = .35, S1 = 1.95, F0 = 2.2, F1 = 2.8, END = 3.05;
function kick() { if (!raf) raf = requestAnimationFrame(tick); }
function tick(now) {
  raf = 0; if (!run) return;
  if (run.t0 == null) run.t0 = now;
  const t = (now - run.t0) / 1000;
  if (run.phase === "wait") { if (!G) return; drawWait(t); return kick(); }
  if (t >= END) return finish();
  const hit = run.toks.filter((_, i) => t > run.at[i] + .15);
  if (hit.length !== run.n) { run.n = hit.length; if (run.onHit) run.onHit(hit.map(h => h.dataset.id)); }
  const sc = seg(t, S0, S1);
  if (!G) {
    run.line.style.top = sc * run.box.h + "px"; run.line.style.opacity = sc > 0 && sc < 1 ? 1 : 0;
    run.toks.forEach((k, i) => k.classList.toggle("bare", t < run.at[i]));
  } else drawPlay(t, sc);
  kick();
}
function drawWait(t) {
  const s = G.sheet, p = poses(run.box), k = outC(seg(t, 0, LAND)), q = mix(p.away, p.laid, k);
  q.c += Math.sin(seg(t, LAND - .3, LAND + .4) * Math.PI) * .3; pose(s, q);
  const u = (t - LAND) / 2.4, on = t > LAND, f = u % 1;
  $("dim").style.opacity = ioC(seg(t, LAND, LAND + .5)) * .14; light(1 - ioC(seg(t, LAND, LAND + .5)) * .2);
  s.beam.visible = on; s.beam.position.set(0, s.h / 2 - f * s.h + 60, 26); s.beam.material.opacity = Math.min(1, f * 10, (1 - f) * 10);
  G.r.render(G.scene, G.cam);
}
function drawPlay(t, sc) {
  const s = G.sheet, p = poses(run.box), q = mix(p.laid, p.flat, ioC(seg(t, F0, F1)));
  pose(s, q);
  s.veil.visible = t < .35; s.veilMat.opacity = 1 - seg(t, 0, .35);
  const dim = 1 - ioC(seg(t, S1 - .1, S1 + .4));
  $("dim").style.opacity = dim * .14; light(1 - dim * .2);
  s.beam.visible = sc > 0 && sc < 1; s.beam.position.set(0, s.h / 2 - sc * s.h + 60, 26); s.beam.material.opacity = Math.min(1, sc * 14, (1 - sc) * 14);
  s.bands.forEach((b, i) => layBand(s, b, outC(seg(t, run.at[i], run.at[i] + .32)), seg(t, run.at[i] + .34, run.at[i] + .58), q.c));
  run.paper.style.opacity = seg(t, F1, END);
  G.r.render(G.scene, G.cam);
}
function finish() { const r = run; stop(); if (r && r.done) r.done(); }
function stop() {
  if (raf) cancelAnimationFrame(raf); raf = 0;
  if (run) {
    const p = run.paper; p.style.opacity = ""; p.inert = false; p.classList.remove("scanning", "sweep");
    if (run.line) run.line.remove();
    if (run.toks) run.toks.forEach(t => t.classList.remove("bare"));
  }
  run = null; drop(); $("dim").style.opacity = 0; $("gl").style.display = "none";
}
// Render one still sheet into a 2D canvas for the upload area; no loop.
function cover(target) {
  if (run || !init()) return false;
  const W = 420, H = 300, w = 330, h = 400, k = 2;
  const [c, x] = board(w, h, k); x.fillStyle = "#fff"; x.fillRect(0, 0, w, h);
  x.fillStyle = "#35413e"; x.fillRect(38, 44, 120, 13); x.fillStyle = "#c3cac6";
  const rows = [[250], [90, -78, 60], [236], [-128, 100], [210], [], [244], [60, -96, 66], [180], [], [120, -70], [230]], tokens = [];
  rows.forEach((r, i) => { let px = 38; r.forEach(n => { const y = 88 + i * 24; if (n < 0) tokens.push({ b: { left: px, top: y - 6, width: -n, height: 18 } }); else { x.fillStyle = "#c9d0cc"; x.fillRect(px, y, n, 6); } px += Math.abs(n) + 9; }); });
  size(W, H); setSheet(makeSheet(w, h, c, tokens, { left: 0, top: 0 }, k));
  const s = G.sheet; light(1); pose(s, { x: 0, y: -8, z: 56, rx: -.5, ry: .2, rz: -.16, s: .66, c: 1.35 });
  s.bands.forEach(b => layBand(s, b, 1, 1, 1.35));
  G.r.render(G.scene, G.cam);
  target.width = G.r.domElement.width; target.height = G.r.domElement.height;
  target.getContext("2d").drawImage(G.r.domElement, 0, 0);
  drop(); size(document.documentElement.clientWidth, innerHeight);
  return true;
}
addEventListener("resize", () => {
  if (!run) return;
  if (run.phase === "play") return finish();
  const p = run.paper; if (G) wait(p);
});
document.addEventListener("visibilitychange", () => { if (document.hidden && run && run.phase === "play") finish(); });
return { wait, play, stop, finish, cover, get busy() { return !!run; } };
})();
