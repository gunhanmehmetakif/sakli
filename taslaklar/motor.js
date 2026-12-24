// Screen draft: board, document viewer, chat. No library.
const $ = (s, k = document) => k.querySelector(s), kok = $("#uyg");
const esc = m => m.replace(/[&<>"]/g, h => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[h]));
const ANAHTAR = "taslak-a";
let durum = oku() || { dosyalar: DOSYALAR(), kurallar: [...KURALLAR], alanlar: ["İş hukuku", "Usul"], degisim: {} };
let dosya = null, secili = null, baglanan = null, acikBelge = null, yzGozu = false, gor = { x: 0, y: 0, k: 1 }, acikAdlar = new Set();

function oku() { try { return JSON.parse(localStorage.getItem(ANAHTAR)); } catch { return null; } }
function sakla() { try { localStorage.setItem(ANAHTAR, JSON.stringify(durum)); } catch { /* private mode */ } }
const gercek = m => m.replace(/\{([^|}]+)\|([^}]+)\}/g, "$1");
const gizli = m => m.replace(/\{([^|}]+)\|([^}]+)\}/g, "[$2]");
const goster = (m, goz = false) => esc(m).replace(/\{([^|}]+)\|([^}]+)\}/g, (_, g, e) => goz ? `<span class="etiket">[${e}]</span>` : `<span class="ad" data-lab="[${e}]">${g}</span>`);
const tarihYaz = t => t.split("-").reverse().join(".");
const kalan = t => Math.round((new Date(t + "T00:00") - BUGUN) / 864e5);
const kalanYaz = t => { const g = kalan(t); return g < 0 ? "Süresi geçti" : g === 0 ? "Bugün" : g === 1 ? "Yarın" : g + " gün kaldı"; };
const sirali = () => [...durum.dosyalar].sort((a, b) => (a.sure ? kalan(a.sure.tarih) : 1e6) - (b.sure ? kalan(b.sure.tarih) : 1e6));
const kaynakBul = id => durum.belgeler[id] || KUTUPHANE[id];
const yeniId = () => "o" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

function bildir(metin, geri) {
  const b = $("#bildirim"); b.innerHTML = `<span>${esc(metin)}</span>`;
  if (geri) { const d = document.createElement("button"); d.textContent = "Geri al"; d.onclick = () => { geri(); b.hidden = true; }; b.append(d); }
  b.hidden = false; clearTimeout(bildir.s); bildir.s = setTimeout(() => b.hidden = true, 6000);
}

/* ---------- home ---------- */
function anaEkran() {
  yarimiSakla(); dosya = null; ekran = "ana"; suzgec.donus = null; belgeKapat(); document.body.className = "ana";
  const satir = d => `<div class="kutu"><button class="dosya ${d.renk}" data-dosya="${d.id}"><span class="kulak">${d.tur}</span><strong>${esc(d.ad)}</strong><span class="no">${esc(d.no || "Numara yok")}</span>
    <span class="sure ${d.sure && kalan(d.sure.tarih) <= 7 ? "yakin" : ""}">${d.sure ? `<b>${kalanYaz(d.sure.tarih)}</b> ${esc(d.sure.ad)}, ${tarihYaz(d.sure.tarih)}` : "Yaklaşan süre yok"}</span></button>${dosyaAlti(d)}</div>`;
  $("#ana").innerHTML = `<div class="anabas"><h1>Önce hangi dosyaya bakmalı?</h1><button class="birincil" data-is="yeniDosya">Yeni dosya</button></div>` + bugunkuler() +
    `<div class="dosyalar">${sirali().map(satir).join("")}</div>`;
}
function dosyaAc(id) {
  yarimiSakla(); dosya = durum.dosyalar.find(d => d.id === id); yarimiGetir(); gecmisKapat(); secili = baglanan = null; belgeKapat();
  document.body.className = "calisma"; panelUygula();
  $("#baslik").innerHTML = `<strong>${esc(dosya.ad)}</strong><span>${esc(dosya.no)}</span>${dosya.sure ? `<span class="rozet ${kalan(dosya.sure.tarih) <= 7 ? "yakin" : ""}">${esc(dosya.sure.ad)}: ${kalanYaz(dosya.sure.tarih)}</span>` : ""}`;
  tahtaCiz(); sohbetCiz(); requestAnimationFrame(sigdir);
}

