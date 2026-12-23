"""Read an Excel (.xlsx) or CSV file and change parts of its cells. Colours, charts and column widths stay the same.

An .xlsx file is a zip of XML files. We change only the XML that must change; all other files are copied byte by byte.
"""
import colorsys
import copy
import html
import io
import posixpath
import re
import zipfile
from bisect import bisect_left, bisect_right, insort
from collections import Counter
from datetime import datetime, timedelta
from decimal import ROUND_HALF_UP, Decimal, InvalidOperation
from pathlib import Path
from urllib.parse import quote, unquote

from lxml import etree
from openpyxl.formula.translate import Translator
from openpyxl.styles.colors import COLOR_INDEX
from openpyxl.styles.numbers import BUILTIN_FORMATS, is_date_format
from openpyxl.utils import column_index_from_string, get_column_letter, range_boundaries

from maskeleme import degistir

EN_BUYUK_BOYUT = 200 * 1024 * 1024  # a small zip can open to a huge size ("zip bomb")
EN_COK_SATIR = 200  # rows sent to the screen in one call
BASLIK_BOYU = 30  # the column name is written on every row, so a long one is cut
AYLAR = ("Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık")
GUNLER = ("Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar")
GORUNMEZ = re.compile("_x000[dD]_|[\u200b\u00ad\ufeff]")  # invisible letters hide names from the rules
DUZ_ISARETLER = str.maketrans({**dict.fromkeys("\n\r\t\u00a0\u202f" + "".join(map(chr, range(0x2000, 0x200b))), " "),
                               **dict.fromkeys("\u2010\u2011\u2012\u2013\u2014\u2015\u2212", "-")})
OLE_BASI = b"\xd0\xcf\x11\xe0"  # first bytes of old Office files and of encrypted new ones

FORMUL_ETIKETLERI = {"f", "formula", "formula1", "formula2", "definedName", "calculatedColumnFormula", "totalsRowFormula"}
UST_ALT_BILGI = {"oddHeader", "oddFooter", "evenHeader", "evenFooter", "firstHeader", "firstFooter"}
UST_BILGI_KODU = re.compile(r'(&(?:"[^"]*"|K[0-9A-Fa-f]{6}|K\d\d[+-]\d{3}|\d+|[A-Za-z&]))')  # &L, &"Arial,Bold", &12
YAZI_OZELLIKLERI = {"prompt", "promptTitle", "error", "errorTitle", "tooltip", "display", "descr", "title", "comment",
                    "description", "altText", "altTextSummary", "caption", "totalsRowLabel"}
YAPI_OZELLIKLERI = {"ref", "sqref", "uri", "Requires", "Ignorable", "spans", "uid", "id", "type"}
ADSIZ_PARCALAR = ("[Content_Types].xml", "xl/styles.xml", "xl/sharedStrings.xml", "xl/theme/", "docProps/", "xl/persons/")
SILINEN_PARCALAR = re.compile(r"docProps/(thumbnail|custom)|_xmlsignatures/|xl/revisions/|docMetadata/")
PARCA_ADLARI = (("comment", "Not"), ("threaded", "Not"), ("drawing", "Şekil"), ("chart", "Grafik"), ("diagram", "Şekil"),
                ("pivot", "Özet tablo"), ("externalLink", "Dış bağlantı"), ("worksheet", "Sayfa ek yazısı"))
DENETLENEMEYEN = (("xl/media/", "resim", "Resimlerin içindeki yazılar denetlenmedi."),
                  ("vbaProject", "makro dosyası", "Makroların içi denetlenmedi."),
                  ("xl/embeddings/", "gömülü dosya", "Gömülü dosyaların içi denetlenmedi."),
                  ("xl/model/", "veri modeli", "Veri modelinin içi denetlenmedi."),
                  ("customXml/", "ek veri parçası", "Power Query gibi ek verilerin içi tam denetlenmedi."),
                  ("xl/connections", "veri bağlantısı", "Bağlantı bilgilerinde şifre veya sunucu adı olabilir."))


# ---------- small helpers ----------

def ad(oge):
    """Tag name without the namespace: {http://...}row -> row."""
    return etree.QName(oge).localname


def duz(yazi):
    """Line breaks and special spaces become a normal space. The length never changes, so positions stay correct."""
    return yazi.translate(DUZ_ISARETLER)


def temiz(yazi):
    return GORUNMEZ.sub("", yazi or "")


def yazi_ogeleri(kap):
    """Rich text is split into many <t> pieces. <rPh> is only a reading help."""
    return [t for t in kap.iter("{*}t") if ad(t.getparent()) != "rPh"]


def birlesik_yazi(kap):
    return "".join(temiz(t.text) for t in yazi_ogeleri(kap))


def acik_mi(oge, ozellik):
    return oge.get(ozellik) in ("1", "true")


# ---------- the zip package ----------

def paketi_oku(yol):
    """Return {file name in the zip: bytes}. Raise ValueError with a clear message if it is not a readable .xlsx."""
    ham = Path(yol).read_bytes()
    if not ham:
        raise ValueError("Dosya boş.")
    if ham.startswith(OLE_BASI):
        if "EncryptedPackage".encode("utf-16-le") in ham:
            raise ValueError("Dosya şifreli. Şifresini Excel'de kaldırıp yeniden kaydedin.")
        raise ValueError("Bu eski biçimi Excel'de açıp yeni biçimde kaydedin.")
    dosyalar, kalan = {}, EN_BUYUK_BOYUT
    try:
        with zipfile.ZipFile(io.BytesIO(ham)) as paket:
            for bilgi in paket.infolist():
                if bilgi.flag_bits & 1:
                    raise ValueError("Dosya şifreli. Şifresini kaldırıp yeniden deneyin.")
                with paket.open(bilgi) as dosya:
                    dosyalar[bilgi.filename] = dosya.read(kalan + 1)  # never read more than the limit
                kalan -= len(dosyalar[bilgi.filename])
                if kalan < 0:
                    raise ValueError("Dosya açılınca çok büyüyor. Daha küçük bir dosya deneyin.")
    except (zipfile.BadZipFile, NotImplementedError, EOFError, OSError, zipfile.zlib.error):
        raise ValueError("Dosya açılamadı. Bozuk olabilir.")
    return dosyalar


def xml_ac(icerik):
    """Outside entities and network are off: an XML file must not read other files."""
    ayar = etree.XMLParser(resolve_entities=False, no_network=True, load_dtd=False)
    kok = etree.fromstring(icerik, ayar)
    if kok.getroottree().docinfo.doctype:
        raise ValueError("Dosyada izin verilmeyen bir XML tanımı var.")
    return kok


def kokleri_ac(dosyalar):
    """Return {file name: XML root}. Old drawing files (.vml) may be broken XML; then they stay as bytes."""
    kokler = {}
    for isim, icerik in dosyalar.items():
        if isim.endswith((".xml", ".rels", ".vml")) and icerik.strip():
            try:
                kokler[isim] = xml_ac(icerik)
            except etree.XMLSyntaxError:
                if not isim.endswith(".vml"):
                    raise ValueError("Dosya açılamadı. Bozuk olabilir.")
    return kokler


def bag_dosyasi(parca):
    """xl/workbook.xml -> xl/_rels/workbook.xml.rels: the list of files that this part uses."""
    klasor, isim = posixpath.split(parca)
    return posixpath.join(klasor, "_rels", isim + ".rels")


def baglari_oku(kokler, parca):
    """Return {id: (type, file name or address, xml element)}."""
    kok = kokler.get(bag_dosyasi(parca))
    baglar = {}
    for bag in kok.iterfind("{*}Relationship") if kok is not None else ():
        hedef = bag.get("Target", "")
        if bag.get("TargetMode") != "External":
            hedef = posixpath.normpath(posixpath.join("/", posixpath.dirname(parca), hedef)).lstrip("/")
        baglar[bag.get("Id")] = (bag.get("Type", "").split("/")[-1], hedef, bag)
    return baglar


def bag_kimligi(oge):
    """The r:id attribute, or None."""
    return next((deger for isim, deger in oge.attrib.items() if isim.endswith("}id")), None)


