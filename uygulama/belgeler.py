"""Gerçek belgeler: aslını saklar, gizli metnini yazar, gizli kopyasını indirir.

Düzen (veri klasörünün içinde):
  asillar/<id>/                    asil.uzanti, bilgi.json, metin.json   -> özel veri
  asillar/havuz_<dosyaId>.json     dosyanın etiket sözlüğü               -> özel veri
  Claude'un klasörü (kayit.beyin_klasoru):
  dosya_<dosyaId>/belgeler/        <id>.txt                              -> yalnız gizli metin

Klasör ve dosya adlarında yalnız harf ve numara vardır.
"""
import errno
import hashlib
import json
import os
import re
import shutil
import threading
import time
import uuid

from sansurleme.kurallar import rakamlar
from sansurleme.maskeleme import (SAYI_TURLERI, acik_deseni, arama_dizini, bilinenleri_ekle, bos_havuz, cakismalari_coz,
                                  degistir, dizinde_bul, dokunanlar, duz, etiketle as etiket_ver, gecebilir_mi, havuza_ekle,
                                  kimlik as deger_kimligi, kok, satirlara_bol, son_kapi)

from . import kayit

KILIT = threading.RLock()
KIMLIK = re.compile(r"[A-Za-z0-9_-]{1,64}")
ISARET = re.compile(r"\{([^{}|]+)\|([^{}]*)\}")
BICIMLER = {".pdf": "pdf", ".docx": "doc", ".xlsx": "xls", ".csv": "csv", ".txt": "txt"}
ESKI_BICIMLER = (".doc", ".xls")
EN_BUYUK_DOSYA = 50 * 1024 * 1024
BOS_YER_PAYI = 50 * 1024 * 1024
TUR_ADLARI = {"KISI": "İsim", "KURUM": "Kurum", "YER": "Yer", "ADRES": "Adres", "TC": "Kimlik numarası",
              "TELEFON": "Telefon", "EPOSTA": "E-posta", "IBAN": "Hesap numarası", "PLAKA": "Plaka",
              "DOGUM": "Doğum tarihi", "DOSYANO": "Dava numarası", "NUMARA": "Diğer", "DIGER": "Diğer"}
TUR_KODLARI = {ad: tur for tur, ad in TUR_ADLARI.items()}
OkunamadiHatasi = kayit.OkunamadiHatasi


class BozukHatasi(OkunamadiHatasi):
    """The file opens but its content is broken: waiting does not help."""


# ---- işaretli metin: {Tür|değer} ----

def suslu_gizle(metin):
    return metin.replace("{", "｛").replace("}", "｝")


def suslu_ac(metin):
    return metin.replace("｛", "{").replace("｝", "}")


def isaretle(metin, bulunan):
    """(metin, bulunan) -> ekrandaki satır listesi. Bir işaret satır sonunu aşmaz."""
    metin = suslu_gizle(metin)
    parcalar, yer = [], 0
    for bas, son, tur in cakismalari_coz(bulunan):
        for e in re.finditer(r"[^\n]+", metin[bas:son]):
            ilk, bitis = bas + e.start(), bas + e.end()
            parcalar += [metin[yer:ilk], "{" + TUR_ADLARI.get(tur, "Diğer") + "|" + metin[ilk:bitis] + "}"]
            yer = bitis
    return ("".join(parcalar) + metin[yer:]).split("\n")


def tur_kodu(ad, deger):
    if ad == "Diğer" and len(rakamlar(deger)) >= 6:
        return "NUMARA"  # a long number stays a number, so that the last check looks for it
    if ad == "Diğer":
        return "DIGER"
    return TUR_KODLARI.get(ad, "DIGER")


def coz(satirlar):
    """Satır listesi -> (düz metin, [(başlangıç, bitiş, tür)])."""
    isaretli = "\n".join(satirlar)
    parcalar, bulunan, yer, uzunluk = [], [], 0, 0
    for e in ISARET.finditer(isaretli):
        once, deger = isaretli[yer:e.start()], e.group(2)
        bas = uzunluk + len(once)
        if deger:
            bulunan.append((bas, bas + len(deger), tur_kodu(e.group(1), deger)))
        parcalar += [once, deger]
        uzunluk = bas + len(deger)
        yer = e.end()
    return suslu_ac("".join(parcalar) + isaretli[yer:]), bulunan


