"""Taslaklar: yapay zekânın ya da avukatın yazdığı metin, belgeler gibi saklanır ve gizlenir.

asillar/<id>/  bilgi.json (bicim "taslak"), metin.json, surumler.json, kopyada kaynak.json ve asil.docx

Gizli kopyayı yine belgeler.onayla yazar. Hatalar dışarı yalnız kod olarak çıkar, özel veri yazılmaz.
"""
import difflib
import os
import re
import shutil
import threading
import time
import uuid
import zipfile

from sansurleme.word_dosyasi import word_bilgilerini_sil, word_oku, word_yaz

from . import belgeler, degisiklik, kayit, mesaj, word_kopya

KILIT = threading.RLock()  # one change of a draft at a time
EN_COK_SURUM = 30
SATIR_BASI = re.compile(r"^(#|\*\*|[-*•]|\d+[.)]|\(?[a-zçğıöşü]\)|Madde\b|MADDE\b)")  # these lines start a paragraph
BOSLUK = re.compile(r"\.{4,}")
YEDEK_KLASORU = "kayit_yedek_taslak"


class TaslakHatasi(Exception):
    def __init__(self, kod, uymayanlar=()):
        super().__init__(kod)
        self.kod = kod
        self.uymayanlar = list(uymayanlar)  # changes of the AI (hidden text) that have no place


def bos_tarama(metin):
    """For texts that were scanned before: only the marks and the pool are used."""
    return belgeler.suslu_gizle(metin).split("\n")


def hata_cevabi(hata):
    return {"tamam": False, "hata": getattr(hata, "kod", "yazilamadi")}


def simdi():
    return time.strftime("%Y-%m-%dT%H:%M")


def temiz(metin):
    return degisiklik.XML_DISI.sub("", str(metin).replace("\r", ""))


# ---- okuma ----

def yol(belge_id, ad):
    return os.path.join(belgeler.belge_klasoru(belge_id), ad)


def taslak_oku(belge_id):
    """(info, marked lines) of a draft; anything else raises."""
    bilgi = belgeler.bilgi_oku(belge_id)
    if not bilgi or bilgi.get("bicim") != "taslak":
        raise TaslakHatasi("yazilamadi")
    satirlar = degisiklik.metin_oku(belge_id)
    if satirlar is None:
        raise TaslakHatasi("yazilamadi")
    return bilgi, satirlar


def surumleri_oku(belge_id):
    surumler = belgeler.json_oku(yol(belge_id, "surumler.json"))
    return [] if surumler is None else surumler


def sonuc_kur(belge_id, yeni, onay, uymayan=0):
    """What the screen needs after a draft was made or changed."""
    bilgi, satirlar = taslak_oku(belge_id)
    duz_metin = belgeler.coz(satirlar)[0]
    return {"belge": {"id": belge_id, "ad": bilgi["ad"], "kaynak": bilgi["kaynak"], "gun": bilgi["gun"]},
            "yeni": yeni, "surum": bilgi["surum"], "metin": satirlar, "etiketler": onay.get("etiketler", {}),
            "degisen": onay.get("degisen", {}), "bakilacak": onay.get("bakilacak", []), "uymayan": uymayan,
            "bos": len(BOSLUK.findall(duz_metin))}


# ---- yazma ----

def degisenleri_tara(dosyalar, eski, yeni, acik, tara):
    """The new lines with everything hidden that must be; only changed and new lines are scanned."""
    sonuc = list(yeni)
    for tur, _, _, b1, b2 in difflib.SequenceMatcher(None, eski, yeni, autojunk=False).get_opcodes():
        if tur in ("replace", "insert"):
            sonuc[b1:b2] = mesaj.isaretle_tara(dosyalar, "\n".join(yeni[b1:b2]), acik, tara).split("\n")
    return sonuc


def onayla(belge_id, dosyalar, satirlar, acik):
    sonuc = belgeler.onayla(belge_id, dosyalar, satirlar, acik)
    if not sonuc["tamam"]:
        raise TaslakHatasi(sonuc["hata"])
    return sonuc


def sira_bul():
    sira = 0
    for _, bilgi in belgeler.dosya_bilgileri():
        sira = max(sira, bilgi.get("sira", 0))
    return sira + 1