def kitabi_bul(kokler):
    """The main file is usually xl/workbook.xml."""
    for tur, hedef, _ in baglari_oku(kokler, "").values():
        if tur == "officeDocument" and hedef in kokler and "[Content_Types].xml" in kokler and ad(kokler[hedef]) == "workbook":
            return hedef
        if tur == "officeDocument" and hedef.endswith(".bin"):
            raise ValueError("Bu .xlsb biçimi açılamıyor. Excel'de .xlsx olarak kaydedin.")
    raise ValueError("Bu dosya bir Excel dosyası değil veya bozuk.")


# ---------- how a number looks on the screen ----------

def genel_sayi(sayi):
    return str(int(sayi)) if sayi == int(sayi) else format(sayi, ".10g").replace(".", ",")


def bicim_sec(sayi, bicim):
    """A format has parts for positive;negative;zero, or conditions: [<=9999999]### ## ##;(0###) ### ## ##"""
    bolumler = re.split(r';(?=(?:[^"]*"[^"]*")*[^"]*$)', bicim)
    kosul = re.search(r"\[(<=|<|>=|>|=)(\d+)\]", bolumler[0])
    if kosul:
        islem, sinir = kosul.group(1), int(kosul.group(2))
        uygun = (sayi < sinir and "<" in islem) or (sayi > sinir and ">" in islem) or (sayi == sinir and "=" in islem)
        return bolumler[0 if uygun or len(bolumler) == 1 else 1], sayi
    if sayi < 0 and len(bolumler) > 1:
        return bolumler[1], -sayi
    return bolumler[2 if sayi == 0 and len(bolumler) > 2 else 0], sayi


def tarih_yaz(sayi, bicim, baslangic):
    """31121 -> 15.03.1985. The letter m is a month, but next to h or s it is a minute."""
    an = baslangic + timedelta(seconds=round(sayi * 86400))
    yarim_gun = "AM/PM" in bicim.upper()
    parcalar = re.findall(r'"[^"]*"|\\.|(?i:am/pm|y+|m+|d+|h+|s+)|.', bicim)
    harfler = [p[0].lower() if re.match(r"(?i)[ymdhs]", p) else "" for p in parcalar]
    sonuc, onceki = "", ""
    for i, parca in enumerate(parcalar):
        harf, boy = harfler[i], len(parca)
        sonraki = next((h for h in harfler[i + 1:] if h), "")
        if harf == "y":
            sonuc += f"{an.year}" if boy > 2 else f"{an.year % 100:02}"
        elif harf == "m" and (onceki == "h" or sonraki == "s"):
            sonuc += f"{an.minute:0{min(boy, 2)}}"
        elif harf == "m":
            sonuc += AYLAR[an.month - 1][:3 if boy == 3 else None] if boy > 2 else f"{an.month:0{boy}}"
        elif harf == "d":
            sonuc += GUNLER[an.weekday()][:3 if boy == 3 else None] if boy > 2 else f"{an.day:0{boy}}"
        elif harf == "h":
            sonuc += f"{(an.hour % 12 or 12) if yarim_gun else an.hour:0{min(boy, 2)}}"
        elif harf == "s":
            sonuc += f"{an.second:0{min(boy, 2)}}"
        elif parca.upper() == "AM/PM":
            sonuc += "ÖÖ" if an.hour < 12 else "ÖS"
        else:
            sonuc += "." if parca == "/" else parca.strip('"').lstrip("\\")  # Turkish Excel writes / as .
        onceki = harf or onceki
    return sonuc.strip()


def haneleri_diz(rakamlar, kalip, ayir):
    """Put the digits into the places from right to left: 5551112233 in "0### ### ## ##" -> 0555 111 22 33."""
    parcalar = re.findall(r'"[^"]*"|\\.|.', kalip)
    ilk = next((i for i, p in enumerate(parcalar) if p in "0#?"), -1)
    kalan, sonuc, sayac = list(rakamlar), "", 0
    for i in range(len(parcalar) - 1, -1, -1):
        parca = parcalar[i]
        if parca not in "0#?":
            sonuc = parca.strip('"').lstrip("\\") + sonuc
            continue
        haneler = [kalan.pop() if kalan else "0" if parca == "0" else ""]
        if i == ilk:
            haneler += kalan[::-1]
        for hane in haneler:
            if hane and ayir and sayac and sayac % 3 == 0:
                sonuc = "." + sonuc
            sonuc = hane + sonuc
            sayac += 1
    return sonuc


def sayi_goster(ham, bicim, baslangic):
    """The file keeps the plain number; the format tells how the user sees it."""
    try:
        sayi = float(ham)
        bolum, deger = bicim_sec(sayi, bicim)
        tarih_mi = is_date_format(bolum)
        bolum = re.sub(r"\[\$([^\]-]*)[^\]]*\]", r'"\1"', bolum)  # [$TL-41F] -> "TL"
        bolum = re.sub(r"\[(h+|m+|s+)\]", r"\1", bolum, flags=re.I)
        bolum = re.sub(r'\[[^\]]*\]|_.|\*.', "", bolum)
        if tarih_mi:
            return tarih_yaz(sayi, bolum.replace(";@", ""), baslangic)
        iskelet = re.sub(r'"[^"]*"|\\.', lambda e: "x" * len(e.group()), bolum)  # hide the fixed text, keep positions
        yerler = [e.start() for e in re.finditer("[0#?]", iskelet)]
        if not yerler or re.search("[eE][+-]|/|General|@", iskelet):
            return genel_sayi(sayi)
        if "%" in iskelet:
            deger *= 100
        nokta = iskelet.find(".", yerler[0], yerler[-1])
        tam_son = nokta if nokta >= 0 else yerler[-1] + 1
        ondalik = re.sub("[^0#?]", "", iskelet[nokta:yerler[-1] + 1]) if nokta >= 0 else ""
        adim = Decimal(1).scaleb(-len(ondalik))
        tam, _, kesir = str(Decimal(repr(abs(deger))).quantize(adim, ROUND_HALF_UP)).partition(".")
        while kesir and ondalik[len(kesir) - 1] == "#" and kesir[-1] == "0":
            kesir = kesir[:-1]
        ayir = "," in iskelet[:tam_son]
        kalip = "".join(k for k, i in zip(bolum[:tam_son], iskelet) if i != ",")
        son = re.sub(r'"([^"]*)"|\\(.)', lambda e: e.group(1) or e.group(2) or "", bolum[yerler[-1] + 1:])
        yazi = haneleri_diz(tam.lstrip("0"), kalip, ayir) + ("," + kesir if kesir else "") + son
        return ("-" if deger < 0 else "") + yazi.strip()
    except (ValueError, OverflowError, InvalidOperation):
        return ham


# ---------- cell styles ----------

def tema_renkleri(kokler):
    """The colour list of the theme. Excel swaps the first four."""
    kok = next((kokler[isim] for isim in sorted(kokler) if isim.startswith("xl/theme/theme")), None)
    sema = kok.find(".//{*}clrScheme") if kok is not None else None
    if sema is None:
        return []
    renkler = [(r[0].get("lastClr") or r[0].get("val") or "000000") if len(r) else "000000" for r in sema]
    return [renkler[1], renkler[0], renkler[3], renkler[2]] + renkler[4:] if len(renkler) > 3 else renkler


def renk_oku(oge, tema):
    """Return "#rrggbb" or None (automatic colour)."""
    if oge is None:
        return None
    renk = oge.get("rgb")
    if oge.get("theme") and int(oge.get("theme")) < len(tema):
        renk = tema[int(oge.get("theme"))]
    elif oge.get("indexed") and int(oge.get("indexed")) < len(COLOR_INDEX):
        renk = COLOR_INDEX[int(oge.get("indexed"))]
    if not renk or not re.fullmatch("(?:[0-9A-Fa-f]{2})?[0-9A-Fa-f]{6}", renk):
        return None
    renk, ton = renk[-6:], float(oge.get("tint", 0))
    if ton:  # lighter or darker version of the same colour
        h, isik, s = colorsys.rgb_to_hls(*(int(renk[i:i + 2], 16) / 255 for i in (0, 2, 4)))
        isik = isik * (1 + ton) if ton < 0 else isik * (1 - ton) + ton
        renk = "".join(f"{round(k * 255):02x}" for k in colorsys.hls_to_rgb(h, isik, s))
    return "#" + renk.lower()


