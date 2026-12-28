// Calendar: last days, hearings and jobs of all files. New ones are added here too.
// A last day or a hearing is kept in VERI.sureler, a job in VERI.hatirlatmalar, an unapproved finding of the AI in VERI.oneriler.
const KAYIT_TURLERI = { sure: ["Süre", "sure"], durusma: ["Duruşma", "durusma"], is: ["İş", "hatirlatma"], oneri: ["Öneri", "sure"] };
let takvimGorunumu = "hafta";

const uzunGun = tarih => { const d = gunYap(tarih); return `${d.getDate()} ${AYLAR[d.getMonth()]} ${d.getFullYear()} ${GUNLER[d.getDay()]}`; };

function takvimKayitlari() {
  const acik = dosya => !dosya || !!dosyaBul(dosya);        // archived files stay in the calendar, a last day must not disappear
  return [
    ...VERI.sureler.filter(s => acik(s.dosya)).map(s => ({ kaynak: "sureler", id: s.id, tur: s.tur, ad: s.is, dosya: s.dosya, tarih: s.tarih, saat: s.saat, bitti: s.bitti })),
    ...VERI.hatirlatmalar.filter(h => acik(h.dosya)).map(h => ({ kaynak: "hatirlatmalar", id: h.id, tur: "is", ad: h.metin, dosya: h.dosya, tarih: h.zaman.slice(0, 10), saat: h.zaman.slice(11, 16), neden: h.neden, bitti: h.bitti })),
    ...VERI.oneriler.filter(o => acik(o.dosya)).map(o => ({ kaynak: "oneriler", id: o.id, tur: "oneri", ad: o.is, dosya: o.dosya, tarih: o.tarih, saat: "", neden: "", bitti: false }))
  ].sort((a, b) => (a.tarih + (a.saat || "00:00")).localeCompare(b.tarih + (b.saat || "00:00")));
}
const kayitBul = anahtar => takvimKayitlari().find(k => k.kaynak + "/" + k.id === anahtar);
const kayitVerisi = k => VERI[k.kaynak].find(x => x.id === k.id);

// Moves a record to another day, whatever list it is in.
function kayitTasi(k, gun) {
  const geri = geriAlici(), veri = kayitVerisi(k);
  if (k.kaynak === "hatirlatmalar") veri.zaman = gun + veri.zaman.slice(10); else veri.tarih = gun;
  degisti();
  haber(`${tarihYaz(gun)} gününe taşındı.`, geri);
}
function kayitBirak(k, gun) {
  if (!k || k.tarih === gun || k.kaynak === "oneriler") return;
  if (k.tur !== "sure") {
    if (kalanGun(gun) >= 0) return kayitTasi(k, gun);
    return pencere({ baslik: `${tarihYaz(gun)} gününe taşınsın mı?`, govde: "<p>Bu gün geçti.</p>",
      dugmeler: [{ yazi: "Vazgeç" }, { yazi: "Yine de taşı", sinif: "ana", is: () => kayitTasi(k, gun) }] });
  }
  const uyari = gunUyarisi(gun);
  pencere({ baslik: `Son tarih ${tarihYaz(gun)} olsun mu?`, govde: "<p>Süreyi değiştirmeden önce kontrol edin.</p>" + (uyari ? `<p><strong>${uyari}</strong></p>` : ""),
    dugmeler: [{ yazi: "Vazgeç" }, { yazi: "Değiştir", sinif: "ana", is: () => kayitTasi(k, gun) }] });
}
function kayitSil(k) {
  const geri = geriAlici();
  VERI[k.kaynak] = VERI[k.kaynak].filter(x => x.id !== k.id);
  degisti();
  haber("Kayıt silindi.", geri);
}

