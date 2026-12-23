"""Read a PDF file and hide parts of it. The page is never written again: only the hidden places change."""
import functools
import re
import threading
from collections import Counter
from pathlib import Path

import pymupdf

from kurallar import bolunen_sayilari_bul

# These fonts have ş, ğ and İ. Key: (bold, serif)
YAZI_TIPI_KLASORU = Path("C:/Windows/Fonts")
YAZI_TIPLERI = {(False, False): "arial.ttf", (True, False): "arialbd.ttf", (False, True): "times.ttf", (True, True): "timesbd.ttf"}
GORUNMEZ = "\u200b\ufeff"
# "fi" may be one letter in the file; the rules need two. Pictures are read separately.
OKUMA = pymupdf.TEXTFLAGS_RAWDICT & ~pymupdf.TEXT_PRESERVE_LIGATURES & ~pymupdf.TEXT_PRESERVE_IMAGES
HUCRE_BOSLUGU = 1.2  # a wider space (in letter sizes) starts a new table cell or column
UST, ALT = 0.8, 0.2  # height of a letter above and below the line, in letter sizes
KENAR = 10  # a label may not come closer to the edge of the page
EN_KUCUK_YAZI = 5
EN_DAR = 0.75  # a label that must be squeezed more than this cannot be read
ACIK_KAPAK, KOYU_KAPAK = (0.88, 0.9, 0.93), (0.25, 0.27, 0.3)
RESIM_ADI = {"karekod": "Karekod", "barkod": "Barkod", "resim": "Resim"}
BARKOD_YAZISI = re.compile(r"barcode|barkod|code ?-?(?:39|93|128)|3of9|ean-?13", re.IGNORECASE)
SURUM = "sakli-2"  # written into the file: all pictures in it were checked by the user
SAYFA_BILGISI = ("Type", "Parent", "Resources", "MediaBox", "Contents", "Group", "UserUnit")  # enough to draw a page
KILIT = threading.RLock()


def tek_tek(fonksiyon):
    """The PDF library may crash if two threads use it at the same time, so they wait for each other."""
    @functools.wraps(fonksiyon)
    def saran(*girdiler, **adli):
        with KILIT:
            return fonksiyon(*girdiler, **adli)
    return saran


# --- open and read ---

def pdf_ac(yol):
    """Open the file and bring all pages into one simple form. The look of the page does not change."""
    belge = pymupdf.open(yol)
    if belge.needs_pass:
        raise ValueError("PDF şifreli.")
    belge.bake()  # form fields and notes become normal text
    if any(not katman["on"] for katman in belge.get_ocgs().values()):
        belge = pymupdf.open("pdf", belge.convert_to_pdf())  # only the visible things are copied, hidden layers are not
    for sayfa in belge:
        gorunen, butun = sayfa.cropbox, sayfa.mediabox
        if gorunen.width < butun.width or gorunen.height < butun.height:
            sayfa.set_mediabox((gorunen.x0, butun.y1 - gorunen.y1, gorunen.x1, butun.y1 - gorunen.y0))
        sayfa.remove_rotation()
    return belge


def harf_yeri(sayfa, harf, parca, yon):
    """Where a letter is and how it looks. yon: "yatay", "yukari", "asagi" or "egik" (the direction of the line)."""
    x0, y0, x1, y1 = harf["bbox"]
    if yon == "yatay":  # the box of the file is too high, it touches the neighbour lines
        y0, y1 = harf["origin"][1] - parca["size"] * UST, harf["origin"][1] + parca["size"] * ALT
    bicim = {"kalin": bool(parca["flags"] & 16), "serif": bool(parca["flags"] & 4), "boy": parca["size"],
             "renk": parca["color"], "yon": yon}
    return {"sayfa": sayfa.number, "kutu": (x0, y0, x1, y1), "y": harf["origin"][1], "bicim": bicim}


def yon_bul(yon):
    x, y = yon
    if abs(y) < 0.02 and x > 0:
        return "yatay"
    if abs(x) < 0.02:
        return "asagi" if y > 0 else "yukari"
    return "egik"


