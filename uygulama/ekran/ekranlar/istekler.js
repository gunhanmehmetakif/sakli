// What Claude asks to do (bitti.istekler): the permissions, the cards, doing a job and taking it back.
// Board and calendar jobs are done here; a change of a document, a web search, a picture and joining two people
// are done by Python through istek_sonucu. A request: { id, is, ...fields, durum: "bekliyor" | "yapildi" | "olmadi" | "geri" | "reddedildi" }
const IZINLER = {
  web: ["İnternette arama", "Dosyayı bilmeyen ayrı bir arama. Sorguda ad varsa yine sorulur."],
  not: ["Tahtaya not ekleme", "Yeni not yazar."],
  tahta: ["Tahtayı düzenleme", "Notu değiştirir, siler, bağlar ve taşır."],
  hatirlatma: ["Hatırlatma ve süre ekleme", "Takvime kayıt yazar."],
  belge: ["Belgede değişiklik", "Gizlenmiş metinde değişiklik önerir. Asıl dosya değişmez."]
};
const izinler = () => Object.fromEntries(Object.keys(IZINLER).map(ad => [ad, VERI.ayarlar.izinler?.[ad] === "oto" ? "oto" : "sor"]));
const izinVer = (ad, deger) => { VERI.ayarlar.izinler = { ...izinler(), [ad]: deger }; };
// the jobs the screen does itself; with "oto" it does them without asking (Python does that for its own jobs)
const ISTEK_IZNI = { not: "not", not_degistir: "tahta", not_sil: "tahta", bagla: "tahta", bagi_kaldir: "tahta", yanina: "tahta", resim_aciklama: "tahta", hatirlat: "hatirlatma", sure: "hatirlatma" };

// what a card holds while the page is open: the typed text, the last error, a call on its way
const ISTEK_HAL = {};
const halAl = id => ISTEK_HAL[id] ||= {};
let TOPLU = false;          // many requests are being done one after the other: every button waits
let SON_SIRA = 0;           // the order the jobs were done in, so that they are taken back the other way round
const siraAl = () => SON_SIRA = Math.max(Date.now(), SON_SIRA + 1);
const izinAnahtari = x => x.is === "degistir" ? "belge" : x.is === "ara" ? "web" : ISTEK_IZNI[x.is];

const notTuru = tur => Object.keys(NOT_TURLERI).find(k => k === tur || NOT_TURLERI[k] === tur) || "olay";
// "9:00" and "14.30" give "09:00" and "14:30"; "" when there is no such hour
function saatOku(saat) {
  const x = String(saat || "").match(/^(\d{1,2})[:.](\d\d)/);
  return x && Number(x[1]) < 24 && Number(x[2]) < 60 ? `${iki(x[1])}:${x[2]}` : "";
}
const tarihOku = tarih => /^\d{4}-\d\d-\d\d$/.test(tarih || "") && !tarihHatasi(tarih) ? tarih : "";
// "2027-01-05" (at 09.00) or "2027-01-05T14.30"; "" when the day or the hour cannot be read
function zamanOku(zaman) {
  const [gun, saat] = String(zaman || "").split(/[T ]/), okunan = saat === undefined ? "09:00" : saatOku(saat);
  return tarihOku(gun) && okunan ? `${gun}T${okunan}` : "";
}
// a text the lawyer corrected gets the marks of the text it was made from
const isaretleriTasi = (yazilan, asil) => [...String(asil || "").matchAll(DEGER)].reduce((s, [, tur, deger]) => isaretle(s, { tur, deger }), yazilan.replace(/\{/g, "｛").replace(/\}/g, "｝"));

// ---------- the things of the board ----------
const notBul = (dosya, kimlik) => dosya.notlar.find(n => n.id === String(kimlik).replace(/^n:/, ""));
// the id as the strings and the positions of the board know it: note "x1", document "b:x1", picture "r:x1"; null when gone
function ogeKimligi(dosya, kimlik) {
  const yalin = String(kimlik).replace(/^[nbr]:/, "");
  if (notBul(dosya, yalin)) return yalin;
  if (dosyaBelgeleri(dosya.id).some(b => b.id === yalin)) return "b:" + yalin;
  if (resimBul(dosya, yalin)) return "r:" + yalin;
  return null;
}
function ogeAdi(dosya, kimlik) {
  const id = ogeKimligi(dosya, kimlik);
  if (!id) return "kaldırılmış öğe";
  if (id.startsWith("b:")) return belgeBul(id.slice(2)).ad;
  if (id.startsWith("r:")) return resimBul(dosya, id).ad;
  return kisaYaz(notBul(dosya, id).metin);
}
function kisaYaz(yazi) {
  const metin = duzYaz(yazi).split("\n")[0];
  return metin.length > 34 ? metin.slice(0, 34) + "…" : metin;
}
const bagBul = (dosya, a, b) => dosya.ipler.find(ip => ip.includes(a) && ip.includes(b));
function yerAl(dosya, id) {
  const not = dosya.notlar.find(n => n.id === id);
  return not ? [not.x, not.y] : dosya.yerler[id.replace(/^b:/, "")];
}
function yerKoy(dosya, id, x, y) {
  const not = dosya.notlar.find(n => n.id === id);
  if (not) Object.assign(not, { x, y });
  else dosya.yerler[id.replace(/^b:/, "")] = [x, y];
}

