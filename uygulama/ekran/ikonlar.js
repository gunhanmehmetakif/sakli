// Saklı icon set, "Çizgi" family. 24 grid, 1.75 stroke, round ends; objects carry one solid detail.
// Usage: ikon("ara") or ikon("ara", 16); inside a .ikon box the box sets the size. Colour comes from currentColor.
const DOLU = 'fill="currentColor" stroke="none"';
const SAYFA = `<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path ${DOLU} d="M14 3v5h5z"/>`;
const PENCERE = '<path d="M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/>';

const IKON = {
  // navigation
  ev: `<path d="M4 11.500 12 4.500l8 7V18a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z"/><path ${DOLU} d="M10 20v-5h4v5z"/>`,
  geri: '<path d="M20 12H4.500M11 5.500 4.500 12l6.500 6.500"/>',
  ileri: '<path d="M4 12h15.500M13 5.500l6.500 6.500-6.500 6.500"/>',
  sol: '<path d="M14.500 5.500 8 12l6.500 6.500"/>',
  sag: '<path d="M9.500 5.500 16 12l-6.500 6.500"/>',
  yukari: '<path d="M5.500 14.500 12 8l6.500 6.500"/>',
  asagi: '<path d="M5.500 9.500 12 16l6.500-6.500"/>',
  menu: '<path d="M4 6.500h16M4 12h16M4 17.500h16"/>',
  daha: `<g ${DOLU}><circle cx="5" cy="12" r="1.800"/><circle cx="12" cy="12" r="1.800"/><circle cx="19" cy="12" r="1.800"/></g>`,
  disari: '<path d="M10 5H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-4M14 4h6v6M20 4l-9 9"/>',
  // files and documents
  dosya: `<path d="M3 7a2 2 0 0 1 2-2h4.600l2.400 2.800H19a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><circle ${DOLU} cx="17" cy="15.800" r="1.600"/>`,
  belge: SAYFA + '<path d="M8.500 12.500h7M8.500 16.500h4"/>',
  pdf: SAYFA + '<path d="M9.500 18v-6.500h3a2 2 0 0 1 0 4h-3"/>',
  doc: SAYFA + '<path d="m8 12 1.800 5.500L12 13l2.200 4.500L16 12"/>',
  xls: SAYFA + '<path d="m9.300 12 5.400 6M14.700 12l-5.400 6"/>',
  txt: SAYFA + '<path d="M8.500 12h7M12 12v6"/>',
  udf: SAYFA + '<path d="M9 11.500v3.700a3 3 0 0 0 6 0v-3.700"/>',
  resim: `${PENCERE}<path d="m3.500 17.500 5-5 3.500 3.500 3-3 5.500 5"/><circle ${DOLU} cx="15.800" cy="8.800" r="1.700"/>`,
  taslak: `<path d="M19 9V8l-5-5H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3"/><path ${DOLU} d="M14 3v5h5z"/><path d="m13.500 20.500.8-3 5-5a1.550 1.550 0 0 1 2.200 2.200l-5 5z"/>`,
  not: `<path d="M20 13.500V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h7.500zM8 9h8M8 13h4"/><path ${DOLU} d="M20 13.500h-6.500V20z"/>`,
  // redaction
  ort: `<path d="M4 5h16M4 19h10"/><rect ${DOLU} x="2.500" y="8.500" width="19" height="7" rx="2"/>`,
  ac: '<path d="M4 5h16M4 19h10"/><rect x="3.400" y="8.900" width="17.200" height="6.200" rx="1.800" stroke-dasharray="2.600 2.900"/>',
  goster: `<path d="M2.500 12C5 7.700 8.300 5.500 12 5.500s7 2.200 9.500 6.500c-2.500 4.300-5.800 6.500-9.500 6.500S5 16.300 2.500 12z"/><circle ${DOLU} cx="12" cy="12" r="2.700"/>`,
  gizle: '<path d="M3 9.500c2.300 3.700 5.300 5.500 9 5.500s6.700-1.800 9-5.500M12 15v3.500M6.300 13.700l-1.900 2.900M17.700 13.700l1.900 2.900"/>',
  etiket: `<path d="M7.500 5H4v14h3.500M16.500 5H20v14h-3.500"/><rect ${DOLU} x="7.500" y="9.500" width="9" height="5" rx="1.500"/>`,
  sec: `<rect ${DOLU} x="2.500" y="8.500" width="10.500" height="7" rx="2"/><path d="M15 4.500h5M15 19.500h5M17.500 4.500v15"/>`,
  tara: `<path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><rect ${DOLU} x="3" y="10.500" width="18" height="3" rx="1.500"/>`,
  kontrol: '<path d="m3.500 6.500 1.700 1.700 3-3.200M3.500 16.500l1.700 1.700 3-3.200M12 7h8.500M12 17h8.500"/>',
  onay: '<circle cx="12" cy="12" r="8.500"/><path d="m8 12.300 2.800 2.800L16 9.600"/>',
  kilit: `<path d="M7 10.500h10a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-5.500a2 2 0 0 1 2-2zM8 10.500V8a4 4 0 0 1 8 0v2.500"/><circle ${DOLU} cx="12" cy="15.200" r="1.600"/>`,
  // chat
  sohbet: `<path d="M6 4.500h12a2 2 0 0 1 2 2V14a2 2 0 0 1-2 2h-6.500L7 20v-4H6a2 2 0 0 1-2-2V6.500a2 2 0 0 1 2-2zM8 8.700h8"/><circle ${DOLU} cx="9" cy="12.300" r="1.400"/>`,
  yeniSohbet: '<path d="M12.500 4.500H6a2 2 0 0 0-2 2V14a2 2 0 0 0 2 2h1v4l4.500-4H18a2 2 0 0 0 2-2v-2.500M18 3v6M15 6h6"/>',
  gecmis: '<path d="M4 5v4.500h4.500M4.300 9.500A8.300 8.300 0 1 1 3.700 13M12 7.800V12l3 2"/>',
  gonder: '<path d="M12 19.500V5M5.500 11.500 12 5l6.500 6.500"/>',
  durdur: `<rect ${DOLU} x="6" y="6" width="12" height="12" rx="2.500"/>`,
  atas: '<path d="m19 11-7.600 7.600a4.300 4.300 0 0 1-6.100-6.100l8-8a2.900 2.900 0 0 1 4.100 4.100l-7.900 7.900a1.400 1.400 0 0 1-2-2l7-7"/>',
  kaynak: `<path d="M5 5.500h5V12a4.500 4.500 0 0 1-4 4.500M14 5.500h5V12a4.500 4.500 0 0 1-4 4.500"/><path ${DOLU} d="M5 5.500h5v5H5zM14 5.500h5v5h-5z"/>`,
  // board
  tahta: `${PENCERE}<path d="M8 9.500c1 4.500 5 1.500 8 5"/><circle ${DOLU} cx="8" cy="9" r="1.600"/><circle ${DOLU} cx="16" cy="14.700" r="1.600"/>`,
  igne: `<circle ${DOLU} cx="12" cy="8.500" r="5.500"/><path d="M12 14v7"/>`,
  bagla: `<path d="M7.500 8.500c1 7 8 0 9 7"/><circle cx="6.500" cy="6" r="2.600"/><circle ${DOLU} cx="17.500" cy="18" r="3"/>`,
  yakinlas: '<circle cx="10.500" cy="10.500" r="6.500"/><path d="M15.500 15.500 21 21M10.500 7.800v5.400M7.800 10.500h5.400"/>',
  uzaklas: '<circle cx="10.500" cy="10.500" r="6.500"/><path d="M15.500 15.500 21 21M7.800 10.500h5.400"/>',
  sigdir: `<path d="M4 8.500V6a2 2 0 0 1 2-2h2.500M15.500 4H18a2 2 0 0 1 2 2v2.500M20 15.500V18a2 2 0 0 1-2 2h-2.500M8.500 20H6a2 2 0 0 1-2-2v-2.500"/><rect ${DOLU} x="8.500" y="8.500" width="7" height="7" rx="1.500"/>`,
  // time
  hatirlatma: `<path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15zM12 5V3"/><path ${DOLU} d="M9.700 20h4.600a2.300 2.300 0 0 1-4.600 0z"/>`,
  takvim: `<path d="M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM4 10h16M8.500 3v4M15.500 3v4"/><circle ${DOLU} cx="15.500" cy="15" r="1.700"/>`,
  saat: '<circle cx="12" cy="12" r="8.500"/><path d="M12 7v5l3.300 2.200"/>',
  durusma: `<path d="M4.500 9.500h15l-2 4h-11zM8 13.500V20M16 13.500V20M5.500 20h13M12 9.500V5.500"/><circle ${DOLU} cx="12" cy="4.600" r="1.700"/>`,
  sure: `<path d="M6 3.500h12M6 20.500h12M7.500 3.500v3.300L12 12l4.500-5.200V3.500M7.500 20.500v-3.300L12 12l4.500 5.200v3.300"/><path ${DOLU} d="M9 20.500 12 16l3 4.500z"/>`,
  // places and people
  ara: '<circle cx="10.500" cy="10.500" r="6.500"/><path d="M15.500 15.500 21 21"/>',
  kutuphane: `<path d="M4 5h4v15H4zM8 5h4v15H8zM12.800 6l3.700-1 3.800 14-3.700 1z"/><path ${DOLU} d="M4 15h4v2H4z"/>`,
  kisi: `<circle cx="12" cy="8" r="3.800"/><path d="M4.500 20c.7-4 3.600-6 7.500-6s6.800 2 7.500 6z"/><circle ${DOLU} cx="12" cy="17.300" r="1.200"/>`,
  ayar: `<path d="M4 8h8M18 8h2M4 16h2M12 16h8"/><circle cx="15" cy="8" r="2.600"/><circle ${DOLU} cx="9" cy="16" r="2.600"/>`,
  // window
  kucult: '<path d="M5 12h14"/>',
  buyut: '<rect x="5" y="5" width="14" height="14" rx="2"/>',
  kapat: '<path d="m6 6 12 12M18 6 6 18"/>',
  yaslaSol: `${PENCERE}<path ${DOLU} d="M5 4h5v16H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/>`,
  yaslaSag: `${PENCERE}<path ${DOLU} d="M19 4h-5v16h5a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2z"/>`,
  yaslaAlt: `${PENCERE}<path ${DOLU} d="M3 13.500V18a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4.500z"/>`,
  yuzen: `${PENCERE}<rect ${DOLU} x="11" y="11" width="7.500" height="6.500" rx="1.500"/>`,
  tamEkran: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
  // actions
  ekle: '<path d="M12 5v14M5 12h14"/>',
  tamam: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
  duzenle: `<path d="m4.500 19.500 1-4.200L16 4.800a2.200 2.200 0 0 1 3.200 3.200L8.700 18.500z"/><path ${DOLU} d="m4.500 19.500 1-4.200 3.200 3.200z"/>`,
  sil: '<path d="M4 6.500h16M9 6.500V4h6v2.500M6 6.500l.9 12a1.700 1.700 0 0 0 1.700 1.500h6.800a1.700 1.700 0 0 0 1.700-1.500l.9-12M10 10.500v5.500M14 10.500v5.500"/>',
  indir: '<path d="M12 4v11M6.500 10 12 15.500l5.500-5.500M4.500 20h15"/>',
  yukle: '<path d="M12 15.500v-11M6.500 9.500 12 4l5.500 5.500M4.500 20h15"/>',
  yazdir: `<path d="M7 8.500V4h10v4.500M7 17H5.500A1.500 1.500 0 0 1 4 15.500V10a1.500 1.500 0 0 1 1.500-1.500h13A1.500 1.500 0 0 1 20 10v5.500a1.500 1.500 0 0 1-1.500 1.500H17M7 14h10v6.500H7z"/><circle ${DOLU} cx="16.800" cy="11.300" r="1.100"/>`,
  kopyala: '<path d="M10 8h8a2 2 0 0 1 2 2v8.500a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2zM8 16H6a2 2 0 0 1-2-2V5.500a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2V8"/>',
  geriAl: '<path d="M8.500 4.500 4 9l4.500 4.500M4 9h10.500a5.250 5.250 0 0 1 0 10.500H9"/>',
  yinele: '<path d="M15.500 4.500 20 9l-4.500 4.500M20 9H9.500a5.250 5.250 0 0 0 0 10.500H15"/>',
  yenile: '<path d="M20 4.500V9h-4.500M19.700 9A8.300 8.300 0 1 0 20.300 13"/>',
  surukle: `<g ${DOLU}><circle cx="9" cy="6" r="1.600"/><circle cx="15" cy="6" r="1.600"/><circle cx="9" cy="12" r="1.600"/><circle cx="15" cy="12" r="1.600"/><circle cx="9" cy="18" r="1.600"/><circle cx="15" cy="18" r="1.600"/></g>`,
  // status
  uyari: `<path d="M10.300 4.900 3 17.500A2 2 0 0 0 4.700 20.500h14.600a2 2 0 0 0 1.700-3L13.700 4.900a2 2 0 0 0-3.400 0zM12 9.500v4"/><circle ${DOLU} cx="12" cy="17" r="1.200"/>`,
  hata: `<path d="M8.300 3.500h7.400l4.800 4.800v7.400l-4.800 4.800H8.300l-4.800-4.800V8.300zM12 7.500v5.500"/><circle ${DOLU} cx="12" cy="16.500" r="1.200"/>`,
  bilgi: `<circle cx="12" cy="12" r="8.500"/><path d="M12 11.300V16"/><circle ${DOLU} cx="12" cy="8" r="1.200"/>`,
  yardim: `<circle cx="12" cy="12" r="8.500"/><path d="M9.500 9.700a2.550 2.550 0 1 1 3.700 2.300c-.8.400-1.200.9-1.200 1.700"/><circle ${DOLU} cx="12" cy="16.500" r="1.200"/>`
};

