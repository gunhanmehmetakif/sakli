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
 // the talk: k.sorular is asked until every written form has an answer, k.hazirlaHata and k.gonderHata make one call fail
 Object.assign(k,{istek:[],hazirla:[],sorular:null,hazirlaHata:null,hazirlaGecikme:0,gonderHata:null,claude:{kurulu:true,bagli:false,eposta:""}});
 Object.assign(api,{
  mesaj_hazirla:async(dosyaId,metin,kararlar,acik)=>{not("mesaj_hazirla",dosyaId);k.hazirla.push({metin,kararlar:{...kararlar},acik});await new Promise(r=>setTimeout(r,k.hazirlaGecikme));
   if(k.hazirlaHata){const h=k.hazirlaHata;k.hazirlaHata=null;return{tamam:false,hata:h}}
   const sorular=(k.sorular||[]).filter(q=>metin.includes(q.yazilan)&&!(q.yazilan in kararlar));
   for(const q of k.sorular||[]){const a=q.adaylar.find(a=>a.etiket===kararlar[q.yazilan]);if(a)metin=metin.split(q.yazilan).join(a.deger)}
   return{tamam:true,metin,sorular}},
  sohbet_gonder:async istek=>{not("sohbet_gonder");k.istek.push(JSON.parse(JSON.stringify(istek)));if(k.gonderHata){const h=k.gonderHata;k.gonderHata=null;return{tamam:false,hata:h}}return{tamam:true}},
  sohbet_ozetle:async istek=>{not("sohbet_ozetle");k.istek.push(JSON.parse(JSON.stringify(istek)));return{tamam:true}},
  sohbet_durdur:async id=>{not("sohbet_durdur",id);return{tamam:true}},sohbet_sil:async id=>{not("sohbet_sil",id);return{tamam:true}},
  istek_sonucu:async(d,s,id,karar,ek)=>{not("istek_sonucu",id,karar);k.ekler.push(ek||null);if(k.istekHata){const h=k.istekHata;k.istekHata=null;return{tamam:false,hata:h}}return JSON.parse(JSON.stringify(karar!=="ret"&&k.sonuc[id]||{tamam:true}))},
  claude_durumu:async()=>({...k.claude}),claude_baglan:async()=>{not("claude_baglan");return{tamam:true}}
 });
 const yazOnce=api.yaz;api.yaz=async v=>{not("yaz",v.belgeler.map(b=>b.id+":"+b.durum).join());return yazOnce(v)};
 // second stage: changes of a document, web, joining people, what it learned, pictures
 Object.assign(k,{ekler:[],sonuc:{},istekHata:null,degisiklikler:{},geriSonuc:null,ogrenilen:[],resimNo:0,resimYollar:[],indirHata:null,hazirlaEtiket:null});
 const hazirlaAsil=api.mesaj_hazirla;api.mesaj_hazirla=async(...a)=>{const r=await hazirlaAsil(...a);if(k.hazirlaEtiket)r.etiketler=k.hazirlaEtiket;return r};
 const indirAsil=api.belge_indir;api.belge_indir=async(...a)=>k.indirHata?{tamam:false,hata:k.indirHata}:indirAsil(...a);
 const resimVeri="data:image/svg+xml;utf8,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="130"><rect width="200" height="130" fill="#9ab"/><circle cx="60" cy="55" r="28" fill="#456"/></svg>');
 Object.assign(api,{
  degisiklik_listesi:async b=>({degisiklikler:JSON.parse(JSON.stringify(k.degisiklikler[b]||[]))}),
  degisiklik_geri_al:async(b,id)=>{not("degisiklik_geri_al",b,id);if(k.geriSonuc.tamam)k.degisiklikler[b]=k.degisiklikler[b].filter(x=>x.id!==id);return k.geriSonuc},
  duzenlenmis_indir:async(b,d,gizli)=>{not("duzenlenmis_indir",b,d,gizli);return{tamam:true,ad:gizli?"belge_1_gizli.docx":"belge_1_degismis.docx"}},
  taslak_indir:async(ad,s,d,gizli)=>{not("taslak_indir",ad,s.join("/"),d,gizli);return k.taslakSonuc||{tamam:true,ad:"Taslak.docx"}},
  baglanti_ac:async a=>{not("baglanti_ac",a);return{tamam:true}},
  birlestirme_geri_al:async d=>{not("birlestirme_geri_al",d);return{tamam:true,etiketler:{}}},
  ogrenilen_listesi:async()=>({liste:JSON.parse(JSON.stringify(k.ogrenilen))}),
  ogrenilen_yaz:async(d,id,m)=>{not("ogrenilen_yaz",id,m);return{tamam:true}},
  ogrenilen_sil:async(d,id)=>{not("ogrenilen_sil",id);k.ogrenilen=k.ogrenilen.filter(x=>x.id!==id);return{tamam:true}},
  resim_sec:async()=>({yollar:k.resimYollar}),
  resim_al:async(yol,d)=>{not("resim_al",yol,d);if(yol.includes("bozuk"))return{tamam:false,hata:"bozuk"};return{tamam:true,id:"r"+(++k.resimNo)}},
  resim_oku:async()=>({tamam:true,veri:resimVeri}),
  resim_sil:async id=>{not("resim_sil",id);return{tamam:true}},
  resim_izni:async(d,id,izin)=>{not("resim_izni",id,izin);return{tamam:true}}
 });
 // drafts (taslak.py): k.* switches change the answers; without c.taslakAl an old draft cannot be taken
 Object.assign(k,{ret:{},yazHata:null,adHata:false,surumler:[],fark:[],donus:null,taslakWord:null,alNo:0});
 const sonucAsil=api.istek_sonucu;api.istek_sonucu=async(d,s,id,karar,ek)=>{const r=await sonucAsil(d,s,id,karar,ek);return karar==="ret"&&k.ret[id]?JSON.parse(JSON.stringify(k.ret[id])):r};
 const yazildi=metin=>({tamam:true,surum:"s9",metin,etiketler:{},degisen:{},bakilacak:[],uymayan:0,bos:0});
 Object.assign(api,{
  taslak_yaz:async(id,m)=>{not("taslak_yaz",id,m);await new Promise(r=>setTimeout(r,k.yazGecikme||0));if(k.yazHata){const h=k.yazHata;k.yazHata=null;return{tamam:false,hata:h}}k.metinler[id]=JSON.parse(JSON.stringify(m));return yazildi(m)},
  taslak_adi:async(id,ad)=>{not("taslak_adi",id,ad);return{tamam:!k.adHata}},
  taslak_surumleri:async id=>{not("taslak_surumleri",id);return{surumler:k.surumler}},
  taslak_surume_don:async(id,surum)=>{not("taslak_surume_don",id,surum);return yazildi(k.donus)},
  taslak_farki:async id=>{not("taslak_farki",id);return{satirlar:k.fark}},
  taslak_word_indir:async(id,d,gizli)=>{not("taslak_word_indir",id,d,gizli);return k.taslakWord||{tamam:true,ad:"Taslak.docx",sade:false}},
  taslak_al:async(ad,m,d,gun)=>{not("taslak_al",ad,m,d,gun);if(!c.taslakAl)return{tamam:false,hata:"yazilamadi"};const id="y"+(++k.alNo);k.metinler[id]=m;return{...yazildi(m),belge:{id,ad,kaynak:"",gun}}}
 });
 // the library: the texts of the laws are kept apart, c.kanunHata refuses a write
 k.kanunlar=c.kanunlar||{};
 Object.assign(api,{
  kutuphane_oku:async()=>{not("kutuphane_oku");return{tamam:true,metinler:JSON.parse(JSON.stringify(k.kanunlar))}},
  kutuphane_yaz:async(id,s)=>{not("kutuphane_yaz",id);if(c.kanunHata)return{tamam:false};k.kanunlar[id]=JSON.parse(JSON.stringify(s));return{tamam:true}},
  kutuphane_sil:async id=>{not("kutuphane_sil",id);delete k.kanunlar[id];return{tamam:true}},
  kutuphane_sec:async()=>{not("kutuphane_sec");return{tamam:true,ad:"Deneme Kanunu",satirlar:["Madde 1 - Amaç","Deneme metni."]}}
 });
 // the chat as a file (sohbet_csv.py): k.csvSonuc changes the answer
 Object.assign(k,{csv:[],csvSonuc:null});
 api.sohbet_csv=async m=>{k.csv.push(JSON.parse(JSON.stringify(m)));return k.csvSonuc||{tamam:true,ad:"Sohbet.csv"}};
 window.pywebview={};setTimeout(()=>{window.pywebview.api=api;dispatchEvent(new Event("pywebviewready"))},60)})()`;

async function bas(ad, o = {}) {
  const t = await ac(ad, { en: o.en || 1530, boy: o.boy || 720 });
  await t.c("Page.addScriptToEvaluateOnNewDocument", { source: SAAT(o.saat || ONCE) });
  if (o.oku) await t.c("Page.addScriptToEvaluateOnNewDocument", { source: KOPRU({ oku: o.oku, hata: o.hata, gecikme: o.gecikme, metinler: o.metinler, metinGecikme: o.metinGecikme, hazirlik: o.hazirlik, kanunlar: o.kanunlar, kanunHata: o.kanunHata, taslakAl: o.taslakAl }) });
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
  await t.tik("=Şimdi değil"); await t.bekle(200); bak(g, "kurulumda Claude durumu ve giden bilgi", await t.var("Bağlı değil.") && await t.var("asıllar bu bilgisayarda kalır") && !(await t.var("sonraki sürümde")));
  await t.tik("=Şimdi değil"); bak(g, "son adımda Örnekle dene", await t.var("Örnekle dene") && await t.var("Boş başla"));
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
  bak(g, "Ayarlar'da Claude'a bağlan bağlıymış gibi göstermez", !(await t.var("Claude'a bağlı")) && await t.var("Bağlı değil."));
  await t.tik("=Claude'a bağlan"); bak(g, "bağlan penceresi neyin gittiğini söyler", await t.js('(()=>{const y=document.querySelector("dialog[open]")?.innerText||"";return y.includes("gizlenmiş metin Claude\'a gider")&&y.includes("e-posta adresini görür")})()'));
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
  await t.tik("#kutu textarea"); await t.yaz("Gerçek bir soru"); await t.tus("Enter"); await t.bekleKi('document.body.innerText.includes("yalnız hazır sorular cevaplanır")', 9000);
  bak(g, "örnek dosyada serbest soruya sahte cevap yok, Claude'a gitmez", await t.var("yalnız hazır sorular cevaplanır") && await t.js("window.__k.istek.length===0&&window.__k.hazirla.length===0"));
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
  await gorunumDar(g);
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

// below 900 pixels the home page is laid out again: the calendar on top, the two lists under it
const DAR = `(()=>{const k=s=>document.querySelector(s).getBoundingClientRect(),t=k("#takvim"),h=k("#hatirlatmalar"),y=k("#yaklasan");
  const sigmayan=[...document.querySelectorAll("#takvim .hf,#takvim .gun-h b")].filter(e=>{const r=e.getBoundingClientRect(),g=document.createRange();g.selectNodeContents(e);return g.getBoundingClientRect().width>r.width+.5});
  return {ustte:t.bottom<=h.top&&t.bottom<=y.top,yanyana:Math.abs(h.top-y.top)<2&&h.right<=y.left,genis:t.width>=h.width+y.width,sigmayan:sigmayan.length,kutu:Math.min(...[...document.querySelectorAll("#takvim .hf")].map(e=>e.offsetWidth))}})()`;
const gorunumDar = async g => {
  for (const [en, boy] of [[700, 640], [860, 640], [1000, 640], [1530, 720]]) {
    const t = await bas(g, { oku: BOS_ILE, en, boy });
    await t.js("VERI.ayarlar.kuruldu=true;ornekYukle();location.hash='#giris'"); await t.bekle(700);
    const x = await tasma(t), d = await t.js(DAR);
    bak(g, `${en}x${boy} yana taşma yok, gün adları ve sayıları sığıyor`, x.sayfa <= 0 && x.ekran <= 0 && d.sigmayan === 0 && d.kutu >= 24, [x, d]);
    bak(g, `${en}x${boy} düzen`, en < 900 ? d.ustte && d.yanyana && d.genis : !d.ustte, d);
    await t.resim(`dar-${en}`);
    if (en < 900) { await t.js('document.querySelector("#ekran").scrollTop=1e5'); await t.bekle(200); await t.resim(`dar-${en}-alt`); }
    await bitir(g, t);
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
  bak(g, "gerçek dosyada hazır soru uydurulmaz", await t.var("Belge hazır. Ne öğrenmek istersiniz?") && !(await t.js('!!document.querySelector("[data-soru]")')));
  await t.tik("#kutu textarea"); await t.yaz("Mine Aksungur kim?"); await t.tus("Enter"); await t.bekle(800);
  bak(g, "soru köprüye gider, sahte cevap yok", await t.js('window.__k.istek.at(-1).belgeler.join()==="g1"&&dosyaBul("d1").sohbetler[0].mesajlar.at(-1).metin.length===0'));
  await t.tik("[data-is=durdur]"); await t.bekle(300);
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

// ---------- 10. the real talk with a fake Claude ----------
const BELGE_METNI = ["# Tutanak", "Davacı {İsim|Akif Demirsoy}, tanık {İsim|Selin Arkan}.", "{İsim|Demirsoy} telefonunu verdi: {Telefon|0532 111 22 33}. {Kurum|Örnek Lojistik} ve {İsim|Akif Demirsoy}.", "Adres: {Adres|Deneme Sokak 4}, {Yer|Ankara}. TC {Kimlik numarası|10000000146}.", "{İsim|Akif Demirsoy} {İsim|Akif Demirsoy} ifade verdi.", "Sonuç bölümü."];
async function sohbetVerisi() {
  const v = await tamVeri();
  v.belgeler.push({ id: "b1", ad: "Tutanak", bicim: "pdf", sayfa: 4, sayfalar: BELGE_METNI.map((_, i) => i < 3 ? 1 : 4), gun: "2026-12-20", durum: "onayli", dosyalar: ["d1"], acik: [], hazir: [], gercek: true });
  v.dosyalar[0].etiketler = { "Akif Demirsoy": "İSİM_1", "Demirsoy": "İSİM_1_SOYAD", "Selin Arkan": "İSİM_2", "0532 111 22 33": "TELEFON_1", "Örnek Lojistik": "KURUM_1", "Deneme Sokak 4": "ADRES_1", "Ankara": "YER_1", "10000000146": "KİMLİK_1" };
  return v;
}
async function sohbetAc(g, o = {}) {
  const t = await bas(g, { oku: TAMAM(o.veri || await sohbetVerisi()), metinler: { b1: BELGE_METNI }, ...o });
  await t.git("#dosya?id=d1"); await t.bekle(400);
  t.sor = async (metin, ms = 700) => { await t.tik("#kutu textarea"); await t.yaz(metin); await t.tus("Enter"); await t.bekle(ms); };
  // an event for the last request that left
  t.olay = async (o, ms = 200) => { await t.js(`(()=>{const i=window.__k.istek.at(-1);sohbetOlayi({dosyaId:i.dosyaId,sohbetId:i.sohbetId,mesajId:i.mesajId,...${JSON.stringify(o)}})})()`); await t.bekle(ms); };
  t.bitti = (metin, ek = {}) => t.olay({ olay: "bitti", metin, kaynaklar: [], istekler: [], dolu: 12, bilinmeyen: [], ...ek }, 1600);
  t.son = () => t.js('(()=>{const l=[...document.querySelectorAll("#liste .cevap, #liste .durdu")];return l.at(-1)?.innerText||""})()');
  return t;
}
const sigiyor = async (g, t, ad) => {
  const x = await t.js('(()=>{const s=document.querySelector("#sohbet").getBoundingClientRect(),m=document.querySelector("#mesajlar"),k=document.querySelector("#kutu").getBoundingClientRect();return {sayfa:document.documentElement.scrollWidth-innerWidth,yan:m.scrollWidth-m.clientWidth,alt:Math.round(k.bottom-s.bottom),ust:Math.round(s.top),tasan:s.bottom-innerHeight}})()');
  bak(g, ad + " taşmıyor", x.sayfa <= 0 && x.yan <= 0 && x.alt <= 0 && x.ust >= 0 && x.tasan <= 0, x);
};

G.sohbet = async g => {
  for (const [en, boy] of [[1530, 720], [1000, 640]]) {
    const ad = en + "x" + boy, t = await sohbetAc(g + en, { en, boy });
    await t.sor("Tanık kim?");
    const i = await t.js("window.__k.istek[0]");
    bak(g, ad + " istek sözleşmedeki gibi", i && i.dosyaId === "d1" && i.metin === "Tanık kim?" && i.belgeler.join() === "b1" && i.model === "opus" && Object.values(i.izinler).join() === "sor,sor,sor,sor,sor" && Array.isArray(i.tahta.notlar) && Array.isArray(i.tahta.resimler) && Array.isArray(i.gecmis) && i.gecmis.length === 0 && !!i.mesajId && !!i.sohbetId, i);
    bak(g, ad + " beklerken Durdur", await t.var("Durdur"));
    await t.js("window.__kayma+=12000"); await t.bekle(800);
    bak(g, ad + " 10 saniyeden sonra geçen süre", /1\d sn/.test(await t.metin("#gecen")), await t.metin("#gecen"));
    await t.olay({ olay: "is", is: "oku", belge: "b1" }, 600);
    bak(g, ad + " is olayı Mim'e gider", await t.js('SUREC.d1.soz==="Tutanak belgesine bakıyorum."'));
    await t.olay({ olay: "parca", metin: "Tanık **{İsim|Selin Arkan}** <img src=x onerror=window.__kotu=1>\n\n- birinci\n- ikinci" });
    bak(g, ad + " parça akarken etiketle, güvenli ve biçimli", await t.js('(()=>{const e=document.querySelector("#liste .cevap-govde");return e.innerText.includes("[İSİM_2]")&&!e.innerText.includes("Selin")&&!e.querySelector("img")&&e.innerText.includes("<img")&&e.querySelectorAll("li").length===2&&!!e.querySelector("strong")&&!window.__kotu})()'), await t.son());
    await t.bitti("Tanık **{İsim|Selin Arkan}** ⟦k:0⟧\n\n1. Davacı {İsim|Akif Demirsoy}\n\n2. Sonuç ⟦k:1⟧", { kaynaklar: [{ belge: "b1", satir: 2, sayfa: 1 }, { belge: "b1", satir: 6, sayfa: null }], dolu: 23, bilinmeyen: ["İSİM_9"] });
    const y = await t.son();
    bak(g, ad + " bitince gerçek adlar ve kaynaklar", y.includes("Selin Arkan") && !y.includes("[İSİM_2]") && y.includes("Tutanak, s. 1") && y.includes("Kaynağı açıp kontrol edin.") && y.includes("İSİM_9") && !y.includes("⟦") && !y.includes("**"), y);
    bak(g, ad + " sayfa bilinmiyorsa yalnız ad", await t.js('[...document.querySelectorAll("#liste .kaynaklar button")].map(b=>b.textContent.trim()).join("|")==="Tutanak, s. 1|Tutanak"'));
    bak(g, ad + " numaralı liste sırasını korur", await t.js('[...document.querySelectorAll("#liste .cevap ol li")].map(e=>e.value).join()==="1,2"'));
    bak(g, ad + " doluluk yüzdesi", (await t.metin("#dolu")).includes("%23"));
    await sigiyor(g, t, ad + " cevap");
    await t.resim("sohbet-cevap-" + en);
    await t.tik("#liste .kaynaklar button"); await t.bekle(500);
    bak(g, ad + " kaynak belgeyi açar ve satırı vurgular", await t.js('(()=>{const e=document.querySelector("#belgeKagit .kaynak-satiri");return !!e&&e.textContent.includes("Selin Arkan")&&e.getBoundingClientRect().height>0})()'));
    await t.resim("sohbet-kaynak-" + en);
    await t.sor("Peki sonuç?");
    const j = await t.js("window.__k.istek.at(-1)");
    bak(g, ad + " geçmişte soru ve cevap var, kaynak işareti yok", j.gecmis.length === 2 && j.gecmis[0].kim === "ben" && j.gecmis[1].kim === "yz" && !j.gecmis[1].metin.includes("⟦k"), j.gecmis);
    // leaving the file while the answer runs
    await t.git("#giris");
    await t.olay({ olay: "parca", metin: "Yarım yazı" });
    await t.git("#dosya?id=d1"); await t.bekle(400);
    bak(g, ad + " dönünce gelen kısım ve bekleme yerinde", (await t.son()).includes("Yarım yazı") && await t.js('!!document.querySelector("#bekleyen [data-is=durdur]")'));
    await t.git("#giris"); await t.bitti("Sonuç bölümünde.");
    bak(g, ad + " başka ekrandayken biten haber verir", (await t.metin("#haber span")) === "Cevabınız hazır.");
    await t.git("#dosya?id=d1"); await t.bekle(400);
    bak(g, ad + " dönünce cevap duruyor", (await t.son()).includes("Sonuç bölümünde.") && !(await t.js('!!document.querySelector("#bekleyen [data-is=durdur]")')));
    // stop, queue, ask again
    await t.sor("Birinci"); await t.olay({ olay: "parca", metin: "Gelen kısım" }); await t.sor("İkinci", 300);
    bak(g, ad + " ikinci mesaj sıraya girer", await t.var("Sırada, önceki cevap hazırlanıyor") && await t.js("window.__k.istek.length===3"));
    await t.tik("[data-is=durdur]"); await t.bekle(600);
    bak(g, ad + " durdurunca gelen kısım kalır, sıradaki gider", await t.var("Durdurdunuz. Gelen kısım burada kaldı.") && (await AG(t, "sohbet_durdur")).length === 1 && await t.js('window.__k.istek.length===4&&window.__k.istek.at(-1).metin==="İkinci"'));
    await t.tik("[data-is=durdur]"); await t.bekle(500);
    bak(g, ad + " hiçbir şey gelmeden durdurma", await t.var("Durdurdunuz. Sorunuz duruyor."));
    await t.tik("#liste > .durdu [data-is=yenidenSor]"); await t.bekle(600);
    bak(g, ad + " yeniden sor köprüye gider", await t.js('window.__k.istek.length===5&&window.__k.istek.at(-1).metin==="İkinci"'));
    // a failed answer with a waiting message
    await t.sor("Üçüncü", 300); await t.olay({ olay: "hata", hata: "cevapsiz", saat: null, yarim: false }, 400);
    bak(g, ad + " hata sonrası sıradaki sorulur", await t.var("Önceki cevap gelmedi. Sıradaki mesaj gönderilsin mi?") && await t.js("window.__k.istek.length===5"));
    await t.resim("sohbet-sirada-" + en);
    await t.tik("[data-is=siradakiGonder]"); await t.bekle(500);
    bak(g, ad + " Gönder ile gider", await t.js('window.__k.istek.length===6&&window.__k.istek.at(-1).metin==="Üçüncü"'));
    // a full chat
    await t.bitti("Tamam.", { dolu: 0.83 });
    bak(g, ad + " %80'de özetleme önerilir", await t.var("Bu sohbet dolmak üzere: %83."));
    await t.tik("[data-is=ozetle]"); await t.bekle(400);
    bak(g, ad + " özetlenirken söyler", (await AG(t, "sohbet_ozetle")).length === 1 && await t.var("Sohbet özetleniyor."));
    await t.olay({ olay: "bitti", ozet: true, metin: "Özet: {İsim|Selin Arkan} tanık.", kaynaklar: [], istekler: [], dolu: 90, bilinmeyen: [] }, 500);
    bak(g, ad + " yeni sohbette özetle sürer", await t.var("Önceki sohbetin özetiyle sürdürüyoruz.") && (await t.metin("#sohbetAd")).startsWith("Devamı: ") && (await t.metin("#dolu")).includes("%0"));
    await t.sor("Devam"); await t.bitti("Olur.");
    bak(g, ad + " yeni sohbetin geçmişi özeti taşır", await t.js('window.__k.istek.at(-1).gecmis[0].metin.startsWith("Özet:")'));
    const k = await t.yazilan();
    bak(g, ad + " kayıt: e-posta ve köprü hali yok, sohbet var", k.dosyalar[0].sohbetler.length === 2);
    await t.js('dosyaKaldirPenceresi(dosyaBul("d1"))'); await t.tik('dialog[open] input[value="dosya"]'); await t.tik("dialog[open] .dugme.sil.dolu"); await t.bekle(500);
    bak(g, ad + " dosya silinince Claude oturumları da silinir", (await AG(t, "sohbet_sil")).length === 2);
    await bitir(g, t);
  }
};

G.soru = async g => {
  for (const [en, boy] of [[1530, 720], [1000, 640]]) {
    const ad = en + "x" + boy, t = await sohbetAc(g + en, { en, boy });
    await t.js(`window.__k.sorular=[{yazilan:"Alif",tur:"İsim",adaylar:[{etiket:"İSİM_1",deger:"Akif Demirsoy"}]}]`);
    await t.sor("Alif ne dedi?");
    const kart = () => t.metin(".soru-kart");
    bak(g, ad + " soru kartı, gönderilmedi", (await kart())?.includes("“Alif”, dosyadaki “Akif Demirsoy” mu?") && (await kart()).includes("Evet, düzelt") && (await kart()).includes("Hayır, başka kişi") && await t.js("window.__k.istek.length===0") && await t.var("Gönderilmedi, aşağıdaki soruyu cevaplayın."), await kart());
    bak(g, ad + " klavye ilk düğmede", await t.js('document.activeElement?.textContent==="Evet, düzelt"'));
    await sigiyor(g, t, ad + " soru kartı");
    await t.resim("sohbet-soru-" + en);
    await t.git("#giris"); await t.git("#dosya?id=d1"); await t.bekle(400);
    bak(g, ad + " dönünce soru duruyor", (await kart())?.includes("Akif Demirsoy"));
    await t.js('document.querySelector(".soru-kart button").focus()'); await t.tus("Enter"); await t.bekle(600);
    bak(g, ad + " Enter ile cevap, kendiliğinden gider", await t.js('window.__k.istek.at(-1)?.metin==="Akif Demirsoy ne dedi?"&&window.__k.hazirla.at(-1).kararlar.Alif==="İSİM_1"&&!document.querySelector(".soru-kart")'), await t.js("window.__k.istek"));
    await t.bitti("Bir şey demedi.");
    await t.js('window.__k.istek.length=0'); await t.sor("Alif nerede?");
    await t.tus("Escape"); await t.bekle(400);
    bak(g, ad + " Esc yazıyı kutuya geri verir", await t.js('document.querySelector("#kutu textarea").value==="Alif nerede?"&&!document.querySelector(".soru-kart")&&window.__k.istek.length===0&&dosyaBul("d1").sohbetler[0].mesajlar.length===2'));
    await t.js('document.querySelector("#kutu textarea").value=""');
    await t.js(`window.__k.sorular=[{yazilan:"Demir",tur:"İsim",adaylar:[{etiket:"İSİM_1",deger:"Akif Demirsoy"},{etiket:"İSİM_3",deger:"Ali Demirel"}]}]`);
    await t.sor("Demir kim?");
    bak(g, ad + " iki aday ayrı düğme", await t.js('[...document.querySelectorAll(".soru-kart button")].map(b=>b.textContent).join("|")==="Akif Demirsoy|Ali Demirel|Hayır, başka kişi"'));
    await t.tus("ArrowRight", 0, 39); await t.tus("ArrowRight", 0, 39); await t.tus("Enter"); await t.bekle(600);
    bak(g, ad + " oklarla 'Hayır' seçilir", await t.js('window.__k.hazirla.at(-1).kararlar.Demir==="yeni"&&window.__k.istek.at(-1).metin==="Demir kim?"'));
    await t.bitti("Bilmiyorum.");
    await t.js(`window.__k.sorular=[{yazilan:"0532 111 22 34",tur:"Telefon",adaylar:[{etiket:"TELEFON_1",deger:"0532 111 22 33"}]}]`);
    await t.sor("0532 111 22 34 kimin?");
    bak(g, ad + " numarada başka numara", (await kart())?.includes("numarası mı?") && (await kart()).includes("Hayır, başka numara"));
    await t.tik(".soru-kart button:last-of-type"); await t.bekle(500);
    bak(g, ad + " fareyle de cevaplanır", await t.js('window.__k.hazirla.at(-1).kararlar["0532 111 22 34"]==="yeni"'));
    await bitir(g, t);
  }
};

G.menu = async g => {
  for (const [en, boy] of [[1530, 720], [1000, 640]]) {
    const ad = en + "x" + boy, t = await sohbetAc(g + en, { en, boy });
    await t.js('dosyaBul("d1").notlar.push({id:"n1",tur:"olay",x:60,y:60,metin:"Duruşma notu"});ekranCiz()'); await t.bekle(400);
    await t.tik("#kutu textarea"); await t.yaz("@"); await t.bekle(200);
    const sekmeler = () => t.js('[...document.querySelectorAll("[data-sekme]")].map(b=>b.textContent).join("|")');
    const satirlar = () => t.js('[...document.querySelectorAll("#etiketListe [data-k] span:not(.bicim)")].map(b=>b.textContent)');
    const secili = () => t.js('document.querySelector("#etiketListe [role=tab][aria-selected=true]").textContent');
    bak(g, ad + " sekmeler", (await sekmeler()) === "Hepsi|Belgeler|Notlar|Kişiler|Kurumlar|Yerler|Numaralar|Diğer", await sekmeler());
    const l = await satirlar();
    bak(g, ad + " en çok geçen üstte, yazılışlar tek satır", l[2] === "Akif Demirsoy" && !l.includes("Demirsoy"), l);
    const sig = await t.js('(()=>{const r=document.querySelector("#etiketListe").getBoundingClientRect();return [r.top,r.left,innerWidth-r.right]})()');
    bak(g, ad + " menü ekrana sığıyor", sig.every(x => x >= 0), sig);
    await t.resim("sohbet-menu-" + en);
    await t.tus("Tab", 0, 9); bak(g, ad + " Tab sonraki sekme", (await secili()) === "Belgeler" && (await satirlar()).join() === "Tutanak");
    await t.tus("Tab", 8, 9); await t.tus("Tab", 8, 9); bak(g, ad + " Shift Tab geri, başa sarar", (await secili()) === "Diğer", await secili());
    await t.tus("Escape"); bak(g, ad + " Esc kapatır", await t.js('document.querySelector("#etiketListe").hidden'));
    await t.yaz("ARK"); await t.js('document.querySelector("#kutu textarea").value="@ARKAN";document.querySelector("#kutu textarea").dispatchEvent(new Event("input",{bubbles:true}))'); await t.bekle(150);
    bak(g, ad + " Türkçe küçük harfle arar, boş sekme görünmez", (await satirlar()).join() === "Selin Arkan" && (await sekmeler()) === "Hepsi|Kişiler", [await satirlar(), await sekmeler()]);
    await t.tus("Enter"); await t.bekle(200);
    bak(g, ad + " Enter gerçek yazılışı koyar, göndermez", await t.js('document.querySelector("#kutu textarea").value==="Selin Arkan "&&window.__k.hazirla.length===0'), await t.js('document.querySelector("#kutu textarea").value'));
    await t.yaz("ve @demirs"); await t.bekle(150); await t.tik("#etiketListe [data-k]"); await t.bekle(150);
    bak(g, ad + " fareyle seçim", await t.js('document.querySelector("#kutu textarea").value==="Selin Arkan ve Akif Demirsoy "'), await t.js('document.querySelector("#kutu textarea").value'));
    await t.yaz("@numara yok"); await t.js('document.querySelector("#kutu textarea").value="Selin Arkan ve Akif Demirsoy @0532"; document.querySelector("#kutu textarea").dispatchEvent(new Event("input",{bubbles:true}))'); await t.bekle(150);
    await t.tik('#etiketListe [data-sekme="numara"]'); await t.tik("#etiketListe [data-k]"); await t.bekle(150);
    await t.tus("Enter"); await t.bekle(700);
    bak(g, ad + " seçilenler işaretli gider", await t.js('window.__k.istek.at(-1).metin==="{İsim|Selin Arkan} ve {İsim|Akif Demirsoy} {Telefon|0532 111 22 33}"'), await t.js("window.__k.istek.at(-1)?.metin"));
    await t.bitti("Tamam.");
    await t.sor("@tutan", 200); await t.tus("Enter"); await t.tus("Enter"); await t.bekle(700);
    bak(g, ad + " etiketli belge Claude'un klasör yoluyla gider", await t.js('window.__k.istek.at(-1).metin.trim()==="belgeler/b1.txt"') && await t.js('!!document.querySelector(".balon .etiket-kart")'), await t.js("window.__k.istek.at(-1).metin"));
    bak(g, ad + " isaretle var olan işareti yalnız büyütür", await t.js('isaretle("{İsim|Akif} Demirsoy geldi",{tur:"İsim",deger:"Akif Demirsoy"})==="{İsim|Akif Demirsoy} geldi"&&isaretle("{İsim|Akif Demirsoy} geldi",{tur:"İsim",deger:"Demirsoy"})==="{İsim|Akif Demirsoy} geldi"'));
    await bitir(g, t);
  }
  // thousands of values: the count is made once, fifty rows at most
  const v = await sohbetVerisi(), t = await sohbetAc(g + "buyuk", { veri: v });
  await t.js('belgeBul("b1").metin=Array.from({length:6000},(_,i)=>`{İsim|Kişi Ad${i}} geldi.`);ekranCiz()'); await t.bekle(1500);
  await t.tik("#kutu textarea");
  const ms = await t.js('(()=>{const y=document.querySelector("#kutu textarea"),l=[];for(const m of ["@","@k","@ki","@kiş","@kişi a","@kişi ad1"]){y.value=m;y.setSelectionRange(m.length,m.length);const b=performance.now();y.dispatchEvent(new Event("input",{bubbles:true}));document.body.offsetHeight;l.push(Math.round(performance.now()-b))}return l})()');
  console.log("  @ menüsü, 6000 değer: açılış " + ms[0] + " ms, harf başına " + ms.slice(1).join(", ") + " ms");
  bak(g, "6000 değerde yazarken takılmaz", ms.slice(1).every(x => x < 250), ms);
  bak(g, "en çok 50 satır", await t.js('document.querySelectorAll("#etiketListe [data-k]").length===50'));
  await bitir(g, t);
};

G.sohbethata = async g => {
  const t = await sohbetAc(g);
  const temiz = () => t.js('dosyaBul("d1").sohbetler[0].mesajlar.length=0;for(const k in SUREC)delete SUREC[k];ekranCiz()').then(() => t.bekle(400));
  const serit = () => t.metin("#liste .serit.hata");
  for (const [kod, yazi, ek] of [["internet", "İnternet bağlantısı yok, mesaj gönderilmedi.", {}], ["internet", "Bağlantı koptu, cevap yarım kaldı.", { yarim: true }], ["oturum", "Claude oturumunuz kapanmış.", {}], ["sinir", "Saat 17.00 sonrasında", { saat: "17:00" }], ["sinir", "Bir süre sonra yeniden deneyin.", { saat: null }], ["model", "Seçtiğiniz yapay zekâ kullanılamıyor.", {}], ["kurulu_degil", "Bu bilgisayarda Claude bulunamadı.", {}], ["mesgul", "Yapay zekâ şu an meşgul", {}], ["acik_kaldi", "Gizlenmesi gereken bir bilgi açık kalmış.", {}], ["cevapsiz", "Yapay zekâ cevap vermedi.", {}], ["bilinmeyen_kod", "Yapay zekâ cevap vermedi.", {}]]) {
    await temiz(); await t.sor("Soru", 500);
    if (ek.yarim) await t.olay({ olay: "parca", metin: "Yarım" });
    await t.olay({ olay: "hata", hata: kod, saat: null, yarim: false, ...ek }, 300);
    bak(g, "olay " + kod + (ek.yarim ? " yarım" : ""), (await serit())?.includes(yazi), await serit());
  }
  await t.resim("sohbet-hata");
  for (const [alan, kod, yazi] of [["hazirlaHata", "hazir_degil", "Tarama henüz hazır değil"], ["hazirlaHata", "acik_kaldi", "açık kalmış"], ["hazirlaHata", "tarama", "Mesaj taranamadı"], ["gonderHata", "mesgul", "meşgul"], ["gonderHata", "kurulu_degil", "Claude bulunamadı"]]) {
    await temiz(); await t.js(`window.__k.${alan}="${kod}";window.__k.istek.length=0`); await t.sor("Soru", 600);
    bak(g, alan + " " + kod + " gönderilmedi der", (await serit())?.includes(yazi) && await t.js('dosyaBul("d1").sohbetler[0].mesajlar.length===1'), await serit());
    await t.tik("#liste .serit.hata [data-is=yenidenGonder]"); await t.bekle(600);
    bak(g, kod + " yeniden gönder", await t.js('window.__k.istek.at(-1)?.metin==="Soru"&&!document.querySelector("#liste .serit.hata")'));
  }
  await temiz(); await t.sor("Soru", 500); await t.olay({ olay: "hata", hata: "oturum", saat: null, yarim: false }, 300);
  await t.tik("#liste .serit [data-is=baglan]"); bak(g, "oturum hatasından bağlanma penceresi", (await pencereYazisi(t)).includes("Claude'a bağlanın")); await kapat(t);
  await temiz(); await t.sor("Soru", 500); await t.olay({ olay: "hata", hata: "model", saat: null, yarim: false }, 300);
  await t.tik("#liste .serit [data-is=model]"); bak(g, "Başka model seç menüsü", await t.var("Sonnet 5.6, dengeli"));
  await t.tik("=Sonnet 5.6"); await t.tik("#liste .serit [data-is=yenidenSor]"); await t.bekle(600);
  bak(g, "yeni modelle yeniden", await t.js('window.__k.istek.at(-1).model==="sonnet"'));
  await temiz(); await t.sor("Soru", 500); await t.olay({ olay: "hata", hata: "kurulu_degil", saat: null, yarim: false }, 300);
  await t.tik("#liste .serit [data-is=kurulumGoster]"); await t.bekle(400);
  bak(g, "Kurulumu göster", await t.js('location.hash==="#kurulum?adim=4"'));
  await bitir(g, t);
};

G.istek = async g => {
  for (const [en, boy] of [[1530, 720], [1000, 640]]) {
    const ad = en + "x" + boy, t = await sohbetAc(g + en, { en, boy });
    const sonuc_ = () => AG(t, "istek_sonucu");
    await t.sor("Not al");
    await t.bitti("Öneriyorum.", { istekler: [{ id: "i1", is: "not", tur: "olay", metin: "{İsim|Selin Arkan} dinlenecek", durum: "bekliyor" }] });
    bak(g, ad + " not kartı", await t.var("Tahtaya not eklemek istiyor") && await t.var("Selin Arkan dinlenecek") && await t.var("Not eklemeyi hep yap") && await t.js('dosyaBul("d1").notlar.length===0'));
    await sigiyor(g, t, ad + " izin kartı");
    await t.resim("sohbet-kart-" + en);
    await t.tik("[data-is=istekOnay]"); await t.bekle(400);
    bak(g, ad + " Ekle: tahtada, haberde Geri al, Python'a onay", await t.js('dosyaBul("d1").notlar.length===1&&dosyaBul("d1").notlar[0].ai===true') && (await t.metin("#haber button")) === "Geri al" && (await sonuc_()).at(-1).join() === "istek_sonucu,i1,onay");
    await t.tik("#haber button"); await t.bekle(400);
    bak(g, ad + " Geri al: kaldırılır, ret bildirilir", await t.js('dosyaBul("d1").notlar.length===0') && (await sonuc_()).at(-1).join() === "istek_sonucu,i1,ret" && await t.var("Geri alındı."));
    await t.sor("Süre ve hatırlatma");
    await t.bitti("Şunlar:", { istekler: [{ id: "i2", is: "sure", ad: "Rapora itiraz", tarih: "2027-01-05", saat: "", belge: "b1", satir: 2, durum: "bekliyor" }, { id: "i3", is: "hatirlat", zaman: "2026-12-28T10:00", metin: "{İsim|Akif Demirsoy} aranacak", durum: "bekliyor" }] });
    bak(g, ad + " süre ve hatırlatma kartı, henüz eklenmedi", await t.var("Süre eklemek istiyor, onayınızı bekliyor") && await t.var("5 Ocak 2027") && await t.js("VERI.sureler.length===0&&VERI.hatirlatmalar.length===0"));
    await t.tik('[data-istek="i2"][data-is=istekOnay]'); await t.bekle(300);
    bak(g, ad + " süre takvime", await t.js('VERI.sureler[0].is==="Rapora itiraz"&&VERI.sureler[0].tarih==="2027-01-05"&&VERI.sureler[0].kaynak==="Tutanak"'));
    await t.tik('[data-istek="i3"][data-is=istekRet]'); await t.bekle(300);
    bak(g, ad + " Vazgeç: eklenmez, ret bildirilir", await t.js("VERI.hatirlatmalar.length===0") && (await sonuc_()).at(-1).join() === "istek_sonucu,i3,ret" && await t.var("1 istek yapıldı, 1 istekten vazgeçildi."));
    await t.sor("Hep yap");
    await t.bitti("Olur.", { istekler: [{ id: "i4", is: "not", tur: "kisi", metin: "Birinci", durum: "bekliyor" }] });
    await t.js('document.querySelector(".istek-kart .hep-yap").click()'); await t.tik("[data-is=istekOnay]"); await t.bekle(300);
    bak(g, ad + " Bunu hep yap izni açar", await t.js('VERI.ayarlar.izinler.not==="oto"&&VERI.ayarlar.izinler.web==="sor"'));
    await t.sor("Bir daha");
    await t.bitti("Ekledim.", { istekler: [{ id: "i5", is: "not", tur: "olay", metin: "İkinci", durum: "bekliyor" }, { id: "i6", is: "ogren", metin: "Kısa yazılsın", durum: "yapildi" }, { id: "i7", is: "bagla", a: "n1", b: "n2", durum: "bekliyor" }, { id: "i8", is: "okunamadi", durum: "olmadi" }] });
    bak(g, ad + " izinliyse kendiliğinden eklenir", await t.js('dosyaBul("d1").notlar.length===2&&window.__k.istek.at(-1).izinler.not==="oto"') && (await sonuc_()).some(x => x[1] === "i5" && x[2] === "onay") && await t.var("Not tahtaya eklendi."));
    bak(g, ad + " öğrendi satırı, bağlama kartı, okunamayan istek", await t.var("Öğrendi: Kısa yazılsın") && await t.var("İki öğeyi bağlamak istiyor") && !(await t.var("henüz yapılamıyor")) && await t.var("Bir istek okunamadı."));
    await t.js('document.querySelector("#mesajlar").scrollTop=1e6'); await t.resim("sohbet-istek-" + en);
    await t.tik('[data-istek="i6"][data-is=istekGeri]'); await t.bekle(300);
    bak(g, ad + " öğrenileni geri al", (await sonuc_()).at(-1).join() === "istek_sonucu,i6,ret" && await t.var("Geri alındı, öğrenilmedi."));
    // away from the file an allowed job is still written
    await t.sor("Uzakta"); await t.git("#giris");
    await t.bitti("Tamam.", { istekler: [{ id: "i9", is: "not", tur: "olay", metin: "Üçüncü", durum: "bekliyor" }] });
    bak(g, ad + " ekran kapalıyken de yazılır, Geri al'lı haber", await t.js('dosyaBul("d1").notlar.length===3') && (await t.metin("#haber button")) === "Geri al");
    await bitir(g, t);
  }
};

G.claude = async g => {
  for (const [en, boy] of [[1530, 720], [1000, 640]]) {
    const ad = en + "x" + boy, v = await tamVeri(); delete v.ayarlar.izinler;
    const t = await bas(g + en, { en, boy, oku: TAMAM(v) });
    await t.git("#ayarlar"); await t.bekle(300);
    bak(g, ad + " eski kayıtta izinler sor", await t.js('[...document.querySelectorAll("[data-izin]")].map(e=>e.value).join()==="sor,sor,sor,sor,sor"') && await t.var("Resme bakma ve kişi birleştirme her zaman sorulur."));
    await t.js('(()=>{const e=document.querySelector("[data-izin=web]");e.value="oto";e.dispatchEvent(new Event("change",{bubbles:true}))})()'); await t.bekle(300);
    bak(g, ad + " izin yazılır", (await t.yazilan())?.ayarlar.izinler.web === "oto");
    await t.tik("[data-claude] [data-is=baglan]"); await t.tik("dialog[open] .dugme.ana"); await t.bekle(300);
    bak(g, ad + " bağlanıyor", (await AG(t, "claude_baglan")).length === 1 && await t.var("Bağlantı kuruluyor."));
    await t.js('window.__k.claude={kurulu:true,bagli:true,eposta:"deneme@ornek.test"};sohbetOlayi({olay:"baglanti",bagli:true})'); await t.bekle(300);
    bak(g, ad + " bağlı, e-posta ekranda, kayıtta yok", await t.var("Claude'a bağlı") && await t.var("deneme@ornek.test") && !JSON.stringify(await t.yazilan()).includes("deneme@ornek"));
    await t.js('document.querySelector("[data-claude]").scrollIntoView({block:"center"})'); await t.resim("ayarlar-claude-" + en);
    await t.js('document.querySelector(".izinler").scrollIntoView({block:"center"})'); await t.resim("ayarlar-izin-" + en);
    bak(g, ad + " ayarlar taşmıyor", (await tasma(t)).sayfa <= 0 && (await tasma(t)).ekran <= 0);
    await t.js('window.__k.claude={kurulu:false,bagli:false,eposta:""}'); await t.git("#giris"); await t.git("#kurulum?adim=4"); await t.bekle(400);
    bak(g, ad + " kurulu değil", await t.var("Claude kurulu değil.") && await t.var("Şimdi değil"));
    await t.js('window.__k.claude={kurulu:true,bagli:true,eposta:""}'); await t.tik("[data-is=denetle]"); await t.bekle(300);
    bak(g, ad + " yeniden denetle: bağlı, Sürdür", await t.var("Claude'a bağlı") && await t.var("Sürdür"));
    await t.resim("kurulum-4-" + en);
    await bitir(g, t);
  }
};

// ---------- 11. the second stage of the talk ----------
const BOYLAR = [[1530, 720], [1000, 640]];
const ISTEK = (id, is, ek = {}) => ({ id, is, durum: "bekliyor", ...ek });
const sonIstek = async t => (await AG(t, "istek_sonucu")).at(-1)?.slice(1).join();
const metinVar = async (t, ...l) => { for (const s of l) if (!(await t.var(s))) return false; return true; };
const askIle = async (t, soru, ...istekler) => { await t.sor(soru); await t.bitti("Tamam.", { istekler }); };
// an event of an answer that goes on by itself
const DEVAM = async (t, mesajId, istekId, o, ms = 250) => { await t.js(`(()=>{const s=dosyaBul("d1").sohbetler[0];sohbetOlayi({dosyaId:"d1",sohbetId:s.id,mesajId:${mesajId},devam:"${istekId}",...${JSON.stringify(o)}})})()`); await t.bekle(ms); };
const BITTI_DEVAM = (metin, ek = {}) => ({ olay: "bitti", metin, kaynaklar: [], istekler: [], dolu: 20, bilinmeyen: [], ...ek });
const tasmaYok = async (g, t, ad) => { const x = await tasma(t); bak(g, ad + " sayfa taşmıyor", x.sayfa <= 0, x); };

const SATIR2 = "Davacı {İsim|Akif Demirsoy}, tanık {İsim|Selin Arkan}.";
const DEGISTIR = (id, ek = {}) => ISTEK(id, "degistir", { belge: "b1", satir: 2, eski: "tanık", yeni: "eski tanık", eskiSatir: SATIR2, yeniSatir: SATIR2.replace("tanık", "eski tanık"), ...ek });
const UYGULANDI = (satir, metin, no = 1) => `window.__k.sonuc.${satir}={tamam:true,metin:${JSON.stringify(metin)},etiketler:{},degisen:{},bakilacak:[]};window.__k.degisiklikler.b1=[{id:"g${no}",satir:2,eski:${JSON.stringify(SATIR2)},yeni:${JSON.stringify(metin[1])},zaman:"2026-12-25T10:00"}]`;
const YENI_METIN = BELGE_METNI.map((m, i) => i === 1 ? m.replace("tanık", "eski tanık") : m);

G.degisiklik = async g => {
  for (const [en, boy] of BOYLAR) {
    const ad = en + "x" + boy, t = await sohbetAc(g + en, { en, boy });
    await askIle(t, "Düzelt şunu", DEGISTIR("i1", { digerDosyalar: 2 }));
    bak(g, ad + " kartta belge, satır, − ve +, not", await metinVar(t, "Belgede değişiklik öneriyor", "Tutanak, satır 2", "Asıl dosyanız değişmez.", "2 dosyada daha var", "Belgede gör", "Belgede değişikliği hep yap") && await t.js('document.querySelector(".istek-kart .cikan b").textContent==="−"&&document.querySelector(".istek-kart .giren b").textContent==="+"&&document.querySelector(".istek-kart .giren mark").textContent.trim()==="eski"'));
    await sigiyor(g, t, ad + " değişiklik kartı");
    await t.js('document.querySelector("#mesajlar").scrollTop=1e6'); await t.resim("degisiklik-kart-" + en);
    await t.tik("[data-is=istekBelge]"); await t.bekle(700);
    bak(g, ad + " belgede satırında − + ve düğmeler", await t.js('(()=>{const e=document.querySelectorAll("#belgeKagit .parca > *");const f=e[1];return e.length===6&&f.matches(".fark-yeri")&&f.querySelector(".cikan").innerText.includes("tanık")&&f.querySelector(".giren").innerText.includes("eski tanık")&&["Onayla","Düzelt","Vazgeç","Belgede değişikliği hep yap"].every(s=>f.innerText.includes(s))})()'));
    bak(g, ad + " tek değişiklikte üst şerit yok", await t.js('document.querySelector("#farkSerit").hidden'));
    await tasmaYok(g, t, ad + " belge");
    await t.resim("degisiklik-belge-" + en);
    // correct, then approve
    await t.tik("#belgeKagit [data-is=istekDuzelt]"); await t.bekle(300);
    bak(g, ad + " Düzelt yeni satırı yazılabilir yapar", await t.js('document.activeElement?.matches(".fark textarea")&&document.activeElement.value.includes("eski tanık Selin Arkan")'), await t.js("document.activeElement?.value"));
    await t.js('(()=>{const y=document.querySelector("#belgeKagit textarea");y.value="Davacı Akif Demirsoy, dinlenen tanık Selin Arkan.";y.dispatchEvent(new Event("input",{bubbles:true}))})()');
    await t.js(UYGULANDI("i1", YENI_METIN));
    await t.tik("#belgeKagit [data-is=istekOnay]"); await t.bekle(600);
    bak(g, ad + " düzeltilen satır işaretleriyle gider", (await sonIstek(t)) === "i1,duzelt" && await t.js('window.__k.ekler.at(-1).metin==="Davacı {İsim|Akif Demirsoy}, dinlenen tanık {İsim|Selin Arkan}."'), await t.js("window.__k.ekler.at(-1)"));
    bak(g, ad + " onaydan sonra belge güncel, − + kalktı", await t.js('!document.querySelector("#belgeKagit .fark")&&document.querySelectorAll("#belgeKagit .parca > *")[1].innerText.includes("eski tanık")&&belgeBul("b1").metin[1].includes("eski tanık")'));
    bak(g, ad + " değişiklik listesi ve Word düğmesi", await metinVar(t, "Değişiklikler (1)", "Word olarak indir"));
    await t.tik("#degisiklikler summary"); await t.resim("degisiklik-liste-" + en);
    await t.tik("[data-is=wordIndir]"); await t.tik("=Gerçek adlarla"); await t.bekle(300);
    await t.tik("[data-is=wordIndir]"); await t.tik("=Gizlenmiş"); await t.bekle(300);
    bak(g, ad + " Word: gerçek adlarla ve gizlenmiş", (await AG(t, "duzenlenmis_indir")).map(x => x[3]).join() === "false,true");
    await t.js('window.__k.geriSonuc={tamam:false,hata:"uymuyor"}'); await t.tik("[data-is=degisiklikGeri]"); await t.bekle(300);
    bak(g, ad + " geri alınamazsa nedeni", (await t.metin("#haber span")).includes("Önce sonraki değişikliği geri alın"));
    await t.js(`window.__k.geriSonuc={tamam:true,metin:${JSON.stringify(BELGE_METNI)},etiketler:{},degisen:{},bakilacak:[]}`); await t.tik("[data-is=degisiklikGeri]"); await t.bekle(500);
    bak(g, ad + " listeden geri al", await t.js('!belgeBul("b1").metin[1].includes("eski tanık")&&!document.querySelector(".degisiklik-listesi")&&dosyaBul("d1").sohbetler[0].mesajlar[1].istekler[0].durum==="geri"'));
    // two waiting changes, one applied elsewhere first
    await t.git("#dosya?id=d1"); await t.bekle(400);
    await askIle(t, "İki şey", DEGISTIR("i2"), ISTEK("i3", "degistir", { belge: "b1", satir: 6, eski: "Sonuç", yeni: "Karar", eskiSatir: "Sonuç bölümü.", yeniSatir: "Karar bölümü." }));
    await t.git("#dosya?id=d1&belge=b1"); await t.bekle(500);
    bak(g, ad + " birden çok: sayı, önceki sonraki, hepsini onayla", await metinVar(t, "2 değişiklik onayınızı bekliyor.", "Önceki", "Sonraki", "Hepsini onayla"));
    await t.tik("[data-is=farkSonraki]"); await t.tik("[data-is=farkSonraki]");
    bak(g, ad + " Sonraki ikinciye gider", await t.js('document.activeElement?.closest(".fark-yeri")===document.querySelectorAll("#belgeKagit .parca > *")[5]'));
    await t.resim("degisiklik-iki-" + en);
    await t.js(UYGULANDI("i2", YENI_METIN) + `;window.__k.sonuc.i3={tamam:true,metin:${JSON.stringify(YENI_METIN.map((m, i) => i === 5 ? "Karar bölümü." : m))},etiketler:{},degisen:{},bakilacak:[]}`);
    await t.tik("[data-is=farkHepsi]"); await t.bekle(900);
    bak(g, ad + " Hepsini onayla", (await t.metin("#haber span")) === "2 değişiklik onaylandı." && await t.js('!document.querySelector("#belgeKagit .fark")&&belgeBul("b1").metin[5]==="Karar bölümü."'));
    // the chat card: undo, refusal, error, leaving and coming back, "oto"
    await t.git("#dosya?id=d1"); await t.bekle(400);
    await t.js(`window.__k.geriSonuc={tamam:true,metin:${JSON.stringify(BELGE_METNI)},etiketler:{},degisen:{},bakilacak:[]};belgeBul("b1").metin=${JSON.stringify(BELGE_METNI)}`);
    await askIle(t, "Bir daha", DEGISTIR("i4"));
    await t.js('window.__k.istekHata="uymuyor"'); await t.tik('[data-istek="i4"][data-is=istekOnay]'); await t.bekle(300);
    bak(g, ad + " hata kartta, istek bekler", await metinVar(t, "Bu satır artık aynı değil") && await t.js('!!document.querySelector(\'[data-istek="i4"][data-is=istekOnay]\')'));
    await t.git("#giris"); await t.git("#dosya?id=d1"); await t.bekle(400);
    bak(g, ad + " dönünce kart duruyor", await t.js('!!document.querySelector(\'[data-istek="i4"][data-is=istekOnay]\')'));
    await t.js(UYGULANDI("i4", YENI_METIN, 4)); await t.tik('[data-istek="i4"][data-is=istekOnay]'); await t.bekle(500);
    bak(g, ad + " sohbetten onay", await metinVar(t, "Değişiklik yapıldı: Tutanak, satır 2.") && (await sonIstek(t)) === "i4,onay");
    await t.tik('[data-istek="i4"][data-is=istekGeri]'); await t.bekle(500);
    bak(g, ad + " karttan geri al", await metinVar(t, "Değişiklik geri alındı.") && (await AG(t, "degisiklik_geri_al")).at(-1)[2] === "g4");
    await askIle(t, "Vazgeç", DEGISTIR("i5")); await t.tik('[data-istek="i5"][data-is=istekRet]'); await t.bekle(300);
    bak(g, ad + " Vazgeç", await metinVar(t, "Değişiklikten vazgeçtiniz.") && (await sonIstek(t)) === "i5,ret");
    await askIle(t, "Hep yap", DEGISTIR("i6"));
    await t.js(UYGULANDI("i6", YENI_METIN, 6) + ';document.querySelector("[data-istek=i6]").closest(".istek-kart").querySelector(".hep-yap").click()');
    await t.tik('[data-istek="i6"][data-is=istekOnay]'); await t.bekle(400);
    bak(g, ad + " Bunu hep yap belge iznini açar", await t.js('VERI.ayarlar.izinler.belge==="oto"'));
    await t.js(`belgeBul("b1").metin=${JSON.stringify(BELGE_METNI)}`); await t.sor("Oto"); await t.git("#giris");
    await t.bitti("Yaptım.", { istekler: [DEGISTIR("i7", { durum: "yapildi", sonuc: { tamam: true, metin: YENI_METIN, etiketler: {}, degisen: {}, bakilacak: [] } })] });
    bak(g, ad + " kendiliğinden yapılan, ekran kapalıyken de alınır", await t.js('belgeBul("b1").metin[1].includes("eski tanık")&&!("sonuc" in dosyaBul("d1").sohbetler[0].mesajlar.at(-1).istekler[0])') && (await AG(t, "istek_sonucu")).every(x => x[1] !== "i7"));
    await t.git("#dosya?id=d1"); await t.bekle(400);
    await askIle(t, "Yok", DEGISTIR("i8", { durum: "olmadi", eskiSatir: undefined, yeniSatir: undefined, satir: 99 }));
    bak(g, ad + " uymayan değişiklik söylenir", await metinVar(t, "Değişiklik yapılamadı: belgede o satır bulunamadı."));
    await t.js('window.__k.indirHata="degismis";gercekIndir(belgeBul("b1"))'); await t.bekle(400);
    bak(g, ad + " değişmiş belge Word seçimine gider", (await pencereYazisi(t)).includes("Gerçek adlarla"));
    await bitir(g, t);
  }
};

async function tahtaDosyasi() {
  const v = await sohbetVerisi(), d = v.dosyalar[0];
  d.notlar = [{ id: "n1", tur: "olay", x: 60, y: 90, metin: "Birinci not" }, { id: "n2", tur: "kisi", x: 60, y: 320, metin: "İkinci not" }];
  d.yerler = { b1: [520, 90], hatirlatma: [320, 90] };
  return v;
}
G.tahta = async g => {
  for (const [en, boy] of BOYLAR) {
    const ad = en + "x" + boy, t = await sohbetAc(g + en, { en, boy, veri: await tahtaDosyasi() });
    const d = 'dosyaBul("d1")', onay = async (id, ms = 500) => { await t.tik(`[data-istek="${id}"][data-is=istekOnay]`); await t.bekle(ms); };
    const geri = async id => { await t.tik(`[data-istek="${id}"][data-is=istekGeri]`); await t.bekle(400); };
    await askIle(t, "Değiştir", ISTEK("a1", "not_degistir", { not: "n:n1", metin: "Yeni metin" }));
    bak(g, ad + " eski ve yeni kartta", await metinVar(t, "Notu değiştirmek istiyor", "Eski: Birinci not", "Yeni: Yeni metin"));
    await sigiyor(g, t, ad + " not kartı");
    await t.js('document.querySelector("#mesajlar").scrollTop=1e6'); await t.resim("tahta-kart-" + en);
    await onay("a1"); bak(g, ad + " not değişir", await t.js(`${d}.notlar[0].metin==="Yeni metin"`) && (await sonIstek(t)) === "a1,onay" && await metinVar(t, "Eski: ") === false);
    await geri("a1"); bak(g, ad + " değişiklik geri", await t.js(`${d}.notlar[0].metin==="Birinci not"`) && (await sonIstek(t)) === "a1,ret");
    await askIle(t, "Bağla", ISTEK("a2", "bagla", { a: "n1", b: "b1" }));
    bak(g, ad + " bağ kartı adlarla", await metinVar(t, "İki öğeyi bağlamak istiyor", "Birinci not ile Tutanak"));
    await onay("a2"); bak(g, ad + " bağlanır", await t.js(`${d}.ipler.join()==="n1,b:b1"&&document.querySelectorAll("#ipler path").length===1`));
    await askIle(t, "Kaldır", ISTEK("a3", "bagi_kaldir", { a: "b1", b: "n1" }));
    await onay("a3"); bak(g, ad + " bağ kalkar", await t.js(`${d}.ipler.length===0`));
    await geri("a3"); bak(g, ad + " bağ geri gelir", await t.js(`${d}.ipler.length===1`));
    await geri("a2"); bak(g, ad + " bağlama geri", await t.js(`${d}.ipler.length===0`));
    await askIle(t, "Sil", ISTEK("a4", "not_sil", { not: "n1" }));
    await onay("a4"); bak(g, ad + " not silinir", await t.js(`${d}.notlar.map(n=>n.id).join()==="n2"`));
    await askIle(t, "Silinmişe", ISTEK("a5", "not_degistir", { not: "n1", metin: "x" }));
    await onay("a5"); bak(g, ad + " öğe yoksa olmadı ve nedeni", await metinVar(t, "Yapılamadı, hiçbir şey değişmedi. Öğe artık tahtada yok.") && (await sonIstek(t)) === "a5,ret");
    await geri("a4"); bak(g, ad + " silinen not yerine döner", await t.js(`${d}.notlar.map(n=>n.id).join()==="n1,n2"`));
    await askIle(t, "Taşı", ISTEK("a6", "yanina", { a: "n2", b: "n1" }));
    await onay("a6"); bak(g, ad + " yanına taşınır, üst üste binmez", await t.js(`(()=>{const [a,b]=["n2","n1"].map(i=>document.querySelector('[data-oge="'+i+'"]').getBoundingClientRect());return ${d}.notlar[1].y!==320&&(a.left>=b.right||a.right<=b.left||a.top>=b.bottom||a.bottom<=b.top)})()`));
    await geri("a6"); bak(g, ad + " taşıma geri", await t.js(`${d}.notlar[1].x===60&&${d}.notlar[1].y===320`));
    // allowed: done without asking, also while the file is not on the screen
    await t.js('VERI.ayarlar.izinler={tahta:"oto"};kaydet()'); await t.sor("Oto"); await t.git("#giris");
    await t.bitti("Yaptım.", { istekler: [ISTEK("a7", "bagla", { a: "n1", b: "n2" }), ISTEK("a8", "yanina", { a: "n2", b: "b1" }), ISTEK("a9", "not_sil", { not: "yok" })] });
    bak(g, ad + " izinliyse kendiliğinden", await t.js(`${d}.ipler.length===1&&${d}.notlar[1].y!==320`), await t.js(`[${d}.ipler,${d}.notlar[1].x]`));
    await t.git("#dosya?id=d1"); await t.bekle(400);
    bak(g, ad + " dönünce tek satır", await metinVar(t, "2 istek yapıldı, 1 istek yapılamadı.", "Hepsini geri al"));
    await t.tik("=Göster"); await t.bekle(300);
    bak(g, ad + " Göster: satırlar, neden ve Geri al", await metinVar(t, "Bağ: Birinci not ile İkinci not", "Taşıma: İkinci not, Tutanak yanına", "Öğe artık tahtada yok.") && await t.js('document.querySelectorAll(".deste-son [data-is=istekGeri]").length===2'));
    await geri("a7"); bak(g, ad + " kendiliğinden yapılan da geri alınır", await t.js(`${d}.ipler.length===0`));
    await t.resim("tahta-" + en);
    await bitir(g, t);
  }
};

G.arama = async g => {
  for (const [en, boy] of BOYLAR) {
    const ad = en + "x" + boy, t = await sohbetAc(g + en, { en, boy });
    await askIle(t, "Ara", ISTEK("w1", "ara", { sorgu: "kıdem tazminatı faizi", etiketli: false, adsiz: "kıdem tazminatı faizi" }));
    bak(g, ad + " etiketsiz kart", await metinVar(t, "İnternette aramak istiyor", "Aranacak söz", "İnternette aramayı hep yap") && await t.js('document.querySelector("[data-taslak=w1]").value==="kıdem tazminatı faizi"&&[...document.querySelectorAll(".istek-kart .sira-dugme button")].map(b=>b.textContent).join()==="Vazgeç,Ara"'));
    await t.js('(()=>{const y=document.querySelector("[data-taslak=w1]");y.value="kıdem faizi 2026";y.dispatchEvent(new Event("input",{bubbles:true}))})()');
    await t.tik('[data-istek="w1"][data-is=istekAra]'); await t.bekle(400);
    bak(g, ad + " düzeltilen sorgu gider", (await sonIstek(t)) === "w1,onay" && await t.js('window.__k.ekler.at(-1).metin==="kıdem faizi 2026"&&!!window.__k.ekler.at(-1).mesajId&&!("sorgu" in window.__k.ekler.at(-1))'));
    bak(g, ad + " ararken Mim ve Durdur", await t.js('!!document.querySelector("#bekleyen [data-is=durdur]")&&SUREC.d1.soz==="İnternette arıyorum."'));
    const m = "window.__k.ekler.at(-1).mesajId";
    await DEVAM(t, m, "w1", { olay: "is", is: "web", belge: "" });
    await DEVAM(t, m, "w1", { olay: "parca", metin: "Bulduklarım" });
    await t.git("#giris"); await t.git("#dosya?id=d1"); await t.bekle(400);
    bak(g, ad + " dönünce arama sürüyor", (await t.son()).includes("Bulduklarım") && await t.js('!!document.querySelector("#bekleyen [data-is=durdur]")'));
    await DEVAM(t, m, "w1", BITTI_DEVAM("Faiz mevduat faizidir (site 1).", { siteler: ["https://ornek.test/bir", "https://ornek.test/iki"] }), 900);
    bak(g, ad + " siteler listelenir", await t.js('[...document.querySelectorAll(".siteler li")].map(l=>l.value+" "+l.innerText).join("|")==="1 https://ornek.test/bir|2 https://ornek.test/iki"') && await metinVar(t, "İnternette arandı: kıdem faizi 2026"));
    await t.js('document.querySelector("#mesajlar").scrollTop=1e6'); await t.resim("arama-site-" + en);
    const adres = await t.js("location.href");
    await t.tik(".siteler [data-is=site]"); await t.bekle(300);
    bak(g, ad + " bağlantı dışarıda açılır, pencere yerinde", (await AG(t, "baglanti_ac"))[0]?.[1] === "https://ornek.test/bir" && (await t.js("location.href")) === adres);
    // a query with a name
    await askIle(t, "Adlı", ISTEK("w2", "ara", { sorgu: "{İsim|Selin Arkan} dava", etiketli: true, adsiz: "dava" }));
    bak(g, ad + " etiketli kart iki seçenek", await metinVar(t, "Adı çıkararak ara", "Gerçek adla ara", "Ad internete gider", "Adı çıkarınca: dava") && await t.js('document.querySelector("[data-taslak=w2]").value==="Selin Arkan dava"&&document.querySelector("[data-sorgu=adsiz]").matches(".ana")'));
    await sigiyor(g, t, ad + " arama kartı");
    await t.js('document.querySelector("#mesajlar").scrollTop=1e6'); await t.resim("arama-kart-" + en);
    await t.js('window.__k.istekHata="mesgul"'); await t.tik("[data-sorgu=adsiz]"); await t.bekle(400);
    bak(g, ad + " hata kartta, boş cevap kalmaz", await metinVar(t, "başka bir cevap hazırlanıyor") && await t.js('!SUREC.d1&&!dosyaBul("d1").sohbetler[0].mesajlar.at(-1).devam&&!!document.querySelector("[data-sorgu=adsiz]")'));
    await t.tik("[data-sorgu=gercek]"); await t.bekle(400);
    bak(g, ad + " gerçek adla", await t.js('window.__k.ekler.at(-1).sorgu==="gercek"&&!("metin" in window.__k.ekler.at(-1))'));
    await t.tik("#bekleyen [data-is=durdur]"); await t.bekle(500);
    bak(g, ad + " Durdur", (await AG(t, "sohbet_durdur")).length === 1 && await metinVar(t, "Durdurdunuz.") && await t.js('!SUREC.d1&&!document.querySelector("#liste [data-is=yenidenSor]")'));
    // a typed name turns the card into the choice; an empty box is not sent
    await askIle(t, "Yalnız ad", ISTEK("w6", "ara", { sorgu: "{İsim|Selin Arkan}", etiketli: true, adsiz: "" }));
    bak(g, ad + " yalnız ad varsa söz kalmadığı yazar", await metinVar(t, "aranacak söz kalmıyor", "Gerçek adla ara"));
    await askIle(t, "Adsız", ISTEK("w3", "ara", { sorgu: "faiz", etiketli: false, adsiz: "faiz" }));
    await t.js('(()=>{const y=document.querySelector("[data-taslak=w3]");y.value="";y.dispatchEvent(new Event("input",{bubbles:true}))})();window.__k.ekler.length=0');
    await t.tik('[data-istek="w3"][data-is=istekAra]'); await t.bekle(300);
    bak(g, ad + " boş sorgu gitmez", await t.js("window.__k.ekler.length===0"));
    await t.js('(()=>{const y=document.querySelector("[data-taslak=w3]");y.value="Ali Veli faiz";y.dispatchEvent(new Event("input",{bubbles:true}))})();window.__k.istekHata="secim"');
    await t.tik('[data-istek="w3"][data-is=istekAra]'); await t.bekle(400);
    bak(g, ad + " adlı yazılınca seçim sorulur", await metinVar(t, "Sorguda ad var.", "Gerçek adla ara") && await t.js('document.querySelector("[data-taslak=w3]").value==="Ali Veli faiz"'));
    await t.tik('[data-istek="w3"][data-is=istekRet]'); await t.bekle(300);
    bak(g, ad + " Vazgeç", await metinVar(t, "Aramadan vazgeçtiniz.") && (await sonIstek(t)) === "w3,ret");
    await askIle(t, "Hep", ISTEK("w4", "ara", { sorgu: "zamanaşımı", etiketli: false, adsiz: "zamanaşımı" }));
    await t.js('document.querySelector("[data-istek=w4]").closest(".istek-kart").querySelector(".hep-yap").click()'); await t.tik('[data-istek="w4"][data-is=istekAra]'); await t.bekle(400);
    bak(g, ad + " Bunu hep yap arama iznini açar", await t.js('VERI.ayarlar.izinler.web==="oto"'));
    await DEVAM(t, m, "w4", BITTI_DEVAM("On yıl."), 900);
    // "oto": Python searches by itself, the waiting message stays behind it
    await t.sor("Kendisi ara"); await t.sor("Sıradaki", 300);
    await t.bitti("Arıyorum.", { istekler: [ISTEK("w5", "ara", { sorgu: "harç", etiketli: false, adsiz: "harç", durum: "yapildi" })] });
    bak(g, ad + " kendiliğinden aramada sıradaki bekler", await t.js('SUREC.d1.bekleDevam===true&&SUREC.d1.kuyruk.length===1&&window.__k.istek.at(-1).metin==="Kendisi ara"'));
    bak(g, ad + " devam cevabı bekleyen sorudan önce", await t.js('(()=>{const l=dosyaBul("d1").sohbetler[0].mesajlar;return l.at(-2).devam===true&&l.at(-1).metin==="Sıradaki"})()'));
    await DEVAM(t, '"d900"', "w5", { olay: "is", is: "web", belge: "" });
    await DEVAM(t, '"d900"', "w5", BITTI_DEVAM("Harç budur."), 1200);
    bak(g, ad + " devam cevabı gelir, sıradaki gider", await metinVar(t, "Harç budur.") && await t.js('window.__k.istek.at(-1).metin==="Sıradaki"'));
    await t.bitti("Olur.");
    await DEVAM(t, '"d901"', "w5", { olay: "is", is: "web", belge: "" });
    await DEVAM(t, '"d901"', "w5", { olay: "hata", hata: "internet", saat: null, yarim: "" });
    bak(g, ad + " devam hatası söylenir", await metinVar(t, "Cevap tamamlanamadı.", "İnternet bağlantısı yok."));
    await bitir(g, t);
  }
};

G.birlestir = async g => {
  for (const [en, boy] of BOYLAR) {
    const ad = en + "x" + boy, t = await sohbetAc(g + en, { en, boy }), d = 'dosyaBul("d1")';
    const BIRLESTIR = id => ISTEK(id, "birlestir", { a: "{İsim|Akif Demirsoy}", b: "{İsim|Selin Arkan}", etiketA: "İSİM_1", etiketB: "İSİM_2" });
    await askIle(t, "Aynı mı", BIRLESTIR("k1"));
    bak(g, ad + " kart iki gerçek adla", await metinVar(t, "Aynı kişi mi? Doğru yazılış hangisi?", "Farklı kişiler") && await t.js('[...document.querySelectorAll("[data-is=istekBirlestir]")].map(b=>b.textContent).join("|")==="Akif Demirsoy|Selin Arkan"'));
    await sigiyor(g, t, ad + " birleştirme kartı");
    await t.js('document.querySelector("#mesajlar").scrollTop=1e6'); await t.resim("birlestir-" + en);
    await t.js('window.__k.istekHata="mesgul"'); await t.tik('[data-kalan="İSİM_1"]'); await t.bekle(400);
    bak(g, ad + " hata kartta", await metinVar(t, "başka bir cevap hazırlanıyor") && await t.js(`${d}.etiketler["Selin Arkan"]==="İSİM_2"`));
    await t.js('window.__k.sonuc.k1={tamam:true,kalan:"İSİM_1",etiketler:{d1:{"Selin Arkan":"İSİM_1_YAZIM_2"}}}'); await t.tik('[data-kalan="İSİM_1"]'); await t.bekle(500);
    bak(g, ad + " birleşince etiketler güncel", await t.js(`window.__k.ekler.at(-1).kalan==="İSİM_1"&&${d}.etiketler["Selin Arkan"]==="İSİM_1_YAZIM_2"`) && await metinVar(t, "Birleştirildi: doğru yazılış Akif Demirsoy."));
    await t.git("#giris"); await t.git("#dosya?id=d1"); await t.bekle(400);
    await t.tik('[data-istek="k1"][data-is=istekGeri]'); await t.bekle(500);
    bak(g, ad + " geri al", (await AG(t, "birlestirme_geri_al")).length === 1 && await t.js(`${d}.etiketler["Selin Arkan"]==="İSİM_2"`) && await metinVar(t, "Birleştirme geri alındı."));
    await askIle(t, "Yine", BIRLESTIR("k2")); await t.tik('[data-istek="k2"][data-is=istekRet]'); await t.bekle(300);
    bak(g, ad + " Farklı kişiler", await metinVar(t, "Farklı kişiler olarak kaldı.") && (await sonIstek(t)) === "k2,ret");
    await bitir(g, t);
  }
};

G.resim = async g => {
  for (const [en, boy] of BOYLAR) {
    const ad = en + "x" + boy, t = await sohbetAc(g + en, { en, boy }), d = 'dosyaBul("d1")';
    await t.js('window.__k.resimYollar=["C:/x/kapi kaydi.png"]'); await t.tik("[data-is=resimEkle]"); await t.bekle(700);
    bak(g, ad + " Resim ekle: tahtada küçük resim ve ad", await t.js(`${d}.resimler.length===1&&!!document.querySelector(".tahta-resim img[src^=data]")&&document.querySelector(".tahta-resim strong").textContent==="kapi kaydi"`) && await metinVar(t, "Yapay zekâ göremez"));
    await t.js(BIRAK("#tahta", "arka kapi.jpg", "kira.pdf", "bozuk.png")); await t.bekle(1200);
    bak(g, ad + " bırakılan resimler tahtaya, belge taramaya", await t.js(`${d}.resimler.length===2&&window.__k.ag.filter(x=>x[0]==="belge_al").length===1`) && (await AG(t, "resim_al")).length === 3);
    await t.git("#dosya?id=d1"); await t.bekle(600);
    const binme = () => t.js('(()=>{const l=[...document.querySelectorAll("#ogeler > .oge")].map(e=>[e.offsetLeft,e.offsetTop,e.offsetWidth,e.offsetHeight]);return l.some((a,i)=>l.some((b,j)=>i<j&&a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3]))})()');
    bak(g, ad + " tahtada hiçbir şey üst üste değil", !(await binme()));
    await t.js('document.querySelector("[data-is=sigdir]").click()'); await t.bekle(300); await t.resim("resim-tahta-" + en);
    const oge = '[data-oge="r:r1"]';
    await t.js(`document.querySelector('${oge} [data-is=resimIzni]').click()`); await t.bekle(300);
    bak(g, ad + " izin açarken uyarı", (await pencereYazisi(t)).includes("Resimde gizleme yok: yüz, plaka ve yazılar olduğu gibi gider.") && (await AG(t, "resim_izni")).length === 0);
    await t.resim("resim-izin-" + en);
    await t.tik("dialog[open] .dugme.ana"); await t.bekle(400);
    bak(g, ad + " görebilir", await t.js(`${d}.resimler[0].izin===true`) && await metinVar(t, "Yapay zekâ görebilir"));
    await t.js(`document.querySelector('${oge} [data-is=resimMenu]').click()`); await t.tik("=Açıklamayı düzenle"); await t.deger("dialog textarea", "Selin Arkan kapıda"); await t.tik("dialog[open] .dugme.ana"); await t.bekle(400);
    bak(g, ad + " açıklama işaretli yazılır, ekranda gerçek", await t.js(`${d}.resimler[0].aciklama==="{İsim|Selin Arkan} kapıda"&&document.querySelector('${oge} p').textContent==="Selin Arkan kapıda"`), await t.js(`${d}.resimler[0].aciklama`));
    await t.sor("Resimler"); 
    bak(g, ad + " istekte tahta.resimler", await t.js('JSON.stringify(window.__k.istek.at(-1).tahta.resimler)===JSON.stringify([{id:"r1",aciklama:"{İsim|Selin Arkan} kapıda",izin:true},{id:"r2",aciklama:"",izin:false}])'), await t.js('window.__k.istek.at(-1).tahta.resimler'));
    await t.bitti("Bakayım.", { istekler: [ISTEK("p1", "resim_iste", { resim: "r:r2" }), ISTEK("p2", "resim_aciklama", { resim: "r2", metin: "Arka giriş" }), ISTEK("p3", "bagla", { a: "r:r1", b: "b1" })] });
    bak(g, ad + " resim kartı aynı uyarıyla, destede önde", await metinVar(t, "3 istek onayınızı bekliyor", "Bir resme bakmak istiyor", "Resimde gizleme yok", "Bu resme bakabilir", "2 istek onayla") === false && await metinVar(t, "3 istek onayınızı bekliyor", "Bir resme bakmak istiyor", "Resimde gizleme yok", "Bu resme bakabilir", "2 isteği onayla", "1 istek sizden seçim bekliyor"));
    await t.js('document.querySelector("#mesajlar").scrollTop=0;document.querySelector(".kart-resim").scrollIntoView({block:"start"})'); await t.resim("resim-kart-" + en);
    await t.tik("[data-yon='1']");
    bak(g, ad + " ok ile açıklama kartı", await metinVar(t, "Resme açıklama yazmak istiyor", "2 / 3"));
    await t.tik('[data-istek="p2"][data-is=istekOnay]'); await t.bekle(400);
    bak(g, ad + " açıklama isteği yazılır", await t.js(`${d}.resimler[1].aciklama==="Arka giriş"`));
    await t.tik('[data-istek="p3"][data-is=istekOnay]'); await t.bekle(500);
    bak(g, ad + " resim bağlanır", await t.js(`${d}.ipler.join()==="r:r1,b:b1"&&document.querySelectorAll("#ipler path").length===1`));
    await t.tik('[data-istek="p1"][data-is=istekOnay]'); await t.bekle(500);
    bak(g, ad + " bakabilir: cevap sürer, izin açılır", (await sonIstek(t)) === "p1,onay" && await t.js(`${d}.resimler[1].izin===true&&!!window.__k.ekler.at(-1).mesajId&&!!document.querySelector("#bekleyen [data-is=durdur]")`));
    await DEVAM(t, "window.__k.ekler.at(-1).mesajId", "p1", BITTI_DEVAM("Resimde arka giriş var."), 900);
    // on the board: big view, move, resize, remove and take back
    await t.js('document.querySelector("[data-is=sigdir]").click()'); await t.bekle(300);
    await t.js(`document.querySelector('${oge} img').click()`); await t.bekle(400);
    bak(g, ad + " tıklayınca büyük görünür", await t.js('!!document.querySelector("dialog[open] .buyuk-resim img[src^=data]")'));
    await t.resim("resim-buyuk-" + en); await kapat(t);
    await t.js(`document.querySelector('${oge}').focus()`); const x0 = await t.js(`${d}.yerler["r:r1"][0]`);
    await t.tus("ArrowRight", 0, 39); await t.tus("+", 0, 187);
    bak(g, ad + " klavyeyle taşınır ve büyür", await t.js(`${d}.yerler["r:r1"][0]===${x0}+10&&${d}.resimler[0].boy===1.1`), await t.js(`[${d}.yerler["r:r1"],${d}.resimler[0].boy]`));
    await t.js(`document.querySelector('${oge}').focus()`); await t.tus("Delete", 0, 46); await t.bekle(300);
    bak(g, ad + " silinir, kopyası hemen gider", await t.js(`${d}.resimler.length===1&&${d}.ipler.length===0`) && (await AG(t, "resim_izni")).at(-1).join() === "resim_izni,r1,false" && (await AG(t, "resim_sil")).length === 0);
    await t.tik("#haber button"); await t.bekle(400);
    bak(g, ad + " Geri al: resim, bağ, izin döner", await t.js(`${d}.resimler[0].id==="r1"&&${d}.resimler[0].izin===true&&${d}.ipler.length===1&&VERI.silinecekResimler.length===0`));
    await t.js(`resimSil(${d},${d}.resimler[0])`); await t.bekle(7600);
    bak(g, ad + " süre geçince asıl da silinir", (await AG(t, "resim_sil")).join() === "resim_sil,r1" && await t.js("VERI.silinecekResimler.length===0"));
    await tasmaYok(g, t, ad);
    await bitir(g, t);
  }
};

G.ogrenilen = async g => {
  for (const [en, boy] of BOYLAR) {
    const ad = en + "x" + boy, t = await sohbetAc(g + en, { en, boy });
    await t.js('window.__k.ogrenilen=[{id:"o1",metin:"{İsim|Selin Arkan} kısa yazılsın ister"},{id:"o2",metin:"Duruşma salı"}]');
    await askIle(t, "Unut", ISTEK("u1", "unut", { ogrenilen: "o:o2", durum: "yapildi" }));
    bak(g, ad + " Unuttu satırı bilgiyle", await metinVar(t, "Unuttu: Duruşma salı"));
    await t.tik('[data-istek="u1"][data-is=istekGeri]'); await t.bekle(300);
    bak(g, ad + " unutulan geri alınır", (await sonIstek(t)) === "u1,ret" && await metinVar(t, "Geri alındı, unutulmadı."));
    await t.tik("#dosyaMenu"); await t.tik("=Öğrendikleri"); await t.bekle(400);
    bak(g, ad + " liste gerçek adlarla", (await pencereYazisi(t)).includes("Selin Arkan kısa yazılsın ister") && (await pencereYazisi(t)).includes("Duruşma salı"));
    await t.resim("ogrenilen-" + en);
    await t.tik('dialog[open] [data-o=duzelt][data-id="o1"]'); await t.js('document.querySelector("dialog[open] textarea").value="Selin Arkan uzun yazılsın ister"'); await t.tik("dialog[open] [data-o=kaydet]"); await t.bekle(300);
    bak(g, ad + " düzeltme işaretiyle yazılır", (await AG(t, "ogrenilen_yaz"))[0]?.join() === "ogrenilen_yaz,o1,{İsim|Selin Arkan} uzun yazılsın ister", await AG(t, "ogrenilen_yaz"));
    await t.tik('dialog[open] [data-o=sil][data-id="o2"]'); bak(g, ad + " silme sorulur", (await AG(t, "ogrenilen_sil")).length === 0 && (await pencereYazisi(t)).includes("Silinsin mi?"));
    await t.tus("Enter"); await t.bekle(300);
    bak(g, ad + " klavyeyle silinir", (await AG(t, "ogrenilen_sil"))[0]?.[1] === "o2" && !(await pencereYazisi(t)).includes("Duruşma salı"));
    await bitir(g, t);
  }
};

G.yerlesim = async g => {
  for (const [en, boy] of BOYLAR) {
    const ad = en + "x" + boy, v = await tahtaDosyasi(), dosya = v.dosyalar[0];
    // the document has no place yet and notes fill the upper rows
    dosya.yerler = {}; dosya.notlar = Array.from({ length: 8 }, (_, i) => ({ id: "n" + i, tur: "olay", x: 40 + (i % 4) * 220, y: 60 + Math.floor(i / 4) * 130, metin: "Not " + i + " uzunca bir yazı, iki üç satır tutsun diye yazıldı." }));
    const t = await sohbetAc(g + en, { en, boy, veri: v });
    bak(g, ad + " yerleşen belge ve kart notlara binmez", await t.js('(()=>{const l=[...document.querySelectorAll("#ogeler > .oge")];const k=e=>[e.offsetLeft,e.offsetTop,e.offsetWidth,e.offsetHeight];return l.filter(e=>!e.matches(".not")).every(e=>l.every(f=>{if(e===f)return true;const a=k(e),b=k(f);return !(a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3])}))})()'));
    const gorunur = () => t.js('(()=>{const b=document.querySelector("#model"),r=b.getBoundingClientRect(),k=document.querySelector("#kutu .mim-kutu .govde path").getBoundingClientRect();return r.top>=k.bottom&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===b})()');
    bak(g, ad + " model düğmesi kutunun altında, tıklanır", await gorunur());
    await t.tik("#model"); bak(g, ad + " model menüsü açılır", await t.var("Sonnet 5.6, dengeli")); await t.tus("Escape");
    await t.js('window.__k.hazirlaEtiket={"Yeni Kişi":"İSİM_4"}'); await t.sor("Yeni Kişi kim?");
    bak(g, ad + " mesaj_hazirla etiketleri dosyaya girer", await t.js('dosyaBul("d1").etiketler["Yeni Kişi"]==="İSİM_4"'));
    await t.js('document.querySelector("#kutu textarea").value="Selin Arkan";document.querySelector("#kutu textarea").dispatchEvent(new Event("input",{bubbles:true}))'); await t.bekle(200);
    bak(g, ad + " yazarken model yine açıkta", await gorunur() && await metinVar(t, "yerine [İSİM_2] gider"));
    await t.resim("yerlesim-" + en);
    await bitir(g, t);
  }
};

// ---------- 12. the deck: many requests of one answer ----------
const ONIKI = () => [
  ISTEK("k1", "not", { tur: "kisi", metin: "{İsim|Selin Arkan} tanık, depo sorumlusu." }), ISTEK("k2", "not", { tur: "olay", metin: "İşe giriş tarihi." }),
  ISTEK("k3", "not", { tur: "delil", metin: "Kamera görüntüleri." }), ISTEK("k4", "not", { tur: "soru", metin: "İzin defteri istendi mi?" }),
  ISTEK("k5", "not_degistir", { not: "n1", metin: "Yeni birinci not" }), ISTEK("k6", "not_degistir", { not: "yok", metin: "Olmayan not" }),
  ISTEK("k7", "bagla", { a: "n1", b: "n2" }), ISTEK("k8", "sure", { ad: "Rapora itiraz", tarih: "2027-01-05", saat: "", belge: "b1", satir: 2 }),
  ISTEK("k9", "hatirlat", { zaman: "2026-12-28T10:00", metin: "Aranacak" }), DEGISTIR("k10"),
  DEGISTIR("k11", { satir: 6, eski: "Sonuç", yeni: "Karar", eskiSatir: "Sonuç bölümü.", yeniSatir: "Karar bölümü." }),
  ISTEK("k12", "birlestir", { a: "{İsim|Akif Demirsoy}", b: "{İsim|Selin Arkan}", etiketA: "İSİM_1", etiketB: "İSİM_2" })];
const DURUMU = 'JSON.stringify([dosyaBul("d1").notlar.map(n=>[n.id,n.metin]),dosyaBul("d1").ipler,VERI.sureler,VERI.hatirlatmalar,belgeBul("b1").metin])';
const sira = t => t.js('document.querySelector(".deste-sira")?.textContent||""');
const dugmeYeri = t => t.js('Math.round(document.querySelector(".deste-karar > .sira-dugme").getBoundingClientRect().top-document.querySelector(".deste").getBoundingClientRect().top)');
const odakta = t => t.js('document.activeElement?.closest(".deste-karar")?document.activeElement.textContent:""');
const gorunce = t => t.js('document.querySelector(".deste")?.scrollIntoView({block:"nearest"})');
// two quick presses at the same place, as a double click sends them
async function ciftTik(t, s) {
  const [x, y] = await t.js(`(()=>{const e=document.querySelector(${JSON.stringify(s)});e.scrollIntoView({block:"nearest"});const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`);
  for (const clickCount of [1, 2]) for (const type of ["mousePressed", "mouseReleased"]) await t.c("Input.dispatchMouseEvent", { type, x, y, button: "left", clickCount });
  await t.bekle(400);
}

G.deste = async g => {
  for (const [en, boy] of BOYLAR) {
    const ad = en + "x" + boy, t = await sohbetAc(g + en, { en, boy, veri: await tahtaDosyasi() }), d = 'dosyaBul("d1")';
    const onceki = await t.js(DURUMU);
    await askIle(t, "Dosyayı incele", ...ONIKI());
    bak(g, ad + " on iki istek tek destede", await t.js('document.querySelectorAll(".deste").length===1&&document.querySelectorAll("#liste .istek-kart").length===1&&document.querySelectorAll(".deste-kart").length===12') && await metinVar(t, "12 istek onayınızı bekliyor", "11 isteği onayla", "Hepsinden vazgeç", "1 istek sizden seçim bekliyor") && (await sira(t)) === "1 / 12");
    bak(g, ad + " okların adı ve sıra duyurusu", await t.js('document.querySelector("[data-yon=\'-1\']").ariaLabel==="Önceki istek"&&document.querySelector("[data-yon=\'1\']").ariaLabel==="Sonraki istek"&&document.querySelector(".deste-sira").ariaLive==="polite"&&document.querySelector("[data-yon=\'-1\']").disabled'));
    bak(g, ad + " görünmeyen kartlar Tab ile gezilmez", await t.js('[...document.querySelectorAll(".deste :is(button,input,textarea)")].filter(e=>getComputedStyle(e).visibility!=="hidden").every(e=>!e.closest(".deste-kart:not(.onde),.deste-izin>div:not(.onde)"))&&[...document.querySelectorAll(".deste-kart:not(.onde),.deste-izin>div:not(.onde)")].every(e=>{e.style.transition="none";return getComputedStyle(e).visibility==="hidden"})'));
    await sigiyor(g, t, ad + " deste");
    await gorunce(t); await t.bekle(400); await t.resim("deste-" + en);
    // the buttons stay at one height on every card, the keyboard walks through them
    const yerler = [await dugmeYeri(t)];
    await t.js('document.querySelector(".deste").focus({preventScroll:true})');
    for (let i = 1; i < 12; i++) { await t.tus("ArrowRight", 0, 39); await t.bekle(60); yerler.push(await dugmeYeri(t)); }
    bak(g, ad + " sağ tuşla on ikinci karta, düğmeler yerinde", (await sira(t)) === "12 / 12" && new Set(yerler).size === 1, yerler);
    bak(g, ad + " kişi kartında kutucuk yok", await t.js('!document.querySelector(".deste-izin>.onde .hep-yap")'));
    for (let i = 0; i < 5; i++) await t.tus("ArrowLeft", 0, 37);
    bak(g, ad + " sol tuş", (await sira(t)) === "7 / 12");
    bak(g, ad + " izin yazısı ne açtığını söyler", await metinVar(t, "Tahta düzenlemeyi hep yap", "Not değiştirme, silme, bağlama ve taşımayı kapsar."));
    await t.js('sohbetiCiz(dosyaBul("d1"))'); await t.bekle(200);
    bak(g, ad + " yeniden çizimde kart korunur", (await sira(t)) === "7 / 12");
    for (let i = 0; i < 6; i++) await t.tik("[data-yon='-1']");
    // one by one
    const kaydirma = await t.js('document.querySelector("#mesajlar").scrollTop'), y0 = await dugmeYeri(t);
    await t.tik('[data-istek="k1"][data-is=istekOnay]'); await t.bekle(500);
    bak(g, ad + " onay: sıradaki gelir, odak aynı düğmede, bildirim yok", await metinVar(t, "11 istek onayınızı bekliyor", "1 istek yapıldı.") && await t.js(`${d}.notlar.length===3&&document.querySelector("#haber").hidden`) && (await odakta(t)) === "Ekle" && await t.js('document.querySelector(".deste-kart.onde").innerText.includes("İşe giriş")'), await odakta(t));
    bak(g, ad + " sohbet zıplamaz, düğme yerinde", Math.abs((await t.js('document.querySelector("#mesajlar").scrollTop')) - kaydirma) < 5 && (await dugmeYeri(t)) === y0, [kaydirma, y0, await dugmeYeri(t)]);
    await t.tik('[data-istek="k2"][data-is=istekRet]'); await t.bekle(400);
    bak(g, ad + " vazgeç: sayılır, odak Vazgeç'te", await metinVar(t, "10 istek onayınızı bekliyor", "1 istek yapıldı, 1 istekten vazgeçildi.") && (await sonIstek(t)) === "k2,ret" && (await odakta(t)) === "Vazgeç");
    await ciftTik(t, '[data-istek="k3"][data-is=istekOnay]');
    bak(g, ad + " çift tıklama tek iş yapar", await t.js(`${d}.notlar.length===4`) && await metinVar(t, "9 istek onayınızı bekliyor") && (await AG(t, "istek_sonucu")).length === 3);
    // all at once: a missing note and a line that no longer fits are told, the others go on
    await t.js(UYGULANDI("k10", YENI_METIN, 10) + ';window.__k.sonuc.k11={tamam:false,hata:"uymuyor"};window.__k.ekler.length=0');
    await t.tik("[data-is=desteOnay]"); await t.bekle(900);
    bak(g, ad + " toplu onay: tek bildirim", (await t.metin("#haber span")) === "6 istek yapıldı." && (await t.metin("#haber button")) === "Geri al", await t.metin("#haber span"));
    bak(g, ad + " toplu onay: kişi birleştirme bekler", await metinVar(t, "1 istek onayınızı bekliyor", "8 istek yapıldı, 1 istekten vazgeçildi, 2 istek yapılamadı.", "Aynı kişi mi?") && await t.js('!document.querySelector(".deste-sira")&&!document.querySelector(".deste-alt")'));
    bak(g, ad + " istek sırasıyla yapıldı", await t.js('window.__k.ag.filter(x=>x[0]==="istek_sonucu").slice(3).map(x=>x[1]+x[2]).join()==="k4onay,k5onay,k6ret,k7onay,k8onay,k9onay,k10onay,k11onay,k11ret"'), await AG(t, "istek_sonucu"));
    await t.tik("=Göster"); await t.bekle(300);
    bak(g, ad + " liste: nedenler ve satır başına Geri al", await metinVar(t, "Öğe artık tahtada yok.", "Bu satır artık aynı değil", "Gizle", "Belge: tanık yerine eski tanık") && await t.js('document.querySelectorAll(".deste-son li").length===11&&document.querySelectorAll(".deste-son li [data-is=istekGeri]").length===8&&document.querySelectorAll(".deste-son li.yok").length===1'));
    await t.js('document.querySelector(".deste-son").scrollIntoView({block:"end"})'); await t.resim("deste-bitti-" + en);
    await t.js(`window.__k.geriSonuc={tamam:true,metin:${JSON.stringify(BELGE_METNI)},etiketler:{},degisen:{},bakilacak:[]}`);
    await t.tik("[data-is=desteGeri]"); await t.bekle(1500);
    bak(g, ad + " Hepsini geri al: tahta ve belge ilk haline döner", (await t.js(DURUMU)) === onceki && (await t.metin("#haber span")) === "Yapılanlar geri alındı.", [await t.js(DURUMU), await t.metin("#haber span")]);
    bak(g, ad + " geri alınanlar ayrı sayılır", await metinVar(t, "8 istek geri alındı, 1 istekten vazgeçildi, 2 istek yapılamadı.") && !(await t.var("Hepsini geri al")));
    // the record opens again as it is
    const kayit = await t.yazilan();
    await bitir(g, t);
    const u = await sohbetAc(g + "yeni" + en, { en, boy, veri: kayit });
    bak(g, ad + " yeniden açınca kayıt doğru gelir", await metinVar(u, "1 istek onayınızı bekliyor", "8 istek geri alındı, 1 istekten vazgeçildi, 2 istek yapılamadı.", "Aynı kişi mi?"));
    await u.tik('[data-istek="k12"][data-is=istekRet]'); await u.bekle(300);
    bak(g, ad + " son karardan sonra deste kalkar", await u.js('!document.querySelector(".deste")') && await metinVar(u, "8 istek geri alındı, 2 istekten vazgeçildi"));
    await bitir(g, u);
  }
};

G.destehep = async g => {
  for (const [en, boy] of BOYLAR) {
    const ad = en + "x" + boy, t = await sohbetAc(g + en, { en, boy, veri: await tahtaDosyasi() }), d = 'dosyaBul("d1")';
    const NOT = (id, metin) => ISTEK(id, "not", { tur: "olay", metin });
    await askIle(t, "Bir", NOT("h1", "Eski cevabın notu"), ISTEK("h2", "bagla", { a: "n1", b: "n2" }));
    await askIle(t, "İki", NOT("h3", "Yeni not"), NOT("h4", "Bir not daha"));
    await t.js('[...document.querySelectorAll(".deste")].at(-1).querySelector(".deste-izin>.onde .hep-yap").click()');
    await t.tik('[data-istek="h3"][data-is=istekOnay]'); await t.bekle(600);
    bak(g, ad + " hep yap önceki cevaptaki bekleyeni de yapar", await t.js(`${d}.notlar.length===5&&${d}.ipler.length===0&&VERI.ayarlar.izinler.not==="oto"`) && (await t.metin("#haber span")) === "Not eklemeyi hep yapacak. Bekleyen 2 istek de yapıldı.", await t.metin("#haber span"));
    bak(g, ad + " bağlama kartı kalır", await metinVar(t, "1 istek onayınızı bekliyor", "İki öğeyi bağlamak istiyor"));
    // allowed already: several jobs, one notice
    await askIle(t, "Üç", NOT("h5", "Beş"), NOT("h6", "Altı"));
    bak(g, ad + " izinliyse tek bildirim", await t.js(`${d}.notlar.length===7`) && await metinVar(t, "2 istek yapıldı."));
    // only the cards of the deck that are not for Python are refused or approved together; refusing takes all
    await askIle(t, "Dört", ISTEK("h7", "bagi_kaldir", { a: "n1", b: "n2" }), ISTEK("h8", "not_sil", { not: "n1" }), ISTEK("h9", "ara", { sorgu: "faiz", etiketli: false, adsiz: "faiz" }));
    await t.js('window.__k.ag.length=0');
    await t.tik("[data-is=desteRet]"); await t.bekle(500);
    bak(g, ad + " Hepsinden vazgeç destedeki her şeyi reddeder", (await AG(t, "istek_sonucu")).map(x => x[1] + x[2]).join() === "h7ret,h8ret,h9ret" && await metinVar(t, "3 istekten vazgeçildi."));
    // an archived file cannot be changed, an old record opens
    await t.js(`${d}.arsiv=true;${d}.sohbetler[0].mesajlar.push({kim:"yz",gercek:true,id:"eski",hal:"bitti",metin:["Eski"],istekler:[{id:"e1",is:"not",tur:"olay",metin:"a",durum:"yapildi",kayit:"z"},{id:"e2",is:"not",tur:"olay",metin:"b",durum:"bekliyor"}]});ekranCiz()`); await t.bekle(500);
    bak(g, ad + " arşivde deste yok, iş yapılamaz", await t.js('!document.querySelector(".deste")&&!document.querySelector("#liste [data-is=istekOnay]")') && await metinVar(t, "Dosya arşivde, yapılamaz."));
    await t.js(`${d}.arsiv=false;ekranCiz()`); await t.bekle(500);
    bak(g, ad + " eski kayıt açılır", await metinVar(t, "1 istek yapıldı.", "Tahtaya not eklemek istiyor"));
    await bitir(g, t);
  }
};

G.destearama = async g => {
  for (const [en, boy] of BOYLAR) {
    const ad = en + "x" + boy, t = await sohbetAc(g + en, { en, boy });
    const ARA = (id, sorgu, ek = {}) => ISTEK(id, "ara", { sorgu, etiketli: false, adsiz: sorgu, ...ek });
    const dugme = () => t.js('(()=>{const b=document.querySelector("[data-is=aramaHepsi]");return b.textContent+(b.disabled?" kapalı":"")})()');
    const isaret = id => t.tik(`input[data-istek="${id}"]`);
    const yazdir = (id, v) => t.deger(`textarea[data-taslak="${id}"]`, v);
    await askIle(t, "Araştır", ARA("s1", "bilirkişi itiraz süresi"), ARA("s2", "ödeme ispat yükü"), ARA("s3", "{İsim|Selin Arkan} emsal karar", { etiketli: true, adsiz: "emsal karar" }));
    bak(g, ad + " yalnız aramalar: destesiz tek kart", await t.js('!document.querySelector(".deste")&&document.querySelectorAll("#liste .istek-kart").length===1&&document.querySelectorAll(".arama-liste li").length===3') && await metinVar(t, "İnternette 3 şey aramak istiyor", "İnternette aramayı hep yap", "Ad internete gider"));
    bak(g, ad + " adlı satır seçilmeden kapalı", (await dugme()) === "Üçünü de ara kapalı", await dugme());
    await sigiyor(g, t, ad + " arama kartı");
    await t.js('document.querySelector("#mesajlar").scrollTop=1e6'); await t.resim("deste-arama-" + en);
    await t.tik('[data-istek="s3"][data-tur=adsiz]');
    bak(g, ad + " seçince açılır, odak seçimde", (await dugme()) === "Üçünü de ara" && await t.js('document.activeElement?.dataset.tur==="adsiz"&&document.activeElement.ariaPressed==="true"'));
    await isaret("s2"); bak(g, ad + " işaret kalkınca İkisini ara", (await dugme()) === "İkisini ara" && await t.js('document.querySelector(".arama-liste li.cikti")!==null'));
    await isaret("s1"); await isaret("s3"); bak(g, ad + " hiç işaret yoksa kapalı", (await dugme()) === "Ara kapalı");
    await isaret("s1"); await isaret("s3");
    await yazdir("s1", "itiraz süresi 2026"); await t.js('sohbetiCiz(dosyaBul("d1"))'); await t.bekle(200);
    bak(g, ad + " yazılan söz yeniden çizimde durur", await t.js('document.querySelector("textarea[data-taslak=s1]").value==="itiraz süresi 2026"'));
    await t.js('document.querySelector("textarea[data-taslak=s1]").focus()'); await t.tus("ArrowRight", 0, 39);
    await t.js('window.__k.sonuc.s1={tamam:false,hata:"cok_arama",kalan:1}'); await t.tik("[data-is=aramaHepsi]"); await t.bekle(500);
    bak(g, ad + " sınır aşılırsa kalan söylenir, kart bekler", await metinVar(t, "Bu mesajdan sonra en çok 1 arama daha yapılabilir.") && await t.js('!SUREC.d1&&dosyaBul("d1").sohbetler[0].mesajlar.at(-1).istekler.every(x=>x.durum==="bekliyor")'));
    await t.js('window.__k.sonuc.s1={tamam:false,hata:"tarama",istek:"s3"}'); await t.tik("[data-is=aramaHepsi]"); await t.bekle(500);
    bak(g, ad + " hata kendi satırında", await t.js('document.querySelector("input[data-istek=s3]").closest("li").innerText.includes("Arama başlatılamadı")&&document.querySelectorAll(".arama-liste .istek-hata").length===1') && (await dugme()) === "İkisini ara");
    await t.js('delete window.__k.sonuc.s1;window.__k.ekler.length=0;window.__k.ag.length=0'); await t.tik("[data-is=aramaHepsi]"); await t.bekle(500);
    const ek = await t.js("window.__k.ekler[0]");
    bak(g, ad + " tek çağrı, sözleşmedeki ek", (await AG(t, "istek_sonucu")).length === 1 && (await sonIstek(t)) === "s1,onay" && ek.metin === "itiraz süresi 2026" && !("sorgu" in ek) && !!ek.mesajId && JSON.stringify(ek.digerleri) === '[{"id":"s3","sorgu":"adsiz"}]' && JSON.stringify(ek.vazgecilen) === '["s2"]', ek);
    bak(g, ad + " aranan yapıldı, ötekisi vazgeçildi", await t.js('dosyaBul("d1").sohbetler[0].mesajlar.at(-2).istekler.map(x=>x.durum).join()==="yapildi,reddedildi,yapildi"') && await metinVar(t, "İnternette arandı: itiraz süresi 2026", "İnternette arandı, adlar çıkarıldı", "Aramadan vazgeçtiniz."));
    // while that answer is written, a new search and a picture wait
    await t.js(`dosyaBul("d1").sohbetler[0].mesajlar.at(-2).istekler.push({id:"s9",is:"ara",sorgu:"harç",etiketli:false,adsiz:"harç",durum:"bekliyor"});sohbetiCiz(dosyaBul("d1"))`); await t.bekle(300);
    bak(g, ad + " başka cevap hazırlanırken arama kapalı ve nedeni yazar", await t.js('document.querySelector("[data-istek=s9][data-is=istekAra]").disabled') && await metinVar(t, "Başka bir cevap hazırlanıyor. Bitince açılır."));
    await DEVAM(t, "window.__k.ekler[0].mesajId", "s3", BITTI_DEVAM("Buldum."), 900);
    bak(g, ad + " cevap bitince açılır", await t.js('!document.querySelector("[data-istek=s9][data-is=istekAra]").disabled') && !(await t.var("Bitince açılır.")));
    await t.tik('[data-istek="s9"][data-is=istekRet]'); await t.bekle(300);
    // in a deck: the searches are one card; a typed name asks on its own row and the typed text is what goes
    await askIle(t, "Karışık", ISTEK("m1", "not", { tur: "olay", metin: "Bir" }), ARA("m2", "faiz"), ISTEK("m3", "not", { tur: "olay", metin: "İki" }), ARA("m4", "harç"));
    bak(g, ad + " aramalar destede tek kart", await metinVar(t, "3 istek onayınızı bekliyor", "2 isteği onayla") && await t.js('document.querySelectorAll(".deste-kart").length===3'));
    await t.tik("[data-yon='1']");
    bak(g, ad + " arama kartı önde", await metinVar(t, "İnternette 2 şey aramak istiyor") && await t.js('document.querySelector("[data-is=aramaHepsi]").textContent==="İkisini ara"'));
    await yazdir("m4", "Ali Veli harç");
    await t.js('document.querySelector("textarea[data-taslak=m4]").focus()'); await t.tus("ArrowLeft", 0, 37);
    bak(g, ad + " yazı alanında oklar karta dokunmaz", (await sira(t)) === "2 / 3");
    await t.js('window.__k.sonuc.m2={tamam:false,hata:"secim",istek:"m4"}'); await t.tik("[data-is=aramaHepsi]"); await t.bekle(500);
    bak(g, ad + " adlı satıra seçim gelir, deste aynı kartta", (await sira(t)) === "2 / 3" && (await dugme()) === "İkisini ara kapalı" && await metinVar(t, "Sorguda ad var."), [await sira(t), await dugme()]);
    await t.tik('[data-istek="m4"][data-tur=gercek]');
    await t.js('delete window.__k.sonuc.m2;window.__k.ekler.length=0;document.querySelector(".deste-izin>.onde .hep-yap").click()');
    await ciftTik(t, "[data-is=aramaHepsi]");
    bak(g, ad + " düzeltilen söz gider, çift tıklama tek çağrı", await t.js('window.__k.ekler.length===1&&window.__k.ekler[0].digerleri[0].metin==="Ali Veli harç"&&window.__k.ekler[0].digerleri[0].sorgu==="gercek"&&window.__k.ekler[0].vazgecilen.length===0&&VERI.ayarlar.izinler.web==="oto"'), await t.js("window.__k.ekler"));
    bak(g, ad + " arama sürerken not kartları kalır", await metinVar(t, "2 istek onayınızı bekliyor", "İnternette arandı: faiz"));
    await tasmaYok(g, t, ad);
    await bitir(g, t);
  }
};

// ---------- 13. notes on the board: their place, their strings, arranging and writing them ----------
// notes that are closer to another thing of the board than the room given
const BINEN = ara => `(()=>{const l=[...document.querySelectorAll("#ogeler > .oge")].map(e=>[e.offsetLeft,e.offsetTop,e.offsetWidth,e.offsetHeight,e.matches(".not")]);let n=0;l.forEach((a,i)=>l.slice(i+1).forEach(b=>{if((a[4]||b[4])&&a[0]<b[0]+b[2]+${ara}&&b[0]<a[0]+a[2]+${ara}&&a[1]<b[1]+b[3]+${ara}&&b[1]<a[1]+a[3]+${ara})n++}));return n})()`;
const ARALIK = (a, b) => `(()=>{const [a,b]=[${JSON.stringify(a)},${JSON.stringify(b)}].map(i=>document.querySelector('[data-oge="'+i+'"]'));return Math.max(a.offsetLeft-b.offsetLeft-b.offsetWidth,b.offsetLeft-a.offsetLeft-a.offsetWidth,a.offsetTop-b.offsetTop-b.offsetHeight,b.offsetTop-a.offsetTop-a.offsetHeight)})()`;
const NOTLAR = (on, ek = {}) => Array.from({ length: 5 }, (_, i) => ISTEK(on + i, "not", { tur: "olay", metin: "Not " + i + " için iki üç satır tutacak kadar uzun bir yazı.", ...ek }));
G.tahtanot = async g => {
  for (const [en, boy] of BOYLAR) {
    const ad = en + "x" + boy, t = await sohbetAc(g + en, { en, boy, veri: await tahtaDosyasi() }), d = 'dosyaBul("d1")';
    const sayi = () => t.js(`${d}.notlar.length`), ip = () => t.js(`${d}.ipler.map(i=>i.join(">")).join()`);
    const kimlik = i => t.js(`${d}.sohbetler.flatMap(s=>s.mesajlar).flatMap(m=>m.istekler||[]).find(x=>x.id==="${i}").geri.id`);
    const onay = async i => { await t.tik(`[data-istek="${i}"][data-is=istekOnay]`); await t.bekle(500); };
    const tahta = async () => { await t.git("#dosya?id=d1"); await t.bekle(500); };
    // five notes while a document is open, five more while the file is not on the screen
    await askIle(t, "Beş not", ...NOTLAR("p"));
    await t.git("#dosya?id=d1&belge=b1"); await t.bekle(300); await t.tik("[data-is=desteOnay]"); await t.bekle(600);
    await t.js('VERI.ayarlar.izinler={not:"oto"};kaydet()'); await tahta(); await t.sor("Beş daha"); await t.git("#giris");
    await t.bitti("Tamam.", { istekler: NOTLAR("q") }); await tahta();
    bak(g, ad + " toplu ve kendiliğinden eklenen notlar binmez", (await sayi()) === 12 && (await t.js(BINEN(15))) === 0 && await t.js('document.querySelector("#notDuzen").hidden'), [await sayi(), await t.js(BINEN(15))]);
    await t.resim("notlar-" + en);
    await t.js(`VERI.ayarlar.izinler={};${d}.notlar.splice(2);degisti()`); await t.bekle(300);
    // tied to a document
    await askIle(t, "Belgeye", ISTEK("b1i", "not", { tur: "delil", metin: "Raporun eki eksik.", bag: ["b1"] }));
    bak(g, ad + " kartta bağlanacak satırı", await t.var("Bağlanacak: Tutanak"));
    await onay("b1i"); const n1 = await kimlik("b1i");
    bak(g, ad + " not belgenin yanında ve bağlı, binmiyor", (await ip()) === n1 + ">b:b1" && (await t.js(ARALIK(n1, "b:b1"))) <= 60 && (await t.js(BINEN(15))) === 0 && await t.js('document.querySelectorAll("#ipler path").length===1'), [await ip(), await t.js(ARALIK(n1, "b:b1"))]);
    await t.tik("#haber button"); await t.bekle(400);
    bak(g, ad + " geri alınca ip de gider", (await ip()) === "" && (await sayi()) === 2);
    // i: in both orders, and a refused one
    for (const [ilk, son, on] of [["1", "2", "c"], ["2", "1", "e"]]) {
      await askIle(t, "İkili " + on, ISTEK(on + "1", "not", { tur: "olay", metin: "Birinci " + on, bag: ["i:" + on + "2"] }), ISTEK(on + "2", "not", { tur: "soru", metin: "İkinci " + on }));
      bak(g, ad + " " + on + " kartta öbür notun metni", await t.var("Bağlanacak: İkinci " + on));
      await t.js(`document.querySelector('[data-yon="${ilk === "1" ? -1 : 1}"]').click()`); await t.bekle(300);
      await onay(on + ilk);
      bak(g, ad + " " + on + " tek not varken ip yok", !(await ip()).includes(await kimlik(on + ilk)));
      await onay(on + son); const a = await kimlik(on + "1"), b = await kimlik(on + "2");
      bak(g, ad + " " + on + " ikisi eklenince tek ip, yan yana", (await ip()).split(",").filter(i => i.includes(a) && i.includes(b)).length === 1 && (await t.js(ARALIK(a, b))) <= 60 && (await t.js(BINEN(15))) === 0, [await ip(), await t.js(ARALIK(a, b))]);
    }
    const once = await ip();
    await askIle(t, "Vazgeçilen", ISTEK("f1", "not", { tur: "olay", metin: "Bağlı", bag: "i:f2" }), ISTEK("f2", "not", { tur: "olay", metin: "Vazgeçilen" }));
    await t.js('document.querySelector("[data-yon=\'1\']").click()'); await t.bekle(300);
    await t.tik('[data-istek="f2"][data-is=istekRet]'); await t.bekle(400);
    bak(g, ad + " vazgeçilince satır yok", !(await t.var("Bağlanacak:")));
    await onay("f1"); bak(g, ad + " vazgeçilene ip kurulmaz", (await ip()) === once);
    // arranging
    await t.js(`${d}.notlar=[1,2,3].map(i=>({id:"z"+i,tur:"olay",x:60+i*20,y:90+i*10,metin:"Üst üste "+i}));${d}.ipler=[];degisti()`); await t.bekle(400);
    const yerler = () => t.js(`JSON.stringify([${d}.notlar.map(n=>[n.x,n.y]),${d}.yerler])`), ilkYer = await yerler();
    bak(g, ad + " binen not varken düğme görünür, çubuk taşmaz", await t.js('!document.querySelector("#notDuzen").hidden&&document.querySelector(".tahta-arac").getBoundingClientRect().right<=document.querySelector("#sohbet").getBoundingClientRect().left'));
    await t.resim("binen-" + en);
    await t.tik("#notDuzen"); await t.bekle(400);
    bak(g, ad + " Notları düzenle: binmez, ilki ve öteki öğeler yerinde", (await t.js(BINEN(15))) === 0 && await t.js(`${d}.notlar[0].x===80&&${d}.notlar[0].y===100&&${d}.yerler.b1.join()==="520,90"&&document.querySelector("#notDuzen").hidden`), await yerler());
    await t.resim("duzenli-" + en);
    await t.tik("#haber button"); await t.bekle(400);
    bak(g, ad + " düzenleme geri alınır", (await yerler()) === ilkYer);
    // writing a note
    await t.js(`${d}.notlar=[{id:"w1",tur:"olay",x:60,y:120,metin:"Eski yazı",ai:true}];degisti()`); await t.bekle(400); await t.tik("[data-is=sigdir]");
    const ac = async () => { await t.tik('[data-oge="w1"]'); await t.tik("[data-is=notDuzenle]"); };
    const acikMi = () => t.js('!!document.querySelector(".not.yaziliyor")'), soru = () => t.js('document.querySelectorAll("dialog[open]").length');
    const metin = () => t.js(`${d}.notlar[0].metin`), ekle = async s => { await t.yaz(s); await t.bekle(100); };
    await ac(); await t.tik('[data-oge="w1"] select'); await t.tus("Escape"); await t.tik('[data-oge="w1"] textarea');
    bak(g, ad + " notun içinde tıklayınca açık kalır", await acikMi() && (await soru()) === 0);
    await t.tik("#sohbetAd");
    bak(g, ad + " değişmeden dışarı tık sessizce kapatır, işaret durur", !(await acikMi()) && (await soru()) === 0 && await t.js(`${d}.notlar[0].ai===true`));
    await ac(); await ekle(" bir"); await t.tik("#sohbetAd");
    bak(g, ad + " değişince sorar", (await soru()) === 1 && await metinVar(t, "Değişiklikler kaydedilsin mi?", "Düzenlemeye dön", "Kaydetme"));
    await t.tik("=Düzenlemeye dön"); await t.bekle(200);
    bak(g, ad + " düzenlemeye dön: yazılan durur, odak yazıda", await acikMi() && (await soru()) === 0 && await t.js('document.activeElement.value==="Eski yazı bir"'));
    await t.tus("Escape"); await t.bekle(200);
    bak(g, ad + " Esc de sorar", (await soru()) === 1 && await acikMi());
    await t.tus("Escape"); await t.bekle(300);
    bak(g, ad + " soruda Esc düzenlemeye döner", (await soru()) === 0 && await acikMi() && await t.js('document.activeElement.value==="Eski yazı bir"'));
    await t.tik('.ust [data-git=takvim]'); await t.bekle(200);
    bak(g, ad + " başka sekme önce sorar", (await soru()) === 1 && (await t.js("location.hash")).startsWith("#dosya"));
    await t.tik("dialog[open] .dugme:nth-child(2)"); await t.bekle(200);
    bak(g, ad + " Kaydetme: eski kalır", !(await acikMi()) && (await metin()) === "Eski yazı" && await t.js(`${d}.notlar[0].ai===true`));
    await ac(); await ekle(" iki"); await t.tik("#sohbetAd"); await t.tik("dialog[open] .dugme.ana"); await t.bekle(200);
    bak(g, ad + " Kaydet: yeni yazı", !(await acikMi()) && (await soru()) === 0 && (await metin()) === "Eski yazı iki" && await t.js(`!${d}.notlar[0].ai`));
    await ac(); await ekle(" üç"); await t.tus("Enter", 8); await ekle("alt"); await t.tus("Enter"); await t.bekle(200);
    bak(g, ad + " Enter sormadan kaydeder, Shift+Enter satır açar", !(await acikMi()) && (await soru()) === 0 && (await metin()) === "Eski yazı iki üç\nalt", await metin());
    await ac(); await ekle(" dört"); await t.js('location.hash="#giris"'); await t.bekle(400);
    bak(g, ad + " tıklamadan ekran değişirse kaydedilir", (await metin()).endsWith("dört"));
    await tahta();
    await t.tik("[data-is=not]"); await t.bekle(200); await t.tik("#sohbetAd"); await t.bekle(200);
    bak(g, ad + " boş yeni not sorulmadan silinir", (await sayi()) === 1 && (await soru()) === 0 && !(await acikMi()));
    await t.tik("[data-is=not]"); await t.bekle(200); await ekle("Uzun not ".repeat(40)); await t.tus("Enter"); await t.bekle(900);
    bak(g, ad + " uzun yeni not da binmez", (await sayi()) === 2 && (await t.js(BINEN(0))) === 0);
    await bitir(g, t);
  }
};

// ---------- the law library with the real bridge ----------
const KANUN = ["4857 İş Kanunu", ...Array.from({ length: 30 }, (_, i) => `Genel hüküm ${i + 1}.`), "Madde 17 - Süreli fesih", "Bildirim süreleri şöyledir.", "Geçici Madde 2 - Geçiş", "Geçiş hükmü.", ...Array.from({ length: 30 }, (_, i) => `Son hüküm ${i + 1}.`)];
const kanunKaydi = metin => ({ id: "is", ad: "4857 İş Kanunu", alan: "İş hukuku", tarih: "2026-12-20", metin });
G.kutuphanegercek = async g => {
  // a record from before holds the text: it moves to its own file
  let v = await tamVeri(); v.kutuphane = [kanunKaydi(KANUN)];
  let t = await bas(g, { oku: TAMAM(v) });
  await t.bekleKi("window.__k.yaz.length>0&&!yaziliyor");
  const sira = (await t.js("window.__k.ag")).map(x => x[0]).filter(x => x === "kutuphane_yaz" || x === "yaz");
  bak(g, "eski metin önce yeni yere, sonra kayıt metinsiz", sira.join() === "kutuphane_yaz,yaz" && (await t.yazilan()).kutuphane[0].metin.length === 0 && await t.js(`window.__k.kanunlar.is.length===${KANUN.length}&&VERI.kutuphane[0].metin.length===${KANUN.length}`), sira);
  await bitir(g, t);

  v = await tamVeri(); v.kutuphane = [kanunKaydi(KANUN)];
  t = await bas(g + "hata", { oku: TAMAM(v), kanunHata: true });
  await t.bekleKi("window.__k.yaz.length>0");
  bak(g, "yazılamayan metin kayıtta kalır", (await t.yazilan()).kutuphane[0].metin.length === KANUN.length);
  await bitir(g, t);

  // adding, the warning, a file from Python, removing and taking back
  t = await bas(g + "ekle", { oku: TAMAM(await tamVeri()) });
  await t.git("#kutuphane"); await t.tik("=Metin ekle");
  bak(g, "metnin yapay zekâya gideceği yazar", await t.var("Bu metin yapay zekâya gider. Yalnız resmî kanun metnini ekleyin."));
  await t.tik("=Dosyadan al (TXT, PDF, Word)"); await t.bekle(200);
  bak(g, "dosyadan gelen metin ve ad", await t.js('(()=>{const f=document.querySelector("dialog[open] form");return f.ad.value==="Deneme Kanunu"&&f.metin.value==="Madde 1 - Amaç\\nDeneme metni."})()'));
  await t.tik("=Ekle"); await t.bekle(600);
  const id = await t.js("VERI.kutuphane[0].id");
  bak(g, "eklenen metin ayrı yazılır", await t.js(`window.__k.kanunlar[VERI.kutuphane[0].id].length===2`) && (await t.yazilan()).kutuphane[0].metin.length === 0 && await t.var("Deneme metni."));
  await t.tik("[data-kaldir]"); await t.tik("dialog[open] .dugme.sil"); await t.bekle(500);
  bak(g, "kaldırılanın dosyası silinir", (await AG(t, "kutuphane_sil")).at(-1)?.[1] === id && await t.js("!Object.keys(window.__k.kanunlar).length"));
  await t.tik("#haber button"); await t.bekle(600);
  bak(g, "geri alınca yeniden yazılır", await t.js(`window.__k.kanunlar[${JSON.stringify(id)}]?.length===2`));
  await bitir(g, t);

  // the text comes from its file; a source under an answer opens the library at that line
  v = await sohbetVerisi(); v.kutuphane = [kanunKaydi([])];
  t = await sohbetAc(g + "kaynak", { veri: v, kanunlar: { is: KANUN } });
  await t.sor("Fesih süresi nedir?");
  await t.bitti("Süre bellidir ⟦k:0⟧ ⟦k:1⟧ ⟦k:2⟧ ⟦k:3⟧", { kaynaklar: [{ kanun: "is", satir: 33 }, { kanun: "is", satir: 35 }, { kanun: "yok", satir: 1 }, { kanun: "is", satir: 999 }] });
  const dugmeler = await t.js('[...document.querySelectorAll("#liste .kaynaklar button")].map(b=>b.textContent.trim()).join("|")');
  bak(g, "kaynak düğmesi kanun ve madde yazar, karşılığı olmayan yok", dugmeler === "İş Kanunu m. 17|İş Kanunu geçici m. 2" && await t.js('document.querySelectorAll("#liste .kaynak-no").length===2'), dugmeler);
  await t.tik("#liste .kaynaklar [data-kanun-kaynak]"); await t.bekle(600);
  bak(g, "kütüphane o satırda açılır ve vurgulanır", await t.js('location.hash==="#kutuphane?kanun=is&satir=33"&&(()=>{const e=document.querySelector(".kanun-metni .kaynak-satiri"),r=e?.getBoundingClientRect();return e?.textContent==="Bildirim süreleri şöyledir."&&r.top>0&&r.bottom<innerHeight})()'));
  await t.resim("kutuphane-kaynak");
  await t.bekle(4200);
  bak(g, "vurgu kısa sürer", await t.js('!document.querySelector(".kanun-metni .kaynak-satiri")'));
  await t.js("history.back()"); await t.bekle(600);
  bak(g, "dosyaya geri dönülür", await t.js('location.hash==="#dosya?id=d1"&&!!document.querySelector("#liste [data-kanun-kaynak]")'));
  await bitir(g, t);
};

// the calendar page: seven equal columns, holidays and half days
G.takvim = async g => {
  const t = await bas(g, { oku: { durum: "tamam", veri: await tamVeri() }, en: 1530, boy: 720 });
  await t.git("#takvim"); await t.bekle(300);
  bak(g, "yedi sütun, hepsi aynı genişlikte", await t.js('(()=>{const g=[...document.querySelectorAll(".gun-hucre")].slice(0,7).map(e=>e.getBoundingClientRect());return g.length===7&&g.every(r=>Math.abs(r.width-g[0].width)<2&&Math.abs(r.top-g[0].top)<2)&&g[0].width>120})()'));
  bak(g, "dini bayram tatil, arife yarım gün", await t.js('tatilMi("2027-03-09")==="Ramazan Bayramı"&&tatilMi("2028-05-08")==="Kurban Bayramı"&&!tatilMi("2027-03-08")&&!!yarimTatilMi("2027-03-08")'));
  bak(g, "her bayramın bir gün öncesi arife", await t.js('Object.keys(YARIM_TATILLER).every(a=>!!tatilMi(gunKodu(gunEkle(gunYap(a),1)))&&!tatilMi(a))'));
  bak(g, "bayrama rastlayan hatırlatma öne alınır", await t.js('isGunune("2027-03-11")==="2027-03-08"&&isGunune("2027-05-19")==="2027-05-14"'));
  await t.js('surePenceresi({gun:"2027-05-15"})'); await t.bekle(200);
  bak(g, "süre bayram ve arifede uyarır", await t.js('(()=>{const f=document.querySelector("dialog form"),y=()=>f.gun.closest(".alan").querySelector(".yardim").textContent;const s=[];for(const d of ["2027-03-10","2027-03-08","2027-03-12"]){f.gun.value=d;f.gun.onchange();s.push(y())}return /resmî tatil/.test(s[0])&&/öğleden sonra tatil/.test(s[1])&&s[2]===""})()'));
  await bitir(g, t);
};

async function tamVeri() {
  // a small saved record built the same way the app builds it
  return { dosyalar: [{ id: "d1", ad: "Deneme dosyası", kisa: "Deneme", tur: "dava", no: "", arsiv: false, sonGiris: "2026-12-25T09:00", notlar: [], ipler: [], yerler: {}, sohbetler: [], acikSohbet: null, kaldi: null }],
    belgeler: [], sureler: [], hatirlatmalar: [], oneriler: [], kutuphane: [], sohbetPenceresi: null,
    ayarlar: { ad: "Deneme", kuruldu: true, alanlar: [], istekler: [], kelimeler: [], model: "opus", mim: "hareketli", bildirim: true, bagli: false } };
}

// ---------- search in the open document ----------
const boyali = (t, ad = "belge-ara") => t.js(`[...CSS.highlights.get(${JSON.stringify(ad)})||[]].map(r=>{const a=new Range();a.setStart(r.startContainer,r.startOffset);a.setEnd(r.endContainer,r.endOffset);return a.toString()})`);
const ara = async (t, yazi) => { await t.deger(".belge-ara input", yazi); await t.bekle(350); };
const sayac = t => t.metin(".belge-ara [role=status]");
const tusla = async (t, key, kod, mod = 0) => { await t.tus(key, mod, kod); await t.bekle(150); };
G.belgearama = async g => {
  const t = await sohbetAc(g);
  await t.git("#dosya?id=d1&belge=b1"); await t.bekle(500);
  bak(g, "belge başlığında büyüteç", await t.js('!!document.querySelector("#belgeGoster .belge-bas [data-ara=ac]")&&!document.querySelector(".belge-ara")'));
  const spanlar = await t.js('document.querySelectorAll("#belgeKagit span").length');
  await t.tik("[data-ara=ac]"); bak(g, "kutu açılır, odak yazıda", await t.js('document.activeElement?.matches(".belge-ara input")'));
  await ara(t, "akif demirsoy");
  bak(g, "sayı ve işaretler", (await sayac(t)) === "1 / 4" && (await boyali(t)).length === 4 && (await boyali(t, "belge-ara-etkin")).join() === "Akif Demirsoy", [await sayac(t), await boyali(t)]);
  await ara(t, "DAVACI AKİF");
  bak(g, "harf ayrımı yok, etiket sınırını aşar", (await sayac(t)) === "1 / 1" && (await boyali(t)).join() === "Davacı Akif", await boyali(t));
  await ara(t, "davaci akıf"); bak(g, "ı ve i aynı sayılır", (await sayac(t)) === "1 / 1", await sayac(t));
  bak(g, "belge yapısı değişmedi", (await t.js('document.querySelectorAll("#belgeKagit span").length')) === spanlar);
  await ara(t, "akif");
  await tusla(t, "Enter", 13); bak(g, "Enter sonraki", (await sayac(t)) === "2 / 4", await sayac(t));
  await tusla(t, "Enter", 13, 8); bak(g, "Shift+Enter önceki", (await sayac(t)) === "1 / 4", await sayac(t));
  await tusla(t, "Enter", 13, 8); bak(g, "baştan sona döner", (await sayac(t)) === "4 / 4", await sayac(t));
  await t.tik(".belge-ara [data-ara=ileri]"); bak(g, "sonraki düğmesi", (await sayac(t)) === "1 / 4");
  await t.tik(".belge-ara [data-ara=geri]"); bak(g, "önceki düğmesi", (await sayac(t)) === "4 / 4");
  await t.resim("arama-belge");
  await t.tik("[data-is=giden]"); await t.bekle(300);
  bak(g, "giden halinde gerçek ad bulunmaz, arama durur", (await sayac(t)) === "Bulunamadı" && await t.js('document.querySelector(".belge-ara input").value==="akif"'), await sayac(t));
  await ara(t, "isim_1"); bak(g, "giden halinde etiket bulunur", (await boyali(t)).length >= 3 && (await boyali(t))[0] === "İSİM_1", await boyali(t));
  await t.tik("[data-is=gercek]"); await t.bekle(300);
  bak(g, "gerçek halinde etiket bulunmaz", (await sayac(t)) === "Bulunamadı" && (await boyali(t)).length === 0);
  await t.tik(".belge-ara input"); await tusla(t, "k", 75, 2);
  bak(g, "Ctrl K genel arama açar", await t.js('!!document.querySelector("dialog[open]")'));
  await tusla(t, "Escape", 27); bak(g, "Esc önce pencereyi kapatır", await t.js('!document.querySelector("dialog[open]")&&!!document.querySelector(".belge-ara")'));
  await t.tik(".belge-ara input"); await tusla(t, "Escape", 27);
  bak(g, "Esc kapatır, işaret kalmaz", await t.js('!document.querySelector(".belge-ara")&&!CSS.highlights.has("belge-ara")'));
  await t.tik("#kutu textarea"); await tusla(t, "f", 70, 2);
  bak(g, "Ctrl F açar", await t.js('document.activeElement?.matches(".belge-ara input")'));
  await t.tik(".belge-ara [data-ara=kapat]"); bak(g, "kapat düğmesi", await t.js('!document.querySelector(".belge-ara")'));
  // 400 pages
  await t.js('(()=>{const b=belgeBul("b1");b.metin=Array.from({length:12000},(_,i)=>i%3?"Kiracı aylık bedeli her ayın beşinci gününe kadar banka hesabına eksiksiz yatırır, gecikirse faiz işler.":"Davacı {İsim|Akif Demirsoy} ile tanık {İsim|Selin Arkan} duruşmada dinlendi, madde "+i+".");b.sayfalar=b.metin.map((_,i)=>1+Math.floor(i/30));dosyaEkrani("d1").kayitDegisti()})()'); await t.bekle(600);
  await t.tik("[data-ara=ac]");
  const olc = yazi => t.js(`(async()=>{ARAMA.yazi=${JSON.stringify(yazi)};ARAMA.sira=0;const a=performance.now();aramaYap(true);await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return {ms:Math.round(performance.now()-a),n:ARAMA.yerler.length}})()`);
  const uzun = [await olc("akif demirsoy"), await olc("a"), await olc("yokyok")];
  console.log("400 sayfa, arama süresi (ms, bulunan):", JSON.stringify(uzun));
  bak(g, "400 sayfada arama hızlı", uzun[0].n === 4000 && uzun[0].ms < 600 && uzun[1].ms < 1500, uzun);
  await olc("madde 11997."); await t.bekle(400);
  bak(g, "uzaktaki eşleşme görünür alana gelir", await t.js('(()=>{const r=ARAMA.yerler[0],a=new Range();a.setStart(r.startContainer,r.startOffset);a.setEnd(r.endContainer,r.endOffset);const k=a.getBoundingClientRect(),y=document.querySelector("#belgeGoster").getBoundingClientRect();return k.height>0&&k.top>y.top&&k.bottom<y.bottom})()'));
  await t.resim("arama-uzun");
  // the check screen
  await t.js(`belgeBul("b1").metin=${JSON.stringify(BELGE_METNI)}`);
  await t.git("#kontrol?belge=b1"); await t.bekle(500);
  bak(g, "başka ekranda arama sıfırlanır", await t.js('!document.querySelector(".belge-ara")&&!CSS.highlights.has("belge-ara")'));
  await tusla(t, "f", 70, 2); await ara(t, "isim_2");
  bak(g, "kontrol ekranında giden hali", (await boyali(t)).join() === "İSİM_2", await boyali(t));
  await t.tik('#gorunum [data-gercek="1"]'); await t.bekle(300); await ara(t, "tanık selin");
  bak(g, "kontrol ekranında gerçek hali, sınır aşar", (await boyali(t)).join() === "tanık Selin", await boyali(t));
  await t.resim("arama-kontrol");
  await t.tik('#kKagit [data-deger="Selin Arkan"]'); await t.bekle(400);
  bak(g, "gizlemeyi değiştirince arama korunur, düğme çalışır", (await boyali(t)).join() === "tanık Selin" && await t.js('!!document.querySelector("#kKagit .acik-bilgi")'), await boyali(t));
  await t.tik(".belge-ara input"); await tusla(t, "Escape", 27);
  bak(g, "kontrolde Esc", await t.js('!document.querySelector(".belge-ara")'));
  await bitir(g, t);
};

// ---------- a draft of the chat as Word ----------
const TASLAK = { id: "t1", ad: "Taslak: deneme", bicim: "taslak", sayfa: 1, gun: "2026-12-25", durum: "onayli", dosyalar: ["d1"], acik: [], metin: ["# Taslak", "Sayın {İsim|Akif Demirsoy},"], hazir: [] };
G.taslakword = async g => {
  // a draft Python could not take stays as it was: it still goes out with its lines
  const v = await sohbetVerisi(); v.belgeler.push(TASLAK);
  let t = await sohbetAc(g, { veri: v });
  const sec = async (dugme, yazi) => { await t.tik(dugme); await t.tik("=" + yazi); await t.bekle(300); };
  await t.git("#dosya?id=d1&belge=t1"); await t.bekle(500);
  bak(g, "alınamayan eski taslak olduğu gibi durur", (await AG(t, "taslak_al")).length === 1 && await t.js('!belgeBul("t1").gercek'));
  bak(g, "açık taslakta düğme", await t.var("Word olarak indir"));
  await t.tik("#belgeGoster [data-is=wordIndir]");
  bak(g, "pencere taslağı anlatır", (await pencereYazisi(t)).includes("Taslak yeni bir Word dosyasına yazılır") && (await pencereYazisi(t)).includes("Gizlenmiş"));
  await t.tik("=Gerçek adlarla"); await t.bekle(300);
  bak(g, "gerçek adlarla haberi", (await t.metin("#haber span")) === "İndirildi: Taslak.docx. İçinde gerçek adlar var.", await t.metin("#haber span"));
  await sec("#belgeGoster [data-is=wordIndir]", "Gizlenmiş");
  bak(g, "satırlar ve dosya Python'a gider", JSON.stringify((await AG(t, "taslak_indir")).map(x => x.slice(2))) === JSON.stringify([[TASLAK.metin.join("/"), "d1", false], [TASLAK.metin.join("/"), "d1", true]]), await AG(t, "taslak_indir"));
  for (const [hata, yazi] of [["acik_kaldi", "Bir bilgi açık kalacaktı, dosya yazılmadı."], ["yazilamadi", "Dosya yazılamadı. Yeniden deneyin."]]) {
    await t.js(`window.__k.taslakSonuc={tamam:false,hata:"${hata}"}`); await sec("#belgeGoster [data-is=wordIndir]", "Gizlenmiş");
    bak(g, "hata iletisi " + hata, (await t.metin("#haber span")) === yazi, await t.metin("#haber span"));
  }
  await t.js('window.__k.taslakSonuc={tamam:false,vazgecildi:true};document.querySelector("#haber").hidden=true'); await sec("#belgeGoster [data-is=wordIndir]", "Gizlenmiş");
  bak(g, "vazgeçince haber yok", await t.js('document.querySelector("#haber").hidden'));
  await t.js("window.__k.taslakSonuc=null");
  await t.git("#belgeler"); await t.bekle(300);
  await sec('[data-is=indir][data-id=t1]', "Gerçek adlarla");
  bak(g, "Belgeler sayfasından da", (await AG(t, "taslak_indir")).length === 6 && await t.js('document.querySelector("[data-is=indir][data-id=t1]").getAttribute("aria-label").includes("Word olarak indir")'));
  bak(g, "kayıt değişmedi", await t.js(`JSON.stringify(belgeBul("t1").metin)===${JSON.stringify(JSON.stringify(TASLAK.metin))}`));
  await bitir(g, t);
  t = await bas(g, {});
  await t.js(`VERI.ayarlar.kuruldu=true;ornekYukle();VERI.belgeler.push(${JSON.stringify({ ...TASLAK, dosyalar: ["karacelik"] })});kaydet()`);
  await t.git("#dosya?id=karacelik&belge=t1"); await t.bekle(400);
  bak(g, "köprüsüz tarayıcıda düğme yok", await t.js('!!document.querySelector("#belgeGoster")&&!document.body.innerText.includes("Word olarak indir")'));
  await bitir(g, t);
};

// ---------- drafts that Python keeps ----------
const TASLAK_METNI = ["# İhtarname", "Sayın {İsim|Akif Demirsoy},", "**Borç** tutarı .... TL'dir.", "Saygılarımla."];
const TBOY = [[1530, 720], [1024, 700]];
const SONUC = (id, ad, ek = {}) => ({ belge: { id, ad, kaynak: "b1", gun: "2026-12-25" }, yeni: true, surum: "s1", metin: TASLAK_METNI, etiketler: {}, degisen: {}, bakilacak: [], uymayan: 0, bos: 0, ...ek });
const YAZILDI = (id, istek, sonuc, ek = {}) => ({ id: istek, is: "taslak", ad: sonuc.belge.ad, bag: ["b1"], durum: "yapildi", sonuc, ...ek });
const kartYazisi = t => t.js('[...document.querySelectorAll("#liste .taslak-kart")].map(e=>e.innerText).join("|")');
const sonHaber = t => t.js('document.querySelector("#haber").hidden?"":document.querySelector("#haber span").textContent');

G.taslak = async g => {
  for (const [en, boy] of TBOY) {
    const ad = en + "x" + boy, v = await sohbetVerisi();
    v.dosyalar[0].yerler = { b1: [400, 120] };
    const t = await sohbetAc(g + en, { en, boy, veri: v });
    await t.sor("İhtarname yaz");
    await t.olay({ olay: "is", is: "yaz", belge: "" }, 1500);
    bak(g, ad + " akışta durum yazısı", await t.js('SUREC.d1.soz==="Taslak yazılıyor."&&document.querySelector("#koltuk").innerText.includes("Taslak yazılıyor")'), await t.metin("#koltuk"));
    await t.bitti("Hazırladım.", { istekler: [YAZILDI("t9", "i1", SONUC("t9", "İhtarname", { bos: 2, uymayan: 1 }))] });
    await t.bekle(900);
    bak(g, ad + " gerçek belge kaydı", await t.js('(()=>{const b=belgeBul("t9");return b.gercek&&b.bicim==="taslak"&&b.durum==="onayli"&&b.kaynak==="b1"&&b.dosyalar.join()==="d1"&&b.metin.length===4})()'));
    bak(g, ad + " bağının yanına kondu, ip kuruldu", await t.js('(()=>{const d=dosyaBul("d1"),p=d.yerler.t9;return !!p&&d.ipler.some(i=>i.includes("b:t9")&&i.includes("b:b1"))&&Math.hypot(p[0]-400,p[1]-120)<420&&!(p[0]===400&&p[1]===120)})()'), await t.js('[dosyaBul("d1").yerler,dosyaBul("d1").ipler]'));
    bak(g, ad + " sonuç kayıtta kalmaz, metin yazdırılmaz", await t.js('!("sonuc" in dosyaBul("d1").sohbetler[0].mesajlar.at(-1).istekler[0])') && (await AG(t, "metin_yaz")).length === 0 && !("metin" in (await t.yazilan()).belgeler.find(b => b.id === "t9")));
    bak(g, ad + " sağda açılır", await t.js('location.hash.includes("belge=t9")&&document.querySelector("#belgeGoster h2").textContent==="İhtarname"'));
    const kart = await kartYazisi(t);
    bak(g, ad + " kart", ["Taslak tahtaya kondu", "İhtarname", "2 yer boş bırakıldı", "1 değişiklik yerine konamadı", "Aç", "Word indir", "Geri al"].every(x => kart.includes(x)), kart);
    bak(g, ad + " deste, hep yap ve Taslak yap yok", await t.js('!document.querySelector("#liste .deste")&&!document.querySelector("#liste .hep-yap")&&!document.body.innerText.includes("Taslak yap")&&document.body.innerText.includes("Kopyala")&&document.body.innerText.includes("Tahtaya ekle")'));
    await sigiyor(g, t, ad + " taslak açık");
    await tasmaYok(g, t, ad + " taslak açık");
    await t.js('document.querySelector("#mesajlar").scrollTop=1e6'); await t.resim("taslak-kart-" + en);
    // Word: from the card; a plain one for a Word source says so
    await t.tik('[data-istek="i1"][data-is=taslakIndir]'); await t.tik("=Gizlenmiş"); await t.bekle(300);
    bak(g, ad + " karttan Word", (await AG(t, "taslak_word_indir")).at(-1).slice(1).join() === "t9,d1,true" && (await sonHaber(t)).startsWith("İndirildi: Taslak.docx."), await sonHaber(t));
    await t.js('belgeBul("b1").bicim="doc";window.__k.taslakWord={tamam:true,ad:"Taslak.docx",sade:true}');
    await t.tik("#belgeGoster [data-is=wordIndir]"); await t.tik("=Gerçek adlarla"); await t.bekle(300);
    bak(g, ad + " özgün biçim korunamadı haberi", (await sonHaber(t)) === "Özgün biçim korunamadı, sade Word indirildi.", await sonHaber(t));
    // undo: changed meanwhile, then a removal
    await t.js('window.__k.ret.i1={tamam:false,hata:"degismis"}'); await t.tik('[data-istek="i1"][data-is=taslakGeri]'); await t.bekle(400);
    bak(g, ad + " sonradan değişen geri alınmaz", (await sonHaber(t)).startsWith("Taslak sonradan değişti.") && await t.js('!!belgeBul("t9")'), await sonHaber(t));
    await t.js('window.__k.ret.i1={tamam:true,silinen:"t9"}'); await t.tik('[data-istek="i1"][data-is=taslakGeri]'); await t.bekle(600);
    bak(g, ad + " geri al: belge, yeri ve ipleri kalkar", await t.js('!belgeBul("t9")&&!dosyaBul("d1").yerler.t9&&!dosyaBul("d1").ipler.some(i=>i.includes("b:t9"))&&location.hash==="#dosya?id=d1"&&document.body.innerText.includes("Taslak geri alındı")'));
    // two drafts and a note in one answer
    await t.sor("İki taslak"); await t.bitti("İkisi.", { istekler: [YAZILDI("a1", "i2", SONUC("a1", "Birinci taslak")), YAZILDI("a2", "i3", SONUC("a2", "İkinci taslak")), ISTEK("i4", "not", { tur: "olay", metin: "Bir not" }), ISTEK("i5", "not", { tur: "olay", metin: "İki not" })] });
    await t.bekle(900);
    bak(g, ad + " ikisi de konur, sonuncusu açılır", await t.js('!!dosyaBul("d1").yerler.a1&&!!dosyaBul("d1").yerler.a2&&location.hash.includes("belge=a2")') && await t.js('document.querySelector("#liste .deste-ust").innerText.includes("2 istek")'));
    await t.js('(()=>{const b=document.querySelector("#liste [data-is=desteOnay]");b.click()})()'); await t.bekle(600);
    await t.js('topluGeriAl(dosyaBul("d1"),dosyaBul("d1").sohbetler[0].mesajlar.at(-1).istekler.map(x=>({s:dosyaBul("d1").sohbetler[0],x})).filter(y=>y.x.is==="not"))'); await t.bekle(500);
    bak(g, ad + " toplu geri alma taslaklara dokunmaz", await t.js('!!belgeBul("a1")&&!!belgeBul("a2")&&dosyaBul("d1").notlar.length===0'));
    // a removed document
    await t.js('belgeyiUnut("a1");ekranCiz()'); await t.bekle(400);
    bak(g, ad + " silinmiş taslak", await t.var("Taslak silinmiş"));
    // corrected: the undo brings the old text back
    await t.sor("Düzelt"); await t.bitti("Düzelttim.", { istekler: [YAZILDI("a2", "i6", SONUC("a2", "İkinci taslak", { yeni: false, metin: ["# Yeni hali"] }), { is: "taslak_duzelt" })] });
    await t.bekle(500);
    bak(g, ad + " düzeltme", (await kartYazisi(t)).includes("Taslak düzeltildi") && await t.js('belgeBul("a2").metin.join()==="# Yeni hali"&&document.querySelector("#belgeKagit h3").textContent==="Yeni hali"'));
    await t.js(`window.__k.ret.i6={tamam:true,metin:${JSON.stringify(TASLAK_METNI)},etiketler:{},degisen:{},bakilacak:[]}`);
    await t.tik('[data-istek="i6"][data-is=taslakGeri]'); await t.bekle(500);
    bak(g, ad + " düzeltme geri alınır", await t.js('belgeBul("a2").metin.length===4&&document.querySelector("#belgeKagit h3").textContent==="İhtarname"'));
    // failures, and trying again
    const olmadi = (id, hata) => ({ id, is: "taslak", ad: "Dilekçe " + hata, bag: [], durum: "olmadi", hata });
    await t.sor("Hata"); await t.bitti("Olmadı.", { istekler: ["hazir_degil", "tarama", "acik_kaldi", "yazilamadi", "uymuyor", "yarim"].map((h, n) => olmadi("h" + n, h)) });
    bak(g, ad + " sebepler ve Yeniden dene", await metinVar(t, "Tarama henüz hazır değil, taslak yazılamadı.", "Taslak taranamadı", "Bir bilgi açık kalacaktı, taslak yazılmadı.", "Taslak kaydedilemedi.", "uymadı", "Taslak yarıda kaldı. Yeniden isteyin.") && await t.js('[...document.querySelectorAll("[data-is=taslakDene]")].map(b=>b.dataset.istek).join()==="h0,h1,h2,h3"'));
    await t.js('window.__k.sonuc.h0={tamam:false,hata:"tarama"}'); await t.tik('[data-istek="h0"][data-is=taslakDene]'); await t.bekle(400);
    bak(g, ad + " yeniden denemede yeni sebep", (await sonHaber(t)) === "Taslak taranamadı, yazılmadı.");
    await t.js(`window.__k.sonuc.h0={tamam:true,sonuc:${JSON.stringify(SONUC("h9", "Dilekçe", { etiketler: { d1: { "Yeni Kişi": "İSİM_9" } } }))}}`);
    await t.tik('[data-istek="h0"][data-is=taslakDene]'); await t.bekle(900);
    bak(g, ad + " yeniden denenince konur ve açılır", (await sonIstek(t)) === "h0,onay" && await t.js('!!belgeBul("h9")&&dosyaBul("d1").etiketler["Yeni Kişi"]==="İSİM_9"&&location.hash.includes("belge=h9")'));
    // another screen
    await t.sor("Uzakta"); await t.git("#giris");
    await t.bitti("Yazdım.", { istekler: [YAZILDI("u1", "i7", SONUC("u1", "Uzak taslak"))] });
    bak(g, ad + " başka sayfada haber ve Aç", (await sonHaber(t)) === "Taslak hazır: Uzak taslak." && (await t.metin("#haber button")) === "Aç" && await t.js('!!dosyaBul("d1").yerler.u1'));
    await t.tik("#haber button"); await t.bekle(500);
    bak(g, ad + " Aç taslağı açar", await t.js('location.hash.includes("belge=u1")'));
    // the documents page
    await t.git("#belgeler"); await t.bekle(300);
    bak(g, ad + " Belgeler sayfasında", await t.js('!!document.querySelector("[data-is=indir][data-id=u1]")&&!document.querySelector("[data-is=duzenle][data-id=u1]")&&!!document.querySelector("[data-is=duzenle][data-id=b1]")'));
    await t.tik("[data-is=indir][data-id=u1]"); await t.tik("=Gizlenmiş"); await t.bekle(300);
    bak(g, ad + " Belgeler'den Word", (await AG(t, "taslak_word_indir")).at(-1)[1] === "u1");
    // the board
    await t.git("#dosya?id=d1"); await t.bekle(500);
    await t.resim("taslak-tahta-" + en);
    // an archived file: only the download
    await t.js('dosyaBul("d1").arsiv=true;degisti()'); await t.bekle(400);
    bak(g, ad + " arşivde kart: Geri al ve Yeniden dene yok", await t.js('!document.querySelector("[data-is=taslakGeri]")&&!document.querySelector("[data-is=taslakDene]")&&!!document.querySelector("[data-is=taslakIndir]")'));
    await t.git("#dosya?id=d1&belge=u1"); await t.bekle(400);
    bak(g, ad + " arşivde yalnız indirme", await t.js('[...document.querySelectorAll("#belgeGoster .belge-bas [data-is]")].map(b=>b.dataset.is).join()==="giden,gercek,wordIndir,tahta"&&!document.querySelector("#belgeKagit [data-yaz-satir]")'), await t.js('[...document.querySelectorAll("#belgeGoster .belge-bas [data-is]")].map(b=>b.dataset.is).join()'));
    await bitir(g, t);
  }
};

G.taslakduzen = async g => {
  for (const [en, boy] of TBOY) {
    const ad = en + "x" + boy, v = await sohbetVerisi();
    v.belgeler.push({ id: "t1", ad: "İhtarname", bicim: "taslak", kaynak: "", sayfa: 1, sayfalar: null, gun: "2026-12-25", durum: "onayli", dosyalar: ["d1"], acik: [], hazir: [], gercek: true });
    const t = await sohbetAc(g + en, { en, boy, veri: v, metinler: { b1: BELGE_METNI, t1: TASLAK_METNI } });
    await t.git("#dosya?id=d1&belge=t1"); await t.bekle(500);
    const satir = i => `#belgeKagit [data-yaz-satir="${i}"]`;
    const giden = async () => (await AG(t, "taslak_yaz")).at(-1)?.[2];
    const kutu = () => t.js('document.querySelector(".taslak-kutu")?.value??false');
    bak(g, ad + " başlık, kalın, boşluk", await t.js('document.querySelector("#belgeKagit h3").textContent==="İhtarname"&&document.querySelector("#belgeKagit strong").textContent==="Borç"&&document.querySelector("#belgeKagit .bos-yer").textContent==="...."'));
    bak(g, ad + " düğmeler", await metinVar(t, "Değişenleri göster", "Önceki sürümler", "Word indir") && !(await t.var("Gizlenenleri düzenle")) && await t.js('!!document.querySelector("[data-is=taslakAdi][aria-label]")'));
    await tasmaYok(g, t, ad);
    await t.resim("taslak-acik-" + en);
    await t.tik(satir(1)); await t.bekle(200);
    bak(g, ad + " satıra tıklayınca kutu", (await kutu()) === "Sayın Akif Demirsoy," && await t.js('document.activeElement.matches(".taslak-kutu")&&document.activeElement.getAttribute("aria-label")==="Satır 2"'));
    await t.resim("taslak-kutu-" + en);
    await t.yaz(" merhaba"); await t.tus("Enter", 2); await t.bekle(400);
    bak(g, ad + " Ctrl Enter kaydeder, gizli işaret durur", JSON.stringify(await giden()) === JSON.stringify([TASLAK_METNI[0], "Sayın {İsim|Akif Demirsoy}, merhaba", ...TASLAK_METNI.slice(2)]) && (await kutu()) === false, await giden());
    await t.tik(satir(3)); await t.tus("Enter"); await t.yaz("Vekil"); await t.bekle(100);
    bak(g, ad + " Enter yeni satır açar", (await kutu()) === "Saygılarımla.\nVekil", await kutu());
    await t.tik("#belgeGoster h2"); await t.bekle(400);
    bak(g, ad + " dışarı tıklama kaydeder, satır eklenir", (await giden()).length === 5 && await t.js('belgeBul("t1").metin.length===5&&!document.querySelector(".taslak-kutu")'), await giden());
    await t.tik(satir(4)); await t.deger(".taslak-kutu", ""); await t.tus("Enter", 2); await t.bekle(400);
    bak(g, ad + " boşaltılan satır silinir", (await giden()).length === 4);
    let once = (await AG(t, "taslak_yaz")).length;
    await t.tik(satir(2)); await t.yaz("x"); await t.tus("Escape"); await t.bekle(300);
    bak(g, ad + " Esc vazgeçer", (await AG(t, "taslak_yaz")).length === once && (await kutu()) === false && await t.js('document.activeElement?.dataset.yazSatir==="2"'));
    await t.tus("Enter"); await t.bekle(200);
    bak(g, ad + " klavyeyle açılır", (await kutu()) === "**Borç** tutarı .... TL'dir.");
    await t.tik("#belgeGoster h2"); await t.bekle(300);
    bak(g, ad + " değişmeyen satır yazılmaz", (await AG(t, "taslak_yaz")).length === once && (await kutu()) === false);
    // a failed save keeps what was written
    await t.tik(satir(3)); await t.yaz(" ek"); await t.js('window.__k.yazHata="yazilamadi"'); await t.tus("Enter", 2); await t.bekle(400);
    bak(g, ad + " hata olursa yazı kutuda", (await kutu()) === "Saygılarımla. ek" && (await sonHaber(t)) === "Kaydedilemedi. Yazdığınız kutuda duruyor." && await t.js('!document.querySelector(".taslak-kutu").readOnly'), await kutu());
    await t.js('dosyaEkrani("d1").kayitDegisti()'); await t.bekle(200);
    bak(g, ad + " yeniden çizimde yazı durur", (await kutu()) === "Saygılarımla. ek");
    // another line is opened: the first one is saved
    await t.tik(satir(1)); await t.bekle(500);
    bak(g, ad + " başka satıra geçince kaydedilir", (await giden())[3] === "Saygılarımla. ek" && (await kutu()) === "Sayın Akif Demirsoy, merhaba", await kutu());
    await t.tus("Escape"); await t.bekle(200);
    // what changed
    await t.js(`window.__k.fark=${JSON.stringify([{ tur: "ayni", metin: "# İhtarname", satir: 1 }, { tur: "cikan", metin: "Eski satır", satir: null }, { tur: "giren", metin: "Sayın {İsim|Akif Demirsoy},", satir: 2 }])}`);
    await t.tik("[data-is=taslakFark]"); await t.bekle(300);
    bak(g, ad + " değişenler", await t.js('document.querySelector("#belgeKagit .cikan b").textContent==="−"&&document.querySelector("#belgeKagit .giren b").textContent==="+"&&!document.querySelector("#belgeKagit [data-yaz-satir]")') && await t.var("Değişenleri gizle"));
    await t.resim("taslak-fark-" + en);
    await t.tik("[data-is=taslakFark]"); await t.bekle(300);
    bak(g, ad + " gizlenir", await t.js('!document.querySelector("#belgeKagit .fark")&&!!document.querySelector("#belgeKagit [data-yaz-satir]")'));
    // earlier versions
    await t.tik("[data-is=taslakSurumler]"); await t.bekle(300);
    bak(g, ad + " sürüm yoksa haber", (await sonHaber(t)) === "Önceki sürüm yok.");
    await t.js('window.__k.surumler=[{id:"s2",zaman:"2026-12-25T09:30",kim:"ben"},{id:"s1",zaman:"2026-12-24T16:00",kim:"yz"}];window.__k.donus=["# Eski hali"]');
    await t.tik("[data-is=taslakSurumler]"); await t.bekle(300);
    bak(g, ad + " sürüm menüsü", await t.js('(()=>{const y=document.querySelector(".menu.acilan")?.innerText||"";return y.includes("Bugün 09.30, sizin yazdığınız")&&y.includes("Dün 16.00, yapay zekâ")})()'));
    await t.tik(".menu.acilan button"); await t.bekle(400);
    bak(g, ad + " sürüme dönünce haber", (await AG(t, "taslak_surume_don")).at(-1).slice(1).join() === "t1,s2" && (await sonHaber(t)) === "Önceki sürüme dönüldü." && await t.js('belgeBul("t1").metin.join()==="# Eski hali"'));
    // the name
    await t.tik("[data-is=taslakAdi]"); await t.deger("dialog[open] input", "Yeni ad"); await t.tik("dialog[open] .dugme.ana"); await t.bekle(400);
    bak(g, ad + " ad değişir", (await AG(t, "taslak_adi")).at(-1).slice(1).join() === "t1,Yeni ad" && await t.js('document.querySelector("#belgeGoster h2").textContent==="Yeni ad"'));
    await bitir(g, t);
  }
  // drafts made on the screen before become documents at the opening
  const v = await sohbetVerisi(), d = v.dosyalar[0];
  v.belgeler.push({ ...TASLAK });
  d.yerler = { t1: [200, 200] }; d.ipler = [["b:t1", "b:b1"]]; d.kaldi = { belge: "t1", yer: "1. sayfa" };
  d.sohbetler = [{ id: "s1", ad: "Eski", zaman: "2026-12-24T10:00", dolu: 3, mesajlar: [{ kim: "ben", metin: "⟦b:t1⟧ bak" }, { kim: "yz", gercek: true, id: "m1", hal: "bitti", metin: ["Tamam."], kaynaklar: [{ belge: "t1", satir: 1 }], istekler: [{ id: "e1", is: "degistir", belge: "t1", satir: 1, durum: "reddedildi" }] }] }];
  d.acikSohbet = "s1";
  const t = await bas(g + "eski", { oku: TAMAM(v), metinler: { b1: BELGE_METNI }, taslakAl: true });
  bak(g, "eski taslak alınır", JSON.stringify((await AG(t, "taslak_al"))[0].slice(1)) === JSON.stringify([TASLAK.ad, TASLAK.metin, "d1", TASLAK.gun]) && await t.js('!belgeBul("t1")&&belgeBul("y1").gercek'));
  const k = await t.yazilan(), yeni = k && JSON.stringify(k.dosyalar[0]);
  bak(g, "kimlik her yerde değişir", !!k && k.belgeler.some(b => b.id === "y1") && !k.belgeler.some(b => b.id === "t1") && !yeni.includes('"t1"') && !yeni.includes("b:t1") && k.dosyalar[0].yerler.y1?.join() === "200,200" && k.dosyalar[0].ipler[0].join() === "b:y1,b:b1" && k.dosyalar[0].kaldi.belge === "y1", yeni);
  await bitir(g, t);
};