def kelimeleri_oku(sayfa):
    """Return (words, boxes of barcodes that are written with a barcode font)."""
    kelimeler, barkodlar = [], []
    satirlar = [satir for blok in sayfa.get_text("rawdict", flags=OKUMA)["blocks"] for satir in blok.get("lines", [])]
    for satir_no, satir in enumerate(satirlar):
        yon, kelime = yon_bul(satir["dir"]), None
        for parca in satir["spans"]:
            if BARKOD_YAZISI.search(parca["font"]):
                barkodlar.append(pymupdf.Rect(parca["bbox"]))
                continue
            for harf in parca["chars"]:
                if harf["c"] in GORUNMEZ:
                    continue
                if harf["c"].isspace():
                    if kelime:
                        kelime["bosluk"] = True
                    kelime = None
                    continue
                yer = harf_yeri(sayfa, harf, parca, yon)
                if kelime is None:
                    kelime = {"harfler": [], "yazi": "", "x0": yer["kutu"][0], "y": yer["y"], "boy": parca["size"],
                              "yon": yon, "satir": satir_no, "bosluk": False}
                    kelimeler.append(kelime)
                kelime["yazi"] += "-" if harf["c"] == "\u00ad" else harf["c"]  # many PDFs store the dash like this
                kelime["harfler"].append(yer)
                kelime["x1"] = yer["kutu"][2]
    return kelimeler, barkodlar


# --- reading order ---

def satirlara_diz(kelimeler):
    """Words at the same height are one line. The order in the file does not matter."""
    satirlar = []
    for kelime in sorted(kelimeler, key=lambda k: k["y"]):
        ilk = satirlar[-1][0] if satirlar else None
        if ilk and kelime["y"] - ilk["y"] <= 0.35 * max(ilk["boy"], kelime["boy"]):
            satirlar[-1].append(kelime)
        else:
            satirlar.append([kelime])
    return [sorted(satir, key=lambda k: k["x0"]) for satir in satirlar]


def hucrelere_bol(satirlar):
    """Cut every line at the wide spaces. Return the cells of all lines."""
    hucreler = []
    for no, satir in enumerate(satirlar):
        for i, kelime in enumerate(satir):
            if i == 0 or kelime["x0"] - satir[i - 1]["x1"] > HUCRE_BOSLUGU * kelime["boy"]:
                hucreler.append({"satir": no, "x0": kelime["x0"], "y": kelime["y"], "boy": kelime["boy"], "kelimeler": []})
            hucreler[-1]["kelimeler"].append(kelime)
            hucreler[-1]["x1"] = kelime["x1"]
    return hucreler


def duz_yazi_mi(hucreler):
    """Text in a column fills its lines. The labels and values of a table are short and have different lengths."""
    if len(hucreler) < 4:
        return False
    en = max(h["x1"] - h["x0"] for h in hucreler)
    dolu = [h for h in hucreler if len(h["kelimeler"]) >= 3 and h["x1"] - h["x0"] > 0.7 * en]
    return len(dolu) >= 0.6 * len(hucreler)


def sutunlari_ayir(hucreler):
    """Newspaper columns: read the left one to the end, then the right one. Return the cells in reading order."""
    baslangiclar = Counter(round(h["x0"]) for h in hucreler)
    for x in sorted(x for x, adet in baslangiclar.items() if adet >= 4):
        bas = 0
        for i in range(len(hucreler) + 1):
            # a wide line or a big empty space ends the part that may have columns
            bitti = i == len(hucreler) or hucreler[i]["x0"] < x - 2 and hucreler[i]["x1"] > x - 2 \
                or i > bas and hucreler[i]["y"] - hucreler[i - 1]["y"] > 3 * hucreler[i]["boy"]
            if not bitti:
                continue
            sol = [h for h in hucreler[bas:i] if h["x0"] < x - 2]
            sag = [h for h in hucreler[bas:i] if h["x0"] >= x - 2]
            if duz_yazi_mi(sol) and duz_yazi_mi(sag):
                return sutunlari_ayir(hucreler[:bas]) + sutunlari_ayir(sol) + sutunlari_ayir(sag) + sutunlari_ayir(hucreler[i:])
            bas = i
    return hucreler


