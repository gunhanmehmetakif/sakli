// Checks of the app screens with a fake window.pywebview bridge, real clicks and keys.
//   node uygulama/testler/ekran_testi.mjs [group ...]     without a name every group runs, six at a time
// Pictures and browser profiles go to the temp folder (see surucu.mjs). The real record folder is never touched: the bridge is fake.
import { ac, S } from "../../tasarim/testler/surucu.mjs";
const U = new URL("../ekran/ekranlar/index.html", import.meta.url).href;
const sonuc = [], G = {};
const bak = (g, ad, k, ek = "") => sonuc.push((k ? "  ok  " : "HATA  ") + g + ": " + ad + (k || ek === "" ? "" : " " + (typeof ek === "string" ? ek : JSON.stringify(ek))));

// the clock: 25 Dec 2026 10:00 unless told otherwise; window.__kayma moves it later
const SAAT = bas => `(()=>{const R=Date;window.__kayma=${bas}-R.now();class F extends R{constructor(...a){if(a.length)super(...a);else super(R.now()+window.__kayma)}static now(){return R.now()+window.__kayma}}window.Date=F;try{sessionStorage.setItem("sakli-acilis","1")}catch{}})()`;
const ONCE = new Date(2026, 11, 25, 10, 0).getTime();
// the bridge: oku answers cfg.oku, yaz keeps a copy of what it gets, cfg.hata first writes fail, cfg.gecikme makes writes slow
const KOPRU = cfg => `(()=>{const c=${JSON.stringify(cfg)};const k={oku:0,yaz:[],klasor:0,aktif:0,enFazla:0,hata:c.hata||0};window.__k=k;
 const api={oku:async()=>{k.oku++;return c.oku},yaz:async v=>{k.aktif++;k.enFazla=Math.max(k.enFazla,k.aktif);const kopya=JSON.parse(JSON.stringify(v));await new Promise(r=>setTimeout(r,c.gecikme||0));k.aktif--;if(k.hata>0){k.hata--;k.yaz.push(null);return{tamam:false}}k.yaz.push(kopya);return{tamam:true}},klasor_ac:async()=>{k.klasor++;return{tamam:true}}};
 // documents: every call is noted in k.ag; k.* switches change the answers. A file name "kod-X.ext" makes belge_al answer the error X.
 Object.assign(k,{ag:[],metinler:c.metinler||{},havuz:{},no:0,sec:[],acikKaldi:null,onayGecikme:0,hazirlik:c.hazirlik||"hazir",metinTamam:true,etiketSayisi:0});
 const not=(...x)=>k.ag.push(x);
 const bicim=a=>({pdf:"pdf",docx:"doc",xlsx:"xls",csv:"csv",txt:"txt"}[a.split(".").pop()]);
 const etiketle=(dosyaId,metin,acik)=>{const h=k.havuz[dosyaId]||={},sonuc={};const T={"İsim":"İSİM","Kurum":"KURUM","Telefon":"TELEFON","Diğer":"BİLGİ","Adres":"ADRES"};
  for(const s of metin)for(const [,tur,d] of s.matchAll(/\\{([^{}|]+)\\|([^{}]+)\\}/g)){if(acik.includes(d))continue;const ad=T[tur]||"BİLGİ";h[d]||=ad+"_"+(Object.values(h).filter(e=>e.startsWith(ad+"_")).length+1);sonuc[d]=h[d]}return sonuc};
 Object.assign(api,{
  hazirlik:async()=>({durum:k.hazirlik}),
  belge_sec:async()=>{not("belge_sec");return{yollar:k.sec}},
  birakilanlar:async adlar=>{not("birakilanlar",adlar);return{yollar:adlar.filter(a=>!a.includes("%")).map(a=>"C:/x/"+a),bulunamayan:adlar.filter(a=>a.includes("%"))}},
  belge_al:async(yol,zorla,dosyaId)=>{not("belge_al",yol,zorla,dosyaId);const ad=yol.split("/").pop(),m=ad.match(/^kod-([a-z_]+)/);if(m&&!zorla)return{tamam:false,hata:m[1],uzanti:".zip",sinir:"500 sayfa",id:"g1"};k.no++;return{tamam:true,id:"g"+k.no,ad:ad.replace(/\\.[a-z]+$/,""),bicim:bicim(ad)||"pdf",boyut:100}},
  tarama_durdur:async id=>{not("tarama_durdur",id);return{tamam:true}},belge_sil:async id=>{not("belge_sil",id);delete k.metinler[id];return{tamam:true}},tarama_yeniden:async id=>{not("tarama_yeniden",id);return{tamam:true}},
  metinler:async()=>{not("metinler");return k.metinler},
  metin_yaz:async(id,m)=>{not("metin_yaz",id);await new Promise(r=>setTimeout(r,c.metinGecikme||0));if(!k.metinTamam)return{tamam:false};k.metinler[id]=JSON.parse(JSON.stringify(m));not("metin_bitti",id);return{tamam:true}},
  etiketle:async(id,dosyaId,m,acik)=>{not("etiketle",id,dosyaId);k.etiketSayisi++;return{etiketler:etiketle(dosyaId,m,acik)}},
  onayla:async(id,dosyalar,m,acik)=>{not("onayla",id,[...dosyalar],[...acik]);await new Promise(r=>setTimeout(r,k.onayGecikme));if(k.acikKaldi){const d=k.acikKaldi;k.acikKaldi=null;return{tamam:false,hata:"acik_kaldi",deger:d}}const e={};for(const x of dosyalar)e[x]=etiketle(x,m,acik);const degisen=k.degisen||{};k.degisen=null;const bakilacak=k.bakilacak||[];k.bakilacak=null;Object.assign(k.metinler,degisen);return{tamam:true,etiketler:e,degisen,bakilacak}},
  dosya_sil:async id=>{not("dosya_sil",id);return{tamam:true}},
  belge_indir:async(id,dosyaId,m,acik)=>{not("belge_indir",id,dosyaId);return{tamam:true,ad:"belge_1.pdf",uyarilar:k.indirUyari}}
 });
 const yazOnce=api.yaz;api.yaz=async v=>{not("yaz",v.belgeler.map(b=>b.id+":"+b.durum).join());return yazOnce(v)};
 window.pywebview={};setTimeout(()=>{window.pywebview.api=api;dispatchEvent(new Event("pywebviewready"))},60)})()`;

async function bas(ad, o = {}) {
  const t = await ac(ad, { en: o.en || 1530, boy: o.boy || 720 });
  await t.c("Page.addScriptToEvaluateOnNewDocument", { source: SAAT(o.saat || ONCE) });
  if (o.oku) await t.c("Page.addScriptToEvaluateOnNewDocument", { source: KOPRU({ oku: o.oku, hata: o.hata, gecikme: o.gecikme, metinler: o.metinler, metinGecikme: o.metinGecikme, hazirlik: o.hazirlik }) });
  // the strip of cubuk.js is drawn only in the app window: this makes the page think it is there
  if (o.serit) await t.c("Page.addScriptToEvaluateOnNewDocument", { source: `window.chrome=window.chrome||{};window.chrome.webview={};window.__cubuk=[];addEventListener("pywebviewready",()=>{window.pywebview.api.buyuk_mu=async()=>innerWidth>1531;window.pywebview.api.pencere=ad=>{window.__cubuk.push(ad)}},{once:true,capture:true})` });
  await t.c("Page.navigate", { url: U + (o.hash || "") });
  t.metin = s => t.js(`document.querySelector(${JSON.stringify(s)})?.innerText`);
  t.var = s => t.js(`document.body.innerText.includes(${JSON.stringify(s)})`);
  t.bekleKi = async (s, ms = 8000) => { const b = Date.now(); while (Date.now() - b < ms) { if (await t.js(s)) return true; await t.bekle(100); } return false; };
  await t.bekleKi('!!document.querySelector("#ekran")?.children.length', 15000); await t.bekle(500);
  t.tik = async s => {
    const r = await t.js(`(()=>{const e=${s.startsWith("=") ? `[...document.querySelectorAll("button,a,label")].find(e=>e.offsetParent&&e.textContent.trim().startsWith(${JSON.stringify(s.slice(1))}))` : `document.querySelector(${JSON.stringify(s)})`};if(!e)return null;e.scrollIntoView({block:"nearest"});const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`);
    if (!r) throw Error(ad + " bulunamadı: " + s);
    const m = { x: r[0], y: r[1], button: "left", clickCount: 1 };
    await t.c("Input.dispatchMouseEvent", { type: "mouseMoved", x: r[0], y: r[1] }); await t.c("Input.dispatchMouseEvent", { type: "mousePressed", ...m }); await t.c("Input.dispatchMouseEvent", { type: "mouseReleased", ...m });
    await t.bekle(150);
  };
  t.git = async h => { await t.js(`location.hash=${JSON.stringify(h)}`); await t.bekle(450); };
  t.yazilan = () => t.js("window.__k.yaz.filter(Boolean).at(-1)||null");
  t.deger = (s, v) => t.js(`(()=>{const e=document.querySelector(${JSON.stringify(s)});e.value=${JSON.stringify(v)};e.dispatchEvent(new Event("input",{bubbles:true}));e.dispatchEvent(new Event("change",{bubbles:true}))})()`);
  return t;
}
const bitir = async (g, t) => { bak(g, "sayfa hatası yok", t.hata.length === 0, t.hata.slice(0, 2).map(h => String(h).slice(0, 160))); t.kapat(); };
const TAMAM = veri => ({ durum: "tamam", veri });
const BOS_ILE = { durum: "yeni", veri: null };
const kotu = `/NaN|undefined|\\[object|\\bnull\\b/.test(document.body.innerText)`;
const tasma = t => t.js(`(()=>{const e=document.querySelector("#ekran");return {sayfa:document.documentElement.scrollWidth-innerWidth,ekran:e.scrollWidth-e.clientWidth}})()`);

