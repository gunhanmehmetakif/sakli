// Uploading, checking what is hidden, attaching to a message, and the page of all documents.
const ISARETLI = /\{([^|}]+)\|([^}]+)\}/g; // {real|LABEL}
const TUR_ADLARI = { "İSİM": "Kişiler", KURUM: "Kurumlar", ADRES: "Adresler", TC: "Kimlik numaraları", TELEFON: "Telefonlar", IBAN: "IBAN", EPOSTA: "E-postalar", NUMARA: "Numaralar", "DİĞER": "Diğer" };
const EKLENEBILIR = { "İSİM": "Kişi", KURUM: "Kurum", ADRES: "Adres", NUMARA: "Numara", "DİĞER": "Diğer" };
const etiketTuru = e => e.replace(/_\d.*$/, "");
const OKUNAN = { pdf: "PDF", docx: "Word", udf: "UDF", txt: "Metin", xlsx: "Excel" };
const ORNEK_METIN = ["# Tanık beyanı", "Tanık: {Gülay Pekmezoğlu|İSİM_1}, T.C. Kimlik No: {10000004724|TC_1}", "Telefon: {0555 000 33 19|TELEFON_1}", "Adres: {Çınarlıdere Mahallesi, Pelin Sokak No: 4/2, Gebze|ADRES_1}",
  "Davacı {Murat Karaçelik|İSİM_1} ile aynı vardiyada çalıştım. Temmuz ayında dört cumartesi de işe geldik.", "Fesih günü {Derya Soylubaş|İSİM_1} davacıyı odasına çağırdı. Güvenlik görevlisi Hakan Yelkenci de oradaydı.", "Hakan Yelkenci kapı kayıtlarını tutar."];

/* ---------- data: durum.belgeler = {id: {ad, tur, sayfa, metin, dosya, acik, grup}} ----------
   A document used in several files has one entry per file (labels differ) and the same grup. Changing what is hidden changes all of them. */
function belgeleriHazirla() {
  if (!durum.belgeler) {
    durum.belgeler = {}; for (const [id, b] of Object.entries(BELGELER)) durum.belgeler[id] = { ...structuredClone(b), dosya: "karacelik" };
    for (const d of durum.dosyalar) { for (const [id, b] of Object.entries(d.ekler || {})) durum.belgeler[id] = { ...b, dosya: d.id }; delete d.ekler; }
  }
  for (const [id, b] of Object.entries(durum.belgeler)) { b.acik ||= []; b.grup ||= id; }
  for (const d of durum.dosyalar) d.sozluk ||= d.id === "karacelik" ? { ...ADLAR } : {};
  for (const b of Object.values(durum.belgeler)) { const d = durum.dosyalar.find(d => d.id === b.dosya); if (d) herMetin(b, m => m.replace(ISARETLI, (t, g, e) => { d.sozluk[g] ||= e; return t; })); }
}
const herMetin = (b, f) => b.metin.map(m => typeof m === "string" ? f(m) : { eski: f(m.eski), yeni: f(m.yeni) });
const acMetin = (b, m) => m.replace(ISARETLI, (t, g, e) => b.acik.includes(e) ? g : t); // values left open on purpose
const acikUygula = b => (b.acik || []).length ? herMetin(b, m => acMetin(b, m)) : b.metin;
const dosyaBul = id => durum.dosyalar.find(d => d.id === id);
const esleri = b => Object.entries(durum.belgeler).filter(([, x]) => x.grup === b.grup); // the same document in all files
function etiketVer(d, g, tur) { // the same value has the same label everywhere in one file
  if (!d.sozluk[g]) { const no = Math.max(0, ...Object.values(d.sozluk).filter(e => etiketTuru(e) === tur).map(e => +e.match(/_(\d+)/)[1])); d.sozluk[g] = `${tur}_${no + 1}`; }
  return d.sozluk[g];
}
const yenidenEtiketle = (d, b) => { const acik = []; b.metin = herMetin(b, m => m.replace(ISARETLI, (_, g, e) => { const y = etiketVer(d, g, etiketTuru(e)); if ((b.acik || []).includes(e)) acik.push(y); return `{${g}|${y}}`; })); b.acik = [...new Set(acik)]; return b; };
const disinda = (m, f) => m.split(/(\{[^|}]+\|[^}]+\})/).map((p, i) => i % 2 ? p : f(p)).join(""); // change only text that is not hidden yet
function bulgular(b) {
  const l = new Map(); herMetin(b, m => { for (const [, g, e] of m.matchAll(ISARETLI)) l.has(e) ? l.get(e).adet++ : l.set(e, { g, e, adet: 1, tur: etiketTuru(e) }); return m; });
  return [...l.values()];
}
const HARF = "[A-ZÇĞİÖŞÜ][a-zçğıöşü]+";
function kabaTara(d, metin) { // the draft has only simple rules; the app uses the sansurleme package
  const kurallar = [["EPOSTA", /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g], ["IBAN", /TR\d{2}(?: ?\d{4}){5} ?\d{2}/g], ["TELEFON", /(?:\+90 ?|0 ?)?\(?5\d{2}\)?[ -]?\d{3}[ -]?\d{2}[ -]?\d{2}(?!\d)/g], ["TC", /(?<!\d)[1-9]\d{10}(?!\d)/g],
    ["İSİM", new RegExp(`(?<=(?:Av\\.|Sayın|Davacı:?|Davalı:?|Tanık:?|Vekili:?|İşçi:?) )${HARF}(?: ${HARF})+`, "g")]];
  let m = metin; const bilinen = adDeseni(d); if (bilinen) m = disinda(m, p => p.replace(bilinen, a => `{${a}|${d.sozluk[a]}}`));
  for (const [tur, k] of kurallar) m = disinda(m, p => p.replace(k, a => `{${a}|${etiketVer(d, a, tur)}}`));
  return m;
}

