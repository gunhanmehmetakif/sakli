// The deck: when one answer asks for more than one thing, the waiting requests stand in one box, one card in front.
// The finished ones are one line under it. The searches of an answer are one card. Cards and jobs are in istekler.js.
const DESTELER = {};          // for each answer, while the page is open: the front card, the open list, the error, the height
const desteHali = id => DESTELER[id] ||= {};

const isIs = x => !!(KART_ICERIGI[x.is] || PYTHON_KARTLARI[x.is]);        // not a learned line and not an unreadable one
// a waiting request whose document or picture is gone cannot be decided any more
function bekliyorMu(dosya, x) {
  if (x.durum !== "bekliyor") return false;
  if (x.is === "degistir") return !!belgeBul(x.belge);
  if (x.is === "resim_iste") return !!resimBul(dosya, x.resim);
  return true;
}
// can it be approved without a choice of the lawyer?
function toplanabilir(dosya, x) {
  if (!bekliyorMu(dosya, x) || ["ara", "resim_iste", "birlestir"].includes(x.is)) return false;
  return x.is === "degistir" || KART_ICERIGI[x.is]?.(dosya, x, gor).okunur !== false;
}
// the cards of an answer in the order asked: { anahtar, x } or { anahtar: "ara", aramalar }
function desteKartlari(dosya, cevap) {
  const kartlar = [];
  let arama = null;
  for (const x of cevap.istekler.filter(y => isIs(y) && bekliyorMu(dosya, y))) {
    if (x.is !== "ara") kartlar.push({ anahtar: String(x.id), x });
    else if (arama) arama.aramalar.push(x);
    else kartlar.push(arama = { anahtar: "ara", aramalar: [x] });
  }
  return kartlar;
}

// ---------- the card of several searches ----------
function aramaSatiri(x, yaz) {
  const hal = ISTEK_HAL[x.id] || {}, al = hal.al !== false;
  const tur = (ad, yazi) => `<button class="dugme ikincil kucuk" data-is="aramaTur" data-istek="${kac(x.id)}" data-tur="${ad}" aria-pressed="${hal.tur === ad}" ${ad === "adsiz" && x.adsiz === "" ? "disabled" : ""}>${yazi}</button>`;
  const secim = x.etiketli ? `${adsizYazisi(x, yaz)}<div class="sira-dugme">${tur("adsiz", "Adı çıkar")}${tur("gercek", "Gerçek adla")}<small>Ad internete gider</small></div>` : "";
  return `<li class="${al ? "" : "cikti"}"><input type="checkbox" data-is="aramaSec" data-istek="${kac(x.id)}" ${al ? "checked" : ""} aria-label="Bunu ara"><div><textarea class="girdi" rows="1" data-taslak="${kac(x.id)}" data-alan="metin" aria-label="Aranacak söz">${kac(sorguYazisi(x))}</textarea>${secim}${kartHatasi(x)}</div></li>`;
}
const ARA_DUGMESI = { 0: "Ara", 1: "Ara", 2: "İkisini ara", 3: "Üçünü de ara" };
function aramalarParcalari(dosya, cevap, aramalar, yaz) {
  const secilen = aramalar.filter(x => ISTEK_HAL[x.id]?.al !== false);
  const secimsiz = secilen.some(x => x.etiketli && !ISTEK_HAL[x.id]?.tur);
  const kapali = !secilen.length || secimsiz || SUREC[dosya.id] || TOPLU ? "disabled" : "";
  const dugme = (is, yazi, sinif, ek = "") => `<button class="dugme ${sinif} kucuk" data-is="${is}" data-cevap="${kac(cevap.id)}" ${ek}>${yazi}</button>`;
  return {
    baslik: `İnternette ${aramalar.length} şey aramak istiyor`,
    ic: `<ul class="arama-liste">${aramalar.map(x => aramaSatiri(x, yaz)).join("")}</ul>${hataYazisi(DESTELER[cevap.id]?.hata)}${mesgulNotu(dosya)}`,
    izin: hepYap("web"),
    dugmeler: dugme("aramaRet", "Vazgeç", "") + dugme("aramaHepsi", ARA_DUGMESI[secilen.length] || `${secilen.length} arama yap`, "ana", kapali)
  };
}

