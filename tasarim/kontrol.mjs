// Checks one team file: node kontrol.mjs ekip/marka-1.js
import { readFileSync, existsSync } from "node:fs";
const KONULAR = ["ad", "karakter", "yon", "logo", "ikon", "sayfa", "ozellik", "widget", "animasyon"];
const hatalar = [];
let veri = null;
new Function("EKIP", readFileSync(process.argv[2], "utf8"))(v => { veri = v; });
if (!veri) hatalar.push("EKIP(...) çağrısı yok");
for (const m of veri?.mesajlar || []) if (!m.metin) hatalar.push("metinsiz mesaj");
for (const f of veri?.fikirler || []) {
  if (!f.id?.startsWith(veri.uye + "-")) hatalar.push(`${f.id}: id üye adıyla başlamalı`);
  if (!KONULAR.includes(f.konu)) hatalar.push(`${f.id}: konu geçersiz (${f.konu})`);
  if (!f.ad || !f.ozet) hatalar.push(`${f.id}: ad veya özet eksik`);
  if (f.svg && !/^\s*<svg[^>]*xmlns=/.test(f.svg)) hatalar.push(`${f.id}: svg xmlns eksik`);
  if (f.svg && /<script|<foreignObject/i.test(f.svg)) hatalar.push(`${f.id}: svg içinde yasak öğe`);
  for (const yol of [f.gorsel, f.ornek]) if (yol && !existsSync(new URL(yol, import.meta.url))) hatalar.push(`${f.id}: dosya yok ${yol}`);
}
for (const o of veri?.oylar || []) if (!o.fikir || !(o.puan >= 1 && o.puan <= 5)) hatalar.push(`oy geçersiz: ${o.fikir}`);
console.log(hatalar.length ? "HATA\n" + hatalar.join("\n") : `TAMAM: ${veri.mesajlar?.length || 0} mesaj, ${veri.fikirler?.length || 0} fikir, ${veri.oylar?.length || 0} oy`);
process.exit(hatalar.length ? 1 : 0);
