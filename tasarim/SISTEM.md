# İkinci aşama: Saklı tasarım sistemi

Kullanıcı onayladı (24 Aralık 2026). Kararlar `ekip/karar.js` ve `../docs/PRD.md` "Marka kararları"nda. Bunlar kesin: ad Saklı, karakter Mim (asıl çizimi), düşünürken Düşünen Adam, mesaj kutusu Mim'in gövdesi (`ornekler/arayuz-6.html`, değişmez), tema Olgun Pano, **dava rengi pembe**. Önce belge, sansür ve sohbet; tahta ve hatırlatma destek.

## Dosya sahipliği (herkes yalnız kendi dosyasını yazar, ötekileri okur)
| Dosya | Sahibi | İçerik |
|---|---|---|
| `sistem/sakli.css` | arayuz | Renk, yazı, boşluk, köşe, gölge ve süre değişkenleri; ortak parçaların stilleri. Önce değişkenler yazılır, ötekiler bekliyor. |
| `sistem/ui-kit.html` | arayuz | Bütün parçalar ve hâlleri, tıklanabilir |
| `sistem/ikonlar.js` | marka | `const IKON = { ad: "<svg içi>" }` ve `ikon(ad)`; 24'lük ızgara, tek aile ("Çizgi", ekip/arayuz-3.js'deki 16 ikon temel) |
| `sistem/logo/*.svg` | marka | Logo, tek renk, simge, küçük boy, durum simgeleri |
| `sistem/mim.js` | karakter | Mim'in bütün şekilleri ve geçişleri, yeniden kullanılabilir |
| `sistem/metinler.md` | avukat | Bütün ekran metinleri, ekran listesi ve hâller |
| `sistem/ekranlar/` | arayuz | En son: baştan sona çalışan ana ekranlar |

## Ortak kurallar
- Kütüphane ve internet yok; düz HTML, CSS, JS. Dosyalar hem `file://` hem yerel sunucudan açılır (klasik `<script src>`, modül yok).
- Renk ve ölçü yalnız `sakli.css` değişkenlerinden gelir. Metin kontrastı en az 4,5; ikon ve kenarlık en az 3.
- Kırmızı yalnız son 5 gün ve silmede. Pembe zeminde kırmızı yazı kullanılmaz; süre dolu kırmızı kutuda beyaz yazılır.
- Kalite ders kaygısıyla kısılmaz. Kod adları İngilizce ya da mevcut Türkçe düzende tutarlı, yorum seyrek ve İngilizce.
- Uydurma veri. "Yüzde yüz gizler" denmez; "Kaçan olabilir, siz de bakın" kalır.
- Kayıt: `ekip/<uye>-6.js` (tur: 6), fikir id'leri 91'den başlar, `ornek` alanı sistem dosyasına bağlanabilir.

# Ana ekranlar (kullanıcının seçimlerinden sonra)

## Kesinleşenler
- Sözcük **gizlemek**: Gizle, Göster, "8 bilgi gizli". "Ört, örtülü, sansür" ekranda geçmez.
- Takvim var, oradan ekleme de yapılır. "Müvekkil yanımda / Adları gizle" düğmesi **yok**, her yerden çıkar.
- Yapay zekâ bulduğu son tarihi önerir; avukat onaylamadan kaydedilmez.
- Dosya silinirken üç seçenek: Arşive kaldır (önerilen), Dosyayı sil, belgeler kalsın, Her şeyiyle sil (kırmızı).
- Belge açıkken sohbet yanında sabit; tahtada taşınan pencere.
- Mim ararken köpek (önce dolaşır, bulunca belgede durur); taramada satırlarda yürüyüp gizler (karakter-an-1); notta yuvarlak iğne (arayuz-animasyon-71); düşünürken Düşünen Adam; mesaj kutusu Mim.
- UI Kit onaylandı, görünümü değişmez.

## `sistem/mim.js` sözleşmesi (sahibi: karakter)
```js
const mim = Mim.olustur({ katman, ev });   // katman: hareket alanı; ev: durduğu öğe (genelde mesaj kutusu)
mim.yap(olay, { hedef, hedefler, metin }); // Promise; yeni olay eskisini yumuşakça keser
mim.eve();  mim.hiz = 1;  Mim.sakin        // hareketi azalt ayarı
Mim.kutu(kapsayici, { ipucu, gonder(metin), adlar }) // mesaj kutusu olan Mim (arayuz-6.html davranışı)
Mim.ciz(sekil, boy)                        // duran çizim, SVG metni
```
Olaylar: `tara, onayBekle, onaylandi, tasi, dusun, uzunDusun, ara, oku, karsilastir, kanun, hesapla, yaz, not, bagla, hatirlat, bitti, kaldiginYer, gunBitti`. Mim uçarken yazının üstünden geçmez, kenarlardan dolaşır.