/* ---------- board ---------- */
function ogeHtml(o) {
  if (o.hatir) return hatirKarti(o);
  if (o.belge) {
    const b = kaynakBul(o.belge);
    return `<div class="oge belge" data-id="${o.id}" tabindex="0" role="button" aria-label="${esc(b.ad)}, ${b.tur}, belgeyi aç"><i class="igne"></i>${ikon(b.tur)}<strong>${esc(b.ad)}</strong></div>`;
  }
  return `<div class="oge not ${o.tur}" data-id="${o.id}" tabindex="0" aria-label="${TURLER[o.tur]} notu"><i class="igne"></i><span class="nottur">${TURLER[o.tur]}${o.yz ? ", yapay zekâ ekledi" : ""}</span><div class="yazi">${goster(o.metin).replace(/\n/g, "<br>")}</div></div>`;
}
function tahtaCiz() {
  $("#dunya").innerHTML = `<svg id="ipler" aria-hidden="true"></svg>${dosya.ogeler.map(ogeHtml).join("")}`;
  for (const o of dosya.ogeler) yerlestir(o);
  if (secili) sec(secili);
  $("#bos").hidden = dosya.ogeler.some(o => !o.hatir); ipCiz(); donustur();
}
const el = id => $(`#dunya [data-id="${id}"]`);
function yerlestir(o) { const e = el(o.id); e.style.left = o.x + "px"; e.style.top = o.y + "px"; }
function ipCiz() {
  const uc = id => { const o = dosya.ogeler.find(o => o.id === id), e = o && el(id); return e && [o.x + e.offsetWidth / 2, o.y + 6]; };
  let yol = dosya.baglar.map(([a, b]) => { const p = uc(a), q = uc(b); if (!p || !q) return ""; const s = Math.min(60, Math.abs(p[0] - q[0]) / 5 + 14);
    return `<path class="${secili === a || secili === b ? "vurgu" : ""}" d="M${p} Q${(p[0] + q[0]) / 2},${(p[1] + q[1]) / 2 + s} ${q}"/>`; }).join("");
  $("#ipler").innerHTML = yol;
}
function donustur() { $("#dunya").style.transform = `translate(${gor.x}px,${gor.y}px) scale(${gor.k})`; $("#oran").textContent = "%" + Math.round(gor.k * 100); }
function yakinlas(k, px, py) {
  const r = $("#tahta").getBoundingClientRect(); px ??= r.width / 2; py ??= r.height / 2;
  k = Math.min(2.5, Math.max(.2, k)); gor.x = px - (px - gor.x) * k / gor.k; gor.y = py - (py - gor.y) * k / gor.k; gor.k = k; donustur();
}
function sigdir() {
  const r = $("#tahta").getBoundingClientRect(); if (!dosya || !r.width) return;
  if (!dosya.ogeler.length) { gor = { x: r.width / 2, y: r.height / 3, k: 1 }; return donustur(); }
  const k = dosya.ogeler.map(o => { const e = el(o.id); return [o.x, o.y, o.x + e.offsetWidth, o.y + e.offsetHeight]; });
  const a = Math.min(...k.map(v => v[0])), b = Math.min(...k.map(v => v[1])), c = Math.max(...k.map(v => v[2])), d = Math.max(...k.map(v => v[3]));
  const p = durum.panel, ortule = p.mod === "yuzen" && !p.kucuk && p.w > r.width * .4 && p.y + p.h / 2 > innerHeight / 2;
  const alt = ortule ? innerHeight - p.y + 8 : 24, en = r.width - 64, boy = r.height - alt - 64;
  gor.k = Math.max(.2, Math.min(1.1, en / (c - a), boy / (d - b)));
  gor.x = 32 + (en - (c - a) * gor.k) / 2 - a * gor.k; gor.y = 56 + (boy - (d - b) * gor.k) / 2 - b * gor.k; donustur();
}
function sec(id) {
  secili = id; document.querySelectorAll(".oge.secili").forEach(e => e.classList.remove("secili"));
  const o = dosya.ogeler.find(o => o.id === id); if (o) el(id).classList.add("secili"); else secili = null;
  $("#secim").hidden = !o;
  if (o) $("#secim").innerHTML = (o.belge || o.hatir ? "" : Object.entries(TURLER).map(([t, ad]) => `<button class="tursec ${t}" data-tur="${t}" aria-pressed="${o.tur === t}">${ad}</button>`).join("") + `<button data-is="yaz">Yazıyı değiştir</button>`) + `<button data-is="bagla" aria-pressed="${!!baglanan}">${baglanan ? "Bağlanacak öğeyi seçin" : "Bağla"}</button>${o.hatir ? "" : `<button data-is="kaldir">Tahtadan kaldır</button>`}`;
  ipCiz();
}
function notEkle(metin, tur = "olay", ek = {}) {
  const r = $("#tahta").getBoundingClientRect(), n = dosya.ogeler.length % 5 * 18;
  const o = { id: yeniId(), tur, metin, x: (Math.max(r.width, 400) / 2 - gor.x) / gor.k - 95 + n, y: (Math.max(r.height, 300) / 3 - gor.y) / gor.k + n, elle: true, ...ek };
  dosya.ogeler.push(o); tahtaCiz(); sakla(); return o;
}
function yaziyiDuzenle(id) {
  const o = dosya.ogeler.find(o => o.id === id), y = $(".yazi", el(id)); if (!y) return;
  y.textContent = gercek(o.metin); y.contentEditable = "plaintext-only"; y.focus(); getSelection().selectAllChildren(y);
  y.onkeydown = e => { e.stopPropagation(); if (e.key === "Escape" || e.key === "Enter" && !e.shiftKey) { e.preventDefault(); y.blur(); } };
  y.onblur = () => { o.metin = etiketle(y.innerText.trim() || "Boş not"); tahtaCiz(); sakla(); };
}
function ogeSil(id) {
  if (dosya.ogeler.find(o => o.id === id).hatir) return; // every file keeps its one reminder card
  const eski = structuredClone([dosya.ogeler, dosya.baglar]), d = dosya; d.ogeler = d.ogeler.filter(o => o.id !== id); d.baglar = d.baglar.filter(b => !b.includes(id));
  secili = null; $("#secim").hidden = true; tahtaCiz(); sakla();
  bildir("Tahtadan kaldırıldı.", () => { [d.ogeler, d.baglar] = eski; if (dosya === d) tahtaCiz(); sakla(); });
}
function baglaBitir(id) {
  const a = baglanan; baglanan = null;
  if (a !== id) { const i = dosya.baglar.findIndex(b => b.includes(a) && b.includes(id)); i < 0 ? dosya.baglar.push([a, id]) : dosya.baglar.splice(i, 1); bildir(i < 0 ? "Bağlandı." : "Bağ kaldırıldı."); }
  sec(a); sakla();
}
function tahtaOlaylari() {
  const t = $("#tahta"); let s = null;
  t.addEventListener("pointerdown", e => {
    if (e.target.closest("button") || e.target.isContentEditable || e.button) return;
    const og = e.target.closest(".oge"), o = og && dosya.ogeler.find(o => o.id === og.dataset.id);
    s = { x: e.clientX, y: e.clientY, o, ox: o ? o.x : gor.x, oy: o ? o.y : gor.y, oynadi: false }; t.setPointerCapture(e.pointerId);
  });
  t.addEventListener("pointermove", e => {
    if (!s) return; const dx = e.clientX - s.x, dy = e.clientY - s.y; if (!s.oynadi && Math.hypot(dx, dy) < 4) return;
    s.oynadi = true; t.classList.add("tasiniyor");
    if (s.o) { s.o.x = s.ox + dx / gor.k; s.o.y = s.oy + dy / gor.k; s.o.elle = true; yerlestir(s.o); ipCiz(); } else { gor.x = s.ox + dx; gor.y = s.oy + dy; donustur(); }
  });
  t.addEventListener("pointerup", () => {
    if (!s) return; const { o, oynadi } = s; s = null; t.classList.remove("tasiniyor"); if (oynadi) return sakla();
    if (o && baglanan) return baglaBitir(o.id);
    baglanan = null; sec(o ? o.id : null); if (o && o.belge) belgeAc(o.belge);
  });
  t.addEventListener("pointercancel", () => { s = null; t.classList.remove("tasiniyor"); });
  t.addEventListener("dblclick", e => {
    if (e.target.closest("button")) return; const og = e.target.closest(".oge.not"); if (og) return yaziyiDuzenle(og.dataset.id);
    if (e.target.closest(".oge")) return; const r = t.getBoundingClientRect();
    const o = notEkle("Yeni not", "olay", { x: (e.clientX - r.left - gor.x) / gor.k - 95, y: (e.clientY - r.top - gor.y) / gor.k - 20 }); sec(o.id); yaziyiDuzenle(o.id);
  });
  t.addEventListener("wheel", e => { e.preventDefault(); const r = t.getBoundingClientRect(); yakinlas(gor.k * Math.exp(-e.deltaY * .0014), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  t.addEventListener("keydown", e => {
    const og = e.target.closest(".oge"); if (!og || e.target.isContentEditable) return; const o = dosya.ogeler.find(o => o.id === og.dataset.id);
    const yon = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[e.key];
    if (yon) { o.x += yon[0]; o.y += yon[1]; o.elle = true; yerlestir(o); ipCiz(); sakla(); }
    else if (e.key === "Enter") { if (baglanan) baglaBitir(o.id); else { sec(o.id); o.belge ? belgeAc(o.belge) : o.hatir || yaziyiDuzenle(o.id); } }
    else if (e.key === "Delete") ogeSil(o.id); else return; e.preventDefault();
  });
  t.addEventListener("dragover", e => { e.preventDefault(); t.classList.add("birak"); }); t.addEventListener("dragleave", () => t.classList.remove("birak"));
  t.addEventListener("drop", e => { e.preventDefault(); t.classList.remove("birak"); if (e.dataTransfer.files.length) belgeYukle(e.dataTransfer.files); });
}
/* ---------- document viewer ---------- */
function belgeAc(id) { acikBelge = id; document.body.classList.add("belgeli"); $("#sag").hidden = false; belgeCiz(); }
function belgeKapat() { acikBelge = null; document.body.classList.remove("belgeli"); $("#sag").hidden = true; }
function belgeCiz() {
  const b = kaynakBul(acikBelge), kanun = !!KUTUPHANE[acikBelge], dg = durum.degisim; let bekleyen = 0;
  const p = acikUygula(b).map((m, i) => {
    if (typeof m === "string") return m.startsWith("## ") ? `<h3>${goster(m.slice(3), yzGozu)}</h3>` : m.startsWith("# ") ? `<h2>${goster(m.slice(2), yzGozu)}</h2>` : `<p>${goster(m, yzGozu)}</p>`;
    const k = acikBelge + i, d = dg[k]; if (d) { const son = d === "evet" ? m.yeni : m.eski; return son ? `<p>${goster(son, yzGozu)}</p>` : ""; }
    bekleyen++;
    return `<div class="oneri">${m.eski ? `<p class="cikan"><del>${goster(m.eski, yzGozu)}</del></p>` : ""}<p class="giren"><ins>${goster(m.yeni, yzGozu)}</ins></p><div class="karar"><button data-karar="evet" data-k="${k}">Onayla</button><button data-karar="hayir" data-k="${k}">Reddet</button></div></div>`;
  }).join("");
  $("#sag").innerHTML = `<header>${ikon(b.tur || "diger")}<div><strong>${esc(b.ad)}</strong><span>${kanun ? (b.tarih ? "Kütüphane, güncelleme " + b.tarih : "Kütüphane, eksik") : `${b.tur}, ${b.sayfa} sayfa`}</span></div><button data-is="belgeKapat">Kapat</button></header>
    ${bekleyen ? `<div class="topluca"><span>${bekleyen} öneri kararınızı bekliyor</span><button data-is="hepsi" class="birincil">Hepsini onayla</button></div>` : ""}
    <div class="sayfa"><article class="kagit" id="kagit">${dg["duz" + acikBelge] ? dg["duz" + acikBelge].split("\n").filter(Boolean).map(s => `<p>${goster(acMetin(b, s), yzGozu)}</p>`).join("") : p}</article></div>
    <footer>${kanun ? "" : `<label><input type="checkbox" id="goz" ${yzGozu ? "checked" : ""}> Yapay zekânın gördüğü hali</label>`}<span class="bosluk"></span>${kanun ? "" : `<button data-bduz="${acikBelge}">Sansürü düzenle</button>`}<button id="igneYazi" data-is="igneYazi" hidden>Seçileni tahtaya iğnele</button>${b.taslak ? `<button data-is="elle" ${bekleyen ? 'disabled title="Önce önerileri sonuçlandırın"' : ""}>Elle düzenle</button><button data-is="indir">İndir</button>` : ""}</footer>`;
}
function kararVer(k, c) {
  const eski = { ...durum.degisim }; for (const a of [k].flat()) durum.degisim[a] = c; belgeCiz(); sakla();
  bildir(c === "evet" ? "Onaylandı." : "Reddedildi.", () => { durum.degisim = eski; sakla(); if (acikBelge) belgeCiz(); });
}

/* ---------- chat ---------- */
const adDeseni = (d = dosya) => { // names that this file already knows
  const l = Object.entries(d.sozluk).filter(([g, e]) => /^(İSİM|KURUM|DİĞER)/.test(e) && g.length > 2).map(([g]) => g.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).sort((a, b) => b.length - a.length);
  return l.length ? new RegExp(`(?<![\\p{L}])(${l.join("|")})(?![\\p{L}])`, "gu") : null;
};
const etiketle = (m, d = dosya) => { const k = adDeseni(d); m = m.replace(/[{}|]/g, ""); return k ? m.replace(k, a => `{${a}|${d.sozluk[a]}}`) : m; };
function sohbetCiz() {
  const { mesajlar, dolu } = konusma(); konusmaBasligi();
  const kaynak = m => (m.kaynak || []).map(([id, ad]) => `<button class="kaynak" data-belge="${id}">${ikon((kaynakBul(id) || {}).tur || "diger")}${esc(ad)}</button>`).join("");
  const kartli = (m, s) => esc(s).replace(/\{([^|}]+)\|([^}]+)\}/g, (_, g, e) => kart(g, e, m.yeni || durum.gidenGoster));
  $("#mesajlar").innerHTML = mesajlar.map((m, i) => `<div class="mesaj ${m.kim}" data-m="${i}">${m.metin.split("\n").map(s => `<p>${kartli(m, s)}</p>`).join("")}${m.ekler?.length ? `<div class="kaynaklar">${m.ekler.filter(id => durum.belgeler[id]).map(id => `<button class="kaynak" data-belge="${id}">${ikon(durum.belgeler[id].tur)}${esc(durum.belgeler[id].ad)}</button>`).join("")}</div>` : ""}${m.kaynak ? `<div class="kaynaklar">${kaynak(m)}</div>` : ""}${m.sor ? `<div class="karar"><button data-tarz="bu" data-i="${i}">Yalnız bu dosyada</button><button data-tarz="hepsi" data-i="${i}">Bütün dosyalarda</button></div>` : ""}</div>`).join("") ||
    `<div class="davet"><p>Konuşmaya hemen başlayabilirsiniz. Belge eklemek şart değil.</p></div>`;
  if (dolu >= 80) $("#mesajlar").insertAdjacentHTML("beforeend", `<div class="dolduk"><span>Yapay zekânın belleği %${dolu} dolu.</span><button data-is="ozetle">Özetle ve yeni sohbete geç</button></div>`);
  $("#mesajlar").scrollTop = 1e6;
  mesajlar.forEach((m, i) => { if (m.yeni) { delete m.yeni; if (!durum.gidenGoster) hepsiniCevir($(`[data-m="${i}"]`), true, 900); } });
}
function adlariGoster() {
  const desen = adDeseni(), adlar = [...new Set(desen && $("#yaz").value.match(desen) || [])], k = $("#gizlenecek"); k.hidden = !adlar.length;
  k.innerHTML = adlar.length ? `<span>Yapay zekâdan gizlenecek:</span>` + adlar.map(a => `<button type="button" data-ad="${a}" aria-pressed="${!acikAdlar.has(a)}">${a}${acikAdlar.has(a) ? " açık gidecek" : ""}</button>`).join("") : "";
}
function cevapla(m) {
  const k = m.toLocaleLowerCase("tr");
  if (/bundan sonra|her zaman|notları .*tut/.test(k)) return { metin: "Bu isteğinizi çalışma tarzı olarak kaydedebilirim. Nerede geçerli olsun?", sor: true, istek: m };
  if (/süre|son gün|ne zaman/.test(k)) return { metin: "Rapor 17.12.2026'da tebliğ edilmiş. İki haftalık itiraz süresi 31.12.2026'da doluyor. Tarihi tebliğ evrakından siz de kontrol edin.", kaynak: [["rapor", "Bilirkişi raporu"], ["hmk", "HMK m. 281"]] };
  if (/dilekçe|itiraz|yaz|düzelt|düzenle/.test(k)) return { metin: "{Murat Karaçelik|İSİM_1} için hazırlanan itiraz dilekçesinde üç değişiklik öneriyorum. Sağda açtım, her birini ayrı ayrı onaylayabilir veya reddedebilirsiniz.", kaynak: [["itiraz", "Rapora itiraz dilekçesi"]], ac: "itiraz" };
  if (/not|tahta|ekle/.test(k)) return { metin: "Tahtaya bir not ekledim.", not: ["Tanık {Serkan Uludere|İSİM_4} temmuz çalışmasını doğrulayabilir.", "delil"] };
  return { metin: "{Kuzeyvardar Lojistik ve Depolama A.Ş.|KURUM_1}, {Murat Karaçelik|İSİM_1} için yaptığı feshi 09.10.2025 tarihli olaya dayandırıyor. Olayı o gün öğrendiyse ve cumartesi iş günü sayılırsa altı iş günlük süre 16.10.2025'te doluyor, fesih ise 17.10.2025'te yapılmış. Öğrenme tarihini netleştirmek gerekir.", kaynak: [["fesih", "Fesih bildirimi"], ["is", "İş Kanunu m. 26"]] };
}
function cevapGeldi(s, c) { s.mesajlar.push({ kim: "yz", yeni: true, ...c }); s.dolu = Math.min(99, s.dolu + 2); if (durum.panel.kucuk) $("#sohbetAc").textContent = "Sohbeti aç, yeni cevap var"; }
function gonder(metin) {
  if (!(metin = metin.trim())) { if (!ekliler.size) return; metin = "Bu belgeye bak."; } const d = dosya, s = konusma(d), ek = [...ekliler]; gecmisKapat();
  if (!s.mesajlar.length) s.ad = metin.slice(0, 90); s.zaman = simdi(); s.dolu = Math.min(99, s.dolu + 2 + ek.length * 6);
  s.mesajlar.push({ ekler: ek, kim: "ben", metin: etiketle(metin).replace(/\{([^|}]+)\|([^}]+)\}/g, (t, a) => acikAdlar.has(a) ? a : t) }); acikAdlar.clear(); ekliler.clear(); eklileriGoster(); $("#yaz").value = ""; adlariGoster(); sohbetCiz();
  $("#mesajlar").insertAdjacentHTML("beforeend", `<div class="mesaj yz bekliyor" role="status"><p>Dosyaya bakıyor</p></div>`); $("#mesajlar").scrollTop = 1e6;
  setTimeout(() => {
    if (/hatırlat/i.test(metin)) { const [ne, z] = sohbettenHatirlat(metin); hatirKur(d, ne, z); cevapGeldi(s, { metin: `Hatırlatma kurdum: ${etiketle(ne)}. Zamanı: ${zamanYaz(z)}.` }); if (dosya === d && konusma() === s) sohbetCiz(); return hatirYenile(); }
    if (ek.length) { cevapGeldi(s, { metin: `${ek.length === 1 ? "Belgeyi" : ek.length + " belgeyi"} okudum. İçinden tarihleri, kişileri ve iddiaları tahtaya not olarak çıkarmamı ister misiniz?`, kaynak: ek.map(id => [id, durum.belgeler[id].ad]) }); if (dosya === d && konusma() === s) sohbetCiz(); return sakla(); }
    const c = d.id === "karacelik" || /bundan sonra|her zaman|notları .*tut/i.test(metin) ? cevapla(metin) : { metin: "Bu dosyada henüz belge yok. Konuyu biraz anlatırsanız notları tahtaya çıkarabilirim, belge eklerseniz onlara da bakarım." };
    cevapGeldi(s, c); if (dosya !== d || konusma() !== s) return sakla();
    sohbetCiz(); if (c.not) notEkle(c.not[0], c.not[1], { yz: true }); if (c.ac) belgeAc(c.ac); sakla();
  }, 700);
}

