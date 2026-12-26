"""Tahtadaki resimler. Aslı özel veride durur; Claude yalnız izin verilen, temizlenmiş kopyayı görür.

  asillar/resimler/<id>.<uzantı>, <id>.json     -> özel veri
  dosya_<dosyaId>/resimler/<id>.png             -> izinli kopya: EXIF ve konum yok, en çok 1600 piksel
Resimde gizleme yoktur; izin penceresi bunu avukata söyler.
"""
import base64
import errno
import io
import os
import shutil
import uuid

from PIL import Image, ImageOps

from . import belgeler

UZANTILAR = (".png", ".jpg", ".jpeg", ".webp")
BICIMLER = ("PNG", "JPEG", "WEBP")
EN_BUYUK_DOSYA = 25 * 1024 * 1024
EN_COK_PIKSEL = 60_000_000  # a small file may unpack into a huge picture
EN_BUYUK_KENAR = 1600


def resimler():
    return os.path.join(belgeler.asillar(), "resimler")


def bilgi_yolu(resim_id):
    return os.path.join(resimler(), belgeler.denetle(resim_id) + ".json")


def bilgi_oku(resim_id):
    if not belgeler.gecerli(resim_id):
        return None
    return belgeler.json_oku(bilgi_yolu(resim_id))


def asil_yolu(resim_id, bilgi):
    return os.path.join(resimler(), resim_id + bilgi["uzanti"])


def kopya_yolu(dosya_id, resim_id):
    return os.path.join(belgeler.dosya_klasoru(dosya_id), "resimler", belgeler.denetle(resim_id) + ".png")


def ac(yol):
    """The decoded picture, turned upright and at most 1600 pixels. ValueError if it is not a sound picture."""
    try:
        with Image.open(yol) as resim:
            if resim.format not in BICIMLER or resim.width * resim.height > EN_COK_PIKSEL:
                raise ValueError("resim değil")
            duz = ImageOps.exif_transpose(resim)
            saydam = "A" in duz.getbands() or "transparency" in duz.info
            duz = duz.convert("RGBA" if saydam else "RGB")
    except (OSError, SyntaxError, Image.DecompressionBombError):
        raise ValueError("resim değil")
    duz.thumbnail((EN_BUYUK_KENAR, EN_BUYUK_KENAR))
    duz.info.clear()  # EXIF, place, colour profile: nothing is carried over
    return duz


def resim_al(yol, dosya_id):
    try:
        if not isinstance(yol, str) or not os.path.isfile(yol):
            return {"tamam": False, "hata": "bulunamadi"}
        uzanti = os.path.splitext(yol)[1].lower()
        if uzanti not in UZANTILAR:
            return {"tamam": False, "hata": "tur"}
        if os.path.getsize(yol) > EN_BUYUK_DOSYA:
            return {"tamam": False, "hata": "buyuk", "sinir": str(EN_BUYUK_DOSYA // (1024 * 1024)) + " MB"}
        belgeler.denetle(dosya_id)
        ac(yol)
        resim_id = "r" + uuid.uuid4().hex[:12]
        os.makedirs(resimler(), exist_ok=True)
        shutil.copyfile(yol, os.path.join(resimler(), resim_id + uzanti))
        belgeler.json_yaz(bilgi_yolu(resim_id), {"uzanti": uzanti, "dosyaId": dosya_id})
        return {"tamam": True, "id": resim_id}
    except ValueError:
        return {"tamam": False, "hata": "bozuk"}
    except OSError as hata:
        return {"tamam": False, "hata": "yer_yok" if hata.errno == errno.ENOSPC else "bulunamadi"}


def resim_oku(resim_id):
    """The picture as a data address for the screen."""
    try:
        bilgi = bilgi_oku(resim_id)
        if not bilgi:
            return {"tamam": False, "hata": "bulunamadi"}
        resim = ac(asil_yolu(resim_id, bilgi))
        bicim = "PNG" if resim.mode == "RGBA" else "JPEG"
        tampon = io.BytesIO()
        resim.save(tampon, bicim)
        veri = base64.b64encode(tampon.getvalue()).decode("ascii")
        return {"tamam": True, "veri": f"data:image/{bicim.lower()};base64,{veri}"}
    except ValueError:
        return {"tamam": False, "hata": "bozuk"}
    except OSError:
        return {"tamam": False, "hata": "bulunamadi"}


def resim_izni(dosya_id, resim_id, izin):
    """Writes or removes the copy the AI can read."""
    try:
        bilgi = bilgi_oku(resim_id)
        if not bilgi or bilgi["dosyaId"] != dosya_id:
            return {"tamam": False, "hata": "bulunamadi"}
        hedef = kopya_yolu(dosya_id, resim_id)
        if not izin:
            if os.path.exists(hedef):
                os.remove(hedef)
            return {"tamam": True}
        gecici = os.path.join(resimler(), resim_id + ".kopya")  # not in the folder that is checked as text
        ac(asil_yolu(resim_id, bilgi)).save(gecici, "PNG")
        os.makedirs(os.path.dirname(hedef), exist_ok=True)
        shutil.move(gecici, hedef)
        return {"tamam": True}
    except ValueError:
        return {"tamam": False, "hata": "bozuk"}
    except OSError:
        return {"tamam": False, "hata": "bulunamadi"}


def izinliler(dosya_id):
    """Ids of the pictures the AI can see now."""
    klasor = os.path.join(belgeler.dosya_klasoru(dosya_id), "resimler")
    if not os.path.isdir(klasor):
        return []
    return sorted(ad[:-4] for ad in os.listdir(klasor) if ad.endswith(".png"))


def resim_sil(resim_id):
    try:
        bilgi = bilgi_oku(resim_id)
        if not bilgi:
            return {"tamam": False}
        for yol in (kopya_yolu(bilgi["dosyaId"], resim_id), asil_yolu(resim_id, bilgi), bilgi_yolu(resim_id)):
            if os.path.exists(yol):
                os.remove(yol)
        return {"tamam": True}
    except (OSError, ValueError):
        return {"tamam": False}


def dosya_sil(dosya_id):
    """Pictures belong to one file and go with it."""
    for resim_id in dosya_resimleri(dosya_id):
        resim_sil(resim_id)


def dosya_resimleri(dosya_id):
    """Ids of the file's pictures. A locked record raises; a broken one tells nothing and is left out."""
    if not os.path.isdir(resimler()):
        return []
    sonuc = []
    for ad in os.listdir(resimler()):
        resim_id, uzanti = os.path.splitext(ad)
        if uzanti != ".json":
            continue
        try:
            bilgi = bilgi_oku(resim_id)
        except belgeler.BozukHatasi:
            continue
        if bilgi and bilgi.get("dosyaId") == dosya_id:
            sonuc.append(resim_id)
    return sonuc
