# Ekip görev metni

## Ürün
Avukatlar için Windows masaüstü uygulaması (çalışma adı "Saklı"). Her dava/iş bir **Dosya**dır; dosyanın kendi not tahtası (pano), belgeleri, hatırlatmaları ve yalnız o dosyayı bilen yapay zekâ sohbeti vardır. Belgeler yapay zekâya gitmeden önce özel veriler bu bilgisayarda etiketlenip gizlenir (`[İSİM_1]`); avukat hep gerçek adı görür, cevapta etiket kart gibi dönüp gerçek ada çevrilir.
Mevcut ekran: `gorseller/mevcut-ana-sayfa.png`, `gorseller/mevcut-dosya.png` (mutlaka bak). Kod: `../taslaklar/stil.css`. Kararlar: `../docs/PRD.md`.

## Kullanıcının istedikleri (kendi sözlerinin özeti)
1. **Marka ve tasarım sistemi:** Mevcut tema genel olarak iyi, ama daha profesyonel olmalı. İkonlar, logo ve bütün görsel dil netleşsin.
2. **Uygulamanın adı:** "Saklı" şart değil, tartışılsın.
3. **Karakter/maskot:** Uygulamanın kendi karakteri ve adı olsun. Claude'unkine benzer sadelikte ya da tamamen farklı olabilir.
4. **Karakter ve animasyon nerede, nasıl:** Uygulamanın mantığına uygun olarak hangi anlarda, nerede, ne kadar görünsün? Komik ama kendine yakın hissettiren anlar olabilir. Nerede OLMAMALI, o da tartışılsın.
5. **Kullanım tarafı:** Dosyanın içi iyi, ama genel olarak uygulama ne sunmalı? Ana sayfada neler olsun (anlamlı hatırlatmalar, yapılacaklar listesi vb.)? Hangi sayfalar ve genel özellikler olsun? Masaüstüne konan bir widget veya küçük yardımcı pencere olabilir mi, ne gösterir?

## Sınırlar
- Pano teması olgunlaştırılır, baştan yapılmaz (en çok bir bilerek aykırı yön olabilir).
- PRD'deki bir karara aykırı fikir serbest, ama `risk` alanında "PRD kararını değiştirir: ..." yazılır.
- Gizlilik ürünün özü: ekranı müvekkil görebilir, widget ve bildirimde ad görünmesi risktir. "Yüzde yüz gizler" denmez.
- Yalnız uydurma örnek. Gerçek kişi, firma, dava yok. Başka markanın karakteri veya logosu taklit edilmez.
- Klişeden kaçın: terazi, tokmak, sütun, mor geçişli yapay zekâ parıltısı.
- Metinler sade, kısa ve doğru Türkçe. Kullanıcı tasarımcı değil: jargon yok, somut örnek var.
- Yalnız sana verilen dosyaları yaz. `../taslaklar`, `../sansurleme`, `../docs`, `index.html` ve başkasının dosyası değiştirilmez. Commit yok.

## Teslim biçimi
`tasarim/ekip/<uye>-<tur>.js`, UTF-8, tek çağrı:
```js
EKIP({
  uye: "marka", tur: 1,
  mesajlar: [ { kime: "herkes", metin: "Sohbete yazar gibi, 1-4 cümle." } ],
  fikirler: [ {
    id: "marka-ad-1",            // <uye>-<konu>-<no>, benzersiz
    konu: "ad",                  // ad | karakter | yon | logo | ikon | sayfa | ozellik | widget | animasyon
    ad: "Kısa başlık", ozet: "Tek cümle.",
    detay: "Nasıl çalışır, somut örnek. En çok 120 kelime.",
    neden: "Neden iyi.", risk: "Zayıf yanı.",
    svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 200">...</svg>`,  // isteğe bağlı, ama görsel fikirde şart
    gorsel: "gorseller/x.png",   // isteğe bağlı
    ornek: "ornekler/x.html"     // isteğe bağlı, tek dosyalık ekran örneği
  } ],
  oylar: [ { fikir: "marka-ad-1", puan: 4, gerekce: "Tek cümle." } ]  // yalnız oylama turunda, 1-5
})
```
- `kime`: "herkes" ya da üye kimliği: `gpt`, `marka`, `karakter`, `arayuz`, `avukat`. İtiraz ve cevaplarda ilgili fikrin id'si için `fikir: "id"` eklenir.
- SVG resim olarak gösterilir: `xmlns` şart, betik ve dış dosya yok, CSS/SMIL animasyon çalışır. Animasyon fikrini hareketli SVG ile göster.
- Bitince `node kontrol.mjs ekip/<dosya>.js` (tasarim klasöründe) hatasız geçmeli. SVG'lerini mümkünse resme çevirip gözünle de kontrol et; geçici dosyaları sistemin geçici klasörüne koy.

## GPT'nin rolü (kullanıcı kararı, 24 Aralık 2026)
- Ekip üyesi GPT yalnız **fikir alışverişi** yapar: yorum, itiraz, öneri. Resim, SVG veya ekran üretmez.
- Resim veya ikon gerekince **öteki üyeler** GPT'yi çizim aracı olarak kullanır; ne çizileceğine onlar karar verir, sonucu onlar kontrol eder ve kendi fikirlerine bağlar.
- Kullanımı: tek resimlik görevi geçici klasöre yaz (konu, oran, renk kodları, üslup, dosya adı, "yazısız"), sonra:
  `node ~/.claude/skills/chatgpt/scripts/calistir.js --agent gorselci --cd <boş geçici klasör> --gorev <gorev.md> --cikti <rapor.md>`
  Asıl Mim çizimi gerekiyorsa `gorseller/mim-asil.png` dosyasını o klasöre kopyala. Beğendiğin sonucu `gorseller/<uye>-<ad>.png` olarak al.
- Görev OpenAI'ye gider: gerçek kişi, firma veya belge verisi yazılmaz. Gerekmedikçe çizdirme; koda girecek ikon ve Mim'in şekilleri SVG olarak elle çizilir.
