// Settings. Every change is kept at once; there is no save button.
const MIM_HALLERI = { hareketli: "Hareketli", sakin: "Sakin", hareketsiz: "Hareketsiz" };
const istekMetni = i => typeof i === "string" ? i : i.metin || "";

// ---------- the Claude connection ----------
let CLAUDE_HAL = null;          // what claude_durumu answered; the e-mail stays in memory only
let CLAUDE_BEKLIYOR = false;    // the sign-in window is open
const CLAUDE_BILGI = "Sorularınız ve gizlenmiş metin Claude'a gider, asıllar bu bilgisayarda kalır. Claude, bağlandığınız hesabın e-posta adresini görür.";
const claudeVar = () => !!KOPRU?.claude_durumu;

function claudeDurumHtml() {
  if (!claudeVar()) return "<p>Claude bağlantısı yalnız uygulamada kurulur.</p>";
  if (CLAUDE_BEKLIYOR) return `<p role="status">Bağlantı kuruluyor. Açılan pencerede oturum açın.</p><button class="dugme ikincil" data-is="baglan">Yeniden dene</button>`;
  if (!CLAUDE_HAL) return `<p role="status">Bağlantı denetleniyor.</p>`;
  if (!CLAUDE_HAL.kurulu) return `<p><strong>Claude kurulu değil.</strong> Bu bilgisayara Claude Code kurup yeniden denetleyin. Belge taramaya devam edebilirsiniz.</p><button class="dugme ikincil" data-is="denetle">Yeniden denetle</button>`;
  if (CLAUDE_HAL.bagli) return `<p><strong>Claude'a bağlı</strong>${CLAUDE_HAL.eposta ? " · " + kac(CLAUDE_HAL.eposta) : ""}</p>`;
  return `<p><strong>Bağlı değil.</strong></p><button class="dugme ikincil" data-is="baglan">Claude'a bağlan</button>`;
}
const claudeCiz = () => $$("[data-claude]").forEach(e => { e.innerHTML = e.dataset.claude === "sonra" ? claudeSonraYazisi() : claudeDurumHtml(); });
const claudeSonraYazisi = () => CLAUDE_HAL?.bagli ? "Sürdür" : "Şimdi değil";
async function claudeSor() {
  if (!claudeVar()) return;
  const r = await cagir("claude_durumu");
  if (!r) return;
  CLAUDE_HAL = r;
  if (r.bagli) CLAUDE_BEKLIYOR = false;
  if (VERI.ayarlar.bagli !== !!r.bagli) { VERI.ayarlar.bagli = !!r.bagli; kaydet(); }
  claudeCiz();
}
function claudeBaglan() {
  const uygulamada = !!KOPRU?.claude_baglan;
  pencere({ baslik: "Claude'a bağlanın", govde: `<p>${CLAUDE_BILGI}</p>${uygulamada ? "" : "<p>Claude bağlantısı yalnız uygulamada kurulur.</p>"}`,
    dugmeler: uygulamada ? [{ yazi: "Vazgeç" }, { yazi: "Claude'a bağlan", sinif: "ana", is: () => { claudeGiris(); } }] : [{ yazi: "Kapat", sinif: "ana" }] });
}
async function claudeGiris() {
  CLAUDE_BEKLIYOR = true;
  claudeCiz();
  haber("Bağlantı kuruluyor. Açılan pencerede oturum açın.");
  const r = await cagir("claude_baglan");
  if (!r || r.tamam === false) baglantiOldu(false);
}
function baglantiOldu(bagli) {
  CLAUDE_BEKLIYOR = false;
  haber(bagli ? "Claude'a bağlandı." : "Claude'a bağlanılamadı. Bağlanmadan da belge tarayabilirsiniz.");
  claudeCiz();
  claudeSor();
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
      ${bolum("gizle", "Her zaman gizlenecekler", "Bu kelimeler her belgede gizlenir.", `<form class="kelime-ekle" data-form="kelime"><span class="alan" style="flex:1"><input class="girdi" name="kelime" aria-label="Gizlenecek kelime" placeholder="Örnek: bir proje adı" autocomplete="off"><span class="yardim"></span></span><button class="dugme ikincil" style="align-self:start">${im("ekle")}Ekle</button></form>${a.kelimeler.length ? `<ul class="ayar-liste">${a.kelimeler.map((k, i) => `<li><span class="ortulu">${kac(k)}</span>${kaldir("kelimeler", i, k)}</li>`).join("")}</ul>` : "<p>Henüz kelime eklemediniz.</p>"}`)}
      ${bolum("kutuphane", "Kütüphane", "Seçtiğiniz alanlara göre hangi kanunların gerektiğini gösteririz.", `<p>${a.alanlar.length ? a.alanlar.map(kac).join(", ") : "Alan seçilmedi."}${eksik ? ` · ${eksik} kanunun metni yüklenmedi` : ""}</p><div class="sira-dugme"><button class="dugme ikincil" data-is="alan">Alanları değiştir</button><button class="dugme ikincil" data-git="kutuphane">Kütüphaneyi aç</button></div>`)}
      ${bolum("sohbet", "Yapay zekâ", CLAUDE_BILGI, `<div class="claude-hal" data-claude="hal">${claudeDurumHtml()}</div><label class="alan dar"><span>Yeni sohbetler hangisiyle başlasın?</span><select class="girdi" id="modelSec">${Object.entries(MODELLER).map(([k, ad]) => `<option value="${k}" ${k === a.model ? "selected" : ""}>${ad}</option>`).join("")}</select></label>`)}
      ${bolum("onay", "Yapay zekânın yapabilecekleri", "Neyi size sorsun, neyi kendiliğinden yapsın.", `<ul class="ayar-liste izinler">${Object.entries(IZINLER).map(([k, [ad, not]]) => `<li><span><strong>${ad}</strong><small>${not}</small></span><select class="girdi" data-izin="${k}" aria-label="${ad}"><option value="sor">Her seferinde sor</option><option value="oto" ${izinler()[k] === "oto" ? "selected" : ""}>Kendiliğinden yap</option></select></li>`).join("")}</ul><p>Resme bakma ve kişi birleştirme her zaman sorulur.</p>`)}
      ${KOPRU ? bolum("tara", "Belge tarama", "Belgeler bu bilgisayarda, internete çıkmadan taranır.", taranamaz() ? `<div class="serit hata" role="alert">${im("hata")}<div>${hazirlikYazisi()}</div></div>` : `<p>${HAZIRLIK === "yukleniyor" ? "Tarama hazırlanıyor. İlk açılışta biraz sürebilir." : HAZIRLIK === "hazir" ? "Tarama hazır." : "Tarama durumu henüz bilinmiyor."}</p>`) : ""}
      ${bolum("duzenle", "Çalışma tarzı", "Bütün dosyalarda geçerli istekleriniz.", a.istekler.length ? `<ul class="ayar-liste">${a.istekler.map((x, i) => `<li><span>${kac(istekMetni(x))}</span>${kaldir("istekler", i, istekMetni(x))}</li>`).join("")}</ul>` : "<p>Henüz bir istek kaydetmediniz.</p>")}
      ${bolum("hatirlatma", "Bildirimler", "Bildirimde kişi ve dosya adı yazmaz.", anahtar("bildirim", "Uygulama kapalıyken de hatırlat") + `<p data-hatirlatma-hata role="status" hidden>Bu bilgisayarda bildirim kurulamadı.</p>`)}
      <section class="ayar"><div class="ayar-bas"><span class="mim-kucuk">${mimDuran(40)}</span><div><h2>Mim</h2><p>Hareketsizken Mim yerinde durur, şekil değiştirmez.</p></div></div><div class="ayar-ic"><fieldset class="turler"><legend class="gizli-yazi">Mim nasıl davransın?</legend>${Object.entries(MIM_HALLERI).map(([k, ad]) => `<label class="isaret"><input type="radio" name="mim" value="${k}" ${k === a.mim ? "checked" : ""}>${ad}</label>`).join("")}</fieldset></div></section>
      ${bolum("kilit", "Verileriniz", "Belgelerin asılları ve etiketlerin karşılıkları bu bilgisayarda durur.", `<div class="sira-dugme"><button class="dugme ikincil" data-is="klasor">Klasörü aç</button><button class="dugme" data-git="kurulum">Kurulumu yeniden göster</button>${ornekDugmesi("ikincil")}</div>`)}
    </div>`;

    const ic = kok.firstElementChild;
    ic.onclick = e => {
      const d = e.target.closest("[data-anahtar],[data-kaldir],[data-is]")?.dataset;
      if (!d) return;
      if (d.anahtar) { a[d.anahtar] = !a[d.anahtar]; degisti(); $(`[data-anahtar=${d.anahtar}]`)?.focus(); }
      if (d.kaldir) { const geri = geriAlici(); a[d.kaldir].splice(Number(d.sira), 1); degisti(); haber("Kaldırıldı.", geri); }
      if (d.is === "alan") alanPenceresi();
      if (d.is === "baglan") claudeBaglan();
      if (d.is === "denetle") claudeSor();
      if (d.is === "klasor") klasorAc();
    };
    ic.onsubmit = e => {
      e.preventDefault();
      const kutu = e.target.kelime, kelime = kutu.value.trim();
      if ((kelime.match(/[\p{L}\p{N}]/gu) || []).length < 2) return alanHatasi(kutu, "En az iki harf ya da rakam yazın.");
      if (a.kelimeler.some(k => k.toLocaleLowerCase("tr") === kelime.toLocaleLowerCase("tr"))) return haber("Bu kelime zaten listede.");
      const geri = geriAlici();
      a.kelimeler.push(kelime); degisti();
      $("[name=kelime]").focus();
      haber("Eklendi. Bundan sonra taranan belgelerde gizlenir.", geri);
    };
    $("#adKutu", ic).onchange = e => { a.ad = e.target.value.trim(); kaydet(); haber("Kaydedildi."); };
    $("#modelSec", ic).onchange = e => { a.model = e.target.value; kaydet(); haber("Kaydedildi."); };
    $$("[data-izin]", ic).forEach(x => { x.onchange = () => { izinVer(x.dataset.izin, x.value); kaydet(); haber("Kaydedildi."); }; });
    claudeSor();
    if (KOPRU?.hatirlatma_durumu) cagir("hatirlatma_durumu").then(r => { if (r?.tamam === false) $("[data-hatirlatma-hata]", ic).hidden = false; });
    $$("[name=mim]", ic).forEach(r => { r.onchange = () => { a.mim = r.value; mimAyari(); kaydet(); haber("Kaydedildi."); }; });
  }
};
