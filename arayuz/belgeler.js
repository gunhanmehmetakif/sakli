// Approved documents: list, search, view, download, delete.
(() => {
const A = App, { $, el, button, call } = A;
const D = A.docs = { list: null, error: null };

D.load = async () => {
  try { D.list = await call("belgeler"); D.error = null; } catch (e) { D.error = A.message(e); }
  D.render(); if (A.chat) A.chat.docsChanged();
  return D.list || [];
};
D.byNo = no => (D.list || []).find(d => d.no === no);
D.name = no => { const d = D.byNo(no); return d ? A.fileName(d) : `Belge ${no}`; };
D.download = async (no, b) => {
  if (b) b.disabled = true;
  try { const r = await call("belge_indir", no); if (r) A.toast(`Sansürlü dosya kaydedildi: ${r.yol}`); } catch (e) { A.toast(A.message(e)); }
  if (b) b.disabled = false;
};
D.remove = async no => {
  await call("belge_sil", no);
  if (A.chat) A.chat.forget(no);
  if ($("viewer").open) $("viewer").close();
  A.toast("Belge silindi."); await D.load();
};

D.render = () => {
  const host = $("docs"), q = $("docSearch").value.trim().toLocaleLowerCase("tr");
  $("docSearch").hidden = !(D.list && D.list.length);
  if (D.error) return host.replaceChildren(A.state("Belgeler açılamadı", D.error, button("btn line", "Yeniden dene", D.load)));
  if (!D.list) return host.replaceChildren(A.loading("Belgeler açılıyor"));
  if (!D.list.length) return host.replaceChildren(A.state("Henüz onaylı belge yok", "Yüklediğiniz belgeyi kontrol edip onaylayınca burada görünür."));
  const rows = D.list.filter(d => `${A.fileName(d)} ${d.departman}`.toLocaleLowerCase("tr").includes(q));
  if (!rows.length) return host.replaceChildren(A.state("Eşleşen belge yok", "Başka bir ad veya departman yazın."));
  const body = el("tbody", "", ...rows.map(d => {
    const open = button("fname", [A.fileIcon(d), el("span", "", A.fileName(d))], () => D.view(d.no));
    const acts = el("div", "acts");
    const down = button("link", "İndir", e => { e.stopPropagation(); D.download(d.no, down); });
    const del = button("iconbtn", A.icon("trash"), e => { e.stopPropagation(); A.confirmIn(acts, "Silinsin mi?", "Sil", () => D.remove(d.no)); });
    down.setAttribute("aria-label", `${A.fileName(d)} belgesini indir`); del.setAttribute("aria-label", `${A.fileName(d)} belgesini sil`); del.title = "Sil";
    acts.append(down, del);
    const tr = el("tr", "", el("td", "", open), el("td", "muted", d.departman), el("td", "muted", A.date(d.tarih)), el("td", "", A.verdict(d.risk.karar)), el("td", "", acts));
    tr.onclick = e => { if (!e.target.closest("button")) D.view(d.no); };
    return tr;
  }));
  const head = el("tr", "", ...["Ad", "Departman", "Tarih", "Karar", ""].map(t => { const th = el("th", "", t || el("span", "sr", "İşlemler")); th.scope = "col"; return th; }));
  host.replaceChildren(el("table", "files", el("thead", "", head), body));
};
$("docSearch").oninput = D.render;

// Side drawer with the redacted text, opened from the list and from chat.
let view = null, viewNo = 0;
const closeView = () => { if (view) view.destroy(); view = null; };
D.view = async no => {
  const mine = ++viewNo; closeView();
  const box = $("viewer"), close = button("iconbtn", A.icon("close"), () => box.close()); close.setAttribute("aria-label", "Kapat");
  const title = el("h2", "", D.name(no)); title.id = "viewTitle";
  const body = el("div", "drawer-body", A.loading("Belge açılıyor")), foot = el("div", "drawer-foot");
  box.replaceChildren(el("div", "drawer-head", title, close), body, foot);
  box.classList.remove("wide"); if (!box.open) box.showModal();
  if (D.list && !D.byNo(no)) return body.replaceChildren(A.state("Bu belge silinmiş", "Sohbetteki cevaplar duruyor, belgenin kendisi artık yok."));
  try {
    const d = await call("belge_getir", no);
    if (mine !== viewNo || !box.open) return;
    const kind = A.kindOf(d), what = { pdf: "bu sayfaları ve metni", tablo: "bu tabloyu" }[kind] || "bu metni", paper = el("article", "paper still");
    const bar = A.toolbar(body, { get: () => view, onText: t => show(t) });
    const show = text => { closeView(); bar.mode(kind, text); view = A.openView(paper, body, { data: d, text, readOnly: true, src: A.source(no, true), onChange: bar.update }); body.scrollTop = 0; bar.update(); };
    box.classList.toggle("wide", kind !== "metin");
    body.replaceChildren(el("p", "sub", A.verdict(d.risk.karar), ` ${d.departman}, ${A.date(d.tarih)}. Yapay zekâ ${what} görür.`), el("div", "viewbar", bar.node), paper); show(false);
    const down = button("btn line", "Sansürlü dosyayı indir", () => D.download(no, down)), acts = el("div", "row");
    const del = button("btn plain", "Sil", () => A.confirmIn(acts, "Belge silinsin mi?", "Sil", () => D.remove(no)));
    acts.append(button("btn main", "Sohbet et", () => { box.close(); A.chat.start(no); }), down, el("span", "grow"), del);
    foot.replaceChildren(acts);
  } catch (e) { if (mine !== viewNo) return; body.replaceChildren(A.state("Belge açılamadı", A.message(e), button("btn line", "Yeniden dene", () => D.view(no)))); }
};
$("viewer").addEventListener("close", () => { viewNo++; closeView(); });
addEventListener("resize", () => { if (view) view.refit(); });
$("viewer").addEventListener("click", e => { if (e.target === $("viewer")) $("viewer").close(); });
})();