/* ---------- upload: read, scan, check, approve ---------- */
async function belgeYukle(dosyalar, { mesaja = false, d = dosya } = {}) {
  const uygun = [...dosyalar].filter(f => { const u = f.name.split(".").pop().toLowerCase(); if (OKUNAN[u] && f.size !== 0) return true; bildir(f.size === 0 ? `${f.name} boş, eklenmedi.` : `${f.name} açılamıyor. PDF, Word, UDF, Excel veya TXT yükleyin.`); return false; });
  let eklenen = 0;
  for (const [i, f] of uygun.entries()) {
    const uz = f.name.split(".").pop().toLowerCase(), b = { ad: f.name.replace(/\.[^.]+$/, ""), tur: OKUNAN[uz], sayfa: 1, dosya: d.id, acik: [] };
    taramaBekle(f.name, i, uygun.length);
    const sozluk = { ...d.sozluk }; // given back if the document is not approved
    if (uz === "txt" && f.text) b.metin = (await f.text()).slice(0, 2e5).replace(/[{}|]/g, "").split(/\r?\n/).filter(s => s.trim()).map(s => kabaTara(d, s));
    else { b.metin = [...ORNEK_METIN]; b.ornek = true; yenidenEtiketle(d, b); }
    await new Promise(r => setTimeout(r, 900));
    const sonuc = await incele(b, d, { sira: uygun.length > 1 ? `${i + 1} / ${uygun.length}` : "", yeni: true });
    if (!sonuc) { d.sozluk = sozluk; continue; }
    const id = yeniId(); durum.belgeler[id] = { ...sonuc, grup: id }; eklenen++; tahtayaIgnele(d, id);
    if (mesaja) ekliler.add(id); sakla();
  }
  $("#tarama").close(); ekranYenile(); eklileriGoster();
  if (eklenen) bildir(`${eklenen} belge onaylandı ve tahtaya iğnelendi.`);
}
function tahtayaIgnele(d, id) { // a free row under everything
  if (d.ogeler.some(o => o.belge === id)) return;
  const boy = o => dosya === d && el(o.id) ? el(o.id).offsetHeight : 160, sira = d.ogeler.filter(o => o.sirada).length;
  const o = d.ogeler.find(o => o.sirada), alt = o ? o.y : Math.max(-200, ...d.ogeler.map(o => o.y + boy(o))) + 40, sol = d.ogeler.length ? Math.min(...d.ogeler.map(o => o.x)) : 0;
  d.ogeler.push({ id: yeniId(), belge: id, x: sol + sira % 9 * 150, y: alt + Math.floor(sira / 9) * 170, sirada: true });
}
function ekranYenile() { if (dosya) { tahtaCiz(); sigdir(); if (acikBelge) belgeCiz(); } else if (ekran === "belgeler") belgelerEkrani(suzgec.dosya); }
function taramaBekle(ad, i, n) { const t = $("#tarama"); t.innerHTML = `<div class="bekle" role="status"><strong>${esc(ad)}</strong><div class="cubuk"><i></i></div><p>Özel veriler bu bilgisayarda aranıyor${n > 1 ? `, ${i + 1} / ${n}` : ""}</p></div>`; if (!t.open) t.showModal(); }