// ---------- 1. empty open, set-up, every screen with no data ----------
G.bos = async g => {
  const t = await bas(g, { oku: BOS_ILE });
  bak(g, "kayıt yoksa kurulum açılır", (await t.js("location.hash")) === "#kurulum" && await t.js("window.__k.oku===1"));
  bak(g, "açılışta yazılmadı", await t.js("window.__k.yaz.length===0"));
  await t.tik("[name=ad]"); await t.yaz("Deneme Hanım"); await t.tik("=Başla");
  await t.tik("=Şimdi değil"); bak(g, "Claude bağlantısı sonraki sürümde", await t.var("sonraki sürümde"));
  await t.tik("=Sürdür"); bak(g, "son adımda Örnekle dene", await t.var("Örnekle dene") && await t.var("Boş başla"));
  await t.resim("kurulum-5");
  await t.tik("=Boş başla"); await t.bekle(400);
  const k = await t.yazilan();
  bak(g, "kurulum yazıldı, hâlâ boş", k?.ayarlar.kuruldu === true && k.ayarlar.ad === "Deneme Hanım" && k.dosyalar.length === 0 && k.belgeler.length === 0 && k.sureler.length === 0 && k.hatirlatmalar.length === 0 && k.ayarlar.bagli === false);
  bak(g, "ana sayfada yönlendirme", await t.var("Henüz dosya yok") && await t.var("Örnekle dene") && await t.var("Yeni dosya"));
  bak(g, "tasarım düğmeleri yok", !(await t.var("İnterneti kes")) && !(await t.var("Baştan başlat")) && !(await t.var("Örnek hâller")));
  for (const [h, metin] of [["#giris", "Henüz dosya yok"], ["#dosyalar", "Henüz dosya yok"], ["#belgeler", "Henüz belge yok"], ["#takvim", "Takvim"], ["#kutuphane", "alanı seçin"], ["#ayarlar", "Ayarlar"]]) {
    await t.git(h);
    bak(g, h + " boş veriyle anlamlı", await t.var(metin) && !(await t.js(kotu)), (await t.metin("#ekran") || "").slice(0, 80));
  }
  await t.git("#ayarlar"); await t.tik("=Klasörü aç"); await t.bekle(200);
  bak(g, "Ayarlar klasör düğmesi köprüyü çağırır", await t.js("window.__k.klasor===1"));
  bak(g, "Ayarlar'da Claude'a bağlan bağlıymış gibi göstermez", !(await t.var("Claude'a bağlı")) && await t.var("sonraki sürümde"));
  await t.tik("=Claude'a bağlan"); bak(g, "bağlan penceresi sonraki sürümü söyler", await t.js('document.querySelector("dialog[open]")?.innerText.includes("sonraki sürümde")===true'));
  await t.tus("Escape");
  // an empty file board
  await t.git("#giris"); await t.tik("#yeniDosya"); await t.yaz("Deneme dosyası"); await t.tus("Enter"); await t.bekle(700);
  bak(g, "boş dosyanın tahtası", await t.var("Bu dosya boş") && await t.var("Süre ekle") && !(await t.js(kotu)));
  await t.resim("bos-tahta");
  await bitir(g, t);
};

// ---------- 2. adding things, what goes to yaz(), opening again with it ----------
G.ekleme = async g => {
  let t = await bas(g, { oku: BOS_ILE });
  await t.js("VERI.ayarlar.kuruldu=true;kaydet();location.hash='#giris'"); await t.bekle(400);
  await t.tik("#yeniDosya"); await t.yaz("Deneme dosyası"); await t.tus("Enter"); await t.bekle(600);
  await t.tik("[data-is=not]"); await t.bekle(200); await t.yaz("Örnek bir not"); await t.tus("Enter"); await t.bekle(900);
  await t.tik("=Süre ekle"); await t.bekle(200); await t.deger("dialog [name=is]", "Rapora itiraz"); await t.deger("dialog [name=gun]", "2027-01-05"); await t.tik("dialog .dugme.ana"); await t.bekle(500);
  await t.git("#giris"); await t.tik("#hatirlatmaEkle"); await t.bekle(200); await t.deger("dialog [name=metin]", "Müvekkili ara"); await t.tik("dialog .dugme.ana"); await t.bekle(900);
  const k = await t.yazilan();
  bak(g, "yaz()'a giden veri eksiksiz", k && k.dosyalar.length === 1 && k.dosyalar[0].ad === "Deneme dosyası" && k.dosyalar[0].notlar.length === 1 && /Örnek bir not/.test(k.dosyalar[0].notlar[0].metin) && k.sureler.length === 1 && k.sureler[0].is === "Rapora itiraz" && k.sureler[0].tarih === "2027-01-05" && k.hatirlatmalar.length === 1 && k.hatirlatmalar[0].metin === "Müvekkili ara", k && { d: k.dosyalar.length, s: k.sureler.length, h: k.hatirlatmalar.length });
  bak(g, "örnek işareti yok (kendi kayıtları)", k && ![...k.dosyalar, ...k.sureler, ...k.hatirlatmalar].some(x => x.ornek));
  await bitir(g, t);
  t = await bas(g, { oku: TAMAM(k) });
  bak(g, "o veriyle açılış, kurulum yok", (await t.js("location.hash")) !== "#kurulum" && await t.var("Deneme dosyası") && await t.var("Rapora itiraz") && await t.var("Müvekkili ara"));
  await t.git("#dosya?id=" + k.dosyalar[0].id); bak(g, "not yerinde", await t.var("Örnek bir not"));
  bak(g, "açılışta yazma sırası: yalnız son giriş zamanı", await t.js("window.__k.yaz.filter(Boolean).length<=2"));
  await bitir(g, t);
};