def gizle(satirlar, acik, havuz):
    """Gizlenecek her yere havuzdan etiket verir; açılan değerlere dokunmaz."""
    metin, isaretler = coz(satirlar)
    aciklar = {suslu_ac(deger) for deger in acik}
    gizlenecek = [b for b in isaretler if metin[b[0]:b[1]] not in aciklar]
    degisimler, sozluk = etiket_ver(metin, satirlara_bol(metin, gizlenecek), havuz)
    etiketler = {}
    for bas, son, _ in gizlenecek:
        dokunan = dokunanlar(degisimler, bas, son)
        if dokunan:
            etiketler.setdefault(suslu_gizle(metin[bas:son]), dokunan[0][2].strip("[]"))
    return {"metin": degistir(metin, degisimler), "degisimler": degisimler, "sozluk": sozluk,
            "acilanlar": acilanlari_bul(metin, isaretler, aciklar, havuz), "etiketler": etiketler}


def acilanlari_bul(metin, isaretler, aciklar, havuz):
    """[(tür, değer)]: avukatın açtıkları, son denetimin beklediği biçimde."""
    acilanlar = [(tur, metin[bas:son]) for bas, son, tur in isaretler if metin[bas:son] in aciklar]
    for etiket, deger in havuz["sozluk"].items():  # the same value may have another type in the pool
        if deger in aciklar:
            acilanlar.append((havuz["turler"][kok(etiket)], deger))
    return acilanlar


def acik_kalan(gizli_metin, havuz, acilanlar):
    """Son denetim: açık kalan değer ya da None."""
    etiket = son_kapi(gizli_metin, havuz, acilanlar)
    return None if etiket is None else suslu_gizle(havuz["sozluk"][etiket])


# ---- eski belgeler ----

def denetlenen_yerler(metin, havuz):
    """Son denetimin havuzdaki bir değeri bulacağı yerler."""
    duz_metin = duz(metin)
    dizin = arama_dizini(duz_metin)
    yerler = []
    for etiket, deger in havuz["sozluk"].items():
        tur = havuz["turler"][kok(etiket)]
        tam_ad = tur == "KISI" and " " in deger_kimligi(tur, deger)
        if tam_ad or tur in SAYI_TURLERI or tur == "EPOSTA":
            yerler += [(e.start(), e.end(), tur) for e in dizinde_bul(duz_metin, tur, deger, dizin, False)]
    return yerler


def gecebilenler(metin, havuz):
    """The part of the pool whose values may be in this text. Searching all of a big pool is slow."""
    duz_metin = duz(metin)
    rakam_metni = rakamlar(duz_metin)
    sozluk = {}
    for etiket, deger in havuz["sozluk"].items():
        if gecebilir_mi(havuz["turler"][kok(etiket)], deger, duz_metin, rakam_metni):
            sozluk[etiket] = deger
    return {"sozluk": sozluk, "turler": havuz["turler"]}


def eksik_isaretler(satirlar, acik, havuz):
    """Havuzdaki bir değer belgede açık kalmışsa yeni satır listesi, yoksa None."""
    metin, isaretler = coz(satirlar)
    havuz = gecebilenler(metin, havuz)
    aciklar = {suslu_ac(deger) for deger in acik}
    gizliler = [b for b in isaretler if metin[b[0]:b[1]] not in aciklar]
    duz_metin = duz(metin)
    izinli = [e.span() for tur, deger in acilanlari_bul(metin, isaretler, aciklar, havuz)
              for e in re.finditer(acik_deseni(tur, deger), duz_metin)]
    kapali = izinli + [(bas, son) for bas, son, _ in gizliler]
    adaylar = bilinenleri_ekle(metin, gizliler, havuz) + denetlenen_yerler(metin, havuz)
    yeni = [(bas, son, tur) for bas, son, tur in adaylar if not any(x <= bas and son <= y for x, y in kapali)]
    if not yeni:
        return None
    return isaretle(metin, cakismalari_coz(isaretler + cakismalari_coz(yeni)))