def isaretli_mi(yazi_tipi, etiket):
    oge = yazi_tipi.find("{*}" + etiket)
    return oge is not None and oge.get("val") not in ("0", "false")


def stilleri_oku(kokler, stil_parcasi):
    """Return a list: style number -> {"bicim", "kalin", "italik", "hizala", "zemin", "yazi_rengi"}."""
    kok = kokler.get(stil_parcasi)
    if kok is None:
        return []
    tema = tema_renkleri(kokler)
    bicimler = {**BUILTIN_FORMATS, 14: "dd.mm.yyyy", 22: "dd.mm.yyyy hh:mm"}
    for b in kok.iterfind("{*}numFmts/{*}numFmt"):
        bicimler[int(b.get("numFmtId"))] = b.get("formatCode")
    yazi_tipleri = [{"kalin": isaretli_mi(y, "b"), "italik": isaretli_mi(y, "i"), "yazi_rengi": renk_oku(y.find("{*}color"), tema)}
                    for y in kok.iterfind("{*}fonts/{*}font")]
    zeminler = []
    for z in kok.iterfind("{*}fills/{*}fill"):
        dolgu = z.find("{*}patternFill")
        bos = dolgu is not None and dolgu.get("patternType", "none") == "none"
        zeminler.append(None if bos else renk_oku(z.find("{*}patternFill/{*}fgColor"), tema))
    stiller = []
    for x in kok.iterfind("{*}cellXfs/{*}xf"):
        hiza = x.find("{*}alignment")
        yatay = hiza.get("horizontal", "general") if hiza is not None else "general"
        yazi_tipi = int(x.get("fontId", 0))
        zemin = int(x.get("fillId", 0))
        stiller.append({"bicim": bicimler.get(int(x.get("numFmtId", 0)), "General"),
                        "hizala": {"left": "left", "center": "center", "centerContinuous": "center", "right": "right"}.get(yatay),
                        "zemin": zeminler[zemin] if zemin < len(zeminler) else None,
                        **(yazi_tipleri[yazi_tipi] if yazi_tipi < len(yazi_tipleri) else {})})
    return stiller


# ---------- reading the cells ----------

def hucreleri_gez(kok):
    """Yield (row, column, <c> element). The address may be missing; then the cell follows the previous one."""
    satir = 0
    for satir_ogesi in kok.iterfind("{*}sheetData/{*}row"):
        satir, sutun = int(satir_ogesi.get("r", satir + 1)), 0
        for c in satir_ogesi.iterfind("{*}c"):
            adres = c.get("r")
            sutun = column_index_from_string(adres.rstrip("0123456789")) if adres else sutun + 1
            yield satir, sutun, c


def hucre_yazisi(c, paylasilan, stiller, baslangic):
    """The text of a cell as the user sees it."""
    tur, v = c.get("t", "n"), c.find("{*}v")
    if tur == "inlineStr":
        return birlesik_yazi(c)
    if v is None or not v.text:
        return ""
    if tur == "s":
        return paylasilan[int(v.text)]
    if tur == "b":
        return "DOĞRU" if v.text == "1" else "YANLIŞ"
    if tur == "n":
        stil = int(c.get("s", 0))
        return sayi_goster(v.text, stiller[stil]["bicim"] if stil < len(stiller) else "General", baslangic)
    return temiz(v.text)


def sayfalari_oku(kokler, kitap):
    """Return [(name, file name, hidden?)] in the order of the workbook."""
    baglar = baglari_oku(kokler, kitap)
    sayfalar = []
    for s in kokler[kitap].iterfind("{*}sheets/{*}sheet"):
        parca = baglar.get(bag_kimligi(s), ("", "", None))[1]
        if parca in kokler and ad(kokler[parca]) == "worksheet":  # a chart sheet has no cells
            sayfalar.append((s.get("name", ""), parca, s.get("state", "visible") != "visible"))
    return sayfalar


def tabloyu_oku(kok, isim, parca, gizli, paylasilan, stiller, baslangic):
    hucreler = {}
    for satir, sutun, c in hucreleri_gez(kok):
        hucreler[satir, sutun] = {"yazi": hucre_yazisi(c, paylasilan, stiller, baslangic), "stil": int(c.get("s", 0)),
                                  "sayi_mi": c.get("t", "n") == "n"}
    genislikler = [(int(s.get("min")), int(s.get("max")), float(s.get("width", 9.14))) for s in kok.iterfind("{*}cols/{*}col")]
    olcu = kok.find("{*}sheetFormatPr")
    olcu = {} if olcu is None else olcu.attrib
    return {"ad": isim, "parca": parca, "gizli": gizli, "hucreler": hucreler, "genislikler": genislikler,
            "genislik": float(olcu.get("defaultColWidth", 9.14)), "yukseklik": float(olcu.get("defaultRowHeight", 15)),
            "yukseklikler": {int(s.get("r")): float(s.get("ht")) for s in kok.iterfind("{*}sheetData/{*}row") if s.get("ht") and s.get("r")},
            "birlesik": [b.get("ref") for b in kok.iterfind("{*}mergeCells/{*}mergeCell")]}


def excel_oku(yol):
    """Return (document, text, places). A place is (start, length, table number, row, column)."""
    dosyalar = paketi_oku(yol)
    kokler = kokleri_ac(dosyalar)
    kitap = kitabi_bul(kokler)
    parcalar = {tur: hedef for tur, hedef, _ in baglari_oku(kokler, kitap).values()}
    try:
        stiller = stilleri_oku(kokler, parcalar.get("styles"))
        ortak = kokler.get(parcalar.get("sharedStrings"))
        paylasilan = [birlesik_yazi(si) for si in ortak.iterfind("{*}si")] if ortak is not None else []
        ayar = kokler[kitap].find("{*}workbookPr")
        baslangic = datetime(1904, 1, 1) if ayar is not None and acik_mi(ayar, "date1904") else datetime(1899, 12, 30)
        tablolar = [tabloyu_oku(kokler[parca], isim, parca, gizli, paylasilan, stiller, baslangic)
                    for isim, parca, gizli in sayfalari_oku(kokler, kitap)]
    except (IndexError, TypeError, ValueError, KeyError):
        raise ValueError("Dosya açılamadı. Bozuk olabilir.")
    metin, yerler = metni_kur(tablolar)
    metin += diger_yazilari_topla(kokler, tablolar)
    if not yerler:
        raise ValueError("Dosya boş: hücrelerde yazı yok.")
    belge = {"dosyalar": dosyalar, "kitap": kitap, "ortak": parcalar.get("sharedStrings"), "tablolar": tablolar,
             "stiller": stiller, "baslangic": baslangic, "metin": metin}
    return belge, metin, yerler


# ---------- cells -> one text ----------

def satirlara_ayir(tablo):
    """Return {row: [(column, cell), ...]} for the cells with text."""
    satirlar = {}
    for (satir, sutun), hucre in sorted(tablo["hucreler"].items()):
        if hucre["yazi"].strip():
            satirlar.setdefault(satir, []).append((sutun, hucre))
    return satirlar


def baslik_satiri(satirlar, csv_mi):
    """Find the row with the column names: only text, no digits, and it looks different from the next row. 0: not found."""
    numaralar = list(satirlar)
    for i, no in enumerate(numaralar[:10]):
        hucreler = satirlar[no]
        if len(hucreler) < 2 or i + 1 == len(numaralar):
            continue
        if any(re.search(r"[\d@]", h["yazi"]) or len(h["yazi"]) > 40 for _, h in hucreler):
            return 0
        sonraki = satirlar[numaralar[i + 1]]
        farkli = {h["stil"] for _, h in hucreler}.isdisjoint(h["stil"] for _, h in sonraki)
        rakamli = len(hucreler) > 2 and any(re.search(r"\d", h["yazi"]) for _, h in sonraki)
        return no if farkli or rakamli or csv_mi else 0
    return 0


