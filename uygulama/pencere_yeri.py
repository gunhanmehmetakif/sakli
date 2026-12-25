"""Pencere son bırakıldığı yerde ve büyüklükte açılır; ilk açılışta ekranın ortasında.

Kayıt: veri klasöründeki pencere.json -> {"sol", "ust", "en", "boy", "buyuk"}. Sayılar gerçek ekran pikselidir.
"""
import ctypes
import json
import os
from ctypes import wintypes

from . import kayit

DOSYA = "pencere.json"
EN_YAKIN_EKRAN = 2                   # MONITOR_DEFAULTTONEAREST
SWP_YERINDE = 0x0014                 # keep the order, do not activate
GERI_DONUNCE_BUYUK = 2               # WPF_RESTORETOMAXIMIZED

user32 = ctypes.WinDLL("user32")


class EkranBilgisi(ctypes.Structure):
    _fields_ = [("boyut", wintypes.DWORD), ("ekran", wintypes.RECT), ("alan", wintypes.RECT), ("bayrak", wintypes.DWORD)]


class Yerlesim(ctypes.Structure):
    _fields_ = [("boyut", wintypes.UINT), ("bayrak", wintypes.UINT), ("durum", wintypes.UINT),
                ("kucuk", wintypes.POINT), ("buyuk", wintypes.POINT), ("normal", wintypes.RECT)]


user32.MonitorFromRect.argtypes = [ctypes.POINTER(wintypes.RECT), wintypes.DWORD]
user32.MonitorFromRect.restype = wintypes.HANDLE
user32.GetMonitorInfoW.argtypes = [wintypes.HANDLE, ctypes.POINTER(EkranBilgisi)]
user32.GetWindowRect.argtypes = [wintypes.HWND, ctypes.POINTER(wintypes.RECT)]
user32.GetWindowPlacement.argtypes = [wintypes.HWND, ctypes.POINTER(Yerlesim)]
user32.SetWindowPos.argtypes = [wintypes.HWND, wintypes.HWND] + [ctypes.c_int] * 4 + [wintypes.UINT]
user32.IsZoomed.argtypes = [wintypes.HWND]
user32.IsIconic.argtypes = [wintypes.HWND]


def sigdir(yer, alan):
    """(sol, üst, en, boy) -> aynı yer, ekranın dışına taşmadan. alan: ekranın görev çubuğu dışında kalanı."""
    sol, ust, en, boy = yer
    en, boy = min(en, alan[2]), min(boy, alan[3])
    sol = max(alan[0], min(sol, alan[0] + alan[2] - en))
    ust = max(alan[1], min(ust, alan[1] + alan[3] - boy))
    return sol, ust, en, boy


def ortala(en, boy, alan):
    return sigdir((alan[0] + (alan[2] - en) // 2, alan[1] + (alan[3] - boy) // 2, en, boy), alan)


def dortlu(kutu):
    return kutu.left, kutu.top, kutu.right - kutu.left, kutu.bottom - kutu.top


def ekran_alanlari(yer):
    """Yere en yakın ekranın (bütünü, kullanılabilir alanı)."""
    kutu = wintypes.RECT(yer[0], yer[1], yer[0] + yer[2], yer[1] + yer[3])
    bilgi = EkranBilgisi(boyut=ctypes.sizeof(EkranBilgisi))
    user32.GetMonitorInfoW(user32.MonitorFromRect(ctypes.byref(kutu), EN_YAKIN_EKRAN), ctypes.byref(bilgi))
    return dortlu(bilgi.ekran), dortlu(bilgi.alan)


def oku():
    """Kayıtlı yer ya da None (yok, bozuk veya anlamsız)."""
    try:
        with open(kayit.yol(DOSYA), "r", encoding="utf-8") as f:
            k = json.load(f)
        yer = tuple(int(k[ad]) for ad in ("sol", "ust", "en", "boy"))
        if yer[2] < 200 or yer[3] < 200:
            return None
        return yer, bool(k["buyuk"])
    except (OSError, ValueError, KeyError, TypeError):
        return None


def simdiki(tutamak):
    """(tam ekran değilkenki yeri, tam ekran mı)."""
    if not user32.IsZoomed(tutamak) and not user32.IsIconic(tutamak):
        kutu = wintypes.RECT()
        user32.GetWindowRect(tutamak, ctypes.byref(kutu))
        return dortlu(kutu), False
    y = Yerlesim(boyut=ctypes.sizeof(Yerlesim))
    user32.GetWindowPlacement(tutamak, ctypes.byref(y))
    sol, ust, en, boy = dortlu(y.normal)
    ekran, alan = ekran_alanlari((sol, ust, en, boy))
    # Windows counts this place from the usable area, not from the corner of the screen
    yer = (sol + alan[0] - ekran[0], ust + alan[1] - ekran[1], en, boy)
    return yer, bool(user32.IsZoomed(tutamak) or y.bayrak & GERI_DONUNCE_BUYUK)


def kaydet(pencere):
    """Kapanırken çağrılır; yazılamazsa pencere yine kapanır."""
    try:
        (sol, ust, en, boy), buyuk = simdiki(pencere.native.Handle.ToInt64())
        kayit.dosya_yaz(kayit.veri_klasoru(), DOSYA,
                        json.dumps({"sol": sol, "ust": ust, "en": en, "boy": boy, "buyuk": buyuk}))
    except Exception:
        pass


def koy(pencere):
    """Pencere görünmeden önce çağrılır."""
    from System.Windows.Forms import FormStartPosition, FormWindowState

    tutamak = pencere.native.Handle.ToInt64()
    pencere.native.StartPosition = FormStartPosition.Manual
    kayitli = oku()
    if kayitli:
        yer, buyuk = kayitli
        yer = sigdir(yer, ekran_alanlari(yer)[1])
    else:
        kutu = wintypes.RECT()
        user32.GetWindowRect(tutamak, ctypes.byref(kutu))
        _, _, en, boy = dortlu(kutu)
        yer, buyuk = ortala(en, boy, ekran_alanlari((0, 0, en, boy))[1]), False
    user32.SetWindowPos(tutamak, None, *yer, SWP_YERINDE)
    if buyuk:
        pencere.native.WindowState = FormWindowState.Maximized
