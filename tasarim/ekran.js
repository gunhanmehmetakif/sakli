// Live view of the design team. Team files are re-read every few seconds; user choices stay in this browser.
const UYELER = {
  gpt: ["GPT", "Fikir ortağı", "GPT-6 Sol", "#ffd98a"], marka: ["Marka", "Marka stratejisti", "Opus 5.6", "#b5daf5"],
  karakter: ["Karakter", "Karakter ve animasyon", "Opus 5.6", "#ffb9b0"], arayuz: ["Arayüz", "Arayüz sistemi", "Opus 5.6", "#c3e6ae"],
  avukat: ["Avukat", "Avukat gözü ve kullanım", "Opus 5.6", "#d9ccf2"], yonetici: ["Yönetici", "Ana oturum", "Opus 5.6", "#d5dae2"], sen: ["Sen", "Kullanıcı", "", "#ffffff"],
};
const KONULAR = { ad: "Uygulama adı", karakter: "Karakter", yon: "Tasarım yönü", logo: "Logo", ikon: "İkon", sayfa: "Sayfa", ozellik: "Özellik", widget: "Widget", animasyon: "Animasyon" };
const TURLAR = { 1: "Fikir turu", 2: "Tartışma turu", 3: "Görselleştirme", 4: "Gizlilik turu", 5: "Mim turu", 6: "İkinci aşama", 7: "Ana sayfa tartışması", 8: "Karşılama tartışması" };
const EKIP_UYELERI = ["gpt", "marka", "karakter", "arayuz", "avukat"], SUNUCU = "http://127.0.0.1:4180", CANLI = location.protocol === "http:";
const SEKMELER = { akis: "Akış", mesaj: "Mesajların", havuz: "Fikir havuzu", karar: "Kararlar", soru: "Sana sorulanlar" };

let dosyalar = {}, yeniDosyalar = {}, durum = {}, karar = { kararlar: [], sorular: [] }, sonHal = "", senin = [], etiketler = [];
let sekme = location.hash.slice(1) in SEKMELER ? location.hash.slice(1) : "akis", kisi = "", konu = "";
// Choices made on the double-clicked page are carried over to the server page once.
if (location.hash.startsWith("#aktar=")) {
  try { const v = JSON.parse(decodeURIComponent(location.hash.slice(7))); if (v.oy && v.not && v.cevap && !localStorage.getItem("tasarim-secim")) localStorage.setItem("tasarim-secim", JSON.stringify(v)); } catch {}
  history.replaceState(null, "", "#akis");
}
let secim = JSON.parse(localStorage.getItem("tasarim-secim") || '{"oy":{},"not":{},"cevap":{}}');

const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"]/g, h => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[h]);
const yuz = u => `<span class="yuz" style="--r:${UYELER[u][3]}" aria-hidden="true">${UYELER[u][0][0]}</span>`;
const resimYolu = f => f.gorsel || (f.svg ? "data:image/svg+xml;charset=utf-8," + encodeURIComponent(f.svg) : "");
const teslimler = () => Object.values(dosyalar).sort((a, b) => a.tur - b.tur);
const fikirler = () => teslimler().flatMap(d => (d.fikirler || []).map(f => ({ ...f, uye: d.uye, tur: d.tur })));
const oylar = id => teslimler().flatMap(d => (d.oylar || []).filter(o => o.fikir === id).map(o => ({ ...o, uye: d.uye })));
const ortalama = id => { const o = oylar(id); return o.length ? o.reduce((t, x) => t + x.puan, 0) / o.length : 0; };

function EKIP(d) { if (UYELER[d.uye]) yeniDosyalar[d.uye + "-" + d.tur + (d.cevap ? "-cevap-" + d.cevap : "")] = d; }
function DURUM(d) { durum = d; }
function KARAR(d) { karar = d; }
function SEN(d) { senin = d; }

function yukle(ad) {
  return new Promise(bitti => {
    const s = document.createElement("script");
    s.src = `ekip/${ad}.js?t=${Date.now()}`;
    s.onload = s.onerror = () => { s.remove(); bitti(); };
    document.head.append(s);
  });
}

