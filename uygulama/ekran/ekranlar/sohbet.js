// The real talk: the calls to the bridge, what Python says (sohbetOlayi), how a real answer is drawn and the "@" menu.
// The record of the chat is always kept right, also when its file is not on the screen; the open screen only draws it.
// What Claude asks to do (cards, permissions) is in istekler.js.
// A real answer: { kim: "yz", gercek: true, id, hal: "akiyor" | "bitti" | "durdu" | "hata", metin: [paragraphs], kaynaklar, istekler }
const SUREC = {};    // for each file: the running answer, the waiting messages and, for a real one, the open question

const sohbetVar = () => !!KOPRU?.sohbet_gonder;
// the time written on a message: "YYYY-AA-GG SS:DD"
const zamanDamgasi = () => simdiZaman().replace("T", " ");
// the sample files keep their ready answers; every other file talks to Claude when there is a bridge
const gercekSohbet = dosya => sohbetVar() && !(dosya.ornek && !gercekVar(dosya.id));
const dosyaEkrani = dosyaId => simdiki === "dosya" && EKRANLAR.dosya.ekranda(dosyaId) ? EKRANLAR.dosya : null;
const sohbetiCiz = dosya => dosyaEkrani(dosya.id)?.yenile();

// ---------- marks in a text ----------
const ISARETLI = /(\{[^{}|]+\|[^{}]+\})/;
// marks every place of a value the lawyer picked; a mark already there only grows, it is never taken away
function isaretle(metin, { tur, deger }) {
  let duz = "", isaretler = [];
  for (const p of metin.split(ISARETLI)) {
    const x = p.match(/^\{([^{}|]+)\|([^{}]+)\}$/);
    if (x) isaretler.push({ bas: duz.length, son: duz.length + x[2].length, tur: x[1] });
    duz += x ? x[2] : p;
  }
  for (let i = duz.indexOf(deger); i >= 0; i = duz.indexOf(deger, i + deger.length)) {
    if (i > 0 && /[\p{L}\d]/u.test(duz[i - 1])) continue;                  // inside another word
    const son = i + deger.length;
    if (isaretler.some(x => x.bas <= i && x.son >= son)) continue;
    const degen = isaretler.filter(x => x.bas < son && x.son > i);
    isaretler = isaretler.filter(x => !degen.includes(x));
    isaretler.push({ bas: Math.min(i, ...degen.map(x => x.bas)), son: Math.max(son, ...degen.map(x => x.son)), tur });
  }
  let sonuc = "", yer = 0;
  for (const x of isaretler.sort((a, b) => a.bas - b.bas)) {
    sonuc += duz.slice(yer, x.bas) + `{${x.tur}|${duz.slice(x.bas, x.son)}}`;
    yer = x.son;
  }
  return sonuc + duz.slice(yer);
}
const kaynaksiz = metin => metin.replace(/ ?⟦k:\d+⟧/g, "");
// for the clipboard and the board: no source marks and no stars
const sadeCevap = m => m.gercek ? m.metin.map(p => kaynaksiz(p).replace(/\*\*/g, "")) : m.metin;
// a tagged document or note is named the way Claude finds it in its folder
const gidecekMetin = metin => kaynaksiz(metin).replace(/⟦b:([^⟧]+)⟧/g, "belgeler/$1.txt").replace(/⟦n:([^⟧]+)⟧/g, "tahta.txt n:$1");

// ---------- sending ----------
function istekYap(dosya, s, mesajId, metin, acik, onceki) {
  const gecmis = [];
  for (const m of s.mesajlar) {
    if (m === onceki) break;
    const yazi = m.kim === "ben" ? (m.gitmedi ? "" : m.metin) : m.gercek ? m.ozet || m.metin.join("\n\n") : "";
    if (yazi) gecmis.push({ kim: m.kim, metin: gidecekMetin(yazi) });
  }
  const tahta = {
    notlar: dosya.notlar.filter(n => n.metin).map(n => ({ id: n.id, tur: n.tur, metin: n.metin })),
    ipler: dosya.ipler, resimler: (dosya.resimler || []).map(x => ({ id: x.id, aciklama: x.aciklama, izin: !!x.izin })),
    hatirlatmalar: VERI.hatirlatmalar.filter(h => h.dosya === dosya.id),
    sureler: VERI.sureler.filter(x => x.dosya === dosya.id)
  };
  return {
    dosyaId: dosya.id, sohbetId: s.id, mesajId, metin: gidecekMetin(metin),
    belgeler: dosyaBelgeleri(dosya.id).filter(b => b.gercek).map(b => b.id),
    model: MODELLER[s.model] ? s.model : VERI.ayarlar.model,
    izinler: izinler(), acik, tahta, gecmis
  };
}
// a message goes: hidden (perhaps asking about a look-alike first), sent, then the events are waited for
function yurutGercek(dosya, s, m, kuyruk) {
  const is = SUREC[dosya.id] = { gercek: true, sohbet: s.id, soru: m, kuyruk, mesajId: yeniId(), basladi: Date.now(), soz: "Bir düşüneyim.", is: "dusun", kararlar: { ...m.kararlar }, sorular: null };
  m.id = is.mesajId;
  m.hazirlaniyor = true;
  delete m.gitmedi;
  dosyaEkrani(dosya.id)?.yollandi(m);
  hazirla(dosya, s, is);
}
const surmuyor = (dosya, is) => SUREC[dosya.id] !== is || !VERI.dosyalar.includes(dosya);