// ---------- the deck ----------
function kartParcalari(dosya, cevap, kart, yaz) {
  if (kart.aramalar) return kart.aramalar.length > 1 ? aramalarParcalari(dosya, cevap, kart.aramalar, yaz) : aramaParcalari(dosya, kart.aramalar[0], yaz);
  const x = kart.x;
  if (x.is === "degistir") return degisiklikParcalari(dosya, x, yaz);
  if (x.is === "birlestir") return birlestirmeParcalari(dosya, x);
  if (x.is === "resim_iste") return resimParcalari(dosya, x);
  return ekranParcalari(dosya, x, yaz);
}
// the card in front; when the one that was there is decided, the next one takes its place
function ondeki(cevap, kartlar) {
  const hal = desteHali(cevap.id);
  let i = kartlar.findIndex(k => k.anahtar === hal.kart);
  if (i < 0) i = Math.min(hal.sira || 0, kartlar.length - 1);
  hal.kart = kartlar[i].anahtar;
  hal.sira = i;
  return i;
}
const yonSinifi = (n, i) => n === i ? "onde" : n < i ? "gecti" : "";
function desteHtml(dosya, cevap, kartlar, yaz) {
  const i = ondeki(cevap, kartlar), parcalar = kartlar.map(k => kartParcalari(dosya, cevap, k, yaz));
  const toplu = kartlar.filter(k => k.x && toplanabilir(dosya, k.x)).length, id = kac(cevap.id);
  const kilit = TOPLU ? "disabled" : "";
  const ok = (yon, ad, sekil, son) => `<button class="dugme kare kucuk" data-is="desteGit" data-cevap="${id}" data-yon="${yon}" aria-label="${ad}" ${son ? "disabled" : ""}>${ikon(sekil, 18)}</button>`;
  const oklar = kartlar.length > 1 ? `${ok(-1, "Önceki istek", "sol", i === 0)}<span class="deste-sira" aria-live="polite">${i + 1} / ${kartlar.length}</span>${ok(1, "Sonraki istek", "sag", i === kartlar.length - 1)}` : "";
  const dugme = (is, yazi, sinif) => `<button class="dugme ${sinif} kucuk" data-is="${is}" data-cevap="${id}" ${kilit}>${yazi}</button>`;
  const secim = toplu === kartlar.length ? "" : `<small>${kartlar.length - toplu} istek sizden seçim bekliyor, ayrıca sorulacak.</small>`;
  const alt = toplu > 1 ? `<div class="deste-alt">${dugme("desteRet", "Hepsinden vazgeç", "")}${dugme("desteOnay", secim ? `${toplu} isteği onayla` : "Hepsini onayla", "ikincil")}${secim}</div>` : "";
  return `<div class="deste" data-kart="${id}" data-kalan="${Math.min(3, kartlar.length)}" tabindex="-1"><section class="oneri-kart istek-kart" aria-label="Onayınızı bekleyen istekler">
    <div class="deste-ust"><span>${kartlar.length} istek onayınızı bekliyor</span>${oklar}</div>
    <div class="deste-ic">${parcalar.map((p, n) => `<div class="deste-kart ${yonSinifi(n, i)}"><strong>${p.baslik}</strong>${p.ic}</div>`).join("")}</div>
    <div class="deste-karar"><div class="deste-izin">${parcalar.map((p, n) => `<div class="${yonSinifi(n, i)}">${p.izin || ""}</div>`).join("")}</div><div class="sira-dugme">${parcalar[i].dugmeler}</div></div>${alt}</section></div>`;
}

