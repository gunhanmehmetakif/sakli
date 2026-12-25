// Real documents: taking them in, what Python says about the scan, and the calls that keep its copies right.
// A real document has gercek: true; durum: "taraniyor" | "bekliyor" | "onayli" | "hata". The made-up ones never go to Python.
const TARAMA = {};                  // id -> { basladi, yapilan, toplam } while the page is open
const GEC_OLAY = {};                // events that came before their record was made
const SILINEN = new Set();          // removed records: their late events are dropped
const ONAYDA = new Set();           // documents whose approval is on the way
let HAZIRLIK = "";                  // "yukleniyor" | "hazir" | "eksik" | "hata"

async function cagir(ad, ...degerler) {
  try { return await KOPRU[ad](...degerler); } catch { return null; }
}
const taranamaz = () => HAZIRLIK === "eksik" || HAZIRLIK === "hata";
const hazirlikYazisi = () => HAZIRLIK === "eksik" ? "Tarama modelleri bu bilgisayarda bulunamadı. Tarama yapılamaz, belge eklenmez. Saklı'yı yeniden kurun." : "Tarama başlatılamadı. Belge eklenmez. Saklı'yı kapatıp yeniden açın.";
const gercekVar = dosyaId => VERI.belgeler.some(b => b.gercek && b.dosyalar.includes(dosyaId));
const metinYok = b => !!b.gercek && (b.durum === "bekliyor" || b.durum === "onayli") && !b.metin.length;

// ---------- opening: the texts are kept apart from the record, a half scan starts again ----------
async function gercekBelgeleriAc() {
  silinecekResimleriSil();
  const gercek = VERI.belgeler.filter(b => b.gercek);
  for (const b of gercek) b.metin ||= [];
  if (!gercek.length) return;
  const metinler = await cagir("metinler");
  for (const b of gercek) {
    if (metinler?.[b.id]) b.metin = metinler[b.id];
    if (b.durum === "taraniyor") yenidenTara(b);
  }
}
async function hazirlikSor() {
  if (!KOPRU) return;
  const r = await cagir("hazirlik");
  if (r?.durum) belgeOlayi({ olay: "hazirlik", durum: r.durum });
}