async function hazirla(dosya, s, is) {
  const m = is.soru, acik = [...acikDegerler(dosya.id)];
  const r = await cagir("mesaj_hazirla", dosya.id, m.ham ?? duzYaz(m.metin), is.kararlar, acik);
  if (surmuyor(dosya, is)) return;
  if (!r?.tamam) return gitmedi(dosya, is, r?.hata || "tarama", r);
  if (r.etiketler) etiketleriYaz({ [dosya.id]: r.etiketler });       // new values get their numbers at once
  if (r.sorular?.length) {
    is.sorular = [...r.sorular];
    return sohbetiCiz(dosya);
  }
  m.metin = (m.secilen || []).reduce(isaretle, r.metin);
  m.kararlar = is.kararlar;
  delete m.hazirlaniyor;
  delete m.ham;
  const cevap = { kim: "yz", gercek: true, id: is.mesajId, zaman: zamanDamgasi(), hal: "akiyor", metin: [], kaynaklar: [], istekler: [] };
  s.mesajlar.splice(s.mesajlar.indexOf(m) + 1, 0, cevap);
  is.cevap = cevap;
  kaydet();
  sohbetiCiz(dosya);
  await ogrenilenleriAl(dosya);
  if (surmuyor(dosya, is) || cevap.hal !== "akiyor") return;
  const g = await cagir("sohbet_gonder", istekYap(dosya, s, is.mesajId, m.metin, acik, m));
  if (g?.tamam && m.hazirlama) {          // the ready message has left: the file waits for nothing more
    delete dosya.hazirla;
    kaydet();
  }
  if (g?.tamam || surmuyor(dosya, is) || cevap.hal !== "akiyor") return;
  s.mesajlar.splice(s.mesajlar.indexOf(cevap), 1);
  gitmedi(dosya, is, g?.hata || "cevapsiz", g);
}
function gitmedi(dosya, is, hata, r) {
  const m = is.soru;
  delete m.hazirlaniyor;
  m.gitmedi = hata;
  m.hataBilgi = { saat: r?.saat ?? null, tur: r?.tur || "" };
  kaydet();
  sonraki(dosya, is, true);
}
// after an answer: the waiting message goes; after a failed one the lawyer is asked first
function sonraki(dosya, is, basarisiz = false) {
  const kuyruk = is.kuyruk;
  if (!kuyruk.length) delete SUREC[dosya.id];
  else if (basarisiz) SUREC[dosya.id] = { gercek: true, ara: true, sor: true, kuyruk, sohbet: kuyruk[0].s.id };
  else {
    const n = kuyruk.shift();
    return yurutGercek(dosya, n.s, n.m, kuyruk);
  }
  sohbetiCiz(dosya);
}
function siradakiGonderilsin(dosya, evet) {
  const is = SUREC[dosya.id];
  if (!is?.sor) return;
  if (evet) return sonraki(dosya, is);
  for (const n of is.kuyruk) n.m.gitmedi = "bekletildi";
  delete SUREC[dosya.id];
  kaydet();
  sohbetiCiz(dosya);
}
async function durdurGercek(dosya) {
  const is = SUREC[dosya.id];
  if (!is || is.ara) return;
  if (is.ozet) {
    delete SUREC[dosya.id];
    sohbetiCiz(dosya);
    return cagir("sohbet_durdur", dosya.id);
  }
  const s = dosya.sohbetler.find(x => x.id === is.sohbet), gonderildi = !!is.cevap;
  delete is.soru?.hazirlaniyor;                  // an answer that goes on has no question of its own
  if (gonderildi) is.cevap.hal = "durdu";
  else s.mesajlar.splice(s.mesajlar.indexOf(is.soru) + 1, 0, { kim: "yz", gercek: true, id: is.mesajId, zaman: zamanDamgasi(), hal: "durdu", metin: [] });
  const ara = SUREC[dosya.id] = { gercek: true, ara: true, kuyruk: is.kuyruk, sohbet: is.sohbet };
  kaydet();
  sohbetiCiz(dosya);
  if (gonderildi) await cagir("sohbet_durdur", dosya.id);
  if (SUREC[dosya.id] === ara) sonraki(dosya, ara);
}

