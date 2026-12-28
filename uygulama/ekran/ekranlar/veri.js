// The data of the screens. It is kept by the app through window.pywebview.api (oku, yaz, klasor_ac); without it (a browser test) it lives in memory.
//
// VERI.dosyalar      { id, ad, kisa, tur, no, arsiv, sonGiris: "2026-12-24T11:05" (last opened), notlar, ipler, yerler, sonOge, sohbetler, acikSohbet, kaldi }
//                    notlar: { id, tur, x, y, metin, ai, boy }   boy: 1 is the usual size, the text grows with it
// VERI.belgeler      { id, ad, bicim, sayfa, sayfalar, gun, durum, dosyalar: [dosya id], acik: [values left open], metin: [lines], hazir }
//                    sayfalar: the page of each line of metin, e.g. [1, 1, 4]; a missing list means the page is not known
//                    durum: "bekliyor" (not approved yet) | "onayli"
//                    a real one (belge.js) has gercek: true, may be "taraniyor" | "hata", and its metin is kept apart (metin_yaz)
// VERI.sureler       { id, dosya, is, tarih: "2026-12-28", saat, tur: "sure" | "durusma" | "is", kaynak, bitti }   kaynak: the document it came from
// VERI.hatirlatmalar { id, dosya or null, metin, zaman: "2026-12-24T17:12", neden, bitti }
// VERI.oneriler      { id, dosya, is, tarih, teblig, tebligKaynak, sureYazi, madde }   a last day found by the AI, waits for the lawyer
// VERI.kutuphane     { id, ad, alan, tarih or null, metin }
// VERI.ayarlar       { ad, kuruldu, alanlar, istekler, kelimeler, model, mim, bildirim, bagli, izinler: { web, not, tahta, hatirlatma, belge: "sor" | "oto" } }
// A record that came from the sample (ornek.js) has ornek: true; only those are removed by ornekKaldir().
//
// In a text {İsim|Murat Karaçelik} is a hidden value. Labels like İSİM_1 are counted for each file: etiketler(dosyaId).
// A real file keeps the labels Python gave in dosyalar[].etiketler. The document's own braces come as ｛ ｝.
const gunBasi = t => new Date(t.getFullYear(), t.getMonth(), t.getDate());
let BUGUN = gunBasi(new Date());      // the real today; saatiIzle() renews it after midnight
const DOSYA_TURLERI = { dava: "Dava", icra: "İcra", sozlesme: "Sözleşme", danisma: "Danışmanlık" };
const NOT_TURLERI = { kisi: "Kişi", olay: "Olay", delil: "Delil", sure: "Süre", soru: "Soru" };
const MODELLER = { opus: "Opus 5.6, en güçlü", sonnet: "Sonnet 5.6, dengeli", haiku: "Haiku 5.5, hızlı" };
// full days (law 2429); the religious ones are from the calendar of Diyanet and must be added for each new year
const TATILLER = {
  "2027-01-01": "Yılbaşı", "2027-03-09": "Ramazan Bayramı", "2027-03-10": "Ramazan Bayramı", "2027-03-11": "Ramazan Bayramı",
  "2027-04-23": "Ulusal Egemenlik ve Çocuk Bayramı", "2027-05-01": "Emek ve Dayanışma Günü", "2027-05-16": "Kurban Bayramı",
  "2027-05-17": "Kurban Bayramı", "2027-05-18": "Kurban Bayramı", "2027-05-19": "Kurban Bayramı, Gençlik ve Spor Bayramı",
  "2027-07-15": "Demokrasi ve Millî Birlik Günü", "2027-08-30": "Zafer Bayramı", "2027-10-29": "Cumhuriyet Bayramı",
  "2028-01-01": "Yılbaşı", "2028-02-26": "Ramazan Bayramı", "2028-02-27": "Ramazan Bayramı", "2028-02-28": "Ramazan Bayramı",
  "2028-04-23": "Ulusal Egemenlik ve Çocuk Bayramı", "2028-05-01": "Emek ve Dayanışma Günü", "2028-05-05": "Kurban Bayramı",
  "2028-05-06": "Kurban Bayramı", "2028-05-07": "Kurban Bayramı", "2028-05-08": "Kurban Bayramı", "2028-05-19": "Gençlik ve Spor Bayramı",
  "2028-07-15": "Demokrasi ve Millî Birlik Günü", "2028-08-30": "Zafer Bayramı", "2028-10-29": "Cumhuriyet Bayramı" };