async function yenile() {
  yeniDosyalar = {};
  await yukle("sen");
  const adlar = ["durum", "karar"];
  for (const u of Object.keys(UYELER)) for (const t of [1, 2, 3, 4, 5, 6, 7, 8]) adlar.push(`${u}-${t}`);
  for (const m of senin) for (const u of [...EKIP_UYELERI, "yonetici"]) adlar.push(`${u}-cevap-${m.no}`);
  await Promise.all(adlar.map(yukle));
  dosyalar = { ...dosyalar, ...yeniDosyalar };
  const hal = JSON.stringify([dosyalar, durum, karar, senin]);
  if (hal === sonHal || document.activeElement?.closest("#icerik textarea") || $("#buyuk").open) return;
  sonHal = hal;
  ciz();
}

function akisHtml() {
  const kartlar = Object.entries(UYELER).filter(([u]) => EKIP_UYELERI.includes(u)).map(([u, b]) => {
    const calisiyor = durum.calisan?.includes(u);
    const sayi = fikirler().filter(f => f.uye === u).length;
    return `<button class="kisi" data-kisi="${u}" aria-pressed="${kisi === u}">${yuz(u)}<span><strong>${b[1]}</strong><small>${b[2]}, ${sayi} fikir</small><small class="${calisiyor ? "calisiyor" : ""}">${calisiyor ? "Şu an çalışıyor" : "Teslim etti ya da bekliyor"}</small></span></button>`;
  }).join("");
  let html = `<div class="ekip">${kartlar}</div>`, onceki = 0;
  for (const d of teslimler().filter(d => !d.cevap && (!kisi || d.uye === kisi))) {
    if (d.tur !== onceki) { html += `<h2 class="tur">${d.tur}. ${TURLAR[d.tur]}</h2>`; onceki = d.tur; }
    for (const m of d.mesajlar || []) html += mesajHtml(d.uye, m);
    if (d.fikirler?.length) html += `<div class="satir">${yuz(d.uye)}<div class="balon"><b>${UYELER[d.uye][0]}</b>${d.fikirler.length} fikir ekledi<div class="baglar">${d.fikirler.map(f => bagHtml(f.id)).join("")}</div></div></div>`;
  }
  return html + (onceki ? "" : `<p class="bos">Henüz teslim yok. İlk fikirler gelince burada kendiliğinden görünür.</p>`);
}

function mesajHtml(uye, m) {
  const kime = UYELER[m.kime] ? `<span class="kime">${UYELER[m.kime][0]} için</span>` : "";
  return `<div class="satir">${yuz(uye)}<div class="balon"><b>${UYELER[uye][0]}</b>${kime}<p>${esc(m.metin)}</p>${m.fikir ? `<div class="baglar">${bagHtml(m.fikir)}</div>` : ""}</div></div>`;
}

function bagHtml(id) {
  const f = fikirler().find(x => x.id === id);
  return f ? `<button class="bag" data-git="${esc(id)}">${KONULAR[f.konu]}: ${esc(f.ad)}</button>` : "";
}