def metni_kur(tablolar, csv_mi=False):
    """Every row is a line: "Satır 2: Ad Soyad: Elif Taşkın; TC: 10000000146". Column names are not places."""
    metin, yerler = io.StringIO(), []
    for no, tablo in enumerate(tablolar, 1):
        satirlar = satirlara_ayir(tablo)
        baslik_no = baslik_satiri(satirlar, csv_mi)
        basliklar = {sutun: duz(h["yazi"]).strip()[:BASLIK_BOYU].strip(" :") for sutun, h in satirlar.get(baslik_no, [])}
        metin.write(f"Sayfa: {tablo['ad']}{' (gizli sayfa)' if tablo['gizli'] else ''}\n")
        for satir, hucreler in satirlar.items():
            metin.write(f"Satır {satir}: ")
            for i, (sutun, hucre) in enumerate(hucreler):
                metin.write("; " if i else "")
                if satir > baslik_no and basliklar.get(sutun):
                    metin.write(basliklar[sutun] + ": ")
                hucre["bas"] = metin.tell()
                yerler.append((hucre["bas"], len(hucre["yazi"]), no, satir, sutun))
                metin.write(duz(hucre["yazi"]))
            metin.write("\n")
    return metin.getvalue(), yerler


# ---------- text outside the cells ----------

def hucre_disi_ogeler(kok):
    """All elements except the cells."""
    yield kok
    for bolum in kok:
        if isinstance(bolum.tag, str) and ad(bolum) != "sheetData":
            yield from bolum.iter("*")


def oge_yazilari(oge):
    """The texts of one element that a person can read."""
    etiket = ad(oge)
    if etiket == "text" and len(oge) or etiket in ("p", "is"):
        yield birlesik_yazi(oge)
    elif etiket in UST_ALT_BILGI:
        yield from UST_BILGI_KODU.split(oge.text or "")[::2]
    elif etiket in FORMUL_ETIKETLERI:
        yield from re.findall(r'"([^"]+)"', oge.text or "")
    elif etiket in ("v", "pt", "text", "font") and re.search(r"[^\W\d]", oge.text or ""):
        yield temiz(oge.text)
    if etiket == "s":  # pivot table memory
        yield oge.get("v", "")
    if etiket in ("definedName", "table", "customWorkbookView", "scenario", "protectedRange"):
        yield oge.get("displayName", oge.get("name", "")).replace("_", " ")
    for ozellik in YAZI_OZELLIKLERI.intersection(oge.attrib):
        yield temiz(oge.get(ozellik))


def diger_yazilari_topla(kokler, tablolar):
    """Names also hide in notes, headers, lists, charts and links. Every different text is written once."""
    gorulen = {duz(h["yazi"]).strip() for tablo in tablolar for h in tablo["hucreler"].values()}
    satirlar = []

    def ekle(baslik, yazi):
        yazi = duz(yazi).strip()
        if len(yazi) > 2 and yazi not in gorulen and not yazi.startswith(" xlnm"):
            gorulen.add(yazi)
            satirlar.append(f"{baslik}: {yazi}\n")

    for isim, kok in kokler.items():
        baslik = next((b for parca, b in PARCA_ADLARI if parca in isim), "Ek yazı")
        if isim.endswith(".rels"):
            for bag in kok.iterfind("{*}Relationship[@TargetMode='External']"):
                ekle("Bağlantı", unquote(bag.get("Target", "")))
        elif not isim.startswith(ADSIZ_PARCALAR):
            for oge in hucre_disi_ogeler(kok):
                for yazi in oge_yazilari(oge):
                    ekle(baslik, yazi)
            for f in kok.iterfind("{*}sheetData/{*}row/{*}c/{*}f"):
                for yazi in oge_yazilari(f):
                    ekle("Formül yazısı", yazi)
    return "".join(satirlar)


# ---------- finding the hidden values again ----------

def dizin_kur(degerler):
    """{first word: {(length, position of the word): {value: label}}}: fast search for thousands of values. Longest value first."""
    dizin = {}
    for deger, etiket in sorted(degerler.items(), key=lambda d: -len(d[0])):
        ilk = re.search(r"\w+", deger)
        if ilk and len(deger) > 2:
            dizin.setdefault(ilk.group(), {}).setdefault((len(deger), ilk.start()), {})[deger] = etiket
    return dizin


def degerleri_bul(yazi, dizin):
    """Return [(start, end, label)] for the hidden values in this text."""
    yazi, bulunan, son = duz(yazi), [], 0
    for kelime in re.finditer(r"\w+", yazi):
        for (boy, once), ayni_boydakiler in dizin.get(kelime.group(), {}).items():
            bas = kelime.start() - once
            bitis = bas + boy
            if bas >= son and yazi[bas:bitis] in ayni_boydakiler and not re.match(r"\w", yazi[bitis:bitis + 1]):
                bulunan.append((bas, bitis, ayni_boydakiler[yazi[bas:bitis]]))
                son = bitis
                break
    return bulunan


def yaziyi_temizle(yazi, dizin):
    return degistir(yazi, degerleri_bul(yazi, dizin))


def adi_temizle(isim, dizin):
    """Sheet and table names cannot have brackets; "_" is used in place of a space."""
    return degistir(isim, [(bas, son, etiket.strip("[]")) for bas, son, etiket in degerleri_bul(isim.replace("_", " "), dizin)])


def ogelere_yaz(ogeler, degisimler):
    """One name may be split into many pieces: the first piece gets the new text, the others lose their part."""
    baslar, yer = [], 0
    for t in ogeler:
        t.text = temiz(t.text)
        baslar.append(yer)
        yer += len(t.text)
    for bas, son, yeni in reversed(degisimler):
        for yer, t in zip(baslar, ogeler):
            x, y = max(bas - yer, 0), son - yer
            if x < len(t.text) and y > 0:
                t.text = t.text[:x] + yeni + t.text[y:]
                t.set("{http://www.w3.org/XML/1998/namespace}space", "preserve")
                yeni = ""


# ---------- formulas ----------

def formulleri_oku(kok):
    """Return {(row, column): {"oge": <f>, "yazi": formula, "alan": cells of an array formula}}."""
    formuller, ortaklar = {}, {}
    for satir, sutun, c in hucreleri_gez(kok):
        f = c.find("{*}f")
        if f is None:
            continue
        yazi, adres = f.text or "", f"{get_column_letter(sutun)}{satir}"
        if f.get("t") == "shared":  # Excel writes the same formula once and the other cells point to it
            if yazi:
                ortaklar[f.get("si")] = (yazi, adres)
            elif f.get("si") in ortaklar:
                ilk, ilk_adres = ortaklar[f.get("si")]
                yazi = Translator("=" + ilk, origin=ilk_adres).translate_formula(adres)[1:]
        alan = f.get("ref") if f.get("t") in ("array", "dataTable") else None
        formuller[satir, sutun] = {"oge": f, "yazi": yazi, "alan": range_boundaries(alan) if alan else None}
    return formuller


HUCRE_ADRESI = re.compile(r"(?:(?:'((?:[^']|'')+)'|([\w.]+))!)?(?:\$?([A-Z]{1,3})\$?(\d+)(?::\$?([A-Z]{1,3})\$?(\d+))?"
                          r"|\$?([A-Z]{1,3}):\$?([A-Z]{1,3})|\$?(\d+):\$?(\d+))(?![\w(])")


def ad_sozlugu(kokler, kitap, tablolar):
    """Return {name: address} for the defined names, and {name: (sheet, range, columns)} for the tables."""
    adlar = {d.get("name"): d.text or "" for d in kokler[kitap].iterfind("{*}definedNames/{*}definedName")}
    excel_tablolari = {}
    for tablo in tablolar:
        for tur, hedef, _ in baglari_oku(kokler, tablo["parca"]).values():
            if tur == "table" and hedef in kokler:
                kok = kokler[hedef]
                sutunlar = [s.get("name") for s in kok.iterfind("{*}tableColumns/{*}tableColumn")]
                excel_tablolari[kok.get("displayName")] = (tablo["ad"], range_boundaries(kok.get("ref")), sutunlar)
    return adlar, excel_tablolari