// ---------- the finished ones ----------
const bagAdlari = (dosya, x) => `${kac(ogeAdi(dosya, x.a))} ile ${kac(ogeAdi(dosya, x.b))}`;
const ISTEK_OZETI = {
  not: (dosya, x, yaz) => `Not: ${yaz(x.metin || "")}`,
  not_degistir: (dosya, x, yaz) => `Not değiştirme: ${yaz(x.metin || "")}`,
  not_sil: (dosya, x, yaz) => `Not silme: ${yaz(x.eski ?? notBul(dosya, x.not)?.metin ?? "")}`,
  bagla: (dosya, x) => `Bağ: ${bagAdlari(dosya, x)}`,
  bagi_kaldir: (dosya, x) => `Bağ kaldırma: ${bagAdlari(dosya, x)}`,
  yanina: (dosya, x) => `Taşıma: ${kac(ogeAdi(dosya, x.a))}, ${kac(ogeAdi(dosya, x.b))} yanına`,
  resim_aciklama: (dosya, x, yaz) => `Resim açıklaması: ${yaz(x.metin || "")}`,
  hatirlat: (dosya, x, yaz) => `Hatırlatma: ${yaz(x.metin || "")}`,
  sure: (dosya, x, yaz) => `Süre: ${yaz(x.ad || "")}${tarihOku(x.tarih) ? ", " + tamTarih(x.tarih) : ""}`,
  degistir: (dosya, x, yaz) => `Belge: ${yaz(x.eski || "")} yerine ${yaz(x.yeni || "")}`,
  birlestir: (dosya, x) => `Kişi birleştirme: ${x.kalan ? kisiAdi(x, x.kalan) : `${kisiAdi(x, x.etiketA)} ve ${kisiAdi(x, x.etiketB)}`}`,
  resim_iste: (dosya, x) => `Resme bakma: ${kac(resimBul(dosya, x.resim)?.ad || "kaldırılmış resim")}`,
  ara: (dosya, x, yaz) => `Arama: ${yaz(x.sorgu || "")}`
};
const geriAlinir = x => x.durum === "yapildi" && x.is !== "resim_iste" && x.is !== "ara";
// why a request that could not be done was not
function nedenYazisi(x) {
  if (x.neden) return x.neden;
  if (x.is === "degistir") return "Belgede o satır bulunamadı.";
  if (x.is === "resim_iste") return "Resim artık tahtada yok.";
  return x.is === "ara" ? ARAMA_HATALARI.cok_arama : "";
}
function ozetSatiri(dosya, x, yaz) {
  const olmadi = x.durum === "olmadi" || x.durum === "bekliyor";
  const geri = geriAlinir(x) && !dosya.arsiv ? istekDugme(x, "istekGeri", "Geri al", "bag") : "";
  const neden = olmadi ? ` <br>Yapılamadı. ${kac(nedenYazisi(x))}` : "";
  return `<li class="${x.durum === "reddedildi" || x.durum === "geri" ? "yok" : ""}"><span>${ISTEK_OZETI[x.is](dosya, x, yaz)}${neden}</span>${geri}</li>`;
}
function bitenlerHtml(dosya, cevap, yaz) {
  // a search that was made has its own line with what was sent
  const biten = cevap.istekler.filter(x => isIs(x) && !bekliyorMu(dosya, x) && !(x.is === "ara" && x.durum === "yapildi"));
  if (!biten.length) return "";
  const say = (...durumlar) => biten.filter(x => durumlar.includes(x.durum)).length;
  const yapilan = say("yapildi"), geriAlinan = say("geri"), vazgecilen = say("reddedildi"), olmayan = say("olmadi", "bekliyor");
  const soz = [yapilan && `${yapilan} istek yapıldı`, geriAlinan && `${geriAlinan} istek geri alındı`, vazgecilen && `${vazgecilen} istekten vazgeçildi`, olmayan && `${olmayan} istek yapılamadı`].filter(Boolean).join(", ");
  const acik = !!DESTELER[cevap.id]?.acik, id = kac(cevap.id);
  const goster = `<button class="dugme bag kucuk" data-is="desteListe" data-cevap="${id}" aria-expanded="${acik}">${acik ? "Gizle" : "Göster"}</button>`;
  const hepsi = biten.some(geriAlinir) && !dosya.arsiv ? `<button class="dugme bag kucuk" data-is="desteGeri" data-cevap="${id}" ${TOPLU ? "disabled" : ""}>Hepsini geri al</button>` : "";
  return `<div class="deste-son" data-kart="${id}"><p>${soz}. ${goster}${hepsi}</p>${acik ? `<ul>${biten.map(x => ozetSatiri(dosya, x, yaz)).join("")}</ul>` : ""}</div>`;
}