def olustur(dosya_id, ad, kaynak, eski, satirlar, acik, gun, tara):
    """A new draft; returns (id, result of the approval). eski: the lines of the copied document."""
    satirlar = degisenleri_tara([dosya_id], eski, satirlar, acik, tara)
    belge_id = "b" + uuid.uuid4().hex[:12]
    klasor = belgeler.belge_klasoru(belge_id)
    os.makedirs(klasor)
    try:
        # "ozet" is empty: a draft is never "the same file" as a real one
        belgeler.bilgi_yaz(belge_id, {"ad": ad, "bicim": "taslak", "uzanti": ".docx", "ozet": "", "boyut": 0,
                                      "sira": sira_bul(), "dosyalar": [], "acik": list(acik), "kaynak": kaynak,
                                      "gun": gun, "surum": uuid.uuid4().hex[:8], "kim": "yz", "zaman": simdi()})
        if kaynak:
            bicim = (belgeler.bilgi_oku(kaynak) or {}).get("kaynak_bicim") or belgeler.bilgi_oku(kaynak)["bicim"]
            belgeler.bilgi_yaz(belge_id, {**belgeler.bilgi_oku(belge_id), "kaynak_bicim": bicim})
            belgeler.json_yaz(yol(belge_id, "kaynak.json"), eski)
            word = yol(kaynak, "asil.docx")
            if os.path.isfile(word):
                shutil.copyfile(word, yol(belge_id, "asil.docx"))
        onay = onayla(belge_id, [dosya_id], satirlar, acik)
        belgeler.json_yaz(yol(belge_id, "surumler.json"), [])
    except BaseException:  # nothing half made stays
        belgeler.belge_sil(belge_id)
        raise
    return belge_id, onay


def gizli_kopyalar(belge_id, dosyalar):
    """{file id: hidden text} as it is now."""
    sonuc = {}
    for dosya_id in dosyalar:
        satirlar = degisiklik.gizli_satirlar(dosya_id, belge_id)
        if satirlar is not None:
            sonuc[dosya_id] = "\n".join(satirlar)
    return sonuc


def eskiye_koy(belge_id, bilgi, satirlar, kopyalar, surumler):
    """Puts the draft back after a failed write. Every step is tried on its own."""
    adimlar = [lambda: belgeler.json_yaz(yol(belge_id, "metin.json"), satirlar),
               lambda: belgeler.bilgi_yaz(belge_id, bilgi),
               lambda: belgeler.json_yaz(yol(belge_id, "surumler.json"), surumler)]
    for dosya_id, metin in kopyalar.items():
        klasor = os.path.join(belgeler.dosya_klasoru(dosya_id), "belgeler")
        adimlar.append(lambda k=klasor, m=metin: kayit.dosya_yaz(k, belge_id + ".txt", m))
    for adim in adimlar:
        try:
            adim()
        except OSError:
            pass


def degistir_ve_kaydet(belge_id, satirlar, surumler, durum):
    """Approves the new lines, then writes the versions and the state (surum, kim, zaman)."""
    bilgi, eski = taslak_oku(belge_id)
    onceki_surumler = surumleri_oku(belge_id)
    kopyalar = gizli_kopyalar(belge_id, bilgi["dosyalar"])
    try:
        onay = onayla(belge_id, bilgi["dosyalar"], satirlar, bilgi.get("acik", []))
        belgeler.json_yaz(yol(belge_id, "surumler.json"), surumler[-EN_COK_SURUM:])
        with belgeler.KILIT:
            belgeler.bilgi_yaz(belge_id, {**belgeler.bilgi_oku(belge_id), **durum})
    except BaseException:
        eskiye_koy(belge_id, bilgi, eski, kopyalar, onceki_surumler)
        raise
    return onay


def metni_degistir(belge_id, satirlar, kim, tara):
    """The new text of a draft; the old one becomes a version. None if nothing changes."""
    bilgi, eski = taslak_oku(belge_id)
    satirlar = degisenleri_tara(bilgi["dosyalar"], eski, satirlar, bilgi.get("acik", []), tara)
    if satirlar == eski:
        return None
    surumler = surumleri_oku(belge_id)
    surumler.append({"id": bilgi["surum"], "zaman": bilgi["zaman"], "kim": bilgi["kim"], "satirlar": eski})
    durum = {"surum": uuid.uuid4().hex[:8], "kim": kim, "zaman": simdi()}
    return degistir_ve_kaydet(belge_id, satirlar, surumler, durum)


# ---- yapay zekânın istekleri ----

def gercege(dosya_id, gizli_metin, ek_duzeltilsin=True):
    """Text of the AI -> marked lines."""
    ek_siniri = None if ek_duzeltilsin else (-1, -1)  # endings the AI did not write stay
    return mesaj.gercege_cevir(dosya_id, temiz(gizli_metin), ek_siniri)[0].split("\n")


