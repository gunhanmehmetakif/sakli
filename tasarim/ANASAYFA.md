# 7. tur: ana sayfa nasıl olmalı? (yalnız öneri, ekran kodu yazılmaz)

## Kullanıcının sözü (özet)
- Şimdiki ana sayfa (süre cetveli, yapılacaklar, dosyalar) ona mantıklı gelmedi.
- Dosyalar sayfası gibi olabilir: dosyalar listelenir; dosya adına veya **dosyanın içinde geçen kelimeye** göre aranır.
- Ana sayfada **bütün dosyalara erişen bir yapay zekâ** olabilir; hızlıca "şu bilgi hangi belgedeydi?" diye sorulur, hızlı ve doğrudan konuşulur.
- Açılışta Mim sol üst yerine başka bir yere, örneğin ana sayfadaki bir yere gidebilir. Daha iyi olur mu?
- Bunların hepsi "olabilir"; karar değil. Önce plan, tartışma ve sunum istedi. Geri kalan için "çok iyi" dedi.

## Çözülmesi gereken çelişki
PRD: "Dosyalar birbirini görmez", yapay zekâ yalnız o dosyayı bilir. Bütün dosyalara erişen yapay zekâ bunu değiştirir. Ayrıca `[İSİM_1]` her dosyada başka kişidir, karışabilir. Her öneri bunu nasıl çözdüğünü söylemeli (ör. arama bu bilgisayarda yapılır, yapay zekâ yalnız bulunan gizlenmiş parçaları görür, cevap kaynağa götürür, dosyalar arasında bilgi taşımaz).

## Teslim: `ekip/<uye>-7.js` (tur: 7)
- 1 fikir (konu: sayfa, id `<uye>-sayfa-101`): ana sayfanın tamamı, SVG ekran çizimiyle (1440x900 oranı, okunur). `detay`: üstten alta ne var, avukat sabah açınca ne yapar, süreler ve yapılacaklar nereye gider, 6 ve 60 dosyada nasıl görünür, açılışta Mim nereye konar.
- 2-3 mesaj: kendi önerinin en zayıf yanı ve başka bir üyenin bakış açısına itirazın.
Bakış açıları bilerek ayrı: **arayuz** dosya listesi ve arama; **avukat** hızlı sorma, gizlilik ve günlük iş; **marka** Mim'in merkezde olduğu sayfa; **gpt** yalnız fikir (çizim yok): aykırı bir düzen ve ötekilerin gözden kaçıracağı sorunlar.

# 2. adım: karşılama sayfası, tema serbest (kullanıcının yeni yorumu)

Kendi sözü: "sayfa biraz daha profesyonel dursun, bir uygulama ana sayfası; şu anki sayfa çok ana sayfa gibi değil, karşılama sayfası değil. Burada tüm dosyalar olmayacak, son girilen dosyalara hızlı erişilir, hatırlatmalar bölümü olabilir, takvim kısmı olabilir gibi şeyler. Şu anki tema veya tercihleri umursamadan da düşün."

**Serbest:** renkler, zemin, yazı tipi, düzen, kart biçimi, gezinme (üstte, solda, başka). Karton dosya, pembe, mavi-gri zemin şart değil; `sakli.css` kullanmak zorunda değilsin.
**Sabit:** uygulama Saklı, karakter Mim (asıl çizimi), logo; ürünün işi belgeyi gizleyip yapay zekâyla konuşmak.
**Sayfada olanlar:** karşılama (tarih, günün özeti tek cümle); son girilen 3-5 dosya, kaldığı yerle; hatırlatmalar; takvim; Mim'e hızlı sorma ve arama; onay bekleyen belge; yeni dosya. Bütün dosyalar ayrı "Dosyalar" sayfasındadır, burada yalnız bağlantısı olur.
**Kalite:** Birinin para vereceği masaüstü uygulaması gibi dursun. Net öncelik sırası olsun: göz önce nereye, sonra nereye gider. Her şeyi aynı boyda kutulara bölme; hazır şablon görünümünden, mor geçişten, gereksiz rozet ve gölgeden kaçın. Boş ve dolu günü düşün. 1440x900'de kaydırmadan bütün gün görünsün; 1024'te bozulmasın. İnternet yok: yalnız Windows'ta hazır yazı tipleri. Yazı kontrastı en az 4,5.