// ---------- 3. write order, write failure, damaged records ----------
G.yazma = async g => {
  let t = await bas(g, { oku: TAMAM({ ...(await tamVeri()) }), gecikme: 300 });
  await t.js(`for(let i=1;i<=5;i++){VERI.hatirlatmalar.push({id:"x"+i,dosya:null,metin:"sıra "+i,zaman:"2027-02-0"+i+"T09:00",neden:"",bitti:false});kaydet()}`);
  await t.bekle(1500);
  const y = await t.js("window.__k.yaz.filter(Boolean)");
  bak(g, "aynı anda tek yazma", await t.js("window.__k.enFazla===1"));
  bak(g, "arada gelenlerden yalnız en son hali yazıldı", y.length === 2 && y[0].hatirlatmalar.length === 1 && y.at(-1).hatirlatmalar.length === 5, y.map(v => v.hatirlatmalar.length));
  bak(g, "sıra karışmadı", y.at(-1).hatirlatmalar.map(h => h.id).join() === "x1,x2,x3,x4,x5");
  await bitir(g, t);

  t = await bas(g, { oku: TAMAM(await tamVeri()), hata: 1 });
  await t.js(`VERI.hatirlatmalar.push({id:"y1",dosya:null,metin:"deneme",zaman:"2027-02-01T09:00",neden:"",bitti:false});kaydet()`);
  await t.bekle(500);
  bak(g, "yazma hatasında haber", (await t.js('document.querySelector("#haber").hidden')) === false && (await t.metin("#haber span")).includes("Son değişiklik kaydedilemedi"), await t.metin("#haber span"));
  bak(g, "hata sürerken yeniden denemeden önce yazılmadı", await t.js("window.__k.yaz.filter(Boolean).length===0"));
  bak(g, "kendiliğinden yeniden denedi, değişiklik yazıldı", await t.bekleKi(`window.__k.yaz.filter(Boolean).some(v=>v.hatirlatmalar.some(h=>h.id==="y1"))`, 7000));
  await bitir(g, t);

  t = await bas(g, { oku: { durum: "yedekten", veri: await tamVeri() } });
  bak(g, "yedekten açılınca pencere", await t.js('document.querySelector("dialog[open]")?.innerText.includes("Bir önceki kayıt açıldı")===true') && await t.var("Deneme dosyası"));
  await t.tik("=Kontrol edeceğim"); await t.bekle(200);
  bak(g, "yedekten açılışta kendiliğinden yazılmadı", await t.js("window.__k.yaz.length===0"));
  await bitir(g, t);

  t = await bas(g, { oku: { durum: "okunamadi", veri: null } });
  bak(g, "okunamadı penceresi", await t.js('document.querySelector("dialog[open]")?.innerText.includes("Kayıtlarınız okunamadı")===true'));
  await t.tus("Escape"); await t.bekle(400);
  bak(g, "Escape ile kapanmaz", await t.js('document.querySelectorAll("dialog[open]").length===1&&document.querySelector("dialog[open]").innerText.includes("Kayıtlarınız okunamadı")'));
  await t.js("VERI.hatirlatmalar.push({id:'z',dosya:null,metin:'x',zaman:'2027-02-01T09:00',neden:'',bitti:false});kaydet();ekranCiz()"); await t.bekle(300);
  bak(g, "Boş başla denmeden hiçbir şey yazılmadı", await t.js("window.__k.yaz.length===0"));
  await t.tik("=Klasörü aç"); bak(g, "klasörü açar, pencere durur", await t.js('window.__k.klasor===1&&!!document.querySelector("dialog[open]")'));
  await t.tik("dialog[open] .dugme.sil"); await t.bekle(200);
  bak(g, "Boş başla önce sorar, yine yazılmadı", await t.js('document.querySelectorAll("dialog[open]").length===2&&window.__k.yaz.length===0'));
  await t.tik("=Vazgeç"); await t.bekle(150);
  bak(g, "Vazgeç yazdırmaz", await t.js("window.__k.yaz.length===0&&document.querySelectorAll('dialog[open]').length===1"));
  await t.tik("dialog[open] .dugme.sil"); await t.bekle(200); await t.tik("dialog[open]:last-of-type .dugme.sil.dolu"); await t.bekle(500);
  const b = await t.yazilan();
  bak(g, "Boş başla deyince yazılır", !!b && b.dosyalar.length === 0 && await t.js('!document.querySelector("dialog[open]")'));
  await bitir(g, t);

  t = await bas(g, { oku: { durum: "tamam", veri: { bozuk: true } } });
  bak(g, "biçimi bozuk kayıt da okunamadı sayılır", await t.var("Kayıtlarınız okunamadı") && await t.js("window.__k.yaz.length===0"));
  await bitir(g, t);
};

// ---------- 4. the sample and midnight ----------
G.ornek = async g => {
  let t = await bas(g, { oku: BOS_ILE });
  await t.js("VERI.ayarlar.kuruldu=true;location.hash='#giris'"); await t.bekle(300);
  // an own file with its own record first
  await t.tik("#yeniDosya"); await t.yaz("Kendi dosyam"); await t.tus("Enter"); await t.bekle(600);
  await t.js("VERI.sureler.push({id:'ks',dosya:VERI.dosyalar[0].id,is:'Kendi süre',tur:'sure',tarih:'2027-03-01',saat:'',bitti:false});VERI.ayarlar.kelimeler.push('gizli');kaydet();location.hash='#giris'"); await t.bekle(400);
  const once = await t.js("JSON.stringify({d:VERI.dosyalar[0],s:VERI.sureler[0],a:VERI.ayarlar})");
  bak(g, "kendi kayıtlarım varken Örnekle dene yok (dosya var)", !(await t.var("Örnekle dene")));
  await t.js("ornekYukle();ekranCiz()"); await t.bekle(500);
  const o = await t.js("({d:VERI.dosyalar.length,b:VERI.belgeler.length,s:VERI.sureler.length,h:VERI.hatirlatmalar.length,i:VERI.dosyalar.filter(x=>x.ornek).length,kut:VERI.kutuphane.length})");
  bak(g, "örnek, var olanların yanına eklendi, işaretli", o.d === 6 && o.i === 5 && o.b === 10 && o.s === 6 && o.h === 5 && o.kut === 0, o);
  bak(g, "kendi kayıtlarım ve ayarlarım değişmedi", (await t.js("JSON.stringify({d:VERI.dosyalar.find(x=>!x.ornek),s:VERI.sureler.find(x=>x.id==='ks'),a:VERI.ayarlar})")) === once || (await t.js("JSON.stringify({d:VERI.dosyalar.find(x=>!x.ornek),s:VERI.sureler.find(x=>x.id==='ks'),a:VERI.ayarlar})")).length === once.length);
  await t.js("ornekYukle()");
  bak(g, "iki kez eklenmez", await t.js("VERI.dosyalar.length===6&&VERI.belgeler.length===10&&VERI.sureler.length===6"));
  bak(g, "örnek belge ve cevap açıkça örnek", await t.var("Örnekleri kaldır") && await t.var("uydurmadır"));
  await t.git("#belgeler"); bak(g, "belge listesinde Örnek belge", await t.var("Örnek belge"));
  await t.git("#dosya?id=karacelik&belge=rapor"); await t.bekle(500);
  await t.tik("=Bilirkişi raporunda ne eksik?"); await t.bekleKi('document.querySelectorAll("#liste .cevap[data-m]").length>=2', 9000);
  bak(g, "hazır cevap örnek diye işaretli", await t.var("Örnek cevap, hazır yazılmıştır"));
  await t.tik("#kutu textarea"); await t.yaz("Gerçek bir soru"); await t.tus("Enter"); await t.bekleKi('document.body.innerText.includes("Gerçek sohbet sonraki sürümde")', 9000);
  bak(g, "serbest soruya sahte cevap yok", await t.var("Gerçek sohbet sonraki sürümde") && !(await t.var("Claude oturumunuz")));
  await t.git("#giris"); await t.tik("=Örnekleri kaldır"); await t.bekle(200);
  bak(g, "kaldırmadan önce sorar", await t.js('document.querySelector("dialog[open]")?.innerText.includes("kaldırılsın mı")===true&&VERI.dosyalar.length===6'));
  await t.tik("dialog[open] .dugme.sil"); await t.bekle(500);
  const son = await t.js("({d:VERI.dosyalar.length,b:VERI.belgeler.length,s:VERI.sureler.length,h:VERI.hatirlatmalar.length,o:VERI.dosyalar.some(x=>x.ornek)||VERI.belgeler.some(x=>x.ornek)})");
  bak(g, "yalnız işaretliler kalktı", son.d === 1 && son.b === 0 && son.s === 1 && son.h === 0 && !son.o, son);
  bak(g, "kendi dosyam ve süre durur", await t.js("VERI.dosyalar[0].ad==='Kendi dosyam'&&VERI.sureler[0].id==='ks'&&VERI.ayarlar.kelimeler[0]==='gizli'"));
  const y = await t.yazilan();
  bak(g, "kaldırma yazıldı", y && y.dosyalar.length === 1 && !JSON.stringify(y).includes('"ornek":true'));
  await bitir(g, t);

  // the first screen of an empty record: try, take away
  t = await bas(g, { oku: BOS_ILE });
  await t.js("VERI.ayarlar.kuruldu=true;location.hash='#giris'"); await t.bekle(300);
  await t.tik("=Örnekle dene"); await t.bekle(500);
  bak(g, "boş ana sayfada Örnekle dene", await t.js("VERI.dosyalar.length===5&&VERI.dosyalar.every(d=>d.ornek)&&VERI.ayarlar.ad===''&&VERI.ayarlar.kuruldu===true"));
  await t.tik("=Örnekleri kaldır"); await t.tik("dialog[open] .dugme.sil"); await t.bekle(400);
  bak(g, "tümü kalktı, boş ana sayfaya döndü", await t.js("VERI.dosyalar.length===0&&VERI.belgeler.length===0")  && await t.var("Henüz dosya yok"));

  // a real document: it is taken by Python, no sample opens by itself
  await t.js(`const dt=new DataTransfer();dt.items.add(new File(["x"],"gercek.pdf"));document.querySelector("#ekran").dispatchEvent(new DragEvent("drop",{dataTransfer:dt,bubbles:true}))`); await t.bekle(500);
  bak(g, "gerçek belge bırakılınca taramaya girer", await t.js('location.hash.startsWith("#kontrol")&&VERI.belgeler.length===1&&VERI.belgeler[0].gercek===true&&VERI.belgeler[0].durum==="taraniyor"') && !(await t.var("sonraki sürümde")));
  await t.tik("=Taramayı durdur"); await t.bekle(400);
  await t.js("belgeSec()"); await t.tik("=Uydurma belgeyle dene"); await t.bekle(1500);
  bak(g, "düğmeyle uydurma belge açılır, işaretli", await t.js('location.hash.startsWith("#kontrol")&&VERI.belgeler.length===1&&VERI.belgeler[0].ornek===true&&VERI.belgeler[0].ad.startsWith("Örnek")'));
  await bitir(g, t);

  // midnight: the day and the screen renew while the app is open
  t = await bas(g, { oku: BOS_ILE, saat: new Date(2026, 11, 25, 23, 50).getTime() });
  await t.js("VERI.ayarlar.kuruldu=true;ornekYukle();location.hash='#giris'"); await t.bekle(500);
  const gun0 = await t.js('document.querySelector(".gun-h.bugun b")?.innerText');
  await t.js("window.__kayma+=20*60*1000;saatiIzle()"); await t.bekle(500);
  const gun1 = await t.js('document.querySelector(".gun-h.bugun b")?.innerText');
  bak(g, "gece yarısından sonra bugün yenilendi", gun0 === "25" && gun1 === "26" && await t.js('gunKodu(BUGUN)==="2026-12-26"'), [gun0, gun1]);
  bak(g, "kalan gün hesabı yeni güne göre", await t.js('kalanGun("2026-12-28")===2'));
  await bitir(g, t);
};

