// All documents in one place: look, change what is hidden, take a copy with the names hidden.
const suzgec = { ara: "", dosya: "" };

// Mim as he was first drawn, for empty screens and the first run
const mimDuran = (en = 132) => `<svg class="mim-duran" width="${en}" height="${en * 34 / 96}" viewBox="-48 -17 96 34" aria-hidden="true"><g transform="skewX(-10)"><rect x="-44" y="-15" width="88" height="30" rx="8"/><g class="goz"><rect x="6" y="-7" width="7" height="13" rx="3.500"/><rect x="22" y="-7" width="7" height="13" rx="3.500"/></g></g></svg>`;

// Remember the data before a change; the returned function puts it back.
function geriAlici() {
  const onceki = structuredClone(VERI);
  return () => { Object.assign(VERI, onceki); degisti(); };
}

// one line of a document as the AI sees it: hidden values become labels
function gidenSatir(metin, belge, etiket, yaz) {
  return metin.replace(DEGER, (_, tur, deger) => belge.acik.includes(deger) ? deger : yaz(`[${etiket[deger]}]`));
}
const belgeEtiketleri = belge => etiketler(belge.dosyalar[0] || "", belge);

function belgeIncele(id) {
  const b = belgeBul(id), etiket = belgeEtiketleri(b), dosya = dosyaBul(b.dosyalar[0]);
  const metin = giden => b.metin.map(satir => {
    const baslik = satir.startsWith("# "), s = kac(satir.replace(/^# /, ""));
    const ic = giden ? gidenSatir(s, b, Object.fromEntries(Object.entries(etiket).map(([d, e]) => [kac(d), e])), e => `<span class="ortulu">${e}</span>`) : s.replace(DEGER, '<span class="gercek-ad">$2</span>');
    return baslik ? `<h3>${ic}</h3>` : `<p>${ic}</p>`;
  }).join("");
  pencere({
    baslik: b.ad, genis: true,
    govde: `<div class="sekmeler" role="tablist"><button type="button" role="tab" data-giden="1" aria-selected="true">Yapay zekâya giden</button><button type="button" role="tab" data-giden="" aria-selected="false">Gerçek hali</button></div><div class="kagit belge-oku" tabindex="0">${metin(true)}</div>`,
    dugmeler: [{ yazi: "Kapat" }, ...(dosya ? [{ yazi: "Dosyasında aç", sinif: "ana", is: () => git("dosya", { id: dosya.id, belge: b.id }) }] : [])],
    acilinca: form => {
      const sekmeler = $$("[role=tab]", form);
      const sec = s => { sekmeler.forEach(x => x.setAttribute("aria-selected", x === s)); $(".belge-oku", form).innerHTML = metin(!!s.dataset.giden); };
      sekmeler.forEach((s, i) => {
        s.onclick = () => sec(s);
        s.onkeydown = e => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { sekmeler[1 - i].focus(); sec(sekmeler[1 - i]); } };
      });
    }
  });
}

// The copy is made here, in the browser; its name is a number so that no real name leaves with it.
function belgeIndir(id) {
  const b = belgeBul(id), etiket = belgeEtiketleri(b), ad = "belge_" + (VERI.belgeler.indexOf(b) + 1);
  const metin = b.metin.map(s => gidenSatir(s.replace(/^# /, ""), b, etiket, e => e)).join("\n\n");
  const bag = document.createElement("a");
  bag.href = URL.createObjectURL(new Blob(["\ufeff" + metin], { type: "text/plain" }));
  bag.download = ad + ".txt";
  bag.click();
  setTimeout(() => URL.revokeObjectURL(bag.href), 1000);
  const acik = bilgiler(b).filter(x => !x.gizli).length;
  haber(`İndirildi: ${ad}. Adı bilerek numarayla verildi. ${acik ? acik + " bilgi açık duruyor. " : ""}Paylaşmadan önce açıp bakın.`);
}

// remove what a file keeps about a document: its place, its strings and the bookmark
function belgeyiDosyadanTemizle(dosya, id) {
  delete dosya.yerler[id];
  dosya.ipler = dosya.ipler.filter(ip => !ip.includes("b:" + id));
  if (dosya.kaldi?.belge === id) dosya.kaldi = null;
}
function belgeCikar(id, dosyaId) {
  const geri = geriAlici(), b = belgeBul(id);
  b.dosyalar = b.dosyalar.filter(d => d !== dosyaId);
  belgeyiDosyadanTemizle(dosyaBul(dosyaId), id);
  degisti();
  haber("Belge bu dosyadan çıkarıldı. Belgeler sayfasında duruyor.", geri);
}
function belgeSilPenceresi(id) {
  const b = belgeBul(id), n = b.dosyalar.length;
  pencere({
    baslik: `${b.ad} silinsin mi?`,
    govde: `<p>${n ? n + " dosyadan da kalkar. " : ""}Saklı'daki asıl ve gizlenmiş kopyaları silinir, geri alınamaz. Bilgisayarınızdaki kendi belgenize dokunulmaz.</p><p class="pencere-not">Yapay zekâya daha önce giden mesajlar buradan geri alınamaz.</p>`,
    dugmeler: [{ yazi: "Vazgeç" }, { yazi: "Belgeyi sil", sinif: "sil", is: () => {
      VERI.dosyalar.forEach(d => belgeyiDosyadanTemizle(d, id));
      VERI.belgeler = VERI.belgeler.filter(x => x.id !== id);
      degisti();
      haber("Belge silindi.");
    } }]
  });
}
function belgeDosyayaEkle(id) {
  const b = belgeBul(id), kalan = acikDosyalar().filter(d => !b.dosyalar.includes(d.id));
  pencere({
    baslik: "Başka dosyaya ekle",
    govde: alan("Hangi dosya için?", `<select class="girdi" name="dosya">${kalan.map(d => `<option value="${d.id}">${kac(d.ad)}</option>`).join("")}</select>`, "Etiketleri o dosyada ayrı numara alır."),
    dugmeler: [{ yazi: "Vazgeç" }, { yazi: "Ekle", sinif: "ana", is: f => {
      const geri = geriAlici();
      b.dosyalar.push(f.dosya.value);
      degisti();
      haber(`${b.ad}, ${dosyaBul(f.dosya.value).kisa} dosyasına eklendi.`, geri);
    } }]
  });
}
function belgeMenusu(dugme, id) {
  const b = belgeBul(id), baskaVar = acikDosyalar().some(d => !b.dosyalar.includes(d.id));
  menuAc(dugme, [
    ...(baskaVar ? [{ yazi: "Başka dosyaya ekle", ikon: "dosya", is: () => belgeDosyayaEkle(id) }] : []),
    ...b.dosyalar.map(d => ({ yazi: `${dosyaBul(d).kisa} dosyasından çıkar`, ikon: "kapat", is: () => belgeCikar(id, d) })),
    null,
    { yazi: "Belgeyi sil", ikon: "sil", sil: true, is: () => belgeSilPenceresi(id) }
  ]);
}

const dosyaIsareti = id => { const d = dosyaBul(id); return d ? `<span class="dosya-isareti ${d.tur}"><i class="renk-im ${d.tur}"></i>${kac(d.kisa)}</span>` : ""; };

function belgeSatiri(b) {
  const liste = bilgiler(b), acik = liste.filter(x => !x.gizli).length;
  const kare = (is, ikonAdi, yazi) => `<button class="dugme kare ipucu" data-is="${is}" data-id="${b.id}" data-ipucu="${yazi}" aria-label="${kac(b.ad)}: ${yazi}">${im(ikonAdi)}</button>`;
  return `<tr><td><span class="belge-adi">${bicimIm(b.bicim, 26)}<span><strong>${kac(b.ad)}</strong><small>${b.sayfa} sayfa</small></span></span></td>
    <td data-ad="Dosyalar"><span class="isaretler">${b.dosyalar.map(dosyaIsareti).join("") || "<small>Hiçbir dosyada değil</small>"}</span></td>
    <td data-ad="Gizli bilgi">${liste.length - acik} bilgi gizli${acik ? `<small class="acik-sayi">${acik} bilgi açık</small>` : ""}</td>
    <td data-ad="Eklendiği gün">${tarihYaz(b.gun).split(" ").slice(0, 2).join(" ")} ${b.gun.slice(0, 4)}</td>
    <td><span class="satir-dugmeleri"><button class="dugme ikincil kucuk" data-is="incele" data-id="${b.id}">İncele</button>${kare("duzenle", "duzenle", "Gizlenenleri düzenle")}${kare("indir", "indir", "Gizlenmiş halini indir")}<button class="dugme kare" data-is="menu" data-id="${b.id}" aria-haspopup="menu" aria-expanded="false" aria-label="${kac(b.ad)}: daha fazla">${im("daha")}</button></span></td></tr>`;
}

EKRANLAR.belgeler = {
  baslik: "Belgeler",
  ciz(kok, secenek) {
    if (secenek.dosya) suzgec.dosya = secenek.dosya;
    const bekleyen = VERI.belgeler.filter(b => b.durum === "bekliyor"), onayli = VERI.belgeler.filter(b => b.durum === "onayli");
    const secili = !bekleyen.length;
    kok.innerHTML = `<div class="sayfa-ic">
      <div class="sayfa-bas"><h1>Belgeler</h1><button class="dugme ${secili ? "ana" : "ikincil"}" data-is="sec">${im("yukle")}Belge seç</button></div>
      ${bekleyen.length ? `<section class="bekleyenler"><h2>Onayınızı bekleyenler (${bekleyen.length})</h2><p>Onaylanana kadar dosyaya girmez, yapay zekâ göremez.</p>${bekleyen.map((b, i) => `<div class="bekleyen">${bicimIm(b.bicim, 26)}<span class="bekleyen-ad"><strong>${kac(b.ad)}</strong><small>${kac(dosyaBul(b.dosyalar[0])?.ad || "Dosyası seçilmedi")}</small></span><button class="dugme" data-is="ekleme" data-id="${b.id}">Belgeyi ekleme</button><button class="dugme ${i ? "ikincil" : "ana"}" data-is="duzenle" data-id="${b.id}">Kontrol et</button></div>`).join("")}</section>` : ""}
      ${onayli.length ? `<div class="suzgec"><label class="ara-alani">${im("ara")}<input class="girdi" id="belgeAra" type="search" placeholder="Belge adı ara" aria-label="Belge adı ara" value="${kac(suzgec.ara)}"></label>
        <select class="girdi" id="belgeDosya" aria-label="Dosyaya göre seç">${`<option value="">Bütün dosyalar</option>` + VERI.dosyalar.map(d => `<option value="${d.id}" ${d.id === suzgec.dosya ? "selected" : ""}>${kac(d.ad)}</option>`).join("")}</select></div><div id="belgeListe"></div>`
        : `<div class="bos">${mimDuran()}<h2>Henüz belge yok</h2><p>İlk belgenizi bırakın, birlikte kontrol edelim.</p></div>`}
      <p class="sayfa-dip">Değişmiş belgeyi yeni belge olarak ekleyin. Eskisi durur, isterseniz silersiniz.</p></div>`;

    const listele = () => {
      const a = suzgec.ara.trim().toLocaleLowerCase("tr");
      const l = onayli.filter(b => b.ad.toLocaleLowerCase("tr").includes(a) && (!suzgec.dosya || b.dosyalar.includes(suzgec.dosya))).sort((x, y) => y.gun.localeCompare(x.gun));
      $("#belgeListe").innerHTML = l.length
        ? `<table class="tablo belge-tablosu"><thead><tr><th>Belge</th><th>Bulunduğu dosyalar</th><th>Gizli bilgi</th><th>Eklendiği gün</th><th><span class="gizli-yazi">İşlemler</span></th></tr></thead><tbody>${l.map(belgeSatiri).join("")}</tbody></table>`
        : `<div class="bos"><p>Bu seçimde belge yok.</p><button class="dugme ikincil" data-is="temizle">Seçimi temizle</button></div>`;
    };
    if (onayli.length) {
      listele();
      $("#belgeAra").oninput = e => { suzgec.ara = e.target.value; listele(); };
      $("#belgeDosya").onchange = e => { suzgec.dosya = e.target.value; listele(); };
    }
    kok.firstElementChild.onclick = e => {
      const d = e.target.closest("[data-is]"), id = d?.dataset.id;
      if (!d) return;
      if (d.dataset.is === "sec") belgeSec();
      if (d.dataset.is === "incele") belgeIncele(id);
      if (d.dataset.is === "duzenle") git("kontrol", { belge: id });
      if (d.dataset.is === "indir") belgeIndir(id);
      if (d.dataset.is === "menu") belgeMenusu(d, id);
      if (d.dataset.is === "temizle") { suzgec.ara = suzgec.dosya = ""; ekranCiz(); }
      if (d.dataset.is === "ekleme") {
        const geri = geriAlici();
        VERI.belgeler = VERI.belgeler.filter(b => b.id !== id);
        degisti();
        haber("Belge eklenmedi.", geri);
      }
    };
    kok.firstElementChild.ondrop = e => { if (e.dataTransfer.files.length) belgeAl("", true); };
  }
};
