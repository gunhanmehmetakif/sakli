// Upload queue and the review desk.
(() => {
const A = App, { $, el, button, call } = A;
const R = A.review = { items: [], current: null };
const MAX = 20 * 1024 * 1024, EXT = /\.(txt|docx|pdf|xlsx|csv)$/i;
let scanning = false;
const visible = () => !$("s-kontrol").hidden;
const isHere = it => R.current === it && visible();
const cssId = id => String(id), picId = A.picId;
const kindOf = it => it.taslak ? A.kindOf(it.taslak) : A.fileKind(it);
const pictures = it => it.taslak.resimler || [];

/* ---- upload ---- */
const read = f => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1] || ""); r.onerror = () => rej(r.error); r.readAsDataURL(f); });
R.addFiles = async files => {
  const bad = [], good = [];
  for (const f of files) {
    if (/\.doc$/i.test(f.name)) bad.push([f.name, "Bu eski biçimi Word'de açıp yeni biçimde kaydedin."]);
    else if (/\.xls$/i.test(f.name)) bad.push([f.name, "Bu eski biçimi Excel'de açıp yeni biçimde kaydedin."]);
    else if (!EXT.test(f.name)) bad.push([f.name, "PDF, Word (.docx), Excel (.xlsx), CSV ve metin (.txt) dosyası yüklenir."]);
    else if (f.size > MAX) bad.push([f.name, "Dosya 20 MB sınırını aşıyor."]);
    else if (!f.size) bad.push([f.name, "Dosya boş."]);
    else good.push(f);
  }
  $("dropErr").textContent = "";
  if (!good.length && !visible()) { $("dropErr").textContent = bad.map(b => b.join(": ")).join(" "); return; }
  const items = good.map(f => ({ ad: f.name, durum: "yukleniyor" }));
  R.items.push(...items, ...bad.map(([ad, hata]) => ({ ad, durum: "hata", hata }))); // refused files stay in the list with their reason
  go(items[0] || R.items[R.items.length - 1]);
  for (let i = 0; i < good.length; i++) {
    const it = items[i];
    try { const r = await call("dosya_yukle", good[i].name, await read(good[i])); it.taslak_id = r.taslak_id; it.ad = r.ad || it.ad; it.durum = "sirada"; }
    catch (e) { it.durum = "hata"; it.hata = A.message(e); }
    if (!R.items.includes(it)) { if (it.taslak_id) call("taslak_iptal", it.taslak_id).catch(() => {}); continue; }
    changed(it); scan();
  }
};
$("pickFile").onclick = async () => {
  $("pickFile").disabled = true; $("dropErr").textContent = "";
  try {
    const got = await call("dosya_sec");
    if (got.length) { const items = got.map(g => ({ ...g, durum: "sirada" })); R.items.push(...items); go(items[0]); scan(); }
  } catch (e) { $("dropErr").textContent = A.message(e); }
  $("pickFile").disabled = false;
};
let depth = 0;
const hasFiles = e => e.dataTransfer && [...e.dataTransfer.types].includes("Files");
addEventListener("dragenter", e => { if (hasFiles(e)) { depth++; document.body.classList.add("dragging"); } });
addEventListener("dragleave", e => { if (hasFiles(e) && --depth <= 0) { depth = 0; document.body.classList.remove("dragging"); } });
addEventListener("dragover", e => { if (hasFiles(e)) { e.preventDefault(); e.dataTransfer.dropEffect = $("s-belgeler").hidden && !visible() ? "none" : "copy"; } });
addEventListener("drop", e => {
  if (!hasFiles(e)) return; e.preventDefault(); depth = 0; document.body.classList.remove("dragging");
  if (!$("s-belgeler").hidden || visible()) R.addFiles([...e.dataTransfer.files]);
});

