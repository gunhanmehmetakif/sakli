// A file: its board with notes and strings, an open document, and the talk.
// Document open: the talk stands beside it. Board: the talk is a window that moves, resizes, sticks to an edge,
// fills the screen or shrinks. Answers are ready-made samples (hazir in veri.js); the flow is the real one.
{
  const HATIRLA = {};              // for each file, while the page is open: { bak, taslak, gercek, dar }
  const GORULEN = new Set();       // files opened since the page started
  const SUREC = {};                // for each file: the running answer and the waiting messages
  let d, kok, mim, kutu, acikBelge, secili = null, bagla = null, gozcu;
  const h = () => HATIRLA[d.id] ||= { bak: null, taslak: "", gercek: true, dar: "sohbet" };
  const sinirla = (v, a, b) => Math.max(a, Math.min(v, Math.max(a, b)));
  const gorunur = id => simdiki === "dosya" && d?.id === id && kok?.isConnected;

  // ---------- names and labels ----------
  const turu = deger => { for (const b of dosyaBelgeleri(d.id)) for (const x of bilgiler(b)) if (x.deger === deger) return x.tur; return "Diğer"; };
  function tagla(metin) {
    const degerler = Object.keys(etiketler(d.id)).sort((a, b) => b.length - a.length);
    // the type is asked only for a value that is really in the text: a long document has thousands
    return metin.split(DEGER_PARCA).map(p => p[0] === "{" ? p : degerler.reduce((s, v) => !s.includes(v) ? s : s.split(DEGER_PARCA).map(q => q[0] === "{" || !q.includes(v) ? q : q.split(v).join(`{${turu(v)}|${v}}`)).join(""), p)).join("");
  }
  const DEGER_PARCA = /(\{[^{}|]+\|[^{}]+\})/;
  function etiketli(metin, gercek) {
    const e = etiketler(d.id), acik = acikDegerler(d.id);
    return metin.split(DEGER_PARCA).map(p => {
      if (p.includes("⟦")) return p.split(/(⟦[^⟧]+⟧)/).map(q => q[0] === "⟦" ? etiketKarti(q.slice(1, -1)) : kac(q)).join("");
      const m = p.match(/^\{([^{}|]+)\|([^{}]+)\}$/); if (!m) return gor(p);
      const deger = m[2]; if (acik.has(deger)) return gor(deger);
      const ad = `[${e[deger] || (ETIKETLER[m[1]] || "BİLGİ")}]`;
      return `<span class="ad-kart ${gercek ? "gercek-ad" : "ortulu"}" data-g="${kac(deger)}" data-e="${ad}" title="Yapay zekâ bunu ${ad} olarak gördü">${gercek ? gor(deger) : ad}</span>`;
    }).join("");
  }
  function cevir(yer, gercek) {
    const l = $$(".ad-kart", yer); l.forEach(k => k.classList.add("donuyor"));
    setTimeout(() => l.forEach(k => { k.textContent = gercek ? k.dataset.g : k.dataset.e; k.classList.toggle("gercek-ad", gercek); k.classList.toggle("ortulu", !gercek); }), 180);
    setTimeout(() => l.forEach(k => k.classList.remove("donuyor")), 380);
  }

  // ---------- screen ----------
  function ciz(yeniKok, secenek) {
    kok = yeniKok; d = dosyaBul(secenek.id); secili = bagla = null;
    if (!d) { kok.innerHTML = `<div class="sayfa-ic"><div class="bos"><h2>Bu dosya bulunamadı</h2><p>Silinmiş olabilir.</p><button class="dugme ana" data-git="giris">İlk ekrana dön</button></div></div>`; return; }
    acikBelge = dosyaBelgeleri(d.id).find(b => b.id === secenek.belge) || null;
    if (acikBelge && d.kaldi?.belge !== acikBelge.id) d.kaldi = { belge: acikBelge.id, yer: "1. sayfa" };
    if (!d.sohbetler.length) sohbetAc();
    kaydet();
    const son = yaklasanSureler(d.id)[0], n = dosyaBelgeleri(d.id).length;
    kok.innerHTML = `<div class="dosya-ekran ${d.tur}">
      <header class="dosya-bas"><div class="dosya-kulak"><h1>${kac(d.ad)}</h1>${d.no ? `<span class="no">${kac(d.no)}</span>` : ""}</div>${son ? `<button class="son-sure" data-is="sure" title="Süreyi değiştir" ${d.arsiv ? "disabled" : ""}>${sureRozeti(son.tarih)}<span>${kac(son.is)}</span></button>` : d.arsiv ? "" : `<button class="son-sure" data-is="sureEkle">${im("ekle", 16)}<span>Süre ekle</span></button>`}<span class="bosluk"></span>
        <div class="ikili" role="group" aria-label="Görünüm"><button data-is="tahta" aria-pressed="${!acikBelge}">Tahta</button><button data-is="belgeSec" id="belgeSecDugme" aria-haspopup="menu" aria-expanded="false" aria-pressed="${!!acikBelge}">Belge${n ? ` (${n})` : ""}</button></div>
        <button class="dugme kare" data-is="menu" id="dosyaMenu" aria-label="Dosya işlemleri" aria-haspopup="menu" aria-expanded="false">${im("daha")}</button></header>
      ${d.arsiv ? `<div class="serit uyari arsiv-serit"><div>Bu dosya arşivde. Okuyabilirsiniz, değiştirmek için arşivden çıkarın.</div><button class="dugme ana kucuk" data-is="arsivdenCikar">Arşivden çıkar</button></div>` : ""}
      ${HAL.internet ? "" : internetSeridi}
      <div class="dosya-alan ${acikBelge ? "belgeli" : "tahtali"}" id="alan" data-dar="${h().dar}">
        ${acikBelge ? `<div class="ikili dar-secim" role="group" aria-label="Görünen bölüm"><button data-dar="belge" aria-pressed="${h().dar === "belge"}">Belge</button><button data-dar="sohbet" aria-pressed="${h().dar === "sohbet"}">Sohbet</button></div>${belgeHtml()}` : `<section class="tahta" id="tahta" aria-label="Tahta"><div class="dunya" id="dunya"><svg class="ipler" id="ipler" aria-hidden="true"></svg><div id="ogeler"></div></div><div class="tahta-arac"><button class="dugme" data-is="not" ${d.arsiv ? "disabled" : ""}>${im("not")}<span>Not ekle</span></button><button class="dugme" data-is="belgeEkle" id="tahtaBelge" aria-haspopup="menu" aria-expanded="false" ${d.arsiv ? "disabled" : ""}>${im("atas")}<span>Belge ekle</span></button></div><div class="tahta-mercek"><button class="dugme kare" data-is="uzak" aria-label="Uzaklaştır">${im("uzaklas")}</button><button class="dugme kare" data-is="yakin" aria-label="Yakınlaştır">${im("yakinlas")}</button><button class="dugme" data-is="sigdir">Sığdır</button><button class="dugme" data-is="disarida" id="disarida" title="Sıradakini göster" hidden></button></div><div class="bag-serit" id="bagSerit" hidden>Bağlanacak notu veya belgeyi seçin.<button class="dugme kucuk" data-is="bagVazgec">Vazgeç</button></div></section>`}
        ${sohbetHtml()}
      </div></div>`;
    kok.onclick = olay;
    kutuKur();
    mim = mimOlustur({ katman: $("#alan"), ev: mimEvi() });
    sohbetCiz(); bekleyeniCiz();
    if (acikBelge) belgeOlaylari(); else { tahtaCiz(); tahtaOlaylari(); pencereKur(); bakisKur(); }
    if (secenek.not) { const e = $(`[data-oge="${secenek.not}"]`); if (e) { sec(secenek.not); ortala(e); } }
    const donus = !acikBelge && !GORULEN.has(d.id) && d.kaldi && !yaklasanSureler(d.id).some(s => kalanGun(s.tarih) < 0) && $(`[data-oge="b:${d.kaldi.belge}"]`); GORULEN.add(d.id);
    if (ONAYLANAN.belge) {
      const b = belgeBul(ONAYLANAN.belge), e = $(`[data-oge="b:${ONAYLANAN.belge}"]`); delete ONAYLANAN.belge; d.sonOge = "b:" + b.id; kaydet();
      if (e) { ortala(e); e.classList.add("belirdi"); setTimeout(() => e.classList.remove("belirdi"), 1600); } haber(`${b.ad} dosyaya eklendi.${ONAYLANAN.ek || ""}`); delete ONAYLANAN.ek;
    }
    else if (donus && !secenek.not && !BEKLEYEN_SORU[d.id]) mim.yap("kaldiginYer", { hedef: donus });
    const soru = BEKLEYEN_SORU[d.id]; delete BEKLEYEN_SORU[d.id];
    if (soru) setTimeout(() => gorunur(d.id) && gonder(soru), 250);
    else if (!matchMedia("(max-width: 860px)").matches && !document.activeElement?.closest("dialog")) kutu.odak();
  }
  const mimEvi = () => !acikBelge && pencereHali().kucuk ? logoEvi() : kutu.el;       // the talk is his home while it is open
  function kapat() {
    if (kutu && d) h().taslak = kutu.deger;
    mim?.kapat(); gozcu?.disconnect(); gozcu = mim = kutu = null;
    if (kok) kok.onclick = null;
    removeEventListener("keydown", tahtaTus);
  }

  // ---------- open document ----------
  function belgeHtml() {
    const e = etiketler(d.id), g = h().gercek, acik = new Set(acikBelge.acik);
    const satir = m => m.split(DEGER_PARCA).map(p => {
      const x = p.match(/^\{([^{}|]+)\|([^{}]+)\}$/); if (!x) return gor(p);
      if (acik.has(x[2])) return `<span class="acik-bilgi" title="Yapay zekâya açık gidiyor">${gor(x[2])}</span>`;
      const etiket = e[x[2]] || ETIKETLER[x[1]] || "BİLGİ";
      return g ? `<span class="ortulu gercek-hal" title="Yapay zekâ bunu [${etiket}] olarak görür">${gor(x[2])}</span>` : `<span class="ortulu">${etiket}</span>`;
    }).join("");
    const sayfa = sayfaSayisi(acikBelge);
    return `<section class="belge-goster" id="belgeGoster" aria-label="${kac(acikBelge.ad)}"><div class="belge-bas">${bicimIm(acikBelge.bicim)}<div><h2>${kac(acikBelge.ad)}</h2><small>${bilgiler(acikBelge).filter(b => b.gizli).length} bilgi gizli${sayfa ? ", " + sayfa : ""}${acikBelge.ornek ? ", örnek belge" : ""}</small></div><div class="ikili" role="group" aria-label="Belgenin görünümü"><button data-is="giden" aria-pressed="${!g}">Yapay zekâya giden</button><button data-is="gercek" aria-pressed="${g}">Gerçek hali</button></div>${d.arsiv ? "" : `<button class="dugme ikincil kucuk" data-is="gizlenenler">Gizlenenleri düzenle</button>`}<button class="dugme kare" data-is="tahta" aria-label="Belgeyi kapat">${im("kapat")}</button></div>
      <article class="kagit" id="belgeKagit">${metinYok(acikBelge) ? "<p>Bu belgenin metni okunamadı.</p>" : parcaKutulari(parcalar(acikBelge.metin, satir))}</article></section>`;
  }
  function belgeOlaylari() { $("#alan").querySelectorAll("[data-dar]").forEach(b => { b.onclick = () => { h().dar = b.dataset.dar; $("#alan").dataset.dar = b.dataset.dar; $$(".dar-secim button").forEach(x => x.setAttribute("aria-pressed", x === b)); kutu.yenile(); }; }); }

  // ---------- board ----------
  const ogeYeri = id => { const n = d.notlar.find(x => x.id === id); return n ? [n.x, n.y] : d.yerler[id.replace(/^b:/, "")]; };
  const yerYaz = (id, x, y) => { const n = d.notlar.find(q => q.id === id); if (n) { n.x = x; n.y = y; } else d.yerler[id.replace(/^b:/, "")] = [x, y]; };
  function kutular() { return $$("#ogeler > *").map(e => ({ x: e.offsetLeft, y: e.offsetTop, w: e.offsetWidth, h: e.offsetHeight })); }
  // first empty place, row by row
  function bosYer(w = 196, y = 130) {
    const l = kutular();
    // the reminder card and the documents have a place before they are drawn
    if (d.yerler.hatirlatma) l.push({ x: d.yerler.hatirlatma[0], y: d.yerler.hatirlatma[1], w: 264, h: 180 });
    for (const b of dosyaBelgeleri(d.id)) if (d.yerler[b.id]) l.push({ x: d.yerler[b.id][0], y: d.yerler[b.id][1], w: 130, h: 120 });
    const carp = (a, b) => l.some(k => a < k.x + k.w + 24 && a + w + 24 > k.x && b < k.y + k.h + 24 && b + y + 24 > k.y);
    if (h().bak) {
      const g = bakis(), q = bosAlan(), x0 = (q.x - g.x) / g.k + 16, y0 = (q.y - g.y) / g.k + 20, x1 = x0 + q.w / g.k - w - 32, y1 = y0 + q.h / g.k - y - 40;
      for (let b = y0; b < y1; b += 20) for (let a = x0; a < x1; a += 20) if (!carp(a, b)) return [Math.round(a), Math.round(b)];
    }
    for (let b = 60; b < 4000; b += 40) for (let a = 40; a < 1080; a += 40) if (!carp(a, b)) return [a, b];
    return [40, 40];
  }
  const notHtml = n => `<div class="not ${n.tur} oge" data-oge="${n.id}" tabindex="0" role="group" aria-label="${NOT_TURLERI[n.tur]} notu" style="left:${n.x}px;top:${n.y}px;--boy:${n.boy || 1}"><span class="tur">${im({ kisi: "kisi", olay: "takvim", delil: "belge", sure: "sure", soru: "yardim" }[n.tur], 16)}${NOT_TURLERI[n.tur]}${n.ai ? "<em>Yapay zekâ ekledi</em>" : ""}</span><div class="not-yazi">${gercekYaz(n.metin)}</div>${d.arsiv ? "" : `<i class="not-tut" title="Büyütmek için çekin"></i>`}</div>`;
  function tahtaCiz() {
    const belgeler = dosyaBelgeleri(d.id), yer = $("#ogeler"); if (!yer) return;
    yer.innerHTML = d.notlar.map(notHtml).join("");
    for (const b of belgeler) {
      if (!d.yerler[b.id]) d.yerler[b.id] = bosYer(130, 120);
      yer.insertAdjacentHTML("beforeend", `<button class="tahta-belge oge" data-oge="b:${b.id}" style="left:${d.yerler[b.id][0]}px;top:${d.yerler[b.id][1]}px">${bicimIm(b.bicim, 56)}<span class="belge-yazi"><strong>${kac(b.ad)}</strong>${b.ornek ? `<small class="ornek-etiket">Örnek belge</small>` : ""}${d.kaldi?.belge === b.id ? `<small>Kaldığınız yer: ${kac(d.kaldi.yer.replace(" ", "\u00a0"))}</small>` : ""}</span></button>`);
    }
    const isler = VERI.hatirlatmalar.filter(x => x.dosya === d.id).sort((a, b) => a.zaman.localeCompare(b.zaman)), biten = isler.filter(x => x.bitti);
    if (belgeler.length || d.notlar.length || isler.length) {
      if (!d.yerler.hatirlatma) d.yerler.hatirlatma = bosYer(264, 180);
      yer.insertAdjacentHTML("beforeend", `<section class="hatirlatma-kart oge" data-oge="b:hatirlatma" style="left:${d.yerler.hatirlatma[0]}px;top:${d.yerler.hatirlatma[1]}px"><h2>Hatırlatmalar</h2><ul class="hatirlatmalar" ${d.arsiv ? "inert" : ""}>${isler.filter(x => !x.bitti).map(x => hatirlatmaSatiri(x, false)).join("") || "<li>Bu dosyada hatırlatma yok.</li>"}</ul>${biten.length ? `<details><summary>Tamamlandı (${biten.length})</summary><ul class="hatirlatmalar">${biten.map(x => hatirlatmaSatiri(x, false)).join("")}</ul></details>` : ""}<button class="dugme bag kucuk" data-is="hatirlatma" ${d.arsiv ? "disabled" : ""}>${im("ekle", 16)}Hatırlatma ekle</button></section>`);
    } else yer.innerHTML = `<div class="bos tahta-bos"><h2>Bu dosya boş</h2><p>Belge ekleyin ya da sohbette olanı anlatın.</p><button class="dugme ana" data-is="yeniBelge">${im("yukle")}Belge ekle</button></div>`;
    ipCiz(); if (secili) sec(secili); if (h().bak) disaridaCiz();
  }
  function ipCiz() {
    const uc = id => { const e = $(`[data-oge="${id}"]`); return e && [e.offsetLeft + e.offsetWidth / 2, e.offsetTop]; };
    $("#ipler").innerHTML = d.ipler.map(([a, b]) => { const p = uc(a), q = uc(b); if (!p || !q) return ""; const sark = 26 + Math.hypot(p[0] - q[0], p[1] - q[1]) * .06; return `<path d="M${p}Q${(p[0] + q[0]) / 2} ${Math.max(p[1], q[1]) + sark} ${q}"/>`; }).join("");
  }
  const EN_KUCUK = 13 / 14;        // the smallest text of the board is 14, it is never fitted below 13
  const bakis = () => h().bak ||= { x: 0, y: 0, k: 1 };
  function bakisUygula() { const b = bakis(); $("#dunya").style.transform = `translate(${b.x}px,${b.y}px) scale(${b.k})`; const a = 24 * b.k * (b.k < .6 ? 2 : 1), t = $("#dunya").parentElement.style; t.backgroundSize = `${a}px ${a}px`; t.backgroundPosition = `${b.x}px ${b.y}px`; disaridaCiz(); }
  function bakisKur() { if (h().bak) bakisUygula(); else sigdir(); }
  // the part of the board the talk window leaves free
  function bosAlan() {
    const t = $("#tahta"), W = t.clientWidth, H = t.clientHeight, s = $("#sohbet"), ust = 58;
    if (s.hidden || pencereHali().mod !== "yuzen") return { x: 0, y: ust, w: W, h: H - ust };
    const p = pencereHali(), l = [{ x: 0, y: ust, w: W, h: p.y - ust }, { x: 0, y: ust, w: p.x, h: H - ust }, { x: p.x + p.w, y: ust, w: W - p.x - p.w, h: H - ust }];
    return l.sort((a, b) => Math.min(b.w, b.h * 1.8) - Math.min(a.w, a.h * 1.8))[0];
  }
  function sigdir() {
    const l = kutular(); if (!l.length || !$("#tahta").clientWidth) return;
    const x0 = Math.min(...l.map(k => k.x)), y0 = Math.min(...l.map(k => k.y)), x1 = Math.max(...l.map(k => k.x + k.w)), y1 = Math.max(...l.map(k => k.y + k.h)), a = bosAlan();
    const k = sinirla(Math.min((a.w - 40) / (x1 - x0), (a.h - 32) / (y1 - y0)), EN_KUCUK, 1);
    // what does not fit at a readable size starts at its upper left corner; the rest is reached by dragging
    h().bak = { k, x: a.x + Math.max(20, (a.w - (x1 - x0) * k) / 2) - x0 * k, y: a.y + Math.max(16, (a.h - (y1 - y0) * k) / 2) - y0 * k }; bakisUygula();
    const son = $(`[data-oge="${secili || d.sonOge}"]`); if (son) ortala(son);       // the last paper is never left under the talk
  }
  // papers outside the free part of the board: their number is written, a click brings the next one
  function gorunmeyenler() {
    const b = bakis(), a = bosAlan(); return $$("#ogeler > .oge").filter(e => { const x = (e.offsetLeft + e.offsetWidth / 2) * b.k + b.x, y = (e.offsetTop + e.offsetHeight / 2) * b.k + b.y; return x < a.x || x > a.x + a.w || y < a.y || y > a.y + a.h; });
  }
  let disaridaKare = 0;
  function disaridaCiz() {
    cancelAnimationFrame(disaridaKare);
    disaridaKare = requestAnimationFrame(() => { const e = $("#disarida"); if (!e || !d) return; const n = gorunmeyenler().length; e.hidden = !n; e.textContent = `${n} öğe görünmüyor`; });
  }
  function yakinlas(kat, x, y) { const b = bakis(), t = $("#tahta"); x ??= t.clientWidth / 2; y ??= t.clientHeight / 2; const k = sinirla(b.k * kat, .3, 2), o = k / b.k; h().bak = { k, x: x - (x - b.x) * o, y: y - (y - b.y) * o }; bakisUygula(); }
  function ortala(e) { // bring an element into the free part, if it is not already there
    const b = bakis(), a = bosAlan(), sol = e.offsetLeft * b.k + b.x, ust = e.offsetTop * b.k + b.y, w = e.offsetWidth * b.k, y = e.offsetHeight * b.k;
    if (sol >= a.x + 8 && ust >= a.y + 8 && sol + w <= a.x + a.w - 8 && ust + y <= a.y + a.h - 8) return;
    const kay = (bas, boy, a0, en) => boy > en - 40 || bas < a0 + 20 ? a0 + 20 - bas : Math.min(0, a0 + en - 20 - bas - boy);
    b.x += kay(sol, w, a.x, a.w); b.y += kay(ust, y, a.y, a.h); bakisUygula();
  }
  function tahtaOlaylari() {
    const t = $("#tahta"); let s = null;
    t.onpointerdown = e => {
      if (e.button || e.target.closest(".tahta-arac,.tahta-mercek,.bag-serit,.not-arac,textarea,select,.tahta-bos,.hatirlatma-kart button,summary")) return;
      const o = e.target.closest(".oge"); if (e.target.matches(".not-tut")) return notBuyut(e, o); s = { x: e.clientX, y: e.clientY, o, b: { ...bakis() }, yer: o && [o.offsetLeft, o.offsetTop] };
      if (!o) sec(null);
    };
    t.onpointermove = e => {
      if (!s) return; const dx = e.clientX - s.x, dy = e.clientY - s.y;
      if (!s.oynadi) { if (Math.hypot(dx, dy) < 5) return; s.oynadi = true; t.setPointerCapture(e.pointerId); t.classList.add("tasiniyor"); }
      if (s.o && !d.arsiv && !s.o.querySelector("textarea")) { s.o.style.left = s.yer[0] + dx / s.b.k + "px"; s.o.style.top = s.yer[1] + dy / s.b.k + "px"; ipCiz(); aracKoy(); sohbeteTasi(s, e); }
      else { h().bak = { ...s.b, x: s.b.x + dx, y: s.b.y + dy }; bakisUygula(); }
    };
    t.onpointerup = t.onpointercancel = () => {
      const x = s; s = null; t.classList.remove("tasiniyor"); if (!x?.oynadi) return;
      if (x.etiket) { x.o.style.left = x.yer[0] + "px"; x.o.style.top = x.yer[1] + "px"; ipCiz(); aracKoy(); etiketEkle(x.etiket); sohbeteTasi(x); }
      else if (x.o) { yerYaz(x.o.dataset.oge, x.o.offsetLeft, x.o.offsetTop); kaydet(); }
      t.addEventListener("click", e => { e.stopPropagation(); e.preventDefault(); }, { capture: true, once: true }); setTimeout(() => t.dispatchEvent(new Event("click")));   // a drag is not a click
    };
    t.ondblclick = e => { const o = e.target.closest(".not"); if (o) notDuzenle(o.dataset.oge); };
    t.addEventListener("wheel", e => { if (e.target.closest("textarea")) return; e.preventDefault(); const r = t.getBoundingClientRect(); yakinlas(Math.exp(-e.deltaY * .0012), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    t.ondragenter = t.ondragover = e => { e.preventDefault(); t.classList.add("uzerinde"); }; t.ondragleave = () => t.classList.remove("uzerinde");
    t.ondrop = e => { t.classList.remove("uzerinde"); belgeBirak(e, d.id); };
    addEventListener("keydown", tahtaTus);
  }
  // over the talk a small card follows the pointer; letting it go there tags, the paper itself stays on its place
  function sohbeteTasi(s, e) {
    const id = s.o?.dataset.oge, r = $("#sohbet").getBoundingClientRect(), ustunde = e && r.width && id !== "b:hatirlatma" && !kutu.yaz?.disabled && e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom;
    s.etiket = ustunde ? (id.startsWith("b:") ? id : "n:" + id) : null; $("#sohbet").classList.toggle("etiket-hedefi", !!ustunde);
    if (!ustunde) { s.kart?.remove(); s.kart = null; return; }
    if (!s.kart) { s.kart = document.createElement("div"); s.kart.className = "tasinan-etiket"; s.kart.innerHTML = etiketKarti(s.etiket); document.body.append(s.kart); }
    s.kart.style.left = e.clientX + 10 + "px"; s.kart.style.top = e.clientY + 10 + "px";
  }
  // the corner of a note: width and text grow together
  const boyYaz = (o, n, b) => { n.boy = Math.round(sinirla(b, .8, 3) * 100) / 100; o.style.setProperty("--boy", n.boy); ipCiz(); aracKoy(); };
  function notBuyut(e, o) {
    const n = d.notlar.find(x => x.id === o.dataset.oge), tut = e.target, bas = n.boy || 1, x0 = e.clientX, y0 = e.clientY, k = bakis().k, en = o.offsetWidth, boy = o.offsetHeight; e.preventDefault(); e.stopPropagation(); tut.setPointerCapture(e.pointerId);
    tut.onpointermove = m => boyYaz(o, n, bas * Math.max((en + (m.clientX - x0) / k) / en, (boy + (m.clientY - y0) / k) / boy));
    tut.onpointerup = tut.onpointercancel = () => { tut.onpointermove = tut.onpointerup = tut.onpointercancel = null; kaydet(); };
  }
  function tahtaTus(e) {
    if (e.key === "Escape" && bagla) return bagBitir();
    const o = document.activeElement?.closest?.(".oge"); if (!o || document.activeElement !== o || d.arsiv) return;
    const y = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[e.key], id = o.dataset.oge;
    if (y) { e.preventDefault(); const [a, b] = [o.offsetLeft + y[0], o.offsetTop + y[1]]; o.style.left = a + "px"; o.style.top = b + "px"; yerYaz(id, a, b); ipCiz(); aracKoy(); kaydet(); }
    if (e.key === "Enter" && o.matches(".not")) { e.preventDefault(); bagla ? bagKur(id) : secili === id ? notDuzenle(id) : sec(id); }
    if (e.key === "Delete" && o.matches(".not")) notKaldir(id);
    if (["+", "-"].includes(e.key) && o.matches(".not")) { const n = d.notlar.find(x => x.id === id); boyYaz(o, n, (n.boy || 1) + (e.key === "+" ? .1 : -.1)); kaydet(); }
  }
  function sec(id) {
    secili = id; $(".not-arac")?.remove(); $$(".oge.secili").forEach(e => e.classList.remove("secili"));
    const e = id && $(`[data-oge="${id}"]`); if (!e || !e.matches(".not") || d.arsiv) return;
    e.classList.add("secili");
    $("#ogeler").insertAdjacentHTML("afterend", `<div class="not-arac" role="toolbar" aria-label="Not işlemleri"><button class="dugme kucuk" data-is="notDuzenle">${im("duzenle", 16)}Düzenle</button><button class="dugme kucuk" data-is="bagla">${im("bagla", 16)}Bağla</button><button class="dugme kucuk" data-is="notKaldir">Kaldır</button></div>`); aracKoy();
  }
  function aracKoy() { const a = $(".not-arac"), e = secili && $(`[data-oge="${secili}"]`); if (a && e) { const b = bakis(), q = bosAlan(), sag = (q.x + q.w - 12 - b.x) / b.k - a.offsetWidth; a.style.left = Math.min(e.offsetLeft, Math.max(sag, e.offsetLeft - a.offsetWidth)) + "px"; a.style.top = e.offsetTop + e.offsetHeight + 8 + "px"; } }
  function notEkle({ tur = "olay", metin = "", ai = false } = {}) {
    const [x, y] = $("#ogeler") ? bosYer() : [60, 60 + d.notlar.length * 40], n = { id: yeniId(), tur, x, y, metin, ...(ai ? { ai: true } : {}) };
    d.notlar.push(n); d.sonOge = n.id; kaydet(); return n;
  }
  function yeniNot() { const n = notEkle(); tahtaCiz(); const e = $(`[data-oge="${n.id}"]`); ortala(e); notDuzenle(n.id, true); }
  function notDuzenle(id, yeni = false) {
    const n = d.notlar.find(x => x.id === id), e = $(`[data-oge="${id}"]`); if (!n || d.arsiv) return;
    sec(null); e.classList.add("yaziliyor");
    e.innerHTML = `<select class="girdi" aria-label="Notun türü">${Object.entries(NOT_TURLERI).map(([k, a]) => `<option value="${k}" ${k === n.tur ? "selected" : ""}>${a}</option>`).join("")}</select><textarea class="girdi" aria-label="Not" placeholder="Notunuzu yazın">${kac(duzYaz(n.metin))}</textarea><div class="sira-dugme"><button class="dugme ana kucuk">Kaydet</button></div>`;
    const y = $("textarea", e), t = $("select", e); y.focus(); y.setSelectionRange(y.value.length, y.value.length); let bitti = false;
    const bitir = () => {
      if (bitti) return; bitti = true; const m = y.value.trim();
      if (!m && yeni) { d.notlar.splice(d.notlar.indexOf(n), 1); kaydet(); return gorunur(d.id) && tahtaCiz(); }
      if (m) n.metin = tagla(m); n.tur = t.value; delete n.ai; kaydet(); if (!$("#ogeler")) return; tahtaCiz(); sec(n.id);
      if (yeni) mim?.yap("not", { hedef: $(`[data-oge="${n.id}"]`) });
    };
    t.onchange = () => { e.className = `not ${t.value} oge yaziliyor`; };
    $("button", e).onclick = x => { x.stopPropagation(); bitir(); };
    y.onkeydown = x => { x.stopPropagation(); if (x.key === "Escape" || (x.key === "Enter" && !x.shiftKey)) { x.preventDefault(); bitir(); $(`[data-oge="${n.id}"]`)?.focus(); } };
    e.onfocusout = x => { if (!e.contains(x.relatedTarget)) setTimeout(() => { if (!e.contains(document.activeElement)) bitir(); }); };
  }
  function notKaldir(id) {
    const i = d.notlar.findIndex(x => x.id === id), n = d.notlar[i], ipler = d.ipler, dosya = d; if (!n) return;
    d.notlar.splice(i, 1); d.ipler = ipler.filter(([a, b]) => a !== id && b !== id); secili = null; kaydet(); sec(null); tahtaCiz();
    haber("Tahtadan kaldırıldı.", () => { dosya.notlar.splice(i, 0, n); dosya.ipler = ipler; degisti(); });
  }
  function bagBaslat() { bagla = secili; $("#bagSerit").hidden = false; $("#tahta").classList.add("baglaniyor"); }
  function bagBitir() { bagla = null; $("#bagSerit").hidden = true; $("#tahta").classList.remove("baglaniyor"); }
  function bagKur(id) {
    const a = bagla, dosya = d; bagBitir(); if (a === id || id === "b:hatirlatma") return;
    const eski = d.ipler, var_ = eski.find(i => i.includes(a) && i.includes(id));
    d.ipler = var_ ? eski.filter(i => i !== var_) : [...eski, [a, id]]; kaydet();
    if (var_) ipCiz(); else mim.yap("bagla", { hedefler: [$(`[data-oge="${a}"]`), $(`[data-oge="${id}"]`)], her: () => { if ($("#ipler")) ipCiz(); } });
    haber(var_ ? "Bağ kaldırıldı." : "Bağlandı.", () => { dosya.ipler = eski; kaydet(); if (gorunur(dosya.id) && $("#ipler")) ipCiz(); });
  }

  // ---------- tagging a document or a note in the message ----------
  // In the box it is plain text, "@Bilirkişi raporu"; in the stored message ⟦b:rapor⟧, drawn as a small card.
  const notAdi = n => { const m = duzYaz(n.metin).split("\n")[0]; return m.length > 34 ? m.slice(0, 34).replace(/\s+\S*$/, "") + "…" : m; };
  const etiketlenecekler = () => [...dosyaBelgeleri(d.id).map(b => ({ id: "b:" + b.id, ad: b.ad, ikon: b.bicim, alt: sayfaSayisi(b) })), ...d.notlar.filter(n => n.metin).map(n => ({ id: "n:" + n.id, ad: notAdi(n), ikon: "not", alt: NOT_TURLERI[n.tur] + " notu" }))];
  const etiketYaz = metin => etiketlenecekler().sort((a, b) => b.ad.length - a.ad.length).reduce((s, x) => s.split("@" + x.ad).join(`⟦${x.id}⟧`), metin);
  const etiketBul = id => etiketlenecekler().find(x => x.id === id);
  const etiketDuz = metin => metin.replace(/⟦([^⟧]+)⟧/g, (_, id) => "@" + (etiketBul(id)?.ad || "kaldırılmış öğe"));
  function etiketKarti(id) {
    const x = etiketBul(id); if (!x) return `<span class="etiket-kart yok">Kaldırılmış öğe</span>`;
    return `<button class="etiket-kart" data-etiket="${id}">${bicimIm(x.ikon, 18)}<span>${kac(x.ad)}</span></button>`;
  }
  // puts the tag at the caret, or in place of the "@..." that is being written
  function etiketEkle(id, bas = kutu.yaz.selectionStart, son = kutu.yaz.selectionEnd) {
    const x = etiketBul(id), y = kutu.yaz; if (!x || y.disabled) return;
    const once = y.value.slice(0, bas), bosluk = once && !/\s$/.test(once) ? " " : "", ek = `${bosluk}@${x.ad} `;
    kutu.deger = once + ek + y.value.slice(son).replace(/^ /, ""); kutu.odak(); y.setSelectionRange(once.length + ek.length, once.length + ek.length); kutu.yenile();
  }
  function etiketKur() {
    const y = kutu.yaz, l = $("#etiketListe"); if (!y) return; let bas = -1, i = 0, bulunan = [];
    const kapa = () => { bas = -1; l.hidden = true; y.removeAttribute("aria-activedescendant"); };
    const sec_ = n => { i = (n + bulunan.length) % bulunan.length; $$("button", l).forEach((b, k) => { b.setAttribute("aria-selected", k === i); if (k === i) { b.scrollIntoView({ block: "nearest" }); y.setAttribute("aria-activedescendant", b.id); } }); };
    const al = n => { const b = bas; kapa(); etiketEkle(bulunan[n].id, b, y.selectionStart); };
    const bak = () => {
      const m = y.value.slice(0, y.selectionStart).match(/(^|\s)@([^@\n]{0,30})$/); if (!m || y.selectionStart !== y.selectionEnd) return kapa();
      const ara = m[2].toLocaleLowerCase("tr"); bulunan = etiketlenecekler().filter(x => x.ad.toLocaleLowerCase("tr").includes(ara)).slice(0, 8);
      if (!bulunan.length || bulunan.some(x => m[2] === x.ad + " ")) return kapa();
      bas = y.selectionStart - m[2].length - 1; l.hidden = false;
      l.innerHTML = bulunan.map((x, k) => `<button type="button" role="option" id="et${k}" data-k="${k}">${bicimIm(x.ikon, 20)}<span>${kac(x.ad)}</span><small>${x.alt}</small></button>`).join(""); sec_(0);
    };
    y.addEventListener("input", bak); y.addEventListener("click", bak); y.addEventListener("blur", () => setTimeout(() => { if (document.activeElement !== y) kapa(); }, 150));
    $("#kutu").addEventListener("keydown", e => {        // before the box itself sends on Enter
      if (bas < 0) return; const yon = { ArrowDown: 1, ArrowUp: -1 }[e.key];
      if (yon) sec_(i + yon); else if (e.key === "Enter" || e.key === "Tab") al(i); else if (e.key === "Escape") kapa(); else return;
      e.preventDefault(); e.stopPropagation();
    }, true);
    l.onpointerdown = e => { const b = e.target.closest("button"); if (b) { e.preventDefault(); al(Number(b.dataset.k)); } };
  }

  // ---------- talk ----------
  const sohbet = () => d.sohbetler.find(s => s.id === d.acikSohbet) || d.sohbetler[0];
  function sohbetAc(ilk) { const bos = d.sohbetler.find(s => !s.mesajlar.length); const s = !ilk && bos || { id: yeniId(), ad: "Yeni sohbet", zaman: simdiKodu(), dolu: 4, model: VERI.ayarlar.model, mesajlar: ilk ? [ilk] : [] }; if (s !== bos) d.sohbetler.unshift(s); d.acikSohbet = s.id; return s; }
  const simdiKodu = () => { const s = new Date(); return `${gunKodu(BUGUN)}T${iki(s.getHours())}:${iki(s.getMinutes())}`; };
  const sohbetHtml = () => `<div class="ayrac" id="ayrac" role="separator" tabindex="0" aria-label="Sohbetin boyu"></div><section class="sohbet" id="sohbet" aria-label="Sohbet"><header class="sohbet-bas" id="sohbetBas" ${acikBelge ? "" : `tabindex="0" title="Taşımak için sürükleyin"`}>${acikBelge ? "" : `<span class="tutamak" aria-hidden="true">${im("surukle", 16)}</span>`}<h2 id="sohbetAd"></h2><span class="dolu" id="dolu"></span><button class="anahtar kucuk-anahtar" role="switch" data-is="gidenHali" aria-checked="${!!h().giden}" aria-label="Yapay zekâya giden hali" title="Yapay zekâya giden hali"><span class="uzun">Yapay zekâya giden hali</span><span class="kisa">Giden hali</span><i></i></button><button class="dugme kare kucuk ipucu alta" data-ipucu="Geçmiş konuşmalar" data-is="gecmis" id="gecmis" aria-label="Geçmiş konuşmalar" aria-haspopup="menu" aria-expanded="false">${im("gecmis")}</button><button class="dugme kare kucuk ipucu alta" data-ipucu="Yeni sohbet" data-is="yeniSohbet" aria-label="Yeni sohbet">${im("yeniSohbet")}</button></header>
    <div class="mesajlar" id="mesajlar"><div id="liste" aria-live="polite"></div><div id="bekleyen"></div></div>
    <footer class="yazma"><div class="yazma-alt"><div id="kutu"></div><button class="model" id="model" data-is="model" aria-haspopup="menu" aria-expanded="false" title="Yapay zekâyı değiştir"></button></div><div class="menu etiket-liste" id="etiketListe" role="listbox" aria-label="Belge veya not etiketle" hidden></div></footer></section>
    ${acikBelge ? "" : `<button class="dugme ana sohbet-ac" id="sohbetAc" data-is="sohbetAc" hidden>${im("sohbet")}Sohbeti aç</button><div class="yaslan" id="yaslan" hidden></div><div class="yer-sec" id="yerSec"><svg class="kabarti" viewBox="0 0 120 26" aria-hidden="true"><path class="dolgu" d="M0 25C30 25 30 1 60 1S90 25 120 25V26H0z"/><path class="hat" d="M0 25C30 25 30 1 60 1S90 25 120 25"/></svg><div class="tepsi"></div><button class="yer-dugme" id="yerDugme" aria-label="Sohbet penceresinin yeri" aria-expanded="false"></button><div id="yelpaze"></div></div>`}`;

  function kutuKur() {
    const adlar = () => { const acik = acikDegerler(d.id); return Object.entries(etiketler(d.id)).filter(([deger]) => !acik.has(deger)).map(([deger, e]) => ({ d: deger, e })); };
    if (mimVar()) kutu = Mim.kutu($("#kutu"), { ipucu: "Bu dosya hakkında yazın", gonder: m => gonder(m), adlar });
    else {   // plain box while mim.js is missing
      $("#kutu").innerHTML = `<form class="yalin-kutu"><textarea class="girdi" aria-label="Mesajınız" placeholder="Bu dosya hakkında yazın"></textarea><button class="dugme ana">Gönder</button></form>`;
      const f = $("#kutu form"), yaz = $("textarea", f), yolla = () => { const m = yaz.value.trim(); if (m && gonder(m) !== false) yaz.value = ""; };
      f.onsubmit = e => { e.preventDefault(); yolla(); }; yaz.onkeydown = e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); yolla(); } };
      kutu = { el: f, odak: () => yaz.focus(), yenile() {}, kapat: v => { yaz.disabled = v; }, get deger() { return yaz.value; }, set deger(m) { yaz.value = m; } };
    }
    kutu.el.insertAdjacentHTML("afterbegin", `<button type="button" class="atas" data-is="atas" id="atas" aria-label="Belge ekle" title="Belge ekle" aria-haspopup="menu" aria-expanded="false" ${d.arsiv ? "disabled" : ""}>${im("atas")}</button>`);
    etiketKur();
    if (h().taslak) kutu.deger = h().taslak;
    if (d.arsiv) kutu.kapat(true);
  }
  // ready questions: not asked yet; when two documents know the same one, the button names the document and tags it
  function oneriler() {
    if (gercekVar(d.id)) return [];             // a ready question is never made up beside a real document
    const l = dosyaBelgeleri(d.id).flatMap(b => b.hazir.map(x => ({ soru: x.soru, b }))).reverse(), sorulan = new Set();
    sohbet().mesajlar.forEach((m, i, hepsi) => { if (m.kim !== "ben") return; const kaynak = m.metin.match(/⟦b:([^⟧]+)⟧/)?.[1] || hepsi[i + 1]?.kaynak?.[0]?.[0]; sorulan.add(kaynak + "|" + duzYaz(m.metin).replace(/⟦[^⟧]+⟧/g, "").trim()); });
    return l.filter(x => !sorulan.has(x.b.id + "|" + x.soru)).slice(0, 3).map(x => { const cift = l.some(y => y !== x && y.soru === x.soru); return { soru: x.soru, belge: cift ? x.b.ad : "", gider: cift ? `@${x.b.ad} ${x.soru}` : x.soru }; });
  }
  function mesajHtml(m, i) {
    const gercek = !h().giden;
    // a question never waits in silence: it is being answered, it is in the queue, or it says that no answer came
    const surec = SUREC[d.id], l = sohbet().mesajlar, sirada = !!surec?.kuyruk.some(x => x.m === m), cevapsiz = m.kim === "ben" && !m.gitmedi && !sirada && surec?.soru !== m && l[i + 1]?.kim !== "yz";
    if (m.kim === "ben") return `<div class="tur-ben"><div class="balon ${m.gitmedi ? "hal-hata" : ""}" data-m="${i}">${etiketli(m.metin, gercek)}</div>${sirada ? `<p class="sirada">Sırada, önceki cevap hazırlanıyor <button class="dugme bag kucuk" data-is="siraDuzenle" data-i="${i}">Düzenle</button><button class="dugme bag kucuk" data-is="siraCikar" data-i="${i}">Çıkar</button></p>` : ""}${m.gitmedi ? `<div class="serit hata"><div>${m.gitmedi === "oturum" ? "<strong>Claude oturumunuz kapanmış.</strong>Mesajınız gönderilmedi, burada duruyor." : "<strong>İnternet bağlantısı yok, mesaj gönderilmedi.</strong>Yazdığınız duruyor. Bağlantı gelince yeniden gönderin."}</div>${m.gitmedi === "oturum" && !VERI.ayarlar.bagli ? `<button class="dugme ikincil kucuk" data-git="ayarlar">Claude'a bağlan</button>` : `<button class="dugme ikincil kucuk" data-is="yenidenGonder" data-i="${i}">Yeniden gönder</button>`}</div>` : ""}${cevapsiz ? `<div class="durdu">Cevap gelmedi. Sorunuz duruyor. <button class="dugme ikincil kucuk" data-is="yenidenGonder" data-i="${i}">Yeniden sor</button></div>` : ""}</div>`;
    if (m.durdu) return `<div class="durdu">Durdurdunuz. Sorunuz duruyor. <button class="dugme ikincil kucuk" data-is="yenidenSor" data-i="${i}">Yeniden sor</button><button class="dugme bag kucuk" data-is="duzenleSor" data-i="${i}">Düzenle</button></div>`;
    const kaynak = (m.kaynak || []).filter(([b]) => belgeBul(b)), oneri = VERI.oneriler.find(o => o.id === m.oneri), kanun = VERI.kutuphane.find(k => k.id === m.kanun);
    return `<div class="cevap" data-m="${i}">${m.hazir || d.ornek ? `<small class="ornek-etiket">Örnek cevap, hazır yazılmıştır</small>` : ""}${m.metin.map(p => `<p>${etiketli(p, gercek && !m.yeni)}</p>`).join("")}${m.ornek ? "" : `<div class="kaynaklar">${kaynak.map(([b, y]) => `<button class="dugme ikincil kucuk" data-kaynak="${b}">${bicimIm(belgeBul(b).bicim, 18)}${kac(belgeBul(b).ad)}, ${kac(y)}</button>`).join("")}${kanun ? `<button class="dugme ikincil kucuk" data-git="kutuphane">${im("kutuphane", 18)}${kac(kanun.ad)}</button>` : ""}${kaynak.length ? "<small>Kaynağı açıp kontrol edin.</small>" : "<small>Bu cevapta belge kaynağı yok.</small>"}</div>`}
      ${oneri ? oneriKarti(oneri) : ""}${m.ornek ? "" : `<div class="cevap-is"><button class="dugme kucuk" data-is="kopyala" data-i="${i}">${im("kopyala", 16)}Kopyala</button>${d.arsiv ? "" : `<button class="dugme kucuk" data-is="tahtaya" data-i="${i}">${im("not", 16)}Tahtaya ekle</button><button class="dugme kucuk" data-is="taslak" data-i="${i}">${im("taslak", 16)}Taslak yap</button>`}</div>`}</div>`;
  }
  const modeli = () => MODELLER[sohbet().model] ? sohbet().model : VERI.ayarlar.model;
  function sohbetCiz(altaIn = true) {
    const s = sohbet(), l = $("#liste"); if (!l) return; const belgeVar = dosyaBelgeleri(d.id).length, gercekli = gercekVar(d.id);
    const n = new Set(dosyaBelgeleri(d.id).flatMap(b => bilgiler(b).filter(x => x.gizli).map(x => x.deger))).size;
    $("#sohbetAd").textContent = s.ad; $("#sohbetAd").title = s.ad; $("#model").textContent = MODELLER[modeli()].split(",")[0];
    $("#dolu").innerHTML = `<i style="--d:${s.dolu}%"></i>%${s.dolu}`; $("#dolu").title = `Yapay zekânın belleği %${s.dolu} dolu`;
    const hazir = oneriler().map(x => `<button class="dugme ikincil" data-soru="${kac(x.gider)}">${kac(x.soru)}${x.belge ? `<small>${kac(x.belge)}</small>` : ""}</button>`).join("");
    l.innerHTML = `<p class="gizli-sayi"><small>${belgeVar ? `${n} bilgi gizli` : "Bu dosyada henüz belge yok"}</small></p>` + (s.mesajlar.length ? s.mesajlar.map(mesajHtml).join("") + (hazir && !SUREC[d.id] && !d.arsiv ? `<div class="oneriler">${hazir}</div>` : "") : `<div class="cevap"><p>${belgeVar && gercekli ? "Gerçek sohbet sonraki sürümde." : belgeVar ? "Belge hazır. Ne öğrenmek istersiniz?" : "Gerçek sohbet sonraki sürümde. Uydurma bir belge ekleyip hazır sorularını deneyebilirsiniz."}</p>${d.arsiv ? "" : `<div class="oneriler">${belgeVar ? hazir : `<button class="dugme ikincil" data-is="yeniBelge">${im("yukle")}Belge ekle</button>`}</div>`}</div>`)
      + (s.dolu >= 80 && !s.surdur && !d.arsiv ? `<div class="serit uyari"><div><strong>Bu sohbet dolmak üzere: %${s.dolu}.</strong>Özetleyip yeni sohbette sürdürebiliriz. Bu sohbet geçmişte kalır.</div><button class="dugme ikincil kucuk" data-is="ozetle">Özetle, yeni sohbete geç</button><button class="dugme kucuk" data-is="surdur">Burada sürdür</button></div>` : "");
    if (altaIn) altaKay();
  }
  const altaKay = () => { const m = $("#mesajlar"); if (m) m.scrollTop = m.scrollHeight; };
  // the waiting row is kept apart, so Mim's seat is not drawn again under him
  function bekleyeniCiz() {
    const s = SUREC[d.id], y = $("#bekleyen"); if (!y) return;
    if (!s || s.ara || s.sohbet !== sohbet().id) { y.innerHTML = ""; return; }
    if (!$(".bekleme", y)) { y.innerHTML = `<div class="bekleme"><div class="koltuk-yeri" id="koltuk"></div><button class="dugme ikincil kucuk" data-is="durdur">${im("durdur", 16)}Durdur</button></div>`; if (!mimVar()) $("#koltuk").innerHTML = `<span class="mim-soz">${kac(s.soz)}</span>`; altaKay(); }
    if (s.is) mim.yap("dusun", { hedef: $("#koltuk"), metin: s.soz });
  }

  const sozler = m => new Set(duzYaz(etiketDuz(m)).toLocaleLowerCase("tr").split(/[^\p{L}]+/u).filter(x => x.length > 3).map(x => x.slice(0, 5)));
  // without a tag the newest document that knows the question answers
  function hazirCevap(soru) {
    if (gercekVar(d.id)) return null;
    const a = sozler(soru); let en = null, puan = 0;
    const secilen = dosyaBelgeleri(d.id).filter(b => soru.includes(`⟦b:${b.id}⟧`));       // tagged documents are asked first
    for (const b of secilen.length ? secilen : dosyaBelgeleri(d.id)) for (const x of b.hazir) { const s = sozler(x.soru), ortak = [...s].filter(k => a.has(k)).length / s.size; if (ortak && ortak >= puan) { puan = ortak; en = { ...x, belge: b }; } }
    return puan >= .5 ? en : null;
  }
  function gonder(metin) {
    if (d.arsiv) return false;
    const s = sohbet(), m = { kim: "ben", metin: tagla(etiketYaz(metin)) };
    if (!s.mesajlar.length) s.ad = metin.slice(0, 80);
    s.mesajlar.push(m); h().taslak = "";
    if (innerWidth > 860) kutu.odak();       // a click on a ready question must not take the keyboard away
    if (!HAL.internet) { m.gitmedi = "internet"; kaydet(); sohbetCiz(); return; }
    const surec = SUREC[d.id];
    if (surec) { surec.kuyruk.push({ s, m }); kaydet(); sohbetCiz(); return; }
    kaydet(); yurut(d, s, m, []);
  }
  // one answer from sending to the end; the screen may be left and opened again meanwhile
  async function yurut(dosya, s, m, kuyruk, siradan = false) {
    const is = SUREC[dosya.id] = { sohbet: s.id, soru: m, kuyruk, durdu: false, soz: "Bir düşüneyim.", is: "" }, burada = () => gorunur(dosya.id) && sohbet() === s, bosta = () => is.durdu || SUREC[dosya.id] !== is || !VERI.dosyalar.includes(dosya);
    let x = null;
    if (burada()) {
      x = hazirCevap(m.metin); sohbetCiz();
      const balon = $$("#liste .balon").at(-1); if (!siradan) mim.yap("tasi", { hedef: balon });
      await bekle(700); if (bosta()) return;
      if (burada()) { bekleyeniCiz(); mim.yap("dusun", { hedef: $("#koltuk") }); }
    }
    await bekle(1100); if (bosta()) return;
    is.is = x?.is || "dusun";
    if (x) is.soz = { oku: `${x.belge.ad} belgesine bakıyorum.`, ara: "Belgelerde arıyorum.", karsilastir: "İki belgeyi karşılaştırıyorum.", kanun: `${VERI.kutuphane.find(k => k.id === x.kanun)?.ad || "Kanun"} metnine bakıyorum.` }[x.is] || is.soz;
    if (burada()) { if ($("#koltuk .mim-soz")) $("#koltuk .mim-soz").textContent = is.soz; mimIsi(x, is); }
    await bekle(x ? 3000 : 900); if (bosta()) return;
    const cevap = cevapYaz(dosya, x, m); s.mesajlar.splice(s.mesajlar.indexOf(m) + 1, 0, cevap.mesaj); s.dolu = Math.min(98, s.dolu + 7);
    if (kuyruk.length) SUREC[dosya.id] = { kuyruk, ara: true }; else delete SUREC[dosya.id];      // while a question waits, a new one goes behind it
    kaydet();
    if (burada()) {
      if ($("#bekleyen")) $("#bekleyen").innerHTML = ""; sohbetCiz();
      const not = cevap.not && $("#ogeler") ? notGoster(cevap.not) : null;
      if (not) mim.yap("not", { hedef: not }); else mim.eve();
      if (cevap.not && !not) haber("Yapay zekâ 1 not ekledi.", () => git("dosya", { id: dosya.id, not: cevap.not.id }), "Göster");
      setTimeout(() => { delete cevap.mesaj.yeni; kaydet(); const e = burada() && $(`#liste .cevap[data-m="${s.mesajlar.indexOf(cevap.mesaj)}"]`); if (e && !h().giden) cevir(e, true); }, 1400);
    } else { delete cevap.mesaj.yeni; kaydet(); }
    if (SUREC[dosya.id]?.ara) { await bekle(1700); siradakiniYurut(dosya, kuyruk); }
  }
  function siradakiniYurut(dosya, kuyruk) {
    const n = kuyruk.shift(); if (!n || !VERI.dosyalar.includes(dosya)) { if (SUREC[dosya.id]?.kuyruk === kuyruk) delete SUREC[dosya.id]; return; }
    yurut(dosya, n.s, n.m, kuyruk, true);
  }
  // the shape of Mim follows the job; he goes to the papers only when they are on the screen
  function mimIsi(x, is) {
    const kart = id => { const e = $(`[data-oge="b:${id}"]`); if (!e) return null; const r = e.getBoundingClientRect(), t = $("#tahta").getBoundingClientRect(), s = $("#sohbet").getBoundingClientRect(), y = [r.x + r.width / 2, r.y + r.height / 2]; return y[0] > t.left && y[0] < t.right && y[1] > t.top + 40 && y[1] < t.bottom && !(y[0] > s.left && y[0] < s.right && y[1] > s.top && y[1] < s.bottom) ? e : null; };
    const koltuk = $("#koltuk"), metin = is.soz; if (!x) return mim.yap("dusun", { hedef: koltuk, metin });
    const belge = kart(x.belge.id) || (acikBelge === x.belge && $("#belgeKagit").offsetWidth ? $("#belgeKagit") : null), kartlar = dosyaBelgeleri(d.id).map(b => kart(b.id)).filter(Boolean);
    if (x.is === "ara" && kartlar.length) return mim.yap("ara", { hedef: kart(x.belge.id), hedefler: kartlar, metin });
    if (x.is === "karsilastir" && kartlar.length > 1) return mim.yap("karsilastir", { hedefler: [belge || kartlar[0], kartlar.find(k => k !== belge)], metin });
    if (x.is === "oku" && belge) return mim.yap("oku", { hedef: belge, metin });
    mim.yap("dusun", { hedef: koltuk, metin });
  }
  function cevapYaz(dosya, x, m) {
    if (!x) {
      const belgeVar = dosyaBelgeleri(dosya.id).length;
      if (gercekVar(dosya.id)) return { mesaj: { kim: "yz", ornek: true, metin: ["Gerçek sohbet sonraki sürümde."] } };
      if (belgeVar) return { mesaj: { kim: "yz", ornek: true, metin: ["Gerçek sohbet sonraki sürümde. Şimdilik yalnız örnek belgelerdeki hazır sorular cevaplanır; alttakilerden birini deneyebilirsiniz."] } };
      return { mesaj: { kim: "yz", ornek: true, metin: ["Gerçek sohbet sonraki sürümde. Şimdilik uydurma bir belge ekleyip onun hazır sorularını deneyebilirsiniz."] } };
    }
    const mesaj = { kim: "yz", yeni: true, hazir: true, metin: x.cevap, kaynak: [[x.belge.id, x.kaynak]], ...(x.kanun ? { kanun: x.kanun } : {}) };
    if (x.sure && !VERI.oneriler.some(o => o.dosya === dosya.id && o.is === x.sure.is && o.tarih === x.sure.tarih) && !VERI.sureler.some(s => s.dosya === dosya.id && s.is === x.sure.is && s.tarih === x.sure.tarih && s.kaynak === `${x.belge.ad}, ${x.kaynak}`)) { const o = { id: yeniId(), dosya: dosya.id, ...x.sure, tebligKaynak: `${x.belge.ad}, ${x.kaynak}` }; VERI.oneriler.push(o); mesaj.oneri = o.id; }
    const ayni = x.not && dosya.notlar.some(n => n.metin === x.not.metin);
    return { mesaj, not: x.not && !ayni ? notKoy(dosya, { ...x.not, ai: true }) : null };
  }
  function notKoy(dosya, n) { const once = d; d = dosya; const yeni = notEkle(n); d = once; return yeni; }
  function notGoster(n) { tahtaCiz(); const e = $(`[data-oge="${n.id}"]`); if (!e) return null; ortala(e); return e; }
  function durdur() {
    const is = SUREC[d.id]; if (!is || is.ara) return; is.durdu = true; delete SUREC[d.id]; const s = sohbet();
    s.mesajlar.splice(s.mesajlar.indexOf(is.soru) + 1, 0, { kim: "yz", durdu: true, metin: [] }); $("#bekleyen").innerHTML = ""; mim.eve();
    kaydet(); sohbetCiz(); kutu.odak(); siradakiniYurut(d, is.kuyruk);
  }

  // ---------- talk window on the board ----------
  const EN_AZ = { w: 340, h: 300 }, YERLER = { sol: ["yaslaSol", "Sola yasla"], alt: ["yaslaAlt", "Alta yasla"], sag: ["yaslaSag", "Sağa yasla"], tam: ["tamEkran", "Tam ekran"], yuzen: ["yuzen", "Yüzdür"], kucuk: ["kucult", "Küçült"] };
  function pencereHali() {
    const a = $("#alan"), W = a.clientWidth, H = a.clientHeight;
    const p = VERI.sohbetPenceresi ||= { mod: "yuzen", once: "yuzen", w: 470, h: Math.min(620, H - 32), x: W - 486, y: 16, yan: 440, alt: 330, kucuk: false };
    return innerWidth < 860 && p.mod !== "tam" ? { ...p, mod: "alt", alt: Math.min(p.alt, H * .62), dar: true } : p;
  }
  function pencereUygula(sigsin) {
    const a = $("#alan"), s = $("#sohbet"); if (!s || acikBelge) return;
    const p = pencereHali(), W = a.clientWidth, H = a.clientHeight, yuzer = !p.kucuk && p.mod === "yuzen";
    p.w = sinirla(p.w, EN_AZ.w, W - 16); p.h = sinirla(p.h, EN_AZ.h, H - 16); p.x = sinirla(p.x, 8, W - p.w - 8); p.y = sinirla(p.y, 8, H - p.h - 8);
    a.dataset.sohbet = p.kucuk ? "kucuk" : p.mod;
    s.hidden = p.kucuk; $("#sohbetAc").hidden = !p.kucuk;
    s.style.cssText = yuzer ? `left:${p.x}px;top:${p.y}px;width:${p.w}px;height:${p.h}px` : "";
    a.style.setProperty("--yan", sinirla(p.yan, 320, W * .65) + "px"); a.style.setProperty("--alt", sinirla(p.alt, 240, H - 120) + "px");
    yelpazeKoy(); kutu?.yenile(); if (sigsin) requestAnimationFrame(() => { if ($("#tahta")) sigdir(); });
  }
  function pencereMod(m) { const p = VERI.sohbetPenceresi; if (m === "kucuk") p.kucuk = true; else { if (p.mod !== "tam") p.once = p.mod; p.mod = m; p.kucuk = false; } kaydet(); pencereUygula(true); altaKay(); mim.tasin(mimEvi()); }
  // the bump on the edge that looks at the board; its choices open in a half circle
  function yelpazeKoy() {
    const y = $("#yerSec"), p = pencereHali(), A = $("#alan").getBoundingClientRect(), r = $("#sohbet").getBoundingClientRect(); y.hidden = p.kucuk || !!p.dar; if (y.hidden || !r.width) return;
    const yanda = p.mod === "yuzen" ? (r.left - A.left > A.right - r.right ? "sag" : "sol") : p.mod;       // a floating window shows the side with more board
    const dar = p.mod === "yuzen" && Math.max(r.left - A.left, A.right - r.right) < 130, kenar = dar || p.mod === "tam" || p.mod === "alt" ? "ust" : yanda;
    const [x, ust] = kenar === "sag" ? [r.left, r.top + r.height / 2] : kenar === "sol" ? [r.right, r.top + r.height / 2] : [r.left + r.width / 2, r.top];
    y.style.setProperty("--don", { sag: "-90deg", sol: "90deg" }[kenar] || "0deg"); y.style.left = x - A.left + "px"; y.style.top = ust - A.top + "px";
    const l = Object.keys(YERLER).filter(m => m !== p.mod), ilk = kenar === "sag" ? 180 : kenar === "sol" ? 0 : ust - A.top < 110 ? 90 : 270, R = 77, ACI = 36;
    y.style.setProperty("--yon", ilk + 90 + "deg");
    if (y.dataset.mod !== p.mod) { y.dataset.mod = p.mod; $("#yelpaze").innerHTML = l.map((m, i) => `<button data-pencere="${m}" aria-label="${YERLER[m][1]}" style="--s:${i}">${im(YERLER[m][0])}<span>${YERLER[m][1]}</span></button>`).join(""); $("#yerDugme").innerHTML = im(YERLER[p.mod][0]); }
    $$("#yelpaze button").forEach((b, i) => { const a = (ilk + (i - (l.length - 1) / 2) * ACI) * Math.PI / 180; b.style.setProperty("--x", (Math.cos(a) * R).toFixed(1) + "px"); b.style.setProperty("--y", (Math.sin(a) * R).toFixed(1) + "px"); });
  }
  function pencereKur() {
    const a = $("#alan"), s = $("#sohbet"), bas = $("#sohbetBas"), iz = $("#yaslan"), y = $("#yerSec"); let t = null, zaman;
    s.insertAdjacentHTML("beforeend", ["n", "s", "e", "w", "ne", "nw", "se", "sw"].map(k => `<i class="boy ${k}" data-yon="${k}"></i>`).join(""));
    const ac = v => { y.classList.toggle("acik", v); $("#yerDugme").setAttribute("aria-expanded", v); $("#yelpaze").inert = !v; }; ac(false);
    y.onpointerenter = e => { clearTimeout(zaman); if (e.pointerType === "mouse") ac(true); }; y.onpointerleave = e => { if (e.pointerType === "mouse") zaman = setTimeout(() => ac(false), 260); };
    $("#yerDugme").onclick = e => { if (e.detail === 0 || !matchMedia("(hover: hover)").matches) ac(!y.classList.contains("acik")); };
    y.onkeydown = e => { if (e.key === "Escape") { ac(false); $("#yerDugme").focus(); } }; y.onfocusout = e => { if (!y.contains(e.relatedTarget) && !y.matches(":hover")) ac(false); };
    y.onclick = e => { const b = e.target.closest("[data-pencere]"); if (b) { ac(false); pencereMod(b.dataset.pencere); } };
    const kenar = (x, u) => { const r = a.getBoundingClientRect(); return x < r.left + 28 ? "sol" : x > r.right - 28 ? "sag" : u > r.bottom - 28 ? "alt" : u < r.top ? "tam" : null; };
    bas.onpointerdown = e => { if (e.button || e.target.closest("button")) return; const r = s.getBoundingClientRect(); t = { x: e.clientX, y: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, oran: (e.clientX - r.left) / r.width }; bas.setPointerCapture(e.pointerId); };
    bas.onpointermove = e => {
      if (!t || pencereHali().dar) return; const p = VERI.sohbetPenceresi, r = a.getBoundingClientRect();
      if (!t.oynadi) { if (Math.hypot(e.clientX - t.x, e.clientY - t.y) < 6) return; t.oynadi = true; if (p.mod !== "yuzen") { p.mod = "yuzen"; t.dx = t.oran * p.w; } }
      p.x = e.clientX - r.left - t.dx; p.y = e.clientY - r.top - t.dy; pencereUygula(); const k = kenar(e.clientX, e.clientY); iz.hidden = !k; iz.className = "yaslan " + (k || "");
    };
    bas.onpointerup = bas.onpointercancel = e => { const o = t; t = null; iz.hidden = true; if (!o?.oynadi) return; const k = e.type === "pointerup" && kenar(e.clientX, e.clientY); k ? pencereMod(k) : kaydet(); };
    bas.ondblclick = e => { if (!e.target.closest("button")) pencereMod(VERI.sohbetPenceresi.mod === "tam" ? VERI.sohbetPenceresi.once : "tam"); };
    bas.onkeydown = e => { const k = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] }[e.key], p = VERI.sohbetPenceresi; if (!k || e.target !== bas || p.mod !== "yuzen") return; e.preventDefault(); if (e.shiftKey) { p.w += k[0]; p.h += k[1]; } else { p.x += k[0]; p.y += k[1]; } pencereUygula(); kaydet(); };
    for (const b of $$(".boy", s)) {
      let o = null; b.onpointerdown = e => { o = { ...VERI.sohbetPenceresi, mx: e.clientX, my: e.clientY }; b.setPointerCapture(e.pointerId); e.preventDefault(); };
      b.onpointermove = e => {
        if (!o) return; const p = VERI.sohbetPenceresi, k = b.dataset.yon, dx = e.clientX - o.mx, dy = e.clientY - o.my, W = a.clientWidth, H = a.clientHeight;
        if (k.includes("e")) p.w = sinirla(o.w + dx, EN_AZ.w, W - o.x - 8); if (k.includes("s")) p.h = sinirla(o.h + dy, EN_AZ.h, H - o.y - 8);
        if (k.includes("w")) { p.w = sinirla(o.w - dx, EN_AZ.w, o.x + o.w - 8); p.x = o.x + o.w - p.w; } if (k.includes("n")) { p.h = sinirla(o.h - dy, EN_AZ.h, o.y + o.h - 8); p.y = o.y + o.h - p.h; }
        pencereUygula();
      };
      b.onpointerup = b.onpointercancel = () => { if (o) { o = null; kaydet(); } };
    }
    const c = $("#ayrac"), ayarla = (x, u) => { const p = VERI.sohbetPenceresi, r = a.getBoundingClientRect(), m = pencereHali().mod; if (m === "alt") p.alt = r.bottom - u; else p.yan = m === "sag" ? r.right - x : x - r.left; pencereUygula(); };
    c.onpointerdown = e => c.setPointerCapture(e.pointerId); c.onpointermove = e => { if (c.hasPointerCapture(e.pointerId)) ayarla(e.clientX, e.clientY); }; c.onpointerup = () => { kaydet(); sigdir(); };
    c.onkeydown = e => { const k = { ArrowUp: [0, -24], ArrowDown: [0, 24], ArrowLeft: [-24, 0], ArrowRight: [24, 0] }[e.key], r = c.getBoundingClientRect(); if (k) { e.preventDefault(); ayarla(r.left + k[0], r.top + k[1]); kaydet(); } };
    pencereUygula(); let ilk = true; gozcu = new ResizeObserver(() => { if (ilk) { ilk = false; return; } pencereUygula(true); }); gozcu.observe(a);
  }

  // ---------- clicks ----------
  function belgeMenusu(dugme) {
    const baska = VERI.belgeler.filter(b => b.durum === "onayli" && !b.dosyalar.includes(d.id));
    menuAc(dugme, [{ yazi: "Yeni belge yükle", ikon: "yukle", is: () => belgeSec(d.id) }, { yazi: "Belgelerimden seç", ikon: "belge", is: () => pencere({ baslik: "Belgelerimden seç", govde: `<p>Seçtiğiniz belge ${kac(d.ad)} dosyasına da eklenir. Etiketleri burada ayrı numara alır.</p><div class="ara-sonuc">${baska.map(b => `<button type="button" class="belge" data-b="${b.id}">${bicimIm(b.bicim, 28)}<span><strong>${kac(b.ad)}</strong><small>${kac(b.dosyalar.map(x => dosyaBul(x)?.ad).join(", ") || "Hiçbir dosyada değil")}</small></span></button>`).join("") || "<p>Eklenebilecek başka belge yok.</p>"}</div>`, dugmeler: [{ yazi: "Vazgeç" }], acilinca: (f, p) => { f.onclick = e => { const b = e.target.closest("[data-b]"); if (!b) return; p.close(); belgeyiEkle(b.dataset.b, d.id, "Belge bu dosyaya da eklendi."); }; } }) }]);
  }
  const ISLER = {
    tahta: () => git("dosya", { id: d.id }),
    belgeSec: b => { const l = dosyaBelgeleri(d.id); if (!l.length) return belgeMenusu(b); menuAc(b, l.map(x => ({ yazi: x.ad, ikon: x.bicim, is: () => belgeAc(x.id) }))); },
    sure: () => surePenceresi({ id: yaklasanSureler(d.id)[0].id }), sureEkle: () => surePenceresi({ dosya: d.id }),
    arsivdenCikar: () => arsivdenCikar(d),
    menu: b => menuAc(b, d.arsiv ? [{ yazi: "Arşivden çıkar", ikon: "geriAl", is: () => arsivdenCikar(d) }, { yazi: "Dosyayı sil", ikon: "sil", is: () => dosyaKaldirPenceresi(d) }] : [{ yazi: "Adını değiştir", ikon: "duzenle", is: adDegistir }, { yazi: "Süre ekle", ikon: "sure", is: () => surePenceresi({ dosya: d.id }) }, { yazi: "Hatırlatma ekle", ikon: "hatirlatma", is: ISLER.hatirlatma }, null, { yazi: "Dosyayı kaldır", ikon: "sil", is: () => dosyaKaldirPenceresi(d) }]),
    giden: () => belgeYuz(false), gercek: () => belgeYuz(true), gizlenenler: () => git("kontrol", { belge: acikBelge.id }),
    not: yeniNot, belgeEkle: belgeMenusu, atas: belgeMenusu, yeniBelge: () => belgeSec(d.id), disarida: () => { const e = gorunmeyenler()[0]; if (e) ortala(e); }, uzak: () => yakinlas(1 / 1.2), yakin: () => yakinlas(1.2), sigdir,
    notDuzenle: () => notDuzenle(secili), notKaldir: () => notKaldir(secili), bagla: bagBaslat, bagVazgec: bagBitir,
    hatirlatma: () => hatirlatmaPenceresi({ dosya: d.id, dosyaSor: false }),
    sohbetAc: () => { VERI.sohbetPenceresi.kucuk = false; kaydet(); pencereUygula(true); altaKay(); mim.tasin(mimEvi()); kutu.odak(); },
    gidenHali: b => { h().giden = !h().giden; b.setAttribute("aria-checked", h().giden); cevir($("#liste"), !h().giden); },
    yeniSohbet: () => { sohbetAc(); kaydet(); sohbetCiz(); bekleyeniCiz(); kutu.odak(); },
    gecmis: b => { const l = d.sohbetler.filter(s => s.mesajlar.length); menuAc(b, l.length ? [...l.map(s => ({ yazi: s.ad, ikon: s === sohbet() ? "tamam" : "sohbet", is: () => { d.acikSohbet = s.id; kaydet(); sohbetCiz(); $("#bekleyen").innerHTML = ""; bekleyeniCiz(); } })), null, { yazi: "Bu sohbeti sil", ikon: "sil", is: sohbetSil }] : [{ yazi: "Bu dosyada başka konuşma yok.", is() {} }]); },
    ozetle: () => { const e = sohbet(); sohbetAc({ kim: "yz", ornek: true, metin: ["Önceki sohbetin özetiyle sürdürüyoruz. Eksik kalan varsa yazın."] }).ad = "Devamı: " + e.ad; kaydet(); sohbetCiz(); },
    model: b => menuAc(b, Object.entries(MODELLER).map(([k, ad]) => ({ yazi: ad, ikon: modeli() === k ? "tamam" : "", is: () => { sohbet().model = k; kaydet(); sohbetCiz(false); } }))),
    surdur: () => { sohbet().surdur = true; kaydet(); sohbetCiz(); kutu.odak(); },
    durdur,
    kopyala: async (b, i) => { try { await navigator.clipboard.writeText(sohbet().mesajlar[i].metin.map(duzYaz).join("\n\n")); haber("Kopyalandı. Metinde gerçek adlar var."); } catch { haber("Kopyalanamadı. Yazıyı seçip Ctrl C kullanın."); } },
    tahtaya: (b, i) => { const n = notEkle({ tur: "olay", metin: sohbet().mesajlar[i].metin[0] }); if ($("#ogeler")) mim.yap("not", { hedef: notGoster(n) }); else haber("Tahtaya eklendi.", () => git("dosya", { id: d.id, not: n.id }), "Göster"); },
    taslak: (b, i) => { const t = { id: yeniId(), ad: "Taslak: " + sohbet().ad.slice(0, 40), bicim: "taslak", sayfa: 1, gun: gunKodu(BUGUN), durum: "onayli", dosyalar: [d.id], acik: [], metin: ["# Taslak", ...sohbet().mesajlar[i].metin], hazir: [] }; VERI.belgeler.push(t); kaydet(); if ($("#ogeler")) tahtaCiz(); haber("Taslak dosyaya eklendi.", () => belgeAc(t.id), "Aç"); },
    yenidenGonder: (b, i) => { if (!HAL.internet) return haber("İnternet bağlantısı yok. Yazdığınız duruyor."); const m = sohbet().mesajlar.splice(i, 1)[0]; gonder(duzYaz(etiketDuz(m.metin))); },
    yenidenSor: (b, i) => { const l = sohbet().mesajlar, m = l[i - 1]; l.splice(i - 1, 2); gonder(duzYaz(etiketDuz(m.metin))); },
    duzenleSor: (b, i) => { const l = sohbet().mesajlar, m = l[i - 1]; l.splice(i - 1, 2); kaydet(); sohbetCiz(); kutu.deger = duzYaz(etiketDuz(m.metin)); kutu.odak(); },
    siraCikar: (b, i) => { siradanAl(i); kutu.odak(); }, siraDuzenle: (b, i) => { const m = siradanAl(i); kutu.deger = duzYaz(etiketDuz(m.metin)); kutu.odak(); }
  };
  function siradanAl(i) { const m = sohbet().mesajlar.splice(i, 1)[0], k = SUREC[d.id]?.kuyruk, n = k ? k.findIndex(x => x.m === m) : -1; if (n >= 0) k.splice(n, 1); kaydet(); sohbetCiz(false); return m; }
  function sohbetSil() { const s = sohbet(), i = d.sohbetler.indexOf(s), dosya = d; if (SUREC[d.id]?.sohbet === s.id) durdur(); d.sohbetler.splice(i, 1); d.acikSohbet = d.sohbetler[0]?.id || null; if (!d.sohbetler.length) sohbetAc(); kaydet(); sohbetCiz(); haber("Sohbet silindi.", () => { dosya.sohbetler.splice(i, 0, s); dosya.acikSohbet = s.id; degisti(); }); }
  function adDegistir() { pencere({ baslik: "Dosyanın adı", govde: alan("Ad", `<input class="girdi" name="ad" value="${kac(d.ad)}" autocomplete="off">`) + alan("Dosya numarası (isteğe bağlı)", `<input class="girdi" name="no" value="${kac(d.no)}" autocomplete="off">`), dugmeler: [{ yazi: "Vazgeç" }, { yazi: "Kaydet", sinif: "ana", is: f => { const ad = f.ad.value.trim(); if (!ad) return alanHatasi(f.ad, "Dosyaya bir ad yazın."); d.ad = ad; d.kisa = ad.split(/[ ,]/)[0]; d.no = f.no.value.trim(); degisti(); haber("Kaydedildi."); } }] }); }
  function belgeYuz(g) { h().gercek = g; const y = $("#belgeGoster").scrollTop; $("#belgeGoster").outerHTML = belgeHtml(); $("#belgeGoster").scrollTop = y; }
  const belgeAc = id => git("dosya", { id: d.id, belge: id });
  function olay(e) {
    const b = e.target.closest("[data-is]"), o = e.target.closest(".oge"), s = e.target.closest("[data-soru]"), k = e.target.closest("[data-kaynak]");
    if (b && !b.disabled) return ISLER[b.dataset.is]?.(b, Number(b.dataset.i));
    if (s) return gonder(s.dataset.soru);
    if (k) return belgeAc(k.dataset.kaynak);
    const et = e.target.closest("[data-etiket]"); if (et) { const [t, id] = et.dataset.etiket.split(":"); return t === "b" ? belgeAc(id) : git("dosya", { id: d.id, not: id }); }
    if (!o || e.target.closest("textarea,select,summary,[data-bitir],[data-hatirlatma]")) return;
    const id = o.dataset.oge;
    if (bagla) return bagKur(id);
    if (o.matches(".tahta-belge")) return belgeAc(id.slice(2));
    if (o.matches(".not:not(.yaziliyor)")) sec(id);
  }
  // the finished row waits for Mim, then moves under "Tamamlandı"
  async function bitti(x, dugme) { if (!$("#ogeler")) return; const id = d.id; if (x.bitti) await Promise.race([mim.yap("bitti", { hedef: dugme }), bekle(2500)]); if (gorunur(id) && $("#ogeler") && !$(".not.yaziliyor")) tahtaCiz(); }
  EKRANLAR.dosya = { baslik: "Dosya", ciz, kapat, bitti };
}