// ---------- a document comes in ----------
// The window that takes a document: drop it here, choose it, or try the made-up one. belgeSec("karacelik") puts it into that file.
function belgeSec(dosyaId = "") {
  const d = dosyaBul(dosyaId), olmaz = taranamaz();
  const p = pencere({ baslik: "Belge ekle", govde: `${olmaz ? `<div class="serit hata" role="alert">${im("hata")}<div>${hazirlikYazisi()}</div></div>` : ""}<div class="bos belge-birak" id="belgeBirak"><strong>Belgeyi buraya bırakın</strong><p>PDF, Word, Excel, CSV ve TXT. Belge bu bilgisayarda taranır.</p><button type="button" class="dugme ana" id="bilgisayardan" ${olmaz ? "disabled" : ""}>${im("yukle")}Bilgisayardan seç</button></div><p class="pencere-not">${d ? `Belge ${kac(d.ad)} dosyasına eklenir.` : "Dosyasını kontrol ekranında seçersiniz."}</p>`,
    dugmeler: [{ yazi: "Vazgeç" }, { yazi: "Uydurma belgeyle dene", sinif: "ikincil", is: () => { setTimeout(() => belgeAl(dosyaId)); } }] });
  const yer = $("#belgeBirak", p);
  $("#bilgisayardan", p).onclick = () => { p.close(); bilgisayardanSec(dosyaId); };
  yer.ondragenter = yer.ondragover = e => { e.preventDefault(); yer.classList.add("uzerinde"); }; yer.ondragleave = e => { if (!yer.contains(e.relatedTarget)) yer.classList.remove("uzerinde"); };
  yer.ondrop = e => { p.close(); belgeBirak(e, dosyaId); };
  $("#bilgisayardan", p).focus();
}
// false, with the reason said, when no document can be taken now
function alinabilir(dosyaId) {
  if (!KOPRU) { haber("Belge eklemek yalnız uygulamada çalışır."); return false; }
  if (taranamaz()) { pencere({ baslik: "Belge eklenmedi", govde: `<p>${hazirlikYazisi()}</p>`, dugmeler: [{ yazi: "Kapat", sinif: "ana" }] }); return false; }
  if (dosyaBul(dosyaId)?.arsiv) { haber("Bu dosya arşivde. Belge eklemek için arşivden çıkarın."); return false; }
  return true;
}
async function bilgisayardanSec(dosyaId) {
  if (!alinabilir(dosyaId)) return;
  const r = await cagir("belge_sec");
  if (!r) return haber("Dosya seçme penceresi açılamadı.");
  yollariAl(r.yollar, dosyaId);
}
// Python learns the full paths from the same drop; the page only knows the names
async function belgeBirak(e, dosyaId = "") {
  e.preventDefault(); e.sakliAlindi = true;
  const adlar = [...e.dataTransfer?.files || []].map(f => f.name);
  if (!adlar.length || !alinabilir(dosyaId)) return;
  const r = await cagir("birakilanlar", adlar);
  if (!r) return yeriOkunamadi(dosyaId);
  await yollariAl(r.yollar, dosyaId);
  if (r.bulunamayan.length) yeriOkunamadi(dosyaId);
}
function yeriOkunamadi(dosyaId) {
  pencere({ baslik: "Belge eklenmedi", govde: "<p>Bu dosyanın yeri okunamadı, bilgisayardan seçin.</p>", dugmeler: [{ yazi: "Vazgeç" }, { yazi: "Bilgisayardan seç", sinif: "ana", is: () => { bilgisayardanSec(dosyaId); } }] });
}
async function yollariAl(yollar, dosyaId) {
  const yeni = [], sorunlar = [];
  for (const yol of yollar) {
    if (dosyaId && RESIM_UZANTI.test(yol)) { await resimAl(yol, dosyaId); continue; }    // a picture goes to the board
    const r = await cagir("belge_al", yol, false, dosyaId);
    if (r?.tamam) yeni.push(belgeKaydi(r, dosyaId)); else sorunlar.push([r, yol]);
  }
  if (yeni.length) {
    const sirada = VERI.belgeler.filter(b => b.gercek && b.durum !== "onayli").length;
    if (yeni.length > 1) haber(`${sirada} belge sırada. Her birini ayrı ayrı onaylayacaksınız.`);
    else if (simdiki === "kontrol") haber(`${yeni[0].ad} sıraya alındı.`);
    if (simdiki === "kontrol") ustCiz(); else git("kontrol", { belge: yeni[0].id });
  }
  for (const [r, yol] of sorunlar) alHatasi(r, yol, dosyaId);
}
function belgeKaydi(r, dosyaId) {
  const b = { id: r.id, ad: r.ad, bicim: r.bicim, boyut: r.boyut, sayfa: null, sayfalar: null, gun: gunKodu(BUGUN), durum: "taraniyor", dosyalar: dosyaId ? [dosyaId] : [], acik: [], metin: [], hazir: [], gercek: true };
  SILINEN.delete(b.id); TARAMA[b.id] = { basladi: Date.now() };
  VERI.belgeler.push(b); kaydet();
  const erken = GEC_OLAY[b.id] || []; delete GEC_OLAY[b.id];
  setTimeout(() => erken.forEach(belgeOlayi));
  return b;
}
// sinir comes as words: "400 sayfa", "50 MB"
const buyukYazisi = sinir => `Bu belge tek seferde taranamayacak kadar büyük.${sinir ? ` En çok ${sinir} açılıyor.` : ""} Belgeyi bölüp parçaları ayrı ayrı bırakın.`;
function alHatasi(r, yol, dosyaId) {
  if (r?.hata === "ayni") return ayniPenceresi(r.id, yol, dosyaId);
  if (r?.hata === "bulunamadi") return yeriOkunamadi(dosyaId);
  const uzanti = r?.uzanti ? "." + String(r.uzanti).replace(/^\./, "") : "Bu tür";
  const yazi = {
    tur: `${uzanti} dosyaları açılmıyor. PDF, Word, Excel, CSV veya TXT bırakın.`,
    eski_bicim: "Bu eski biçim açılmıyor. Word'de (.docx) veya Excel'de (.xlsx) yeniden kaydedip bırakın.",
    buyuk: buyukYazisi(r?.sinir),
    bos: "Belge boş, eklenmedi.",
    yer_yok: "Diskte yer kalmadığı için belge eklenmedi. Yer açıp yeniden bırakın."
  }[r?.hata] || "Belge eklenemedi. Yeniden deneyin.";
  pencere({ baslik: "Belge eklenmedi", govde: `<p>${kac(yazi)}</p>`, dugmeler: [{ yazi: "Kapat", sinif: "ana" }] });
}
function ayniPenceresi(id, yol, dosyaId) {
  const eski = belgeBul(id);
  pencere({ baslik: "Bu belge zaten var", govde: `<p>${eski ? kac(eski.ad) + " daha önce eklenmiş." : "Bu belge zaten var."}</p>`,
    dugmeler: [{ yazi: "Vazgeç" }, { yazi: "Ayrı belge olarak ekle", sinif: "ikincil", is: () => { ayriEkle(yol, dosyaId); } }, ...(eski ? [{ yazi: "Var olanı aç", sinif: "ana", is: () => varOlaniAc(eski) }] : [])] });
}
async function ayriEkle(yol, dosyaId) {
  const r = await cagir("belge_al", yol, true, dosyaId);
  if (!r?.tamam) return alHatasi(r, yol, dosyaId);
  const b = belgeKaydi(r, dosyaId);
  git("kontrol", { belge: b.id });
}
function varOlaniAc(b) {
  if (b.durum !== "onayli") return git("kontrol", { belge: b.id });
  if (b.dosyalar.length) return git("dosya", { id: b.dosyalar[0], belge: b.id });
  git("belgeler"); setTimeout(() => belgeIncele(b.id), 60);
}