// ---------- the question about a look-alike name or number ----------
const NUMARA_TURLERI = ["Kimlik numarası", "Telefon", "Hesap numarası", "Plaka", "Dava numarası"];
// "mı, mi, mu, mü" follows the last vowel of the name
function soruEki(ad) {
  const son = ad.toLocaleLowerCase("tr").match(/[aıeiouöü]/g)?.at(-1);
  return { a: "mı", ı: "mı", o: "mu", u: "mu", ö: "mü", ü: "mü" }[son] || "mi";
}
function soruHtml(q) {
  const numara = NUMARA_TURLERI.includes(q.tur), tek = q.adaylar.length === 1, ilk = q.adaylar[0].deger;
  const hayir = numara ? "Hayır, başka numara" : { "İsim": "Hayır, başka kişi", Kurum: "Hayır, başka kurum", Yer: "Hayır, başka yer" }[q.tur] || "Hayır, başka bilgi";
  const soru = tek ? `“${kac(q.yazilan)}”, dosyadaki “${gor(ilk)}” ${numara ? "numarası mı" : soruEki(ilk)}?` : `“${kac(q.yazilan)}” dosyadakilerden hangisi?`;
  const adaylar = q.adaylar.map((a, i) => `<button class="dugme ${i ? "ikincil" : "ana"} kucuk" data-is="soruSec" data-karar="${kac(a.etiket)}">${tek ? "Evet, düzelt" : gor(a.deger)}</button>`).join("");
  return `<div class="soru-kart" role="group" aria-label="Gönderilmeden önce bir soru"><p>${soru}</p><div class="sira-dugme">${adaylar}<button class="dugme ikincil kucuk" data-is="soruSec" data-karar="yeni">${hayir}</button></div><small>Esc: göndermeden yazıya dön</small></div>`;
}
function soruCevapla(dosya, karar) {
  const is = SUREC[dosya.id];
  if (!is?.sorular) return;
  is.kararlar[is.sorular.shift().yazilan] = karar;
  if (is.sorular.length) return sohbetiCiz(dosya);
  is.sorular = null;
  is.basladi = Date.now();
  sohbetiCiz(dosya);
  hazirla(dosya, dosya.sohbetler.find(s => s.id === is.sohbet), is);
}
function soruVazgec(dosya) {
  const is = SUREC[dosya.id];
  if (!is?.sorular) return;
  const s = dosya.sohbetler.find(x => x.id === is.sohbet), m = is.soru;
  s.mesajlar.splice(s.mesajlar.indexOf(m), 1);
  if (!s.mesajlar.length) s.ad = "Yeni sohbet";
  is.sorular = null;
  kaydet();
  dosyaEkrani(dosya.id)?.geriKoy(m);
  sonraki(dosya, is);
}

