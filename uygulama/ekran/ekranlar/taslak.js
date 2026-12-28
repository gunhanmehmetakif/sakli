// Drafts (docs/KOPRU-SOHBET.md, "Taslaklar"): a draft is a real document that Python keeps. This file takes over what
// Claude wrote, draws the card of the chat and the open draft, and lets the lawyer change it line by line.
const TASLAK_ISTEKLERI = ["taslak", "kopya", "taslak_duzelt"];
const TASLAK_HATALARI = {
  hazir_degil: "Tarama henüz hazır değil, taslak yazılamadı.", tarama: "Taslak taranamadı, yazılmadı.", acik_kaldi: "Bir bilgi açık kalacaktı, taslak yazılmadı.",
  yazilamadi: "Taslak kaydedilemedi.", uymuyor: "Değişiklikler taslaktaki satırlara uymadı, hiçbir şey değişmedi.", yarim: "Taslak yarıda kaldı. Yeniden isteyin."
};
const YENIDEN_DENENIR = ["hazir_degil", "tarama", "acik_kaldi", "yazilamadi"];      // Python keeps these requests
const DEGISMIS_YAZISI = "Taslak sonradan değişti. Belgeler sayfasından silebilir ya da önceki sürüme dönebilirsiniz.";
const TASLAK_FARKI = {};          // for each draft, while "Değişenleri göster" is on: the lines of taslak_farki
let DUZENLEME = null;             // the line being written: { id, satir, asil, yazi, yolda }
let TASLAK_YAZDIR = null;         // the draft Mim writes when it is opened
let BASILAN = null;               // where the pointer went down: a selection that ends outside is not a click outside

// a draft Python keeps; the made-up ones stay only on the screen
const gercekTaslak = b => b?.bicim === "taslak" && !!b.gercek && !!KOPRU?.taslak_yaz;
// draws the open file again
const taslakCiz = () => { if (simdiki === "dosya") dosyaEkrani(simdikiSecenek.id)?.kayitDegisti(); };
const taslakAcikMi = (dosya, id) => simdiki === "dosya" && simdikiSecenek.id === dosya.id && simdikiSecenek.belge === id;

// ---------- what Python wrote comes into the record ----------
function taslakKaydi(belge, dosyalar) {
  return { id: belge.id, ad: belge.ad, bicim: "taslak", gercek: true, durum: "onayli", kaynak: belge.kaynak || "", sayfa: 1, sayfalar: null, gun: belge.gun || gunKodu(BUGUN), dosyalar, acik: [], hazir: [], metin: [] };
}
// the new text, its labels and the older documents Python hid again; gives the words to add to a notice
function taslakUygula(id, sonuc) {
  delete TASLAK_FARKI[id];
  return degisiklikUygula(id, sonuc);
}
// beside what it was made from, tied with a string
function taslakYerlestir(dosya, id, bag) {
  const oge = "b:" + id;
  if (dosya.yerler[id]) return;
  const hedefler = [bag || []].flat().map(k => ogeKimligi(dosya, String(k))).filter(k => k && k !== oge);
  const [w, h] = ogeOlcusu(dosya, oge);
  dosya.yerler[id] = (hedefler[0] && yaninaYer(dosya, hedefler[0], w, h, oge)) || bosNokta(dosya, w, h, oge);
  for (const hedef of hedefler) if (!bagBul(dosya, oge, hedef)) dosya.ipler.push([oge, hedef]);
  dosya.sonOge = oge;
}
function taslakYapildi(dosya, x, sonuc) {
  const id = sonuc.belge.id;
  let b = belgeBul(id);
  if (!b) {
    b = taslakKaydi(sonuc.belge, [dosya.id]);
    SILINEN.delete(id);
    VERI.belgeler.push(b);
  } else b.ad = sonuc.belge.ad;
  if (sonuc.yeni) taslakYerlestir(dosya, id, x.bag?.length ? x.bag : sonuc.belge.kaynak);
  const ek = taslakUygula(id, sonuc);
  Object.assign(x, { durum: "yapildi", belge: id, yeni: !!sonuc.yeni, bos: sonuc.bos, uymayan: sonuc.uymayan, sira: siraAl() });
  delete x.sonuc;
  delete x.hata;
  kaydet();
  return ek;
}
// every draft of an answer is put in; gives the last one, the only one that is opened
function taslaklariKarsila(dosya, cevap) {
  let son = null, ek = "";
  for (const x of cevap.istekler) {
    if (!TASLAK_ISTEKLERI.includes(x.is) || x.durum !== "yapildi" || !x.sonuc) continue;
    ek = taslakYapildi(dosya, x, x.sonuc) || ek;
    son = x.belge;
  }
  if (ek) haber("Taslak yazıldı." + ek);
  return son;
}
const taslakHaberi = (dosya, id) => haber(`Taslak hazır: ${belgeBul(id).ad}.`, () => git("dosya", { id: dosya.id, belge: id }), "Aç");
// on the file screen the draft is opened on the right; a line that is being written is never left behind
function taslakGoster(dosya, id) {
  if (DUZENLEME) return taslakHaberi(dosya, id);
  TASLAK_YAZDIR = id;
  git("dosya", { id: dosya.id, belge: id });
}