def yeniden_denetle(kimlik, dosya_id):
    """Dosyadaki onaylı belgeye yeni değerleri uygular. (satırlar, {dosya id: etiketler}) ya da None."""
    bilgi = bilgi_oku(kimlik)
    if not bilgi or dosya_id not in bilgi["dosyalar"]:
        return None
    satirlar = json_oku(os.path.join(belge_klasoru(kimlik), "metin.json"))
    if satirlar is None:
        return None
    acik = bilgi.get("acik", [])
    once, degisti = satirlar, False
    for diger_id in bilgi["dosyalar"]:
        sonraki = eksik_isaretler(satirlar, acik, havuz_oku(diger_id)[0])
        if sonraki is not None:
            satirlar, degisti = sonraki, True
    if not degisti:
        return None
    hazir = []
    for diger_id in bilgi["dosyalar"]:
        havuz, kayitlar = havuz_oku(diger_id)
        sonuc = gizle(satirlar, acik, havuz)
        if acik_kalan(sonuc["metin"], havuz, sonuc["acilanlar"]) is not None:
            raise ValueError("açık kaldı")  # the old copy stays as it was, the lawyer is told
        hazir.append((diger_id, kayitlar + havuz["yeni"], sonuc))
    gizli_yaz(kimlik, hazir)
    if satirlar == once:  # every place was marked already: saying "changed" would make the files call each other forever
        return None
    # last: if we are cut off before this, the next approval finds the value again
    json_yaz(os.path.join(belge_klasoru(kimlik), "metin.json"), satirlar)
    return satirlar, {diger_id: sonuc["etiketler"] for diger_id, _, sonuc in hazir}


def eskileri_denetle(onaylanan, dosya_idler, etiketler):
    """({belge id: yeni satırlar}, [düzeltilemeyen belge id]). Yeni etiketler etiketler'e eklenir.

    Değişen belge başka dosyadaysa o dosyaya da bakılır.
    """
    degisen, bakilacak, bekleyen = {}, [], list(dosya_idler)
    while bekleyen:
        dosya_id = bekleyen.pop(0)
        for kimlik in belge_kimlikleri():
            if kimlik == onaylanan:
                continue
            try:
                sonuc = yeniden_denetle(kimlik, dosya_id)
            except Exception:  # this one stays as it was; the approval itself is done
                if kimlik not in bakilacak:
                    bakilacak.append(kimlik)
                continue
            if sonuc:
                degisen[kimlik] = sonuc[0]
                bekleyen += [diger for diger in sonuc[1] if diger != dosya_id]
                for diger_id in sonuc[1]:
                    etiketler.setdefault(diger_id, {}).update(sonuc[1][diger_id])
    return degisen, bakilacak


# ---- yerler ----

def gecerli(kimlik):
    return isinstance(kimlik, str) and KIMLIK.fullmatch(kimlik) is not None


def denetle(kimlik):
    if not gecerli(kimlik):
        raise ValueError("geçersiz kimlik")
    return kimlik


def asillar():
    return kayit.yol("asillar")


def belge_klasoru(kimlik):
    return os.path.join(asillar(), denetle(kimlik))


def havuz_yolu(dosya_id):
    return os.path.join(asillar(), "havuz_" + denetle(dosya_id) + ".json")


def dosya_klasoru(dosya_id):
    return os.path.join(kayit.beyin_klasoru(), "dosya_" + denetle(dosya_id))


def json_oku(yol):
    """None only if there is no file. A locked or broken one raises OkunamadiHatasi."""
    for deneme in range(3):
        try:
            with open(yol, "r", encoding="utf-8") as f:
                nesne = json.load(f)
            break
        except FileNotFoundError:
            return None
        except OSError:
            if deneme == 2:
                raise OkunamadiHatasi("dosya okunamadı") from None
            time.sleep(0.05)
        except ValueError:
            raise BozukHatasi("dosya bozuk") from None
    if nesne is None:
        raise BozukHatasi("dosya bozuk")
    return nesne