function kartHtml(f) {
  const o = oylar(f.id), yorum = teslimler().flatMap(d => (d.mesajlar || []).filter(m => m.fikir === f.id).map(m => ({ ...m, uye: d.uye }))), r = resimYolu(f), b = secim.oy[f.id];
  return `<article class="kart ${b === "ele" ? "elendi" : ""}" id="f-${esc(f.id)}">
    ${r ? `<button class="resim" data-buyut="${esc(f.id)}" aria-label="${esc(f.ad)}, büyüt"><img src="${esc(r)}" alt="" loading="lazy"></button>` : ""}
    <div class="ic"><div class="kim"><span>${KONULAR[f.konu] || ""}, ${UYELER[f.uye][0]}, <code>${esc(f.id)}</code></span>${o.length ? `<strong>${ortalama(f.id).toFixed(1)} / 5</strong>` : ""}</div>
    <h3>${esc(f.ad)}</h3><p>${esc(f.ozet)}</p>${f.ornek ? `<button class="bag" data-ornek="${esc(f.ornek)}">Örnek ekranı aç</button>` : ""}
    <details><summary>Ayrıntı${yorum.length ? `, ${yorum.length} yorum` : ""}</summary><p>${esc(f.detay)}</p>${f.neden ? `<p><b>Neden iyi:</b> ${esc(f.neden)}</p>` : ""}${f.risk ? `<p><b>Zayıf yanı:</b> ${esc(f.risk)}</p>` : ""}
    ${yorum.map(y => `<p><b>${UYELER[y.uye][0]}:</b> ${esc(y.metin)}</p>`).join("")}${o.map(x => `<p><b>${UYELER[x.uye][0]}, ${x.puan} puan:</b> ${esc(x.gerekce)}</p>`).join("")}</details>
    <div class="oy"><button data-oy="begen" data-id="${esc(f.id)}" aria-pressed="${b === "begen"}">Beğendim</button><button data-oy="ele" data-id="${esc(f.id)}" aria-pressed="${b === "ele"}">Olmasın</button><button data-bahset="${esc(f.id)}">Mesajda bahset</button><textarea data-not="${esc(f.id)}" rows="1" placeholder="Notun" aria-label="${esc(f.ad)} için notun">${esc(secim.not[f.id])}</textarea></div></div></article>`;
}

function havuzHtml() {
  const hepsi = fikirler(), l = hepsi.filter(f => (!konu || f.konu === konu) && (!kisi || f.uye === kisi)).sort((a, b) => ortalama(b.id) - ortalama(a.id));
  const dugme = (tur, deger, ad, acik) => `<button data-${tur}="${deger}" aria-pressed="${acik}">${ad}</button>`;
  return `<div class="suzgec">${dugme("konu", "", `Hepsi (${hepsi.length})`, !konu)}${Object.entries(KONULAR).map(([k, a]) => dugme("konu", k, `${a} (${hepsi.filter(f => f.konu === k).length})`, konu === k)).join("")}</div>
    <div class="suzgec">${dugme("kisi", "", "Bütün ekip", !kisi)}${EKIP_UYELERI.map(u => dugme("kisi", u, UYELER[u][0], kisi === u)).join("")}</div>
    ${l.length ? `<div class="izgara">${l.map(kartHtml).join("")}</div>` : `<p class="bos">Bu seçimde fikir yok.</p>`}`;
}

function mesajlarHtml() {
  if (!senin.length) return `<p class="bos">Henüz mesaj yazmadın. Aşağıdaki kutuya yaz; bir fikirden söz etmek için @ işaretini kullan.</p>`;
  return [...senin].reverse().map(m => {
    const cevaplar = Object.values(dosyalar).filter(d => d.cevap === m.no);
    const hal = cevaplar.length ? `${cevaplar.length} cevap geldi` : m.no <= (durum.iletilen || 0) ? "Ekibe iletildi, cevaplar bekleniyor" : "Gönderildi, ekibe iletilmesi bekleniyor";
    return `<section class="konusma"><div class="satir">${yuz("sen")}<div class="balon"><b>Sen</b><span class="kime">${hal}</span><p>${esc(m.metin)}</p><div class="baglar">${m.etiketler.map(bagHtml).join("")}</div></div></div>
      <div class="cevaplar">${cevaplar.map(d => (d.mesajlar || []).map(x => mesajHtml(d.uye, x)).join("") + ((d.fikirler || []).length ? `<div class="satir">${yuz(d.uye)}<div class="balon"><b>${UYELER[d.uye][0]}</b>yeni fikir ekledi<div class="baglar">${d.fikirler.map(f => bagHtml(f.id)).join("")}</div></div></div>` : "")).join("")}</div></section>`;
  }).join("");
}

function etiketCiz() {
  $("#etiketler").innerHTML = etiketler.map(id => { const f = fikirler().find(x => x.id === id); return `<button data-etiketsil="${esc(id)}" aria-label="${esc(f?.ad || id)} etiketini kaldır">${esc(f?.ad || id)} ×</button>`; }).join("");
}

