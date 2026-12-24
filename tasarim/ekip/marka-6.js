EKIP({
  uye: "marka",
  tur: 6,
  mesajlar: [
    { kime: "arayuz", fikir: "marka-ikon-91", metin: "İkonlar sistem/ikonlar.js içinde hazır, senin .ikon kutuna uyuyor. İki şey isterim: sakli.css'e bir --resim rengi ekler misin, tahtadaki belge kartlarında da belgeIkonu(\"pdf\", 48) kullanır mısın? Gizle ikonunu kapalı göz yaptım, eski çizili gözü kullanma." },
    { kime: "sen", fikir: "marka-logo-91", metin: "Logo ve 76 ikon hazır, hepsi tek sayfada. Mim'e dokunmadım; \"saklı\" harflerini kendim çizdim ki izin sorunu çıkmasın. Benzer bir logo yazılı aramada çıkmadı, ama resimle arama yapamadım. Yayından önce bir marka uzmanına baktırmak gerekir." },
    { kime: "sen", fikir: "marka-animasyon-91", metin: "Belgeler, Takvim, Kütüphane, Ayarlar ve ilk kurulum ekranları tıklanabilir hâlde. Takvimde güne tıklayıp süre, duruşma ya da iş ekleyebilir, kaydı başka güne sürükleyebilirsiniz; süreyi taşırken önce sorar. Üç beğendiğiniz logoyu birleştiren kısa bir açılış da denedim. Sizce her açılışta mı oynasın, yalnız ilkinde mi?" }
  ],
  fikirler: [
    {
      id: "marka-logo-91",
      konu: "logo",
      ad: "Saklı logosu, son çizim",
      ozet: "Mim'in asıl gövdesi, yanında elle çizilmiş \"saklı\" yazısı.",
      detay: "Mim'in gövde ve göz ölçüleri ilk çizimden aynen alındı, gözler açık. Mim küçük harflerle aynı boyda durur; sanki satırda gizlenmiş bir kelimedir. Harfleri kendim çizdim: Microsoft Windows yazı tipleriyle logo yapmaya izin veriyor, ama harfleri çizime çevirip dağıtmayı açıkça yazmıyor (https://learn.microsoft.com/typography/fonts/font-faq). Bu yüzden logo hiçbir yazı tipine bağlı değil. Dosyalar: yatay, tek renk, koyu zemin, simge, küçük simge ve üç durum. 24 piksel ve altında yalnız sadeleştirilmiş hâl kullanılır; orada gövde biraz kalınlaşır.",
      neden: "Karakter ve logo tek çizim. 96 piksel genişlikte bile yazı ve gözler okunuyor.",
      risk: "16 pikselde Normal ile Gizliyor zor ayrılıyor, yanında yazı şart. Ön tarama (24.12.2026) yalnız yazıyla yapıldı, görsel arama yapamadım. Gözlü sansür çubuğu kullanan bir marka bulunmadı; ama siyah çubuk bu alanda çok kullanılan bir araç: Redacta (https://apps.apple.com/app/id6770224461), Censor (https://apps.apple.com/us/app/-/id6541757134). \"Saklı\" adıyla bu alanda marka bulunmadı, bakılan sonuçlardan biri: https://imer.av.tr/kvkk-araclari . Marka sicili sorgulanmadı; yayından önce uzman taraması gerekir.",
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200"><rect width="320" height="200" fill="#fff"/>
<svg x="40" y="14" width="240" height="49" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 312 64" role="img" aria-label="Saklı">
<path transform="translate(63 42) scale(1.3333333333333333) skewX(-10)" fill="#1c2740" fill-rule="evenodd" d="M-36 -15h72a8 8 0 0 1 8 8v14a8 8 0 0 1-8 8h-72a8 8 0 0 1-8-8v-14a8 8 0 0 1 8-8zM9.5 -7h0a3.5 3.5 0 0 1 3.5 3.5v6a3.5 3.5 0 0 1-3.5 3.5h-0a3.5 3.5 0 0 1-3.5-3.5v-6a3.5 3.5 0 0 1 3.5-3.5zM25.5 -7h0a3.5 3.5 0 0 1 3.5 3.5v6a3.5 3.5 0 0 1-3.5 3.5h-0a3.5 3.5 0 0 1-3.5-3.5v-6a3.5 3.5 0 0 1 3.5-3.5z"/>
<g transform="translate(144 22)" fill="#1c2740"><title>saklı</title>
<path transform="translate(-6)" fill="none" stroke="#1c2740" stroke-width="9.800" d="M31.500 12.500C29 7.500 24 4.900 18 4.900C11.500 4.900 7 7.600 7 12C7 21.800 31 17.600 31 28C31 32.800 25.500 35.100 18.500 35.100C12 35.100 7 32.600 4 27.500"/>
<ellipse cx="55" cy="20" rx="13.300" ry="14.700" fill="none" stroke="#1c2740" stroke-width="11.500"/><rect x="63" width="12" height="40" rx="2"/>
<rect x="84" y="-20" width="12" height="60" rx="2"/><path d="M95 17.500 108.200 1.200Q109.200 0 110.800 0H121.500Q123.600 0 122.300 1.600L107.800 19.300 123.200 38.300Q124.600 40 122.400 40H112Q110.300 40 109.200 38.700L95 21.500z"/>
<rect x="129" y="-20" width="12" height="60" rx="2"/><rect x="150" width="12" height="40" rx="2"/></g>
</svg>
<rect x="16" y="78" width="140" height="44" rx="8" fill="#17223b"/><svg x="32" y="88" width="108" height="22" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 312 64" role="img" aria-label="Saklı">
<path transform="translate(63 42) scale(1.3333333333333333) skewX(-10)" fill="#fff" fill-rule="evenodd" d="M-36 -15h72a8 8 0 0 1 8 8v14a8 8 0 0 1-8 8h-72a8 8 0 0 1-8-8v-14a8 8 0 0 1 8-8zM9.5 -7h0a3.5 3.5 0 0 1 3.5 3.5v6a3.5 3.5 0 0 1-3.5 3.5h-0a3.5 3.5 0 0 1-3.5-3.5v-6a3.5 3.5 0 0 1 3.5-3.5zM25.5 -7h0a3.5 3.5 0 0 1 3.5 3.5v6a3.5 3.5 0 0 1-3.5 3.5h-0a3.5 3.5 0 0 1-3.5-3.5v-6a3.5 3.5 0 0 1 3.5-3.5z"/>
<g transform="translate(144 22)" fill="#fff"><title>saklı</title>
<path transform="translate(-6)" fill="none" stroke="#fff" stroke-width="9.800" d="M31.500 12.500C29 7.500 24 4.900 18 4.900C11.500 4.900 7 7.600 7 12C7 21.800 31 17.600 31 28C31 32.800 25.500 35.100 18.500 35.100C12 35.100 7 32.600 4 27.500"/>
<ellipse cx="55" cy="20" rx="13.300" ry="14.700" fill="none" stroke="#fff" stroke-width="11.500"/><rect x="63" width="12" height="40" rx="2"/>
<rect x="84" y="-20" width="12" height="60" rx="2"/><path d="M95 17.500 108.200 1.200Q109.200 0 110.800 0H121.500Q123.600 0 122.300 1.600L107.800 19.300 123.200 38.300Q124.600 40 122.400 40H112Q110.300 40 109.200 38.700L95 21.500z"/>
<rect x="129" y="-20" width="12" height="60" rx="2"/><rect x="150" width="12" height="40" rx="2"/></g>
</svg>
<svg x="184" y="88" width="108" height="22" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 312 64" role="img" aria-label="Saklı">
<path transform="translate(63 42) scale(1.3333333333333333) skewX(-10)" fill="#000" fill-rule="evenodd" d="M-36 -15h72a8 8 0 0 1 8 8v14a8 8 0 0 1-8 8h-72a8 8 0 0 1-8-8v-14a8 8 0 0 1 8-8zM9.5 -7h0a3.5 3.5 0 0 1 3.5 3.5v6a3.5 3.5 0 0 1-3.5 3.5h-0a3.5 3.5 0 0 1-3.5-3.5v-6a3.5 3.5 0 0 1 3.5-3.5zM25.5 -7h0a3.5 3.5 0 0 1 3.5 3.5v6a3.5 3.5 0 0 1-3.5 3.5h-0a3.5 3.5 0 0 1-3.5-3.5v-6a3.5 3.5 0 0 1 3.5-3.5z"/>
<g transform="translate(144 22)" fill="#000"><title>saklı</title>
<path transform="translate(-6)" fill="none" stroke="#000" stroke-width="9.800" d="M31.500 12.500C29 7.500 24 4.900 18 4.900C11.500 4.900 7 7.600 7 12C7 21.800 31 17.600 31 28C31 32.800 25.500 35.100 18.500 35.100C12 35.100 7 32.600 4 27.500"/>
<ellipse cx="55" cy="20" rx="13.300" ry="14.700" fill="none" stroke="#000" stroke-width="11.500"/><rect x="63" width="12" height="40" rx="2"/>
<rect x="84" y="-20" width="12" height="60" rx="2"/><path d="M95 17.500 108.200 1.200Q109.200 0 110.800 0H121.500Q123.600 0 122.300 1.600L107.800 19.300 123.200 38.300Q124.600 40 122.400 40H112Q110.300 40 109.200 38.700L95 21.500z"/>
<rect x="129" y="-20" width="12" height="60" rx="2"/><rect x="150" width="12" height="40" rx="2"/></g>
</svg>
<svg x="24" y="138" width="40" height="40" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="Saklı">
<rect width="64" height="64" rx="14" fill="#2a3f9d"/>
<path transform="translate(32 25) scale(0.56) skewX(-10)" fill="#fff" fill-rule="evenodd" d="M-36 -15h72a8 8 0 0 1 8 8v14a8 8 0 0 1-8 8h-72a8 8 0 0 1-8-8v-14a8 8 0 0 1 8-8zM9.5 -7h0a3.5 3.5 0 0 1 3.5 3.5v6a3.5 3.5 0 0 1-3.5 3.5h-0a3.5 3.5 0 0 1-3.5-3.5v-6a3.5 3.5 0 0 1 3.5-3.5zM25.5 -7h0a3.5 3.5 0 0 1 3.5 3.5v6a3.5 3.5 0 0 1-3.5 3.5h-0a3.5 3.5 0 0 1-3.5-3.5v-6a3.5 3.5 0 0 1 3.5-3.5z"/>
<path d="M10 43h36M10 52h22" stroke="#a9cdea" stroke-width="4" stroke-linecap="round"/>
</svg><svg x="76" y="154" width="24" height="24" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" role="img" aria-label="Saklı">
<rect width="16" height="16" rx="3.500" fill="#2a3f9d"/>
<path transform="translate(8 8) skewX(-8)" fill="#fff" fill-rule="evenodd" d="M-4.7 -3.5h9.4a1.8 1.8 0 0 1 1.8 1.8v3.4a1.8 1.8 0 0 1-1.8 1.8h-9.4a1.8 1.8 0 0 1-1.8-1.8v-3.4a1.8 1.8 0 0 1 1.8-1.8zM0.9 -2h0a0.9 0.9 0 0 1 0.9 0.9v2.2a0.9 0.9 0 0 1-0.9 0.9h-0a0.9 0.9 0 0 1-0.9-0.9v-2.2a0.9 0.9 0 0 1 0.9-0.9zM4.1000000000000005 -2h0a0.9 0.9 0 0 1 0.9 0.9v2.2a0.9 0.9 0 0 1-0.9 0.9h-0a0.9 0.9 0 0 1-0.9-0.9v-2.2a0.9 0.9 0 0 1 0.9-0.9z"/>
</svg><svg x="110" y="162" width="16" height="16" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" role="img" aria-label="Saklı">
<rect width="16" height="16" rx="3.500" fill="#2a3f9d"/>
<path transform="translate(8 8) skewX(-8)" fill="#fff" fill-rule="evenodd" d="M-4.7 -3.5h9.4a1.8 1.8 0 0 1 1.8 1.8v3.4a1.8 1.8 0 0 1-1.8 1.8h-9.4a1.8 1.8 0 0 1-1.8-1.8v-3.4a1.8 1.8 0 0 1 1.8-1.8zM0.9 -2h0a0.9 0.9 0 0 1 0.9 0.9v2.2a0.9 0.9 0 0 1-0.9 0.9h-0a0.9 0.9 0 0 1-0.9-0.9v-2.2a0.9 0.9 0 0 1 0.9-0.9zM4.1000000000000005 -2h0a0.9 0.9 0 0 1 0.9 0.9v2.2a0.9 0.9 0 0 1-0.9 0.9h-0a0.9 0.9 0 0 1-0.9-0.9v-2.2a0.9 0.9 0 0 1 0.9-0.9z"/>
</svg>
<svg x="150" y="146" width="32" height="32" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" role="img" aria-label="Normal">
<path transform="translate(12 12) skewX(-10)" fill="#1c2740" fill-rule="evenodd" d="M-8.1 -4.5h16.2a2.4 2.4 0 0 1 2.4 2.4v4.2a2.4 2.4 0 0 1-2.4 2.4h-16.2a2.4 2.4 0 0 1-2.4-2.4v-4.2a2.4 2.4 0 0 1 2.4-2.4zM1.9000000000000001 -2.3h0a1.1 1.1 0 0 1 1.1 1.1v2.3999999999999995a1.1 1.1 0 0 1-1.1 1.1h-0a1.1 1.1 0 0 1-1.1-1.1v-2.3999999999999995a1.1 1.1 0 0 1 1.1-1.1zM6.1 -2.3h0a1.1 1.1 0 0 1 1.1 1.1v2.3999999999999995a1.1 1.1 0 0 1-1.1 1.1h-0a1.1 1.1 0 0 1-1.1-1.1v-2.3999999999999995a1.1 1.1 0 0 1 1.1-1.1z"/>
</svg><svg x="204" y="146" width="32" height="32" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" role="img" aria-label="Gizliyor">
<path transform="translate(12 12) skewX(-10)" fill="#1c2740" fill-rule="evenodd" d="M-8.1 -4.5h16.2a2.4 2.4 0 0 1 2.4 2.4v4.2a2.4 2.4 0 0 1-2.4 2.4h-16.2a2.4 2.4 0 0 1-2.4-2.4v-4.2a2.4 2.4 0 0 1 2.4-2.4zM0.95 -0.2h1.9a0.75 0.75 0 0 1 0.75 0.75v0a0.75 0.75 0 0 1-0.75 0.75h-1.9a0.75 0.75 0 0 1-0.75-0.75v-0a0.75 0.75 0 0 1 0.75-0.75zM5.75 -0.2h1.9a0.75 0.75 0 0 1 0.75 0.75v0a0.75 0.75 0 0 1-0.75 0.75h-1.9a0.75 0.75 0 0 1-0.75-0.75v-0a0.75 0.75 0 0 1 0.75-0.75z"/>
</svg><svg x="258" y="146" width="32" height="32" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" role="img" aria-label="Onay bekliyor">
<path transform="translate(12 13.5) skewX(-10)" fill="#1c2740" fill-rule="evenodd" d="M-8.1 -4.5h16.2a2.4 2.4 0 0 1 2.4 2.4v4.2a2.4 2.4 0 0 1-2.4 2.4h-16.2a2.4 2.4 0 0 1-2.4-2.4v-4.2a2.4 2.4 0 0 1 2.4-2.4zM-0.8 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0zM4.4 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0z"/>
<circle cx="19.500" cy="6" r="3.300" fill="#f2cb4e" stroke="#1c2740" stroke-width="1.500"/>
</svg>
<g font-family="Segoe UI Variable Text,Segoe UI,sans-serif" font-size="10" fill="#3f4a64"><text x="24" y="193">Uygulama simgesi</text><text x="148" y="193">Normal</text><text x="202" y="193">Gizliyor</text><text x="256" y="193">Onay</text></g></svg>`,
      ornek: "sistem/ikonlar.html"
    },
    {
      id: "marka-ikon-91",
      konu: "ikon",
      ad: "Çizgi ailesi, 76 ikon",
      ozet: "Bütün uygulama için tek ikon ailesi ve yedi belge kartı.",
      detay: "arayuz-ikon-31'deki 16 ikon temel alındı. Kural: 24'lük ızgara, 1,75 kalınlık, yuvarlak uç; nesnelerde tek dolu ayrıntı. Gizleme ikonları Mim'in çubuğundan geldi: Bilgiyi gizle dolu, Bilgiyi göster kesik çizgili. Gizle artık üstü çizili göz değil, kapalı göz. Belge türleri küçük boyda tek harfle ayrılır (P, W, X, T, U); tahtadaki büyük kartlarda tam adı yazar. Kullanımı: ikon(\"ara\", 16) ve belgeIkonu(\"pdf\", 48). Renk ikonun içinde değildir, bulunduğu yazının rengini alır.",
      neden: "Hepsi 16, 20 ve 24 pikselde resme çevrilip bakıldı. Tek dosya, dış kütüphane yok.",
      risk: "DOC için W harfi Word'ü bilmeyene yabancı gelebilir. Seçip gizle, Tara ve Sığdır yazısız anlaşılmayabilir; yanında ad ya da ipucu dursun. Avukatla denenmedi. Resim kartının kendi rengi sakli.css'te yok, şimdilik yazı rengini alıyor.",
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200"><rect width="320" height="200" fill="#fff"/><g fill="none" stroke="currentColor" color="#17223b" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><g transform="translate(20 18) scale(1.15)"><path d="M3 7a2 2 0 0 1 2-2h4.600l2.400 2.800H19a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><circle fill="currentColor" stroke="none" cx="17" cy="15.800" r="1.600"/></g><g transform="translate(62 18) scale(1.15)"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path fill="currentColor" stroke="none" d="M14 3v5h5z"/><path d="M8.500 12.500h7M8.500 16.500h4"/></g><g transform="translate(104 18) scale(1.15)"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path fill="currentColor" stroke="none" d="M14 3v5h5z"/><path d="M9.500 18v-6.500h3a2 2 0 0 1 0 4h-3"/></g><g transform="translate(146 18) scale(1.15)"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path fill="currentColor" stroke="none" d="M14 3v5h5z"/><path d="m8 12 1.800 5.500L12 13l2.200 4.500L16 12"/></g><g transform="translate(188 18) scale(1.15)"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path fill="currentColor" stroke="none" d="M14 3v5h5z"/><path d="M9 11.500v3.700a3 3 0 0 0 6 0v-3.700"/></g><g transform="translate(230 18) scale(1.15)"><path d="M19 9V8l-5-5H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3"/><path fill="currentColor" stroke="none" d="M14 3v5h5z"/><path d="m13.500 20.500.8-3 5-5a1.550 1.550 0 0 1 2.200 2.200l-5 5z"/></g><g transform="translate(272 18) scale(1.15)"><path d="M4 5h16M4 19h10"/><rect fill="currentColor" stroke="none" x="2.500" y="8.500" width="19" height="7" rx="2"/></g><g transform="translate(20 62) scale(1.15)"><path d="M4 5h16M4 19h10"/><rect x="3.400" y="8.900" width="17.200" height="6.200" rx="1.800" stroke-dasharray="2.600 2.900"/></g><g transform="translate(62 62) scale(1.15)"><path d="M3 9.500c2.300 3.700 5.300 5.500 9 5.500s6.700-1.800 9-5.500M12 15v3.500M6.300 13.700l-1.900 2.900M17.700 13.700l1.900 2.900"/></g><g transform="translate(104 62) scale(1.15)"><path d="M7.500 5H4v14h3.500M16.500 5H20v14h-3.500"/><rect fill="currentColor" stroke="none" x="7.500" y="9.500" width="9" height="5" rx="1.500"/></g><g transform="translate(146 62) scale(1.15)"><rect fill="currentColor" stroke="none" x="2.500" y="8.500" width="10.500" height="7" rx="2"/><path d="M15 4.500h5M15 19.500h5M17.500 4.500v15"/></g><g transform="translate(188 62) scale(1.15)"><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2"/><rect fill="currentColor" stroke="none" x="3" y="10.500" width="18" height="3" rx="1.500"/></g><g transform="translate(230 62) scale(1.15)"><path d="m3.500 6.500 1.700 1.700 3-3.200M3.500 16.500l1.700 1.700 3-3.200M12 7h8.500M12 17h8.500"/></g><g transform="translate(272 62) scale(1.15)"><circle cx="12" cy="12" r="8.500"/><path d="m8 12.300 2.800 2.800L16 9.600"/></g><g transform="translate(20 106) scale(1.15)"><path d="M6 4.500h12a2 2 0 0 1 2 2V14a2 2 0 0 1-2 2h-6.500L7 20v-4H6a2 2 0 0 1-2-2V6.500a2 2 0 0 1 2-2zM8 8.700h8"/><circle fill="currentColor" stroke="none" cx="9" cy="12.300" r="1.400"/></g><g transform="translate(62 106) scale(1.15)"><path d="m19 11-7.600 7.600a4.300 4.300 0 0 1-6.100-6.100l8-8a2.900 2.900 0 0 1 4.100 4.100l-7.900 7.900a1.400 1.400 0 0 1-2-2l7-7"/></g><g transform="translate(104 106) scale(1.15)"><rect fill="currentColor" stroke="none" x="6" y="6" width="12" height="12" rx="2.500"/></g><g transform="translate(146 106) scale(1.15)"><path d="M8.500 4.500 4 9l4.500 4.500M4 9h10.500a5.250 5.250 0 0 1 0 10.500H9"/></g><g transform="translate(188 106) scale(1.15)"><path d="M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/><path d="M8 9.500c1 4.500 5 1.500 8 5"/><circle fill="currentColor" stroke="none" cx="8" cy="9" r="1.600"/><circle fill="currentColor" stroke="none" cx="16" cy="14.700" r="1.600"/></g><g transform="translate(230 106) scale(1.15)"><path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15zM12 5V3"/><path fill="currentColor" stroke="none" d="M9.700 20h4.600a2.300 2.300 0 0 1-4.600 0z"/></g><g transform="translate(272 106) scale(1.15)"><path d="M6 5h12a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM4 10h16M8.500 3v4M15.500 3v4"/><circle fill="currentColor" stroke="none" cx="15.500" cy="15" r="1.700"/></g><g transform="translate(20 150) scale(1.15)"><circle cx="10.500" cy="10.500" r="6.500"/><path d="M15.500 15.500 21 21"/></g><g transform="translate(62 150) scale(1.15)"><path d="M4 5h4v15H4zM8 5h4v15H8zM12.800 6l3.700-1 3.800 14-3.700 1z"/><path fill="currentColor" stroke="none" d="M4 15h4v2H4z"/></g><g transform="translate(104 150) scale(1.15)"><path d="M4 8h8M18 8h2M4 16h2M12 16h8"/><circle cx="15" cy="8" r="2.600"/><circle fill="currentColor" stroke="none" cx="9" cy="16" r="2.600"/></g><g transform="translate(146 150) scale(1.15)"><path d="M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/><path fill="currentColor" stroke="none" d="M19 4h-5v16h5a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2z"/></g><g transform="translate(188 150) scale(1.15)"><path d="M12 4v11M6.500 10 12 15.500l5.500-5.500M4.500 20h15"/></g><g transform="translate(230 150) scale(1.15)"><path d="M4 6.500h16M9 6.500V4h6v2.500M6 6.500l.9 12a1.700 1.700 0 0 0 1.700 1.500h6.800a1.700 1.700 0 0 0 1.700-1.500l.9-12M10 10.500v5.500M14 10.500v5.500"/></g><g transform="translate(272 150) scale(1.15)"><path d="M10.300 4.900 3 17.500A2 2 0 0 0 4.700 20.500h14.600a2 2 0 0 0 1.700-3L13.700 4.900a2 2 0 0 0-3.400 0zM12 9.500v4"/><circle fill="currentColor" stroke="none" cx="12" cy="17" r="1.200"/></g></g></svg>`,
      ornek: "sistem/ikonlar.html"
    },
    {
      id: "marka-animasyon-91",
      konu: "animasyon",
      ad: "Açılış: Mim yerine geçer (deneme)",
      ozet: "Mim son harfin yerinden çıkar, adın altını gizler, sonra soldaki yerine geçip logoyu tamamlar.",
      detay: "marka-logo-51, -52 ve -61 tek harekette birleşti. Mim önce \"ı\" gibi ayakta durur ve göz kırpar. Zıplayıp uzar, adın alt yarısını kapatır; o anda gözleri kapalıdır. Sonra sola yürür, asıl hâlini alır ve logo tamamlanır. Son kare logo.svg ile aynı ölçülerdedir. Süre 1,4 saniye, uygulama açılırken bir kez oynar. Mim'in gözleri hep göründüğü için baştan sona karakter olarak okunur, yazı hiç içine girmez. Windows'ta hareketler azaltılmışsa yalnız duran logo görünür. Buradaki resim incelemek için tekrar eder.",
      neden: "Beğendiğiniz üç logo da görünür ve uygulamanın işini söz kullanmadan anlatır.",
      risk: "Deneme, karar değil. Her açılışta görmek bıktırabilir; günde bir kez ya da yalnız ilk açılışta oynaması da düşünülmeli. Uygulama daha önce hazırsa hareket beklenmemeli.",
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-24 -68 372 200"><style>.yazi,.govde{fill:#1c2740}.cizgi{fill:none;stroke:#1c2740}.goz{fill:#fff}.govde{stroke:#fff;stroke-width:3;paint-order:stroke}
.yer { transform: translate(63px, 42px); }
.govde { x: -44px; y: -15px; width: 88px; height: 30px; rx: 8px; }
.kapak { transform-origin: 17.5px -.5px; }
.yer, .govde, .goz, .kapak, .son-harf { animation: 2.8s infinite both cubic-bezier(.35, 0, .2, 1); }
.yer { animation-name: yer; }
.govde { animation-name: govde; }
.goz { animation-name: goz; }
.kapak { animation-name: kapak; }
.son-harf { animation-name: harf; animation-timing-function: step-end; }

@keyframes yer { 0%, 7% { transform: translate(306px, 42px); } 10% { transform: translate(306px, 47px); } 15.5% { transform: translate(282px, 24px); } 21.5%, 29% { transform: translate(225px, 55px); } 42% { transform: translate(57px, 42px); } 50%, 100% { transform: translate(63px, 42px); } }
@keyframes govde {
  0%, 7% { x: -9px; y: -15px; width: 18px; height: 30px; rx: 6px; }
  10% { x: -12px; y: -11px; width: 24px; height: 22px; rx: 7px; }
  15.5% { x: -18px; y: -13px; width: 36px; height: 26px; rx: 12px; }
  21.5%, 29% { x: -64px; y: -11px; width: 128px; height: 22px; rx: 7px; }
  42% { x: -42px; y: -16px; width: 84px; height: 32px; rx: 9px; }
  50%, 100% { x: -44px; y: -15px; width: 88px; height: 30px; rx: 8px; }
}
@keyframes goz { 0%, 7% { transform: translate(-7.900px, -5px) scale(.45); } 10% { transform: translate(-9.500px, -1px) scale(.45); } 15.5% { transform: translate(-16px, -1px) scale(.7); } 21.5%, 29% { transform: translate(24px, 0) scale(.86); } 42% { transform: translate(-10px, 0); } 50%, 100% { transform: none; } }
@keyframes kapak { 0%, 2.5% { transform: none; } 4% { transform: scaleY(.12); } 5.5%, 19% { transform: none; } 22%, 30% { transform: scaleY(.2); } 33%, 50%, 100% { transform: none; } }
@keyframes harf { 0% { opacity: 0; } 23%, 50%, 100% { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; } }</style><rect x="-24" y="-68" width="372" height="200" fill="#fff"/><g transform="translate(144 22)">
      <path class="cizgi" transform="translate(-6)" stroke-width="9.800" d="M31.500 12.500C29 7.500 24 4.900 18 4.900C11.500 4.900 7 7.600 7 12C7 21.800 31 17.600 31 28C31 32.800 25.500 35.100 18.500 35.100C12 35.100 7 32.600 4 27.500"/>
      <ellipse class="cizgi" cx="55" cy="20" rx="13.300" ry="14.700" stroke-width="11.500"/>
      <g class="yazi">
        <rect x="63" width="12" height="40" rx="2"/><rect x="84" y="-20" width="12" height="60" rx="2"/>
        <path d="M95 17.500 108.200 1.200Q109.200 0 110.800 0H121.500Q123.600 0 122.300 1.600L107.800 19.300 123.200 38.300Q124.600 40 122.400 40H112Q110.300 40 109.200 38.700L95 21.500z"/>
        <rect x="129" y="-20" width="12" height="60" rx="2"/><rect class="son-harf" x="150" width="12" height="40" rx="2"/>
      </g>
    </g>
    <g class="yer"><g transform="scale(1.33333) skewX(-10)">
      <rect class="govde"/>
      <g class="goz"><g class="kapak"><rect x="6" y="-7" width="7" height="13" rx="3.500"/><rect x="22" y="-7" width="7" height="13" rx="3.500"/></g></g>
    </g></g>
</svg>`,
      ornek: "sistem/logo/acilis.html"
    }
  ],
  oylar: []
});
