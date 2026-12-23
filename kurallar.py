"""Find private data that has a fixed format: ID number, IBAN, phone, e-mail, plate, birth date, file number."""
import csv
import re
from pathlib import Path

KELIME_DOSYASI = Path(__file__).parent / "veri" / "hassas_kelimeler.csv"

TARIH = r"\d{1,2}[./-]\d{1,2}[./-]\d{4}|(?:19|20)\d{2}-\d{2}-\d{2}|\d{1,2} (?:Ocak|Şubat|Mart|Nisan|Mayıs|Haziran|Temmuz|Ağustos|Eylül|Ekim|Kasım|Aralık) \d{4}"


def kucult(metin):
    """Turkish lower case. The length never changes, so positions stay correct."""
    return metin.replace("I", "ı").replace("İ", "i").lower()


def rakamlar(metin):
    return "".join(k for k in metin if k in "0123456789")


def tc_gecerli_mi(tc):
    """The last two digits of a Turkish ID number are calculated from the others."""
    r = [int(k) for k in rakamlar(tc)]
    if len(r) != 11 or r[0] == 0:
        return False
    tekler = r[0] + r[2] + r[4] + r[6] + r[8]
    ciftler = r[1] + r[3] + r[5] + r[7]
    onuncu = (tekler * 7 - ciftler) % 10
    on_birinci = sum(r[:10]) % 10
    return r[9] == onuncu and r[10] == on_birinci


def iban_gecerli_mi(iban):
    """Move TR and the check digits to the end (T=29, R=27); the remainder must be 1."""
    r = rakamlar(iban)
    return len(r) == 24 and int(r[2:] + "2927" + r[:2]) % 97 == 1


def kod_gecerli_mi(kod):
    """The word after "barkod" may be normal text; a code has digits."""
    return len(rakamlar(kod)) >= 2


def plaka_gecerli_mi(plaka):
    """'45 TL 200' looks like a plate but it is an amount."""
    return "TL" not in plaka


