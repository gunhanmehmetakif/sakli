// Many documents at once: the new file window takes them, one list follows their scan and approval,
// then the file opens and, if wanted, Mim gets the ready message (sent by dosya.js).
// The record of a file keeps: toplu (ids of the listed documents), topluHata (those that could not be taken),
// hazirla (Mim is to prepare the board; removed when the message has left).
const HAZIR_MESAJ = "Bu dosyanın belgelerinin tamamını oku ve tahtayı hazırla. Önce belgeler arasındaki çelişkileri bul, her birini kısa bir soru notu yap. Sonra yalnız kilit kişileri, olayları, delilleri ve varsa süreleri ekle. Tahta okunur kalsın: toplam en çok 20 not, her not en çok iki cümle ve en ilgili tek belgeye bağlı. Sonunda dosyayı beş cümleyle özetle ve önce neye bakmam gerektiğini söyle.";
const MIM_KUTUSU = "Belgeleri Mim okusun ve tahtayı hazırlasın";
const TOPLU_YOL = {};               // row id -> full path, while the page is open, for "Yeniden dene"
const TOPLU_NEDEN = {};             // document id -> why its approval failed
const TOPLU_ONAY = new Set();       // files whose documents are being approved one after the other

const topluBelgeler = d => (d.toplu || []).map(belgeBul).filter(b => b && b.dosyalar.includes(d.id));
const bekleyenBelgeVar = dosyaId => VERI.belgeler.some(b => b.gercek && b.durum !== "onayli" && b.dosyalar.includes(dosyaId));
const yolAdi = yol => yol.split(/[\\/]/).pop();
// the file whose list this document is on; a removed document is still found
function topluDosyasi(belgeId) {
  const d = VERI.dosyalar.find(x => x.toplu?.includes(belgeId)), b = belgeBul(belgeId);
  return d && (!b || b.dosyalar.includes(d.id)) ? d : null;
}
// back to the list from the check screen; false when the document is on no list
function topluyaDon(belgeId) {
  const d = topluDosyasi(belgeId);
  if (d) git("hazirla", { dosya: d.id });
  return !!d;
}
function topluYenile(d) {
  if (simdiki === "hazirla" && simdikiSecenek.dosya === d.id) EKRANLAR.hazirla.yenile();
}
// at the opening: a list with documents still to approve comes back (called by belge.js)
function topluAc() {
  const d = VERI.dosyalar.find(x => topluBelgeler(x).some(b => b.durum !== "onayli"));
  if (d && !location.hash) history.replaceState(null, "", "#hazirla?dosya=" + d.id);
}

// ---------- the new file window ----------
// The callers that want the new file for their own work (acilinca) get the window without documents.
function yeniDosyaPenceresi(acilinca) {
  const belgeli = !acilinca && !!KOPRU?.belge_al, olmaz = belgeli && taranamaz();
  const yollar = [];
  const secim = olmaz ? `<div class="serit hata" role="alert"><div>${hazirlikYazisi()}</div></div>`
    : `<div class="hz-birak"><button type="button" class="dugme ikincil" id="hzSec">${im("yukle")}Belge seç</button><span>ya da buraya bırakın</span></div>
      <ul class="hz-secilen" id="hzSecilen" aria-label="Seçilen belgeler"></ul><span class="yardim" id="hzYardim" role="status"></span>
      <label class="isaret" id="hzMimAlani" hidden><input type="checkbox" name="mim" checked>${MIM_KUTUSU}</label>`;
  const p = pencere({ baslik: "Yeni dosya",
    govde: alan("Dosyanın adı", `<input class="girdi" name="ad" maxlength="120" placeholder="Örnek: Karaçelik, işçilik alacağı" autocomplete="off">`) + alan("Tür", `<select class="girdi" name="tur">${Object.entries(DOSYA_TURLERI).map(([k, a]) => `<option value="${k}">${a}</option>`).join("")}</select>`) +
      (belgeli ? `<div class="hz-belgeler" role="group" aria-label="Belgeler"><strong>Belgeler</strong>${secim}</div>` : ""),
    dugmeler: [{ yazi: "Vazgeç" }, { yazi: "Dosyayı aç", sinif: "ana", is: f => {
      const ad = f.ad.value.trim(); if (!ad) return alanHatasi(f.ad, "Dosyaya bir ad yazın.");
      const d = dosyaEkle(ad, f.tur.value), mim = !!f.mim?.checked; kaydet();
      if (yollar.length) setTimeout(() => topluEkle(d.id, yollar, mim));
      else setTimeout(() => acilinca ? acilinca(d) : git("dosya", { id: d.id }));
    } }] });
  if (!belgeli || olmaz) return;

  const ciz = () => {
    $("#hzSecilen", p).innerHTML = yollar.map((y, i) => `<li>${bicimIm(yolBicimi(y), 24)}<span>${kac(yolAdi(y))}</span><button type="button" class="dugme kare kucuk" data-cikar="${i}" aria-label="${kac(yolAdi(y))}: çıkar" title="Çıkar">${im("kapat", 16)}</button></li>`).join("");
    $("#hzMimAlani", p).hidden = !yollar.some(y => !RESIM_UZANTI.test(y));
  };
  const ekle = yeni => {
    for (const y of yeni) if (!yollar.includes(y)) yollar.push(y);
    ciz();
  };
  $("#hzSec", p).onclick = async () => {
    const r = await cagir("belge_sec");
    if (!r) return haber("Dosya seçme penceresi açılamadı.");
    $("#hzYardim", p).textContent = "";
    ekle(r.yollar);
  };
  $("#hzSecilen", p).onclick = e => {
    const b = e.target.closest("[data-cikar]"); if (!b) return;
    yollar.splice(Number(b.dataset.cikar), 1);
    ciz();
    $("#hzSec", p).focus();
  };
  const birak = $(".hz-birak", p);
  p.ondragenter = p.ondragover = e => { e.preventDefault(); birak.classList.add("uzerinde"); };
  p.ondragleave = e => { if (!p.contains(e.relatedTarget)) birak.classList.remove("uzerinde"); };
  p.ondrop = async e => {
    e.preventDefault(); e.sakliAlindi = true;
    birak.classList.remove("uzerinde");
    const adlar = [...e.dataTransfer?.files || []].map(f => f.name);
    if (!adlar.length) return;
    const r = await cagir("birakilanlar", adlar);
    $("#hzYardim", p).textContent = !r || r.bulunamayan.length ? "Bırakılan bir dosyanın yeri okunamadı, “Belge seç” ile ekleyin." : "";
    if (r) ekle(r.yollar);
  };
}
const yolBicimi = yol => ({ pdf: "pdf", docx: "doc", xlsx: "xls", csv: "csv", txt: "txt" }[yol.split(".").pop().toLowerCase()] || "belge");