// ---------- wrong entries: a clear warning under the field, what was written stays ----------
G.hataligiris = async g => {
  let t = await bas(g, { oku: TAMAM(await tamVeri()) });
  const altYazi = ad => t.js(`document.querySelector("dialog [name=${ad}]").closest(".alan").querySelector(".yardim").textContent`);
  const kaydetTik = async () => { await t.tik("dialog .dugme.ana"); await t.bekle(200); };
  const acik = () => t.js('!!document.querySelector("dialog[open]")');
  const odak = () => t.js("document.activeElement?.name||''");
  const kapatP = () => t.js('document.querySelectorAll("dialog").forEach(d=>d.close())');

  // years and days that do not exist
  await t.js("surePenceresi({dosya:'d1'})"); await t.bekle(200); await t.deger("dialog [name=is]", "İtiraz");
  for (const tarih of ["1999-12-31", "0026-01-05", "2100-01-01"]) {
    await t.deger("dialog [name=gun]", tarih); await kaydetTik();
    bak(g, tarih + " reddedilir", await acik() && await altYazi("gun") === "Yıl 2000 ile 2099 arasında olmalı." && await odak() === "gun" && await t.js("VERI.sureler.length===0"), await altYazi("gun"));
  }
  bak(g, "yazılan silinmedi", await t.js('document.querySelector("dialog [name=is]").value==="İtiraz"&&document.querySelector("dialog [name=gun]").min==="2000-01-01"&&document.querySelector("dialog [name=gun]").max==="2099-12-31"'));
  // typed by hand, so the box itself holds a day that is not there
  for (const [ad, tuslar] of [["30 Şubat", "30022027"], ["eksik gün", "15"]]) {
    await t.deger("dialog [name=gun]", ""); await t.js('document.querySelector("dialog [name=saat]").focus();document.querySelector("dialog [name=gun]").focus()'); await t.yaz(tuslar);
    const hal = await t.js('(()=>{const e=document.querySelector("dialog [name=gun]");return [e.value,e.validity.badInput]})()');
    await kaydetTik();
    bak(g, ad + " reddedilir", await acik() && await altYazi("gun") === "Bu tarih yok. Günü kontrol edin.", [hal, await altYazi("gun")]);
  }
  bak(g, "olmayan gün metinden de tanınır", await t.js('tarihHatasi("2027-02-30")===TARIH_YOK&&tarihHatasi("2028-02-29")===""'));
  // a past last day may be added, the field says so
  await t.deger("dialog [name=gun]", "2026-12-21");
  bak(g, "geçmiş süre uyarısı", await altYazi("gun") === "Bu tarih geçti.", await altYazi("gun"));
  await t.deger("dialog [name=gun]", "2026-12-19");
  bak(g, "geçti ve hafta sonu birlikte", /^Bu tarih geçti\. .*hafta sonu/.test(await altYazi("gun")), await altYazi("gun"));
  bak(g, "300 harf sınırı", await t.js('document.querySelector("dialog [name=is]").maxLength===300'));
  await kaydetTik(); bak(g, "geçmiş süre kaydedildi", !(await acik()) && await t.js("VERI.sureler.length===1"));

  // reminder window: day and time together
  await t.js("VERI.sureler=[];hatirlatmaPenceresi({gun:'2026-12-25'})"); await t.bekle(200);
  bak(g, "bugün için geçmiş saat önerilmez", await t.js('document.querySelector("dialog [name=saat]").value==="11:00"'));
  bak(g, "hatırlatma sınırları", await t.js('document.querySelector("dialog [name=metin]").maxLength===300&&document.querySelector("dialog [name=neden]").maxLength===300'));
  await t.deger("dialog [name=metin]", "Ara"); await t.deger("dialog [name=saat]", "09:00"); await kaydetTik();
  bak(g, "bugünün geçmiş saati reddedilir", await acik() && await altYazi("saat") === "Bu zaman geçti. İleri bir zaman seçin." && await odak() === "saat" && await t.js("VERI.hatirlatmalar.length===0"));
  await t.deger("dialog [name=gun]", "2026-12-24"); await kaydetTik();
  bak(g, "geçmiş gün reddedilir", await acik() && await altYazi("gun") === "Bu zaman geçti. İleri bir zaman seçin." && await odak() === "gun");
  await kapatP();
  // an old reminder: only its text changes
  await t.js("VERI.hatirlatmalar=[{id:'h1',dosya:null,metin:'eski',zaman:'2026-12-20T09:00',neden:'',bitti:false}];hatirlatmaPenceresi({id:'h1'})"); await t.bekle(200);
  await t.deger("dialog [name=metin]", "yeni metin"); await kaydetTik();
  bak(g, "geçmiş hatırlatmanın metni değişir", !(await acik()) && await t.js("VERI.hatirlatmalar[0].metin==='yeni metin'&&VERI.hatirlatmalar[0].zaman==='2026-12-20T09:00'"));

  // adding from the calendar
  await t.js("VERI.hatirlatmalar=[];eklePenceresi('2026-12-25','is')"); await t.bekle(200);
  await t.deger("dialog [name=dosya]", "d1"); await t.deger("dialog [name=ne]", "Ara"); await kaydetTik();
  bak(g, "takvimden geçmiş iş eklenmez", await acik() && await altYazi("saat") === "Bu zaman geçti. İleri bir zaman seçin." && await t.js("VERI.hatirlatmalar.length===0"));
  await kapatP();
  await t.js("eklePenceresi('2026-12-21')"); await t.bekle(200);
  bak(g, "takvimde geçmiş süre uyarısı", await altYazi("gun") === "Bu tarih geçti.");
  await t.deger("dialog [name=gun]", "0026-01-05");
  bak(g, "başlık 1926 göstermez", !(await t.metin("dialog h2")).includes("1926"), await t.metin("dialog h2"));
  await t.deger("dialog [name=dosya]", "d1"); await t.deger("dialog [name=ne]", "İtiraz"); await kaydetTik();
  bak(g, "takvimde yıl denetimi", await acik() && await altYazi("gun") === "Yıl 2000 ile 2099 arasında olmalı.");
  await t.deger("dialog [name=gun]", "2026-12-25"); await kaydetTik(); if (await acik()) await kaydetTik();
  bak(g, "süre eklenir, geçmişe düşen hatırlatma eklenmez", await t.js("VERI.sureler.length===1&&VERI.hatirlatmalar.length===0") && (await t.metin("#haber span")).includes("Hatırlatma zamanı geçtiği için eklenmedi."), await t.metin("#haber span"));

  // an AI finding with a reminder that is already over
  await t.js("VERI.sureler=[];VERI.oneriler=[{id:'o1',dosya:'d1',is:'Rapor',tarih:'2026-12-28',teblig:'2026-12-14',tebligKaynak:'x',sureYazi:'2 hafta',madde:'m'}];document.body.insertAdjacentHTML('beforeend',oneriKarti(VERI.oneriler[0]))"); await t.tik("[data-oneri-is=ekle]"); await t.bekle(200);
  bak(g, "öneride geçen hatırlatma atlanır, süre eklenir", await t.js("VERI.sureler.length===1&&VERI.hatirlatmalar.length===0") && (await t.metin("#haber span")).includes("Zamanı geçen hatırlatma eklenmedi."), await t.metin("#haber span"));
  await t.js('document.querySelector("body>.oneri-kart")?.remove()');

  // dragging to a past day asks first
  await t.js("VERI.hatirlatmalar=[{id:'h2',dosya:null,metin:'iş',zaman:'2026-12-28T09:00',neden:'',bitti:false}];kayitBirak(kayitBul('hatirlatmalar/h2'),'2026-12-21')"); await t.bekle(200);
  bak(g, "geçmişe taşımada soru", await acik() && await t.var("Bu gün geçti.") && await t.js("VERI.hatirlatmalar[0].zaman==='2026-12-28T09:00'"));
  await t.tik("=Yine de taşı"); await t.bekle(200);
  bak(g, "onayla taşınır", await t.js("VERI.hatirlatmalar[0].zaman==='2026-12-21T09:00'"));
  await t.js("kayitBirak(kayitBul('sureler/'+VERI.sureler[0].id),'2026-12-19')"); await t.bekle(200);
  bak(g, "süre onayında geçmiş ve hafta sonu yazar", await t.var("Bu tarih geçti.") && await t.var("hafta sonu"));
  await kapatP();

  // times and days that come from the AI
  bak(g, "saat yazılışları", await t.js('zamanOku("2027-01-05T9:00")==="2027-01-05T09:00"&&zamanOku("2027-01-05 14.30")==="2027-01-05T14:30"&&zamanOku("2027-01-05")==="2027-01-05T09:00"&&zamanOku("2027-01-05T10:00:00")==="2027-01-05T10:00"'));
  bak(g, "olmayan gün, saat ve yıl reddedilir", await t.js('!zamanOku("2027-02-30T10:00")&&!zamanOku("2027-01-05T25:00")&&!tarihOku("2027-02-30")&&!tarihOku("1999-01-01")&&!tarihOku("2100-01-01")'));
  const uzun = "uzun ".repeat(120).trim();
  const r = await t.js(`(()=>{const d=dosyaBul("d1"),x={id:"a",is:"hatirlat",zaman:"2026-12-24T10:00",metin:"eski",durum:"bekliyor"};VERI.hatirlatmalar=[];
    const kart=KART_ICERIGI.hatirlat(d,x,gor),yap=EKRAN_ISLERI.hatirlat(d,x),kotu=EKRAN_ISLERI.sure(d,{ad:"a",tarih:"2027-02-30"}),sayi=VERI.hatirlatmalar.length;
    EKRAN_ISLERI.hatirlat(d,{zaman:"2027-01-05 14.30",metin:${JSON.stringify(uzun)}});return{okunur:kart.okunur,ic:kart.ic,neden:yap.neden,kotu:kotu.neden,sayi,uzun:VERI.hatirlatmalar[0].metin===${JSON.stringify(uzun)}}})()`);
  bak(g, "geçmiş hatırlatma yapılmaz, kartta sebep", r.okunur === false && r.ic.includes("Bu zaman geçti") && r.neden === "Bu zaman geçti." && r.sayi === 0, r);
  bak(g, "olmayan gün kartta okunmaz", r.kotu === "Tarih okunamadı.");
  bak(g, "uzun metin kesilmez", r.uzun === true);

  bak(g, "noktalamayla başlayan addan kısa ad", await t.js('dosyaEkle(",Deneme dosyası").kisa==="Deneme"&&dosyaEkle(", ,").kisa===", ,"'));

  // words to hide
  await t.git("#ayarlar"); await t.bekle(300);
  for (const kelime of ["a", "..", "- -", "   "]) {
    await t.deger("[name=kelime]", kelime); await t.tik(".kelime-ekle button"); await t.bekle(100);
    bak(g, "gizlenecek '" + kelime + "' reddedilir", await t.js('VERI.ayarlar.kelimeler.length===0') && (await t.metin(".kelime-ekle .yardim")) === "En az iki harf ya da rakam yazın." && await t.js(`document.querySelector("[name=kelime]").value===${JSON.stringify(kelime)}&&document.activeElement.name==="kelime"`), await t.metin(".kelime-ekle .yardim"));
  }
  await t.resim("hataligiris-kelime");
  await t.deger("[name=kelime]", "Ay"); await t.tik(".kelime-ekle button"); await t.bekle(200);
  bak(g, "iki harf eklenir", await t.js('VERI.ayarlar.kelimeler.join()==="Ay"'));
  await bitir(g, t);

  // past midnight: one hour later and ten minutes later move the day on
  t = await bas(g, { oku: TAMAM(await tamVeri()), saat: new Date(2026, 11, 25, 23, 55).getTime() });
  await t.js("hatirlatmaPenceresi({gun:'2026-12-28'})"); await t.bekle(200); await t.tik("=1 saat sonra");
  bak(g, "1 saat sonra ertesi güne geçer", await t.js('document.querySelector("dialog [name=gun]").value==="2026-12-26"&&document.querySelector("dialog [name=saat]").value==="00:55"'));
  await t.js('document.querySelectorAll("dialog").forEach(d=>d.close());const h={id:"h3",dosya:null,metin:"m",zaman:"2026-12-25T23:55",neden:"",bitti:false};VERI.hatirlatmalar.push(h);hatirlatmaCal(h)'); await t.tik("=10 dakika ertele"); await t.bekle(200);
  bak(g, "erteleme ertesi güne geçer", await t.js('VERI.hatirlatmalar[0].zaman==="2026-12-26T00:05"'), await t.js("VERI.hatirlatmalar[0].zaman"));
  await bitir(g, t);
};

