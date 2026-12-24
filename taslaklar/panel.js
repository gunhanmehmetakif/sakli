// The chat window: floats, moves, resizes, sticks to an edge, fills the screen or shrinks to a button.
const yanlar = { sol: "M2 3h7v12H2z", alt: "M2 9h16v6H2z", sag: "M11 3h7v12h-7z", tam: "M2 3h16v12H2z", yuzen: "M6 6h8v6H6z" };
const PANEL_ADI = { sol: "Sola yasla", alt: "Alta yasla", sag: "Sağa yasla", tam: "Tam ekran", yuzen: "Yüzdür", kucuk: "Küçült" };
const panelIkon = m => m === "kucuk" ? `<svg viewBox="0 0 20 18" aria-hidden="true"><path class="cizgi" d="M4 13h12"/></svg>` : `<svg viewBox="0 0 20 18" aria-hidden="true"><rect x="1" y="2" width="18" height="14" rx="2"/><path d="${yanlar[m]}"/></svg>`;
const EN_AZ = { w: 320, h: 200 }, UST = 56;
const sinirla = (v, a, b) => Math.max(a, Math.min(v, Math.max(a, b)));
function panelVarsayilan() { const w = Math.min(780, innerWidth - 32); return { mod: "yuzen", once: "yuzen", x: (innerWidth - w) / 2, y: innerHeight - 286, w, h: 270, yan: 400, alt: 280, kucuk: false }; }

function panelUygula(sigsin = false) {
  const p = durum.panel ||= panelVarsayilan(), s = $("#sohbet"), yuzer = !p.kucuk && p.mod === "yuzen";
  kok.className = "y-" + (p.kucuk || p.mod === "tam" ? "yuzen" : p.mod);
  document.body.classList.toggle("tahtasiz", !!dosya && !p.kucuk && p.mod === "tam");
  s.hidden = p.kucuk; $("#sohbetAc").hidden = !p.kucuk; $("#tahtaDugme").textContent = p.mod === "tam" && !p.kucuk ? "Tahtayı aç" : "Tahtayı kapat";
  p.w = sinirla(p.w, EN_AZ.w, innerWidth - 16); p.h = sinirla(p.h, EN_AZ.h, innerHeight - UST - 16);
  p.x = sinirla(p.x, 8, innerWidth - p.w - 8); p.y = sinirla(p.y, UST + 8, innerHeight - p.h - 8);
  s.style.cssText = yuzer ? `left:${p.x}px;top:${p.y}px;width:${p.w}px;height:${p.h}px` : "";
  kok.style.setProperty("--yanen", sinirla(p.yan, 300, innerWidth * .6) + "px"); kok.style.setProperty("--sohbet", sinirla(p.alt, 170, innerHeight - 260) + "px");
  yelpazeKoy();
  if (sigsin && dosya) requestAnimationFrame(sigdir);
}
/* A soft bump grows out of the edge that looks at the board. Its choices open in a half circle of the same surface. */
const YELPAZE = { r: 77, aci: 36, tepsi: 108 }; // distance of the choices, degrees between two of them, radius of the half circle
function yelpazeKoy() {
  const p = durum.panel, y = $("#yer"), r = $("#sohbet").getBoundingClientRect(); y.hidden = p.kucuk || !dosya; if (y.hidden || !r.width) return;
  const [x, ust] = p.mod === "sag" ? [r.left, r.top + r.height / 2] : p.mod === "sol" ? [r.right, r.top + r.height / 2] : [r.left + r.width / 2, r.top];
  y.style.setProperty("--don", { sag: "-90deg", sol: "90deg" }[p.mod] || "0deg");
  y.style.left = x + "px"; y.style.top = ust + "px";
  const l = [...Object.keys(yanlar), "kucuk"].filter(m => m !== p.mod), ilk = { sag: 180, sol: 0, tam: 90 }[p.mod] ?? 270; // 270 is up
  const yerler = yon => l.map((_, i) => { const a = (yon + (i - (l.length - 1) / 2) * YELPAZE.aci) * Math.PI / 180; return [Math.cos(a) * YELPAZE.r, Math.sin(a) * YELPAZE.r]; });
  const sigar = yon => [[Math.cos(yon * Math.PI / 180) * YELPAZE.tepsi, Math.sin(yon * Math.PI / 180) * YELPAZE.tepsi]].every(([dx, dy]) => x + dx > 0 && x + dx < innerWidth && ust + dy > 0 && ust + dy < innerHeight) && yerler(yon).every(([dx, dy]) => x + dx > 26 && x + dx < innerWidth - 26 && ust + dy > 26 && ust + dy < innerHeight - 26);
  const yon = [0, 180, 90, -90, 45, -45, 135, -135].map(k => ilk + k).find(sigar) ?? ilk, yr = yerler(yon);
  y.style.setProperty("--yon", yon + 90 + "deg");
  if (y.dataset.mod !== p.mod) { y.dataset.mod = p.mod; $("#yelpaze").innerHTML = l.map((m, i) => `<button data-panel="${m}" aria-label="${PANEL_ADI[m]}" style="--s:${i}">${panelIkon(m)}<span>${PANEL_ADI[m]}</span></button>`).join(""); $("#yerDugme").innerHTML = panelIkon(p.mod); }
  $("#yelpaze").querySelectorAll("button").forEach((b, i) => { b.style.setProperty("--x", yr[i][0].toFixed(1) + "px"); b.style.setProperty("--y", yr[i][1].toFixed(1) + "px"); });
}
function yelpazeAc(ac) { $("#yer").classList.toggle("acik", ac); $("#yerDugme").setAttribute("aria-expanded", ac); $("#yelpaze").inert = !ac; }
function yelpazeOlaylari() {
  const y = $("#yer"); let s; yelpazeAc(false);
  y.addEventListener("pointerenter", e => { clearTimeout(s); if (e.pointerType === "mouse") yelpazeAc(true); });
  y.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") s = setTimeout(() => yelpazeAc(false), 260); });
  $("#yerDugme").addEventListener("click", e => { if (e.detail === 0 || !matchMedia("(hover: hover)").matches) yelpazeAc(!y.classList.contains("acik")); }); // keyboard and touch
  y.addEventListener("keydown", e => { if (e.key === "Escape") { yelpazeAc(false); $("#yerDugme").focus(); } });
  y.addEventListener("focusout", e => { if (!y.contains(e.relatedTarget) && !y.matches(":hover")) yelpazeAc(false); });
  y.addEventListener("click", e => { if (e.target.closest("[data-panel]")) yelpazeAc(false); });
}
function panelMod(m) {
  const p = durum.panel;
  if (m === "kucuk") p.kucuk = true; else { if (p.mod !== "tam") p.once = p.mod; p.mod = m; p.kucuk = false; }
  panelUygula(true); sakla(); if (dosya && !p.kucuk) $("#mesajlar").scrollTop = 1e6;
}
function panelAc() { durum.panel.kucuk = false; $("#sohbetAc").textContent = "Sohbeti aç"; panelUygula(true); sakla(); $("#mesajlar").scrollTop = 1e6; $("#yaz").focus(); }
const kenar = (x, y) => x < 28 ? "sol" : x > innerWidth - 28 ? "sag" : y > innerHeight - 28 ? "alt" : y < UST ? "tam" : null;

