"""Kendi başlık çubuğumuz: Windows'un çubuğunu kaldırır, yerine ekrandaki şerit (cubuk.js) geçer.

Pencerenin çerçevesi kalır; gölge, kenardan boyutlandırma ve ekrana yaslama Windows'undur.
Şeridin boş yerini "başlık" sayan WebView2'dir (CSS: app-region: drag).
"""
import ctypes
from ctypes import wintypes

WM_CLOSE = 0x0010
WM_WINDOWPOSCHANGED = 0x0047
WM_NCCALCSIZE = 0x0083
WM_SYSCOMMAND = 0x0112
SC_KUCULT, SC_BUYUT, SC_GERI = 0xF020, 0xF030, 0xF120
KENAR_Y, KENAR_EK = 33, 92           # SM_CYSIZEFRAME, SM_CXPADDEDBORDER
SWP_YALNIZ_CERCEVE = 0x0037          # frame changed; size, place, order stay
SWP_YERINDE = 0x0014                 # keep the order, do not activate

user32 = ctypes.WinDLL("user32")
comctl32 = ctypes.WinDLL("comctl32")
SAYI = ctypes.c_ssize_t
ISLEM = ctypes.WINFUNCTYPE(SAYI, wintypes.HWND, wintypes.UINT, ctypes.c_size_t, SAYI,
                           ctypes.c_size_t, ctypes.c_size_t)
comctl32.DefSubclassProc.argtypes = [wintypes.HWND, wintypes.UINT, ctypes.c_size_t, SAYI]
comctl32.DefSubclassProc.restype = SAYI
comctl32.SetWindowSubclass.argtypes = [wintypes.HWND, ISLEM, ctypes.c_size_t, ctypes.c_size_t]
user32.PostMessageW.argtypes = [wintypes.HWND, wintypes.UINT, ctypes.c_size_t, SAYI]
user32.GetWindowRect.argtypes = [wintypes.HWND, ctypes.POINTER(wintypes.RECT)]
user32.SetWindowPos.argtypes = [wintypes.HWND, wintypes.HWND] + [ctypes.c_int] * 4 + [wintypes.UINT]
user32.GetDpiForWindow.argtypes = [wintypes.HWND]
user32.IsZoomed.argtypes = [wintypes.HWND]
user32.IsIconic.argtypes = [wintypes.HWND]

normaldi = {}                         # window -> was it neither maximized nor minimized


def pencere_yeri(pencere):
    yer = wintypes.RECT()
    user32.GetWindowRect(pencere, ctypes.byref(yer))
    return yer.left, yer.top, yer.right - yer.left, yer.bottom - yer.top


def ust_pay(pencere):
    """A maximized window hangs over the screen by its frame; the strip must not."""
    if not user32.IsZoomed(pencere):
        return 0
    dpi = user32.GetDpiForWindow(pencere)
    return user32.GetSystemMetricsForDpi(KENAR_Y, dpi) + user32.GetSystemMetricsForDpi(KENAR_EK, dpi)


@ISLEM
def pencere_islemi(pencere, mesaj, w, l, _no, _veri):
    if mesaj == WM_NCCALCSIZE and w:
        # Windows takes away the frame and its title bar; we give the top back
        alan = ctypes.cast(l, ctypes.POINTER(wintypes.RECT))
        ust = alan[0].top
        sonuc = comctl32.DefSubclassProc(pencere, mesaj, w, l)
        alan[0].top = ust + ust_pay(pencere)
        return sonuc
    if mesaj == WM_WINDOWPOSCHANGED:
        # coming back from full screen WinForms adds the height of the bar we removed
        yer = pencere_yeri(pencere)
        normal = not user32.IsZoomed(pencere) and not user32.IsIconic(pencere)
        geri_dondu = normal and not normaldi.get(pencere, True)
        normaldi[pencere] = normal
        sonuc = comctl32.DefSubclassProc(pencere, mesaj, w, l)
        if geri_dondu and pencere_yeri(pencere) != yer:
            user32.SetWindowPos(pencere, None, *yer, SWP_YERINDE)
        return sonuc
    return comctl32.DefSubclassProc(pencere, mesaj, w, l)


def tutamak(pencere):
    return pencere.native.Handle.ToInt64()


def hazirla(pencere):
    """Pencere görünmeden önce çağrılır. Desteklenmiyorsa Windows'un çubuğu kalır, ekrandaki şerit kaldırılır."""
    def webview_hazir(kaynak, bilgi):
        try:
            kaynak.CoreWebView2.Settings.IsNonClientRegionSupportEnabled = True
            if not comctl32.SetWindowSubclass(tutamak(pencere), pencere_islemi, 1, 0):
                raise OSError("SetWindowSubclass")
            user32.SetWindowPos(tutamak(pencere), None, 0, 0, 0, 0, SWP_YALNIZ_CERCEVE)
        except Exception:
            pencere.events.loaded += lambda: pencere.evaluate_js("cubukKaldir()")

    pencere.native.browser.webview.CoreWebView2InitializationCompleted += webview_hazir


def komut(pencere, ad):
    """The strip's buttons: kucult, buyut (or back), kapat."""
    h = tutamak(pencere)
    if ad == "kucult":
        user32.PostMessageW(h, WM_SYSCOMMAND, SC_KUCULT, 0)
    if ad == "buyut":
        user32.PostMessageW(h, WM_SYSCOMMAND, SC_GERI if user32.IsZoomed(h) else SC_BUYUT, 0)
    if ad == "kapat":
        user32.PostMessageW(h, WM_CLOSE, 0, 0)


def buyuk_mu(pencere):
    return bool(user32.IsZoomed(tutamak(pencere)))
