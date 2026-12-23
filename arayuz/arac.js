// Shared helpers: DOM, API bridge, text parts.
window.App = { info: {}, on: {} };
(() => {
const A = window.App;
A.$ = id => document.getElementById(id);
A.reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
A.clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
A.wait = ms => new Promise(r => setTimeout(r, ms));

// Children are nodes or strings; strings always become text nodes.
A.el = (tag, cls, ...kids) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  n.append(...kids.filter(k => k != null && k !== false));
  return n;
};
A.button = (cls, text, onclick) => { const b = A.el("button", cls, ...[].concat(text)); b.type = "button"; b.onclick = onclick; return b; };

const NS = "http://www.w3.org/2000/svg";
const ICONS = {
  page: [15, 18, [["M1 1h13v16H1z", "#fff", 1.5], ["M4 7.5h7V11H4z", "currentColor"]]],
  pdf: [15, 18, [["M1 1h13v16H1z", "#fff", 1.5], ["M4 5h7M4 13.500h4", null, 1.300], ["M4 7.500h7V11H4z", "currentColor"]]],
  word: [15, 18, [["M1 1h13v16H1z", "#fff", 1.5], ["M4 5h7M4 7.700h7M4 10.400h7M4 13.100h4", null, 1.300]]],
  tablo: [17, 18, [["M1 2h15v14H1z", "#fff", 1.5], ["M1 2h15v4H1z", "currentColor"], ["M1 11h15M6 6v10M11 6v10", null, 1.300]]],
  metin: [15, 18, [["M1 1h9.500L14 4.500V17H1z", "#fff", 1.5], ["M4 8h7M4 11h5", null, 1.300]]],
  stop: [16, 16, [["M5 .5h6L15.500 5v6L11 15.500H5L.5 11V5z", "currentColor"], ["M4 8h8", null, 2, "#fff"]]],
  check: [16, 16, [["M8 .8 15.700 15H.3z", "currentColor"], ["M8 5.500v4.500M8 11.500v1.800", null, 1.800, "#fff"]]],
  ok: [16, 16, [["M8 .5a7.500 7.500 0 1 0 0 15 7.500 7.500 0 0 0 0-15z", "currentColor"], ["m4.500 8.200 2.500 2.500 4.500-5", null, 1.800, "#fff"]]],
  close: [12, 12, [["m2 2 8 8M10 2l-8 8", null, 1.700]]],
  clip: [18, 18, [["M15.500 8.200 9 14.700a3.900 3.900 0 0 1-5.500-5.500L10 2.700a2.600 2.600 0 0 1 3.700 3.700l-6.500 6.500a1.300 1.300 0 0 1-1.850-1.850l5.900-5.900", null, 1.600]]],
  trash: [16, 16, [["M2.500 4h11M6 4V2.200h4V4M4 4l.7 10h6.600L12 4M6.700 6.800v4.500M9.300 6.800v4.500", null, 1.400]]],
};
A.icon = name => {
  const [w, h, paths] = ICONS[name], s = document.createElementNS(NS, "svg");
  s.setAttribute("viewBox", `0 0 ${w} ${h}`); s.setAttribute("width", w); s.setAttribute("height", h); s.setAttribute("aria-hidden", "true");
  for (const [d, fill, sw, stroke] of paths) {
    const p = document.createElementNS(NS, "path");
    p.setAttribute("d", d); p.setAttribute("fill", fill || "none");
    if (sw) { p.setAttribute("stroke", stroke || "currentColor"); p.setAttribute("stroke-width", sw); p.setAttribute("stroke-linecap", "round"); }
    s.append(p);
  }
  return s;
};

A.extOf = d => ((d.uzanti || "") + "/" + (d.ad || "")).toLowerCase().match(/\b(pdf|docx|xlsx|csv|txt)\b/)?.[1] || "txt";
A.fileKind = d => ({ pdf: "pdf", docx: "word", xlsx: "tablo", csv: "tablo" })[A.extOf(d)] || "metin";
const KIND_NAME = { pdf: "PDF", docx: "Word", xlsx: "Excel", csv: "CSV", txt: "Metin" };
A.fileIcon = d => { const s = A.icon(d ? A.fileKind(d) : "page"); if (d) { const t = document.createElementNS(NS, "title"); t.textContent = KIND_NAME[A.extOf(d)]; s.prepend(t); } return s; };

let toastTimer; const toastBox = A.$("toast");
A.toast = text => { const t = toastBox; (document.querySelector("dialog[open]") || document.body).append(t); t.textContent = text; t.classList.add("on"); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("on"), Math.max(4200, text.length * 60)); };

