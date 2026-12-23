// Providers (first setup and settings) and the decision limits.
(() => {
const A = App, { $, el, button, call } = A;
const S = A.settings = { list: null };
// The contract lists Codex but does not allow adding it.
const BLOCKED = new Set(["codex_cli"]);
const ABOUT = { claude_cli: "Bu bilgisayardaki Claude hesabınızla çalışır.", gemini_api: "Google'dan aldığınız API anahtarıyla çalışır." };

S.load = async () => {
  for (const id of ["providers", "setupProviders"]) if (!S.list) $(id).replaceChildren(A.loading("Yapay zekâlar aranıyor"));
  try { S.list = await call("saglayicilar"); render(); }
  catch (e) { for (const id of ["providers", "setupProviders"]) $(id).replaceChildren(A.state("Liste açılamadı", A.message(e), button("btn line", "Yeniden dene", S.load))); }
};
function render() {
  $("providers").replaceChildren(...S.list.map(p => row(p))); $("setupProviders").replaceChildren(...S.list.map(p => row(p)));
  const any = S.list.some(p => p.eklendi); $("setupDone").hidden = !any; $("setupLater").hidden = any;
  A.chat.providers(S.list);
}
const update = p => { S.list = S.list.map(x => x.tur === p.tur ? p : x); render(); };
function row(p) {
  const err = el("p", "err"); err.setAttribute("role", "alert");
  const acts = el("div", "acts"), key = p.tur === "gemini_api", box = el("div", "prov", el("div", "", el("h3", "", p.ad), el("p", "sub", p.eklendi ? "Eklendi, sohbette seçilebilir." : p.not || (p.kurulu ? ABOUT[p.tur] || "" : "Bu bilgisayarda bulunamadı."))), acts);
  const tryIt = async (btn, anahtar, busy) => {
    const old = btn.textContent; btn.disabled = true; btn.textContent = busy; err.textContent = "";
    try { const r = await call("saglayici_ekle", p.tur, anahtar); update(r); A.toast(p.eklendi ? `${p.ad} çalışıyor.` : `${p.ad} eklendi.`); }
    catch (e) { err.textContent = A.message(e); btn.disabled = false; btn.textContent = old; }
  };
  const keyButton = text => {
    const open = button("btn line small", text, () => {
      const i = el("input"); i.type = "password"; i.autocomplete = "off"; i.spellcheck = false; i.id = "key" + Math.random().toString(36).slice(2);
      const lab = el("label", "", "Gemini API anahtarı"); lab.htmlFor = i.id;
      const go = el("button", "btn main small", p.eklendi ? "Dene ve değiştir" : "Dene ve ekle"), f = el("form", "keyform", lab, el("div", "row", i, go), el("p", "hint", "Anahtar Windows kimlik deposunda saklanır."));
      f.onsubmit = e => { e.preventDefault(); const v = i.value.trim(); if (!v) { err.textContent = "Anahtarı yapıştırın."; return i.focus(); } tryIt(go, v, "Deneniyor").finally(() => { i.value = ""; }); };
      open.hidden = true; box.append(f, err); i.focus();
    });
    return open;
  };
  if (p.eklendi) {
    // Python tests Gemini only together with a key, so there the key is entered again.
    const t = key ? keyButton("Anahtarı değiştir") : button("btn line small", "Dene", () => tryIt(t, null, "Deneniyor"));
    acts.append(t, button("btn plain small", "Kaldır", () => A.confirmIn(acts, "Kaldırılsın mı?", "Kaldır", async () => update(await call("saglayici_sil", p.tur)))));
  } else if (BLOCKED.has(p.tur)) { if (!p.not) acts.append(el("span", "sub", "Eklenemez")); }
  else if (key) acts.append(keyButton("Anahtar gir"));
  else { const b = button("btn main small", "Ekle", () => tryIt(b, null, "Deneniyor")); b.disabled = !p.kurulu; acts.append(b); }
  box.append(err); return box;
}
$("showChar").onclick = () => { const on = $("showChar").getAttribute("aria-checked") !== "true"; A.savePref("karakter", on); $("showChar").setAttribute("aria-checked", on); };
S.enter = () => { $("showChar").setAttribute("aria-checked", A.prefs.karakter); S.load(); loadLimits(); };

/* ---- first setup ---- */
let host = null;
S.setup = () => { $("setupTitle").textContent = `${A.info.uygulama_adi} uygulamasına hoş geldiniz`; if (!S.list) S.load(); if (!host) host = Karakter.create($("setupChar"), { scale: 2.1, center: true }); host.active(true); };
S.endSetup = () => { if (host) { host.dispose(); host = null; } };
$("setupLater").onclick = $("setupDone").onclick = () => { A.info.ilk_kurulum = false; location.hash = "belgeler"; };

/* ---- decision limits ---- */
async function loadLimits() {
  try { const r = await call("esikler"); $("fCheck").value = r.kontrol; $("fStop").value = r.gonderme; setErr("Check", ""); setErr("Stop", ""); } catch (e) { setErr("Check", A.message(e)); }
}
const setErr = (k, t) => { $("e" + k).textContent = t; $("f" + k).setAttribute("aria-invalid", !!t); };
$("limits").onsubmit = async e => {
  e.preventDefault(); const c = $("fCheck").value, s = $("fStop").value, b = $("limits").querySelector("button"); setErr("Check", ""); setErr("Stop", ""); b.disabled = true;
  try { const r = await call("esik_kaydet", c, s); $("fCheck").value = r.kontrol; $("fStop").value = r.gonderme; A.toast("Eşikler kaydedildi, kararlar yenilendi."); A.docs.load(); }
  catch (err) { const k = err.field === "gonderme" ? "Stop" : "Check"; setErr(k, A.message(err)); $("f" + k).focus(); }
  b.disabled = false;
};
["Check", "Stop"].forEach(k => $("f" + k).oninput = () => setErr(k, ""));
})();