// ---------- everything an answer asks for ----------
function isteklerHtml(dosya, cevap, yaz) {
  const istekler = cevap.istekler || [], isler = istekler.filter(isIs);
  const aramalar = isler.filter(x => x.is === "ara"), bekleyenArama = aramalar.filter(x => x.durum === "bekliyor");
  const tekTek = liste => liste.map(x => istekHtml(dosya, x, yaz)).join("");
  const kartSayisi = isler.length - aramalar.length + (aramalar.length ? 1 : 0);
  if (dosya.arsiv) return tekTek(istekler);
  if (kartSayisi < 2) {
    if (bekleyenArama.length < 2) return tekTek(istekler);
    const p = aramalarParcalari(dosya, cevap, bekleyenArama, yaz);
    return `<div data-kart="${kac(cevap.id)}">${kartHtml(p)}</div>` + tekTek(istekler.filter(x => !bekleyenArama.includes(x)));
  }
  const kartlar = desteKartlari(dosya, cevap);
  const deste = kartlar.length ? desteHtml(dosya, cevap, kartlar, yaz) : "";
  return deste + tekTek(aramalar.filter(x => x.durum === "yapildi")) + bitenlerHtml(dosya, cevap, yaz) + tekTek(istekler.filter(x => !isIs(x)));
}

// ---------- approving and taking back many ----------
// one after the other, in the order asked; gives the ones that were done
async function topluOnayla(dosya, yerler) {
  const yapilan = [];
  TOPLU = true;
  dosyaEkrani(dosya.id)?.sohbetTazele();
  for (const yer of yerler) {
    const { s, x } = yer;
    if (x.durum !== "bekliyor") continue;
    if (x.is !== "degistir") istekOnayla(dosya, s, x, true);
    else if (!(await degisiklikOnayla(dosya, yer, true))) degisiklikOlmadi(dosya, s, x);
    if (x.durum === "yapildi") yapilan.push(yer);
  }
  TOPLU = false;
  kaydet();
  dosyaEkrani(dosya.id)?.kayitDegisti();
  const gosterilecek = yapilan.find(y => y.x.is === "not" || y.x.is === "bagla");       // Mim goes to one of them
  if (gosterilecek) dosyaEkrani(dosya.id)?.istekGosterildi(gosterilecek.x);
  return yapilan;
}
// a change that can never fit is over; after a passing trouble it stays on its card
function degisiklikOlmadi(dosya, s, x) {
  const hal = ISTEK_HAL[x.id];
  if (hal?.kod !== "uymuyor" && hal?.kod !== "acik_kaldi") return;
  Object.assign(x, { durum: "olmadi", neden: hal.hata });
  delete ISTEK_HAL[x.id];
  istekBildir(dosya, s, x, "ret");
}
function topluBildir(dosya, yapilan) {
  if (!yapilan.length) return haber("Hiçbir istek yapılamadı.");
  haber(`${yapilan.length} istek yapıldı.`, () => topluGeriAl(dosya, yapilan));
}
// the last one done is taken back first
async function topluGeriAl(dosya, yerler) {
  const sirali = yerler.filter(y => y.x.durum === "yapildi").sort((a, b) => (a.x.sira || 0) - (b.x.sira || 0)).reverse();
  let kalan = 0;
  for (const { s, x } of sirali) if (!(await istekGeriAl(dosya, s, x, true))) kalan++;
  haber(kalan ? `Yapılanlar geri alındı. ${kalan} istek geri alınamadı.` : "Yapılanlar geri alındı.");
}
// every waiting request of the chat that the same permission covers, also those of earlier answers
function ayniIzinliler(dosya, s, izin) {
  const sonuc = [];
  for (const cevap of s.mesajlar) for (const x of cevap.istekler || []) {
    if (izinAnahtari(x) === izin && toplanabilir(dosya, x)) sonuc.push({ s, cevap, x });
  }
  return sonuc;
}
async function hepYapUygula(dosya, x, yerler) {
  const yapilan = await topluOnayla(dosya, yerler);
  const diger = yapilan.filter(y => y.x !== x).length;
  haber(`${HEP_YAZILARI[izinAnahtari(x)]}acak. Bekleyen ${diger} istek de yapıldı.`);
}