/* ---------- the check screen ---------- */
function incele(asil, d, { sira = "", yeni = false } = {}) {
  const b = structuredClone(asil), t = $("#tarama"), once = new Set(b.acik), sozluk = { ...d.sozluk }; let goz = false;
  return new Promise(bitir => {
    const kapat = sonuc => { t.oncancel = t.onclick = t.onchange = t.onmouseup = t.onkeyup = null; if (!sonuc) d.sozluk = sozluk; if (!yeni || !sonuc) t.close(); bitir(sonuc); };
    const govde = m => esc(m).replace(ISARETLI, (_, g, e) => { const a = b.acik.includes(e); return `<button class="bul${a ? " acik" : ""}" data-e="${e}" title="${a ? "Açık gidecek, gizlemek için tıklayın" : "Gizli, açmak için tıklayın"}">${goz && !a ? `[${e}]` : g}</button>`; });
    const ciz = () => {
      const l = bulgular(b), gizliSay = l.filter(x => !b.acik.includes(x.e)).length, y = $(".sayfa", t)?.scrollTop || 0, y2 = $(".bulgular", t)?.scrollTop || 0;
      const grup = Object.keys(TUR_ADLARI).map(tur => [tur, l.filter(x => x.tur === tur)]).filter(([, x]) => x.length);
      t.innerHTML = `<header>${ikon(b.tur)}<div><strong>${esc(b.ad)}</strong><span>${yeni || esleri(b).length < 2 ? esc(d.ad) : esleri(b).length + " dosyada kullanılıyor, değişiklik hepsinde geçerli olur"}</span></div>${sira ? `<span class="sira">${sira}</span>` : ""}<label><input type="checkbox" data-goz ${goz ? "checked" : ""}> Yapay zekânın gördüğü hali</label></header>
        <div class="orta"><div class="sayfa"><article class="kagit">${b.metin.map(m => typeof m === "string" ? m : m.yeni).map(m => m.startsWith("# ") ? `<h2>${govde(m.slice(2))}</h2>` : `<p>${govde(m.replace(/^## /, ""))}</p>`).join("")}</article></div>
        <div class="bulgular"><p class="ozet"><b>${gizliSay}</b> veri gizlenecek${l.length - gizliSay ? `, <b class="yakin">${l.length - gizliSay}</b> veri açık gidecek` : ""}.</p>${b.ornek ? `<p class="uyari">Bu taslak PDF, Word, Excel ve UDF'nin içini okumaz, örnek metin gösterir. TXT gerçekten okunur.</p>` : ""}
        ${grup.map(([tur, x]) => { const hep = x.every(k => !b.acik.includes(k.e)); return `<section><h3>${TUR_ADLARI[tur]}<button data-grup="${tur}" data-ac="${hep}">${hep ? "Hepsini aç" : "Hepsini gizle"}</button></h3>${x.map(k => { const a = b.acik.includes(k.e); return `<div class="satirb"><button class="git" data-git="${k.e}" title="Belgede göster">${esc(k.g)}<small>[${k.e}]${k.adet > 1 ? `, ${k.adet} yerde` : ""}</small></button><button class="anahtar" role="switch" aria-checked="${!a}" data-e="${k.e}" aria-label="${esc(k.g)} gizlensin"><span>${a ? "Açık" : "Gizli"}</span><i></i></button></div>`; }).join("")}</section>`; }).join("") || "<p>Özel veri bulunamadı. Belgeyi okuyup gözden kaçanı seçin.</p>"}</div></div>
        <div class="secmenu" hidden><span>Bunu gizle:</span>${Object.entries(EKLENEBILIR).map(([k, v]) => `<button data-tur="${k}">${v}</button>`).join("")}</div>
        <footer><span>Tarama gözden kaçırabilir. Kaçan bir şey görürseniz belgede fareyle seçin.</span><button data-vazgec>${yeni ? "Bu belgeyi ekleme" : "Vazgeç"}</button><button class="birincil" data-onay>${yeni ? "Onayla" : "Değişikliği kaydet"}</button></footer>`;
      $(".sayfa", t).scrollTop = y; $(".bulgular", t).scrollTop = y2;
    };
    const cevirE = e => b.acik = b.acik.includes(e) ? b.acik.filter(x => x !== e) : [...b.acik, e];
    let secim = "";
    const secimBak = ev => {
      if (ev.target.closest(".secmenu")) return; const s = getSelection(), m = $(".secmenu", t); secim = s.toString().trim();
      if (!m || s.isCollapsed || !secim || !$(".kagit", t).contains(s.anchorNode)) { if (m) m.hidden = true; return; }
      const r = s.getRangeAt(0).getBoundingClientRect(), k = t.getBoundingClientRect(); m.hidden = false; m.style.left = sinirla(r.left - k.left, 8, k.width - m.offsetWidth - 8) + "px"; m.style.top = sinirla(r.bottom - k.top + 6, 60, k.height - 110) + "px";
    };
    t.onmouseup = secimBak; t.onkeyup = secimBak;
    t.oncancel = e => { e.preventDefault(); kapat(null); };
    t.onchange = e => { if ("goz" in e.target.dataset) { goz = e.target.checked; ciz(); } };
    t.onclick = e => {
      const x = e.target.closest("button"); if (!x) return; const v = x.dataset; e.stopPropagation();
      if ("onay" in v) { const sonra = b.acik.filter(a => !once.has(a)).length, gizlenen = [...once].filter(a => !b.acik.includes(a)).length; if (!yeni) bildir(gizlenen ? "Kaydedildi. Önceki sohbetlerde bu veri açık gitmiş olabilir." : sonra ? "Kaydedildi. Açtığınız veri bundan sonra açık gidecek." : "Kaydedildi."); return kapat(b); }
      if ("vazgec" in v) return kapat(null);
      if (v.git) { const h = [...t.querySelectorAll(".bul")].find(h => h.dataset.e === v.git); h.scrollIntoView({ block: "center", behavior: "smooth" }); h.classList.add("parla"); return setTimeout(() => h.classList.remove("parla"), 1200); }
      if (v.e) cevirE(v.e);
      else if (v.grup) { const e = bulgular(b).filter(k => k.tur === v.grup).map(k => k.e); b.acik = b.acik.filter(a => !e.includes(a)).concat(v.ac === "true" ? e : []); }
      else if (v.tur) {
        if (!herMetin(b, m => m).some(m => disinda(typeof m === "string" ? m : m.yeni, p => p.includes(secim) ? "\0" : "").includes("\0"))) return bildir("Seçim tek satırda olmalı ve gizli bir veri içermemeli.");
        const y = etiketVer(d, secim, v.tur); b.metin = herMetin(b, m => disinda(m, p => p.split(secim).join(`{${secim}|${y}}`))); b.acik = b.acik.filter(a => a !== y); getSelection().removeAllRanges();
      } else return;
      const odak = v.e; ciz(); if (odak) (x.classList.contains("bul") ? $(`.bul[data-e="${odak}"]`, t) : $(`.anahtar[data-e="${odak}"]`, t))?.focus({ preventScroll: true });
    };
    ciz(); if (!t.open) t.showModal(); $("[data-onay]", t).focus();
  });
}
async function sansurDuzenle(id) {
  const b = durum.belgeler[id], d = dosyaBul(b.dosya), s = await incele(b, d); if (!s) return;
  const l = esleri(b); // every file gets the same choice, written with its own labels
  for (const [k, x] of l) durum.belgeler[k] = k === id ? s : { ...yenidenEtiketle(dosyaBul(x.dosya), structuredClone(s)), dosya: x.dosya };
  sakla(); ekranYenile(); if (l.length > 1) bildir(`Kaydedildi, belgenin bulunduğu ${l.length} dosyada güncellendi.`);
}
function indir(id, acikMi) {
  const b = durum.belgeler[id], duz = durum.degisim["duz" + id], m = duz ? [acMetin(b, duz)] : acikUygula(b).map((m, i) => typeof m === "string" ? m : durum.degisim[id + i] === "evet" ? m.yeni : m.eski).filter(Boolean);
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\ufeff" + m.map(x => (acikMi ? gercek(x) : gizli(x)).replace(/^#+ /, "")).join("\r\n\r\n")], { type: "text/plain" }));
  a.download = acikMi ? b.ad + ".txt" : `belge_${Object.keys(durum.belgeler).indexOf(id) + 1}_sansurlu.txt`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); bildir("İndirildi. Taslakta .txt iner, uygulamada Word inecek.");
}

/* ---------- attaching to a message ---------- */
let ekliler = new Set();
const yarim = {}; // unsent message of every file: it may never appear in another file
function yarimiSakla() { if (dosya) yarim[dosya.id] = { yazi: $("#yaz").value, ekliler, acikAdlar }; }
function yarimiGetir() { const y = yarim[dosya.id] || {}; $("#yaz").value = y.yazi || ""; ekliler = y.ekliler || new Set(); acikAdlar = y.acikAdlar || new Set(); eklileriGoster(); adlariGoster(); }
function eklileriGoster() { const y = $("#ekliler"); y.hidden = !ekliler.size; y.innerHTML = [...ekliler].map(id => `<span>${ikon(durum.belgeler[id].tur)}${esc(durum.belgeler[id].ad)}<button type="button" data-ekcikar="${id}" aria-label="${esc(durum.belgeler[id].ad)} ekini çıkar">×</button></span>`).join(""); }
function ekMenu(ac = $("#ekmenu").hidden) { $("#ekmenu").hidden = !ac; $("#ekle").setAttribute("aria-expanded", ac); if (ac) $("#ekmenu button").focus(); }
function yuklenenlerdenSec() {
  ekMenu(false); const secili = new Set(); let ara = "";
  const liste = () => { const h = ara.toLocaleLowerCase("tr"); return [dosya, ...durum.dosyalar.filter(d => d !== dosya)].map(d => [d, Object.entries(durum.belgeler).filter(([, b]) => b.dosya === d.id && (d === dosya || !esleri(b).some(([, x]) => x.dosya === dosya.id)) && (b.ad + " " + d.ad).toLocaleLowerCase("tr").includes(h))]).filter(([, l]) => l.length).map(([d, l]) => `<h3>${d === dosya ? "Bu dosyada" : esc(d.ad)}</h3>${d === dosya ? "" : "<p>Seçtiğiniz belge bu dosyada da kullanılır. Adlar bu dosyanın etiketleriyle gizlenir.</p>"}${l.map(([id, b]) => `<label class="secb"><input type="checkbox" value="${id}" ${secili.has(id) ? "checked" : ""}>${ikon(b.tur)}<span>${esc(b.ad)}<small>${b.tur}, ${b.sayfa} sayfa</small></span></label>`).join("")}`).join("") || "<p>Eşleşen belge yok.</p>"; };
  pencere(`<h2>Yüklenen belgelerden seç</h2><input id="ekara" type="search" placeholder="Belge veya dosya adı ara" aria-label="Belge ara"><div id="eklist">${liste()}</div><div class="dugmeler"><button data-is="pencereKapat">Vazgeç</button><button class="birincil" id="ektamam" disabled>Ekle</button></div>`);
  $("#ekara").oninput = e => { ara = e.target.value; $("#eklist").innerHTML = liste(); };
  $("#eklist").onchange = e => { e.target.checked ? secili.add(e.target.value) : secili.delete(e.target.value); $("#ektamam").disabled = !secili.size; $("#ektamam").textContent = secili.size ? `${secili.size} belge ekle` : "Ekle"; };
  $("#ektamam").onclick = () => {
    for (let id of secili) { if (durum.belgeler[id].dosya !== dosya.id) { const b = structuredClone(durum.belgeler[id]), y = yeniId(); b.dosya = dosya.id; durum.belgeler[y] = yenidenEtiketle(dosya, b); id = y; } tahtayaIgnele(dosya, id); ekliler.add(id); }
    $("#pencere").close(); sakla(); tahtaCiz(); eklileriGoster(); $("#yaz").focus();
  };
}

/* ---------- page: all documents ---------- */
let ekran = "ana", suzgec = { dosya: "", ara: "" };
function belgelerEkrani(did = "") {
  const donus = dosya ? dosya.id : suzgec.donus; yarimiSakla(); dosya = null; ekran = "belgeler"; suzgec = { ...suzgec, dosya: did, donus }; belgeKapat(); document.body.className = "ana";
  $("#ana").innerHTML = `<div class="anabas"><h1>Belgeler</h1>${donus ? `<button data-dosya="${donus}">${esc(durum.dosyalar.find(d => d.id === donus).ad)} dosyasına dön</button>` : ""}</div><div class="suz"><input type="search" id="bara" placeholder="Belge adı ara" aria-label="Belge ara" value="${esc(suzgec.ara)}"><select id="bdosya" aria-label="Dosyaya göre süz"><option value="">Bütün dosyalar</option>${durum.dosyalar.map(d => `<option value="${d.id}" ${d.id === did ? "selected" : ""}>${esc(d.ad)}</option>`).join("")}</select></div><div id="btablo"></div>`;
  const ciz = () => {
    const h = suzgec.ara.toLocaleLowerCase("tr"), l = Object.entries(durum.belgeler).filter(([, b]) => (suzgec.dosya ? b.dosya === suzgec.dosya : esleri(b)[0][1] === b) && b.ad.toLocaleLowerCase("tr").includes(h));
    $("#btablo").innerHTML = l.map(([id, b]) => { const f = bulgular(b), a = f.filter(x => b.acik.includes(x.e)).length; return `<div class="bsatir">${ikon(b.tur)}<div class="bad"><strong>${esc(b.ad)}</strong><span>${b.tur}, ${b.sayfa} sayfa</span></div><div class="bdos">${esleri(b).map(([, x]) => `<button data-dosya="${x.dosya}">${esc(dosyaBul(x.dosya).ad)}</button>`).join("")}</div><span>${f.length - a} gizli${a ? `, <b class="yakin">${a} açık</b>` : ""}</span><div class="bis"><button data-bduz="${id}">İncele ve düzenle</button><button data-bind="${id}">Sansürlü indir</button></div></div>`; }).join("") || `<p>${h || suzgec.dosya ? "Bu süzgece uyan belge yok." : "Henüz belge yok. Bir dosya açıp belge ekleyin."}</p>`;
  };
  $("#bara").oninput = e => { suzgec.ara = e.target.value; ciz(); }; $("#bdosya").onchange = e => { suzgec.dosya = e.target.value; ciz(); }; ciz();
}
document.addEventListener("click", e => {
  const b = e.target.closest("button"), v = b?.dataset || {}; if (!e.target.closest("#ekmenu,#ekle")) ekMenu(false);
  if (v.ekcikar) { ekliler.delete(v.ekcikar); eklileriGoster(); } else if (v.bduz) sansurDuzenle(v.bduz); else if (v.bind) indir(v.bind, false);
});
