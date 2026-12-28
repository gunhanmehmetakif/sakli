// Library: law texts that every file can read. The lawyer adds the texts; the application does not download them.
const ALAN_KANUNLARI = {
  "İş hukuku": [["is", "4857 İş Kanunu"], ["ismahkeme", "7036 İş Mahkemeleri Kanunu"]],
  "Borçlar hukuku": [["tbk", "6098 Türk Borçlar Kanunu"]],
  "Aile hukuku": [["tmk", "4721 Türk Medeni Kanunu"]],
  "Ticaret hukuku": [["ttk", "6102 Türk Ticaret Kanunu"]],
  "İcra ve iflas": [["iik", "2004 İcra ve İflas Kanunu"]],
  "Ceza hukuku": [["tck", "5237 Türk Ceza Kanunu"], ["cmk", "5271 Ceza Muhakemesi Kanunu"]],
  "Gayrimenkul": [["kmk", "634 Kat Mülkiyeti Kanunu"]],
  "Tüketici hukuku": [["tkhk", "6502 Tüketicinin Korunması Hakkında Kanun"]],
  "İdare hukuku": [["iyuk", "2577 İdari Yargılama Usulü Kanunu"]],
  "Usul": [["hmk", "6100 Hukuk Muhakemeleri Kanunu"], ["tebligat", "7201 Tebligat Kanunu"]]
};

// Saves the chosen fields and lists their laws. A law whose text was added is never dropped.
function alanlariKaydet(alanlar) {
  VERI.ayarlar.alanlar = alanlar;
  VERI.kutuphane = VERI.kutuphane.filter(k => k.tarih || alanlar.includes(k.alan));
  for (const a of alanlar) for (const [id, ad] of ALAN_KANUNLARI[a] || []) {
    if (!VERI.kutuphane.some(k => k.id === id)) VERI.kutuphane.push({ id, ad, alan: a, tarih: null, metin: [] });
  }
}
const alanKutulari = secili => `<div class="alan-secimi">${Object.keys(ALAN_KANUNLARI).map(a => `<label class="isaret"><input type="checkbox" value="${a}" ${secili.includes(a) ? "checked" : ""}>${a}</label>`).join("")}</div>`;
const secilenAlanlar = kok => $$(".alan-secimi input:checked", kok).map(i => i.value);

const kisaTarih = t => t.slice(0, 10).split("-").reverse().join(".");
function kacAyOnce(t) { const d = gunYap(t); return (BUGUN.getFullYear() - d.getFullYear()) * 12 + BUGUN.getMonth() - d.getMonth() - (BUGUN.getDate() < d.getDate() ? 1 : 0); }

const KANUN_UYARISI = "Bu metin yapay zekâya gider. Yalnız resmî kanun metnini ekleyin.";
// the same codes as for a document (belge_al)
const KANUN_HATALARI = { bulunamadi: "Dosya okunamadı.", bozuk: "Dosya açılamadı. Bozuk veya şifreli olabilir.", yazi_yok: "Dosyada okunabilir yazı yok. Taranmış resim olabilir.",
  bos: "Dosya boş.", buyuk: "Dosya çok büyük.", tur: "Yalnız TXT, PDF ve Word dosyaları alınır.", eski_bicim: "Bu eski biçim açılmıyor. Word'de .docx olarak kaydedin." };