def bos_yer():
    return {"yeni": [], "once": [], "ekle": [], "sil": False}


def satira_ekle(gizli, yerler, d):
    """A new text that names only the line: an empty line has no words to name. 0 is the very top."""
    satir = d.get("satir")
    if isinstance(satir, bool) or not isinstance(satir, int) or not 0 <= satir <= len(gizli):
        return False
    yer = yerler.setdefault(max(satir - 1, 0), bos_yer())
    yer["ekle" if satir else "once"].append(d["ekle"])
    return True


def yer_ekle(gizli, yerler, d):
    """Notes one change under its line. False if it does not fit."""
    if isinstance(d, dict) and not d.get("eski") and isinstance(d.get("ekle"), str):
        return satira_ekle(gizli, yerler, d)
    if not isinstance(d, dict) or not isinstance(d.get("eski"), str):
        return False
    eski = d["eski"]
    sira = degisiklik.satir_bul(gizli, d.get("satir"), eski)
    if sira is None:
        return False
    yer = yerler.setdefault(sira, bos_yer())
    if d.get("sil") is True:
        yer["sil"] = True
    elif isinstance(d.get("ekle"), str):
        yer["ekle"].append(d["ekle"])
    elif isinstance(d.get("yeni"), str):
        bas = gizli[sira].index(eski)
        son = bas + len(eski)
        if degisiklik.etiket_kesiliyor(gizli[sira], bas, son):
            return False
        if any(bas < s and b < son for b, s, _ in yer["yeni"]):
            return False  # two changes of the same words
        yer["yeni"].append((bas, son, d["yeni"]))
    else:
        return False
    return True


def satirin_yeni_hali(dosya_id, gizli_satir, satir, yer):
    """The marked lines that take the place of one line."""
    if yer["sil"]:
        sonuc = []
    elif yer["yeni"]:
        sonuc = yeni_satirlari_birlestir(dosya_id, gizli_satir, yer)
    else:
        sonuc = [satir]
    for metin in yer["ekle"]:
        sonuc += gercege(dosya_id, metin)
    basta = []
    for metin in yer["once"]:
        basta += gercege(dosya_id, metin)
    return basta + sonuc


def yeni_satirlari_birlestir(dosya_id, gizli_satir, yer):
    """One line with its replaced words; new words may bring line breaks."""
    metin, son_yer = "", 0
    for bas, son, yeni in sorted(yer["yeni"]):
        metin += "\n".join(gercege(dosya_id, gizli_satir[son_yer:bas], False))
        metin += "\n".join(gercege(dosya_id, yeni))
        son_yer = son
    metin += "\n".join(gercege(dosya_id, gizli_satir[son_yer:], False))
    return metin.split("\n")


def degisiklikleri_uygula(dosya_id, belge_id, degisiklikler):
    """(old lines, new lines, the changes that do not fit). All places are found in the old text."""
    gizli = degisiklik.gizli_satirlar(dosya_id, belge_id)
    metin = degisiklik.metin_oku(belge_id) if gizli is not None else None
    if metin is None or len(metin) != len(gizli):
        raise TaslakHatasi("uymuyor")
    yerler = {}
    uymayanlar = [d for d in degisiklikler if not yer_ekle(gizli, yerler, d)]
    sozluler = [d for d in degisiklikler if isinstance(d, dict) and d.get("eski")]
    # when none of the named words is there, it is the wrong document: a bare line number must not pass alone
    if uymayanlar and (len(uymayanlar) == len(degisiklikler) or sozluler and all(d in uymayanlar for d in sozluler)):
        raise TaslakHatasi("uymuyor", degisiklikler)
    yeni = list(metin)
    for sira in sorted(yerler, reverse=True):  # from the end: the earlier places stay right
        yeni[sira:sira + 1] = satirin_yeni_hali(dosya_id, gizli[sira], metin[sira], yerler[sira])
    return metin, yeni, uymayanlar


def kopyayi_hesapla(dosya_id, kaynak, degisiklikler):
    """(source, old lines, new lines, changes without a place). The AI sometimes names the wrong document:
    when none of its words are there but all are in exactly one other document, that one was meant."""
    try:
        return (kaynak, *degisiklikleri_uygula(dosya_id, kaynak, degisiklikler))
    except TaslakHatasi:
        uyanlar = []
        if any(isinstance(d, dict) and d.get("eski") for d in degisiklikler):
            for belge_id in belgeler.belge_kimlikleri():
                bilgi = belgeler.bilgi_oku(belge_id)
                if belge_id == kaynak or not bilgi or dosya_id not in bilgi["dosyalar"]:
                    continue
                try:
                    hesap = degisiklikleri_uygula(dosya_id, belge_id, degisiklikler)
                except TaslakHatasi:
                    continue
                if not hesap[2]:
                    uyanlar.append((belge_id, *hesap))
        if len(uyanlar) != 1:
            raise
        return uyanlar[0]