def ara_yazi(onceki, kelime):
    """What stands between two neighbour words: new line, tab (next table cell), space or nothing."""
    if onceki["yer"] != kelime["yer"]:
        return "\n"
    bosluk = kelime["x0"] - onceki["x1"]
    if kelime["yon"] == "yatay" and bosluk > HUCRE_BOSLUGU * kelime["boy"]:
        return "\t"
    return " " if onceki["bosluk"] or bosluk > 0.15 * kelime["boy"] else ""


def sayfayi_oku(kelimeler):
    """Return the words in reading order. "yer" is the same for the words of one line."""
    sirali = []
    hucreler = hucrelere_bol(satirlara_diz([k for k in kelimeler if k["yon"] == "yatay"]))
    for hucre in sutunlari_ayir(hucreler):
        for kelime in hucre["kelimeler"]:
            sirali.append({**kelime, "yer": ("yatay", hucre["satir"])})
    # turned text (a note at the side, a watermark) comes last, line by line
    sirali += [{**k, "yer": ("dönük", k["satir"])} for k in kelimeler if k["yon"] != "yatay"]
    return sirali


@tek_tek
def pdf_oku(yol):
    """Return (document, text, places, pictures). places[i] tells where letter i is; None for spaces and line ends."""
    belge = pdf_ac(yol)
    metin, yerler, resimler, satir_no = "", [], [], 0
    for sayfa in belge:
        kelimeler, barkodlar = kelimeleri_oku(sayfa)
        onceki = None
        for kelime in sayfayi_oku(kelimeler):
            ara = ara_yazi(onceki, kelime) if onceki else ""
            satir_no += ara == "\n"
            metin += ara + kelime["yazi"]
            yerler += [None] * len(ara) + [{**harf, "satir": satir_no} for harf in kelime["harfler"]]
            onceki = kelime
        metin += "\n"
        yerler.append(None)
        satir_no += 1
        for tur, kutu in resimleri_bul(sayfa, barkodlar):
            resimler.append({"id": f"r{len(resimler) + 1}", "sayfa": sayfa.number + 1, "tur": tur, "tur_adi": RESIM_ADI[tur],
                             "x": kutu.x0, "y": kutu.y0, "w": kutu.width, "h": kutu.height, "gizli": True})
    return belge, metin, yerler, resimler


def orta(kutu):
    return pymupdf.Point((kutu[0] + kutu[2]) / 2, (kutu[1] + kutu[3]) / 2)


def deger_kutulari(yerler, bas, son, ortalar=False):
    """The boxes of one value: one for every line. Return [(page, box)].

    ortalar: a thin strip from the middle of the first letter to the middle of the last one. It never touches other letters.
    """
    kutular = {}
    for i in range(bas, son):
        if yerler[i]:
            kutu = yerler[i]["kutu"]
            if ortalar:
                x, y = orta(kutu)
                kutu = (x - 0.1, y - 0.1, x + 0.1, y + 0.1)
            egik = yerler[i]["bicim"]["yon"] == "egik"  # one box would cover too much
            anahtar = (yerler[i]["sayfa"], yerler[i]["satir"], i if egik else None)
            kutular[anahtar] = kutular.get(anahtar, pymupdf.Rect()) | pymupdf.Rect(kutu)
    return [(sayfa, kutu) for (sayfa, _, _), kutu in kutular.items()]


# --- pictures, QR codes and barcodes ---

def cizim_parcalari(sayfa):
    """The boxes of all drawn lines and shapes: [(box, fill colour)]."""
    parcalar = []
    for cizim in sayfa.get_drawings():
        kalinlik = (cizim.get("width") or 0) / 2 if "s" in cizim["type"] else 0
        for tur, *noktalar in cizim["items"]:
            if tur == "re":
                kutu = pymupdf.Rect(noktalar[0])
            elif tur == "qu":
                kutu = noktalar[0].rect
            else:  # line or curve
                kutu = pymupdf.Rect(min(n.x for n in noktalar), min(n.y for n in noktalar),
                                    max(n.x for n in noktalar), max(n.y for n in noktalar))
            parcalar.append((kutu + (-kalinlik, -kalinlik, kalinlik, kalinlik), cizim.get("fill")))
    return parcalar


def renk_degisimi(noktalar):
    """How many times does a row of points change between black and white?"""
    siyah = [n < 128 for n in noktalar]
    return sum(a != b for a, b in zip(siyah, siyah[1:]))