// ---------- where things stand: found in the record, so a board that is not drawn counts too ----------
const BOSLUK = 16;              // the smallest room left between two things
const satirSayisi = metin => duzYaz(metin || "").split("\n").reduce((n, s) => n + Math.max(1, Math.ceil(s.length / 20)), 0);
// an empty note gets the room of its editor
function notOlcusu(not) {
  const boy = not.boy || 1;
  return not.metin ? [196 * boy, (60 + satirSayisi(not.metin) * 20) * boy] : [236, 220];
}
// measured when it is drawn, otherwise guessed on the large side
function ogeOlcusu(dosya, id) {
  const e = $(`#ogeler[data-dosya="${dosya.id}"] > [data-oge="${id}"]`);
  if (e?.offsetWidth) return [e.offsetWidth, e.offsetHeight];
  const not = dosya.notlar.find(n => n.id === id);
  if (not) return notOlcusu(not);
  if (id === "b:hatirlatma") return [264, 130 + VERI.hatirlatmalar.filter(h => h.dosya === dosya.id).length * 60];
  if (!id.startsWith("r:")) return [130, 200];
  const resim = resimBul(dosya, id), boy = resim.boy || 1;
  return [184 * boy, 140 * boy + 70 + satirSayisi(resim.aciklama) * 20];
}
function ogeKutusu(dosya, id) {
  const [x, y] = yerAl(dosya, id) || [];
  if (x === undefined) return null;
  const [w, h] = ogeOlcusu(dosya, id);
  return { id, x, y, w, h };
}
function tahtaKutulari(dosya, haric) {
  const l = [...dosya.notlar.map(n => n.id), ...dosyaBelgeleri(dosya.id).map(b => "b:" + b.id), ...(dosya.resimler || []).map(r => "r:" + r.id), "b:hatirlatma"];
  return l.filter(id => id !== haric).map(id => ogeKutusu(dosya, id)).filter(Boolean);
}
const dolu = (l, x, y, w, h, ara) => l.some(k => x < k.x + k.w + ara && x + w + ara > k.x && y < k.y + k.h + ara && y + h + ara > k.y);
// first empty place: in the part of the board the lawyer sees, else row by row
function bosNokta(dosya, w, h, haric) {
  const l = tahtaKutulari(dosya, haric), bos = (x, y) => !dolu(l, x, y, w, h, 24);
  const q = $(`#ogeler[data-dosya="${dosya.id}"]`) && EKRANLAR.dosya.gorunenAlan();
  if (q) for (let y = q.y0 + 20; y < q.y1 - h - 20; y += 20) for (let x = q.x0 + 16; x < q.x1 - w - 16; x += 20) if (bos(x, y)) return [Math.round(x), Math.round(y)];
  for (let y = 60; ; y += 40) for (let x = 40; x < 1080; x += 40) if (bos(x, y)) return [x, y];
}
// the empty place closest to a point, null when there is none around it
function yakinNokta(l, w, h, x, y) {
  let en = null, uzak = Infinity;
  for (let b = y - 800; b <= y + 800; b += 20) for (let a = x - 800; a <= x + 800; a += 20) {
    const u = Math.hypot(a - x, b - y);
    if (u < uzak && !dolu(l, a, b, w, h, BOSLUK)) { en = [Math.round(a), Math.round(b)]; uzak = u; }
  }
  return en;
}
// the first free side of the target: right, under, left, above; else the free place closest to it
function yaninaYer(dosya, hedef, w, h, haric) {
  const k = ogeKutusu(dosya, hedef);
  if (!k) return null;
  const l = tahtaKutulari(dosya, haric);
  const yanlar = [[k.x + k.w + 24, k.y], [k.x, k.y + k.h + 24], [k.x - w - 24, k.y], [k.x, k.y - h - 24]];
  return yanlar.find(([x, y]) => !dolu(l, x, y, w, h, BOSLUK)) || yakinNokta(l, w, h, k.x, k.y);
}
// every new note comes on the board through here
function notuKoy(dosya, not, yaninda) {
  const [w, h] = notOlcusu(not);
  const [x, y] = (yaninda && yaninaYer(dosya, yaninda, w, h)) || bosNokta(dosya, w, h);
  dosya.notlar.push(Object.assign(not, { x, y }));
  dosya.sonOge = not.id;
}
// the notes that lie over another thing; of two notes the first one stays
function binenNotlar(dosya) {
  const sabit = tahtaKutulari(dosya).filter(k => !notBul(dosya, k.id));
  return dosya.notlar.filter(n => {
    const k = ogeKutusu(dosya, n.id), biner = dolu(sabit, k.x, k.y, k.w, k.h, 0);
    sabit.push(k);
    return biner;
  });
}
// moves only those, each to the closest empty place; gives where they were
function notlariAyir(dosya) {
  const sabit = tahtaKutulari(dosya).filter(k => !notBul(dosya, k.id)), eski = [];
  for (const n of dosya.notlar) {
    const k = ogeKutusu(dosya, n.id);
    const yer = dolu(sabit, k.x, k.y, k.w, k.h, 0) && yakinNokta(tahtaKutulari(dosya, n.id), k.w, k.h, k.x, k.y);
    if (yer) {
      eski.push([n, n.x, n.y]);
      [n.x, n.y] = yer;
    }
    sabit.push(ogeKutusu(dosya, n.id));
  }
  return eski;
}

// ---------- the strings a new note asks for (x.bag) ----------
const bagListesi = x => [x.bag || []].flat().map(String);
// the requests of the answer x belongs to
const ayniCevap = (dosya, x) => dosya.sohbetler.flatMap(s => s.mesajlar).find(m => m.istekler?.includes(x))?.istekler || [];
// what the note of request x is tied to now: what it names, then the added notes that name it
function notEsleri(dosya, x) {
  const istekler = ayniCevap(dosya, x);
  const ekli = y => y?.durum === "yapildi" ? notBul(dosya, y.geri?.id)?.id : null;
  const ileri = bagListesi(x).map(k => k.startsWith("i:") ? ekli(istekler.find(y => "i:" + y.id === k)) : ogeKimligi(dosya, k));
  const geri = istekler.filter(y => y !== x && y.is === "not" && bagListesi(y).includes("i:" + x.id)).map(ekli);
  return [...new Set([...ileri, ...geri])].filter(Boolean);
}
// the line of the waiting card; a target that is gone is left out
function bagSatiri(dosya, x) {
  const ad = k => {
    if (!k.startsWith("i:")) return ogeKimligi(dosya, k) && ogeAdi(dosya, k);
    const y = ayniCevap(dosya, x).find(y => "i:" + y.id === k);
    if (y?.durum === "bekliyor") return kisaYaz(y.metin || "");
    return y?.durum === "yapildi" && notBul(dosya, y.geri.id) ? ogeAdi(dosya, y.geri.id) : null;
  };
  const adlar = bagListesi(x).map(ad).filter(Boolean);
  return adlar.length ? `<p class="kart-bag">Bağlanacak: ${kac(adlar.join(", "))}</p>` : "";
}