def bu_dosyanin_taslagi(dosya_id, belge_id):
    bilgi = belgeler.bilgi_oku(belge_id)
    if not bilgi or bilgi.get("bicim") != "taslak" or dosya_id not in bilgi["dosyalar"]:
        raise TaslakHatasi("uymuyor")


def istegi_yap(dosya_id, istek, tara):
    """(id, new?, state before, result of the approval, changes that did not fit)."""
    uymayan = []
    if istek["is"] == "taslak":
        if istek.get("govde") is None:
            raise TaslakHatasi("yarim")
        satirlar = gercege(dosya_id, istek["govde"])
        if not istek.get("taslak"):
            ad = istek_adi(dosya_id, istek["ad"])
            belge_id, onay = olustur(dosya_id, ad, "", [], satirlar, [], time.strftime("%Y-%m-%d"), tara)
            return belge_id, True, None, onay, uymayan
        belge_id = str(istek["taslak"])
        bu_dosyanin_taslagi(dosya_id, belge_id)
    elif istek["is"] == "kopya":
        kaynak = str(istek["belge"])
        kaynak, eski, yeni, uymayan = kopyayi_hesapla(dosya_id, kaynak, istek["degisiklikler"])
        acik = belgeler.bilgi_oku(kaynak).get("acik", [])
        ad = istek_adi(dosya_id, istek["ad"])
        belge_id, onay = olustur(dosya_id, ad, kaynak, eski, yeni, acik, time.strftime("%Y-%m-%d"), tara)
        return belge_id, True, None, onay, uymayan
    else:
        belge_id = str(istek["taslak"])
        bu_dosyanin_taslagi(dosya_id, belge_id)
        _, satirlar, uymayan = degisiklikleri_uygula(dosya_id, belge_id, istek["degisiklikler"])
    onceki = taslak_oku(belge_id)[0]["surum"]
    onay = metni_degistir(belge_id, satirlar, "yz", tara)
    if onay is None:
        return belge_id, False, None, {}, uymayan
    return belge_id, False, onceki, onay, uymayan


def istek_adi(dosya_id, ad):
    """The name the AI gave, with the real values."""
    return " ".join(belgeler.coz(gercege(dosya_id, ad))[0].split()) or "Taslak"


def yap(dosya_id, istek, tara):
    """{tamam, sonuc, onceki} or {tamam: False, hata}."""
    try:
        with KILIT:
            belge_id, yeni, onceki, onay, uymayan = istegi_yap(dosya_id, istek, tara)
            return {"tamam": True, "sonuc": sonuc_kur(belge_id, yeni, onay, len(uymayan)), "onceki": onceki,
                    "uymayanlar": uymayan}
    except Exception as hata:  # no traceback with private text
        return {**hata_cevabi(hata), "uymayanlar": getattr(hata, "uymayanlar", [])}


def geri_al(belge_id, yeni, surum, onceki):
    """Takes back what yap() did, if the draft was not changed afterwards."""
    try:
        with KILIT:
            bilgi = belgeler.bilgi_oku(belge_id)
            if not bilgi:
                return {"tamam": True, "silinen": belge_id} if yeni else {"tamam": False, "hata": "degismis"}
            if bilgi.get("surum") != surum:
                return {"tamam": False, "hata": "degismis"}
            if yeni:
                if not belgeler.belge_sil(belge_id)["tamam"]:
                    return {"tamam": False, "hata": "yazilamadi"}
                return {"tamam": True, "silinen": belge_id}
            onay = {}
            if onceki:
                surumler = surumleri_oku(belge_id)
                if not surumler or surumler[-1]["id"] != onceki:
                    return {"tamam": False, "hata": "degismis"}
                eski = surumler.pop()
                satirlar = degisenleri_tara(bilgi["dosyalar"], taslak_oku(belge_id)[1], eski["satirlar"],
                                            bilgi.get("acik", []), bos_tarama)
                durum = {"surum": eski["id"], "kim": eski["kim"], "zaman": eski["zaman"]}
                onay = degistir_ve_kaydet(belge_id, satirlar, surumler, durum)
            return {"tamam": True, "metin": taslak_oku(belge_id)[1], "etiketler": onay.get("etiketler", {}),
                    "degisen": onay.get("degisen", {}), "bakilacak": onay.get("bakilacak", [])}
    except Exception as hata:
        return hata_cevabi(hata)