// ---------- taking many documents into a file ----------
async function topluEkle(dosyaId, yollar, mim) {
  const d = dosyaBul(dosyaId);
  d.toplu = (d.toplu || []).filter(id => belgeBul(id) && belgeBul(id).durum !== "onayli");
  if (mim) d.hazirla = true;
  kaydet();
  git("hazirla", { dosya: d.id });
  for (const yol of yollar) {
    if (!VERI.dosyalar.includes(d)) return;
    if (RESIM_UZANTI.test(yol)) await resimAl(yol, d.id);       // a picture goes to the board
    else await topluBelgeAl(d, yol, false);
  }
}
// a document that cannot be taken stays on the list with its reason
async function topluBelgeAl(d, yol, zorla) {
  const r = await cagir("belge_al", yol, zorla, d.id);
  let id;
  if (r?.tamam) {
    id = belgeKaydi(r, d.id).id;
    (d.toplu ||= []).push(id);
  } else {
    id = yeniId();
    const yazi = r?.hata === "ayni" ? `Bu belge zaten var${belgeBul(r.id) ? ": " + belgeBul(r.id).ad : ""}.` : r?.hata === "bulunamadi" ? "Bu dosyanın yeri okunamadı." : alYazisi(r);
    (d.topluHata ||= []).push({ id, ad: yolAdi(yol), yazi, ayni: r?.hata === "ayni" });
  }
  TOPLU_YOL[id] = yol;
  kaydet();
  topluYenile(d);
}
// Python has removed the copy of this document; its row stays
function topluHataYaz(d, b, yazi) {
  d.toplu = d.toplu.filter(id => id !== b.id);
  (d.topluHata ||= []).push({ id: b.id, ad: b.ad, yazi });
}