// ---------- doing a job of the screen: { geri: what is needed to take it back } or { neden: why not } ----------
const OGE_YOK = "Öğe artık tahtada yok.";
function ikiOge(dosya, x) {
  const a = ogeKimligi(dosya, x.a), b = ogeKimligi(dosya, x.b);
  return a && b && a !== b ? [a, b] : null;
}
const EKRAN_ISLERI = {
  not(dosya, x) {
    if (!x.metin) return { neden: "Not boş." };
    const not = { id: yeniId(), tur: notTuru(x.tur), metin: x.metin, ai: true };
    const esler = notEsleri(dosya, x);
    notuKoy(dosya, not, esler[0]);
    for (const es of esler) if (!bagBul(dosya, not.id, es)) dosya.ipler.push([not.id, es]);
    return { geri: { id: not.id } };
  },
  not_degistir(dosya, x) {
    const not = notBul(dosya, x.not);
    if (!not) return { neden: OGE_YOK };
    const geri = { id: not.id, metin: not.metin, ai: !!not.ai };
    x.eski = not.metin;
    Object.assign(not, { metin: x.metin, ai: true });
    return { geri };
  },
  not_sil(dosya, x) {
    const not = notBul(dosya, x.not);
    if (!not) return { neden: OGE_YOK };
    const geri = { not, sira: dosya.notlar.indexOf(not), ipler: dosya.ipler.filter(ip => ip.includes(not.id)) };
    x.eski = not.metin;
    dosya.notlar.splice(geri.sira, 1);
    dosya.ipler = dosya.ipler.filter(ip => !ip.includes(not.id));
    return { geri };
  },
  bagla(dosya, x) {
    const iki = ikiOge(dosya, x);
    if (!iki) return { neden: OGE_YOK };
    if (bagBul(dosya, ...iki)) return { neden: "Bu iki öğe zaten bağlı." };
    dosya.ipler.push(iki);
    return { geri: { a: iki[0], b: iki[1] } };
  },
  bagi_kaldir(dosya, x) {
    const iki = ikiOge(dosya, x), ip = iki && bagBul(dosya, ...iki);
    if (!ip) return { neden: iki ? "Bu iki öğe bağlı değil." : OGE_YOK };
    dosya.ipler = dosya.ipler.filter(i => i !== ip);
    return { geri: { ip } };
  },
  yanina(dosya, x) {
    const iki = ikiOge(dosya, x);
    if (!iki) return { neden: OGE_YOK };
    const [a, b] = iki, eski = yerAl(dosya, a), [w, h] = ogeOlcusu(dosya, a);
    const [yx, yy] = yaninaYer(dosya, b, w, h, a) || bosNokta(dosya, w, h, a);
    yerKoy(dosya, a, yx, yy);
    return { geri: { id: a, yer: eski } };
  },
  resim_aciklama(dosya, x) {
    const resim = resimBul(dosya, x.resim);
    if (!resim) return { neden: OGE_YOK };
    const geri = { id: resim.id, aciklama: resim.aciklama };
    x.eski = resim.aciklama;
    resim.aciklama = x.metin;
    return { geri };
  },
  hatirlat(dosya, x) {
    const zaman = zamanOku(x.zaman);
    if (!zaman || !x.metin) return { neden: "Tarih okunamadı." };
    if (zamanGectiMi(zaman)) return { neden: "Bu zaman geçti." };
    const h = { id: yeniId(), dosya: dosya.id, metin: duzYaz(x.metin), zaman, neden: "", bitti: false };
    VERI.hatirlatmalar.push(h);
    return { geri: { id: h.id } };
  },
  sure(dosya, x) {
    const tarih = tarihOku(x.tarih);
    if (!tarih || !x.ad) return { neden: "Tarih okunamadı." };
    const sure = { id: yeniId(), dosya: dosya.id, is: duzYaz(x.ad), tarih, saat: saatOku(x.saat), tur: "sure", kaynak: belgeBul(x.belge)?.ad || "", bitti: false };
    VERI.sureler.push(sure);
    return { geri: { id: sure.id } };
  }
};
// takes one job of the screen back; what is gone meanwhile stays gone
function ekranIsiniGeriAl(dosya, x) {
  const geri = x.geri || { id: x.kayit };        // old records hold only the id of what was added
  if (x.is === "not") {
    dosya.notlar = dosya.notlar.filter(n => n.id !== geri.id);
    dosya.ipler = dosya.ipler.filter(ip => !ip.includes(geri.id));
  }
  if (x.is === "not_degistir") Object.assign(notBul(dosya, geri.id) || {}, { metin: geri.metin, ai: geri.ai });
  if (x.is === "not_sil" && !notBul(dosya, geri.not.id)) {
    dosya.notlar.splice(geri.sira, 0, geri.not);
    dosya.ipler.push(...geri.ipler);
  }
  if (x.is === "bagla") dosya.ipler = dosya.ipler.filter(ip => !(ip.includes(geri.a) && ip.includes(geri.b)));
  if (x.is === "bagi_kaldir" && !bagBul(dosya, ...geri.ip)) dosya.ipler.push(geri.ip);
  if (x.is === "yanina" && geri.yer && ogeKimligi(dosya, geri.id)) yerKoy(dosya, geri.id, ...geri.yer);
  if (x.is === "resim_aciklama") Object.assign(resimBul(dosya, geri.id) || {}, { aciklama: geri.aciklama });
  if (x.is === "hatirlat") VERI.hatirlatmalar = VERI.hatirlatmalar.filter(h => h.id !== geri.id);
  if (x.is === "sure") VERI.sureler = VERI.sureler.filter(s => s.id !== geri.id);
}
const ISTEK_HABERI = { not: "Not tahtaya eklendi.", not_degistir: "Not değiştirildi.", not_sil: "Not silindi.", bagla: "Bağlandı.", bagi_kaldir: "Bağ kaldırıldı.", yanina: "Yan yana kondu.", resim_aciklama: "Resmin açıklaması yazıldı.", hatirlat: "Hatırlatma eklendi.", sure: "Süre eklendi." };

const istekBildir = (dosya, s, x, karar, ek = null) => cagir("istek_sonucu", dosya.id, s.id, x.id, karar, ek);
function istekOnayla(dosya, s, x, sessiz = false) {
  const sonuc = EKRAN_ISLERI[x.is](dosya, x);
  x.durum = sonuc.neden ? "olmadi" : "yapildi";
  if (sonuc.neden) {
    x.neden = sonuc.neden;
    kaydet();
    return istekBildir(dosya, s, x, "ret");
  }
  x.geri = sonuc.geri;
  x.sira = siraAl();
  kaydet();
  istekBildir(dosya, s, x, "onay");
  if (!sessiz) haber(ISTEK_HABERI[x.is], () => istekGeriAl(dosya, s, x));
}
// true when the job is taken back; a search or a look at a picture cannot be
async function istekGeriAl(dosya, s, x, sessiz = false) {
  if (x.durum !== "yapildi" || x.is === "ara" || x.is === "resim_iste") return false;
  if (x.is === "degistir") return degisiklikKartiGeriAl(dosya, s, x, sessiz);
  if (x.is === "birlestir") return birlestirmeGeriAl(dosya, s, x, sessiz);
  if (x.is === "ogren" || x.is === "unut") {          // Python did it, so Python takes it back
    if (!(await istekBildir(dosya, s, x, "ret"))?.tamam) {
      haber("Geri alınamadı. Yeniden deneyin.");
      return false;
    }
  } else {
    ekranIsiniGeriAl(dosya, x);
    istekBildir(dosya, s, x, "ret");
  }
  x.durum = "geri";
  kaydet();
  dosyaEkrani(dosya.id)?.kayitDegisti();
  return true;
}

