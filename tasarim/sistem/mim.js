/* Mim: every shape, movement and the message box of Saklı. Classic script, no dependencies; colours come from sakli.css.

   const mim = Mim.olustur({ katman, ev });
     katman  element Mim works in.
     ev      where he rests: the result of Mim.kutu() (or its element), or an empty element that he fills with his own drawing. Without a home
           (nothing, or a logo) he is invisible: he appears at his work, softly, and disappears when it is done. mim.tasin(ev) moves him to another home.
   Mim.logo(kapsayici, { boy })   the plain logo, the same drawing as logo/logo.svg, eyes always open. It is not a home and never moves.
   Mim.kutu(...)   the message box. His eyes in it follow the pointer (or the text while writing); not in quiet mode.
   mim.yap(olay, { hedef, hedefler, metin, her })   Promise<boolean>: true when the work is done, false when it was cut short.
     Waiting events (dusun, uzunDusun, ara, oku, karsilastir, hesapla, onayBekle, gunBitti) resolve after the first round and go on
     until the next yap() or eve(). The others end at home by themselves.
     metin   short sentence shown beside the sitting place while he works ("Belgelerde arıyorum.").
     her(oge, sira)  called when Mim has dealt with an element: hide the word (tara, all in one frame), finish the row (bitti), draw the link (bagla).
                     If the event is cut short, the missing calls are made at once, so the page never waits for the drawing.
   mim.senaryo(async k => {}, { x, y, s })   one free scene that starts as the bar at the given place and ends at home (see ekranlar/acilis.js).
   mim.eve()  mim.hiz = 1  mim.kapat()  Mim.sakin = true | false | null (null follows Windows) */
