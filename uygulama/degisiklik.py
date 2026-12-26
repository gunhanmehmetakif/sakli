"""Belgede değişiklik ve iki kişiyi birleştirme. Asıl dosyaya hiç dokunulmaz.

Değişiklik belgenin işaretli metninde (metin.json) yapılır, gizli kopyalar onay yoluyla yeniden yazılır.
Hata metnine ve istisnaya özel veri yazılmaz.
"""
import os
import re
import shutil
import threading
import time
import uuid

import docx

from sansurleme.maskeleme import anahtar, bos_havuz, kimlik as deger_kimligi, kok
from sansurleme.word_dosyasi import metinden_word

from . import belgeler, kayit, mesaj

KILIT = threading.RLock()  # one change of a document at a time
YAKINLIK = 2  # lines: the AI may count a little wrong
XML_DISI = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f]")  # Word cannot hold these
BASLIK_SATIRI = re.compile(r"^(#{1,6}) +")


# ---- yer bulma ----

def gizli_satirlar(dosya_id, belge_id):
    """The lines the AI reads, or None if this file does not have the document."""
    if not belgeler.gecerli(belge_id):
        return None
    yol = os.path.join(belgeler.dosya_klasoru(dosya_id), "belgeler", belge_id + ".txt")
    if not os.path.isfile(yol):
        return None
    with open(yol, "r", encoding="utf-8-sig") as f:
        return f.read().split("\n")


def satir_bul(satirlar, satir, eski):
    """Index of the line: eski stands exactly once on it, or else exactly once within two lines. Or None."""
    try:
        sira = int(satir) - 1
    except (ValueError, TypeError):
        return None
    if not eski or "\n" in eski:
        return None
    if 0 <= sira < len(satirlar) and eski in satirlar[sira]:
        return sira if satirlar[sira].count(eski) == 1 else None
    yakin = range(max(0, sira - YAKINLIK), min(len(satirlar), sira + YAKINLIK + 1))
    uyan = [i for i in yakin if eski in satirlar[i]]
    if len(uyan) == 1 and satirlar[uyan[0]].count(eski) == 1:
        return uyan[0]
    return None


def etiket_kesiliyor(satir, bas, son):
    """Would the change cut a label in two?"""
    return any(e.start() < yer < e.end() for e in mesaj.ETIKET_YERI.finditer(satir) for yer in (bas, son))


def onizle(dosya_id, istek):
    """{satir, eskiSatir, yeniSatir, digerDosyalar?} for the card, or None if it does not fit."""
    belge_id, eski = istek["belge"], str(istek["eski"])
    yeni = str(istek["yeni"]).replace("\n", " ")
    satirlar = gizli_satirlar(dosya_id, belge_id)
    bilgi = belgeler.bilgi_oku(belge_id)
    if satirlar is None or not bilgi:
        return None
    sira = satir_bul(satirlar, istek["satir"], eski)
    metin = metin_oku(belge_id)
    if sira is None or metin is None or sira >= len(metin):
        return None
    bas = satirlar[sira].index(eski)
    if etiket_kesiliyor(satirlar[sira], bas, bas + len(eski)):
        return None
    yeni_gizli = satirlar[sira][:bas] + yeni + satirlar[sira][bas + len(eski):]
    yeni_satir, bilinmeyen = mesaj.gercege_cevir(dosya_id, yeni_gizli, (bas, bas + len(yeni)))
    if bilinmeyen and any(etiket in yeni for etiket in bilinmeyen):
        return None
    sonuc = {"satir": sira + 1, "eskiSatir": metin[sira], "yeniSatir": yeni_satir}
    if len(bilgi["dosyalar"]) > 1:
        sonuc["digerDosyalar"] = len(bilgi["dosyalar"]) - 1
    return sonuc


# ---- uygulama ve geri alma ----

def metin_oku(belge_id):
    return belgeler.json_oku(os.path.join(belgeler.belge_klasoru(belge_id), "metin.json"))


def duz_satir(satir):
    return belgeler.coz([satir])[0]