// holiday after 13.00 only: the screen warns, it does not count them as a day off
const YARIM_TATILLER = { "2027-03-08": "Ramazan Bayramı arifesi", "2027-05-15": "Kurban Bayramı arifesi", "2027-10-28": "Cumhuriyet Bayramı arifesi",
  "2028-02-25": "Ramazan Bayramı arifesi", "2028-05-04": "Kurban Bayramı arifesi", "2028-10-28": "Cumhuriyet Bayramı arifesi" };
const ETIKETLER = { "İsim": "İSİM", "Kurum": "KURUM", "Yer": "YER", "Adres": "ADRES", "Kimlik numarası": "KİMLİK", "Telefon": "TELEFON", "E-posta": "EPOSTA", "Hesap numarası": "HESAP", "Plaka": "PLAKA", "Doğum tarihi": "DOĞUM", "Dava numarası": "DAVA", "Diğer": "BİLGİ" };

// ---------- an empty start ----------
const bosVeri = () => ({
  dosyalar: [], belgeler: [], sureler: [], hatirlatmalar: [], oneriler: [], kutuphane: [],
  ayarlar: { ad: "", kuruldu: false, alanlar: [], istekler: [], kelimeler: [], model: "opus", mim: "hareketli", bildirim: true, bagli: false,
    izinler: { web: "sor", not: "sor", tahta: "sor", hatirlatma: "sor", belge: "sor" } },
  sohbetPenceresi: null
});
let VERI = bosVeri();
const kayitGecerli = veri => !!veri && typeof veri === "object" && Array.isArray(veri.dosyalar) && Array.isArray(veri.belgeler);
function kayitliVeri(kayit) { const bos = bosVeri(); return { ...bos, ...kayit, ayarlar: { ...bos.ayarlar, ...kayit.ayarlar } }; }

// ---------- the sample: added next to the records that exist, taken away alone ----------
const ORNEK_LISTELER = ["dosyalar", "belgeler", "sureler", "hatirlatmalar"];
const ornekVarMi = () => ORNEK_LISTELER.some(ad => VERI[ad].some(k => k.ornek));
function ornekYukle() {
  const ornek = ornekVeri();
  for (const ad of ORNEK_LISTELER) for (const k of ornek[ad]) if (!VERI[ad].some(x => x.id === k.id)) VERI[ad].push({ ...k, ornek: true });
  kaydet();
}
// what hangs on a removed sample file goes with it, as when any file is deleted; the user's own files stay
function ornekKaldir() {
  const giden = new Set(VERI.dosyalar.filter(d => d.ornek).map(d => d.id));
  VERI.dosyalar = VERI.dosyalar.filter(d => !d.ornek);
  VERI.belgeler = VERI.belgeler.filter(b => !b.ornek);
  for (const b of VERI.belgeler) b.dosyalar = b.dosyalar.filter(id => !giden.has(id));
  for (const ad of ["sureler", "hatirlatmalar", "oneriler"]) VERI[ad] = VERI[ad].filter(x => !x.ornek && !giden.has(x.dosya));
  kaydet();
}

// ---------- the record: opened once, written one at a time ----------
let KOPRU = null, yazmaAcik = false, yaziliyor = false, yazilacak = false;
const kopruVar = () => (window.pywebview?.api?.oku ? window.pywebview.api : null);
// inside the app window the bridge can come late on a slow computer: we wait for it and never go on without a record
const uygulamadaMi = () => !!(window.pywebview || window.chrome?.webview);
function kopruBekle() {
  return new Promise(bitti => {
    const al = () => { if (kopruVar()) { clearTimeout(sayac); bitti(kopruVar()); } };
    const sayac = setTimeout(() => bitti(null), uygulamadaMi() ? 20000 : 1500);
    addEventListener("pywebviewready", al); al();
  });
}
async function klasorAc() {
  if (!KOPRU) return haber("Klasör yalnız uygulamada açılır.");
  let tamam = false;
  try { tamam = (await KOPRU.klasor_ac())?.tamam === true; } catch {}
  if (!tamam) haber("Klasör açılamadı.");
}
// called as before, at once and many times; one write runs at a time and only the newest state is written after it
function kaydet() { if (!KOPRU || !yazmaAcik) return; yazilacak = true; if (!yaziliyor) yazmayiSurdur(); }
// the texts of real documents that wait to be written; each is written as it is at that moment
const METIN_BEKLEYEN = new Set();
function metinKaydet(id) { if (!KOPRU || !yazmaAcik) return; METIN_BEKLEYEN.add(id); if (!yaziliyor) yazmayiSurdur(); }
// the law texts are kept apart too: what Python already has, by the law id
const KUTUPHANE_DISKTE = new Map();
const ayniMetin = (a, b) => !!a && a.length === b.length && a.every((s, i) => s === b[i]);
// the record goes without the texts of real documents, and without the law texts that Python has
const kayitKopyasi = () => ({ ...VERI,
  belgeler: VERI.belgeler.map(b => { if (!b.gercek) return b; const k = { ...b }; delete k.metin; return k; }),
  kutuphane: VERI.kutuphane.map(k => k.metin?.length && KUTUPHANE_DISKTE.get(k.id) === k.metin ? { ...k, metin: [] } : k) });