// ---------- the card of the chat ----------
function taslakKarti(dosya, x) {
  const ad = kac(belgeBul(x.belge)?.ad || x.ad || "Taslak");
  if (x.durum === "geri") return istekSatiri(`Taslak geri alındı: ${ad}`);
  if (x.durum === "olmadi") {
    const dene = YENIDEN_DENENIR.includes(x.hata) && !dosya.arsiv ? istekDugme(x, "taslakDene", "Yeniden dene", "ikincil") : "";
    return istekSatiri(`${ad}: ${TASLAK_HATALARI[x.hata] || "Taslak yazılamadı."}`, dene);
  }
  if (x.durum !== "yapildi") return istekSatiri("Bir istek okunamadı.");
  if (!belgeBul(x.belge)) return istekSatiri(`Taslak silinmiş: ${ad}`);
  const notlar = [x.bos ? `${x.bos} yer boş bırakıldı` : "", x.uymayan ? `${x.uymayan} değişiklik yerine konamadı` : ""].filter(Boolean);
  const geri = dosya.arsiv ? "" : istekDugme(x, "taslakGeri", "Geri al", "bag");
  return `<section class="oneri-kart istek-kart taslak-kart" aria-label="Taslak: ${ad}"><strong>${x.yeni ? "Taslak tahtaya kondu" : "Taslak düzeltildi"}</strong><p>${ad}</p>${notlar.map(n => `<p class="fark-not">${n}</p>`).join("")}<div class="sira-dugme">${istekDugme(x, "taslakAc", "Aç", "ana")}${istekDugme(x, "taslakIndir", "Word indir", "ikincil")}${geri}</div></section>`;
}
Object.assign(ISTEK_ISLERI, {
  taslakAc: (dosya, { x }) => git("dosya", { id: dosya.id, belge: x.belge }),
  taslakIndir: (dosya, { x }) => wordPenceresi(belgeBul(x.belge), dosya.id),
  async taslakDene(dosya, { s, x }) {
    const hal = halAl(x.id);
    if (hal.bekliyor) return;
    hal.bekliyor = true;
    const r = await istekBildir(dosya, s, x, "onay");
    delete ISTEK_HAL[x.id];
    if (!r?.tamam) {
      x.hata = r?.hata || x.hata;
      kaydet();
      dosyaEkrani(dosya.id)?.kayitDegisti();
      return haber(TASLAK_HATALARI[x.hata] || "Taslak yazılamadı.");
    }
    taslakYapildi(dosya, x, r.sonuc);
    if (dosyaEkrani(dosya.id)) taslakGoster(dosya, x.belge);
    else taslakHaberi(dosya, x.belge);
  },
  async taslakGeri(dosya, { s, x }) {
    const hal = halAl(x.id);
    if (hal.bekliyor || x.durum !== "yapildi") return;
    hal.bekliyor = true;
    const r = await istekBildir(dosya, s, x, "ret");
    delete ISTEK_HAL[x.id];
    if (!r?.tamam) return haber(r?.hata === "degismis" ? DEGISMIS_YAZISI : "Geri alınamadı. Yeniden deneyin.", null, "", 12000);
    x.durum = "geri";
    if (r.silinen) {
      const acikti = taslakAcikMi(dosya, r.silinen);
      if (DUZENLEME?.id === r.silinen) DUZENLEME = null;
      belgeyiUnut(r.silinen);
      kaydet();
      if (acikti) return git("dosya", { id: dosya.id });
    } else taslakUygula(x.belge, r);
    kaydet();
    dosyaEkrani(dosya.id)?.kayitDegisti();
  }
});