def belgeye_yaz(belge_id, bilgi, satirlar):
    """The usual approval: hides, checks and writes the copies of every file of the document."""
    sonuc = belgeler.onayla(belge_id, bilgi["dosyalar"], satirlar, bilgi.get("acik", []))
    if not sonuc["tamam"]:
        return sonuc
    return {"tamam": True, "metin": satirlar, "etiketler": sonuc["etiketler"],
            "degisen": sonuc["degisen"], "bakilacak": sonuc["bakilacak"]}


def uygula(dosya_id, istek, karar, ek, tara):
    """The approved change. The place is searched again: another change may have come first."""
    try:
        return degisikligi_yaz(dosya_id, istek, karar, ek, tara)
    except OSError:  # an unreadable file: nothing is written
        return {"tamam": False, "hata": "yazilamadi"}


def degisikligi_yaz(dosya_id, istek, karar, ek, tara):
    belge_id = istek["belge"]
    with KILIT:
        yer = onizle(dosya_id, istek)
        bilgi = belgeler.bilgi_oku(belge_id) if yer else None
        if not bilgi:
            return {"tamam": False, "hata": "uymuyor"}
        satirlar = metin_oku(belge_id)
        sira = yer["satir"] - 1
        eski_satir, yeni_satir = satirlar[sira], yer["yeniSatir"]
        if karar == "duzelt":
            yazilan = ek.get("metin") if isinstance(ek, dict) else None
            onceki = istek.get("eskiSatir")  # what the lawyer saw while correcting
            if not isinstance(yazilan, str) or onceki and duz_satir(onceki) != duz_satir(eski_satir):
                return {"tamam": False, "hata": "uymuyor"}
            yeni_satir = yazilan.replace("\n", " ")
        try:
            satirlar[sira] = mesaj.isaretle_tara(bilgi["dosyalar"], yeni_satir, bilgi.get("acik", []), tara)
        except Exception as hata:  # never an unscanned text
            return {"tamam": False, "hata": getattr(hata, "kod", "tarama")}
        sonuc = belgeye_yaz(belge_id, bilgi, satirlar)
        if sonuc["tamam"]:
            try:
                kaydet(belge_id, {"id": "g" + uuid.uuid4().hex[:8], "satir": sira + 1, "eski": eski_satir,
                                  "yeni": satirlar[sira], "zaman": time.strftime("%Y-%m-%dT%H:%M")})
            except OSError:  # the change is done; only its line in the list is missing
                pass
        return sonuc


def kaydet(belge_id, degisiklik):
    with belgeler.KILIT:
        bilgi = belgeler.bilgi_oku(belge_id)
        bilgi.setdefault("degisiklikler", []).append(degisiklik)
        belgeler.bilgi_yaz(belge_id, bilgi)


def degisiklik_listesi(belge_id):
    try:
        bilgi = belgeler.bilgi_oku(belge_id) or {}
    except OSError:
        bilgi = {}
    return {"degisiklikler": bilgi.get("degisiklikler", [])}


def degisiklik_geri_al(belge_id, degisiklik_id):
    try:
        with KILIT:
            bilgi = belgeler.bilgi_oku(belge_id)
            uyan = [d for d in (bilgi or {}).get("degisiklikler", []) if d["id"] == degisiklik_id]
            if not uyan:
                return {"tamam": False, "hata": "uymuyor"}
            satirlar = metin_oku(belge_id)
            sira = uyan[0]["satir"] - 1
            if sira >= len(satirlar) or duz_satir(satirlar[sira]) != duz_satir(uyan[0]["yeni"]):
                return {"tamam": False, "hata": "uymuyor"}  # changed again later: undo that one first
            satirlar[sira] = uyan[0]["eski"]
            sonuc = belgeye_yaz(belge_id, bilgi, satirlar)
            if sonuc["tamam"]:
                try:
                    listeden_cikar(belge_id, degisiklik_id)
                except OSError:  # undone already; the line stays in the list
                    pass
            return sonuc
    except Exception:  # no traceback with private text
        return {"tamam": False, "hata": "yazilamadi"}


def listeden_cikar(belge_id, degisiklik_id):
    with belgeler.KILIT:
        bilgi = belgeler.bilgi_oku(belge_id)
        bilgi["degisiklikler"] = [d for d in bilgi["degisiklikler"] if d["id"] != degisiklik_id]
        belgeler.bilgi_yaz(belge_id, bilgi)


