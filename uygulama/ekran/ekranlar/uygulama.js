// The shell: top bar, moving between screens, windows, notices and the parts every screen uses.
//
// A screen:   EKRANLAR.takvim = { baslik: "Takvim", ciz(kok, secenek) {}, kapat() {} }
// Go to it:   git("takvim", { gun: "2026-12-28" })     options are strings, they live in the address
// Changed data: kaydet() stores only; degisti() stores and draws the open screen again
// Every screen file wraps its own names in { ... } so they cannot clash with these.
// Shared:     haber(metin, geriAl)  pencere({...})  hatirlatmaPenceresi({...})  surePenceresi({...})  yeniDosyaPenceresi()
//             oneriKarti(oneri)  (its buttons work everywhere)  dosyaKaldirPenceresi(dosya)  arsivPenceresi()
//             belgeSec(dosyaId) and belgeBirak(event, dosyaId) take real documents (belge.js)   belgeAl(dosyaId)  opens the made-up one
//              im("ara")  kac(yazi)  gercekYaz(metin)  sureRozeti(tarih)
const EKRANLAR = {}, BEKLEYEN_SORU = {}, ONAYLANAN = {};
let simdiki = null, simdikiSecenek = {}, sonGirilen = null;

const $ = (s, kok = document) => kok.querySelector(s), $$ = (s, kok = document) => [...kok.querySelectorAll(s)];
const kac = s => String(s ?? "").replace(/[&<>"]/g, h => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[h]);
const bekle = ms => new Promise(bitti => setTimeout(bitti, ms));
const im = (ad, boy = 20) => typeof ikon === "function" && IKON[ad] ? ikon(ad, boy) : "";
const bicimIm = (bicim, boy = 34) => { const b = bicim === "csv" ? "xls" : bicim; return `<span class="bicim ${/^(pdf|doc|xls|txt|udf|taslak)$/.test(b) ? b : ""}">${im(b, boy)}</span>`; };
const buyukHarf = s => s.charAt(0).toLocaleUpperCase("tr") + s.slice(1);

// {İsim|Murat Karaçelik} in a text; the lawyer always sees the real value
const gercekYaz = metin => parantez(kac(metin).replace(DEGER, (_, tur, deger) => deger).replace(/\n/g, "<br>"));
const duzYaz = metin => parantez(metin.replace(DEGER, "$2"));
const gor = s => kac(parantez(String(s)));
// a long document is drawn in pieces, so the browser lays out only the pieces on the screen (content-visibility)
function parcalar(metin, satirHtml) {
  const l = [];
  for (let i = 0; i < metin.length; i += 40) l.push(metin.slice(i, i + 40).map(m => m.startsWith("# ") ? `<h3>${satirHtml(m.slice(2))}</h3>` : `<p>${satirHtml(m)}</p>`).join(""));
  return l;
}
const parcaKutulari = l => l.map(p => `<div class="parca">${p}</div>`).join("");
const sureRozeti = tarih => `<b class="gun ${acilMi(tarih) ? "acil" : ""}">${kalanYaz(tarih)}</b>`;

// Mim standing still: the original bar, eyes open or closed
const mimDurus = (boy, kapali = false) => `<svg class="mim-durus" width="${boy}" height="${boy / 3}" viewBox="-48 -16 96 32" aria-hidden="true"><g transform="skewX(-10)"><rect x="-44" y="-15" width="88" height="30" rx="8" fill="var(--mim)"/><g fill="var(--beyaz)">${kapali ? '<rect x="4" width="11" height="3" rx="1.5"/><rect x="20" width="11" height="3" rx="1.5"/>' : '<rect x="6" y="-7" width="7" height="13" rx="3.5"/><rect x="22" y="-7" width="7" height="13" rx="3.5"/>'}</g></g></svg>`;

// ---------- moving between screens ----------
function git(ad, secenek = {}) {
  const adres = "#" + ad + (Object.keys(secenek).length ? "?" + new URLSearchParams(secenek) : "");
  if (location.hash === adres) ekranCiz(); else location.hash = adres;
}
function adresOku() {
  const [ad, soru] = location.hash.slice(1).split("?");
  return [ad || "giris", Object.fromEntries(new URLSearchParams(soru || ""))];
}
function ekranKapat() {
  try { EKRANLAR[simdiki]?.kapat?.(); } catch (hata) { console.error(hata); }
}
function ekranCiz() {
  const [ad, secenek] = adresOku(), kok = $("#ekran"), yeni = ad !== simdiki;
  ekranKapat();
  simdiki = ad; simdikiSecenek = secenek; mimAyari();
  const girilen = ad === "dosya" ? dosyaBul(secenek.id) : null;      // the first screen orders its files by this
  if (girilen && girilen.id !== sonGirilen) { girilen.sonGiris = simdiZaman(); kaydet(); }
  sonGirilen = girilen?.id || null;
  kok.className = "ekran-" + ad; kok.innerHTML = "";
  const ekran = EKRANLAR[ad];
  document.title = (ekran && ad !== "giris" ? ekran.baslik + ", " : "") + "Saklı";
  ustCiz();
  if (!ekran) kok.innerHTML = `<div class="sayfa-ic"><div class="bos"><h2>Bu ekran henüz hazır değil</h2><p>Öteki ekranlar kullanılabilir.</p><button class="dugme ikincil" data-git="giris">İlk ekrana dön</button></div></div>`;
  else try { ekran.ciz(kok, secenek); } catch (hata) {
    console.error(hata);
    kok.innerHTML = `<div class="sayfa-ic"><div class="serit hata" role="alert">${im("hata")}<div><strong>Bir şey ters gitti, bu ekran açılamadı.</strong>Öteki ekranlar kullanılabilir.</div><button class="dugme ikincil kucuk" data-git="giris">İlk ekrana dön</button></div></div>`;
  }
  if (yeni) { kok.scrollTop = 0; if (!kok.contains(document.activeElement)) kok.focus({ preventScroll: true }); }
}
function degisti() { const y = $("#ekran").scrollTop; kaydet(); ekranCiz(); $("#ekran").scrollTop = y; }

// ---------- top bar ----------
let LOGO = null;
const logoEvi = () => LOGO?.el || null;      // where Mim lives when no talk is open
function ustCiz() {
  const sekme = (ad, ikonAdi, yazi) => `<button class="dugme" data-git="${ad}" ${simdiki === ad || (ad === "dosyalar" && simdiki === "dosya") ? 'aria-current="page"' : ""}>${im(ikonAdi)}<span class="ust-yazi">${yazi}</span></button>`;
  const bekleyen = VERI.belgeler.filter(b => b.durum === "bekliyor").length;
  if (!LOGO) {        // the logo is made once: Mim lives in it and must not be drawn again under himself
    $("#ust").innerHTML = `<button class="logo" id="logo" data-git="giris" aria-label="Saklı, ilk ekran"></button><div class="ust-ic" id="ustIc"></div>`;
    if (mimVar() && Mim.logo) LOGO = Mim.logo($("#logo")); else { $("#logo").innerHTML = `<img src="../logo/logo.svg" alt="">`; LOGO = { el: null }; }
  }
  $("#ustIc").innerHTML = `${sekme("dosyalar", "dosya", "Dosyalar")}
    ${sekme("belgeler", "belge", "Belgeler" + (bekleyen ? ` <span class="sayi-im" title="Onayınızı bekleyen">${bekleyen}</span>` : ""))}${sekme("takvim", "takvim", "Takvim")}
    <span class="bosluk"></span><button class="dugme" id="araDugme" aria-label="Ara">${im("ara")}<span class="ust-yazi">Ara <small>Ctrl K</small></span></button>
    <button class="dugme kare ipucu alta" data-ipucu="Ayarlar" aria-label="Ayarlar" data-git="ayarlar" ${simdiki === "ayarlar" ? 'aria-current="page"' : ""}>${im("ayar")}</button>`;
}
// one menu at a time; items: { yazi, ikon, is, sil } or null for a line
function menuAc(dugme, secenekler) {
  const acikti = dugme.getAttribute("aria-expanded") === "true";
  menuKapat(); if (acikti) return;
  const m = document.createElement("div"), r = dugme.getBoundingClientRect();
  m.className = "menu acilan"; m.setAttribute("role", "menu");
  m.innerHTML = secenekler.map((s, i) => s ? `<button role="menuitem" data-sira="${i}" class="${s.sil ? "sil" : ""}">${s.renk ? `<i class="renk-im ${s.renk}"></i>` : im(s.ikon || "")}<span>${kac(s.yazi)}</span></button>` : "<hr>").join("");
  document.body.append(m);
  m.style.left = Math.max(8, Math.min(r.left, innerWidth - m.offsetWidth - 8)) + "px";
  m.style.top = (r.bottom + 4 + m.offsetHeight > innerHeight ? Math.max(8, r.top - m.offsetHeight - 4) : r.bottom + 4) + "px";
  dugme.setAttribute("aria-expanded", true);
  m.kapat = () => { m.remove(); dugme.setAttribute("aria-expanded", false); };
  m.onclick = e => { const b = e.target.closest("button"); if (b) { menuKapat(); secenekler[b.dataset.sira].is(); } };
  m.onkeydown = e => {
    const l = $$("button", m), i = l.indexOf(document.activeElement), y = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (y) { e.preventDefault(); l[(i + y + l.length) % l.length].focus(); }
    if (e.key === "Escape") { menuKapat(); dugme.focus(); }
  };
  $("button", m)?.focus();
}
function menuKapat() { $(".menu.acilan")?.kapat(); }

// ---------- notice with undo ----------
let haberSayaci;
function haber(metin, geriAl, dugmeYazisi = "Geri al", sure = 6000) {
  const h = $("#haber");
  $("span", h).textContent = metin; $("button", h).textContent = dugmeYazisi; $("button", h).hidden = !geriAl; h.hidden = false; h.classList.toggle("yalniz", !geriAl);
  $("button", h).onclick = () => { h.hidden = true; geriAl(); };
  clearTimeout(haberSayaci); haberSayaci = setTimeout(() => { h.hidden = true; }, sure);
}

// ---------- window ----------
// pencere({ baslik, govde: html, dugmeler: [{ yazi, sinif: "ana", is(form) }] })
// "is" may return false to keep the window open. A button without "is" only closes. Red buttons never get the first focus.
function pencere({ baslik, govde = "", dugmeler = [], genis = false, acilinca }) {
  const p = document.createElement("dialog");
  p.className = "pencere" + (genis ? " genis" : ""); p.setAttribute("aria-label", baslik);
  p.innerHTML = `<form method="dialog"><h2>${kac(baslik)}</h2><div class="pencere-govde">${govde}</div><div class="dugmeler">${dugmeler.map((d, i) => `<button type="${d.sinif === "ana" ? "submit" : "button"}" class="dugme ${d.sinif || ""}" data-sira="${i}">${kac(d.yazi)}</button>`).join("")}</div></form>`;
  document.body.append(p);
  const form = $("form", p), calistir = i => { if (dugmeler[i]?.is?.(form) !== false) p.close(); };
  form.onsubmit = e => { e.preventDefault(); const i = dugmeler.findIndex(d => d.sinif === "ana"); if (i >= 0) calistir(i); };
  $(".dugmeler", p).onclick = e => { const b = e.target.closest("button[type=button]"); if (b) calistir(b.dataset.sira); };
  p.onclose = () => p.remove();
  p.showModal();
  ($("[autofocus]", p) || $(".pencere-govde :is(input,select,textarea)", p) || $(".dugme:not(.sil)", p))?.focus();
  acilinca?.(form, p);
  return p;
}
const alan = (yazi, ic, yardim = "") => `<label class="alan"><span>${yazi}</span>${ic}<span class="yardim">${yardim}</span></label>`;
function alanHatasi(girdi, metin) { const y = $(".yardim", girdi.closest(".alan")); girdi.setAttribute("aria-invalid", true); y.textContent = metin; y.classList.add("hata"); girdi.focus(); return false; }
const dosyaSecenekleri = (secili, bos) => (bos ? `<option value="">${bos}</option>` : "") + VERI.dosyalar.filter(d => !d.arsiv || d.id === secili).map(d => `<option value="${d.id}" ${d.id === secili ? "selected" : ""}>${kac(d.ad)}</option>`).join("");

function yeniDosyaPenceresi(acilinca = d => git("dosya", { id: d.id })) {
  pencere({ baslik: "Yeni dosya", govde: alan("Dosyanın adı", `<input class="girdi" name="ad" placeholder="Örnek: Karaçelik, işçilik alacağı" autocomplete="off">`) + alan("Tür", `<select class="girdi" name="tur">${Object.entries(DOSYA_TURLERI).map(([k, a]) => `<option value="${k}">${a}</option>`).join("")}</select>`),
    dugmeler: [{ yazi: "Vazgeç" }, { yazi: "Dosyayı aç", sinif: "ana", is: f => {
      const ad = f.ad.value.trim(); if (!ad) return alanHatasi(f.ad, "Dosyaya bir ad yazın.");
      const d = dosyaEkle(ad, f.tur.value); kaydet(); setTimeout(() => acilinca(d));
    } }] });
}
function dosyaEkle(ad, tur = "dava") {
  const d = { id: yeniId(), ad, kisa: ad.split(/[ ,]/)[0], tur, no: "", arsiv: false, notlar: [], ipler: [], yerler: {}, sohbetler: [], acikSohbet: null, kaldi: null };
  VERI.dosyalar.push(d); return d;
}

// Add or change a reminder. The same window is used on the board, on the first screen and in the calendar.
function hatirlatmaPenceresi({ id, dosya = "", gun = "", dosyaSor = true } = {}) {
  const h = VERI.hatirlatmalar.find(x => x.id === id), z = h?.zaman || (gun || gunKodu(gunEkle(BUGUN, 1))) + "T09:00", son = yaklasanSureler(h?.dosya || dosya)[0];
  const hizli = [["1 saat sonra", () => { const s = new Date(); s.setHours(s.getHours() + 1); return gunKodu(BUGUN) + "T" + iki(s.getHours()) + ":" + iki(s.getMinutes()); }], ["Yarın 09.00", () => gunKodu(gunEkle(BUGUN, 1)) + "T09:00"]];
  if ((h?.dosya || dosya) && son) hizli.push(["Süreden 1 gün önce", () => gunKodu(gunEkle(gunYap(son.tarih), -1)) + "T09:00"]);
  pencere({ baslik: h ? "Hatırlatmayı değiştir" : "Hatırlatma ekle",
    govde: alan("Ne hatırlatalım?", `<input class="girdi" name="metin" value="${kac(h?.metin || "")}" placeholder="Örnek: Müvekkili ara" autocomplete="off">`) +
      `<div class="yan-yana">${alan("Gün", `<input class="girdi" type="date" name="gun" value="${z.slice(0, 10)}">`)}${alan("Saat", `<input class="girdi" type="time" name="saat" value="${z.slice(11, 16)}">`)}</div><div class="sira-dugme">${hizli.map((x, i) => `<button type="button" class="dugme ikincil kucuk" data-hizli="${i}">${x[0]}</button>`).join("")}</div>` +
      (dosyaSor ? alan("Dosya", `<select class="girdi" name="dosya">${dosyaSecenekleri(h ? h.dosya : dosya, "Dosyasız iş")}</select>`) : "") + alan("Neden? (isteğe bağlı)", `<input class="girdi" name="neden" value="${kac(h?.neden || "")}" autocomplete="off">`),
    acilinca: f => { $$("[data-hizli]", f).forEach(b => { b.onclick = () => { const y = hizli[b.dataset.hizli][1](); f.gun.value = y.slice(0, 10); f.saat.value = y.slice(11); }; }); f.gun.onchange = () => { const t = tatilMi(f.gun.value), y = $(".yardim", f.gun.closest(".alan")); y.textContent = t ? `${tarihYaz(f.gun.value)} resmî tatil.` : ""; y.classList.toggle("hata", !!t); }; },
    dugmeler: [...(h ? [{ yazi: "Sil", sinif: "sil", is: () => { const i = VERI.hatirlatmalar.indexOf(h); VERI.hatirlatmalar.splice(i, 1); degisti(); haber("Hatırlatma silindi.", () => { VERI.hatirlatmalar.splice(i, 0, h); degisti(); }); } }] : []), { yazi: "Vazgeç" }, { yazi: "Kaydet", sinif: "ana", is: f => {
      if (!f.metin.value.trim()) return alanHatasi(f.metin, "Ne hatırlatılacağını yazın.");
      if (!f.gun.value || !f.saat.value) return alanHatasi(f.gun, "Günü ve saati seçin.");
      if (kalanGun(f.gun.value) < 0) return alanHatasi(f.gun, "Bu zaman geçti. İleri bir zaman seçin.");
      const yeni = { metin: f.metin.value.trim(), zaman: f.gun.value + "T" + f.saat.value, neden: f.neden.value.trim(), dosya: f.dosya ? f.dosya.value || null : h?.dosya || dosya || null };
      if (h) Object.assign(h, yeni); else VERI.hatirlatmalar.push({ id: yeniId(), bitti: false, ...yeni });
      degisti(); haber(`${zamanYaz(yeni.zaman)} için kaydedildi.`);
    } }] });
}
// The lawyer writes the last day; the application only counts.
function surePenceresi({ id, dosya = "", gun = "" } = {}) {
  const s = VERI.sureler.find(x => x.id === id);
  pencere({ baslik: s ? "Süreyi değiştir" : "Süre ekle", govde: `<p class="pencere-not">Son günü siz yazın. Saklı yalnız kalan günü sayar.</p>` + alan("Ne için?", `<input class="girdi" name="is" value="${kac(s?.is || "")}" placeholder="Örnek: Rapora itiraz" autocomplete="off">`) +
      `<div class="yan-yana">${alan("Tür", `<select class="girdi" name="tur">${[["sure", "Süre"], ["durusma", "Duruşma"], ["is", "İş"]].map(([k, a]) => `<option value="${k}" ${s?.tur === k ? "selected" : ""}>${a}</option>`).join("")}</select>`)}${alan("Dosya", `<select class="girdi" name="dosya">${dosyaSecenekleri(s?.dosya || dosya)}</select>`)}</div><div class="yan-yana">${alan("Gün", `<input class="girdi" type="date" name="gun" value="${s?.tarih || gun || gunKodu(gunEkle(BUGUN, 7))}">`)}${alan("Saat (isteğe bağlı)", `<input class="girdi" type="time" name="saat" value="${s?.saat || ""}">`)}</div>`,
    acilinca: f => { const bak = () => { const g = f.gun.value, y = $(".yardim", f.gun.closest(".alan")), u = g && (tatilMi(g) ? "resmî tatil" : haftaSonuMu(g) ? "hafta sonu" : yarimTatilMi(g) ? "öğleden sonra tatil" : ""); y.textContent = u ? `${tarihYaz(g)} ${u}. Son tarihi kontrol edin.` : ""; y.classList.toggle("hata", !!u); }; f.gun.onchange = bak; bak(); },
    dugmeler: [...(s ? [{ yazi: "Sil", sinif: "sil", is: () => { const i = VERI.sureler.indexOf(s); VERI.sureler.splice(i, 1); degisti(); haber("Süre silindi.", () => { VERI.sureler.splice(i, 0, s); degisti(); }); } }] : []), { yazi: "Vazgeç" }, { yazi: "Kaydet", sinif: "ana", is: f => {
      if (!f.is.value.trim()) return alanHatasi(f.is, "Sürenin ne için olduğunu yazın.");
      if (!f.gun.value) return alanHatasi(f.gun, "Son günü seçin.");
      const yeni = { is: f.is.value.trim(), tur: f.tur.value, dosya: f.dosya.value, tarih: f.gun.value, saat: f.saat.value };
      if (s) Object.assign(s, yeni); else VERI.sureler.push({ id: yeniId(), bitti: false, ...yeni });
      degisti(); haber("Kaydedildi.");
    } }] });
}
// saved at once; the row changes in its place and the open screen may let Mim tick it
function hatirlatmaBitir(id, dugme) {
  const h = VERI.hatirlatmalar.find(x => x.id === id), satir = dugme?.closest(".hatirlatma");
  h.bitti = !h.bitti; kaydet();
  if (satir) { satir.classList.toggle("bitti", h.bitti); dugme.setAttribute("aria-pressed", h.bitti); } else degisti();
  if (h.bitti) haber("Tamamlandı.", () => { h.bitti = false; degisti(); });
  EKRANLAR[simdiki]?.bitti?.(h, dugme);
}
// one reminder row, used by every list
const hatirlatmaSatiri = (h, dosyaAdi = true) => `<li class="hatirlatma ${h.bitti ? "bitti" : ""}"><button class="bitir" data-bitir="${h.id}" aria-pressed="${h.bitti}" aria-label="${kac(h.metin)}, yapıldı"></button><button class="satir-dugme" data-hatirlatma="${h.id}"><span class="metin">${kac(h.metin)}</span><small>${zamanYaz(h.zaman)}${dosyaAdi ? ", " + kac(dosyaBul(h.dosya)?.kisa || "Dosyasız iş") + (dosyaBul(h.dosya)?.arsiv ? ", arşivde" : "") : ""}</small></button></li>`;

// ---------- archive and removing a file ----------
function arsivdenCikar(d) { const gun = d.arsivGunu; d.arsiv = false; degisti(); haber("Dosya arşivden çıkarıldı.", () => { d.arsiv = true; d.arsivGunu = gun; degisti(); }); }
function arsivPenceresi() {
  const l = VERI.dosyalar.filter(d => d.arsiv);
  pencere({ baslik: "Arşiv", govde: l.map(d => `<div class="arsiv-satir ${d.tur}"><i class="renk-im"></i><div><strong>${kac(d.ad)}</strong><small>${d.arsivGunu ? tamTarih(d.arsivGunu).replace(/ \S+$/, "") + " günü kaldırıldı" : ""}</small></div><button type="button" class="dugme kucuk" data-ac="${d.id}">Aç</button><button type="button" class="dugme ikincil kucuk" data-cikar="${d.id}">Arşivden çıkar</button></div>`).join("") || "<p>Arşivde dosya yok.</p>", dugmeler: [{ yazi: "Kapat" }],
    acilinca: (f, p) => { f.onclick = e => { const { ac, cikar } = e.target.dataset; if (ac || cikar) p.close(); if (ac) git("dosya", { id: ac }); if (cikar) arsivdenCikar(dosyaBul(cikar)); }; } });
}
function dosyaKaldirPenceresi(d) {
  const son = yaklasanSureler(d.id)[0], belgeler = VERI.belgeler.filter(b => b.dosyalar.includes(d.id)), ortak = belgeler.filter(b => b.dosyalar.length > 1).length, kayit = VERI.sureler.filter(s => s.dosya === d.id).length + VERI.hatirlatmalar.filter(h => h.dosya === d.id).length;
  const secenek = (deger, baslik, yazi, sinif = "") => `<label class="secenek ${sinif}"><input type="radio" name="nasil" value="${deger}" ${deger === (d.arsiv ? "dosya" : "arsiv") ? "checked autofocus" : ""}><span><strong>${baslik}</strong>${yazi}</span></label>`;
  const YAZI = { arsiv: "Arşive kaldır", dosya: "Dosyayı sil", hepsi: "Her şeyiyle sil" };
  const bagsiz = () => { VERI.dosyalar = VERI.dosyalar.filter(x => x !== d); for (const ad of ["sureler", "hatirlatmalar", "oneriler"]) VERI[ad] = VERI[ad].filter(x => x.dosya !== d.id); };
  // Python forgets the hidden copies and the labels of the file first; nothing is changed when it cannot
  const kopyalariSil = async () => {
    if (sohbetVar()) {                 // the running answer is stopped and Claude's sessions of this file are removed
      if (SUREC[d.id]?.gercek) { delete SUREC[d.id]; await cagir("sohbet_durdur", d.id); }
      for (const s of d.sohbetler) if (s.mesajlar.some(m => m.gercek)) await cagir("sohbet_sil", s.id);
    }
    if (!KOPRU || !(d.etiketler || gercekVar(d.id) || d.resimler?.length)) return true;
    if ((await cagir("dosya_sil", d.id))?.tamam) return true;
    haber("Dosya silinemedi. Yeniden deneyin."); return false;
  };
  const isler = {
    arsiv() { d.arsiv = true; d.arsivGunu = gunKodu(BUGUN); kaydet(); git("giris"); haber("Dosya arşive kaldırıldı.", () => { d.arsiv = false; kaydet(); git("dosya", { id: d.id }); }); },
    async dosya() { if (!await kopyalariSil()) return; bagsiz(); for (const b of belgeler) b.dosyalar = b.dosyalar.filter(x => x !== d.id); kaydet(); git("giris"); haber(`Dosya silindi. ${belgeler.length} belge Belgeler sayfasında.`); },
    async hepsi() {
      if (!await kopyalariSil()) return;
      for (const b of belgeler) b.dosyalar = b.dosyalar.filter(x => x !== d.id);
      let kalan = 0;
      for (const b of belgeler) if (!b.dosyalar.length && !await belgeyiSil(b.id)) kalan++;
      bagsiz(); kaydet(); git("giris"); haber(kalan ? `Dosya silindi. ${kalan} belge silinemedi, Belgeler sayfasında.` : `Dosya ve ${belgeler.length - ortak} belgesi silindi.`);
    }
  };
  const ikinci = () => pencere({ baslik: "Her şeyiyle silinsin mi?", govde: `<p>${kac(d.ad)} ve ${belgeler.length - ortak} belgesi silinecek. Bu işlem geri alınamaz.</p>`, dugmeler: [{ yazi: "Vazgeç", sinif: "ikincil" }, { yazi: "Her şeyiyle sil", sinif: "sil dolu", is: isler.hepsi }] });
  pencere({ baslik: `${d.ad} dosyasını ne yapalım?`, genis: true,
    govde: (son ? `<div class="serit uyari"><div>Bu dosyada ${kalanGun(son.tarih) < 0 ? "süresi geçmiş" : kalanGun(son.tarih) + " gün sonra dolan"} bir süre var.</div></div>` : "") + (d.arsiv ? "" : secenek("arsiv", "Arşive kaldır (önerilen).", "Hiçbir şey silinmez. Dosya ilk ekrandan kalkar, istediğiniz zaman geri alırsınız." + (son ? " Süresi arşivde de görünür ve hatırlatılır." : ""))) + secenek("dosya", "Dosyayı sil, belgeler kalsın.", `Tahtası, ${d.sohbetler.length} sohbeti ve ${kayit} takvim kaydı silinir. ${belgeler.length} belge Belgeler sayfasında kalır.`) + secenek("hepsi", "Her şeyiyle sil.", `Tahtası, sohbetleri, takvim kayıtları ve ${belgeler.length - ortak} belgesi silinir.${ortak ? ` ${ortak} belge başka dosyada da kullanılıyor, orada kalır.` : ""}`, "kirmizi") + `<p class="pencere-not" id="kaldirNot"></p>`,
    dugmeler: [{ yazi: "Vazgeç", sinif: "ikincil" }, { yazi: YAZI.arsiv, sinif: "", is: f => { const n = f.nasil.value; setTimeout(n === "hepsi" ? ikinci : isler[n]); } }],
    acilinca: (f, p) => { const b = $$(".dugmeler .dugme", p)[1], ayarla = () => { const n = f.nasil.value; b.textContent = YAZI[n]; b.className = "dugme " + (n === "arsiv" ? "ana" : "sil dolu"); $("#kaldirNot", p).textContent = n === "arsiv" ? "" : "Bu işlem geri alınamaz. Yapay zekâya daha önce giden mesajlar buradan geri alınamaz."; }; f.onchange = ayarla; ayarla(); } });
}

// ---------- a last day the AI found: nothing is saved until the lawyer approves ----------
// says it on the card already when the reminder does not fall on the asked day
function oneriGunu(tarih, n) { const istenen = gunKodu(gunEkle(gunYap(tarih), -n)), g = isGunune(istenen); return g === istenen ? "" : ` (${tarihYaz(g)})`; }
function oneriKarti(o) {
  const t = tatilMi(o.tarih), gecti = kalanGun(o.tarih) < 0;
  return `<section class="oneri-kart" data-oneri="${o.id}" aria-label="Süre önerisi"><strong>Süre önerisi, onayınızı bekliyor</strong><dl><dt>Ne için</dt><dd>${kac(o.is)}</dd><dt>Son tarih</dt><dd><b>${tamTarih(o.tarih)}</b></dd><dt>Tebliğ</dt><dd>${tamTarih(o.teblig).replace(/ \S+$/, "")} (${kac(o.tebligKaynak)})</dd><dt>Süre</dt><dd>${kac(o.sureYazi)} (${kac(o.madde)})</dd></dl>
    <p>${gecti ? `Bu tarih geçmiş görünüyor: ${tamTarih(o.tarih)}. Tebliğ tarihini kontrol edin.` : t ? `${tarihYaz(o.tarih)} resmî tatil. Son tarihin uzayıp uzamadığını siz kontrol edin.` : haftaSonuMu(o.tarih) ? `${tarihYaz(o.tarih)} hafta sonu. Son tarihin uzayıp uzamadığını siz kontrol edin.` : yarimTatilMi(o.tarih) ? `${tarihYaz(o.tarih)} öğleden sonra tatil (${yarimTatilMi(o.tarih)}). İşlemi 13.00'ten önce yapın.` : "Tebliğ tarihini, süreyi ve tatilleri siz kontrol edin. Yapay zekâ yanılabilir."}</p>
    <div class="oneri-hatirlat"><span>Hatırlat:</span>${[[3, "3 gün önce"], [1, "1 gün önce"]].map(([n, y]) => `<label class="isaret"><input type="checkbox" value="${n}" checked>${y}${oneriGunu(o.tarih, n)}</label>`).join("")}</div>
    <div class="sira-dugme"><button class="dugme kucuk" data-oneri-is="ekleme">Öneriyi kaldır</button><button class="dugme ikincil kucuk" data-oneri-is="duzelt">Tarihi düzelt</button><button class="dugme ana kucuk" data-oneri-is="ekle">Kontrol ettim, ekle</button></div></section>`;
}
function oneriIsle(kart, is) {
  const kutu = kart.closest("dialog"); if (kutu && is !== "duzelt") setTimeout(() => kutu.close());
  const i = VERI.oneriler.findIndex(x => x.id === kart.dataset.oneri), o = VERI.oneriler[i]; if (!o) return;
  if (is === "duzelt") return pencere({ baslik: "Tarihi düzelt", govde: alan("Son tarih", `<input class="girdi" type="date" name="gun" value="${o.tarih}">`), dugmeler: [{ yazi: "Vazgeç" }, { yazi: "Tarihi değiştir", sinif: "ana", is: f => { if (!f.gun.value) return alanHatasi(f.gun, "Son tarihi seçin."); o.tarih = f.gun.value; degisti(); } }] });
  const eski = structuredClone([VERI.sureler, VERI.hatirlatmalar, VERI.oneriler]), geri = () => { [VERI.sureler, VERI.hatirlatmalar, VERI.oneriler] = eski; degisti(); };
  if (is === "ekleme") { VERI.oneriler.splice(i, 1); degisti(); return haber("Öneri kaldırıldı, süre kaydedilmedi.", geri); }
  const gunler = $$("input:checked", kart).map(x => +x.value), kisaGun = t => tamTarih(t).replace(/ \S+$/, "");
  // yerine: the recorded last day this one replaces; only the lawyer can ask for that
  const ekle = yerine => {
    VERI.oneriler.splice(VERI.oneriler.indexOf(o), 1);
    if (yerine) { VERI.sureler = VERI.sureler.filter(s => s !== yerine); VERI.hatirlatmalar = VERI.hatirlatmalar.filter(h => h.sureId !== yerine.id); }
    const s = { id: yeniId(), dosya: o.dosya, is: o.is, tarih: o.tarih, saat: "", tur: "sure", kaynak: o.tebligKaynak, bitti: false }, kayan = [];
    VERI.sureler.push(s);
    for (const [n, g] of hatirlatmaGunleri(o.tarih, gunler)) {
      if (g !== gunKodu(gunEkle(gunYap(o.tarih), -n))) kayan.push(tarihYaz(g));
      VERI.hatirlatmalar.push({ id: yeniId(), dosya: o.dosya, metin: `${o.is}: son güne ${kalanGun(o.tarih) - kalanGun(g)} gün`, zaman: g + "T09:00", neden: "", sure: true, sureId: s.id, bitti: false });
    }
    degisti();
    haber((yerine ? `Süre değiştirildi: ${kisaGun(yerine.tarih)} yerine ${kisaGun(o.tarih)}.` : `Süre eklendi: ${kisaGun(o.tarih)}.`) + (kayan.length ? ` Hatırlatma ${kayan.join(" ve ")} gününe alındı.` : ""), geri, "Geri al", yerine ? 20000 : 9000);
  };
  const ayni = VERI.sureler.filter(s => !s.bitti && s.dosya === o.dosya && s.is === o.is);
  if (!ayni.length) return ekle();
  // Two documents may bring two different last days. Nothing is removed unless the lawyer chooses it.
  const satir = (baslik, tarih, kaynak) => `<div class="sure-kaynak"><small>${baslik}</small><strong>${tamTarih(tarih)}</strong><span>${kaynak ? `Kaynağı: ${kac(kaynak).replace(/s\. /, "s.&nbsp;")}` : "Kaynağı yazılmamış"}</span></div>`;
  pencere({ baslik: `${dosyaBul(o.dosya).kisa} dosyasında “${o.is}” zaten kayıtlı`, govde: `<div class="sure-kaynaklar">${ayni.map(s => satir("Kayıtlı", s.tarih, s.kaynak)).join("")}${satir("Yeni", o.tarih, o.tebligKaynak)}</div><p>Ayrı belgelerden geliyorlarsa iki ayrı süre olabilir. Emin değilseniz ikisi de kalsın.</p>`,
    dugmeler: [{ yazi: "Vazgeç" }, ...(ayni.length === 1 ? [{ yazi: "Değiştir", sinif: "ikincil", is: () => ekle(ayni[0]) }] : []), { yazi: ayni.length === 1 ? "İkisi de kalsın" : "Hepsi kalsın", sinif: "ana", is: () => ekle() }],
    acilinca: (f, p) => $(".dugme.ana", p).focus() });
}
// [asked days before, day it falls on]; weekends and holidays are moved back, two on the same day become one
function hatirlatmaGunleri(tarih, onceler) {
  const l = [];
  for (const n of onceler) { const g = isGunune(gunKodu(gunEkle(gunYap(tarih), -n))); if (kalanGun(g) >= 0 && !l.some(x => x[1] === g)) l.push([n, g]); }
  return l;
}

// ---------- Mim ----------
// mim.js draws him; without it every job still finishes, only the drawing is missing
const MIM_YOK = { yap: async (olay, s = {}) => { (s.hedefler || [s.hedef]).filter(Boolean).forEach((e, i) => s.her?.(e, i)); return true; }, eve: async () => true, tasin: async () => true, kapat() {} };
const mimVar = () => typeof Mim !== "undefined";
// Hareketli: everything. Sakin: he does not fly, shows the last shape at its place and blinks. Hareketsiz: no other shape at all.
function mimAyari() {
  const hal = VERI.ayarlar.mim;
  if (mimVar()) Mim.sakin = hal === "hareketli" ? null : true;
  document.documentElement.classList.toggle("mim-kirpar", hal === "sakin");
}
function mimOlustur(secenek) {
  if (!mimVar()) return MIM_YOK;
  const m = Mim.olustur(secenek);
  return { eve: () => m.eve(), kapat: () => m.kapat(), tasin: ev => m.tasin?.(ev), yap(olay, s = {}) {
    if (VERI.ayarlar.mim !== "hareketsiz") return m.yap(olay, s);
    if (olay === "dusun" && s.hedef && !$(".mim-soz", s.hedef)) s.hedef.innerHTML = `<span class="mim-soz"></span>`;
    if (s.metin && s.hedef && $(".mim-soz", s.hedef)) $(".mim-soz", s.hedef).textContent = s.metin;
    return MIM_YOK.yap(olay, s);
  } };
}
const internetSeridi = `<div class="serit uyari bekleyen-serit"><div>İnternet bağlantısı yok. Belge tarayıp kontrol edebilirsiniz; soru göndermek için bağlantı gerekir.</div></div>`;
const HAL = { internet: true };   // sample states, not stored

// ---------- a reminder whose time comes while the application is open ----------
function hatirlatmaCal(h) {
  $("#calan")?.remove(); const d = dosyaBul(h.dosya);
  document.body.insertAdjacentHTML("beforeend", `<section class="calan" id="calan" role="alert"><div class="calan-bas">${im("hatirlatma")}<div><strong>${kac(h.metin)}</strong><small>${kac(d?.kisa || "Dosyasız iş")}, ${saatYaz(h.zaman)}</small></div></div><div class="sira-dugme">${d ? `<button class="dugme ana kucuk" data-c="bak">Dosyaya bak</button>` : ""}<button class="dugme ikincil kucuk" data-c="ertele">10 dakika ertele</button><button class="dugme ikincil kucuk" data-c="yaptim">Yaptım</button></div></section>`);
  const k = $("#calan"), m = h.sure ? MIM_YOK : mimOlustur({ ev: logoEvi() }), kapat = () => { m.kapat(); k.remove(); };
  if (!h.sure) m.yap("hatirlat", { hedef: k });         // Mim never plays beside a last day
  k.onclick = e => {
    const c = e.target.dataset.c; if (!c) return; kapat();
    if (c === "bak") git("dosya", { id: d.id });
    if (c === "yaptim") { h.bitti = false; hatirlatmaBitir(h.id); }
    if (c === "ertele") { const s = new Date(); s.setMinutes(s.getMinutes() + 10); h.zaman = `${gunKodu(BUGUN)}T${iki(s.getHours())}:${iki(s.getMinutes())}`; degisti(); haber(`${saatYaz(h.zaman)} için ertelendi.`); }
  };
}
let sonBakis = null;
function saatiIzle() {
  const s = new Date();
  if (gunKodu(s) !== gunKodu(BUGUN)) { BUGUN = gunBasi(s); ekranCiz(); }      // the day changed while the app was open
  const simdi = `${gunKodu(BUGUN)}T${iki(s.getHours())}:${iki(s.getMinutes())}`;
  if (sonBakis) for (const h of VERI.hatirlatmalar) if (!h.bitti && h.zaman > sonBakis && h.zaman <= simdi) hatirlatmaCal(h);
  sonBakis = simdi;
}

// ---------- the made-up document ----------
// Real ones are taken in belge.js; this one lives only on the screen, its "scan" is a sample.
function belgeAl(dosyaId = "") {
  const { hazir, ...o } = structuredClone(ORNEK_BELGE), ayni = VERI.belgeler.filter(b => b.ad.startsWith(o.ad)).length;
  const b = { id: yeniId(), gun: gunKodu(BUGUN), durum: "bekliyor", dosyalar: dosyaId ? [dosyaId] : [], acik: [], hazir, ...o, ad: o.ad + (ayni ? " " + (ayni + 1) : ""), ornek: true };
  kelimeleriGizle(b); VERI.belgeler.push(b); kaydet();
  git("kontrol", { belge: b.id, tara: "1" });
}

// ---------- the sample: tried on purpose, taken away on purpose ----------
function ornekEkle(sonra = () => ekranCiz()) { ornekYukle(); sonra(); haber("Örnekler eklendi. Buradaki kişiler ve belgeler uydurmadır."); }
// the sample files go; what Python keeps for them (a real document put into one) goes too
async function ornekleriKaldir() {
  if (KOPRU) for (const d of VERI.dosyalar) if (d.ornek && (d.etiketler || gercekVar(d.id) || d.resimler?.length)) await cagir("dosya_sil", d.id);
  ornekKaldir(); if (simdiki === "dosya") git("giris"); else ekranCiz(); haber("Örnekler kaldırıldı.");
}
function ornekKaldirPenceresi() {
  pencere({ baslik: "Örnekler kaldırılsın mı?", govde: "<p>Örnek dosyalar, belgeler, süreler ve hatırlatmalar kalkar. Örnek dosyalara eklediğiniz kayıtlar da onlarla gider. Kendi dosyalarınıza dokunulmaz.</p>",
    dugmeler: [{ yazi: "Vazgeç" }, { yazi: "Örnekleri kaldır", sinif: "sil dolu", is: () => { ornekleriKaldir(); } }] });
}
const ornekDugmesi = (sinif = "bag kucuk") => ornekVarMi() ? `<button class="dugme ${sinif}" data-ornek="kaldir">Örnekleri kaldır</button>` : `<button class="dugme ${sinif}" data-ornek="ekle">Örnekle dene</button>`;

// ---------- search ----------
function araPenceresi() {
  pencere({ baslik: "Ara", govde: `<input class="girdi" id="araKutu" aria-label="Ara" placeholder="Dosya, belge veya not ara" autocomplete="off"><p class="yardim">Bu aramayı bilgisayarınız yapar, yapay zekâya gitmez.</p><div id="araSonuc" class="ara-sonuc"></div>`, dugmeler: [{ yazi: "Kapat" }],
    acilinca: (f, p) => {
      const ciz = () => {
        const a = f.araKutu.value.trim().toLocaleLowerCase("tr"), var_ = s => s.toLocaleLowerCase("tr").includes(a), l = [];
        for (const d of VERI.dosyalar) {
          if (!a || var_(d.ad + " " + d.no)) l.push(["dosya", d.ad, DOSYA_TURLERI[d.tur] + (d.no ? ", " + d.no : "") + (d.arsiv ? ", arşivde" : ""), "dosya", { id: d.id }]);
          if (a) for (const n of d.notlar) if (var_(duzYaz(n.metin))) l.push(["not", duzYaz(n.metin), d.ad, "dosya", { id: d.id, not: n.id }]);
        }
        if (a) for (const b of VERI.belgeler) if (var_(b.ad) || b.metin.some(m => var_(duzYaz(m)))) l.push([b.bicim, b.ad, dosyaBul(b.dosyalar[0])?.ad || (b.durum !== "onayli" ? "Dosyası seçilmedi" : "Hiçbir dosyada değil"), b.durum !== "onayli" ? "kontrol" : b.dosyalar.length ? "dosya" : "belgeler", b.durum !== "onayli" || !b.dosyalar.length ? { belge: b.id } : { id: b.dosyalar[0], belge: b.id }]);
        $("#araSonuc", p).innerHTML = l.slice(0, 12).map((x, i) => `<button type="button" class="belge" data-i="${i}">${bicimIm(x[0], 24)}<span><strong>${kac(x[1])}</strong><small>${kac(x[2])}</small></span></button>`).join("") || `<p>“${kac(f.araKutu.value)}” için sonuç yok. Daha kısa yazmayı deneyin.</p>`;
        $$("[data-i]", p).forEach(b => { b.onclick = () => { const [, , , ekran, secenek] = l[b.dataset.i]; p.close(); git(ekran, secenek); if (ekran === "belgeler" && typeof belgeIncele === "function") setTimeout(() => belgeIncele(secenek.belge), 60); }; });
      };
      f.araKutu.oninput = ciz; ciz();
      p.onkeydown = e => { const s = $$("#araSonuc button", p), i = s.indexOf(document.activeElement); if (e.key === "ArrowDown" && s.length) { e.preventDefault(); s[Math.min(i + 1, s.length - 1)].focus(); } if (e.key === "ArrowUp" && i >= 0) { e.preventDefault(); (s[i - 1] || f.araKutu).focus(); } if (e.key === "Enter" && document.activeElement === f.araKutu) { e.preventDefault(); s[0]?.click(); } };
    } });
}

// ---------- opening ----------
// acilis.js decides when: each time the application is opened, always with index.html?acilis=1. The application is ready underneath; nothing waits for it.
// Mim ends in the living logo: the one of the top bar, in the first run the big one.
function acilis() {
  if (typeof Acilis === "undefined" || !Acilis.gerekli()) return;
  Promise.resolve().then(() => Acilis.oynat({ hedef: () => $("#kurulumLogo .mim-logo") || logoEvi() })).catch(hata => console.error(hata));
}

// ---------- start ----------
function baslat() {
  mimAyari(); saatiIzle(); setInterval(saatiIzle, 15000);
  addEventListener("hashchange", ekranCiz);
  document.addEventListener("click", e => {
    if (!e.target.closest(".menu.acilan") && !e.target.closest("[aria-haspopup=menu]")) menuKapat();
    const g = e.target.closest("[data-git]"), b = e.target.closest("[data-bitir]"), h = e.target.closest("[data-hatirlatma]");
    const o = e.target.closest("[data-oneri-is]");
    if (g) git(g.dataset.git);
    if (o) oneriIsle(o.closest("[data-oneri]"), o.dataset.oneriIs);
    if (b) hatirlatmaBitir(b.dataset.bitir, b);
    if (h) hatirlatmaPenceresi({ id: h.dataset.hatirlatma });
    if (e.target.closest("#araDugme")) araPenceresi();
    const or = e.target.closest("[data-ornek]");
    if (or) { if (or.dataset.ornek === "ekle") ornekEkle(simdiki === "kurulum" ? () => git("giris") : undefined); else ornekKaldirPenceresi(); }
  });
  addEventListener("keydown", e => { if (e.ctrlKey && e.key.toLowerCase() === "k") { e.preventDefault(); if (!$("dialog[open]")) araPenceresi(); } });
  for (const t of ["dragenter", "dragover"]) addEventListener(t, e => e.preventDefault()); // a document dropped beside the target must not replace the page
  // dropped anywhere in the window: the open file takes it, otherwise the file is asked on the check screen
  addEventListener("drop", e => {
    e.preventDefault();
    if (e.sakliAlindi || !e.dataTransfer?.files.length || $("dialog[open]") || simdiki === "kurulum") return;
    belgeBirak(e, simdiki === "dosya" ? simdikiSecenek.id : "");
  });
  if (!VERI.ayarlar.kuruldu && EKRANLAR.kurulum && !location.hash) history.replaceState(null, "", "#kurulum");
  ekranCiz(); acilis(); hazirlikSor();
}