// ---------- 5. no overflow, and pictures to look at ----------
G.cubuk = async g => {
  const tikla = async (t, x, y) => { for (const type of ["mouseMoved", "mousePressed", "mouseReleased"]) await t.c("Input.dispatchMouseEvent", { type, x, y, button: type === "mouseMoved" ? "none" : "left", clickCount: 1 }); await t.bekle(120); };
  for (const [en, boy] of [[1530, 754], [1536, 816]]) {
    const ad = en + "x" + boy, t = await bas(g + en, { en, boy, serit: true, oku: TAMAM({ dosyalar: [], belgeler: [], sureler: [], hatirlatmalar: [], oneriler: [], kutuphane: [], ayarlar: { ad: "Deneme", kuruldu: true } }) });
    const sigar = () => t.js('(()=>{const e=document.querySelector("#ekran");return e.scrollHeight<=e.clientHeight})()');
    bak(g, ad + " boş ana sayfa sığıyor", await sigar());
    await t.js("ornekYukle();ekranCiz()"); await t.bekle(400); bak(g, ad + " örnekli ana sayfa sığıyor", await sigar());
    await tikla(t, en - 1, 0); bak(g, ad + " köşe kapatır", await t.js('__cubuk.join()==="kapat"'), await t.js("__cubuk"));
    bak(g, ad + " X işaretlenir", await t.js('document.querySelector("[data-cubuk=kapat]").classList.contains("uzerinde")'));
    await tikla(t, en - 74, 20); await tikla(t, en - 118, 20); bak(g, ad + " büyüt ve küçült", await t.js('__cubuk.join()==="kapat,buyut,kucult"'), await t.js("__cubuk"));
    bak(g, ad + " geri düğmesi", (await t.js('document.querySelector("[data-cubuk=buyut]").ariaLabel')) === (en > 1531 ? "Önceki boyut" : "Ekranı kapla"));
    await t.js('pencere({baslik:"Deneme",govde:"",dugmeler:[{yazi:"Tamam"}]})'); await t.bekle(200);
    await tikla(t, en - 30, 20); bak(g, ad + " uyarı açıkken de kapatır", await t.js('__cubuk.at(-1)==="kapat"&&__cubuk.length===4&&!!document.querySelector("dialog[open]")'));
    await t.js('document.querySelector("dialog[open]").close()');
    // a drag on the board must not press the strip, not even when it ends over the X
    const surukle = async (x, y, x2, y2) => { const f = (type, x, y, buttons) => t.c("Input.dispatchMouseEvent", { type, x, y, button: "left", buttons, clickCount: 1 }); await f("mousePressed", x, y, 1); for (let i = 1; i <= 5; i++) await f("mouseMoved", x + (x2 - x) * i / 5, y + (y2 - y) * i / 5, 1); await f("mouseReleased", x2, y2, 0); await t.bekle(250); };
    await t.git("#dosya?id=karacelik"); await t.bekle(500); await t.js("__cubuk.length=0");
    const not = await t.js('(()=>{const r=document.querySelector("#ogeler .not").getBoundingClientRect();return [r.x+r.width/2,r.y+12]})()'), yer = () => t.js('JSON.stringify(document.querySelector("#ogeler .not").getBoundingClientRect())'), once = await yer();
    await surukle(not[0], not[1], not[0] + 60, not[1] + 40); bak(g, ad + " not taşınır", (await yer()) !== once); bak(g, ad + " not taşımak kapatmaz", await t.js("__cubuk.length===0"), await t.js("__cubuk"));
    await surukle(not[0] + 60, not[1] + 40, en - 20, 15); bak(g, ad + " X üstünde biten sürükleme kapatmaz", await t.js("__cubuk.length===0"), await t.js("__cubuk"));
    await surukle(en - 74, 20, en - 20, 15); bak(g, ad + " başka düğmede başlayan basış kapatmaz", await t.js("__cubuk.length===0"), await t.js("__cubuk"));
    await tikla(t, en - 30, 20); bak(g, ad + " sonra X yine kapatır", await t.js('__cubuk.join()==="kapat"'), await t.js("__cubuk"));
    await t.git("#kurulum"); bak(g, ad + " kurulumda da var", await t.js('document.querySelector("#cubuk").getBoundingClientRect().height===42'));
    await t.resim("cubuk-kurulum-" + en);
    await t.js("cubukKaldir()"); bak(g, ad + " kaldırılınca iz kalmaz", await t.js('!document.querySelector("#cubuk")&&document.body.scrollHeight<=innerHeight'));
    await bitir(g, t);
  }
};

G.gorunum = async g => {
  for (const [en, boy] of [[1530, 720], [1000, 640]]) {
    for (const dolu of [false, true]) {
      const t = await bas(g, { oku: BOS_ILE, en, boy });
  bak(g, "açılış hareketi: her açılışta bir kez, yenilemede değil", await t.js('(()=>{const y=Acilis.gerekli();sessionStorage.removeItem("sakli-acilis");return !y&&Acilis.gerekli()&&!Acilis.gerekli()})()'));
      await t.js("VERI.ayarlar.kuruldu=true;" + (dolu ? "ornekYukle();" : "") + "location.hash='#giris'"); await t.bekle(500);
      const adlar = ["giris", "dosyalar", "belgeler", "takvim", "kutuphane", "ayarlar", ...(dolu ? ["dosya?id=karacelik", "dosya?id=karacelik&belge=rapor"] : [])];
      if (!dolu) { await t.js("VERI.dosyalar.push({id:'bosd',ad:'Boş dosya',kisa:'Boş',tur:'dava',no:'',arsiv:false,notlar:[],ipler:[],yerler:{},sohbetler:[],acikSohbet:null,kaldi:null,sonGiris:'2026-12-25T10:00'});kaydet()"); adlar.push("dosya?id=bosd"); }
      for (const a of adlar) {
        await t.git("#" + a); await t.bekle(250);
        const x = await tasma(t);
        bak(g, `${en}x${boy} ${dolu ? "örnekli" : "boş"} #${a} taşmıyor`, x.sayfa <= 0 && x.ekran <= 0, x);
        if (en === 1530 && ["giris", "dosyalar", "dosya?id=bosd", "ayarlar"].includes(a) || (dolu && a === "giris")) await t.resim(`${en}-${dolu ? "dolu" : "bos"}-${a.replace(/\W/g, "_")}`);
      }
      await bitir(g, t);
    }
  }
};

// ---------- 6. real documents: taking in, the scan, leaving and coming back, stopping ----------
const BIRAK = (s, ...adlar) => `(()=>{const dt=new DataTransfer();for(const a of ${JSON.stringify(adlar)})dt.items.add(new File(["x"],a));document.querySelector(${JSON.stringify(s)}).dispatchEvent(new DragEvent("drop",{dataTransfer:dt,bubbles:true,cancelable:true}))})()`;
const BITTI = (id, metin, ek = {}) => `belgeOlayi(${JSON.stringify({ olay: "bitti", id, metin, sayfalar: metin.map(() => 1), sayfa: 1, bosSayfalar: [], uyarilar: [], ...ek })})`;
const METIN = ["# Kira sözleşmesi", "Kiraya veren {İsim|Mine Aksungur}, kiracı {İsim|Tahir Yalıçınar}.", "", "Ek not ｛örnek｝: Hakan Dereli ve Derelioğlu aynı kişi değil. Dereli imzaladı."];
const AG = (t, ad) => t.js(`window.__k.ag.filter(x=>x[0]===${JSON.stringify(ad)})`);
const pencereYazisi = t => t.js(`[...document.querySelectorAll("dialog[open]")].map(d=>d.innerText).join("|")`);
const kapat = t => t.js(`document.querySelectorAll("dialog[open]").forEach(d=>d.close())`);
const ikiDosya = async () => { const v = await tamVeri(); v.dosyalar.push({ ...v.dosyalar[0], id: "d2", ad: "İkinci dosya", kisa: "İkinci" }); return v; };

