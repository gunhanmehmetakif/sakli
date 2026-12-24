// Home page: a short welcome, Mim's search box, jobs | month calendar | last days, and the four files entered last.
// A document dropped on a file card is added to that file; dropped beside the cards it opens, but its file is asked.
{
  const EN_COK_SONUC = 6, KART_SAYISI = 4, HAFTA = ["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"];
  let mim, kutu, ay, secili, boyut, cizim, yenidenCizim = false, sayac = 0;
  // "14.00'te", "09.30'da"
  const saatEki = saat => { const [s, d] = saat.split(".").map(Number), n = d || s; return n % 10 ? { 1: "de", 2: "de", 3: "te", 4: "te", 5: "te", 6: "da", 7: "de", 8: "de", 9: "da" }[n % 10] : { 0: "da", 10: "da", 20: "de", 30: "da", 40: "ta", 50: "de" }[n]; };
  const acikIs = h => !h.dosya || !!dosyaBul(h.dosya);          // jobs of archived files are still jobs
  const bugunkuler = () => VERI.hatirlatmalar.filter(h => kalanGun(h.zaman) <= 0 && acikIs(h));
  const norm = s => String(s).toLocaleLowerCase("tr");
  const kisaTarih = AY_GUN;

  // ---------- welcome ----------
  function gunCumlesi() {
    const sureler = yaklasanSureler().filter(s => s.tur === "sure"), bugun = sureler.filter(s => kalanGun(s.tarih) === 0), sonra = sureler.find(s => kalanGun(s.tarih) > 0);
    const isler = bugunkuler().filter(h => !h.bitti).length, yaz = k => k === 1 ? "yarın" : `${sayiYaz(k)} gün sonra`;
    if (bugun.length) return bugun.length === 1 ? `Bugün son gün: ${bugun[0].is}, ${dosyaBul(bugun[0].dosya)?.kisa || ""}.`.replace(", .", ".") : `Bugün ${sayiYaz(bugun.length)} sürenin son günü.`;
    const bas = isler ? `Bugün ${sayiYaz(isler)} işiniz var` : bugunkuler().length ? "Bugünün işleri bitti" : "Bugün işiniz yok";
    return bas + (sonra ? `, en yakın süre ${yaz(kalanGun(sonra.tarih))}.` : ".");
  }

  // ---------- search: only this computer, no AI ----------
  // a short piece of the document line around the word, cut at spaces
  function cumle(satir, q) {
    const d = duzYaz(satir).replace(/^#+\s*/, ""), i = norm(d).indexOf(q);
    if (d.length <= 150) return d;
    let bas = Math.max(0, i - 60), son = Math.min(d.length, bas + 150);
    if (bas) bas = d.indexOf(" ", bas) + 1 || bas; if (son < d.length) son = d.lastIndexOf(" ", son) || son;
    return (bas ? "…" : "") + d.slice(bas, son) + (son < d.length ? "…" : "");
  }
  const vur = (s, q) => { const i = norm(s).indexOf(q); return i < 0 ? kac(s) : kac(s.slice(0, i)) + "<mark>" + kac(s.slice(i, i + q.length)) + "</mark>" + kac(s.slice(i + q.length)); };
  function bul(metin) {
    const q = norm(metin.trim()), dosyalar = [], belgeler = []; if (!q) return null;
    for (const d of VERI.dosyalar) if (norm(d.ad + " " + d.no).includes(q)) dosyalar.push({ tur: "dosya", ad: d.ad, alt: DOSYA_TURLERI[d.tur] + (d.no ? ", " + d.no : "") + (d.arsiv ? ", arşivde" : ""), is: () => git("dosya", { id: d.id }) });
    for (const b of VERI.belgeler) {
      const sira = b.metin.findIndex(m => norm(duzYaz(m)).includes(q)), satir = b.metin[sira], adda = norm(b.ad).includes(q); if (!satir && !adda) continue;
      const d = b.durum === "onayli" && dosyaBul(b.dosyalar[0]);
      belgeler.push({ tur: "belge", bicim: b.bicim, ad: b.ad, alt: (d ? d.ad : b.durum === "bekliyor" ? "Onayınızı bekliyor" : "Hiçbir dosyada değil") + (satir && sayfaYaz(b, sira) ? ", " + sayfaYaz(b, sira) : ""), cumle: satir ? cumle(satir, q) : "",
        is: () => d ? git("dosya", { id: d.id, belge: b.id }) : b.durum === "bekliyor" ? git("kontrol", { belge: b.id }) : git("belgeler") });
    }
    return [...dosyalar.slice(0, 3), ...belgeler].slice(0, EN_COK_SONUC);
  }
  let bulunan = [];
  function sonucCiz() {
    $("#sonuc")?.remove(); const m = kutu.yaz.value, q = norm(m.trim()); bulunan = bul(m) || []; if (!q) return;
    const oge = (a, i) => `<button type="button" data-sonuc="${i}">${a.tur === "dosya" ? im("dosya", 22) : bicimIm(a.bicim, 22)}<span><b>${vur(a.ad, q)}</b> <small>${kac(a.alt)}</small></span>${a.cumle ? `<small class="cumle">“${vur(a.cumle, q)}”</small>` : ""}</button>`;
    $("#kutu").insertAdjacentHTML("beforeend", `<div class="sonuc" id="sonuc" role="region" aria-label="Bu bilgisayarda bulunanlar">${bulunan.length ? bulunan.map(oge).join("") : `<p class="yok">Bu bilgisayarda “${kac(m.trim())}” için bir şey bulunamadı.</p>`}<p class="sonuc-alt">Enter: dosya listesinde bütün sonuçlar</p></div>`);
  }
  const araGit = m => { if (m.trim()) git("dosyalar", { ara: m.trim() }); return false; };

  // ---------- jobs ----------
  function islerHtml() {
    const l = VERI.hatirlatmalar.filter(acikIs).sort((a, b) => a.zaman.localeCompare(b.zaman)), acik = l.filter(h => !h.bitti), biten = l.filter(h => h.bitti);
    const bolum = (ad, x) => x.length ? `<h3>${ad}</h3><ul class="hatirlatmalar">${x.map(h => hatirlatmaSatiri(h)).join("")}</ul>` : "";
    return `${bolum("Geciken", acik.filter(h => kalanGun(h.zaman) < 0))}${bolum("Bugün", acik.filter(h => kalanGun(h.zaman) === 0))}${bolum("Yarın", acik.filter(h => kalanGun(h.zaman) === 1))}${bolum("Sonra", acik.filter(h => kalanGun(h.zaman) > 1))}${acik.length ? "" : `<p class="isler-bos">Kayıtlı iş yok.</p>`}<p class="gun-sonu" id="gunSonu" role="status"></p>${biten.length ? `<details><summary>Tamamlandı (${biten.length})</summary><ul class="hatirlatmalar">${biten.map(h => hatirlatmaSatiri(h)).join("")}</ul></details>` : ""}`;
  }
  function gunSonu() {
    const y = $("#gunSonu"), hepsi = bugunkuler(), bitti = hepsi.length && hepsi.every(h => h.bitti); if (!y) return false;
    const yarin = VERI.hatirlatmalar.filter(h => !h.bitti && kalanGun(h.zaman) === 1).sort((a, b) => a.zaman.localeCompare(b.zaman))[0], saat = yarin && saatYaz(yarin.zaman);
    y.textContent = bitti ? "Bugünün işleri bitti." + (yarin ? ` Yarın ${saat}'${saatEki(saat)} bir iş var.` : "") : "";
    return !!bitti;
  }
  // the row stays where it is until Mim has ticked it, then goes under "Tamamlandı"
  async function bitti(h, dugme) {
    const son = h.bitti && kalanGun(h.zaman) <= 0 && bugunkuler().every(x => x.bitti);
    if (h.bitti && dugme) await Promise.race([mim.yap("bitti", { hedef: dugme }), bekle(2500)]);
    if (!$("#isler")) return;
    const acik = $("#isler details")?.open; $("#isler").innerHTML = islerHtml(); if (acik && $("#isler details")) $("#isler details").open = true; gunSonu(); $("#gunCumle").textContent = gunCumlesi(); takvimCiz();
    if (son && !VERI.oneriler.length && !yaklasanSureler().some(s => kalanGun(s.tarih) <= 0)) mim?.yap("gunBitti");
  }

  // ---------- calendar ----------
  // day code -> { sure, is, liste }: what the markers and the day list show
  function gunKayitlari() {
    const harita = {}, koy = (tarih, k) => { const g = (harita[tarih] ||= { sure: false, is: false, liste: [] }); g[k.tur] = true; g.liste.push(k); };
    for (const s of VERI.sureler) if (!s.bitti && (!s.dosya || dosyaBul(s.dosya))) koy(s.tarih, { tur: "sure", yazi: s.is, ad: s.tur === "durusma" ? "Duruşma" : "Süre", saat: s.saat || "", dosya: s.dosya });
    for (const h of VERI.hatirlatmalar) if (!h.bitti && acikIs(h)) koy(h.zaman.slice(0, 10), { tur: "is", yazi: h.metin, ad: saatYaz(h.zaman), saat: h.zaman.slice(11, 16), dosya: h.dosya });
    for (const g of Object.values(harita)) g.liste.sort((a, b) => (a.tur === b.tur ? a.saat.localeCompare(b.saat) : a.tur === "sure" ? -1 : 1));
    return harita;
  }
  function takvimCiz() {
    const yer = $("#takvim"); if (!yer) return;
    const harita = gunKayitlari(), yil = ay.getFullYear(), ayNo = ay.getMonth(), bos = (ay.getDay() + 6) % 7, sayi = new Date(yil, ayNo + 1, 0).getDate(), bugun = gunKodu(BUGUN);
    let hucre = HAFTA.map(g => `<span class="hf">${g}</span>`).join("") + `<span class="gun-h bosh"></span>`.repeat(bos);
    for (let g = 1; g <= sayi; g++) {
      const kod = gunKodu(new Date(yil, ayNo, g)), k = harita[kod], tatil = tatilMi(kod);
      hucre += `<button type="button" class="gun-h ${kod === bugun ? "bugun" : ""} ${kod === secili ? "secili" : ""} ${kod < bugun ? "ge" : ""} ${haftaSonuMu(kod) || tatil ? "hf-son" : ""}" data-gun="${kod}" aria-pressed="${kod === secili}" ${tatil ? `title="${kac(tatil)}"` : ""} aria-label="${tarihYaz(kod)}${tatil ? ", " + kac(tatil) : ""}${k?.sure ? ", süre var" : ""}${k?.is ? ", iş var" : ""}"><b>${g}</b><span class="im">${k?.sure ? "<i class='s'></i>" : ""}${k?.is ? "<i></i>" : ""}</span></button>`;
    }
    const liste = harita[secili]?.liste || [];
    yer.innerHTML = `<header class="ay-ust"><h2 id="takvimBas">${AYLAR[ayNo]} ${yil}</h2><span class="ay-not"><span><i class="s"></i>Süre</span><span><i></i>İş</span></span>
        <button type="button" class="dugme kare kucuk" data-ay="-1" aria-label="Önceki ay">${im("sol", 18)}</button><button type="button" class="dugme kare kucuk" data-ay="1" aria-label="Sonraki ay">${im("sag", 18)}</button></header>
      <div class="takvim-ic"><div class="ay" style="--hafta:${Math.ceil((bos + sayi) / 7)}">${hucre}</div>
      <div class="gun-detay" aria-live="polite"><div class="gun-detay-bas"><h3>${tarihYaz(secili)}</h3><button type="button" class="dugme bag kucuk" id="gunEkle">${im("ekle", 16)}Ekle</button></div>${liste.length ? `<ul>${liste.map(k => {
        const d = dosyaBul(k.dosya), ic = `<span class="et ${k.tur === "sure" ? "s" : ""}">${kac(k.ad)}</span><span>${kac(k.yazi)} <small>${kac(d?.kisa || "Dosyasız iş")}</small></span>`;
        return `<li>${d ? `<button type="button" class="gun-kayit" data-dosya="${d.id}">${ic}</button>` : `<span class="gun-kayit">${ic}</span>`}</li>`; }).join("")}</ul>` : `<p class="bos-gun">Bu güne işlenmiş bir şey yok.</p>`}</div></div>`;
    sigdir($(".gun-detay ul", yer));
    $("#gunEkle").onclick = () => typeof eklePenceresi === "function" ? eklePenceresi(secili) : hatirlatmaPenceresi({ gun: secili });
  }
  // the day's list shows the rows that fit; the rest become one "N iş daha" link to the Calendar page
  function sigdir(ul) {
    if (!ul) return;
    const kutu = ul.parentElement, alt = () => ul.getBoundingClientRect().bottom - kutu.getBoundingClientRect().bottom, satirlar = [...ul.children];
    if (alt() <= 0) return;
    const daha = document.createElement("li"); daha.innerHTML = `<button type="button" class="daha" data-daha="1"></button>`; ul.append(daha);
    let gizli = 0;
    while (alt() > 0 && satirlar.length > gizli + 1) { satirlar[satirlar.length - 1 - gizli].hidden = true; gizli++; daha.firstChild.textContent = `${gizli} iş daha`; }
    if (!gizli) daha.remove();
  }
  function ayDegis(n) {
    ay = new Date(ay.getFullYear(), ay.getMonth() + n, 1);
    const bugun = gunKodu(BUGUN), buAy = ay.getFullYear() === BUGUN.getFullYear() && ay.getMonth() === BUGUN.getMonth();
    secili = buAy ? bugun : gunKodu(ay); takvimCiz(); $(`[data-ay="${n}"]`)?.focus();
  }

  // ---------- upcoming last days ----------
  function surelerHtml() {
    const l = yaklasanSureler().slice(0, 8); if (!l.length) return `<p class="isler-bos">Önümüzdeki günlerde kayıtlı süre yok.</p>`;
    return `<ul class="yak-liste">${l.map(s => { const d = dosyaBul(s.dosya), k = kalanGun(s.tarih); return `<li ${d ? `class="${d.tur}"` : ""}><button type="button" ${d ? `data-dosya="${d.id}"` : ""}>
      <span class="gun ${acilMi(s.tarih) ? "acil" : ""}">${k === 0 ? "Bugün" : k < 0 ? `${-k} gün geçti` : `${k} gün`}</span><span class="yak-yazi"><b>${kac(s.is)}</b><small>${kac(d?.kisa || "")}${d?.arsiv ? ", arşivde" : ""}, ${kisaTarih(s.tarih)}${s.saat ? ", " + saatYaz(s.saat) : ""}</small></span></button></li>`; }).join("")}</ul>`;
  }

  // ---------- last files ----------
  function sonDosyalar() {
    const sira = acikDosyalar().map((d, i) => ({ d, i })).sort((a, b) => sonSirala(a.d, b.d) || a.i - b.i);
    return sira.slice(0, KART_SAYISI).map(x => x.d);
  }
  const kaldigiYer = d => { const b = d.kaldi && belgeBul(d.kaldi.belge); return b ? `${b.ad}, ${d.kaldi.yer}` : "Henüz bir belge açılmadı"; };
  function dosyaKarti(d) {
    const s = yaklasanSureler(d.id)[0], k = s && kalanGun(s.tarih);
    return `<button class="dosya ${d.tur}" data-dosya="${d.id}"><span class="kulak">${DOSYA_TURLERI[d.tur]}</span><span class="on"><strong>${kac(d.ad)}</strong><span class="yer">${kac(kaldigiYer(d))}</span>${s ? `<span class="ne"><span class="gun ${acilMi(s.tarih) ? "acil" : ""}">${k === 0 ? "Bugün" : k < 0 ? `${-k} gün geçti` : `${k} gün`}</span><small>${kac(s.is)}, ${kisaTarih(s.tarih)}</small></span>` : `<span class="ne"><small>Yaklaşan süre yok</small></span>`}</span><span class="birak-yazi" aria-hidden="true">${kac(d.kisa)} dosyasına bırakın</span></button>`;
  }

  function ciz(kok) {
    if (!yenidenCizim) { ay = new Date(BUGUN.getFullYear(), BUGUN.getMonth(), 1); secili = gunKodu(BUGUN); }
    const bekleyen = VERI.belgeler.filter(b => b.durum === "bekliyor"), arsiv = VERI.dosyalar.filter(d => d.arsiv).length, kullanici = VERI.ayarlar.ad;
    kok.innerHTML = `<div class="ana-sayfa">${HAL.internet ? "" : internetSeridi}
      <section class="karsilama" aria-label="Karşılama"><p class="selam">${kullanici ? `Hoş geldiniz, ${kac(kullanici)}.` : "Hoş geldiniz."}</p><h1 id="gunCumle">${kac(gunCumlesi())}</h1><div id="kutu"></div></section>
      <div class="orta">
        <section class="panel" id="hatirlatmalar" aria-labelledby="hBas"><header><h2 id="hBas">Hatırlatmalar</h2><button class="dugme bag kucuk" id="hatirlatmaEkle">${im("ekle", 16)}Ekle</button></header><div class="panel-kay" id="isler">${islerHtml()}</div></section>
        <section class="panel" id="takvim" aria-labelledby="takvimBas"></section>
        <section class="panel" id="yaklasan" aria-labelledby="yBas"><header><h2 id="yBas">Yaklaşan süreler</h2></header><div class="panel-kay">${surelerHtml()}</div></section>
      </div>
      <section class="son-dosyalar" aria-labelledby="dBas"><header><h2 id="dBas">Son girilen dosyalar</h2>
        ${bekleyen.length ? `<p class="bekleyen-satir">${im("kontrol", 18)}<span>${bekleyen.length === 1 ? `<b>${kac(bekleyen[0].ad)}</b> onayınızı bekliyor.` : `<b>${sayiYaz(bekleyen.length)} belge</b> onayınızı bekliyor.`}</span><button class="dugme bag kucuk" id="kontrolEt">Kontrol et</button></p>` : ""}
        <span class="bosluk"></span><button class="dugme bag" id="hepsi" data-git="dosyalar">Bütün dosyalar (${acikDosyalar().length})</button><button class="dugme ana" id="yeniDosya">${im("ekle", 18)}Yeni dosya</button></header>
        <div class="kartlar">${sonDosyalar().map(dosyaKarti).join("") || `<div class="bos"><h2>Henüz dosya yok</h2><p>Bir dosya açın, belgelerini içine bırakın.</p></div>`}</div></section>
      <p class="ornek-notu">${arsiv ? `<button class="dugme bag kucuk" id="arsivAc">Arşiv (${arsiv})</button>` : ""}<small>Buradaki kişiler ve belgeler uydurmadır.</small><button class="dugme bag kucuk" id="bastan">Baştan başlat</button><button class="dugme bag kucuk" id="haller" aria-haspopup="menu" aria-expanded="false">Örnek hâller</button></p></div>`;

    // Mim starts in the logo, flies to the box once and waits there
    kutu = mimVar() ? Mim.kutu($("#kutu"), { ipucu: "Dosya, belge ya da bir söz yazın", gonder: araGit, adlar: [] }) : null;
    if (kutu) { $(".gonder", kutu.el).textContent = "Ara"; kutu.yaz.addEventListener("input", sonucCiz); kutu.yaz.addEventListener("focus", () => { if (kutu.yaz.value.trim()) sonucCiz(); }); }
    else { $("#kutu").innerHTML = `<form class="duz-kutu"><input class="girdi" aria-label="Ara" placeholder="Dosya, belge ya da bir söz yazın" autocomplete="off"><button class="dugme ana">Ara</button></form>`; const g = $("#kutu input"); kutu = { yaz: g, odak: () => g.focus() }; g.oninput = sonucCiz; $("#kutu form").onsubmit = e => { e.preventDefault(); araGit(g.value); }; }
    mim = mimOlustur({ katman: kok, ev: logoEvi() }); const no = ++sayac;
    requestAnimationFrame(() => { if (no === sayac && kutu.el) mim.tasin(kutu); });
    takvimCiz(); gunSonu();

    $("#yeniDosya").onclick = () => yeniDosyaPenceresi();
    $("#hatirlatmaEkle").onclick = () => hatirlatmaPenceresi({ gun: gunKodu(BUGUN) });
    if ($("#kontrolEt")) $("#kontrolEt").onclick = () => bekleyen.length === 1 ? git("kontrol", { belge: bekleyen[0].id }) : git("belgeler");
    if ($("#arsivAc")) $("#arsivAc").onclick = arsivPenceresi;
    $("#haller").onclick = () => menuAc($("#haller"), [
      { yazi: "Belge ekle", ikon: "yukle", is: () => belgeSec() },
      { yazi: "Örnek belge bırak", ikon: "belge", is: () => belgeAl() },
      { yazi: "Taranmış PDF bırak", ikon: "pdf", is: () => pencere({ baslik: "Bu belgede okunabilir yazı yok.", govde: "<p>Büyük olasılıkla resim olarak taranmış. Saklı resimdeki yazıyı okuyamıyor, bu yüzden belge eklenmedi. Yazısı seçilebilen bir PDF ya da Word hâli varsa onu bırakın.</p>", dugmeler: [{ yazi: "Kapat" }, { yazi: "Başka belge seç", sinif: "ana", is: () => { setTimeout(belgeSec); } }] }) },
      { yazi: "Bir hatırlatmanın zamanı gelsin", ikon: "hatirlatma", is: () => { const h = VERI.hatirlatmalar.find(x => !x.bitti && !x.sure); h ? hatirlatmaCal(h) : haber("Açık hatırlatma yok."); } },
      { yazi: HAL.internet ? "İnterneti kes" : "İnterneti aç", ikon: "uyari", is: () => { HAL.internet = !HAL.internet; ekranCiz(); haber(HAL.internet ? "Bağlantı geldi." : "İnternet kesildi (örnek)."); } }]);
    $("#bastan").onclick = () => pencere({ baslik: "Baştan başlansın mı?", govde: "<p>Açtığınız dosyalar, notlar ve sohbetler silinir, uydurma örnekler geri gelir. Geri alınamaz.</p>", dugmeler: [{ yazi: "Vazgeç", sinif: "ikincil" }, { yazi: "Baştan başlat", sinif: "sil dolu", is: () => { bastanBaslat(); ekranCiz(); haber("Örnekler baştan yüklendi."); } }] });

    kok.onclick = e => {
      const r = e.target.closest("[data-sonuc]"); if (r) return bulunan[r.dataset.sonuc]?.is();
      if (!e.target.closest("#kutu")) $("#sonuc")?.remove();
      const g = e.target.closest("[data-gun]"); if (g) { secili = g.dataset.gun; takvimCiz(); return $(`[data-gun="${secili}"]`)?.focus(); }
      if (e.target.closest("[data-daha]")) return git("takvim", { gun: secili });
      const a = e.target.closest("[data-ay]"); if (a) return ayDegis(+a.dataset.ay);
      const d = e.target.closest("[data-dosya]"); if (d) git("dosya", { id: d.dataset.dosya });
    };
    boyut = () => { cancelAnimationFrame(cizim); cizim = requestAnimationFrame(takvimCiz); }; window.addEventListener("resize", boyut);
    kok.onkeydown = e => { if (e.key === "Escape" && $("#sonuc")) { $("#sonuc").remove(); kutu.odak(); } };
    const temizle = () => $$(".birakiliyor", kok).forEach(x => x.classList.remove("birakiliyor"));
    kok.ondragenter = kok.ondragover = e => {      // enter too: a very quick drop may come before the first "over"
      e.preventDefault(); const k = e.target.closest(".dosya"); if (k?.matches(".birakiliyor")) return; temizle(); k?.classList.add("birakiliyor"); };
    kok.ondragleave = e => { if (!kok.contains(e.relatedTarget)) temizle(); };
    kok.ondrop = e => { e.preventDefault(); const k = e.target.closest(".dosya"); temizle(); belgeAl(k?.dataset.dosya || "", true); };
  }
  function kapat() {
    sayac++; window.removeEventListener("resize", boyut); mim?.kapat(); mim = kutu = null; const k = $("#ekran");
    yenidenCizim = true; setTimeout(() => { yenidenCizim = false; }, 300);       // a redraw (a new job, a moved day) keeps the chosen day; leaving does not
    for (const o of ["onclick", "onkeydown", "ondragenter", "ondragover", "ondragleave", "ondrop"]) k[o] = null;
  }
  EKRANLAR.giris = { baslik: "Saklı", ciz, bitti, kapat };
}