// ---------- what Python says ----------
const paragraflar = metin => String(metin || "").split(/\n{2,}/).filter(p => p.trim());
const yuzde = (dolu, eski) => typeof dolu !== "number" ? eski : Math.min(100, Math.round(dolu > 0 && dolu < 1 ? dolu * 100 : dolu));
function isSozu(o) {
  if (o.is === "oku" && belgeBul(o.belge)) return `${belgeBul(o.belge).ad} belgesine bakıyorum.`;
  return { ara: "Belgelerde arıyorum.", web: "İnternette arıyorum.", yaz: "Taslak yazılıyor.", not: "Tahta için notları yazıyorum." }[o.is] || "Bir düşüneyim.";
}
function sohbetOlayi(o) {
  if (o.olay === "baglanti") return baglantiOldu(o.bagli);
  const dosya = dosyaBul(o.dosyaId), s = dosya?.sohbetler.find(x => x.id === o.sohbetId);
  if (!s) return;
  if (o.devam) devamEslestir(dosya, s, o);
  const is = SUREC[dosya.id]?.mesajId === o.mesajId ? SUREC[dosya.id] : null;
  if (is?.ozet) return ozetOlayi(dosya, s, is, o);
  const cevap = s.mesajlar.find(x => x.gercek && x.kim === "yz" && x.id === o.mesajId);
  if (!cevap || cevap.hal !== "akiyor") return;
  if (o.olay === "is") {
    if (!is) return;
    Object.assign(is, { is: o.is, belge: o.belge, soz: isSozu(o) });
    return dosyaEkrani(dosya.id)?.isDegisti();
  }
  if (o.olay === "parca") {
    cevap.metin = paragraflar(o.metin);
    return dosyaEkrani(dosya.id)?.akis(s, cevap);
  }
  if (o.olay === "bitti") cevapBitti(dosya, s, cevap, o);
  else if (o.olay === "hata") Object.assign(cevap, { hal: "hata", hata: o.hata, saat: o.saat ?? null, yarim: !!o.yarim });
  else return;
  kaydet();
  if (o.olay === "bitti" && cevap.istekler.some(x => x.is === "ara" && x.durum === "yapildi")) return aramaSurer(dosya, s, is);
  if (is) sonraki(dosya, is, o.olay === "hata");
  else sohbetiCiz(dosya);
}
function cevapBitti(dosya, s, cevap, o) {
  Object.assign(cevap, { hal: "bitti", metin: paragraflar(o.metin), kaynaklar: o.kaynaklar || [], istekler: o.istekler || [], bilinmeyen: o.bilinmeyen || [] });
  cevap.zaman ||= zamanDamgasi();          // an answer that went on by itself
  if (o.siteler) cevap.siteler = o.siteler;
  s.dolu = yuzde(o.dolu, s.dolu);
  const taslak = istekleriKarsila(dosya, s, cevap);
  const ekran = dosyaEkrani(dosya.id);
  if (ekran) return ekran.geldi(s, cevap, taslak);
  if (cevap.istekler.some(x => x.geri)) return;       // the notice with "Geri al" stays
  if (taslak) return taslakHaberi(dosya, taslak);
  haber("Cevabınız hazır.", () => git("dosya", { id: dosya.id }), "Göster");
}
// what was done without asking is taken over, the rest waits on its card; gives the last new draft
function istekleriKarsila(dosya, s, cevap) {
  const taslak = taslaklariKarsila(dosya, cevap);
  const oto = izinler();
  const yapilacak = [];
  for (const x of cevap.istekler) {
    if (x.is === "unut") x.metin = OGRENILEN[dosya.id]?.[String(x.ogrenilen).replace(/^o:/, "")] || "";
    if (x.is === "degistir" && x.sonuc) {           // Python already changed the document
      degisiklikUygula(x.belge, x.sonuc);
      degisiklikYapildi(x);
    }
    if (x.durum === "bekliyor" && oto[ISTEK_IZNI[x.is]] === "oto") yapilacak.push(x);
  }
  const cok = yapilacak.length > 1;               // many jobs, one notice
  for (const x of yapilacak) istekOnayla(dosya, s, x, cok);
  if (cok) topluBildir(dosya, yapilacak.filter(x => x.durum === "yapildi").map(x => ({ s, x })));
  return taslak;
}

// ---------- a full chat is summed up and goes on in a new one ----------
async function ozetle(dosya, s) {
  if (SUREC[dosya.id]) return haber("Önce cevabın bitmesini bekleyin.");
  const is = SUREC[dosya.id] = { gercek: true, ozet: true, sohbet: s.id, kuyruk: [], mesajId: yeniId(), basladi: Date.now(), soz: "Sohbet özetleniyor.", is: "dusun" };
  delete s.ozetHata;
  sohbetiCiz(dosya);
  const r = await cagir("sohbet_ozetle", istekYap(dosya, s, is.mesajId, "", [...acikDegerler(dosya.id)]));
  if (!r?.tamam && SUREC[dosya.id] === is) ozetOlayi(dosya, s, is, { olay: "hata" });
}
function ozetOlayi(dosya, s, is, o) {
  if (o.olay !== "bitti" && o.olay !== "hata") return;
  delete SUREC[dosya.id];
  if (o.olay === "hata") s.ozetHata = true;
  else {
    const ilk = { kim: "yz", gercek: true, id: is.mesajId, hal: "bitti", ozet: o.metin, metin: ["Önceki sohbetin özetiyle sürdürüyoruz. Eksik kalan varsa yazın."], kaynaklar: [], istekler: [] };
    const yeni = { id: yeniId(), ad: "Devamı: " + s.ad, zaman: simdiZaman(), dolu: 0, model: s.model, mesajlar: [ilk] };
    dosya.sohbetler.unshift(yeni);
    if (dosya.acikSohbet === s.id) dosya.acikSohbet = yeni.id;
    kaydet();
  }
  sohbetiCiz(dosya);
}