// in the app Python reads TXT, PDF and Word; a plain browser reads TXT only
async function dosyadanAl(f) {
  const r = await cagir("kutuphane_sec");
  if (r?.vazgecildi) return;
  if (!r?.tamam) return alanHatasi(f.metin, KANUN_HATALARI[r?.hata] || "Dosya alınamadı. Yeniden deneyin.");
  f.metin.value = r.satirlar.join("\n");
  if (f.ad && !f.ad.value.trim()) f.ad.value = r.ad;
}
function kanunEklePenceresi(id = "", sonra = degisti) {
  const k = VERI.kutuphane.find(x => x.id === id);
  pencere({
    baslik: k ? `${k.ad}: metni ekle` : "Metin ekle", genis: true,
    govde: `<p class="pencere-not">${KANUN_UYARISI}</p>` + (k ? "" : alan("Kanunun adı", `<input class="girdi" name="ad" maxlength="120" autocomplete="off" placeholder="Örnek: 5510 Sosyal Sigortalar Kanunu">`)) +
      alan("Metin", `<textarea class="girdi" name="metin" rows="9" placeholder="Resmî metni buraya yapıştırın"></textarea>`) +
      `<div class="sira-dugme"><button type="button" class="dugme ikincil kucuk" data-dosyadan>${im("yukle", 16)}${KOPRU?.kutuphane_sec ? "Dosyadan al (TXT, PDF, Word)" : "TXT dosyasından al"}</button><input type="file" accept=".txt,text/plain" hidden></div>`,
    acilinca: f => {
      const secici = $("input[type=file]", f);
      $("[data-dosyadan]", f).onclick = () => KOPRU?.kutuphane_sec ? dosyadanAl(f) : secici.click();
      secici.onchange = async () => { if (secici.files[0]) f.metin.value = await secici.files[0].text(); };
    },
    dugmeler: [{ yazi: "Vazgeç" }, { yazi: "Ekle", sinif: "ana", is: f => {
      if (f.ad && !f.ad.value.trim()) return alanHatasi(f.ad, "Kanunun adını yazın.");
      const satirlar = f.metin.value.split(/\n+/).map(s => s.trim()).filter(Boolean);
      if (!satirlar.length) return alanHatasi(f.metin, "Metni yapıştırın ya da dosyadan alın.");
      const kayit = k || { id: yeniId(), ad: f.ad.value.trim(), alan: "Eklediğiniz metinler" };
      kayit.metin = satirlar; kayit.tarih = gunKodu(BUGUN);
      if (!k) VERI.kutuphane.push(kayit);
      sonra();
      haber(`${kayit.ad} eklendi. Bütün dosyalar kullanabilir.`);
    } }]
  });
}
function kanunKaldir(k) {
  pencere({ baslik: `${k.ad} kütüphaneden kaldırılsın mı?`, govde: "<p>Bütün dosyalar bu metni okuyamaz olur.</p>",
    dugmeler: [{ yazi: "Vazgeç" }, { yazi: "Kaldır", sinif: "sil", is: () => {
      const geri = geriAlici();
      if (k.alan in ALAN_KANUNLARI) { k.tarih = null; k.metin = []; } else VERI.kutuphane = VERI.kutuphane.filter(x => x !== k);
      git("kutuphane"); kaydet(); ekranCiz();
      haber(`${k.ad} kaldırıldı.`, geri);
    } }] });
}

// a law source under an answer (sohbet.js)
document.addEventListener("click", e => {
  const b = e.target.closest("[data-kanun-kaynak]");
  if (b) git("kutuphane", { kanun: b.dataset.kanunKaynak, satir: b.dataset.satir });
});