/* ---- queue ---- */
async function scan() {
  if (scanning) return; scanning = true;
  for (let it; (it = R.items.find(i => i.durum === "sirada"));) {
    it.durum = "taraniyor"; it.parca = null; it.basla = Date.now(); changed(it);
    try { it.taslak = await call("belge_tara", it.taslak_id); it.durum = "hazir"; }
    catch (e) { it.durum = "hata"; it.hata = A.message(e); }
    if (R.items.includes(it)) changed(it);
  }
  scanning = false;
}
function go(it) { R.current = it; if (visible()) R.show(); else location.hash = "kontrol"; badge(); }
function changed(it) { badge(); queue(); if (isHere(it)) R.show(); }
const openItems = () => R.items.filter(i => i.durum !== "onaylandi");
function badge() {
  const open = openItems(), broken = open.filter(i => i.durum === "hata").length, n = open.length - broken, w = $("waiting");
  w.hidden = !n; w.textContent = n; w.title = `${n} belge kontrol bekliyor`;
  const text = [n && `${n} belge onay bekliyor`, broken && `${broken} dosya açılamadı`].filter(Boolean).join(", ");
  $("resume").hidden = !open.length; $("resume").replaceChildren(el("span", "", text), el("span", "link", "Kontrole dön"));
}
$("resume").onclick = () => go(openItems()[0]);
const STATUS = { yukleniyor: "Yükleniyor", sirada: "Sırada", taraniyor: "Taranıyor", hazir: "Bekliyor", hata: "Açılamadı", onaylandi: "Onaylandı" };
function queue() {
  $("queue").replaceChildren(...R.items.map(it => {
    const b = button("", [A.fileIcon(it), el("span", "qn", it.ad), el("span", `qs q-${it.durum}`, STATUS[it.durum])], () => { R.current = it; R.show(); });
    b.setAttribute("aria-pressed", it === R.current); return b;
  }));
}
function drop(it) {
  const i = R.items.indexOf(it); if (i < 0) return; R.items.splice(i, 1);
  if (it.taslak_id && it.durum !== "onaylandi") call("taslak_iptal", it.taslak_id).catch(() => {});
  const next = R.items[i] || R.items[i - 1]; badge();
  if (next) { R.current = next; R.show(); } else { R.current = null; location.hash = "belgeler"; }
}
R.leave = () => { makeOld(); showNo++; Sahne.stop(); closeView(); shown = null; $("pop").hidden = true; $("skip").hidden = true; R.items = R.items.filter(i => i.durum !== "onaylandi"); if (!R.items.includes(R.current)) R.current = null; };