// the same approval card as in the talk; its buttons are handled in uygulama.js and close this window
function oneriPenceresi(k) {
  pencere({ baslik: dosyaBul(k.dosya)?.ad || "Süre önerisi", govde: oneriKarti(kayitVerisi(k)), dugmeler: [{ yazi: "Kapat" }] });
}
function kayitPenceresi(k) {
  if (k.kaynak === "oneriler") return oneriPenceresi(k);
  const dosya = dosyaBul(k.dosya), veri = kayitVerisi(k);
  pencere({
    baslik: k.ad,
    govde: `<p class="kayit-bilgi">${im(KAYIT_TURLERI[k.tur][1])}<span>${KAYIT_TURLERI[k.tur][0]}, ${uzunGun(k.tarih)}${k.saat ? ", " + saatYaz(k.saat) : ""}</span>${k.tur === "sure" && !k.bitti ? sureRozeti(k.tarih) : ""}</p><p>${dosya ? dosyaIsareti(k.dosya) : "Dosyasız iş"}</p>${k.neden ? `<p>${kac(k.neden)}</p>` : ""}`,
    dugmeler: [
      { yazi: "Sil", sinif: "sil", is: () => kayitSil(k) },
      { yazi: "Düzenle", sinif: "ikincil", is: () => { setTimeout(() => k.kaynak === "sureler" ? surePenceresi({ id: k.id }) : hatirlatmaPenceresi({ id: k.id })); } },
      { yazi: k.bitti ? "Yeniden aç" : "Yapıldı", sinif: "ikincil", is: () => { const geri = geriAlici(); veri.bitti = !veri.bitti; degisti(); haber(veri.bitti ? "Tamamlandı." : "Yeniden açıldı.", geri); } },
      ...(dosya ? [{ yazi: "Dosyaya bak", sinif: "ana", is: () => git("dosya", { id: k.dosya }) }] : [{ yazi: "Kapat" }])
    ]
  });
}
function gunPenceresi(gun) {
  const liste = takvimKayitlari().filter(k => k.tarih === gun);
  pencere({ baslik: uzunGun(gun), govde: `<div class="gun-listesi">${liste.map(kayitDugmesi).join("")}</div>`,
    dugmeler: [{ yazi: "Kapat" }, { yazi: "Ekle", sinif: "ana", is: () => { setTimeout(() => eklePenceresi(gun)); } }],
    acilinca: (f, p) => { $$("[data-kayit]", f).forEach(b => { b.onclick = () => { p.close(); kayitPenceresi(kayitBul(b.dataset.kayit)); }; }); } });
}

const NE_SORUSU = { sure: ["Neyin son tarihi?", "Örnek: Cevap dilekçesi"], durusma: ["Mahkeme veya not", "Örnek: 3. İş Mahkemesi"], is: ["Ne yapılacak?", "Örnek: Müvekkili ara"] };
const HATIRLAT = [["", "Hatırlatılmasın"], ["0", "Aynı gün 09.00"], ["1", "1 gün önce"], ["3", "3 gün önce"]];