/* ---------- dialogs ---------- */
function pencere(html) { const p = $("#pencere"); p.innerHTML = html; if (!p.open) p.showModal(); }
function yeniDosya() {
  pencere(`<form method="dialog" id="yeniForm"><h2>Yeni dosya</h2><label>Dosyanın adı<input name="ad" required maxlength="80" placeholder="Örnek: Karaçelik, işçilik alacağı" autofocus></label><label>Tür<select name="tur"><option>Dava<option>İcra<option>Sözleşme<option>Danışmanlık</select></label><div class="dugmeler"><button type="button" data-is="pencereKapat">Vazgeç</button><button class="birincil">Dosyayı aç</button></div></form>`);
  $("#yeniForm").onsubmit = e => { const f = new FormData(e.target), ad = f.get("ad").trim(); if (!ad) return e.preventDefault(); const d = { id: yeniId(), ad, tur: f.get("tur"), no: "", renk: { Dava: "pembe", "İcra": "sari", "Sözleşme": "yesil" }[f.get("tur")] || "mavi", sure: null, ogeler: [], baglar: [], sozluk: {}, hatirlatmalar: [] }; konusmaHazirla(d); hatirKartiKoy(d); durum.dosyalar.push(d); sakla(); dosyaAc(d.id); $("#yaz").focus(); };
}
function ayarlar() {
  const alan = ["İş hukuku", "Usul", "Borçlar hukuku", "Ceza hukuku", "Aile hukuku", "İcra ve iflas"];
  pencere(`<h2>Kütüphane ve ayarlar</h2><h3>Çalıştığınız alanlar</h3><p>Seçtiğiniz alanlara göre hangi kanunların gerektiğini gösteririz.</p><div class="alanlar">${alan.map(a => `<label><input type="checkbox" data-alan="${a}" ${durum.alanlar.includes(a) ? "checked" : ""}> ${a}</label>`).join("")}</div>
    <h3>Kütüphane</h3><p>Bütün dosyalar buradan okur. Yapay zekâ buradaki belgeleri değiştiremez.</p><ul class="liste">${Object.entries(KUTUPHANE).filter(([, b]) => durum.alanlar.includes(b.alan)).map(([, b]) => `<li><span>${b.ad}</span><span class="${b.tarih ? "" : "yakin"}">${b.tarih ? "Güncelleme " + b.tarih : "Yüklenmedi"}</span></li>`).join("") || "<li>Önce bir alan seçin.</li>"}</ul>
    <h3>Çalışma tarzı</h3><p>Bütün dosyalarda geçerli olan istekleriniz.</p><ul class="liste">${durum.kurallar.map((k, i) => `<li><span>${esc(k)}</span><button data-kural="${i}">Kaldır</button></li>`).join("") || "<li>Henüz bir istek kaydetmediniz.</li>"}</ul>
    <div class="dugmeler"><button data-is="sifirla">Taslağı ilk haline getir</button><button class="birincil" data-is="pencereKapat">Kapat</button></div>`);
}

