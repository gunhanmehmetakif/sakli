EKIP({
  uye: "marka",
  tur: 3,
  mesajlar: [
    { kime: "herkes", fikir: "marka-logo-32", metin: "Dört logodan seçimim Rumuz B, iğne başlı r. 16 pikselde en temiz kalan o, Pıt'ın kafası da zaten harfin ucunda duruyor. Ayrıca iki adayımız da r ile başlıyor: ad Raptiye'ye dönse bile simge aynı kalır." },
    { kime: "arayuz", fikir: "marka-logo-31", metin: "İğneli ayracı beğenmiştin, onu da bitirdim: ortadaki nokta artık kamera odağı değil, iğnelenmiş bir kâğıt. İşi en iyi anlatan bu, ama üç parçası küçük boyda sıkışıyor. Kurulum ekranında ve tanıtımda büyük kullanılabilir, simgede r'yi tercih ederim." },
    { kime: "karakter", fikir: "marka-logo-33", metin: "Sen Raptiye diyorsun; o ad seçilirse örtülü notu alırım, iki kâğıdı değil. Raptiye gizlemeyi söylemiyor, koyu çubuk onun yerine söylüyor. Logoların hiçbirinde göz yok; Pıt yalnız uygulamanın içinde göz açar." },
    { kime: "herkes", metin: "Adın altına gelecek cümleler. Rumuz: \"Yapay zekâya adın yerine rumuzu gider.\" Raptiye: \"Her dosyanın kendi tahtası, adların yerinde etiket.\" İkisi de ne yaptığını söylüyor, güvence vermiyor. Tarama ad kaçırabildiği için ilk açılışta hemen altında şu dursun: \"Göndermeden önce son kontrol sizde.\"" }
  ],
  fikirler: [
    {
      id: "marka-logo-31", konu: "logo",
      ad: "Rumuz A: İğneli etiket",
      ozet: "Köşeli ayraç içinde, adın yerine iğnelenmiş küçük bir kâğıt.",
      detay: "marka-logo-1 ile marka-logo-21'in son hâli. Ayraç, uygulamanın [İSİM_1] etiketinden gelir. Ortadaki sarı kâğıt adın yerine konan rumuzdur, onu tahtadaki lacivert iğne tutar. İğnenin gözü yoktur; Pıt uygulamanın içinde aynı iğnenin göz açmış hâlidir. Mim seçilirse kâğıdın yerine onun çubuğu gelir. 16 pikselde ayraç 2, kâğıt 6 piksel genişliğindedir; ilk denemede kâğıtla iğne insan başına benziyordu, kâğıt büyütülüp eğilerek düzeltildi.",
      neden: "Ürünün işini en açık anlatan logo: ad yok, yerinde etiket var. Tahtayı ve gizlemeyi birlikte gösterir.",
      risk: "Üç ayrı parçası var; 16 pikselde kâğıtla iğne birbirine yaklaşıyor. Yalnız Rumuz adıyla tam anlam kazanır. Benzer logo araştırması yapılmadı.",
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200" font-family="Segoe UI Variable Display,Segoe UI,sans-serif">
<rect width="320" height="200" fill="#fff"/>
<svg x="24" y="22" width="74" height="74" viewBox="0 0 64 64"><path d="M21 7H8v50h13M43 7h13v50H43" fill="none" stroke="#17223B" stroke-width="8"/><g transform="rotate(-6 32 34)"><rect x="19.500" y="21" width="25" height="26" rx="1" fill="#F2CB4E"/><circle cx="32" cy="21.500" r="7.500" fill="#fff"/><circle cx="32" cy="21.500" r="5.500" fill="#2A3F9D"/></g></svg><text x="112" y="77" font-size="50" font-weight="700" fill="#17223B" letter-spacing="-1">rumuz</text>
<path d="M24 116h272" stroke="#D5DAE2"/>
<svg x="24" y="126" width="46" height="46" viewBox="0 0 64 64"><path d="M21 7H8v50h13M43 7h13v50H43" fill="none" stroke="#17223B" stroke-width="8"/><g transform="rotate(-6 32 34)"><rect x="19.500" y="21" width="25" height="26" rx="1" fill="#17223B"/><circle cx="32" cy="21.500" r="7.500" fill="#fff"/><circle cx="32" cy="21.500" r="5.500" fill="#17223B"/></g></svg>
<rect x="104" y="126" width="46" height="46" rx="10" fill="#2A3F9D"/><svg x="111" y="133" width="32" height="32" viewBox="0 0 64 64"><path d="M21 7H8v50h13M43 7h13v50H43" fill="none" stroke="#fff" stroke-width="8"/><g transform="rotate(-6 32 34)"><rect x="19.500" y="21" width="25" height="26" rx="1" fill="#F2CB4E"/><circle cx="32" cy="21.500" r="7.500" fill="#2A3F9D"/><circle cx="32" cy="21.500" r="5.500" fill="#fff"/></g></svg>
<svg x="186" y="141" width="16" height="16" viewBox="0 0 16 16"><path d="M5 2H2v12h3M11 2h3v12h-3" fill="none" stroke="#17223B" stroke-width="2"/><rect x="5" y="5" width="6" height="7" fill="#F2CB4E"/><circle cx="8" cy="5" r="2" fill="#2A3F9D"/></svg>
<rect x="242" y="137" width="24" height="24" rx="5" fill="#2A3F9D"/><svg x="246" y="141" width="16" height="16" viewBox="0 0 16 16"><path d="M5 2H2v12h3M11 2h3v12h-3" fill="none" stroke="#fff" stroke-width="2"/><rect x="5" y="5" width="6" height="7" fill="#F2CB4E"/><circle cx="8" cy="5" r="2" fill="#fff"/></svg>
<g font-size="10" fill="#3F4A64"><text x="24" y="188">Tek renk</text><text x="104" y="188">Simge</text><text x="186" y="188">16 piksel, açık ve koyu</text></g>
</svg>`
    },
    {
      id: "marka-logo-32", konu: "logo",
      ad: "Rumuz B: İğne başlı r",
      ozet: "Adın ilk harfi; r'nin ucundaki yuvarlak, tahtadaki iğnenin başı.",
      detay: "Ayrı bir işaret yok: r harfi yazının içinde de, simgede tek başına da durur. Ucundaki top iğnenin başıdır; simgede sarı, yazıda lacivert. Pıt ile ilişkisi doğrudan, top onun kafası. İlk açılışta top yukarıdan inip harfin ucuna konar, başka hareket gerekmez. Ad Raptiye olursa da r kaldığı için simge hiç değişmeden kullanılır.",
      neden: "İki parçayla en sade logo ve 16 pikselde en net kalan. Ad kararı değişse bile simge boşa gitmez.",
      risk: "Gizlemeyi anlatmaz, onu alt cümle söyler. Harf logosu yaygın bir yoldur; benzer r işaretleri için marka araştırması şart, yapılmadı. Yazının son hâli yazı tipine bağlı kalmasın diye çizime çevrilmeli.",
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200" font-family="Segoe UI Variable Display,Segoe UI,sans-serif">
<rect width="320" height="200" fill="#fff"/>
<svg x="28" y="28" width="70" height="70" viewBox="0 0 64 64"><path d="M20 58V13M20 42C20 28 27 21.500 42 20.500" fill="none" stroke="#17223B" stroke-width="13"/><circle cx="45" cy="20" r="11" fill="#2A3F9D"/></svg><text x="93" y="91.500" font-size="78" font-weight="700" fill="#17223B" letter-spacing="-2">umuz</text>
<path d="M24 116h272" stroke="#D5DAE2"/>
<svg x="24" y="126" width="46" height="46" viewBox="0 0 64 64"><path d="M20 58V13M20 42C20 28 27 21.500 42 20.500" fill="none" stroke="#17223B" stroke-width="13"/><circle cx="45" cy="20" r="11" fill="#17223B"/></svg>
<rect x="104" y="126" width="46" height="46" rx="10" fill="#2A3F9D"/><svg x="111" y="133" width="32" height="32" viewBox="0 0 64 64"><path d="M20 58V13M20 42C20 28 27 21.500 42 20.500" fill="none" stroke="#fff" stroke-width="13"/><circle cx="45" cy="20" r="11" fill="#F2CB4E"/></svg>
<svg x="186" y="141" width="16" height="16" viewBox="0 0 16 16"><path d="M4.500 15V3M4.500 10C4.500 6.500 7 5 10 5" fill="none" stroke="#17223B" stroke-width="3"/><circle cx="11.500" cy="5" r="3.500" fill="#2A3F9D"/></svg>
<rect x="242" y="137" width="24" height="24" rx="5" fill="#2A3F9D"/><svg x="246" y="141" width="16" height="16" viewBox="0 0 16 16"><path d="M4.500 15V3M4.500 10C4.500 6.500 7 5 10 5" fill="none" stroke="#fff" stroke-width="3"/><circle cx="11.500" cy="5" r="3.500" fill="#F2CB4E"/></svg>
<g font-size="10" fill="#3F4A64"><text x="24" y="188">Tek renk</text><text x="104" y="188">Simge</text><text x="186" y="188">16 piksel, açık ve koyu</text></g>
</svg>`
    },
    {
      id: "marka-logo-33", konu: "logo",
      ad: "Raptiye A: Örtülü not",
      ozet: "İğnelenmiş sarı not kâğıdı, üstünde adı kapatan koyu çubuk.",
      detay: "marka-ad-22'deki iğneli kâğıdın son hâli. Kâğıt ve iğne tahtadan, koyu çubuk gizlenen addan gelir. Raptiye adının söylemediği şeyi, gizlemeyi, çubuk söyler. Kâğıdın bir köşesi kesiktir, böylece düz bir kareden ayrılır. Pıt kâğıdı tutan iğnedir. Küçük boyda kâğıt düzleşir, çubuk iki piksele iner.",
      neden: "Adın eksiğini logo kapatır. Rengi sarı olduğu için görev çubuğunda çabuk bulunur.",
      risk: "Not uygulamalarının sarı kâğıdına benziyor. Tek renkte ve küçük boyda çubuk, sıradan bir yazı satırı gibi görünebilir. Benzer logo araştırması yapılmadı.",
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200" font-family="Segoe UI Variable Display,Segoe UI,sans-serif">
<rect width="320" height="200" fill="#fff"/>
<svg x="24" y="22" width="74" height="74" viewBox="0 0 64 64"><g transform="rotate(-5 32 34)"><path d="M9 13h46v32L43 57H9z" fill="#F2CB4E"/><rect x="18" y="33" width="28" height="9" rx="1.500" fill="#17223B"/><circle cx="32" cy="14" r="12.500" fill="#fff"/><circle cx="32" cy="14" r="10" fill="#2A3F9D"/></g></svg><text x="112" y="77" font-size="50" font-weight="700" fill="#17223B" letter-spacing="-1">raptiye</text>
<path d="M24 116h272" stroke="#D5DAE2"/>
<svg x="24" y="126" width="46" height="46" viewBox="0 0 64 64"><g transform="rotate(-5 32 34)"><path d="M9 13h46v32L43 57H9z" fill="#17223B"/><rect x="18" y="33" width="28" height="9" rx="1.500" fill="#fff"/><circle cx="32" cy="14" r="12.500" fill="#fff"/><circle cx="32" cy="14" r="10" fill="#17223B"/></g></svg>
<rect x="104" y="126" width="46" height="46" rx="10" fill="#2A3F9D"/><svg x="111" y="133" width="32" height="32" viewBox="0 0 64 64"><g transform="rotate(-5 32 34)"><path d="M9 13h46v32L43 57H9z" fill="#F2CB4E"/><rect x="18" y="33" width="28" height="9" rx="1.500" fill="#2A3F9D"/><circle cx="32" cy="14" r="12.500" fill="#2A3F9D"/><circle cx="32" cy="14" r="10" fill="#fff"/></g></svg>
<svg x="186" y="141" width="16" height="16" viewBox="0 0 16 16"><path d="M2 4h12v8l-3 3H2z" fill="#F2CB4E"/><rect x="4" y="9" width="8" height="2" fill="#17223B"/><circle cx="8" cy="4" r="3" fill="#2A3F9D"/></svg>
<rect x="242" y="137" width="24" height="24" rx="5" fill="#2A3F9D"/><svg x="246" y="141" width="16" height="16" viewBox="0 0 16 16"><path d="M2 4h12v8l-3 3H2z" fill="#F2CB4E"/><rect x="4" y="9" width="8" height="2" fill="#2A3F9D"/><circle cx="8" cy="4" r="3" fill="#fff"/></svg>
<g font-size="10" fill="#3F4A64"><text x="24" y="188">Tek renk</text><text x="104" y="188">Simge</text><text x="186" y="188">16 piksel, açık ve koyu</text></g>
</svg>`
    },
    {
      id: "marka-logo-34", konu: "logo",
      ad: "Raptiye B: Bir arada",
      ozet: "Üst üste iki kâğıdı tek iğne tutuyor.",
      detay: "gpt-logo-2'deki iki not fikrinden yola çıkar; aradaki çizginin yerini iğne alır. Mavi kâğıt belge, sarı kâğıt nottur, ikisi de tahtanın kendi renkleri. İğne ortada, ikisini birden tutar: bir dosyanın bütün parçaları tek yerde. Pıt bu iğnedir. Küçük boyda kâğıtlar düz durur, yalnız renkleri ve iğne kalır.",
      neden: "\"Raptiye ne yapar?\" sorusunun resmi. Dört logonun en sıcak ve en renkli olanı.",
      risk: "Gizlilikten hiç söz etmez. 16 pikselde iki renkli kareye dönüyor, kâğıt olduğu anlaşılmıyor. Benzer logo araştırması yapılmadı.",
      svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200" font-family="Segoe UI Variable Display,Segoe UI,sans-serif">
<rect width="320" height="200" fill="#fff"/>
<svg x="24" y="22" width="74" height="74" viewBox="0 0 64 64"><rect x="7" y="17" width="34" height="40" transform="rotate(-9 24 37)" fill="#93BFE3"/><rect x="24" y="16" width="34" height="40" transform="rotate(8 41 36)" fill="#F2CB4E" stroke="#fff" stroke-width="3"/><circle cx="33" cy="20" r="11.500" fill="#fff"/><circle cx="33" cy="20" r="9" fill="#2A3F9D"/></svg><text x="112" y="77" font-size="50" font-weight="700" fill="#17223B" letter-spacing="-1">raptiye</text>
<path d="M24 116h272" stroke="#D5DAE2"/>
<svg x="24" y="126" width="46" height="46" viewBox="0 0 64 64"><rect x="7" y="17" width="34" height="40" transform="rotate(-9 24 37)" fill="#17223B"/><rect x="24" y="16" width="34" height="40" transform="rotate(8 41 36)" fill="#17223B" stroke="#fff" stroke-width="3"/><circle cx="33" cy="20" r="11.500" fill="#fff"/><circle cx="33" cy="20" r="9" fill="#17223B"/></svg>
<rect x="104" y="126" width="46" height="46" rx="10" fill="#2A3F9D"/><svg x="111" y="133" width="32" height="32" viewBox="0 0 64 64"><rect x="7" y="17" width="34" height="40" transform="rotate(-9 24 37)" fill="#93BFE3"/><rect x="24" y="16" width="34" height="40" transform="rotate(8 41 36)" fill="#F2CB4E" stroke="#2A3F9D" stroke-width="3"/><circle cx="33" cy="20" r="11.500" fill="#2A3F9D"/><circle cx="33" cy="20" r="9" fill="#fff"/></svg>
<svg x="186" y="141" width="16" height="16" viewBox="0 0 16 16"><rect x="1" y="4" width="8" height="11" fill="#93BFE3"/><rect x="7" y="4" width="8" height="11" fill="#F2CB4E"/><circle cx="8" cy="4.500" r="3" fill="#2A3F9D"/></svg>
<rect x="242" y="137" width="24" height="24" rx="5" fill="#2A3F9D"/><svg x="246" y="141" width="16" height="16" viewBox="0 0 16 16"><rect x="1" y="4" width="8" height="11" fill="#93BFE3"/><rect x="7" y="4" width="8" height="11" fill="#F2CB4E"/><circle cx="8" cy="4.500" r="3" fill="#fff"/></svg>
<g font-size="10" fill="#3F4A64"><text x="24" y="188">Tek renk</text><text x="104" y="188">Simge</text><text x="186" y="188">16 piksel, açık ve koyu</text></g>
</svg>`
    }
  ],
  oylar: []
});
