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
  topluAc();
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
  // two or more documents for a file are followed on one list (hazirla.js)
  if (dosyaId && yollar.filter(y => !RESIM_UZANTI.test(y)).length > 1) return topluEkle(dosyaId, yollar, false);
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
  pencere({ baslik: "Belge eklenmedi", govde: `<p>${kac(alYazisi(r))}</p>`, dugmeler: [{ yazi: "Kapat", sinif: "ana" }] });
}
function alYazisi(r) {
  const uzanti = r?.uzanti ? "." + String(r.uzanti).replace(/^\./, "") : "Bu tür";
  return {
    tur: `${uzanti} dosyaları açılmıyor. PDF, Word, Excel, CSV veya TXT bırakın.`,
    eski_bicim: "Bu eski biçim açılmıyor. Word'de (.docx) veya Excel'de (.xlsx) yeniden kaydedip bırakın.",
    buyuk: buyukYazisi(r?.sinir),
    bos: "Belge boş, eklenmedi.",
    yer_yok: "Diskte yer kalmadığı için belge eklenmedi. Yer açıp yeniden bırakın."
  }[r?.hata] || "Belge eklenemedi. Yeniden deneyin.";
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
    if (simdiki === "hazirla" && dosyaBul(simdikiSecenek.dosya)?.toplu) EKRANLAR.hazirla.yenile();
    return;
  }
  const b = belgeBul(o.id);
  if (!b) { if (!SILINEN.has(o.id)) (GEC_OLAY[o.id] ||= []).push(o); return; }
  if (b.durum !== "taraniyor") return;
  if (o.olay === "ilerleme") {
    Object.assign(TARAMA[o.id] ||= { basladi: Date.now() }, { yapilan: o.yapilan, toplam: o.toplam });
    if (simdiki === "kontrol") EKRANLAR.kontrol.taramaCiz();
    if (simdiki === "hazirla") EKRANLAR.hazirla.ilerleme(o.id);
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
  const d = topluDosyasi(b.id);
  if (d && simdiki === "hazirla" && simdikiSecenek.dosya === d.id) return topluYenile(d);
  if (d) return haber(`${b.ad} kontrolünüzü bekliyor.`, () => git("hazirla", { dosya: d.id }), "Göster", 20000);
  haber(`${b.ad} kontrolünüzü bekliyor.`, () => git("kontrol", { belge: b.id }), "Kontrol et", 20000);
}
function taramaHatasi(b, hata, sinir) {
  delete TARAMA[b.id];
  if (hata === "tarama") {
    b.durum = "hata"; kaydet();
    if (kontrolde(b.id)) return ekranCiz();
    listeleriYenile();
    const d = topluDosyasi(b.id);
    if (d && simdiki === "hazirla" && simdikiSecenek.dosya === d.id) return topluYenile(d);
    return haber(`${b.ad} taranamadı.`, () => git("kontrol", { belge: b.id }), "Bak", 20000);
  }
  // Python has already removed its copy
  const yazi = hata === "buyuk" ? buyukYazisi(sinir) : hata === "sifreli" ? "Bu belge şifreli. Şifresini kaldırıp yeniden bırakın." : "Belge açılamadı. Bozuk veya şifreli olabilir.";
  const d = topluDosyasi(b.id);
  if (d) {                    // on a list the reason stands on its row, no window
    const izlenen = kontrolde(b.id);
    topluHataYaz(d, b, hata === "yazi_yok" ? "Bu belgede okunabilir yazı yok, eklenmedi. Yazısı seçilebilen bir hâlini bırakın." : yazi);
    belgeyiUnut(b.id); kaydet();
    if (izlenen) return git("hazirla", { dosya: d.id });
    listeleriYenile();
    if (simdiki === "hazirla" && simdikiSecenek.dosya === d.id) return topluYenile(d);
    return haber(`${b.ad} eklenemedi.`, () => git("hazirla", { dosya: d.id }), "Göster", 20000);
  }
  const dosyaId = b.dosyalar[0] || "", burada = kontrolde(b.id);
  belgeyiUnut(b.id); kaydet();
  if (burada) git("giris"); else listeleriYenile();
  if (hata === "yazi_yok") return pencere({ baslik: "Bu belgede okunabilir yazı yok", govde: `<p>${kac(b.ad)} büyük olasılıkla resim olarak taranmış. Saklı resimdeki yazıyı okuyamıyor, bu yüzden belge eklenmedi. Yazısı seçilebilen bir PDF ya da Word hâli varsa onu bırakın.</p>`, dugmeler: [{ yazi: "Kapat" }, { yazi: "Başka belge seç", sinif: "ana", is: () => { bilgisayardanSec(dosyaId); } }] });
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

// ---------- finding words in the open document (file screen and check screen) ----------
// The paper is not changed: the matches are painted with the CSS Custom Highlight API.
const ARAMA = { acik: false, yazi: "", sira: 0, yerler: [], bekle: 0 };
const ARAMA_BEKLEME = 150;          // ms after the last key
const aramaKagidi = () => $("#kAra")?.hidden ? null : $("#belgeKagit, #kKagit");       // hidden while a scan runs
const aramaDugmesi = (ek = "") => `<button type="button" class="dugme kare" data-ara="ac" ${ek} aria-label="Belgede ara" title="Belgede ara (Ctrl F)">${im("ara")}</button>`;
// I, ı, İ and i are one letter for a search; the length of the text stays the same
const aramaSade = s => s.replace(/[İI]/g, "i").toLowerCase().replace(/ı/g, "i");

// the text of one line with its text nodes; of a waiting change only the line as it is now
function satirMetni(satir) {
  const kok = satir.matches(".fark-yeri") ? $(".cikan span", satir) : satir;
  const gez = document.createTreeWalker(kok, NodeFilter.SHOW_TEXT), dugumler = [], baslar = [];
  let metin = "";
  while (gez.nextNode()) { dugumler.push(gez.currentNode); baslar.push(metin.length); metin += gez.currentNode.data; }
  return { dugumler, baslar, metin };
}
// a match may run over several text nodes (a label in the middle of the words)
function aramaBul(kagit, yazi) {
  const l = [], aranan = aramaSade(yazi);
  for (const satir of $$(".parca > *", kagit)) {
    const s = satirMetni(satir), metin = aramaSade(s.metin);
    let ilk = 0;
    for (let i = metin.indexOf(aranan); i >= 0; i = metin.indexOf(aranan, i + aranan.length)) {
      while (ilk + 1 < s.dugumler.length && s.baslar[ilk + 1] <= i) ilk++;
      let son = ilk;
      while (son + 1 < s.dugumler.length && s.baslar[son + 1] < i + aranan.length) son++;
      l.push(new StaticRange({ startContainer: s.dugumler[ilk], startOffset: i - s.baslar[ilk], endContainer: s.dugumler[son], endOffset: i + aranan.length - s.baslar[son] }));
    }
  }
  return l;
}
function aramaTemizle() {
  CSS.highlights.delete("belge-ara");
  CSS.highlights.delete("belge-ara-etkin");
}
// the screen follows the active match; a far piece gets its real height only when it is drawn
function aramaKaydir(yer) {
  const aralik = new Range(), e = yer.startContainer.parentElement;
  aralik.setStart(yer.startContainer, yer.startOffset); aralik.setEnd(yer.endContainer, yer.endOffset);
  const kaydir = () => {
    if (!e.isConnected) return;
    e.scrollIntoView({ block: "center" });
    const masa = e.closest(".belge-goster, .masa"), alan = getComputedStyle(masa).overflowY === "visible" ? $("#ekran") : masa;
    alan.scrollTop += aralik.getBoundingClientRect().top - alan.getBoundingClientRect().top - alan.clientHeight / 2;
  };
  kaydir(); requestAnimationFrame(kaydir);
}
// the count and the active match
function aramaEtkin(goster) {
  const n = ARAMA.yerler.length, yer = ARAMA.yerler[ARAMA.sira];
  $(".belge-ara [role=status]").textContent = !ARAMA.yazi.trim() ? "" : n ? `${ARAMA.sira + 1} / ${n}` : "Bulunamadı";
  for (const b of $$(".belge-ara [data-ara=geri], .belge-ara [data-ara=ileri]")) b.disabled = !n;
  if (!yer) return CSS.highlights.delete("belge-ara-etkin");
  const etkin = new Highlight(yer);
  etkin.priority = 1;
  CSS.highlights.set("belge-ara-etkin", etkin);
  if (goster) aramaKaydir(yer);
}
function aramaYap(goster) {
  clearTimeout(ARAMA.bekle); ARAMA.bekle = 0;
  const kagit = aramaKagidi();
  if (!ARAMA.acik || !kagit || !$(".belge-ara")) return;
  aramaTemizle();
  ARAMA.yerler = ARAMA.yazi.trim() ? aramaBul(kagit, ARAMA.yazi) : [];
  ARAMA.sira = Math.max(0, Math.min(ARAMA.sira, ARAMA.yerler.length - 1));
  const hepsi = new Highlight();
  for (const yer of ARAMA.yerler) hepsi.add(yer);
  CSS.highlights.set("belge-ara", hepsi);
  aramaEtkin(goster);
}
function aramaGit(yon) {
  if (ARAMA.bekle) return aramaYap(true);           // Enter right after typing shows the first one
  const n = ARAMA.yerler.length;
  if (!n) return;
  ARAMA.sira = (ARAMA.sira + yon + n) % n;
  aramaEtkin(true);
}
// puts the box back after the document is drawn again, and searches the new text
function aramaKur() {
  const kagit = aramaKagidi();
  if (!ARAMA.acik || !kagit) return;
  if (!$(".belge-ara")) {
    const kare = (is, ikonAdi, yazi) => `<button type="button" class="dugme kare kucuk" data-ara="${is}" aria-label="${yazi}" title="${yazi}">${im(ikonAdi, 18)}</button>`;
    $(".belge-bas", kagit.parentElement).insertAdjacentHTML("afterend", `<div class="belge-ara" role="search"><input class="girdi" type="text" placeholder="Belgede ara" aria-label="Belgede ara" autocomplete="off" value="${kac(ARAMA.yazi)}"><span role="status"></span>${kare("geri", "yukari", "Önceki")}${kare("ileri", "asagi", "Sonraki")}${kare("kapat", "kapat", "Aramayı kapat")}</div>`);
  }
  aramaYap(false);
}
function aramaAc() {
  if (!aramaKagidi()) return;
  if (!aramaKagidi().offsetWidth) $("[data-dar=belge]")?.click();        // narrow window, the talk is in front
  const yeni = !ARAMA.acik;
  ARAMA.acik = true;
  aramaKur();
  const kutu = $(".belge-ara input");
  kutu.focus(); kutu.select();
  if (yeni) aramaYap(true);
}
function aramaSil() {
  clearTimeout(ARAMA.bekle);
  Object.assign(ARAMA, { acik: false, yazi: "", sira: 0, yerler: [], bekle: 0 });
  $(".belge-ara")?.remove();
  aramaTemizle();
}
function aramaKapat() {
  aramaSil();
  $("[data-ara=ac]")?.focus();
}
addEventListener("hashchange", aramaSil);           // another screen or document; a redraw keeps the search
addEventListener("click", e => {
  const is = e.target.closest?.("[data-ara]")?.dataset.ara;
  if (is === "ac") aramaAc();
  if (is === "geri") aramaGit(-1);
  if (is === "ileri") aramaGit(1);
  if (is === "kapat") aramaKapat();
});
addEventListener("input", e => {
  if (!e.target.closest?.(".belge-ara")) return;
  ARAMA.yazi = e.target.value; ARAMA.sira = 0;
  clearTimeout(ARAMA.bekle); ARAMA.bekle = setTimeout(() => aramaYap(true), ARAMA_BEKLEME);
});
addEventListener("keydown", e => {
  if (e.ctrlKey && !e.altKey && e.key.toLowerCase() === "f") {
    if (!aramaKagidi() || $("dialog[open]")) return;
    e.preventDefault();
    return aramaAc();
  }
  if (!ARAMA.acik || $("dialog[open], .menu.acilan")) return;
  if (e.key === "Enter" && e.target.matches?.(".belge-ara input")) { e.preventDefault(); aramaGit(e.shiftKey ? -1 : 1); }
  const belgede = e.target === document.body || e.target.closest?.(".belge-ara, #belgeGoster, #kontrolMasa");
  if (e.key === "Escape" && belgede && !e.defaultPrevented) { e.preventDefault(); aramaKapat(); }
});