let mesajaYukle = false;
const ISLER = {
  ana: anaEkran, yeniDosya, ayarlar, pencereKapat: () => $("#pencere").close(), belgeKapat, sigdir, buyut: () => yakinlas(gor.k * 1.25), kucult: () => yakinlas(gor.k / 1.25),
  notEkle: () => { const o = notEkle("Yeni not"); sec(o.id); yaziyiDuzenle(o.id); }, belgeSec: () => { mesajaYukle = false; $("#dosyaSec").click(); },
  tahtaKapat: () => panelMod(durum.panel.mod === "tam" && !durum.panel.kucuk ? durum.panel.once : "tam"), sohbetAc: panelAc,
  yaz: () => yaziyiDuzenle(secili), kaldir: () => ogeSil(secili), bagla: () => { baglanan = baglanan ? null : secili; sec(secili); },
  hepsi: () => kararVer(kaynakBul(acikBelge).metin.map((m, i) => typeof m === "string" || durum.degisim[acikBelge + i] ? null : acikBelge + i).filter(Boolean), "evet"),
  elle: () => { const k = $("#kagit"), b = $('[data-is="elle"]'); if (k.isContentEditable) { durum.degisim["duz" + acikBelge] = etiketle(k.innerText); sakla(); belgeCiz(); bildir("Değişiklikleriniz kaydedildi."); } else { yzGozu = false; belgeCiz(); $("#kagit").contentEditable = "true"; $("#kagit").focus(); $('[data-is="elle"]').textContent = "Kaydet"; } },
  indir: () => indir(acikBelge, true), belgeler: () => belgelerEkrani(dosya ? dosya.id : ""), ekMenu: () => ekMenu(), ekSec: yuklenenlerdenSec, ekYukle: () => { ekMenu(false); mesajaYukle = true; $("#dosyaSec").click(); }, gecmis, yeniSohbet, doluluk: dolulukAnlat, ozetle,
  igneYazi: () => { const m = getSelection().toString().trim(); if (!m || !dosya) return; const kaynak = dosya.ogeler.find(o => o.belge === acikBelge), o = notEkle(etiketle(m.slice(0, 220)), "delil", kaynak ? { x: kaynak.x + 40, y: kaynak.y + 175 } : {}); if (kaynak) dosya.baglar.push([kaynak.id, o.id]); sec(o.id); sakla(); $("#igneYazi").hidden = true; bildir("Seçilen yazı tahtaya iğnelendi."); },
  sifirla: () => { localStorage.removeItem(ANAHTAR); location.reload(); },
};
kok.innerHTML = `<header id="ust"><button class="marka" data-is="ana">Saklı</button><div id="baslik"></div><span class="bosluk"></span><button data-is="tahtaKapat" id="tahtaDugme">Tahtayı kapat</button><button data-is="belgeler">Belgeler</button><button data-is="ayarlar">Kütüphane ve ayarlar</button></header>
  <main id="ana"></main><section id="tahta" aria-label="Tahta"><div id="dunya"></div><div id="bos"><strong>Tahta boş</strong><p>Belgeleri buraya bırakın ya da çift tıklayıp not yazın.</p></div>
  <div id="arac"><button data-is="notEkle">Not ekle</button><button data-is="belgeSec">Belge ekle</button></div><div id="secim" hidden></div><div id="mercek"><button data-is="kucult" aria-label="Uzaklaştır">−</button><span id="oran"></span><button data-is="buyut" aria-label="Yakınlaştır">+</button><button data-is="sigdir">Sığdır</button></div></section>
  <div id="ayrac" role="separator" aria-orientation="horizontal" aria-label="Sohbet yüksekliği" tabindex="0"></div>
  <section id="sohbet" aria-label="Sohbet"><header id="sohbetbas" tabindex="0" aria-label="Sohbet penceresi. Ok tuşları taşır, Shift ile ok tuşları boyutlandırır."></header><div id="gecmis" hidden></div><div id="mesajlar" aria-live="polite"></div><form id="yazma"><div id="ustsatir"><label class="model"><span class="gizliyazi">Yapay zekâ modeli</span><select id="model">${Object.entries(MODELLER).map(([k, a]) => `<option value="${k}">${a}</option>`).join("")}</select></label><button type="button" id="gidenAnahtar" class="anahtar" role="switch" aria-label="Yapay zekâya giden hali" aria-checked="false"><span><span class="uzun">Yapay zekâya giden hali</span><span class="kisa">Giden hali</span></span><i></i></button></div><div id="ekliler" hidden></div><div id="gizlenecek" hidden></div><div id="ekmenu" hidden><button type="button" data-is="ekSec">Yüklenen belgelerden seç</button><button type="button" data-is="ekYukle">Yeni belge yükle</button></div><div class="satir"><button type="button" id="ekle" data-is="ekMenu" aria-label="Belge ekle" title="Belge ekle" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11.5l-8.2 8.2a5 5 0 0 1-7.1-7.1l8.6-8.6a3.4 3.4 0 0 1 4.8 4.8l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.7-7.7"/></svg></button><textarea id="yaz" rows="1" aria-label="Mesaj" placeholder="Bu dosya hakkında yazın"></textarea><button class="birincil">Gönder</button></div></form></section>
  <aside id="sag" aria-label="Belge" hidden></aside><dialog id="pencere"></dialog><div id="bildirim" role="status" hidden></div><div id="yer" hidden><svg id="kabarti" viewBox="0 0 120 26" aria-hidden="true"><path class="dolgu" d="M0 26C26 26 28 1 50 1H70C92 1 94 26 120 26Z"/><path class="hat" d="M0 25.5C26 25.5 28 1 50 1H70C92 1 94 25.5 120 25.5"/></svg><div id="tepsi"></div><button id="yerDugme" aria-label="Sohbet penceresinin yeri" aria-expanded="false"></button><div id="yelpaze"></div></div><button id="sohbetAc" class="birincil" data-is="sohbetAc" hidden>Sohbeti aç</button><div id="yaslan" hidden></div><div id="ipucu" role="tooltip" hidden></div><div id="calan"></div><dialog id="tarama" aria-label="Belge kontrolü"></dialog><input type="file" id="dosyaSec" multiple hidden accept=".pdf,.docx,.udf,.txt,.xlsx">`;