// ---------- drawing a real answer ----------
// bold, lists and paragraphs; every piece of text goes through satirHtml first, which escapes it
function yaziHtml(metin, satirHtml, kaynakHtml = () => "") {
  const satir = s => s.split(/(⟦k:\d+⟧)/).map(p => p.startsWith("⟦k:") ? kaynakHtml(Number(p.slice(3, -1))) : p ? satirHtml(p) : "").join("").replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  const html = [];
  let liste = "";
  const listeyiKapat = () => {
    if (liste) html.push(`</${liste}>`);
    liste = "";
  };
  for (const ham of metin.split("\n")) {
    const s = ham.trim(), madde = s.match(/^([-*•]|\d+[.)])\s+(.*)$/);
    if (madde) {
      const tur = /\d/.test(madde[1]) ? "ol" : "ul";
      if (liste !== tur) {
        listeyiKapat();
        html.push(`<${tur}>`);
        liste = tur;
      }
      html.push(`<li${tur === "ol" ? ` value="${parseInt(madde[1], 10)}"` : ""}>${satir(madde[2])}</li>`);
      continue;
    }
    listeyiKapat();
    if (!s) continue;
    const baslik = s.match(/^#{1,4}\s+(.*)$/);
    html.push(baslik ? `<p><strong>${satir(baslik[1])}</strong></p>` : `<p>${satir(s)}</p>`);
  }
  listeyiKapat();
  return html.join("");
}
// the line numbers of a source count from 1, as Claude reads the file
// a source is a line of a document ({belge}) or of a law of the library ({kanun})
const kanunBul = id => VERI.kutuphane.find(k => k.id === id);
const kaynakVar = k => k.kanun ? kanunBul(k.kanun)?.metin?.length >= k.satir : !!belgeBul(k.belge);
// "İş Kanunu m. 17": the nearest article at or above the line, otherwise the line number
function kanunKaynakAdi(k) {
  const kanun = kanunBul(k.kanun), ad = kanun.ad.replace(/^\d+ /, "");
  for (let i = k.satir - 1; i >= 0; i--) {
    const m = kanun.metin[i].toLocaleLowerCase("tr").match(/^(ek |geçici )?madde (\d+(\/[a-zçğıöşü])?)/);
    if (m) return `${ad} ${m[1] || ""}m. ${m[2].toLocaleUpperCase("tr")}`;
  }
  return `${ad}, satır ${k.satir}`;
}
const kaynakAdi = k => k.kanun ? kanunKaynakAdi(k) : belgeBul(k.belge).ad + (k.sayfa ? `, s. ${k.sayfa}` : "");
const kaynakVeri = k => `${k.kanun ? `data-kanun-kaynak="${kac(k.kanun)}"` : `data-kaynak="${kac(k.belge)}"`} data-satir="${Number(k.satir) || ""}"`;
function kaynakNo(m, n) {
  const k = m.kaynaklar?.[n];
  return k && kaynakVar(k) ? `<button class="kaynak-no" ${kaynakVeri(k)} title="${kac(kaynakAdi(k))}" aria-label="Kaynak: ${kac(kaynakAdi(k))}">${n + 1}</button>` : "";
}
const cevapGovdesi = (m, satirHtml) => yaziHtml(m.metin.join("\n\n"), satirHtml, n => kaynakNo(m, n));