// ---------- approving and finishing ----------
async function hepsiniOnayla(d) {
  if (TOPLU_ONAY.has(d.id)) return;
  TOPLU_ONAY.add(d.id);
  let ek = "";
  for (const b of topluBelgeler(d)) {
    if (b.durum !== "bekliyor" || metinYok(b) || ONAYDA.has(b.id)) continue;
    delete TOPLU_NEDEN[b.id];
    ONAYDA.add(b.id);
    topluYenile(d);
    const r = await cagir("onayla", b.id, [...b.dosyalar], b.metin, b.acik);
    ONAYDA.delete(b.id);
    if (!belgeBul(b.id)) continue;
    if (r?.tamam) {
      b.durum = "onayli";
      d.kaldi = { belge: b.id, yer: b.sayfa ? "1. sayfa" : "belgenin başı" };
      ek = onayUygula(r) || ek;
      kaydet();
    } else TOPLU_NEDEN[b.id] = r?.hata === "acik_kaldi" ? `Onaylanmadı, bir bilgi açık kaldı: ${parantez(String(r.deger))}. “Bak” ile gizleyin.` : "Kaydedilemedi, onaylanmadı. Yeniden deneyin.";
  }
  TOPLU_ONAY.delete(d.id);
  if (!VERI.dosyalar.includes(d) || !d.toplu) return;
  ustCiz();
  const kalan = topluBelgeler(d).filter(b => b.durum !== "onayli").length + (d.topluHata?.length || 0);
  const burada = simdiki === "hazirla" && simdikiSecenek.dosya === d.id;
  if (!burada) return haber(kalan ? "Bazı belgeler onaylanmadı." : "Belgeler onaylandı.", () => git("hazirla", { dosya: d.id }), "Göster");
  if (!kalan) return topluBitir(d, ek);
  topluYenile(d);
  if (ek) haber(ek.trim());
}
function topluBitir(d, ek = "") {
  const sayi = topluBelgeler(d).filter(b => b.durum === "onayli").length;
  delete d.toplu;
  delete d.topluHata;
  if (!dosyaBelgeleri(d.id).length) delete d.hazirla;
  kaydet();
  git("dosya", { id: d.id, ...(d.hazirla ? { hazirla: "1" } : {}) });
  if (sayi) haber(`${sayi} belge dosyaya eklendi.${ek}`);
}
async function topluCikar(d, id) {
  if (belgeBul(id) && !(await belgeyiSil(id))) return;
  d.toplu = (d.toplu || []).filter(x => x !== id);
  d.topluHata = (d.topluHata || []).filter(x => x.id !== id);
  delete TOPLU_YOL[id];
  delete TOPLU_NEDEN[id];
  kaydet();
  ustCiz();
  topluYenile(d);
}
async function topluYeniden(d, id) {
  const b = belgeBul(id);
  if (b) {
    yenidenTara(b);
    kaydet();
    return topluYenile(d);
  }
  const hata = d.topluHata.find(x => x.id === id);
  d.topluHata = d.topluHata.filter(x => x !== hata);
  await topluBelgeAl(d, TOPLU_YOL[id], !!hata.ayni);
}