def kullandigi_alanlar(formul, sayfa, adlar, excel_tablolari):
    """Return the areas (sheet, column1, row1, column2, row2) that a formula reads. None: we cannot know (INDIRECT)."""
    formul = re.sub(r'"[^"]*"', '""', formul)
    if re.search(r"\b(INDIRECT|OFFSET)\(", formul):
        return None
    alanlar = []
    for isim, (tablo_sayfasi, (s1, r1, s2, r2), sutunlar) in excel_tablolari.items():
        for ic in re.findall(rf"(?<![\w.]){re.escape(isim)}(?![\w.])(\[(?:[^\[\]]|\[[^\]]*\])*\])?", formul):
            secilen = [s1 + i for i, s in enumerate(sutunlar) if f"[{s}]" in ic]
            alanlar += [(tablo_sayfasi, s, r1, s, r2) for s in secilen] or [(tablo_sayfasi, s1, r1, s2, r2)]
    for kelime in set(re.findall(r"[\w.]+", formul)) & set(adlar):
        formul += " " + adlar[kelime]
    for tirnakli, tirnaksiz, a, b, c, d, e, f, g, h in HUCRE_ADRESI.findall(formul):
        hedef = tirnakli.replace("''", "'") or tirnaksiz or sayfa
        if a:
            s1, s2 = sorted((column_index_from_string(a), column_index_from_string(c or a)))
            alanlar.append((hedef, s1, int(b), s2, int(d or b)))
        elif e:
            alanlar.append((hedef, column_index_from_string(e), 1, column_index_from_string(f), 1048576))
        else:
            alanlar.append((hedef, 1, int(g), 16384, int(h)))
    return alanlar


def bagimlilari_bul(formuller, degisen, alan_bul):
    """Formulas that read a hidden cell, directly or through another formula. Keys are (sheet name, row, column)."""
    kirli = {}  # (sheet, column) -> sorted rows

    def isaretle(sayfa, satir, sutun):
        insort(kirli.setdefault((sayfa, sutun), []), satir)

    def okuyor_mu(alanlar):
        for sayfa, s1, r1, s2, r2 in alanlar:
            for (k_sayfa, sutun), satirlar in kirli.items():
                if k_sayfa == sayfa and s1 <= sutun <= s2:
                    i = bisect_left(satirlar, r1)
                    if i < len(satirlar) and satirlar[i] <= r2:
                        return True
        return False

    for adres in degisen:
        isaretle(*adres)
    bekleyen = {adres: alan_bul(adres[0], f["yazi"]) for adres, f in formuller.items() if adres not in degisen}
    bagimli = set()
    for _ in range(20):
        yeni = [adres for adres, alanlar in bekleyen.items() if (alanlar is None or okuyor_mu(alanlar)) and not isaretle(*adres)]
        if not yeni:
            return bagimli
        bagimli.update(yeni)
        for adres in yeni:
            del bekleyen[adres]
    return bagimli | set(bekleyen)  # a very long chain: be careful and take all


def formul_adlarini_degistir(formul, sayfa_adlari, tanimli_adlar):
    """A renamed sheet or name must also change in the formulas that use it. Text in quotes is not touched."""
    if not sayfa_adlari and not tanimli_adlar:
        return formul
    parcalar = re.split(r'("[^"]*")', formul)
    for i in range(0, len(parcalar), 2):
        def tirnakli(e):
            adlar = [sayfa_adlari.get(a.replace("''", "'"), a) for a in e.group(1).split(":")]
            return "'" + ":".join(adlar) + "'!"
        parca = re.sub(r"'((?:[^']|'')+)'!", tirnakli, parcalar[i])
        parca = re.sub(r"(?<![\w.'])([\w.]+)!", lambda e: sayfa_adlari.get(e.group(1), e.group(1)) + "!", parca)
        parcalar[i] = re.sub(r"(?<![\w.'])[\w.]+(?![\w.!'(])", lambda e: tanimli_adlar.get(e.group(), e.group()), parca)
    return "".join(parcalar)


def formulu_temizle(formul, dizin):
    """In quotes a label is normal text. A bare number needs quotes, a table column needs the escape letter '."""
    bulunan = []
    for bas, son, etiket in degerleri_bul(formul, dizin):
        if formul[:bas].count('"') % 2 == 0:
            sutun_mu = formul[bas - 1:bas] == "["
            etiket = etiket.replace("[", "'[").replace("]", "']") if sutun_mu else f'"{etiket}"'
        bulunan.append((bas, son, etiket))
    return degistir(formul, bulunan)


# ---------- writing ----------

def degisimleri_dagit(metin, yerler, degisimler):
    """Return ({cell address: [(start, end, label)]}, {hidden value: label}). Both lists are sorted, so one walk is enough."""
    baslar = [yer[0] for yer in yerler]
    hucreler, degerler = {}, {}
    for bas, son, etiket in degisimler:
        i, yeni = max(bisect_right(baslar, bas) - 1, 0), etiket
        bulundu = False
        while i < len(yerler) and yerler[i][0] < son:
            yer, uzunluk, *adres = yerler[i]
            x, y = max(bas - yer, 0), min(son - yer, uzunluk)
            if x < y:
                hucreler.setdefault(tuple(adres), []).append((x, y, yeni))
                degerler.setdefault(metin[yer + x:yer + y], etiket)
                yeni, bulundu = "", True
            i += 1
        if not bulundu:
            degerler.setdefault(metin[bas:son], etiket)
    return hucreler, degerler


def hucreyi_yaz(c, yazi, ortaklar, degisimler):
    """The changed cell gets its own text. Its style number stays, its formula and its old number go away."""
    ns = "{" + etree.QName(c).namespace + "}"
    yeni = etree.Element(ns + "is")
    v = c.find("{*}v")
    kaynak = ortaklar[int(v.text)] if c.get("t") == "s" else c.find("{*}is")
    if kaynak is not None:  # keep the bold and coloured pieces
        yeni.extend(copy.deepcopy(p) for p in kaynak if ad(p) not in ("rPh", "phoneticPr"))
    else:
        etree.SubElement(yeni, ns + "t").text = yazi
    ogelere_yaz(yazi_ogeleri(yeni), degisimler)
    for eski in c.xpath("*[local-name()='f' or local-name()='v' or local-name()='is']"):
        c.remove(eski)
    for ozellik in ("cm", "vm"):
        c.attrib.pop(ozellik, None)
    c.set("t", "inlineStr")
    c.insert(0, yeni)


def sonucu_sil(c):
    """Excel calculates it again when the file is opened."""
    for v in c.xpath("*[local-name()='v' or local-name()='is']"):
        c.remove(v)
    c.attrib.pop("t", None)


def formulleri_yaz(tablo, hucreler, formuller, degisen, bagimli, dizin, adlar):
    """Return True if a formula was removed. A formula that contains a private value becomes plain text."""
    silinen, yeniler = set(), {}
    for adres, f in formuller.items():
        yeniler[adres] = formul_adlarini_degistir(f["yazi"], *adlar)
        alan = f["alan"]
        alanda = alan and any(alan[0] <= s <= alan[2] and alan[1] <= r <= alan[3] for r, s in degisen)
        if adres in degisen or alanda or degerleri_bul(yeniler[adres], dizin):
            silinen.add(adres)
    degisti = silinen or any(yeniler[adres] != f["yazi"] for adres, f in formuller.items())
    for adres, f in formuller.items():
        if adres in silinen:
            if adres not in degisen:
                hucreler[adres].remove(f["oge"])
                hucreler[adres].attrib.pop("cm", None)
            continue
        if degisti and f["oge"].get("t") != "dataTable":
            f["oge"].text = yeniler[adres]
            if f["oge"].get("t") == "shared":  # the first cell of the group may be gone: every cell gets its own formula
                f["oge"].attrib.clear()
        if (tablo["ad"], *adres) in bagimli:
            sonucu_sil(hucreler[adres])
            for (r, s), c in hucreler.items() if f["alan"] else ():
                if f["alan"][0] <= s <= f["alan"][2] and f["alan"][1] <= r <= f["alan"][3] and (r, s) not in degisen:
                    sonucu_sil(c)
    return bool(silinen)


def adlari_degistir(kokler, kitap, dizin):
    """Rename sheets, defined names and tables that contain a hidden value. Return ({old: new}, {old: new})."""
    sayfa_adlari, tanimli_adlar = {}, {}
    sayfalar = kokler[kitap].findall("{*}sheets/{*}sheet")
    tablolar = [kok for kok in kokler.values() if ad(kok) == "table"]
    adlar = kokler[kitap].findall("{*}definedNames/{*}definedName") + tablolar
    for ogeler, ozellik, sozluk, sinir in ((sayfalar, "name", sayfa_adlari, 31), (adlar, "name", tanimli_adlar, 250),
                                           (tablolar, "displayName", tanimli_adlar, 250)):
        dolu = {o.get(ozellik) for o in ogeler}
        for oge in ogeler:
            eski = oge.get(ozellik)
            yeni = aday = eski if eski is None or eski.startswith("_xlnm") else adi_temizle(eski, dizin)[:sinir]
            if yeni == eski:
                continue
            no = 2
            while yeni in dolu and eski not in sozluk:
                yeni, no = f"{aday[:sinir - 4]}_{no}", no + 1
            yeni = sozluk.setdefault(eski, yeni)
            dolu.add(yeni)
            oge.set(ozellik, yeni)
    return sayfa_adlari, tanimli_adlar