def kod_turu(sayfa, kutu):
    """Look at the picture: "karekod", "barkod" or None. A code is only black and white and changes very often."""
    oran = 300 / max(kutu.width, kutu.height)
    resim = sayfa.get_pixmap(matrix=pymupdf.Matrix(oran, oran), clip=kutu, colorspace=pymupdf.csGRAY)
    noktalar, en, boy = resim.samples, resim.width, resim.height
    if min(en, boy) < 20 or sum(60 < n < 200 for n in noktalar) > 0.3 * len(noktalar) \
            or sum(n < 128 for n in noktalar) < 0.25 * len(noktalar):  # the thin lines of a table are mostly white
        return None
    yatay = sorted(renk_degisimi(noktalar[boy * i // 10 * resim.stride:][:en]) for i in range(1, 10))[4]
    dikey = sorted(renk_degisimi(noktalar[en * i // 10::resim.stride]) for i in range(1, 10))[4]
    if min(yatay, dikey) >= 8 and 0.8 < en / boy < 1.25:
        return "karekod"
    if max(yatay, dikey) >= 20 and min(yatay, dikey) <= 6:
        return "barkod"
    return None


def egri_cizimler(sayfa):
    """Boxes of shapes that are not straight, for example a drawn signature or logo. They are treated like pictures."""
    kutular = []
    for cizim in sayfa.get_drawings():
        egriler = [[n for n in noktalar if isinstance(n, pymupdf.Point)] for tur, *noktalar in cizim["items"] if tur in ("c", "l")]
        enler = [max(n.x for n in k) - min(n.x for n in k) for k in egriler if max(n.y for n in k) - min(n.y for n in k) > 0.5]
        kutu, kalinlik = cizim["rect"], (cizim.get("width") or 0) / 2
        # the round corners of a normal box are short; a very big shape is a background
        if sum(enler) >= kutu.width > 0 and kutu.width < 0.6 * sayfa.rect.width and kutu.height < 0.3 * sayfa.rect.height:
            kutular.append({"rect": kutu + (-kalinlik, -kalinlik, kalinlik, kalinlik)})
    kumeler = sayfa.cluster_drawings(drawings=kutular) if kutular else []
    return [k for k in kumeler if min(k.width, k.height) >= 10]


def resimleri_bul(sayfa, barkodlar):
    """Return [(type, box)]: all pictures, and codes that are drawn with many small shapes."""
    bulunan = [("barkod", kutu) for kutu in barkodlar]
    for resim in sayfa.get_image_info():
        kutu = pymupdf.Rect(resim["bbox"]) & sayfa.rect
        if min(kutu.width, kutu.height) >= 2 and kutu not in [k for _, k in bulunan]:
            bulunan.append((kod_turu(sayfa, kutu) or "resim", kutu))
    kucukler = [{"rect": kutu} for kutu, _ in cizim_parcalari(sayfa) if max(kutu.width, kutu.height) <= 100]
    if len(kucukler) >= 20:
        for kutu in sayfa.cluster_drawings(drawings=kucukler):
            tur = kod_turu(sayfa, kutu) if min(kutu.width, kutu.height) >= 10 else None
            if tur:
                bulunan.append((tur, kutu))
    return bulunan + [("resim", k) for k in egri_cizimler(sayfa) if not any(k.intersects(kutu) for _, kutu in bulunan)]


def kod_numaralari(metin, yerler, resimler):
    """The number printed next to a barcode or QR code is the same secret as the code. Return [(start, end, type)]."""
    bulunan = []
    kodlar = [(r["sayfa"] - 1, resim_kutusu(r) + (-5, -14, 5, 14)) for r in resimler if r["tur"] != "resim"]
    if not kodlar:
        return []
    for e in re.finditer(r"(?<![\w-])[A-Z0-9](?:[ -]?[A-Z0-9]){7,}(?![\w-])", metin):
        no, kutu = deger_kutulari(yerler, *e.span())[0]
        if re.search(r"\d", e.group()) and any(no == sayfa and orta(kutu) in kod for sayfa, kod in kodlar):
            bulunan.append((*e.span(), "NUMARA"))
    return bulunan


def sutunda_bolunenler(metin, yerler):
    """A narrow column may break a number ("0555 000" + "01 02"), and the text of the next column stands between the halves.

    So every cell is read together with the cell under it. Return [(start, end, type)], two finds for one number.
    """
    bulunan, ustteki = [], {}  # ustteki: (page, left side) -> the last cell there
    for e in re.finditer(r"[^\t\n]+", metin):
        yer = yerler[e.start()]
        if not yer or yer["bicim"]["yon"] != "yatay":
            continue
        sutun = (yer["sayfa"], round(yer["kutu"][0]))
        ust, ustteki[sutun] = ustteki.get(sutun), e
        if not ust or not 0 < yer["y"] - yerler[ust.start()]["y"] < 2 * yer["bicim"]["boy"]:
            continue
        for bas, son, tur in bolunen_sayilari_bul(ust.group() + "\n" + e.group()):
            bulunan.append((ust.start() + bas, ust.end(), tur))
            bulunan.append((e.start(), e.start() + son - len(ust.group()) - 1, tur))
    return bulunan


def resim_kutusu(resim):
    return pymupdf.Rect(resim["x"], resim["y"], resim["x"] + resim["w"], resim["y"] + resim["h"])


# --- remove and write ---

def harfleri_sil(sayfa, seritler):
    """Really remove every letter that a strip touches. Pictures and lines stay."""
    for serit in seritler:
        sayfa.add_redact_annot(serit, fill=False, cross_out=False)
    sayfa.apply_redactions(images=pymupdf.PDF_REDACT_IMAGE_NONE, graphics=pymupdf.PDF_REDACT_LINE_ART_NONE)


def alani_sil(sayfa, kutular):
    """Remove the points of pictures in these boxes. Text and drawings stay."""
    for kutu in kutular:
        sayfa.add_redact_annot(kutu, fill=False, cross_out=False)
    sayfa.apply_redactions(images=pymupdf.PDF_REDACT_IMAGE_PIXELS, graphics=pymupdf.PDF_REDACT_LINE_ART_NONE,
                           text=pymupdf.PDF_REDACT_TEXT_NONE)


def cizimi_sil(sayfa, kutu):
    """Remove the picture points and the drawn shapes in this box. One by one: boxes that touch each other confuse the library."""
    sayfa.add_redact_annot(kutu + (-1, -1, 1, 1), fill=False, cross_out=False)
    sayfa.apply_redactions(images=pymupdf.PDF_REDACT_IMAGE_PIXELS, text=pymupdf.PDF_REDACT_TEXT_NONE,
                           graphics=pymupdf.PDF_REDACT_LINE_ART_REMOVE_IF_COVERED)


def cizgileri_sil(sayfa, kutu, cizimler):
    """Remove the drawn lines in this box, for example a signature.

    The library thinks that a line is ten times thicker (space for sharp corners), so only a bigger box covers it.
    """
    kalinlik = max((c["width"] or 0 for c in cizimler if "s" in c["type"] and c["rect"] in kutu), default=0)
    if kalinlik:
        pay = 10 * kalinlik + 1
        sayfa.add_redact_annot(kutu + (-pay, -pay, pay, pay), fill=False, cross_out=False)
        sayfa.apply_redactions(images=pymupdf.PDF_REDACT_IMAGE_NONE, text=pymupdf.PDF_REDACT_TEXT_NONE,
                               graphics=pymupdf.PDF_REDACT_LINE_ART_REMOVE_IF_COVERED)


def sayfa_disini_sil(sayfa):
    """Text outside the page is not visible, so the user could not check it."""
    disarida = []
    for blok in sayfa.get_text("rawdict", flags=OKUMA & ~pymupdf.TEXT_MEDIABOX_CLIP, clip=pymupdf.INFINITE_RECT())["blocks"]:
        for satir in blok.get("lines", []):
            for parca in satir["spans"]:
                disarida += [h["bbox"] for h in parca["chars"] if not pymupdf.Rect(h["bbox"]).intersects(sayfa.rect)]
    harfleri_sil(sayfa, disarida)


def dikey_kenarlar(sayfa, yerler):
    """Things that stop a label when it grows to the right: [(x, top, bottom)]."""
    kenarlar = [(y["kutu"][0], y["kutu"][1], y["kutu"][3]) for y in yerler if y and y["sayfa"] == sayfa.number]
    for kutu, _ in cizim_parcalari(sayfa):
        kenarlar += [(kutu.x0, kutu.y0, kutu.y1), (kutu.x1, kutu.y0, kutu.y1)]
    return kenarlar + [(r["bbox"][0], r["bbox"][1], r["bbox"][3]) for r in sayfa.get_image_info()]


def saga_buyut(kutu, en, kenarlar, sayfa_eni):
    """Make the box wider if there is empty space on the right."""
    engeller = [x - 2 for x, ust, alt in kenarlar if x >= kutu.x1 - 0.5 and ust < kutu.y1 - 1 and alt > kutu.y0 + 1]
    son = min(engeller + [sayfa_eni - KENAR, kutu.x0 + en])
    return pymupdf.Rect(kutu.x0, kutu.y0, max(kutu.x1, son), kutu.y1)


@functools.cache
def yazi_tipi(kalin, serif):
    """Return (font file, font). Reading a font file is slow, so it is read once."""
    dosya = str(YAZI_TIPI_KLASORU / YAZI_TIPLERI[kalin, serif])
    return dosya, pymupdf.Font(fontfile=dosya)


def kisa_isaret(etiket):
    """[İSİM_2] -> İ2, for a box between two words. Return None if this is not a label."""
    e = re.match(r"\[(\w)\w*?_(\d+)", etiket)
    return e.group(1) + e.group(2) if e else None


def kutuya_yaz(sayfa, kutu, yazi, bicim, boy, gorunmez=False):
    """Write the text into the box: smaller if it does not fit, then also narrower.

    A label that would be too narrow is written invisibly, so that it can be found again, and a short mark is shown.
    """
    dosya, tip = yazi_tipi(bicim["kalin"], bicim["serif"])
    dik = bicim["yon"] in ("yukari", "asagi")
    yer = (kutu.height if dik else kutu.width) - 2
    en = tip.text_length(yazi, 1)
    tam_boy, boy = boy, min(boy, max(yer / en, EN_KUCUK_YAZI))
    oran = min(1, max(yer, 1) / (en * boy))
    if oran < EN_DAR and not gorunmez and kisa_isaret(yazi):
        kutuya_yaz(sayfa, kutu, yazi, bicim, boy, gorunmez=True)
        kutuya_yaz(sayfa, kutu, kisa_isaret(yazi), bicim, tam_boy)
        return
    if bicim["yon"] == "yukari":
        bas, aci, sikisma = pymupdf.Point(kutu.x1 - kutu.width * ALT, kutu.y1 - 1), 90, pymupdf.Matrix(1, oran)
    elif bicim["yon"] == "asagi":
        bas, aci, sikisma = pymupdf.Point(kutu.x0 + kutu.width * ALT, kutu.y0 + 1), 270, pymupdf.Matrix(1, oran)
    else:
        bas, aci, sikisma = pymupdf.Point(kutu.x0 + 1, (kutu.y0 + kutu.y1) / 2 + boy * 0.33), 0, pymupdf.Matrix(oran, 1)
    sayfa.insert_text(bas, yazi, fontsize=boy, color=pymupdf.sRGB_to_pdf(bicim["renk"]), rotate=aci, morph=(bas, sikisma),
                      render_mode=3 if gorunmez else 0,
                      fontname=f"tr{int(bicim['kalin'])}{int(bicim['serif'])}", fontfile=dosya)


def kapak_rengi(renk):
    """The label has the colour of the old text, so a light text needs a dark box."""
    return KOYU_KAPAK if sum(pymupdf.sRGB_to_pdf(renk)) / 3 > 0.6 else ACIK_KAPAK


def eski_kapagi_bul(kutu, parcalar):
    """The grey box that we drew around this label, or None. Its size is the size of the old text."""
    for parca, renk in parcalar:
        if orta(kutu) in parca and renk and any(max(abs(a - b) for a, b in zip(renk, kapak)) < 0.01 for kapak in (ACIK_KAPAK, KOYU_KAPAK)):
            return parca
    return None


def yazilari_degistir(belge, yerler, degisimler, kapat):
    """Remove the old values and write the new ones into their places. Nothing else on the page moves.

    kapat True: hide values under grey boxes. False: the opposite way, the grey box of the label is removed.
    """
    ustler = pymupdf.open()  # our boxes and texts are drawn on empty pages, then laid over the real pages
    for sayfa in belge:
        ust = ustler.new_page(width=sayfa.rect.width, height=sayfa.rect.height)
        benim = [(bas, son, yeni) for bas, son, yeni in degisimler if yerler[bas]["sayfa"] == sayfa.number]
        if not benim:
            continue
        kenarlar, parcalar = dikey_kenarlar(sayfa, yerler), cizim_parcalari(sayfa)
        silinecek, eski_kapaklar, kapak_harfleri = [], [], []
        for bas, son, yeni in benim:
            bicim = yerler[bas]["bicim"]
            boy = bicim["boy"]
            kutular = [kutu for _, kutu in deger_kutulari(yerler, bas, son)]
            silinecek += kutular
            yer = max(kutular, key=lambda k: max(k.width, k.height))  # a value on two lines gets one label
            eski = None if kapat else eski_kapagi_bul(yer, parcalar)
            if eski:
                eski_kapaklar.append(eski)
                kapak_harfleri += [y["kutu"] for y in yerler if y and y["sayfa"] == sayfa.number and orta(y["kutu"]) in eski]
                yer, boy = eski, min(eski.width, eski.height) / (UST + ALT)
            if bicim["yon"] == "yatay":
                _, tip = yazi_tipi(bicim["kalin"], bicim["serif"])
                genis = saga_buyut(yer, tip.text_length(yeni, boy) + 2.5, kenarlar, sayfa.rect.width)
                kutular = [genis if kutu == yer else kutu for kutu in kutular]
                yer = genis
            if kapat:
                for kutu in kutular:
                    ust.draw_rect(kutu, color=None, fill=kapak_rengi(bicim["renk"]))
            kutuya_yaz(ust, yer, yeni, bicim, boy)
        seritler = [serit for bas, son, _ in benim for _, serit in deger_kutulari(yerler, bas, son, ortalar=True)]
        for kutu in kapak_harfleri:  # the short mark
            seritler.append(pymupdf.Rect(orta(kutu), orta(kutu)) + (-0.1, -0.1, 0.1, 0.1))
        harfleri_sil(sayfa, seritler)
        if kapat:
            alani_sil(sayfa, silinecek)  # the same value may be readable in a scanned picture under the text
        for kapak in eski_kapaklar:
            cizimi_sil(sayfa, kapak)
    ustleri_yerlestir(belge, ustler)


def ustleri_yerlestir(belge, ustler):
    ustler.subset_fonts()  # only the letters we used
    for sayfa in belge:
        if ustler[sayfa.number].get_contents():
            sayfa.show_pdf_page(sayfa.rect, ustler, sayfa.number)


def resimleri_kapat(belge, yerler, resimler):
    """Remove the hidden pictures and write what was there."""
    ustler = pymupdf.open()
    for sayfa in belge:
        ust = ustler.new_page(width=sayfa.rect.width, height=sayfa.rect.height)
        benim = [r for r in resimler if r["gizli"] and r["sayfa"] == sayfa.number + 1]
        cizimler = sayfa.get_drawings() if benim else []
        for resim in benim:
            kutu = resim_kutusu(resim)
            cizimi_sil(sayfa, kutu)
            cizgileri_sil(sayfa, kutu, cizimler)
            if any(y and y["sayfa"] == sayfa.number and pymupdf.Rect(y["kutu"]).intersects(kutu) for y in yerler):
                continue  # a background picture: the text over it must stay readable
            ust.draw_rect(kutu, color=None, fill=ACIK_KAPAK)
            bicim = {"kalin": False, "serif": False, "renk": 0x444444, "yon": "yatay"}
            kutuya_yaz(ust, kutu + (kutu.width * 0.1, 0, 0, 0), resim["tur_adi"], bicim, min(9, kutu.height * 0.8))
    ustleri_yerlestir(belge, ustler)


def barkod_yazilarini_sil(belge, resimler):
    """A barcode may be a text in a barcode font. Its letters are not in our text, so they are removed here."""
    for sayfa in belge:
        kapali = [resim_kutusu(r) for r in resimler if r["gizli"] and r["sayfa"] == sayfa.number + 1]
        for blok in sayfa.get_text("rawdict", flags=OKUMA)["blocks"]:
            for parca in [p for satir in blok.get("lines", []) for p in satir["spans"]]:
                if BARKOD_YAZISI.search(parca["font"]) and pymupdf.Rect(parca["bbox"]) in kapali:
                    harfleri_sil(sayfa, [h["bbox"] for h in parca["chars"]])


@tek_tek
def pdf_sansurle(belge, yerler, degisimler, resimler, belge_adi, yol):
    """Save the masked copy: values and hidden pictures are removed, the rest of the page is the same."""
    for sayfa in belge:
        sayfa.clean_contents()  # also drops things that are in the file but not on the page
        sayfa_disini_sil(sayfa)
    barkod_yazilarini_sil(belge, resimler)
    resimleri_kapat(belge, yerler, resimler)
    yazilari_degistir(belge, yerler, degisimler, True)
    bilgileri_sil(belge, belge_adi)
    belge.save(yol, garbage=4, deflate=True, encryption=pymupdf.PDF_ENCRYPT_NONE)


@tek_tek
def pdf_yaz(belge, yerler, degisimler, yol):
    """Put the real values into the places of the labels."""
    yazilari_degistir(belge, yerler, degisimler, False)
    belge.save(yol, garbage=4, deflate=True)


def bilgileri_sil(belge, belge_adi):
    """Links, bookmarks, attached files, scripts, signatures and hidden descriptions may contain names.

    We do not search for them one by one: only what is needed to draw the page stays.
    """
    for no in range(1, belge.xref_length()):
        for ad in ("Metadata", "PieceInfo"):  # a picture or a page may also have an author
            if ad in belge.xref_get_keys(no):
                belge.xref_set_key(no, ad, "null")
    for sayfa in belge:
        for ad in belge.xref_get_keys(sayfa.xref):
            if ad not in SAYFA_BILGISI:
                belge.xref_set_key(sayfa.xref, ad, "null")
    katalog = belge.pdf_catalog()
    for ad in belge.xref_get_keys(katalog):
        if ad not in ("Type", "Pages"):
            belge.xref_set_key(katalog, ad, "null")
    belge.set_metadata({})  # author, title, dates
    belge.set_metadata({"subject": belge_adi, "keywords": SURUM})  # tells later which dictionary belongs to this file


# --- for the screen and the chat ---

@tek_tek
def pdf_kapat(belge):
    belge.close()


def pdf_no(yol):
    with pymupdf.open(yol) as belge:
        return belge.metadata["subject"]


@tek_tek
def sayfa_boyutlari(yol):
    """The size of every page as the user sees it, in PDF points."""
    with pymupdf.open(yol) as belge:
        return [{"no": s.number + 1, "genislik": s.rect.width, "yukseklik": s.rect.height} for s in belge]


def png_yap(sayfa, uzun_kenar):
    oran = uzun_kenar / max(sayfa.rect.width, sayfa.rect.height)
    return sayfa.get_pixmap(matrix=pymupdf.Matrix(oran, oran)).tobytes("png")


@tek_tek
def sayfa_resmi(yol, no, uzun_kenar):
    """Return one page as a PNG picture, or None if there is no such page. The first page is 1."""
    with pymupdf.open(yol) as belge:
        return png_yap(belge[no - 1], uzun_kenar) if 1 <= no <= len(belge) else None


@tek_tek
def sansurlu_sayfalar(yol, en_cok, uzun_kenar):
    """Pictures of the first pages for the AI: {"metin", "sayfa_sayisi", "gorseller"}.

    Return None for a file of the earlier version: its pictures and QR codes were never checked by the user.
    """
    with pymupdf.open(yol) as belge:
        if belge.metadata["keywords"] != SURUM:
            return None
        gorseller = [png_yap(belge[no], uzun_kenar) for no in range(min(en_cok, len(belge)))]
        sayfa_sayisi = len(belge)
    okunan, metin, _, _ = pdf_oku(yol)
    okunan.close()
    return {"metin": metin, "sayfa_sayisi": sayfa_sayisi, "gorseller": gorseller}