function oneriCiz() {
  const y = $("#mesaj"), son = y.value.slice(0, y.selectionStart).match(/(?:^|\s)@([^\s@]*)$/), kutu = $("#oneri");
  if (!son) { kutu.hidden = true; return; }
  const ara = son[1].toLocaleLowerCase("tr"), l = fikirler().filter(f => (f.ad + " " + f.id + " " + UYELER[f.uye][0]).toLocaleLowerCase("tr").includes(ara)).reverse().slice(0, 8);
  kutu.hidden = !l.length;
  kutu.innerHTML = l.map(f => `<button data-oner="${esc(f.id)}"><strong>${esc(f.ad)}</strong> <span>${KONULAR[f.konu]}, ${UYELER[f.uye][0]}, ${esc(f.id)}</span></button>`).join("");
}

function etiketle(id) {
  if (!etiketler.includes(id)) etiketler.push(id);
  etiketCiz(); $("#oneri").hidden = true; $("#mesaj").focus();
}

async function gonder() {
  const y = $("#mesaj"), metin = y.value.trim(), d = $("#gonderSonuc");
  if (!metin) { d.textContent = "Önce mesajını yaz"; return y.focus(); }
  $("#gonder").disabled = true;
  try {
    const c = await fetch("/mesaj", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ metin, etiketler }) });
    if (!c.ok) throw 0;
    y.value = ""; etiketler = []; etiketCiz(); d.textContent = "Gönderildi"; sekme = "mesaj"; location.hash = sekme; await yenile(); ciz();
  } catch { d.textContent = "Gönderilemedi, mesajın kutuda duruyor. Claude oturumu açık mı?"; }
  $("#gonder").disabled = false;
}

function kararHtml() {
  if (!karar.kararlar.length) return `<p class="bos">Ekip henüz karar vermedi. Kararlar oylamadan sonra gerekçesiyle burada olacak.</p>`;
  return karar.kararlar.map(k => `<section class="kutu"><h2>${esc(k.konu)}</h2><p><strong>${esc(k.sonuc)}</strong></p><p>${esc(k.gerekce)}</p>${k.karsi ? `<p><b>Karşı görüş:</b> ${esc(k.karsi)}</p>` : ""}<div class="baglar">${(k.fikirler || []).map(bagHtml).join("")}</div></section>`).join("");
}

function soruHtml() {
  const sorular = karar.sorular.map((s, i) => `<section class="kutu"><h2>${esc(s.soru)}</h2><p>${esc(s.aciklama)}</p><div class="secenek">${s.secenekler.map(x => `<button data-soru="${i}" data-cevap="${esc(x.ad)}" aria-pressed="${secim.cevap[s.soru] === x.ad}"><strong>${esc(x.ad)}</strong><br>${esc(x.aciklama)}</button>`).join("")}</div><textarea data-not="${esc(s.soru)}" placeholder="Eklemek istediğin" aria-label="${esc(s.soru)} için notun">${esc(secim.not[s.soru])}</textarea></section>`).join("");
  return `<div class="kutu"><p>Fikir havuzundaki beğenilerin ve notların burada toplanır. Bitince kopyalayıp sohbete yapıştır.</p><div><button class="birincil" data-kopyala>Seçimlerimi kopyala</button> <span id="kopyaSonuc" role="status"></span></div></div>${sorular || `<p class="bos">Şu an sana sorulan bir şey yok. Sorular oylamadan sonra gelecek.</p>`}`;
}

function ozetMetni() {
  const ad = id => fikirler().find(f => f.id === id)?.ad || id, satirlar = ["Tasarım seçimlerim"];
  for (const [s, c] of Object.entries(secim.cevap)) satirlar.push(`Soru: ${s} Cevap: ${c}`);
  for (const [id, o] of Object.entries(secim.oy)) satirlar.push(`${o === "begen" ? "Beğendim" : "Olmasın"}: ${ad(id)} (${id})`);
  for (const [id, n] of Object.entries(secim.not)) if (n.trim()) satirlar.push(`Not, ${ad(id)}: ${n.trim()}`);
  return satirlar.join("\n");
}