function panelOlaylari() {
  yelpazeOlaylari();
  const s = $("#sohbet"), bas = $("#sohbetbas"), iz = $("#yaslan"); let t = null;
  bas.innerHTML = `<span class="tutamak" aria-hidden="true"></span><strong id="kad">Sohbet</strong><button id="dolu" data-is="doluluk"><i></i><span></span></button><button id="gecmisDugme" data-is="gecmis" title="Geçmiş konuşmalar" aria-label="Geçmiş konuşmalar" aria-expanded="false"><svg viewBox="0 0 20 18" aria-hidden="true"><path class="cizgi" d="M4 5a7.2 7.2 0 1 1-1.6 5M4 1.5V5.4h4M10 5.5v4l2.8 1.6"/></svg></button><button data-is="yeniSohbet" title="Yeni sohbet" aria-label="Yeni sohbet"><svg viewBox="0 0 20 18" aria-hidden="true"><path class="cizgi" d="M10 3v12M4 9h12"/></svg></button>`;
  s.insertAdjacentHTML("beforeend", ["n", "s", "e", "w", "ne", "nw", "se", "sw"].map(y => `<i class="boy ${y}" data-yon="${y}"></i>`).join(""));
  bas.addEventListener("pointerdown", e => { if (e.button || e.target.closest("button")) return; const r = s.getBoundingClientRect(); t = { x: e.clientX, y: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, oran: (e.clientX - r.left) / r.width }; bas.setPointerCapture(e.pointerId); });
  bas.addEventListener("pointermove", e => {
    if (!t) return; const p = durum.panel;
    if (!t.oynadi && Math.hypot(e.clientX - t.x, e.clientY - t.y) < 6) return;
    if (!t.oynadi) { t.oynadi = true; if (p.mod !== "yuzen") { p.mod = "yuzen"; t.dx = t.oran * p.w; } } // pulled off its edge
    p.x = e.clientX - t.dx; p.y = e.clientY - t.dy; panelUygula();
    const k = kenar(e.clientX, e.clientY); iz.hidden = !k; iz.className = k || "";
  });
  const birak = e => { if (!t) return; const o = t.oynadi; t = null; iz.hidden = true; if (!o) return; const k = e.type === "pointerup" && kenar(e.clientX, e.clientY); k ? panelMod(k) : sakla(); };
  bas.addEventListener("pointerup", birak); bas.addEventListener("pointercancel", birak);
  bas.addEventListener("dblclick", e => { if (!e.target.closest("button")) panelMod(durum.panel.mod === "tam" ? durum.panel.once : "tam"); });
  bas.addEventListener("keydown", e => {
    const y = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] }[e.key], p = durum.panel; if (!y || e.target !== bas || p.mod !== "yuzen") return;
    if (e.shiftKey) { p.w += y[0]; p.h += y[1]; } else { p.x += y[0]; p.y += y[1]; } panelUygula(); sakla(); e.preventDefault();
  });
  s.querySelectorAll(".boy").forEach(b => { // eight handles
    let o = null; b.onpointerdown = e => { o = { ...durum.panel, mx: e.clientX, my: e.clientY }; b.setPointerCapture(e.pointerId); e.preventDefault(); };
    b.onpointermove = e => {
      if (!o) return; const p = durum.panel, y = b.dataset.yon, dx = e.clientX - o.mx, dy = e.clientY - o.my;
      if (y.includes("e")) p.w = sinirla(o.w + dx, EN_AZ.w, innerWidth - o.x - 8);
      if (y.includes("s")) p.h = sinirla(o.h + dy, EN_AZ.h, innerHeight - o.y - 8);
      if (y.includes("w")) { p.w = sinirla(o.w - dx, EN_AZ.w, o.x + o.w - 8); p.x = o.x + o.w - p.w; }
      if (y.includes("n")) { p.h = sinirla(o.h - dy, EN_AZ.h, o.y + o.h - UST - 8); p.y = o.y + o.h - p.h; }
      panelUygula();
    };
    b.onpointerup = b.onpointercancel = () => { if (o) { o = null; sakla(); } };
  });
  const a = $("#ayrac"), ayarla = (x, y) => { const p = durum.panel; if (p.mod === "alt") p.alt = innerHeight - y; else p.yan = p.mod === "sag" ? innerWidth - x : x; panelUygula(); };
  a.onpointerdown = e => a.setPointerCapture(e.pointerId); a.onpointermove = e => { if (a.hasPointerCapture(e.pointerId)) ayarla(e.clientX, e.clientY); }; a.onpointerup = () => { sakla(); sigdir(); };
  a.onkeydown = e => { const y = { ArrowUp: [0, -24], ArrowDown: [0, 24], ArrowLeft: [-24, 0], ArrowRight: [24, 0] }[e.key], r = a.getBoundingClientRect(); if (y) { ayarla(r.left + y[0], r.top + y[1]); sakla(); e.preventDefault(); } };
  document.addEventListener("click", e => { const b = e.target.closest("[data-panel]"); if (b) panelMod(b.dataset.panel); });
  addEventListener("resize", () => panelUygula(true));
}