// ---------- the buttons of the deck ----------
function cevapBul(dosya, id) {
  for (const s of dosya.sohbetler) {
    const cevap = s.mesajlar.find(m => m.istekler && String(m.id) === id);
    if (cevap) return { s, cevap };
  }
}
// only classes and the lower part change, so that the movement is seen
function desteGit(dosya, deste, yon) {
  const { cevap } = cevapBul(dosya, deste.dataset.kart), kartlar = desteKartlari(dosya, cevap);
  const i = ondeki(cevap, kartlar) + yon;
  if (i < 0 || i >= kartlar.length) return;
  const odak = kartOdagi();
  Object.assign(desteHali(cevap.id), { kart: kartlar[i].anahtar, sira: i });
  $$(".deste-kart", deste).forEach((e, n) => { e.className = "deste-kart " + yonSinifi(n, i); });
  $$(".deste-izin > div", deste).forEach((e, n) => { e.className = yonSinifi(n, i); });
  $(".deste-karar > .sira-dugme", deste).innerHTML = kartParcalari(dosya, cevap, kartlar[i], gor).dugmeler;
  $(".deste-sira", deste).textContent = `${i + 1} / ${kartlar.length}`;
  $("[data-yon='-1']", deste).disabled = i === 0;
  $("[data-yon='1']", deste).disabled = i === kartlar.length - 1;
  kartOdaginiKoy(odak);
}
function desteTusu(dosya, e) {
  const yon = { ArrowLeft: -1, ArrowRight: 1 }[e.key], deste = e.target.closest(".deste");
  if (!yon || !deste || e.altKey || e.ctrlKey || e.target.matches("textarea, select, input:not([type=checkbox])")) return;
  e.preventDefault();
  if ($(".deste-sira", deste)) desteGit(dosya, deste, yon);
}
const DESTE_ISLERI = {
  desteGit: (dosya, b) => desteGit(dosya, b.closest(".deste"), Number(b.dataset.yon)),
  async desteOnay(dosya, b) {
    if (TOPLU) return;
    const { s, cevap } = cevapBul(dosya, b.dataset.cevap);
    const yerler = cevap.istekler.filter(x => toplanabilir(dosya, x)).map(x => ({ s, cevap, x }));
    if (!yerler.length) return;
    topluBildir(dosya, await topluOnayla(dosya, yerler));
    if (s.mesajlar[s.mesajlar.indexOf(cevap) - 1]?.hazirlama) dosyaEkrani(dosya.id)?.sigdir(true);   // the whole new board
  },
  async desteRet(dosya, b) {
    if (TOPLU) return;
    const { s, cevap } = cevapBul(dosya, b.dataset.cevap);
    const reddedilen = cevap.istekler.filter(x => isIs(x) && bekliyorMu(dosya, x));
    for (const x of reddedilen) {
      x.durum = "reddedildi";
      delete ISTEK_HAL[x.id];
    }
    kaydet();
    dosyaEkrani(dosya.id)?.kayitDegisti();
    for (const x of reddedilen) await istekBildir(dosya, s, x, "ret");
  },
  desteListe(dosya, b) {
    const hal = desteHali(b.dataset.cevap);
    hal.acik = !hal.acik;
    dosyaEkrani(dosya.id)?.sohbetTazele();
  },
  desteGeri(dosya, b) {
    const { s, cevap } = cevapBul(dosya, b.dataset.cevap);
    b.disabled = true;
    topluGeriAl(dosya, cevap.istekler.filter(x => isIs(x) && x.durum === "yapildi" && x.is !== "ara").map(x => ({ s, x })));
  },
  aramaSec(dosya, b) {
    halAl(b.dataset.istek).al = b.checked;
    dosyaEkrani(dosya.id)?.sohbetTazele();
  },
  aramaTur(dosya, b) {
    halAl(b.dataset.istek).tur = b.dataset.tur;
    dosyaEkrani(dosya.id)?.sohbetTazele();
  },
  aramaHepsi(dosya, b) {
    const { s, cevap } = cevapBul(dosya, b.dataset.cevap);
    const aramalar = cevap.istekler.filter(x => x.is === "ara" && x.durum === "bekliyor");
    const kart = b.closest(".istek-kart"), izinYeri = kart.querySelector(".deste-izin > .onde") || kart;
    if (izinYeri.querySelector(".hep-yap")?.checked) izinVer("web", "oto");
    aramalariBaslat(dosya, s, cevap, aramalar);
  },
  aramaRet(dosya, b) {
    const { s, cevap } = cevapBul(dosya, b.dataset.cevap);
    for (const x of cevap.istekler.filter(y => y.is === "ara" && y.durum === "bekliyor")) ISTEK_ISLERI.istekRet(dosya, { s, x });
  }
};