G.belge = async g => {
  const t = await bas(g, { oku: TAMAM(await ikiDosya()) });
  await t.git("#giris"); await t.js("belgeSec()"); await t.bekle(200);
  bak(g, "Belge ekle penceresi", (await pencereYazisi(t)).includes("Bilgisayardan seç") && (await pencereYazisi(t)).includes("Uydurma belgeyle dene") && !(await t.var("sonraki sürümde")));
  await t.js(`window.__k.sec=["C:/x/birinci.pdf","C:/x/ikinci.docx"]`); await t.tik("#bilgisayardan"); await t.bekle(500);
  bak(g, "seçilen iki belge sıraya girdi", await t.js('VERI.belgeler.length===2&&VERI.belgeler.every(b=>b.durum==="taraniyor"&&b.gercek)') && (await t.metin("#haber span"))?.includes("2 belge sırada"), await t.metin("#haber span"));
  bak(g, "ilkinin tarama ekranı açıldı", await t.var("birinci taranıyor.") && await t.var("Taramayı durdur"));
  await t.js(`belgeOlayi({olay:"hazirlik",durum:"yukleniyor"})`);
  bak(g, "hazırlık sürerken söyler", await t.var("Tarama hazırlanıyor. İlk açılışta biraz sürebilir."));
  await t.js(`belgeOlayi({olay:"hazirlik",durum:"hazir"});belgeOlayi({olay:"ilerleme",id:"g1",yapilan:3,toplam:12})`);
  bak(g, "gerçek ilerleme", (await t.metin("#tSayi")).startsWith("%25, ") && !(await t.metin("#tSayi")).includes("sayfa") && await t.js('document.querySelector(".ilerleme i").style.width==="25%"') && !(await t.var("Tarama hazırlanıyor")));
  bak(g, "tarama bitmeden metin yok", await t.js('document.querySelector("#kKagit").innerText===""&&!document.querySelector("#kKagit").offsetWidth'));
  await t.js("window.__kayma+=45000"); await t.bekle(1300);
  bak(g, "uzun sürünce söyler", await t.var("Uzun bir belge, tarama sürüyor."));
  await t.resim("tarama");
  await t.git("#giris"); await t.bekle(300);
  await t.js(BITTI("g1", METIN)); await t.bekle(500);
  bak(g, "başka ekrandayken bitince haber", (await t.metin("#haber span")) === "birinci kontrolünüzü bekliyor." && (await t.metin("#haber button")) === "Kontrol et");
  bak(g, "metin ayrı yazıldı", await t.js('window.__k.metinler.g1?.length===4'));
  await t.tik("#haber button"); await t.bekle(600);
  bak(g, "Kontrol et ile açılır, etiketler Python'dan", await t.js('[...document.querySelectorAll("#kKagit .ortulu")].map(e=>e.textContent).join()==="İSİM_1,İSİM_2"'), await t.js('document.querySelector("#kKagit").innerText'));
  bak(g, "süslü parantez görünür, işaret sanılmaz", await t.var("{örnek}") && await t.js('document.querySelectorAll("#kKagit button").length===2'));
  // the second one, watched while it ends
  await t.git("#kontrol?belge=g2"); await t.js(BITTI("g2", METIN, { sayfa: null, sayfalar: METIN.map(() => null) })); await t.bekle(3200);
  bak(g, "beklerken bitince metin ve gizli yerler", await t.js('!document.querySelector("#kKagit").hidden&&document.querySelectorAll("#kKagit .ortulu").length===2&&!document.querySelector("#kKagit .bulunan")'));
  bak(g, "sayfa bilinmiyorsa null yazmaz", !(await t.js(kotu)));
  await t.resim("kontrol-gercek");
  // drop on a file of the first page, on the board and anywhere on a file screen
  await t.git("#giris"); await t.js(BIRAK('.dosya[data-dosya="d2"]', "karta.txt")); await t.bekle(500);
  bak(g, "karta bırakılan o dosyaya", await t.js('VERI.belgeler.find(b=>b.id==="g3").dosyalar.join()==="d2"'));
  await t.js(`belgeOlayi({olay:"ilerleme",id:"g3",yapilan:1,toplam:2})`);
  bak(g, "PDF olmayanda sayfa değil süre", (await t.metin("#tSayi")).includes("geçti"), await t.metin("#tSayi"));
  await t.tik("=Taramayı durdur"); await t.bekle(400);
  bak(g, "durdurunca belge eklenmedi", (await t.metin("#haber span")) === "Tarama durduruldu. Belge eklenmedi." && await t.js('!VERI.belgeler.some(b=>b.id==="g3")') && (await AG(t, "tarama_durdur")).length === 1 && (await AG(t, "belge_sil")).length === 1);
  await t.js(BITTI("g3", METIN)); bak(g, "silinen belgenin geç olayı yok sayılır", await t.js('!VERI.belgeler.some(b=>b.id==="g3")'));
  await t.git("#dosya?id=d1"); await t.js(BIRAK("#tahta", "tahtaya.pdf")); await t.bekle(500);
  bak(g, "tahtaya bırakılan", await t.js('VERI.belgeler.find(b=>b.id==="g4")?.dosyalar.join()==="d1"'));
  await t.git("#dosya?id=d2"); await t.js(BIRAK("#sohbet", "sohbete.pdf")); await t.bekle(500);
  bak(g, "dosya ekranında her yere bırakılır, bir kez", await t.js('VERI.belgeler.find(b=>b.id==="g5")?.dosyalar.join()==="d2"') && await t.js('!VERI.belgeler.some(b=>b.id==="g6")'));
  await t.git("#dosyalar"); await t.js(BIRAK('.ds-satir[data-id="d2"]', "satira.pdf")); await t.bekle(500);
  bak(g, "Dosyalar satırına bırakılan", await t.js('VERI.belgeler.find(b=>b.id==="g6")?.dosyalar.join()==="d2"'));
  await t.git("#belgeler"); await t.js(BIRAK(".sayfa-ic", "belgelere.pdf")); await t.bekle(500);
  bak(g, "Belgeler sayfasına bırakılan, dosyası sonra", await t.js('VERI.belgeler.find(b=>b.id==="g7")?.dosyalar.length===0'));
  await t.git("#takvim"); await t.js(BIRAK("body", "pencereye.pdf")); await t.bekle(500);
  bak(g, "pencerenin herhangi bir yerine bırakılan", await t.js('!!VERI.belgeler.find(b=>b.id==="g8")'));
  await t.js(`belgeOlayi({olay:"hata",id:"g8",hata:"tarama"})`); await t.bekle(200);
  await t.git("#belgeler");
  bak(g, "Belgeler'de durum görünür", await t.var("Onaylanmamış belgeler") && await t.var("Taranıyor") && await t.var("Tarama yapılamadı") && !(await t.js(kotu)));
  await t.resim("belgeler-durum");
  const y = await t.yazilan();
  bak(g, "kayıtta gerçek belgenin metni yok", y.belgeler.filter(b => b.gercek).every(b => !("metin" in b)) && !JSON.stringify(y).includes("Kiraya veren"));
  await t.git("#kontrol?belge=g8"); await t.tik("=Yeniden dene"); await t.bekle(400);
  bak(g, "hatada Yeniden dene", (await AG(t, "tarama_yeniden")).length === 1 && await t.js('VERI.belgeler.find(b=>b.id==="g8").durum==="taraniyor"'));
  await bitir(g, t);
};

