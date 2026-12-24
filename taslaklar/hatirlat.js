// Document icons and reminders of the drafts. Loaded before motor.js; uses its helpers when called.
const BICIMLER = { // extension or type -> [label, colour, drawing inside the page]
  pdf: ["PDF", "#b3261e", '<path d="M20 28h28M20 38h18M20 48h14"/><circle cx="54" cy="47" r="9"/><path d="M50 47l3 3 5-6M49 55l-2 9 7-4 7 4-2-9"/>'],
  word: ["DOC", "#23569b", '<path d="M20 30h44M20 39h44M20 48h44M20 57h28"/>'],
  excel: ["XLS", "#1f7244", '<path d="M20 28h44v30H20zM20 38h44M20 48h44M35 28v30M50 28v30"/>'],
  metin: ["TXT", "#5a6270", '<path d="M20 28h34v14H34l-6 6v-6h-8zM38 48h26v11h-5v5l-6-5H38z"/>'],
  udf: ["UDF", "#0f5c5c", '<path d="M42 25v34M32 59h20M24 31h36M24 31l-7 16h14zM60 31l-7 16h14z"/>'],
  resim: ["RESİM", "#7a4a96", '<path d="M20 28h44v30H20zM22 56l13-15 9 10 6-6 12 11"/><circle cx="53" cy="36" r="3.5"/>'],
  taslak: ["TASLAK", "#8a5a00", '<path d="M20 56h22M20 47h14M36 50l22-24 6 6-22 23-8 2z"/>'],
  diger: ["BELGE", "#5a6270", '<path d="M20 32h44M20 42h44M20 52h30"/>'],
};
const BICIM_ADI = { pdf: "pdf", word: "word", docx: "word", doc: "word", xlsx: "excel", xls: "excel", csv: "excel", metin: "metin", txt: "metin", udf: "udf", png: "resim", jpg: "resim", jpeg: "resim", taslak: "taslak" };
function ikon(tur) {
  const [ad, renk, cizim] = BICIMLER[BICIM_ADI[tur.toLowerCase()] || "diger"];
  return `<svg class="ikon" viewBox="0 0 84 100" style="--i:${renk}" aria-hidden="true"><path class="yaprak" d="M8 2h50l20 20v70a6 6 0 0 1-6 6H8a6 6 0 0 1-6-6V8a6 6 0 0 1 6-6z"/><path class="kivrim" d="M58 2v14a6 6 0 0 0 6 6h14z"/><g class="cizim">${cizim}</g><path class="serit" d="M2 72h76v20a6 6 0 0 1-6 6H8a6 6 0 0 1-6-6z"/><text x="40" y="90" text-anchor="middle">${ad}</text></svg>`;
}

