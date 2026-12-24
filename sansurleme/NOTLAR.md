# Sansürleme: kullanım ve öğrenilenler (2026-12-24)

Belgedeki özel verileri bu bilgisayarda bulur, etiketle (`[İSİM_1]`) değiştirir, istenirse geri çevirir.
Eski "Saklı" uygulamasından ayrıldı; ekran, sohbet ve veritabanı koduna bağlı değildir.
Eski uygulamanın tamamı: `../final-projesi-arsiv/sakli-uygulama-2026-12-24/` (proje klasörünün yanında).

## Kullanım
Proje klasöründen çalıştırılır. Kurulum: `pip install -r sansurleme/requirements.txt`

```python
from sansurleme.belge import belge_ac, belgeyi_tara, belge_kapat, gizli_kaydet
from sansurleme.maskeleme import maskele, geri_koy, elle_ekle
from sansurleme.yapay_model import modelleri_yukle

modeller = modelleri_yukle()                         # bir kez, açılışta
acik = belge_ac("sansurleme/ornek_belgeler/03_kira_sozlesmesi.txt")
bulunan, uyarilar = belgeyi_tara(acik, modeller)     # [(başlangıç, bitiş, tür)]
bulunan = elle_ekle(acik["metin"], bulunan, "Kaçan Ad")   # kullanıcı eklemesi
gizli, sozluk = maskele(acik["metin"], bulunan)      # metin + etiket sözlüğü
print(geri_koy("[İSİM_1] aranacak", sozluk))         # cevabı gerçek ada çevirir
belge_kapat(acik)                                    # PDF'te şart, yoksa Windows dosyayı kilitler
```

- Sansürlü dosya: `gizli_kaydet(acik, bulunan, no, klasor, sozluk_klasoru)`. İki klasör de `Path` verilir; verilmezse
  `sansurleme/ciktilar` ve `sansurleme/sozlukler` kullanılır. **Sözlükte gerçek değerler durur, bilgisayardan çıkmaz.**
- Birden çok belgede aynı kişiye aynı numara: `havuz = bos_havuz()`, `bilinenleri_ekle(metin, bulunan, havuz)`, `maskele(metin, bulunan, havuz)`.
- **Metin dışarı gitmeden önce `son_kapi(metin, havuz, acilanlar)` çağrılır**: açık kalan etiketi ya da `None` döndürür. PDF'te
  yazılan dosya yeniden açılıp onun metnine de bakılır. `gizli_kaydet` bu denetimi kendisi yapmaz.
- `son_kapi` yalnız bilinen tam adlara, numaralara ve e-postalara bakar; hiç bulunmamış değeri göremez.

## Dosyalar
| Dosya | İş |
|---|---|
| `kurallar.py` | TC, IBAN, telefon, e-posta, plaka, tarih, dosya no: kesin biçimler |
| `yapay_model.py` | Kişi, kurum, yer, adres: iki yerel model, internetsiz |
| `maskeleme.py` | Bulguları birleştirme, etiketleme, havuz, geri çevirme, son denetim |
| `tablo_tarama.py` | Excel/CSV: sütun başlığına bakar, aynı hücreyi modele bir kez okutur |
| `turkce_ek.py` | Geri çevirirken ek düzeltme (Ayşe'in → Ayşe'nin) |
| `belge.py` | Tek giriş noktası: aç, tara, yaz |
| `pdf_dosyasi.py`, `word_dosyasi.py`, `excel_dosyasi.py` | Düzeni bozmadan okuma ve yazma |
| `veri/hassas_kelimeler.csv` | Her zaman gizlenecek kelimeler (`kelime;tur`), şu an boş |
| `modeller/` | 992 MB, GitHub'a girmez; silinirse `araclar/model_indir.sh` |

Testler: `python -m unittest discover -s sansurleme/testler -t .` (yaklaşık 45 sn). Gerçek Word ve Excel için `WORD_DENE=1`, `EXCEL_DENE=1`.

## Modeller neden bunlar
`ytu-modernbert` + `btniq-kvkk` birlikte. Avukat belgelerinde ölçüldü (8 uydurma belge, sağlık dahil 389 veri):

| Yöntem | Tam gizlenen | Yanlış | Süre/belge |
|---|---|---|---|
| **ytu + btniq, uzun parça + dosya no kuralı (seçildi)** | %93,1 | 17 | 2,6 sn |
| seçilen + newmind (GLiNER2) | %94,9 | 17 | 6,2 sn |
| ytu, 1200 harflik parça | %84,3 | 13 | 1,8 sn |
| akdeniz27 + ersanbil (ilk program) | %81,0 | 25 | 6,2 sn |
| Kavach-PII-270M (küçük LLM) | %58,4 | 7 | 56 sn |
| ytu, cümle cümle | %46,3 | 5 | 5,1 sn |

