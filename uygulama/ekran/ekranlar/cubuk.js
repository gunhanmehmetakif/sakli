// The strip at the top of the window: icon, name, and the three window buttons. Windows' own title bar is removed by cubuk.py.
// It is drawn only inside the app window. When the computer does not support it, Python calls cubukKaldir() and Windows' bar stays.
const CUBUK_CIZIM = {
  kucult: '<path d="M1.5 6h9"/>',
  buyut: '<rect x="1.500" y="1.500" width="9" height="9" rx="2"/>',
  geri: '<rect x="1.500" y="3.500" width="7" height="7" rx="1.600"/><path d="M4 1.500h4.300a2.200 2.200 0 0 1 2.200 2.200v4.300"/>',
  kapat: '<path d="M2 2l8 8M10 2l-8 8"/>'
};
const cubukResmi = ad => `<svg viewBox="0 0 12 12" aria-hidden="true">${CUBUK_CIZIM[ad]}</svg>`;

function cubukCiz() {
  const e = document.createElement("div");
  e.className = "cubuk"; e.id = "cubuk";
  const dugme = (ad, yazi) => `<button type="button" tabindex="-1" data-cubuk="${ad}" aria-label="${yazi}">${cubukResmi(ad)}</button>`;
  e.innerHTML = `<img src="../logo/simge-kucuk.svg" alt=""><span class="cubuk-ad">Saklı</span>
    <div class="cubuk-dugmeler">${dugme("kucult", "Küçült")}${dugme("buyut", "Ekranı kapla")}${dugme("kapat", "Kapat")}</div>`;
  document.body.prepend(e);
  document.documentElement.classList.add("cubuklu");
}
function cubukKaldir() { $("#cubuk")?.remove(); document.documentElement.classList.remove("cubuklu"); }

// which button is under the pointer: the whole height counts, and "kapat" reaches the corner of the screen
function cubukDugmesi(e) {
  const kutu = $("#cubuk .cubuk-dugmeler")?.getBoundingClientRect();
  if (!kutu || !(e.clientY < kutu.bottom && e.clientX >= kutu.left)) return null;      // a click made by code has no place
  return [...document.querySelectorAll("[data-cubuk]")].find(d => e.clientX < d.getBoundingClientRect().right + 2) || $("[data-cubuk=kapat]");
}
function cubukIsaretle(dugme) { for (const d of document.querySelectorAll("[data-cubuk]")) d.classList.toggle("uzerinde", d === dugme); }

async function cubukBoyutu() {
  let buyuk = false;
  try { buyuk = await window.pywebview.api.buyuk_mu(); } catch { return; }
  const d = $("[data-cubuk=buyut]"); if (!d) return;
  d.innerHTML = cubukResmi(buyuk ? "geri" : "buyut"); d.setAttribute("aria-label", buyuk ? "Önceki boyut" : "Ekranı kapla");
}
function cubukBaslat() {
  if (!window.chrome?.webview) return;
  cubukCiz();
  // by place, not by target: while a window (dialog) is open the page behind it gets no clicks, but the app must still close
  // only a real press that starts and ends on the same button counts: a drag on the board also ends with a click
  let basilan = null;
  addEventListener("pointerdown", e => { basilan = e.isTrusted && !e.button ? cubukDugmesi(e) : null; }, true);
  addEventListener("click", e => {
    const d = e.isTrusted ? cubukDugmesi(e) : null; if (!d) return;
    const ayni = d === basilan; basilan = null; if (!ayni) return;
    e.preventDefault(); e.stopImmediatePropagation();
    window.pywebview?.api?.pencere?.(d.dataset.cubuk);
  }, true);
  addEventListener("mousemove", e => cubukIsaretle(cubukDugmesi(e)), true);
  document.documentElement.addEventListener("mouseleave", () => cubukIsaretle(null));
  addEventListener("blur", () => { cubukIsaretle(null); $("#cubuk")?.classList.add("arkada"); });
  addEventListener("focus", () => $("#cubuk")?.classList.remove("arkada"));
  addEventListener("resize", cubukBoyutu); addEventListener("pywebviewready", cubukBoyutu);
  cubukBoyutu();       // the bridge may have been ready before this file
}
