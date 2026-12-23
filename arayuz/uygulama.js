// Boot and routing.
(() => {
const A = App, { $ } = A;
const TITLES = { kurulum: "Kurulum", belgeler: "Belgeler", kontrol: "Kontrol", sohbet: "Sohbet", rapor: "Rapor", ayarlar: "Ayarlar" };
let current = null;

function models() {
  const m = A.info.modeller, t = m === "yukleniyor" ? "Tarama modelleri hazırlanıyor" : m === "eksik" ? "Tarama modelleri eksik, bulguları dikkatle kontrol edin" : "Sansürleme bu bilgisayarda yapılır";
  $("models").textContent = t; $("models").className = "models m-" + m;
}
A.on.modeller = d => { A.info.modeller = d.durum; models(); A.review.refresh(); };

function route() {
  let h = location.hash.slice(1); if (!TITLES[h]) h = "belgeler";
  if (A.info.ilk_kurulum) h = "kurulum"; else if (h === "kurulum") h = "belgeler";
  if (h === "kontrol" && !A.review.items.length) h = "belgeler";
  history.replaceState(null, "", "#" + h); // after F5 the address may name a screen that cannot open
  if (h === current) return;
  const first = current === null;
  if (current === "kontrol") A.review.leave(); if (current === "sohbet") A.chat.leave(); if (current === "kurulum") A.settings.endSetup();
  current = h;
  for (const k of Object.keys(TITLES)) $("s-" + k).hidden = k !== h;
  $("top").hidden = h === "kurulum";
  document.querySelectorAll(".top nav a").forEach(a => a.hash === "#" + (h === "kontrol" ? "belgeler" : h) ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
  document.title = `${TITLES[h]} | ${A.info.uygulama_adi}`; $("pop").hidden = true; scrollTo(0, 0);
  if (h === "belgeler") { A.review.badge(); A.docs.render(); A.docs.load(); }
  if (h === "kontrol") A.review.show();
  if (h === "sohbet") A.chat.enter();
  if (h === "rapor") A.report.enter();
  if (h === "ayarlar") A.settings.enter();
  if (h === "kurulum") A.settings.setup();
  if (!first) { const t = document.querySelector("main>section:not([hidden]) h1"); if (t) t.focus({ preventScroll: true }); }
}

async function boot() {
  $("bootText").textContent = "Açılıyor"; const old = $("boot").querySelector("button"); if (old) old.remove();
  try { await A.connect(); A.info = await A.call("durum"); A.prefs = await A.call("tercihler"); }
  catch (e) { $("bootText").textContent = A.message(e); $("boot").append(A.button("btn line", "Yeniden dene", boot)); return; }
  $("appName").textContent = A.info.uygulama_adi; models();
  await Promise.race([Promise.all([document.fonts.load("400 17px Belge", "ağİ"), document.fonts.load("600 14px Arayuz", "İ_")]).catch(() => {}), A.wait(1500)]);
  document.body.classList.remove("booting"); $("boot").hidden = true; $("main").hidden = false;
  addEventListener("hashchange", route); route();
  A.settings.load(); A.docs.load();
  setTimeout(() => { if (!Sahne.cover($("cover"))) $("cover").hidden = true; }, 60);
}
boot();
})();
