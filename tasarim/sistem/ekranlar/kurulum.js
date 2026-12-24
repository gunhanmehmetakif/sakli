// First run: five short steps, the last one opens a document. The step is in the address, so the browser's back works too.
const KURULUM_ADIMI = 5;

EKRANLAR.kurulum = {
  baslik: "İlk kurulum",
  ciz(kok, secenek) {
    const adim = Math.min(KURULUM_ADIMI, Math.max(1, Number(secenek.adim) || 1)), a = VERI.ayarlar;
    const git_ = n => git("kurulum", { adim: String(n) });
    const bitir = sonra => { a.kuruldu = true; kaydet(); sonra(); };
    const kanunlar = VERI.kutuphane.filter(k => a.alanlar.includes(k.alan));
    const adimlar = {
      1: ["Saklı'ya hoş geldiniz", `<ol class="uc-adim"><li>${im("belge", 34)}<strong>Belgenizi verin</strong></li><li>${im("ort", 34)}<strong>Önemli yerleri gizleyelim</strong></li><li>${im("sohbet", 34)}<strong>Yapay zekâyla konuşun</strong></li></ol><p>Göndermeden önce son kontrol sizde.</p>${alan("Size nasıl hitap edelim?", `<input class="girdi" name="ad" value="${kac(a.ad)}" placeholder="Örnek: Elif Hanım" autocomplete="off" maxlength="40">`, "İsterseniz boş bırakın. Yalnız bu bilgisayarda durur.")}`,
        `<button class="dugme ana" data-is="2">Başla</button>`],
      2: ["Hangi alanlarda çalışıyorsunuz?", `<p>Kütüphaneyi buna göre hazırlarız. Sonra değiştirebilirsiniz.</p>${alanKutulari(a.alanlar)}`,
        `<button class="dugme" data-is="4">Şimdi değil</button><button class="dugme ana" data-is="alan">Sürdür</button>`],
      3: ["Bu kanunlar gerekiyor", `<p>Metinleri şimdi ya da sonra ekleyebilirsiniz.</p><ul class="kurulum-kanun">${kanunlar.map(k => `<li>${im("kutuphane")}<span>${kac(k.ad)}</span>${k.tarih ? `<small class="eklendi">${im("tamam", 16)}Eklendi</small>` : `<button class="dugme ikincil kucuk" data-kanun="${k.id}" aria-label="${kac(k.ad)}: metin ekle">Metin ekle</button>`}</li>`).join("")}</ul>`,
        `<button class="dugme ana" data-is="4">Sürdür</button>`],
      4: ["Claude'a bağlanın", `<p>Sorularınız ve belgelerin gizlenmiş hali Claude'a gider. Belgelerin asılları bu bilgisayarda kalır.</p>${a.bagli ? `<div class="serit tamam">${im("onay")}<div>Claude'a bağlı.</div></div>` : ""}`,
        a.bagli ? `<button class="dugme ana" data-is="5">Sürdür</button>` : `<button class="dugme" data-is="5">Şimdi değil</button><button class="dugme ana" data-is="baglan">Claude'a bağlan</button>`],
      5: ["Hazır", `<div class="mim-tanis">${mimDuran(150)}<p>Ben Mim. Bana yazın, ben götüreyim.</p></div><p>İsterseniz uydurma bir belgeyle deneyin. İçindeki kişiler gerçek değildir.</p>`,
        `<button class="dugme" data-is="kendi">Kendi belgemi seç</button><button class="dugme ana" data-is="ornek">Örnek belgeyle dene</button>`]
    };
    const [baslik, govde, dugmeler] = adimlar[adim];
    kok.innerHTML = `<div class="kurulum"><div class="kurulum-logo" id="kurulumLogo" role="img" aria-label="Saklı"><img src="../logo/logo.svg" alt=""></div><section class="kurulum-kart" aria-label="Kurulum, ${adim}. adım">
      <div class="adim-cizgi" role="img" aria-label="${KURULUM_ADIMI} adımın ${adim}. adımı">${Array.from({ length: KURULUM_ADIMI }, (_, i) => `<i class="${i < adim ? "gecildi" : ""}"></i>`).join("")}</div>
      <h1 tabindex="-1">${baslik}</h1>${govde}
      <div class="dugmeler">${adim > 1 ? `<button class="dugme geri-don" data-is="${adim === 4 && !a.alanlar.length ? 2 : adim - 1}">Geri</button>` : ""}${dugmeler}</div></section></div>`;
    if (mimVar() && Mim.logo) Mim.logo($("#kurulumLogo"), { boy: 39 });       // here Mim lives in the big logo
    $("h1", kok).focus({ preventScroll: true });
    const adKutusu = $("[name=ad]", kok);
    if (adKutusu) adKutusu.onkeydown = e => { if (e.key === "Enter") $("[data-is='2']", kok).click(); };

    kok.firstElementChild.onclick = e => {
      const d = e.target.closest("[data-is],[data-kanun]")?.dataset;
      if (!d) return;
      if (d.kanun) kanunEklePenceresi(d.kanun);
      else if (d.is === "alan") { alanlariKaydet(secilenAlanlar(kok)); kaydet(); git_(a.alanlar.length ? 3 : 4); }
      else if (d.is === "baglan") claudeBaglan(() => git_(5));
      else if (d.is === "ornek") bitir(() => belgeAl());
      else if (d.is === "kendi") bitir(() => {
        if (acikDosyalar().length) { git("giris"); setTimeout(() => belgeSec()); }
        else yeniDosyaPenceresi(dosya => { git("dosya", { id: dosya.id }); setTimeout(() => belgeSec(dosya.id)); });   // the first document needs a file
      });
      else { if (adim === 1) { a.ad = $("[name=ad]", kok).value.trim(); kaydet(); } git_(Number(d.is)); }
    };
  }
};