// ---------- many documents at once: the new file window, the list, the ready message ----------
const YOLLAR = ["C:/x/dilekce.pdf", "C:/x/rapor.docx", "C:/x/ifade.pdf", "C:/x/kod-tur.zip"];
const tarandiOlayi = (t, id, ek = {}) => t.js(`belgeOlayi(${JSON.stringify({ olay: "bitti", id, metin: ["# Tutanak", "Davacı {İsim|Akif Demirsoy} geldi."], sayfalar: [1, 1], sayfa: 1, bosSayfalar: [], uyarilar: [], ...ek })})`).then(() => t.bekle(200));
const satirlar = t => t.js('[...document.querySelectorAll(".hz-satir")].map(s=>s.innerText.replace(/\\s+/g," "))');
const hzTik = async (t, is, id) => { await t.tik(`.hz [data-is="${is}"]${id ? `[data-id="${id}"]` : ""}`); await t.bekle(400); };
const tasiyor = t => t.js('(()=>{const e=document.querySelector("#ekran");return document.documentElement.scrollWidth-innerWidth>0||e.scrollWidth-e.clientWidth>0||[...document.querySelectorAll("dialog[open]")].some(p=>p.scrollWidth>p.clientWidth)})()');
const gonderilen = t => t.js("window.__k.istek.map(i=>i.metin)");

