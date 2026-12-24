// Made-up sample data. {real|LABEL} is a hidden value: the lawyer sees "real", the AI sees [LABEL].
const BUGUN = new Date(2026, 11, 24);
const TURLER = { kisi: "Kişi", olay: "Olay", delil: "Delil", sure: "Süre", soru: "Soru" };
const M = "{Murat Karaçelik|İSİM_1}", N = "{Nihat Karaçelik|İSİM_2}", DS = "{Derya Soylubaş|İSİM_3}", SU = "{Serkan Uludere|İSİM_4}",
  KV = "{Kuzeyvardar Lojistik ve Depolama A.Ş.|KURUM_1}", GP = "{Gülay Pekmezoğlu|İSİM_5}";
const ADLAR = { "Murat Karaçelik": "İSİM_1", "Nihat Karaçelik": "İSİM_2", "Derya Soylubaş": "İSİM_3", "Serkan Uludere": "İSİM_4", "Gülay Pekmezoğlu": "İSİM_5",
  "Kuzeyvardar": "KURUM_1", "Murat": "İSİM_1_AD", "Nihat": "İSİM_2_AD", "Derya": "İSİM_3_AD", "Serkan": "İSİM_4_AD", "Gülay": "İSİM_5_AD" };

const BELGELER = {
  dilekce: { ad: "Dava dilekçesi", tur: "Word", sayfa: 4, metin: ["# Kocaeli 99. İş Mahkemesi Sayın Hâkimliğine",
    `Davacı: ${M} (T.C. Kimlik No: {10000003598|TC_1})`, `Davalı: ${KV}`,
    "Konu: Haksız fesih nedeniyle kıdem ve ihbar tazminatı ile ödenmeyen fazla mesai ve yıllık izin ücretlerinin tahsili istemidir.",
    "## Olaylar", `Müvekkil ${M}, davalı şirketin deposunda 04.03.2019 tarihinde forklift operatörü olarak işe başlamıştır. Son aylık brüt ücreti 42.000,00 TL'dir.`,
    `Temmuz 2025'te sevkiyat yoğunluğu nedeniyle müvekkil dört cumartesinin tamamında ve on ayrı akşam çalışmıştır. Kapı kayıtlarına göre bu ayın fazla mesaisi 47 saattir. Yalnız 12 saatin karşılığı ödenmiştir.`,
    `17.10.2025 günü müvekkil, insan kaynakları müdürü ${DS} tarafından odaya çağrılmış, işine son verildiği sözlü olarak bildirilmiştir. O gün yazılı bir belge verilmemiştir.`] },
  sozlesme: { ad: "İş sözleşmesi", tur: "PDF", sayfa: 6, metin: ["# Belirsiz süreli iş sözleşmesi", `İşveren: ${KV}`, `İşçi: ${M}`,
    "Görev: Forklift operatörü. İşe başlama tarihi 04.03.2019.", "Haftalık çalışma süresi 45 saattir. Hafta içi mesai 08.00'de başlar, bir saatlik ara dinlenmesiyle 18.00'de biter. Cumartesi günleri çalışma günü değildir."] },
  yazisma: { ad: "Yazışmalar", tur: "Metin", sayfa: 3, metin: ["# Depo grubu mesaj dökümü",
    `[24.07.2025 18.05] ${N}: cumartesi 26 temmuz sayım var, herkes 8de burda`, `[24.07.2025 18.07] ${M}: abi 4 cumartesinin 4üne de geldik bu ay`,
    `[24.07.2025 18.09] ${N}: farkındayım murat, hakkınız yenmez`, `[29.09.2025 08.22] ${M}: 3 nolu rampanın birleşimi yine çökmüş, forklift zıplıyo. 3. kere yazıyorum`,
    `[09.10.2025 15.52] ${M}: rampa sırılsıklam abi, birleşim yerinde tekerlek takıldı. söylemiştim`] },
  fesih: { ad: "Fesih bildirimi", tur: "PDF", sayfa: 2, metin: ["# Fesih bildirimi", `Sayın ${M},`,
    "09.10.2025 tarihinde 3 numaralı rampada meydana gelen palet devrilmesi nedeniyle iş sözleşmeniz 17.10.2025 tarihinde haklı nedenle feshedilmiştir.", `${KV} adına ${DS}`] },
  rapor: { ad: "Bilirkişi raporu", tur: "PDF", sayfa: 9, metin: ["# Bilirkişi raporu", "Tebliğ tarihi: 17.12.2026",
    "Kasım 2024 ile Nisan 2025 arasındaki dönem için toplam 180 saat fazla mesai alacağı hesaplanmıştır.",
    "Temmuz 2025 fazla mesaisinin bordroda gösterilen 12 saat olarak ödendiği görülmüş, bu ay için ayrıca alacak hesaplanmamıştır.",
    "Kapı giriş-çıkış kayıtları raporda değerlendirilmemiştir."] },
  itiraz: { ad: "Rapora itiraz dilekçesi", tur: "Taslak", sayfa: 1, taslak: true, metin: ["# Bilirkişi raporuna itirazlarımızdır", `Davacı: ${M}`,
    { eski: "Bilirkişi raporu eksik hazırlanmıştır.", yeni: "17.12.2026 tarihinde tebliğ edilen bilirkişi raporu, kapı giriş-çıkış kayıtları değerlendirilmeden hazırlanmıştır." },
    { eski: "Temmuz ayında fazla mesai yapılmıştır.", yeni: "Kapı kayıtlarına göre Temmuz 2025 fazla mesaisi 47 saattir. Bordroda 12 saat ödenmiş, kalan 35 saatin karşılığı olan 9.800,00 TL hesaba katılmamıştır." },
    { eski: "", yeni: `Aynı husus, vardiya amiri ${N} ile yapılan 24.07.2025 tarihli yazışmayla da doğrulanmaktadır.` },
    "Açıklanan nedenlerle ek rapor alınmasını talep ederiz."] },
};
const KUTUPHANE = {
  is: { ad: "4857 İş Kanunu", tarih: "02.12.2026", alan: "İş hukuku", metin: ["# 4857 sayılı İş Kanunu", "Örnek özet. Kurulumda buraya resmî metin yüklenecek.", "## Madde 26", "Ahlak ve iyi niyet kurallarına aykırılığa dayanan fesih yetkisi, olayın öğrenildiği günden başlayarak altı iş günü geçtikten sonra kullanılamaz.", "## Madde 41", "Haftalık kırk beş saati aşan çalışma fazla çalışmadır. Her saat için ücret yüzde elli artırılarak ödenir."] },
  hmk: { ad: "6100 Hukuk Muhakemeleri Kanunu", tarih: "02.12.2026", alan: "Usul", metin: ["# 6100 sayılı Hukuk Muhakemeleri Kanunu", "Örnek özet. Kurulumda buraya resmî metin yüklenecek.", "## Madde 281", "Taraflar, bilirkişi raporunun tebliğinden itibaren iki hafta içinde eksik veya belirsiz gördükleri konularda rapora itiraz edebilir."] },
  tbk: { ad: "6098 Türk Borçlar Kanunu", tarih: null, alan: "Borçlar hukuku", metin: ["# 6098 sayılı Türk Borçlar Kanunu", "Bu belge henüz yüklenmedi."] },
};
// x, y: place on the board
const OGELER = [
  { id: "d1", belge: "sozlesme", x: 0, y: 40 }, { id: "d2", belge: "yazisma", x: 250, y: 330 },
  { id: "d3", belge: "fesih", x: 560, y: 0 }, { id: "d4", belge: "dilekce", x: 850, y: 40 },
  { id: "d5", belge: "rapor", x: 1130, y: 20 }, { id: "d6", belge: "itiraz", x: 1390, y: 270 },
  { id: "n1", tur: "kisi", metin: `${M}\nMüvekkil, forklift operatörü`, x: 250, y: 50 },
  { id: "n2", tur: "kisi", metin: `${N}\nVardiya amiri. Müvekkille akrabalığı yok.`, x: 0, y: 330 },
  { id: "n3", tur: "olay", metin: "Temmuzda dört cumartesi de çalışılmış. Kapı kaydı 47 saat, ödenen 12 saat.", x: 500, y: 330 },
  { id: "n4", tur: "olay", metin: "3 numaralı rampada paletler devrildi. Rampa sorunu önceden bildirilmişti.", x: 740, y: 330 },
  { id: "n5", tur: "soru", metin: "İşveren olayı hangi gün öğrendi? Altı iş günlük süre buna bağlı.", x: 740, y: 520, yz: true },
  { id: "n6", tur: "delil", metin: "Kapı giriş-çıkış kayıtları raporda hiç değerlendirilmemiş.", x: 1130, y: 300, yz: true },
  { id: "n7", tur: "sure", metin: "Rapora itiraz için son gün 31.12.2026", x: 1390, y: 60 },
  { id: "n8", tur: "sure", metin: "Duruşma 08.01.2027, 10.30", x: 1130, y: 500 },
];
const BAGLAR = [["n1", "d1"], ["n1", "d3"], ["n2", "d2"], ["d2", "n3"], ["n4", "d3"], ["n4", "n5"], ["d5", "n6"], ["n6", "n3"], ["d5", "n7"], ["n7", "d6"]];
const DOSYALAR = () => [
  { id: "karacelik", ad: "Karaçelik, işçilik alacağı", tur: "Dava", no: "2025/9941 E.", renk: "pembe", sure: { ad: "Rapora itiraz", tarih: "2026-12-31" }, ogeler: structuredClone(OGELER), baglar: structuredClone(BAGLAR),
    mesajlar: [{ kim: "ben", metin: `Bilirkişi raporu geldi. ${M} açısından neresi eksik?` },
      { kim: "yz", metin: "Rapor, Temmuz 2025 için yalnız bordrodaki 12 saati esas almış. Kapı kayıtlarında 47 saat görünüyor. Aradaki 35 saat, saatlik 280,00 TL'den 9.800,00 TL ediyor.\nRapora itiraz süresi tebliğden itibaren iki hafta. Tahtaya süre notu ekledim.", kaynak: [["rapor", "Bilirkişi raporu"], ["dilekce", "Dava dilekçesi"], ["hmk", "HMK m. 281"]] }] },
  { id: "yalicinar", ad: "Yalıçınar kira tahliyesi", tur: "Dava", no: "2026/118 E.", renk: "pembe", sure: { ad: "Cevap dilekçesi", tarih: "2026-12-28" } },
  { id: "ortaklik", ad: "Anka ortaklık sözleşmesi", tur: "Sözleşme", no: "", renk: "yesil", sure: { ad: "Taslak teslimi", tarih: "2027-01-15" } },
  { id: "oruchan", ad: "Oruçhan icra takibi", tur: "İcra", no: "2026/40417", renk: "sari", sure: { ad: "İtirazın kontrolü", tarih: "2027-01-05" } },
  { id: "danisma", ad: "Pelitaşı danışmanlık", tur: "Danışmanlık", no: "", renk: "mavi", sure: null },
].map(d => ({ ogeler: [], baglar: [], mesajlar: [], ...d }));
const KURALLAR = ["Notlar kısa olsun, her not tek konu taşısın.", "Dilekçede uzun cümle kurma, her talep ayrı satırda dursun."];
