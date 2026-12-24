// Check screen: Mim hides the values of the page while the document is scanned, then the lawyer looks and approves.
// A waiting document is changed directly; an approved one is changed on a copy until "Değişikliği kaydet".
{
  let belge, gercekHal, tarama, mim, acikTurler, tikla, sec;
  const TARAMA_SURE = 1600;        // the sample "scan"; the real one takes as long as it needs
  const yazi = b => b.gizli ? "Göster" : "Gizle";
  const dosyasi = () => belge.dosyalar[0] || "";
  const asil = () => belgeBul(belge.id), bekliyor = () => belge.durum === "bekliyor";
  const ham = m => m.replace(DEGER, "\u0000");

  function kagitHtml(etiket, gercek) {
    const icerik = satir => {
      let son = "", i = 0;
      for (const m of satir.matchAll(DEGER)) {
        const [tam, , deger] = m, gizli = !belge.acik.includes(deger);
        son += kac(satir.slice(i, m.index)); i = m.index + tam.length;
        son += gizli ? `<button class="ortulu ${gercek ? "gercek-hal" : ""}" data-deger="${kac(deger)}" title="${gercek ? etiket[deger] : kac(deger)}">${gercek ? kac(deger) : etiket[deger]}</button>` : `<button class="acik-bilgi" data-deger="${kac(deger)}" title="Gizlemek için tıklayın">${kac(deger)}</button>`;
      }
      return son + kac(satir.slice(i));
    };
    return belge.metin.map(m => m.startsWith("# ") ? `<h3>${icerik(m.slice(2))}</h3>` : `<p>${icerik(m)}</p>`).join("");
  }

  function ciz(kok, secenek) {
    const b = belgeBul(secenek.belge);
    if (!b) { kok.innerHTML = `<div class="sayfa-ic"><div class="bos"><h2>Kontrol edilecek belge yok</h2><p>Bir belge bırakın, birlikte bakalım.</p><button class="dugme ana" data-git="giris">Belge ekle</button></div></div>`; return; }
    belge = b.durum === "bekliyor" ? b : structuredClone(b); if (bekliyor()) { kelimeleriGizle(belge); kaydet(); } gercekHal = false; acikTurler = new Set(["İsim"]);
    kok.innerHTML = `<div class="kontrol"><section class="masa" id="kontrolMasa"><div class="belge-bas">${bicimIm(belge.bicim)}<div><h1>${kac(belge.ad)}</h1><small id="kSatir"></small></div><div class="ikili" id="gorunum" role="group" aria-label="Belgenin görünümü"><button data-gercek="0" aria-pressed="true">Yapay zekâya giden</button><button data-gercek="1" aria-pressed="false">Gerçek hali</button></div></div><article class="kagit" id="kKagit"></article></section><aside class="yan" id="kYan"></aside></div><div class="sec-kutu" id="kSec" hidden><button data-gizle="İsim">İsim olarak gizle</button><button data-gizle="Diğer">Başka bilgi olarak gizle</button></div>`;
    tikla = e => olay(e); kok.addEventListener("click", tikla);
    sec = e => { if (!$("#kSec")?.contains(e.target)) setTimeout(secimBak); }; document.addEventListener("mouseup", sec); document.addEventListener("keyup", sec);
    if (secenek.tara) tara(); else yenile();
  }

  // ---------- scan ----------
  async function tara() {
    const is = tarama = {}, kagit = $("#kKagit"), toplam = belge.sayfa;
    history.replaceState(null, "", "#kontrol?belge=" + belge.id);       // a reload must not scan again
    $("#gorunum").hidden = true; $("#kSatir").textContent = "Bu bilgisayarda taranıyor";
    kagit.innerHTML = belge.metin.map(m => { const h = kac(m.replace(/^# /, "")).replace(DEGER, (_, t, d) => `<span class="bulunan" data-tur="${t}">${d}</span>`); return m.startsWith("# ") ? `<h3>${h}</h3>` : `<p>${h}</p>`; }).join("");
    $("#kYan").innerHTML = `<div class="yan-ic"><div class="ozet">${mimDurus(84)}<div><h2 tabindex="-1">${kac(belge.ad)} taranıyor.</h2><p>Bu bilgisayarda, internete çıkmadan.</p></div></div><div class="ilerleme" role="progressbar" aria-label="Tarama" aria-valuemin="0" aria-valuemax="${toplam}"><i style="width:0"></i></div><p id="tSayi" role="status"></p></div><div class="yan-alt"><button class="dugme ikincil" data-is="durdur">Taramayı durdur</button></div>`;
    const yerler = $$(".bulunan", kagit), sayi = s => { if (!$("#tSayi")) return; $("#tSayi").textContent = `${s} / ${toplam} sayfa`; $(".ilerleme").setAttribute("aria-valuenow", s); $(".ilerleme i").style.width = 100 * s / toplam + "%"; };
    sayi(0);
    mim = mimOlustur({ katman: $("#kontrolMasa"), ev: logoEvi() });
    // Two things run side by side: the scan with its page count, and Mim's movement over the page that is seen.
    const kapa = y => { if (is === tarama && !y.classList.contains("gizlendi")) { y.classList.add("gizlendi"); y.textContent = ETIKETLER[y.dataset.tur]; } };
    const hareket = Promise.race([mim.yap("tara", { hedefler: yerler, her: kapa }), bekle(2600)]);
    for (let s = 1; s <= toplam && is === tarama; s++) { await bekle(TARAMA_SURE / toplam); if (is === tarama) sayi(s); }
    await hareket; yerler.forEach(kapa);
    if (is !== tarama || !kagit.isConnected) return;
    tarama = null; mim.eve(); await bekle(150); if (!kagit.isConnected) return;
    $("#gorunum").hidden = false; yenile(); $("#kBaslik").focus({ preventScroll: true });
  }

  // ---------- look and change ----------
  function yenile() {
    if (!bekliyor()) $("#kSatir").textContent = belge.dosyalar.length > 1 ? `Bu belge ${belge.dosyalar.length} dosyada kullanılıyor. Değişiklik hepsinde geçerli olur.` : dosyaBul(dosyasi())?.ad || "";
    else $("#kSatir").textContent = `${belge.sayfa} sayfa`;
    const etiket = etiketler(dosyasi(), belge.durum === "bekliyor" ? belge : undefined), liste = bilgiler(belge), gizli = liste.filter(b => b.gizli), acik = liste.filter(b => !b.gizli);
    if (!bekliyor()) for (const b of liste) etiket[b.deger] ||= ETIKETLER[b.tur] + "_yeni";
    $("#kKagit").innerHTML = kagitHtml(etiket, gercekHal);
    for (const b of $$("#gorunum button")) b.setAttribute("aria-pressed", (b.dataset.gercek === "1") === gercekHal);
    const yan = $("#kYan .yan-ic"), y = yan?.scrollTop || 0, turler = [...new Set(liste.map(b => b.tur))];
    $("#kYan").innerHTML = `<div class="yan-ic"><div class="ozet">${mimDurus(84, gercekHal)}<div><h2 id="kBaslik" tabindex="-1">${liste.length ? gizli.length + " bilgi gizli" : "Gizlenecek bilgi bulunamadı."}</h2><p>${liste.length ? `Belgede ${gizli.reduce((t, b) => t + b.yer, 0)} yerde geçiyor.` : "Bu, belgede özel bilgi olmadığı anlamına gelmez. Onaylamadan önce belgeyi okuyun."}</p></div></div>
      <div class="serit uyari"><div><strong>Kaçan olabilir, siz de bakın</strong>Gizlenmemiş bir ad görürseniz fareyle seçin, sonra “Gizle” deyin. Gizli bir yeri göstermek için üstüne tıklayın.</div></div>
      <div class="turler">${turler.map(t => { const l = liste.filter(b => b.tur === t); return `<details data-tur="${t}" ${acikTurler.has(t) ? "open" : ""}><summary>${t}<span>${l.length}</span></summary>${l.map(b => `<div class="deger ${b.gizli ? "" : "acik"}"><div>${kac(b.deger)}<small>${b.gizli ? etiket[b.deger] : "Açık gidecek"}, ${b.yer} yerde</small></div><button class="dugme ikincil kucuk" data-deger="${kac(b.deger)}">${yazi(b)}</button></div>`).join("")}</details>`; }).join("")}</div>
      <p class="kucuk-not">Sağlık bilgileri, tarihler ve tutarlar gizlenmez. Gerekirse seçip gizleyin.</p></div>
      <div class="yan-alt">${acik.length ? `<p class="acik-uyari">${acik.length} bilgi açık gidecek: ${[...new Set(acik.map(b => b.tur))].join(", ")}.</p>` : ""}
      ${bekliyor() ? `<label class="alan"><span>Belge hangi dosyaya eklensin?</span><select class="girdi" id="kDosya">${dosyaSecenekleri(dosyasi(), "Dosya seçin")}<option value="yeni">Yeni dosya</option></select><span class="yardim"></span></label>` : ""}
      <div class="yan-dugme"><button class="dugme ikincil" data-is="vazgec">Vazgeç</button><button class="dugme ana" data-is="onayla">${bekliyor() ? "Onayla" : "Değişikliği kaydet"}</button></div></div>`;
    $("#kYan .yan-ic").scrollTop = y;
    for (const d of $$("#kYan details")) d.ontoggle = () => d.open ? acikTurler.add(d.dataset.tur) : acikTurler.delete(d.dataset.tur);
    if ($("#kDosya")) $("#kDosya").onchange = e => { if (e.target.value === "yeni") { e.target.value = dosyasi(); yeniDosyaPenceresi(d => { belge.dosyalar = [d.id]; kaydet(); yenile(); }); } else { belge.dosyalar = e.target.value ? [e.target.value] : []; kaydet(); yenile(); } };
  }
  function cevir(deger) {
    const i = belge.acik.indexOf(deger), b = bilgiler(belge).find(x => x.deger === deger);
    i < 0 ? belge.acik.push(deger) : belge.acik.splice(i, 1);
    if (bekliyor()) kaydet(); yenile();
    const geri = () => { const j = belge.acik.indexOf(deger); i < 0 ? belge.acik.splice(j, 1) : belge.acik.push(deger); if (bekliyor()) kaydet(); yenile(); };
    haber(i < 0 ? `Artık gizli değil, ${b.yer} yerde. Yapay zekâya açık gider.` : `Gizlendi, ${b.yer} yerde.`, geri);
    const yerler = $$("#kKagit [data-deger]").filter(e => e.dataset.deger === deger); yerler.forEach(e => e.classList.add("parla"));
  }
  // a missed value is selected with the mouse or with Shift and the arrows, then hidden everywhere
  function secimBak() {
    const kutu = $("#kSec"), s = getSelection(), m = s.toString().trim(); if (!kutu || tarama) return;
    if (m.length < 2 || s.isCollapsed || !$("#kKagit").contains(s.anchorNode) || !$("#kKagit").contains(s.focusNode)) { kutu.hidden = true; return; }
    if (!belge.metin.some(x => ham(x).includes(m))) { kutu.hidden = true; haber("Yalnız gizlenmemiş yazıyı seçin."); return; }
    const r = s.getRangeAt(0).getBoundingClientRect();
    kutu.hidden = false; kutu.dataset.metin = m;
    kutu.style.left = Math.max(8, Math.min(r.left, innerWidth - kutu.offsetWidth - 8)) + "px"; kutu.style.top = Math.min(r.bottom + 8, innerHeight - kutu.offsetHeight - 8) + "px";
  }
  function elleGizle(tur) {
    const m = $("#kSec").dataset.metin, eski = belge.metin;
    belge.metin = belge.metin.map(x => x.split(/(\{[^{}]+\})/).map(p => p[0] === "{" ? p : p.split(m).join(`{${tur}|${m}}`)).join(""));
    getSelection().removeAllRanges(); $("#kSec").hidden = true; acikTurler.add(tur);
    if (bekliyor()) kaydet(); yenile(); haber(`Gizlendi, ${bilgiler(belge).find(b => b.deger === m).yer} yerde.`, () => { belge.metin = eski; if (bekliyor()) kaydet(); yenile(); });
  }
  function olay(e) {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.deger && !tarama) return cevir(b.dataset.deger);
    if (b.dataset.gercek) { gercekHal = b.dataset.gercek === "1"; return yenile(); }
    if (b.dataset.gizle) return elleGizle(b.dataset.gizle);
    if (b.dataset.is === "durdur") { sil(); git("giris"); haber("Tarama durduruldu. Belge eklenmedi."); }
    if (b.dataset.is === "vazgec") vazgec();
    if (b.dataset.is === "onayla") onayla();
  }
  const sil = () => { tarama = null; VERI.belgeler = VERI.belgeler.filter(x => x.id !== belge.id); kaydet(); };
  function vazgec() {
    if (!bekliyor()) return git("dosya", { id: dosyasi(), belge: belge.id });
    pencere({ baslik: "Belge eklenmesin mi?", govde: "<p>Yaptığınız işaretler silinir. Bilgisayarınızdaki kendi belgenize dokunulmaz.</p>", dugmeler: [{ yazi: "Kontrole dön", sinif: "ikincil" }, { yazi: "Belgeyi ekleme", sinif: "ana", is: () => { sil(); git("giris"); haber("Belge eklenmedi."); } }] });
  }
  function onayla() {
    if (!bekliyor()) {
      const eski = asil(), yeniGizli = bilgiler(belge).filter(b => b.gizli).length > bilgiler(eski).filter(b => b.gizli).length;
      Object.assign(eski, belge); kaydet(); git("dosya", { id: dosyasi(), belge: belge.id });
      return haber(yeniGizli ? "Kaydedildi. Önceki sohbetlerde bu bilgi açık gitmiş olabilir." : belge.acik.length ? "Kaydedildi. Gösterilen bilgi bundan sonra açık gider." : "Kaydedildi.");
    }
    if (!dosyasi()) return alanHatasi($("#kDosya"), "Önce bu belgenin dosyasını seçin.");
    belge.durum = "onayli"; dosyaBul(dosyasi()).kaldi = { belge: belge.id, yer: "1. sayfa" }; kaydet();
    ONAYLANAN.belge = belge.id; git("dosya", { id: dosyasi() });     // to the board, where the document appears
  }
  EKRANLAR.kontrol = { baslik: "Kontrol", ciz, kapat() { tarama = null; mim?.kapat(); mim = null; if (tikla) $("#ekran").removeEventListener("click", tikla); document.removeEventListener("mouseup", sec); document.removeEventListener("keyup", sec); } };
}