/* ---- API ---- */
class ApiError extends Error { constructor(text, field) { super(text); this.field = field; } }
A.call = async (name, ...args) => {
  let r;
  try { r = await window.pywebview.api[name](...args); }
  catch (e) { console.error(name, e); throw new ApiError("Program cevap vermedi. Yeniden deneyin."); }
  if (!r || !r.ok) throw new ApiError((r && r.hata) || "İşlem tamamlanamadı. Yeniden deneyin.", r && r.alan);
  return r.veri;
};
A.message = e => e instanceof ApiError ? e.message : (console.error(e), "Ekranda bir sorun oluştu. Yeniden deneyin.");
window.olay = (name, data) => { const f = A.on[name]; if (f) try { f(data); } catch (e) { console.error(name, e); } };
const ready = () => window.pywebview && window.pywebview.api && typeof window.pywebview.api.durum === "function";
A.connect = async () => {
  // WebView2 always exposes chrome.webview, so the sample API can never start inside the real app.
  const real = !!(window.pywebview || (window.chrome && window.chrome.webview));
  const end = Date.now() + (real ? 30000 : 500);
  while (!ready() && Date.now() < end) await A.wait(40);
  if (ready()) return;
  if (real || window.pywebview) throw new ApiError("Program başlatılamadı. Pencereyi kapatıp yeniden açın.");
  await new Promise((res, rej) => { const s = document.createElement("script"); s.src = "ornek_api.js"; s.onload = res; s.onerror = rej; document.head.append(s); });
  A.$("demo").hidden = false;
};
// Choices of the user. They live in the database; A.prefs is the copy for the screen.
A.prefs = { karakter: true, son_model: null };
A.savePref = async (name, value) => { A.prefs[name] = value; try { await A.call("tercih_kaydet", name, value); } catch (e) { A.toast(A.message(e)); } };

/* ---- shared pieces of UI ---- */
A.TYPES = { KISI: "İsim", KURUM: "Kurum", ADRES: "Adres", TELEFON: "Telefon", EPOSTA: "E-posta", TC: "TC kimlik no", IBAN: "IBAN", DOGUM: "Doğum tarihi", PLAKA: "Plaka", DOSYANO: "Dosya no", NUMARA: "Numara", YER: "Yer", DIGER: "Diğer" };
const DECISION = { "GÖNDERME": ["stop", "Gönderme"], "KONTROL ET": ["check", "Kontrol et"], "GÖNDERİLEBİLİR": ["ok", "Gönderilebilir"] };
A.decision = d => DECISION[d] || ["check", String(d)];
A.verdict = (d, big) => { const [k, t] = A.decision(d); return A.el("span", `verdict v-${k}${big ? " big" : ""}`, A.icon(k), t); };
A.fileName = d => d.uzanti && !d.ad.toLocaleLowerCase("tr").endsWith(d.uzanti.toLocaleLowerCase("tr")) ? d.ad + (d.uzanti[0] === "." ? "" : ".") + d.uzanti : d.ad;
// Accepts "2026-12-23 14:05", ISO, or an already formatted date.
A.date = s => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(s || ""); return m ? `${m[3]}.${m[2]}.${m[1]}` : s || ""; };
A.state = (title, text, ...actions) => A.el("div", "empty", A.el("h3", "", title), text ? A.el("p", "", text) : null, actions.length ? A.el("div", "row", ...actions) : null);
A.loading = text => { const n = A.el("div", "loading", A.el("i"), text); n.setAttribute("role", "status"); return n; };
// Swap a row's actions for an in-page question.
A.confirmIn = (host, question, yesText, onYes) => {
  const old = [...host.childNodes];
  const back = () => host.replaceChildren(...old);
  const yes = A.button("btn danger small", yesText, async e => { e.stopPropagation(); yes.disabled = no.disabled = true; try { await onYes(); } catch (err) { back(); A.toast(A.message(err)); } });
  const no = A.button("btn line small", "Vazgeç", e => { e.stopPropagation(); back(); const b = host.querySelector("button"); if (b) b.focus(); });
  host.replaceChildren(A.el("span", "ask", question), yes, no);
  no.focus();
};

/* ---- document text: line blocks in chunks, so long files stay fast ---- */
A.token = p => {
  const t = A.el("span", "tok" + (p.gizli ? "" : " open"), A.el("span", "real", p.gercek), A.el("span", "lab", p.etiket));
  t.dataset.id = p.id;
  return t;
};
A.renderText = (host, parts) => {
  const frag = document.createDocumentFragment(); let chunk = null, line = null, n = 0;
  const next = () => { if (n++ % 30 === 0) { chunk = A.el("div", "chunk"); frag.append(chunk); } line = A.el("div", "line"); chunk.append(line); };
  next();
  for (const p of parts) {
    if (p.id != null) { line.append(A.token(p)); continue; }
    p.metin.replace(/\r/g, "").split("\n").forEach((s, i) => { if (i) next(); if (s) line.append(s); });
  }
  host.replaceChildren(frag);
};
A.copy = async text => {
  try { await navigator.clipboard.writeText(text); return true; } catch { /* no permission in some web views */ }
  const t = A.el("textarea", "sr"); t.value = text; document.body.append(t); t.select();
  const ok = document.execCommand("copy"); t.remove(); return ok;
};
})();
