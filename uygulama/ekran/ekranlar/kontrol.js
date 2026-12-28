// Check screen: Mim hides the values of the page while the document is scanned, then the lawyer looks and approves.
// A waiting document is changed directly; an approved one is changed on a copy until "Değişikliği kaydet".
// A real document is scanned by Python: until it has finished no text is shown (belge.js hears its events).
{
  let belge, gercekHal, tarama, mim, acikTurler, tikla, sec, sayac;
  let cizilen = null;              // the pieces of the page as they were drawn last
  let gelen = null, istek = 0;     // the labels Python answered; only the answer to the newest question counts
  let oynatilacak = "", kalanAcik = "";
  const TARAMA_SURE = 1600;        // the sample "scan"; the real one takes as long as it needs
  const UZUN_SURE = 30;            // seconds after which a real scan is said to be long
  const yazi = b => b.gizli ? "Göster" : "Gizle";
  const dosyasi = () => belge.dosyalar[0] || "";
  const asil = () => belgeBul(belge.id), bekliyor = () => belge.durum === "bekliyor";
  const kapali = m => m.replace(/\{/g, "｛").replace(/\}/g, "｝");     // braces typed or selected, as they are in the text
  const MARK = /(\{[^{}|]+\|[^{}]+\})/;

  function satirHtml(satir, etiket) {
    let son = "", i = 0;
    for (const m of satir.matchAll(DEGER)) {
      const [tam, , deger] = m, gizli = !belge.acik.includes(deger);
      son += gor(satir.slice(i, m.index)); i = m.index + tam.length;
      son += gizli ? `<button class="ortulu ${gercekHal ? "gercek-hal" : ""}" data-deger="${kac(deger)}" data-etiket="${etiket[deger]}" title="${gercekHal ? etiket[deger] : gor(deger)}">${gercekHal ? gor(deger) : etiket[deger]}</button>` : `<button class="acik-bilgi" data-deger="${kac(deger)}" title="Gizlemek için tıklayın">${gor(deger)}</button>`;
    }
    return son + gor(satir.slice(i));
  }
  // only the pieces that changed are written again, so a long document does not move or stall
  function kagitCiz(etiket) {
    const kagit = $("#kKagit");
    if (metinYok(belge)) { kagit.innerHTML = "<p>Bu belgenin metni okunamadı.</p>"; return; }
    const yeni = parcalar(belge.metin, m => satirHtml(m, etiket));
    if (!cizilen || cizilen.length !== yeni.length) kagit.innerHTML = parcaKutulari(yeni);
    else yeni.forEach((p, i) => { if (p !== cizilen[i]) kagit.children[i].innerHTML = p; });
    cizilen = yeni;
  }
  function etiketHaritasi(liste) {
    if (!belge.gercek) {
      const e = etiketler(dosyasi(), bekliyor() ? belge : undefined);
      if (!bekliyor()) for (const b of liste) e[b.deger] ||= ETIKETLER[b.tur] + "_yeni";
      return e;
    }
    const kayitli = etiketler(dosyasi()), e = {};
    for (const b of liste) e[b.deger] = gelen?.[b.deger] || kayitli[b.deger] || ETIKETLER[b.tur] || "BİLGİ";
    return e;
  }
  async function etiketIste() {
    if (!belge.gercek || !KOPRU || metinYok(belge)) return;
    const no = ++istek, b = belge;
    const r = await cagir("etiketle", b.id, dosyasi(), b.metin, b.acik);
    if (no !== istek || belge !== b || !r?.etiketler) return;
    gelen = r.etiketler; yenile();
  }

  function ciz(kok, secenek) {
    const b = belgeBul(secenek.belge);
    if (!b) { kok.innerHTML = `<div class="sayfa-ic"><div class="bos"><h2>Kontrol edilecek belge yok</h2><p>Bir belge bırakın, birlikte bakalım.</p><button class="dugme ana" data-git="giris">Belge ekle</button></div></div>`; return; }
    const taraniyor = b.durum === "taraniyor" || b.durum === "hata";
    belge = taraniyor || b.durum === "bekliyor" ? b : structuredClone(b);
    if (b.durum === "bekliyor" && !metinYok(b) && kelimeleriGizle(belge)) { if (b.gercek) metinKaydet(b.id); kaydet(); }
    gercekHal = false; acikTurler = new Set(["İsim"]); cizilen = gelen = null; kalanAcik = ""; istek++;
    kok.innerHTML = `<div class="kontrol"><section class="masa" id="kontrolMasa"><div class="belge-bas">${bicimIm(belge.bicim)}<div><h1>${kac(belge.ad)}</h1><small id="kSatir"></small></div><div class="ikili" id="gorunum" role="group" aria-label="Belgenin görünümü"><button data-gercek="0" aria-pressed="true">Yapay zekâya giden</button><button data-gercek="1" aria-pressed="false">Gerçek hali</button></div>${aramaDugmesi('id="kAra"')}</div><article class="kagit" id="kKagit"></article></section><aside class="yan" id="kYan"></aside></div><div class="sec-kutu" id="kSec" hidden><button data-gizle="İsim">İsim olarak gizle</button><button data-gizle="Diğer">Başka bilgi olarak gizle</button></div>`;
    tikla = e => olay(e); kok.addEventListener("click", tikla);
    sec = e => { if (!$("#kSec")?.contains(e.target)) setTimeout(secimBak); }; document.addEventListener("mouseup", sec); document.addEventListener("keyup", sec);
    if (taraniyor) return taramaEkrani();
    if (secenek.tara) return tara();
    yenile(); etiketIste();
    if (ONAYDA.has(belge.id)) $(".kontrol").inert = true;
    if (oynatilacak === belge.id) { oynatilacak = ""; oynat(); }
  }

  // a document of a list (hazirla.js) has a way back to it
  const listeDugmesi = () => topluDosyasi(belge.id) ? `<button class="dugme ikincil" data-is="listeye">Listeye dön</button>` : "";

  // ---------- a real scan: only its progress is shown ----------
  function taramaEkrani() {
    $("#gorunum").hidden = $("#kAra").hidden = true; $("#kKagit").hidden = true;
    if (belge.durum === "hata") {
      $("#kSatir").textContent = "Tarama yapılamadı";
      $("#kYan").innerHTML = `<div class="yan-ic"><div class="ozet">${mimDurus(84)}<div><h2 tabindex="-1">Tarama başlamadı, belge eklenmedi.</h2><p>Taranmamış belge yapay zekâya gönderilmez.</p></div></div></div><div class="yan-alt"><div class="yan-dugme">${listeDugmesi()}<button class="dugme ikincil" data-is="vazgec">Belgeyi ekleme</button><button class="dugme ana" data-is="yeniden">Yeniden dene</button></div></div>`;
      return;
    }
    $("#kSatir").textContent = "Bu bilgisayarda taranıyor";
    $("#kYan").innerHTML = `<div class="yan-ic"><div class="ozet">${mimDurus(84)}<div><h2 tabindex="-1">${kac(belge.ad)} taranıyor.</h2><p>Bu bilgisayarda, internete çıkmadan.</p></div></div><p id="tHazir" hidden>Tarama hazırlanıyor. İlk açılışta biraz sürebilir.</p><div class="ilerleme" role="progressbar" aria-label="Tarama" aria-valuemin="0" aria-valuemax="100"><i style="width:0"></i></div><p id="tSayi" role="status"></p><p id="tUzun" hidden>Uzun bir belge, tarama sürüyor. Bu arada başka dosyada çalışabilirsiniz.</p></div><div class="yan-alt">${listeDugmesi()}<button class="dugme ikincil" data-is="durdur">Taramayı durdur</button></div>`;
    taramaCiz(); sayac = setInterval(taramaCiz, 1000);
  }
  function taramaCiz() {
    if (!$("#tSayi")) return;
    const t = TARAMA[belge.id] ||= { basladi: Date.now() }, sn = Math.max(0, Math.floor((Date.now() - t.basladi) / 1000));
    const oran = t.toplam ? Math.round(100 * t.yapilan / t.toplam) : 0;
    $("#tHazir").hidden = HAZIRLIK !== "yukleniyor";
    // Python counts pieces of the text, not pages, so a percentage is said
    $("#tSayi").textContent = (t.toplam ? `%${oran}, ` : "") + (sn < 60 ? `${sn} sn` : `${Math.floor(sn / 60)} dk ${sn % 60} sn`) + " geçti";
    $(".ilerleme").setAttribute("aria-valuenow", oran); $(".ilerleme i").style.width = oran + "%";
    $("#tUzun").hidden = sn < UZUN_SURE;
  }
  // the scan ended while the lawyer was watching
  function tarandi() { oynatilacak = belge.id; ekranCiz(); }
  // Mim hides the values that are on the screen; the rest are already hidden
  async function oynat() {
    const masa = $("#kontrolMasa"), alt = Math.min(masa.getBoundingClientRect().bottom, innerHeight), yerler = [];
    for (const y of $$("#kKagit .ortulu")) { if (y.getBoundingClientRect().top > alt) break; yerler.push(y); }
    for (const y of yerler) { y.classList.replace("ortulu", "bulunan"); y.textContent = parantez(y.dataset.deger); }
    const kapa = y => { y.classList.add("gizlendi"); y.textContent = y.dataset.etiket; };
    const bitir = y => { y.classList.remove("bulunan", "gizlendi"); y.classList.add("ortulu"); y.textContent = y.dataset.etiket; };
    mim = mimOlustur({ katman: masa, ev: logoEvi() });
    const benim = mim;
    await Promise.race([mim.yap("tara", { hedefler: yerler, her: kapa }), bekle(2600)]);
    yerler.forEach(bitir);
    aramaKur();
    if (mim === benim && masa.isConnected) mim.eve();
  }

  // ---------- scan ----------
  async function tara() {
    const is = tarama = {}, kagit = $("#kKagit"), toplam = belge.sayfa;
    history.replaceState(null, "", "#kontrol?belge=" + belge.id);       // a reload must not scan again
    $("#gorunum").hidden = $("#kAra").hidden = true; $("#kSatir").textContent = "Bu bilgisayarda taranıyor";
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
    $("#gorunum").hidden = $("#kAra").hidden = false; cizilen = null; yenile(); $("#kBaslik").focus({ preventScroll: true });
  }

  // ---------- look and change ----------
  // the warnings of the scan, and the value that stayed open at the last try
  function seritler() {
    const bos = belge.bosSayfalar || [], sor = bos.length && bekliyor() && !belge.bosTamam && belge.bicim === "pdf";
    return (kalanAcik ? `<div class="serit hata" role="alert"><div><strong>Belge onaylanmadı, bir bilgi açık kaldı:</strong>${gor(kalanAcik)}</div><button class="dugme ana kucuk" data-is="kalaniGizle">Gizle</button></div>` : "") +
      (bos.length ? `<div class="serit uyari"><div>${bos.length} sayfada okunabilir yazı yok: ${bos.join(", ")}. Yapay zekâ bu sayfaları göremez.</div>${sor ? `<button class="dugme ikincil kucuk" data-is="kalaniyla">Kalanıyla sürdür</button><button class="dugme kucuk" data-is="vazgec">Vazgeç</button>` : ""}</div>` : "") +
      (belge.uyarilar || []).map(u => `<div class="serit uyari"><div>${gor(u)}</div></div>`).join("");
  }
  function yenile() {
    if (!$("#kKagit")) return;
    if (!bekliyor()) $("#kSatir").textContent = belge.dosyalar.length > 1 ? `Bu belge ${belge.dosyalar.length} dosyada kullanılıyor. Değişiklik hepsinde geçerli olur.` : dosyaBul(dosyasi())?.ad || "";
    else $("#kSatir").textContent = sayfaSayisi(belge);
    const liste = bilgiler(belge), etiket = etiketHaritasi(liste), gizli = liste.filter(b => b.gizli), acik = liste.filter(b => !b.gizli), okunamadi = metinYok(belge);
    kagitCiz(etiket);
    aramaKur();
    for (const b of $$("#gorunum button")) b.setAttribute("aria-pressed", (b.dataset.gercek === "1") === gercekHal);
    const yan = $("#kYan .yan-ic"), y = yan?.scrollTop || 0, turler = [...new Set(liste.map(b => b.tur))];
    const baslik = okunamadi ? "Bu belgenin metni okunamadı" : liste.length ? gizli.length + " bilgi gizli" : "Gizlenecek bilgi bulunamadı.";
    const alt = okunamadi ? "Belgeyi kaldırıp yeniden ekleyebilirsiniz." : liste.length ? `Belgede ${gizli.reduce((t, b) => t + b.yer, 0)} yerde geçiyor.` : "Bu, belgede özel bilgi olmadığı anlamına gelmez. Onaylamadan önce belgeyi okuyun.";
    $("#kYan").innerHTML = `<div class="yan-ic"><div class="ozet">${mimDurus(84, gercekHal)}<div><h2 id="kBaslik" tabindex="-1">${baslik}</h2><p>${alt}</p></div></div>
      ${seritler()}<div class="serit uyari"><div><strong>Kaçan olabilir, siz de bakın</strong>Gizlenmemiş bir ad görürseniz fareyle seçin, sonra “Gizle” deyin. Gizli bir yeri göstermek için üstüne tıklayın.</div></div>
      <div class="turler">${turler.map(t => { const l = liste.filter(b => b.tur === t); return `<details data-tur="${kac(t)}" ${acikTurler.has(t) ? "open" : ""}><summary>${kac(t)}<span>${l.length}</span></summary>${l.map(b => `<div class="deger ${b.gizli ? "" : "acik"}"><div>${gor(b.deger)}<small>${b.gizli ? etiket[b.deger] : "Açık gidecek"}, ${b.yer} yerde</small></div><button class="dugme ikincil kucuk" data-deger="${kac(b.deger)}">${yazi(b)}</button></div>`).join("")}</details>`; }).join("")}</div>
      <p class="kucuk-not">Sağlık bilgileri, tarihler ve tutarlar gizlenmez. Gerekirse seçip gizleyin.</p></div>
      <div class="yan-alt">${acik.length ? `<p class="acik-uyari">${acik.length} bilgi açık gidecek: ${[...new Set(acik.map(b => b.tur))].join(", ")}.</p>` : ""}
      ${bekliyor() ? `<label class="alan"><span>Belge hangi dosyaya eklensin?</span><select class="girdi" id="kDosya">${dosyaSecenekleri(dosyasi(), "Dosya seçin")}<option value="yeni">Yeni dosya</option></select><span class="yardim"></span></label>` : ""}
      <div class="yan-dugme">${bekliyor() ? listeDugmesi() : ""}<button class="dugme ikincil" data-is="vazgec">Vazgeç</button><button class="dugme ana" data-is="onayla" ${okunamadi ? "disabled" : ""}>${bekliyor() ? "Onayla" : "Değişikliği kaydet"}</button></div></div>`;
    $("#kYan .yan-ic").scrollTop = y;
    for (const d of $$("#kYan details")) d.ontoggle = () => d.open ? acikTurler.add(d.dataset.tur) : acikTurler.delete(d.dataset.tur);
    if ($("#kDosya")) $("#kDosya").onchange = e => { if (e.target.value === "yeni") { e.target.value = dosyasi(); yeniDosyaPenceresi(d => dosyaSecildi(d.id)); } else dosyaSecildi(e.target.value); };
  }
  function dosyaSecildi(id) { belge.dosyalar = id ? [id] : []; gelen = null; kaydet(); yenile(); etiketIste(); }
  // the text or an opened value changed: draw at once with the labels we have, then ask for the new ones
  function degistir(metinDegisti) {
    if (bekliyor()) { if (belge.gercek && metinDegisti) metinKaydet(belge.id); kaydet(); }
    kalanAcik = ""; yenile(); etiketIste();
  }
  // an "undo" must not change a document that has been approved or left behind
  const geriAlinir = b => belgeBul(b.id) === b ? b.durum === "bekliyor" : belge === b;
  function cevir(deger) {
    const hedef = belge, i = hedef.acik.indexOf(deger), b = bilgiler(hedef).find(x => x.deger === deger);
    i < 0 ? hedef.acik.push(deger) : hedef.acik.splice(i, 1);
    degistir(false);
    const geri = () => { if (!geriAlinir(hedef)) return; const j = hedef.acik.indexOf(deger); i < 0 ? hedef.acik.splice(j, 1) : hedef.acik.push(deger); degistir(false); };
    haber(i < 0 ? `Artık gizli değil, ${b.yer} yerde. Yapay zekâya açık gider.` : `Gizlendi, ${b.yer} yerde.`, geri);
    $$("#kKagit .parla").forEach(e => e.classList.remove("parla"));
    $$("#kKagit [data-deger]").filter(e => e.dataset.deger === deger).forEach(e => e.classList.add("parla"));
  }

  // ---------- hiding by hand ----------
  const HARF = /[\p{L}\p{N}]/u;
  // the selected words, one piece for each line, grown to whole words; null when the selection touches a marked place
  function secilenParcalar(aralik) {
    const kok = aralik.commonAncestorContainer, l = [], dugumler = [];
    if (kok.nodeType === Node.TEXT_NODE) dugumler.push(kok);
    else for (let w = document.createTreeWalker(kok, NodeFilter.SHOW_TEXT), n = w.nextNode(); n; n = w.nextNode()) if (aralik.intersectsNode(n)) dugumler.push(n);
    for (const n of dugumler) {
      const s = n.nodeValue;
      let bas = n === aralik.startContainer ? aralik.startOffset : 0, son = n === aralik.endContainer ? aralik.endOffset : s.length;
      if (!s.slice(bas, son).trim()) continue;
      if (n.parentElement.closest("button")) return null;
      while (bas > 0 && HARF.test(s[bas - 1]) && HARF.test(s[bas])) bas--;
      while (son < s.length && HARF.test(s[son - 1]) && HARF.test(s[son])) son++;
      let parca = kapali(s.slice(bas, son)).replace(/^[\s,;:.!?"“”()\[\]｛｝]+|[\s,;:!?"“”()\[\]｛｝]+$/g, "");
      if (/\p{L}{3,}\.$|\d\.$/u.test(parca)) parca = parca.slice(0, -1);          // the full stop of a sentence, not of "A.Ş."
      if (parca.length >= 2) l.push(parca);
    }
    return [...new Set(l)].sort((a, b) => b.length - a.length);
  }
  // a missed value is selected with the mouse or with Shift and the arrows, then hidden everywhere
  function secimBak() {
    const kutu = $("#kSec"), s = getSelection(); if (!kutu || tarama) return;
    if (s.isCollapsed || s.toString().trim().length < 2 || !$("#kKagit").contains(s.anchorNode) || !$("#kKagit").contains(s.focusNode)) { kutu.hidden = true; return; }
    const parca = secilenParcalar(s.getRangeAt(0));
    if (!parca) { kutu.hidden = true; haber("Yalnız gizlenmemiş yazıyı seçin."); return; }
    if (!parca.length) { kutu.hidden = true; return; }
    const r = s.getRangeAt(0).getBoundingClientRect();
    kutu.hidden = false; kutu.parcalar = parca;
    kutu.style.left = Math.max(8, Math.min(r.left, innerWidth - kutu.offsetWidth - 8)) + "px"; kutu.style.top = Math.min(r.bottom + 8, innerHeight - kutu.offsetHeight - 8) + "px";
  }
  const kacis = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  // marks every match of the pattern outside the marks; gives back how many
  function isaretle(kalip, tur) {
    let sayi = 0;
    belge.metin = belge.metin.map(x => x.split(MARK).map(p => p[0] === "{" ? p : p.replace(kalip, y => { sayi++; return `{${tur}|${y}}`; })).join(""));
    return sayi;
  }
  function elleGizle(tur) {
    const hedef = belge, eski = hedef.metin, eskiAcik = [...hedef.acik];
    let sayi = 0;
    for (const m of $("#kSec").parcalar) {
      // a whole word: no letter or digit may touch it
      const bas = HARF.test(m[0]) ? "(?<![\\p{L}\\p{N}])" : "", son = HARF.test(m.at(-1)) ? "(?![\\p{L}\\p{N}])" : "";
      sayi += isaretle(new RegExp(bas + kacis(m) + son, "gu"), tur);
      hedef.acik = hedef.acik.filter(a => a !== m);
    }
    getSelection().removeAllRanges(); $("#kSec").hidden = true;
    if (!sayi) return;
    acikTurler.add(tur); degistir(true);
    haber(`Gizlendi, ${sayi} yerde.`, () => { if (!geriAlinir(hedef)) return; hedef.metin = eski; hedef.acik = eskiAcik; degistir(true); });
  }
  // the value the last check found open: every writing of it is hidden, also inside a longer word
  function kalaniGizle() {
    const deger = kalanAcik, tur = bilgiler(belge).find(b => b.deger === deger)?.tur || "Diğer", acikti = belge.acik.includes(deger);
    belge.acik = belge.acik.filter(a => a !== deger);
    const harf = [...deger].map(h => { const a = h.toLocaleLowerCase("tr"), b = h.toLocaleUpperCase("tr"); return a === b ? kacis(h) : "[" + a + b + "]"; }).join("");
    const sayi = isaretle(new RegExp(harf, "gu"), tur);
    degistir(sayi > 0);
    haber(sayi || acikti ? "Gizlendi." : "Bu yazı metinde bulunamadı. Fareyle seçip gizleyin.");
  }

  function olay(e) {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.deger && !tarama) return cevir(b.dataset.deger);
    if (b.dataset.gercek) { gercekHal = b.dataset.gercek === "1"; return yenile(); }
    if (b.dataset.gizle) return elleGizle(b.dataset.gizle);
    if (b.dataset.is === "durdur") durdur(b);
    if (b.dataset.is === "yeniden") { yenidenTara(belge); kaydet(); ekranCiz(); }
    if (b.dataset.is === "kalaniyla") { asil().bosTamam = belge.bosTamam = true; kaydet(); yenile(); }
    if (b.dataset.is === "kalaniGizle") kalaniGizle();
    if (b.dataset.is === "vazgec") vazgec();
    if (b.dataset.is === "listeye") topluyaDon(belge.id);
    if (b.dataset.is === "onayla") onayla();
  }
  async function durdur(dugme) {
    dugme.disabled = true; tarama = null;
    const id = belge.id;
    if (await belgeyiSil(id)) { if (!topluyaDon(id)) git("giris"); haber("Tarama durduruldu. Belge eklenmedi."); } else dugme.disabled = false;
  }
  function vazgec() {
    if (belge.durum === "onayli") return git("dosya", { id: dosyasi(), belge: belge.id });
    const id = belge.id, ekleme = async () => { if (await belgeyiSil(id)) { if (!topluyaDon(id)) git("giris"); haber("Belge eklenmedi."); } };
    if (belge.durum === "hata") return ekleme();
    pencere({ baslik: "Belge eklenmesin mi?", govde: "<p>Yaptığınız işaretler silinir. Bilgisayarınızdaki kendi belgenize dokunulmaz.</p>", dugmeler: [{ yazi: "Kontrole dön", sinif: "ikincil" }, { yazi: "Belgeyi ekleme", sinif: "ana", is: () => { ekleme(); } }] });
  }

  // ---------- approval ----------
  function onayla() {
    if (bekliyor() && !dosyasi()) return alanHatasi($("#kDosya"), "Önce bu belgenin dosyasını seçin.");
    if (belge.gercek) return gercekOnayla();
    kaydetOnayli(belge);
  }
  // Python writes the hidden copies and checks them; only its "yes" makes the document approved
  async function gercekOnayla() {
    const b = belge, id = b.id;
    if (ONAYDA.has(id)) return;
    ONAYDA.add(id); $(".kontrol").inert = true; $("#haber").hidden = true;
    const r = await cagir("onayla", id, [...b.dosyalar], b.metin, b.acik);
    ONAYDA.delete(id);
    if (!belgeBul(id)) return;
    if (r?.tamam) return kaydetOnayli(b, onayUygula(r));
    if (kontrolde(id)) {
      if (belge !== b) ekranCiz();
      $(".kontrol").inert = false;
      kalanAcik = r?.hata === "acik_kaldi" ? r.deger : ""; yenile();
    }
    if (r?.hata !== "acik_kaldi") haber("Belge kaydedilemedi, onaylanmadı. Yeniden deneyin.");
    else if (!kontrolde(id)) haber(`${b.ad} onaylanmadı, bir bilgi açık kaldı.`, () => git("kontrol", { belge: id }), "Kontrol et");
  }
  function kaydetOnayli(yeni, ek = "") {       // ek: said after the notice (old documents Python changed)
    const eski = belgeBul(yeni.id), ilk = eski.durum === "bekliyor", dosyaId = yeni.dosyalar[0] || "", burada = kontrolde(yeni.id);
    const gizliSayisi = b => bilgiler(b).filter(x => x.gizli).length;
    const yeniGizli = !ilk && gizliSayisi(yeni) > gizliSayisi(eski), metinDegisti = !ilk && eski.metin.join("\n") !== yeni.metin.join("\n");
    if (eski !== yeni) Object.assign(eski, yeni);
    eski.durum = "onayli";
    if (metinDegisti && eski.gercek) metinKaydet(eski.id);
    if (ilk) dosyaBul(dosyaId).kaldi = { belge: eski.id, yer: eski.sayfa ? "1. sayfa" : "belgenin başı" };
    kaydet();
    if (!burada) { listeleriYenile(); return haber(`${eski.ad} onaylandı.${ek}`); }
    if (ilk && topluyaDon(eski.id)) return haber(`${eski.ad} onaylandı.${ek}`);
    if (ilk) { ONAYLANAN.belge = eski.id; ONAYLANAN.ek = ek; return git("dosya", { id: dosyaId }); }    // to the board, where the document appears
    if (dosyaId) git("dosya", { id: dosyaId, belge: eski.id }); else git("belgeler");
    haber((yeniGizli ? "Kaydedildi. Önceki sohbetlerde bu bilgi açık gitmiş olabilir." : eski.acik.length ? "Kaydedildi. Gösterilen bilgi bundan sonra açık gider." : "Kaydedildi.") + ek);
  }
  EKRANLAR.kontrol = { baslik: "Kontrol", ciz, taramaCiz, tarandi, kapat() { tarama = null; istek++; clearInterval(sayac); mim?.kapat(); mim = null; if (tikla) $("#ekran").removeEventListener("click", tikla); document.removeEventListener("mouseup", sec); document.removeEventListener("keyup", sec); aramaTemizle(); } };
}