const kanunMetinleri = () => VERI.kutuphane.filter(k => k.metin?.length);
const kutuphaneBekliyor = () => !!KOPRU.kutuphane_yaz && (kanunMetinleri().some(k => KUTUPHANE_DISKTE.get(k.id) !== k.metin)
  || [...KUTUPHANE_DISKTE.keys()].some(id => !kanunMetinleri().some(k => k.id === id)));
// a text that was added or changed is written, the file of a removed one goes
async function kutuphaneYaz() {
  let tamam = true;
  const metinli = kanunMetinleri();
  for (const k of metinli) {
    const metin = k.metin;
    if (!ayniMetin(KUTUPHANE_DISKTE.get(k.id), metin) && !(await cagir("kutuphane_yaz", k.id, metin))?.tamam) { tamam = false; continue; }
    KUTUPHANE_DISKTE.set(k.id, metin);
  }
  for (const id of [...KUTUPHANE_DISKTE.keys()]) {
    if (metinli.some(k => k.id === id)) continue;
    if ((await cagir("kutuphane_sil", id))?.tamam) KUTUPHANE_DISKTE.delete(id); else tamam = false;
  }
  return tamam;
}
// read once at the opening; a record from before still holds its texts, they stay there until Python has them
async function kutuphaneAc() {
  if (!KOPRU.kutuphane_oku) return;
  const metinler = (await cagir("kutuphane_oku"))?.metinler || {};
  for (const k of VERI.kutuphane) {
    if (k.metin?.length) continue;
    k.metin = [];
    if (k.tarih && metinler[k.id]) KUTUPHANE_DISKTE.set(k.id, k.metin = metinler[k.id]);
  }
  if (VERI.kutuphane.some(k => k.metin.length && !KUTUPHANE_DISKTE.has(k.id))) kaydet();
}
async function metinleriYaz() {
  let tamam = true;
  for (const id of [...METIN_BEKLEYEN]) {
    METIN_BEKLEYEN.delete(id);
    const b = belgeBul(id); if (!b?.metin?.length) continue;
    let yazildi = false;
    try { yazildi = (await KOPRU.metin_yaz(id, b.metin))?.tamam === true; } catch {}
    if (!yazildi) { METIN_BEKLEYEN.add(id); tamam = false; }
  }
  return tamam;
}
async function yazmayiSurdur() {
  yaziliyor = true;
  let hata = 0;
  while (yazilacak || METIN_BEKLEYEN.size) {
    let tamam = METIN_BEKLEYEN.size ? await metinleriYaz() : true;    // the text first: a record must not promise a text that is not there
    if (yazilacak) {
      yazilacak = false;
      // before the record, which then leaves these texts out; with nothing to do the record goes at once
      const kanunlarYazildi = !kutuphaneBekliyor() || await kutuphaneYaz();
      let yazildi = false;
      try { yazildi = (await KOPRU.yaz(kayitKopyasi()))?.tamam === true; } catch {}
      if (!yazildi || !kanunlarYazildi) { tamam = false; yazilacak = true; }
    }
    if (tamam) { if (hata) haber("Kaydedildi."); hata = 0; continue; }
    if (!hata) haber("Son değişiklik kaydedilemedi. Yer açıp yeniden deneyin; Saklı da deneyecek.", null, "", 15000);
    hata++;
    await bekle(Math.min(3000 * hata, 30000));
  }
  yaziliyor = false;
}