// ---------- the keyboard and the size stay where they were when the chat is drawn again ----------
// the buttons that mean the same thing on different cards
const AYNI_DUGME = [["istekOnay", "istekAra", "aramaHepsi", "istekBirlestir"], ["istekRet", "aramaRet"]];
let SON_ODAK = null;          // { kart, sec }: kept while the wanted button is closed or gone
function kartOdagi() {
  const e = document.activeElement, kart = e?.closest("#liste [data-kart]");
  if (!kart) return SON_ODAK && (e === document.body || !e) ? SON_ODAK : null;
  if (e === kart) return SON_ODAK?.kart === kart.dataset.kart ? SON_ODAK : { kart: kart.dataset.kart, sec: "" };
  const { is, istek, tur, yon } = e.dataset;
  let sec = "";
  if (e.dataset.taslak) sec = `textarea[data-taslak="${e.dataset.taslak}"], input[data-taslak="${e.dataset.taslak}"]`;
  else if (is === "desteGit") sec = `[data-is=desteGit][data-yon="${yon}"]`;
  else if (is === "aramaTur" || is === "aramaSec") sec = `[data-is=${is}][data-istek="${istek}"]${tur ? `[data-tur=${tur}]` : ""}`;
  else if (is) {
    const ayni = AYNI_DUGME.find(l => l.includes(is)) || [is];
    sec = ayni.map(ad => `.deste-karar [data-is=${ad}], :not(.deste-karar) > .sira-dugme > [data-is=${ad}], [data-is=${ad}][data-cevap]`).join(", ");
  }
  return { kart: kart.dataset.kart, sec };
}
function kartOdaginiKoy(odak) {
  SON_ODAK = null;
  if (!odak) return;
  const kartlar = $$(`#liste [data-kart="${CSS.escape(odak.kart)}"]`);
  const dugme = odak.sec && kartlar.flatMap(k => $$(odak.sec, k)).find(e => !e.disabled);
  if (dugme) return dugme.focus({ preventScroll: true });
  if (!kartlar.length) return;
  SON_ODAK = odak;
  (kartlar[0].matches(".deste") ? kartlar[0] : $("button:not(:disabled)", kartlar[0]))?.focus({ preventScroll: true });
}
// the deck keeps the height of its tallest card, also after that card is decided
function desteOlcusu(liste) {
  for (const deste of $$(".deste", liste)) {
    const hal = desteHali(deste.dataset.kart);
    if (!deste.offsetWidth) continue;
    if (hal.en !== deste.offsetWidth) Object.assign(hal, { en: deste.offsetWidth, boy: {} });
    for (const sinif of [".deste-ic", ".deste-izin"]) {
      const e = $(sinif, deste);
      e.style.minHeight = (hal.boy[sinif] || 0) + "px";
      hal.boy[sinif] = e.offsetHeight;
    }
  }
}