def ogeyi_temizle(oge, dizin, sayilar, adlar):
    """Clean one element outside the cells: its text and its attributes."""
    etiket, yazi = ad(oge), oge.text or ""
    if etiket in ("p", "text", "is") and yazi_ogeleri(oge):
        bulunan = degerleri_bul(birlesik_yazi(oge), dizin)
        if bulunan:
            ogelere_yaz(yazi_ogeleri(oge), bulunan)
    elif etiket in UST_ALT_BILGI:
        parcalar = UST_BILGI_KODU.split(yazi)
        parcalar[::2] = [yaziyi_temizle(p, dizin) for p in parcalar[::2]]
        oge.text = "".join(parcalar)
    elif etiket in FORMUL_ETIKETLERI:
        oge.text = formulu_temizle(formul_adlarini_degistir(yazi, *adlar), dizin)
    elif etiket == "v" and yazi in sayilar:  # the number behind a hidden cell, in a chart or in a linked file
        oge.text = "0"
        if ad(oge.getparent()) == "pt":
            oge.getparent().getparent().remove(oge.getparent())
    elif yazi.strip() and (etiket in ("v", "pt", "text") or not yazi.strip().isdigit()):
        bulunan = degerleri_bul(yazi, dizin)
        if bulunan:
            oge.text = degistir(yazi, bulunan)
    for isim, deger in oge.attrib.items():
        yalin = isim.split("}")[-1]
        if yalin in YAPI_OZELLIKLERI or (deger.isdigit() and len(deger) < 7):
            continue
        if yalin == "location":
            oge.set(isim, formul_adlarini_degistir(deger, *adlar))
        elif yalin == "sheet" and deger in adlar[0]:
            oge.set(isim, adlar[0][deger])
        elif yalin == "name" and etiket == "worksheetSource" and deger in adlar[1]:
            oge.set(isim, adlar[1][deger])
        elif degerleri_bul(deger, dizin):
            koseli = yalin not in ("formatCode", "codeName") and etiket not in ("sheet", "definedName", "table")
            oge.set(isim, yaziyi_temizle(deger, dizin) if koseli else adi_temizle(deger, dizin))


def ozet_tabloyu_temizle(kok, sayilar):
    """A pivot table keeps a copy of all rows. We remove the copy; Excel makes it again from the hidden cells."""
    kok.set("refreshOnLoad", "1")
    kok.set("saveData", "0")
    kok.attrib.pop("recordCount", None)
    for isim in [i for i in kok.attrib if i.endswith("}id")]:
        del kok.attrib[isim]
    for ortak in kok.iter("{*}sharedItems"):
        sinirlar = [o for o in ("minValue", "maxValue", "minDate", "maxDate") if o in ortak.attrib]
        if any(ortak.get(o) in sayilar for o in sinirlar):
            for ozellik in sinirlar:  # Excel does not open the file if only one of the two is there
                del ortak.attrib[ozellik]
        if any(oge.get("v") in sayilar for oge in ortak):
            sayilari_yaziya_cevir(ortak)


def sayilari_yaziya_cevir(ortak):
    """The list of one pivot column becomes only text, so the flags about numbers and dates must go too."""
    for no, oge in enumerate(ortak, 1):
        if ad(oge) in ("n", "d", "b", "e"):
            oge.tag = "{" + etree.QName(oge).namespace + "}s"
            oge.attrib.clear()
            oge.set("v", f"öğe {no}")
    for ozellik in list(ortak.attrib):
        if ozellik not in ("count", "containsBlank", "longText"):
            del ortak.attrib[ozellik]


def tablo_basliklarini_esitle(kokler, tablo, hucreler, degisen):
    """The column name in the table list must be the same as the text in the header cell, or Excel wants to repair the file."""
    for tur, hedef, _ in baglari_oku(kokler, tablo["parca"]).values():
        if tur != "table" or hedef not in kokler or kokler[hedef].get("headerRowCount") == "0":
            continue
        s1, r1, _, _ = range_boundaries(kokler[hedef].get("ref"))
        for i, sutun in enumerate(kokler[hedef].iterfind("{*}tableColumns/{*}tableColumn")):
            if (r1, s1 + i) in degisen:
                t = yazi_ogeleri(hucreler[r1, s1 + i])
                if not birlesik_yazi(hucreler[r1, s1 + i]).strip():
                    t[0].text = f"Sütun{i + 1}"
                sutun.set("name", birlesik_yazi(hucreler[r1, s1 + i]).replace("\n", "_x000a_"))


def uzun_listeleri_sil(kok):
    """Excel allows 255 letters in a drop-down list. Labels may be longer than the names."""
    silinen = 0
    for kural in list(kok.iter("{*}dataValidation")):
        if any(len(f.text or "") > 257 and (f.text or "").startswith('"') for f in kural):
            liste = kural.getparent()
            liste.remove(kural)
            silinen += 1
            if len(liste):
                liste.set("count", str(len(liste)))
            else:
                liste.getparent().remove(liste)
    return silinen


def baglantilari_temizle(kokler, tablolar, degisen, dizin):
    """Links may contain an e-mail, a phone number or the name of a Windows user."""
    for no, tablo in enumerate(tablolar, 1):
        baglar = baglari_oku(kokler, tablo["parca"])
        for h in kokler[tablo["parca"]].iterfind("{*}hyperlinks/{*}hyperlink"):
            s1, r1, s2, r2 = range_boundaries(h.get("ref"))
            gizli = any((no, r, s) in degisen for r in range(r1, min(r2, r1 + 1000) + 1) for s in range(s1, min(s2, s1 + 100) + 1))
            if gizli and bag_kimligi(h) in baglar:
                baglar[bag_kimligi(h)][2].set("Target", "mailto:gizli")
    for isim, kok in kokler.items():
        for bag in kok.iterfind("{*}Relationship[@TargetMode='External']") if isim.endswith(".rels") else ():
            hedef = unquote(bag.get("Target", ""))
            yeni = re.sub(r"(?i)(users[/\\]+)[^/\\]+", r"\1gizli", degistir(hedef, [
                (bas, son, etiket.strip("[]")) for bas, son, etiket in degerleri_bul(hedef, dizin)]))
            if "@" in yeni:
                bag.set("Target", "mailto:gizli")
            elif yeni != hedef:
                bag.set("Target", quote(yeni, safe=":/\\?&=#%+,;~!$'()*"))


def dosya_bilgilerini_sil(kokler, kitap, belge_adi):
    """Author, company, last saved by, folder path, owners of notes."""
    for isim, kok in kokler.items():
        if ad(kok) == "coreProperties":
            for oge in kok:
                if ad(oge) not in ("created", "modified", "lastPrinted", "revision"):
                    oge.text = ""
            konu = kok.find("{*}subject")
            if konu is None:
                konu = etree.SubElement(kok, "{http://purl.org/dc/elements/1.1/}subject")
            konu.text = belge_adi  # tells later which dictionary belongs to this file
        elif isim == "docProps/app.xml":
            for oge in list(kok):
                if ad(oge) in ("Company", "Manager", "HyperlinkBase", "HeadingPairs", "TitlesOfParts"):
                    kok.remove(oge)
        elif ad(kok) == "personList":
            for no, kisi in enumerate(kok, 1):
                kisi.attrib.update({"displayName": f"Yazar {no}", "userId": f"yazar{no}", "providerId": "None"})
        elif ad(kok) == "comments":
            not_yazarlarini_sil(kok)
        elif ad(kok) == "pivotCacheDefinition" and kok.get("refreshedBy"):
            kok.set("refreshedBy", "Yazar")
    for oge in list(kokler[kitap].iter("{*}absPath", "{*}fileSharing", "{*}customWorkbookView")):
        if ad(oge) == "absPath":
            secenek = next(oge.iterancestors("{*}AlternateContent"), oge)
            secenek.getparent().remove(secenek)
        elif ad(oge) == "fileSharing":
            oge.attrib.pop("userName", None)
        else:
            oge.set("name", "Görünüm")


