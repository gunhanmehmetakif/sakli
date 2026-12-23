// Usage report: documents and hidden values per department, questions and tokens per model and per day.
(() => {
const A = App, { $, el, button, call } = A;
const PERIODS = [["bugun", "Bugün"], ["7gun", "Son 7 gün"], ["30gun", "Son 30 gün"], ["tumu", "Tümü"]];
const num = n => Number(n || 0).toLocaleString("tr"), short = n => n >= 1e6 ? `${(n / 1e6).toLocaleString("tr", { maximumFractionDigits: 1 })} mn` : n >= 1e4 ? `${(n / 1e3).toLocaleString("tr", { maximumFractionDigits: 1 })} bin` : num(n);
const day = (s, long) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d).toLocaleDateString("tr", long ? { day: "numeric", month: "long", weekday: "long" } : { day: "numeric", month: "short" }); };
const cells = (tag, list) => list.map((t, i) => { const c = el(tag, i ? "n" : "", t); if (tag === "th") c.scope = "col"; return c; });
let period = "30gun", data = null, no = 0, open = new Set(), redraw = null;

function drawPeriods() {
  $("repPeriod").replaceChildren(...PERIODS.map(([k, t]) => { const b = button("", t, () => { period = k; drawPeriods(); $("repPeriod").querySelector("[aria-pressed=true]").focus(); load(); }); b.setAttribute("aria-pressed", k === period); return b; }));
}
async function load() {
  const mine = ++no, body = $("repBody"); if (!data) body.replaceChildren(A.loading("Rapor hazırlanıyor")); body.classList.add("stale");
  try { const r = await call("rapor", period); if (mine !== no) return; data = r; draw(r); }
  catch (e) { if (mine !== no) return; data = null; redraw = null; body.replaceChildren(A.state("Rapor açılamadı", A.message(e), button("btn line", "Yeniden dene", load))); }
  body.classList.remove("stale");
}
A.report = { enter() { drawPeriods(); load(); } };
$("repCsv").onclick = async () => {
  $("repCsv").disabled = true;
  try { const r = await call("rapor_csv", period); if (r) A.toast(`Rapor kaydedildi: ${r.yol}`); } catch (e) { A.toast(A.message(e)); }
  $("repCsv").disabled = !hasData(data);
};
const hasData = r => !!(r && (r.toplam.belge || r.toplam.soru || r.toplam.cevap));