// ---------- the answer that goes on by itself: after a web search or a picture ----------
function devamHazirla(dosya, s, mesajId, is, kuyruk = []) {
  const cevap = { kim: "yz", gercek: true, devam: true, id: mesajId, hal: "akiyor", metin: [], kaynaklar: [], istekler: [] };
  const sirada = s.mesajlar.indexOf(kuyruk.find(n => n.s === s)?.m);      // it stands before the waiting questions
  s.mesajlar.splice(sirada < 0 ? s.mesajlar.length : sirada, 0, cevap);
  const soz = is === "web" ? "İnternette arıyorum." : "Bir düşüneyim.";
  return SUREC[dosya.id] = { gercek: true, sohbet: s.id, soru: null, cevap, kuyruk, mesajId, basladi: Date.now(), soz, is };
}
// Python searches on its own after an allowed query; the id of that answer comes with its first event
function aramaSurer(dosya, s, is) {
  devamHazirla(dosya, s, yeniId(), "web", is?.kuyruk).bekleDevam = true;
  kaydet();
  sohbetiCiz(dosya);
}
function devamEslestir(dosya, s, o) {
  const is = SUREC[dosya.id];
  if (s.mesajlar.some(m => m.id === o.mesajId)) return;
  if (is?.bekleDevam && is.sohbet === s.id) {
    is.mesajId = is.cevap.id = o.mesajId;
    is.bekleDevam = false;
  } else if (!is && o.olay === "is") devamHazirla(dosya, s, o.mesajId, o.is);
  else return;
  sohbetiCiz(dosya);
}
// approves a job whose answer goes on; gives the answer of the bridge, null when another answer is running.
// digerleri are done together with it, vazgecilen are refused with it (several searches)
async function devamIste(dosya, s, x, ek, is, digerleri = [], vazgecilen = []) {
  if (SUREC[dosya.id]) {
    haber("Önce cevabın bitmesini bekleyin.");
    return null;
  }
  const mesajId = yeniId(), yeni = devamHazirla(dosya, s, mesajId, is);
  for (const y of [x, ...digerleri]) y.durum = "yapildi";
  for (const y of vazgecilen) y.durum = "reddedildi";
  sohbetiCiz(dosya);
  const r = await istekBildir(dosya, s, x, "onay", { ...ek, mesajId });
  if (r?.tamam) {
    kaydet();
    return r;
  }
  for (const y of [x, ...digerleri, ...vazgecilen]) y.durum = "bekliyor";
  if (SUREC[dosya.id] === yeni) {
    s.mesajlar.splice(s.mesajlar.indexOf(yeni.cevap), 1);
    delete SUREC[dosya.id];
  }
  kaydet();
  return r || { tamam: false };
}

// ---------- web search ----------
const ARAMA_HATALARI = {
  secim: "Sorguda ad var. Nasıl aranacağını seçin.", bos: "Aranacak bir söz kalmadı. Sorguyu yazın.", cok_arama: "Bir mesajdan sonra en çok 5 arama yapılır.",
  mesgul: "Bu dosyada başka bir cevap hazırlanıyor. Bitince yeniden deneyin.", kurulu_degil: "Bu bilgisayarda Claude bulunamadı.",
  acik_kaldi: "Gizlenmesi gereken bir bilgi açık kalmış, aranmadı.", hazir_degil: "Tarama henüz hazır değil. Biraz sonra yeniden deneyin."
};
const aramaHatasi = r => r.hata === "cok_arama" && r.kalan !== undefined ? `Bu mesajdan sonra en çok ${r.kalan} arama daha yapılabilir.` : ARAMA_HATALARI[r.hata] || "Arama başlatılamadı. Yeniden deneyin.";
// what goes with one search; null when its box is empty. tur: "" for a query without a name, "adsiz" or "gercek" for one with a name
function aramaEki(x, tur) {
  const yazilan = ISTEK_HAL[x.id]?.metin, ek = tur ? { sorgu: tur } : {};
  if (yazilan !== undefined && !yazilan.trim()) return null;
  // a rewritten query goes every time: Python still holds the first one
  if (x.duzeltildi || (yazilan !== undefined && yazilan !== duzYaz(x.sorgu))) ek.metin = isaretleriTasi(yazilan ?? duzYaz(x.sorgu), x.sorgu);
  return ek;
}
function arandi(x, ek) {
  x.sorgu = ek.metin || x.sorgu;
  x.adsizArandi = ek.sorgu === "adsiz";
}
// Python says the query still has a name: the card asks how to search it
function secimSor(x, ek) {
  Object.assign(x, { etiketli: true, adsiz: ek.metin ? null : x.adsiz });
  if (ek.metin) Object.assign(x, { sorgu: ek.metin, duzeltildi: true });
  delete halAl(x.id).tur;
}
async function aramaBaslat(dosya, { s, cevap, x }, tur) {
  const hal = halAl(x.id), ek = aramaEki(x, tur);
  if (!ek) return haber("Aranacak sözü yazın.");
  delete hal.hata;
  const r = await devamIste(dosya, s, x, ek, "web");
  if (!r) return;
  if (r.tamam) {
    arandi(x, ek);
    delete ISTEK_HAL[x.id];
  } else {
    if (r.hata === "secim") secimSor(x, ek);
    hal.hata = aramaHatasi(r);
    desteHali(cevap.id).kart = "ara";
  }
  kaydet();
  sohbetiCiz(dosya);
}
// the searches of one answer go together with one approval; the unticked ones are refused
async function aramalariBaslat(dosya, s, cevap, aramalar) {
  const secilen = aramalar.filter(x => ISTEK_HAL[x.id]?.al !== false);
  const vazgecilen = aramalar.filter(x => !secilen.includes(x));
  const hal = desteHali(cevap.id), ekler = [];
  delete hal.hata;
  for (const x of secilen) {
    delete halAl(x.id).hata;
    const ek = aramaEki(x, x.etiketli ? halAl(x.id).tur : "");
    if (!ek) {
      halAl(x.id).hata = "Aranacak sözü yazın.";
      return dosyaEkrani(dosya.id)?.sohbetTazele();
    }
    ekler.push(ek);
  }
  if (!secilen.length) return;
  const digerleri = secilen.slice(1).map((x, i) => ({ id: x.id, ...ekler[i + 1] }));
  const ek = { ...ekler[0], digerleri, vazgecilen: vazgecilen.map(x => x.id) };
  const r = await devamIste(dosya, s, secilen[0], ek, "web", secilen.slice(1), vazgecilen);
  if (!r) return;
  if (r.tamam) {
    secilen.forEach((x, i) => arandi(x, ekler[i]));
    for (const x of aramalar) delete ISTEK_HAL[x.id];
  } else {
    const i = secilen.findIndex(x => x.id === r.istek);
    if (i < 0) hal.hata = aramaHatasi(r);
    else {
      if (r.hata === "secim") secimSor(secilen[i], ekler[i]);
      halAl(secilen[i].id).hata = aramaHatasi(r);
    }
    hal.kart = "ara";
  }
  kaydet();
  sohbetiCiz(dosya);
}
async function siteAc(adres) {
  if (!(await cagir("baglanti_ac", adres))?.tamam) haber("Bağlantı açılamadı.");
}
// the pages the search opened; "site 1" in the text is the first one
function siteListesi(m, i) {
  if (!m.siteler?.length) return "";
  const satirlar = m.siteler.map((adres, n) => `<li value="${n + 1}"><button class="site" data-is="site" data-i="${i}" data-n="${n}" title="Tarayıcıda aç">${kac(adres)}</button></li>`).join("");
  return `<div class="siteler"><strong>Girilen siteler</strong><ol>${satirlar}</ol></div>`;
}

