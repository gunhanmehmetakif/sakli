// One frame for every kind of file: PDF pages, Word, table, plain text. Review desk and viewer both use it.
(() => {
const A = App, { el, button } = A;
A.kindOf = d => d.gorunum || (d.sayfalar && d.sayfalar.length ? "pdf" : d.tablolar && d.tablolar.length ? "tablo" : "metin");
A.picId = r => "r:" + r.id;
const hiddenMap = d => new Map([...(d.bulgular || []).map(b => [String(b.id), b.gizli]), ...(d.resimler || []).map(r => [A.picId(r), r.gizli])]);

function pdfMarks(d) {
  const hidden = hiddenMap(d), out = [];
  for (const s of d.sayfalar) for (const k of s.kutular || []) out.push({ key: String(k.bulgu_id), page: s.no, label: k.etiket, x: k.x, y: k.y, w: k.w, h: k.h, open: hidden.get(String(k.bulgu_id)) === false });
  for (const r of d.resimler || []) out.push({ key: A.picId(r), page: r.sayfa, label: r.tur_adi, x: r.x, y: r.y, w: r.w, h: r.h, open: !r.gizli, picture: true });
  return out;
}
const setOpen = (host, hidden) => host.querySelectorAll("[data-id]").forEach(t => { if (hidden.has(t.dataset.id)) t.classList.toggle("open", !hidden.get(t.dataset.id)); });

/* ---- Word ---- */
const WORD = { className: "docx", inWrapper: true, breakPages: true, ignoreLastRenderedPageBreak: false, renderAltChunks: false, renderChanges: false, renderComments: false, useBase64URL: true, experimental: false };
// Nothing in the file may reach outside: external relations and embedded HTML parts are cut before drawing.
async function cleanDocx(base64) {
  const zip = await JSZip.loadAsync(base64, { base64: true });
  for (const f of Object.values(zip.files)) {
    if (!/\.rels$/i.test(f.name)) continue;
    const xml = new DOMParser().parseFromString(await f.async("string"), "application/xml"); let cut = false;
    for (const r of [...xml.getElementsByTagNameNS("*", "Relationship")]) if (/external/i.test(r.getAttribute("TargetMode") || "") || /aFChunk|oleObject|attachedTemplate|subDocument/i.test(r.getAttribute("Type") || "")) { r.remove(); cut = true; }
    if (cut) zip.file(f.name, new XMLSerializer().serializeToString(xml));
  }
  return zip.generateAsync({ type: "blob" });
}
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// Labels (or opened real values) become bands. Word may cut one label into several runs, so whole paragraphs are searched.
function markWord(host, d) {
  const what = new Map(); for (const p of d.parcalar) if (p.id != null) { const open = p.gizli === false, s = open ? p.gercek : p.etiket; if (s && !what.has(s)) what.set(s, { id: String(p.id), open }); }
  if (!what.size) return;
  const re = new RegExp([...what.keys()].sort((a, b) => b.length - a.length).map(s => { const x = esc(s).replace(/\s+/g, "\\s+"); return s[0] === "[" ? x : `(?<![\\p{L}\\p{N}])${x}(?![\\p{L}\\p{N}])`; }).join("|"), "gu");
  for (const block of host.querySelectorAll("p")) {
    const nodes = []; let text = ""; const walk = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
    for (let n; (n = walk.nextNode());) { nodes.push([n, text.length]); text += n.data; }
    const found = [...text.matchAll(re)]; if (!found.length) continue;
    for (const m of found.reverse()) {
      const w = what.get(m[0]) || what.get(m[0].replace(/\s+/g, " ")); if (!w) continue; const a = m.index, b = a + m[0].length;
      const hit = nodes.filter(([n, at]) => at < b && at + n.data.length > a);
      hit.reverse().forEach(([n, at], i) => {
        const from = Math.max(0, a - at), to = Math.min(n.data.length, b - at); if (from >= to) return;
        if (to < n.data.length) n.splitText(to); const mid = from ? n.splitText(from) : n, s = el("span", `wtok${w.open ? " open" : ""}${i === hit.length - 1 ? " a" : ""}${i === 0 ? " z" : ""}`); s.dataset.id = w.id; mid.replaceWith(s); s.append(mid);
      });
    }
  }
}
function wordView(host, scroller, { load, onZoom }) {
  let zoom = 1, base = 1, no = 0, dead = false, box = null, first; const ready = new Promise(r => { first = r; }), steps = [.5, .75, 1, 1.25, 1.5, 2, 3];
  const apply = () => { if (box) box.style.zoom = base * zoom; if (onZoom) onZoom(); };
  function refit() {
    const page = box && box.querySelector("section"); if (!page) return; box.style.zoom = 1; const c = getComputedStyle(scroller);
    base = Math.min(860, scroller.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight)) / Math.max(...[...box.querySelectorAll("section")].map(s => s.offsetWidth)); apply();
  }
  const setZoom = z => { const y = (scroller.scrollTop + scroller.clientHeight / 2 - host.offsetTop) / host.offsetHeight; zoom = z; apply(); scroller.scrollTop = host.offsetTop + y * host.offsetHeight - scroller.clientHeight / 2; };
  async function render(d) {
    const mine = ++no; if (!box) host.replaceChildren(A.loading("Belge açılıyor")); else host.classList.add("busy");
    try {
      const blob = await cleanDocx((await load()).dosya); if (dead || mine !== no) return;
      const css = el("div"), body = el("div"), next = el("div", "word", css, body); next.style.cssText = "position:absolute;visibility:hidden;left:0;top:0"; host.append(next);
      try { await docx.renderAsync(blob, body, css, WORD); } catch (e) { next.remove(); throw e; }
      if (dead || mine !== no) { next.remove(); return; }
      next.querySelectorAll("iframe, object, embed, script, link").forEach(n => n.remove());
      next.querySelectorAll("a, area").forEach(a => { a.removeAttribute("href"); a.removeAttribute("target"); });
      markWord(next, d);
      const y = scroller.scrollTop; next.style.cssText = ""; host.replaceChildren(next); box = next; refit(); scroller.scrollTop = y; first(true);
    } catch (e) { if (dead || mine !== no) return; console.error("word", e); box = null; host.replaceChildren(el("div", "paper", A.state("Belge görünümü açılamadı", "“Metin” görünümünden devam edebilirsiniz.", button("btn line", "Yeniden dene", () => render(d))))); first(false); }
    finally { if (mine === no) host.classList.remove("busy"); }
  }
  return { ready, render, refit, limits: [.5, 3], get zoom() { return zoom; }, set start(z) { zoom = z; }, step(d) { const n = d > 0 ? steps.find(z => z > zoom + .01) : [...steps].reverse().find(z => z < zoom - .01); if (n) setZoom(n); }, fit() { setZoom(1); }, label: () => "Word belgesi", destroy() { dead = true; first(false); } };
}

/* ---- plain text ---- */
function textView(host, scroller, { onZoom }) {
  const steps = [.75, 1, 1.25, 1.5, 2]; let zoom = 1; const set = z => { zoom = z; host.style.zoom = z === 1 ? "" : z; if (onZoom) onZoom(); };
  return { ready: Promise.resolve(true), limits: [.75, 2], get zoom() { return zoom; }, step(d) { const n = d > 0 ? steps.find(z => z > zoom + .01) : [...steps].reverse().find(z => z < zoom - .01); if (n) set(n); }, fit() { set(1); }, refit() {}, label: () => "", set start(z) { set(z); }, destroy() { host.style.zoom = ""; } };
}

// src: {page(no), word(), rows(table, from, count)}. Returns null values never; every view answers the same calls.
A.openView = (host, scroller, { data, text, readOnly, src, onChange, keep }) => {
  const kind = text ? "metin" : A.kindOf(data); let d = data, v, marks = 0;
  host.classList.remove("free", "gridhost"); host.style.width = host.style.minHeight = ""; scroller.classList.toggle("fill", kind === "tablo");
  if (kind !== "metin") host.classList.add("free"); if (kind === "tablo") host.classList.add("gridhost");
  const drawMarks = () => { const m = readOnly ? [] : pdfMarks(d); marks = m.length; v.marks(m); };
  if (kind === "pdf") { v = A.pages(host, scroller, { list: d.sayfalar, load: src.page, onZoom: onChange }); drawMarks(); }
  else if (kind === "word") { v = wordView(host, scroller, { load: src.word, onZoom: onChange }); if (keep) v.start = keep.zoom; v.render(d); if (keep) v.ready.then(ok => { if (ok) scroller.scrollTop = keep.top; }); }
  else if (kind === "tablo") { v = A.grid(host, { tables: d.tablolar, rows: src.rows, hidden: () => hiddenMap(d), onMove: onChange }); if (keep) v.restore(keep); }
  else { v = textView(host, scroller, { onZoom: onChange }); A.renderText(host, d.parcalar); if (keep) v.start = keep.zoom; }
  if (keep && (kind === "pdf" || kind === "metin")) { if (kind === "pdf") v.start(keep.zoom); scroller.scrollTop = keep.top; }
  const els = key => host.querySelectorAll(`[data-id="${CSS.escape(key)}"]`);
  return {
    kind, ready: v.ready || Promise.resolve(true), get zoom() { return v.zoom; }, limits: v.limits, step: n => v.step(n), fit: () => v.fit(), label: () => v.label(), refit: () => v.refit && v.refit(),
    // structural: labels or places changed, not only open/closed
    update(next, structural) {
      const old = d; d = next;
      if (kind === "word") return v.render(d);
      if (kind === "tablo") return structural ? v.reload() : setOpen(host, hiddenMap(d));
      if (kind === "pdf") return structural || pdfMarks(d).length !== marks ? drawMarks() : setOpen(host, hiddenMap(d));
      if (structural || old.parcalar.length !== d.parcalar.length) { const y = scroller.scrollTop; A.renderText(host, d.parcalar); scroller.scrollTop = y; } else setOpen(host, hiddenMap(d));
    },
    point(key) { if (v.point) return v.point(key); host.querySelectorAll(".near").forEach(x => x.classList.remove("near")); if (key != null) els(key).forEach(x => x.classList.add("near")); },
    async goTo(key) {
      if (v.goTo) return v.goTo(key); const t = [...els(key)]; if (!t.length) return false;
      t[0].scrollIntoView({ block: "center", inline: "nearest" }); host.querySelectorAll(".hot").forEach(x => x.classList.remove("hot")); t.forEach(x => x.classList.add("hot")); setTimeout(() => t.forEach(x => x.classList.remove("hot")), 1800); return true;
    },
    state: () => v.state ? v.state() : { zoom: v.zoom, top: scroller.scrollTop },
    destroy() { v.destroy(); host.classList.remove("free", "gridhost", "busy"); scroller.classList.remove("fill"); },
  };
};

// Toolbar above the document: view switch, page or row count, zoom.
const SWITCH = { pdf: "Sayfa", word: "Belge", tablo: "Tablo" };
A.toolbar = (scroller, { get, onText }) => {
  const seg = el("div", "seg"), where = el("span", "where"), level = el("span", "level"), tool = (t, name, f) => { const x = button("tool", t, f); x.setAttribute("aria-label", name); x.title = name; return x; };
  const less = tool("−", "Uzaklaştır", () => get().step(-1)), more = tool("+", "Yakınlaştır", () => get().step(1)), fit = tool("Sığdır", "Genişliğe sığdır", () => get().fit()); let raf = 0;
  seg.setAttribute("role", "group"); seg.setAttribute("aria-label", "Görünüm");
  const update = () => { const v = get(); if (!v) return; level.textContent = `%${Math.round(v.zoom * 100)}`; less.disabled = v.zoom <= v.limits[0] + .001; more.disabled = v.zoom >= v.limits[1] - .001; where.textContent = v.label(); };
  scroller.addEventListener("scroll", () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; update(); }); }, { passive: true });
  return { node: el("div", "ptools", seg, where, less, level, more, fit), update,
    mode(kind, text) { seg.hidden = kind === "metin"; seg.replaceChildren(...[[SWITCH[kind], false], ["Metin", true]].map(([t, v]) => { const x = button("", t, () => { if (v !== text) { onText(v); const f = seg.querySelector("[aria-pressed=true]"); if (f) f.focus(); } }); x.setAttribute("aria-pressed", v === text); return x; })); } };
};
A.source = (id, done) => done
  ? { page: async n => (await A.call("belge_sayfa", id, n)).resim, word: () => A.call("belge_word", id), rows: (t, a, n) => A.call("belge_satirlar", id, t, a, n) }
  : { page: async n => (await A.call("taslak_sayfa", id, n)).resim, word: () => A.call("taslak_word", id), rows: (t, a, n) => A.call("taslak_satirlar", id, t, a, n) };
})();