# ---- avukatın işleri ----

def elle_yaz(belge_id, satirlar, tara):
    onay = metni_degistir(belge_id, satirlar, "ben", tara)
    if onay is None:
        return {"tamam": True, "ayni": True}
    return {"tamam": True, **sonuc_kur(belge_id, False, onay)}


def taslak_yaz(belge_id, satirlar, tara):
    try:
        if not belgeler.satir_listesi_mi(satirlar):
            return {"tamam": False, "hata": "yazilamadi"}
        with KILIT:
            return elle_yaz(belge_id, temiz("\n".join(satirlar)).split("\n"), tara)
    except Exception as hata:
        return hata_cevabi(hata)


def taslak_adi(belge_id, ad):
    try:
        with KILIT, belgeler.KILIT:
            bilgi = taslak_oku(belge_id)[0]
            if not isinstance(ad, str) or not ad.strip():
                return {"tamam": False}
            belgeler.bilgi_yaz(belge_id, {**bilgi, "ad": ad.strip()})
        return {"tamam": True}
    except Exception:
        return {"tamam": False}


def taslak_surumleri(belge_id):
    try:
        with KILIT:
            surumler = surumleri_oku(belge_id)
    except Exception:
        surumler = []
    return {"surumler": [{"id": s["id"], "zaman": s["zaman"], "kim": s["kim"]} for s in reversed(surumler)]}


def taslak_surume_don(belge_id, surum_id, tara):
    try:
        with KILIT:
            for surum in surumleri_oku(belge_id):
                if surum["id"] == surum_id:
                    return elle_yaz(belge_id, surum["satirlar"], tara)
        return {"tamam": False, "hata": "uymuyor"}
    except Exception as hata:
        return hata_cevabi(hata)


def taslak_farki(belge_id):
    """Against the copied text for a copy, against the last version otherwise."""
    try:
        with KILIT:
            _, satirlar = taslak_oku(belge_id)
            eski = belgeler.json_oku(yol(belge_id, "kaynak.json"))
            if eski is None:
                surumler = surumleri_oku(belge_id)
                eski = surumler[-1]["satirlar"] if surumler else satirlar
    except Exception:
        return {"satirlar": []}
    sonuc = []
    for tur, a1, a2, b1, b2 in difflib.SequenceMatcher(None, eski, satirlar, autojunk=False).get_opcodes():
        if tur == "equal":
            sonuc += [{"tur": "ayni", "metin": satirlar[i], "satir": i + 1} for i in range(b1, b2)]
        else:
            sonuc += [{"tur": "cikan", "metin": eski[i], "satir": None} for i in range(a1, a2)]
            sonuc += [{"tur": "giren", "metin": satirlar[i], "satir": i + 1} for i in range(b1, b2)]
    return {"satirlar": sonuc}


def kaydi_yedekle():
    """The record of the screen is copied once, before the first old draft becomes a document."""
    hedef = kayit.yol(YEDEK_KLASORU)
    with kayit.KILIT:
        if os.path.isdir(hedef) or not os.path.isdir(kayit.yol("kayit")):
            return
        shutil.rmtree(hedef + ".tmp", ignore_errors=True)
        shutil.copytree(kayit.yol("kayit"), hedef + ".tmp")
        os.replace(hedef + ".tmp", hedef)  # a half copy is never taken for the backup


def taslak_al(ad, satirlar, dosya_id, gun):
    """An old draft of the screen becomes a document. No model scan: the pool is enough."""
    try:
        if not belgeler.satir_listesi_mi(satirlar):
            return {"tamam": False, "hata": "yazilamadi"}
        with KILIT:
            kaydi_yedekle()
            satirlar = temiz("\n".join(satirlar)).split("\n")
            gun = gun if isinstance(gun, str) and gun else time.strftime("%Y-%m-%d")
            belge_id, onay = olustur(belgeler.denetle(dosya_id), str(ad or "Taslak"), "", [], satirlar, [], gun,
                                     bos_tarama)
            return {"tamam": True, **sonuc_kur(belge_id, True, onay)}
    except Exception as hata:
        return hata_cevabi(hata)


# ---- Word olarak indirme ----