function ikon(ad, boy = 20) {
  if (!IKON[ad]) throw new Error("Bilinmeyen ikon: " + ad);
  return `<svg width="${boy}" height="${boy}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IKON[ad]}</svg>`;
}

// Large document cards for the board and Belgeler page: 40x48 grid, name drawn as paths (no font needed).
const HARF = {
  A: "M0 7 2.500 0 5 7M.9 4.700h3.200", C: "M5 1.300A2.700 2.700 0 0 0 0 2.700v1.600a2.700 2.700 0 0 0 5 1.400",
  D: "M0 0h1.800A3.200 3.200 0 0 1 5 3.200v.6A3.200 3.200 0 0 1 1.800 7H0z", F: "M0 7V0h4.500M0 3.500h3.800",
  I: "M0 0v7", K: "M0 0v7M4.800 0 0 4.200M1.800 2.800 5 7", L: "M0 0v7h4.300", M: "M0 7V0l3 4.500L6 0v7",
  O: "M2.500 0A2.500 2.500 0 0 1 5 2.500v2a2.500 2.500 0 0 1-5 0v-2A2.500 2.500 0 0 1 2.500 0z",
  P: "M0 7V0h2.700a2 2 0 0 1 0 4.100H0", R: "M0 7V0h2.700a2 2 0 0 1 0 4H0M2.700 4 5 7", E: "M4.400 0H0v7h4.400M0 3.500h3.700",
  S: "M4.700 1.100C4.200.300 3.400 0 2.500 0 1.200 0 .3.700.3 1.800.300 4 4.900 2.900 4.900 5.200 4.900 6.300 3.900 7 2.500 7 1.400 7 .5 6.600 0 5.700",
  T: "M0 0h5M2.500 0v7", U: "M0 0v4.500a2.500 2.500 0 0 0 5 0V0", X: "M0 0l4.800 7M4.800 0 0 7"
};
const BELGE = {
  pdf: ["PDF", '<path d="M9 13h13M9 18h9"/><circle cx="26" cy="23" r="4"/><path d="m24 27-1 4 3-1.500 3 1.500-1-4"/>'],
  doc: ["DOC", '<path d="M9 13h13M9 18h22M9 23h22M9 28h14"/>'],
  xls: ["XLS", '<path d="M9 15h22v14H9zM9 19.700h22M9 24.300h22M16.500 15v14"/>'],
  txt: ["TXT", '<path d="M9 13h11M9 18h16M9 23h12M9 28h18"/>'],
  udf: ["UDF", '<path d="M9 13h12M20 18.500h11M20 23.500h11M9 28.500h22M9 18.500h6.500v5H9z"/>'],
  resim: ["RESİM", '<path d="M9 15h22v14H9zM9 26.500l6-5.500 5 5 3.500-3 7.500 5"/><circle cx="25.500" cy="18.800" r="1.300"/>'],
  taslak: ["TASLAK", '<path d="m11 29 1.300-5L24 12.500a2.600 2.600 0 0 1 3.700 3.700L16 27.700zM21.500 15l3.700 3.700M20 29h11"/>']
};

