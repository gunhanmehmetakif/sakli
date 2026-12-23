// Made-up API with the same contract, loaded only in a plain browser. Never used by the real app.
// URL switches: ?kurulum ?bos ?eksik ?hizli ?pdf ?word ?tablo ?ayni ?donemsiz
(() => {
const q = new URLSearchParams(location.search), fast = q.has("hizli") ? .15 : 1, wait = ms => new Promise(r => setTimeout(r, ms * fast)), clone = x => JSON.parse(JSON.stringify(x));
const NAMES = App.TYPES, POINTS = { TC: 40, IBAN: 30, DOGUM: 15, ADRES: 15, TELEFON: 10, EPOSTA: 10, PLAKA: 10, NUMARA: 10, DOSYANO: 10, KISI: 5, KURUM: 3, YER: 1, DIGER: 5 };
const LABEL = { KISI: "İSİM", DOGUM: "DOĞUM_TARİHİ", DOSYANO: "DOSYA_NO", DIGER: "DİĞER" };
const known = [["KISI", "Elif Taşkın"], ["KISI", "Kerem Aydoğan"], ["KISI", "Selin Korkut"], ["KURUM", "Mavişehir Lojistik A.Ş."], ["ADRES", "Örnek Mah. Deneme Sok. No: 12 Daire: 4"], ["TC", "11111111110"], ["TELEFON", "0555 000 00 01"], ["TELEFON", "0555 000 00 02"], ["IBAN", "TR00 0000 0000 0000 0000 0000 01"], ["EPOSTA", "selin@ornek.com"], ["KISI", "Hasan Taşkın"], ["DOGUM", "01.02.2003"], ["NUMARA", "2026000123"]];
const count = {}, dict = known.map(([tur, gercek]) => entry(tur, gercek));
function entry(tur, gercek) { count[tur] = (count[tur] || 0) + 1; return { tur, tur_adi: NAMES[tur], gercek, etiket: `[${LABEL[tur] || tur}_${count[tur]}]` }; }
const KIRA = `KİRA SÖZLEŞMESİ

Kiraya veren Elif Taşkın (TC: 11111111110) ile kiracı Kerem Aydoğan aşağıdaki koşullarda anlaşmıştır.

Kiralanan taşınmaz Örnek Mah. Deneme Sok. No: 12 Daire: 4 adresindeki dairedir. Aylık kira 24.000 TL'dir ve her ayın 5'ine kadar TR00 0000 0000 0000 0000 0000 01 hesabına yatırılır.

Sözleşme 1 yıl sürelidir. Kiracı en az 30 gün önce yazılı bildirimle sözleşmeyi feshedebilir.

Kiracıya 0555 000 00 01 numarasından ulaşılır.`;
const IHTAR = `ÖDEME İHTARI

Elif Taşkın adına, kiracı Kerem Aydoğan tarafına bildirilir.

Kasım ve Aralık aylarına ait toplam 48.000 TL kira bedeli ödenmemiştir.
Bedelin bu ihtarın tebliğinden itibaren 30 gün içinde ödenmesi istenir.`;
const SIKAYET = `Merhaba, ben Selin Korkut. Mavişehir Lojistik A.Ş. ile gönderdiğim koli 9 gün gecikti.

Ücret iadesi istiyorum. Bana 0555 000 00 02 numarasından veya selin@ornek.com adresinden ulaşabilirsiniz.`;
const M = document.createElement("canvas").getContext("2d"), font = (s, b) => `${b ? 700 : 400} ${s}px Arial, sans-serif`;
// A made-up student certificate: [text, x, y, size, bold, align]
const CERT = [["T.C.", 297, 62, 11, 1, "center"], ["ÖRNEK ÜNİVERSİTESİ", 297, 78, 13, 1, "center"], ["Öğrenci İşleri Birimi", 297, 94, 10, 0, "center"], ["ÖĞRENCİ BELGESİ", 297, 146, 17, 1, "center"], ["Belge tarihi: 23.12.2026", 540, 178, 9, 0, "right"],
  ...[["T.C. kimlik no", "11111111110"], ["Adı soyadı", "Elif Taşkın"], ["Baba adı", "Hasan Taşkın"], ["Doğum tarihi", "01.02.2003"], ["Öğrenci no", "2026000123"], ["Fakülte", "Mühendislik Fakültesi"], ["Program", "Bilgisayar Mühendisliği (Lisans)"], ["Sınıf", "2. sınıf"], ["Öğrenim durumu", "Aktif öğrenci"]].flatMap(([a, b], i) => [[a, 64, 211 + i * 25, 10, 1], [b, 186, 211 + i * 25, 10, 0]]),
  ["Yukarıda bilgileri yazılı Elif Taşkın, üniversitemizin kayıtlı öğrencisidir. Bu belge ilgilinin isteği", 55, 462, 10, 0], ["üzerine, ilgili makama sunulmak için düzenlenmiştir.", 55, 478, 10, 0], ["İkamet adresi: Örnek Mah. Deneme Sok. No: 12 Daire: 4", 55, 508, 10, 0],
  ["Kerem Aydoğan", 455, 640, 10, 1, "center"], ["Öğrenci İşleri Sorumlusu", 455, 655, 9, 0, "center"], ["Bu belge örnektir, resmî bir geçerliliği yoktur.", 297, 800, 8, 0, "center"]];
const PICS = [{ tur: "resim", tur_adi: "Logo", x: 55, y: 44, w: 56, h: 56 }, { tur: "barkod", tur_adi: "Barkod", x: 420, y: 48, w: 120, h: 34 }, { tur: "resim", tur_adi: "Fotoğraf", x: 452, y: 200, w: 82, h: 104 }, { tur: "resim", tur_adi: "İmza", x: 405, y: 582, w: 100, h: 42 }, { tur: "karekod", tur_adi: "Karekod", x: 55, y: 690, w: 82, h: 82 }];
const CERT_TEXT = CERT.map(l => l[0]).join("\n");
// Lines of a PDF with their place in the text; the boxes are measured from them.
function typeset(text) {
  let at = 0; const pages = [[]];
  if (text === CERT_TEXT) { CERT.forEach(([s, x, y, size, b, al]) => { M.font = font(size, b); const w = M.measureText(s).width; pages[0].push({ s, a: at, x: al === "center" ? x - w / 2 : al === "right" ? x - w : x, y, size, b }); at += s.length + 1; }); return pages; }
  let y = 80; const put = (s, a) => { if (y > 770) { pages.push([]); y = 80; } if (s.trim()) pages[pages.length - 1].push({ s, a, x: 70, y, size: 11, b: 0 }); y += 18; };
  text.split("\n").forEach(p => { M.font = font(11, 0); let s = "", a = at; for (const w of p.match(/\S+\s*/g) || []) { if (s && M.measureText(s + w).width > 455) { put(s, a); a += s.length; s = ""; } s += w; } put(s, a); at += p.length + 1; });
  return pages;
}
function pdfPages(d, t) {
  d.lines = d.lines || typeset(d.text); let at = 0; const spots = [];
  t.parcalar.forEach(p => { const n = (p.metin ?? p.gercek).length; if (p.id != null) spots.push([p, at, at + n]); at += n; });
  return d.lines.map((ls, i) => ({ no: i + 1, genislik: 595, yukseklik: 842, kutular: ls.flatMap(l => spots.filter(([, a, b]) => a < l.a + l.s.length && b > l.a).map(([p, a, b]) => {
    M.font = font(l.size, l.b); const u = Math.max(0, a - l.a), v = Math.min(l.s.length, b - l.a), x0 = M.measureText(l.s.slice(0, u)).width, w = M.measureText(l.s.slice(u, v).trimEnd()).width;
    return { bulgu_id: p.id, etiket: p.etiket, x: l.x + x0 - 1, y: l.y - l.size, w: w + 2, h: l.size * 1.3 }; })) }));
}
function drawPdf(d, no, hide) {
  const c = document.createElement("canvas"); c.width = 1190; c.height = 1684; const x = c.getContext("2d"); x.scale(2, 2); x.fillStyle = "#fff"; x.fillRect(0, 0, 595, 842);
  if (d.text === CERT_TEXT) {
    x.strokeStyle = "#8a8f99"; x.lineWidth = .7; for (let i = 0; i <= 9; i++) { x.beginPath(); x.moveTo(55, 194 + i * 25); x.lineTo(436, 194 + i * 25); x.stroke(); } [55, 176, 436].forEach(v => { x.beginPath(); x.moveTo(v, 194); x.lineTo(v, 419); x.stroke(); });
    x.strokeStyle = "#1f3f77"; x.lineWidth = 2; x.beginPath(); x.moveTo(55, 116); x.lineTo(540, 116); x.stroke(); x.beginPath(); x.arc(83, 72, 26, 0, 7); x.stroke(); x.fillStyle = "#1f3f77"; x.fillRect(71, 66, 24, 14); x.beginPath(); x.moveTo(66, 66); x.lineTo(83, 54); x.lineTo(100, 66); x.fill();
    x.fillStyle = "#111"; for (let i = 0, p = 420; p < 538; i++) { const w = 1 + (i * 7 % 3); x.fillRect(p, 48, w, 34); p += w + 1 + (i * 5 % 3); }
    x.fillStyle = "#cfd6de"; x.fillRect(452, 200, 82, 104); x.fillStyle = "#8893a0"; x.beginPath(); x.arc(493, 240, 17, 0, 7); x.fill(); x.beginPath(); x.ellipse(493, 300, 32, 34, 0, Math.PI, 0); x.fill();
    x.strokeStyle = "#22408a"; x.lineWidth = 1.4; x.beginPath(); x.moveTo(410, 612); x.bezierCurveTo(430, 570, 440, 640, 455, 600); x.bezierCurveTo(465, 575, 475, 630, 502, 596); x.stroke();
    x.fillStyle = "#111"; for (let i = 0; i < 25; i++) for (let j = 0; j < 25; j++) { const f = [[0, 0], [18, 0], [0, 18]].find(([a, b]) => i >= a && i < a + 7 && j >= b && j < b + 7), u = f && Math.max(Math.abs(i - f[0] - 3), Math.abs(j - f[1] - 3)); if (f ? u !== 2 : (i * 13 + j * 7 + i * j) % 5 < 2) x.fillRect(55 + i * 3.28, 690 + j * 3.28, 3.3, 3.3); }
  }
  x.fillStyle = "#15181c"; d.lines[no - 1].forEach(l => { x.font = font(l.size, l.b); x.fillText(l.s, l.x, l.y); });
  if (hide) { x.textAlign = "center"; x.textBaseline = "middle"; hide.forEach(k => { x.fillStyle = k.tur ? "#1b2422" : "#0c4a48"; x.fillRect(k.x, k.y, k.w, k.h); const t = k.etiket || k.tur_adi; x.font = font(Math.min(10, k.h * .72, k.w / t.length / .6), 1); x.fillStyle = "#fff"; x.fillText(t, k.x + k.w / 2, k.y + k.h / 2 + .5); }); }
  return { resim: c.toDataURL("image/png") };
}
// A made-up Word file, built with JSZip. Labels are cut into runs on purpose, as Word does.
const wx = s => s.replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
async function wordFile(t) {
  const shown = t.parcalar.map(p => p.metin ?? (p.gizli ? p.etiket : p.gercek)).join(""), W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  const run = (s, pr = "") => s.split(/(?<=\[\p{L}{2})/u).map(x => `<w:r><w:rPr>${pr}</w:rPr><w:t xml:space="preserve">${wx(x)}</w:t></w:r>`).join(""), para = (s, pp = "", pr = "") => `<w:p><w:pPr>${pp}</w:pPr>${run(s, pr)}</w:p>`;
  const lines = shown.split("\n").filter(Boolean), cell = (s, b) => `<w:tc><w:tcPr><w:tcW w:w="4500" w:type="dxa"/>${b ? '<w:shd w:val="clear" w:fill="E3EAF4"/>' : ""}</w:tcPr>${para(s, "", b ? "<w:b/>" : "")}</w:tc>`;
  const border = ["top", "left", "bottom", "right", "insideH", "insideV"].map(k => `<w:${k} w:val="single" w:sz="4" w:color="8A8F99"/>`).join("");
  const table = `<w:tbl><w:tblPr><w:tblW w:w="9000" w:type="dxa"/><w:tblBorders>${border}</w:tblBorders></w:tblPr><w:tblGrid><w:gridCol w:w="4500"/><w:gridCol w:w="4500"/></w:tblGrid>${[["Taraf", "Bilgi"], ["Kira başlangıcı", "01.01.2027"], ["Aylık kira", "24.000 TL"]].map((r, i) => `<w:tr>${r.map(c => cell(c, !i)).join("")}</w:tr>`).join("")}</w:tbl>`;
  const body = para(lines[0], '<w:jc w:val="center"/><w:spacing w:after="360"/>', '<w:b/><w:color w:val="1F3F77"/><w:sz w:val="34"/>') + lines.slice(1).map((l, i) => para(l, '<w:jc w:val="both"/><w:spacing w:after="200" w:line="320" w:lineRule="auto"/>', i % 2 ? "" : '<w:rFonts w:ascii="Georgia" w:hAnsi="Georgia"/>')).join("") + table
    + '<w:p><w:hyperlink r:id="rL"><w:r><w:rPr><w:u w:val="single"/></w:rPr><w:t>Dış bağlantı denemesi</w:t></w:r></w:hyperlink></w:p><w:altChunk r:id="rA"/>';
  const z = new JSZip(), O = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/", P = "http://schemas.openxmlformats.org/package/2006/";
  z.file("[Content_Types].xml", `<Types xmlns="${P}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="html" ContentType="text/html"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>`);
  z.file("_rels/.rels", `<Relationships xmlns="${P}relationships"><Relationship Id="r1" Type="${O}officeDocument" Target="word/document.xml"/></Relationships>`);
  z.file("word/_rels/document.xml.rels", `<Relationships xmlns="${P}relationships"><Relationship Id="rL" Type="${O}hyperlink" Target="https://example.com/disari" TargetMode="External"/><Relationship Id="rA" Type="${O}aFChunk" Target="parca.html"/></Relationships>`);
  z.file("word/parca.html", "<script>window.top.altChunkCalisti=1</script><p>Gömülü parça</p>");
  z.file("word/document.xml", `<?xml version="1.0" encoding="UTF-8"?><w:document ${W}><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1417" w:right="1417" w:bottom="1417" w:left="1417" w:header="708" w:footer="708"/></w:sectPr></w:body></w:document>`);
  return { dosya: await z.generateAsync({ type: "base64" }) };
}
// A made-up workbook: 5000 rows; one name appears only near the end.
const COLS = [["Sıra", 7], ["Adı soyadı", 24], ["TC kimlik no", 17], ["Departman", 20], ["Telefon", 18], ["Maaş", 13], ["Açıklama", 44], ["Şehir", 14], ["Durum", 12]];
const bookCell = (s, r, c) => {
  if (s === 2) return r === 1 ? ["Toplam çalışan", "Ortalama maaş"][c] : r === 2 ? ["4.998", "48.250"][c] : "";
  if (r === 1) return c ? "" : "2026 personel listesi"; if (r === 2) return COLS[c][0];
  const i = r - 2, who = r === 4200 ? "Selin Korkut" : i % 9 === 1 ? "Elif Taşkın" : i % 9 === 5 ? "Kerem Aydoğan" : `Çalışan ${i}`;
  return [String(i), who, /^Ç/.test(who) ? "" : "11111111110", ["Hukuk", "Muhasebe", "Satış"][i % 3], i % 9 === 1 ? "0555 000 00 01" : "", `${40 + i % 30}.500`, i % 7 ? "" : i % 14 ? "Yıllık izin kullanıyor, dönüş tarihi belli değil" : "İki satırlık\nnot", ["Ankara", "İzmir"][i % 2], "Aktif"][c];
};
const BOOK = [{ no: 1, ad: "Personel", satir_sayisi: 5000, sutunlar: COLS.map((c, i) => ({ harf: String.fromCharCode(65 + i), genislik: c[1] * 7 + 5 })), birlesik: ["A1:I1"] }, { no: 2, ad: "Özet", satir_sayisi: 2, sutunlar: [{ harf: "A", genislik: 159 }, { harf: "B", genislik: 159 }], birlesik: [] }];
const BOOK_TEXT = BOOK.map(t => Array.from({ length: t.satir_sayisi }, (_, r) => t.sutunlar.map((_, c) => bookCell(t.no, r + 1, c)).join("\t")).join("\n")).join("\n\n");
const bookRows = (d, no, from, n) => { const t = BOOK[no - 1]; return Array.from({ length: Math.min(n, 200, t.satir_sayisi - from + 1) }, (_, k) => { const r = from + k, title = r === 1, top = no === 1 ? r === 2 : r === 1;
  return { no: r, yukseklik: title && no === 1 ? 35 : 20, hucreler: t.sutunlar.map((_, c) => { const s = bookCell(no, r, c); return s ? { parcalar: parts(s, d.words), kalin: title || top, italik: no === 1 && c === 6 && !top, hizala: title && no === 1 ? "orta" : no === 1 && (c === 5 || !c) && !top ? "sağ" : null, zemin: top ? "#E3EAF4" : null, yazi_rengi: title && no === 1 ? "#1F3F77" : null } : null; }) }; }); };
const LONG = Array.from({ length: 560 }, (_, i) => `Madde ${i + 1}\n${KIRA.split("\n").slice(2).join("\n")}`).join("\n\n");
let esik = { kontrol: 30, gonderme: 100 }, nextNo = 1, nextId = 1, drafts = new Map(), docs = [], chats = [], running = new Map();

function parts(text, words) {
  const re = new RegExp(`(${words.map(w => w.gercek.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") || "$^"})`), out = [], ids = new Map();
  text.split(re).forEach((s, i) => { if (!s) return; if (i % 2 === 0) return out.push({ metin: s }); const w = words.find(x => x.gercek === s); if (!ids.has(w)) ids.set(w, "b" + words.indexOf(w)); out.push({ id: ids.get(w), tur: w.tur, tur_adi: w.tur_adi, etiket: w.etiket, gercek: s, gizli: w.gizli !== false }); });
  return out;
}
function risk(found) { const puan = found.reduce((a, b) => a + (POINTS[b.tur] || 0), 0); return puan >= esik.gonderme ? { puan, karar: "GÖNDERME", neden: `Risk puanı ${esik.gonderme} veya üstünde.` } : puan >= esik.kontrol ? { puan, karar: "KONTROL ET", neden: "Gizlenmiş metni okuyup kaçan veri olmadığını doğrulayın." } : { puan, karar: "GÖNDERİLEBİLİR", neden: "Düşük risk. Yine de metne göz atın." }; }
function draft(id) {
  const d = drafts.get(id); if (!d) throw "Taslak bulunamadı. Belgeyi yeniden yükleyin.";
  const p = parts(d.text, d.words), m = new Map(); p.forEach(x => { if (x.id == null) return; if (m.has(x.id)) return m.get(x.id).adet++; const w = d.words[+x.id.slice(1)]; m.set(x.id, { ...x, adet: 1, elle: !!w.elle, ...(w.gizli === false ? { uyari: "Bu değer açık kalırsa sohbette yapay zekâya gerçek hâliyle gider." } : {}), diger_belgeler: w.ayri ? [] : docs.filter(k => k.parcalar.some(y => y.gercek === x.gercek)).map(k => k.ad) }); });
  const bulgular = [...m.values()], t = { taslak_id: id, ad: d.ad, uzanti: d.uzanti, parcalar: p, bulgular, risk: risk(bulgular) };
  t.gorunum = App.fileKind(d); if (t.gorunum === "word") t.uyarilar = ["Belgedeki resimler denetlenemedi. Üzerinde özel veri olup olmadığına bakın."]; if (t.gorunum === "tablo") t.tablolar = BOOK;
  if (/pdf$/i.test(d.uzanti)) { t.sayfalar = pdfPages(d, t); t.resimler = d.resimler; }
  return t;
}
const pub = d => ({ no: d.no, ad: d.ad, uzanti: d.uzanti, departman: d.departman, tarih: d.tarih, risk: risk(d.bulgular), bulgu_sayisi: d.bulgular.length });
function addDraft(ad, text) { const id = "t" + nextId++, ext = (/\.\w+$/.exec(ad) || [""])[0]; drafts.set(id, { ad, uzanti: ext, text, words: dict.map(x => ({ ...x })), resimler: text === CERT_TEXT ? PICS.map((r, i) => ({ id: i + 1, sayfa: 1, gizli: true, ...r })) : [] }); return { taslak_id: id, ad }; }
function approve(id, departman, tarih) { const t = draft(id), d = { no: nextNo++, ad: t.ad, uzanti: t.uzanti, departman, tarih, bulgular: t.bulgular, parcalar: t.parcalar, sayfalar: t.sayfalar, resimler: t.resimler, src: drafts.get(id) }; docs.unshift(d); drafts.delete(id); return pub(d); }
if (!q.has("bos") && !q.has("kurulum")) {
  approve(addDraft("musteri_sikayeti.txt", SIKAYET).taslak_id, "Satış", "2026-12-21"); approve(addDraft("ihtarname.pdf", IHTAR).taslak_id, "Hukuk", "2026-12-22"); approve(addDraft("kira_sozlesmesi.docx", KIRA).taslak_id, "Hukuk", "2026-12-23");
  chats = [{ id: 1, baslik: "Kira borcu ve ihtar", tarih: "2026-12-23", mesajlar: [
    { id: "m1", kim: "kullanici", parcalar: say("Kerem Aydoğan kaç aylık kirayı ödememiş, ne yapabiliriz?"), belgeler: [3, 2], model: "sonnet", tarih: "2026-12-23", durum: "tamam" },
    { id: "m2", kim: "yapay_zeka", parcalar: say("Kerem Aydoğan **iki aylık kirayı** ödememiş: Kasım ve Aralık, toplam 48.000 TL. Bu tutar sözleşmedeki aylık 24.000 TL ile uyuşuyor.\n\nYapabilecekleriniz:\n- İhtarın tebliğ tarihini doğrulayın, 30 günlük süre o gün başlar.\n- Süre dolana kadar Elif Taşkın adına yeni bir adım atmayın."), belgeler: [3, 2], model: "sonnet", tarih: "2026-12-23", durum: "tamam" }] },
    { id: 2, baslik: "Şikâyete cevap taslağı", tarih: "2026-12-21", mesajlar: [{ id: "m3", kim: "kullanici", parcalar: say("Selin Korkut için kısa bir özür yazısı hazırla."), belgeler: [1], model: "sonnet", tarih: "2026-12-21", durum: "tamam" }, { id: "m4", kim: "yapay_zeka", parcalar: say("Sayın Selin Korkut,\n\nKolinizin 9 gün gecikmesi nedeniyle özür dileriz. Ücret iadesi talebinizi aldık."), belgeler: [1], model: "sonnet", tarih: "2026-12-21", durum: "yarim" }] }];
}
function say(t) { dict.forEach(w => { t = t.split(w.etiket).join(w.gercek); }); return parts(t, dict); }
const provs = [{ tur: "claude_cli", ad: "Claude", kurulu: true, eklendi: !q.has("kurulum"), modeller: [{ id: "sonnet", ad: "Sonnet" }, { id: "opus", ad: "Opus" }], not: "Bu bilgisayardaki Claude hesabınızla çalışır." }, { tur: "codex_cli", ad: "Codex", kurulu: true, eklendi: false, modeller: [], not: "Eklenemez: denemede bilgisayardaki dosyaları okuyabildi." }, { tur: "gemini_api", ad: "Gemini", kurulu: true, eklendi: false, modeller: [{ id: "gemini-flash", ad: "Flash" }], not: "Google hesabınızdan aldığınız anahtarla çalışır." }];
if (q.has("ayni")) dict.push({ ...entry("KISI", "Elif Taşkın"), belgeler: ["personel_ozluk_dosyasi_2026_guncel.docx", "ek.pdf"] });
const prefs = { karakter: true, son_model: null };
let first = q.has("kurulum"), samples = [["is_sozlesmesi.docx", KIRA], ["ihtar_2.pdf", IHTAR], ["sikayet_2.txt", SIKAYET]];
const DEPTS = ["Hukuk", "İnsan Kaynakları", "Muhasebe", "Satış"];

// Usage numbers; every total is the sum of its parts.
function usage(donem) {
  const none = !docs.length || q.has("donemsiz") && donem !== "tumu", n = { bugun: 1, "7gun": 7, "30gun": 30, tumu: 74 }[donem], sum = (l, k) => l.reduce((a, x) => a + x[k], 0), iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  const gunler = Array.from({ length: n }, (_, k) => { const i = n - 1 - k, d = new Date(2026, 11, 23 - i), off = [0, 6].includes(d.getDay()), soru = none || off ? 0 : 3 + (i * 7 + 5) % 11; return { tarih: iso(d), soru, toplam_token: soru * (2100 + i * 613 % 1900) }; });
  const share = none ? 0 : n / 30, birimler = [["Hukuk", 14, [["İsim", 61], ["TC kimlik no", 22], ["Adres", 19], ["IBAN", 9]]], ["Satış", 12, [["İsim", 40], ["Telefon", 31], ["E-posta", 12]]], ["İnsan Kaynakları", 9, [["TC kimlik no", 44], ["İsim", 41], ["Doğum tarihi", 38]]], ["Muhasebe", 6, [["IBAN", 27], ["Kurum", 14]]]]
    .map(([departman, b, t]) => { const turler = t.map(([tur_adi, a]) => ({ tur_adi, adet: Math.round(a * share) })).filter(x => x.adet); return { departman, belge: Math.round(b * share), gizlenen: sum(turler, "adet"), turler }; }).filter(b => b.belge);
  const m = new Map(); birimler.forEach(b => b.turler.forEach(t => m.set(t.tur_adi, (m.get(t.tur_adi) || 0) + t.adet))); const turler = [...m].map(([tur_adi, adet]) => ({ tur_adi, adet })).sort((a, b) => b.adet - a.adet);
  const soru = sum(gunler, "soru"), token = sum(gunler, "toplam_token"); let left = token, cevapLeft = soru;
  const modeller = !soru ? [] : [["Claude Sonnet", .62], ["Claude Opus", .27], ["Gemini Flash", 1]].map(([ad, p], i) => { const toplam_token = i === 2 ? left : Math.round(token * p), cevap = i === 2 ? cevapLeft : Math.round(soru * p), cikti_token = Math.round(toplam_token * .18); left -= toplam_token; cevapLeft -= cevap; return { ad, cevap, girdi_token: toplam_token - cikti_token, cikti_token, toplam_token, olculmeyen_cevap: i || n < 30 ? 0 : 3 }; }).filter(x => x.cevap);
  return { toplam: { belge: sum(birimler, "belge"), gizlenen: sum(birimler, "gizlenen"), sohbet: Math.ceil(soru / 4), soru, cevap: soru, girdi_token: sum(modeller, "girdi_token"), cikti_token: sum(modeller, "cikti_token"), toplam_token: token, olculmeyen_cevap: sum(modeller, "olculmeyen_cevap") }, birimler, turler, modeller, gunler };
}
const api = {
  async durum() { setTimeout(() => window.olay("modeller", { durum: q.has("eksik") ? "eksik" : "hazir" }), 1500 * fast); return { uygulama_adi: "Saklı", karakter_adi: "Nokta", modeller: "yukleniyor", ilk_kurulum: first, departmanlar: DEPTS }; },
  async dosya_yukle(ad, b64) { await wait(300); const text = /\.txt$/i.test(ad) ? new TextDecoder().decode(Uint8Array.from(atob(b64), c => c.charCodeAt(0))) : /ogrenci/.test(ad) ? CERT_TEXT : /(xlsx|csv)$/i.test(ad) ? BOOK_TEXT : KIRA; if (/bozuk/.test(ad)) throw "Dosya açılamadı. Dosya bozuk veya şifreli olabilir."; return addDraft(ad, /uzun/.test(ad) ? LONG : text); },
  async dosya_sec() { await wait(200); return (q.has("word") ? [["is_sozlesmesi.docx", KIRA]] : q.has("tablo") ? [["personel_listesi.xlsx", BOOK_TEXT]] : q.has("pdf") ? [["ogrenci_belgesi.pdf", CERT_TEXT]] : samples.slice(0, 2)).map(([a, t]) => addDraft(a, t)); },
  async belge_tara(id) { await wait(2200); if (/taranamaz/.test(drafts.get(id).ad)) throw "Belgede okunabilir metin yok. Taranmış görüntü olabilir."; return draft(id); },
  async bulgu_degistir(id, b, gizli) { drafts.get(id).words[+b.slice(1)].gizli = gizli; return draft(id); },
  async kelime_ekle(id, kelime, tur) { const d = drafts.get(id); if (!d.text.includes(kelime)) throw `“${kelime}” metinde bulunamadı.`; if (!d.words.some(w => w.gercek === kelime)) { const e = entry(tur, kelime); dict.push(e); d.words.push({ ...e, elle: true }); } return draft(id); },
  async kisi_ayir(id, b) { const w = drafts.get(id).words[+b.slice(1)], e = entry("KISI", w.gercek); w.etiket = e.etiket; w.ayri = true; return draft(id); },
  async belge_onayla(id, dep) { await wait(500); return approve(id, dep, "2026-12-23"); },
  async taslak_iptal(id) { drafts.delete(id); return null; },
  async belgeler() { await wait(200); return docs.map(pub); },
  async belge_getir(no) { await wait(150); const d = docs.find(x => x.no === no); if (!d) throw "Belge bulunamadı."; return { ...pub(d), parcalar: d.parcalar, gorunum: App.fileKind(d), ...(App.fileKind(d) === "tablo" ? { tablolar: BOOK } : {}), ...(d.sayfalar ? { sayfalar: d.sayfalar.map(s => ({ ...s, kutular: [] })) } : {}) }; },
  async taslak_sayfa(id, n) { await wait(250); if (/sayfasiz/.test(drafts.get(id).ad)) throw "Sayfa görüntüsü hazırlanamadı."; window.ornekSayfa = (window.ornekSayfa || 0) + 1; return drawPdf(drafts.get(id), n); },
  async belge_sayfa(no, n) { await wait(250); const d = docs.find(x => x.no === no), acik = new Set(d.bulgular.filter(b => !b.gizli).map(b => b.id)); return drawPdf(d.src, n, [...d.sayfalar[n - 1].kutular.filter(k => !acik.has(k.bulgu_id)), ...d.resimler.filter(r => r.gizli && r.sayfa === n)]); },
  async taslak_word(id) { await wait(250); return wordFile(draft(id)); },
  async belge_word(no) { await wait(250); return wordFile(docs.find(x => x.no === no)); },
  async taslak_satirlar(id, t, a, n) { await wait(60); window.ornekSatir = (window.ornekSatir || 0) + 1; return bookRows(drafts.get(id), t, a, n); },
  async belge_satirlar(no, t, a, n) { await wait(60); return bookRows(docs.find(x => x.no === no).src, t, a, n); },
  async resim_degistir(id, r, gizli) { drafts.get(id).resimler.find(x => x.id === r).gizli = gizli; return draft(id); },
  async belge_indir(no) { await wait(300); return { yol: `(örnek) sansurlu_${docs.find(x => x.no === no).ad}` }; },
  async belge_sil(no) { docs = docs.filter(d => d.no !== no); return null; },
  async sohbetler() { return chats.map(({ id, baslik, tarih }) => ({ id, baslik, tarih })); },
  async sohbet_getir(id) { await wait(150); const c = chats.find(x => x.id === id); if (!c) throw "Sohbet bulunamadı."; return c; },
  async sohbet_sil(id) { chats = chats.filter(c => c.id !== id); return null; },
  async sohbet_csv(id) { await wait(300); const n = chats.filter(c => id == null || c.id === id).reduce((a, c) => a + c.mesajlar.length, 0); return { yol: "(örnek) sohbet.csv", satir: n }; },
  async isim_oner(y) { const f = y.toLocaleLowerCase("tr"); return f.length < 2 ? [] : dict.filter(w => { const g = w.gercek.toLocaleLowerCase("tr"); return g.startsWith(f) || g.includes(" " + f); }).slice(0, 5).map(({ etiket, gercek, tur_adi, belgeler }) => ({ etiket, gercek, tur_adi, belgeler: belgeler || docs.filter(d => d.bulgular.some(b => b.etiket === etiket)).map(d => d.ad) })); },
  async mesaj_gonder(sid, metin, nolar, saglayici, model) {
    await wait(600); if (/reddet/.test(metin)) throw "Mesaj gönderilemedi. Yapay zekâ bağlantısını Ayarlar'dan deneyin.";
    let c = chats.find(x => x.id === sid); if (!c) { c = { id: 100 + nextId++, baslik: metin.slice(0, 48), tarih: "2026-12-23", mesajlar: [] }; chats.unshift(c); }
    const m = { id: "m" + nextId++, kim: "kullanici", parcalar: say(metin), belgeler: nolar, model, tarih: "2026-12-23", durum: "tamam" }, id = "c" + nextId++; c.mesajlar.push(m); reply(c, id, metin, nolar, model);
    return { sohbet_id: c.id, mesaj: m, cevap_id: id };
  },
  async mesaj_durdur(id) { const r = running.get(id); if (r) r.stop = true; return null; },
  async saglayicilar() { await wait(300); return provs; },
  async saglayici_ekle(tur, anahtar) { await wait(900); const p = provs.find(x => x.tur === tur); if (tur === "gemini_api" && !p.eklendi && (!anahtar || anahtar.length < 8)) throw "Anahtar kabul edilmedi. Anahtarı kontrol edip yeniden deneyin."; p.eklendi = true; return p; },
  async saglayici_sil(tur) { const p = provs.find(x => x.tur === tur); p.eklendi = false; return p; },
  async rapor(donem) { await wait(250); return usage(donem); },
  async rapor_csv() { await wait(300); return { yol: "(örnek) rapor.csv" }; },
  async esikler() { return esik; },
  async tercihler() { return prefs; },
  async tercih_kaydet(ad, deger) { prefs[ad] = deger; return prefs; },
  async esik_kaydet(k, g) { for (const [v, alan] of [[k, "kontrol"], [g, "gonderme"]]) { if (!v.trim()) throw { hata: "Eşik boş olamaz. Bir sayı yazın.", alan }; if (/^\s*-/.test(v)) throw { hata: "Eşik negatif olamaz.", alan }; if (!/^\s*\d+\s*$/.test(v)) throw { hata: "Eşik için yalnız rakam yazın, örneğin 30.", alan }; } if (+k > +g) throw { hata: "“Kontrol et” eşiği “Gönderme” eşiğinden büyük olamaz.", alan: "kontrol" }; esik = { kontrol: +k, gonderme: +g }; return esik; },
};
async function reply(c, id, metin, nolar, model) {
  const r = { stop: false }; running.set(id, r);
  const text = !nolar.length && !c.mesajlar.some(m => m.belgeler.length) ? "Bu cevap örnek veridir. Bir belge eklerseniz cevap ona dayanır." : "Kiraya veren [İSİM_1], kiracı [İSİM_2].\n\n**Fesih koşulu**\n1. [İSİM_2] en az 30 gün önce *yazılı* bildirim yapar.\n2. Bildirim [ADRES_1] adresine gönderilir.\n3. Kira [IBAN_1] hesabına yatırılır.\n\nBelgede [İSİM_1] için ayrı bir fesih koşulu yazmıyor. <b>Etiketler</b> cevapta metin olarak kalır.";
  await wait(/bekle/.test(metin) ? 6000 : 1600);
  const words = text.match(/\S+\s*/g); let out = "";
  for (let i = 0; i < words.length && !r.stop; i++) {
    out += words[i]; if (/hata/.test(metin) && i > 8) { running.delete(id); return window.olay("cevap_hata", { sohbet_id: c.id, cevap_id: id, hata: "Yapay zekâ bağlantısı kesildi." }); }
    window.olay("cevap_parca", { sohbet_id: c.id, cevap_id: id, parcalar: clone(say(out)) }); await wait(60);
  }
  running.delete(id); const m = { id, kim: "yapay_zeka", parcalar: say(out.trimEnd()), belgeler: nolar, model, tarih: "2026-12-23", durum: r.stop ? "yarim" : "tamam" }; c.mesajlar.push(m);
  window.olay("cevap_bitti", { sohbet_id: c.id, mesaj: clone(m) });
}
const wrapped = {};
for (const [k, f] of Object.entries(api)) wrapped[k] = async (...a) => { try { return { ok: true, veri: clone(await f(...a) ?? null) }; } catch (e) { if (e && e.hata) return { ok: false, ...e }; if (typeof e !== "string") console.error(e); return { ok: false, hata: typeof e === "string" ? e : "Beklenmeyen bir sorun oldu." }; } };
window.pywebview = { api: wrapped };
})();
