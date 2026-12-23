// Chat: conversations, message box with labels, streaming answers, flipping cards, CSV.
(() => {
const A = App, { $, el, button, call } = A;
const C = A.chat = { list: null, id: null, title: "", messages: [], chips: [], ai: false, sending: false, loading: false, error: null };
const streams = new Map(); // answer id -> {sohbet_id, parcalar, node}
const ended = new Set();
let char = null, providers = [], loadNo = 0;

/* ---- cards: a label that turns over to the real value ---- */
function card(p, real) {
  const k = el("span", "card" + (real ? " real" : ""), el("span", "f-lab", p.etiket), el("span", "f-real", p.gercek));
  k.tabIndex = 0; k.dataset.lab = p.etiket; k.dataset.type = p.tur_adi || ""; return k;
}
function turn(k, real, delay = 0) {
  if (k.classList.contains("real") === real && !k.anim) return;
  if (k.anim) { k.anim.forEach(a => a.cancel()); clearTimeout(k.timer); k.anim = null; k.classList.remove("turning"); }
  const r = k.getBoundingClientRect();
  if (A.reduced || document.hidden || !r.width || r.bottom < 0 || r.top > innerHeight) { k.classList.toggle("real", real); return; }
  k.anim = [];
  k.timer = setTimeout(() => {
    k.classList.add("turning"); k.classList.toggle("real", !real); const w1 = k.offsetWidth;
    k.classList.toggle("real", real); const w2 = k.offsetWidth; k.classList.toggle("real", !real);
    const a = k.animate([{ width: w1 + "px", transform: "perspective(420px) rotateY(0deg)" }, { width: (w1 + w2) / 2 + "px", transform: "perspective(420px) rotateY(90deg)" }], { duration: 230, easing: "ease-in", fill: "forwards" });
    k.anim = [a];
    a.onfinish = () => {
      k.classList.toggle("real", real);
      const b = k.animate([{ width: (w1 + w2) / 2 + "px", transform: "perspective(420px) rotateY(-90deg)" }, { width: w2 + "px", transform: "perspective(420px) rotateY(0deg)" }], { duration: 270, easing: "ease-out" });
      a.cancel(); k.anim = [b]; b.onfinish = () => { k.classList.remove("turning"); k.anim = null; };
    };
  }, delay);
}
const turnAll = (host, real) => { let i = 0; host.querySelectorAll(".card").forEach(k => turn(k, real, Math.min(i++, 24) * 110)); };

/* ---- message text: paragraphs, lists, bold; built only from text nodes ---- */
const EM = /(?<![\p{L}\p{N}*])\*([^*\s][^*\n]*?)\*(?![\p{L}\p{N}*])/u;
function rich(parts, real, plain) {
  const lines = [[]]; let bold = false;
  for (const p of parts) {
    if (p.id != null || p.etiket) { lines[lines.length - 1].push({ p, bold }); continue; }
    p.metin.replace(/\r/g, "").split("\n").forEach((s, i) => {
      if (i) { lines.push([]); bold = false; }
      if (plain) return s && lines[lines.length - 1].push({ s });
      s.split("**").forEach((b, j) => { if (j) bold = !bold; if (b) b.split(EM).forEach((e, k) => { if (e) lines[lines.length - 1].push({ s: e, bold, em: k % 2 === 1 }); }); });
    });
  }
  const put = (host, items) => items.forEach(x => {
    const n = x.p ? (x.p.gizli === false ? openValue(x.p) : card(x.p, real)) : x.em ? el("em", "", x.s) : x.s;
    host.append(x.bold ? el("strong", "", n) : n);
  });
  const out = el("div", "rich");
  if (plain) { lines.forEach((l, i) => { if (i) out.append("\n"); put(out, l); }); out.classList.add("pre"); return out; }
  let para = null, list = null;
  for (const l of lines) {
    const first = l[0] && l[0].s, m = first && /^(\s*)(?:([-*•])|(\d{1,3})[.)])\s+/.exec(first), h = first && /^#{1,6}\s+/.exec(first);
    if (!l.length || (l.length === 1 && l[0].s && !l[0].s.trim())) { para = null; continue; }
    if (m) {
      const tag = m[2] ? "ul" : "ol"; para = null;
      if (!list || list.tagName.toLowerCase() !== tag) { list = el(tag); if (m[3]) list.start = +m[3]; out.append(list); }
      l[0] = { ...l[0], s: first.slice(m[0].length) }; const li = el("li", m[1].length > 1 ? "deep" : ""); put(li, l.filter(x => x.p || x.s)); list.append(li); continue;
    }
    list = null;
    if (h) { l[0] = { ...l[0], s: first.slice(h[0].length) }; const b = el("p", "h"); put(b, l); out.append(b); para = null; continue; }
    if (para) para.append(el("br")); else { para = el("p"); out.append(para); }
    put(para, l);
  }
  return out;
}
const openValue = p => { const n = el("span", "leak", p.gercek); n.title = "Sansürü açık, yapay zekâ gerçek hâlini görür"; return n; };
const visibleText = parts => parts.map(p => p.id == null && !p.etiket ? p.metin.replace(/\*\*/g, "").replace(new RegExp(EM, "gu"), "$1").replace(/^#{1,6}\s+/gm, "") : C.ai && p.gizli !== false ? p.etiket : p.gercek).join("");
const sentText = parts => parts.map(p => p.id == null && !p.etiket ? p.metin : p.gizli === false ? p.gercek : p.etiket).join("");

/* ---- log ---- */
const docTag = no => { const b = button("tag", [A.fileIcon(A.docs.byNo(no)), el("span", "", A.docs.name(no))], () => A.docs.view(no)); b.title = "Yapay zekânın gördüğü hâlini aç"; return b; };
const modelName = id => { for (const p of providers) for (const m of p.modeller || []) if (m.id === id) return `${p.ad}, ${m.ad}`; return id || ""; };
function userNode(m, wait) {
  const n = el("div", "msg user" + (wait ? " wait" : ""), m.belgeler && m.belgeler.length ? el("div", "tags", ...m.belgeler.map(docTag)) : null, rich(m.parcalar, !C.ai, true));
  if (wait) n.append(el("p", "meta", "Göndermeden önce sansürleniyor"));
  return n;
}
function answerNode(m, real = !C.ai) {
  const n = el("div", "msg ai"), text = rich(m.parcalar, real); n.append(text);
  if (m.durum === "hata") n.append(problem("Cevap alınamadı", retryButton()));
  const meta = el("div", "meta");
  if (m.durum === "yarim") meta.append(el("span", "", "Cevap durduruldu"));
  if (m.belgeler && m.belgeler.length) meta.append(el("span", "", "Dayandığı belgeler"), ...m.belgeler.map(docTag));
  if (m.model) meta.append(el("span", "", modelName(m.model)));
  if (m.parcalar.length) { const b = button("link", "Kopyala", async () => { b.textContent = await A.copy(visibleText(m.parcalar)) ? "Kopyalandı" : "Kopyalanamadı"; setTimeout(() => b.textContent = "Kopyala", 1800); }); b.title = "Ekranda görünen hâlini kopyalar"; meta.append(b); }
  n.append(meta); return n;
}
const problem = (text, ...acts) => { const p = el("div", "problem", A.icon("check"), el("span", "", text), ...acts); p.setAttribute("role", "alert"); return p; };
function retryButton() {
  return button("link", "Yeniden dene", () => { const u = [...C.messages].reverse().find(m => m.kim === "kullanici"); if (u) send(sentText(u.parcalar), u.belgeler || []); });
}
// Documents of earlier messages stay valid for the whole chat.
const chatDocs = () => [...new Set(C.messages.flatMap(m => m.kim === "kullanici" ? m.belgeler || [] : []))].filter(no => !A.docs.list || A.docs.byNo(no));
let allDocs = false;
function renderInChat() {
  const list = chatDocs(), host = $("inChat"), shown = allDocs ? list : list.slice(0, 3); host.hidden = !list.length;
  host.replaceChildren(...[el("span", "", "Bu sohbetteki belgeler"), ...shown.map(docTag), list.length > shown.length ? button("link", `${list.length - shown.length} belge daha`, () => { allDocs = true; renderInChat(); }) : null].filter(Boolean));
  host.title = "Yeniden eklemeniz gerekmez";
}
function renderLog() {
  renderInChat();
  const log = $("log");
  if (C.error) return log.replaceChildren(A.state("Sohbet açılamadı", C.error, button("btn line", "Yeniden dene", () => C.open(C.id))));
  if (C.loading) return log.replaceChildren(A.loading("Sohbet açılıyor"));
  if (!C.messages.length && !live()) return log.replaceChildren(emptyChat());
  const last = C.messages.length - 1;
  log.replaceChildren(...C.messages.map((m, i) => { const n = m.kim === "kullanici" ? userNode(m) : answerNode(m); if (m.durum === "hata" && i < last) n.querySelectorAll(".problem button").forEach(b => b.remove()); return n; }));
  const s = live(); if (s) { s.node = streamNode(s); log.append(s.node); }
  log.scrollTop = log.scrollHeight;
}
function emptyChat() {
  const docs = (A.docs.list || []).slice(0, 4), n = el("div", "hello", el("h2", "", "Belgeleriniz hakkında sorun"));
  if (docs.length) n.append(el("p", "", "Sormak istediğiniz belgeyi seçin."), el("div", "picks", ...docs.map(d => button("", [A.fileIcon(d), el("span", "", el("b", "", A.fileName(d)), el("small", "", `${d.departman}, ${A.date(d.tarih)}`))], () => { C.addDoc(d.no); $("input").focus(); }))));
  else n.append(el("p", "", "Sohbette kullanmak için önce bir belgeyi onaylayın. Belge eklemeden de soru sorabilirsiniz."), button("btn line", "Belge yükle", () => location.hash = "belgeler"));
  return n;
}
const live = () => [...streams.values()].find(s => s.sohbet_id === C.id && C.id != null);
function streamNode(s) {
  const n = el("div", "msg ai live");
  n.append(s.parcalar && s.parcalar.length ? rich(s.parcalar, false) : el("p", "thinking", "Cevap hazırlanıyor"));
  return n;
}
let paint = 0;
function drawStream(s) {
  if (paint) return;
  paint = requestAnimationFrame(() => {
    paint = 0; if (!s.node || !s.node.isConnected || !streams.has(s.id)) return;
    const log = $("log"), stick = log.scrollHeight - log.scrollTop - log.clientHeight < 90, n = streamNode(s);
    s.node.replaceWith(n); s.node = n; if (stick) log.scrollTop = log.scrollHeight;
  });
}

/* ---- events from Python; they may arrive before mesaj_gonder returns ---- */
function track(id, chat) { let s = streams.get(id); if (!s) { s = { id, sohbet_id: chat, parcalar: [] }; streams.set(id, s); } return s; }
A.on.cevap_parca = d => {
  if (ended.has(d.cevap_id)) return;
  const s = track(d.cevap_id, d.sohbet_id); s.parcalar = d.parcalar;
  if (d.sohbet_id === C.id && !C.sending) { if (!s.node || !s.node.isConnected) { s.node = streamNode(s); $("log").append(s.node); } drawStream(s); mood(); }
};
A.on.cevap_bitti = d => settle(d.sohbet_id, d.mesaj.id, d.mesaj);
A.on.cevap_hata = d => settle(d.sohbet_id, d.cevap_id, null, d.hata);
function settle(chat, id, message, error) {
  // The finished message may carry another id, so fall back to the chat's own stream.
  let s = streams.get(id) || [...streams.values()].find(x => x.sohbet_id === chat);
  if (s) { streams.delete(s.id); ended.add(s.id); } ended.add(id);
  const other = chat !== C.id && (!C.sending || (C.list || []).some(x => x.id === chat));
  if (other) { if (message) { const c = (C.list || []).find(x => x.id === chat); if (c) { c.fresh = true; renderList(); } } return; }
  if (C.sending) { C.early = { chat, message, error }; return; }
  finish(s, message, error);
}
function finish(s, message, error) {
  const log = $("log"), stick = log.scrollHeight - log.scrollTop - log.clientHeight < 90;
  let n;
  if (message) {
    if (!C.messages.some(m => m.id === message.id)) C.messages.push(message);
    n = answerNode(message, false);
  } else {
    const parts = s && s.parcalar || []; C.messages.push({ id: null, kim: "yapay_zeka", parcalar: parts, belgeler: [], durum: "yarim" });
    n = el("div", "msg ai", parts.length ? rich(parts, false) : null, problem(error || "Cevap alınamadı.", retryButton()));
  }
  if (s && s.node && s.node.isConnected) s.node.replaceWith(n); else log.append(n);
  if (stick) log.scrollTop = log.scrollHeight;
  if (!C.ai) turnAll(n, true);
  if (error || (message && message.durum === "hata")) { char && char.set("hata"); bad = true; } else bad = false;
  mood(); controls(); C.loadList();
}

/* ---- helper mood ---- */
let bad = false;
function mood() {
  const s = live(), typing = document.activeElement === $("input") && hasContent();
  const now = s ? (s.parcalar.length ? "cevap" : "dusunuyor") : C.sending ? "dusunuyor" : bad ? "hata" : typing ? "yaziyor" : "bekliyor";
  if (char && char.last !== now) { char.last = now; char.set(now); } else if (char && typing) char.set(now);
  $("ledgeText").textContent = C.sending ? "Mesaj sansürleniyor" : s && !s.parcalar.length ? "Belgeler okunuyor" : "";
}
C.character = on => {
  if (on && !char) char = Karakter.create($("char"));
  $("char").hidden = !(on && char && char.ok); document.body.classList.toggle("no-char", !on);
  if (char) char.active(on && !$("s-sohbet").hidden);
};
C.helper = () => char;

/* ---- conversations ---- */
C.loadList = async () => {
  try { const fresh = new Set((C.list || []).filter(c => c.fresh).map(c => c.id)); C.list = (await call("sohbetler")).map(c => ({ ...c, fresh: fresh.has(c.id) })); C.listError = null; } catch (e) { C.listError = A.message(e); }
  const me = (C.list || []).find(c => c.id === C.id); if (me) { C.title = me.baslik; $("chatTitle").textContent = C.title; }
  renderList();
};
function renderList() {
  const ul = $("chats");
  if (C.listError) return ul.replaceChildren(el("li", "quiet", C.listError, button("link", "Yeniden dene", C.loadList)));
  if (!C.list) return ul.replaceChildren(el("li", "quiet", "Sohbetler açılıyor"));
  if (!C.list.length) return ul.replaceChildren(el("li", "quiet", "Sohbetleriniz burada görünecek."));
  ul.replaceChildren(...C.list.map(c => {
    const b = button("open", [el("span", "", c.baslik || "Adsız sohbet"), el("small", "", c.fresh ? "Yeni cevap" : A.date(c.tarih))], () => C.open(c.id)), li = el("li", c.fresh ? "fresh" : "");
    if (c.id === C.id) b.setAttribute("aria-current", "true"); b.title = c.baslik;
    const del = button("iconbtn", A.icon("trash"), () => { li.classList.add("asking"); A.confirmIn(li, "Silinsin mi?", "Sil", async () => { await call("sohbet_sil", c.id); if (C.id === c.id) C.fresh(); await C.loadList(); controls(); }); li.querySelectorAll(".btn")[1].addEventListener("click", () => li.classList.remove("asking")); });
    del.setAttribute("aria-label", `${c.baslik} sohbetini sil`); del.title = "Sil";
    li.append(b, del); return li;
  }));
}
C.open = async id => {
  allDocs = false;  const no = ++loadNo; closeAll(); C.id = id; C.error = null; C.loading = true; C.messages = []; bad = false;
  const c = (C.list || []).find(x => x.id === id); if (c) c.fresh = false; C.title = c ? c.baslik : ""; $("chatTitle").textContent = C.title;
  renderList(); renderLog();
  try { const d = await call("sohbet_getir", id); if (no !== loadNo) return; const s = live(); C.messages = d.mesajlar.filter(m => !(s && m.id === s.id)); C.title = d.baslik; $("chatTitle").textContent = d.baslik; }
  catch (e) { if (no !== loadNo) return; C.error = A.message(e); }
  C.loading = false; renderLog(); controls(); mood();
};
C.fresh = () => { allDocs = false; loadNo++; closeAll(); C.id = null; C.messages = []; C.error = null; C.loading = false; bad = false; C.title = "Yeni sohbet"; $("chatTitle").textContent = C.title; renderList(); renderLog(); controls(); mood(); };
$("newChat").onclick = () => { C.fresh(); $("input").focus(); };
C.start = no => { C.fresh(); C.chips = []; C.addDoc(no); location.hash = "sohbet"; setTimeout(() => $("input").focus(), 60); };
C.addDoc = no => {
  if (chatDocs().includes(no)) { allDocs = true; renderInChat(); $("inChat").classList.add("ping"); setTimeout(() => $("inChat").classList.remove("ping"), 1200); return; }
  if (!C.chips.includes(no)) C.chips.push(no); renderChips(); };
C.forget = no => { C.chips = C.chips.filter(x => x !== no); renderChips(); };
C.docsChanged = () => { renderChips(); renderInChat(); if (!$("s-sohbet").hidden && !C.messages.length && !C.sending) renderLog(); };

/* ---- message box ---- */
const input = $("input");
const hasContent = () => !!(input.textContent.trim() || input.querySelector(".chip"));
function serialize(n = input) {
  let s = "";
  for (const c of n.childNodes) {
    if (c.nodeType === 3) s += c.data.replace(/\u00a0/g, " ").replace(/\u200b/g, "");
    else if (c.nodeName === "BR") s += "\n";
    else if (c.dataset && c.dataset.tag) s += c.dataset.tag;
    else s += (s && !s.endsWith("\n") ? "\n" : "") + serialize(c);
  }
  return s;
}
function controls() {
  const s = live(); $("stop").hidden = !s; $("send").hidden = !!s; $("stop").disabled = !!(s && s.stopping);
  $("send").disabled = C.sending || !hasContent() || !currentModel();
  input.classList.toggle("blank", !hasContent()); input.contentEditable = C.sending ? "false" : "true";
  $("csv").disabled = !(C.list && C.list.length);
}
function renderChips() {
  $("chips").replaceChildren(...C.chips.map(no => {
    const x = button("x", A.icon("close"), () => { C.chips = C.chips.filter(i => i !== no); renderChips(); input.focus(); }); x.setAttribute("aria-label", `${A.docs.name(no)} belgesini çıkar`);
    return el("span", "tag", A.fileIcon(A.docs.byNo(no)), el("span", "", A.docs.name(no)), x);
  }));
}
$("attach").replaceChildren(A.icon("clip"), "Belge ekle");

/* provider and model */
C.providers = list => { providers = list; renderModels(); controls(); };
function currentModel() { const s = $("modelSlot").querySelector("select"); if (!s || !s.value) return null; const i = s.value.indexOf("|"); return { saglayici: s.value.slice(0, i), model: s.value.slice(i + 1) }; }
function renderModels() {
  const added = providers.filter(p => p.eklendi && p.modeller && p.modeller.length);
  if (!added.length) return $("modelSlot").replaceChildren(button("link", "Yapay zekâ ekle", () => location.hash = "ayarlar"));
  const s = el("select", "model"); s.setAttribute("aria-label", "Yapay zekâ modeli");
  added.forEach(p => { const g = el("optgroup"); g.label = p.ad; p.modeller.forEach(m => g.append(new Option(m.ad, `${p.tur}|${m.id}`))); s.append(g); });
  const want = A.prefs.son_model; if ([...s.options].some(o => o.value === want)) s.value = want;
  s.onchange = () => A.savePref("son_model", s.value);
  $("modelSlot").replaceChildren(s);
}

/* text before the caret in the current text node */
function before() {
  const s = getSelection(); if (!s.rangeCount || !s.isCollapsed) return null; const r = s.getRangeAt(0);
  if (!input.contains(r.startContainer) || r.startContainer.nodeType !== 3) return null;
  return { node: r.startContainer, at: r.startOffset, text: r.startContainer.data.slice(0, r.startOffset).replace(/\u00a0/g, " ") };
}
function replaceBack(node, from, to, put) {
  const r = document.createRange(), s = getSelection(); r.setStart(node, from); r.setEnd(node, to); r.deleteContents();
  if (put) { r.insertNode(put); r.setStartAfter(put); }
  r.collapse(true); s.removeAllRanges(); s.addRange(r);
}

/* suggestions: known names become labels */
let sugTimer = 0, sugNo = 0, sug = null;
function closeSuggest() { sug = null; sugNo++; clearTimeout(sugTimer); $("suggest").hidden = true; $("suggest").replaceChildren(); }
function lookUp() {
  clearTimeout(sugTimer); const no = ++sugNo, b = before();
  const words = b && /@[^\s@]*$/.test(b.text) ? null : b && /(?:[\p{L}\p{N}][^\s,;:!?()]*[ ]){0,3}[\p{L}\p{N}][^\s,;:!?()]*$/u.exec(b.text);
  if (!words) return closeSuggest();
  sugTimer = setTimeout(async () => {
    // Try the longest phrase first: "merhaba Elif Ta", then "Elif Ta", then "Ta".
    for (let w = words[0]; w; w = w.includes(" ") ? w.slice(w.indexOf(" ") + 1) : "") {
      const q = w.trim(); if (q.length < 2) break;
      let list; try { list = await call("isim_oner", q); } catch { return closeSuggest(); }
      if (no !== sugNo) return;
      if (list.length) { sug = { list, len: w.length, text: w }; return drawSuggest(); }
    }
    if (no === sugNo) closeSuggest();
  }, 220);
}
function drawSuggest() {
  $("suggest").replaceChildren(...sug.list.slice(0, 5).map((x, i) => {
    // Two people with the same name: the document name tells who is who.
    const same = sug.list.filter(y => y.gercek.toLocaleLowerCase("tr") === x.gercek.toLocaleLowerCase("tr")).length > 1;
    const file = same && x.belgeler && x.belgeler.length ? x.belgeler[0] : "", more = file && x.belgeler.length > 1 ? ` +${x.belgeler.length - 1}` : "";
    const where = file ? el("small", "", (file.length > 26 ? file.slice(0, 25) + "…" : file) + more) : null;
    if (where) where.title = x.belgeler.join(", ");
    const b = button("", [el("span", "", x.gercek), where, el("span", "arrow", "→"), el("span", "mark", x.etiket), i ? null : el("kbd", "", "Tab")], () => accept(i));
    b.tabIndex = -1; b.onmousedown = e => e.preventDefault(); b.title = x.tur_adi; return b;
  }));
  $("suggest").hidden = false;
}
function accept(i) {
  const b = before(), x = sug && sug.list[i]; if (!b || !x || !b.text.endsWith(sug.text)) return;
  const chip = el("span", "chip", x.etiket); chip.contentEditable = "false"; chip.dataset.tag = x.etiket; chip.title = x.gercek;
  replaceBack(b.node, Math.max(0, b.at - sug.len), b.at, chip);
  const sp = document.createTextNode("\u200b"); chip.after(sp); const s = getSelection(), r = document.createRange(); r.setStart(sp, 1); r.collapse(true); s.removeAllRanges(); s.addRange(r);
  closeSuggest(); controls();
}

/* document picker */
let pick = null;
function closePick() { pick = null; $("pick").hidden = true; $("attach").setAttribute("aria-expanded", "false"); input.removeAttribute("aria-activedescendant"); }
const closeAll = () => { closePick(); closeSuggest(); $("chatErr").textContent = ""; };
function openPick(q, byButton) {
  closeSuggest(); const f = q.toLocaleLowerCase("tr"), docs = (A.docs.list || []).filter(d => !C.chips.includes(d.no) && `${A.fileName(d)} ${d.departman}`.toLocaleLowerCase("tr").includes(f));
  pick = { docs, byButton, q, i: A.clamp(pick ? pick.i : 0, 0, Math.max(0, docs.length - 1)) };
  const inChat = chatDocs(), host = $("pick"); host.hidden = false; $("attach").setAttribute("aria-expanded", "true");
  if (!docs.length) return host.replaceChildren(el("p", "", !(A.docs.list || []).length ? "Onaylı belge yok. Önce Belgeler ekranında bir belge onaylayın." : q ? "Bu adla onaylı belge yok." : "Bütün belgeler eklendi."));
  const ul = el("ul", "", ...docs.map((d, i) => { const li = el("li", "", A.fileIcon(d), el("span", "", A.fileName(d)), el("small", "", inChat.includes(d.no) ? "Sohbette var" : d.departman)); li.id = "pk" + i; li.setAttribute("role", "option"); li.setAttribute("aria-selected", i === pick.i); li.onmousedown = e => { e.preventDefault(); choose(i); }; return li; }));
  ul.setAttribute("role", "listbox"); ul.setAttribute("aria-label", "Onaylı belgeler"); host.replaceChildren(ul);
  ul.children[pick.i].scrollIntoView({ block: "nearest" }); input.setAttribute("aria-activedescendant", "pk" + pick.i);
}
function choose(i) {
  const d = pick.docs[i], b = before(), m = b && /@[^\s@]*$/.exec(b.text);
  if (m && !pick.byButton) replaceBack(b.node, m.index, b.at);
  closePick(); C.addDoc(d.no); input.focus(); controls();
}
$("attach").onmousedown = e => e.preventDefault();
$("attach").onclick = () => { if (pick) return closePick(); input.focus(); openPick("", true); };

input.addEventListener("input", () => {
  if (!hasContent() && !input.querySelector(".chip")) input.replaceChildren();
  $("chatErr").textContent = ""; bad = false;
  const b = before(), m = b && /(?:^|[\s\u200b])@([^\s@]*)$/.exec(b.text);
  if (m) openPick(m[1]); else { if (pick) closePick(); lookUp(); }
  controls(); mood();
});
input.addEventListener("focus", mood);
input.addEventListener("blur", () => { closePick(); closeSuggest(); mood(); });
input.addEventListener("paste", e => { e.preventDefault(); document.execCommand("insertText", false, (e.clipboardData || { getData: () => "" }).getData("text/plain")); });
input.addEventListener("drop", e => { if (![...e.dataTransfer.types].includes("Files")) e.preventDefault(); });
input.addEventListener("keydown", e => {
  if (e.isComposing) return;
  if (pick) {
    if (e.key === "Escape") { e.preventDefault(); return closePick(); }
    const n = pick.docs.length;
    if (n && (e.key === "ArrowDown" || e.key === "ArrowUp")) { e.preventDefault(); pick.i = (pick.i + (e.key === "ArrowDown" ? 1 : -1) + n) % n; return openPick(pick.q, pick.byButton); }
    if (n && (e.key === "Enter" || e.key === "Tab")) { e.preventDefault(); return choose(pick.i); }
  }
  if (sug && e.key === "Tab" && !e.shiftKey) { e.preventDefault(); return accept(0); }
  if (sug && e.key === "Escape") { e.preventDefault(); return closeSuggest(); }
  if (e.key === "Enter") { e.preventDefault(); if (e.shiftKey) document.execCommand("insertLineBreak"); else if (!live()) send(serialize().trim(), [...C.chips], true); }
  if ((e.ctrlKey || e.metaKey) && /^[biu]$/i.test(e.key)) e.preventDefault();
});
$("send").onclick = () => send(serialize().trim(), [...C.chips], true);
$("box").addEventListener("mousedown", e => { if (e.target === $("box")) { e.preventDefault(); input.focus(); } });

async function send(text, docs, fromBox) {
  if (!text || C.sending || live()) return;
  const m = currentModel(); if (!m) { $("chatErr").textContent = "Göndermek için önce Ayarlar'dan bir yapay zekâ ekleyin."; return; }
  closeAll(); C.sending = true; C.early = null; bad = false; const chat = C.id, no = loadNo;
  if (!C.messages.length) $("log").replaceChildren();
  const wait = userNode({ parcalar: [{ metin: text }], belgeler: docs }, true); $("log").append(wait); $("log").scrollTop = $("log").scrollHeight;
  controls(); mood();
  let r, err;
  try { r = await call("mesaj_gonder", chat, text, docs, m.saglayici, m.model); } catch (e) { err = A.message(e); }
  C.sending = false;
  if (err) { wait.remove(); if (no === loadNo) { $("chatErr").textContent = err; bad = true; if (!C.messages.length) renderLog(); } controls(); mood(); if (fromBox) input.focus(); return; }
  if (fromBox) { input.replaceChildren(); C.chips = []; renderChips(); }
  const early = C.early; C.early = null;
  if (!ended.has(r.cevap_id) && !early) track(r.cevap_id, r.sohbet_id).sohbet_id = r.sohbet_id;
  if (no === loadNo) {
    C.id = r.sohbet_id; C.messages.push(r.mesaj); renderInChat(); wait.replaceWith(userNode(r.mesaj));
    if (early && early.chat === C.id) finish(null, early.message, early.error);
    else { const s = live(); if (s) { s.node = streamNode(s); $("log").append(s.node); $("log").scrollTop = $("log").scrollHeight; } }
  }
  controls(); mood(); C.loadList().then(controls); if (fromBox) input.focus();
}
$("stop").onclick = async () => {
  const s = live(); if (!s) return; s.stopping = true; controls();
  try { await call("mesaj_durdur", s.id); } catch (e) { s.stopping = false; controls(); return A.toast(A.message(e)); }
  // If no closing event follows, read the stored state instead of waiting forever.
  setTimeout(() => { if (streams.has(s.id)) { streams.delete(s.id); ended.add(s.id); if (C.id === s.sohbet_id) C.open(C.id); } }, 4000);
};

$("aiView").onclick = () => {
  C.ai = !C.ai; $("aiView").setAttribute("aria-checked", C.ai); document.body.classList.toggle("ai-view", C.ai);
  $("log").querySelectorAll(".msg:not(.live)").forEach(n => turnAll(n, !C.ai));
};

/* ---- CSV ---- */
const csvNote = () => { const on = $("csvReal").checked; $("csvNote").textContent = on ? "Dosyada gerçek ad, adres ve numaralar açıkça yazacak. Dosyayı yalnız yetkili kişilerle paylaşın." : "Dosyada özel veriler yerine etiketler yazacak."; $("csvNote").classList.toggle("warn", on); };
$("csv").onclick = () => {
  const one = $("csvForm").querySelector("[value=one]"), all = $("csvForm").querySelector("[value=all]");
  one.disabled = C.id == null; (one.disabled ? all : one).checked = true; $("csvReal").checked = false; $("csvErr").textContent = ""; csvNote(); $("csvBox").showModal();
};
$("csvReal").onchange = csvNote; $("csvCancel").onclick = () => $("csvBox").close();
$("csvGo").onclick = async () => {
  $("csvGo").disabled = true; $("csvErr").textContent = "";
  try {
    const all = $("csvForm").querySelector("[value=all]").checked, r = await call("sohbet_csv", all ? null : C.id, $("csvReal").checked);
    if (r) { $("csvBox").close(); A.toast(`${r.satir} satır kaydedildi: ${r.yol}`); }
  } catch (e) { $("csvErr").textContent = A.message(e); }
  $("csvGo").disabled = false;
};

C.enter = () => { renderChips(); renderList(); renderLog(); controls(); C.character(A.prefs.karakter); mood(); C.loadList().then(controls); };
C.leave = () => { closeAll(); if (char) char.active(false); };
})();