def json_yaz(yol, nesne):
    kayit.dosya_yaz(os.path.dirname(yol), os.path.basename(yol), kayit.json_metni(nesne))


def bilgi_oku(kimlik):
    if not gecerli(kimlik):
        return None
    return json_oku(os.path.join(belge_klasoru(kimlik), "bilgi.json"))


def bilgi_yaz(kimlik, bilgi):
    json_yaz(os.path.join(belge_klasoru(kimlik), "bilgi.json"), bilgi)


def asil_yolu(kimlik, bilgi):
    return os.path.join(belge_klasoru(kimlik), "asil" + bilgi["uzanti"])


def belge_kimlikleri():
    if not os.path.isdir(asillar()):
        return []
    return [ad for ad in os.listdir(asillar()) if os.path.isdir(os.path.join(asillar(), ad))]


def havuz_kayitlari(dosya_id):
    kayitlar = json_oku(havuz_yolu(dosya_id))
    return [] if kayitlar is None else kayitlar


def havuz_oku(dosya_id):
    """(havuz, kayıtlı etiketler). dosyaId boşsa boş havuz."""
    havuz = bos_havuz()
    if not dosya_id:
        return havuz, []
    kayitlar = havuz_kayitlari(dosya_id)  # an unreadable pool is an error: an empty one would change the labels
    for kayit_ in kayitlar:
        havuza_koy(havuz, *kayit_)
    return havuz, kayitlar


def havuza_koy(havuz, etiket, tur, kim, deger):
    havuza_ekle(havuz, etiket, tur, kim, deger)
    if tur == "KISI" and kim:  # after a merge a writing may name its person on its own
        havuz["numaralar"].setdefault((tur, deger_kimligi(tur, kim)), etiket.strip("[]").split("_YAZIM_")[0])


def yedek_yolu(dosya_id):
    """The pools from before the merges of two people."""
    return os.path.join(asillar(), "havuz_" + denetle(dosya_id) + "_yedek.json")


# ---- belge alma ve tarama ----