def duzenlenmis_indir(belge_id, dosya_id, gizli, yer_sor):
    """The changed text as a new Word file. gizli=False: with the real names."""
    try:
        bilgi = belgeler.bilgi_oku(belge_id)
        satirlar = metin_oku(belge_id) if bilgi else None
        if satirlar is None:
            return {"tamam": False, "hata": "yazilamadi"}
        if gizli:
            with belgeler.KILIT:
                havuz, _ = belgeler.havuz_oku(dosya_id)
            sonuc = belgeler.gizle(satirlar, bilgi.get("acik", []), havuz)
            deger = belgeler.acik_kalan(sonuc["metin"], havuz, sonuc["acilanlar"])
            if deger is not None:
                return {"tamam": False, "hata": "acik_kaldi", "deger": deger}
            metin, ad = sonuc["metin"], "belge_" + str(bilgi["sira"]) + "_gizli.docx"
        else:
            metin, ad = belgeler.coz(satirlar)[0], "belge_" + str(bilgi["sira"]) + "_degismis.docx"
        hedef = yer_sor(ad, ".docx")
        if not hedef:
            return {"tamam": False, "vazgecildi": True}
        if not hedef.lower().endswith(".docx"):
            hedef += ".docx"
        gecici = os.path.join(belgeler.belge_klasoru(belge_id), "kopya.docx")
        metinden_word(XML_DISI.sub("", metin), gecici, "belge_" + str(bilgi["sira"]))
        shutil.move(gecici, hedef)
        return {"tamam": True, "ad": os.path.basename(hedef)}
    except Exception:
        return {"tamam": False, "hata": "yazilamadi"}


def taslak_word(metin, yol):
    """"# " starts a heading, **words** are bold; the stars are not written."""
    belge = docx.Document()
    for satir in metin.split("\n"):
        baslik = BASLIK_SATIRI.match(satir)
        if baslik:
            paragraf = belge.add_heading(level=len(baslik[1]))
            satir = satir[baslik.end():]
        else:
            paragraf = belge.add_paragraph()
        for sira, parca in enumerate(satir.split("**")):
            if parca:
                paragraf.add_run(parca).bold = True if sira % 2 else None
    belge.core_properties.subject = "Taslak"
    belge.save(yol)


def taslak_indir(satirlar, dosya_id, gizli, yer_sor):
    """A draft of the chat as a new Word file. Its text comes from the screen; no record changes."""
    try:
        satirlar = [XML_DISI.sub("", satir) for satir in satirlar]
        if gizli:
            with belgeler.KILIT:
                havuz, _ = belgeler.havuz_oku(dosya_id)
            sonuc = belgeler.gizle(satirlar, [], havuz)
            # checked without the stars, as it will be read: a name must not pass cut by them
            deger = belgeler.acik_kalan(sonuc["metin"].replace("**", ""), havuz, sonuc["acilanlar"])
            if deger is not None:
                return {"tamam": False, "hata": "acik_kaldi", "deger": deger}
            metin = sonuc["metin"]
        else:
            metin = belgeler.coz(satirlar)[0]
        hedef = yer_sor("Taslak.docx", ".docx")  # the name of a draft may hold a person's name
        if not hedef:
            return {"tamam": False, "vazgecildi": True}
        if not hedef.lower().endswith(".docx"):
            hedef += ".docx"
        os.makedirs(belgeler.asillar(), exist_ok=True)
        gecici = os.path.join(belgeler.asillar(), "taslak.docx")
        taslak_word(metin, gecici)
        shutil.move(gecici, hedef)
        return {"tamam": True, "ad": os.path.basename(hedef)}
    except Exception:  # no traceback with private text
        return {"tamam": False, "hata": "yazilamadi"}


# ---- iki kişiyi birleştirme ----