def not_yazarlarini_sil(kok):
    """Excel also writes the owner into the note itself: "Elif Taşkın:"."""
    for yazar in kok.iterfind("{*}authors/{*}author"):
        isim = duz(yazar.text or "")
        if not isim.strip() or isim.startswith("tc="):  # the id of a new type of comment
            continue
        for kutu in kok.iter("{*}text"):
            if duz(birlesik_yazi(kutu)).startswith(isim + ":"):
                ogelere_yaz(yazi_ogeleri(kutu), [(0, len(isim), "Yazar")])
        yazar.text = "Yazar"


def parcalari_sil(dosyalar, kokler, silinecekler):
    """Remove files from the package, together with every line that points to them."""
    for isim in silinecekler:
        dosyalar.pop(isim, None)
        kokler.pop(isim, None)
        dosyalar.pop(bag_dosyasi(isim), None)
        kokler.pop(bag_dosyasi(isim), None)
    for oge in list(kokler["[Content_Types].xml"]):
        if oge.get("PartName", "").lstrip("/") in silinecekler:
            kokler["[Content_Types].xml"].remove(oge)
    for isim in [i for i in kokler if i.endswith(".rels")]:
        klasor, dosya = posixpath.split(isim)
        for _, hedef, bag in baglari_oku(kokler, posixpath.join(posixpath.dirname(klasor), dosya[:-5])).values():
            if hedef in silinecekler and bag.get("TargetMode") != "External":
                bag.getparent().remove(bag)


def yeniden_hesaplat(kok):
    """Excel calculates all formulas when the file is opened."""
    hesap = kok.find("{*}calcPr")
    if hesap is None:
        once = [o for o in kok if ad(o) in ("sheets", "functionGroups", "externalReferences", "definedNames")]
        hesap = etree.Element("{" + etree.QName(kok).namespace + "}calcPr")
        once[-1].addnext(hesap)
    hesap.set("fullCalcOnLoad", "1")


def ortak_yazilari_bosalt(kokler, ortak, tablolar):
    """A text that no cell uses any more must not stay in the shared list. Its place stays, because cells count the places."""
    if ortak not in kokler:
        return
    kullanilan = {int(c.find("{*}v").text) for tablo in tablolar for _, _, c in hucreleri_gez(kokler[tablo["parca"]])
                  if c.get("t") == "s" and c.find("{*}v") is not None}
    for no, si in enumerate(kokler[ortak].iterfind("{*}si")):
        if no not in kullanilan:
            for oge in list(si):
                si.remove(oge)
            etree.SubElement(si, "{" + etree.QName(si).namespace + "}t")


def ham_sayilar(belge, hucreler, degisen):
    """The plain numbers behind hidden cells: a chart or a pivot table may keep 31121 for the date 15.03.1985."""
    sayilar = set()
    for no, satir, sutun in degisen:
        c = hucreler[no - 1][satir, sutun]
        v = c.find("{*}v")
        if c.get("t", "n") == "n" and v is not None and v.text:
            sayilar.add(v.text)
            try:
                sayilar.add((belge["baslangic"] + timedelta(seconds=round(float(v.text) * 86400))).isoformat())
            except (ValueError, OverflowError):
                pass  # too big for a date
    return sayilar


def hucreleri_degistir(belge, kokler, degisen, dizin, adlar, eski_adlar):
    """Write the labels into the cells and clean the formulas. Return True if a formula was removed."""
    tablolar = belge["tablolar"]
    hucreler = [{(r, s): c for r, s, c in hucreleri_gez(kokler[t["parca"]])} for t in tablolar]
    formuller = [formulleri_oku(kokler[t["parca"]]) for t in tablolar]
    butun_formuller = {(t["ad"], *adres): f for t, liste in zip(tablolar, formuller) for adres, f in liste.items()}
    bagimli = bagimlilari_bul(butun_formuller, {(tablolar[no - 1]["ad"], r, s) for no, r, s in degisen},
                              lambda sayfa, formul: kullandigi_alanlar(formul, sayfa, *eski_adlar))
    ortaklar = kokler[belge["ortak"]].findall("{*}si") if belge["ortak"] in kokler else []
    for (no, satir, sutun), degisimler in degisen.items():
        hucreyi_yaz(hucreler[no - 1][satir, sutun], tablolar[no - 1]["hucreler"][satir, sutun]["yazi"], ortaklar, degisimler)
    silindi = False
    for no, tablo in enumerate(tablolar, 1):
        tablonun = {(r, s) for n, r, s in degisen if n == no}
        silindi |= formulleri_yaz(tablo, hucreler[no - 1], formuller[no - 1], tablonun, bagimli, dizin, adlar)
        tablo_basliklarini_esitle(kokler, tablo, hucreler[no - 1], tablonun)
    if bagimli or adlar[0]:
        yeniden_hesaplat(kokler[belge["kitap"]])
    return silindi


def excel_yaz(belge, yerler, degisimler, yol, belge_adi=""):
    """Save a changed copy and return a list of warnings. The document in memory does not change, so this can run again."""
    dosyalar = dict(belge["dosyalar"])
    kokler, uyarilar = kokleri_ac(dosyalar), []
    onceki = {isim: etree.tostring(kok) for isim, kok in kokler.items()}
    silinecek = {isim for isim in dosyalar if SILINEN_PARCALAR.match(isim)}
    dosya_bilgilerini_sil(kokler, belge["kitap"], belge_adi)
    degisen, degerler = degisimleri_dagit(belge["metin"], yerler, degisimler)
    dizin = dizin_kur(degerler)
    if degisimler:
        hucreler = [{(r, s): c for r, s, c in hucreleri_gez(kokler[t["parca"]])} for t in belge["tablolar"]]
        sayilar = ham_sayilar(belge, hucreler, degisen)
        eski_adlar = ad_sozlugu(kokler, belge["kitap"], belge["tablolar"])  # the formulas in the cells still use the old names
        adlar = adlari_degistir(kokler, belge["kitap"], dizin)
        for isim, kok in kokler.items():
            if ad(kok) == "pivotCacheDefinition":
                ozet_tabloyu_temizle(kok, sayilar)
            if not isim.startswith(("[Content_Types]", "xl/sharedStrings", "xl/theme/", "docProps/")) and not isim.endswith(".rels"):
                for oge in list(hucre_disi_ogeler(kok)):
                    ogeyi_temizle(oge, dizin, sayilar, adlar)
        if hucreleri_degistir(belge, kokler, degisen, dizin, adlar, eski_adlar):
            silinecek |= {isim for isim in dosyalar if isim.endswith("calcChain.xml")}
        silinecek |= {isim for isim, kok in kokler.items() if ad(kok) == "pivotCacheRecords"}
        ortak_yazilari_bosalt(kokler, belge["ortak"], belge["tablolar"])
        if sum(uzun_listeleri_sil(kok) for kok in kokler.values()):
            uyarilar.append("Etiketlerle çok uzayan açılır liste kaldırıldı; hücreler duruyor.")
    baglantilari_temizle(kokler, belge["tablolar"], degisen, dizin)
    parcalari_sil(dosyalar, kokler, silinecek)
    for isim, kok in kokler.items():
        if etree.tostring(kok) != onceki[isim]:
            dosyalar[isim] = etree.tostring(kok.getroottree(), xml_declaration=True, encoding="UTF-8", standalone=True)
    paketi_yaz(dosyalar, yol)
    return uyarilar + uyarilari_bul(dosyalar, dizin)


def paketi_yaz(dosyalar, yol):
    with zipfile.ZipFile(yol, "w", zipfile.ZIP_DEFLATED) as paket:
        for isim, icerik in dosyalar.items():
            paket.writestr(zipfile.ZipInfo(isim, (1980, 1, 1, 0, 0, 0)), icerik, zipfile.ZIP_DEFLATED)