function kaynakSatiri(m) {
  const liste = (m.kaynaklar || []).filter(kaynakVar);
  const tek = liste.filter((k, i) => liste.findIndex(x => kaynakAdi(x) === kaynakAdi(k)) === i);
  const dugmeler = tek.map(k => `<button class="dugme ikincil kucuk" ${kaynakVeri(k)}>${k.kanun ? im("kutuphane", 18) : bicimIm(belgeBul(k.belge).bicim, 18)}${kac(kaynakAdi(k))}</button>`).join("");
  return `<div class="kaynaklar">${dugmeler}<small>${tek.length ? "Kaynağı açıp kontrol edin." : "Bu cevapta belge kaynağı yok."}</small></div>`;
}
// an answer that goes on by itself has no question of its own that could be asked again
function devamHtml(m, yazi) {
  if (m.hal === "akiyor") return `${yazi}<div class="durdu">Cevap yarım kaldı.</div>`;
  if (m.hal === "durdu") return `${yazi}<div class="durdu">Durdurdunuz.</div>`;
  return `${yazi}<div class="serit hata" role="alert"><div><strong>Cevap tamamlanamadı.</strong>${m.hata === "internet" ? "İnternet bağlantısı yok." : m.hata === "sinir" ? "Yapay zekâ kullanım sınırınız doldu." : "Sorunuzu yeniden yazabilirsiniz."}</div></div>`;
}
function gercekCevapHtml(dosya, m, i, satirHtml) {
  const yazi = m.metin.length ? `<div class="cevap-govde">${cevapGovdesi(m, satirHtml)}</div>` : "";
  const kutu = ic => `<div class="cevap" data-m="${i}">${ic}</div>`;
  const yenidenSor = `<button class="dugme ikincil kucuk" data-is="yenidenSor" data-i="${i}">Yeniden sor</button>`;
  if (m.ozet) return kutu(`${yazi}<details class="ozet"><summary>Özeti gör</summary>${yaziHtml(m.ozet, satirHtml)}</details>`);
  if (m.hal === "akiyor" && SUREC[dosya.id]?.cevap === m) return kutu(`<div class="cevap-govde">${cevapGovdesi(m, satirHtml)}</div>`);
  if (m.devam && m.hal !== "bitti") return kutu(devamHtml(m, yazi));
  if (m.hal === "akiyor") return kutu(`${yazi}<div class="durdu">Cevap yarım kaldı. Sorunuz duruyor. ${yenidenSor}</div>`);
  if (m.hal === "durdu") {
    if (yazi) return kutu(`${yazi}<div class="durdu">Durdurdunuz. Gelen kısım burada kaldı. ${yenidenSor}</div>`);
    return `<div class="durdu">Durdurdunuz. Sorunuz duruyor. ${yenidenSor}<button class="dugme bag kucuk" data-is="duzenleSor" data-i="${i}">Düzenle</button></div>`;
  }
  if (m.hal === "hata") return kutu(yazi + hataHtml(m.hata, m, i, true));
  const bilinmeyen = m.bilinmeyen?.length ? `<div class="serit uyari"><div>Cevapta karşılığı bulunamayan bir etiket var: ${kac(m.bilinmeyen.join(", "))}. Bu yeri kendiniz kontrol edin.</div></div>` : "";
  const isler = `<div class="cevap-is"><button class="dugme kucuk" data-is="kopyala" data-i="${i}">${im("kopyala", 16)}Kopyala</button>${dosya.arsiv ? "" : `<button class="dugme kucuk" data-is="tahtaya" data-i="${i}">${im("not", 16)}Tahtaya ekle</button>`}</div>`;
  return kutu(yazi + kaynakSatiri(m) + siteListesi(m, i) + bilinmeyen + isteklerHtml(dosya, m, satirHtml) + isler);
}