/* ---------- reminders: {id, metin, zaman (ms), caldi} in every file ---------- */
const simdi = () => { const g = new Date(), b = new Date(BUGUN); b.setHours(g.getHours(), g.getMinutes(), g.getSeconds(), 0); return b.getTime(); };
const anGun = (gun, saat, dk = 0) => new Date(BUGUN.getFullYear(), BUGUN.getMonth(), BUGUN.getDate() + gun, saat, dk).getTime();
const saatYaz = z => { const d = new Date(z), i = n => String(n).padStart(2, "0"); return i(d.getHours()) + "." + i(d.getMinutes()); };
const gunFarki = z => Math.round((new Date(z).setHours(0, 0, 0, 0) - BUGUN) / 864e5);
const zamanYaz = z => { const f = gunFarki(z), d = new Date(z); return (f === 0 ? "Bugün" : f === 1 ? "Yarın" : [d.getDate(), d.getMonth() + 1, d.getFullYear()].map(n => String(n).padStart(2, "0")).join(".")) + " " + saatYaz(z); };
const ORNEK_HATIRLATMA = () => ({
  karacelik: [{ id: "h1", metin: "Müvekkili ara, kapı kayıtlarını iste", zaman: simdi() + 2 * 36e5 }, { id: "h2", metin: "İtiraz dilekçesini son kez oku", zaman: anGun(6, 9, 30) }],
  yalicinar: [{ id: "h3", metin: "Cevap dilekçesini UYAP'tan gönder", zaman: anGun(1, 14) }],
  oruchan: [{ id: "h4", metin: "Ödeme yapıldı mı, müvekkile sor", zaman: anGun(8, 11) }],
});
function hatirlatmalariHazirla() { const o = ORNEK_HATIRLATMA(); for (const d of durum.dosyalar) { d.hatirlatmalar ||= o[d.id] || []; hatirKartiKoy(d); } }
function hatirKartiKoy(d) { if (!d.ogeler.some(o => o.hatir)) d.ogeler.push({ id: "hatir", hatir: true, x: d.id === "karacelik" ? 235 : 0, y: d.id === "karacelik" ? 510 : 0 }); }
const hepsi = () => durum.dosyalar.flatMap(d => d.hatirlatmalar.map(h => ({ ...h, d }))).sort((a, b) => a.zaman - b.zaman);
const acikListe = new Set(); // which "done" and "more" parts are open
const hatirSatiri = (h, d, dosyaAdi) => `<li class="${h.bitti ? "bitti" : h.zaman <= simdi() ? "yakin" : ""}"><button class="bitir" data-hbitir="${h.id}" data-d="${d.id}" aria-pressed="${!!h.bitti}" aria-label="Yapıldı: ${esc(h.metin)}" title="${h.bitti ? "Geri al" : "Yapıldı"}"></button><button class="hmetin" data-hduzen="${h.id}" data-d="${d.id}" title="Değiştir"><span>${esc(h.metin)}</span><small>${zamanYaz(h.zaman)}${dosyaAdi ? ", " + esc(d.ad) : ""}</small></button></li>`;
// One list everywhere: what waits on top, what is done below, like a to-do app.
function hatirListesi(liste, anahtar, { dosyaAdi = false, sinir = 99, ekle = null } = {}) {
  const satir = h => hatirSatiri(h, h.d, dosyaAdi), bekleyen = liste.filter(h => !h.bitti), biten = liste.filter(h => h.bitti).sort((a, b) => b.bitti - a.bitti);
  const fazla = bekleyen.length - sinir, hepsiAcik = acikListe.has(anahtar + "+"), acik = acikListe.has(anahtar);
  return `<div class="hatirlar"><ul>${bekleyen.slice(0, hepsiAcik ? 99 : sinir).map(satir).join("")}</ul><div class="haltsatir">${fazla > 0 ? `<button data-hac="${anahtar}+">${hepsiAcik ? "Daha az göster" : fazla + " tane daha"}</button>` : ""}${ekle ? `<button data-hekle="${ekle}">Hatırlatma ekle</button>` : ""}</div>${biten.length ? `<button class="tamam" data-hac="${anahtar}" aria-expanded="${acik}">Tamamlandı <b>${biten.length}</b></button>${acik ? `<ul>${biten.map(satir).join("")}</ul>` : ""}` : ""}</div>`;
}
const dosyaninki = d => hepsi().filter(h => h.d === d);
const dosyaAlti = d => hatirListesi(dosyaninki(d), d.id, { sinir: 2, ekle: d.id });
function bugunkuler() { const l = hepsi().filter(h => h.bitti ? gunFarki(h.bitti) === 0 : gunFarki(h.zaman) <= 0); return l.length ? `<section class="bugunku"><h2>Bugün hatırlatılacaklar</h2>${l.some(h => !h.bitti) ? "" : "<p>Bugün için bekleyen kalmadı.</p>"}${hatirListesi(l, "bugun", { dosyaAdi: true })}</section>` : ""; }
const hatirKarti = o => `<div class="oge hatirkart" data-id="${o.id}" tabindex="0" aria-label="Hatırlatmalar"><i class="igne"></i><strong>Hatırlatmalar</strong>${hatirListesi(dosyaninki(dosya), "tahta" + dosya.id, { ekle: dosya.id })}</div>`;
function hatirYenile() {
  const odak = document.activeElement?.dataset?.hbitir; sakla();
  if (dosya) tahtaCiz(); else if (ekran === "ana") { const y = $("#ana").scrollTop; anaEkran(); $("#ana").scrollTop = y; }
  if (odak) $(`[data-hbitir="${odak}"]`)?.focus({ preventScroll: true });
}
const alanDegeri = z => { const d = new Date(z), i = n => String(n).padStart(2, "0"); return `${d.getFullYear()}-${i(d.getMonth() + 1)}-${i(d.getDate())}T${i(d.getHours())}:${i(d.getMinutes())}`; };
function hatirForm(d, h) {
  const hizli = [["1 dakika sonra", simdi() + 6e4], ["1 saat sonra", simdi() + 36e5], ["Yarın 09.00", anGun(1, 9)]];
  if (d.sure && kalan(d.sure.tarih) > 1) hizli.push(["Süreden 1 gün önce", anGun(kalan(d.sure.tarih) - 1, 9)]);
  pencere(`<form method="dialog" id="hatirForm"><h2>${h ? "Hatırlatmayı değiştir" : "Hatırlatma ekle"}</h2><p>${esc(d.ad)}</p><label>Ne hatırlatılsın?<input name="metin" required maxlength="120" value="${h ? esc(h.metin) : ""}" placeholder="Örnek: Müvekkili ara" autofocus></label><label>Ne zaman?<input type="datetime-local" name="zaman" required value="${alanDegeri(h ? h.zaman : anGun(1, 9))}"></label><div class="hizli">${hizli.map(([a, z]) => `<button type="button" data-hizli="${z}">${a}</button>`).join("")}</div><div class="dugmeler">${h ? `<button type="button" data-hsil="${h.id}" data-d="${d.id}">Sil</button>` : ""}<button type="button" data-is="pencereKapat">Vazgeç</button><button class="birincil">Kaydet</button></div></form>`);
  let tam = h ? h.zaman : null; const f = $("#hatirForm");
  f.onclick = e => { const b = e.target.closest("[data-hizli]"); if (b) { tam = +b.dataset.hizli; f.zaman.value = alanDegeri(tam); } };
  f.zaman.oninput = () => tam = null;
  f.onsubmit = e => {
    const metin = f.metin.value.trim(), zaman = tam ?? new Date(f.zaman.value).getTime(); if (!metin) return e.preventDefault();
    if (zaman <= simdi()) { e.preventDefault(); f.zaman.setCustomValidity("Geçmiş bir zaman seçtiniz. İleri bir zaman seçin."); f.zaman.reportValidity(); f.zaman.addEventListener("input", () => f.zaman.setCustomValidity(""), { once: true }); return; }
    if (h) Object.assign(h, { metin, zaman, caldi: false, bitti: null }); else hatirKur(d, metin, zaman);
    hatirYenile(); bildir(`${zamanYaz(zaman)} için kaydedildi.`);
  };
}
function hatirBitir(d, id) { // done ones are not deleted, they move under "Tamamlandı"
  const h = d.hatirlatmalar.find(h => h.id === id); h.bitti = h.bitti ? null : simdi(); if (!h.bitti && h.zaman <= simdi()) h.caldi = true;
  if (h.bitti) for (const k of ["bugun", d.id, "tahta" + d.id]) acikListe.add(k);
  $(`#calan [data-h="${id}"]`)?.remove(); hatirYenile();
}
function hatirKur(d, metin, zaman) { d.hatirlatmalar.push({ id: yeniId(), metin, zaman }); }
function hatirSil(d, id, mesaj) { const eski = d.hatirlatmalar; d.hatirlatmalar = eski.filter(h => h.id !== id); $(`#calan [data-h="${id}"]`)?.remove(); hatirYenile(); bildir(mesaj, () => { d.hatirlatmalar = eski; hatirYenile(); }); }
function sohbettenHatirlat(m) { // "yarın 10.30'da müvekkili aramayı hatırlat"
  const k = m.toLocaleLowerCase("tr"), sonra = k.match(/(\d+) ?(dakika|dk|saat|gün) sonra/), saat = k.match(/(\d{1,2})[.:](\d{2})/) || k.match(/saat (\d{1,2})/);
  const s = saat ? [Math.min(23, +saat[1]), Math.min(59, +(saat[2] || 0))] : [9, 0];
  let z = sonra && sonra[2] !== "gün" ? simdi() + sonra[1] * (sonra[2] === "saat" ? 36e5 : 6e4) : anGun(sonra ? +sonra[1] : /yarın/.test(k) || !saat ? 1 : 0, ...s);
  if (z <= simdi()) z += 864e5;
  const metin = m.replace(/\d+ ?(dakika|dk|saat|gün) sonra|yarın|bugün|(saat )?\d{1,2}([.:]\d{2})?['’]?([dt][ae])?(?![\p{L}\d])|(bana )?hatırlat\p{L}*/giu, " ").replace(/\s+/g, " ").trim().replace(/m[ae]y[ıi]$/, "") || "Dosyaya bak"; // "aramayı" -> "ara"
  return [metin[0].toLocaleUpperCase("tr") + metin.slice(1), z];
}
function calanlariGoster() {
  for (const h of hepsi()) {
    if (h.bitti || h.caldi || h.zaman > simdi()) continue;
    h.d.hatirlatmalar.find(x => x.id === h.id).caldi = true; sakla();
    $("#calan").insertAdjacentHTML("beforeend", `<div class="cal" data-h="${h.id}" role="alert"><small>${esc(h.d.ad)}, ${saatYaz(h.zaman)}</small><strong>${esc(h.metin)}</strong><div><button class="birincil" data-hbitir="${h.id}" data-d="${h.d.id}">Yapıldı</button><button data-hertele="${h.id}" data-d="${h.d.id}">10 dakika ertele</button><button data-dosya="${h.d.id}">Dosyayı aç</button></div></div>`);
  }
}
document.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return; const v = b.dataset, d = durum.dosyalar.find(x => x.id === (v.d || v.hekle ));
  if (v.hekle) hatirForm(d);
  else if (v.hduzen) hatirForm(d, d.hatirlatmalar.find(h => h.id === v.hduzen));
  else if (v.hbitir) hatirBitir(d, v.hbitir); else if (v.hac) { acikListe.has(v.hac) ? acikListe.delete(v.hac) : acikListe.add(v.hac); hatirYenile(); } else if (v.hsil) { $("#pencere").close(); hatirSil(d, v.hsil, "Hatırlatma silindi."); }
  else if (v.hertele) { const h = d.hatirlatmalar.find(h => h.id === v.hertele); h.zaman = simdi() + 6e5; h.caldi = false; b.closest(".cal").remove(); hatirYenile(); bildir(`${saatYaz(h.zaman)} için ertelendi.`); }
  if (v.dosya) b.closest(".cal")?.remove();
});