async function kayitAc() {
  KOPRU = await kopruBekle();
  if (!KOPRU && uygulamadaMi()) { baslat(); return acilamadiPenceresi(); }
  if (!KOPRU) { yazmaAcik = true; return baslat(); }
  let cevap = null;
  try { cevap = await KOPRU.oku(); } catch {}
  const durum = cevap?.durum;
  if (durum === "yeni") { yazmaAcik = true; return baslat(); }
  if ((durum === "tamam" || durum === "yedekten") && kayitGecerli(cevap.veri)) {
    VERI = kayitliVeri(cevap.veri); yazmaAcik = true; await gercekBelgeleriAc(); await eskiTaslaklariAl(); await kutuphaneAc(); baslat();
    if (durum === "yedekten") yedektenPenceresi();
    return;
  }
  baslat(); okunamadiPenceresi();       // nothing is written until the lawyer says "Boş başla"
}
// these windows must not go away without a choice: Escape is refused, and when the browser closes one anyway it opens again
function kapanmaz(p, gerekli, yeniden) {
  p.addEventListener("cancel", e => e.preventDefault());
  p.addEventListener("close", () => { if (gerekli()) setTimeout(yeniden, 50); });
  return p;
}
function yedektenPenceresi() {
  pencere({ baslik: "Son kayıt okunamadı", govde: "<p>Bir önceki kayıt açıldı. Son değişikliklerinizin bir kısmı eksik olabilir, lütfen kontrol edin.</p>",
    dugmeler: [{ yazi: "Klasörü aç", is: () => { klasorAc(); return false; } }, { yazi: "Kontrol edeceğim", sinif: "ana" }] });
}
function okunamadiPenceresi() {
  const p = pencere({ baslik: "Kayıtlarınız okunamadı", govde: "<p>Kayıt dosyaları açılamadı. Saklı bu dosyalara dokunmadı. Başka bir program dosyayı kullanıyor olabilir, birazdan yeniden deneyin.</p><p>Klasörü açıp dosyaları kontrol edebilir, uygulamayı kapatıp yeniden deneyebilirsiniz. Boş başlarsanız yeni kayıt, bozuk kaydın yerine yazılabilir.</p>",
    dugmeler: [{ yazi: "Klasörü aç", is: () => { klasorAc(); return false; } }, { yazi: "Boş başla", sinif: "sil", is: () => {
      pencere({ baslik: "Boş başlansın mı?", govde: "<p>Eski kayıtlarınıza bir daha ulaşamayabilirsiniz. Önce klasörü açıp bir kopyasını almanız önerilir.</p>",
        dugmeler: [{ yazi: "Vazgeç" }, { yazi: "Boş başla", sinif: "sil dolu", is: () => { yazmaAcik = true; kaydet(); p.close(); ekranCiz(); } }] });
      return false;
    } }] });
  kapanmaz(p, () => !yazmaAcik, okunamadiPenceresi);
}
function acilamadiPenceresi() {
  kapanmaz(pencere({ baslik: "Kayıt açılamadı", govde: "<p>Kayıt bağlantısı kurulamadı. Hiçbir şey yazılmadı. Uygulamayı kapatıp yeniden açın.</p>", dugmeler: [] }), () => true, acilamadiPenceresi);
}

// ---------- reading the data ----------
const yeniId = () => "k" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const dosyaBul = id => VERI.dosyalar.find(d => d.id === id);
const belgeBul = id => VERI.belgeler.find(b => b.id === id);
const acikDosyalar = () => VERI.dosyalar.filter(d => !d.arsiv);
const dosyaBelgeleri = id => VERI.belgeler.filter(b => b.durum === "onayli" && b.dosyalar.includes(id));
const DEGER = /\{([^{}|]+)\|([^{}]+)\}/g;

// words from Ayarlar, "Her zaman gizlenecekler": found at the start of a word, whatever the case is
function kelimeleriGizle(belge) {
  const once = belge.metin.join("\n");
  for (const k of VERI.ayarlar.kelimeler) {
    const kalip = new RegExp("(?<![\\p{L}\\d])" + [...k].map(h => { const a = h.toLocaleLowerCase("tr"), b = h.toLocaleUpperCase("tr"); return "[" + (a + b).replace(/[\\\]^-]/g, "\\$&") + "]"; }).join(""), "gu");
    belge.metin = belge.metin.map(m => m.split(/(\{[^{}|]+\|[^{}]+\})/).map(p => p[0] === "{" ? p : p.replace(kalip, x => `{Diğer|${x}}`)).join(""));
  }
  return belge.metin.join("\n") !== once;
}

