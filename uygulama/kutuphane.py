"""Kütüphane: kanun metinleri, ana kayıttan ayrı, veri klasöründe kanun başına bir dosya.

  kutuphane/<kanunId>.json   metnin satırları; kanunun adı ve tarihi ekranın kaydında durur
"""
import os

from . import belgeler, kayit

UZANTILAR = (".txt", ".pdf", ".docx")


def klasor():
    return kayit.yol("kutuphane")


def dosya_yolu(kimlik):
    return os.path.join(klasor(), belgeler.denetle(kimlik) + ".json")


def satirlar_oku(kimlik):
    """None only if there is no file. A locked or broken one raises OkunamadiHatasi."""
    satirlar = belgeler.json_oku(dosya_yolu(kimlik))
    if satirlar is not None and not belgeler.satir_listesi_mi(satirlar):
        raise belgeler.BozukHatasi("dosya bozuk")
    return satirlar


def oku():
    """{id: lines}. A file that cannot be read gives None: it is not an empty text."""
    sonuc = {}
    if not os.path.isdir(klasor()):
        return sonuc
    for ad in os.listdir(klasor()):
        kimlik, uzanti = os.path.splitext(ad)
        if uzanti != ".json" or not belgeler.gecerli(kimlik):
            continue
        try:
            sonuc[kimlik] = satirlar_oku(kimlik)
        except belgeler.OkunamadiHatasi:
            sonuc[kimlik] = None
    return sonuc


def yaz(kimlik, satirlar):
    if not belgeler.gecerli(kimlik) or not belgeler.satir_listesi_mi(satirlar):
        return {"tamam": False}
    try:
        os.makedirs(klasor(), exist_ok=True)
        belgeler.json_yaz(dosya_yolu(kimlik), satirlar)
    except (OSError, ValueError):
        return {"tamam": False}
    return {"tamam": True}


def sil(kimlik):
    if not belgeler.gecerli(kimlik):
        return {"tamam": False}
    try:
        if os.path.exists(dosya_yolu(kimlik)):
            os.remove(dosya_yolu(kimlik))
    except OSError:
        return {"tamam": False}
    return {"tamam": True}


def dosyadan(yol):
    """The text of a TXT, PDF or Word file, read without the models. The error codes are those of belge_al."""
    from sansurleme.belge import belge_ac, belge_kapat  # the file libraries are loaded only when needed
    try:
        if not isinstance(yol, str) or not os.path.isfile(yol):
            return {"tamam": False, "hata": "bulunamadi"}
        ad, uzanti = os.path.splitext(os.path.basename(yol))
        uzanti = uzanti.lower()
        if uzanti in belgeler.ESKI_BICIMLER:
            return {"tamam": False, "hata": "eski_bicim", "uzanti": uzanti}
        if uzanti not in UZANTILAR:
            return {"tamam": False, "hata": "tur", "uzanti": uzanti}
        boyut = os.path.getsize(yol)
        if boyut == 0:
            return {"tamam": False, "hata": "bos"}
        if boyut > belgeler.EN_BUYUK_DOSYA:
            return {"tamam": False, "hata": "buyuk", "sinir": str(belgeler.EN_BUYUK_DOSYA // (1024 * 1024)) + " MB"}
        acik = belge_ac(yol)
    except OSError:
        return {"tamam": False, "hata": "bulunamadi"}
    except ValueError as hata:
        return {"tamam": False, "hata": "yazi_yok" if "yazı yok" in str(hata) else "bozuk"}
    satirlar = [satir.strip() for satir in acik["metin"].split("\n") if satir.strip()]
    belge_kapat(acik)
    return {"tamam": True, "ad": ad, "satirlar": satirlar}
