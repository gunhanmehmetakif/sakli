// A change of a document: the old line with "−" and the new one with "+", the waiting ones in the open document,
// the list of the applied ones and the new Word file. The original file is never changed.
const DEGISIKLIKLER = {};          // for each document: the applied changes, as degisiklik_listesi gave them
const DEGISIKLIK_HATALARI = {
  uymuyor: "Bu satır artık aynı değil, değişiklik uygulanamadı.", acik_kaldi: "Bir bilgi açık kalacaktı, değişiklik uygulanmadı.",
  hazir_degil: "Tarama henüz hazır değil. Biraz sonra yeniden deneyin."
};

// ---------- old and new, the changed words marked ----------
const PARCA = /\{[^{}|]+\|[^{}]+\}|[^\s{}]+|\s+|[{}]/g;       // a mark is one word
// both lines are cut where their common beginning ends and where their common end starts
function farkParcalari(eski, yeni) {
  const a = eski.match(PARCA) || [], b = yeni.match(PARCA) || [];
  let bas = 0, son = 0;
  while (bas < a.length && bas < b.length && a[bas] === b[bas]) bas++;
  while (son < a.length - bas && son < b.length - bas && a[a.length - 1 - son] === b[b.length - 1 - son]) son++;
  const kes = l => [l.slice(0, bas), l.slice(bas, l.length - son), l.slice(l.length - son)].map(p => p.join(""));
  return [kes(a), kes(b)];
}
const vurgulu = ([once, degisen, sonra], yaz) => yaz(once) + (degisen ? `<mark>${yaz(degisen)}</mark>` : "") + yaz(sonra);
// the new line is a box to write in while the lawyer corrects it
function farkHtml(x, eski, yeni, yaz) {
  const [e, y] = farkParcalari(eski, yeni), taslak = ISTEK_HAL[x.id]?.duzelt;
  const alt = taslak === undefined ? `<span>${vurgulu(y, yaz)}</span>`
    : `<textarea class="girdi" data-taslak="${kac(x.id)}" data-alan="duzelt" aria-label="Yeni satır" rows="3">${kac(taslak)}</textarea>`;
  return `<div class="fark"><div class="cikan"><b aria-label="Eski">−</b><span>${vurgulu(e, yaz)}</span></div><div class="giren"><b aria-label="Yeni">+</b>${alt}</div></div>`;
}
// another change may have touched the line first: then the change is shown on the line as it is now
function gorunenSatirlar(x, b) {
  const simdi = b.metin[x.satir - 1];
  if (simdi === undefined || duzYaz(simdi) === duzYaz(x.eskiSatir) || !simdi.includes(x.eski)) return { eski: x.eskiSatir, yeni: x.yeniSatir };
  return { eski: simdi, yeni: simdi.replace(x.eski, () => x.yeni) };
}
function degisiklikNotu(x) {
  const diger = x.digerDosyalar ? ` Bu belge ${x.digerDosyalar} dosyada daha var, değişiklik oralarda da görünür.` : "";
  return `<p class="fark-not">Asıl dosyanız değişmez.${diger}</p>`;
}
function degisiklikDugmeleri(x) {
  const duzeltiliyor = ISTEK_HAL[x.id]?.duzelt !== undefined;
  return istekDugme(x, "istekRet", "Vazgeç") + istekDugme(x, "istekDuzelt", duzeltiliyor ? "Düzeltmeyi bırak" : "Düzelt", "ikincil") + istekDugme(x, "istekOnay", "Onayla", "ana");
}