- Son program, sağlık hariç: 331/341 (%97,1), 3 yanlış. Son üç düzeltme sınav hataları görüldükten sonra yapıldı, biraz iyimser.
- 23.12 pencere denemesi: beş dava belgesinde 392/398, 17 yanlış; `avukat-sinav` 334/341, 5 yanlış. 24.12 TC düzeltmesinden sonra tekrar ölçülmedi.
- Kavach'ın verdiği 229 değerin 13'ü metinde yoktu: küçük LLM değer uyduruyor.
- akdeniz27 adresi yarım gizliyordu; ersanbil yer adı bulmuyordu; tiny-pii-tr ve akana çok yanlış yakalıyordu.
- Ölçüm programı ve işaretli belgeler: arşivde `olcum.py`, `testler/`. `sinav` belgelerindeki hatalara bakıp kural yazılmaz.

## Öğrenilenler
**Model**
- Metin 1200 harflik parçalarla verilir. Cümle cümle vermek başarıyı yarıya indiriyor; 512 parçadan uzunu ise uyarısız atlanıyor.
- TAMAMI BÜYÜK yazı modeli şaşırtıyor; vermeden önce normal yazıya çevrilir.
- "T.C." kişi veya kurum sanılıyordu; modele boşluk olarak verilir.
- Hem ad hem kelime olanlar (Sevgi, Umut, Deniz) tek başına kaçabilir. Bir kez bulunan ad belgenin her yerinde aranır, küçük harfli "deniz" açık kalır.
- Departman adı ("İnsan Kaynakları") kurum değildir.

**Kurallar ve etiket**
- Aynı numaranın farklı yazılışları (`0555 000 00 01`, `+90 555...`, boşluklu TC) aynı etiketin `_YAZIM_2`'si olur.
- TC hatası: tarama `TC1000...` gibi yazılışı kaçırıyor, son denetim yakalıyordu. İkisi aynı deseni (`acik_deseni`) kullanmalı.
- Kısa ad iki kişiye uyuyorsa tahmin edilmez, ayrı numara alır.
- Satır sonunda bölünen telefon, IBAN ve e-posta ayrıca birleştirilir.
- Tek başına tarih gizlenmez, yalnız doğum tarihi. Sağlık bilgisi gizlenmez (karar 2026-12-23).

**Dosya**
- PDF özel boşluk ve tire kullanır; düzeltilmezse kurallar tutmaz. U+00AD silinirse "e-devlet" bozulur.
- PDF'te üstünü boyamak yetmez, altındaki yazı silinir. Sayfa dışı yazı, gizli katman, not, bağlantı, ek dosya ve yazar bilgisi de temizlenir.
- PDF'in düz metni tablo sırasını karıştırır; satır ve sütun yeniden kurulur.
- Word bir adı ortadan bölebilir ("Şu" + "le"). Üst bilgi, dipnot, yorum, silinmiş metin ve resim açıklamasında da ad olur.
- Dosya adı da özel veri olabilir; çıktıya `belge_1` gibi ad verilir.

**Yapay zekâ bağlantısı** (kod arşivde: `yapay_zeka.py`, `sohbet.py`)
- Claude CLI 2.1.355, `--tools ""` ile klasördeki tuzak dosyayı okuyamadı (tek deneme). Klasör yolu ve hesap e-postası modele görünür; boş ve adsız klasörde çalıştırılır:
  `claude -p --tools "" --safe-mode --strict-mcp-config --disable-slash-commands --no-session-persistence --system-prompt "..." --output-format stream-json --verbose`
- Codex CLI 0.179.0 salt okunur modda tuzak dosyayı okudu; bu yüzden elendi.
- Gemini gerçek anahtarla denenmedi. Kullanıcının mesajı da aynı havuzla gizlenir; dosyanın kendisi, adı ve yolu gönderilmez.

## Bilinen eksikler
- Eksiksiz gizlemez, son kontrol kullanıcıdadır. Kaçan örnekler: ET-0386, K-20417, ekli kısa şirket adı, iki sütuna bölünen SGK numarasının sonu.
- Taranmış PDF açılmaz (OCR yok). Word ve Excel'deki resimlerin içindeki yazı gizlenmez.
- Excel'de dar sütunda etiketin sonu kesik görünür.
- Modeller açıkken yaklaşık 2,5 GB bellek kullanır.
- PyMuPDF AGPL v3 lisanslı: program dağıtılırsa dikkat.