function eklePenceresi(gun, tur = "sure") {
  if (!acikDosyalar().length) return pencere({ baslik: "Önce bir dosya açın", govde: "<p>Eklemek için önce bir dosya açın.</p>", dugmeler: [{ yazi: "Vazgeç" }, { yazi: "Yeni dosya", sinif: "ana", is: () => { setTimeout(() => yeniDosyaPenceresi(() => { degisti(); eklePenceresi(gun, tur); })); } }] });
  let sorulan = "";                                    // the warning that was already shown; a second press adds it
  const p = pencere({
    baslik: `${uzunGun(gun)} gününe ekle`,
    govde: `<fieldset class="turler"><legend>Tür</legend>${["sure", "durusma", "is"].map(t => `<label class="isaret"><input type="radio" name="tur" value="${t}" ${t === tur ? "checked" : ""}>${KAYIT_TURLERI[t][0]}</label>`).join("")}</fieldset>` +
      alan("Hangi dosya için?", `<select class="girdi" name="dosya"></select>`) +
      `<label class="alan"><span class="ne-yazi"></span><input class="girdi" name="ne" maxlength="300" autocomplete="off"><span class="yardim"></span></label>` +
      `<div class="yan-yana">${alan("Gün", `<input class="girdi" type="date" ${TARIH_SINIRI} name="gun" value="${gun}">`)}<div class="saat-yeri">${alan("Saat", `<input class="girdi" type="time" name="saat" value="09:30">`)}</div><div class="hatirlat-yeri">${alan("Hatırlat", `<select class="girdi" name="hatirlat">${HATIRLAT.map(([d, y]) => `<option value="${d}" ${d === "1" ? "selected" : ""}>${y}</option>`).join("")}</select>`)}</div></div>` +
      alan("Neden? (isteğe bağlı)", `<input class="girdi" name="neden" maxlength="300" autocomplete="off">`) +
      `<p class="pencere-not sure-notu">Son tarihi siz yazın. Saklı yalnız kalan günü sayar.</p><div class="serit uyari" role="alert" hidden>${im("uyari")}<div></div></div>`,
    dugmeler: [{ yazi: "Vazgeç" }, { yazi: "Ekle", sinif: "ana", is: f => {
      const t = f.tur.value, g = f.gun.value, saat = t === "sure" ? "" : f.saat.value, ne = f.ne.value.trim() || (t === "durusma" ? "Duruşma" : "");
      if (!f.dosya.value) return alanHatasi(f.dosya, "Önce dosyayı seçin.");
      if (!ne) return alanHatasi(f.ne, "Ne ekleyeceğinizi yazın.");
      if (gunHatasi(f.gun)) return alanHatasi(f.gun, gunHatasi(f.gun));
      if (!g) return alanHatasi(f.gun, "Günü seçin.");
      if (t !== "sure" && !saat) return alanHatasi(f.saat, "Saati seçin.");
      if (t === "is" && zamanGectiMi(g + "T" + saat)) return alanHatasi(kalanGun(g) < 0 ? f.gun : f.saat, GECMIS_HATASI);
      const cakisan = t === "durusma" && VERI.sureler.find(s => s.tur === "durusma" && !s.bitti && s.tarih === g && s.saat === saat);
      const soru = cakisan ? `${saatYaz(saat)} saatinde başka bir duruşmanız var: ${dosyaBul(cakisan.dosya)?.ad}. Yine de eklensin mi?`
        : kalanGun(g) < 0 ? "Bu gün geçti. Yine de kayıt için eklensin mi?"
        : tatilMi(g) ? `${tarihYaz(g)} resmî tatil. Yine de eklensin mi?`
        : t === "sure" && haftaSonuMu(g) ? `${tarihYaz(g)} hafta sonu. Son tarihi kontrol edin. Yine de eklensin mi?`
        : yarimTatilMi(g) ? `${tarihYaz(g)} öğleden sonra tatil (${yarimTatilMi(g)}). Yine de eklensin mi?` : "";
      if (soru && soru !== sorulan) {
        const s = $(".serit", f);
        sorulan = soru; s.hidden = false; $("div", s).textContent = soru; $(".dugme.ana", f).textContent = "Yine de ekle";
        s.scrollIntoView({ block: "nearest" });
        return false;
      }
      const geri = geriAlici(), dosya = f.dosya.value === "-" ? null : f.dosya.value, neden = f.neden.value.trim();
      if (t === "is") VERI.hatirlatmalar.push({ id: yeniId(), dosya, metin: ne, zaman: g + "T" + saat, neden, bitti: false });
      else VERI.sureler.push({ id: yeniId(), dosya, is: ne, tarih: g, saat, tur: t, neden, bitti: false });
      const istenen = f.hatirlat.value && t !== "is" ? gunKodu(gunEkle(gunYap(g), -Number(f.hatirlat.value))) : "", hatirlat = istenen && isGunune(istenen);
      const gecti = !!hatirlat && zamanGectiMi(hatirlat + "T09:00");     // the last day is still added
      if (hatirlat && !gecti) VERI.hatirlatmalar.push({ id: yeniId(), dosya, metin: `${ne}, ${KAYIT_TURLERI[t][0].toLocaleLowerCase("tr")}`, zaman: hatirlat + "T09:00", neden, sure: true, bitti: false });
      degisti();
      haber(`${tarihYaz(g)} gününe eklendi${dosya ? `, ${dosyaBul(dosya).kisa} dosyasında da görünür` : ""}.${gecti ? " Hatırlatma zamanı geçtiği için eklenmedi." : hatirlat !== istenen ? ` Hatırlatma ${tarihYaz(hatirlat)} gününe alındı.` : ""}`, geri);
    } }],
    acilinca: f => {
      // under the date of a last day: what the lawyer should look at before adding
      const gunCiz = () => alanUyarisi(f.gun, gunHatasi(f.gun) || (f.tur.value === "sure" && f.gun.value && kalanGun(f.gun.value) < 0 ? "Bu tarih geçti." : ""));
      const turCiz = () => {
        const t = f.tur.value, secili = f.dosya.value;
        f.dosya.innerHTML = dosyaSecenekleri(secili, "Dosya seçin") + (t === "is" ? '<option value="-">Dosyasız iş</option>' : "");
        if (secili === "-" && t === "is") f.dosya.value = "-";
        $(".ne-yazi", f).textContent = NE_SORUSU[t][0]; f.ne.placeholder = NE_SORUSU[t][1];
        $(".saat-yeri", f).hidden = t === "sure"; $(".sure-notu", f).hidden = t !== "sure"; $(".hatirlat-yeri", f).hidden = t === "is";
        gunCiz();
      };
      f.onchange = e => {
        if (e.target.name === "tur") turCiz();
        if (e.target.name === "gun" && e.target.value && !gunHatasi(f.gun)) $("h2", f).textContent = `${uzunGun(e.target.value)} gününe ekle`;
        sorulan = ""; $(".serit", f).hidden = true; $(".dugme.ana", f).textContent = "Ekle";
        const y = e.target.closest(".alan")?.querySelector(".yardim"); if (y) { y.textContent = ""; e.target.removeAttribute("aria-invalid"); }
        if (e.target.name === "gun") gunCiz();
      };
      turCiz();
    }
  });
  $("input[name=tur]:checked", p).focus();
}