def birlesmis_kayitlar(kayitlar, havuz, kalan, giden):
    """(new pool records, {old label: new label}): every writing of `giden` becomes a writing of `kalan`.

    The main label of `giden` stays with an empty value, so that its number is never given again.
    """
    ana = havuz["sozluk"][f"[{kalan}]"]
    var = {deger: etiket for etiket, deger in havuz["sozluk"].items() if kok(etiket) == anahtar(kalan)}
    sira = len(havuz["yazimlar"].get(anahtar(kalan), [])) + 2
    yeni, degisen = [], {}
    for etiket, tur, kim, deger in kayitlar:
        if kok(etiket) != anahtar(giden):
            yeni.append([etiket, tur, kim, deger])
            continue
        if deger not in var:
            var[deger] = f"[{kalan}_YAZIM_{sira}]"
            sira += 1
            yeni.append([var[deger], "KISI", deger_kimligi("KISI", deger), deger])
        degisen[etiket] = var[deger]
    yeni.append([f"[{giden}]", "KISI", "", ""])
    return yeni, degisen


def dosya_belgeleri(dosya_id):
    """[(id, info)]: the approved documents of this file."""
    sonuc = []
    for belge_id in belgeler.belge_kimlikleri():
        bilgi = belgeler.bilgi_oku(belge_id)
        if bilgi and dosya_id in bilgi["dosyalar"] and metin_oku(belge_id) is not None:
            sonuc.append((belge_id, bilgi))
    return sonuc


def yeniden_gizle(dosya_id, kayitlar):
    """Every document of the file hidden with this pool. Nothing is written. ValueError if something stays open."""
    havuz = bos_havuz()
    for kayit_ in kayitlar:
        belgeler.havuza_koy(havuz, *kayit_)
    hazir = []
    for belge_id, bilgi in dosya_belgeleri(dosya_id):
        sonuc = belgeler.gizle(metin_oku(belge_id), bilgi.get("acik", []), havuz)
        if belgeler.acik_kalan(sonuc["metin"], havuz, sonuc["acilanlar"]) is not None:
            raise ValueError("açık kaldı")
        hazir.append((belge_id, sonuc))
    return hazir, kayitlar + havuz["yeni"]


def havuz_ve_belgeler_yaz(dosya_id, hazir, kayitlar):
    """All or nothing: after an error the old pool and the old copies are put back."""
    eski_kayitlar = belgeler.json_oku(belgeler.havuz_yolu(dosya_id))
    klasor = os.path.join(belgeler.dosya_klasoru(dosya_id), "belgeler")
    eski_metinler = {}
    for belge_id, _ in hazir:
        satirlar = gizli_satirlar(dosya_id, belge_id)
        if satirlar is not None:
            eski_metinler[belge_id] = "\n".join(satirlar)
    belgeler.json_yaz(belgeler.havuz_yolu(dosya_id), kayitlar)  # first the pool; if this fails nothing changed
    try:
        os.makedirs(klasor, exist_ok=True)
        for belge_id, sonuc in hazir:
            kayit.dosya_yaz(klasor, belge_id + ".txt", sonuc["metin"])
    except OSError:
        if eski_kayitlar is not None:  # never an empty pool in its place
            belgeler.json_yaz(belgeler.havuz_yolu(dosya_id), eski_kayitlar)
        for belge_id, metin in eski_metinler.items():
            kayit.dosya_yaz(klasor, belge_id + ".txt", metin)
        raise


def etiket_adi(metin):
    """"[İSİM_1]" or "İSİM_1" -> "İSİM_1"."""
    return str(metin).strip().strip("[]")


def birlestir(dosya_id, istek, ek):
    """{tamam, kalan, etiketler, degisen_etiketler (for the chat records)}. ek.kalan: the label the lawyer chose."""
    try:
        with KILIT, belgeler.KILIT:
            return birlesmeyi_yaz(dosya_id, istek, ek)
    except OSError:  # an unreadable file or a failed write
        return {"tamam": False, "hata": "yazilamadi"}


