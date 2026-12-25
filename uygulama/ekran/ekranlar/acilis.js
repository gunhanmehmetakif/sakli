// Opening: the approved logo motion, then Mim rubs the word out, draws one big circle over the screen and lands in the message box of the page.
// await Acilis.oynat({ hedef })   hedef: the message box (Mim.kutu() result, its element, a selector or a function that finds it); by default the
//                                 first visible .mim-kutu of the page. A logo or nothing counts as "no box": Mim melts away softly.
//                                 It is looked up again at take-off, so the page may still be loading.
// Acilis.gerekli()                true each time the application is opened (not when the page is loaded again) and always with ?acilis=1
const Acilis = (() => {
  const LOGO_SURE = 1400;
  // the same drawing and key frames as logo/acilis.html
  const STIL = `
.acilis { position: fixed; inset: 0; z-index: 60; display: grid; place-items: center; background: var(--kagit); --cizim: var(--mim); --zemin: var(--kagit); }
.acilis.gidiyor { opacity: 0; pointer-events: none; transition: opacity calc(380ms * var(--yavas)) ease-in; }
.mim-sahne.acilis-mim { z-index: 61; }
:root.mim-acilista .mim-sahne:not(.acilis-mim) { visibility: hidden; } /* one Mim: a reminder may ring now, but without him */
.acilis-mim .mim-dolu { stroke: var(--kagit); stroke-width: 3; paint-order: stroke; }
.acilis.gidiyor ~ .acilis-mim .mim-dolu { stroke-width: 0; transition: stroke-width calc(160ms * var(--yavas)); }
.acilis svg { width: min(560px, 78%); overflow: visible; }
.acilis .yazi, .acilis .govde { fill: var(--cizim); }
.acilis .cizgi { fill: none; stroke: var(--cizim); }
.acilis .goz { fill: var(--zemin); }
.acilis .yer { transform: translate(63px, 42px); }
.acilis .govde { x: -44px; y: -15px; width: 88px; height: 30px; rx: 8px; stroke: var(--zemin); stroke-width: 3; paint-order: stroke; }
.acilis .kapak { transform-origin: 17.5px -.5px; }
.acilis .son-harf { transform-box: fill-box; transform-origin: 50% 100%; }
.acilis :is(.yer, .govde, .goz, .kapak, .son-harf) { animation: calc(${LOGO_SURE}ms * var(--yavas)) both var(--gidis); }
.acilis .yer { animation-name: acilis-yer; } .acilis .govde { animation-name: acilis-govde; } .acilis .goz { animation-name: acilis-goz; }
.acilis .kapak { animation-name: acilis-kapak; } .acilis .son-harf { animation-name: acilis-harf; }
@keyframes acilis-yer { 0%, 14% { transform: translate(306px, 42px); } 20% { transform: translate(306px, 47px); } 31% { transform: translate(282px, 24px); } 43%, 58% { transform: translate(225px, 55px); } 84% { transform: translate(57px, 42px); } 100% { transform: translate(63px, 42px); } }
@keyframes acilis-govde {
  0%, 14% { x: -9px; y: -15px; width: 18px; height: 30px; rx: 6px; }
  20% { x: -12px; y: -11px; width: 24px; height: 22px; rx: 7px; }
  31% { x: -18px; y: -13px; width: 36px; height: 26px; rx: 12px; }
  43%, 58% { x: -64px; y: -11px; width: 128px; height: 22px; rx: 7px; }
  84% { x: -42px; y: -16px; width: 84px; height: 32px; rx: 9px; }
  100% { x: -44px; y: -15px; width: 88px; height: 30px; rx: 8px; }
}
@keyframes acilis-goz { 0%, 14% { transform: translate(-7.9px, -5px) scale(.45); } 20% { transform: translate(-9.5px, -1px) scale(.45); } 31% { transform: translate(-16px, -1px) scale(.7); } 43%, 58% { transform: translate(24px, 0) scale(.86); } 84% { transform: translate(-10px, 0); } 100% { transform: none; } }
@keyframes acilis-kapak { 0%, 5% { transform: none; } 8% { transform: scaleY(.12); } 11%, 38% { transform: none; } 44%, 60% { transform: scaleY(.2); } 66%, 100% { transform: none; } }
@keyframes acilis-harf { 0%, 43% { transform: scaleY(0); } 57% { transform: scaleY(1.1); } 64%, 100% { transform: none; } }`;
  const CIZIM = `<svg viewBox="0 0 312 64"><mask id="acilisSilgi" maskUnits="userSpaceOnUse" x="-20" y="-40" width="372" height="144"><rect x="-20" y="-40" width="372" height="144" fill="#fff"/><path class="iz" fill="none" stroke="#000" stroke-width="46" stroke-linecap="round" stroke-linejoin="round"/><rect class="silinen" x="-20" y="-40" width="0" height="144"/></mask>
<g class="kelime" mask="url(#acilisSilgi)"><g transform="translate(144 22)">
<path class="cizgi" transform="translate(-6)" stroke-width="9.8" d="M31.5 12.5C29 7.5 24 4.9 18 4.9C11.5 4.9 7 7.6 7 12C7 21.8 31 17.6 31 28C31 32.8 25.5 35.1 18.5 35.1C12 35.1 7 32.6 4 27.5"/>
<ellipse class="cizgi" cx="55" cy="20" rx="13.3" ry="14.7" stroke-width="11.5"/>
<g class="yazi"><rect x="63" width="12" height="40" rx="2"/><rect x="84" y="-20" width="12" height="60" rx="2"/><path d="M95 17.5 108.2 1.2Q109.2 0 110.8 0H121.5Q123.6 0 122.3 1.6L107.8 19.3 123.2 38.3Q124.6 40 122.4 40H112Q110.3 40 109.2 38.7L95 21.5z"/><rect x="129" y="-20" width="12" height="60" rx="2"/><rect class="son-harf" x="150" width="12" height="40" rx="2"/></g></g></g>
<g class="yer"><g transform="scale(1.33333) skewX(-10)"><rect class="govde"/><g class="goz"><g class="kapak"><rect x="6" y="-7" width="7" height="13" rx="3.5"/><rect x="22" y="-7" width="7" height="13" rx="3.5"/></g></g></g></g></svg>`;
  const kar = (a, b, k) => a + (b - a) * k, yumusak = t => t * t * (3 - 2 * t), cik = t => 1 - (1 - t) * (1 - t), hizla = t => t * t * (3 - 2 * t) * .45 + t * .55; // quick in the middle, never stops
  const gorunur = e => (e?.isConnected && e.getBoundingClientRect().width ? e : null);
  // the message box: the given one, else the first visible one of the page
  function bul(h) {
    const e = typeof h === "function" ? h() : typeof h === "string" ? document.querySelector(h) : h, x = e?.el || e;
    const k = x?.classList?.contains("mim-kutu") ? x : x?.closest?.(".mim-kutu") || x?.querySelector?.(".mim-kutu");
    return gorunur(k) || [...document.querySelectorAll(".mim-kutu")].find(gorunur) || null;
  }
  // where his eyes stand in the box
  function kutuYeri(e) { const r = e.querySelector(".gozler").getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, s: 1 }; }
  // One big round: opens out to the right and up, passes over the top, the left and the bottom, rises on the right and glides into the box without turning back.
  function ucusYolu(a, b) {
    const cx = innerWidth / 2, cy = innerHeight / 2 + 12, rx = Math.min(innerWidth / 2 - 60, 560), ry = Math.min(innerHeight / 2 - 80, 360), n = [];
    const t0 = Math.atan2(-(a.y - cy) / ry, (a.x - cx) / rx), r0 = Math.hypot((a.x - cx) / rx, (a.y - cy) / ry), t1 = Math.PI * 2;
    for (let i = 0; i <= 200; i++) { const t = kar(t0, t1, i / 200), r = kar(r0, 1, yumusak(Math.min(1, i / 60))); n.push([cx + rx * r * Math.cos(t), cy - ry * r * Math.sin(t)]); }
    const p = n.at(-1), c1 = [p[0], p[1] - (p[1] - b.y) * .8], c2 = [b.x + (p[0] - b.x) * .6, b.y];
    for (let i = 1; i <= 60; i++) { const t = i / 60, u = 1 - t, k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]; n.push([0, 1].map(e => k[0] * p[e] + k[1] * c1[e] + k[2] * c2[e] + k[3] * [b.x, b.y][e])); }
    let boy = 0; const l = n.map((q, i) => (boy += i ? Math.hypot(q[0] - n[i - 1][0], q[1] - n[i - 1][1]) : 0));
    return t => { const m = t * boy; let i = l.findIndex(v => v >= m); if (i < 1) i = i < 0 ? l.length - 1 : 1; const k = (m - l[i - 1]) / (l[i] - l[i - 1] || 1); return [kar(n[i - 1][0], n[i][0], k), kar(n[i - 1][1], n[i][1], k)]; };
  }

  let suren = null;
  function oynat({ hedef, hiz = 1 } = {}) {
    suren?.();
    if (typeof Mim === "undefined" || Mim.sakin) return Promise.resolve(false);
    if (!document.getElementById("acilisStil")) { const s = document.createElement("style"); s.id = "acilisStil"; s.textContent = STIL; document.head.append(s); }
    return new Promise(coz => {
      const perde = document.createElement("div"); perde.className = "acilis"; perde.setAttribute("aria-hidden", "true"); perde.style.setProperty("--yavas", 1 / hiz); perde.innerHTML = CIZIM; document.body.append(perde); document.documentElement.classList.add("mim-acilista");
      const $ = s => perde.querySelector(s), svg = $("svg"); let mim, saat, ev = null, bitti = false;
      const evBul = () => (ev = bul(hedef));
      function son(tamam) { if (bitti) return; bitti = true; suren = null; clearTimeout(saat); for (const o of ["pointerdown", "keydown"]) removeEventListener(o, gec, true); mim?.kapat(); perde.remove(); document.documentElement.classList.remove("mim-acilista"); coz(tamam); }
      // while the page is still covered the key or click only ends the opening; later it also reaches the page
      function gec(e) { if (e.type === "keydown" && ["Shift", "Control", "Alt", "Meta"].includes(e.key)) return; if (!perde.classList.contains("gidiyor")) { e.preventDefault(); e.stopPropagation(); } son(false); }
      suren = () => son(false); for (const o of ["pointerdown", "keydown"]) addEventListener(o, gec, true); evBul();

      saat = setTimeout(() => {
        const m = svg.getScreenCTM(), olcek = m.a, ekran = (x, y) => ({ x: m.a * x + m.e, y: m.d * y + m.f }), bas = { ...ekran(63, 42), s: 1.33333 * olcek };
        evBul(); mim = Mim.olustur({ katman: document.body, ev }); mim.hiz = hiz; $(".yer").style.visibility = "hidden";
        mim.senaryo(async k => {
          k.sahne.classList.add("acilis-mim");
          // looks at the word
          k.bak(bas.x + 400, bas.y); await k.git(110, null, { ex: 1.04, ey: .95 });
          // rubs it out: a zigzag that covers the tall letters, the mask follows it
          const x0 = 63, x1 = Math.min(304, (innerWidth - 10 - m.e) / m.a - 63), iz = [];
          await k.bekle(600, o => {
            const t = yumusak(o) * .55 + o * .45, x = kar(x0, x1, t), dalga = Math.sin(o * Math.PI * 8), y = kar(42, 33, Math.min(1, o * 4)) + dalga * 15 * Math.min(1, o * 5, (1 - o) * 5), p = ekran(x, y);
            k.koy({ x: p.x, y: p.y, r: dalga * 4 * Math.min(1, (1 - o) * 5), ex: 1.04 - .04 * o, ey: .95 + .05 * o });
            iz.push(`${x.toFixed(1)} ${y.toFixed(1)}`); $(".iz").setAttribute("d", `M${iz.join("L")}${iz.length < 2 ? "h.1" : ""}`); $(".silinen").setAttribute("width", Math.max(0, x - 26 + 20));
          });
          $(".kelime").remove();
          // gathers himself, then flies while the page appears
          const kutu = evBul(), varis = kutu ? kutuYeri(kutu) : { x: innerWidth / 2, y: innerHeight / 2 + 12 - Math.min(innerHeight / 2 - 80, 360), s: .01 }; // no box: he melts away at the top of his circle
          k.bak(k.durum().x + 60, 0); await k.git(100, null, { r: 0, ex: 1.12, ey: .8 }, { egri: cik });
          perde.classList.add("gidiyor"); const s0 = k.durum().s, yol = ucusYolu(k.durum(), varis), parca = (a, b) => ({ egri: t => t, yol: { al: u => yol(hizla(kar(a, b, u))) } });
          k.bak(innerWidth, 0); await k.git(980, "top", { s: Math.max(.85, Math.min(1.35, s0 * .55)) }, { erken: .25, ...parca(0, .7) });
          k.bak(varis.x, varis.y);
          if (!kutu) { await k.git(420, "top", varis, parca(.7, 1)); return; }
          // he becomes the eyes of the box: the same size and place as the eyes there, so nothing jumps when he hands over
          await k.git(420, "gozde", varis, parca(.7, 1));
          k.bak(); await k.git(50, null, { goz: .1 }); await k.git(60, null, { goz: 1 }); await k.git(120, null, {});
        }, bas).then(son);
      }, LOGO_SURE / hiz);
    });
  }
  function gerekli() {
    if (new URLSearchParams(location.search).has("acilis")) return true;
    // sessionStorage lives as long as the window
    try { if (sessionStorage.getItem("sakli-acilis")) return false; sessionStorage.setItem("sakli-acilis", "1"); return true; } catch { return false; }
  }
  return { oynat, gerekli };
})();