| Üye | Dosya | Yön |
|---|---|---|
| arayuz | `ornekler/ana-a.html` | **Çalışma alanı:** solda gezinme, ortada iş, sağda takvim. Yoğun ama düzenli, tam bir masaüstü uygulaması. |
| marka | `ornekler/ana-b.html` | **Karşılama:** ferah, özgün yazı tipli, seçkin bir hukuk bürosu havası. Mim sayfanın ev sahibi. |
| avukat | `ornekler/ana-c.html` | **Günün akışı:** sayfanın omurgası gün; saatler, işler, süreler ve dosyalar tek akışta. |

Üçü bilerek birbirine benzemesin. Düğmeler gerçekten tepki versin (iş tamamla, takvimde gün seç, dosya kartına gel, kutuya yaz ve arama önerisi gör). Mim için `../sistem/mim.js` ya da `Mim.ciz` kullan; açılışta Mim'in konacağı yer belli olsun.
Kayıt: kendi `ekip/<uye>-7.js` dosyana ikinci fikir (id `<uye>-sayfa-111`, konu sayfa, ornek alanı, küçük kapak SVG'si) ve 1 mesaj ekle. Karar değil, seçenek.

# 3. adım: kullanıcının düzeni

Kendi sözü (özet): Altta **son girilen dosyalar tek sıra**; daha fazlası için **Dosyalar sayfası**, orada arama ve süzme, bütün dosyalar listeli. Üst kısımdan emin değil: Mim'le sohbet yeri, Mim'in bir hareketi ya da "Hoş geldiniz, <ad>" olabilir. **Solda hatırlatmalar, sağda takvim**; ya da takvim ortada. Ana sayfada **Mim'in rengi (lacivert) ve kendisi** kullanılsın, bu temaya yakışıyor. **Mim seni bekliyormuş gibi** bir hareket olabilir.
Tasarım dili (`sakli.css`, UI Kit) aynı kalır; sayfa zemini açık.
**Kural:** Bu işi eski ekip yapmaz, yalnız tartışır. Sayfaları yeni Sonnet 5.5 agent'ları yazar.

Tartışma: `ekip/<uye>-8.js` (tur: 8, `fikirler: []`), yalnız 1-2 kısa mesaj. Soru: **Üst kısım nasıl olmalı ve Mim seni nasıl bekler?** Kendi bakış açından tek net öneri ve bir "şunu yapmayın".

# 4. adım: yeni agent'ların görevi (henüz başlamadı)
Yapanlar: yeni agent'lar, model `claude-sonnet-5-5` (denendi, çalışıyor: `claude -p --model claude-sonnet-5-5`). Eski ekip yalnız görüş verdi: `ekip/*-8.js`; başlamadan önce okunur.
1. **Ana sayfa, 1. seçenek:** üstte "Hoş geldiniz, <ad>" ve seni bekleyen Mim (mesaj kutusu), solda hatırlatmalar, sağda takvim, altta son girilen dosyalar tek sıra ve "Bütün dosyalar".
2. **Ana sayfa, 2. seçenek:** aynı içerik, takvim ortada.
3. **Dosyalar sayfası:** bütün dosyalar listeli, ada ve içinde geçen kelimeye göre arama, türe göre süzme.
Ortak: `sistem/sakli.css`, `ikonlar.js`, `mim.js`; sayfa zemini `--sayfa`, noktalı zemin yok. Seçenekler önce `ornekler/` içinde denenir, kullanıcı seçince `sistem/ekranlar/`a girer.