def uyarilari_bul(dosyalar, dizin):
    """Look once more into every file, and name the parts that we cannot read."""
    uyarilar = []
    for isim, icerik in dosyalar.items():
        if isim.endswith((".xml", ".rels", ".vml")):
            yazilar = [html.unescape(icerik.decode("utf-8", "ignore"))]
        else:
            yazilar = [icerik.decode("utf-8", "ignore"), icerik.decode("utf-16-le", "ignore"), icerik[1:].decode("utf-16-le", "ignore")]
        kalan = [y[bas:son] for y in yazilar for bas, son, _ in degerleri_bul(y, dizin)]
        if any(not (k.isdigit() and len(k) < 7) for k in kalan):  # a short number may be a size or a position
            uyarilar.append(f"Gizlenen bir değer dosyanın şu parçasında hâlâ geçiyor: {isim}")
    for parca, tur, aciklama in DENETLENEMEYEN:
        sayi = sum(parca in isim and not isim.endswith(".rels") for isim in dosyalar)
        if sayi:
            uyarilar.append(f"Dosyada {sayi} {tur} var. {aciklama}")
    return uyarilar


def excel_no(yol):
    """The document name that was written into the file, for example belge_12."""
    for kok in kokleri_ac({i: d for i, d in paketi_oku(yol).items() if i.startswith("docProps/") and i.endswith(".xml")}).values():
        if ad(kok) == "coreProperties":
            return kok.findtext("{*}subject") or ""
    return ""


# ---------- CSV ----------

def csv_coz(ham):
    """Return (text, encoding). Turkish Excel often writes the old cp1254 encoding."""
    if ham.startswith((b"PK\x03\x04", OLE_BASI)):
        raise ValueError("Bu dosya CSV değil. Uzantısı yanlış olabilir.")
    if ham.startswith((b"\xff\xfe", b"\xfe\xff")):
        kodlamalar = ("utf-16",)
    else:
        kodlamalar = ("utf-8-sig" if ham.startswith(b"\xef\xbb\xbf") else "utf-8", "cp1254")
    for kodlama in kodlamalar:
        try:
            metin = ham.decode(kodlama)
        except UnicodeDecodeError:
            continue
        if "\0" not in metin:
            # only English letters until now, but our labels have İ: the mark at the start tells Excel the encoding
            return metin, "utf-8-sig" if ham.isascii() else kodlama
    raise ValueError("Dosya açılamadı. Bozuk veya desteklenmeyen kodlamada olabilir.")


def ayraci_bul(metin):
    """The separator is the letter that appears equally often on most of the first lines."""
    satirlar = [s for s in re.sub(r'"[^"]*"', "", metin[:50000]).splitlines()[:30] if s.strip()]

    def puan(ayrac):
        sayi, kac_satir = Counter(s.count(ayrac) for s in satirlar if ayrac in s).most_common(1)[0]
        return kac_satir, sayi
    adaylar = [a for a in ";\t," if any(a in s for s in satirlar)]
    return max(adaylar, key=puan) if adaylar else ";"


def csv_oku(yol):
    """Return (document, text, places), the same as excel_oku. The raw pieces are kept, so nothing else changes."""
    ham = Path(yol).read_bytes()
    if not ham.strip():
        raise ValueError("Dosya boş.")
    yazi, kodlama = csv_coz(ham)
    ayrac = ayraci_bul(yazi)
    desen = re.compile(rf'("(?:[^"]|"")*+"|[^{ayrac}\r\n]*)({ayrac}|\r\n|\r|\n|$)')
    parcalar, hucreler, satir, sutun, yer = [], {}, 1, 1, 0
    while yer < len(yazi):
        e = desen.match(yazi, yer)
        alan, son = e.groups()
        deger = alan[1:-1].replace('""', '"') if len(alan) > 1 and alan[0] == alan[-1] == '"' else alan
        hucreler[satir, sutun] = {"yazi": temiz(deger), "stil": 0, "sayi_mi": bool(re.fullmatch(r"-?[\d.,]+", deger)), "sira": len(parcalar)}
        parcalar += [alan, son]
        satir, sutun = (satir, sutun + 1) if son == ayrac else (satir + 1, 1)
        yer = e.end()
    genislikler = {}
    for (_, s), h in hucreler.items():
        genislikler[s] = max(genislikler.get(s, 9), min(len(h["yazi"]) + 2, 40))
    tablo = {"ad": "Tablo", "parca": "", "gizli": False, "hucreler": hucreler, "genislik": 9, "yukseklik": 15,
             "genislikler": [(s, s, en) for s, en in genislikler.items()], "yukseklikler": {}, "birlesik": []}
    metin, yerler = metni_kur([tablo], csv_mi=True)
    if not yerler:
        raise ValueError("Dosya boş: hücrelerde yazı yok.")
    return {"ham": parcalar, "kodlama": kodlama, "ayrac": ayrac, "tablolar": [tablo], "stiller": [], "metin": metin}, metin, yerler


def csv_yaz(belge, yerler, degisimler, yol):
    """Change only the hidden cells; separator, encoding, quotes and line ends stay. Return a list of warnings."""
    ham = list(belge["ham"])
    ozel = re.compile(rf'["\r\n{belge['ayrac']}]')  # these need quotes around the value
    for (_, satir, sutun), liste in degisimleri_dagit(belge["metin"], yerler, degisimler)[0].items():
        hucre = belge["tablolar"][0]["hucreler"][satir, sutun]
        yeni = degistir(hucre["yazi"], liste)
        if ham[hucre["sira"]].startswith('"') or ozel.search(yeni):
            yeni = '"' + yeni.replace('"', '""') + '"'
        ham[hucre["sira"]] = yeni
    Path(yol).write_bytes("".join(ham).encode(belge["kodlama"], errors="replace"))
    return []


# ---------- data for the screen ----------

def tablolari_listele(belge):
    """Return [{no, ad, gizli, satir_sayisi, sutunlar: [{harf, genislik}], birlesik}]. The width is in pixels."""
    sonuc = []
    for no, tablo in enumerate(belge["tablolar"], 1):
        dolu = [adres for adres, h in tablo["hucreler"].items() if h["yazi"]]
        dolu += [range_boundaries(b)[:1:-1] for b in tablo["birlesik"]]  # (last row, last column)
        genislik = {}
        for ilk, son, en in tablo["genislikler"]:
            genislik.update(dict.fromkeys(range(ilk, min(son, 500) + 1), en))
        sutunlar = [{"harf": get_column_letter(s), "genislik": round(genislik.get(s, tablo["genislik"]) * 7 + 5)}
                    for s in range(1, max((s for _, s in dolu), default=0) + 1)]
        sonuc.append({"no": no, "ad": tablo["ad"], "gizli": tablo["gizli"], "birlesik": tablo["birlesik"],
                      "satir_sayisi": max((r for r, _ in dolu), default=0), "sutunlar": sutunlar})
    return sonuc


def hucre_gorunumu(hucre, stiller):
    """bas and son are positions in the text of the document; an empty cell has None there."""
    if hucre is None:
        return None
    stil = stiller[hucre["stil"]] if hucre["stil"] < len(stiller) else {}
    if not hucre["yazi"] and not stil.get("zemin"):
        return None
    bas = hucre.get("bas")
    return {"deger": hucre["yazi"], "bas": bas, "son": None if bas is None else bas + len(hucre["yazi"]),
            "kalin": stil.get("kalin", False), "italik": stil.get("italik", False), "zemin": stil.get("zemin"),
            "yazi_rengi": stil.get("yazi_rengi"), "hizala": stil.get("hizala") or ("right" if hucre["sayi_mi"] else "left")}


def satirlari_getir(belge, tablo_no, bas, adet):
    """Return [{no, yukseklik, hucreler}] for at most 200 rows. The height is in pixels."""
    if not 1 <= tablo_no <= len(belge["tablolar"]):
        raise ValueError("Tablo bulunamadı.")
    tablo, bilgi = belge["tablolar"][tablo_no - 1], tablolari_listele(belge)[tablo_no - 1]
    bas = max(bas, 1)
    son = min(bas + min(adet, EN_COK_SATIR), bilgi["satir_sayisi"] + 1)
    return [{"no": r, "yukseklik": round(tablo["yukseklikler"].get(r, tablo["yukseklik"]) * 4 / 3),
             "hucreler": [hucre_gorunumu(tablo["hucreler"].get((r, s)), belge["stiller"]) for s in range(1, len(bilgi["sutunlar"]) + 1)]}
            for r in range(bas, son)]