/* ---- the desk ---- */
let shown = null, slow = 0, showNo = 0, view = null, viewKey = "";
const bar = A.toolbar($("desk"), { get: () => view, onText: t => { const it = R.current; it.metin = t; openDoc(it); $("desk").scrollTop = 0; panel(it); } });
$("tools").append(bar.node);
function closeView() { if (view) view.destroy(); view = null; viewKey = ""; }
function tools(on) { $("tools").classList.toggle("away", !on); if (on) bar.update(); }
function openDoc(it) {
  const done = it.durum === "onaylandi", key = `${it.taslak_id}:${done}:${!!it.metin}`; if (view && viewKey === key) return view.update(it.taslak, true);
  const same = view && viewKey === `${it.taslak_id}:${!done}:${!!it.metin}`, keep = same ? view.state() : null; closeView();
  bar.mode(kindOf(it), !!it.metin);
  view = A.openView($("paper"), $("desk"), { data: it.taslak, text: it.metin, readOnly: done, src: A.source(done ? it.belge.no : it.taslak_id, done), onChange: bar.update, keep });
  viewKey = key; if (view.kind === "metin") pageSize(); bar.update();
}
function pageSize() {
  const p = $("paper"), it = R.current; if (view && view.kind !== "metin") { view.refit(); bar.update(); return; }
  p.style.width = "";
  if (it && !view && it.durum !== "hata" && kindOf(it) === "pdf") { // blank sheet in the size the page will have
    const fit = Math.min(860, $("desk").clientWidth - 2 * parseFloat(getComputedStyle($("desk")).paddingLeft));
    p.classList.add("free"); p.style.width = fit + "px"; p.style.minHeight = fit * 1.414 + "px"; return;
  }
  p.classList.remove("free"); const h = $("desk").clientHeight - p.offsetTop - 42;
  p.style.minHeight = Math.max(360, Math.min(p.clientWidth * 1.32, h)) + "px";
}
R.show = async () => {
  if (!R.current) R.current = openItems()[0] || R.items[0];
  const it = R.current, no = ++showNo; if (!it) { location.hash = "belgeler"; return; }
  queue(); clearInterval(slow); $("pop").hidden = true;
  if (it.eski && it.durum === "hazir") { await renew(it); if (!isHere(it) || no !== showNo) return; }
  const paper = $("paper"), stale = () => !isHere(it) || no !== showNo;
  $("tools").hidden = it.durum === "hata";
  if (it.durum === "hata") {
    Sahne.stop(); closeView(); shown = null; pageSize(); paper.replaceChildren(el("p", "sub", "Bu dosya gösterilemiyor.")); $("skip").hidden = true;
    $("reviewSide").replaceChildren(el("div", "side-body", el("h2", "head", "Belge açılamadı"), el("p", "why", it.ad), el("p", "why err", it.hata), el("div", "stack",
      it.taslak_id ? button("btn main", "Yeniden dene", () => { it.durum = "sirada"; changed(it); scan(); }) : null, button("btn line", "Listeden çıkar", () => drop(it)))));
    return;
  }
  if (!it.taslak) {
    if (!(Sahne.busy && shown === "wait" + it.ad)) { closeView(); tools(false); paper.replaceChildren(); $("desk").scrollTop = 0; pageSize(); Sahne.wait(paper); shown = "wait" + it.ad; }
    $("skip").hidden = true; waiting(it);
    slow = setInterval(() => { if (R.current === it && !it.taslak) waiting(it); }, 4000);
    return;
  }
  const fresh = shown !== it; shown = it;
  if (it.gosterildi) {
    if (fresh || !view) { Sahne.stop(); if (fresh) closeView(); openDoc(it); $("desk").scrollTop = 0; }
    Sahne.stop(); $("skip").hidden = true; tools(true); return panel(it);
  }
  it.gosterildi = true; $("skip").hidden = A.reduced; tools(false); found(it, []);
  const kind = kindOf(it); let ok = true; closeView();
  if (A.reduced) Sahne.stop();
  else if (kind === "pdf") { openDoc(it); ok = await Promise.race([view.ready, A.wait(9000)]); } // the first page is the texture of the sheet
  else if (kind === "tablo") {
    const t = it.taslak.tablolar.find(x => x.satir_sayisi) || it.taslak.tablolar[0]; pageSize();
    try { const rows = await Promise.race([call("taslak_satirlar", it.taslak_id, t.no, 1, Math.min(40, t.satir_sayisi)), A.wait(9000).then(() => [])]); if (stale()) return; A.sketch(paper, t, rows); } catch (e) { ok = false; }
  } else { A.renderText(paper, it.taslak.parcalar); pageSize(); }
  if (stale()) return;
  $("desk").scrollTop = 0;
  if (ok && !A.reduced) { await Sahne.play(paper, ids => { if (isHere(it)) found(it, ids); }); if (stale()) return; }
  Sahne.stop(); if (!view) { openDoc(it); if (kind !== "metin" && !A.reduced) paper.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220 }); }
  $("skip").hidden = true; tools(true); panel(it);
};
// The labels of a draft are a preview: an approval or a chat message may have taken the numbers.
// Setting a finding to the value it already has returns the draft with the numbers of now.
const makeOld = () => R.items.forEach(i => { i.eski = true; });
async function renew(it) {
  it.eski = false; const b = it.taslak.bulgular[0]; if (!b) return;
  try { it.taslak = merge(it.taslak, await call("bulgu_degistir", it.taslak_id, b.id, b.gizli)); if (shown === it) shown = null; } catch (e) { A.toast(A.message(e)); }
}
$("skip").onclick = () => Sahne.finish();
addEventListener("resize", () => { if (visible()) pageSize(); });
function waiting(it) {
  const sec = it.basla ? (Date.now() - it.basla) / 1000 : 0, load = A.info.modeller === "yukleniyor";
  const text = it.durum === "yukleniyor" ? "Dosya okunuyor." : it.durum === "sirada" ? "Önündeki belge bitince taranacak." : load ? "Tarama modelleri hazırlanıyor. İlk belge biraz uzun sürebilir." : sec > 8 ? "Uzun belgeler bir dakikayı bulabilir. Bu sırada başka ekrana geçebilirsiniz." : "Özel veriler bu bilgisayarda aranıyor.";
  const bar = el("div", "progress", el("i")); bar.id = "scanBar"; bar.setAttribute("role", "progressbar"); bar.setAttribute("aria-label", "Taranıyor");
  $("reviewSide").replaceChildren(el("div", "side-body", el("h2", "head", it.durum === "sirada" ? "Sırada" : "Taranıyor"), el("p", "why", it.ad), bar, el("p", "hint", text), el("div", "stack", button("btn line", "Vazgeç", () => drop(it)))));
  progress(it);
}
// Python tells how many pieces of the text the models have read.
function progress(it) {
  const bar = $("scanBar"); if (!bar || !it.parca || it.durum !== "taraniyor") return;
  const p = Math.round(it.parca.yapilan / it.parca.toplam * 100);
  bar.classList.add("known"); bar.firstChild.style.width = p + "%"; bar.setAttribute("aria-valuenow", p); $("reviewSide").querySelector(".head").textContent = `Taranıyor, %${p}`;
}
A.on.tarama_ilerleme = d => { const it = R.items.find(i => i.taslak_id === d.taslak_id); if (!it || d.toplam < 2) return; it.parca = d; if (isHere(it) && !it.taslak) progress(it); };
function kinds(list) { const m = new Map(); list.forEach(b => m.set(b.tur_adi, (m.get(b.tur_adi) || 0) + 1)); return [...m]; }
function found(it, ids) {
  const set = new Set(ids), list = [...it.taslak.bulgular.filter(b => set.has(cssId(b.id))), ...pictures(it).filter(r => set.has(picId(r)))];
  $("reviewSide").replaceChildren(el("div", "side-body", el("h2", "head", "Sansürleniyor"), el("p", "why", it.ad), el("ul", "kinds", ...kinds(list).map(([n, c]) => el("li", "", el("span", "", n), el("b", "", String(c)))))));
}