// a document's own braces arrive as ｛ ｝ so that they are never taken for a mark; on the screen they are braces again
const parantez = s => s.replace(/｛/g, "{").replace(/｝/g, "}");
// hidden values of one document: [{ tur, deger, gizli, yer }]; a long text is searched once
const BULGULAR = new WeakMap();
function bilgiler(belge) {
  let liste = BULGULAR.get(belge.metin);
  if (!liste) {
    const bulunan = new Map();
    for (const satir of belge.metin) for (const [, tur, deger] of satir.matchAll(DEGER)) {
      const b = bulunan.get(deger) || { tur, deger, yer: 0 };
      b.yer++;
      bulunan.set(deger, b);
    }
    liste = [...bulunan.values()];
    BULGULAR.set(belge.metin, liste);
  }
  const acik = new Set(belge.acik);
  return liste.map(b => ({ ...b, gizli: !acik.has(b.deger) }));
}
// labels of one file: { "Murat Karaçelik": "İSİM_1", ... }; the same value has the same label in all its documents.
// Real documents bring theirs from Python; the made-up ones are counted here, after the numbers already taken.
function etiketler(dosyaId, ekBelge) {
  const sonuc = { ...dosyaBul(dosyaId)?.etiketler }, sayac = {};
  for (const etiket of Object.values(sonuc)) { const m = etiket.match(/^(.+?)_(\d+)/); if (m) sayac[m[1]] = Math.max(sayac[m[1]] || 0, Number(m[2])); }
  const liste = VERI.belgeler.filter(b => b.dosyalar.includes(dosyaId) && b !== ekBelge);
  if (ekBelge) liste.push(ekBelge);
  for (const belge of liste) if (!belge.gercek) for (const b of bilgiler(belge)) {
    if (sonuc[b.deger]) continue;
    const ad = ETIKETLER[b.tur] || "BİLGİ";
    sayac[ad] = (sayac[ad] || 0) + 1;
    sonuc[b.deger] = ad + "_" + sayac[ad];
  }
  return sonuc;
}
// a value is sent openly when it was opened in every document of the file that has it
function acikDegerler(dosyaId) {
  const gizli = new Set(), acik = new Set();
  for (const belge of dosyaBelgeleri(dosyaId)) for (const b of bilgiler(belge)) (b.gizli ? gizli : acik).add(b.deger);
  return new Set([...acik].filter(d => !gizli.has(d)));
}

