// The helper that sits on the message box. Karakter.create(canvas) draws one; units are CSS pixels.
window.Karakter = (() => {
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, k) => a + (b - a) * k;
const smooth = k => { k = clamp(k); return k * k * (3 - 2 * k); };
const WALK_AFTER = 45, SLEEP_AFTER = 240, EDGE = 18;

function build(T) {
  const mat = (color, roughness = .62) => new T.MeshStandardMaterial({ color, roughness });
  const skin = mat(0x1d7a72), dark = mat(0x0f5450), white = mat(0xffffff, .35), black = mat(0x10201e, .2), paper = mat(0xffffff, .9);
  const mesh = (g, m, parent, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
  const root = new T.Group(), torso = new T.Group(); root.add(torso);
  const bg = new T.SphereGeometry(16, 40, 30), p = bg.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = 1 - y / 16 * .13; p.setXYZ(i, p.getX(i) * k, y * 1.14, p.getZ(i) * k * .92); }
  bg.computeVertexNormals();
  const body = mesh(bg, skin, torso, 0, 18, 0); body.receiveShadow = true;
  const dot = mesh(new T.SphereGeometry(4.4, 24, 18), skin, torso, 0, 45, 0);
  const eyes = [-1, 1].map(s => {
    const e = new T.Group(); e.position.set(s * 6, 23, 12.4); e.rotation.y = s * .24; torso.add(e);
    const w = mesh(new T.SphereGeometry(4.5, 24, 18), white, e); w.scale.set(1, 1.18, .5); w.castShadow = false;
    const b = new T.Group(); e.add(b);
    mesh(new T.SphereGeometry(2.3, 18, 14), black, b, 0, 0, 2).scale.z = .5;
    mesh(new T.SphereGeometry(.75, 10, 8), new T.MeshBasicMaterial({ color: 0xffffff }), b, .8, 1, 3.1);
    return { e, b };
  });
  const arms = [-1, 1].map(s => { const a = new T.Group(); a.position.set(s * 15, 20, 2); torso.add(a); mesh(new T.CapsuleGeometry(2.5, 8, 6, 12), skin, a, 0, -5.500, 0); return a; });
  const legs = [-1, 1].map(s => {
    const l = new T.Group(); root.add(l);
    mesh(new T.CapsuleGeometry(2.8, 7, 6, 12), skin, l, 0, -4.500, 0);
    mesh(new T.SphereGeometry(3.7, 18, 14), dark, l, 0, -10.200, 1.400).scale.set(1, .74, 1.35);
    l.userData.s = s; return l;
  });
  const sheet = new T.Group(); torso.add(sheet);
  mesh(new T.BoxGeometry(17, 21, .5), paper, sheet);
  [[6, 11, 0], [2.500, 12, 1], [-1, 9, 0], [-4.500, 12, 0]].forEach(([y, w, band]) => { for (const z of [.4, -.4]) mesh(new T.BoxGeometry(w, band ? 2.200 : 1, .1), band ? dark : mat(0xb9c2be), sheet, (w - 12) / 2, y, z).castShadow = false; });
  const pencil = mesh(new T.CylinderGeometry(.9, .9, 11, 8), mat(0xe8ebe7), arms[1], 0, -12, 3); pencil.rotation.x = .7;
  return { root, torso, body, dot, eyes, arms, legs, sheet, pencil };
}

function create(canvas, opt = {}) {
  const T = window.THREE, scale = opt.scale || 1;
  let r;
  try { if (!T) throw 0; r = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" }); }
  catch (e) { canvas.hidden = true; return { set() {}, active() {}, dispose() {}, state: "yok", ok: false }; }
  r.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(16, 1, 10, 4000), c = build(T);
  const holder = new T.Group(); holder.scale.setScalar(scale); holder.add(c.root); scene.add(holder);
  scene.add(new T.HemisphereLight(0xffffff, 0xcfd8d4, 1.9));
  const key = new T.DirectionalLight(0xffffff, 2.6); key.castShadow = true; key.shadow.mapSize.set(512, 512); key.shadow.radius = 4; key.shadow.bias = -.002;
  const e = 60 * scale; Object.assign(key.shadow.camera, { left: -e, right: e, top: e, bottom: -e, near: 1, far: 500 * scale }); key.position.set(-46 * scale, 120 * scale, 120 * scale); key.target.position.set(0, 8 * scale, 0); scene.add(key, key.target);
  // Shadow on the ledge and on the front of the box, where the feet hang.
  const shade = () => new T.ShadowMaterial({ color: 0x0b211f, opacity: .2 });
  const floor = new T.Mesh(new T.PlaneGeometry(4000, 60 * scale), shade()); floor.rotation.x = -Math.PI / 2; floor.position.z = -30 * scale; floor.receiveShadow = true;
  const face = new T.Mesh(new T.PlaneGeometry(4000, 60 * scale), shade()); face.position.y = -30 * scale; face.receiveShadow = true; scene.add(floor, face);

  let W = 0, H = 0, raf = 0, timer = 0, on = false, last = 0, state = "bekliyor", since = 0, clock = 0, idle = 0, walk = null, naps = 0, asleep = false;
  const v = { x: null, stand: 0, yaw: 0, gx: 0, gy: 0, lid: 1, sheet: 0, write: 0, slump: 0, lean: 0 };
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return false;
    if (w === W && h === H) return true; W = w; H = h; r.setSize(w, h, false); cam.aspect = w / h;
    const d = h / 2 / Math.tan(Math.PI * 8 / 180), y = h / 2 - EDGE * scale;
    cam.position.set(0, y + d * .16, d); cam.lookAt(0, y, 0); cam.updateProjectionMatrix();
    return true;
  }
  // The canvas is just big enough for the figure; walking moves the canvas along the edge.
  const room = () => opt.center ? 0 : Math.min(canvas.parentElement.clientWidth * .42, 320) - W;
  function set(s) {
    if (s === "yuruyus") { startWalk(); return kick(); }
    if (s !== state) { state = s; since = clock; }
    idle = 0; naps = 0; asleep = false;
    if (s !== "bekliyor" && s !== "dusunuyor") endWalk();
    kick();
  }
  function startWalk() { if (walk || reduced) return; const span = room(); if (span < 60) return; walk = { t: 0, span, leg: span / 52 }; }
  function endWalk() { if (walk && walk.t < walk.back) walk.hurry = true; }
  function step(dt) {
    clock += dt; idle += dt;
    const t = clock, S = state, ease = k => 1 - Math.exp(-dt * k), to = (n, x, k = 8) => v[n] += (x - v[n]) * ease(k);
    if (!walk && !opt.center && idle > WALK_AFTER && (S === "bekliyor" || S === "dusunuyor") && naps < 3) { naps++; idle = 0; startWalk(); }
    asleep = S === "bekliyor" && !walk && (naps >= 3 && idle > 20 || clock - since > SLEEP_AFTER);
    let x = 0, stand = 0, yaw = 0, pace = 0;
    if (walk) {
      walk.t += dt * (walk.hurry ? 2.2 : 1); const a = walk.t, up = .7, L = walk.leg; walk.back = up + L * 2 + .8;
      stand = smooth(a / up) * (1 - smooth((a - walk.back - .2) / .7));
      if (a < up) x = 0; else if (a < up + L) { x = -walk.span * (a - up) / L; yaw = -1.1; pace = 1; }
      else if (a < up + L + .8) x = -walk.span; else if (a < walk.back) { x = -walk.span * (1 - (a - up - L - .8) / L); yaw = 1.1; pace = 1; }
      if (a > walk.back + 1) { walk = null; idle = 0; }
      v.stand = stand;
    } else to("stand", 0);
    if (x !== v.x) { v.x = x; canvas.style.transform = `translateX(${x.toFixed(1)}px)`; }
    to("yaw", yaw, 9);
    const read = S === "dusunuyor" && !walk, write = S === "cevap" && !walk, sad = S === "hata", type = S === "yaziyor";
    to("sheet", read || write ? 1 : 0, 7); to("write", write ? 1 : 0, 7); to("slump", sad ? 1 : 0, 5); to("lean", type ? 1 : 0, 6);
    // Gaze: at the box while typing, across the lines while reading.
    let gx = Math.sin(t * .5) > .75 ? -1 : Math.sin(t * .37) > .8 ? .8 : 0, gy = 0;
    if (type) { gx = -1.150 + Math.sin(t * 2.2) * .25; gy = -1.5; } if (read) { gx = ((t * .75) % 1) * 2.4 - 1.2; gy = -1.5; } if (write) { gx = .7 + Math.sin(t * 5) * .35; gy = -1.7; }
    if (sad) { gx = 0; gy = -1.200; } if (walk) { gx = 0; gy = 0; }
    to("gx", gx, read ? 14 : 9); to("gy", gy, 9);
    const b = t % 3.7, blink = b < .16 ? Math.abs(b - .08) / .08 : 1;
    v.lid = asleep ? .08 : Math.max(.08, blink * (sad ? .6 : 1));
    // Pose
    const u = v.stand, breathe = Math.sin(t * 2) * .012, stepP = t * 9;
    c.root.position.set(0, 0, lerp(-7, -16, u));
    c.root.rotation.y = v.yaw;
    c.torso.position.y = lerp(0, 12.500, u) + (pace ? Math.abs(Math.sin(stepP)) * 1.4 : 0);
    c.torso.rotation.set(v.lean * .16 + v.slump * .2 + (read ? .05 : 0), v.lean * -.4, pace ? Math.sin(stepP) * .05 : Math.sin(t * .8) * .015);
    c.body.scale.set(1 - breathe, 1 + breathe - v.slump * .07, 1 - breathe);
    const hop = read ? Math.abs(Math.sin(t * 3.200)) * 4 : write ? Math.sin(t * 5) * .8 : Math.sin(t * 1.600) * .9;
    c.dot.position.set(v.slump * 11, 44.500 + hop - v.slump * 7, 0); c.dot.scale.setScalar(asleep ? .9 : 1);
    c.eyes.forEach(o => { o.e.scale.y = v.lid; o.b.position.set(v.gx, v.gy, 0); });
    const swing = pace ? Math.sin(stepP) * .6 : 0;
    c.legs.forEach((l, i) => {
      const s = l.userData.s, kick = (S === "hata" || asleep ? .03 : write ? .1 : .3) * Math.sin(t * 2.300 + i * Math.PI * .9);
      l.position.set(s * lerp(7.500, 6, u), lerp(4.500, 13, u), lerp(9.500, 0, u));
      l.rotation.x = lerp(-.18 + kick, i ? swing : -swing, u);
    });
    c.arms.forEach((a, i) => {
      const s = i ? 1 : -1, hold = v.sheet;
      a.rotation.set(lerp(pace ? (i ? -swing : swing) * .8 : .05, -1.05 + (i ? v.write * (.25 + Math.sin(t * 11) * .07) : 0), hold), 0, lerp(s * (.42 - v.slump * .25), -s * .38 + (i ? v.write * Math.sin(t * 7) * .16 : 0), hold));
    });
    c.sheet.visible = v.sheet > .03; c.sheet.scale.setScalar(Math.max(.01, v.sheet));
    c.sheet.position.set(0, lerp(9.500, 8, v.write), 17); c.sheet.rotation.x = lerp(-.42, -.95, v.write);
    c.pencil.visible = v.write > .4;
  }
  function kick() { if (on && !raf && !timer && !document.hidden) { last = 0; raf = requestAnimationFrame(frame); } }
  function frame(now) {
    raf = 0; if (!on || document.hidden || !resize()) return;
    if (!last) last = now;
    const dt = Math.min(.1, (now - last) / 1000); last = now;
    if (reduced) { clock = 1; for (let i = 0; i < 12; i++) step(.1); clock = 1; } else step(dt);
    r.render(scene, cam);
    if (reduced || asleep) return;
    // About 15 frames a second while it only sits, 30 when it moves more. The timer lets the processor rest in between.
    timer = setTimeout(() => { timer = 0; raf = requestAnimationFrame(frame); }, state === "bekliyor" && !walk ? 60 : 28);
  }
  document.addEventListener("visibilitychange", kick);
  const ro = new ResizeObserver(() => { if (on) { W = 0; kick(); } }); ro.observe(canvas);
  canvas.addEventListener("webglcontextlost", () => { on = false; canvas.hidden = true; });
  return {
    ok: true, set,
    active(a) { on = a; if (!a) { cancelAnimationFrame(raf); clearTimeout(timer); raf = timer = 0; } kick(); },
    dispose() { on = false; clearTimeout(timer); ro.disconnect(); document.removeEventListener("visibilitychange", kick); r.dispose(); r.forceContextLoss(); },
    get state() { return walk ? "yuruyus" : asleep ? "uyuyor" : state; }, get running() { return !!(raf || timer); },
  };
}
return { create };
})();