# (type, pattern, extra check). The pattern finds candidates, the check removes false ones.
KURALLAR = [
    ("EPOSTA", r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+", None),
    ("IBAN", r"\b[Tt][Rr]\d{2}(?: ?\d){22}(?!\d)", iban_gecerli_mi),
    ("TC", r"(?<!\d)\d(?:[ .-]?\d){10}(?!\d)", tc_gecerli_mi),
    # Phone with 0 or +90 in front, then without a prefix (only mobile numbers or with brackets)
    ("TELEFON", r"(?<!\d)(?:\+90|0)[ .-]?\(?[2-5]\d{2}\)?[ .-]?\d{3}[ .-]?\d{2}[ .-]?\d{2}(?!\d)", None),
    ("TELEFON", r"(?<!\d)\(0?[2-5]\d{2}\)[ .-]?\d{3}[ .-]?\d{2}[ .-]?\d{2}(?!\d)", None),
    ("TELEFON", r"(?<!\d)5\d{2}[ .-]\d{3}[ .-]\d{2}[ .-]?\d{2}(?!\d)", None),
    ("PLAKA", r"(?<!\w)(?:0[1-9]|[1-7]\d|8[01]) ?(?:[A-Z] ?\d{4,5}|[A-Z]{2} ?\d{3,4}|[A-Z]{3} ?\d{2,3})(?!\w)", plaka_gecerli_mi),
    # Only a date next to the word "doğum" is private; other dates are left alone
    ("DOGUM", rf"(?i:do[ğg]um)[^\d\n]{{0,25}}({TARIH})", None),
    ("DOGUM", rf"({TARIH})(?= do[ğg]umlu)", None),
    ("DOGUM", rf"(?i:do[ğg]\.|d\. ?t\.)[^\d\n]{{0,15}}({TARIH})", None),
    # Court and enforcement files: "2025/310 Esas", "Soruşturma No: 2025/77", "poliçe no 4455667". An amount in TL is not a file.
    ("DOSYANO", r"(\d{4} ?/ ?\d+)(?= ?(?:E|K|Esas|Karar|D\. ?İş|Sor|Soruşturma)\b)", None),
    ("DOSYANO", r"(?i:esas|karar|soruşturma|dosya|takip|[iİ]cra|yevmiye|poliçe|başvuru)[^\d\n]{0,25}"
                r"(\d{4} ?/ ?\d+|\d{4,}(?:[/-]\d+)*)(?![\d.,]*\d| ?TL)", None),
    ("DOSYANO", r"(\d{4} ?/ ?\d+)(?= ?sayılı (?:dosya|takip|karar))", None),
    ("DOSYANO", r"(?i:sözleşme|belge) (?i:no)[\s:.]{1,10}((?:[A-ZÇĞİÖŞÜ]{1,4}-)?\d{4}/\d+)", None),
    # "Baro sicil no: 12345", "Personel sicil no: AB-0123", "SGK işyeri sicil no: 9 9999 99 99 0000000 099 99-99 / 000"
    ("NUMARA", r"(?i:sicil (?:no|numaras[ıi]))[\s:.]{1,10}((?:[A-ZÇĞİÖŞÜ]{1,4}-)?\d(?:[ /-]{0,3}\d){3,})", None),
    # Anyone can open the document on the internet with this number: "Barkod No: AB12CD34", "Belge Doğrulama Kodu: 1234-5678"
    ("NUMARA", r"(?i:(?:barkod|karekod|do[ğg]rulama)(?: ?(?:no|kodu?|numaras[ıi]|numara))?)[\s:.=–-]{1,10}"
               r"([A-Za-z0-9](?:-?[A-Za-z0-9]){5,})(?![\w-])", kod_gecerli_mi),
]


def kelimeleri_oku(yol=KELIME_DOSYASI):
    """Words the user always wants to hide, for example a project name. The list is empty at the start."""
    try:
        with open(yol, encoding="utf-8-sig", newline="") as f:
            return [(s["tur"], kucult(s["kelime"].strip())) for s in csv.DictReader(f, delimiter=";") if s["kelime"].strip()]
    except FileNotFoundError:
        return []


def bolunen_sayilari_bul(metin):
    """A number that was broken at the end of a line: "0555 000 00" + "01". Return a list of (start, end, type).

    Numbers in table cells or in lines without a word do not belong together. An IBAN has a strong check, so it needs no such test.
    """
    tek_satir, bulunan = metin.replace("\n", " "), []
    for tur, desen, kontrol in KURALLAR:
        if tur not in ("TC", "IBAN", "TELEFON"):
            continue
        for e in re.finditer(desen, tek_satir):
            if metin.count("\n", e.start(), e.end()) != 1 or (kontrol and not kontrol(e.group())):
                continue
            satir_basi, satir_sonu = metin.rfind("\n", 0, e.start()) + 1, metin.find("\n", e.end())
            satirlar = metin[satir_basi:satir_sonu if satir_sonu >= 0 else None]
            ilk = metin[e.start():e.end()].split("\n")[0]
            if tur == "IBAN" or len(rakamlar(ilk)) >= 3 and "\t" not in satirlar \
                    and re.search(r"[^\W\d]{2,}", metin[satir_basi:e.start()]):
                bulunan.append((e.start(), e.end(), tur))
    return bulunan


def kuralla_bul(metin):
    """Return a list of (start, end, type)."""
    bulunan = bolunen_sayilari_bul(metin)
    for tur, desen, kontrol in KURALLAR:
        for e in re.finditer(desen, metin):
            grup = 1 if e.lastindex else 0
            if kontrol is None or kontrol(e.group(grup)):
                bulunan.append((e.start(grup), e.end(grup), tur))
    kucuk = kucult(metin)
    for tur, kelime in kelimeleri_oku():
        for e in re.finditer(r"\b" + re.escape(kelime) + r"\w*", kucuk):
            bulunan.append((e.start(), e.end(), tur))
    return bulunan