/* ---- findings ---- */
// A big table answers a click with only the changed finding.
function merge(old, r) {
  if (!r.degisen) return r;
  const b = r.degisen; for (const p of old.parcalar) if (p.id === b.id) p.gizli = b.gizli;
  return { ...old, risk: r.risk, bulgular: old.bulgular.map(x => x.id === b.id ? b : x) };
}
async function change(it, fn, structural) {
  if (it.busy) return false; it.busy = true;
  try {
    it.taslak = merge(it.taslak, await fn());
    if (!isHere(it)) { shown = null; return true; }
    if (view) view.update(it.taslak, structural);
    panel(it); return true;
  } catch (e) { if (!structural) { A.toast(A.message(e)); if (isHere(it)) panel(it); } else throw e; return false; }
  finally { it.busy = false; }
}
const toggle = (it, b) => change(it, () => call("bulgu_degistir", it.taslak_id, b.id, !b.gizli));
const togglePic = (it, r) => change(it, () => call("resim_degistir", it.taslak_id, r.id, !r.gizli));
// Pointing at a row marks its places, pointing at a place marks its row.
const PLACE = ".tok, .pbox, .wtok";
function point(key) {
  document.querySelectorAll("#reviewSide .near").forEach(x => x.classList.remove("near")); if (view) view.point(key); if (key == null) return;
  const row = $("reviewSide").querySelector(`li[data-key="${CSS.escape(key)}"]`); if (row) row.classList.add("near"); return row;
}
let pointed = null; const pointTo = k => { if (k !== pointed) { pointed = k; point(k); } };
$("paper").addEventListener("pointerover", e => { const t = e.target.closest(PLACE); pointTo(t && !Sahne.busy ? t.dataset.id : null); });
$("paper").addEventListener("pointerleave", () => pointTo(null));
$("reviewSide").addEventListener("pointerover", e => { const li = e.target.closest("li[data-key]"); pointTo(li ? li.dataset.key : null); });
$("reviewSide").addEventListener("pointerleave", () => pointTo(null));
async function jump(key) {
  if (!view) return; const slowNote = setTimeout(() => A.toast("Tabloda aranıyor"), 700);
  try { if (!await view.goTo(key)) A.toast(view.kind === "metin" ? "Metinde bulunamadı." : "Bu görünümde bulunamadı, “Metin” görünümüne bakın."); } catch (e) { A.toast(A.message(e)); }
  clearTimeout(slowNote);
}
function finding(it, b, locked) {
  const sw = button("mini", el("i"), () => toggle(it, b)); sw.setAttribute("role", "switch"); sw.setAttribute("aria-checked", b.gizli); sw.dataset.f = b.id; sw.disabled = locked;
  sw.setAttribute("aria-label", `${b.gercek} sansürlensin`); sw.title = b.gizli ? "Sansürü aç" : "Sansürle";
  const name = button("fgo", [el("span", "freal", b.gercek), el("span", "flab", `${b.etiket}${b.adet > 1 ? `, ${b.adet} kez` : ""}${b.elle ? ", elle eklendi" : ""}`)], () => jump(cssId(b.id))); name.title = "Belgede göster";
  const li = el("li", b.gizli ? "" : "off", name, sw); li.dataset.key = cssId(b.id);
  if (b.uyari) li.append(el("p", "same caution", b.uyari));
  if (!locked && b.tur === "KISI" && b.diger_belgeler && b.diger_belgeler.length) {
    const d = b.diger_belgeler, where = d.length > 1 ? `“${d[0]}” ve ${d.length - 1} belgede daha var` : `“${d[0]}” belgesinde de var`;
    li.append(el("p", "same", `Bu isim ${where}. Aynı kişi sayıldı. `, button("link", "Farklı kişi", async () => { try { await change(it, () => call("kisi_ayir", it.taslak_id, b.id), true); A.toast("Bu belgedeki kişiye yeni etiket verildi."); } catch (e) { A.toast(A.message(e)); } })));
  }
  return li;
}
function picture(it, r, locked, many) {
  const sw = button("mini", el("i"), () => togglePic(it, r)); sw.setAttribute("role", "switch"); sw.setAttribute("aria-checked", r.gizli); sw.dataset.f = picId(r); sw.disabled = locked;
  sw.setAttribute("aria-label", `${r.tur_adi} kapatılsın`); sw.title = r.gizli ? "Aç" : "Kapat";
  const name = button("fgo", [el("span", "freal", r.tur_adi), el("span", "flab", (r.gizli ? "Kapalı" : "Açık") + (many ? `, sayfa ${r.sayfa}` : ""))], () => jump(picId(r))); name.title = "Belgede göster";
  const li = el("li", r.gizli ? "" : "off", name, sw); li.dataset.key = picId(r);
  if (!r.gizli && (r.tur === "karekod" || r.tur === "barkod")) li.append(el("p", "same caution", "Bu kod gerçek belgeyi açabilir."));
  return li;
}
// Parts of the file that could not be checked, for example a picture in Word. Shown, but never a lock.
const notes = list => list && list.length ? el("div", "notes", ...[...new Set(list)].map(t => el("p", "same caution", t))) : null;
function panel(it) {
  const side = $("reviewSide"), t = it.taslak, done = it.durum === "onaylandi", y = side.querySelector(".findings") ? side.querySelector(".findings").scrollTop : 0;
  const focus = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.f : null;
  const open = t.bulgular.filter(b => !b.gizli).length, pics = pictures(it), openPics = pics.filter(r => !r.gizli).length, list = el("div", "findings");
  if (!done && notes(t.uyarilar)) list.append(notes(t.uyarilar));
  if (!t.bulgular.length) list.append(A.state("Özel veri bulunamadı", kindOf(it) === "pdf" ? "Sayfayı yine de okuyun. Kaçan bir şey varsa “Kelime ekle” ile sansürleyin." : "Metni yine de okuyun. Kaçan bir şey varsa seçip sansürleyin."));
  const groups = new Map(); t.bulgular.forEach(b => groups.has(b.tur_adi) ? groups.get(b.tur_adi).push(b) : groups.set(b.tur_adi, [b]));
  groups.forEach((g, n) => { // thousands of rows would make every click slow; an opened value is always in the list
    const most = (it.more || {})[n] || 100, part = g.filter((b, i) => i < most || !b.gizli), rest = g.length - part.length;
    list.append(el("h3", "", n, el("span", "", g.length.toLocaleString("tr"))), el("ul", "flist", ...part.map(b => finding(it, b, done))));
    if (rest) list.append(button("link", `${rest.toLocaleString("tr")} veri daha`, () => { it.more = { ...it.more, [n]: most + 500 }; panel(it); }));
  });
  if (pics.length) list.append(el("h3", "", "Resimler ve kodlar", el("span", "", String(pics.length))), el("ul", "flist", ...pics.map(r => picture(it, r, done, t.sayfalar && t.sayfalar.length > 1))));
  const foot = el("div", "side-foot");
  if (done) {
    const down = button("btn main", "Sansürlü dosyayı indir", () => A.docs.download(it.belge.no, down));
    const next = openItems().find(i => i.durum !== "hata");
    foot.append(...[el("p", "done", A.icon("ok"), "Belge onaylandı"), notes([...(it.belge.uyarilar || []), ...(t.uyarilar || []).filter(x => !x.includes("yaklaşık"))])].filter(Boolean), down, button("btn line", "Sohbet et", () => A.chat.start(it.belge.no)),
      next ? button("link", `Sıradaki belge: ${next.ad}`, () => { R.current = next; R.show(); }) : button("link", "Belgelere dön", () => location.hash = "belgeler"));
  } else {
    if (open || openPics) foot.append(el("p", "hint warn", `${[open && `${open} verinin`, openPics && `${openPics} resmin`].filter(Boolean).join(" ve ")} sansürü açık. Dosyada ve sohbette gerçek hâli görünür.`));
    const sel = el("select", "", new Option("Departman seçin", "")); sel.id = "dept"; (A.info.departmanlar || []).forEach(d => sel.add(new Option(d, d))); sel.value = it.departman || "";
    const err = el("p", "err"); err.id = "deptErr"; err.setAttribute("role", "alert"); sel.setAttribute("aria-describedby", "deptErr");
    sel.onchange = () => { it.departman = sel.value; err.textContent = ""; sel.removeAttribute("aria-invalid"); };
    const lab = el("label", "", "Departman"); lab.htmlFor = "dept";
    const ok = button("btn main", "Onayla", async () => {
      if (!sel.value) { err.textContent = "Belgenin departmanını seçin."; sel.setAttribute("aria-invalid", "true"); return sel.focus(); }
      ok.disabled = true; ok.textContent = "Onaylanıyor";
      try { it.belge = await call("belge_onayla", it.taslak_id, sel.value); it.durum = "onaylandi"; makeOld(); badge(); queue(); A.docs.load(); if (isHere(it)) { openDoc(it); panel(it); $("reviewSide").querySelector(".side-foot .btn").focus(); } }
      catch (e) { err.textContent = A.message(e); ok.disabled = false; ok.textContent = "Onayla"; }
    });
    const acts = el("div", "row split"); acts.append(button("btn line", "Vazgeç", () => A.confirmIn(acts, "Taslak silinsin mi?", "Sil", async () => drop(it))), ok);
    foot.append(lab, sel, err, acts);
  }
  side.replaceChildren(el("div", "side-top", A.verdict(t.risk.karar, true), el("p", "why", `${t.risk.puan.toLocaleString("tr")} puan. ${t.risk.neden}`),
    done ? null : el("div", "row split", view && view.kind === "pdf" ? button("link", "Metinden seç", () => { it.metin = true; openDoc(it); $("desk").scrollTop = 0; panel(it); }) : el("span", "hint", t.bulgular.length ? `${t.bulgular.length.toLocaleString("tr")} özel veri bulundu` : ""), button("link", "Kelime ekle", e => ask("", e.currentTarget.getBoundingClientRect(), true)))), list, foot);
  list.scrollTop = y;
  if (focus) { const f = side.querySelector(`[data-f="${CSS.escape(focus)}"]`); if (f) f.focus({ preventScroll: true }); }
}
$("paper").addEventListener("click", e => {
  const t = e.target.closest(PLACE), it = R.current;
  if (!t || !it || it.durum !== "hazir" || Sahne.busy || !getSelection().isCollapsed) return;
  const key = t.dataset.id, b = it.taslak.bulgular.find(x => cssId(x.id) === key), r = b ? null : pictures(it).find(x => picId(x) === key);
  const done = b ? toggle(it, b) : r ? togglePic(it, r) : null;
  if (done) done.then(() => { const row = isHere(it) && point(key); if (row) row.scrollIntoView({ block: "nearest" }); });
});

