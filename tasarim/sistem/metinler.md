# Saklı: ekranlar ve metinler

24 Aralık 2026, kullanıcının son cevaplarıyla güncellendi. Sahibi `avukat`. Kaynak: `../docs/PRD.md`, `ornekler/arayuz-5.html`, `ornekler/arayuz-6.html`, `ekip/marka-cevap-6.js`.

- `{…}` yerine gerçek değer gelir. Örnekler uydurmadır.
- **(Soru n)** yazan yer, 5. bölümdeki açık soruya verilecek cevaba bağlıdır.
- Tık sayıları hedeftir, gerçek avukatla ölçülmedi. Sürüklemek ve Enter ayrı yazılır.
- Dolu mavi düğme tablolarda **kalın** yazılır. Bir ekranda en çok bir tane olur.

## 1. Ses tonu

1. **Siz dili.** "Belgeyi buraya bırakın." Sen dili, ünlem ve emoji yok.
2. **Kısa cümle.** Önce ne olduğu, sonra ne yapılacağı. En çok iki cümle.
3. **Söz vermeyiz.** "Güvende", "tamamen gizli", "hepsi bulundu", "hemen" yazılmaz. "8 bilgi gizli. Kaçan olabilir, siz de bakın." yazılır.
4. **Suçlamayız.** "Yanlış dosya yüklediniz" değil, "Bu dosya açılamadı".
5. **Hatada üç şey söylenir:** ne oldu, ne kaybolmadı, şimdi ne yapılır. Kaybolmadığı bilinmiyorsa yazılmaz.
6. **Düğme, yapacağı işi söyler.** "Tamam" ve "Evet" yerine "Belgeyi sil", "Yeniden dene".
7. **Adı ekranda, sayıyı dışarıda söyleriz.** Windows bildiriminde kişi, dosya veya belge adı geçmez.

| Kullanılır | Kullanılmaz |
|---|---|
| Dosya (iş), Belge (yüklenen) | proje, klasör, evrak, "beyin" |
| gizlemek, gizli, göstermek | örtmek, örtülü, sansür, maskelemek, anonimleştirmek |
| yapay zekâ | model, bot, asistan; şirket adı yalnız kurulumda ve ayarlarda |
| etiket, `[İSİM_1]` | token, kod |
| Mim gizledi | mimledi, mimlendi, mimli |
| süre (konu), son tarih (günü) | deadline, vade |

## 2. Ekran listesi

| Ekran | Tek işi | En sık yapılan | Tık | Bağlı olduğu PRD kararı |
|---|---|---|---|---|
| **Ana sayfa** | Önce hangi dosyaya bakılacağını göstermek | Dosyayı açmak; işi işaretlemek | 1; 1 | Üstte üç haftalık cetvel, solda yapılacaklar, sağda dosyalar; belge dosya kartına bırakılır |
| **Kontrol** | Neyin gideceğini avukata onaylatmak | Bakıp onaylamak; kaçanı gizlemek | 1; 1 seçme + 1 | Onaysız belge dosyaya girmez; onaydan sonra dosyanın tahtası açılır; kaçan fareyle eklenir |
| **Sohbet** | O dosya hakkında konuşmak | Soru yazmak | 0 tık + Enter | Mesaj kutusu Mim'in gövdesi; etiket gerçek ada döner; giden hali anahtarı; bellek yüzdesi; model seçimi; ataş; belge açıkken sabit, tahtada taşınan pencere |
| **Dosya tahtası** | Dosyanın notlarını ve belgelerini yan yana görmek | Belge açmak; not eklemek | 1; 1 + yazmak | Her dosyanın tahtası var; notlar köşesinden büyür; belge sohbete sürüklenince etiketlenir |
| **Belgeler** | Bütün belgeleri bulmak ve yönetmek | Belgeyi incelemek | 1 | İncele, gizlenenleri düzenle, gizlenmiş halini indir; aynı belge birden çok dosyada; yeni sürüm yükleme yok |
| **Kütüphane** | Kanun ve mevzuatı tutmak | Maddeye bakmak | 2 | Bütün dosyalar salt okur; çalışma alanına göre istenir |
| **Takvim** | Süreleri, duruşmaları ve işleri güne göre görmek, eklemek | Yaklaşan güne bakmak; güne iş eklemek | 1; 2 + yazmak | Takvimden ekleme yapılır; kayıt dosyaya bağlıdır |
| **Ayarlar** | Uygulamanın nasıl davranacağını seçmek | Kayıtlı isteği kaldırmak | 2 | "Bundan sonra böyle yap" iki seçenekli; ana beyin yalnız çalışma tarzını tutar |
| **İlk kurulum** | İlk belgeye kadar getirmek | Alan seçip başlamak | 4-5, bir kez | Kütüphane kurulumda istenir |

**Üst çubuk:** Saklı ve canlı Mim (ana sayfaya döner), Dosyalar, Belgeler, Takvim, Ara, Ayarlar. Kütüphane, Ayarlar'dan açılır (Soru 11).

**Kod adları:** `giris`, `kontrol`, `dosya` (tahta, belge, sohbet), `belgeler`, `takvim`, `kutuphane`, `ayarlar`, `kurulum`.

## 3. Metinler

### 3.1 Her ekranda ortak

| Yer | Metin |
|---|---|
| Kaydedildi | Kaydedildi. |
| Geri alma | {Ne oldu}. [Geri al] |
| Pencereyi kapatma | Kapat |
| Kaydedilmemiş değişiklik | Kaydedilmemiş değişiklikler var. [**Kaydet**] [Kaydetmeden çık] [Kal] |
| Beklenmeyen hata | Bir şey ters gitti, bu işlem tamamlanmadı. [**Yeniden dene**] [Ayrıntıyı göster] |
| Ayrıntı penceresi | Bu metinde kişi adı ve belge içeriği yoktur. [Kopyala] |
| Disk dolu | Bilgisayarda yer kalmadı, son değişiklik kaydedilemedi. Yer açıp yeniden deneyin. |
| İnternet yok (üst şerit) | İnternet bağlantısı yok. Belge tarayıp kontrol edebilirsiniz; soru göndermek için bağlantı gerekir. |
| İnternet geldi | Bağlantı geldi. |
| Arama kutusu | Dosya, belge veya not ara |
| Arama boş | "{aranan}" için sonuç yok. Daha kısa yazmayı deneyin. |
| Arama açıklaması | Bu aramayı bilgisayarınız yapar, yapay zekâya gitmez. |



### 3.2 Ana sayfa

