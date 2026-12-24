"""Find private data in the text of a table (Excel, CSV). A table may have thousands of rows, and the models are slow.

So the models read every different cell only once. The rules read every cell. Nothing is skipped silently: see "uyarilar".
"""
import re
from bisect import bisect_right

from .kurallar import kuralla_bul
from .maskeleme import bulgulari_duzenle, cakismalari_coz, dokunanlar, sade
from .yapay_model import modelle_bul

EN_COK_HARF = 160_000  # letters given to the models: one or two minutes of work
EN_COK_GIDEN = 150_000  # letters of one table in a chat request
ORNEK = 20  # cells of a column of long numbers that the models read
# A clear column name is better than any model. Key: name of the column in small letters
SUTUN_TURLERI = {**dict.fromkeys(("ad soyad", "adi soyadi", "ad soyadi", "ad-soyad", "isim soyisim", "soyad", "soyadi", "baba adi",
                                  "ana adi", "anne adi"), "KISI"),
                 **dict.fromkeys(("tc", "tc no", "tckn", "tc kimlik no", "t.c. kimlik no", "kimlik no"), "TC"),
                 **dict.fromkeys(("telefon", "telefon no", "tel", "tel no", "cep", "cep telefonu", "cep no", "gsm"), "TELEFON"),
                 **dict.fromkeys(("adres", "adresi", "ev adresi", "iş adresi"), "ADRES"), "iban": "IBAN", "iban no": "IBAN",
                 **dict.fromkeys(("vergi no", "vkn", "hesap no", "kart no", "pasaport no", "sgk no", "sicil no", "öğrenci no",
                                  "müşteri no", "ehliyet no"), "NUMARA")}
BOS_DEGERLER = ("yok", "var", "belirsiz", "bilinmiyor", "toplam", "genel toplam", "ortalama")


def sutun_turu(baslik, deger):
    """The type of a cell if the name of its column tells it, or None."""
    tur = SUTUN_TURLERI.get(sade(baslik))
    if tur in ("KISI", "ADRES"):
        harf = len(re.findall(r"[^\W\d_]", deger))
        return tur if harf >= 2 and sade(deger) not in BOS_DEGERLER and (tur == "ADRES" or not re.search(r"\d", deger)) else None
    return tur if tur and len(re.findall(r"\d", deger)) >= 4 else None


def hucreleri_ayir(metin, yerler, kuralin):
    """kuralin: finds of the rules; a cell that is completely found is not read again. Sort the cells into three groups. Return (finds, cells for the models, {column: cells that wait for a decision})."""
    bulunan, okunacak, bekleyen = [], [], {}
    gorulen, ornekler, onceki = set(), {}, 0
    for bas, uzunluk, no, satir, sutun in yerler:
        baslik = re.sub(r"^; |^(?:.*\n)*Satır \d+: ", "", metin[onceki:bas]).removesuffix(": ")
        onceki = bas + uzunluk
        deger = metin[bas:onceki]
        tur = sutun_turu(baslik, deger)
        if tur:
            bulunan.append((bas, onceki, tur))
            continue
        bulunmus = dokunanlar(kuralin, bas, onceki)
        if (baslik, deger) in gorulen or bulunmus and bulunmus[0][0] <= bas and bulunmus[0][1] >= onceki:
            continue
        gorulen.add((baslik, deger))
        if not re.search(r"[^\W\d]", deger):
            if not re.search(r"\d{6}", re.sub(r"[ -]", "", deger)):
                continue  # an amount, a date, an order number: the rules have read it
            ornekler[no, sutun] = ornekler.get((no, sutun), 0) + 1
            if ornekler[no, sutun] > ORNEK:
                bekleyen.setdefault((no, sutun, baslik), []).append((bas, onceki))
                continue
        okunacak.append((bas, onceki, baslik, (no, satir), (no, sutun)))
    return bulunan, okunacak, bekleyen