function draw(r) {
  const t = r.toplam, body = $("repBody"); redraw = null; $("repCsv").disabled = !hasData(r);
  if (!hasData(r)) return body.replaceChildren(period === "tumu"
    ? A.state("Henüz kullanım yok", "Belge onayladıkça ve sohbette soru sordukça sayılar burada görünür.", button("btn line", "Belge yükle", () => location.hash = "belgeler"))
    : A.state("Bu dönemde kayıt yok", "Seçtiğiniz günlerde belge onaylanmamış ve soru sorulmamış.", button("btn line", "Tümünü göster", () => { period = "tumu"; drawPeriods(); load(); })));
  const big = (n, name) => el("div", "", el("dd", n >= 1e8 ? "long" : "", num(n)), el("dt", "", name));
  const missing = t.olculmeyen_cevap ? el("p", "hint", `${num(t.olculmeyen_cevap)} cevabın token sayısı bildirilmedi, toplama girmedi.`) : null;
  body.replaceChildren(
    el("div", "rep-cols",
      el("section", "", el("dl", "sums", big(t.belge, "Belge"), big(t.gizlenen, "Gizlenen veri")), el("h2", "", "Birimler"), r.birimler.length ? units(r) : el("p", "quiet", "Bu dönemde onaylanan belge yok.")),
      el("section", "", el("dl", "sums", big(t.soru, "Soru"), big(t.toplam_token, "Toplam token")), el("h2", "", "Yapay zekâ"), r.modeller.length ? models(r) : el("p", "quiet", "Bu dönemde cevap yok."), missing)),
    ...(r.gunler.length > 1 && (t.soru || t.toplam_token) ? [days(r)] : []));
  if (redraw) redraw();
}
function units(r) {
  const body = el("tbody"), rows = [...r.birimler.map(b => ({ key: b.departman, ...b })), { key: "", departman: "Toplam", belge: r.toplam.belge, gizlenen: r.toplam.gizlenen, turler: r.turler, sum: true }];
  for (const b of rows) {
    const more = el("tr", "more", el("td", "", b.turler.length ? el("ul", "", ...b.turler.map(x => el("li", "", el("span", "", x.tur_adi), el("b", "", num(x.adet))))) : el("p", "", "Gizlenen veri yok."))); more.firstChild.colSpan = 3; more.id = "birim" + rows.indexOf(b);
    const go = button("unit", [el("i"), el("span", "", b.departman)], e => { e.stopPropagation(); open.has(b.key) ? open.delete(b.key) : open.add(b.key); show(); }), show = () => { const on = open.has(b.key); go.setAttribute("aria-expanded", on); more.hidden = !on; };
    go.setAttribute("aria-controls", more.id); go.title = "Türlere göre dökümü göster"; show();
    const th = el("th", "", go), tr = el("tr", b.sum ? "sum" : "", th, el("td", "n", num(b.belge)), el("td", "n", num(b.gizlenen))); th.scope = "row"; tr.onclick = () => go.click();
    body.append(tr, more);
  }
  return el("table", "rtab units", el("thead", "", el("tr", "", ...cells("th", ["Birim", "Belge", "Gizlenen"]))), body);
}
function models(r) {
  const row = (m, sum) => { const tr = el("tr", sum ? "sum" : "", ...cells("td", [m.ad, num(m.cevap), num(m.girdi_token), num(m.cikti_token), num(m.toplam_token)])), th = el("th", "", m.ad); th.scope = "row"; tr.firstChild.replaceWith(th); return tr; };
  return el("table", "rtab", el("thead", "", el("tr", "", ...cells("th", ["Model", "Cevap", "Girdi", "Çıktı", "Toplam token"]))), el("tbody", "", ...r.modeller.map(m => row(m)), row({ ...r.toplam, ad: "Toplam" }, true)));
}