// ---------- letting Claude see a picture ----------
const RESIM_HATALARI = { bulunamadi: "Resim bulunamadı.", bozuk: "Resim açılamadı.", mesgul: "Bu dosyada başka bir cevap hazırlanıyor. Bitince yeniden deneyin.", kurulu_degil: "Bu bilgisayarda Claude bulunamadı." };
async function resmiGoster(dosya, { s, cevap, x }) {
  const resim = resimBul(dosya, x.resim), hal = halAl(x.id);
  if (!resim) {
    Object.assign(x, { durum: "olmadi", neden: "Resim artık tahtada yok." });
    istekBildir(dosya, s, x, "ret");
    kaydet();
    return sohbetiCiz(dosya);
  }
  delete hal.hata;
  const r = await devamIste(dosya, s, x, {}, "dusun");
  if (!r) return;
  if (r.tamam) resim.izin = true;
  else {
    hal.hata = RESIM_HATALARI[r.hata] || "Resim gösterilemedi. Yeniden deneyin.";
    desteHali(cevap.id).kart = String(x.id);
  }
  kaydet();
  dosyaEkrani(dosya.id)?.kayitDegisti();
}

// ---------- joining two people ----------
const BIRLESTIRME_HATALARI = { uymuyor: "Bu iki kişi artık birleştirilemiyor.", acik_kaldi: "Bir bilgi açık kalacaktı, birleştirilmedi.", mesgul: "Bu dosyada başka bir cevap hazırlanıyor. Bitince yeniden deneyin." };
const kisiEtiketi = (etiket, kisi) => etiket === kisi || etiket.startsWith(kisi + "_");
async function birlestir(dosya, { s, x }, kalan, sessiz) {
  const hal = halAl(x.id), onceki = { ...dosya.etiketler };
  if (hal.bekliyor) return;
  hal.bekliyor = true;
  const r = await istekBildir(dosya, s, x, "onay", { kalan });
  hal.bekliyor = false;
  if (!r?.tamam) {
    hal.hata = BIRLESTIRME_HATALARI[r?.hata] || "Birleştirilemedi. Yeniden deneyin.";
    return sohbetiCiz(dosya);
  }
  // the old labels of the joined person go; the ones that stay come with the answer or with the next message
  const giden = kalan === x.etiketA ? x.etiketB : x.etiketA;
  dosya.etiketler = Object.fromEntries(Object.entries(dosya.etiketler || {}).filter(([, etiket]) => !kisiEtiketi(etiket, giden)));
  etiketleriYaz(r.etiketler);
  Object.assign(x, { durum: "yapildi", onceki, kalan, sira: siraAl() });
  delete ISTEK_HAL[x.id];
  kaydet();
  dosyaEkrani(dosya.id)?.etiketDegisti();
  if (!sessiz) haber("İki kişi birleştirildi.", () => birlestirmeGeriAl(dosya, s, x));
}
async function birlestirmeGeriAl(dosya, s, x, sessiz = false) {
  if (x.durum !== "yapildi") return false;
  const soyle = yazi => { if (!sessiz) haber(yazi); return false; };
  const sonraki = dosya.sohbetler.some(c => c.mesajlar.some(m => m.istekler?.some(y => y.is === "birlestir" && y.durum === "yapildi" && y.sira > x.sira)));
  if (sonraki) return soyle("Önce sonraki birleştirmeyi geri alın.");
  const r = await cagir("birlestirme_geri_al", dosya.id);
  if (!r?.tamam) return soyle(r?.hata === "mesgul" ? BIRLESTIRME_HATALARI.mesgul : "Geri alınamadı.");
  dosya.etiketler = { ...x.onceki };
  etiketleriYaz(r.etiketler);
  x.durum = "geri";
  delete x.onceki;
  istekBildir(dosya, s, x, "ret");
  kaydet();
  dosyaEkrani(dosya.id)?.etiketDegisti();
  return true;
}

// ---------- the cards ----------
const istekSatiri = (yazi, dugmeler = "") => `<p class="istek-satiri">${yazi} ${dugmeler}</p>`;
const istekDugme = (x, is, yazi, sinif = "", ek = "") => `<button class="dugme ${sinif} kucuk" data-is="${is}" data-istek="${kac(x.id)}" ${TOPLU || ISTEK_HAL[x.id]?.bekliyor ? "disabled" : ""} ${ek}>${yazi}</button>`;
// what the box allows from now on, said by its own name
const HEP_YAZILARI = { not: "Not eklemeyi hep yap", tahta: "Tahta düzenlemeyi hep yap", hatirlatma: "Süre ve hatırlatma eklemeyi hep yap", belge: "Belgede değişikliği hep yap", web: "İnternette aramayı hep yap" };
const hepYap = izin => `<label class="isaret"><input type="checkbox" class="hep-yap">${HEP_YAZILARI[izin]}</label>${izin === "tahta" ? `<small class="hep-kapsam">Not değiştirme, silme, bağlama ve taşımayı kapsar.</small>` : ""}`;
const hataYazisi = hata => hata ? `<p class="istek-hata" role="alert">${kac(hata)}</p>` : "";
const kartHatasi = x => hataYazisi(ISTEK_HAL[x.id]?.hata);
// a search and a picture start an answer of their own, so they wait while one is being written
const mesgulNotu = dosya => SUREC[dosya.id] ? `<p class="fark-not">Başka bir cevap hazırlanıyor. Bitince açılır.</p>` : "";
const mesgulKapali = dosya => SUREC[dosya.id] ? "disabled" : "";
const istekKarti = (baslik, ic) => `<section class="oneri-kart istek-kart" aria-label="${baslik}"><strong>${baslik}</strong>${ic}</section>`;
// a waiting request: { baslik, ic, izin: the "hep yap" box, dugmeler }; alone it is a card, with others it goes in the deck
const kartHtml = p => istekKarti(p.baslik, `${p.ic}${p.izin || ""}<div class="sira-dugme">${p.dugmeler}</div>`);