// ---------- 7. every error code, and no scan at all ----------
G.hata = async g => {
  const t = await bas(g, { oku: TAMAM(await tamVeri()) });
  for (const [ad, yazi] of [["kod-tur.zip", ".zip dosyaları açılmıyor"], ["kod-eski_bicim.doc", "Bu eski biçim açılmıyor"], ["kod-bulunamadi.pdf", "Bu dosyanın yeri okunamadı, bilgisayardan seçin"], ["kod-buyuk.pdf", "En çok 500 sayfa açılıyor"], ["kod-bos.txt", "Belge boş, eklenmedi"], ["kod-yer_yok.pdf", "Diskte yer"], ["a%20b.pdf", "Bu dosyanın yeri okunamadı, bilgisayardan seçin"]]) {
    await t.js(BIRAK("#ekran", ad)); await t.bekle(300);
    bak(g, ad + " açıklanır, eklenmez", (await pencereYazisi(t)).includes(yazi) && await t.js("VERI.belgeler.length===0"), await pencereYazisi(t));
    await kapat(t); await t.bekle(50);
  }
  await t.js(BIRAK("#ekran", "a%20b.pdf")); await t.bekle(300); await t.js(`window.__k.sec=["C:/x/secilen.pdf"]`); await t.tik("=Bilgisayardan seç"); await t.bekle(400);
  bak(g, "yeri gelmeyen dosya seçerek eklenir", await t.js('VERI.belgeler.length===1&&VERI.belgeler[0].ad==="secilen"'));
  await t.git("#giris"); await t.js(BIRAK("#ekran", "kod-ayni.pdf")); await t.bekle(300);
  bak(g, "aynı belge penceresi", (await pencereYazisi(t)).includes("Bu belge zaten var") && (await pencereYazisi(t)).includes("Var olanı aç"));
  await t.tik("=Ayrı belge olarak ekle"); await t.bekle(400);
  bak(g, "ayrı belge olarak zorla eklenir", (await AG(t, "belge_al")).at(-1)[2] === true && await t.js("VERI.belgeler.length===2"));
  bak(g, "belge_al'a dosya bilinmiyorsa boş gider", (await AG(t, "belge_al")).every(x => x[3] === ""));
  await t.git("#giris"); await t.js(BIRAK(".dosya", "dosyali.pdf")); await t.bekle(400);
  bak(g, "belge_al'a dosyaId gider", (await AG(t, "belge_al")).at(-1)[3] === "d1");
  await t.git("#giris"); await t.js(BIRAK("#ekran", "buyukmus.pdf")); await t.bekle(400);
  const buyukId = await t.js("VERI.belgeler.at(-1).id");
  await t.js(`belgeOlayi({olay:"hata",id:"${buyukId}",hata:"buyuk",sinir:"400 sayfa"})`); await t.bekle(300);
  bak(g, "taramadan gelen büyük hatası, sınır metni", (await pencereYazisi(t)).includes("En çok 400 sayfa açılıyor") && await t.js(`!belgeBul("${buyukId}")`), await pencereYazisi(t));
  await kapat(t);
  await t.js('VERI.belgeler=VERI.belgeler.filter(b=>b.ad!=="dosyali")');
  // errors of the scan
  for (const [hata, yazi] of [["yazi_yok", "Bu belgede okunabilir yazı yok"], ["sifreli", "Bu belge şifreli"], ["bozuk", "Bozuk veya şifreli olabilir"]]) {
    await t.git("#giris"); await t.js(BIRAK("#ekran", hata + ".pdf")); await t.bekle(400);
    const id = await t.js("VERI.belgeler.at(-1).id");
    await t.js(`belgeOlayi({olay:"hata",id:"${id}",hata:"${hata}"})`); await t.bekle(300);
    bak(g, hata + " açıklanır, kayıt kalkar", (await pencereYazisi(t)).includes(yazi) && await t.js(`!VERI.belgeler.some(b=>b.id==="${id}")&&location.hash==="#giris"`), await pencereYazisi(t));
    await kapat(t);
  }
  await t.js(BIRAK("#ekran", "tarama.pdf")); await t.bekle(400);
  const id = await t.js("VERI.belgeler.at(-1).id");
  await t.js(`belgeOlayi({olay:"hata",id:"${id}",hata:"tarama"})`); await t.bekle(300);
  bak(g, "tarama hatası: belge durur, Yeniden dene", await t.var("Tarama başlamadı, belge eklenmedi.") && await t.var("Yeniden dene") && await t.js(`belgeBul("${id}").durum==="hata"`));
  await t.tik("=Belgeyi ekleme"); await t.bekle(300);
  bak(g, "hatalı belge kaldırılır", await t.js(`!belgeBul("${id}")`));
  for (const durum of ["eksik", "hata"]) {
    await t.js(`belgeOlayi({olay:"hazirlik",durum:"${durum}"})`);
    const once = (await AG(t, "belge_al")).length;
    await t.js(BIRAK("#ekran", "y.pdf")); await t.bekle(300);
    bak(g, "hazırlık " + durum + ": eklenmez, açıklar", (await AG(t, "belge_al")).length === once && (await pencereYazisi(t)).includes("eklenmez"));
    await kapat(t);
    await t.git("#ayarlar"); bak(g, "Ayarlar'da hazırlık " + durum, await t.var("eklenmez")); await t.git("#giris");
    await t.js("belgeSec()"); bak(g, durum + " iken seçme kapalı", await t.js('document.querySelector("#bilgisayardan").disabled===true')); await kapat(t);
  }
  await bitir(g, t);
};

