// Settings. Every change is kept at once; there is no save button.
const MIM_HALLERI = { hareketli: "Hareketli", sakin: "Sakin", hareketsiz: "Hareketsiz" };
const istekMetni = i => typeof i === "string" ? i : i.metin || "";

// Claude connection. The sample has no real account: the window only shows the steps.
function claudeBaglan(sonra) {
  const p = pencere({ baslik: "Claude'a bağlanın", govde: `<p>Sorularınız ve belgelerin gizlenmiş hali Claude'a gider. Belgelerin asılları bu bilgisayarda kalır.</p><p class="pencere-not" role="status">Bu örnekte gerçek bir hesaba bağlanılmaz.</p>`,
    dugmeler: [{ yazi: "Şimdi değil" }, { yazi: "Claude'a bağlan", sinif: "ana", is: f => {
      const b = $(".dugme.ana", f);
      b.disabled = true; b.classList.add("bekliyor"); $("[role=status]", f).textContent = "Bağlantı kuruluyor.";
      setTimeout(() => { if (!p.open) return; VERI.ayarlar.bagli = true; p.close(); kaydet(); sonra(); }, 900);
      return false;
    } }] });
}

EKRANLAR.ayarlar = {
  baslik: "Ayarlar",
  ciz(kok) {
    const a = VERI.ayarlar, eksik = VERI.kutuphane.filter(k => !k.tarih).length;
    const bolum = (ikonAdi, baslik, aciklama, ic) => `<section class="ayar"><div class="ayar-bas">${im(ikonAdi)}<div><h2>${baslik}</h2><p>${aciklama}</p></div></div><div class="ayar-ic">${ic}</div></section>`;
    const anahtar = (ad, yazi) => `<button class="anahtar" role="switch" data-anahtar="${ad}" aria-checked="${!!a[ad]}"><i></i>${yazi}</button>`;
    const kaldir = (tur, i, ad) => `<button class="dugme kucuk" data-kaldir="${tur}" data-sira="${i}" aria-label="Kaldır: ${kac(ad)}">Kaldır</button>`;
    kok.innerHTML = `<div class="sayfa-ic ayarlar-ic"><div class="sayfa-bas"><h1>Ayarlar</h1></div>
      ${bolum("kisi", "Hitap", "Ana sayfada bu adla karşılanırsınız. Yalnız bu bilgisayarda durur, yapay zekâya gitmez.", `<label class="alan dar"><span>Size nasıl hitap edelim?</span><input class="girdi" id="adKutu" value="${kac(a.ad)}" placeholder="Örnek: Elif Hanım" autocomplete="off" maxlength="40"></label>`)}
      ${bolum("gizle", "Her zaman gizlenecekler", "Bu kelimeler her belgede gizlenir.", `<form class="kelime-ekle" data-form="kelime"><input class="girdi" name="kelime" aria-label="Gizlenecek kelime" placeholder="Örnek: bir proje adı" autocomplete="off"><button class="dugme ikincil">${im("ekle")}Ekle</button></form>${a.kelimeler.length ? `<ul class="ayar-liste">${a.kelimeler.map((k, i) => `<li><span class="ortulu">${kac(k)}</span>${kaldir("kelimeler", i, k)}</li>`).join("")}</ul>` : "<p>Henüz kelime eklemediniz.</p>"}`)}
      ${bolum("kutuphane", "Kütüphane", "Seçtiğiniz alanlara göre hangi kanunların gerektiğini gösteririz.", `<p>${a.alanlar.length ? a.alanlar.map(kac).join(", ") : "Alan seçilmedi."}${eksik ? ` · ${eksik} kanunun metni yüklenmedi` : ""}</p><div class="sira-dugme"><button class="dugme ikincil" data-is="alan">Alanları değiştir</button><button class="dugme ikincil" data-git="kutuphane">Kütüphaneyi aç</button></div>`)}
      ${bolum("sohbet", "Yapay zekâ", a.bagli ? "Claude'a bağlı" : "Bağlı değil", `${a.bagli ? "" : `<button class="dugme ana" data-is="baglan">Claude'a bağlan</button>`}<label class="alan dar"><span>Yeni sohbetler hangisiyle başlasın?</span><select class="girdi" id="modelSec">${Object.entries(MODELLER).map(([k, ad]) => `<option value="${k}" ${k === a.model ? "selected" : ""}>${ad}</option>`).join("")}</select></label>${a.bagli ? `<div><button class="dugme bag" data-is="kes">Bağlantıyı kes</button></div>` : ""}`)}
      ${bolum("duzenle", "Çalışma tarzı", "Bütün dosyalarda geçerli istekleriniz.", a.istekler.length ? `<ul class="ayar-liste">${a.istekler.map((x, i) => `<li><span>${kac(istekMetni(x))}</span>${kaldir("istekler", i, istekMetni(x))}</li>`).join("")}</ul>` : "<p>Henüz bir istek kaydetmediniz.</p>")}
      ${bolum("hatirlatma", "Bildirimler", "Bildirimde kişi ve dosya adı yazmaz.", anahtar("bildirim", "Uygulama kapalıyken de hatırlat"))}
      <section class="ayar"><div class="ayar-bas"><span class="mim-kucuk">${mimDuran(40)}</span><div><h2>Mim</h2><p>Hareketsizken Mim yerinde durur, şekil değiştirmez.</p></div></div><div class="ayar-ic"><fieldset class="turler"><legend class="gizli-yazi">Mim nasıl davransın?</legend>${Object.entries(MIM_HALLERI).map(([k, ad]) => `<label class="isaret"><input type="radio" name="mim" value="${k}" ${k === a.mim ? "checked" : ""}>${ad}</label>`).join("")}</fieldset></div></section>
      ${bolum("kilit", "Verileriniz", "Belgelerin asılları ve etiketlerin karşılıkları bu bilgisayarda durur.", `<div class="sira-dugme"><button class="dugme ikincil" data-is="klasor">Klasörü aç</button><button class="dugme" data-git="kurulum">Kurulumu yeniden göster</button><button class="dugme" data-is="bastan">Örnek veriyi baştan başlat</button></div>`)}
    </div>`;

    const ic = kok.firstElementChild;
    ic.onclick = e => {
      const d = e.target.closest("[data-anahtar],[data-kaldir],[data-is]")?.dataset;
      if (!d) return;
      if (d.anahtar) { a[d.anahtar] = !a[d.anahtar]; degisti(); $(`[data-anahtar=${d.anahtar}]`)?.focus(); }
      if (d.kaldir) { const geri = geriAlici(); a[d.kaldir].splice(Number(d.sira), 1); degisti(); haber("Kaldırıldı.", geri); }
      if (d.is === "alan") alanPenceresi();
      if (d.is === "baglan") claudeBaglan(() => { degisti(); haber("Claude'a bağlı."); });
      if (d.is === "kes") { const geri = geriAlici(); a.bagli = false; degisti(); haber("Bağlantı kesildi. Belge taramaya devam edebilirsiniz.", geri); }
      if (d.is === "klasor") haber("Bu örnekte açılacak klasör yok, veriler tarayıcıda duruyor.");
      if (d.is === "bastan") pencere({ baslik: "Örnek veri baştan başlasın mı?", govde: "<p>Bu örnekte yaptığınız bütün değişiklikler silinir, geri alınamaz.</p>", dugmeler: [{ yazi: "Vazgeç" }, { yazi: "Baştan başlat", sinif: "sil", is: () => { bastanBaslat(); ekranCiz(); haber("Örnek veri baştan başladı."); } }] });
    };
    ic.onsubmit = e => {
      e.preventDefault();
      const kutu = e.target.kelime, kelime = kutu.value.trim();
      if (!kelime) return kutu.focus();
      if (a.kelimeler.some(k => k.toLocaleLowerCase("tr") === kelime.toLocaleLowerCase("tr"))) return haber("Bu kelime zaten listede.");
      const geri = geriAlici();
      a.kelimeler.push(kelime); degisti();
      $("[name=kelime]").focus();
      haber("Eklendi. Bundan sonra taranan belgelerde gizlenir.", geri);
    };
    $("#adKutu", ic).onchange = e => { a.ad = e.target.value.trim(); kaydet(); haber("Kaydedildi."); };
    $("#modelSec", ic).onchange = e => { a.model = e.target.value; kaydet(); haber("Kaydedildi."); };
    $$("[name=mim]", ic).forEach(r => { r.onchange = () => { a.mim = r.value; mimAyari(); kaydet(); haber("Kaydedildi."); }; });
  }
};
