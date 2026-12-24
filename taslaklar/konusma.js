// Conversations of a file: the open one, the history, and how full the context of the AI is.
const ORNEK_GECMIS = () => [
  { id: "s2", ad: "Tanık listesini hazırlayalım", zaman: anGun(-3, 16, 20), dolu: 21, mesajlar: [{ kim: "ben", metin: "Tanık listesini hazırlayalım" }, { kim: "yz", metin: "Yazışmalara göre {Serkan Uludere|İSİM_4} temmuz çalışmasını, {Gülay Pekmezoğlu|İSİM_5} fesih gününü anlatabilir.", kaynak: [["yazisma", "Yazışmalar"]] }] },
  { id: "s3", ad: "Dava dilekçesindeki hesap doğru mu?", zaman: anGun(-16, 10, 5), dolu: 83, mesajlar: [{ kim: "ben", metin: "Dava dilekçesindeki hesap doğru mu?" }, { kim: "yz", metin: "Temmuz farkı 35 saat × 280,00 TL = 9.800,00 TL ediyor, dilekçedeki tutarla aynı.", kaynak: [["dilekce", "Dava dilekçesi"]] }] }];
const MODELLER = { opus: "Opus 5.6, en güçlü", sonnet: "Sonnet 5.6, dengeli", haiku: "Haiku 5.5, hızlı" };
const gidenGoster = () => $("#gidenAnahtar").setAttribute("aria-checked", !!durum.gidenGoster);
const yeniKonusma = () => ({ model: durum.model || "opus", id: yeniId(), ad: "Yeni sohbet", zaman: simdi(), dolu: 4, mesajlar: [] });
function konusmalariHazirla() { for (const d of durum.dosyalar) konusmaHazirla(d); }
function konusmaHazirla(d) {
  if (d.sohbetler) return; const k = { ...yeniKonusma(), mesajlar: d.mesajlar || [], dolu: d.mesajlar?.length ? 38 : 4 }, ilk = k.mesajlar.find(m => m.kim === "ben");
  if (ilk) k.ad = gercek(ilk.metin).slice(0, 90); d.sohbetler = d.id === "karacelik" ? [k, ...ORNEK_GECMIS()] : [k]; d.acikSohbet = k.id; delete d.mesajlar;
}
const konusma = (d = dosya) => d.sohbetler.find(k => k.id === d.acikSohbet) || d.sohbetler[0];
function konusmaBasligi() {
  const k = konusma(); $("#model").value = k.model || "opus"; $("#kad").textContent = k.ad; $("#kad").title = k.ad;
  const b = $("#dolu"); b.style.setProperty("--d", k.dolu + "%"); b.classList.toggle("cok", k.dolu >= 80); $("span", b).textContent = "%" + k.dolu; b.setAttribute("aria-label", `Yapay zekânın belleği yüzde ${k.dolu} dolu`); b.title = "Bu sohbette yapay zekânın belleği ne kadar dolu";
}
function konusmaAc(id) { dosya.acikSohbet = id; gecmisKapat(); ekliler.clear(); eklileriGoster(); sohbetCiz(); sakla(); }
function yeniSohbet() { // an empty one is used again
  const bos = dosya.sohbetler.find(k => !k.mesajlar.length), k = bos || yeniKonusma(); if (!bos) dosya.sohbetler.unshift(k); konusmaAc(k.id); $("#yaz").focus();
}
function gecmisKapat() { $("#gecmis").hidden = true; $("#gecmisDugme").setAttribute("aria-expanded", false); }
function gecmis() {
  const g = $("#gecmis"); if (!g.hidden) return gecmisKapat(); $("#gecmisDugme").setAttribute("aria-expanded", true); g.hidden = false;
  g.innerHTML = `<div class="gbas"><strong>Geçmiş konuşmalar</strong><button data-is="yeniSohbet">Yeni sohbet</button></div>` + [...dosya.sohbetler].sort((a, b) => b.zaman - a.zaman).map(k => `<div class="gsatir"><button data-kac="${k.id}" ${k.id === dosya.acikSohbet ? 'aria-current="true"' : ""}><span>${esc(k.ad)}</span><small>${zamanYaz(k.zaman)}, ${k.mesajlar.length} mesaj, %${k.dolu} dolu</small></button><button data-ksil="${k.id}" aria-label="${esc(k.ad)} sohbetini sil">Sil</button></div>`).join("");
}
function konusmaSil(id) {
  const d = dosya, eski = [d.sohbetler, d.acikSohbet]; d.sohbetler = d.sohbetler.filter(k => k.id !== id); if (!d.sohbetler.length) d.sohbetler = [yeniKonusma()]; if (d.acikSohbet === id) d.acikSohbet = d.sohbetler[0].id;
  const yenile = () => { sakla(); if (dosya === d) { sohbetCiz(); gecmisKapat(); gecmis(); } }; yenile(); bildir("Sohbet silindi.", () => { [d.sohbetler, d.acikSohbet] = eski; yenile(); });
}
function dolulukAnlat() {
  const k = konusma(); pencere(`<h2>Yapay zekânın belleği %${k.dolu} dolu</h2><div class="olcek ${k.dolu >= 80 ? "cok" : ""}"><i style="width:${k.dolu}%"></i></div><p>Konuşma ve açılan belgeler bu belleği doldurur. Dolmaya yaklaşınca yapay zekâ konuşmanın başını kaçırabilir.</p><p>Tahtadaki notlar ve belgeler dosyada durur, yeni sohbette de kullanılır.</p><div class="dugmeler"><button data-is="pencereKapat">Kapat</button><button class="birincil" data-is="ozetle" ${k.mesajlar.length ? "" : "disabled"}>Özetle ve yeni sohbete geç</button></div>`);
}
function ozetle() {
  const e = konusma(), k = { ...yeniKonusma(), ad: "Devamı: " + e.ad.replace(/^(Devamı: )+/, ""), dolu: 8 }, son = [...e.mesajlar].reverse().find(m => m.kim === "yz");
  k.mesajlar.push({ kim: "yz", yeni: true, metin: "Önceki sohbetin özeti ile devam ediyoruz." + (son ? "\nSon konu: " + son.metin.split("\n")[0] : "") }); dosya.sohbetler.unshift(k); $("#pencere").close(); konusmaAc(k.id);
}
document.addEventListener("click", e => { const v = e.target.closest("button")?.dataset || {}; if (v.kac) konusmaAc(v.kac); else if (v.ksil) konusmaSil(v.ksil); });