// { baslik, ic, onay: the word on the button, okunur: false when the request cannot be done as it is }
const KART_ICERIGI = {
  not: (dosya, x, yaz) => ({ baslik: "Tahtaya not eklemek istiyor", onay: "Ekle", okunur: !!x.metin, ic: `<p><strong>${NOT_TURLERI[notTuru(x.tur)]} notu:</strong> ${yaz(x.metin || "")}</p>${bagSatiri(dosya, x)}` }),
  not_degistir: (dosya, x, yaz) => ({ baslik: "Notu değiştirmek istiyor", onay: "Değiştir", ic: eskiYeni(x.eski ?? notBul(dosya, x.not)?.metin, x.metin, yaz) }),
  not_sil: (dosya, x, yaz) => ({ baslik: "Notu silmek istiyor", onay: "Sil", ic: `<p>${yaz(x.eski ?? notBul(dosya, x.not)?.metin ?? "Bu not artık tahtada yok.")}</p>` }),
  bagla: (dosya, x) => ({ baslik: "İki öğeyi bağlamak istiyor", onay: "Bağla", ic: ikiAd(dosya, x, "ile") }),
  bagi_kaldir: (dosya, x) => ({ baslik: "Bağı kaldırmak istiyor", onay: "Bağı kaldır", ic: ikiAd(dosya, x, "ile") }),
  yanina: (dosya, x) => ({ baslik: "Bir öğeyi taşımak istiyor", onay: "Taşı", ic: ikiAd(dosya, x, "yanına konacak:") }),
  resim_aciklama: (dosya, x, yaz) => ({ baslik: "Resme açıklama yazmak istiyor", onay: "Yaz", ic: `<p><strong>${kac(resimBul(dosya, x.resim)?.ad || "Kaldırılmış resim")}</strong></p>${eskiYeni(x.eski ?? resimBul(dosya, x.resim)?.aciklama, x.metin, yaz)}` }),
  hatirlat: (dosya, x, yaz) => {
    const zaman = zamanOku(x.zaman), gecti = !!zaman && zamanGectiMi(zaman);
    return { baslik: "Hatırlatma eklemek istiyor", onay: "Ekle", okunur: !!(zaman && x.metin) && !gecti, ic: `<p>${yaz(x.metin || "")}</p><p><strong>${zaman ? zamanYaz(zaman) : "Tarih okunamadı"}</strong></p>${gecti ? "<p>Bu zaman geçti, hatırlatma eklenemez.</p>" : ""}` };
  },
  sure: (dosya, x, yaz) => {
    const tarih = tarihOku(x.tarih), b = belgeBul(x.belge);
    const uyari = tarih && kalanGun(tarih) < 0 ? "Bu tarih geçmiş görünüyor." : "Tarihi ve tatilleri siz kontrol edin. Yapay zekâ yanılabilir.";
    return { baslik: "Süre eklemek istiyor, onayınızı bekliyor", onay: "Ekle", okunur: !!(tarih && x.ad), ic: `<p>${yaz(x.ad || "")}</p><p><strong>${tarih ? tamTarih(tarih) : "Tarih okunamadı"}</strong>${saatOku(x.saat) ? " " + saatOku(x.saat) : ""}</p>${b ? `<p>Kaynak: ${kac(b.ad)}</p>` : ""}<p>${uyari}</p>` };
  }
};
const eskiYeni = (eski, yeni, yaz) => `<p class="eski-yeni">${eski ? `<span>Eski: ${yaz(eski)}</span>` : ""}<span>Yeni: <strong>${yaz(yeni || "")}</strong></span></p>`;
const ikiAd = (dosya, x, ara) => `<p><strong>${kac(ogeAdi(dosya, x.a))}</strong> ${ara} <strong>${kac(ogeAdi(dosya, x.b))}</strong></p>`;