// ---------- the open draft ----------
function taslakDugmeleri(b, arsiv) {
  const indir = wordTaslagi(b) ? `<button class="dugme ikincil kucuk" data-is="wordIndir">Word indir</button>` : "";
  const satir = dugmeler => `<div class="taslak-araclar">${dugmeler}</div>`;       // a row of their own
  if (arsiv) return satir(indir);
  const fark = !!TASLAK_FARKI[b.id];
  return satir(`<button class="dugme ikincil kucuk" data-is="taslakFark" aria-pressed="${fark}">${fark ? "Değişenleri gizle" : "Değişenleri göster"}</button><button class="dugme ikincil kucuk" data-is="taslakSurumler" aria-haspopup="menu" aria-expanded="false">Önceki sürümler</button>${indir}<button class="dugme kare kucuk" data-is="taslakAdi" aria-label="Taslağın adını değiştir" title="Adını değiştir">${im("duzenle", 18)}</button>`);
}
// **bold** and the places left empty; satir has already escaped the text
const taslakBicimi = (metin, satir) => satir(metin).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/\.{4,}/g, `<span class="bos-yer">$&</span>`);
function taslakSatiri(b, m, i, satir, arsiv) {
  if (DUZENLEME?.id === b.id && DUZENLEME.satir === i) return `<div class="taslak-yazilan"><textarea class="girdi taslak-kutu" aria-label="Satır ${i + 1}" title="Ctrl Enter kaydeder, Esc vazgeçer" rows="1" ${DUZENLEME.yolda ? "readonly" : ""}>${kac(DUZENLEME.yazi)}</textarea></div>`;
  const etiket = m.startsWith("# ") ? "h3" : "p";
  const yazilir = arsiv ? "" : `data-yaz-satir="${i}" tabindex="0" title="Düzenlemek için tıklayın"`;
  return `<${etiket} ${yazilir}>${taslakBicimi(etiket === "h3" ? m.slice(2) : m, satir)}</${etiket}>`;
}
function farkSatiri(y, satir) {
  const yazi = taslakBicimi(y.metin.replace(/^# /, ""), satir);
  if (y.tur === "ayni") return y.metin.startsWith("# ") ? `<h3>${yazi}</h3>` : `<p>${yazi}</p>`;
  const [sinif, isaret, ad] = y.tur === "giren" ? ["giren", "+", "Yeni"] : ["cikan", "−", "Eski"];
  return `<div class="fark"><div class="${sinif}"><b aria-label="${ad}">${isaret}</b><span>${yazi}</span></div></div>`;
}
function taslakKagidi(b, satir, arsiv) {
  const fark = !arsiv && TASLAK_FARKI[b.id];
  const satirlar = fark ? fark.map(y => farkSatiri(y, satir)) : b.metin.map((m, i) => taslakSatiri(b, m, i, satir, arsiv));
  const l = [];
  for (let i = 0; i < satirlar.length; i += 40) l.push(satirlar.slice(i, i + 40).join(""));
  return parcaKutulari(l);
}
// after the file screen drew a draft that just came: Mim writes its first lines
function taslakYazdir(mim, id) {
  if (TASLAK_YAZDIR !== id) return;
  TASLAK_YAZDIR = null;
  const satirlar = $$("#belgeKagit .parca > *").filter(e => e.textContent.trim()).slice(0, 6);
  if (satirlar.length) mim.yap("yaz", { hedefler: satirlar });
}

// ---------- the buttons above the paper (dosya.js calls them with the open draft) ----------
async function taslakSurumuneDon(b, surumId) {
  const r = await cagir("taslak_surume_don", b.id, surumId);
  if (!r?.tamam) return haber("Önceki sürüme dönülemedi. Yeniden deneyin.");
  DUZENLEME = null;
  const ek = r.ayni ? "" : taslakUygula(b.id, r);
  taslakCiz();
  haber("Önceki sürüme dönüldü." + ek);
}
const TASLAK_DUGMELERI = {
  async taslakFark(b) {
    if (TASLAK_FARKI[b.id]) delete TASLAK_FARKI[b.id];
    else {
      if (await taslakSakla() === null) return;
      const r = await cagir("taslak_farki", b.id);
      if (!r?.satirlar) return haber("Değişenler gösterilemedi.");
      TASLAK_FARKI[b.id] = r.satirlar;
    }
    taslakCiz();
    $("[data-is=taslakFark]")?.focus();
  },
  async taslakSurumler(b, dugme) {
    const r = await cagir("taslak_surumleri", b.id);
    if (!r?.surumler) return haber("Sürümler açılamadı.");
    if (!r.surumler.length) return haber("Önceki sürüm yok.");
    menuAc($("[data-is=taslakSurumler]") || dugme, r.surumler.map(s => ({ yazi: `${zamanYaz(s.zaman)}, ${s.kim === "ben" ? "sizin yazdığınız" : "yapay zekâ"}`, ikon: "gecmis", is: () => taslakSurumuneDon(b, s.id) })));
  },
  taslakAdi(b) {
    pencere({ baslik: "Taslağın adı", govde: alan("Ad", `<input class="girdi" name="ad" value="${kac(b.ad)}" autocomplete="off">`), dugmeler: [{ yazi: "Vazgeç" }, { yazi: "Kaydet", sinif: "ana", is: f => {
      const ad = f.ad.value.trim();
      if (!ad) return alanHatasi(f.ad, "Taslağa bir ad yazın.");
      cagir("taslak_adi", b.id, ad).then(r => {
        if (!r?.tamam) return haber("Ad kaydedilemedi. Yeniden deneyin.");
        b.ad = ad;
        kaydet();
        ekranCiz();
      });
    } }] });
  }
};

// ---------- writing a line ----------
// gives how many lines were added, or null when the text stays in the box
function taslakSakla() {
  const d = DUZENLEME;
  if (!d) return 0;
  d.yolda ||= taslakSatiriYaz(d).finally(() => { d.yolda = null; });
  return d.yolda;
}
async function taslakSatiriYaz(d) {
  const b = belgeBul(d.id);
  if (!b || d.yazi === duzYaz(d.asil)) {
    DUZENLEME = null;
    taslakCiz();
    return 0;
  }
  let i = b.metin[d.satir] === d.asil ? d.satir : b.metin.indexOf(d.asil);
  if (i < 0) {                     // Claude changed this line meanwhile: the next save is a knowing one
    d.asil = b.metin[d.satir] ?? "";
    haber("Bu satır bu arada değişti. Yeniden kaydederseniz yazdığınız onun yerine geçer.");
    return null;
  }
  const yeni = d.yazi.trim() ? isaretleriTasi(d.yazi, b.metin.join("\n")).split("\n") : [];
  const kutu = $(".taslak-kutu");
  if (kutu) kutu.readOnly = true;
  const r = await cagir("taslak_yaz", d.id, [...b.metin.slice(0, i), ...yeni, ...b.metin.slice(i + 1)]);
  if (!r?.tamam) {
    if (kutu) kutu.readOnly = false;
    haber(r?.hata === "acik_kaldi" ? "Bir bilgi açık kalacaktı, kaydedilmedi. Yazdığınız kutuda duruyor." : "Kaydedilemedi. Yazdığınız kutuda duruyor.");
    return null;
  }
  if (DUZENLEME === d) DUZENLEME = null;
  if (!r.ayni) {
    const ek = taslakUygula(d.id, r);
    if (ek) haber("Kaydedildi." + ek);
  }
  taslakCiz();
  return yeni.length - 1;
}
// the screen is left: what was changed is saved, an untouched box is only closed
function taslakKapat() {
  if (!DUZENLEME) return;
  if (DUZENLEME.yazi === duzYaz(DUZENLEME.asil)) DUZENLEME = null;
  else taslakSakla();
}
async function taslakSatirAc(id, i) {
  const d = DUZENLEME;
  if (d) {
    const fark = await taslakSakla();
    if (fark === null || DUZENLEME) return;
    if (d.id === id && i > d.satir) i += fark;
  }
  const asil = belgeBul(id)?.metin[i];
  if (asil === undefined) return;
  DUZENLEME = { id, satir: i, asil, yazi: duzYaz(asil) };
  taslakCiz();
  const kutu = $(".taslak-kutu");
  kutu?.focus({ preventScroll: true });
  kutu?.setSelectionRange(kutu.value.length, kutu.value.length);
}
const satiraDon = i => $(`#belgeKagit [data-yaz-satir="${i}"]`)?.focus({ preventScroll: true });
addEventListener("pointerdown", e => { BASILAN = e.target; }, true);
addEventListener("click", e => {
  const satir = e.target.closest?.("#belgeKagit [data-yaz-satir]");
  if (satir) {
    if (!e.target.closest("button") && !String(getSelection())) taslakSatirAc(simdikiSecenek.belge, Number(satir.dataset.yazSatir));
  } else if (DUZENLEME && $(".taslak-kutu") && !BASILAN?.closest?.(".taslak-kutu, dialog, .bildirim")) taslakSakla();
});
addEventListener("input", e => { if (DUZENLEME && e.target.matches?.(".taslak-kutu")) DUZENLEME.yazi = e.target.value; });
addEventListener("keydown", e => {
  if (e.key === "Enter" && e.target.matches?.("[data-yaz-satir]")) {
    e.preventDefault();
    return taslakSatirAc(simdikiSecenek.belge, Number(e.target.dataset.yazSatir));
  }
  if (!DUZENLEME || !e.target.matches?.(".taslak-kutu")) return;
  const i = DUZENLEME.satir;
  if (e.key === "Escape") {
    e.preventDefault();
    DUZENLEME = null;
    taslakCiz();
    satiraDon(i);
  } else if (e.key === "Tab" || (e.key === "Enter" && (e.ctrlKey || e.metaKey))) {
    e.preventDefault();
    Promise.resolve(taslakSakla()).then(fark => { if (fark !== null) satiraDon(i); });
  }
});

// ---------- drafts that were made on the screen before: each one becomes a document of Python, once ----------
// inside the files the old id is replaced wherever it stands: places, strings, the bookmark, the chat and its requests
function kimlikDegistir(deger, eski, yeni) {
  if (deger === eski) return yeni;
  if (deger === "b:" + eski) return "b:" + yeni;
  if (typeof deger === "string") return deger.split(`⟦b:${eski}⟧`).join(`⟦b:${yeni}⟧`);
  if (deger && typeof deger === "object") {
    for (const ad of Object.keys(deger)) deger[ad] = kimlikDegistir(deger[ad], eski, yeni);
    if (eski in deger) {
      deger[yeni] = deger[eski];
      delete deger[eski];
    }
  }
  return deger;
}
async function eskiTaslaklariAl() {
  if (!KOPRU?.taslak_al) return;
  for (const eski of VERI.belgeler.filter(b => b.bicim === "taslak" && !b.gercek && !b.ornek)) {
    const r = await cagir("taslak_al", eski.ad, eski.metin, eski.dosyalar[0] || "", eski.gun);
    if (!r?.tamam || !r.belge) continue;            // it stays as it was and is tried at the next opening
    const b = taslakKaydi(r.belge, eski.dosyalar.slice(0, 1));
    b.metin = r.metin;
    VERI.belgeler[VERI.belgeler.indexOf(eski)] = b;
    for (const dosya of VERI.dosyalar) kimlikDegistir(dosya, eski.id, b.id);
    onayUygula(r);
    if (eski.dosyalar.length > 1) await dosyalariYaz(b, eski.dosyalar);
    kaydet();
  }
}