function kayitDugmesi(k) {
  const dosya = dosyaBul(k.dosya), rozet = (k.tur === "sure") && !k.bitti && kalanGun(k.tarih) <= 14 ? sureRozeti(k.tarih) : "";
  const tam = `${KAYIT_TURLERI[k.tur][0]}: ${k.ad}, ${dosya?.ad || "Dosyasız iş"}${k.saat ? ", " + saatYaz(k.saat) : ""}${k.tur === "oneri" ? ", onayınızı bekliyor" : ""}`;
  return `<button type="button" class="kayit ${dosya?.tur || ""} ${k.tur === "oneri" ? "oneri" : ""} ${k.bitti ? "bitti" : ""}" data-kayit="${k.kaynak}/${k.id}" ${k.tur === "oneri" ? "" : 'draggable="true"'} aria-label="${kac(tam)}" title="${kac(tam)}">
    ${im(KAYIT_TURLERI[k.tur][1], 16)}<span class="kayit-yazi"><span>${k.saat ? `<b>${saatYaz(k.saat)}</b> ` : ""}${k.tur === "oneri" ? "Öneri: " : ""}${kac(k.ad)}</span><small>${k.tur === "oneri" ? "Onayınızı bekliyor" : kac(dosya?.kisa || "Dosyasız iş") + (dosya?.arsiv ? ", arşivde" : "")}</small></span>${rozet}</button>`;
}

function gunHucresi(d, kayitlar, sinir, ay) {
  const kod = gunKodu(d), liste = kayitlar.filter(k => k.tarih === kod), fazla = liste.length > sinir ? liste.length - sinir + 1 : 0;
  const sinif = [kod === gunKodu(BUGUN) ? "bugun" : "", d.getDay() % 6 === 0 || tatilMi(kod) ? "tatil" : "", ay !== null && d.getMonth() !== ay ? "baska-ay" : "", liste.length ? "" : "bos-gun"].join(" ");
  return `<div class="gun-hucre ${sinif}" data-gun="${kod}"><div class="gun-bas"><button type="button" class="gun-no" data-ekle="${kod}" aria-label="${uzunGun(kod)} gününe ekle"><b>${d.getDate()}</b><span class="gun-ay">${AYLAR[d.getMonth()]}</span><span class="gun-ad">${GUNLER[d.getDay()]}</span></button>${tatilMi(kod) ? `<small title="${tatilMi(kod)}">Resmî tatil</small>` : yarimTatilMi(kod) ? `<small title="${yarimTatilMi(kod)}, 13.00'ten sonra">Yarım gün</small>` : ""}<span class="ekle-ipucu" aria-hidden="true">${im("ekle", 16)}Ekle</span></div>
    ${liste.slice(0, fazla ? sinir - 1 : sinir).map(kayitDugmesi).join("")}${fazla ? `<button type="button" class="dugme bag kucuk" data-hepsi="${kod}">${fazla} kayıt daha</button>` : ""}</div>`;
}