// ---------- what Python says ----------
function belgeOlayi(o) {
  if (o.olay === "hazirlik") {
    HAZIRLIK = o.durum;
    if (simdiki === "ayarlar" && !$("dialog[open]")) ekranCiz();
    if (simdiki === "kontrol") EKRANLAR.kontrol.taramaCiz();
    return;
  }
  const b = belgeBul(o.id);
  if (!b) { if (!SILINEN.has(o.id)) (GEC_OLAY[o.id] ||= []).push(o); return; }
  if (b.durum !== "taraniyor") return;
  if (o.olay === "ilerleme") {
    Object.assign(TARAMA[o.id] ||= { basladi: Date.now() }, { yapilan: o.yapilan, toplam: o.toplam });
    if (simdiki === "kontrol") EKRANLAR.kontrol.taramaCiz();
  }
  if (o.olay === "bitti") taramaBitti(b, o);
  if (o.olay === "hata") taramaHatasi(b, o.hata, o.sinir);
}
const kontrolde = id => simdiki === "kontrol" && simdikiSecenek.belge === id;
// the screens that list documents are drawn again; nothing typed or open is lost
function listeleriYenile() {
  ustCiz();
  if ($("dialog[open]")) return;
  if (simdiki === "belgeler" || (simdiki === "giris" && !$("#kutu textarea, #kutu input")?.value)) ekranCiz();
}
function taramaBitti(b, o) {
  delete TARAMA[b.id];
  b.metin = o.metin;
  b.sayfalar = o.sayfalar?.some(s => s !== null) ? o.sayfalar : null;
  b.sayfa = o.sayfa; b.bosSayfalar = o.bosSayfalar || []; b.uyarilar = o.uyarilar || [];
  b.durum = "bekliyor";
  kelimeleriGizle(b);
  metinKaydet(b.id); kaydet();
  if (kontrolde(b.id)) { ustCiz(); return EKRANLAR.kontrol.tarandi(); }
  listeleriYenile();
  haber(`${b.ad} kontrolünüzü bekliyor.`, () => git("kontrol", { belge: b.id }), "Kontrol et", 20000);
}
function taramaHatasi(b, hata, sinir) {
  delete TARAMA[b.id];
  if (hata === "tarama") {
    b.durum = "hata"; kaydet();
    if (kontrolde(b.id)) return ekranCiz();
    listeleriYenile();
    return haber(`${b.ad} taranamadı.`, () => git("kontrol", { belge: b.id }), "Bak", 20000);
  }
  // Python has already removed its copy
  const dosyaId = b.dosyalar[0] || "", burada = kontrolde(b.id);
  belgeyiUnut(b.id); kaydet();
  if (burada) git("giris"); else listeleriYenile();
  if (hata === "yazi_yok") return pencere({ baslik: "Bu belgede okunabilir yazı yok", govde: `<p>${kac(b.ad)} büyük olasılıkla resim olarak taranmış. Saklı resimdeki yazıyı okuyamıyor, bu yüzden belge eklenmedi. Yazısı seçilebilen bir PDF ya da Word hâli varsa onu bırakın.</p>`, dugmeler: [{ yazi: "Kapat" }, { yazi: "Başka belge seç", sinif: "ana", is: () => { bilgisayardanSec(dosyaId); } }] });
  const yazi = hata === "buyuk" ? buyukYazisi(sinir) : hata === "sifreli" ? "Bu belge şifreli. Şifresini kaldırıp yeniden bırakın." : "Belge açılamadı. Bozuk veya şifreli olabilir.";
  pencere({ baslik: "Belge eklenmedi", govde: `<p>${kac(b.ad)}: ${yazi}</p>`, dugmeler: [{ yazi: "Kapat", sinif: "ana" }] });
}
async function yenidenTara(b) {
  b.durum = "taraniyor"; TARAMA[b.id] = { basladi: Date.now() };
  const r = await cagir("tarama_yeniden", b.id);
  if (!r?.tamam && b.durum === "taraniyor") taramaHatasi(b, "tarama");
}