Düzen: `ornekler/arayuz-2.html`. Üstte üç haftalık cetvel, solda yapılacaklar, sağda dosyalar. Büyük belge ve soru alanı yok.

| Yer | Metin |
|---|---|
| Başlık | Önce hangi dosyaya bakmalı? |
| Düğme | [**Yeni dosya**] |
| Cetvel | Bugün · Resmî tatil |
| Cetveldeki kayıt | {Cevap dilekçesi} · {Yalıçınar} |
| Aynı gün çok kayıt | Alt alta durur; sığmazsa {2} kayıt daha |
| Cetvelde öneri, kesik çizgili | Öneri: {Rapora itiraz} · Onayınızı bekliyor |
| Cetvel boş | Önümüzdeki üç haftada süre yok. |
| Yapılacaklar | Yapılacaklar · Geciken · Bugün · Yarın · Sonra |
| Ekleme | Hatırlatma ekle |
| Yapılacak yok | Bugün için kayıtlı iş yok. |
| İş bitti | Tamamlandı. [Geri al] |
| Günün işleri bitti | Bugünün işleri bitti. Yarın {09.30}'da bir iş var. |
| Dosya kartı | {4} gün · Bugün son gün · {2} gün geçti · Yaklaşan süre yok · {5} belge · {2} hatırlatma |
| Dosya yok | Henüz dosya yok. İlk dosyanızı açın, belgeyi sonra ekleyebilirsiniz. [**Yeni dosya**] |
| Belge kartın üstüne gelince | {Karaçelik} dosyasına bırakın |
| Belge sayfanın boş yerine gelince | Bir dosyanın üstüne bırakın ya da buraya bırakıp dosyayı sonra seçin |
| Onay bekleyen belge | {Bilirkişi raporu} onayınızı bekliyor. [Kontrol et] |
| Onay bekleyen süre | {1} süre onayınızı bekliyor. [Göster] |
| Arşiv bağlantısı | Arşiv ({2}) |

**Yeni dosya penceresi:** Yeni dosya · Dosyanın adı (Örnek: Karaçelik, işçilik alacağı) · Tür: Dava, İcra, Sözleşme, Danışmanlık · [Vazgeç] [**Dosyayı aç**]
Ad boşsa: Dosyaya bir ad yazın.

**Belge ekleme penceresi:** Belge ekle · Belgeyi buraya bırakın · PDF, Word, Excel, CSV ve TXT. Önemli yerler bu bilgisayarda gizlenir, siz onaylamadan yapay zekâya gitmez. · Belge {Karaçelik, işçilik alacağı} dosyasına eklenir. *(dosya belli değilse: Dosyasını kontrol ekranında seçersiniz.)* · [Vazgeç] [Örnek belgeyle dene] [**Bilgisayardan seç**]

**Arşiv**

| Yer | Metin |
|---|---|
| Başlık | Arşiv |
| Boş | Arşivde dosya yok. |
| Satır | {Karaçelik, işçilik alacağı} · {24 Aralık 2026} günü kaldırıldı · [Aç] [Arşivden çıkar] |
| Arşivdeki dosya açılınca | Bu dosya arşivde. Okuyabilirsiniz, değiştirmek için arşivden çıkarın. [**Arşivden çıkar**] |
| Arşivdeki dosyada süre varsa | {7} gün · {Rapora itiraz} *(başlıkta görünmeye devam eder; Soru 12)* |
| Çıkarılınca | Dosya arşivden çıkarıldı. [Geri al] |

### 3.3 Belge alınırken

| Hâl | Metin |
|---|---|
| İlk açılışta hazırlık | Tarama hazırlanıyor. İlk açılışta biraz sürebilir. |
| Taranıyor | {Belge} taranıyor. Bu bilgisayarda, internete çıkmadan. |
| İlerleme | {n} / {toplam} sayfa *(sayfa bilinmiyorsa yalnız geçen süre)* |
| Uzun sürüyor | Uzun bir belge, tarama sürüyor. Bu arada başka dosyada çalışabilirsiniz. |
| Durdurma | [Taramayı durdur] → Tarama durduruldu. Belge eklenmedi. |
| Birden çok belge | {n} belge sırada. Her birini ayrı ayrı onaylayacaksınız. |
| Bitti, başka ekrandasınız | {Belge} kontrolünüzü bekliyor. [**Kontrol et**] |
| **Taranmış PDF** | **Bu belgede okunabilir yazı yok.** Büyük olasılıkla resim olarak taranmış. Saklı resimdeki yazıyı okuyamıyor, bu yüzden belge eklenmedi. Yazısı seçilebilen bir PDF ya da Word hâli varsa onu bırakın. [**Başka belge seç**] |
| **Bir kısmı taranmış** | {n} sayfada okunabilir yazı yok: {sayfalar}. Yapay zekâ bu sayfaları göremez. [**Kalanıyla sürdür**] [Vazgeç] |
| Word'de resim var | Belgede {n} resim var. İçlerindeki yazılar gizlenmez, onlara siz bakın. |
| **Belge çok büyük** | **Bu belge tek seferde taranamayacak kadar büyük.** En çok {sınır} açılıyor. Belgeyi bölüp parçaları ayrı ayrı bırakın. *(Sınır henüz ölçülmedi, bkz. 6.)* |
| Büyük tablo | Tablo çok büyük. {n} hücrede yalnız numaralar arandı; isim ve adreslere siz bakın. |
| Şifreli | Bu belge şifreli. Şifresini kaldırıp yeniden bırakın. |
| Bozuk veya şifreli | Belge açılamadı. Bozuk veya şifreli olabilir. |
| Eski Word, Excel | Bu eski biçim açılmıyor. Word'de (.docx) veya Excel'de (.xlsx) yeniden kaydedip bırakın. |
| Tür açılmıyor | {uzantı} dosyaları açılmıyor. PDF, Word, Excel, CSV veya TXT bırakın. |
| Boş | Belge boş, eklenmedi. |
| Aynı belge var | Bu belge zaten var. [**Var olanı aç**] [Ayrı belge olarak ekle] |
| Tarama çalışmadı | Tarama başlamadı, belge eklenmedi. Taranmamış belge yapay zekâya gönderilmez. [**Yeniden dene**] |

### 3.4 Kontrol ekranı