/* ---- select a word to redact ---- */
for (const [k, n] of Object.entries(A.TYPES)) $("popType").add(new Option(n, k));
$("popType").value = "DIGER";
function guess(s) { return /@/.test(s) ? "EPOSTA" : /^TR\d\d/.test(s) ? "IBAN" : /^\d{11}$/.test(s) ? "TC" : /^0?5[\d ]{8,}$/.test(s) ? "TELEFON" : /^\d{1,2}[./]\d{1,2}[./]\d{4}$/.test(s) ? "DOGUM" : /^\d[\d .-]*$/.test(s) ? "NUMARA" : /^\p{Lu}\p{L}+( \p{Lu}\p{L}+)+$/u.test(s) ? "KISI" : "DIGER"; }
function ask(text, rect, focus) {
  const p = $("pop"); p.hidden = false; $("popErr").textContent = ""; $("popWord").value = text; if (text) $("popType").value = guess(text);
  const w = p.offsetWidth, h = p.offsetHeight;
  p.style.left = A.clamp(rect.left + rect.width / 2 - w / 2, 12, innerWidth - w - 12) + "px";
  p.style.top = (rect.top - h - 10 > 66 ? rect.top - h - 10 : Math.min(rect.bottom + 10, innerHeight - h - 12)) + "px";
  if (focus) $("popWord").focus();
}
function fromSelection() {
  const it = R.current, s = getSelection();
  if (!visible() || !it || it.durum !== "hazir" || Sahne.busy || !s.rangeCount || s.isCollapsed) return;
  const r = s.getRangeAt(0), from = r.startContainer.nodeType === 3 ? r.startContainer.parentElement : r.startContainer;
  if (!$("paper").contains(from) || from.closest(PLACE)) return;
  const block = from.closest(".line, .gtxt, .docx p"); if (!block) return;
  // Work on the text of the whole block: a word may be cut into several pieces in Word.
  const t = block.textContent, w = /[\p{L}\p{N}]/u, size = (n, k) => { const x = document.createRange(); x.setStart(block, 0); x.setEnd(n, k); return x.toString().length; };
  let a = size(r.startContainer, r.startOffset), b = block.contains(r.endContainer) ? size(r.endContainer, r.endOffset) : t.length, low = 0, high = t.length;
  for (const k of block.querySelectorAll(PLACE)) { const x = size(k, 0), y = x + k.textContent.length; if (y <= a) low = Math.max(low, y); else if (x >= b) high = Math.min(high, x); else return; }
  while (a < b && !w.test(t[a])) a++; while (b > a && !w.test(t[b - 1])) b--;
  if (a === b) return;
  while (a > low && w.test(t[a - 1])) a--; while (b < high && w.test(t[b])) b++;
  ask(t.slice(a, b).replace(/\s+/g, " "), r.getBoundingClientRect());
}
document.addEventListener("mousedown", e => { if (!$("pop").contains(e.target)) $("pop").hidden = true; });
document.addEventListener("mouseup", e => { if (!$("pop").contains(e.target)) setTimeout(fromSelection); });
$("desk").addEventListener("scroll", () => $("pop").hidden = true, { passive: true, capture: true });
$("pop").addEventListener("keydown", e => { if (e.key === "Escape") $("pop").hidden = true; });
$("pop").onsubmit = async e => {
  e.preventDefault(); const it = R.current, w = $("popWord").value.trim(), type = $("popType").value;
  if (!w) { $("popErr").textContent = "Sansürlenecek kelimeyi yazın."; return $("popWord").focus(); }
  try { if (await change(it, () => call("kelime_ekle", it.taslak_id, w, type), true)) { $("pop").hidden = true; getSelection().removeAllRanges(); A.toast(`“${w}” sansürlendi.`); } }
  catch (err) { $("popErr").textContent = A.message(err); }
};
R.badge = badge;
R.refresh = () => { const it = R.current; if (it && isHere(it) && !it.taslak && it.durum !== "hata") waiting(it); };
})();