## `sistem/ekranlar/` sözleşmesi
- arayuz: `index.html`, `uygulama.js` (kabuk, gezinme, ortak veri değişince yeniden çizme), `veri.js` (uydurma veri ve `localStorage`), `giris.js`, `kontrol.js`, `dosya.js` (tahta, belge ve sohbet).
- marka: `belgeler.js`, `takvim.js`, `kutuphane.js`, `ayarlar.js`, `kurulum.js`, bunlara özel stil gerekiyorsa `ek.css`.
- Her ekran: `EKRANLAR.takvim = { baslik: "Takvim", ciz(kok, secenek) {}, kapat() {} }`; geçiş `git("takvim", { ... })`; veri `VERI`, kayıt `kaydet()`.
- `mim.js` veya bir ekran dosyası henüz yoksa uygulama bozulmaz.
- Belge seçme penceresi: `belgeSec(dosyaId)` (`uygulama.js`, sahibi arayuz). Bırakma yeri, "Bilgisayardan seç" ve "Örnek belgeyle dene" vardır; `dosyaId` verilmezse kontrol ekranında dosya boş gelir. Başka ekrana geçiliyorsa önce `git(...)`, sonra `belgeSec()` çağrılır. Doğrudan örnek açmak için `belgeAl(dosyaId)`.

## Açılış (`sistem/ekranlar/acilis.js`, sahibi: karakter)
Kullanıcı: "Bu animasyon tamam; sayfa gelirken Mim yazıyı silip ekranda uçuşup olması gereken yere gitsin."
- `Acilis.oynat({ hedef })` Promise döner. Akış: `logo/acilis.html`'deki hareket (onaylı, aynen), sonra Mim soldan sağa geçip yazıyı siler, sayfa altından belirir, Mim ekranda uçup `hedef` öğeye konar ve oradaki Mim'e dönüşür. Ekranda hep tek canlı Mim vardır.
- Günün ilk açılışında bir kez. Tıklama veya tuş hemen bitirir. Hareketi azalt ayarında yalnız sayfa gelir. Uygulama hazırlığını bekletmez.
- arayuz: `uygulama.js` başlangıcında çağırır; `index.html?acilis=1` her seferinde oynatır.

# Kullanıcının ana ekranlar yorumu (24 Aralık, öncekilerin yerine geçer)

1. **Ana sayfa beğenilmedi.** Yerine `arayuz-sayfa-1` düzeni (`ornekler/arayuz-2.html`): üstte üç haftalık süre cetveli, solda yapılacaklar, sağda dosyalar. Gerekçesi: kullanıcı sürekli belge yüklemez, genelde dosyanın içinde konuşur. Büyük "Belgeyi buraya bırakın" ve "Yapay zekâya sor" alanları ana sayfadan kalkar. Belge, bir dosya kartının üstüne bırakılarak ya da dosyanın içinden eklenir. Aynı güne gelen süreler `arayuz-ozellik-21`'deki gibi alt alta durur.
2. **Tarama hareketi:** Mim küçük parçalara bölünür, parçalar gizlenecek yerlere aynı anda gider. Hareket sayfa sayısından bağımsızdır, görünen sayfa için en çok 1,2 saniye sürer, taramayı bekletmez. (Mim'in satır satır yürümesi kalkar.)
3. **Mim'in evi sol üstteki logodur.** Açılışta Mim yazıyı sildikten sonra ekranda büyük bir yuvarlak çizer, sol üste gelip logoyu oluşturur ve orada canlı kalır: göz kırpar, arada bakar. Başka yerde işi varsa oradan gider, bitince döner. Ekranda tek canlı Mim olur; o yokken logodaki gövde gözsüz durur. Sohbet açıkken Mim mesaj kutusundadır.
4. **Belge onayı:** Düğme "Onayla". Belge seçilen dosyaya gider, o dosyanın tahtası açılır ve belge tahtada belirir. Ayrı sohbet ekranına atlanmaz. Ana sayfadan gelen belgede dosya seçimi boş başlar.
5. **Sohbette belge etiketleme:** Mesajda `@` yazınca o dosyanın belgeleri ve notları listelenir; tahtadan sohbete sürüklemek de etiketler. Etiketli belge mesajda küçük kart olur.
6. **Sohbetin alt kısmı çok yer kaplıyor.** Altta yalnız Mim mesaj kutusu kalır. "Yapay zekâya giden hali" anahtarı üst başlığa çıkar; belge ekleme ve model seçimi küçük ve kutuya bitişik durur.
7. **Notlar köşesinden tutulup büyütülür,** yazısı da aynı oranda büyür. Boyut kaydedilir.
8. Ana oturumun gördükleri: tahta sığdırılınca yazı küçülüyor (en az 13 piksel görünmeli), ip "Kaldığınız yer" yazısının üstünden geçiyor.

Mim sözleşmesine ek (karakter): `tara` olayı yukarıdaki gibi; `Mim.logo(kapsayici)` sabit çizimdir; `Acilis.oynat({ hedef })` hedefi Mim'in kutusudur (dosyanın son bölümüne bak).

# Zemin (kullanıcı kararı)
`--sayfa` bütün sayfalarda, `--tahta` ve `--tahta-nokta` yalnız dosya tahtasında. Noktalar tahtayla birlikte kayar ve büyür (`dosya.js`, `bakisUygula`). `--masa` sayfa zemini olarak kullanılmaz.

# Logo sabit, Mim kutuda (kullanıcı kararı, "Mim'in evi logodur" maddesinin yerine geçer)
Sol üstteki logo her sayfada düz ve sabit `logo.svg`'dir: gözleri açık, kırpmaz, Mim gidince boşalmaz. Canlı Mim ana sayfadaki kutuda ve sohbetin mesaj kutusundadır. Açılışta yazıyı silip büyük yuvarlağı çizer ve doğrudan ana sayfadaki kutuya konar. Kutudayken gözleri fareyi sürekli izler. Kutu olmayan sayfalarda Mim görünmez; işi olunca (`tara`, `not`) iş yerinde belirir, bitince kaybolur.