EKRANLAR.takvim = {
  baslik: "Takvim",
  ciz(kok, secenek) {
    if (secenek.gorunum) takvimGorunumu = secenek.gorunum === "ay" ? "ay" : "hafta";
    const ay = takvimGorunumu === "ay", secili = /^\d{4}-\d\d-\d\d$/.test(secenek.gun || "") ? gunYap(secenek.gun) : BUGUN;
    const pazartesi = d => gunEkle(d, -((d.getDay() + 6) % 7));
    const ayBasi = new Date(secili.getFullYear(), secili.getMonth(), 1), aySonu = new Date(secili.getFullYear(), secili.getMonth() + 1, 0);
    const ilk = pazartesi(ay ? ayBasi : secili), adet = ay ? Math.ceil((Math.round((aySonu - ilk) / 864e5) + 1) / 7) * 7 : 21;
    const gunler = Array.from({ length: adet }, (_, i) => gunEkle(ilk, i)), son = gunler[adet - 1];
    const kayitlar = takvimKayitlari(), gorunen = kayitlar.filter(k => k.tarih >= gunKodu(gunler[0]) && k.tarih <= gunKodu(son));
    const kay = yon => gunKodu(ay ? new Date(secili.getFullYear(), secili.getMonth() + yon, 1) : gunEkle(secili, 21 * yon));
    const baslik = ay ? `${AYLAR[secili.getMonth()]} ${secili.getFullYear()}` : `${ilk.getDate()} ${AYLAR[ilk.getMonth()]} - ${son.getDate()} ${AYLAR[son.getMonth()]} ${son.getFullYear()}`;

    kok.innerHTML = `<div class="sayfa-ic takvim-ic">
      <div class="sayfa-bas"><h1>Takvim</h1><div class="takvim-gezin"><button class="dugme kare" data-gun-git="${kay(-1)}" aria-label="Önceki">${im("sol")}</button><strong aria-live="polite">${baslik}</strong><button class="dugme kare" data-gun-git="${kay(1)}" aria-label="Sonraki">${im("sag")}</button><button class="dugme ikincil kucuk" data-gun-git="${gunKodu(BUGUN)}">Bugün</button></div>
        <div class="ikili gorunumler" role="group" aria-label="Görünüm"><button data-gorunum="hafta" aria-pressed="${!ay}">Üç hafta</button><button data-gorunum="ay" aria-pressed="${ay}">Ay</button></div>
        <button class="dugme ana takvim-ekle" data-ekle="${gunKodu(secili < BUGUN ? BUGUN : secili)}">${im("ekle")}Ekle</button></div>
      <div class="takvim ${ay ? "ay" : "hafta"}"><div class="gun-adlari" aria-hidden="true">${[1, 2, 3, 4, 5, 6, 0].map(g => `<span>${GUNLER[g]}</span>`).join("")}</div>
        <div class="gunler">${gunler.map(d => gunHucresi(d, kayitlar, ay ? 3 : 6, ay ? secili.getMonth() : null)).join("")}</div></div>
      <p class="sayfa-dip">${gorunen.length ? "Bir kaydı başka güne sürükleyebilirsiniz. Eklemek için güne tıklayın." : "Bu günlerde kayıt yok. Eklemek için bir güne tıklayın."}</p></div>`;

    const ic = kok.firstElementChild;
    ic.onclick = e => {
      const bul = s => e.target.closest(s);
      const kayit = bul("[data-kayit]"), hepsi = bul("[data-hepsi]"), gezin = bul("[data-gun-git]"), gorunum = bul("[data-gorunum]"), ekle = bul("[data-ekle]") || bul(".gun-hucre");
      if (kayit) kayitPenceresi(kayitBul(kayit.dataset.kayit));
      else if (hepsi) gunPenceresi(hepsi.dataset.hepsi);
      else if (gezin) git("takvim", { gorunum: takvimGorunumu, gun: gezin.dataset.gunGit });
      else if (gorunum) git("takvim", { gorunum: gorunum.dataset.gorunum, gun: gunKodu(secili) });
      else if (ekle) eklePenceresi(ekle.dataset.ekle || ekle.dataset.gun);
    };
    let tasinan = null;
    const hedefSil = () => $$(".hedef", ic).forEach(h => h.classList.remove("hedef"));
    ic.ondragstart = e => { const b = e.target.closest?.("[data-kayit]"); if (b) { tasinan = kayitBul(b.dataset.kayit); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", b.dataset.kayit); } };
    ic.ondragover = e => { const h = tasinan && e.target.closest(".gun-hucre"); hedefSil(); if (h) { e.preventDefault(); h.classList.add("hedef"); } };
    ic.ondrop = e => { const h = tasinan && e.target.closest(".gun-hucre"); if (h) { e.preventDefault(); kayitBirak(tasinan, h.dataset.gun); } };
    ic.ondragend = () => { tasinan = null; hedefSil(); };
  }
};
