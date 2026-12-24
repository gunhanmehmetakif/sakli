// Local server of the team screen: serves this folder and stores the user's messages. Reachable only from this computer.
// node sunucu.mjs [port] [folder]
import { createServer } from "node:http"; import { readFileSync, writeFileSync, existsSync, statSync } from "node:fs"; import { join, extname, resolve, sep, dirname } from "node:path"; import { fileURLToPath } from "node:url";
const PORT = Number(process.argv[2]) || 4180, KOK = resolve(process.argv[3] || dirname(fileURLToPath(import.meta.url))), DEPO = join(KOK, "ekip", "sen.js");
const TURLER = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".png": "image/png", ".svg": "image/svg+xml", ".css": "text/css; charset=utf-8" };
const ADRESLER = [`127.0.0.1:${PORT}`, `localhost:${PORT}`];
const oku = () => existsSync(DEPO) ? JSON.parse(readFileSync(DEPO, "utf8").replace(/^SEN\(|\)\s*$/g, "")) : [];

function kaydet(govde) {
  const { metin, etiketler } = JSON.parse(govde);
  if (typeof metin !== "string" || !metin.trim() || metin.length > 4000) return null;
  const liste = oku(), m = { no: liste.length + 1, zaman: new Date().toISOString(), metin: metin.trim(), etiketler: (Array.isArray(etiketler) ? etiketler : []).filter(e => /^[a-z]+-[a-z]+-\d+$/.test(e)).slice(0, 20) };
  writeFileSync(DEPO, `SEN(${JSON.stringify([...liste, m], null, 1)})`);
  console.log("EKRAN MESAJI " + JSON.stringify(m));
  return m;
}

createServer((istek, cevap) => {
  const bitir = (kod, tur, veri) => { cevap.writeHead(kod, { "Content-Type": tur, "Cache-Control": "no-store" }); cevap.end(veri); };
  if (!ADRESLER.includes(istek.headers.host)) return bitir(403, "text/plain", "");
  if (istek.method === "POST" && istek.url === "/mesaj") {
    // Other web pages must not be able to write here.
    if (!ADRESLER.some(a => istek.headers.origin === "http://" + a)) return bitir(403, "text/plain", "");
    let govde = ""; istek.setEncoding("utf8");
    istek.on("data", p => { govde += p; if (govde.length > 20000) istek.destroy(); });
    istek.on("end", () => { let m = null; try { m = kaydet(govde); } catch {} bitir(m ? 200 : 400, "application/json", JSON.stringify(m)); });
    return;
  }
  let yol; try { yol = resolve(KOK, "." + decodeURIComponent(istek.url.split("?")[0])); } catch { return bitir(400, "text/plain", ""); }
  if (yol === KOK) yol = join(KOK, "index.html");
  if (!yol.startsWith(KOK + sep) || !existsSync(yol) || !statSync(yol).isFile()) {
    // Missing team files are normal: they have not been delivered yet.
    return yol.startsWith(join(KOK, "ekip") + sep) ? bitir(200, TURLER[".js"], "") : bitir(404, "text/plain", "yok");
  }
  bitir(200, TURLER[extname(yol)] || "application/octet-stream", readFileSync(yol));
}).listen(PORT, "127.0.0.1", () => console.log(`HAZIR http://127.0.0.1:${PORT}`));
