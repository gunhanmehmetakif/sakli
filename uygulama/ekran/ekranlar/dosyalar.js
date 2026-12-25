// All files in one place: find any file by name, number or by a phrase inside its documents and notes.
// The list, the search and the preview all read VERI; nothing is typed in by hand here.
{
  // ---------- Turkish text matching ----------
  const kucult = s => s.toLocaleLowerCase("tr");
  const duz = s => kucult(s).replace(/ı/g, "i").replace(/ş/g, "s").replace(/ç/g, "c").replace(/ğ/g, "g").replace(/ö/g, "o").replace(/ü/g, "u");
  const iskelet = w => w.replace(/[aeiou]/g, "").replace(/d/g, "t").replace(/b/g, "p").replace(/g/g, "k");   // kaydı ~ kayıt, kitabı ~ kitap
  const kelimeler = s => duz(s).match(/[a-z0-9]+/g) || [];
  // does the written word w belong to the typed word q? "kaydı" finds "kayıt" and "kayıtlarına"; short words must match from the start
  function uyar(w, q) {
    if (w.startsWith(q)) return true;
    const kok = q.length >= 4 && "aeiou".includes(q.at(-1)) ? q.slice(0, -1) : q;   // drop the case ending of the typed word
    if (kok.length >= 3 && w.startsWith(kok)) return true;
    return kok.length >= 3 && iskelet(kok).length >= 3 && w.startsWith(kok.slice(0, 3)) && iskelet(w).startsWith(iskelet(kok));
  }
  const hepsiUyar = (metin, sozler) => { const w = kelimeler(metin); return sozler.every(q => w.some(x => uyar(x, q))); };
  const vurgula = (metin, sozler) => kac(metin).replace(/[\p{L}\p{N}]+/gu, k => sozler.some(q => uyar(duz(k), q)) ? `<mark>${k}</mark>` : k);

  // ---------- state ----------
  const durum = { ara: "", tur: "hepsi", yaklasan: false, arsiv: false, sirala: "hareket", secili: null, tum: new Map() };
  let kok = null, girdi = null;
  const tus = e => tusBas(e);

  // ---------- what a file shows ----------
  const ilkSure = d => yaklasanSureler(d.id)[0] || null;
  const yaklasanMi = d => { const s = ilkSure(d); return !!s && kalanGun(s.tarih) <= 14; };
  const SIRALAMA = {
    hareket: sonSirala,
    sure: (a, b) => (ilkSure(a) ? ilkSure(a).tarih : "9") .localeCompare(ilkSure(b) ? ilkSure(b).tarih : "9") || sonSirala(a, b),
    ad: (a, b) => a.ad.localeCompare(b.ad, "tr")
  };
  const kaldiYaz = d => { const b = d.kaldi && belgeBul(d.kaldi.belge); return b ? `${b.ad}, ${d.kaldi.yer}` : ""; };
  const mimBos = (en = 120) => `<svg class="mim-duran" width="${en}" height="${en * 34 / 96}" viewBox="-48 -17 96 34" aria-hidden="true"><g transform="skewX(-10)"><rect x="-44" y="-15" width="88" height="30" rx="8"/><g class="goz"><rect x="6" y="-7" width="7" height="13" rx="3.500"/><rect x="22" y="-7" width="7" height="13" rx="3.500"/></g></g></svg>`;

  // ---------- opening and changing ----------
  function ac(d, secenek = {}) {
    git("dosya", { id: d.id, ...secenek });
  }
  function arsiveKaldir(d) {
    const gun = d.arsivGunu;
    d.arsiv = true; d.arsivGunu = gunKodu(BUGUN); degisti();
    haber("Dosya arşive kaldırıldı.", () => { d.arsiv = false; d.arsivGunu = gun; degisti(); });
  }
  // the rename window belongs to the file page: open the file and show its menu, whose first item is the rename
  function adiDegistir(d) {
    git("dosya", { id: d.id });
    setTimeout(() => $("#dosyaMenu")?.click(), 250);
  }
  function dosyaMenusu(dugme, d) {
    menuAc(dugme, [
      { yazi: "Aç", ikon: "dosya", is: () => ac(d) },
      ...(d.arsiv ? [] : [{ yazi: "Adını değiştir", ikon: "duzenle", is: () => adiDegistir(d) }]),
      null,
      d.arsiv ? { yazi: "Arşivden çıkar", ikon: "geriAl", is: () => arsivdenCikar(d) } : { yazi: "Arşive kaldır", ikon: "indir", is: () => arsiveKaldir(d) },
      { yazi: "Dosyayı sil", ikon: "sil", sil: true, is: () => dosyaKaldirPenceresi(d) }
    ]);
  }

  // ---------- list ----------
  function satirYaz(d, sozler) {
    const ad = sozler ? vurgula(d.ad, sozler) : kac(d.ad), s = ilkSure(d), kaldi = kaldiYaz(d);
    const sure = s ? `<span class="ds-sure"><b class="gun ${acilMi(s.tarih) ? "acil" : ""}">${kalanYaz(s.tarih)}</b><small>${kac(s.is)} · ${AY_GUN(s.tarih)}</small></span>` : `<span class="ds-yok" aria-label="Süre yok">—</span>`;
    return `<div class="ds-kolon ds-satir ${d.tur}" role="listitem" tabindex="0" data-nav data-id="${kac(d.id)}" aria-label="${kac(d.ad)}, ${DOSYA_TURLERI[d.tur]}${d.no ? ", " + kac(d.no) : ""}">
      <span class="ds-serit"></span>
      <span class="ds-ad"><strong title="${kac(d.ad)}">${ad}${d.arsiv ? '<span class="ds-arsiv-im">Arşiv</span>' : ""}</strong><small>${DOSYA_TURLERI[d.tur]}${d.no ? " · " + kac(d.no) : ""}</small></span>
      ${sure}
      <span class="ds-kaldi" title="${kac(kaldi)}">${kac(kaldi) || '<span class="ds-yok">—</span>'}</span>
      <span class="ds-sayi">${dosyaBelgeleri(d.id).length}</span>
      <span class="ds-son">${sonYaz(d.sonGiris)}</span>
      <button class="dugme kare" data-menu="${kac(d.id)}" aria-haspopup="menu" aria-expanded="false" aria-label="${kac(d.ad)}: işlemler">${im("daha")}</button></div>`;
  }
  function listeCiz() {
    const taban = VERI.dosyalar.filter(d => !!d.arsiv === durum.arsiv);
    const say = t => taban.filter(d => t === "hepsi" || d.tur === t).length;
    const l = taban.filter(d => (durum.tur === "hepsi" || d.tur === durum.tur) && (!durum.yaklasan || yaklasanMi(d))).sort(SIRALAMA[durum.sirala]);
    const cip = (t, yazi) => `<button class="ds-cip ${t}" data-tur="${t}" aria-pressed="${durum.tur === t}">${t === "hepsi" ? "" : "<i></i>"}${yazi}<span class="ds-say">${say(t)}</span></button>`;
    const bos = !VERI.dosyalar.length
      ? `<div class="bos ds-bosluk">${mimBos()}<h2>Henüz dosya yok</h2><p>İlk dosyanızı açın, belgelerini içine bırakın.</p><button class="dugme ana" data-yeni>${im("ekle")}Yeni dosya</button></div>`
      : `<div class="bos ds-bosluk">${mimBos()}<h2>${durum.arsiv ? "Arşivde dosya yok" : "Bu süzgeçte dosya yok"}</h2><p>${durum.yaklasan ? "Seçtiğiniz türde, süresi yaklaşan dosya bulunmuyor." : "Başka bir tür seçin ya da süzgeci kaldırın."}</p><button class="dugme ikincil" id="suzgeciTemizle">Süzgeci kaldır</button></div>`;
    $("#icerik").innerHTML = `
      <div class="ds-suzgec" role="toolbar" aria-label="Süzme ve sıralama">
        ${cip("hepsi", "Hepsi")}${Object.entries(DOSYA_TURLERI).map(([t, y]) => cip(t, y)).join("")}
        <span class="ds-ayrac"></span>
        <button class="ds-cip" id="yaklasan" aria-pressed="${durum.yaklasan}">${im("saat", 16)}Süresi yaklaşan<span class="ds-say">${taban.filter(yaklasanMi).length}</span></button>
        <button class="ds-cip" id="arsiv" aria-pressed="${durum.arsiv}">${im("dosya", 16)}Arşiv<span class="ds-say">${VERI.dosyalar.filter(d => d.arsiv).length}</span></button>
        <label class="ds-sirala"><span>Sırala</span><select class="girdi" id="sirala" aria-label="Sıralama"><option value="hareket">Son açılan</option><option value="sure">Süre</option><option value="ad">Ad</option></select></label>
      </div>
      ${l.length ? `<div class="ds-liste" role="list">
        <div class="ds-kolon ds-bas" aria-hidden="true"><span></span><span>Dosya</span><span>Yaklaşan süre</span><span>Kaldığı yer</span><span class="sag">Belge</span><span>Son açılış</span><span></span></div>
        ${l.map(d => satirYaz(d)).join("")}
        <div class="ds-dip">${l.length} dosya${durum.arsiv ? " arşivde" : ""}</div></div>` : bos}`;
    const odakla = sel => { ciz(); $(sel)?.focus(); };
    $("#sirala").value = durum.sirala;
    $("#sirala").onchange = e => { durum.sirala = e.target.value; odakla("#sirala"); };
    $$("[data-tur]").forEach(b => b.onclick = () => { durum.tur = b.dataset.tur; odakla(`[data-tur="${durum.tur}"]`); });
    $("#yaklasan").onclick = () => { durum.yaklasan = !durum.yaklasan; odakla("#yaklasan"); };
    $("#arsiv").onclick = () => { durum.arsiv = !durum.arsiv; durum.tur = "hepsi"; durum.yaklasan = false; odakla("#arsiv"); };
    $("#suzgeciTemizle")?.addEventListener("click", () => { durum.tur = "hepsi"; durum.yaklasan = false; durum.arsiv = false; ciz(); });
    $("[data-yeni]")?.addEventListener("click", () => yeniDosyaPenceresi());
  }

  // ---------- search: files whose name or number matches, then the places inside documents and notes ----------
  // a line is cut into sentences at ". " before a capital letter, so that "m. 281" and "No: 5" stay whole
  const cumleBol = satir => satir.split(/(?<=[.!?])\s+(?=[A-ZÇĞİÖŞÜ\[])/);
  function yerleriBul(sozler) {
    const gruplar = [];
    for (const d of VERI.dosyalar) {
      const g = [];
      for (const b of dosyaBelgeleri(d.id)) b.metin.forEach((satir, i) => {
        cumleBol(duzYaz(satir.replace(/^# /, ""))).forEach((c, j) => { if (hepsiUyar(c, sozler)) g.push({ d, tur: "belge", b, satir: i, metin: c, anahtar: `${d.id}|b|${b.id}|${i}|${j}` }); });
      });
      for (const n of d.notlar) { const m = duzYaz(n.metin || ""); if (m && hepsiUyar(m, sozler)) g.push({ d, tur: "not", n, metin: m.replace(/\n/g, " "), anahtar: `${d.id}|n|${n.id}` }); }
      if (g.length) gruplar.push(g);
    }
    return gruplar.sort((a, b) => b.length - a.length || SIRALAMA.hareket(a[0].d, b[0].d));
  }
  function yerYaz(y, sozler, gizli) {
    const kim = y.tur === "belge" ? `${bicimIm(y.b.bicim, 16)}<b>${kac(y.b.ad)}</b>${sayfaYaz(y.b, y.satir) ? ` · ${sayfaYaz(y.b, y.satir)}` : ""}` : `${im("not", 16)}<b>Not</b> · ${NOT_TURLERI[y.n.tur] || ""}`;
    return `<button class="ds-yer" data-nav data-yer="${kac(y.anahtar)}" aria-selected="${y.anahtar === durum.secili}" ${gizli ? "hidden" : ""}><span class="ds-kim">${kim}</span><span class="ds-cumle">${vurgula(y.metin, sozler)}</span></button>`;
  }
  const grupYaz = sozler => g => {
    const d = g[0].d, ilk = g.slice(0, 3), kalan = g.slice(3);
    return `<div class="ds-grup ${d.tur}"><div class="ds-grup-bas"><i></i><strong>${kac(d.ad)}</strong><small>${kac(d.no)}${d.no ? " · " : ""}${g.length} yer</small></div>
      ${ilk.map(y => yerYaz(y, sozler)).join("")}${kalan.map(y => yerYaz(y, sozler, true)).join("")}
      ${kalan.length ? `<button class="ds-daha" data-daha>${kalan.length} yer daha göster</button>` : ""}</div>`;
  };
  const miniYaz = (d, sozler, gizli) => `<button class="ds-mini ${d.tur}" data-nav data-ac="${kac(d.id)}" ${gizli ? "hidden" : ""}><span class="ds-serit"></span><span class="ds-ad"><strong>${vurgula(d.ad, sozler)}${d.arsiv ? '<span class="ds-arsiv-im">Arşiv</span>' : ""}</strong><small>${DOSYA_TURLERI[d.tur]}${d.no ? " · " + vurgula(d.no, sozler) : ""}</small></span><span class="ds-git">Aç</span></button>`;
  function aramaCiz(sozler) {
    const dosyalar = VERI.dosyalar.filter(d => hepsiUyar(d.ad + " " + d.no, sozler));
    const gruplar = yerleriBul(sozler), tum = gruplar.flat();
    if (!dosyalar.length && !tum.length) {
      $("#icerik").innerHTML = `<div class="bos ds-bosluk">${mimBos()}<h2>“${kac(durum.ara.trim())}” için sonuç yok</h2><p>Dosya adının ya da numaranın bir parçasını deneyin. Belge içinde aramak için tek bir kelime yeterli.</p><div class="oneri"><button class="dugme ikincil" id="temizle2">Aramayı temizle</button></div></div>`;
      $("#temizle2").onclick = () => { aramayiTemizle(); girdi.focus(); };
      return;
    }
    if (!tum.some(y => y.anahtar === durum.secili)) durum.secili = tum[0]?.anahtar ?? null;
    const ozet = [dosyalar.length ? `<b>${dosyalar.length}</b> dosya` : "", tum.length ? `<b>${tum.length}</b> yerde, <b>${gruplar.length}</b> dosyada` : ""].filter(Boolean).join(" · ");
    $("#icerik").innerHTML = `<div class="ds-sonuc"><div>
        <p class="ds-ozet">${ozet}. Aramayı temizlemek için Esc.</p>
        ${dosyalar.length ? `<section class="ds-blok"><h2>Dosyalar <small>(adı ya da numarası uyan)</small></h2>${dosyalar.map((d, i) => miniYaz(d, sozler, i >= 6)).join("")}${dosyalar.length > 6 ? `<button class="ds-daha" data-daha>${dosyalar.length - 6} dosya daha göster</button>` : ""}</section>` : ""}
        ${tum.length ? `<section class="ds-blok"><h2>Belgelerde ve notlarda geçen yerler</h2>${gruplar.map(grupYaz(sozler)).join("")}</section>` : ""}
      </div><aside id="onizleme" aria-label="Önizleme"></aside></div>`;
    durum.tum = new Map(tum.map(y => [y.anahtar, y]));
    $$("[data-ac]").forEach(b => b.onclick = () => ac(dosyaBul(b.dataset.ac)));
    $$("[data-yer]").forEach(b => b.onclick = () => yerSec(b.dataset.yer));
    $$("[data-daha]").forEach(b => b.onclick = () => { const g = b.closest(".ds-grup, .ds-blok"); $$("[hidden]", g).forEach(y => y.hidden = false); b.remove(); });
    onizlemeCiz();
  }
  function yerSec(anahtar) {
    durum.secili = anahtar;
    $$("[data-yer]").forEach(b => b.setAttribute("aria-selected", b.dataset.yer === anahtar));
    onizlemeCiz();
  }
  function yeriAc(y) { y.tur === "belge" ? ac(y.d, { belge: y.b.id }) : ac(y.d, { not: y.n.id }); }
  function onizlemeCiz() {
    const y = durum.tum.get(durum.secili), alan = $("#onizleme"), sozler = kelimeler(durum.ara);
    if (!y) { alan.className = "ds-onizleme bos-onizleme"; alan.innerHTML = `<p>Belgede ya da notta geçen bir yer seçince burada görünür.</p>`; return; }
    alan.className = "ds-onizleme";
    const bas = y.tur === "belge" ? [bicimIm(y.b.bicim, 26), y.b.ad, `${y.b.sayfa ? sayfaSayisi(y.b) + " · " : ""}${y.d.ad}${sayfaYaz(y.b, y.satir) ? " · bu yer " + sayfaYaz(y.b, y.satir) : ""}`] : [im("not", 26), "Not", `${NOT_TURLERI[y.n.tur] || ""} · ${y.d.ad}`];
    const govde = y.tur === "belge"
      ? y.b.metin.map((s, i) => { const m = duzYaz(s.replace(/^# /, "")), bu = i === y.satir; return s.startsWith("# ") ? `<h3 ${bu ? 'class="bu"' : ""}>${bu ? vurgula(m, sozler) : kac(m)}</h3>` : `<p ${bu ? 'class="bu"' : ""}>${bu ? vurgula(m, sozler) : kac(m)}</p>`; }).join("")
      : `<p class="bu">${vurgula(duzYaz(y.n.metin), sozler).replace(/\n/g, "<br>")}</p>`;
    alan.innerHTML = `<div class="ds-onizleme-bas">${bas[0]}<div><strong>${kac(bas[1])}</strong><small>${kac(bas[2])}</small></div></div>
      <div class="ds-sayfa"><div class="ds-kagit">${govde}</div></div>
      <div class="ds-onizleme-alt"><small>Önizleme bu bilgisayarda hazırlandı.</small><button class="dugme ana" id="onizlemeAc">Dosyayı aç</button></div>`;
    $("#onizlemeAc").onclick = () => yeriAc(y);
    const sayfa = $(".ds-sayfa", alan), bu = $(".bu", alan);
    if (bu) sayfa.scrollTop = bu.offsetTop - sayfa.clientHeight / 3;
  }

  // ---------- screen ----------
  function aramayiTemizle() { durum.ara = ""; girdi.value = ""; durum.secili = null; ciz(); }
  function ciz() {
    const sozler = kelimeler(durum.ara);
    $("#temizle").hidden = !durum.ara; $("#tus").hidden = !!durum.ara;
    if (sozler.length) aramaCiz(sozler); else listeCiz();
  }
  function iskeleKur() {
    kok.innerHTML = `<div class="sayfa-ic">
      <div class="sayfa-bas"><h1>Dosyalar</h1><button class="dugme ana" id="yeni">${im("ekle")}Yeni dosya</button></div>
      <label class="ds-ara">${im("ara")}<input class="girdi" id="ara" type="search" autocomplete="off" spellcheck="false" placeholder="Dosya adı, numara ya da belgelerde geçen bir söz" aria-label="Dosya adı, numara ya da belgelerde geçen bir söz"><span class="ds-tus" id="tus">/</span><button class="ds-temizle" id="temizle" type="button" hidden>Temizle</button></label>
      <p class="ds-ara-not">${im("kilit", 14)}Arama bu bilgisayarda yapılır.</p>
      <div id="icerik"></div></div>`;
    girdi = $("#ara");
    girdi.value = durum.ara;
    girdi.oninput = () => { durum.ara = girdi.value; durum.secili = null; ciz(); };
    $("#temizle").onclick = () => { aramayiTemizle(); girdi.focus(); };
    $("#yeni").onclick = () => yeniDosyaPenceresi();
  }

  // ---------- mouse, drops and keyboard ----------
  const dosyaSatiri = e => { const s = e.target.closest?.(".ds-satir"); return s && !dosyaBul(s.dataset.id)?.arsiv ? s : null; };
  function olaylariKur() {
    kok.onclick = e => {
      const m = e.target.closest("[data-menu]");
      if (m) { dosyaMenusu(m, dosyaBul(m.dataset.menu)); return; }
      const s = e.target.closest(".ds-satir");
      if (s) ac(dosyaBul(s.dataset.id));
    };
    // a document dropped on a row goes into that file; archived files take nothing
    const birakKapat = () => $$(".ds-satir.uzerinde", kok).forEach(s => s.classList.remove("uzerinde"));
    kok.ondragover = e => {
      if (!e.dataTransfer?.types.includes("Files")) return;
      const s = dosyaSatiri(e); e.preventDefault(); birakKapat();
      if (s) s.classList.add("uzerinde");
    };
    kok.ondragleave = e => { if (!kok.contains(e.relatedTarget)) birakKapat(); };
    kok.ondrop = e => {
      const s = dosyaSatiri(e); birakKapat();
      if (!s || !e.dataTransfer?.files.length) return;
      birakKapat(); belgeBirak(e, s.dataset.id);
    };
  }
  const gezilebilir = () => $$("[data-nav]", kok).filter(e => !e.hidden);
  function tusBas(e) {
    const hedef = e.target, aramada = hedef === girdi;
    if (hedef.closest?.("dialog, .menu") || document.querySelector("dialog[open]")) return;
    if (e.key === "/" && !hedef.matches("input, textarea, select, [contenteditable]")) { e.preventDefault(); girdi.focus(); girdi.select(); return; }
    if (e.key === "Escape") {
      if (durum.ara) { e.preventDefault(); aramayiTemizle(); girdi.focus(); }
      else if (aramada) girdi.blur();
      return;
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      const l = gezilebilir(), i = l.indexOf(hedef);
      if (aramada && e.key === "ArrowDown" && l.length) { e.preventDefault(); l[0].focus(); }
      else if (i >= 0) {
        e.preventDefault();
        if (e.key === "ArrowUp" && i === 0) girdi.focus();
        else { const s = l[Math.min(l.length - 1, Math.max(0, i + (e.key === "ArrowDown" ? 1 : -1)))]; s.focus(); s.scrollIntoView({ block: "nearest" }); if (s.dataset.yer) yerSec(s.dataset.yer); }
      }
      return;
    }
    if (e.key === "Enter") {
      if (aramada) { const l = gezilebilir(); if (l.length) { e.preventDefault(); l[0].focus(); } return; }
      if (hedef.matches("[data-menu], [data-daha], #onizlemeAc")) return;
      const satir = hedef.closest(".ds-satir"), yer = hedef.closest("[data-yer]"), mini = hedef.closest("[data-ac]");
      if (satir) { e.preventDefault(); ac(dosyaBul(satir.dataset.id)); }
      else if (yer) { e.preventDefault(); yeriAc(durum.tum.get(yer.dataset.yer)); }
      else if (mini) { e.preventDefault(); ac(dosyaBul(mini.dataset.ac)); }
    }
  }

  EKRANLAR.dosyalar = {
    baslik: "Dosyalar",
    ciz(yeniKok, secenek) {
      kok = yeniKok;
      if (secenek.ara !== undefined) { durum.ara = secenek.ara; durum.secili = null; history.replaceState(null, "", "#dosyalar"); }   // a redraw must not bring the old address option back
      iskeleKur(); olaylariKur(); ciz();
      document.removeEventListener("keydown", tus); document.addEventListener("keydown", tus);
    },
    // a redraw closes and draws at once; only really leaving the page forgets the search
    kapat() { document.removeEventListener("keydown", tus); menuKapat(); setTimeout(() => { if (simdiki !== "dosyalar") durum.ara = ""; }); }
  };
}
