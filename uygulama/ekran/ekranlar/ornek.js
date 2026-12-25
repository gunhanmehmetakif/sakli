// Made-up sample data. Nobody and nothing here is real. It is added only by the "Örnekle dene" button and every record carries ornek: true.
// The dates are fixed around 24 December 2026, the day the design was approved.

const MK = "{İsim|Murat Karaçelik}", NK = "{İsim|Nihat Karaçelik}", DS = "{İsim|Derya Soylubaş}", KV = "{Kurum|Kuzeyvardar Lojistik A.Ş.}";
const ET = "{İsim|Elif Taşpınar}", OT = "{Kurum|Uydurma Tekstil Ltd. Şti.}";

// The document that opens when a file is dropped or the sample is tried. One name is missed on purpose: Hakan Dereli.
const ORNEK_BELGE = {
  ad: "Örnek bilirkişi raporu", bicim: "pdf", sayfa: 9, sayfalar: [1, 1, 2, 3, 4, 9],
  metin: ["# Bilirkişi raporu",
    `Mahkemenin {Dava numarası|2026/7001 E.} sayılı dosyasında davacı ${ET} (kimlik no: {Kimlik numarası|00000000000}) ile davalı ${OT} arasındaki işçilik alacağı incelenmiştir. Rapor davacı vekiline 22.12.2026 tarihinde tebliğ edilmiştir.`,
    `Davacı, {Adres|Deneme Mah. Örnek Sok. No: 5} adresinde oturmakta olup {Telefon|0500 000 00 00} numaralı telefondan bilgi vermiştir. Ödemeler {Hesap numarası|TR00 0000 0000 0000 0000 0000 00} numaralı hesaba yapılmıştır.`,
    `${ET}, davalı ${OT} bünyesinde dikiş operatörü olarak çalışmıştır. Bant şefi {İsim|Sevgi Korkmazer}, eylül ayında akşam vardiyasına kalındığını söylemiştir. Aynı banttaki Hakan Dereli de bunu doğrulamıştır.`,
    "Bordroda eylül ayı için 10 saat fazla çalışma görünmektedir. Hesap bu 10 saat üzerinden, saatlik 300,00 TL ile yapılmıştır. Kart okuyucu kayıtlarındaki 38 saat ayrıca değerlendirilmemiştir.",
    `Sonuç olarak ${ET} için 3.000,00 TL fazla çalışma ücreti hesaplanmıştır.`],
  hazir: [
    { soru: "Bilirkişi raporunda ne eksik?", is: "oku", kaynak: "s. 4",
      cevap: [`Rapor yalnız bordrodaki 10 saati esas almış. Kart okuyucu kayıtlarında 38 saat görünüyor. ${ET} için aradaki 28 saat hesaba katılmamış; saatlik 300,00 TL'den 8.400,00 TL ediyor.`, "Bunu tahtaya delil notu olarak ekledim."],
      not: { tur: "delil", metin: "Kart okuyucu 38 saat gösteriyor, rapor 10 saat hesaplamış. Fark 28 saat, 8.400,00 TL." } },
    { soru: "Rapora itiraz için son gün ne zaman?", is: "kanun", kaynak: "s. 1", kanun: "hmk",
      cevap: ["Raporda tebliğ tarihi 22.12.2026 yazıyor. HMK m. 281'deki iki haftalık süreye göre son gün 5 Ocak 2027 Salı görünüyor.", "Süreyi siz onaylamadan kaydetmiyorum."],
      sure: { is: "Rapora itiraz", tarih: "2027-01-05", teblig: "2026-12-22", tebligKaynak: "Örnek bilirkişi raporu, s. 1", sureYazi: "2 hafta", madde: "HMK m. 281" } },
    { soru: "Kimin anlatımı işimize yarar?", is: "ara", kaynak: "s. 3",
      cevap: [`{İsim|Sevgi Korkmazer} bant şefi olduğu için en güçlü anlatım onda: eylülde akşam vardiyasına kalındığını söylüyor.`, `Bu anlatım, ${ET} lehine kart kayıtlarındaki 38 saatle de uyuşuyor.`],
      not: { tur: "kisi", metin: "{İsim|Sevgi Korkmazer}, bant şefi. Akşam vardiyasını doğruluyor." } }]
};