// ---------- dates ----------
const AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const GUNLER = ["Pazar", "Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi"];
const iki = n => String(n).padStart(2, "0");
const gunYap = tarih => { const [y, a, g] = tarih.slice(0, 10).split("-").map(Number); return new Date(y, a - 1, g); };
const gunKodu = d => `${d.getFullYear()}-${iki(d.getMonth() + 1)}-${iki(d.getDate())}`;
const gunEkle = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const tarihYaz = tarih => { const d = gunYap(tarih); return `${d.getDate()} ${AYLAR[d.getMonth()]} ${GUNLER[d.getDay()]}`; };       // 28 Aralık Pazartesi
const tamTarih = tarih => { const d = gunYap(tarih); return `${d.getDate()} ${AYLAR[d.getMonth()]} ${d.getFullYear()} ${GUNLER[d.getDay()]}`; };                 // 28 Aralık 2026 Pazartesi
const AY_GUN = tarih => { const d = gunYap(tarih); return `${d.getDate()} ${AYLAR[d.getMonth()]}`; };                                          // 28 Aralık
const simdiZaman = () => gunKodu(BUGUN) + "T" + new Date().toTimeString().slice(0, 5);                                                  // the sample's today, the clock's time
const sayiYaz = n => n <= 10 ? ["sıfır", "bir", "iki", "üç", "dört", "beş", "altı", "yedi", "sekiz", "dokuz", "on"][n] : String(n);     // numbers in a sentence
const sayfaSayisi = belge => belge.sayfa ? belge.sayfa + " sayfa" : "";                                        // nothing when not known
const sayfaYaz = (belge, satir) => belge.sayfalar?.[satir] ? "s. " + belge.sayfalar[satir] : "";                                       // "s. 4" or nothing
const sonYaz = zaman => { if (!zaman) return "—"; const k = kalanGun(zaman); return k === 0 ? "Bugün " + saatYaz(zaman) : k === -1 ? "Dün " + saatYaz(zaman) : AY_GUN(zaman); };   // Bugün 11.05, Dün 17.20, 22 Aralık
const sonSirala = (a, b) => (b.sonGiris || "").localeCompare(a.sonGiris || "");                                                          // last opened first
const saatYaz = zaman => zaman.includes("T") ? zaman.slice(11, 16).replace(":", ".") : zaman.replace(":", ".");                      // 17.12
const kalanGun = tarih => Math.round((gunYap(tarih) - BUGUN) / 864e5);
const zamanYaz = zaman => { const k = kalanGun(zaman); return (k === 0 ? "Bugün" : k === 1 ? "Yarın" : k === -1 ? "Dün" : tarihYaz(zaman)) + " " + saatYaz(zaman); };
const kalanYaz = tarih => { const k = kalanGun(tarih); return k === 0 ? "Bugün son gün" : k < 0 ? `${-k} gün geçti` : `${k} gün`; };
const acilMi = tarih => kalanGun(tarih) <= 5;     // red is allowed only here
const tatilMi = tarih => TATILLER[tarih.slice(0, 10)] || "";
const yarimTatilMi = tarih => YARIM_TATILLER[tarih.slice(0, 10)] || "";
const haftaSonuMu = tarih => gunYap(tarih).getDay() % 6 === 0;
// a reminder is moved back to a working day, but never before today
function isGunune(tarih) {
  let g = gunYap(tarih); while ((haftaSonuMu(gunKodu(g)) || tatilMi(gunKodu(g))) && g > BUGUN) g = gunEkle(g, -1);
  return gunKodu(g);
}

// ---------- checking what is typed ----------
const TARIH_SINIRI = 'min="2000-01-01" max="2099-12-31"';
const TARIH_YOK = "Bu tarih yok. Günü kontrol edin.";
const GECMIS_HATASI = "Bu zaman geçti. İleri bir zaman seçin.";
// what is wrong with "2027-02-30"; "" when nothing is
function tarihHatasi(tarih) {
  const yil = Number(tarih.split("-")[0]);
  if (yil < 2000 || yil > 2099) return "Yıl 2000 ile 2099 arasında olmalı.";
  return gunKodu(gunYap(tarih)) === tarih ? "" : TARIH_YOK;
}
// the same for a date box; a half typed or missing day gives no value, only badInput. An empty box is the caller's to ask for.
function gunHatasi(girdi) {
  if (girdi.validity.badInput) return TARIH_YOK;
  return girdi.value ? tarihHatasi(girdi.value) : "";
}
const zamanGectiMi = zaman => zaman <= simdiZaman();
// a reminder time n minutes from now; past midnight the day moves on too
function dakikaSonra(n) { const s = new Date(Date.now() + n * 60000); return gunKodu(s) + "T" + iki(s.getHours()) + ":" + iki(s.getMinutes()); }
// the hint under the date of a last day
function gunUyarisi(tarih) {
  const u = tatilMi(tarih) ? "resmî tatil" : haftaSonuMu(tarih) ? "hafta sonu" : yarimTatilMi(tarih) ? "öğleden sonra tatil" : "";
  return [kalanGun(tarih) < 0 ? "Bu tarih geçti." : "", u ? `${tarihYaz(tarih)} ${u}. Son tarihi kontrol edin.` : ""].filter(Boolean).join(" ");
}
// writes a warning under a field, "" takes it away
function alanUyarisi(girdi, metin) {
  const y = girdi.closest(".alan").querySelector(".yardim");
  girdi.removeAttribute("aria-invalid"); y.textContent = metin; y.classList.toggle("hata", !!metin);
}

// also for archived files: a last day does not disappear with the folder
const yaklasanSureler = dosyaId => VERI.sureler.filter(s => !s.bitti && (!dosyaId || s.dosya === dosyaId)).sort((a, b) => (a.tarih + a.saat).localeCompare(b.tarih + b.saat));