// the hour a usage limit opens again, however it comes: seconds, a date or "17:00"
function acilisSaati(saat) {
  if (typeof saat === "string" && /^\d\d[:.]\d\d$/.test(saat)) return saat.replace(":", ".");
  const t = new Date(typeof saat === "number" && saat < 1e12 ? saat * 1000 : saat ?? NaN);
  return isNaN(t) ? "" : `${iki(t.getHours())}.${iki(t.getMinutes())}`;
}
// gonderildi: the message left and no whole answer came; otherwise it never left
function hataHtml(hata, bilgi, i, gonderildi) {
  const tekrar = yazi => `<button class="dugme ikincil kucuk" data-is="${gonderildi ? "yenidenSor" : "yenidenGonder"}" data-i="${i}">${yazi}</button>`;
  const durum = gonderildi ? "Sorunuz duruyor." : "Yazdığınız duruyor.";
  const yeniden = tekrar(gonderildi ? "Yeniden dene" : "Yeniden gönder");
  const model = `<button class="dugme bag kucuk" data-is="model" aria-haspopup="menu" aria-expanded="false">Başka model seç</button>`;
  const saat = acilisSaati(bilgi?.saat);
  const haller = {
    internet: bilgi?.yarim ? ["Bağlantı koptu, cevap yarım kaldı.", "Gelen kısım duruyor.", tekrar("Yeniden sor")]
      : ["İnternet bağlantısı yok, mesaj gönderilmedi.", "Yazdığınız duruyor. Bağlantı gelince yeniden gönderin.", tekrar("Yeniden gönder")],
    oturum: ["Claude oturumunuz kapanmış.", "Mesajınız gönderilmedi, burada duruyor.", `<button class="dugme ikincil kucuk" data-is="baglan">Claude'a bağlan</button>${tekrar("Yeniden gönder")}`],
    sinir: ["Yapay zekâ kullanım sınırınız doldu.", `${durum} ${saat ? `Saat ${saat} sonrasında yeniden açılıyor.` : "Bir süre sonra yeniden deneyin."} Belge taramaya devam edebilirsiniz.`, yeniden],
    model: ["Seçtiğiniz yapay zekâ kullanılamıyor.", `${durum} Başka bir model seçip yeniden deneyin.`, model + yeniden],
    kurulu_degil: ["Bu bilgisayarda Claude bulunamadı.", `${durum} Soru göndermek için Claude'un kurulması gerekir.`, `<button class="dugme ikincil kucuk" data-is="kurulumGoster">Kurulumu göster</button>${yeniden}`],
    mesgul: ["Yapay zekâ şu an meşgul, cevap gelmedi.", `${durum} Biraz sonra yeniden deneyin.`, yeniden],
    acik_kaldi: ["Mesaj gönderilmedi.", `Gizlenmesi gereken bir bilgi açık kalmış${bilgi?.tur ? ": " + kac(bilgi.tur) : ""}. Yazdığınız duruyor, düzenleyip yeniden gönderin.`, `<button class="dugme ikincil kucuk" data-is="duzenle" data-i="${i}">Düzenle</button>${tekrar("Yeniden gönder")}`],
    hazir_degil: ["Tarama henüz hazır değil, mesaj gönderilmedi.", "Yazdığınız duruyor. Biraz sonra yeniden gönderin.", tekrar("Yeniden gönder")],
    tarama: ["Mesaj taranamadı, gönderilmedi.", "Yazdığınız duruyor. Yeniden gönderin.", tekrar("Yeniden gönder")],
    bekletildi: ["Mesaj gönderilmedi.", "Siz beklettiniz, burada duruyor.", tekrar("Gönder")],
    cevapsiz: ["Yapay zekâ cevap vermedi.", durum, model + yeniden]
  };
  const [baslik, aciklama, dugmeler] = haller[hata] || haller.cevapsiz;
  const yarim = bilgi?.yarim && hata !== "internet" ? " Gelen kısım duruyor." : "";
  return `<div class="serit hata" role="alert"><div><strong>${baslik}</strong>${aciklama}${yarim}</div>${dugmeler}</div>`;
}