function ekranParcalari(dosya, x, yaz) {
  const kart = KART_ICERIGI[x.is](dosya, x, yaz), okunur = kart.okunur !== false;
  return { baslik: kart.baslik, ic: kart.ic, izin: okunur ? hepYap(izinAnahtari(x)) : "", dugmeler: istekDugme(x, "istekRet", "Vazgeç") + (okunur ? istekDugme(x, "istekOnay", kart.onay, "ana") : "") };
}
function ekranKarti(dosya, x, yaz) {
  const ozet = yaz(x.metin || x.ad || x.eski || "");
  if (x.durum === "yapildi") return istekSatiri(`${ISTEK_HABERI[x.is]} ${ozet}`, istekDugme(x, "istekGeri", "Geri al", "bag"));
  if (x.durum === "reddedildi") return istekSatiri("Vazgeçtiniz, hiçbir şey değişmedi.");
  if (x.durum === "geri") return istekSatiri("Geri alındı.");
  if (x.durum === "olmadi") return istekSatiri(`Yapılamadı, hiçbir şey değişmedi. ${kac(x.neden || "")}`);
  if (dosya.arsiv) return istekSatiri(`${KART_ICERIGI[x.is](dosya, x, yaz).baslik}. Dosya arşivde, yapılamaz.`);
  return kartHtml(ekranParcalari(dosya, x, yaz));
}
const belgeGorDugmesi = x => belgeBul(x.belge) ? istekDugme(x, "istekBelge", "Belgede gör", "ikincil") : "";
const belgeYeri = x => belgeBul(x.belge) ? `${kac(belgeBul(x.belge).ad)}, satır ${x.satir || "?"}` : "Kaldırılmış belge";
function degisiklikParcalari(dosya, x, yaz) {
  const satirlar = gorunenSatirlar(x, belgeBul(x.belge));
  return { baslik: "Belgede değişiklik öneriyor", ic: `<p>${belgeYeri(x)}</p>${farkHtml(x, satirlar.eski, satirlar.yeni, yaz)}${degisiklikNotu(x)}${kartHatasi(x)}`, izin: hepYap("belge"), dugmeler: belgeGorDugmesi(x) + degisiklikDugmeleri(x) };
}
function degisiklikKarti(dosya, x, yaz) {
  const yer = belgeYeri(x), goster = belgeGorDugmesi(x);
  if (x.durum === "yapildi") return istekSatiri(`Değişiklik yapıldı: ${yer}.`, goster + istekDugme(x, "istekGeri", "Geri al", "bag"));
  if (x.durum === "reddedildi") return istekSatiri("Değişiklikten vazgeçtiniz.");
  if (x.durum === "geri") return istekSatiri("Değişiklik geri alındı.", goster);
  if (x.durum === "olmadi" || !belgeBul(x.belge)) return istekSatiri("Değişiklik yapılamadı: belgede o satır bulunamadı.");
  if (dosya.arsiv) return istekSatiri(`${yer} için değişiklik önerdi. Dosya arşivde, yapılamaz.`, goster);
  return kartHtml(degisiklikParcalari(dosya, x, yaz));
}
// null: the query was rewritten, what stays without the name is not known yet
const adsizYazisi = (x, yaz) => x.adsiz ? `<p>Adı çıkarınca: ${yaz(x.adsiz)}</p>` : x.adsiz === "" ? "<p>Ad çıkınca aranacak söz kalmıyor. Yanına bir konu yazın ya da gerçek adla arayın.</p>" : "";
const sorguYazisi = x => ISTEK_HAL[x.id]?.metin ?? duzYaz(x.sorgu || "");
function aramaParcalari(dosya, x, yaz) {
  const kutu = `<label class="alan"><span>Aranacak söz</span><input class="girdi" data-taslak="${kac(x.id)}" data-alan="metin" value="${kac(sorguYazisi(x))}" autocomplete="off"></label>`;
  const vazgec = istekDugme(x, "istekRet", "Vazgeç"), kapali = mesgulKapali(dosya);
  const baslik = "İnternette aramak istiyor", alt = kartHatasi(x) + mesgulNotu(dosya);
  if (!x.etiketli) return { baslik, ic: kutu + alt, izin: hepYap("web"), dugmeler: vazgec + istekDugme(x, "istekAra", "Ara", "ana", kapali) };
  const gercek = istekDugme(x, "istekAra", "Gerçek adla ara", "ikincil", `data-sorgu="gercek" ${kapali}`);
  return { baslik, ic: kutu + adsizYazisi(x, yaz) + alt, dugmeler: `${istekDugme(x, "istekAra", "Adı çıkararak ara", "ana", `data-sorgu="adsiz" ${kapali}`)}<span class="uyarili">${gercek}<small>Ad internete gider</small></span>${vazgec}` };
}
function aramaKarti(dosya, x, yaz) {
  if (x.durum === "yapildi") return istekSatiri(`İnternette arandı${x.adsizArandi ? ", adlar çıkarıldı" : ""}: ${yaz(x.sorgu || "")}`);
  if (x.durum === "reddedildi") return istekSatiri("Aramadan vazgeçtiniz.");
  if (x.durum === "olmadi") return istekSatiri(`Arama yapılamadı. ${ARAMA_HATALARI.cok_arama}`);
  if (dosya.arsiv) return istekSatiri("İnternette arama istedi. Dosya arşivde, yapılamaz.");
  return kartHtml(aramaParcalari(dosya, x, yaz));
}
const kisiAdi = (x, etiket) => kac(duzYaz((etiket === x.etiketA ? x.a : x.b) || ""));
function birlestirmeParcalari(dosya, x) {
  const sec = etiket => istekDugme(x, "istekBirlestir", kisiAdi(x, etiket), "ikincil", `data-kalan="${kac(etiket)}"`);
  return { baslik: "Aynı kişi mi? Doğru yazılış hangisi?", ic: `<p>${kisiAdi(x, x.etiketA)} ve ${kisiAdi(x, x.etiketB)}</p>${kartHatasi(x)}`, dugmeler: sec(x.etiketA) + sec(x.etiketB) + istekDugme(x, "istekRet", "Farklı kişiler") };
}
function birlestirmeKarti(dosya, x) {
  if (x.durum === "yapildi") return istekSatiri(`Birleştirildi: doğru yazılış ${kisiAdi(x, x.kalan)}.`, istekDugme(x, "istekGeri", "Geri al", "bag"));
  if (x.durum === "reddedildi") return istekSatiri("Farklı kişiler olarak kaldı.");
  if (x.durum === "geri") return istekSatiri("Birleştirme geri alındı.");
  if (x.durum === "olmadi") return istekSatiri("Birleştirilemedi.");
  if (dosya.arsiv) return istekSatiri("İki kişiyi birleştirmek istedi. Dosya arşivde, yapılamaz.");
  return kartHtml(birlestirmeParcalari(dosya, x));
}
function resimParcalari(dosya, x) {
  const resim = resimBul(dosya, x.resim);
  return { baslik: "Bir resme bakmak istiyor", ic: `<figure class="kart-resim">${resimImg(resim)}<figcaption>${kac(resim.ad)}</figcaption></figure><p>${RESIM_UYARISI}</p>${kartHatasi(x)}${mesgulNotu(dosya)}`, dugmeler: istekDugme(x, "istekRet", "Hayır") + istekDugme(x, "istekOnay", "Bu resme bakabilir", "ana", mesgulKapali(dosya)) };
}
function resimKarti(dosya, x) {
  const resim = resimBul(dosya, x.resim);
  if (x.durum === "yapildi") return istekSatiri(`Resme bakmasına izin verdiniz: ${kac(resim?.ad || "")}`);
  if (x.durum === "reddedildi") return istekSatiri("Resme bakmasına izin vermediniz.");
  if (x.durum === "olmadi" || !resim) return istekSatiri(`Resim gösterilemedi. ${kac(x.neden || "Resim artık tahtada yok.")}`);
  if (dosya.arsiv) return istekSatiri("Bir resme bakmak istedi. Dosya arşivde, yapılamaz.");
  return kartHtml(resimParcalari(dosya, x));
}
// what Claude learned or forgot: done without asking, taken back with one touch
function ogrenmeSatiri(x, yaz) {
  const unut = x.is === "unut";
  if (x.durum === "olmadi") return istekSatiri(unut ? "Unutulacak bilgi bulunamadı." : "Öğrenilemedi.");
  if (x.durum === "geri") return istekSatiri(unut ? "Geri alındı, unutulmadı." : "Geri alındı, öğrenilmedi.");
  return istekSatiri(`${unut ? "Unuttu" : "Öğrendi"}: ${x.metin ? yaz(x.metin) : "eski bir bilgi"}`, istekDugme(x, "istekGeri", "Geri al", "bag"));
}
const PYTHON_KARTLARI = { degistir: degisiklikKarti, ara: aramaKarti, birlestir: birlestirmeKarti, resim_iste: resimKarti };
function istekHtml(dosya, x, yaz) {
  if (x.is === "ogren" || x.is === "unut") return ogrenmeSatiri(x, yaz);
  if (TASLAK_ISTEKLERI.includes(x.is)) return taslakKarti(dosya, x);          // done without asking: never in the deck
  if (PYTHON_KARTLARI[x.is]) return PYTHON_KARTLARI[x.is](dosya, x, yaz);
  if (KART_ICERIGI[x.is]) return ekranKarti(dosya, x, yaz);
  return istekSatiri("Bir istek okunamadı.");
}