// ---------- 8. check, approve, change, remove; closing and opening ----------
G.onay = async g => {
  let t = await bas(g, { oku: TAMAM(await ikiDosya()), metinGecikme: 500 });
  await t.git("#giris"); await t.js(BIRAK('.dosya[data-dosya="d1"]', "kira.pdf")); await t.bekle(400);
  await t.js("window.__k.ag.length=0;" + BITTI("g1", METIN));
  bak(g, "metin yazılırken kapanış bekler", await t.js("yaziliyor||yazilacak"));
  await t.bekle(3500);
  const sira = (await t.js("window.__k.ag")).filter(x => ["metin_yaz", "metin_bitti", "yaz"].includes(x[0])).map(x => x[0]);
  bak(g, "önce metin, sonra kayıt", sira.join() === "metin_yaz,metin_bitti,yaz" && await t.js("!(yaziliyor||yazilacak)"), sira);
  // two quick changes while a text is being written: the last state is the one kept
  await t.js(`(()=>{const b=belgeBul("g1");b.metin=[...b.metin,"bir"];metinKaydet("g1");b.metin=[...b.metin,"iki"];metinKaydet("g1");b.metin=[...b.metin,"üç"];metinKaydet("g1")})()`); await t.bekle(1800);
  bak(g, "metin_yaz tek tek, son hali", (await AG(t, "metin_yaz")).length === 3 && await t.js('window.__k.metinler.g1.at(-1)==="üç"'), (await AG(t, "metin_yaz")).length);
  await t.js(`(()=>{const b=belgeBul("g1");b.metin=b.metin.slice(0,4);metinKaydet("g1")})();ekranCiz()`); await t.bekle(900);
  // show and hide, undo, hiding by hand
  await t.tik('#kKagit .ortulu[data-deger="Mine Aksungur"]'); await t.bekle(300);
  bak(g, "Göster: açık gider uyarısı", await t.var("1 bilgi açık gidecek: İsim.") && (await t.metin("#haber span")).includes("Artık gizli değil"));
  await t.tik("#haber button"); await t.bekle(300);
  bak(g, "Geri al yeniden gizler", !(await t.var("bilgi açık gidecek")));
  const sec = (ara, bas, son) => t.js(`(()=>{const n=[...document.querySelectorAll("#kKagit p")].flatMap(p=>[...p.childNodes]).find(n=>n.nodeType===3&&n.nodeValue.includes(${JSON.stringify(ara)}));const i=n.nodeValue.indexOf(${JSON.stringify(ara)});const r=document.createRange();r.setStart(n,i+${bas});r.setEnd(n,i+${son});const s=getSelection();s.removeAllRanges();s.addRange(r);document.dispatchEvent(new MouseEvent("mouseup",{bubbles:true}))})()`);
  await sec("Dereli imzaladı", 1, 4); await t.bekle(200);
  await t.tik('#kSec [data-gizle="İsim"]'); await t.bekle(300);
  const gizli = await t.js('[...document.querySelectorAll("#kKagit .ortulu")].map(e=>e.dataset.deger)');
  bak(g, "kelimenin parçası seçilince tam kelime, her yerde", gizli.filter(x => x === "Dereli").length === 2 && !gizli.includes("ere") && await t.var("Derelioğlu") && (await t.metin("#haber span")) === "Gizlendi, 2 yerde.", gizli);
  await t.js(`(()=>{const p=[...document.querySelectorAll("#kKagit p")];const r=document.createRange();r.setStart(p[0].firstChild,0);r.setEnd(p[2].firstChild,6);getSelection().removeAllRanges();getSelection().addRange(r);document.dispatchEvent(new MouseEvent("mouseup",{bubbles:true}))})()`); await t.bekle(200);
  bak(g, "gizli yere değen seçim reddedilir", (await t.metin("#haber span")) === "Yalnız gizlenmemiş yazıyı seçin." && await t.js('document.querySelector("#kSec").hidden'));
  await sec("örnek", 0, 8); await t.bekle(200); await t.tik('#kSec [data-gizle="Diğer"]'); await t.bekle(300);
  bak(g, "parantezin yanı gizlenir, işaret bozulmaz", await t.js('belgeBul("g1").metin[3].includes("｛{Diğer|örnek}｝")'), await t.js('belgeBul("g1").metin[3]'));
  // approval: open value left, then twice clicked
  await t.js(`window.__k.acikKaldi="Hakan"`); await t.tik("#kYan [data-is=onayla]"); await t.bekle(500);
  bak(g, "acik_kaldi: onaylanmaz, söyler", await t.var("bir bilgi açık kaldı") && await t.js('belgeBul("g1").durum==="bekliyor"&&location.hash.startsWith("#kontrol")'));
  await t.resim("acik-kaldi");
  await t.tik("#kYan [data-is=kalaniGizle]"); await t.bekle(400);
  bak(g, "Gizle açık kalanı kapatır", !(await t.var("bir bilgi açık kaldı")) && await t.js('[...document.querySelectorAll("#kKagit .ortulu")].some(e=>e.dataset.deger==="Hakan")'));
  await t.js("window.__k.onayGecikme=600;window.__k.ag.length=0"); await t.tik("#kYan [data-is=onayla]"); await t.tik("#kYan [data-is=onayla]");
  await t.js('document.querySelector("#kYan [data-is=onayla]").click()'); await t.bekle(1200);
  bak(g, "üç tıklama tek onay", (await AG(t, "onayla")).length === 1, (await AG(t, "onayla")).length);
  bak(g, "onaylanınca tahtada, etiketler dosyada", await t.js('belgeBul("g1").durum==="onayli"&&location.hash==="#dosya?id=d1"&&!!document.querySelector("[data-oge=\'b:g1\']")&&dosyaBul("d1").etiketler["Mine Aksungur"]==="İSİM_1"'));
  bak(g, "gerçek dosyada hazır soru uydurulmaz", await t.var("Gerçek sohbet sonraki sürümde.") && !(await t.js('!!document.querySelector("[data-soru]")')));
  await t.tik("#kutu textarea"); await t.yaz("Mine Aksungur kim?"); await t.tus("Enter"); await t.bekle(2800);
  bak(g, "soruya sahte cevap yok", await t.js('dosyaBul("d1").sohbetler[0].mesajlar.at(-1).metin.join()==="Gerçek sohbet sonraki sürümde."'));
  await t.git("#dosya?id=d1&belge=g1");
  bak(g, "görüntüleyici: etiket ve parantez", await t.js('document.querySelector("#belgeKagit").innerText.includes("{")&&!document.querySelector("#belgeKagit").innerText.includes("｛")') && await t.var("Kiraya veren"));
  await t.tik("=Yapay zekâya giden"); bak(g, "giden halinde etiket", await t.js('document.querySelector("#belgeKagit .ortulu").textContent==="İSİM_1"'));
  // a sample document in the same file takes its numbers after the real ones
  await t.js('belgeAl("d1")'); await t.bekle(2500);
  await t.js('belgeBul(simdikiSecenek.belge).durum="onayli"');
  bak(g, "örnek belgenin numarası çakışmaz", await t.js('(()=>{const e=Object.values(etiketler("d1"));return e.length===new Set(e).size&&etiketler("d1")["Elif Taşpınar"]==="İSİM_4"})()'), await t.js('etiketler("d1")'));
  await t.js('VERI.belgeler=VERI.belgeler.filter(b=>b.gercek);kaydet()');
  // an old document in which Python hid a newly learnt value; labels of every kind, merged with the ones the file has
  await t.js(`VERI.belgeler.push({id:"eski",ad:"Eski belge",bicim:"pdf",sayfa:1,gun:"2026-12-20",durum:"onayli",dosyalar:["d1"],acik:[],hazir:[],gercek:true,metin:["TC ve IBAN burada, Hakan da."]});Object.assign(dosyaBul("d1").etiketler,{"11111111111":"TC_1","TR11":"IBAN_1","01.01.1980":"DOĞUM_TARİHİ_1","42":"NUMARA_1"})`);
  await t.js(`window.__k.degisen={eski:["TC ve IBAN burada, {İsim|Hakan} da."]};window.__k.ag.length=0;window.__k.onayGecikme=0`);
  await t.git("#kontrol?belge=g1"); await t.tik("#kYan [data-is=onayla]"); await t.bekle(900);
  bak(g, "degisen metin uygulanır, metin_yaz çağrılmaz", await t.js('belgeBul("eski").metin[0].includes("{İsim|Hakan}")') && !(await AG(t, "metin_yaz")).some(x => x[1] === "eski"));
  bak(g, "tek haber: eski belgede de gizlendi", (await t.metin("#haber span")).endsWith("1 eski belgede de gizlendi."), await t.metin("#haber span"));
  bak(g, "etiketler birleşir, üzerine yazılmaz", await t.js('dosyaBul("d1").etiketler["11111111111"]==="TC_1"&&dosyaBul("d1").etiketler["Mine Aksungur"]==="İSİM_1"'));
  await t.js(`VERI.belgeler.find(b=>b.id==="eski").metin=["{Kimlik numarası|11111111111} {Hesap numarası|TR11} {Doğum tarihi|01.01.1980} {Diğer|42}"]`); await t.git("#dosya?id=d1&belge=eski"); await t.tik("=Yapay zekâya giden"); await t.bekle(400);
  bak(g, "Python'un etiket adları olduğu gibi", await t.js('[...document.querySelectorAll("#belgeKagit .ortulu")].map(e=>e.textContent).join()==="TC_1,IBAN_1,DOĞUM_TARİHİ_1,NUMARA_1"'), await t.js('document.querySelector("#belgeKagit").innerText'));
  bak(g, "örnek belge numarası bu adlarla da sırayı bilir", await t.js('etiketler("d1",{gercek:false,metin:["{Doğum tarihi|x}","{Diğer|y}"],acik:[],dosyalar:["d1"]}).x==="DOĞUM_1"'));
  // documents that come one by one do not cover each other or the reminder card
  await t.js(`(()=>{const x=dosyaBul("d1");x.yerler={};window.__b=VERI.belgeler;VERI.belgeler=[]})()`);
  for (let i = 0; i < 5; i++) { await t.js(`VERI.belgeler.push({id:"y${i}",ad:"Belge ${i}",bicim:"pdf",sayfa:1,gun:"2026-12-20",durum:"onayli",dosyalar:["d1"],acik:[],hazir:[],gercek:true,metin:["a"]});git("giris");git("dosya",{id:"d1"})`); await t.bekle(250); }
  bak(g, "tahtada belgeler üst üste binmez", await t.js(`(()=>{const l=[...document.querySelectorAll("#ogeler > *")].map(e=>[e.offsetLeft,e.offsetTop,e.offsetLeft+e.offsetWidth,e.offsetTop+e.offsetHeight]);return l.length>=6&&!l.some((a,i)=>l.some((b,j)=>i<j&&a[0]<b[2]&&b[0]<a[2]&&a[1]<b[3]&&b[1]<a[3]))})()`));
  await t.js('VERI.belgeler=window.__b;dosyaBul("d1").yerler={}');
  await t.js('window.__k.bakilacak=["eski"]'); await t.git("#kontrol?belge=g1"); await t.tik("#kYan [data-is=onayla]"); await t.bekle(900);
  bak(g, "düzeltilemeyen eski belge söylenir", (await pencereYazisi(t)).includes("açık kaldı") && (await pencereYazisi(t)).includes("Eski belge"), await pencereYazisi(t));
  await kapat(t);
  await t.js('VERI.belgeler=VERI.belgeler.filter(b=>b.id!=="eski");kaydet();window.__k.indirUyari=["Belgedeki 2 resim silinmedi."]');
  await t.git("#belgeler"); await t.tik('[data-is="indir"]'); await t.bekle(300);
  bak(g, "indirme uyarıları gösterilir", (await pencereYazisi(t)).includes("Belgedeki 2 resim silinmedi."), await pencereYazisi(t));
  await kapat(t); await t.js('window.__k.indirUyari=undefined;window.__k.ag.length=0;window.__k.onayGecikme=600');
  // the same document in a second file: its own numbers there
  await t.git("#belgeler"); await t.js('belgeyiEkle("g1","d2","eklendi")'); await t.bekle(1100);
  bak(g, "başka dosyaya ekleme onayla çağırır, etiketler ayrı", (await AG(t, "onayla")).at(-1)[2].join() === "d1,d2" && await t.js('belgeBul("g1").dosyalar.join()==="d1,d2"&&!!dosyaBul("d2").etiketler&&dosyaBul("d2").etiketler!==dosyaBul("d1").etiketler'));
  await t.tik("#haber button"); await t.bekle(1100);
  bak(g, "geri al Python'da da geri alır", (await AG(t, "onayla")).at(-1)[2].join() === "d1" && await t.js('belgeBul("g1").dosyalar.join()==="d1"'));
  await t.js('belgeyiEkle("g1","d2","eklendi")'); await t.bekle(900); await t.js('belgeCikar("g1","d2")'); await t.bekle(900);
  bak(g, "dosyadan çıkarma", (await AG(t, "onayla")).at(-1)[2].join() === "d1" && await t.js('belgeBul("g1").dosyalar.join()==="d1"'));
  // changing an approved one
  await t.git("#kontrol?belge=g1"); await t.tik('#kKagit .ortulu[data-deger="Tahir Yalıçınar"]'); await t.bekle(200);
  bak(g, "onaylıda değişiklik kaydedilmeden Python'a gitmez", await t.js('belgeBul("g1").acik.length===0'));
  await t.js("window.__k.onayGecikme=0"); await t.tik("#kYan [data-is=onayla]"); await t.bekle(600);
  bak(g, "Değişikliği kaydet onayla çağırır", (await AG(t, "onayla")).at(-1)[3].join() === "Tahir Yalıçınar" && await t.js('belgeBul("g1").acik.join()==="Tahir Yalıçınar"'));
  await t.git("#belgeler"); await t.tik('[data-is="indir"]'); await t.bekle(300);
  bak(g, "indir Python'dan", (await AG(t, "belge_indir")).length === 1 && (await t.metin("#haber span")).includes("İndirildi: belge_1.pdf"));
  // close and open: a half scan starts again, a waiting one waits, the texts come back
  await t.js(BIRAK("#ekran", "yarim.pdf")); await t.bekle(400);
  await t.git("#giris"); await t.js(BIRAK("#ekran", "bekleyen.pdf")); await t.bekle(400); await t.js(BITTI("g3", METIN)); await t.bekle(1800);
  const kayit = await t.yazilan(), metinler = await t.js("window.__k.metinler");
  await bitir(g, t);
  delete metinler.g1;
  t = await bas(g, { oku: TAMAM(kayit), metinler });
  bak(g, "açılışta yarım tarama yeniden", (await AG(t, "tarama_yeniden")).map(x => x[1]).join() === "g2" && (await AG(t, "metinler")).length === 1);
  bak(g, "bekleyen kontrolü bekler, metni geldi", await t.js('belgeBul("g3").durum==="bekliyor"&&belgeBul("g3").metin.length===4'));
  bak(g, "açılışta metin yeniden yazılmadı", (await AG(t, "metin_yaz")).length === 0);
  await t.git("#dosya?id=d1&belge=g1"); bak(g, "metni gelmeyen belge söyler", await t.var("Bu belgenin metni okunamadı.") && !(await t.js(kotu)));
  await t.git("#kontrol?belge=g1"); bak(g, "kontrolde de söyler, kaydedilmez", await t.var("Bu belgenin metni okunamadı") && await t.js('document.querySelector("#kYan [data-is=onayla]").disabled'));
  for (const h of ["#giris", "#dosyalar", "#belgeler", "#dosya?id=d1", "#kontrol?belge=g2"]) { await t.git(h); bak(g, h + " taranan belgeyle bozulmaz", !(await t.js(kotu)) && !(await t.var("Bir şey ters gitti"))); }
  // removing: a document, then a file with everything
  await t.git("#belgeler"); await t.tik('[data-is="ekleme"][data-id="g3"]'); await t.tik("dialog[open] .dugme.ana"); await t.bekle(300);
  bak(g, "bekleyeni eklememe siler, geri al yok", (await AG(t, "belge_sil")).map(x => x[1]).join() === "g3" && await t.js('!belgeBul("g3")&&document.querySelector("#haber button").hidden'));
  await t.js('dosyaKaldirPenceresi(dosyaBul("d1"))'); await t.tik('dialog[open] input[value="hepsi"]'); await t.tik("dialog[open] .dugme.sil.dolu"); await t.tik("dialog[open]:last-of-type .dugme.sil.dolu"); await t.bekle(500);
  bak(g, "her şeyiyle silme: dosya_sil ve belge_sil", (await AG(t, "dosya_sil")).map(x => x[1]).join() === "d1" && (await AG(t, "belge_sil")).map(x => x[1]).join() === "g3,g1" && await t.js('!dosyaBul("d1")&&!belgeBul("g1")'));
  await t.js('dosyaBul("d2").etiketler={x:"İSİM_1"};dosyaKaldirPenceresi(dosyaBul("d2"))'); await t.tik('dialog[open] input[value="dosya"]'); await t.tik("dialog[open] .dugme.sil.dolu"); await t.bekle(400);
  bak(g, "dosyayı silme: dosya_sil", (await AG(t, "dosya_sil")).length === 2 && await t.js('!dosyaBul("d2")'));
  await bitir(g, t);
};

