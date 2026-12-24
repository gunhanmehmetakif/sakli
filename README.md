# Saklı

Saklı, belgelerdeki kişisel bilgileri bulup kullanıcıya kontrol ettiren bir Windows masaüstü uygulamasıdır. Onaylanan alanları etiketlerle gizler; belgeleri dışa aktarmaya ve gizlenmiş içerik üzerinden yapay zekâyla sohbet etmeye yarar. Son kontrol kullanıcıdadır: otomatik tarama her bilgiyi bulamayabilir.

## Özellikler

- Kural tabanlı tarama ve bilgisayarda çalışan iki Türkçe modelle kişi, kurum, adres ve numara gibi bilgileri bulma.
- Bulguları, PDF sayfalarındaki görüntüleri ve tablo hücrelerini gözden geçirme; gizleme kararını değiştirme.
- Onaylanan belgenin gizlenmiş kopyasını kendi biçiminde indirme.
- Onaylı belgelerle sohbet etme, sohbeti ve kullanım raporunu CSV olarak dışa aktarma.
- Belge için risk puanı ve öneri gösterme (gönderilebilir, kontrol et, gönderme). Puan bir uyarıdır; son karar kullanıcınındır.
- Göndermeden önce son denetim: bilinen bir özel veri açık kalmışsa mesaj gönderilmez.

Desteklenen giriş dosyaları: **`.pdf`, `.docx`, `.xlsx`, `.csv`, `.txt`**. Şifreli PDF açılamaz. Taranmış (yalnız resimden oluşan) PDF açılmaz. Resimlerin içindeki yazı denetlenmez; PDF'te resimler kapalı başlar.

## Kurulum (Windows)

1. Python **3.14** kurun ve `python --version` ile sürümü kontrol edin. Python ile `pip` komutunun erişilebilir olduğundan emin olun.
2. Proje klasöründe bağımlılıkları kurun:

   ```powershell
   python -m pip install -r requirements.txt
   ```

3. Windows'ta **Microsoft Edge WebView2 Runtime** kurulu olmalıdır; masaüstü arayüzü `pywebview` ile açılır.
4. Yerel tarama modellerini indirin. Toplam indirme yaklaşık **1 GB** olabilir. `araclar/model_indir.sh` bir Bash betiğidir; Windows'ta Git Bash gibi bir Bash ortamında proje kökünden çalıştırın:

   ```bash
   bash araclar/model_indir.sh modeller "ytu-ce-cosmos/modernbert-tr-pii-ner||ytu-modernbert" "btniq/kvkk-ner-bert-turkish||btniq-kvkk"
   ```

   Sonuçta `modeller/ytu-modernbert/model.safetensors` ve `modeller/btniq-kvkk/model.safetensors` bulunmalıdır. `yapay_model.py` tam olarak bu iki klasörü arar. Model kartlarına göre ilk model **Apache-2.0**, ikinci model **MIT** lisanslıdır. Betik indirmeyi yarım kaldığı yerden sürdürebilir; sonunda yazdığı `HATA` satırlarını kontrol edin.

## Çalıştırma ve deneme

```powershell
python uygulama.py
```

Windows'ta `baslat.bat` dosyasına çift tıklamak da uygulamayı konsol penceresi olmadan başlatır. İlk model yüklemesi biraz sürebilir.

Örnek deneme için `ornek_belgeler/dava_dosyasi/` içindeki beş dosyayı dosya seçiminden ekleyin. Taramayı başlatın, bulunan alanları ve PDF görüntülerini inceleyin, gerekli gizleme kararlarını verip belgeyi onaylayın. Ardından gizlenmiş çıktıyı indirip açarak son kez kontrol edin.

## Yapay zekâ ekleme

**Ayarlar** bölümünde Claude CLI veya Gemini API eklenebilir. Claude için `claude` komutunu ayrıca kurup terminalde oturum açın; uygulama kısa bir bağlantı denemesi yapar. Gemini için API anahtarı girin; anahtar Windows kimlik deposunda saklanır. Yapay zekâ sohbeti internet ve ilgili hizmete erişim gerektirir. **Codex CLI eklenemez:** uygulamadaki denemede bilgisayardaki dosyaları okuyabildiği için bu sağlayıcı devre dışı bırakılmıştır.