// ---------- the buttons of the cards, in the chat and in the open document ----------
function istekBul(dosya, id) {
  for (const s of dosya.sohbetler) for (const cevap of s.mesajlar) {
    const x = cevap.istekler?.find(y => String(y.id) === id);
    if (x) return { s, cevap, x };
  }
}
const ISTEK_ISLERI = {
  istekOnay(dosya, yer, dugme) {
    const { s, x } = yer;
    if (x.durum !== "bekliyor" || ISTEK_HAL[x.id]?.bekliyor) return;
    const kart = dugme.closest(".istek-kart"), destede = !!dugme.closest(".deste");
    const izinYeri = kart?.querySelector(".deste-izin > .onde") || kart;      // in a deck only the box of the front card counts
    const hep = izinYeri?.querySelector(".hep-yap")?.checked;
    for (const b of dugme.closest(".sira-dugme")?.children || []) b.disabled = true;
    if (hep) {
      izinVer(izinAnahtari(x), "oto");
      const ayni = ayniIzinliler(dosya, s, izinAnahtari(x));
      if (ayni.length > 1) return hepYapUygula(dosya, x, ayni);
    }
    if (x.is === "degistir") return degisiklikOnayla(dosya, yer);
    if (x.is === "resim_iste") return resmiGoster(dosya, yer);
    istekOnayla(dosya, s, x, destede);
    kaydet();
    dosyaEkrani(dosya.id)?.istekGosterildi(x);
  },
  istekRet(dosya, { s, x }) {
    if (x.durum !== "bekliyor" || ISTEK_HAL[x.id]?.bekliyor) return;
    x.durum = "reddedildi";
    delete ISTEK_HAL[x.id];
    istekBildir(dosya, s, x, "ret");
    kaydet();
    dosyaEkrani(dosya.id)?.kayitDegisti();
  },
  istekGeri: (dosya, { s, x }) => istekGeriAl(dosya, s, x),
  istekAra(dosya, yer, dugme) {
    if (yer.x.durum !== "bekliyor") return;
    const kart = dugme.closest(".istek-kart"), izinYeri = kart.querySelector(".deste-izin > .onde") || kart;
    if (!dugme.dataset.sorgu && izinYeri.querySelector(".hep-yap")?.checked) izinVer("web", "oto");
    aramaBaslat(dosya, yer, dugme.dataset.sorgu || "");
  },
  istekBirlestir(dosya, yer, dugme) {
    if (yer.x.durum !== "bekliyor") return;
    const destede = !!dugme.closest(".deste");
    for (const b of dugme.closest(".sira-dugme").children) b.disabled = true;
    birlestir(dosya, yer, dugme.dataset.kalan, destede);
  },
  istekDuzelt(dosya, { x }) {
    const hal = halAl(x.id);
    if (hal.duzelt === undefined) hal.duzelt = duzYaz(x.yeniSatir);
    else delete hal.duzelt;
    dosyaEkrani(dosya.id)?.kayitDegisti();
    $(`[data-taslak="${x.id}"]`)?.focus();
  },
  istekBelge: (dosya, { x }) => git("dosya", { id: dosya.id, belge: x.belge, satir: x.satir })
};
// ---------- what Claude learned about this file ----------
const OGRENILEN = {};           // for each file: { id: text }, read before a message so that a forgotten one can be named
async function ogrenilenleriAl(dosya) {
  const r = await cagir("ogrenilen_listesi", dosya.id);
  if (r?.liste) OGRENILEN[dosya.id] = Object.fromEntries(r.liste.map(b => [b.id, b.metin]));
  return r?.liste;
}
async function ogrendikleriPenceresi(dosya) {
  const liste = await ogrenilenleriAl(dosya);
  if (!liste) return haber("Liste açılamadı.");
  let duzenlenen = null, silinecek = null;
  const p = pencere({ baslik: "Öğrendikleri", govde: `<p class="pencere-not">Yapay zekâ bu dosya için bunları aklında tutuyor.</p><div id="ogrenilenler"></div>`, genis: true, dugmeler: [{ yazi: "Kapat" }] });
  const yer = $("#ogrenilenler", p);
  const dugme = (is, id, yazi, sinif = "") => `<button type="button" class="dugme ${sinif} kucuk" data-o="${is}" data-id="${kac(id)}">${yazi}</button>`;
  const satir = b => b.id === duzenlenen
    ? `<li><textarea class="girdi" aria-label="Bilgi" rows="3">${kac(duzYaz(b.metin))}</textarea><span class="sira-dugme">${dugme("vazgec", b.id, "Vazgeç")}${dugme("kaydet", b.id, "Kaydet", "ana")}</span></li>`
    : `<li><span>${gercekYaz(b.metin)}</span><span class="sira-dugme">${dugme("duzelt", b.id, "Düzelt", "ikincil")}${dugme("sil", b.id, b.id === silinecek ? "Silinsin mi?" : "Sil", b.id === silinecek ? "sil" : "")}</span></li>`;
  const ciz = () => { yer.innerHTML = liste.length ? `<ul class="ayar-liste ogrenilenler">${liste.map(satir).join("")}</ul>` : "<p>Henüz bir şey öğrenmedi.</p>"; };
  yer.onclick = async e => {
    const { o, id } = e.target.closest("[data-o]")?.dataset || {};
    if (!o) return;
    const b = liste.find(y => y.id === id);
    if (o === "duzelt") duzenlenen = id;
    if (o === "vazgec") duzenlenen = null;
    if (o === "kaydet") {
      const yazilan = $("textarea", yer).value.trim();
      if (!yazilan) return haber("Bilgiyi yazın ya da silin.");
      const metin = isaretleriTasi(yazilan, b.metin);
      if (!(await cagir("ogrenilen_yaz", dosya.id, id, metin))?.tamam) return haber("Kaydedilemedi. Yeniden deneyin.");
      b.metin = metin;
      duzenlenen = null;
    }
    if (o === "sil" && silinecek !== id) silinecek = id;
    else if (o === "sil") {
      if (!(await cagir("ogrenilen_sil", dosya.id, id))?.tamam) return haber("Silinemedi. Yeniden deneyin.");
      liste.splice(liste.indexOf(b), 1);
    }
    ciz();
    $(o === "duzelt" ? "textarea" : `[data-id="${silinecek}"][data-o=sil]`, yer)?.focus();
  };
  ciz();
}