// ---------- the list ----------
{
  let d, kok;
  const oran = b => { const t = TARAMA[b.id]; return t?.toplam ? Math.round(100 * t.yapilan / t.toplam) : null; };
  const taramaYazisi = b => oran(b) === null ? "Tarama bekliyor." : `Taranıyor, %${oran(b)}`;
  const dugme = (is, id, ad, yazi) => `<button class="dugme ikincil kucuk" data-is="${is}" data-id="${kac(id)}" aria-label="${kac(ad)}: ${yazi}" ${TOPLU_ONAY.has(d.id) ? "disabled" : ""}>${yazi}</button>`;
  const satir = (id, bicim, ad, ic, dugmeler) => `<li class="hz-satir" data-satir="${kac(id)}">${bicimIm(bicim, 34)}<div class="hz-ic"><strong>${kac(ad)}</strong>${ic}</div><div class="sira-dugme">${dugmeler}</div></li>`;

  function belgeSatiri(b) {
    const bak = dugme("bak", b.id, b.ad, "Bak"), cikar = dugme("cikar", b.id, b.ad, "Çıkar");
    if (b.durum === "onayli") return satir(b.id, b.bicim, b.ad, `<small class="hz-tamam">${im("tamam", 16)}Onaylandı</small>`, "");
    if (b.durum === "hata") return satir(b.id, b.bicim, b.ad, `<small class="hz-sorun">Tarama yapılamadı, belge eklenmedi.</small>`, dugme("yeniden", b.id, b.ad, "Yeniden dene") + cikar);
    if (b.durum === "taraniyor") return satir(b.id, b.bicim, b.ad, `<small class="hz-tarama">${taramaYazisi(b)}</small><div class="ilerleme" role="progressbar" aria-label="${kac(b.ad)}: tarama" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${oran(b) || 0}"><i style="width:${oran(b) || 0}%"></i></div>`, bak + cikar);
    const gizli = metinYok(b) ? "Bu belgenin metni okunamadı." : `${bilgiler(b).filter(x => x.gizli).length} bilgi gizli`;
    const bos = b.bosSayfalar?.length ? `<small class="hz-uyari">${b.bosSayfalar.length} sayfada okunabilir yazı yok: ${b.bosSayfalar.join(", ")}. Yapay zekâ bu sayfaları göremez.</small>` : "";
    const uyarilar = (b.uyarilar || []).map(u => `<small class="hz-uyari">${gor(u)}</small>`).join("");
    const neden = TOPLU_NEDEN[b.id] ? `<small class="hz-sorun" role="alert">${kac(TOPLU_NEDEN[b.id])}</small>` : "";
    return satir(b.id, b.bicim, b.ad, `<small>${ONAYDA.has(b.id) ? "Onaylanıyor." : gizli}</small>${bos}${uyarilar}${neden}`, bak + cikar);
  }
  const hataSatiri = h => satir(h.id, yolBicimi(TOPLU_YOL[h.id] || h.ad), h.ad, `<small class="hz-sorun">${kac(h.yazi)}</small>`,
    (TOPLU_YOL[h.id] ? dugme("yeniden", h.id, h.ad, h.ayni ? "Ayrı belge olarak ekle" : "Yeniden dene") : "") + dugme("cikar", h.id, h.ad, "Çıkar"));

  function govde() {
    const belgeler = topluBelgeler(d), hatalar = d.topluHata || [];
    const kalan = belgeler.filter(b => b.durum !== "onayli"), tarama = belgeler.filter(b => b.durum === "taraniyor").length;
    const onaylanan = belgeler.length - kalan.length, onayda = TOPLU_ONAY.has(d.id);
    const hazir = kalan.some(b => b.durum === "bekliyor" && !metinYok(b));
    const ana = kalan.length
      ? `<button class="dugme ana" data-is="hepsi" ${onayda || tarama || !hazir ? "disabled" : ""}>${onayda ? "Onaylanıyor" : "Hepsini onayla"}</button>`
      : `<button class="dugme ana" data-is="bitir">Dosyaya git</button>`;
    const ozet = [`${belgeler.length} belge`, onaylanan && `${onaylanan} onaylandı`, tarama && `${tarama} taranıyor`, hatalar.length && `${hatalar.length} eklenemedi`].filter(Boolean).join(", ");
    return `<div class="sayfa-ic hz"><div class="sayfa-bas"><div><h1>Belgeleri kontrol edin</h1><p class="pencere-not">${kac(d.ad)}</p></div></div>
      <p class="hz-ozet" role="status">${ozet}.${HAZIRLIK === "yukleniyor" ? " Tarama hazırlanıyor, ilk açılışta biraz sürebilir." : ""}</p>
      <ul class="hz-liste">${belgeler.map(belgeSatiri).join("")}${hatalar.map(hataSatiri).join("")}</ul>
      <div class="hz-alt"><div><label class="isaret"><input type="checkbox" id="hzMim" ${d.hazirla ? "checked" : ""} ${onayda ? "disabled" : ""}>${MIM_KUTUSU}</label><p class="pencere-not">Son kontrol sizde: belgelere bakmadan onaylamayın.</p></div>${ana}</div></div>`;
  }
  // the keyboard stays on the same button when the list is written again
  function yenile() {
    const e = kok.contains(document.activeElement) ? document.activeElement : null;
    const sec = !e ? "" : e.id ? "#" + e.id : e.dataset.is ? `[data-is="${e.dataset.is}"]${e.dataset.id ? `[data-id="${CSS.escape(e.dataset.id)}"]` : ""}` : "";
    kok.innerHTML = govde();
    if (sec) ($(sec, kok) || kok).focus({ preventScroll: true });
  }
  // only the row of the running scan changes
  function ilerleme(id) {
    const s = $(`[data-satir="${CSS.escape(id)}"]`, kok), b = belgeBul(id);
    if (!s || !$(".ilerleme", s)) return;
    $(".hz-tarama", s).textContent = taramaYazisi(b);
    $(".ilerleme", s).setAttribute("aria-valuenow", oran(b) || 0);
    $(".ilerleme i", s).style.width = (oran(b) || 0) + "%";
  }
  function olay(e) {
    const b = e.target.closest("button[data-is]"); if (!b || b.disabled) return;
    const { is, id } = b.dataset;
    if (is === "bak") git("kontrol", { belge: id });
    if (is === "cikar") topluCikar(d, id);
    if (is === "yeniden") topluYeniden(d, id);
    if (is === "hepsi") hepsiniOnayla(d);
    if (is === "bitir") topluBitir(d);
  }
  function ciz(yeniKok, secenek) {
    kok = yeniKok; d = dosyaBul(secenek.dosya);
    if (!d?.toplu) {
      kok.innerHTML = `<div class="sayfa-ic"><div class="bos"><h2>Kontrol bekleyen belge yok</h2><button class="dugme ana" data-git="${d ? "dosyalar" : "giris"}">${d ? "Dosyalara git" : "İlk ekrana dön"}</button></div></div>`;
      return;
    }
    kok.innerHTML = govde();
    kok.onclick = olay;
    kok.onchange = e => {
      if (e.target.id !== "hzMim") return;
      if (e.target.checked) d.hazirla = true; else delete d.hazirla;
      kaydet();
    };
    kok.ondrop = e => belgeBirak(e, d.id);       // dropped here, it goes into this file
  }
  EKRANLAR.hazirla = { baslik: "Belgeler", ciz, yenile, ilerleme, kapat() { kok.onclick = kok.onchange = kok.ondrop = null; } };
}