## Dosyalar ve klasörler

| Yol | Görev |
| --- | --- |
| `uygulama.py` | Masaüstü penceresini başlatır. |
| `api.py` | Arayüz ile Python işlevleri arasındaki köprüdür. |
| `belge.py` | Belgeleri açar ve gizlenmiş kopyaları hazırlar. |
| `pdf_dosyasi.py` | PDF okuma, görüntü ve gizleme işlemleri. |
| `word_dosyasi.py` | Word belgesindeki metinleri işler. |
| `excel_dosyasi.py` | Excel ve CSV hücrelerini işler. |
| `kurallar.py` | Sabit biçimli kişisel bilgileri bulur. |
| `yapay_model.py` | Yerel tarama modellerini yükler ve çalıştırır. |
| `tablo_tarama.py` | Tablo hücrelerini tarar. |
| `maskeleme.py` | Bilgileri etiketlere dönüştürür ve yanıtta geri yerleştirir. |
| `turkce_ek.py` | İsimlere gelen Türkçe ekleri düzeltir. |
| `risk.py` | Belge gönderim riskini değerlendirir. |
| `taslak.py` | Tarama, kullanıcı kontrolü ve onay akışını yürütür. |
| `veritabani.py` | Yerel SQLite veritabanını yönetir. |
| `kayit.py` | Tarama kayıtlarını CSV'de tutar. |
| `rapor.py` | Kullanım raporunu hazırlar. |
| `sohbet.py` | Belgelerle sohbet akışını yönetir. |
| `yapay_zeka.py` | Claude CLI ve Gemini bağlantılarını yürütür. |
| `test_excel.py` | Excel ve CSV testleri. |
| `test_pdf.py` | PDF testleri. |
| `test_program.py` | Temel program testleri. |
| `test_rapor.py` | Rapor testleri. |
| `test_tablo.py` | Tablo ve belge testleri. |
| `test_uygulama.py` | Masaüstü uygulama testleri. |
| `arayuz/` | HTML, CSS, JavaScript ve yerel arayüz varlıkları. |
| `ornek_belgeler/` | Deneme belgeleri. |
| `araclar/model_indir.sh` | Model indirme betiği. |

Testleri yerel ortamda çalıştırmak için:

```powershell
python -m unittest discover -p "test_*.py"
```

## Gizlilik ve sınırlar

Orijinal belgeler, etiketlerin gerçek karşılıkları ve sohbet kayıtları `yerel/` içindeki yerel veritabanı ve dosyalarda tutulur. Onaylanan belgelerin departmanı, risk puanı ve gizlenen veri sayıları `veri/kayitlar.csv` dosyasına yazılır; bu dosyada özel verinin kendisi yoktur. Yapay zekâ hizmetine gizlenmiş metin, seçilen onaylı belgelerin içeriği ve PDF için gizlenmiş sayfa görüntüleri gönderilir; yanlışlıkla açık bırakılan veya taramada kaçan bilgiler de bu içerikte kalabilir. Claude ve Gemini hizmetlerinin kendi veri işleme koşullarını ayrıca değerlendirin.

Model veya bağımlılık eksikse tarama ve sohbet kullanılamayabilir. Gizleme hatasız değildir; özellikle karmaşık düzen, görüntü, tablo ve eksik tanınan alanlar için indirilen çıktıyı kullanıcı gözden geçirmelidir. Bu proje, hukuki veya güvenlik denetiminin yerini almaz.

GitHub'a yüklemek için **git** veya **GitHub Desktop** kullanın. GitHub web arayüzünde sürükle bırak yoluyla yüklemede `.gitignore` uygulanmaz; `yerel/` klasörü gerçek belgeleri ve adları içerir. Yüklemeden önce gönderilecek dosyaları kontrol edin.

**Lisans notu:** PyMuPDF bağımlılığı AGPL lisanslıdır; dağıtım ve kullanım koşullarını inceleyin. Yerel modellerin lisansları sırasıyla Apache-2.0 ve MIT'dir. Bu depoda uygulama kodu için ayrı bir lisans dosyası bulunmuyor.
