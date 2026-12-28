<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="tasarim/sistem/logo/logo-koyu.svg">
  <img src="tasarim/sistem/logo/logo.svg" alt="Saklı" width="300">
</picture>

### Avukatlar için yapay zekâ çalışma alanı

Siz belgenin aslını görürsünüz, yapay zekâ gizlenmiş hâlini.

![Windows](https://img.shields.io/badge/platform-Windows-1c2740)
![Python](https://img.shields.io/badge/Python-3.14-1c2740)
![Arayüz](https://img.shields.io/badge/aray%C3%BCz-d%C3%BCz%20JavaScript-1c2740)
[![Lisans](https://img.shields.io/badge/lisans-AGPL--3.0-1c2740)](LICENSE)

[Özellikler](#özellikler) · [Gizlilik](#gizlilik) · [Kurulum](#kurulum) · [Bilinen eksikler](#bilinen-eksikler) · [English](README.en.md)

<!-- VIDEO -->
<a href="medya/sakli-tanitim.mp4"><img src="medya/video-kapak.webp" alt="Saklı tanıtım videosu, 50 saniye" width="820"></a>
<!-- /VIDEO -->

<sub>Tanıtım videosu, 50 saniye, sesli. Videodaki ekranlar uygulamanın sadeleştirilmiş çizimidir.</sub>

</div>

## Neden Saklı?

Bir dava belgesini yapay zekâya yüklediğinizde içindeki ad, adres, TC kimlik numarası ve IBAN da gider. Saklı bu bilgileri önce **kendi bilgisayarınızda** bulur ve `[İSİM_1]` gibi etiketlerle değiştirir. Yapay zekâ etiketli metni okur; cevap ekranınıza gerçek adlarla gelir.

Her dava ayrı bir **dosyadır**: kendi tahtası, belgeleri ve sohbeti vardır. Bir dosyanın yapay zekâsı öteki dosyaları görmez.

```mermaid
flowchart LR
  subgraph PC["Bilgisayarınız"]
    A["Belge<br>PDF, Word, Excel, CSV, TXT"] --> B["Yerel modeller ve kurallar<br>özel bilgileri bulur"]
    B --> C["Siz kontrol eder,<br>onaylarsınız"]
    C --> D["Son denetim"]
    F["Etiketler gerçek<br>adlara çevrilir"] --> G["Cevap"]
  end
  D -- "gizlenmiş metin" --> E["Claude"]
  E -- "etiketli cevap" --> F
```

## Özellikler

### Özel bilgileri bilgisayarınızda gizler

Kişi, kurum, yer, adres, TC kimlik no, IBAN, telefon, e-posta, plaka ve dosya numarası bulunur. Kaçanı fareyle seçip ekler, gereksiz gizleneni açarsınız. Onaylamadığınız belge yapay zekâya açılmaz.

<img src="medya/video-gizleme.webp" alt="Belgedeki özel bilgilerin etiketle değiştirilmesi" width="820">

"Yapay zekâya giden" düğmesi, Claude'un tam olarak ne gördüğünü gösterir:

<img src="medya/gizlenmis-belge.webp" alt="Belgenin yapay zekâya giden, etiketli hâli" width="820">

### Belgeleri okur, tahtayı kurar

Uygulamanın karakteri **Mim** belgeleri okur; kişi, olay, delil ve soru notlarını, aralarındaki bağları ve çelişkileri önerir. Söylediğinin belgedeki yerini de gösterir.

<img src="medya/video-tahta.webp" alt="Mim'in not çıkarması, bağ kurması ve çelişki bulması" width="820">

<img src="medya/tahta.webp" alt="Bir dosyanın tahtası ve yanındaki sohbet" width="820">

### Süreleri ve işleri takip eder

Belgede geçen son tarihi bulur, hatırlatma önerir. Süreler, hatırlatmalar ve dosyalar ana sayfada bir arada durur.

<img src="medya/video-sure.webp" alt="Belgede sürenin bulunması ve hatırlatma kurulması" width="820">

<img src="medya/ana-sayfa.webp" alt="Ana sayfa: hatırlatmalar, takvim, yaklaşan süreler ve dosyalar" width="820">

### Ve dahası

- **Taslak:** Dilekçe taslağı yazar ya da belgenin düzenlenmiş kopyasını hazırlar; Word olarak iner.
- **Belge değişikliği:** Önerilen değişiklik belgede − ve + olarak görünür. Onaylar, düzeltir ya da vazgeçersiniz; asıl dosya değişmez.
- **Toplu ekleme:** Birden çok belge tek listede taranır ve onaylanır.
- **Kütüphane:** Eklediğiniz kanun metinleri bütün dosyalarda kaynak olur.
- **Web araması:** Aranacak söz önce size gösterilir.
- **Dışa aktarma:** Sohbet `.csv` olarak iner.

Yapay zekâ kayıtlarınıza doğrudan yazmaz, iş ister. Not, tahta, hatırlatma, belge değişikliği ve web araması başlangıçta size sorulur; istediğiniz türü otomatiğe alabilirsiniz. Kendi taslaklarını ve o dosyada öğrendiklerini sormadan kaydeder; ikisi de geri alınır.

> Ekran görüntüleri uygulamanın içindeki örnek kayıtlarla alındı. Kişiler, belgeler ve görünen cevap uydurmadır.

## Gizlilik

| Bilgisayarınızda kalır | Claude'a gider |
|---|---|
| Belgenin aslı, adı ve konumu | Onayladığınız belgenin gizlenmiş metni |
| Etiketlerin gerçek karşılıkları | Gizlenmiş mesajınız ve notlarınız |
| Gizlemeyi yapan modeller (internetsiz çalışır) | Tek tek izin verdiğiniz resimler, **gizlenmeden** |

- Metin gitmeden önce son bir denetim, bilinen adları ve numaraları yeniden arar. Açık kalan varsa gönderim durur.
- Claude yalnız okuma araçlarıyla ve o dosyanın gizlenmiş metinlerinin durduğu klasörde çalışır.
- Web aramasında gerçek adla aramayı yalnız siz seçebilirsiniz.
- Sağlık bilgisi ve doğum tarihi dışındaki tarihler gizlenmez.
- Claude hesabınızın e-posta adresi Claude'a görünür.

**Gizleme eksiksiz değildir; son kontrol sizdedir.** Uydurma avukat belgeleriyle yapılan ölçümde, sağlık bilgisi hariç 341 özel bilginin 331'i (%97,1) tam gizlendi, 3 yer gereksiz gizlendi. Son düzeltmeler bu belgelerdeki hatalar görüldükten sonra yapıldığı için sonuç biraz iyimserdir. Yöntem karşılaştırması ve öğrenilenler: [sansurleme/NOTLAR.md](sansurleme/NOTLAR.md).

## Kurulum

Hazır kurulum dosyası henüz yok; uygulama kaynaktan çalışır.

**Gerekenler:** Windows, Python (3.14.2 ile denendi), [Git for Windows](https://git-scm.com/download/win), sohbet için kurulu ve giriş yapılmış [Claude Code](https://code.claude.com/docs). Gizleme açıkken yaklaşık 2,5 GB bellek kullanılır.

Komutlar **Git Bash** içindir:

```bash
git clone https://github.com/gunhanmehmetakif/sakli.git
cd sakli
pip install -r uygulama/requirements.txt

# Gizleme modelleri, yaklaşık 1 GB, bir kez
bash sansurleme/araclar/model_indir.sh sansurleme/modeller \
  "btniq/kvkk-ner-bert-turkish||btniq-kvkk" \
  "ytu-ce-cosmos/modernbert-tr-pii-ner||ytu-modernbert"

python uygulama/ana.py
```

İlk açılışta **Örnekle dene** ile uydurma kayıtlarla gezebilirsiniz. Gerçek taramayı denemek için [`sansurleme/ornek_belgeler/dava_dosyasi`](sansurleme/ornek_belgeler/dava_dosyasi) içindeki beş uydurma belge hazırdır.

<details>
<summary><b>Kurulum dosyası (.exe) üretmek</b></summary>

[Inno Setup 6](https://jrsoftware.org/isinfo.php) ve `pip install pyinstaller` gerekir. Çıktı yaklaşık 1,2 GB'tır ve `uygulama/kurulum/cikti/` klasörüne yazılır.

```bash
python uygulama/kurulum/paketle.py
```
</details>

## Yalnız gizleme paketini kullanmak

`sansurleme/` uygulamadan bağımsız bir Python paketidir:

```python
from sansurleme.belge import belge_ac, belgeyi_tara, belge_kapat
from sansurleme.maskeleme import maskele, geri_koy
from sansurleme.yapay_model import modelleri_yukle

modeller = modelleri_yukle()
acik = belge_ac("sansurleme/ornek_belgeler/03_kira_sozlesmesi.txt")
bulunan, uyarilar = belgeyi_tara(acik, modeller)
gizli, sozluk = maskele(acik["metin"], bulunan)   # etiketli metin ve etiket sözlüğü
print(geri_koy("[İSİM_1] aranacak", sozluk))      # etiketi gerçek ada çevirir
belge_kapat(acik)
```

## Proje yapısı

| Klasör | İçinde ne var |
|---|---|
| [`uygulama/`](uygulama) | Masaüstü uygulaması: pencere (`ana.py`), kayıt, belgeler, sohbet, ekranlar, kurulum |
| [`sansurleme/`](sansurleme) | Gizleme paketi: belge okuma, kurallar, yerel modeller, etiketleme |
| [`tasarim/`](tasarim) | Tasarım sistemi: renkler, ikonlar, Mim ve tıklanabilir ekranlar (`sistem/ui-kit.html`) |
| [`medya/`](medya) | Bu sayfadaki video ve görseller |

Pencere [pywebview](https://pywebview.flowrl.com) ile açılır. Ekranlar kütüphanesiz HTML, CSS ve JavaScript'tir; kayıtlar JSON ve CSV olarak bilgisayarda durur.

## Testler

```bash
python -m unittest discover -s sansurleme/testler -t .
python -m unittest discover -s uygulama/testler -t .
node uygulama/testler/ekran_testi.mjs
node tasarim/testler/ekran_testi.mjs
```

Ekran testleri Chrome ve Node.js ister, gerçek tıklama ve tuşlarla çalışır. 28 Aralık 2026'da 278 Python testinin 276'sı ve 1319 ekran kontrolünün tamamı geçti; gerçek Word ve Excel isteyen 2 test atlandı.

## Bilinen eksikler

- Taranmış (resim) PDF ve UDF okunmaz. Word ve Excel içindeki resimlerin yazısı gizlenmez.
- PDF'ten hazırlanan düzenlenmiş kopya Word'e sade iner; tablo ve sayfa düzeni gelmez.
- Uygulama kapalıyken gelen Windows bildirimi, kurulmuş programda henüz denenmedi.
- Resmî tatil listesi 2028 sonuna kadardır.
- Saklı hukuki danışmanlık vermez; süreleri ve yapay zekânın cevaplarını kaynağından kontrol edin.

## Lisans

Kod [GNU AGPL v3](LICENSE) ile lisanslıdır. PDF işlemleri için kullanılan [PyMuPDF](https://pymupdf.readthedocs.io) de AGPL lisanslıdır.

Gizleme modelleri depoda yoktur, kendi lisanslarıyla indirilir: [btniq/kvkk-ner-bert-turkish](https://huggingface.co/btniq/kvkk-ner-bert-turkish) (MIT) ve [ytu-ce-cosmos/modernbert-tr-pii-ner](https://huggingface.co/ytu-ce-cosmos/modernbert-tr-pii-ner) (Apache-2.0). Videodaki müzik Mixkit'ten "Ramp It Up"tır; AGPL kapsamında değildir.

<sub>YBS-2301 Algoritma ve Programlama I dersinin final projesi olarak geliştirildi. Anthropic ile bağlantılı değildir.</sub>