def dosya_ozeti(yol):
    with open(yol, "rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def belge_al(yol, zorla=False, dosya_id=""):
    """Aslını kendi klasörüne kopyalar. {tamam, id, ad, bicim, boyut} ya da {tamam: False, hata}."""
    try:
        if not isinstance(yol, str) or not os.path.isfile(yol):
            return {"tamam": False, "hata": "bulunamadi"}
        ad, uzanti = os.path.splitext(os.path.basename(yol))
        uzanti = uzanti.lower()
        if uzanti in ESKI_BICIMLER:
            return {"tamam": False, "hata": "eski_bicim", "uzanti": uzanti}
        if uzanti not in BICIMLER:
            return {"tamam": False, "hata": "tur", "uzanti": uzanti}
        boyut = os.path.getsize(yol)
        if boyut == 0:
            return {"tamam": False, "hata": "bos"}
        if boyut > EN_BUYUK_DOSYA:
            return {"tamam": False, "hata": "buyuk", "sinir": str(EN_BUYUK_DOSYA // (1024 * 1024)) + " MB"}
        ozet = dosya_ozeti(yol)
        with KILIT:
            return kopyala(yol, ad, uzanti, boyut, ozet, zorla, dosya_id)
    except OSError as hata:
        kod = "yer_yok" if hata.errno == errno.ENOSPC else "bulunamadi"
        return {"tamam": False, "hata": kod}


def kopyala(yol, ad, uzanti, boyut, ozet, zorla, dosya_id):
    sira = 0
    for kimlik in belge_kimlikleri():
        try:
            bilgi = bilgi_oku(kimlik)
        except OkunamadiHatasi:  # this one cannot be compared
            continue
        if not bilgi:
            continue
        if bilgi["ozet"] == ozet and not zorla:
            return {"tamam": False, "hata": "ayni", "id": kimlik}
        sira = max(sira, bilgi["sira"])
    os.makedirs(asillar(), exist_ok=True)
    if shutil.disk_usage(asillar()).free < boyut * 2 + BOS_YER_PAYI:
        return {"tamam": False, "hata": "yer_yok"}
    kimlik = "b" + uuid.uuid4().hex[:12]
    klasor = belge_klasoru(kimlik)
    os.makedirs(klasor)
    try:
        hedef = os.path.join(klasor, "asil" + uzanti)
        shutil.copyfile(yol, hedef + ".tmp")
        kayit.degistir(hedef + ".tmp", hedef)
        bilgi = {"ad": ad, "bicim": BICIMLER[uzanti], "uzanti": uzanti, "ozet": ozet, "boyut": boyut,
                 "sira": sira + 1, "dosyalar": [], "tarama_dosyasi": dosya_id if gecerli(dosya_id) else ""}
        bilgi_yaz(kimlik, bilgi)
    except OSError:
        shutil.rmtree(klasor, ignore_errors=True)
        raise
    return {"tamam": True, "id": kimlik, "ad": ad, "bicim": BICIMLER[uzanti], "boyut": boyut}


def tarama_isi(kimlik):
    """Tarayıcıya verilecek iş ya da None."""
    try:
        bilgi = bilgi_oku(kimlik)
    except OkunamadiHatasi:
        return None
    if not bilgi or bilgi.get("bicim") == "taslak":  # a draft has no file to read
        return None
    dosya_idler = list(bilgi["dosyalar"])
    ilk = bilgi.get("tarama_dosyasi")  # chosen when the document came in, not approved yet
    if ilk and ilk not in dosya_idler:
        dosya_idler.append(ilk)
    havuzlar = []
    for dosya_id in dosya_idler:
        try:
            havuzlar.append(havuz_kayitlari(dosya_id))
        except OkunamadiHatasi:  # the scan only reads; the approval will not pass without this pool
            continue
    return {"id": kimlik, "yol": asil_yolu(kimlik, bilgi), "havuzlar": havuzlar}


def sonuc_isle(mesaj):
    """Tarayıcının mesajı -> ekrana gidecek olay (ya da None)."""
    if mesaj["is"] == "durum":
        return {"olay": "hazirlik", "durum": mesaj["durum"]}
    olay = {"olay": mesaj["is"]}
    for anahtar in mesaj:
        if anahtar != "is":
            olay[anahtar] = mesaj[anahtar]
    if mesaj["is"] == "bitti":
        if not metin_yaz(mesaj["id"], mesaj["metin"])["tamam"]:
            if not os.path.isdir(belge_klasoru(mesaj["id"])):
                return None  # deleted meanwhile
            return {"olay": "hata", "id": mesaj["id"], "hata": "tarama"}  # the document stays
        degisiklikleri_unut(mesaj["id"])  # the text is the original one again
    elif mesaj["is"] == "hata" and mesaj["hata"] != "tarama":
        belge_sil(mesaj["id"])
    elif mesaj["is"] not in ("ilerleme", "hata"):
        return None
    return olay


def degisiklikleri_unut(kimlik):
    with KILIT:
        try:
            bilgi = bilgi_oku(kimlik)
            if bilgi and bilgi.pop("degisiklikler", None):
                bilgi_yaz(kimlik, bilgi)
        except OSError:  # an old list stays; the scan thread must not stop
            pass


# ---- metin ve silme ----

def metinler():
    sonuc = {}
    with KILIT:
        for kimlik in belge_kimlikleri():
            if not gecerli(kimlik):
                continue
            try:
                metin = json_oku(os.path.join(belge_klasoru(kimlik), "metin.json"))
            except OkunamadiHatasi:
                continue
            if metin is not None:
                sonuc[kimlik] = metin
    return sonuc


def satir_listesi_mi(metin):
    return isinstance(metin, list) and all(isinstance(satir, str) for satir in metin)


def metin_yaz(kimlik, metin):
    with KILIT:
        try:
            if not bilgi_oku(kimlik) or not satir_listesi_mi(metin):
                return {"tamam": False}
            json_yaz(os.path.join(belge_klasoru(kimlik), "metin.json"), metin)
        except (OSError, ValueError):
            return {"tamam": False}
    return {"tamam": True}


def gizli_kopyalari_sil(kimlik, kalan_dosyalar=()):
    """Belgenin, listede olmayan dosyalardaki gizli metnini siler."""
    beyin = kayit.beyin_klasoru()
    if not os.path.isdir(beyin):
        return
    kalanlar = ["dosya_" + dosya_id for dosya_id in kalan_dosyalar]
    for klasor in os.listdir(beyin):
        if klasor in kalanlar:
            continue
        for ad in (kimlik + ".txt", kimlik + ".txt.tmp"):
            yol = os.path.join(beyin, klasor, "belgeler", ad)
            if os.path.exists(yol):
                os.remove(yol)


def klasoru_sil(klasor):
    """A scan that is being stopped may hold the file for a moment."""
    for _ in range(50):
        if not os.path.exists(klasor):
            return True
        try:
            shutil.rmtree(klasor)
        except OSError:
            time.sleep(0.1)
    return not os.path.exists(klasor)


def belge_sil(kimlik):
    """Aslı, metni ve bütün gizli kopyaları siler."""
    if not gecerli(kimlik):
        return {"tamam": False}
    try:
        with KILIT:
            gizli_kopyalari_sil(kimlik)
            return {"tamam": klasoru_sil(belge_klasoru(kimlik))}
    except OSError:
        return {"tamam": False}


def dosya_bilgileri():
    """[(id, info)] of every document. A locked one raises; a broken one tells nothing and is left out."""
    sonuc = []
    for kimlik in belge_kimlikleri():
        try:
            bilgi = bilgi_oku(kimlik)
        except BozukHatasi:
            continue
        if bilgi:
            sonuc.append((kimlik, bilgi))
    return sonuc


def dosya_sil(dosya_id):
    """Dosyanın gizli kopyalarını ve etiket havuzunu siler; asıllara dokunmaz."""
    if not gecerli(dosya_id):
        return {"tamam": False}
    try:
        with KILIT:
            bilgiler = dosya_bilgileri()  # before anything is removed
            if not klasoru_sil(dosya_klasoru(dosya_id)):
                return {"tamam": False}
            for yol in (havuz_yolu(dosya_id), yedek_yolu(dosya_id)):
                if os.path.exists(yol):
                    os.remove(yol)
            for kimlik, bilgi in bilgiler:
                if dosya_id in bilgi["dosyalar"]:
                    bilgi["dosyalar"].remove(dosya_id)
                    bilgi_yaz(kimlik, bilgi)
        return {"tamam": True}
    except OSError:
        return {"tamam": False}


# ---- etiket, onay, indirme ----

def etiketle(kimlik, dosya_id, metin, acik):
    """Onaydan önce gösterim: hiçbir şey kaydedilmez."""
    try:
        with KILIT:
            havuz, _ = havuz_oku(dosya_id)
        return {"etiketler": gizle(metin, acik, havuz)["etiketler"]}
    except Exception:  # never let a traceback with private text reach the log
        return {"etiketler": {}}


def onayla(kimlik, dosya_idler, metin, acik):
    try:
        with KILIT:
            return onay_yaz(kimlik, dosya_idler, metin, acik)
    except Exception:
        return {"tamam": False, "hata": "yazilamadi"}


def onay_yaz(kimlik, dosya_idler, metin, acik):
    bilgi = bilgi_oku(kimlik)
    if not bilgi or not satir_listesi_mi(metin):
        return {"tamam": False, "hata": "yazilamadi"}
    hazir = []
    # first every file is checked; nothing is written if one of them fails
    for dosya_id in dosya_idler:
        denetle(dosya_id)
        havuz, kayitlar = havuz_oku(dosya_id)
        sonuc = gizle(metin, acik, havuz)
        deger = acik_kalan(sonuc["metin"], havuz, sonuc["acilanlar"])
        if deger is not None:
            return {"tamam": False, "hata": "acik_kaldi", "deger": deger}
        hazir.append((dosya_id, kayitlar + havuz["yeni"], sonuc))
    gizli_yaz(kimlik, hazir)
    etiketler = {dosya_id: sonuc["etiketler"] for dosya_id, _, sonuc in hazir}
    gizli_kopyalari_sil(kimlik, dosya_idler)
    json_yaz(os.path.join(belge_klasoru(kimlik), "metin.json"), metin)
    bilgi["dosyalar"] = list(dosya_idler)
    bilgi["acik"] = list(acik)
    bilgi_yaz(kimlik, bilgi)
    degisen, bakilacak = eskileri_denetle(kimlik, dosya_idler, etiketler)
    return {"tamam": True, "etiketler": etiketler, "degisen": degisen, "bakilacak": bakilacak}


def gizli_yaz(kimlik, hazir):
    """hazir: [(dosya id, havuz kayıtları, gizle() sonucu)]. Önce havuz: etiketin anlamı kaybolmasın."""
    for dosya_id, kayitlar, sonuc in hazir:
        json_yaz(havuz_yolu(dosya_id), kayitlar)
        klasor = os.path.join(dosya_klasoru(dosya_id), "belgeler")
        os.makedirs(klasor, exist_ok=True)
        kayit.dosya_yaz(klasor, kimlik + ".txt", sonuc["metin"])


def belge_indir(kimlik, dosya_id, metin, acik, yer_sor):
    """Gizli kopyayı belgenin kendi biçiminde yazar. yer_sor(ad, uzantı) -> tam yol ya da None."""
    try:
        bilgi = bilgi_oku(kimlik)
        if not bilgi or bilgi.get("bicim") == "taslak" or not satir_listesi_mi(metin):
            return {"tamam": False, "hata": "yazilamadi"}  # a draft is downloaded as Word
        if bilgi.get("degisiklikler"):
            return {"tamam": False, "hata": "degismis"}  # the places of the original file do not fit any more
        with KILIT:
            havuz, _ = havuz_oku(dosya_id)
        sonuc = gizle(metin, acik, havuz)
        deger = acik_kalan(sonuc["metin"], havuz, sonuc["acilanlar"])
        if deger is not None:
            return {"tamam": False, "hata": "acik_kaldi", "deger": deger}
        hedef = yer_sor("belge_" + str(bilgi["sira"]) + "_gizli" + bilgi["uzanti"], bilgi["uzanti"])
        if not hedef:
            return {"tamam": False, "vazgecildi": True}
        if not hedef.lower().endswith(bilgi["uzanti"]):
            hedef += bilgi["uzanti"]
        return kopya_yaz(kimlik, bilgi, metin, sonuc, havuz, hedef)
    except Exception:
        return {"tamam": False, "hata": "yazilamadi"}


def kopya_yaz(kimlik, bilgi, satirlar, sonuc, havuz, hedef):
    """Önce kendi klasörümüzde yazılır; denetimi geçmeden seçilen yere gitmez."""
    from pathlib import Path
    from sansurleme.belge import belge_ac, belge_kapat, sansurlu_yaz

    gecici = Path(belge_klasoru(kimlik)) / ("kopya" + bilgi["uzanti"])
    try:
        acik = belge_ac(asil_yolu(kimlik, bilgi))
        try:
            if suslu_gizle(acik["metin"]) != suslu_gizle(coz(satirlar)[0]):
                return {"tamam": False, "hata": "yazilamadi"}  # the places would be wrong
            uyarilar = sansurlu_yaz(acik, sonuc["degisimler"], sonuc["sozluk"], bilgi["sira"], gecici)
        finally:
            belge_kapat(acik)
        if bilgi["uzanti"] == ".pdf":
            yazilan = belge_ac(gecici)
            belge_kapat(yazilan)
            deger = acik_kalan(yazilan["metin"], havuz, sonuc["acilanlar"])
            if deger is not None:
                return {"tamam": False, "hata": "acik_kaldi", "deger": deger}
        shutil.move(gecici, hedef)
        return {"tamam": True, "ad": os.path.basename(hedef), "uyarilar": uyarilar}
    finally:
        if gecici.exists():
            os.remove(gecici)