| Yer | Metin |
|---|---|
| Görünüm | Yapay zekâya giden · Gerçek hali |
| Başlık | {8} bilgi gizli |
| Altı | Belgede {11} yerde geçiyor. |
| Uyarı başlığı | Kaçan olabilir, siz de bakın |
| Uyarı | Gizlenmemiş bir ad görürseniz fareyle seçin, sonra "Gizle" deyin. Gizli bir yeri göstermek için üstüne tıklayın. |
| **Gizlenmeyenler** | Sağlık bilgileri, tarihler ve tutarlar gizlenmez. Gerekirse seçip gizleyin. |
| Tür başlıkları | İsim, Kurum, Yer, Adres, Kimlik numarası, Telefon, E-posta, Hesap numarası, Plaka, Doğum tarihi, Dava numarası, Diğer |
| Bilgi satırı | {İSİM_1}, {3} yerde · Açık gidecek, {3} yerde |
| Satır düğmesi | Göster · Gizle |
| Seçim yapınca | [İsim olarak gizle] [Başka bilgi olarak gizle] |
| Gizlendi | Gizlendi, {2} yerde. [Geri al] |
| Gösterildi | Artık gizli değil, {2} yerde. Yapay zekâya açık gider. [Geri al] |
| Yanlış seçim | Yalnız gizlenmemiş yazıyı seçin. |
| **Hiçbir şey bulunmadı** | **Gizlenecek bilgi bulunamadı.** Bu, belgede özel bilgi olmadığı anlamına gelmez. Onaylamadan önce belgeyi okuyun. |
| Hangi dosyaya | Belge hangi dosyaya eklensin? *(ana sayfanın boş yerinden geldiyse seçim boş: "Dosya seçin"; karta veya dosyanın içine bırakıldıysa o dosya seçili)* |
| Dosya seçilmemiş | Önce bu belgenin dosyasını seçin. |
| Açık bilgi varken | {1} bilgi açık gidecek: {türü}. |
| Düğmeler | [Vazgeç] [**Onayla**] |
| Onaylanınca, dosyanın tahtasında | {Bilirkişi raporu} dosyaya eklendi. [Belgeyi aç] |
| Vazgeçince | Belge eklenmesin mi? Yaptığınız işaretler silinir. [Kontrole dön] [**Belgeyi ekleme**] |
| **Onaysız belge** | {Belge} onayınızı bekliyor. Onaylanana kadar dosyaya girmez, yapay zekâ göremez. [**Kontrol et**] [Belgeyi ekleme] |
| Program kapatılırken | {n} belge onaylanmadı. Yarın aynı yerden sürdürebilirsiniz. *(bekleyen belge saklanacaksa, bkz. 6)* |

**Eklenmiş belgede gizlenenleri değiştirirken**

| Yer | Metin |
|---|---|
| Birden çok dosyada | Bu belge {3} dosyada kullanılıyor. Değişiklik hepsinde geçerli olur. |
| Düğmeler | [Vazgeç] [**Değişikliği kaydet**] |
| Yeni gizlenen | Kaydedildi. Önceki sohbetlerde bu bilgi açık gitmiş olabilir. |
| Yeni gösterilen | Kaydedildi. Bu bilgi bundan sonra açık gider. |

### 3.5 Sohbet

**Mesaj kutusu** (`arayuz-6.html`, değişmez)

| Yer | Metin |
|---|---|
| Kutudaki soluk yazı | Bu dosya hakkında yazın |
| Sohbetin başında, bir kez | Bildiği adları gizler. Kaçan olabilir, siz de bakın. |
| Ad geçince | {Murat Karaçelik} yerine [İSİM_1] gider |
| Ad açık gidecekse (Soru 6) | {Murat Karaçelik} açık gidecek |
| Düğme | **Gönder** |
| Uzun yapıştırma | Yapıştırılan metin, {48} satır. [Aç] [Çıkar] |
| Belge ekleme, kutuya bitişik küçük düğme | Belge ekle → Belgelerimden seç · Yeni belge yükle |
| Model, kutuya bitişik küçük seçim | Opus 5.6 · Sonnet 5.6 · Haiku 5.5 *(açılınca: en güçlü, dengeli, hızlı)* |
| Başka dosyanın belgesi | Bu belge {bu dosya} dosyasına da eklenir. Etiketleri burada ayrı numara alır. [Vazgeç] [**Ekle**] |

**Sohbet**

| Yer | Metin |
|---|---|
| Üst bilgi | {8} bilgi gizli · Bu dosyada henüz belge yok |
| Anahtar, üst başlıkta | Yapay zekâya giden hali |
| Belge varken boş sohbet | Belge hazır. Ne öğrenmek istersiniz? |
| Belge yokken boş sohbet | Olanı anlatın ya da bir belge ekleyin. [Belge ekle] |
| Hazır sorular | Müvekkilin aleyhine olan yerler hangi sayfada? · Anlatımlar nerede çelişiyor? · Rapora itiraz için bir giriş yaz |
| Cevap etiketle geldi | Cevap etiketlerle geldi |
| Adlar yerine kondu | Gerçek adlar bu bilgisayarda yerine kondu |
| Etiketin üstüne gelince | Yapay zekâ bunu [İSİM_1] olarak gördü |
| Cevabın altı | Kaynaklar: {Bilirkişi raporu, s. 4} · Kaynağı açıp kontrol edin. |
| Kaynak yok | Bu cevapta belge kaynağı yok. |
| Cevap düğmeleri | Kopyala · Tahtaya iğnele · Taslak yap |
| Kopyalandı | Kopyalandı. Metinde gerçek adlar var. |
| Geçmiş | Geçmiş konuşmalar · Yeni sohbet |
| Geçmiş boş | Bu dosyada başka konuşma yok. |

**Belge etiketleme**

| Yer | Metin |
|---|---|
| `@` yazınca | Bu dosyanın belgeleri ve notları *(bölümler: Belgeler, Notlar)* |
| Eşleşme yok | "{aranan}" adında belge veya not yok. |
| Dosyada belge ve not yok | Bu dosyada henüz belge ve not yok. [Belge ekle] |
| Onay bekleyen belge | {Kira sözleşmesi} · Önce kontrol edin *(etiketlenemez)* |
| Mesajdaki kart | {Bilirkişi raporu} · düğmesi: Etiketi kaldır |
| Tahtadan sürüklerken | Sormak için buraya bırakın |
| Aynı belge ikinci kez | {Bilirkişi raporu} zaten etiketli. |
| Etiketli belge sonradan çıkarıldıysa | {Bilirkişi raporu} artık bu dosyada değil. |
| Aynı soru iki belgede varsa, hazır soruda | {Rapora itiraz için son gün ne zaman?} · {Örnek bilirkişi raporu} |