G.hazirla = async g => {
  for (const [en, boy] of [[1530, 720], [1024, 720]]) {
    const ad = en + "x" + boy;
    let t = await bas(g + en, { oku: TAMAM(await tamVeri()), en, boy });
    await t.tik("#yeniDosya"); await t.bekle(200);
    bak(g, ad + " pencerede belge alanı, belge yokken kutu gizli", await t.js('!!document.querySelector("#hzSec")&&document.querySelector("#hzMimAlani").hidden&&document.activeElement.name==="ad"'));
    await t.js(`window.__k.sec=${JSON.stringify(YOLLAR)}`); await t.tik("#hzSec"); await t.bekle(200);
    bak(g, ad + " seçilenler listede, kutu işaretli", await t.js('document.querySelectorAll("#hzSecilen li").length===4&&!document.querySelector("#hzMimAlani").hidden&&document.querySelector("[name=mim]").checked'));
    await t.tik('#hzSecilen [data-cikar="2"]');
    bak(g, ad + " tek tek çıkarılır", await t.js('[...document.querySelectorAll("#hzSecilen li")].map(l=>l.innerText.trim()).join()==="dilekce.pdf,rapor.docx,kod-tur.zip"'));
    await t.resim("yeni-dosya-" + en);
    bak(g, ad + " pencere taşmıyor", !(await tasiyor(t)));
    await t.tik("=Vazgeç"); await t.bekle(200);
    bak(g, ad + " vazgeçilince belge ve dosya kalmaz", (await AG(t, "belge_al")).length === 0 && await t.js("VERI.dosyalar.length===1&&VERI.belgeler.length===0"));
    await t.tik("#yeniDosya"); await t.yaz("Yeni iş"); await t.tik("#hzSec"); await t.bekle(200); await t.tik("=Dosyayı aç"); await t.bekle(600);
    const d = await t.js("VERI.dosyalar.at(-1).id");
    bak(g, ad + " belge_al dosyanın kimliğiyle, liste açılır", (await AG(t, "belge_al")).map(x => x[3]).join() === [d, d, d, d].join() && await t.js('location.hash.startsWith("#hazirla?dosya=")&&document.querySelectorAll(".hz-satir").length===4'), await satirlar(t));
    bak(g, ad + " açılamayan belge satırında sebebiyle", (await satirlar(t))[3].includes(".zip dosyaları açılmıyor") && !(await t.js('!!document.querySelector("dialog[open]")')));
    bak(g, ad + " tarama bitmeden onay kapalı", await t.js('document.querySelector("[data-is=hepsi]").disabled'));
    await t.js('belgeOlayi({olay:"ilerleme",id:"g1",yapilan:2,toplam:5})'); await t.bekle(150);
    bak(g, ad + " satırda yüzde canlı", (await satirlar(t))[0].includes("%40") && await t.js('document.querySelector(".hz-satir .ilerleme").getAttribute("aria-valuenow")==="40"'));
    await tarandiOlayi(t, "g1"); await tarandiOlayi(t, "g2", { bosSayfalar: [2] });
    await t.js('belgeOlayi({olay:"hata",id:"g3",hata:"tarama"})'); await t.bekle(200);
    let l = await satirlar(t);
    bak(g, ad + " gizlenen sayısı, uyarı ve tarama hatası", l[0].includes("1 bilgi gizli") && l[1].includes("okunabilir yazı yok: 2") && l[2].includes("Tarama yapılamadı") && l[2].includes("Yeniden dene") && l[2].includes("Çıkar"), l);
    await t.js('document.querySelector("#haber").hidden=true');
    await t.resim("toplu-liste-" + en);
    bak(g, ad + " liste taşmıyor", !(await tasiyor(t)));
    await hzTik(t, "yeniden", "g3");
    bak(g, ad + " yeniden dene taramayı başlatır", (await AG(t, "tarama_yeniden")).length === 1 && (await satirlar(t))[2].includes("Tarama bekliyor"));
    await t.js('belgeOlayi({olay:"hata",id:"g3",hata:"bozuk"})'); await t.bekle(200);
    bak(g, ad + " bozuk belge sessizce kaybolmaz", (await satirlar(t)).some(s => s.startsWith("ifade") && s.includes("Belge açılamadı")) && !(await t.js('!!document.querySelector("dialog[open]")')), await satirlar(t));
    // the list comes back after the program is closed
    const kayit = await t.yazilan(), metinler = await t.js("window.__k.metinler");
    const t2 = await bas(g + "tekrar" + en, { oku: TAMAM(kayit), metinler, en, boy });
    bak(g, ad + " kapanıp açılınca liste ve seçim durur", await t2.js('location.hash.startsWith("#hazirla?dosya=")&&document.querySelectorAll(".hz-satir").length===4&&document.querySelector("#hzMim").checked'), await satirlar(t2));
    await bitir(g, t2);
    // look and come back
    await hzTik(t, "bak", "g1");
    bak(g, ad + " Bak kontrol ekranına gider", await t.js('location.hash==="#kontrol?belge=g1"&&!!document.querySelector("[data-is=listeye]")'));
    await t.tik("[data-is=listeye]"); await t.bekle(400);
    bak(g, ad + " listeye dönülür", await t.js('location.hash.startsWith("#hazirla")'));
    await hzTik(t, "bak", "g1"); await t.tik("[data-is=onayla]"); await t.bekle(600);
    bak(g, ad + " oradan onay listeye döner", await t.js('location.hash.startsWith("#hazirla")') && (await satirlar(t))[0].includes("Onaylandı"), await satirlar(t));
    // approve all: one stays with its reason
    await t.js('window.__k.acikKaldi="Akif";window.__k.onayGecikme=600'); await t.tik("[data-is=hepsi]");
    bak(g, ad + " çalışırken ikinci kez basılamaz", await t.js('document.querySelector("[data-is=hepsi]").disabled'));
    await t.bekle(1200); await t.js('window.__k.onayGecikme=0');
    bak(g, ad + " açık kalan listede sebebiyle durur", await t.js('location.hash.startsWith("#hazirla")') && (await satirlar(t))[1].includes("bir bilgi açık kaldı: Akif") && (await AG(t, "onayla")).length === 2, await satirlar(t));
    for (const id of await t.js('VERI.dosyalar.at(-1).topluHata.map(x=>x.id)')) await hzTik(t, "cikar", id);
    await t.js('window.__k.claude={kurulu:true,bagli:false,eposta:""}');
    await t.tik("[data-is=hepsi]"); await t.bekle(1200);
    bak(g, ad + " hepsi onaylanınca dosyaya gider", await t.js(`location.hash==="#dosya?id=${d}"&&!VERI.dosyalar.at(-1).toplu&&VERI.dosyalar.at(-1).hazirla===true`), await t.js("location.hash"));
    bak(g, ad + " Claude bağlı değilse düğme kalır, mesaj gitmez", await t.js('!!document.querySelector("#liste [data-is=dosyayiHazirla]")') && (await gonderilen(t)).length === 0);
    await t.resim("hazirla-dugmesi-" + en);
    await t.tik("[data-is=dosyayiHazirla]"); await t.bekle(300);
    bak(g, ad + " bağlı değilken düğme bağlanmayı sorar", (await pencereYazisi(t)).includes("Claude'a bağlanın")); await kapat(t);
    await t.js('window.__k.claude.bagli=true;const b=document.querySelector("[data-is=dosyayiHazirla]");b.click();b.click()'); await t.bekle(900);
    bak(g, ad + " hazır mesaj bir kez, aynı yoldan", (await gonderilen(t)).length === 1 && (await gonderilen(t))[0] === await t.js("HAZIR_MESAJ") && (await AG(t, "mesaj_hazirla")).length === 1 && await t.js('!VERI.dosyalar.at(-1).hazirla&&!document.querySelector("[data-is=dosyayiHazirla]")&&VERI.dosyalar.at(-1).sohbetler[0].mesajlar[0].hazirlama===true'));
    // the whole board in one deck
    const belge = "g1", istekler = [];
    for (let i = 1; i <= 50; i++) istekler.push({ id: "n" + i, is: "not", tur: ["kisi", "olay", "delil", "soru"][i % 4], metin: `Deneme notu ${i}: davacı ile tanığın anlattığı tarih birbirini tutmuyor.`, bag: i % 2 ? [belge] : ["i:n" + (i - 1)], durum: "bekliyor" });
    for (let i = 1; i <= 6; i++) istekler.push({ id: "s" + i, is: "sure", ad: "Deneme süresi " + i, tarih: "2027-01-1" + i, belge, durum: "bekliyor" });
    for (let i = 1; i <= 4; i++) istekler.push({ id: "c" + i, is: "bagla", a: "b:g1", b: "b:g2", durum: "bekliyor" });
    await t.js(`(()=>{const i=window.__k.istek.at(-1);sohbetOlayi({olay:"bitti",dosyaId:i.dosyaId,sohbetId:i.sohbetId,mesajId:i.mesajId,metin:"Hazır.",kaynaklar:[],istekler:${JSON.stringify(istekler.slice(0, 57))},dolu:20,bilinmeyen:[]})})()`); await t.bekle(1200);
    bak(g, ad + " 57 istek tek destede", await t.var("57 istek onayınızı bekliyor") && await t.var("Hepsini onayla"));
    const bas_ = Date.now(); await t.tik("[data-is=desteOnay]");
    await t.bekleKi('VERI.sureler.length===6', 10000); const sure = Date.now() - bas_; await t.bekle(1500);
    bak(g, ad + " toplu onay hızlı ve tek haber", sure < 5000 && (await sonHaber(t)) === "57 istek yapıldı." && await t.js('VERI.dosyalar.at(-1).notlar.length===50'), [sure, await sonHaber(t)]);
    const binen = await t.js('(()=>{const l=[...document.querySelectorAll("#ogeler > .oge")].map(e=>[e.offsetLeft,e.offsetTop,e.offsetWidth,e.offsetHeight,e.classList.contains("not")]);let n=0;for(let i=0;i<l.length;i++)for(let j=i+1;j<l.length;j++){const a=l[i],b=l[j];if((a[4]||b[4])&&a[0]<b[0]+b[2]&&a[0]+a[2]>b[0]&&a[1]<b[1]+b[3]&&a[1]+a[3]>b[1])n++}return n})()');
    bak(g, ad + " notlar üst üste binmez", binen === 0, binen);
    await t.resim("toplu-tahta-" + en);
    await t.tik("#haber button"); await t.bekle(1500);
    bak(g, ad + " tek seferde geri alınır", await t.js('VERI.dosyalar.at(-1).notlar.length===0&&VERI.sureler.length===0&&VERI.dosyalar.at(-1).ipler.length===0'));
    // an existing note cannot be emptied (Mim hides the text of a note while he writes it)
    await t.js('VERI.ayarlar.mim="hareketsiz";ekranCiz()'); await t.bekle(600);
    await t.tik("[data-is=not]"); await t.bekle(300); await t.yaz("Kalacak not"); await t.tus("Enter"); await t.bekle(400);
    await t.js('document.querySelector("#ogeler .not").dispatchEvent(new MouseEvent("dblclick",{bubbles:true}))'); await t.bekle(200);
    await t.js('(()=>{const y=document.querySelector(".not.yaziliyor textarea");y.focus();y.value=""})()'); await t.tus("Enter"); await t.bekle(300);
    bak(g, ad + " boş not uyarır, kutu açık kalır", (await sonHaber(t)) === "Not boş olamaz. Silmek için Kaldır'ı kullanın." && await t.js('document.activeElement?.matches(".not.yaziliyor textarea")&&VERI.dosyalar.at(-1).notlar[0].metin==="Kalacak not"'));
    await t.tus("Escape"); await t.bekle(200); await t.tik("=Kaydet"); await t.bekle(300);
    bak(g, ad + " penceredeki Kaydet de boşu almaz", await t.js('!!document.querySelector(".not.yaziliyor")&&VERI.dosyalar.at(-1).notlar[0].metin==="Kalacak not"'));
    await t.js('document.querySelector(".not.yaziliyor textarea").value="Kalacak not"'); await t.tus("Escape"); await t.bekle(300);
    await bitir(g, t);
  }
  // an existing file: many documents open the list, one keeps the old way; connected, the message leaves by itself
  const t = await bas(g + "var", { oku: TAMAM(await tamVeri()) });
  await t.js('window.__k.claude.bagli=true;window.__k.sec=["C:/x/tek.pdf"];bilgisayardanSec("d1")'); await t.bekle(500);
  bak(g, "tek belgede bugünkü akış", await t.js('location.hash==="#kontrol?belge=g1"&&!document.querySelector("[data-is=listeye]")&&!VERI.dosyalar[0].toplu'));
  await t.js('belgeyiSil("g1")'); await t.git("#giris");
  await t.js('window.__k.sec=["C:/x/bir.pdf","C:/x/iki.pdf","C:/x/kod-ayni.pdf"];bilgisayardanSec("d1")'); await t.bekle(600);
  bak(g, "birden çok belgede liste, kutu işaretsiz", await t.js('location.hash==="#hazirla?dosya=d1"&&!document.querySelector("#hzMim").checked&&document.querySelectorAll(".hz-satir").length===3') && (await satirlar(t))[2].includes("Bu belge zaten var") && (await satirlar(t))[2].includes("Ayrı belge olarak ekle"), await satirlar(t));
  await t.tik(".hz-satir:last-child [data-is=yeniden]"); await t.bekle(500);
  bak(g, "aynı belge istenirse yine eklenir", (await AG(t, "belge_al")).at(-1)[2] === true && await t.js('VERI.dosyalar[0].toplu.length===3&&!VERI.dosyalar[0].topluHata.length'));
  await t.tik("#hzMim");
  for (const id of await t.js("VERI.dosyalar[0].toplu")) await tarandiOlayi(t, id);
  await t.tik("[data-is=hepsi]"); await t.bekle(1800);
  bak(g, "bağlıysa mesaj kendiliğinden bir kez gider", await t.js('location.hash==="#dosya?id=d1"&&!VERI.dosyalar[0].hazirla') && (await gonderilen(t)).length === 1, await gonderilen(t));
  await t.js("ekranCiz()"); await t.bekle(700);
  bak(g, "yeniden çizim yeniden göndermez", (await gonderilen(t)).length === 1);
  await bitir(g, t);
};