def birlesmeyi_yaz(dosya_id, istek, ek):
    iki = [etiket_adi(istek["a"]), etiket_adi(istek["b"])]
    kalan = etiket_adi(ek.get("kalan", "")) if isinstance(ek, dict) else ""
    yarimi_geri_al(dosya_id)  # an earlier merge that could not finish comes first
    havuz, kayitlar = belgeler.havuz_oku(dosya_id)
    kisiler = mesaj.kisiler(havuz)
    kisi_mi = all(numara in kisiler and kisiler[numara]["tur"] == "KISI" and kisiler[numara]["ana"] for numara in iki)
    if iki[0] == iki[1] or kalan not in iki or not kisi_mi:
        return {"tamam": False, "hata": "uymuyor"}
    giden = iki[1] if kalan == iki[0] else iki[0]
    yeni, degisen = birlesmis_kayitlar(kayitlar, havuz, kalan, giden)
    try:
        hazir, son = yeniden_gizle(dosya_id, yeni)
    except ValueError:
        return {"tamam": False, "hata": "acik_kaldi"}
    yedekler = yedek_oku(dosya_id)
    yedek = {"once": kayitlar, "sonra": son, "bitti": False}
    belgeler.json_yaz(belgeler.yedek_yolu(dosya_id), yedekler + [yedek])
    try:
        havuz_ve_belgeler_yaz(dosya_id, hazir, son)
        belgeler.json_yaz(belgeler.yedek_yolu(dosya_id), yedekler + [{**yedek, "bitti": True}])
    except OSError:
        try:
            yarimi_geri_al(dosya_id)
        except OSError:  # the mark stays: the next start tries again
            pass
        raise
    etiketler = {}
    for _, sonuc in hazir:
        etiketler.update(sonuc["etiketler"])
    return {"tamam": True, "kalan": kalan, "etiketler": {dosya_id: etiketler}, "degisen_etiketler": degisen}


def yedek_oku(dosya_id):
    yedekler = belgeler.json_oku(belgeler.yedek_yolu(dosya_id))
    return [] if yedekler is None else yedekler


def eski_havuz(yedek, simdiki):
    """The pool from before this merge; people learned after it are kept."""
    once, sonra = yedek["once"], yedek["sonra"]
    birlesen = {kok(k[0]) for k in once + sonra}
    return once + [k for k in simdiki if kok(k[0]) not in birlesen]


def eskiye_don(dosya_id, kayitlar):
    hazir, son = yeniden_gizle(dosya_id, kayitlar)
    havuz_ve_belgeler_yaz(dosya_id, hazir, son)
    return hazir


def yarimi_geri_al(dosya_id):
    """A merge that was cut off (bitti: False) is taken back. Old records without the field are complete."""
    yedekler = yedek_oku(dosya_id)
    if not yedekler or yedekler[-1].get("bitti", True):
        return
    once = yedekler[-1]["once"]
    simdiki = belgeler.havuz_kayitlari(dosya_id)
    # a merge leaves an empty value behind: without a new one the pool was never switched
    degisti = any(k[3] == "" and k not in once for k in simdiki)
    eskiye_don(dosya_id, eski_havuz(yedekler[-1], simdiki) if degisti else simdiki)
    belgeler.json_yaz(belgeler.yedek_yolu(dosya_id), yedekler[:-1])


def yarim_birlestirmeleri_geri_al():
    """At the start of the program. After an error everything waits for the next start."""
    try:
        adlar = os.listdir(belgeler.asillar())
    except OSError:
        return
    for ad in adlar:
        uyan = re.fullmatch(r"havuz_([A-Za-z0-9_-]+)_yedek\.json", ad)
        if not uyan:
            continue
        try:
            with KILIT, belgeler.KILIT:
                yarimi_geri_al(uyan[1])
        except Exception:  # no traceback with private text
            pass


def birlestirme_geri_al(dosya_id):
    """Puts the pool from before the last merge back. People learned after it are kept."""
    try:
        with KILIT, belgeler.KILIT:
            yarimi_geri_al(dosya_id)
            yedekler = yedek_oku(dosya_id)
            if not yedekler:
                return {"tamam": False, "hata": "yok"}
            hazir = eskiye_don(dosya_id, eski_havuz(yedekler[-1], belgeler.havuz_kayitlari(dosya_id)))
            belgeler.json_yaz(belgeler.yedek_yolu(dosya_id), yedekler[:-1])
            etiketler = {}
            for _, sonuc in hazir:
                etiketler.update(sonuc["etiketler"])
            return {"tamam": True, "etiketler": {dosya_id: etiketler}}
    except Exception:
        return {"tamam": False, "hata": "yazilamadi"}