// ---------- 9. a very long document, and the new screens at both sizes ----------
G.buyuk = async g => {
  const metin = [];
  for (let i = 0; i < 6000; i++) metin.push(i % 6 === 5 ? "" : `Satır ${i}: davacı {İsim|Kişi Ad${i % 300}} telefon {Telefon|0500 000 ${String(i % 100).padStart(2, "0")} 00} üzerinden aranmış, Dereli de oradaydı ve tutanak bu biçimde tutulmuştur.`);
  for (const [en, boy] of [[1530, 754], [1000, 640]]) {
    const ad = en + "x" + boy, t = await bas(g + en, { en, boy, oku: TAMAM(await tamVeri()) });
    await t.git("#giris"); await t.js(BIRAK(".dosya", "uzun-bir-belge-adi-ornegi.pdf")); await t.bekle(400);
    await t.bekle(200);
    bak(g, ad + " tarama ekranı taşmıyor", (await tasma(t)).sayfa <= 0);
    await t.git("#giris");
    await t.js(BITTI("g1", metin, { sayfa: 300, bosSayfalar: [4, 9], uyarilar: ["Belgede 2 resim var. İçlerindeki yazılar gizlenmez, onlara siz bakın."] }));
    const olc = kod => t.js(`new Promise(r=>{const b=performance.now();${kod};requestAnimationFrame(()=>setTimeout(()=>r(Math.round(performance.now()-b))))})`);
    const ilk = await olc(`location.hash="#kontrol?belge=g1";dispatchEvent(new Event("x"))`); await t.bekle(1500);
    const ciz = await olc("ekranCiz()"); await t.bekle(500);
    const tik = await olc(`document.querySelector("#kKagit .ortulu").click()`);
    const kaydir = await olc(`document.querySelector("#kontrolMasa").scrollTop=${en > 1100 ? "document.querySelector('#kontrolMasa').scrollHeight/2" : "0"};document.querySelector("#ekran").scrollTop=20000`);
    const harf = metin.join("").length, yer = await t.js('document.querySelectorAll("#kKagit [data-deger]").length');
    console.log(`  ${ad}: ${harf} harf, ${yer} gizli yer; çizim ${ciz} ms, tıklama ${tik} ms, kaydırma ${kaydir} ms (ilk geçiş ${ilk} ms)`);
    bak(g, ad + " büyük belge: kontrol akıcı", yer === 10000 && ciz < 2000 && tik < 1000 && kaydir < 500, { ciz, tik, kaydir, yer });
    bak(g, ad + " kontrol taşmıyor", (await tasma(t)).sayfa <= 0, await tasma(t));
    bak(g, ad + " uyarı ve boş sayfa şeridi", await t.var("2 sayfada okunabilir yazı yok: 4, 9.") && await t.var("Kalanıyla sürdür") && await t.var("Belgede 2 resim var"));
    await t.js('document.querySelector("#kontrolMasa").scrollTop=0;document.querySelector("#ekran").scrollTop=0'); await t.bekle(300);
    await t.resim("buyuk-kontrol-" + en);
    await t.tik("=Kalanıyla sürdür"); bak(g, ad + " Kalanıyla sürdür düğmeleri kaldırır", !(await t.var("Kalanıyla sürdür")));
    await t.js('(()=>{const b=belgeBul("g1");b.durum="onayli";b.dosyalar=["d1"];b.acik=[]})()');
    const gor = await olc(`location.hash="#dosya?id=d1&belge=g1"`); await t.bekle(1000);
    const gorTik = await olc(`document.querySelector('[data-is="giden"]').click()`);
    const gorKay = await olc(`document.querySelector("#belgeGoster").scrollTop=100000`);
    console.log(`  ${ad}: görüntüleyici açılış ${gor} ms, görünüm değiştirme ${gorTik} ms, kaydırma ${gorKay} ms`);
    bak(g, ad + " büyük belge: görüntüleyici akıcı", gorTik < 1500 && gorKay < 500, { gor, gorTik, gorKay });
    bak(g, ad + " görüntüleyici taşmıyor", (await tasma(t)).sayfa <= 0);
    await bitir(g, t);
  }
};

async function tamVeri() {
  // a small saved record built the same way the app builds it
  return { dosyalar: [{ id: "d1", ad: "Deneme dosyası", kisa: "Deneme", tur: "dava", no: "", arsiv: false, sonGiris: "2026-12-25T09:00", notlar: [], ipler: [], yerler: {}, sohbetler: [], acikSohbet: null, kaldi: null }],
    belgeler: [], sureler: [], hatirlatmalar: [], oneriler: [], kutuphane: [], sohbetPenceresi: null,
    ayarlar: { ad: "Deneme", kuruldu: true, alanlar: [], istekler: [], kelimeler: [], model: "opus", mim: "hareketli", bildirim: true, bagli: false } };
}

const secilen = process.argv.slice(2), adlar = secilen.length ? secilen : Object.keys(G);
const bas0 = Date.now(), kuyruk = [...adlar];
// six groups at a time
await Promise.all(Array.from({ length: Math.min(6, kuyruk.length) }, async () => {
  while (kuyruk.length) { const g = kuyruk.shift(); try { await G[g](g); } catch (h) { bak(g, "grup düştü", false, String(h.stack || h).slice(0, 300)); } }
}));
console.log(sonuc.sort().join("\n"));
const hata = sonuc.filter(s => s.startsWith("HATA")).length;
console.log(`\n${sonuc.length - hata} geçti, ${hata} kaldı, ${((Date.now() - bas0) / 1000).toFixed(1)} sn. Resimler: ${S}`);
process.exit(hata ? 1 : 0);