// ---------- removing and keeping Python's copies right ----------
function belgeyiUnut(id) {
  SILINEN.add(id); delete TARAMA[id];
  VERI.dosyalar.forEach(d => belgeyiDosyadanTemizle(d, id));
  VERI.belgeler = VERI.belgeler.filter(x => x.id !== id);
}
// stops a running scan, removes the copies and the record; false leaves everything as it was
async function belgeyiSil(id) {
  const b = belgeBul(id); if (!b) return true;
  if (b.gercek) {
    if (b.durum === "taraniyor") await cagir("tarama_durdur", id);
    if (!(await cagir("belge_sil", id))?.tamam) { haber("Belge silinemedi. Yeniden deneyin."); return false; }
  }
  belgeyiUnut(id); kaydet();
  return true;
}
function etiketleriYaz(etiketleri) {
  for (const [dosyaId, e] of Object.entries(etiketleri || {})) { const d = dosyaBul(dosyaId); if (d) d.etiketler = { ...d.etiketler, ...e }; }
}
// what an approval brings: the labels of the files, and old documents in which Python hid a newly learnt value
// (it has already written their texts). Gives back the words to add to the notice.
function onayUygula(r) {
  etiketleriYaz(r.etiketler);
  let n = 0;
  for (const [id, metin] of Object.entries(r.degisen || {})) {
    const b = belgeBul(id); if (!b) continue;
    b.metin = metin; METIN_BEKLEYEN.delete(id); n++;
  }
  const bak = (r.bakilacak || []).map(belgeBul).filter(Boolean);
  if (bak.length) pencere({ baslik: "Eski belgede açık kalan bilgi var", govde: `<p>Yeni belgede gizlenen bir bilgi şu belgelerde açık kaldı ve kendiliğinden gizlenemedi. Belgeyi açıp “Gizlenenleri düzenle” ile kendiniz gizleyin.</p><ul>${bak.map(b => `<li>${kac(b.ad)}</li>`).join("")}</ul>`, dugmeler: [{ yazi: "Tamam", sinif: "ana" }] });
  return n ? ` ${n} eski belgede de gizlendi.` : "";
}
// puts an approved document into exactly these files; false, or { ek: words for the notice }
async function dosyalariYaz(b, liste) {
  if (!b.gercek) { b.dosyalar = liste; return { ek: "" }; }
  if (metinYok(b)) { haber("Bu belgenin metni okunamadı."); return false; }
  if (ONAYDA.has(b.id)) return false;
  ONAYDA.add(b.id);
  const r = await cagir("onayla", b.id, liste, b.metin, b.acik);
  ONAYDA.delete(b.id);
  if (!r?.tamam) { haber(r?.hata === "acik_kaldi" ? "Bir bilgi açık kaldı, işlem yapılmadı. Gizlenenleri düzenleyin." : "Belge kaydedilemedi. Yeniden deneyin."); return false; }
  b.dosyalar = liste;
  const ek = onayUygula(r); kaydet();
  return { ek };
}