document.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return; const v = b.dataset;
  if (v.dosya) dosyaAc(v.dosya); else if (v.is) ISLER[v.is](); else if (v.belge) belgeAc(v.belge);
  else if (v.karar) kararVer(v.k, v.karar);
  else if (v.tur) { dosya.ogeler.find(o => o.id === secili).tur = v.tur; tahtaCiz(); sakla(); }
  else if (v.ad) { acikAdlar.has(v.ad) ? acikAdlar.delete(v.ad) : acikAdlar.add(v.ad); adlariGoster(); }
  else if (v.tarz) { const m = konusma().mesajlar[v.i]; m.sor = false; if (v.tarz === "hepsi") durum.kurallar.push(m.istek); m.metin = v.tarz === "hepsi" ? "Kaydettim. Bundan sonra bütün dosyalarda böyle çalışacağım." : "Kaydettim. Yalnız bu dosyada böyle çalışacağım."; sohbetCiz(); sakla(); }
  else if (v.kural) { durum.kurallar.splice(v.kural, 1); sakla(); ayarlar(); }
});
document.addEventListener("change", e => {
  if (e.target.id === "model") { konusma().model = durum.model = e.target.value; sakla(); }
  if (e.target.id === "goz") { yzGozu = e.target.checked; belgeCiz(); }
  if (e.target.dataset.alan) { const a = e.target.dataset.alan; durum.alanlar = e.target.checked ? [...durum.alanlar, a] : durum.alanlar.filter(x => x !== a); sakla(); ayarlar(); }
  if (e.target.id === "dosyaSec") { const l = [...e.target.files]; e.target.value = ""; if (l.length) belgeYukle(l, { mesaja: mesajaYukle }); }
});
document.addEventListener("selectionchange", () => { const s = getSelection(), k = $("#kagit"), d = $("#igneYazi"); if (d && k) d.hidden = !dosya || k.isContentEditable || s.isCollapsed || !k.contains(s.anchorNode); });
document.addEventListener("pointerdown", e => { if (e.target.id === "igneYazi") e.preventDefault(); });
$("#gidenAnahtar").onclick = () => { durum.gidenGoster = !durum.gidenGoster; gidenGoster(); hepsiniCevir($("#mesajlar"), !durum.gidenGoster); sakla(); };
$("#yazma").onsubmit = e => { e.preventDefault(); gonder($("#yaz").value); };
$("#yaz").oninput = adlariGoster; $("#yaz").onkeydown = e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); gonder(e.target.value); } };
belgeleriHazirla(); konusmalariHazirla(); hatirlatmalariHazirla(); tahtaOlaylari(); panelOlaylari(); ipucuOlaylari(); panelUygula(); gidenGoster(); anaEkran(); calanlariGoster(); setInterval(calanlariGoster, 3000);