/* ---- two charts under each other with the same days: one measure per axis ---- */
const NS = "http://www.w3.org/2000/svg";
const svg = (tag, at, text) => { const n = document.createElementNS(NS, tag); for (const k in at) n.setAttribute(k, at[k]); if (text != null) n.textContent = text; return n; };
function nice(max, whole) { const raw = Math.max(max, whole ? 2 : 1) / 2, p = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].map(k => k * p).find(s => s >= raw && (!whole || Number.isInteger(s))) || Math.ceil(raw); return [0, step, step * 2]; }
function days(r) {
  const list = r.gunler, L = 62, H = 128, TOP = 10; let at = -1, bars = [], W = 0;
  const plots = [["toplam_token", "Günlere göre token", "Bu dönemde ölçülen token yok."], ["soru", "Günlere göre soru", "Bu dönemde soru yok."]].map(([key, title, none]) => ({ key, title, none, max: Math.max(...list.map(g => g[key])), box: el("div", "plot") }));
  const tip = el("div", "tip"), live = el("p", "sr"), area = el("div", "plots", ...plots.flatMap(p => [el("h2", "", p.title), p.box]), tip); tip.hidden = true; live.setAttribute("aria-live", "polite");
  area.tabIndex = 0; area.setAttribute("role", "group"); area.setAttribute("aria-label", "Günlere göre token ve soru çizimi. Günler arasında sol ve sağ ok tuşlarıyla gezin.");
  const slot = () => (W - L) / list.length;
  redraw = () => {
    W = area.clientWidth; if (!W) return; bars = [];
    const s = slot(), w = Math.max(2, Math.min(24, s * .68)), every = Math.max(1, Math.ceil(list.length / Math.floor((W - L) / 74)));
    for (const p of plots) {
      if (!p.max) { p.box.replaceChildren(el("p", "quiet", p.none)); continue; }
      const ticks = nice(p.max, p.key === "soru"), y = v => TOP + H - v / ticks[2] * H, g = svg("svg", { width: W, height: H + TOP + 26, "aria-hidden": "true" });
      ticks.forEach(t => g.append(svg("line", { x1: L, x2: W, y1: Math.round(y(t)) + .5, y2: Math.round(y(t)) + .5, class: t ? "grid-line" : "base-line" }), svg("text", { x: L - 10, y: y(t) + 4.5, "text-anchor": "end" }, short(t))));
      list.forEach((d, i) => {
        const x = L + i * s + (s - w) / 2, h = d[p.key] / ticks[2] * H, q = Math.min(4, w / 2, h), b = TOP + H;
        if (h > 0) { const n = svg("path", { d: `M${x} ${b}V${b - Math.max(h, 1.5) + q}q0 ${-q} ${q} ${-q}h${w - 2 * q}q${q} 0 ${q} ${q}V${b}z`, class: "column" }); n.dataset.i = i; bars.push(n); g.append(n); }
        if ((list.length - 1 - i) % every === 0) g.append(svg("text", { x: L + (i + .5) * s, y: b + 20, "text-anchor": "middle" }, day(d.tarih)));
      });
      p.line = svg("line", { y1: TOP, y2: TOP + H, class: "cross", visibility: "hidden" }); g.prepend(p.line); p.box.replaceChildren(g);
    }
    if (at >= 0) point(at);
  };
  function point(i, speak) {
    at = i; const on = i >= 0; tip.hidden = !on; bars.forEach(b => b.classList.toggle("on", +b.dataset.i === i));
    const x = L + (i + .5) * slot(); plots.forEach(p => { if (p.line) { p.line.setAttribute("visibility", on ? "visible" : "hidden"); if (on) { p.line.setAttribute("x1", x); p.line.setAttribute("x2", x); } } }); if (!on) return;
    const d = list[i]; tip.replaceChildren(el("p", "", day(d.tarih, true)), el("p", "", el("b", "", num(d.toplam_token)), " token"), el("p", "", el("b", "", num(d.soru)), " soru"));
    const tw = tip.offsetWidth; tip.style.left = (x + 14 + tw > W ? x - tw - 14 : x + 14) + "px"; if (speak) live.textContent = `${day(d.tarih, true)}: ${num(d.toplam_token)} token, ${num(d.soru)} soru`;
  }
  area.addEventListener("pointermove", e => { const x = e.clientX - area.getBoundingClientRect().left - L; point(x < 0 ? -1 : Math.min(list.length - 1, Math.floor(x / slot()))); });
  area.addEventListener("pointerleave", () => point(-1)); area.addEventListener("blur", () => point(-1));
  area.addEventListener("focus", () => { if (area.matches(":focus-visible")) point(at < 0 ? list.length - 1 : at, true); });
  area.addEventListener("keydown", e => { const to = { ArrowLeft: Math.max(0, at - 1), ArrowRight: Math.min(list.length - 1, at + 1), Home: 0, End: list.length - 1 }[e.key]; if (e.key === "Escape") point(-1); if (to == null) return; e.preventDefault(); point(at < 0 ? list.length - 1 : to, true); });
  const table = el("table", "sr", el("caption", "", "Günlere göre token ve soru"), el("tbody", "", ...list.map(d => el("tr", "", el("th", "", day(d.tarih)), el("td", "", `${num(d.toplam_token)} token`), el("td", "", `${num(d.soru)} soru`)))));
  return el("section", "rep-days", area, live, table);
}
addEventListener("resize", () => { if (redraw && !$("s-rapor").hidden) redraw(); });
})();
