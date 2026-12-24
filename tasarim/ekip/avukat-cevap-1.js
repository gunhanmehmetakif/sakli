EKIP({
  "uye": "avukat",
  "tur": 4,
  "cevap": 1,
  "mesajlar": [
    {
      "kime": "sen",
      "fikir": "avukat-sayfa-1",
      "metin": "Haklısınız, ben de işi fazla listeye ve hatırlatmaya çekmişim. \"Bugün\" sayfası bence artık ilk ekran olmamalı. Uygulama \"Belgenizi verin, konuşalım\" diye açılsın; bugünün işleri ve en yakın süre altında tek satır dursun."
    },
    {
      "kime": "sen",
      "fikir": "avukat-ozellik-51",
      "metin": "Avukatın soracağı beş soruyu yazdım ve ilk sürümü ona göre yeniden sıraladım: belgeyi ver, gizle, kontrol et, sor, cevabı taslak olarak al. Tahta ve hatırlatmalar duruyor, yalnız arkada kalıyor. Bu sıra size uyuyor mu?"
    },
    {
      "kime": "sen",
      "fikir": "avukat-ozellik-51",
      "metin": "Bilmeniz gereken bir eksik var: resim olarak taranmış PDF'leri şu an okuyamıyoruz. Avukatlarda böyle belge çok olabilir. İlk sürümde bunu açıkça söyleyen bir uyarı koymayı öneriyorum."
    }
  ],
  "fikirler": [
    {
      "id": "avukat-ozellik-51",
      "konu": "ozellik",
      "ad": "Belgeni ver, konuş: ilk sürümün yeni sırası",
      "ozet": "İlk sürüm not ve listeyle değil, belgeyle başlayan konuşmayla kurulur.",
      "detay": "Beş gerçek soru: 1) \"Bu bilirkişi raporunda müvekkilimin aleyhine olan yerler hangi sayfada?\" 2) \"Karşı tarafın dilekçesindeki iddiaları sırala, hangisine belgeyle cevap verebilirim?\" 3) \"Bu sözleşmede cezai şart ve fesih maddeleri ne diyor, hangisi riskli?\" 4) \"İki tanığın anlattıkları nerede çelişiyor?\" 5) \"Konuştuklarımızdan rapora itiraz taslağı yaz.\" Önerdiğim altı parça: 1) belge bırakılan ve soru yazılan ilk ekran, 2) bu bilgisayarda gizleme, 3) kontrol, giden halini görme ve onay, 4) gerçek adlarla gelen, sayfasını gösteren cevap, 5) cevabı Word taslağı olarak alma, 6) dosyalar, avukatın yazdığı süreler ve sade hatırlatma. Önceki listemden Adları gizle ve hareketler sonraya kalır. Tahta ve hatırlatma PRD'deki gibi durur, yalnız öne geçmez.",
      "neden": "Sunum tek hikâye olur: belgeyi ver, gizle, sor, cevabı al. Kod da aynı sırayla anlatılır.",
      "risk": "Taranmış PDF şu an okunamıyor; avukatın elindeki raporların bir kısmı böyle olabilir. Ekran bunu hemen söylemeli: \"Bu belge resim olarak taranmış, metni okunamıyor.\" Tarama her adı bulamayabilir. Yapay zekâ sayfayı veya maddeyi yanlış söyleyebilir; cevaptaki kaynak tıklanıp kontrol edilmeli. PRD önerisini değiştirir: ilk ekran artık \"Önce hangi dosyaya bakmalı?\" sorusuyla açılmaz; süre satırı rubrikteki karar desteği için kalmalı. Belgenin hangi dosyaya gireceği göndermeden önce sorulmalı. Sorular tahminim, gerçek avukata sorulmadı.",
      "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 640 430\" font-family=\"Segoe UI, sans-serif\"><rect x=\"0\" y=\"0\" width=\"640\" height=\"430\" rx=\"0\" fill=\"#dfe5e8\"/><rect x=\"0\" y=\"0\" width=\"640\" height=\"36\" rx=\"0\" fill=\"#fff\"/><text x=\"16\" y=\"23\" font-size=\"14\" fill=\"#56607a\" font-weight=\"700\">Uygulama adı</text><text x=\"464\" y=\"23\" font-size=\"13\" fill=\"#1c2740\">Dosyalar</text><text x=\"526\" y=\"23\" font-size=\"13\" fill=\"#1c2740\">Belgeler</text><text x=\"586\" y=\"23\" font-size=\"13\" fill=\"#1c2740\">Ayarlar</text><text x=\"320\" y=\"72\" font-size=\"22\" fill=\"#1c2740\" font-weight=\"700\" text-anchor=\"middle\">Belgenizi verin, konuşalım</text><rect x=\"70\" y=\"90\" width=\"500\" height=\"150\" rx=\"8\" fill=\"#fff\" stroke=\"#2b3f9e\" stroke-width=\"2\"/><rect x=\"86\" y=\"106\" width=\"140\" height=\"30\" rx=\"5\" fill=\"#e6eaf8\"/><text x=\"98\" y=\"126\" font-size=\"12\" fill=\"#1c2740\" font-weight=\"600\">Bilirkişi raporu.pdf</text><text x=\"238\" y=\"126\" font-size=\"12\" fill=\"#56607a\">3 ad gizlendi, siz de bakın</text><text x=\"86\" y=\"166\" font-size=\"15\" fill=\"#1c2740\">Müvekkilimin aleyhine olan yerler hangileri?</text><rect x=\"398\" y=\"152\" width=\"1.5\" height=\"18\" rx=\"0\" fill=\"#2b3f9e\"/><rect x=\"86\" y=\"198\" width=\"110\" height=\"28\" rx=\"6\" fill=\"#fff\" stroke=\"#a9b2c3\" stroke-width=\"1\"/><text x=\"141\" y=\"217\" font-size=\"12\" fill=\"#1c2740\" font-weight=\"600\" text-anchor=\"middle\">Belge ekle</text><rect x=\"404\" y=\"198\" width=\"150\" height=\"28\" rx=\"6\" fill=\"#2b3f9e\" stroke=\"#2b3f9e\" stroke-width=\"1\"/><text x=\"479\" y=\"217\" font-size=\"12\" fill=\"#fff\" font-weight=\"600\" text-anchor=\"middle\">Giden halini gör</text><rect x=\"70\" y=\"252\" width=\"116\" height=\"26\" rx=\"13\" fill=\"none\" stroke=\"#a9b2c3\" stroke-width=\"1\"/><text x=\"128\" y=\"269\" font-size=\"12\" fill=\"#1c2740\" text-anchor=\"middle\">Çelişkileri bul</text><rect x=\"194\" y=\"252\" width=\"150\" height=\"26\" rx=\"13\" fill=\"none\" stroke=\"#a9b2c3\" stroke-width=\"1\"/><text x=\"269\" y=\"269\" font-size=\"12\" fill=\"#1c2740\" text-anchor=\"middle\">Süre ve tarihleri çıkar</text><rect x=\"352\" y=\"252\" width=\"124\" height=\"26\" rx=\"13\" fill=\"none\" stroke=\"#a9b2c3\" stroke-width=\"1\"/><text x=\"414\" y=\"269\" font-size=\"12\" fill=\"#1c2740\" text-anchor=\"middle\">İtiraz taslağı yaz</text><rect x=\"70\" y=\"298\" width=\"500\" height=\"34\" rx=\"4\" fill=\"#fff\" stroke=\"#d5dae2\" stroke-width=\"1\"/><text x=\"84\" y=\"320\" font-size=\"13\" fill=\"#b01e3c\" font-weight=\"700\">4 gün</text><text x=\"126\" y=\"320\" font-size=\"13\" fill=\"#1c2740\">Cevap dilekçesi</text><text x=\"300\" y=\"320\" font-size=\"13\" fill=\"#1c2740\" font-weight=\"700\">Bugün 2 iş</text><text x=\"556\" y=\"320\" font-size=\"13\" fill=\"#2b3f9e\" text-anchor=\"end\">Hepsi</text><text x=\"70\" y=\"356\" font-size=\"13\" fill=\"#1c2740\" font-weight=\"700\">Son konuştuğunuz dosyalar</text><rect x=\"70\" y=\"368\" width=\"160\" height=\"42\" rx=\"5\" fill=\"#f3b3c0\"/><text x=\"82\" y=\"394\" font-size=\"13\" fill=\"#1c2740\" font-weight=\"700\">Karaçelik, işçilik</text><rect x=\"240\" y=\"368\" width=\"160\" height=\"42\" rx=\"5\" fill=\"#f5dc86\"/><text x=\"252\" y=\"394\" font-size=\"13\" fill=\"#1c2740\" font-weight=\"700\">Oruçhan icra</text><rect x=\"410\" y=\"368\" width=\"160\" height=\"42\" rx=\"5\" fill=\"#b4d8b0\"/><text x=\"422\" y=\"394\" font-size=\"13\" fill=\"#1c2740\" font-weight=\"700\">Anka ortaklık</text></svg>"
    }
  ]
});