// ---------- a chat as a file ----------
G.sohbetcsv = async g => {
  for (const [en, boy] of [[1530, 720], [1024, 720]]) {
    const ad = en + "x" + boy, v = await sohbetVerisi(), d = v.dosyalar[0];
    d.sohbetler = [{ id: "s1", ad: "Eski bir konuşma ve oldukça uzun bir adı olan sohbet", zaman: "2026-12-24T10:00", dolu: 3, mesajlar: [
      { kim: "ben", metin: "Davacı {İsim|Akif Demirsoy} ⟦b:b1⟧ ne dedi?" },
      { kim: "yz", gercek: true, id: "m1", hal: "bitti", metin: ["**{İsim|Akif Demirsoy}** ifade verdi ⟦k:0⟧"], kaynaklar: [{ belge: "b1", satir: 4, sayfa: 4 }], istekler: [] }] }];
    d.acikSohbet = "s1";
    const t = await bas(g + en, { oku: TAMAM(v), metinler: { b1: BELGE_METNI }, en, boy });
    await t.git("#dosya?id=d1"); await t.bekle(400);
    await t.tik("#gecmis"); await t.bekle(200);
    bak(g, ad + " her sohbetin yanında indirme düğmesi", await t.js('(()=>{const m=document.querySelector(".menu.acilan"),b=m.querySelectorAll(".gecmis-indir"),r=m.getBoundingClientRect(),a=m.querySelector("button").getBoundingClientRect(),c=b[0]?.getBoundingClientRect();return b.length===1&&b[0].getAttribute("aria-label").includes("sohbeti indir")&&Math.abs(c.top-a.top)<2&&c.left>=a.right-1&&r.right<=innerWidth&&r.left>=0&&m.scrollWidth<=m.clientWidth})()'));
    await t.resim("gecmis-indir-" + en);
    await t.tus("ArrowDown"); await t.tus("Enter"); await t.bekle(300);
    const m = (await t.js("window.__k.csv"))[0];
    bak(g, ad + " klavyeyle iner: gerçek adlar, işaretsiz, okunur kaynak, eskide zaman boş", JSON.stringify(m) === JSON.stringify([
      { kim: "ben", zaman: "", kaynaklar: [], metin: "Davacı Akif Demirsoy @Tutanak ne dedi?" },
      { kim: "yz", zaman: "", kaynaklar: ["Tutanak, satır 4"], metin: "Akif Demirsoy ifade verdi" }]), m);
    bak(g, ad + " haber", (await sonHaber(t)) === "İndirildi: Sohbet.csv. İçinde gerçek adlar var.");
    await t.js('window.__k.csvSonuc={tamam:false,hata:"yazilamadi"}'); await t.tik("#gecmis"); await t.tik(".gecmis-indir"); await t.bekle(300);
    bak(g, ad + " yazılamadı", (await sonHaber(t)) === "Dosya yazılamadı. Excel'de açıksa kapatıp yeniden deneyin.");
    await t.js('window.__k.csvSonuc={tamam:false,vazgecildi:true};document.querySelector("#haber").hidden=true'); await t.tik("#gecmis"); await t.tik(".gecmis-indir"); await t.bekle(300);
    bak(g, ad + " vazgeçilince sessiz", (await sonHaber(t)) === "");
    await t.tik("#kutu textarea"); await t.yaz("Yeni soru"); await t.tus("Enter"); await t.bekle(700);
    bak(g, ad + " yeni mesaj ve cevapta zaman", await t.js('VERI.dosyalar[0].sohbetler[0].mesajlar.slice(-2).every(m=>/^2026-12-25 \\d\\d:\\d\\d$/.test(m.zaman))'), await t.js('VERI.dosyalar[0].sohbetler[0].mesajlar.slice(-2)'));
    await t.tik("[data-is=yeniSohbet]"); await t.bekle(200); await t.tik("#gecmis");
    bak(g, ad + " boş sohbette düğme yok", await t.js('document.querySelectorAll(".menu.acilan .gecmis-indir").length===1'));
    await bitir(g, t);
  }
};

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