// ---------- the "@" menu: documents, notes and the hidden values of the file ----------
const SEKMELER = [["hepsi", "Hepsi"], ["belge", "Belgeler"], ["not", "Notlar"], ["kisi", "Kişiler"], ["kurum", "Kurumlar"], ["yer", "Yerler"], ["numara", "Numaralar"], ["diger", "Diğer"]];
const TUR_SEKMESI = { "İsim": "kisi", "Kurum": "kurum", "Yer": "yer", "Kimlik numarası": "numara", "Telefon": "numara", "E-posta": "numara", "Hesap numarası": "numara", "Plaka": "numara", "Dava numarası": "numara" };
const SEKME_IKONU = { kisi: "kisi", kurum: "kutuphane", yer: "tahta", numara: "etiket", diger: "gizle" };
const kucuk = s => s.toLocaleLowerCase("tr");
// one row for each hidden thing of the file, the most written first; İSİM_1, İSİM_1_SOYAD, ... are one row
function degerSatirlari(dosyaId) {
  const e = etiketler(dosyaId), acik = acikDegerler(dosyaId), sayim = new Map();
  for (const b of dosyaBelgeleri(dosyaId)) for (const x of bilgiler(b)) {
    if (acik.has(x.deger)) continue;
    const y = sayim.get(x.deger) || { deger: x.deger, tur: x.tur, sayi: 0 };
    y.sayi += x.yer;
    sayim.set(x.deger, y);
  }
  const gruplar = new Map();
  for (const y of sayim.values()) {
    const etiket = e[y.deger] || "", ana = etiket.match(/^.+?_\d+/)?.[0] || y.deger;
    if (!gruplar.has(ana)) gruplar.set(ana, []);
    gruplar.get(ana).push({ ...y, ana: etiket === ana });
  }
  const satirlar = [...gruplar.values()].map(yazilislar => {
    yazilislar.sort((a, b) => b.ana - a.ana || b.sayi - a.sayi);
    const { deger, tur } = yazilislar[0], sayi = yazilislar.reduce((n, y) => n + y.sayi, 0);
    const sekme = TUR_SEKMESI[tur] || "diger";
    return { sekme, tur, ad: deger, ikon: SEKME_IKONU[sekme], alt: `${tur} · ${sayi} yerde`, sayi, yazilislar, ara: yazilislar.map(y => kucuk(y.deger)) };
  });
  return satirlar.sort((a, b) => b.sayi - a.sayi);
}
// yaz: the text box, liste: the menu, kutu: the element whose keys come first, satirlar(): the rows, sec(row, typed, from, to)
function etiketMenusu({ yaz, liste, kutu, satirlar, sec }) {
  let bas = -1, i = 0, sekme = "hepsi", aranan = "", tum = null, uyan = [], gorunen = [], sekmeler = [];
  const kapa = () => {
    bas = -1;
    tum = null;
    sekme = "hepsi";
    liste.hidden = true;
    yaz.removeAttribute("aria-activedescendant");
  };
  const secimiBoya = n => {
    i = (n + gorunen.length) % gorunen.length;
    $$("[data-k]", liste).forEach((b, k) => {
      b.setAttribute("aria-selected", k === i);
      if (k !== i) return;
      b.scrollIntoView({ block: "nearest" });
      yaz.setAttribute("aria-activedescendant", b.id);
    });
  };
  const ciz = () => {
    const dolu = new Set(uyan.map(x => x.sekme));
    sekmeler = SEKMELER.filter(([k]) => k === "hepsi" || dolu.has(k));
    if (!sekmeler.some(([k]) => k === sekme)) sekme = "hepsi";
    gorunen = (sekme === "hepsi" ? uyan : uyan.filter(x => x.sekme === sekme)).slice(0, 50);
    liste.innerHTML = `<div class="etiket-sekmeler" role="tablist">${sekmeler.map(([k, ad]) => `<button type="button" role="tab" data-sekme="${k}" aria-selected="${k === sekme}" tabindex="-1">${ad}</button>`).join("")}</div>`
      + `<div class="etiket-satirlar" role="listbox">${gorunen.map((x, k) => `<button type="button" role="option" id="et${k}" data-k="${k}">${bicimIm(x.ikon, 20)}<span>${gor(x.ad)}</span><small>${kac(x.alt)}</small></button>`).join("")}</div>`;
    secimiBoya(0);
  };
  const al = n => {
    const x = gorunen[n], b = bas, q = aranan;
    kapa();
    sec(x, q, b, yaz.selectionStart);
  };
  const bak = () => {
    const m = yaz.value.slice(0, yaz.selectionStart).match(/(^|\s)@([^@\n]{0,30})$/);
    if (!m || yaz.selectionStart !== yaz.selectionEnd) return kapa();
    tum ||= satirlar();
    aranan = kucuk(m[2]);
    uyan = tum.filter(x => x.ara.some(s => s.includes(aranan)));
    if (!uyan.length || uyan.some(x => x.id && m[2] === x.ad + " ")) return kapa();
    bas = yaz.selectionStart - m[2].length - 1;
    liste.hidden = false;
    ciz();
  };
  yaz.addEventListener("input", bak);
  yaz.addEventListener("click", bak);
  yaz.addEventListener("blur", () => setTimeout(() => { if (document.activeElement !== yaz) kapa(); }, 150));
  kutu.addEventListener("keydown", e => {        // before the box itself sends on Enter
    if (bas < 0) return;
    const yon = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (yon) secimiBoya(i + yon);
    else if (e.key === "Enter") al(i);
    else if (e.key === "Escape") kapa();
    else if (e.key === "Tab") {
      const k = sekmeler.findIndex(x => x[0] === sekme);
      sekme = sekmeler[(k + (e.shiftKey ? -1 : 1) + sekmeler.length) % sekmeler.length][0];
      ciz();
    } else return;
    e.preventDefault();
    e.stopPropagation();
  }, true);
  liste.onpointerdown = e => {
    e.preventDefault();                          // the box keeps the keyboard
    const t = e.target.closest("[data-sekme]"), b = e.target.closest("[data-k]");
    if (t) { sekme = t.dataset.sekme; ciz(); }
    if (b) al(Number(b.dataset.k));
  };
}