**Beklerken** (Mim'in sözleri 4. bölümde)

| Hâl | Metin |
|---|---|
| Geçen süre, 10 saniyeden sonra | {40 sn} |
| Durdurma | [Durdur] |
| **Durdurulunca** | Durdurdunuz. Gelen kısım burada kaldı. [**Yeniden sor**] |
| Hiçbir şey gelmeden durdurulunca | Durdurdunuz. Sorunuz duruyor. [**Yeniden sor**] [Düzenle] |
| **Sıradaki mesaj** | Sırada, önceki cevap hazırlanıyor [Düzenle] [Çıkar] |
| Önceki cevap başarısız, sırada mesaj var | Önceki cevap gelmedi. Sıradaki mesaj gönderilsin mi? [**Gönder**] [Beklet] |

**Hatalar**

| Hâl | Metin |
|---|---|
| **İnternet yok** | **İnternet bağlantısı yok, mesaj gönderilmedi.** Yazdığınız duruyor. Bağlantı gelince yeniden gönderin. [**Yeniden gönder**] |
| Bağlantı cevap sırasında koptu | Bağlantı koptu, cevap yarım kaldı. Gelen kısım duruyor. [**Yeniden sor**] |
| **Claude cevap vermedi** | **Yapay zekâ cevap vermedi.** Sorunuz duruyor. [**Yeniden dene**] [Başka model seç] |
| Kullanım sınırı | Yapay zekâ kullanım sınırınız doldu. {17.00}'de yeniden açılıyor. Belge taramaya devam edebilirsiniz. *(saat bilinmiyorsa: Bir süre sonra yeniden deneyin.)* |
| Oturum kapalı | Claude oturumunuz kapanmış. Mesajınız gönderilmedi, burada duruyor. [**Claude'a bağlan**] |
| Claude bulunamadı | Bu bilgisayarda Claude bulunamadı. Soru göndermek için kurulması gerekir. [**Kurulumu göster**] |
| **Son denetim durdurdu** | **Mesaj gönderilmedi.** Gizlenmesi gereken bir bilgi açık kalmış: {türü}. [**Yerini göster**] |
| Cevapta tanınmayan etiket | Cevapta karşılığı bulunamayan bir etiket var: {[İSİM_9]}. Bu yeri kendiniz kontrol edin. |
| Sonradan fark edilen açık bilgi | Bu bilgi {2} mesajda açık gitti, geri alınamaz. Bundan sonra gizlenir. |

**Sohbetin belleği**

| Hâl | Metin |
|---|---|
| Yüzdenin açıklaması | Yapay zekânın belleği %{38} dolu |
| **%80** | **Bu sohbet dolmak üzere: %80.** Özetleyip yeni sohbette sürdürebiliriz. Bu sohbet geçmişte kalır. [**Özetle, yeni sohbete geç**] [Burada sürdür] |
| Özetlenirken | Sohbet özetleniyor. |
| Yeni sohbetin ilk satırı | Önceki sohbetin özetiyle sürdürüyoruz. Eksik kalan varsa yazın. [Özeti gör] |
| Özet olmadı | Özet çıkarılamadı. Bu sohbet olduğu gibi duruyor. [**Yeniden dene**] [Özetsiz yeni sohbet] |
| Dolu | Bu sohbet doldu, yeni mesaj alamıyor. [**Özetle, yeni sohbete geç**] |

**Yapay zekânın önerileri**

| Yer | Metin |
|---|---|
| Belgede değişiklik | Yapay zekâ {3} değişiklik önerdi. Siz onaylamadan belge değişmez. |
| Düğmeler | [Reddet] [**Onayla**] · Hepsini reddet · Hepsini onayla |
| Sonuç | Değişiklik onaylandı. [Geri al] · Değişiklik reddedildi. [Geri al] |
| "Bundan sonra böyle yap" | Bu istek nerede geçerli olsun? [Yalnız bu dosyada] [Bütün dosyalarda] |
| Kaydedildi | Kaydedildi. Ayarlar'dan kaldırabilirsiniz. |
| Bütün dosyalar için ad içeren istek | Bu istekte bir dosyaya ait bilgi var. Bütün dosyalara yazmak için o bilgiyi çıkarın. |

**Süre önerisi: onay kartı.** Sohbette cevabın altında ve Takvim'de kesik çizgiyle durur. Onaylanana kadar kırmızı olmaz, geri sayım ve hatırlatma başlamaz.

| Yer | Metin |
|---|---|
| Başlık | Süre önerisi, onayınızı bekliyor |
| Ne için | {Rapora itiraz} |
| Son tarih | {31 Aralık 2026 Perşembe} |
| Nasıl bulundu | Tebliğ: {17 Aralık 2026} ({Bilirkişi raporu tebliğ şerhi}) · Süre: {2 hafta} ({HMK m. 281}) |
| Uyarı | Tebliğ tarihini, süreyi ve tatilleri siz kontrol edin. Yapay zekâ yanılabilir. |
| Düğmeler | [Öneriyi kaldır] [Tarihi düzelt] [**Kontrol ettim, ekle**] |
| Hatırlatma seçimi | Hatırlat: 3 gün önce · 1 gün önce · Hatırlatılmasın |
| Eklenince | Süre eklendi: {31 Aralık 2026}. [Geri al] |
| Eklenmeyince | Öneri kaldırıldı, süre kaydedilmedi. [Geri al] |
| Tebliğ tarihi yok | Son tarih bulunamadı, tebliğ tarihi belgede yok. Tarihi biliyorsanız siz yazın. [Süre ekle] |
| Son gün tatil | {1 Ocak Cuma} resmî tatil. Son tarihin uzayıp uzamadığını siz kontrol edin. |
| Hesaplanan gün geçmişse | Bu tarih geçmiş görünüyor: {10 Aralık 2026}. Tebliğ tarihini kontrol edin. |
| Aynı iş kayıtlıysa, başlık | {Karaçelik} dosyasında "{Rapora itiraz}" zaten kayıtlı |
| Aynı iş kayıtlıysa, içerik | Kayıtlı: {31 Aralık 2026 Perşembe}, Kaynağı: {Bilirkişi raporu, s. 1} · Yeni: {5 Ocak 2027 Salı}, Kaynağı: {Örnek bilirkişi raporu, s. 1} *(bilinmiyorsa: Kaynağı yazılmamış)* |
| Aynı iş kayıtlıysa, açıklama | Ayrı belgelerden geliyorlarsa iki ayrı süre olabilir. Emin değilseniz ikisi de kalsın. |
| Aynı iş kayıtlıysa, düğmeler | [Vazgeç] [Değiştir] [**İkisi de kalsın**] *(birden çok kayıt varsa Değiştir yok, "Hepsi kalsın" yazar)* |
| Değiştirilince | Süre değiştirildi: {31 Aralık 2026} yerine {5 Ocak 2027}. [Geri al] |
| Hatırlatma günü kayınca | Kartta: 3 gün önce ({31 Aralık Perşembe}) · Bildirimde: Süre eklendi: {5 Ocak 2027}. Hatırlatma {31 Aralık Perşembe} gününe alındı. |

**Sohbet penceresi.** Belge açıkken yanında sabit durur. Tahtada taşınan penceredir: Sola yasla · Alta yasla · Sağa yasla · Tam ekran · Küçült.

### 3.6 Dosya tahtası

| Yer | Metin |
|---|---|
| Araçlar | Not ekle · Belge ekle · Sığdır · Tahtayı kapat / Tahtayı aç |
| Görünmeyen öğe | {3} öğe görünmüyor *(tıklayınca sıradaki görünür)* |
| Boş tahta | Bu dosya boş. Belge ekleyin ya da sohbette olanı anlatın. [**Belge ekle**] |
| Yeni not | Notunuzu yazın |
| Not türleri | Kişi, Olay, Delil, Süre, Soru |
| Yapay zekâ ekledi | Yapay zekâ ekledi |
| Çok not geldi | Yapay zekâ {4} not ekledi. [Göster] [Geri al] |
| Not boyutu, köşenin üstüne gelince | Büyütmek için çekin |
| Not menüsü | Düzenle · Bağla · Boyutu sıfırla · Kaldır |
| Bağlama | Bağlandı. [Geri al] · Bağ kaldırıldı. [Geri al] |
| Tahtadan kaldırma | Tahtadan kaldırıldı. [Geri al] |
| Tahta açılamadı | Tahta açılamadı. Belgeler ve sohbet kullanılabilir. [**Yeniden dene**] |

**Hatırlatma kartı**

| Yer | Metin |
|---|---|
| Başlık | Hatırlatmalar |
| Boş | Bu dosyada hatırlatma yok. |
| Ekle | Hatırlatma ekle |
| Alanlar | Ne hatırlatalım? (Örnek: Müvekkili ara) · Ne zaman? · Neden? (isteğe bağlı) |
| Hızlı zaman | 1 saat sonra · Yarın 09.00 · Süreden 1 gün önce |
| Tatil uyarısı | {1 Ocak Cuma} resmî tatil. Yine de kaydedilsin mi? [Günü değiştir] [**Kaydet**] |
| Geçmiş zaman | Bu zaman geçti. İleri bir zaman seçin. |
| Kaydedildi | {30 Aralık 09.30} için kaydedildi. |
| Bitti | Tamamlandı. [Geri al] · Katlanan bölüm: Tamamlandı ({3}) |
| Zamanı geldi, uygulama içi | {Müvekkili ara, kapı kayıtlarını iste} · {Karaçelik} · [**Dosyaya bak**] [10 dakika ertele] [Yaptım] |

### 3.7 Belgeler

| Yer | Metin |
|---|---|
| Başlık | Belgeler |
| Sütunlar | Belge · Bulunduğu dosyalar · Gizli bilgi · Eklendiği gün |
| Satır düğmeleri | İncele · Gizlenenleri düzenle · Gizlenmiş halini indir |
| Bekleyenler bölümü | Onayınızı bekleyenler ({2}) |
| Boş | Henüz belge yok. İlk belgenizi bırakın, birlikte kontrol edelim. [**Belge seç**] |
| Süzgeçte sonuç yok | Bu seçimde belge yok. [Seçimi temizle] |
| İndirildi | İndirildi: {belge_1}. Adı bilerek numarayla verildi. Paylaşmadan önce açıp bakın. |
| İndirilemedi | İndirilemedi. Belge başka bir programda açık olabilir. [**Yeniden dene**] |
| Yeni sürüm aranırsa | Değişmiş belgeyi yeni belge olarak ekleyin. Eskisi durur, isterseniz silersiniz. |

### 3.8 Kütüphane

| Yer | Metin |
|---|---|
| Başlık | Kütüphane |
| Açıklama | Bütün dosyalar buradan okur. Yapay zekâ buradaki metinleri değiştiremez. |
| Satır | {4857 İş Kanunu} · Yüklediğiniz tarih: {02.12.2026} |
| Eksik | Yüklenmedi. [Metni ekle] |
| Boş | Önce çalıştığınız alanı seçin. [**Alan seç**] |
| Eski metin | Bu metni {6} ay önce yüklediniz. Kanun değişmiş olabilir. |
| Eklenince | {Kanun} eklendi. Bütün dosyalar kullanabilir. |
| Sohbette eksik kanun | Bu soru için {6098 Türk Borçlar Kanunu} gerekiyor, kütüphanede yok. [**Metni ekle**] [Onsuz sürdür] |
| Kaldırma | {Kanun} kütüphaneden kaldırılsın mı? Bütün dosyalar bu metni okuyamaz olur. [Vazgeç] [Kaldır] |

### 3.9 Takvim

| Yer | Metin |
|---|---|
| Başlık | Takvim · Önümüzdeki üç hafta · Ay |
| Türler | Süre · Duruşma · İş |
| Boş | Önümüzdeki üç haftada kayıt yok. Eklemek için bir güne tıklayın. |
| Boş günün üstüne gelince | Ekle |
| Aynı günde çok kayıt | {2} kayıt daha |
| Tatil | Resmî tatil |
| Geçmiş süre | {2} gün geçti |
| Onaylanmamış süre | Öneri: {Rapora itiraz} · Onayınızı bekliyor |

**Takvimden ekleme**

| Yer | Metin |
|---|---|
| Düğme | **Ekle** |
| Pencere başlığı | {8 Ocak 2027 Cuma} gününe ekle |
| Tür | Süre · Duruşma · İş |
| Dosya | Hangi dosya için? *(seçilmezse kaydedilmez)* |
| Ne, süre | Neyin son tarihi? (Örnek: Cevap dilekçesi) |
| Ne, duruşma | Mahkeme veya not (Örnek: 3. İş Mahkemesi) |
| Ne, iş | Ne yapılacak? (Örnek: Müvekkili ara) |
| Zaman | Gün · Saat *(sürede saat sorulmaz)* |
| Neden | Neden? (isteğe bağlı) |
| Hatırlatma | Hatırlat: Hatırlatılmasın · Aynı gün 09.00 · 1 gün önce · 3 gün önce *(sürede 1 gün önce seçili gelir)* |
| Süre açıklaması | Son tarihi siz yazın. Saklı yalnız kalan günü sayar. |
| Düğmeler | [Vazgeç] [**Ekle**] |
| Eklenince | {8 Ocak Cuma} gününe eklendi, {Karaçelik} dosyasında da görünür. [Geri al] |
| Dosya boş | Önce dosyayı seçin. |
| Metin boş | Ne ekleyeceğinizi yazın. |
| Tatil günü | {1 Ocak Cuma} resmî tatil. Yine de eklensin mi? [Günü değiştir] [**Ekle**] |
| Hafta sonuna süre | {26 Aralık Cumartesi} hafta sonu. Son tarihi kontrol edin. Yine de eklensin mi? [Günü değiştir] [**Yine de ekle**] |
| Hatırlatma hafta sonuna düşerse | Hatırlatma {31 Aralık Perşembe} gününe alındı. |
| Geçmiş gün | Bu gün geçti. Yine de kayıt için eklensin mi? [Günü değiştir] [**Ekle**] |
| Aynı saatte duruşma | {10.30}'da başka bir duruşmanız var: {Oruçhan icra takibi}. [Saati değiştir] [**Yine de ekle**] |
| Dosya yok | Eklemek için önce bir dosya açın. [**Yeni dosya**] |
| Kayda tıklayınca | [Dosyaya bak] [Düzenle] [Sil] |
| Başka güne sürükleyince | {11 Ocak Pazartesi} gününe taşındı. [Geri al] |
| Süre başka güne sürüklenince | Son tarih {11 Ocak Pazartesi} olsun mu? Süreyi değiştirmeden önce kontrol edin. [Vazgeç] [Değiştir] |
| Silinince | Kayıt silindi. [Geri al] |

### 3.10 Ayarlar

| Bölüm | Metin |
|---|---|
| Çalıştığınız alanlar | Seçtiğiniz alanlara göre hangi kanunların gerektiğini gösteririz. |
| Kütüphane | Kütüphaneyi aç |
| Çalışma tarzı | Bütün dosyalarda geçerli istekleriniz. Boşsa: Henüz bir istek kaydetmediniz. |
| Yapay zekâ | Claude'a bağlı · Bağlı değil [**Claude'a bağlan**] |
| Bildirimler | Uygulama kapalıyken de hatırlat. Bildirimde kişi ve dosya adı yazmaz. |
| Mim | Hareketli · Sakin · Hareketsiz. Hareketsizken Mim yerinde durur, şekil değiştirmez. |
| Her zaman gizlenecekler | Bu kelimeler her belgede gizlenir. Boşsa: Henüz kelime eklemediniz. |
| Verileriniz | Belgelerin asılları ve etiketlerin karşılıkları bu bilgisayarda durur. [Klasörü aç] |

### 3.11 İlk kurulum

| Adım | Metin |
|---|---|
| 1. Karşılama | **Saklı'ya hoş geldiniz.** Belgenizi verin, önemli yerleri gizleyelim, yapay zekâyla konuşun. Göndermeden önce son kontrol sizde. [**Başla**] |
| 2. Alanlar | **Hangi alanlarda çalışıyorsunuz?** Kütüphaneyi buna göre hazırlarız. Sonra değiştirebilirsiniz. [**Sürdür**] [Şimdi değil] |
| 3. Kütüphane | **Bu kanunlar gerekiyor.** Metinleri şimdi ya da sonra ekleyebilirsiniz. [Metin ekle] [**Sürdür**] |
| 4. Yapay zekâ | **Claude'a bağlanın.** Sorularınız ve belgelerin gizlenmiş hali Claude'a gider. Belgelerin asılları bu bilgisayarda kalır. [**Claude'a bağlan**] [Şimdi değil] |
| Bağlanıyor | Bağlantı kuruluyor. |
| Bağlanamadı | Claude'a bağlanılamadı. Bağlanmadan da belge tarayabilirsiniz. [**Yeniden dene**] [Sonra] |
| 5. Hazır | **Hazır.** İsterseniz uydurma bir belgeyle deneyin. [**Örnek belgeyle dene**] [Kendi belgemi seç] |
| Örnek belgede | Bu belge uydurmadır, içindeki kişiler gerçek değildir. |

### 3.12 Silme

Silme düğmesi kırmızıdır, varsayılan seçili değildir. Enter ile silinmez. Geri alınabilen işlerde pencere açılmaz, yalnız "[Geri al]" çıkar.

| Ne siliniyor | Metin |
|---|---|
| Not, hatırlatma | Not silindi. [Geri al] · Hatırlatma silindi. [Geri al] |
| Sohbet | Sohbet silindi. [Geri al] |
| Belgeyi bu dosyadan çıkarma | Belge bu dosyadan çıkarıldı. Belgeler sayfasında duruyor. [Geri al] |
| **Belge, tamamen** | **{Bilirkişi raporu} silinsin mi?** {2} dosyadan da kalkar. Saklı'daki asıl ve gizlenmiş kopyaları silinir, geri alınamaz. Bilgisayarınızdaki kendi belgenize dokunulmaz. [Vazgeç] [Belgeyi sil] |
| Silme ne yapmaz | Yapay zekâya daha önce giden mesajlar buradan geri alınamaz. |
| Silinemedi | Silinemedi, {belge} duruyor. Başka bir programda açık olabilir. [**Yeniden dene**] |

**Dosya silme: üç seçenek**

| Yer | Metin |
|---|---|
| Dosyanın menüsü | Adını değiştir · Dosyayı kaldır |
| Başlık | {Karaçelik, işçilik alacağı} dosyasını ne yapalım? |
| Yaklaşan süre varsa, en üstte | Bu dosyada {4} gün sonra dolan bir süre var. |
| Seçenek 1, seçili gelir | **Arşive kaldır** (önerilen). Hiçbir şey silinmez. Dosya ana sayfadan kalkar, istediğiniz zaman geri alırsınız. *(süre varsa eklenir:)* Süresi arşivde de hatırlatılır. (Soru 12) |
| Seçenek 2 | **Dosyayı sil, belgeler kalsın.** Tahtası, {3} sohbeti ve {2} takvim kaydı silinir. {5} belge Belgeler sayfasında kalır. |
| Seçenek 3, kırmızı | **Her şeyiyle sil.** Tahtası, sohbetleri, takvim kayıtları ve {5} belgesi silinir. {1} belge başka dosyada da kullanılıyor, orada kalır. (Soru 13) |
| 2 ve 3 seçilince | Bu işlem geri alınamaz. |
| Düğme, seçime göre | [Vazgeç] ve: [**Arşive kaldır**] · [Dosyayı sil] · [Her şeyiyle sil] *(son ikisi kırmızı)* |
| 3 için ikinci onay | {Karaçelik, işçilik alacağı} ve {4} belgesi silinecek. [Vazgeç] [Her şeyiyle sil] |
| Sonuç 1 | Dosya arşive kaldırıldı. [Geri al] |
| Sonuç 2 | Dosya silindi. {5} belge Belgeler sayfasında. |
| Sonuç 3 | Dosya ve {4} belgesi silindi. |
| Arşivde süre varsa | Süresi arşivde de hatırlatılır. (Soru 12) |

### 3.13 Windows bildirimleri

Kişi, dosya ve belge adı yazılmaz. Başlık her zaman "Saklı"dır. Mim'in resmi kullanılmaz.

| Olay | Metin |
|---|---|
| Hatırlatma | Bir işinizin zamanı geldi. |
| Süre yaklaşıyor | Bir dosyada {2} gün sonra dolan süre var. |
| Bugün son gün | Bir dosyada bugün dolan süre var. |
| Tarama bitti | Bir belge kontrolünüzü bekliyor. |
| Cevap geldi (uygulama arkadayken) | Cevabınız hazır. |

## 4. Mim

### 4.1 Sözleri

Mim birinci tekil konuşur, bir cümle söyler. Uyarı, hata, süre ve onay sözleri Mim'in değil uygulamanındır.

| Olay | Söz | Koşul |
|---|---|---|
| Kurulumda tanışma | Ben Mim. Bana yazın, ben götüreyim. | Bir kez |
| `dusun` | Bir düşüneyim. | 1 saniyeden sonra; yapılan iş bilinmiyorsa hep bu |
| `uzunDusun` | Bu biraz uzun sürdü, hâlâ bakıyorum. | 20 saniyeden sonra; yanında geçen süre ve "Durdur" |
| `ara` | Belgelerde arıyorum. | Gerçekten ararken |
| `oku` | {Bilirkişi raporu} belgesine bakıyorum. | O belge gerçekten okunurken |
| `karsilastir` | Notlarla karşılaştırıyorum. · İki belgeyi karşılaştırıyorum. | Gerçekten karşılaştırırken |
| `kanun` | {İş Kanunu} metnine bakıyorum. | Kütüphane gerçekten okunurken |
| `hesapla` | Hesaplıyorum. | Gerçekten hesaplarken; "hesabı siz de kontrol edin" cevabın altına yazılır |
| `yaz` | Taslağı yazıyorum. | Belge veya taslak yazılırken |
| Öteki olaylar | Sözü yok | Yanında uygulamanın kendi metni durur |

Söylemez: "Hemen buluyorum", "Merak etmeyin", "Hepsini gizledim", "Bunu ben kaçırmışım", "Neredeydiniz?".

### 4.2 Olay tablosu

Olay adları `SISTEM.md` sözleşmesindendir, şekillerin çizimi `sistem/mim.js` dosyasındadır. Eski sıklık önerilerimin (`avukat-animasyon-61`) yerine geçer.

| Olay | Ne zaman | Mim ne yapar | Ne sıklıkta | Yanındaki uygulama metni |
|---|---|---|---|---|
| `tara` | Belge taranırken | Küçük parçalara bölünür, parçalar görünen gizlenecek yerlere aynı anda gider | Her belgede bir kez, en çok 1,2 saniye; taramayı bekletmez | {n} / {toplam} sayfa |
| `onayBekle` | Kontrol ekranı açıkken | **Özetin yanında asıl çubuk, hareketsiz. Kullanıcı bu hâlini beğendi.** "Gerçek hali" açılınca yalnız gözü kapanır | Hep durur | {8} bilgi gizli |
| `onaylandi` | "Onayla"dan sonra | Dosyanın tahtasına gider, belge tahtada belirir | Her onayda, kısa | {Bilirkişi raporu} dosyaya eklendi. |
| `tasi` | Mesaj gönderilince | Mesajı kutudan sohbete taşır | Her mesajda; sıradakilerde yok | yok |
| `dusun` | Cevap beklenirken | Düşünen Adam | 1 saniyeyi geçerse | [Durdur] |
| `uzunDusun` | 20 saniyeden sonra | Aynı poz, sakin; arada göz kırpar | Cevap gelene kadar | {40 sn} [Durdur] |
| `ara` | Belgelerde aranırken | Köpek: önce dolaşır, bulunca belgenin üstünde durur | Her aramada | yok |
| `oku` | Belge okunurken | O belgenin yanında okur | Belge başına bir kez | yok |
| `karsilastir` | İki kaynak karşılaştırılırken | İkisinin arasında bakar | Her seferinde | yok |
| `kanun` | Kütüphane okunurken | Kitaba bakar | Her seferinde | yok |
| `hesapla` | Tutar veya gün hesaplanırken | Hesap yapar | Her seferinde | yok |
| `yaz` | Taslak yazılırken | Yazar | Yazma sürerken | yok |
| `not` | Tahtaya not gelince | Notu getirir, yuvarlak iğne olur, tutturur, iner | Her notta; art arda notta hızlanır; toplu gelende yalnız son notta | Yapay zekâ {4} not ekledi. |
| `bagla` | İki not bağlanınca | İp olur | Her seferinde, kısa | Bağlandı. [Geri al] |
| `hatirlat` | İşin zamanı gelince, uygulama açıkken | Haber verir | Bir kez; **süre ve duruşmada oynamaz** | {Müvekkili ara} [**Dosyaya bak**] |
| `bitti` | İş işaretlenince | Yazının üstünü çizer | Her seferinde, kısa | Tamamlandı. [Geri al] |
| `kaldiginYer` | Dosyaya geri dönülünce | Kalınan yeri gösterir | Dönüşte bir kez; süre geçmişse oynamaz | Kaldığınız yer: {Bilirkişi raporu, 4. sayfa} |
| `gunBitti` | Günün son işi bitince | Kapanışını yapar | Günde bir; bugün dolan, geçen veya onay bekleyen süre varsa oynamaz | Bugünün işleri bitti. Yarın {09.30}'da bir iş var. |

**Evi sol üstteki logodur.** Açılışta yazıyı siler, ekranda büyük bir yuvarlak çizer, logoya yerleşir ve orada canlı kalır: göz kırpar, arada bakar. Başka yerde işi varsa logodan gider, bitince döner; o yokken logodaki gövde gözsüz durur. Sohbet açıkken mesaj kutusundadır. Ekranda tek canlı Mim olur. Kontroldeki hareketsiz Mim duran bir çizimdir.

**Olaysız anlar:** Siz yazarken yalnız gözü yazıyı izler, bilinen ad geçince kapanır. Cevap okurken arada göz kırpar. Boş ekranda oynayabilir. Ayarlar'da "Hareketsiz" seçiliyse ya da Windows'ta hareketler azaltıldıysa yalnız duran şekli değişir.

**Hiç olmadığı yerler:** süre uyarısı ve süre onay kartı, hata kutusu, silme penceresi, kontroldeki bilgi listesi, indirilen belge, Windows bildirimi. Sohbette hata çıkarsa mesaj kutusu yerinde kalır, Mim oynamaz. Belge içinde yalnız `tara` sırasında yürür; dilekçe ve taslakta hiç dolaşmaz.

## 5. Sorular

### Cevaplananlar (kullanıcı, 24 Aralık 2026)

| No | Konu | Cevap |
|---|---|---|
| 1 | Sözcük | Gizlemek: Gizle, Göster, "8 bilgi gizli" |
| 2 | Takvim | Var, oradan ekleme de yapılır |
| 3 | Adları gizleyen düğme | Yok, her yerden çıktı |
| 4 | Ana sayfadaki belge düğmesi | Büyük belge alanı kalktı; ana düğme "Yeni dosya" |
| 7 | Yapay zekânın bulduğu son tarih | Yalnız önerilir, avukat onaylayınca kaydedilir |
| 8 | Dosya silme | Üç seçenek: arşive kaldır, dosyayı sil belgeler kalsın, her şeyiyle sil |
| 9 | Hatırlatmanın yeri | Ana sayfada solda, yapılacaklar listesinde |
| 10 | Sohbetin yeri | Belge açıkken yanında sabit, tahtada taşınan pencere |

### Açık kalanlar

Karar verilmedi. Metinler "şimdilik" sütununa göre yazıldı.

| No | Konu | Neden soruluyor | Soru | Şimdilik |
|---|---|---|---|---|
| 5 | Belge türleri | PRD'de UDF okuma onaylanmamış öneri; gizleme kodu PDF, Word, Excel, CSV ve TXT açıyor | İlk sürümde hangileri yazsın? | Kodun açtıkları, UDF yok |
| 6 | Mesajdaki adı açma | PRD "tıklanan ad açık gider" diyor; beğenilen mesaj kutusunda ad tıklanmıyor | Kutunun üstündeki "yerine [İSİM_1] gider" yazısı tıklanınca ad açılsın mı? | Tıklanabilir, kutu aynı |
| 11 | Kütüphanenin yeri | Beğenilen ekranın üst çubuğunda yok | Üst çubukta mı, Ayarlar'ın içinde mi? | Ayarlar'dan açılan ayrı ekran |
| 12 | Arşivdeki dosyanın süresi | Arşive kaldırma yeni karar, süre konuşulmadı | Arşivde de hatırlatılsın mı? | Hatırlatılsın; süre sessizce kaybolmasın |
| 14 | Gizleme uyarısının yeri | Sohbetin altında yalnız mesaj kutusu kalacak; "Kaçan olabilir, siz de bakın" cümlesi oradaydı | Cümle nerede dursun? | Sohbetin başında bir kez; ad geçince "yerine [İSİM_1] gider" kutunun üstünde |
| 13 | Ortak belge | "Her şeyiyle sil" başka dosyada da kullanılan belgeyi kapsar mı, belli değil | O belge öteki dosyada kalsın mı? | Kalsın |

## 6. Kod yazılırken doğrulanacaklar

- **Belge sınırı:** `belge.py` içinde genel bir boyut sınırı yok. `{sınır}` ölçülüp yazılmalı; uydurma sayı konmaz.
- **Kısmen taranmış PDF:** Kod şu an yalnız hiç yazı yoksa hata veriyor. Sayfa sayfa denetim eklenmeden "{n} sayfada okunabilir yazı yok" gösterilemez.
- **Onay bekleyen belge:** Program kapanınca saklanıp saklanmayacağı belli değil. Saklanmayacaksa metin "Onaylanmayan belgeler silinir" olmalı.
- **Asıl belge:** Silme metni, Saklı'nın kendi kopyasını tuttuğunu varsayar.
- **Yapılan işi söyleme:** Mim'in belge, not ve kütüphane sözleri, Claude'un o an hangi dosyayı okuduğu bilinirse çıkar. `stream-json` çıktısında bunun geldiği denenmeli.
- **Claude hataları:** Oturum, kullanım sınırı ve bağlantı hatalarının birbirinden ayrılabildiği denenmedi. Ayrılamıyorsa hepsinde "Yapay zekâ cevap vermedi" yazılır.
- **Tür adları:** Kod "TC kimlik no" ve "IBAN" diyor, beğenilen ekran "Kimlik numarası" ve "Hesap numarası". Ekrandaki geçerli.

## 7. Beğenilen örneklerden değiştirdiğim sözler

| Eski | Yeni | Neden |
|---|---|---|
| Ört, Aç, örtülü | Gizle, Göster, gizli | Kullanıcının kararı |
| Gerçek adlar yalnız sizin ekranınızda | Gerçek adlar bu bilgisayarda yerine kondu | Avukat bir adı açık gönderdiyse eski söz yanlış olur |
| Cevap hazırlanıyor | Bir düşüneyim. | Marka'nın Mim sözleri; Düşünen Adam pozuna uyuyor |
| Cevap yarıda kaldı, yeni sorunuza geçildi. | Sırada, önceki cevap hazırlanıyor | `arayuz-6` artık ikinci mesajı sıraya alıyor |
| Bildiği adları örtüp gönderir. | Kalktı, ana sayfada soru kutusu yok | Kullanıcının yeni ana sayfa kararı |
| Onayla ve konuş | Onayla | Onaydan sonra tahta açılıyor |
| Hatırlat: Hatırlatma | Hatırlatılmasın | Denemede "hatırlatma var" diye okundu |
| Ekleme (düğme) | Belgeyi ekleme, Öneriyi kaldır | Tek başına "ekleme işlemi" gibi okunuyor |