function ciz() {
  $("#asama").textContent = durum.asama ? `${durum.asama}. ${durum.aciklama || ""}` : "";
  const sayi = { mesaj: senin.length, havuz: fikirler().length, karar: karar.kararlar.length, soru: karar.sorular.length };
  $("#sekmeler").innerHTML = Object.entries(SEKMELER).map(([k, a]) => `<button role="tab" data-sekme="${k}" aria-selected="${sekme === k}">${a}${sayi[k] ? ` (${sayi[k]})` : ""}</button>`).join("");
  const acik = [...document.querySelectorAll("details[open]")].map(d => d.closest("article")?.id);
  $("#icerik").innerHTML = { akis: akisHtml, mesaj: mesajlarHtml, havuz: havuzHtml, karar: kararHtml, soru: soruHtml }[sekme]();
  for (const id of acik) document.getElementById(id)?.querySelector("details")?.setAttribute("open", "");
}

const sakla = () => localStorage.setItem("tasarim-secim", JSON.stringify(secim));
const buyut = html => { $("#buyukIc").innerHTML = html; $("#buyuk").showModal(); };

document.addEventListener("click", async e => {
  const b = e.target.closest("button"); if (!b) return;
  const v = b.dataset;
  if ("kapat" in v) return $("#buyuk").close();
  if (v.buyut) return buyut(`<img src="${esc(resimYolu(fikirler().find(f => f.id === v.buyut)))}" alt="">`);
  if (v.ornek) return buyut(`<iframe src="${esc(v.ornek)}" title="Örnek ekran"></iframe>`);
  if ("kopyala" in v) {
    try { await navigator.clipboard.writeText(ozetMetni()); $("#kopyaSonuc").textContent = "Kopyalandı"; }
    catch { $("#kopyaSonuc").textContent = "Kopyalanamadı, tarayıcı izin vermedi"; }
    return;
  }
  if (v.bahset || v.oner) {
    if (v.oner) { const y = $("#mesaj"), k = y.selectionStart, bas = y.value.slice(0, k).replace(/@[^\s@]*$/, "@" + v.oner + " "); y.value = bas + y.value.slice(k); y.selectionStart = y.selectionEnd = bas.length; }
    return etiketle(v.bahset || v.oner);
  }
  if (v.etiketsil) { etiketler = etiketler.filter(x => x !== v.etiketsil); return etiketCiz(); }
  if (b.id === "gonder") return gonder();
  if (v.sekme) { sekme = v.sekme; location.hash = sekme; scrollTo(0, 0); }
  else if ("kisi" in v) kisi = kisi === v.kisi ? "" : v.kisi;
  else if ("konu" in v) konu = v.konu;
  else if (v.oy) { if (secim.oy[v.id] === v.oy) delete secim.oy[v.id]; else secim.oy[v.id] = v.oy; sakla(); }
  else if (v.soru) { secim.cevap[karar.sorular[v.soru].soru] = v.cevap; sakla(); }
  else if (v.git) { sekme = "havuz"; konu = kisi = ""; }
  else return;
  ciz();
  if (v.git) { const k = document.getElementById("f-" + v.git); k?.querySelector("details")?.setAttribute("open", ""); k?.scrollIntoView({ block: "center" }); }
});
document.addEventListener("input", e => { if (e.target.dataset.not) { secim.not[e.target.dataset.not] = e.target.value; sakla(); } });

$("#mesaj").addEventListener("input", oneriCiz);
$("#mesaj").addEventListener("keydown", e => {
  if (e.key === "Escape") $("#oneri").hidden = true;
  if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); const ilk = $("#oneri").hidden ? null : $("#oneri button"); ilk ? ilk.click() : gonder(); }
});
if (!CANLI) { $("#yazma").hidden = true; $("#canliyaGec").hidden = false; $("#canliyaGec a").href = `${SUNUCU}/#aktar=${encodeURIComponent(JSON.stringify(secim))}`; }

yenile();
setInterval(yenile, 5000);
