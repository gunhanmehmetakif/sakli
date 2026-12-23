// A sheet of Excel or CSV. Only the rows and columns in view are in the DOM; rows come from Python 200 at a time.
(() => {
const A = App, { el, button } = A;
const CHUNK = 200, HEAD = 26, ROW = 24, STEPS = [.5, .75, 1, 1.25, 1.5, 2];
const colNo = s => [...s].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
const color = c => { const m = /^#?(?:[0-9a-f]{2})?([0-9a-f]{6})$/i.exec(c || ""); return m ? "#" + m[1] : ""; };
const ALIGN = { sol: "left", orta: "center", "sağ": "right", sag: "right", left: "left", center: "center", right: "right" };
// Widths and heights come in pixels.
const widths = cols => cols.map(c => A.clamp(+c.genislik || 74, 26, 620));
A.cellParts = (host, parts, hidden) => { for (const p of parts || []) { if (p.id == null) { host.append(p.metin || ""); continue; } const t = A.token(p); if (hidden && hidden.has(String(p.id))) t.classList.toggle("open", !hidden.get(String(p.id))); host.append(t); } };
const styleCell = (n, c) => {
  if (c.kalin) n.style.fontWeight = 700; if (c.italik) n.style.fontStyle = "italic";
  if (color(c.zemin)) n.style.background = color(c.zemin); if (color(c.yazi_rengi)) n.style.color = color(c.yazi_rengi);
};

A.grid = (host, { tables, rows, hidden, onMove }) => {
  const space = el("div", "gspace"), head = el("div", "ghead"), scroll = el("div", "gscroll", space), tabs = el("div", "gtabs"), note = el("div", "gnote");
  scroll.tabIndex = 0; scroll.setAttribute("role", "region"); scroll.setAttribute("aria-label", "Tablo"); tabs.setAttribute("role", "group"); tabs.setAttribute("aria-label", "Tablo sayfaları");
  space.append(head); host.replaceChildren(el("div", "grid", scroll, note, tabs));
  let zoom = 1, cur = 0, raf = 0, dead = false, near = null, hot = null, run = 0, cols = "", live = new Map(), search = 0;
  const T = tables.map(t => {
    const w = widths(t.sutunlar), spans = new Map(), anchors = [];
    for (const m of t.birlesik || []) {
      const x = /^([A-Z]+)(\d+):([A-Z]+)(\d+)$/.exec(m.replace(/\$/g, "")); if (!x) continue;
      const s = { c1: colNo(x[1]), r1: +x[2], c2: Math.min(colNo(x[3]), w.length - 1), r2: Math.min(+x[4], t.satir_sayisi) }; anchors.push(s);
      for (let r = s.r1; r <= s.r2; r++) spans.has(r) ? spans.get(r).push(s) : spans.set(r, [s]);
    }
    const X = [0]; w.forEach(v => X.push(X[X.length - 1] + v));
    return { t, X, spans, anchors, H: new Float32Array(t.satir_sayisi).fill(ROW), Y: null, data: [], state: new Map(), top: 0, left: 0 };
  });
  const S = () => T[cur], num = () => Math.max(38, String(S().t.satir_sayisi).length * 9 + 16);
  const measure = s => { s.Y = new Float64Array(s.H.length + 1); for (let i = 0; i < s.H.length; i++) s.Y[i + 1] = s.Y[i] + s.H[i]; };
  T.forEach(measure);
  const at = (arr, v) => { let a = 0, b = arr.length - 1; while (a < b - 1) { const m = (a + b) >> 1; arr[m] <= v ? a = m : b = m; } return a; };
  function chunk(ti, c) {
    const s = T[ti], old = s.state.get(c); if (old) return old;
    const mine = run, p = rows(s.t.no, c * CHUNK + 1, Math.min(CHUNK, s.t.satir_sayisi - c * CHUNK)).then(list => {
      if (dead || mine !== run) return;
      const y0 = s.Y[Math.max(0, at(s.Y, s.top / zoom))]; let first = Infinity;
      for (const r of list) {
        const i = r.no - 1, lines = Math.max(1, ...(r.hucreler || []).map(h => h && h.parcalar ? h.parcalar.reduce((n, p) => n + ((p.metin || "").match(/\n/g) || []).length, 1) : 1));
        s.data[i] = r; s.H[i] = Math.max(20, r.yukseklik || ROW, lines > 1 && !(r.yukseklik > ROW) ? lines * 18 + 6 : 0); first = Math.min(first, i);
      }
      const top = at(s.Y, s.top / zoom), before = s.Y[top]; measure(s);
      if (ti === cur) { if (first < top && s.Y[top] !== before) scroll.scrollTop += (s.Y[top] - before) * zoom; for (const r of list) { const n = live.get(r.no); if (n) { n.remove(); live.delete(r.no); } } note.textContent = ""; draw(); }
    }).catch(e => { if (dead || mine !== run) return; s.state.delete(c); if (ti === cur) note.replaceChildren(A.message(e), button("link", "Yeniden dene", () => { note.textContent = ""; draw(); })); throw e; });
    s.state.set(c, p); return p;
  }
  function drawHead(a, b) {
    const s = S(), N = num();
    head.style.height = HEAD * zoom + "px"; const corner = el("div", "gnum gcorner"); corner.style.width = N * zoom + "px"; head.replaceChildren(corner);
    for (let c = a; c <= b; c++) { const n = el("div", "gcol", s.t.sutunlar[c].harf); n.style.left = (N + s.X[c]) * zoom + "px"; n.style.width = (s.X[c + 1] - s.X[c]) * zoom + "px"; head.append(n); }
  }
  function drawRow(no, a, b) {
    const s = S(), N = num(), r = s.data[no - 1], y = s.Y[no - 1], node = el("div", "gline" + (r ? "" : " gload")), n = el("div", "gnum", String(no)), here = s.spans.get(no) || [];
    node.style.top = (HEAD + y) * zoom + "px"; node.style.height = s.H[no - 1] * zoom + "px"; n.style.width = N * zoom + "px"; node.append(n);
    const list = r ? r.hucreler : [], place = (cell, c, c2, r2, span) => {
      const g = el("div", "gcell" + (span ? " gspan" : "")), x = el("div", "gtxt"); g.style.left = (N + s.X[c]) * zoom + "px"; g.style.width = (s.X[c2 + 1] - s.X[c]) * zoom + "px";
      g.style.height = (s.Y[r2] - y) * zoom + "px";
      if (cell) { styleCell(g, cell); A.cellParts(x, cell.parcalar, hidden()); x.style.textAlign = ALIGN[cell.hizala] || ""; if ((cell.parcalar || []).some(p => (p.metin || "").includes("\n")) || (!span && s.H[no - 1] >= 34)) x.classList.add("many"); }
      g.append(x); node.append(g);
    };
    for (let c = 0; c <= b; c++) {
      const m = here.find(k => c >= k.c1 && c <= k.c2);
      if (m) { if (m.r1 === no && c === m.c1 && m.c2 >= a) place(list[c], m.c1, m.c2, m.r2, true); continue; }
      const cell = list[c]; if (!cell || !cell.parcalar || !cell.parcalar.length && !cell.zemin) continue;
      // Like in Excel, a high row holds wrapped text, and left aligned text runs over the empty cells after it.
      let e = c; if (!["right", "center"].includes(ALIGN[cell.hizala]) && !cell.zemin && cell.parcalar.reduce((k, p) => k + (p.metin || p.gercek || "").length, 0) * 7.2 > s.X[c + 1] - s.X[c]) while (e + 1 < s.t.sutunlar.length && !list[e + 1] && !here.some(k => e + 1 >= k.c1 && e + 1 <= k.c2)) e++;
      if (e >= a) place(cell, c, e, no, e > c);
    }
    return node;
  }
  function draw() {
    if (dead) return; const s = S(), N = num(), total = s.t.satir_sayisi, W = (N + s.X[s.X.length - 1]) * zoom;
    space.style.width = W + "px"; space.style.height = (HEAD + s.Y[total]) * zoom + "px"; space.style.fontSize = 13 * zoom + "px";
    s.top = scroll.scrollTop; s.left = scroll.scrollLeft;
    const vh = scroll.clientHeight, vw = scroll.clientWidth; if (!vh || !total) { drawHead(0, s.t.sutunlar.length - 1); return; }
    const r1 = Math.max(1, at(s.Y, s.top / zoom) + 1 - 8), r2 = Math.min(total, at(s.Y, (s.top + vh) / zoom) + 1 + 8), a = Math.max(0, at(s.X, s.left / zoom - N) - 1), b = Math.min(s.t.sutunlar.length - 1, at(s.X, (s.left + vw) / zoom) + 1);
    const key = `${cur}:${a}:${b}:${zoom}`; if (key !== cols) { cols = key; live.forEach(n => n.remove()); live.clear(); drawHead(a, b); }
    const want = new Set(); for (let r = r1; r <= r2; r++) want.add(r); s.anchors.forEach(m => { if (m.r1 < r1 && m.r2 >= r1) want.add(m.r1); });
    live.forEach((n, r) => { if (!want.has(r)) { n.remove(); live.delete(r); } else n.style.top = (HEAD + s.Y[r - 1]) * zoom + "px"; });
    const add = document.createDocumentFragment(); want.forEach(r => { if (!live.has(r)) { const n = drawRow(r, a, b); live.set(r, n); add.append(n); } }); space.append(add);
    for (let c = Math.floor((r1 - 1) / CHUNK); c <= Math.floor((r2 - 1) / CHUNK); c++) chunk(cur, c).catch(() => {});
    paint(); if (onMove) onMove();
  }
  function paint() { for (const [cls, key] of [["near", near], ["hot", hot]]) space.querySelectorAll(".tok").forEach(t => t.classList.toggle(cls, key != null && t.dataset.id === key)); }
  function redraw() { live.forEach(n => n.remove()); live.clear(); cols = ""; draw(); }
  function drawTabs() { tabs.replaceChildren(...T.map((s, i) => { const b = button("", s.t.ad + (s.t.gizli ? " (gizli sayfa)" : ""), () => open(i)); b.setAttribute("aria-pressed", i === cur); return b; })); }
  function open(i, top, left) { if (i !== cur) { S().top = scroll.scrollTop; cur = i; } drawTabs(); live.forEach(n => n.remove()); live.clear(); cols = ""; const s = S(), y = top ?? s.top, x = left ?? s.left; space.style.height = (HEAD + s.Y[s.t.satir_sayisi]) * zoom + "px"; space.style.width = (num() + s.X[s.X.length - 1]) * zoom + "px"; scroll.scrollTop = y; scroll.scrollLeft = x; draw(); }
  function setZoom(z) { const y = scroll.scrollTop / zoom, x = scroll.scrollLeft / zoom; T.forEach(s => { s.top *= z / zoom; s.left *= z / zoom; }); zoom = z; open(cur, y * z, x * z); }
  scroll.addEventListener("scroll", () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); }); }, { passive: true });
  const ro = new ResizeObserver(() => draw()); ro.observe(scroll);
  drawTabs(); draw();
  return {
    scroll, get zoom() { return zoom; },
    step(d) { const n = d > 0 ? STEPS.find(z => z > zoom + .01) : [...STEPS].reverse().find(z => z < zoom - .01); if (n) setZoom(n); }, limits: [STEPS[0], STEPS[STEPS.length - 1]],
    fit() { const s = S(); setZoom(A.clamp((scroll.clientWidth - 2) / (num() + s.X[s.X.length - 1]), .5, 1.5)); },
    label() { return `${S().t.satir_sayisi.toLocaleString("tr")} satır`; },
    redraw, reload() { run++; T.forEach(s => s.state.clear()); draw(); },
    point(key) { near = key; paint(); },
    async goTo(key) { // the contract gives no cell address, so the rows are searched in order
      const mine = ++search;
      for (let ti = 0; ti < T.length; ti++) for (let c = 0; c * CHUNK < T[ti].t.satir_sayisi; c++) {
        await chunk(ti, c); if (dead || mine !== search) return true;
        for (let i = c * CHUNK; i < Math.min(T[ti].data.length, (c + 1) * CHUNK); i++) {
          const r = T[ti].data[i], col = r ? r.hucreler.findIndex(h => h && (h.parcalar || []).some(p => p.id != null && String(p.id) === key)) : -1; if (col < 0) continue;
          const s = T[ti], x = s.X[col] * zoom, seen = ti === cur && x >= scroll.scrollLeft && x < scroll.scrollLeft + scroll.clientWidth - 120;
          hot = key; open(ti, Math.max(0, s.Y[i] * zoom - scroll.clientHeight * .4), seen ? scroll.scrollLeft : Math.max(0, x - 80)); setTimeout(() => { if (hot === key) { hot = null; paint(); } }, 1800); return true;
        }
      }
      return false;
    },
    state: () => ({ zoom, cur, top: scroll.scrollTop, left: scroll.scrollLeft }),
    restore(s) { zoom = s.zoom; open(s.cur, s.top, s.left); },
    destroy() { dead = true; ro.disconnect(); },
  };
};
// A flat grid with the first rows, only for the moment of the scan.
A.sketch = (host, table, rows) => {
  const w = widths(table.sutunlar); let n = 0, sum = 0; while (n < w.length && (n < 2 || sum + w[n] < 760)) sum += w[n++];
  const body = el("tbody", "", ...rows.slice(0, 34).map(r => el("tr", "", ...w.slice(0, r.hucreler.slice(1).some(Boolean) || !r.hucreler[0] ? n : 1).map((_, c, row) => { const h = r.hucreler[c], line = el("div", "line"), td = el("td", "", line); if (row.length < n) td.colSpan = n; if (h) { A.cellParts(line, h.parcalar); styleCell(td, h); line.style.textAlign = ALIGN[h.hizala] || ""; } return td; }))));
  const cols = el("colgroup", "", ...w.slice(0, n).map(x => { const c = el("col"); c.style.width = x / sum * 100 + "%"; return c; }));
  host.replaceChildren(el("table", "sketch", cols, body));
};
})();
