# Saklı

Avukatlar için yapay zekâ çalışma alanı. Her dosyanın kendi tahtası, belgeleri ve sohbeti vardır. Belgedeki kişi, kurum, adres, TC, IBAN ve telefon gibi bilgiler bu bilgisayarda etiketle değiştirilir; yapay zekâ yalnız gizlenmiş metni okur.

YBS-2301 final projesi. Windows için, Python ve düz JavaScript ile yazıldı.

| Klasör | İçinde ne var |
|---|---|
| `uygulama/` | Windows uygulaması: pencere (`ana.py`), kayıt, belgeler, sohbet, ekranlar, kurulum |
| `sansurleme/` | Gizleme paketi: PDF, Word, Excel, CSV ve TXT okur ([notlar](sansurleme/NOTLAR.md)) |
| `tasarim/` | Tasarım sistemi ve tıklanabilir ekranlar (`node tasarim/sunucu.mjs`) |
| `taslaklar/` | İlk taslak |

## Çalıştırma

```
pip install -r sansurleme/requirements.txt pywebview
bash sansurleme/araclar/model_indir.sh sansurleme/modeller "btniq/kvkk-ner-bert-turkish||btniq-kvkk" "ytu-ce-cosmos/modernbert-tr-pii-ner||ytu-modernbert"
python uygulama/ana.py
```

Modeller (yaklaşık 1 GB) depoya girmez. Sohbet için bilgisayarda Claude Code kurulu ve giriş yapılmış olmalıdır.

## Testler

```
python -m unittest discover -s sansurleme/testler -t .
python -m unittest discover -s uygulama/testler -t .
node uygulama/testler/ekran_testi.mjs
```

## Bilinmesi gerekenler

- Gizleme eksiksiz değildir, son kontrol kullanıcıdadır.
- Avukatın tek tek izin verdiği resimler yapay zekâya gizlenmeden gider.
- Depodaki bütün belgeler ve kişiler uydurmadır.