// the page of each line of the sample documents, and when the sample files were last opened
const SAYFALAR = { rapor: [1, 1, 3, 4, 4], sozlesme: [1, 1, 2, 4, 6], yazisma: [1, 1, 2, 3], fesih: [1, 1, 1, 2], dilekce: [1, 1, 2, 4], cevap: [1, 1, 1, 2], ihtar: [1, 1], kira: [1, 1, 3, 5], itiraz: [1, 1], taslak: [1, 2, 8] };
const SON_GIRIS = { yalicinar: "2026-12-24T11:05", karacelik: "2026-12-23T17:20", oruchan: "2026-12-22T09:40", anka: "2026-12-18T15:10", pelitasi: "2026-12-10T10:30" };

function ornekVeri() {
  const belge = (id, ad, bicim, sayfa, gun, dosyalar, metin, ek = {}) => ({ id, ad, bicim, sayfa, sayfalar: SAYFALAR[id], gun, durum: "onayli", dosyalar, acik: [], metin, hazir: [], ...ek });
  const dosya = (id, ad, kisa, tur, no, ek = {}) => ({ id, ad, kisa, tur, no, arsiv: false, sonGiris: SON_GIRIS[id], notlar: [], ipler: [], yerler: {}, sohbetler: [], acikSohbet: null, kaldi: null, ...ek });
  return {
    dosyalar: [
      dosya("yalicinar", "Yalıçınar kira tahliyesi", "Yalıçınar", "dava", "2026/118 E.", { kaldi: { belge: "cevap", yer: "2. sayfa" }, yerler: { cevap: [60, 60], ihtar: [60, 260], hatirlatma: [560, 60] },
        notlar: [{ id: "y1", tur: "olay", x: 270, y: 80, metin: "İhtar 14.11.2026'da kapıya bırakılmış, imza yok." }, { id: "y2", tur: "soru", x: 270, y: 270, metin: "İhtar hangi gün tebliğ edildi?", ai: true }], ipler: [["b:ihtar", "y1"], ["y1", "y2"]] }),
      dosya("karacelik", "Karaçelik, işçilik alacağı", "Karaçelik", "dava", "2025/9941 E.", { kaldi: { belge: "rapor", yer: "4. sayfa" },
        yerler: { sozlesme: [20, 40], fesih: [420, 40], rapor: [640, 40], yazisma: [20, 250], dilekce: [20, 450], hatirlatma: [168, 450] },
        notlar: [
          { id: "n1", tur: "kisi", x: 180, y: 50, metin: `${MK}\nMüvekkil, forklift operatörü` },
          { id: "n2", tur: "kisi", x: 180, y: 250, metin: `${NK}\nVardiya amiri. Müvekkille akrabalığı yok.` },
          { id: "n3", tur: "olay", x: 406, y: 250, metin: "Temmuzda dört cumartesi çalışılmış. Kapı kaydı 47 saat, ödenen 12 saat." },
          { id: "n4", tur: "olay", x: 452, y: 450, metin: "3 numaralı rampada paletler devrildi. Rampa sorunu önceden bildirilmişti." },
          { id: "n5", tur: "delil", x: 632, y: 250, metin: "Kapı giriş-çıkış kayıtları raporda hiç değerlendirilmemiş.", ai: true },
          { id: "n6", tur: "soru", x: 678, y: 450, metin: "İşveren olayı hangi gün öğrendi? Altı iş günlük süre buna bağlı.", ai: true }],
        ipler: [["b:sozlesme", "n1"], ["n1", "b:fesih"], ["b:yazisma", "n2"], ["n2", "n3"], ["b:rapor", "n5"], ["n5", "n3"], ["n4", "n6"]],
        sohbetler: [
          { id: "s1", ad: "Bilirkişi raporunda ne eksik?", zaman: "2026-12-23T16:40", dolu: 38, mesajlar: [
            { kim: "ben", metin: `Bilirkişi raporu geldi. ${MK} açısından neresi eksik?` },
            { kim: "yz", metin: ["Rapor, Temmuz 2025 için yalnız bordrodaki 12 saati esas almış. Kapı kayıtlarında 47 saat görünüyor. Aradaki 35 saat, saatlik 280,00 TL'den 9.800,00 TL ediyor."], kaynak: [["rapor", "s. 4"]] }] },
          { id: "s2", ad: "Tanık listesini hazırlayalım", zaman: "2026-12-21T16:20", dolu: 21, mesajlar: [
            { kim: "ben", metin: "Tanık listesini hazırlayalım" },
            { kim: "yz", metin: [`Yazışmalara göre ${NK} temmuz çalışmasını, ${DS} fesih gününü anlatabilir.`], kaynak: [["yazisma", "s. 1"]] }] }],
        acikSohbet: "s1" }),
      dosya("oruchan", "Oruçhan icra takibi", "Oruçhan", "icra", "2026/40417", { kaldi: { belge: "itiraz", yer: "1. sayfa" }, yerler: { itiraz: [60, 60], hatirlatma: [320, 60] } }),
      dosya("anka", "Anka ortaklık sözleşmesi", "Anka", "sozlesme", "", { kaldi: { belge: "taslak", yer: "6. madde" }, yerler: { taslak: [60, 60], hatirlatma: [320, 60] } }),
      dosya("pelitasi", "Pelitaşı danışmanlık", "Pelitaşı", "danisma", "")
    ],
    belgeler: [
      belge("rapor", "Bilirkişi raporu", "pdf", 9, "2026-12-17", ["karacelik"], ["# Bilirkişi raporu",
        `Mahkemenin {Dava numarası|2025/9941 E.} sayılı dosyasında davacı ${MK} ile davalı ${KV} arasındaki işçilik alacağı incelenmiştir. Rapor davacı vekiline 17.12.2026 tarihinde tebliğ edilmiştir.`,
        `${MK}, davalı ${KV} bünyesinde forklift operatörü olarak çalışmıştır. Vardiya amiri ${NK}, temmuz ayında dört cumartesi çalışıldığını söylemiştir.`,
        "Temmuz 2025 fazla mesaisinin bordroda gösterilen 12 saat olarak ödendiği görülmüş, bu ay için ayrıca alacak hesaplanmamıştır.",
        "Kapı giriş-çıkış kayıtlarındaki 47 saat raporda değerlendirilmemiştir."], { hazir: [
          { soru: "Bilirkişi raporunda ne eksik?", is: "oku", kaynak: "s. 4", cevap: [`Rapor yalnız bordrodaki 12 saati esas almış. Kapı kayıtlarında 47 saat görünüyor. ${MK} için aradaki 35 saat hesaba katılmamış; saatlik 280,00 TL'den 9.800,00 TL ediyor.`, "Farkı tahtaya delil notu olarak ekledim."], not: { tur: "delil", metin: "Rapordaki eksik: 35 saat, saatlik 280,00 TL'den 9.800,00 TL." } },
          { soru: "Anlatımlar nerede çelişiyor?", is: "karsilastir", kaynak: "s. 3", cevap: [`${NK} dört cumartesi çalışıldığını yazmış, bordro ise 12 saat gösteriyor. Kapı kayıtlarındaki 47 saat, yazışmayla uyuşuyor.`] },
          { soru: "Rapora itiraz için son gün ne zaman?", is: "kanun", kaynak: "s. 1", kanun: "hmk", cevap: ["Raporda tebliğ tarihi 17.12.2026 yazıyor. HMK m. 281'deki iki haftalık süreye göre son gün 31 Aralık 2026 Perşembe. Bu süre dosyada kayıtlı."] }] }),
      belge("sozlesme", "İş sözleşmesi", "pdf", 6, "2026-12-02", ["karacelik"], ["# Belirsiz süreli iş sözleşmesi", `İşveren: ${KV}`, `İşçi: ${MK}`, "Görev: Forklift operatörü. İşe başlama tarihi 04.03.2019.", "Haftalık çalışma süresi 45 saattir. Cumartesi günleri çalışma günü değildir."]),
      belge("yazisma", "Yazışmalar", "txt", 3, "2026-12-02", ["karacelik"], ["# Depo grubu mesaj dökümü", `[24.07.2025 18.05] ${NK}: cumartesi 26 temmuz sayım var, herkes 8de burda`, `[24.07.2025 18.07] ${MK}: abi 4 cumartesinin 4üne de geldik bu ay`, `[29.09.2025 08.22] ${MK}: 3 nolu rampanın birleşimi yine çökmüş, 3. kere yazıyorum`]),
      belge("fesih", "Fesih bildirimi", "pdf", 2, "2026-12-02", ["karacelik"], ["# Fesih bildirimi", `Sayın ${MK},`, "09.10.2025 tarihinde 3 numaralı rampada meydana gelen palet devrilmesi nedeniyle iş sözleşmeniz 17.10.2025 tarihinde haklı nedenle feshedilmiştir.", `${KV} adına ${DS}`]),
      belge("dilekce", "Dava dilekçesi", "doc", 4, "2026-12-03", ["karacelik"], ["# Dava dilekçesi", `Davacı: ${MK} (kimlik no: {Kimlik numarası|00000000000})`, `Davalı: ${KV}`, "Temmuz 2025'te müvekkil dört cumartesinin tamamında çalışmıştır. Kapı kayıtlarına göre bu ayın fazla mesaisi 47 saattir."]),
      belge("cevap", "Cevap dilekçesi", "taslak", 2, "2026-12-20", ["yalicinar"], ["# Cevap dilekçesi", "Davalı: {İsim|Tahir Yalıçınar}", "Müvekkil kira bedellerini süresinde ödemiştir. Ödeme dekontları ektedir.", "Son ödemenin tarihi: ........"]),
      belge("ihtar", "İhtarname", "pdf", 1, "2026-12-18", ["yalicinar"], ["# İhtarname", "Sayın {İsim|Tahir Yalıçınar}, {Adres|Örnek Mah. Deneme Cad. No: 12} adresindeki taşınmazın kira bedeli ödenmemiştir."]),
      belge("kira", "Kira sözleşmesi", "pdf", 5, "2026-12-24", ["yalicinar"], ["# Kira sözleşmesi", "Kiraya veren: {İsim|Mine Aksungur}", "Kiracı: {İsim|Tahir Yalıçınar}", "Aylık kira bedeli 18.000,00 TL'dir. Ödeme her ayın beşinde {Hesap numarası|TR00 0000 0000 0000 0000 0000 01} hesabına yapılır."], { durum: "bekliyor" }),
      belge("itiraz", "İtiraz dilekçesi", "doc", 1, "2026-12-15", ["oruchan"], ["# İcra dairesine", "Borçlu {İsim|Cem Oruçhan} takibe konu borcun tamamına itiraz etmektedir."]),
      belge("taslak", "Ortaklık sözleşmesi", "taslak", 8, "2026-12-19", ["anka"], ["# Ortaklık sözleşmesi", "Taraflar {Kurum|Anka Örnek Yazılım A.Ş.} ile {İsim|Lale Günışık} aşağıdaki koşullarda anlaşmıştır.", "Madde 6. Ortaklıktan ayrılma üç ay önceden yazılı bildirilir."])
    ],
    sureler: [
      { id: "u1", dosya: "yalicinar", is: "Cevap dilekçesi", tarih: "2026-12-28", saat: "", tur: "sure", bitti: false },
      { id: "u2", dosya: "karacelik", is: "Rapora itiraz", tarih: "2026-12-31", saat: "", tur: "sure", kaynak: "Bilirkişi raporu, s. 1", bitti: false },
      { id: "u3", dosya: "oruchan", is: "İtirazın kontrolü", tarih: "2027-01-05", saat: "", tur: "is", bitti: false },
      { id: "u4", dosya: "karacelik", is: "Duruşma", tarih: "2027-01-08", saat: "10:30", tur: "durusma", bitti: false },
      { id: "u5", dosya: "anka", is: "Taslak teslimi", tarih: "2027-01-15", saat: "", tur: "is", bitti: false }
    ],
    hatirlatmalar: [
      { id: "h1", dosya: "pelitasi", metin: "Müvekkille görüşme", zaman: "2026-12-24T11:00", neden: "Aylık raporu konuşacaksınız", bitti: false },
      { id: "h2", dosya: "karacelik", metin: "Müvekkili ara, kapı kayıtlarını iste", zaman: "2026-12-24T17:12", neden: "Rapora itiraz bu kayıtlara dayanıyor", bitti: false },
      { id: "h3", dosya: "yalicinar", metin: "Cevap dilekçesini UYAP'tan gönder", zaman: "2026-12-25T14:00", neden: "", bitti: false },
      { id: "h4", dosya: "karacelik", metin: "İtiraz dilekçesini son kez oku", zaman: "2026-12-30T09:30", neden: "", bitti: false },
      { id: "h5", dosya: null, metin: "Baro aidatını öde", zaman: "2026-12-29T12:00", neden: "", bitti: false }
    ],
    oneriler: []
  };
}