def bicimsiz(satir):
    """Without the marks of a heading and of bold words."""
    return degisiklik.BASLIK_SATIRI.sub("", satir).replace("**", "")


def satirlari_birlestir(metin):
    """A PDF ends its lines at the edge of the page: the lines of one paragraph become one again."""
    satirlar = metin.split("\n")
    uzunlar = sorted(len(satir) for satir in satirlar if satir.strip())
    genis = 0.7 * uzunlar[int(len(uzunlar) * 0.9)] if uzunlar else 0  # shorter lines end on purpose
    sonuc, onceki = [], ""
    for satir in satirlar:
        devam = len(onceki) >= genis and "\t" not in onceki + satir and not SATIR_BASI.match(satir)
        if devam and sonuc and satir.strip() and not (onceki.rstrip().endswith((":", ";")) or satir.isupper()):
            sonuc[-1] = sonuc[-1].rstrip() + " " + satir.lstrip()
        else:
            sonuc.append(satir)
        onceki = satir
    return "\n".join(sonuc)


def inecek_metin(satirlar, bilgi, dosya_id, gizli):
    """(text to write, pool, opened values). Raises acik_kaldi."""
    if not gizli:
        return belgeler.coz(satirlar)[0], None, []
    with belgeler.KILIT:
        havuz, _ = belgeler.havuz_oku(dosya_id)
    sonuc = belgeler.gizle(satirlar, bilgi.get("acik", []), havuz)
    # checked without the stars, as it will be read: a name must not pass cut by them
    if belgeler.acik_kalan(sonuc["metin"].replace("**", ""), havuz, sonuc["acilanlar"]) is not None:
        raise TaslakHatasi("acik_kaldi")
    return sonuc["metin"], havuz, sonuc["acilanlar"]


def word_temizle(dosya, havuz, acilanlar):
    """Removes the names outside the text. False if a value is still somewhere in the file."""
    belge, _, yerler = word_oku(dosya)
    sozluk = {etiket: deger for etiket, deger in havuz["sozluk"].items() if deger}
    word_bilgilerini_sil(belge, sozluk, "Taslak")
    word_yaz(belge, yerler, [], dosya)
    metinler = [word_oku(dosya)[1]]
    with zipfile.ZipFile(dosya) as paket:
        for ad in paket.namelist():
            if ad.endswith((".xml", ".rels")):
                metinler.append(paket.read(ad).decode("utf-8", errors="ignore"))
    return all(belgeler.acik_kalan(metin, havuz, acilanlar) is None for metin in metinler)


def ozgun_bicimde(belge_id, satirlar, bilgi, dosya_id, gizli, hedef):
    """Writes into a copy of the original Word file. False if that is not possible."""
    asil = yol(belge_id, "asil.docx")
    if not os.path.isfile(asil):
        return False
    try:
        eskiler = set(belgeler.json_oku(yol(belge_id, "kaynak.json")) or [])
        yeni = [satir if satir in eskiler else bicimsiz(satir) for satir in satirlar]
        metin, havuz, acilanlar = inecek_metin(yeni, bilgi, dosya_id, gizli)
        if not word_kopya.kopya_yaz(asil, degisiklik.XML_DISI.sub("", metin).split("\n"), hedef):
            return False
        return not gizli or word_temizle(hedef, havuz, acilanlar)
    except Exception:  # the simple file is made instead
        return False


def taslak_word_indir(belge_id, dosya_id, gizli, yer_sor):
    try:
        bilgi, satirlar = taslak_oku(belge_id)
        metin = inecek_metin(satirlar, bilgi, dosya_id, gizli)[0]
        hedef = yer_sor("Taslak.docx", ".docx")  # the name of a draft may hold a person's name
        if not hedef:
            return {"tamam": False, "vazgecildi": True}
        if not hedef.lower().endswith(".docx"):
            hedef += ".docx"
        gecici = yol(belge_id, "kopya.docx")
        try:
            sade = not ozgun_bicimde(belge_id, satirlar, bilgi, dosya_id, gizli, gecici)
            if sade:
                if bilgi.get("kaynak_bicim") == "pdf":
                    metin = satirlari_birlestir(metin)
                degisiklik.taslak_word(degisiklik.XML_DISI.sub("", metin), gecici)
            shutil.move(gecici, hedef)
        finally:
            if os.path.exists(gecici):
                os.remove(gecici)
        return {"tamam": True, "ad": os.path.basename(hedef), "sade": sade}
    except Exception as hata:
        return hata_cevabi(hata)