// ---------- applying and taking back ----------
// Python has written the text; the screen takes it over, with the labels and the older documents it hid again
function degisiklikUygula(belgeId, r) {
  const b = belgeBul(belgeId);
  if (b && r.metin) {
    b.metin = r.metin;
    METIN_BEKLEYEN.delete(belgeId);
  }
  const ek = onayUygula(r);
  kaydet();
  degisiklikleriAl(belgeId);
  return ek;
}
// after an applied change the card remembers the line as it is now
function degisiklikYapildi(x) {
  x.durum = "yapildi";
  x.sira = siraAl();
  x.yeniSatir = belgeBul(x.belge)?.metin[x.satir - 1] ?? x.yeniSatir;
  delete x.sonuc;
  delete ISTEK_HAL[x.id];
}
async function degisiklikOnayla(dosya, { s, x }, sessiz = false) {
  const hal = halAl(x.id);
  if (hal.bekliyor) return false;
  const duzelt = hal.duzelt !== undefined;
  // an earlier change may have touched this line: the list keeps the line as it was just before this one
  const b = belgeBul(x.belge);
  if (b?.metin[x.satir - 1]?.includes(x.eski)) {
    const { eski, yeni } = gorunenSatirlar(x, b);
    Object.assign(x, { eskiSatir: eski, yeniSatir: yeni });
  }
  hal.bekliyor = true;
  const r = await istekBildir(dosya, s, x, duzelt ? "duzelt" : "onay", duzelt ? { metin: isaretleriTasi(hal.duzelt, x.yeniSatir) } : null);
  hal.bekliyor = false;
  if (!r?.tamam) {
    hal.kod = r?.hata;
    hal.hata = DEGISIKLIK_HATALARI[r?.hata] || "Değişiklik uygulanamadı. Yeniden deneyin.";
    if (!sessiz) haber(hal.hata);
    dosyaEkrani(dosya.id)?.kayitDegisti();
    return false;
  }
  degisiklikUygula(x.belge, r);
  degisiklikYapildi(x);
  kaydet();
  dosyaEkrani(dosya.id)?.kayitDegisti();
  return true;
}
// "Geri al" of a card: the change is found in the list of the document by its line and its old text
async function degisiklikKartiGeriAl(dosya, s, x, sessiz) {
  const liste = (await cagir("degisiklik_listesi", x.belge))?.degisiklikler || [];
  const d = liste.filter(y => y.satir === x.satir && duzYaz(y.eski) === duzYaz(x.eskiSatir)).at(-1);
  if (!d) {
    if (!sessiz) haber("Bu değişiklik artık listede yok.");
    return false;
  }
  if (!(await degisiklikGeriAl(dosya, x.belge, d.id, sessiz))) return false;
  x.durum = "geri";
  istekBildir(dosya, s, x, "ret");
  kaydet();
  dosyaEkrani(dosya.id)?.kayitDegisti();
  return true;
}
async function degisiklikGeriAl(dosya, belgeId, degisiklikId, sessiz = false) {
  const d = (await cagir("degisiklik_listesi", belgeId))?.degisiklikler.find(y => y.id === degisiklikId);
  const r = await cagir("degisiklik_geri_al", belgeId, degisiklikId);
  if (!r?.tamam) {
    if (!sessiz) haber(r?.hata === "uymuyor" ? "Bu satır sonradan değişmiş. Önce sonraki değişikliği geri alın." : "Geri alınamadı. Yeniden deneyin.");
    return false;
  }
  degisiklikUygula(belgeId, r);
  for (const c of dosya.sohbetler) for (const m of c.mesajlar) for (const x of m.istekler || []) {
    if (x.is === "degistir" && x.durum === "yapildi" && x.belge === belgeId && d && x.satir === d.satir && duzYaz(x.eskiSatir) === duzYaz(d.eski)) x.durum = "geri";
  }
  kaydet();
  if (!sessiz) haber("Değişiklik geri alındı.");
  dosyaEkrani(dosya.id)?.kayitDegisti();
  return true;
}

// ---------- the open document ----------
// the waiting changes of one document, from every chat of the file, top to bottom
function bekleyenDegisiklikler(dosya, belgeId) {
  const sonuc = [];
  for (const s of dosya.sohbetler) for (const m of s.mesajlar) for (const x of m.istekler || []) {
    if (x.is === "degistir" && x.durum === "bekliyor" && x.belge === belgeId) sonuc.push({ s, x });
  }
  return sonuc.sort((a, b) => a.x.satir - b.x.satir);
}
const belgeFarki = (x, b, yaz) => `<section class="istek-kart belge-fark" aria-label="Önerilen değişiklik">${farkHtml(x, ...Object.values(gorunenSatirlar(x, b)), yaz)}${degisiklikNotu(x)}${kartHatasi(x)}${hepYap("belge")}<div class="sira-dugme">${degisiklikDugmeleri(x)}</div></section>`;
// each changed line is put in place of the line itself, so that the line numbers stay
function farklariCiz(dosya, b, yaz) {
  const satirlar = $$("#belgeKagit .parca > *"), bekleyen = dosya.arsiv ? [] : bekleyenDegisiklikler(dosya, b.id);
  const yerler = new Map();
  for (const { x } of bekleyen) {
    const e = satirlar[x.satir - 1];
    if (!e) continue;
    if (!yerler.has(e)) yerler.set(e, []);
    yerler.get(e).push(belgeFarki(x, b, yaz));
  }
  for (const [e, kartlar] of yerler) e.outerHTML = `<div class="fark-yeri">${kartlar.join("")}</div>`;
  const serit = $("#farkSerit");
  if (!serit) return;
  serit.hidden = bekleyen.length < 2;
  serit.innerHTML = `<div>${bekleyen.length} değişiklik onayınızı bekliyor.</div><button class="dugme kucuk" data-is="farkOnceki">Önceki</button><button class="dugme kucuk" data-is="farkSonraki">Sonraki</button><button class="dugme ana kucuk" data-is="farkHepsi">Hepsini onayla</button>`;
}
let FARK_SIRA = -1;
function farkaGit(yon) {
  const l = $$("#belgeKagit .belge-fark");
  if (!l.length) return;
  FARK_SIRA = (FARK_SIRA + yon + l.length) % l.length;
  l[FARK_SIRA].scrollIntoView({ block: "center" });
  l[FARK_SIRA].querySelector("[data-is=istekOnay]").focus({ preventScroll: true });
}
// one after the other: each one is searched again in the text the one before it left
async function farklariOnayla(dosya, belgeId) {
  let sayi = 0;
  for (const yer of bekleyenDegisiklikler(dosya, belgeId)) if (await degisiklikOnayla(dosya, yer)) sayi++;
  if (sayi) haber(`${sayi} değişiklik onaylandı.`);
}