def model_metni(metin, yerler, okunacak):
    """Write the cells into a short text. Return (text, [(start in it, start in the table text, length)], number of cells left out)."""
    metin_sonu = yerler[-1][0] + yerler[-1][1]
    diger = [(e.start(1), e.end(1)) for e in re.finditer(r"^Sayfa: (.+)$", metin[:metin_sonu], re.MULTILINE)]
    diger.append((metin_sonu, len(metin)))  # notes, charts and links stand after the cells
    parcalar, yazi, uzunluk, onceki_satir = [], [], 0, None

    def ekle(ek):
        nonlocal uzunluk
        yazi.append(ek)
        uzunluk += len(ek)
    for bas, son in diger:
        parcalar.append((uzunluk, bas, son - bas))
        ekle(metin[bas:son] + "\n")
    for i, (bas, son, baslik, satir, _) in enumerate(okunacak):
        if uzunluk > EN_COK_HARF:
            return "".join(yazi), parcalar, len(okunacak) - i
        ekle(("; " if satir == onceki_satir else "\n") + (baslik + ": " if baslik else ""))
        parcalar.append((uzunluk, bas, son - bas))
        ekle(metin[bas:son])
        onceki_satir = satir
    return "".join(yazi), parcalar, 0


def yerine_cevir(bulunan, parcalar):
    """Places in the short text -> places in the table text. A find over two cells becomes two finds."""
    baslar, sonuc = [p[0] for p in parcalar], []
    for bas, son, tur in bulunan:
        i = max(bisect_right(baslar, bas) - 1, 0)
        while i < len(parcalar) and parcalar[i][0] < son:
            yer, asil, uzunluk = parcalar[i]
            x, y = max(bas - yer, 0), min(son - yer, uzunluk)
            if x < y:
                sonuc.append((asil + x, asil + y, tur))
            i += 1
    return sonuc


def tablo_tara(metin, yerler, modeller, ilerleme=None):
    """Return (finds, warnings)."""
    kuralin = cakismalari_coz(kuralla_bul(metin))
    bulunan, okunacak, bekleyen = hucreleri_ayir(metin, yerler, kuralin)
    yazi, parcalar, kalan = model_metni(metin, yerler, okunacak)
    modelin = yerine_cevir(modelle_bul(modeller, yazi, ilerleme), parcalar)
    uyarilar = []
    if kalan:
        uyarilar.append(f"Tablo çok büyük: {kalan} hücreyi yapay zekâ modelleri okumadı, yalnız kurallar taradı. İsim ve adresleri siz denetleyin.")
    for (no, sutun, baslik), hucreler in bekleyen.items():
        turler = {bas: tur for bas, _, tur in modelin}
        ornek_turleri = [turler.get(bas) for bas, _, _, _, yer in okunacak if yer == (no, sutun)]
        tur = max(set(ornek_turleri), key=ornek_turleri.count)
        if tur:
            bulunan += [(bas, son, tur) for bas, son in hucreler]
        karar = "hepsi gizlendi" if tur else "açık bırakıldı"
        uyarilar.append(f"“{baslik or 'Adsız'}” sütununda uzun numaralar var. Modeller ilk {ORNEK} numaraya baktı, sütun {karar}.")
    return bulgulari_duzenle(metin, kuralin + bulunan + modelin), uyarilar


def tabloyu_kisalt(metin):
    """Only the first rows of a very big table go to the AI, and it is told so. Return (text, rows sent, all rows)."""
    toplam = len(re.findall(r"^Satır \d+: ", metin, re.MULTILINE))
    if len(metin) <= EN_COK_GIDEN:
        return metin, toplam, toplam
    kisa = metin[:metin.rfind("\n", 0, EN_COK_GIDEN) + 1]
    giden = len(re.findall(r"^Satır \d+: ", kisa, re.MULTILINE))
    return kisa + (f"(Tabloda {toplam} dolu satır var, yalnız ilk {giden} satır verildi. Kalan satırları ve sayfaları görmüyorsun; "
                   "toplam veya sayım sorulursa bunu mutlaka söyle.)"), giden, toplam
