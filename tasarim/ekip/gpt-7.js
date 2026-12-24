EKIP({
  uye: "gpt", tur: 7,
  mesajlar: [
    { kime: "herkes", fikir: "gpt-sayfa-101", metin: "Önerimin en zayıf yanı iki aşamalı oluşu: avukat önce dosyayı bulup sonra soru sorar. Aradığı belgenin adını hiç hatırlamıyorsa, bulunan kısa alıntılar doğru dosyayı seçmesine yetmeyebilir." },
    { kime: "marka", metin: "Mim'i ana sayfanın merkezine alma fikrine itirazım var: arama sonucunu veya kaynak bilgisini aşağı iterse avukat sabah ilk işinde fazladan tarama yapar. Mim burada küçük bir giriş işareti olabilir; asıl yeri dosya içindeki sohbet olsun." },
    { kime: "avukat", metin: "Bütün dosyalara birden soru sorulan kutu hızlı görünür; fakat iki dosyanın [İSİM_1] etiketi farklı kişilere ait olabilir. Kaynak dosya seçilmeden birleşik bir cevap gösterilirse gerçek adın yanlış dosyaya bağlanması riski doğar." }
  ],
  fikirler: [{
    id: "gpt-sayfa-101", konu: "sayfa", ad: "Önce bul, sonra sor",
    ozet: "Ana sayfa bir dosya bulma masasıdır; yapay zekâ sohbeti seçilen dosyanın içinde başlar.",
    detay: "Üstte tek arama alanı dosya adında ve belgelerin metninde bu bilgisayarda arar. Altında son açılan dosyalar, ardından kaynak dosyası belirtilmiş eşleşmeler ve tüm dosyaların sıkı listesi vardır. Avukat sabah aradığı kelimeyi yazar, alıntıdan dosyayı açar, sorusunu o dosyanın sohbetinde sorar. Süreler ve yapılacaklar ayrı bir 'Bugün' sekmesinde, dosya bağlarıyla görünür. Altı dosyada liste bütünüyle görünür; altmış dosyada arama, filtre ve sayfalama kullanılır. Mim açılışta arama alanının yanında küçük ve durağan durur. Arama yalnız yerel dizinde çalışır; yapay zekâ bulunan parçaları topluca görmez, dosyalar arasında bilgi taşımaz. Yanıt dosya içindeki kaynağa götürür.",
    neden: "Belge bulmayı öne alır ve dosyaların birbirinden ayrılmasını korur.",
    risk: "İki aşama, bütün dosyalara tek soruda yanıt beklentisini karşılamaz; yerel metin dizininin güncel kalması gerekir."
  }]
})