// ---------- the list of the applied changes ----------
let DEGISIKLIK_ACIK = false;
async function degisiklikleriAl(belgeId) {
  if (!KOPRU?.degisiklik_listesi || !belgeBul(belgeId)?.gercek) return;
  const r = await cagir("degisiklik_listesi", belgeId);
  if (!r) return;
  DEGISIKLIKLER[belgeId] = r.degisiklikler;
  degisiklikleriCiz(belgeId);
}
function degisiklikListesiHtml(belgeId, yaz, arsiv) {
  const liste = DEGISIKLIKLER[belgeId] || [];
  if (!liste.length) return "";
  const satir = d => {
    const [e, y] = farkParcalari(d.eski, d.yeni);
    const geri = arsiv ? "" : `<button class="dugme ikincil kucuk" data-is="degisiklikGeri" data-degisiklik="${kac(d.id)}">Geri al</button>`;
    return `<li><small>Satır ${d.satir}</small><div class="fark"><div class="cikan"><b aria-label="Eski">−</b><span>${vurgulu(e, yaz)}</span></div><div class="giren"><b aria-label="Yeni">+</b><span>${vurgulu(y, yaz)}</span></div></div>${geri}</li>`;
  };
  return `<details class="degisiklik-listesi" ${DEGISIKLIK_ACIK ? "open" : ""}><summary>Değişiklikler (${liste.length})</summary><ul>${liste.map(satir).join("")}</ul></details><button class="dugme ikincil kucuk" data-is="wordIndir">Word olarak indir</button>`;
}
// the dosya screen says how a line is drawn
let DEGISIKLIK_CIZICI = null;
function degisiklikleriCiz(belgeId) {
  const y = $(`#degisiklikler[data-belge="${belgeId}"]`);
  if (!y || !DEGISIKLIK_CIZICI) return;
  const { yaz, arsiv } = DEGISIKLIK_CIZICI();
  y.innerHTML = degisiklikListesiHtml(belgeId, yaz, arsiv);
  const d = $("details", y);
  if (d) d.ontoggle = () => { DEGISIKLIK_ACIK = d.open; };
}

// ---------- the changed document or a draft as a new Word file ----------
function wordPenceresi(b, dosyaId) {
  const ne = b.bicim === "taslak" ? "Taslak yeni bir Word dosyasına yazılır." : "Değişmiş metin yeni bir Word dosyasına yazılır. Asıl dosyanız değişmez.";
  pencere({ baslik: "Word olarak indir", govde: `<p>${ne}</p>`,
    dugmeler: [{ yazi: "Vazgeç" }, { yazi: "Gerçek adlarla", sinif: "ikincil", is: () => { wordIndir(b, dosyaId, false); } }, { yazi: "Gizlenmiş", sinif: "ana", is: () => { wordIndir(b, dosyaId, true); } }] });
}
async function wordIndir(b, dosyaId, gizli) {
  // Python keeps a draft; a made-up one lives only in the record of the screen, so its lines are sent along
  const r = b.bicim !== "taslak" ? await cagir("duzenlenmis_indir", b.id, dosyaId, gizli)
    : b.gercek ? await cagir("taslak_word_indir", b.id, dosyaId, gizli) : await cagir("taslak_indir", b.ad, b.metin, dosyaId, gizli);
  if (r?.vazgecildi) return;
  if (!r?.tamam) return haber(r?.hata === "acik_kaldi" ? "Bir bilgi açık kalacaktı, dosya yazılmadı." : "Dosya yazılamadı. Yeniden deneyin.");
  if (r.sade && belgeBul(b.kaynak)?.bicim === "doc") return haber("Özgün biçim korunamadı, sade Word indirildi.");
  haber(`İndirildi: ${r.ad}. ${gizli ? "Paylaşmadan önce açıp bakın." : "İçinde gerçek adlar var."}`);
}