function belgeAdi(ad) {
  const olcek = ad.length > 5 ? 0.68 : ad.length > 4 ? 0.75 : 1;
  const genislik = harf => (harf === "I" || harf === "İ" ? 0 : harf === "M" ? 6 : 5);
  let x = 0, harfler = "";
  for (const harf of ad) {
    const yol = HARF[harf === "İ" ? "I" : harf];
    const nokta = harf === "İ" ? '<path d="M0-2.200v.01"/>' : "";
    harfler += `<g transform="translate(${x})"><path d="${yol}"/>${nokta}</g>`;
    x += genislik(harf) + 2.4;
  }
  const sol = 20 - ((x - 2.4) * olcek) / 2;
  return `<g transform="translate(${sol.toFixed(2)} ${40.3 - 3.5 * olcek}) scale(${olcek})" stroke="var(--kagit,#fff)" stroke-width="1.500">${harfler}</g>`;
}

// belgeIkonu("pdf", 48): width follows the 40x48 ratio; colour comes from currentColor.
function belgeIkonu(tur, yukseklik = 48) {
  if (!BELGE[tur]) throw new Error("Bilinmeyen belge türü: " + tur);
  const [ad, cizim] = BELGE[tur];
  return `<svg class="belge-ikonu" width="${(yukseklik * 40) / 48}" height="${yukseklik}" viewBox="0 0 40 48" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 1.500h20.500L37 13v30a3.500 3.500 0 0 1-3.500 3.500h-27A3.500 3.500 0 0 1 3 43V3.500a2 2 0 0 1 2-2z" fill="var(--kagit,#fff)" stroke-width="2"/><path ${DOLU} d="M25.500 1.500V10a3 3 0 0 0 3 3H37z"/>${cizim}<path ${DOLU} d="M3 34h34v9a3.500 3.500 0 0 1-3.500 3.500h-27A3.500 3.500 0 0 1 3 43z"/>${belgeAdi(ad)}</svg>`;
}