/* ---------- a label that turns over like a card and shows the real value ---------- */
const kart = (g, e, etiketli) => `<span class="kart${etiketli ? "" : " gercek"}" tabindex="0" data-lab="[${e}]"><span class="on">[${e}]</span><span class="arka">${g}</span></span>`;
function cevir(k, gercekMi, bekle = 0) {
  if (k.classList.contains("gercek") === gercekMi) return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || !k.offsetWidth) return void k.classList.toggle("gercek", gercekMi);
  setTimeout(() => {
    const w1 = k.offsetWidth; k.classList.toggle("gercek", gercekMi); const w2 = k.offsetWidth; k.classList.toggle("gercek", !gercekMi); k.classList.add("donuyor");
    const orta = (w1 + w2) / 2 + "px", don = (w, a) => ({ width: w, transform: `perspective(420px) rotateY(${a}deg)` });
    const a = k.animate([don(w1 + "px", 0), don(orta, 90)], { duration: 240, easing: "ease-in", fill: "forwards" });
    a.onfinish = () => { k.classList.toggle("gercek", gercekMi); k.animate([don(orta, -90), don(w2 + "px", 0)], { duration: 280, easing: "ease-out" }).onfinish = () => k.classList.remove("donuyor"); a.cancel(); };
  }, bekle);
}
const hepsiniCevir = (yer, gercekMi, bekle = 0) => yer.querySelectorAll(".kart").forEach((k, i) => cevir(k, gercekMi, bekle + Math.min(i, 20) * 130));
function ipucuOlaylari() { // pointing at a real value shows its label
  const u = $("#ipucu"), ac = e => { const k = e.target.closest?.(".ad,.kart.gercek"); if (!k) return void (u.hidden = true); u.textContent = "Yapay zekâ bunu " + k.dataset.lab + " olarak görür"; u.hidden = false; const r = k.getBoundingClientRect(); u.style.left = sinirla(r.left, 8, innerWidth - u.offsetWidth - 8) + "px"; u.style.top = (r.top > 44 ? r.top - u.offsetHeight - 6 : r.bottom + 6) + "px"; };
  document.addEventListener("pointerover", ac); document.addEventListener("focusin", ac); document.addEventListener("focusout", () => u.hidden = true); document.addEventListener("pointerdown", () => u.hidden = true);
}