const Mim = (() => {
  "use strict";
  const NS = "http://www.w3.org/2000/svg", TEMPO = .65, N = 96;
  const kar = (a, b, k) => a + (b - a) * k, sinir = (v, a, b) => Math.max(a, Math.min(b, v)), pi2 = Math.PI * 2;
  const YUMUSAK = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, CIK = t => 1 - (1 - t) * (1 - t), IN = t => t * t, AKIS = t => t * t * (3 - 2 * t);

  /* ---------- 1. Outlines ---------- */
  function koseli(p, r) { // polygon with rounded corners
    const n = p.length, yon = (a, b) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.min(r, d / 2) / d; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k].map(v => +v.toFixed(2)); };
    return p.map((q, i) => `${i ? "L" : "M"}${yon(q, p[(i + n - 1) % n])} Q${q} ${yon(q, p[(i + 1) % n])}`).join("") + "Z";
  }
  const daire = (r, x = 0, y = 0) => `M${x} ${y - r}A${r} ${r} 0 1 1 ${x - .01} ${y - r}Z`;
  const egik = (g, h, r, yat) => koseli([[(yat - g) / 2, -h / 2], [(g + yat) / 2, -h / 2], [(g - yat) / 2, h / 2], [-(g + yat) / 2, h / 2]], r);
  const donuk = (g, h, r, x, y, aci) => { const c = Math.cos(aci * Math.PI / 180), s = Math.sin(aci * Math.PI / 180); return koseli([[-g / 2, -h / 2], [g / 2, -h / 2], [g / 2, h / 2], [-g / 2, h / 2]].map(([a, b]) => [x + a * c - b * s, y + a * s + b * c]), r); };
  const kalemde = (d, w) => [.5 * d - .866 * w, .866 * d + .5 * w];

  /* The only list of shapes. parca: one to three outlines (the first is the head and carries the eyes). goz: x of both eyes, y, size (1 = 7 x 13).
     bak: how far the eyes wander. eksen: turning points of head and of part 3. uzuv: limbs, see UZUV. ic: white inner line.
     don: turns by moving the face, others are mirrored. gri: grey of part 2. el: gloves. kutu: view box of the still drawing. */
  const SEKIL = {
    cubuk: { parca: [egik(88, 30, 8, 5.3)], goz: [9.5, 25.5, -.5, 1], bak: [5, 3], kutu: [-48, -17, 96, 34] },
    top: { parca: [daire(20)], goz: [-7.5, 7.5, -1, 1.1], kutu: [-22, -22, 44, 44] },
    gozde: { parca: [daire(15)], goz: [-8.5, 8.5, 0, 1.23], bak: [0, 0], kutu: [-17, -17, 34, 34] }, // only his eyes, as they stand in the message box
    igne: { parca: [daire(17, 0, -26), koseli([[-3.5, -12], [3.5, -12], [0, 0]], .6), daire(12, 0, -26)], goz: [-6.4, 6.4, -27, .85], bak: [4, 5], gri: 1, kutu: [-19, -45, 38, 47] },
    oturan: { parca: [donuk(44, 63, 15, 0, 0, 11)], goz: [3.5, 17.5, -15.5, 1], fark: 2, kutu: [-34, -40, 68, 80] },
    yuruyen: { parca: [donuk(38, 50, 15, 0, -47, 0)], goz: [-1, 11.5, -58, .95], bak: [2, 4], uzuv: "adam", don: 1, kutu: [-32, -74, 60, 76] },
    kopek: { parca: ["M8 -42C16 -47 31 -44 35 -33L49 -20Q51 -11 43 -10L27 -11C15 -12 8 -22 8 -42Z", "M-34 -40C-20 -44 4 -45 15 -41L18 -24C8 -17 -8 -15 -22 -16L-32 -19C-38 -25 -39 -34 -34 -40Z", "M-34 -36C-42 -42 -47 -50 -49 -58A3 3 0 0 1 -43 -59C-41 -52 -36 -46 -28 -41Z"], goz: [22, 32, -29, .72], bak: [2, 3], uzuv: "kopek", ic: "M14 -38Q8 -28 16 -21", icBas: 1, eksen: [12, -36, -31, -37], kutu: [-52, -64, 104, 68] },
    kurt: { parca: [daire(15), daire(8, 0, -2)], goz: [-6, 6, 0, .62], bak: [1.5, 1.5], uzuv: "kurt", ic: "M-12.5 0a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0 -13 0M.5 0a6 6 0 1 0 12 0a6 6 0 1 0 -12 0", kutu: [-20, -72, 40, 90] },
    baykus: { parca: ["M-20 -46L-22 -68Q-12 -63 0 -63Q12 -63 22 -68L20 -46Q15 -33 0 -33Q-15 -33 -20 -46Z", "M-17 -44C-26 -22 -20 -2 -7 0H7C20 -2 26 -22 17 -44Z", "M-13 -5H13L10 2H-10Z"], goz: [-8, 8, -50, .95], bak: [7, 3], ic: "M-3 -41L0 -37L3 -41M-8 -21q4 5 8 0q4 5 8 0M-4 -12q4 5 8 0", eksen: [0, -36, 0, 0], kutu: [-26, -71, 52, 75] },
    tirmanan: { parca: [donuk(34, 44, 14, 0, -44, 0)], goz: [-7, 7, -52, .95], bak: [5, 5], uzuv: "tirman", kutu: [-22, -92, 44, 96] },
    sayan: { parca: [egik(88, 30, 8, 5.3)], goz: [-8, 8, -.5, 1], bak: [5, 3], el: 1, kutu: [-48, -62, 96, 79] },
    utangac: { parca: [egik(88, 30, 8, 5.3)], goz: [9.5, 25.5, -.5, 1], bak: [1.5, 1.5], ort: 1, kutu: [-48, -20, 104, 40] },
    kalem: { parca: [koseli([kalemde(20, -11), kalemde(62, -11), kalemde(62, 11), kalemde(20, 11)], 3), koseli([kalemde(18, -10.5), kalemde(18, 10.5), [0, 0]], 1), koseli([kalemde(65, -11), kalemde(75, -11), kalemde(75, 11), kalemde(65, 11)], 4)], goz: [15, 26.5, 36, .8], bak: [2, 5], kutu: [-4, -2, 54, 76] },
    zil: { parca: ["M0 -27C15 -27 20 -15 20 -2C20 8 24 12 29 19Q30 22 26 22H-26Q-30 22 -29 19C-24 12 -20 8 -20 -2C-20 -15 -15 -27 0 -27Z", daire(6, 0, -28), daire(7, 0, 23)], goz: [-7, 8, -2, 1], eksen: [0, 0, 0, -20], kutu: [-32, -36, 64, 68] },
    onay: { parca: [koseli([[-38, 2], [-25, -11], [-9, 5], [26, -31], [39, -18], [-9, 31]], 5)], goz: [5, 15, -1.5, .72], bak: [1, 1], kutu: [-40, -33, 81, 66] },
    ayrac: { parca: [koseli([[-18, -34], [18, -34], [18, 38], [0, 23], [-18, 38]], 3)], goz: [-7, 7, -10, 1], bak: [4, 6], kutu: [-20, -36, 40, 76] },
    ip: { parca: [daire(16)], goz: [-5, 6, 0, .95], uzuv: "ip", kutu: [-60, -30, 120, 50] },
    uyku: { parca: ["M-56 15C-56 -1 -31 -8 0 -8C31 -8 56 -1 56 15Q0 16 -56 15Z"], goz: [7, 23, 5, 1], bak: [0, 0], uyur: 1, kutu: [-58, -11, 116, 29] },
  };
  /* Limbs for the phase f of a step: [width, ...points]. */
  const UZUV = {
    adam: f => [0, Math.PI].map(k => { const s = Math.sin(f + k), y = Math.max(0, Math.cos(f + k)) * 6; return [9, [k ? 4 : -4, -26], [s * 7 + 3, -14 - y * .6], [s * 14, -4 - y], [s * 14 + 6, -4 - y]]; }).concat([[8, [-12, -58], [-27, -47], [-15, -39]]]),
    kopek: f => [[-29, 0], [-23, 3.3], [7, 1.7], [13, 5]].map(([x, k]) => [7, [x, -22], [x + Math.sin(f + k) * 4 - 1, -11], [x + Math.sin(f + k) * 9, -3 - Math.max(0, Math.cos(f + k)) * 4]]),
    kurt: f => { const u = 54 + Math.sin(f) * 9, k = 9 - Math.sin(f) * 3; return [[15, ...Array.from({ length: 15 }, (_, i) => [Math.sin(i / 14 * Math.PI * 2.4) * k * Math.min(1, i / 3), -4 - u * i / 14])]]; },
    tirman: f => [-1, 1].flatMap(y => { const s = Math.sin(f) * y; return [[8, [10 * y, -56], [15 * y, -70 + s * 5], [10 * y, -80 + s * 7]], [9, [8 * y, -26], [13 * y, -14 - s * 5], [9 * y, -4 - s * 6]]]; }),
    ip: () => [[-56, -24], [56, -24]].map(([x, y]) => [4, ...Array.from({ length: 13 }, (_, i) => { const t = 1 - i / 12; return [x * t * t + 2 * t * (1 - t) * x * .45, y * t * t]; })]),
  };
  /* The sitting pose of arayuz-6. OTUR: middle of its body in the drawing. */
  const DUSUNEN = `<svg class="mim-dusunen" width="112" height="110" viewBox="0 0 112 110" aria-hidden="true"><path class="kitap" d="M8 80h54v7H8zM12 89h54v7H12zM7 98h55v7H7z"/><g class="adam"><path class="cz" d="M36 74L84 72L86 101H97" stroke-width="10"/><g class="salla"><rect class="dl" x="20" y="15" width="44" height="63" rx="15" transform="rotate(11 42 47)"/><g class="goz"><rect x="42" y="25" width="7" height="13" rx="3.5"/><rect x="56" y="27" width="7" height="13" rx="3.5"/></g><path class="cz ak" d="M36 56L84 64L68 49" stroke-width="13"/><path class="cz" d="M36 56L84 64L68 49" stroke-width="8.5"/><circle class="dl" cx="68" cy="49" r="6"/></g></g></svg>`, OTUR = { x: 42, y: 47 };
  const STIL = `.mim-sahne{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:30;overflow:visible}.mim-sahne[hidden]{display:none}
.mim-dolu,.mim-dusunen .dl{fill:var(--mim,#1c2740)}.mim-goz,.mim-dusunen .goz{fill:#fff}.mim-ic{fill:none;stroke:#fff;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.mim-uzuv,.mim-dusunen .cz{fill:none;stroke:var(--mim,#1c2740);stroke-linecap:round;stroke-linejoin:round}.mim-dusunen .ak{stroke:#fff}
.mim-el{fill:#eef3f7;stroke:var(--mim,#1c2740);stroke-width:2}.mim-el .dis{stroke-width:4}.mim-el .icp{stroke:none}.mim-merdiven{fill:none;stroke:#76829a;stroke-width:4;stroke-linecap:round}
.mim-dusunen{flex:none}.mim-soz{color:var(--soluk,#3f4a64)}.mim-dusunen .kitap{fill:#b7c2cd}.mim-dusunen .adam{transition:opacity .16s}.mim-dusunen.gitti .adam{opacity:0;transition:none}.mim-dusunen .salla{transform-origin:46px 74px;animation:mim-salla 3.2s ease-in-out infinite}.mim-dusunen .goz{animation:mim-dal 3.2s ease-in-out infinite}.mim-dusunen.gitti *{animation:none!important}
@keyframes mim-salla{50%{transform:rotate(3deg)}}@keyframes mim-dal{0%,30%{transform:none}40%,75%{transform:translate(3px,-5px)}88%,100%{transform:none}}
.mim-bakilan{outline:3px solid var(--vurgu,#2a3f9d);outline-offset:0}.mim-tasinan{position:fixed!important;margin:0!important;pointer-events:none;z-index:29}.mim-kutu textarea:placeholder-shown{white-space:nowrap;overflow:hidden}.mim-kutu .kirp{transform-box:fill-box;transform-origin:center;animation:mim-kirp 6.5s infinite}@keyframes mim-kirp{0%,94%,100%{transform:none}97%{transform:scaleY(.1)}}
.mim-kutu.yaylan .govde{animation:mim-yaylan .4s ease-out}@keyframes mim-yaylan{30%{transform:scale(1.03,.88)}65%{transform:scale(.99,1.05)}}.mim-ipucu{margin:0 0 12px;min-height:21px;font-size:14px;color:var(--soluk,#3f4a64)}.mim-ipucu.ad{color:var(--murekkep,#17223b)}.mim-ayna{position:absolute;left:0;top:0;visibility:hidden;white-space:pre-wrap;overflow-wrap:anywhere;font-size:16px;line-height:24px;padding:2px 12px 2px 26px}
.mim-logo{display:inline-block;line-height:0}.mim-logo svg{display:block;height:var(--mim-logo-boy,28px);width:auto;overflow:visible}
.mim-sakin .mim-dusunen *,.mim-sakin .mim-kutu *{animation:none!important;transition:none!important}`;
  // The drawing of logo/logo.svg: the eyes are holes in the body, so the page shows through.
  const LOGO = `<svg viewBox="0 0 312 64" aria-hidden="true"><path class="mim-dolu" fill-rule="evenodd" transform="translate(63 42) scale(1.33333) skewX(-10)" d="M-36 -15h72a8 8 0 0 1 8 8v14a8 8 0 0 1-8 8h-72a8 8 0 0 1-8-8v-14a8 8 0 0 1 8-8zM9.5 -7h0a3.5 3.5 0 0 1 3.5 3.5v6a3.5 3.5 0 0 1-3.5 3.5h-0a3.5 3.5 0 0 1-3.5-3.5v-6a3.5 3.5 0 0 1 3.5-3.5zM25.5 -7h0a3.5 3.5 0 0 1 3.5 3.5v6a3.5 3.5 0 0 1-3.5 3.5h-0a3.5 3.5 0 0 1-3.5-3.5v-6a3.5 3.5 0 0 1 3.5-3.5z"/><g class="mim-dolu" transform="translate(144 22)"><path class="mim-uzuv" style="fill:none;stroke-linecap:butt;stroke-linejoin:miter" transform="translate(-6)" stroke-width="9.8" d="M31.5 12.5C29 7.5 24 4.9 18 4.9C11.5 4.9 7 7.6 7 12C7 21.8 31 17.6 31 28C31 32.8 25.5 35.1 18.5 35.1C12 35.1 7 32.6 4 27.5"/><ellipse class="mim-uzuv" cx="55" cy="20" rx="13.3" ry="14.7" stroke-width="11.5"/><rect x="63" width="12" height="40" rx="2"/><rect x="84" y="-20" width="12" height="60" rx="2"/><path d="M95 17.5 108.2 1.2Q109.2 0 110.8 0H121.5Q123.6 0 122.3 1.6L107.8 19.3 123.2 38.3Q124.6 40 122.4 40H112Q110.3 40 109.2 38.7L95 21.5z"/><rect x="129" y="-20" width="12" height="60" rx="2"/><rect x="150" width="12" height="40" rx="2"/></g></svg>`;
  let stilVar = false;
  const stilKoy = () => { if (stilVar) return; stilVar = true; const s = document.createElement("style"); s.textContent = STIL; document.head.prepend(s); };

  /* ---------- 2. Shapes as points: the same number in each outline, so any shape can melt into another ---------- */
  let olcer; const olculen = {};
  const nokta = d => olculen[d] ??= noktaOlc(d);
  function noktaOlc(d) {
    olcer ??= document.createElementNS(NS, "path"); olcer.setAttribute("d", d);
    const L = olcer.getTotalLength(), p = Array.from({ length: N }, (_, i) => { const q = olcer.getPointAtLength(L * i / N); return [q.x, q.y]; });
    const mx = p.reduce((t, q) => t + q[0], 0) / N, my = p.reduce((t, q) => t + q[1], 0) / N, alan = p.reduce((t, q, i) => { const s = p[(i + 1) % N]; return t + q[0] * s[1] - s[0] * q[1]; }, 0);
    if (alan < 0) p.reverse();
    let bas = 0, en = 9;
    p.forEach((q, i) => { let f = Math.abs(Math.atan2(q[1] - my, q[0] - mx) + 2.6); if (f > Math.PI) f = pi2 - f; if (f < en) { en = f; bas = i; } });
    return p.map((_, i) => p[(bas + i) % N]).flat();
  }
  const cevir = v => { const [g1, g2, gy, gk] = v.goz, [bx, by] = v.bak || [4, 4], [x1, y1, x3, y3] = v.eksen || [0, 0, 0, 0]; return { p: [0, 1, 2].map(i => nokta(v.parca[i] || v.parca[0])), g1, g2, gy, gk, fark: v.fark || 0, bx, by, x1, y1, x3, y3, uz: v.uzuv ? 1 : 0, uzuv: v.uzuv || "", ic: v.ic ? 1 : 0, icYol: v.ic || "", icBas: v.icBas || 0, don: v.don || 0, gri: v.gri || 0, el: v.el || 0, ort: v.ort || 0 }; };
  const hazir = {}, al = ad => hazir[ad] ??= cevir(SEKIL[ad]);
  // measuring an outline takes long enough to drop frames, so every shape is measured beforehand, one at a time while the page is idle
  const bosta = is => window.requestIdleCallback ? requestIdleCallback(is, { timeout: 400 }) : setTimeout(is, 30);
  (function hazirla(kalan) { if (kalan.length) bosta(() => { al(kalan[0]); hazirla(kalan.slice(1)); }); })(["cubuk", "top", "gozde", ...Object.keys(SEKIL)]);
  const yolYaz = q => { let d = "M"; for (let i = 0; i < q.length; i += 2) d += (i ? "L" : "") + q[i].toFixed(1) + " " + q[i + 1].toFixed(1); return d + "Z"; };

  /* Gloves: three plain fingers. sayan: they stand above the body. utangac: they come in from both sides and cover the eyes. */
  const PARMAK = [[-11, -30, -8], [0, 25, 0], [11, 36, 8]]; // x, angle while peeking, angle while counting
  const elHtml = `<g class="mim-el"><rect class="dis" x="-15" y="-4" width="30" height="21" rx="10"/>${PARMAK.map(() => `<rect class="pr" x="-5.5" width="11" rx="5.5"/>`).join("")}<rect class="icp" x="-14" y="-5" width="28" height="21" rx="9"/></g>`;
  const parmak = (j, uzun, aci) => ({ y: -uzun, h: uzun + 8, t: `translate(${PARMAK[j][0]} 2) rotate(${aci})` });

  function ciz(ad, boy = 32) {
    stilKoy();
    if (ad === "dusunen" || ad === "dusunenAdam") return DUSUNEN.replace('width="112" height="110"', `width="${boy * 112 / 110}" height="${boy}"`);
    const v = SEKIL[ad] || SEKIL.cubuk, [x, y, g, h] = v.kutu, [g1, g2, gy, k] = v.goz, kapali = v.uyur ? .12 : 1;
    const uzuv = v.uzuv ? UZUV[v.uzuv](.9).map(([w, ...p]) => `<path class="mim-uzuv" stroke-width="${w}" d="M${p.map(q => q.map(n => n.toFixed(1)).join(" ")).join("L")}"/>`).join("") : "";
    const goz = [g1, g2].map((gx, i) => { const w = 7 * k, b = 13 * k * kapali; return `<rect class="mim-goz" x="${gx - w / 2}" y="${gy + (i ? v.fark || 0 : 0) - b / 2}" width="${w}" height="${b}" rx="${Math.min(w, b) / 2}"/>`; }).join("");
    const eller = v.el || v.ort ? [-1, 1].map(yon => { const e = document.createElementNS(NS, "g"); e.innerHTML = elHtml; elYer(e.firstChild, yon, { el: v.el || 0, ort: v.ort || 0, ara: 0, say: v.el ? 3 : 0 }); return e.innerHTML; }).join("") : "";
    return `<svg class="mim-cizim" width="${(boy * g / h).toFixed(1)}" height="${boy}" viewBox="${v.kutu.join(" ")}" aria-hidden="true">${uzuv}${[1, 2, 0].filter(i => v.parca[i]).map(i => `<path class="mim-dolu"${i === 1 && v.gri ? ' style="fill:#76829a"' : ""} d="${v.parca[i]}"/>`).join("")}${v.ic ? `<path class="mim-ic" d="${v.ic}"/>` : ""}${goz}${eller}</svg>`;
  }
  // yon: -1 left hand, 1 right hand
  function elYer(e, yon, S) {
    const v = Math.max(S.el, S.ort), sayar = S.el >= S.ort; e.style.display = v < .03 ? "none" : "";
    e.setAttribute("transform", sayar ? `translate(${yon * 25} ${kar(0, -31, v)}) scale(${.85 * v})` : `translate(${17.5 + yon * (kar(56, 24, v) + (yon > 0 ? S.ara * 3 : 0))} ${yon > 0 ? -4.4 * S.ara : 0}) rotate(${-yon * 90}) scale(${.8 * Math.min(1, v * 2)})`);
    [...e.querySelectorAll(".pr")].forEach((f, j) => { const n = sayar ? sinir(S.say - (yon > 0 ? 3 : 0) - j, 0, 1) : 1, p = parmak(j, sayar ? 9 + 15 * n : 27, sayar ? PARMAK[j][2] : yon > 0 ? S.ara * PARMAK[j][1] : 0); f.setAttribute("y", p.y); f.setAttribute("height", p.h); f.setAttribute("transform", p.t); });
  }

  /* ---------- 3. Way around the text ---------- */
  const HUCRE = 14;
  function yaziKutulari() {
    const l = [], g = innerWidth, h = innerHeight, y = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), a = document.createRange();
    for (let n; (n = y.nextNode());) {
      if (!n.data.trim() || n.parentElement.closest("script,style,.mim-sahne,.mim-tasinan,.mim-ayna")) continue;
      a.selectNodeContents(n);
      for (const r of a.getClientRects()) if (r.width > 2 && r.right > 0 && r.bottom > 0 && r.left < g && r.top < h) l.push(r);
    }
    for (const k of kutular) { const r = k.isConnected && k.querySelector("textarea").getBoundingClientRect(); if (r && r.width) l.push(r); }
    return l;
  }
  // Cheapest way on a grid (text is expensive, not forbidden), pulled straight and rounded. Returns points with their distance.
  function yolBul(a, b, yaricap) {
    const w = Math.ceil(innerWidth / HUCRE) + 1, h = Math.ceil(innerHeight / HUCRE) + 1, pahali = new Uint8Array(w * h), hu = v => Math.floor(v / HUCRE);
    for (const r of yaziKutulari()) for (let y = Math.max(0, hu(r.top - yaricap)); y <= Math.min(h - 1, hu(r.bottom + yaricap)); y++) for (let x = Math.max(0, hu(r.left - yaricap)); x <= Math.min(w - 1, hu(r.right + yaricap)); x++) pahali[y * w + x] = 1;
    const yer = p => sinir(hu(p.y), 0, h - 1) * w + sinir(hu(p.x), 0, w - 1), bas = yer(a), son = yer(b), g = new Float32Array(w * h).fill(1e9), once = new Int32Array(w * h).fill(-1), yigin = [[0, bas]]; g[bas] = 0;
    const it = e => { let i = yigin.push(e) - 1; while (i) { const u = (i - 1) >> 1; if (yigin[u][0] <= e[0]) break; yigin[i] = yigin[u]; i = u; } yigin[i] = e; };
    const cek = () => { const ilk = yigin[0], e = yigin.pop(); if (yigin.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= yigin.length) break; if (c + 1 < yigin.length && yigin[c + 1][0] < yigin[c][0]) c++; if (yigin[c][0] >= e[0]) break; yigin[i] = yigin[c]; i = c; } yigin[i] = e; } return ilk; };
    const kalan = i => Math.hypot(i % w - son % w, Math.floor(i / w) - Math.floor(son / w));
    while (yigin.length) {
      const i = cek()[1]; if (i === son) break; const x = i % w, y = (i - x) / w;
      for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) {
        const nx = x + dx, ny = y + dy; if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        const n = ny * w + nx, m = g[i] + Math.hypot(dx, dy) * (pahali[n] ? 16 : 1); if (m < g[n] - 1e-4) { g[n] = m; once[n] = i; it([m + kalan(n), n]); }
      }
    }
    let p = []; for (let i = son; i >= 0; i = once[i]) p.unshift([(i % w + .5) * HUCRE, (Math.floor(i / w) + .5) * HUCRE]);
    p[0] = [a.x, a.y]; p[p.length > 1 ? p.length - 1 : 1] = [b.x, b.y];
    const engel = (u, v) => { const n = Math.ceil(Math.hypot(v[0] - u[0], v[1] - u[1]) / 7); let t = 0; for (let i = 0; i <= n; i++) t += pahali[yer({ x: kar(u[0], v[0], i / n || 0), y: kar(u[1], v[1], i / n || 0) })]; return t; };
    const duz = [p[0]]; for (let i = 0; i < p.length - 1;) { let j = p.length - 1; while (j > i + 1 && engel(p[i], p[j]) > p.slice(i, j).reduce((t, q, k) => t + engel(q, p[i + k + 1]), 0) * .5) j--; duz.push(p[j]); i = j; }
    let c = duz; for (let t = 0; t < 3; t++) c = c.flatMap((q, i) => i === c.length - 1 ? [q] : [...(i ? [] : [q]), ...(c.length > 2 ? [[kar(q[0], c[i + 1][0], i ? .25 : .5), kar(q[1], c[i + 1][1], i ? .25 : .5)], [kar(q[0], c[i + 1][0], .75), kar(q[1], c[i + 1][1], .75)]] : [])]);
    let boy = 0; const yol = c.map((q, i) => { if (i) boy += Math.hypot(q[0] - c[i - 1][0], q[1] - c[i - 1][1]); return [q[0], q[1], boy]; });
    return { boy, yazida: engel, al(k) { const m = k * boy; let i = 1; while (i < yol.length - 1 && yol[i][2] < m) i++; const u = yol[i - 1], v = yol[i], t = sinir((m - u[2]) / (v[2] - u[2] || 1), 0, 1); return [kar(u[0], v[0], t), kar(u[1], v[1], t)]; } };
  }

  /* ---------- 4. One Mim ---------- */
  // The eyes in the message box follow the pointer. One light loop for all boxes: events only store the place, a frame applies it,
  // and the loop sleeps when every eye has arrived.
  const IZ = { fare: null, hareket: 0, kare: 0, onceki: 0 };
  function izUyan() { if (!IZ.kare) { IZ.onceki = performance.now(); IZ.kare = requestAnimationFrame(izKare); } }
  function izKare(t) {
    IZ.kare = 0; const dt = Math.min(64, t - IZ.onceki); IZ.onceki = t; let surer = false;
    for (const k of kutular) { if (!k.isConnected) kutular.delete(k); else if (k.mimKutu.izle(dt)) surer = true; }
    if (surer) IZ.kare = requestAnimationFrame(izKare);
  }
  addEventListener("pointermove", e => { IZ.fare = { x: e.clientX, y: e.clientY }; IZ.hareket = performance.now(); izUyan(); }, { passive: true });
  document.documentElement.addEventListener("mouseleave", () => { IZ.fare = null; izUyan(); });
  addEventListener("resize", izUyan); addEventListener("scroll", izUyan, true);

  const DUZ = { r: 0, s: 1, yon: 1, ex: 1, ey: 1, goz: 1, r1: 0, r2: 0, h1: 0, say: 0, ara: 0, sal: 0 };
  let sakinSecim = null;
  const azHareket = matchMedia("(prefers-reduced-motion:reduce)"), sakinMi = () => sakinSecim ?? azHareket.matches;
  const sakinIsle = () => { document.documentElement.classList.toggle("mim-sakin", sakinMi()); izUyan(); };
  azHareket.addEventListener("change", sakinIsle);

  const kutular = new Set(), mimler = new Set();
  const logoBak = () => {}; // the logo is plain now; kept so the calls below stay as they are

  function olustur({ katman = document.body, ev = null } = {}) {
    stilKoy(); sakinIsle();
    let kutu, logo, evi;
    const evKoy = e => { evi = e?.el || e; if (evi?.mimLogo) evi = null; kutu = evi?.mimKutu ? evi : null; logo = null; }; // a logo is not a home
    evKoy(ev);
    const sahne = document.createElementNS(NS, "svg"); sahne.setAttribute("class", "mim-sahne"); sahne.setAttribute("aria-hidden", "true"); sahne.toggleAttribute("hidden", true);
    sahne.innerHTML = `<path class="mim-merdiven" opacity="0"/><path class="mim-uzuv mim-bag" stroke-width="3"/><path class="mim-dolu mim-serit"/><g class="kok"><g class="uzuvlar"></g>${"<path class='mim-dolu'/>".repeat(3)}<path class="mim-ic"/><g class="gz"><rect class="mim-goz"/><rect class="mim-goz"/></g>${elHtml}${elHtml}</g>`;
    document.body.append(sahne);
    const $ = s => sahne.querySelector(s), M = { kok: $(".kok"), uz: $(".uzuvlar"), parca: [2, 0, 1].map(i => [...sahne.querySelectorAll(".kok>.mim-dolu")][i]), ic: $(".kok>.mim-ic"), gz: $(".gz"), goz: [...sahne.querySelectorAll(".mim-goz")], el: [...sahne.querySelectorAll(".mim-el")], merdiven: $(".mim-merdiven"), serit: $(".mim-serit"), bag: $(".mim-bag") };

    let S = { x: 0, y: 0, faz: 0, ...DUZ, ...al("cubuk") }, yerde = "ev", gecis = null, bekleyen = null, saat = 0, no = 0, coz = null, son = null, sekilAdi = "cubuk", suan = "", sonIs = null, ertelenen = null, surdur = 0, bag = null, koltuk = null, soz = null, onceki = 0, kareNo = 0, kapandi = false, parcalar = null; // parcalar: [x, y, w, h] of the pieces he has burst into
    let belirecek = false; // no home: he starts as a speck at the place of his work
    let capaEl = null, capaIlk = { x: 0, y: 0 }, O = { x: 0, y: 0 }, kayar = false; // O: how far the target has scrolled since Mim set out
    const J = { a: 0, b: 0, va: 0, vb: 0 }, G = { x: 0, y: 0, hedef: null, kirp: 1500, kapak: 1 }, fare = { x: -999, y: -999 };
    const ben = { hiz: 1 };

    /* places */
    // A page may redraw its list while he is there. An element that is gone measures 0, 0 (the corner of the logo), so its last place counts.
    const sonYer = new WeakMap(), ham = e => { const r = e.getBoundingClientRect(); if (r.width || r.height) { sonYer.set(e, r); return r; } return sonYer.get(e) || r; };
    const ekranda = e => { const r = e?.isConnected && e.getBoundingClientRect(); return !!r && r.width > 0 && r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight; };
    const yer = e => { const r = ham(e), sol = r.left - O.x, ust = r.top - O.y; return { sol, ust, sag: sol + r.width, alt: ust + r.height, w: r.width, h: r.height, x: sol + r.width / 2, y: ust + r.height / 2 }; };
    const alan = () => { const r = ham(katman === document.body ? document.documentElement : katman); return { sol: Math.max(0, r.left) - O.x, ust: Math.max(0, r.top) - O.y, sag: Math.min(innerWidth, r.right) - O.x, alt: Math.min(innerHeight, r.bottom) - O.y }; };
    const gorunur = e => { const r = yer(e), a = alan(); return r.w > 0 && r.sag > a.sol && r.sol < a.sag && r.alt > a.ust && r.ust < a.alt; };
    function capa(e) { S = { ...S, x: S.x + O.x, y: S.y + O.y }; O = { x: 0, y: 0 }; capaEl = e; if (e) { const r = ham(e); capaIlk = { x: r.left, y: r.top }; if (belirecek) { belirecek = false; S = { ...S, x: r.left + r.width / 2, y: r.top + r.height / 2 }; } } }
    // The best of several places [x, y] for a figure that needs the box [dx, dy, w, h] around its origin.
    function enIyi(adaylar, [dx, dy, w, h]) {
      const yz = yaziKutulari(), a = alan(); let en = null, puan = 1e9;
      adaylar.forEach(([x, y], i) => {
        const l = x + dx, t = y + dy, kes = (r1, r2, a1, a2) => Math.max(0, Math.min(r2, a2) - Math.max(r1, a1));
        let p = i * 40 + (w * h - kes(l, l + w, a.sol, a.sag) * kes(t, t + h, a.ust, a.alt)) * 3;
        for (const r of yz) p += kes(l, l + w, r.left - O.x, r.right - O.x) * kes(t, t + h, r.top - O.y, r.bottom - O.y);
        if (p < puan) { puan = p; en = { x, y }; }
      });
      return en;
    }
    const govdeAl = () => { const r = evi && evi.isConnected ? yer(evi) : null; return r && r.w ? r : null; };
    const evNokta = () => { if (kutu) { const g = yer(kutu.querySelector(".gozler")); return { x: g.x, y: g.y, s: 1 }; } const r = govdeAl(); if (!r) return null; return { x: r.x, y: r.y, s: r.w / 96 }; };
    const evUstu = (h = 15) => { const r = govdeAl(), e = evNokta(); if (kutu && r) return enIyi([0, 36].flatMap(u => [r.sag - 62, r.x, r.sol + 74].map(x => [x, r.ust - h - u])), [-68, -h, 142, h * 2 - 2]); if (e) return e; const t = capaEl && yer(capaEl); return t ? { x: t.x, y: t.ust - h - 30, s: 1 } : { x: S.x, y: S.y }; };

    /* clock */
    function git(ms, sek, ek = {}, { egri = YUMUSAK, erken = 1, yol = null } = {}) {
      if (sek) sekilAdi = sek;
      const sonra = { ...S, ...(sek ? { ...DUZ, ...al(sek) } : {}), ...ek };
      return new Promise(bitti => { gecis = { once: S, sonra, t: 0, ms, egri, erken, yol, bitti }; });
    }
    const bekle = (ms, her) => new Promise(bitti => { bekleyen = { t: 0, ms, her, bitti }; });
    function karistir(g, u) {
      const k = g.egri(u), kb = g.erken === 1 ? k : AKIS(Math.min(1, u / g.erken)), a = g.once, b = g.sonra, yeni = {}, bicim = al("top");
      for (const n in b) yeni[n] = typeof b[n] === "string" ? b[n] || a[n] : n === "p" ? a.p.map((q, i) => q.map((v, j) => kar(v, b.p[i][j], kb))) : kar(a[n], b[n], n in bicim ? kb : k);
      if (g.yol) [yeni.x, yeni.y] = g.yol.al(k);
      return yeni;
    }
    function canlan(dt, vx, vy) { // soft body, gaze, blinking
      const v = Math.hypot(vx, vy), u = .1 * (1 - Math.exp(-v / 1.2)), c = v ? (vx * vx - vy * vy) / (v * v) : 0, s = v ? 2 * vx * vy / (v * v) : 0;
      for (let kalan = dt; kalan > 0; kalan -= 4) { const h = Math.min(4, kalan) / 1000; J.va += ((u * c - J.a) * 1500 - J.va * 26) * h; J.vb += ((u * s - J.b) * 1500 - J.vb * 26) * h; J.a = sinir(J.a + J.va * h, -.13, .13); J.b = sinir(J.b + J.vb * h, -.13, .13); }
      const h = G.hedef, dx = h ? h.x - S.x : 0, dy = h ? h.y - S.y : 0, uz = Math.hypot(dx, dy) || 1, k = 1 - Math.exp(-dt / 60);
      G.x += (dx / uz - G.x) * k; G.y += (dy / uz - G.y) * k; G.kirp -= dt; G.kapak = G.kirp < 0 ? Math.max(.08, Math.abs(G.kirp + 75) / 75) : 1;
      if (G.kirp < -150) { G.kapak = 1; G.kirp = 2000 + Math.random() * 2500; }
    }
    function ilerle(gercek) {
      const dt = gercek * TEMPO * ben.hiz, x = S.x, y = S.y; saat += dt;
      if (yerde === "otur" && koltuk?.isConnected) ham(koltuk);
      if (capaEl?.isConnected && ekranda(capaEl)) { // follows a scrolled target; a sudden pan of the board is caught up smoothly
        const r = ham(capaEl), dx = r.left - capaIlk.x - O.x, dy = r.top - capaIlk.y - O.y, uzak = Math.hypot(dx, dy); kayar = uzak > 60 || (kayar && uzak > 1);
        const k = kayar ? 1 - Math.exp(-gercek / 90) : 1; O = { x: O.x + dx * k, y: O.y + dy * k };
      }
      if (gecis) { const g = gecis; g.t = Math.min(g.t + dt, g.ms); S = karistir(g, g.ms ? g.t / g.ms : 1); if (g.t >= g.ms) { S = g.yol ? { ...g.sonra, x: S.x, y: S.y } : g.sonra; gecis = null; g.bitti(); } }
      else if (bekleyen) { const b = bekleyen; b.t = Math.min(b.t + dt, b.ms); b.her?.(b.t / b.ms, b.t); if (b.t >= b.ms) { bekleyen = null; b.bitti(); } }
      if (dt > 0) canlan(dt, (S.x - x) / dt, (S.y - y) / dt);
      if (yerde === "sahne") boya();
    }
    const calisiyor = () => !kapandi && !sakinMi() && (yerde === "sahne" || gecis || bekleyen);
    function kare(t) { kareNo = 0; if (!calisiyor()) return; if (!ben.elle) ilerle(Math.min(50, t - onceki)); onceki = t; kareNo = requestAnimationFrame(kare); }
    const uyan = () => { if (!kareNo && calisiyor()) { onceki = performance.now(); kareNo = requestAnimationFrame(kare); } };

    /* drawing */
    function boya() {
      const kok = Math.sqrt(1 - J.a * J.a - J.b * J.b), yn = Math.sign(S.yon || 1) * Math.max(.2, Math.abs(S.yon)), doner = S.don > .5, cev = doner ? S.yon : 1, olc = doner ? 1 : yn;
      const gizli = capaEl && katman.contains(capaEl) && !gorunur(capaEl) && !gecis; M.kok.style.opacity = gizli ? 0 : 1;
      M.kok.setAttribute("transform", `translate(${S.x + O.x} ${S.y + O.y}) matrix(${(1 + J.a) / kok} ${J.b / kok} ${J.b / kok} ${(1 - J.a) / kok} 0 0) scale(${S.s * S.ex * olc} ${S.s * S.ey}) rotate(${S.r + (doner ? S.yon * 5 : 0)} 0 ${S.sal})`);
      const bas = `translate(0 ${-S.h1}) rotate(${S.r1} ${S.x1} ${S.y1})`;
      M.parca.forEach((e, i) => { e.setAttribute("d", yolYaz(S.p[i])); e.setAttribute("transform", i === 0 ? bas : i === 2 ? `rotate(${S.r2} ${S.x3} ${S.y3})` : ""); });
      M.parca[1].style.fill = S.gri > .02 ? `color-mix(in srgb,#76829a ${Math.round(S.gri * 100)}%,var(--mim,#1c2740))` : "";
      M.ic.setAttribute("d", S.icYol || "M0 0"); M.ic.style.opacity = S.icYol ? S.ic ** 6 : 0; M.ic.setAttribute("transform", S.icBas > .5 ? bas : ""); M.gz.setAttribute("transform", bas);
      M.goz.forEach((e, i) => { const g = 7 * S.gk, h = 13 * S.gk * Math.max(.1, S.goz * G.kapak), x = (S.g1 + S.g2) / 2 * cev + (i ? 1 : -1) * (S.g2 - S.g1) / 2 - g / 2 + G.x * S.bx * Math.sign(olc); e.setAttribute("x", x); e.setAttribute("y", S.gy + (i ? S.fark : 0) - h / 2 + G.y * S.by); e.setAttribute("width", g); e.setAttribute("height", h); e.setAttribute("rx", Math.min(g, h) / 2); });
      let mx = 0, my = 0; for (let i = 0; i < 2 * N; i += 2) { mx += S.p[0][i] / N; my += S.p[0][i + 1] / N; } // folded limbs hide in the body
      M.uz.innerHTML = S.uzuv && S.uz > .03 ? UZUV[S.uzuv](S.faz).map(([w, ...p]) => `<path class="mim-uzuv" stroke-width="${w * Math.min(1, .3 + S.uz)}" d="M${p.map(q => q.map((v, j) => kar(j ? my : mx, j ? v : v * cev, S.uz).toFixed(1)).join(" ")).join("L")}"/>`).join("") : "";
      M.el.forEach((e, i) => elYer(e, i ? 1 : -1, S));
      M.bag.setAttribute("d", bag ? "M" + bag.map(([x, y]) => `${(x + O.x).toFixed(1)} ${(y + O.y).toFixed(1)}`).join("L") : "");
      M.serit.setAttribute("d", parcalar ? parcalar.map(([x, y, w, h]) => { const r = Math.min(6, w / 2, h / 2).toFixed(1), l = (x - w / 2 + O.x).toFixed(1), t = (y - h / 2 + O.y + +r).toFixed(1), W = (w - 2 * r).toFixed(1), H = (h - 2 * r).toFixed(1); return `M${l} ${t}a${r} ${r} 0 0 1 ${r} -${r}h${W}a${r} ${r} 0 0 1 ${r} ${r}v${H}a${r} ${r} 0 0 1 -${r} ${r}h-${W}a${r} ${r} 0 0 1 -${r} -${r}Z`; }).join("") : "");
    }

    /* leaving and coming home */
    const evSakla = v => { if (kutu) kutu.classList.toggle("gozsuz", v); else if (evi && !logo) evi.style.visibility = v ? "hidden" : ""; izUyan(); };
    function sahneAc() { yerde = "sahne"; logoBak(); sahne.toggleAttribute("hidden", false); boya(); uyan(); }
    function kalk() {
      if (yerde === "sahne") return;
      const oteki = [...mimler].find(m => m !== kayit && m.sahnede()); // he is already out for another screen: the same Mim goes on from there
      if (oteki && yerde === "ev") { const [d, ad] = oteki.birak(); capa(null); S = d; sekilAdi = ad; Object.assign(J, { a: 0, b: 0, va: 0, vb: 0 }); evSakla(true); return sahneAc(); }
      Object.assign(J, { a: 0, b: 0, va: 0, vb: 0 }); capa(null);
      if (yerde === "otur") { const y = koltukYeri(); S = { ...S, ...DUZ, ...al("oturan"), x: y.x, y: y.y }; koltuk.classList.add("gitti"); }
      else if (kutu && govdeAl()) { const e = evNokta(); S = { ...S, ...DUZ, ...al("gozde"), ...e, goz: kutu.classList.contains("goz-kapali") ? .15 : 1 }; evSakla(true); }
      else { const e = evNokta(); belirecek = !e; S = { ...S, ...DUZ, ...al("cubuk"), ...(e || { x: innerWidth / 2, y: innerHeight / 2, s: .01 }) }; evSakla(true); }
      G.x = G.y = 0; sahneAc();
    }
    const bak = (x, y) => { G.hedef = x === undefined ? null : { x, y }; };
    const yolAl = (x, y, r) => { const p = yolBul({ x: S.x + O.x, y: S.y + O.y }, { x: x + O.x, y: y + O.y }, r), ox = O.x, oy = O.y; return { boy: p.boy, al: k => { const q = p.al(k); return [q[0] - ox, q[1] - oy]; } }; };
    // Rolls into a small ball, goes around the text, lands and opens into the shape.
    async function uc(sek, x, y, ek = {}, topY = 16) {
      bak(x, y); const yol = yolAl(x, y - topY, 12); await git(280 + yol.boy * .48, "top", { x, y: y - topY, s: .72, yon: S.yon }, { erken: Math.min(.5, 160 / (280 + yol.boy * .48)), yol });
      S = { ...S, yon: ek.yon ?? 1 }; await git(50, null, { ex: 1.08, ey: .88 }, { egri: CIK }); await git(230, sek, { x, y, ...ek }, { egri: CIK });
    }
    async function don() {
      kalk(); capa(evi); const e = evNokta();
      if (!e) { await git(180, null, { s: .01 }); } else {
        bak(e.x, e.y + 100); const yol = yolAl(e.x, e.y, 12); await git(280 + yol.boy * .48, "top", { x: e.x, y: e.y, s: .72, yon: S.yon }, { erken: .4, yol }); S = { ...S, yon: 1 };
        await git(kutu ? 120 : 230, kutu ? "gozde" : "cubuk", { ...e, goz: kutu?.classList.contains("goz-kapali") ? .15 : 1 }, { egri: CIK });
        if (kutu) { kutu.classList.remove("yaylan"); void kutu.offsetWidth; kutu.classList.add("yaylan"); } else { bak(); await git(60, null, { ex: 1.06, ey: .88 }, { egri: CIK }); await git(120, null, { ex: 1, ey: 1 }); }
      }
      dinlen();
    }
    function dinlen() { yerde = "ev"; sahne.toggleAttribute("hidden", true); evSakla(false); capa(null); if (!ertelenen) koltugaBak(); }
    // The lawyer writes: Mim is back in the box within 0.3 seconds, whatever he was doing. A waiting event goes on when the writing pauses.
    function yazildi() {
      clearTimeout(surdur); if (ertelenen) surdur = setTimeout(surdurYap, 2500);
      if (yerde === "ev" || suan === "hizli" || suan === "senaryo" || sakinMi()) return;
      const bekleyenIs = DONGU.has(suan) && suan !== "onayBekle" && suan !== "gunBitti" ? sonIs : null; if (bekleyenIs) oldu(); kalk(); const n = kes(); suan = "hizli"; ertelenen = bekleyenIs; if (ertelenen) surdur = setTimeout(surdurYap, 2500);
      capa(evi); const e = evNokta(), G1 = TEMPO * ben.hiz; if (!e) return dinlen(); const yol = yolAl(e.x, e.y, 12);
      git(240 * G1, "gozde", { ...e, yon: S.yon, goz: kutu.classList.contains("goz-kapali") ? .15 : 1 }, { egri: t => 1 - (1 - t) * (1 - t), erken: .35, yol }).then(() => { if (n === no) { suan = ""; dinlen(); } }); uyan();
    }
    const surdurYap = () => { const e = ertelenen; ertelenen = null; if (e && !kapandi && yerde === "ev") ben.yap(...e); };
    const koltukYeri = () => { const r = yer(koltuk); return { x: r.sol + OTUR.x, y: r.ust + OTUR.y, taban: r.ust + 104 }; };
    function koltugaBak(hedef) { // the sitting drawing lives in the page, so it scrolls with the talk
      if (hedef) { if (koltuk && !hedef.contains(koltuk)) { koltuk.remove(); soz?.remove(); } if (!koltuk?.isConnected) { const s = document.createElement("template"); s.innerHTML = DUSUNEN; koltuk = s.content.firstChild; koltuk.classList.add("gitti"); hedef.prepend(koltuk); soz = document.createElement("span"); soz.className = "mim-soz"; koltuk.after(soz); } }
      else if (koltuk && yerde === "ev") { koltuk.remove(); soz?.remove(); koltuk = soz = null; }
    }

    /* walking */
    async function yuru(x, hizi, kokla) {
      const x0 = S.x, f0 = S.faz, yol = Math.abs(x - x0); if (yol < 3) return; const yn = x > x0 ? 1 : -1;
      if (Math.sign(S.yon) !== yn) await git(120, null, { yon: yn }); bak(x + yn * 60, S.y);
      await bekle(yol / hizi * 1000, o => { S.x = kar(x0, x, AKIS(o) * .4 + o * .6); S.faz = f0 + Math.abs(S.x - x0) / 8.5; if (kokla) { const g = Math.min(1, o * 6, (1 - o) * 6); S.r1 = (Math.sin(S.faz * .5) * 5 + 4) * g; S.r2 = Math.sin(S.faz * .8) * 10 * g; } });
    }
    async function atla(x, y) { // jumps with the shape he has, around the text
      const yn = x > S.x ? 1 : -1; bak(x, y); if (sekilAdi === "kopek" && Math.sign(S.yon) !== yn) await git(110, null, { yon: yn });
      await git(70, null, { ey: .9, ex: 1.05, r1: 0, r2: 0 }, { egri: CIK }); S.y -= 24; const yol = yolAl(x, y - 24, 20); S.y += 24;
      const ms = 240 + yol.boy * .6; await bekle(ms, o => { const [a, b] = yol.al(AKIS(o) * .5 + o * .5); S.x = a; S.y = b + 24 - Math.sin(Math.PI * o) * 14; S.ex = kar(1.05, 1, Math.min(1, o * 4)); S.ey = kar(.9, 1, Math.min(1, o * 4)); });
      S = { ...S, x, y };
    }
    const kokla = ms => bekle(ms, (o, t) => { const g = Math.min(1, t / 150, (ms - t) / 150); S.r1 = (6 + Math.sin(t / 70) * 4) * g; S.r2 = Math.sin(t / 60) * 14 * g; });
    // A floor for a standing figure: the upper edge of the paper, else below it, else its empty bottom.
    const zemin = (e, w, h) => { const r = yer(e), a = alan(), x = sinir(r.x, a.sol + w / 2, a.sag - w / 2); return enIyi([[x, r.ust], [x, r.alt + h + 2], [x, r.alt - 4], [x, a.alt - 6]], [-w / 2, -h, w, h]).y; };
    const isaretle = (...l) => { for (const e of isaretli) e.classList.remove("mim-bakilan"); isaretli = l.filter(Boolean); for (const e of isaretli) e.classList.add("mim-bakilan"); };
    let isaretli = [];

    /* ---------- 5. Events ---------- */
    const DONGU = new Set(["dusun", "uzunDusun", "ara", "oku", "karsilastir", "hesapla", "onayBekle", "gunBitti"]);
    const OLAY = {
      // Rolls up, bursts into pieces, and every piece covers one place at the same moment. Takes at most 1.2 seconds
      // whatever the number: all pieces are one path, places outside the view are finished without a piece.
      async tara({ hedefler, her }) {
        const l = hedefler.filter(Boolean); let i = 0; son = () => { parcalar = null; for (; i < l.length; i++) her(l[i], i); };
        const a = alan(), kutular = e => [...e.getClientRects()].map(c => ({ x: c.left - O.x, y: c.top - O.y, w: c.width, h: c.height })).filter(k => k.w > 1 && k.x + k.w > a.sol && k.x < a.sag && k.y + k.h > a.ust && k.y < a.alt);
        const ilk = l.find(e => gorunur(e)); if (!ilk) return bitir();
        kalk(); capa(ilk); const yerler = l.flatMap(kutular), orta = f => yerler.reduce((t, k) => t + f(k), 0) / yerler.length, cx = orta(k => k.x + k.w / 2), cy = orta(k => k.y + k.h / 2), G1 = TEMPO * ben.hiz; // G1: these times are real, not scaled
        bak(cx, cy); await git(330 * G1, "top", { x: cx, y: cy, s: 1, yon: 1 }, { erken: .5 }); await git(80 * G1, null, { ex: 1.22, ey: 1.16 }, { egri: CIK });
        // the piece nearest to the middle keeps the eyes
        const goz = yerler.reduce((m, k, n) => { const u = Math.hypot(k.x + k.w / 2 - cx, k.y + k.h / 2 - cy); return u < m[0] ? [u, n] : m; }, [1e9, 0])[1], gk = yerler[goz], gs = Math.min(gk.h / 30, gk.w / 88);
        const uzak = Math.max(1, ...yerler.map(k => Math.hypot(k.x - cx, k.y - cy))), yay = yerler.map((k, n) => ({ gec: .16 * Math.hypot(k.x - cx, k.y - cy) / uzak, yan: (n % 2 ? 1 : -1) * (10 + n * 7 % 16) }));
        const ciz = o => { parcalar = yerler.map((k, n) => { const t = sinir((o - yay[n].gec) / (1 - yay[n].gec), 0, 1), u = 1 - (1 - t) ** 3, b = AKIS(sinir((t - .35) / .65, 0, 1)), hx = k.x + k.w / 2, hy = k.y + k.h / 2, uz = Math.hypot(hx - cx, hy - cy) || 1, e = Math.sin(Math.PI * u) * yay[n].yan; return [kar(cx, hx, u) - (hy - cy) / uz * e, kar(cy, hy, u) + (hx - cx) / uz * e, kar(13, k.w, b), kar(13, k.h, b)]; }); };
        ciz(0); const g = git(110 * G1, "cubuk", { x: cx, y: cy, s: .32 }, { egri: CIK }); await g; bak();
        const s0 = S.s; await bekle(400 * G1, o => { ciz(o); const p = parcalar[goz]; S.x = p[0]; S.y = p[1]; S.s = kar(s0, gs, o); });
        // everything is covered: the page changes under the pieces, which slide to the new lines and let go
        const hedefG = l.filter(e => gorunur(e)); bitir(); const eski = parcalar = yerler.map(k => [k.x + k.w / 2, k.y + k.h / 2, k.w, k.h]), yeni = hedefG.flatMap(kutular).map(k => [k.x + k.w / 2, k.y + k.h / 2, k.w, k.h]), esit = yeni.length === eski.length;
        await bekle(150 * G1, o => { const u = AKIS(o); parcalar = esit ? eski.map((k, n) => k.map((v, m) => kar(v, yeni[n][m], u))) : yeni; if (parcalar[goz]) { S.x = parcalar[goz][0]; S.y = parcalar[goz][1]; } }); parcalar = null;
      },
      async onayBekle() {
        kalk(); capa(evi); const e = evUstu(23), k = kutu ? 1.5 : e.s || 1; await git(kutu ? 420 : 240, "utangac", { x: e.x, y: e.y, s: k });
        const yakin = () => { const r = ham(M.kok); return Math.hypot(fare.x - r.x - r.width / 2, fare.y - r.y - r.height / 2) < r.width * .8; };
        await bekle(260); let tur = 0;
        for (;;) {
          if (!yakin()) { await git(190, null, { ara: 1, r: -3, goz: .95 }); for (let t = 0; t < 9 && !yakin(); t++) { bak(S.x + (t % 6 < 3 ? -200 : 200), S.y + 40); await bekle(150); } }
          bak(); if (S.ara) { await git(70, null, { ara: 0, r: 0, ex: 1.05, ey: .9 }, { egri: CIK }); await git(110, null, { ex: 1, ey: 1 }); }
          if (!tur++) oldu(); await bekle(900 + Math.min(tur, 4) * 500);
        }
      },
      async onaylandi() { if (sekilAdi !== "utangac" || yerde !== "sahne") { kalk(); capa(evi); const e = evUstu(23); await git(260, "utangac", { x: e.x, y: e.y, s: kutu ? 1.5 : e.s }); } await git(240, "cubuk", { s: S.s }); oldu(); for (const h of [12, 5]) { const y = S.y; await git(110, null, { y: y - h, ey: 1.05, ex: .97 }, { egri: CIK }); await git(90, null, { y, ey: .92, ex: 1.05 }, { egri: IN }); } await git(80, null, { ex: 1, ey: 1 }); },
      // Carries the message from the box to its balloon.
      async tasi({ hedef, her }) {
        hedef.style.visibility = "hidden"; son = () => { hedef.style.visibility = ""; her(hedef, 0); }; kalk(); capa(hedef);
        await null; if (kutu && govdeAl()) S = { ...S, ...evNokta() }; // the box has been emptied meanwhile and is smaller
        const r = yer(hedef); bak(r.x, r.y); await git(90, null, { ex: 1.06, ey: .9 }, { egri: CIK });
        const yol = yolAl(r.x, r.y, 12); await git(280 + yol.boy * .5, "top", { x: r.x, y: r.y, s: .72 }, { erken: .4, yol }); await git(110, "cubuk", { s: .8 }, { egri: CIK }); bitir(); if (!sakinMi()) hedef.animate([{ transform: "scale(.3)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 260, easing: "cubic-bezier(.2,.9,.3,1)" });
        await git(130, null, { y: r.alt + 18 }, { egri: CIK });
      },
      async dusun({ hedef }) {
        if (!hedef && !koltuk?.isConnected) return OLAY.dusunEvde(); const zaten = yerde === "otur" && (!hedef || hedef.contains(koltuk));
        if (!zaten) { kalk(); koltugaBak(hedef || koltuk.parentElement); capa(koltuk); const y = koltukYeri(); await uc("oturan", y.x, y.y, {}, 0); koltuk.classList.remove("gitti"); ham(koltuk); yerde = "otur"; sahne.toggleAttribute("hidden", true); sekilAdi = "oturan"; }
        oldu(); await bekle(1e9);
      },
      async dusunEvde() { if (!evi) return; kalk(); capa(evi); const e = evUstu(0); await uc("yuruyen", e.x, e.y); oldu(); for (;;) { await yuru(e.x + 70, 46); await yuru(e.x, 46); } },
      // Walks round his books with his hands behind him.
      async uzunDusun({ hedef }) {
        if (!hedef && !koltuk?.isConnected) return OLAY.dusunEvde(); kalk(); koltugaBak(hedef || koltuk.parentElement); capa(koltuk);
        const y = koltukYeri(), konum = q => ({ x: y.x + 10 + 44 * Math.sin(q), y: y.taban + 1 + 11 * Math.cos(q), s: .84 + .08 * Math.cos(q), yon: sinir(Math.cos(q) * 3.2, -1, 1) }); let q0 = -.4;
        await uc("yuruyen", konum(q0).x, konum(q0).y, konum(q0)); const f0 = S.faz;
        for (let tur = 0; ; tur++) { await bekle(2300, o => { const q = q0 + o * pi2; Object.assign(S, konum(q)); S.faz = f0 + (q - q0) * 5; G.hedef = { x: S.x + S.yon * 60, y: S.y + 20 }; }); if (!tur) oldu(); }
      },
      // Dog: strolls over the papers until the right one is known, then stays there.
      async ara({ hedef, hedefler }) {
        const gez = hedefler.filter(e => e && e !== hedef && gorunur(e)), dur = hedef && gorunur(hedef) ? hedef : null; if (!gez.length && !dur) return OLAY.dusunEvde();
        const kopekti = sekilAdi === "kopek" && yerde === "sahne"; kalk(); let ilk = !kopekti;
        const kon = async e => { isaretle(e); capa(e); const r = yer(e), y = zemin(e, 100, 62), a = r.sol + 52, b = r.sag - 52, sagdan = S.x > r.x, bas = b < a ? r.x : sagdan ? b : a, bit = b < a ? r.x : sagdan ? a : b; if (ilk) { await uc("kopek", bas, y, { yon: sagdan ? -1 : 1 }); ilk = false; } else await atla(bas, y); return bit; };
        if (!kopekti || !dur) for (let tur = 0; tur === 0 || !dur; tur++) { for (const e of gez) if (e.isConnected) await yuru(await kon(e), 210, true); if (!tur && !dur) oldu(); if (gez.length < 2) await kokla(900); }
        const bit = await kon(dur); await yuru(kar(S.x, bit, .45), 170, true); await kokla(320);
        const r = yer(dur); bak(r.x, r.ust - 300); await git(110, null, { r1: -20, h1: 1 }, { egri: CIK }); await bekle(380, o => { S.r2 = Math.sin(o * Math.PI * 8) * 20 * (1 - o); }); await git(140, null, { r1: 0, h1: 0 }); oldu(dur);
        for (;;) { bak(r.x, r.y); await bekle(900); await kokla(1100); }
      },
      // Bookworm with glasses: creeps down along the margin.
      async oku({ hedef }) {
        kalk(); capa(hedef); isaretle(hedef); const r = yer(hedef), a = alan(), ust = Math.max(r.ust + 28, a.ust + 80), alt = Math.max(ust + 20, Math.min(r.alt, a.alt) - 18);
        const k = enIyi([[r.sag + 18, ust], [r.sol - 18, ust], [r.sag - 16, ust], [r.sol + 16, ust]], [-14, -60, 28, alt - ust + 76]), yn = k.x > r.x ? -1 : 1; await uc("kurt", k.x, ust, {}, 0);
        for (let tur = 0; ; tur++) { const y0 = S.y, y1 = tur % 2 ? ust : alt, ms = Math.max(1200, Math.abs(y1 - y0) * 16); await bekle(ms, (o, t) => { S.faz = t / 105; S.y = kar(y0, y1, AKIS(o) * .3 + o * .7) + Math.sin(S.faz) * 3 * Math.min(1, o * 8, (1 - o) * 8); G.hedef = { x: S.x + yn * (110 + Math.sin(t / 190) * 90), y: S.y + 30 }; }); if (!tur) oldu(); }
      },
      // Owl: turns its head between two papers, then changes sides.
      async karsilastir({ hedefler }) {
        const [a, b] = hedefler; if (!a || !b) return OLAY.oku({ hedef: a || b }); kalk(); isaretle(a, b); let ilk = true;
        for (let tur = 0; ; tur++) {
          const e = tur % 2 ? b : a, o = tur % 2 ? a : b; capa(e); const r = yer(e), q = yer(o), x = Math.abs(q.x - r.x) < 40 ? r.x : q.x > r.x ? r.sag - 40 : r.sol + 40, y = zemin(e, 54, 72);
          if (ilk) await uc("baykus", x, y); else await atla(x, y); ilk = false;
          for (const h of [q, r, q]) { bak(h === r ? S.x + (r.x - S.x) * 3 : h.x, h.ust + 60); await git(140, null, { r1: ((h === r ? r.x : h.x) > S.x ? 1 : -1) * 7 }); await bekle(420); }
          if (tur === 1) oldu();
        }
      },
      // Climbs his ladder beside the shelf.
      async kanun({ hedef, her }) {
        kalk(); capa(hedef); isaretle(hedef); const r = yer(hedef), boy = 128, y0 = sinir(r.alt - 8, alan().ust + boy + 40, alan().alt - 6), k = enIyi([[r.sol - 28, y0], [r.sag + 28, y0], [r.sol + 30, y0], [r.sag - 30, y0]], [-22, -boy - 30, 44, boy + 30]), x = k.x;
        const d = Array.from({ length: 5 }, (_, i) => `M-18 ${-14 - i * 24}H18`).join("") + `M-18 2V-${boy}M18 2V-${boy}`; M.merdiven.setAttribute("d", d); const koy = () => M.merdiven.setAttribute("transform", `translate(${x + O.x} ${y0 + O.y})`); koy();
        son = () => { M.merdiven.setAttribute("opacity", 0); her(hedef, 0); }; bekle(0); M.merdiven.setAttribute("opacity", 1); await uc("tirmanan", x, y0 - 6); bak(r.x, r.ust);
        await bekle(950, o => { koy(); S.y = kar(y0 - 6, y0 - 62, o); S.faz = o * Math.PI * 5; }); her(hedef, 0); oldu(); await bekle(700, o => { koy(); S.r = Math.sin(o * Math.PI) * 5 * (r.x > x ? 1 : -1); }); son = () => M.merdiven.setAttribute("opacity", 0); bitir();
      },
      async hesapla({ hedef }) {
        kalk(); if (hedef && !koltuk?.isConnected) koltugaBak(hedef); let x, y; if (koltuk?.isConnected) { capa(koltuk); const k = koltukYeri(); x = k.x + 12; y = k.taban - 26; } else { capa(evi); const e = evUstu(20); x = e.x; y = e.y; } await uc("sayan", x, y, {}, 0);
        for (let tur = 0; ; tur++) { await bekle(1700, o => { S.say = Math.min(6, Math.floor(o * 7) + AKIS(sinir((o * 7 % 1) * 2, 0, 1))); G.hedef = { x: S.x + (S.say > 3 ? 60 : -60), y: S.y - 90 }; }); if (!tur) oldu(); await git(200, null, { say: 0 }); }
      },
      // Pencil: writes the lines of the target.
      async yaz({ hedef, hedefler, her }) {
        const l = hedef ? [hedef] : hedefler; let i = 0; const gizle = e => { e.style.clipPath = "inset(0 0 100% 0)"; }; l.forEach(gizle); son = () => { for (; i < l.length; i++) { l[i].style.clipPath = ""; her(l[i], i); } };
        kalk(); let ilk = true;
        for (; i < l.length; i++) {
          const e = l[i]; capa(e); const k = yer(e), a = document.createRange(); a.selectNodeContents(e); const satir = []; for (const c of a.getClientRects()) { const s = satir.at(-1), t = c.top - O.y, b = c.bottom - O.y; if (s && t < s.alt - 4) { s.sag = Math.max(s.sag, c.right - O.x); s.alt = Math.max(s.alt, b); } else satir.push({ sol: c.left - O.x, sag: c.right - O.x, ust: t, alt: b }); }
          for (const s of satir) {
            if (ilk) { await uc("kalem", s.sol, s.alt - 3, { s: .9 }, 0); ilk = false; } else await git(110, null, { x: s.sol, y: s.alt - 3, r: 0 }); bak(s.sag, s.ust - 40); const u = s.ust - k.ust, b = s.alt - k.ust;
            await bekle(sinir((s.sag - s.sol) * 2.6, 160, 900), (o, t) => { S.x = kar(s.sol, s.sag, o); S.y = s.alt - 3 - Math.abs(Math.sin(t / 34)) * 4 * Math.min(1, (1 - o) * 8); S.r = Math.sin(t / 48) * 2.5 * Math.min(1, o * 8, (1 - o) * 8); const x = S.x - k.sol; e.style.clipPath = `polygon(-9px -9px,9999px -9px,9999px ${u}px,${x}px ${u}px,${x}px ${b}px,-9px ${b}px)`; });
          }
          e.style.clipPath = ""; her(e, i);
        }
        son = null;
      },
      // Brings the note, becomes a round pin, fixes it, leaves a pin without eyes.
      async not({ hedef, her }) {
        const r0 = ham(hedef), es = hedef.cloneNode(true); es.classList.add("mim-tasinan", "mim-ignesiz"); es.style.cssText += `;left:0;top:0;right:auto;bottom:auto;width:${hedef.offsetWidth}px;height:${hedef.offsetHeight}px;translate:none;rotate:none;transform-origin:0 0;`; const k = r0.width / hedef.offsetWidth; // the board may be zoomed
        hedef.style.visibility = "hidden"; son = () => { es.remove(); hedef.style.visibility = ""; her(hedef, 0); }; kalk(); capa(hedef); const r = yer(hedef), e = evUstu(15), koy = (x, y, aci = 0) => { es.style.transform = `translate(${x + O.x}px,${y + O.y}px) rotate(${aci}deg) scale(${k}) translate(-50%)`; };
        bak(r.x, r.ust); await git(300, "cubuk", { x: e.x, y: e.y, s: 1 }, { egri: CIK, yol: yolAl(e.x, e.y, 14) }); es.style.opacity = 0; koy(S.x, S.y + 15); document.body.append(es); await git(110, null, { ex: 1.08, ey: .85 }, { egri: CIK });
        const yol = yolAl(r.x, r.ust - 15, 16), ms = 420 + yol.boy * .5, x1 = r.x, once = S; let acildi = null;
        await bekle(ms, o => { const k = YUMUSAK(o), [x, y] = yol.al(k), u = sinir((o - .55) / .4, 0, 1); if (u) { acildi ??= { once: { ...S }, sonra: { ...S, ...DUZ, ...al("igne") }, egri: AKIS, erken: 1 }; S = karistir(acildi, u); } else { S.ex = kar(1.08, 1, Math.min(1, o * 5)); S.ey = kar(.85, 1, Math.min(1, o * 5)); } S.x = x; S.y = y + 14 * AKIS(u) ; koy(x, y + 15, -3 * Math.sin(Math.PI * o)); es.style.opacity = sinir((o - .12) / .18, 0, 1); });
        sekilAdi = "igne"; bak(x1, r.ust + 200); await git(80, null, { y: r.ust + 9 }, { egri: IN }); koy(r.x, r.ust); await git(60, null, { ex: 1.16, ey: .84, goz: .7 }, { egri: CIK }); await git(120, null, { ex: 1, ey: 1, goz: 1 });
        await bekle(240, o => { koy(r.x, r.ust, Math.sin(o * pi2) * 1.8 * (1 - o)); }); bak(r.x - 60, r.ust + 60); await bekle(200); bitir(); await git(120, null, { y: r.ust - 8, ey: 1.08, ex: .94 }, { egri: CIK });
      },
      // Pulls a string from pin to pin, around the notes and never over their text.
      async bagla({ hedefler, her }) {
        const [a, b] = hedefler; son = () => her(a, 0); if (!a || !b) return bitir(); kalk(); capa(a); const p = yer(a), q = yer(b), ust = 15;
        await uc("top", p.x, p.ust - ust, { s: .62 }, 0); bak(q.x, q.ust); const yol = yolAl(q.x, q.ust - ust, 16), iz = [[p.x, p.ust]]; bag = iz;
        await bekle(260 + yol.boy * .9, o => { const [x, y] = yol.al(AKIS(o)); S.x = x; S.y = y; iz.push([x, y]); });
        iz.push([q.x, q.ust]); bitir(); await git(70, null, { ex: 1.12, ey: .84 }, { egri: CIK }); await git(120, null, { ex: 1, ey: 1 }); bag = null;
      },
      async hatirlat({ hedef }) { kalk(); capa(hedef); const r = yer(hedef), k = enIyi([[r.sag - 34, r.ust - 30], [r.sag + 36, r.y], [r.sol - 36, r.y], [r.sag - 34, r.y]], [-30, -34, 60, 66]); await uc("zil", k.x, k.y, { sal: -30 }, 0); bak(r.x, r.y); oldu(); await bekle(900, o => { const a = Math.sin(o * Math.PI * 7) * 16 * (1 - o); S.r = a; S.r2 = -a * 1.2; }); },
      // Tick: hops, then sinks into the circle of the row.
      async bitti({ hedef, her }) {
        son = () => her(hedef, 0); kalk(); capa(hedef); const r = yer(hedef), x = r.w < 40 ? r.x : r.sol + 12, y = r.y; await uc("onay", x, y - 4, { s: .62 }, 0); bak(r.sag, y);
        for (const [h, ms] of [[14, 120], [5, 80]]) { await git(ms, null, { y: y - 4 - h, ex: .97, ey: 1.04 }, { egri: CIK }); await git(ms, null, { y: y - 4, ex: 1.05, ey: .93 }, { egri: IN }); }
        await git(140, null, { y, s: .28, ex: 1, ey: 1 }, { egri: IN }); bitir(); await git(120, null, { s: .5 });
      },
      async kaldiginYer({ hedef, her }) { son = () => her(hedef, 0); kalk(); capa(hedef); const r = yer(hedef), x = r.sag - 34, y = Math.max(r.ust, alan().ust) + 34; await uc("ayrac", x, y - 42, { sal: -34 }, 0); bak(r.x, r.y); await git(170, null, { y }, { egri: IN }); await bekle(520, o => { S.r = Math.sin(o * Math.PI * 4) * 7 * (1 - o); }); bitir(); },
      async gunBitti() { kalk(); capa(evi); const e = evUstu(15); await git(420, "uyku", { x: e.x, y: e.y, s: kutu ? 1 : e.s || 1, goz: .1 }); await bekle(700); oldu(); for (;;) await bekle(2400, o => { S.ey = 1 + Math.sin(o * pi2) * .07; S.ex = 1 - Math.sin(o * pi2) * .02; }); },
    };
    const oldu = v => { const c = coz; coz = null; c?.(v ?? true); }, bitir = () => { const f = son; son = null; f?.(); oldu(); };
    // Stops what is running. The page part is finished at once, the drawing goes on from where it is.
    function kes() { no++; gecis = bekleyen = null; parcalar = bag = null; const f = son, c = coz; son = coz = null; f?.(); c?.(false); isaretle(); bak(); return no; }

    // Quiet mode: no movement. Waiting events show the shape standing at its place.
    const sonuc = (olay, s) => { const l = s.hedefler.length ? s.hedefler : [s.hedef]; if (["tara", "bitti", "not", "kaldiginYer", "kanun", "yaz", "tasi"].includes(olay)) l.filter(Boolean).forEach((e, i) => s.her(e, i)); if (olay === "bagla" && l[0]) s.her(l[0], 0); };
    const DURAN = { ara: "kopek", oku: "kurt", karsilastir: "baykus", hesapla: "sayan" };
    function sakinYap(olay, s) {
      const l = s.hedefler.length ? s.hedefler : [s.hedef]; if (yerde === "sahne") { yerde = "ev"; sahne.toggleAttribute("hidden", true); evSakla(false); }
      sonuc(olay, s);
      if ((olay === "dusun" || olay === "uzunDusun") && s.hedef) { koltugaBak(s.hedef); koltuk.classList.remove("gitti"); yerde = "otur"; evSakla(true); return; }
      const e = s.hedef || l[0]; if (!DURAN[olay] || !(e || koltuk)) return; koltuk?.classList.add("gitti"); O = { x: 0, y: 0 }; capaEl = null; isaretle(...(olay === "karsilastir" ? l : [e]));
      let x, y; if (olay === "hesapla") { if (!koltuk?.isConnected) return; const k = koltukYeri(); x = k.x + 12; y = k.taban - 26; } else { const r = yer(e); x = olay === "oku" ? r.sag + 18 : r.x; y = olay === "oku" ? r.y : zemin(e, 100, 70); }
      sekilAdi = DURAN[olay]; S = { ...S, ...DUZ, ...al(sekilAdi), x, y, faz: .9, say: 3 }; G.x = G.y = 0; G.kapak = 1; evSakla(true); yerde = "sahne"; sahne.toggleAttribute("hidden", false); boya();
    }

    ben.yap = (olay, { hedef = null, hedefler = [], metin = "", her } = {}) => {
      if (kapandi) return Promise.resolve(false); if (!OLAY[olay]) { console.warn("Mim: bilinmeyen olay", olay); return Promise.resolve(false); }
      const s = { hedef, hedefler: [...hedefler], metin, her: (e, i) => { e?.dispatchEvent(new CustomEvent("mim", { detail: { olay, sira: i } })); her?.(e, i); } };
      if (!sakinMi() && kutu?.mimKutu.yaziyor()) { // he stays in the box while it is written in; nothing waits for him
        if (!DONGU.has(olay)) { sonuc(olay, s); return Promise.resolve(true); }
        clearTimeout(surdur); ertelenen = [olay, { hedef: s.hedef, hedefler: s.hedefler, metin, her }]; surdur = setTimeout(surdurYap, 2500);
        if ((olay === "dusun" || olay === "uzunDusun") && s.hedef) koltugaBak(s.hedef); soyle(metin); return Promise.resolve(true);
      }
      if (!evi && (["onayBekle", "onaylandi", "gunBitti"].includes(olay) || (["hesapla", "dusun", "uzunDusun", "ara", "oku", "karsilastir"].includes(olay) && !s.hedef && !s.hedefler.length && !koltuk?.isConnected))) { sonuc(olay, s); return Promise.resolve(true); } // nothing to stay at without a home
      if (["oku", "kanun", "not", "hatirlat", "bitti", "kaldiginYer", "tasi"].includes(olay) && !s.hedef) { s.hedef = s.hedefler[0]; if (!s.hedef) return Promise.resolve(false); }
      if (olay === "tara" && !s.hedefler.length && hedef) s.hedefler = [hedef];
      // Nothing to go to: only the result; while waiting he goes on thinking in the talk.
      if (!sakinMi() && olay !== "ara" && olay !== "tara" && (s.hedef || s.hedefler[0]) && ![s.hedef, ...s.hedefler].filter(Boolean).every(ekranda)) {
        if (DONGU.has(olay) && olay !== "dusun" && koltuk?.isConnected) return ben.yap("dusun", { metin });
        sonuc(olay, s); return ben.eve().then(() => true);
      }
      if (sakinMi()) { kes(); sakinYap(olay, s); soyle(metin); return Promise.resolve(true); }
      if (!DONGU.has(olay) && [...mimler].some(m => m !== kayit && m.mesgul())) { sonuc(olay, s); return Promise.resolve(true); } // he is waiting or opening elsewhere: only the result
      clearTimeout(surdur); ertelenen = null; const n = kes();
      suan = olay; sonIs = [olay, { hedef: s.hedef, hedefler: s.hedefler, metin, her }];
      return new Promise(r => { coz = r; OLAY[olay](s).then(() => { if (n !== no) return; son && bitir(); oldu(); if (!DONGU.has(olay)) { isaretle(); return don(); } }).catch(h => { console.error(h); if (n === no) { kes(); sakinEv(); } }); uyan(); soyle(metin); });
    };
    const soyle = m => { if (soz && m) soz.textContent = m; };
    const sakinEv = () => { koltuk?.classList.add("gitti"); dinlen(); };
    ben.eve = () => { clearTimeout(surdur); ertelenen = null; if (suan === "hizli") return Promise.resolve(true); const n = kes(); suan = ""; if (sakinMi() || (yerde === "ev")) { sakinEv(); return Promise.resolve(true); } return new Promise(r => { coz = r; don().then(() => { if (n === no) oldu(); }); uyan(); }); };
    // Tools of a free scene; times are real milliseconds. koy changes the state at once, ev() is the resting place.
    ben.senaryo = (is, bas) => {
      if (kapandi || sakinMi()) return Promise.resolve(false); const n = kes(); for (const m of mimler) if (m !== kayit && m.sahnede()) m.birak(); suan = "senaryo"; koltuk?.classList.add("gitti"); capa(null); evSakla(true); sekilAdi = "cubuk"; S = { ...S, ...DUZ, ...al("cubuk"), ...bas }; Object.assign(J, { a: 0, b: 0, va: 0, vb: 0 }); G.x = G.y = 0; G.kirp = 1e6; sahneAc();
      const k = { git: (ms, ...a) => git(ms * TEMPO, ...a), bekle: (ms, her) => bekle(ms * TEMPO, her), bak, koy: ek => Object.assign(S, ek), durum: () => S, ev: evNokta, sahne };
      return new Promise(r => { coz = r; is(k).then(() => { if (n === no) { G.kirp = 1500; dinlen(); oldu(); } }).catch(h => { console.error(h); if (n === no) { kes(); sakinEv(); } }); uyan(); });
    };
    // Moves to another home and stays there.
    ben.tasin = yeni => { const n = kes(); suan = ""; if (sakinMi() || !govdeAl()) { sakinEv(); evKoy(yeni); evSakla(false); return Promise.resolve(true); } kalk(); if (!logo) evSakla(false); evKoy(yeni); evSakla(true); return new Promise(r => { coz = r; don().then(() => { if (n === no) oldu(); }); uyan(); }); };
    ben.kapat = () => { clearTimeout(surdur); ertelenen = null; kes(); kapandi = true; yerde = "ev"; mimler.delete(kayit); cancelAnimationFrame(kareNo); removeEventListener("pointermove", izle); koltuk?.remove(); soz?.remove(); sahne.remove(); evSakla(false); };
    const izle = e => { fare.x = e.clientX; fare.y = e.clientY; }; addEventListener("pointermove", izle, { passive: true });
    Object.defineProperties(ben, { sekil: { get: () => yerde === "ev" ? "cubuk" : sekilAdi }, _test: { value: { ilerle, durum: () => ({ x: S.x + O.x, y: S.y + O.y, s: S.s, yerde, sekilAdi, bos: !gecis && !bekleyen, p: S.p }), yaziKutulari } } });
    const kayit = { evi: () => evi, yazildi, disarda: l => evi === l && yerde !== "ev", sahnede: () => yerde === "sahne", mesgul: () => yerde === "otur" || (yerde === "sahne" && (suan === "senaryo" || DONGU.has(suan))), birak: () => { const d = [{ ...S, x: S.x + O.x, y: S.y + O.y }, sekilAdi]; kes(); koltuk?.classList.add("gitti"); dinlen(); return d; } }; mimler.add(kayit); logoBak();
    if (evi && !kutu && !logo && !evi.firstElementChild) { evi.innerHTML = ciz("cubuk", Math.min(34, ham(evi).height || 34)); if (getComputedStyle(evi).display === "inline") evi.style.display = "inline-block"; }
    return ben;
  }

  /* ---------- 6. The message box: Mim's own body (arayuz-6) ---------- */
  function govde(w, h, sis, yat) { // always eight curves, so CSS can blend any two sizes
    const x = w / 2, y = h / 2, r = Math.min(18, y * .55), k = r * .45, u = sis * .45, p = (a, b) => (a - yat / 2 * b / y).toFixed(1) + " " + b.toFixed(1) + " ", a = (x - r) / 2, b = (y - r) / 2, c = u * (r - k) / a, d = sis * (r - k) / b;
    return "M" + p(-x + r, -y) + "C" + p(-a, -y - u) + p(a, -y - u) + p(x - r, -y) + "C" + p(x - k, -y + c) + p(x - d, -y + k) + p(x, -y + r) + "C" + p(x + sis, -b) + p(x + sis, b) + p(x, y - r) + "C" + p(x - d, y - k) + p(x - k, y - c) + p(x - r, y) + "C" + p(a, y + u) + p(-a, y + u) + p(-x + r, y) + "C" + p(-x + k, y - c) + p(-x + d, y - k) + p(-x, y - r) + "C" + p(-x - sis, b) + p(-x - sis, -b) + p(-x, -y + r) + "C" + p(-x + d, -y + k) + p(-x + k, -y + c) + p(-x + r, -y) + "Z";
  }
  /* ipucu: placeholder. gonder(metin): Enter or the button; return false to keep the text. adlar: names Mim knows, as an array (or a function that returns it) of { d: "real name", e: "İSİM_1" }.
     Returns { el, yaz, deger, odak(), kapat(evet), yenile() }; el or the whole object can be the ev of Mim.olustur. */
  function kutu(kapsayici, { ipucu = "Bu dosya hakkında yazın", gonder = () => {}, adlar = [] } = {}) {
    stilKoy(); sakinIsle();
    kapsayici.innerHTML = `<p class="mim-ipucu" aria-live="polite"></p><form class="mim-kutu"><svg class="govde" aria-hidden="true"><path/></svg><textarea rows="1" aria-label="Mesajınız"></textarea><div class="kenar-yer"><svg class="gozler" viewBox="0 0 32 20" aria-hidden="true"><g class="bakan"><g class="kirp"><g class="acikgoz"><rect x="3" y="2" width="8" height="16" rx="4"/><rect x="20" y="2" width="8" height="16" rx="4"/></g><g class="kapaligoz"><rect x="0" y="9" width="13" height="3.5" rx="1.7"/><rect x="18" y="9" width="13" height="3.5" rx="1.7"/></g></g></g></svg><button class="gonder">Gönder</button></div><div class="mim-ayna" aria-hidden="true"></div></form>`;
    const el = kapsayici.querySelector(".mim-kutu"), not = kapsayici.querySelector(".mim-ipucu"), yaz = el.querySelector("textarea"), bakan = el.querySelector(".bakan"), ayna = el.querySelector(".mim-ayna"), kac = m => String(m).replace(/&/g, "&amp;").replace(/</g, "&lt;");
    yaz.placeholder = ipucu;
    const yol = () => { const n = Math.max(1, Math.round((yaz.scrollHeight - 4) / 24)); return govde(el.offsetWidth, el.offsetHeight, Math.min(30, (n - 1) * 2.8), Math.max(0, 11 - (n - 1) * 3)); };
    // Mim always fills the talk; only new lines make him fatter.
    // Where the placeholder does not fit it is shortened, at last to its verb: the empty box is one line at every width.
    const olcu = document.createElement("canvas").getContext("2d");
    function enAz() {
      const c = getComputedStyle(yaz), q = getComputedStyle(el), px = parseFloat, kap = el.parentElement, k = getComputedStyle(kap), ic = px(c.paddingLeft) + px(c.paddingRight) + 3;
      const yer = kap.clientWidth - px(k.paddingLeft) - px(k.paddingRight) - px(q.marginLeft) - px(q.marginRight) - el.querySelector(".kenar-yer").offsetWidth - ic, en = m => { olcu.font = c.font; return Math.ceil(olcu.measureText(m).width); };
      const s = ipucu.split(" "); let m = ipucu; while (en(m) > yer && s.length > 1) { s.pop(); m = s.length > 1 ? s.join(" ") + "…" : ipucu.split(" ").at(-1).replace(/^./, h => h.toLocaleUpperCase("tr")); }
      if (yaz.placeholder !== m) yaz.placeholder = m; const g = Math.max(40, yer) + ic + "px"; if (yaz.style.minWidth !== g) yaz.style.minWidth = g;
    }
    const boya = () => { if (el.offsetWidth) el.querySelector(".govde path").style.setProperty("d", `path("${yol()}")`); };
    // The mirror repeats the text up to the caret; its end tells where the caret is (inside the box).
    let imlec = null;
    function gozCevir() {
      ayna.style.width = yaz.offsetWidth + "px"; ayna.textContent = yaz.value.slice(0, yaz.selectionEnd); const u = document.createElement("span"); u.textContent = "\u200b"; ayna.append(u);
      imlec = { x: yaz.offsetLeft + u.offsetLeft, y: yaz.offsetTop + u.offsetTop - yaz.scrollTop + 12 }; izUyan();
    }
    // Where the eyes look, in pixels from their rest. They stay inside the box and never touch the text on the left or the button on the right.
    const gez = { x: 0, y: 0 }, goz = kapsayici.querySelector(".gozler");
    function izle(dt) {
      let hx = 0, hy = 0;
      if (!sakinMi() && el.offsetWidth && !el.classList.contains("gozsuz") && !el.classList.contains("goz-kapali")) {
        const g = goz.getBoundingClientRect(), b = el.getBoundingClientRect(), d = el.querySelector(".gonder").getBoundingClientRect(), t = yaz.getBoundingClientRect(), o = g.width / 32;
        const yazarken = document.activeElement === yaz && imlec && yazma > IZ.hareket, n = yazarken ? { x: b.left + imlec.x, y: b.top + imlec.y } : IZ.fare;
        if (n) {
          const cx = g.left + g.width / 2, cy = g.top + g.height / 2, ux = n.x - cx, uy = n.y - cy, uz = Math.hypot(ux, uy);
          if (uz > 1) {
            const e = Math.pow(Math.abs(ux / uz) ** 3 + Math.abs(uy / uz) ** 3, 1 / 3), k = (1 - Math.exp(-uz / 110)) * (yazarken ? .7 : 1) / e;
            const sol = Math.min(16, g.left + 3 * o - (t.right - parseFloat(getComputedStyle(yaz).paddingRight)) - 6), sag = Math.min(8, d.left - (g.left + 28 * o) - 4);
            const ust = Math.min(12, g.top + 2 * o - b.top - 8), alt = Math.min(12, b.bottom - (g.top + 18 * o) - 8);
            hx = ux * k / uz * (ux < 0 ? Math.max(0, sol) : Math.max(0, sag)) / o; hy = uy * k / uz * (uy < 0 ? Math.max(0, ust) : Math.max(0, alt)) / o;
          }
        }
      }
      const a = sakinMi() ? 1 : 1 - Math.exp(-dt / 120); gez.x += (hx - gez.x) * a; gez.y += (hy - gez.y) * a;
      const bitti = Math.abs(hx - gez.x) < .02 && Math.abs(hy - gez.y) < .02; if (bitti) { gez.x = hx; gez.y = hy; }
      bakan.style.transform = gez.x || gez.y ? `translate(${gez.x.toFixed(2)}px,${gez.y.toFixed(2)}px)` : "";
      return !bitti;
    }
    const liste = () => Object.values((typeof adlar === "function" ? adlar() : adlar) || []);
    function yenile() {
      const l = liste().filter(b => b.d && yaz.value.includes(b.d)); el.classList.toggle("goz-kapali", l.length > 0); not.classList.toggle("ad", l.length > 0);
      not.innerHTML = l.length ? l.map(b => `${kac(b.d)} yerine <span class="ortulu">[${kac(b.e)}]</span> gider`).join(", ") : "Bildiği adları gizler. Kaçan olabilir, siz de bakın."; boya(); gozCevir();
    }
    const yolla = () => { const m = yaz.value.trim(); if (!m || yaz.disabled) return yaz.focus(); yazma = 0; if (gonder(m) !== false) { yaz.value = ""; yenile(); } };
    el.onsubmit = e => { e.preventDefault(); yolla(); }; yaz.onkeydown = e => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing) { e.preventDefault(); yolla(); } };
    yaz.oninput = () => { yenile(); yazma = performance.now(); izUyan(); for (const m of mimler) if (m.evi() === el) m.yazildi(); }; yaz.onscroll = yaz.onkeyup = yaz.onpointerup = gozCevir; yaz.onfocus = yaz.onblur = izUyan; el.onclick = e => { if (!e.target.closest("button") && e.target !== yaz) yaz.focus(); };
    const gozcu = new ResizeObserver(() => { if (el.offsetWidth) enAz(); boya(); if (!el.isConnected) kutular.delete(el); logoBak(); }); gozcu.observe(el); gozcu.observe(kapsayici); let yazma = 0; el.mimKutu = { yol, izle, yaziyor: () => performance.now() - yazma < 2500 }; bakan.style.transition = "none"; kutular.add(el); if (el.offsetWidth) enAz(); yenile(); logoBak();
    return { el, yaz, yenile, odak: () => yaz.focus(), kapat: v => { yaz.disabled = el.querySelector(".gonder").disabled = v; el.classList.toggle("hal-kapali", v); }, get deger() { return yaz.value; }, set deger(m) { yaz.value = m; yenile(); } };
  }

  /* ---------- 7. The logo ---------- */
  // Fills the element (a button of the top bar) and returns { el }. Only a picture: Mim does not live in it.
  function logo(kapsayici, { boy } = {}) {
    stilKoy(); sakinIsle(); const el = document.createElement("span"); el.className = "mim-logo"; el.innerHTML = LOGO; el.mimLogo = true; if (boy) el.style.setProperty("--mim-logo-boy", typeof boy === "number" ? boy + "px" : boy);
    kapsayici.replaceChildren(el); return { el };
  }

  return { olustur, kutu, logo, ciz, sekiller: [...Object.keys(SEKIL).filter(a => a !== "gozde"), "dusunen"], get sakin() { return sakinMi(); }, set sakin(v) { sakinSecim = v; sakinIsle(); } };
})();
