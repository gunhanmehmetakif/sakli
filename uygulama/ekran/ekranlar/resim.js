// Pictures on the board. The record keeps { id, ad, aciklama, izin } in dosya.resimler and the place in dosya.yerler["r:id"];
// the picture itself stays with Python and is read into memory only to be shown.
const RESIM_VERI = {};          // id -> data address, while the page is open
const RESIM_UZANTI = /\.(png|jpe?g|webp)$/i;
const RESIM_UYARISI = "Resimde gizleme yok: yüz, plaka ve yazılar olduğu gibi gider.";

const resimBul = (dosya, kimlik) => dosya.resimler?.find(r => r.id === String(kimlik).replace(/^r:/, ""));
// the picture is filled in when it comes
function resimImg(resim) {
  if (!RESIM_VERI[resim.id]) resimYukle(resim.id);
  return `<img data-resim="${kac(resim.id)}" ${RESIM_VERI[resim.id] ? `src="${RESIM_VERI[resim.id]}"` : ""} alt="${kac(resim.ad)}" draggable="false">`;
}
const resimBekleyen = new Set();
async function resimYukle(id) {
  if (resimBekleyen.has(id)) return;
  resimBekleyen.add(id);
  const r = await cagir("resim_oku", id);
  resimBekleyen.delete(id);
  if (!r?.tamam) return;
  RESIM_VERI[id] = r.veri;
  for (const img of $$(`img[data-resim="${id}"]`)) img.src = r.veri;
}

// ---------- taking pictures in ----------
const RESIM_HATALARI_ALIRKEN = { tur: "Yalnız PNG, JPG ve WEBP resimleri açılır.", buyuk: "Resim çok büyük.", bozuk: "Resim açılamadı. Bozuk olabilir.", bulunamadi: "Resmin yeri okunamadı.", yer_yok: "Diskte yer kalmadığı için resim eklenmedi." };
async function resimAl(yol, dosyaId) {
  const dosya = dosyaBul(dosyaId), r = await cagir("resim_al", yol, dosyaId);
  if (!r?.tamam) {
    const sinir = r?.hata === "buyuk" && r.sinir ? ` En çok ${kac(r.sinir)} açılıyor.` : "";
    return haber((RESIM_HATALARI_ALIRKEN[r?.hata] || "Resim eklenemedi. Yeniden deneyin.") + sinir);
  }
  const ad = yol.split(/[\\/]/).pop().replace(RESIM_UZANTI, "");
  (dosya.resimler ||= []).push({ id: r.id, ad, aciklama: "", izin: false });
  kaydet();
  dosyaEkrani(dosyaId)?.kayitDegisti();
  dosyaEkrani(dosyaId)?.ogeGoster("r:" + r.id);      // never left under the talk
}
async function resimSec(dosyaId) {
  const r = await cagir("resim_sec");
  if (!r) return haber("Resim seçme penceresi açılamadı.");
  for (const yol of r.yollar) await resimAl(yol, dosyaId);
}

// ---------- one picture ----------
function resimHtml(dosya, resim, yer) {
  const acik = resim.izin ? "Yapay zekâ görebilir" : "Yapay zekâ göremez";
  return `<div class="tahta-resim oge" data-oge="r:${kac(resim.id)}" tabindex="0" role="group" aria-label="Resim: ${kac(resim.ad)}" style="left:${yer?.[0] || 0}px;top:${yer?.[1] || 0}px;--boy:${resim.boy || 1}" ${yer ? "" : "data-yersiz"}>
    ${resimImg(resim)}<strong>${kac(resim.ad)}</strong>${resim.aciklama ? `<p>${gercekYaz(resim.aciklama)}</p>` : ""}
    <div class="resim-alt"><button class="anahtar kucuk-anahtar" role="switch" data-is="resimIzni" aria-checked="${!!resim.izin}" ${dosya.arsiv ? "disabled" : ""}><i></i>${acik}</button><button class="dugme kare kucuk" data-is="resimMenu" aria-label="Resim işlemleri" aria-haspopup="menu" aria-expanded="false">${im("daha", 18)}</button></div>${dosya.arsiv ? "" : `<i class="not-tut" title="Büyütmek için çekin"></i>`}</div>`;
}
function resimBuyuk(resim) {
  pencere({ baslik: resim.ad, govde: `<figure class="buyuk-resim">${resimImg(resim)}<figcaption>${gercekYaz(resim.aciklama || "")}</figcaption></figure>`, genis: true, dugmeler: [{ yazi: "Kapat", sinif: "ana" }] });
}
async function resimIzniYaz(dosya, resim, izin) {
  if (!(await cagir("resim_izni", dosya.id, resim.id, izin))?.tamam) return haber("İzin değiştirilemedi. Yeniden deneyin.");
  resim.izin = izin;
  kaydet();
  dosyaEkrani(dosya.id)?.kayitDegisti();
}
// taking the permission back needs no question
function resimIzniDegistir(dosya, resim) {
  if (resim.izin) return resimIzniYaz(dosya, resim, false);
  pencere({ baslik: "Yapay zekâ bu resmi görsün mü?", govde: `<p>${RESIM_UYARISI}</p>`,
    dugmeler: [{ yazi: "Vazgeç" }, { yazi: "Görebilir", sinif: "ana", is: () => { resimIzniYaz(dosya, resim, true); } }] });
}
// tagla: the marks of the known names, as for a note
function resimAciklamaPenceresi(dosya, resim, tagla) {
  pencere({ baslik: "Resmin açıklaması", govde: alan("Açıklama", `<textarea class="girdi" name="aciklama" rows="3">${kac(duzYaz(resim.aciklama))}</textarea>`),
    dugmeler: [{ yazi: "Vazgeç" }, { yazi: "Kaydet", sinif: "ana", is: f => {
      resim.aciklama = tagla(f.aciklama.value.trim());
      kaydet();
      dosyaEkrani(dosya.id)?.kayitDegisti();
    } }] });
}

// ---------- removing: the copy the AI reads goes at once, the picture itself when "Geri al" is over ----------
const SILME_BEKLEME = 7000;
function resimSil(dosya, resim) {
  const sira = dosya.resimler.indexOf(resim), id = "r:" + resim.id, ipler = dosya.ipler, izinli = resim.izin;
  dosya.resimler.splice(sira, 1);
  dosya.ipler = ipler.filter(ip => !ip.includes(id));
  (VERI.silinecekResimler ||= []).push(resim.id);
  if (izinli) cagir("resim_izni", dosya.id, resim.id, false);
  kaydet();
  dosyaEkrani(dosya.id)?.kayitDegisti();
  const sayac = setTimeout(() => resmiKesinSil(resim.id), SILME_BEKLEME);
  haber("Resim silindi.", async () => {
    clearTimeout(sayac);
    VERI.silinecekResimler = VERI.silinecekResimler.filter(x => x !== resim.id);
    resim.izin = izinli && !!(await cagir("resim_izni", dosya.id, resim.id, true))?.tamam;
    dosya.resimler.splice(sira, 0, resim);
    dosya.ipler = ipler;
    kaydet();
    dosyaEkrani(dosya.id)?.kayitDegisti();
  });
}
async function resmiKesinSil(id) {
  if (!(await cagir("resim_sil", id))?.tamam) return;
  VERI.silinecekResimler = (VERI.silinecekResimler || []).filter(x => x !== id);
  delete RESIM_VERI[id];
  kaydet();
}
// left over when the application was closed before "Geri al" was over
const silinecekResimleriSil = () => (VERI.silinecekResimler || []).forEach(resmiKesinSil);