EKRANLAR.kutuphane = {
  baslik: "Kütüphane",
  ciz(kok, secenek) {
    const liste = VERI.kutuphane, acik = liste.find(k => k.id === secenek.kanun) || liste.find(k => k.tarih);
    const satir = k => `<li>${k.tarih
      ? `<button class="kanun" data-kanun="${k.id}" ${k === acik ? 'aria-current="true"' : ""}>${im("kutuphane")}<span><strong>${kac(k.ad)}</strong><small>Yüklediğiniz tarih: ${kisaTarih(k.tarih)}</small></span></button>`
      : `<div class="kanun eksik">${im("kutuphane")}<span><strong>${kac(k.ad)}</strong><small>Yüklenmedi.</small></span><button class="dugme bag kucuk" data-metin="${k.id}" aria-label="${kac(k.ad)}: metni ekle">Metni ekle</button></div>`}</li>`;
    const alanlar = [...new Set(liste.map(k => k.alan))];
    kok.innerHTML = `<div class="sayfa-ic">
      <button class="dugme geri-bag" data-git="ayarlar">${im("geri", 16)}Ayarlar</button>
      <div class="sayfa-bas"><div><h1>Kütüphane</h1><p>Bütün dosyalar buradan okur. Yapay zekâ buradaki metinleri değiştiremez.</p></div>
        <div class="sira-dugme">${liste.length ? `<button class="dugme" data-is="alan">Alanları değiştir</button>` : ""}<button class="dugme ${liste.length ? "ana" : "ikincil"}" data-is="ekle">${im("ekle")}Metin ekle</button></div></div>
      ${liste.length ? `<div class="kutuphane"><nav class="kanunlar" aria-label="Kanunlar">${alanlar.map(a => `<h2>${kac(a)}</h2><ul>${liste.filter(k => k.alan === a).map(satir).join("")}</ul>`).join("")}</nav><article class="kanun-metni" id="kanunMetni"></article></div>`
        : `<div class="bos">${mimDuran()}<p>Önce çalıştığınız alanı seçin.</p><button class="dugme ana" data-is="alan">Alan seç</button></div>`}</div>`;

    const metinYeri = $("#kanunMetni");
    if (metinYeri) {
      if (!acik?.tarih) metinYeri.innerHTML = `<p class="pencere-not">${acik ? kac(acik.ad) + " metni yüklenmedi." : "Henüz yüklenen metin yok."}</p>`;
      else if (!acik.metin.length) metinYeri.innerHTML = `<div class="kanun-bas"><h2>${kac(acik.ad)}</h2><button class="dugme kucuk" data-metin="${acik.id}">Metni yenile</button><button class="dugme sil kucuk" data-kaldir="${acik.id}">Kaldır</button></div>
        <div class="serit uyari">${im("uyari")}<div>Bu metin okunamadı. Saklı'yı kapatıp yeniden açın; sürerse metni yeniden ekleyin.</div></div>`;
      else {
        const ay = kacAyOnce(acik.tarih), madde = acik.metin.map(m => m.match(/^Madde (\d+)/i)?.[1]).find(Boolean); // the example must exist in this text
        metinYeri.innerHTML = `<div class="kanun-bas"><h2>${kac(acik.ad)}</h2><button class="dugme kucuk" data-metin="${acik.id}">Metni yenile</button><button class="dugme sil kucuk" data-kaldir="${acik.id}">Kaldır</button></div>
          ${ay >= 6 ? `<div class="serit uyari">${im("uyari")}<div>Bu metni ${ay} ay önce yüklediniz. Kanun değişmiş olabilir.</div></div>` : ""}
          <label class="ara-alani">${im("ara")}<input class="girdi" type="search" placeholder="Bu metinde ara${madde ? `: ${madde} ya da bir söz` : ""}" aria-label="Bu metinde ara"></label><div class="kagit"></div>`;
        const kutu = $("input", metinYeri), kagit = $(".kagit", metinYeri);
        const goster = () => {
          const a = kutu.value.trim().toLocaleLowerCase("tr"), bulunan = acik.metin.filter(m => m.toLocaleLowerCase("tr").includes(a));
          kagit.innerHTML = bulunan.map(m => `<p>${kac(m).replace(/^(Madde \d+[^ ]*)/i, "<strong>$1</strong>")}</p>`).join("") || `<p>“${kac(kutu.value)}” bu metinde yok.</p>`;
        };
        kutu.oninput = goster; goster();
        // the line a source points at, as in a document; after the screen has set its own scroll
        const hedef = acik.id === secenek.kanun && kagit.children[secenek.satir - 1];
        if (hedef) {
          hedef.classList.add("kaynak-satiri");
          requestAnimationFrame(() => hedef.scrollIntoView({ block: "center" }));
          setTimeout(() => hedef.classList.remove("kaynak-satiri"), 4000);
        }
      }
    }
    kok.firstElementChild.onclick = e => {
      const d = e.target.closest("[data-kanun],[data-metin],[data-kaldir],[data-is]")?.dataset;
      if (!d) return;
      if (d.kanun) git("kutuphane", { kanun: d.kanun });
      if (d.metin) kanunEklePenceresi(d.metin, () => { kaydet(); git("kutuphane", { kanun: d.metin }); });
      if (d.kaldir) kanunKaldir(liste.find(k => k.id === d.kaldir));
      if (d.is === "ekle") kanunEklePenceresi();
      if (d.is === "alan") alanPenceresi();
    };
  }
};
function alanPenceresi() {
  pencere({ baslik: "Hangi alanlarda çalışıyorsunuz?", govde: `<p>Seçtiğiniz alanlara göre hangi kanunların gerektiğini gösteririz.</p>${alanKutulari(VERI.ayarlar.alanlar)}`,
    dugmeler: [{ yazi: "Vazgeç" }, { yazi: "Kaydet", sinif: "ana", is: f => { const geri = geriAlici(); alanlariKaydet(secilenAlanlar(f)); degisti(); haber("Kaydedildi.", geri); } }] });
}
