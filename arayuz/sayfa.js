// PDF pages as pictures, with boxes placed over them. Sizes are relative to the page, so zoom cannot move a box.
(() => {
const A = App, { el, button } = A;
const STEPS = [.5, .75, 1, 1.25, 1.5, 2, 3], WIDEST = 860;

// marks: [{key, page, label, x, y, w, h, open, picture}] in PDF points.
// load(no) returns a promise of a data URL. Pages are asked for only near the visible area.
A.pages = (host, scroller, { list, load, onZoom }) => {
  const widest = Math.max(...list.map(p => p.genislik)), sheets = new Map(), queue = [];
  let zoom = 1, busy = 0, dead = false, first;
  const ready = new Promise(r => { first = r; });
  host.replaceChildren(...list.map(p => {
    const img = el("img"), layer = el("div", "marks"), note = el("div", "pnote"), node = el("div", "sheet", note, img, layer);
    img.alt = `Sayfa ${p.no}`; img.draggable = false; img.hidden = true;
    node.style.width = `calc(var(--s) * ${p.genislik}px)`; node.style.aspectRatio = `${p.genislik} / ${p.yukseklik}`;
    sheets.set(node, { p, img, layer, note, node, near: false, state: "" });
    return node;
  }));
  const all = [...sheets.values()];
  async function pump() {
    while (busy < 2 && queue.length && !dead) {
      const s = queue.shift(); if (!s.near || s.state) continue;
      busy++; s.state = "loading"; s.note.replaceChildren(`Sayfa ${s.p.no} açılıyor`);
      load(s.p.no).then(async src => {
        if (typeof src !== "string" || !src.startsWith("data:image/")) throw new Error("page picture");
        s.img.src = src; await s.img.decode(); s.img.hidden = false; s.state = "ready"; if (s === all[0]) first(true);
      }).catch(e => {
        if (dead) return;
        s.state = "error"; if (s === all[0]) first(false);
        s.note.replaceChildren(el("p", "", A.message(e)), button("btn line small", "Yeniden dene", ev => { ev.stopPropagation(); s.state = ""; queue.push(s); pump(); }));
      }).finally(() => { busy--; if (!s.near && s.state === "ready") free(s); pump(); });
    }
  }
  // Far pages give their picture back, so a long file does not fill the memory.
  function free(s) { if (s.state !== "ready") return; s.img.hidden = true; s.img.removeAttribute("src"); s.state = ""; }
  const io = new IntersectionObserver(es => {
    for (const e of es) { const s = sheets.get(e.target); s.near = e.isIntersecting; if (s.near && !s.state) queue.push(s); else if (!s.near) free(s); }
    pump();
  }, { root: scroller, rootMargin: "120% 0px" });
  const fitWidth = () => { const c = getComputedStyle(scroller); return Math.min(WIDEST, scroller.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight) - 1); }; // 1: part of a pixel must not bring a scroll bar
  function layout() { host.style.setProperty("--s", fitWidth() / widest * zoom); if (onZoom) onZoom(zoom); }
  function setZoom(z) {
    const box = host.getBoundingClientRect(), view = scroller.getBoundingClientRect(), y = (view.top + view.height / 2 - box.top) / box.height, x = (view.left + view.width / 2 - box.left) / box.width;
    zoom = z; layout();
    const b = host.getBoundingClientRect(); scroller.scrollTop += b.top + y * b.height - view.top - view.height / 2; scroller.scrollLeft += b.left + x * b.width - view.left - view.width / 2;
  }
  layout(); all.forEach(s => io.observe(s.node));
  const api = {
    ready, count: all.length, get zoom() { return zoom; },
    step(d) { const next = d > 0 ? STEPS.find(z => z > zoom + .01) : [...STEPS].reverse().find(z => z < zoom - .01); if (next) setZoom(next); },
    fit() { setZoom(1); }, refit: layout, limits: [STEPS[0], STEPS[STEPS.length - 1]], label: () => `Sayfa ${api.current()} / ${all.length}`,
    start(z) { zoom = z; layout(); },
    current() { const v = scroller.getBoundingClientRect(), mid = v.top + v.height * .4; let n = 1; for (const s of all) { if (s.node.getBoundingClientRect().top > mid) break; n = s.p.no; } return n; },
    marks(marks) {
      const by = new Map(); marks.forEach(m => by.has(m.page) ? by.get(m.page).push(m) : by.set(m.page, [m]));
      for (const s of all) s.layer.replaceChildren(...(by.get(s.p.no) || []).map(m => {
        const W = s.p.genislik, H = s.p.yukseklik, lab = el("span", "lab", m.label), n = el("div", "pbox" + (m.picture ? " pic" : "") + (m.open ? " open" : ""), lab);
        Object.assign(n.style, { left: m.x / W * 100 + "%", top: m.y / H * 100 + "%", width: m.w / W * 100 + "%", height: m.h / H * 100 + "%" });
        lab.style.fontSize = Math.min(m.h * .74, m.w * .94 / (m.label.length * .6), 11) / W * 100 + "cqw";
        n.dataset.id = m.key; return n;
      }));
    },
    destroy() { dead = true; io.disconnect(); first(false); host.style.removeProperty("--s"); },
  };
  return api;
};
})();
