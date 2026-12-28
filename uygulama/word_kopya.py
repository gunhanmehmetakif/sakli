"""Değişmiş metni özgün Word dosyasının içine işler: yazı tipi, tablo ve düzen yerinde kalır.

Yalnız değişen satırlara dokunulur. Yeni satır, yanındaki paragrafın biçimini alır.
"""
import copy
import difflib
import re

from docx.oxml.ns import qn

from sansurleme.word_dosyasi import YAZI, word_oku

PARCA = re.compile(r"\w+|\s+|[^\w\s]")


def satir_paragraflari(metin, yerler):
    """For each line of the text the paragraph it stands in; None if the line has no writing."""
    baslar, yer = [], 0
    for satir in metin.split("\n"):
        baslar.append(yer)
        yer += len(satir) + 1
    sonuc, sira = [None] * len(baslar), 0
    for yer, oge in yerler:
        while sira + 1 < len(baslar) and baslar[sira + 1] <= yer:
            sira += 1
        if sonuc[sira] is None and oge.text:
            sonuc[sira] = paragrafi(oge)
    return baslar, sonuc


def paragrafi(oge):
    while oge is not None and oge.tag != qn("w:p"):
        oge = oge.getparent()
    return oge


def satir_farki(eski, yeni):
    """[(start, end, new text)] inside one line, word by word: an unchanged bold word stays bold."""
    a, b = PARCA.findall(eski), PARCA.findall(yeni)
    yerler = [0]
    for parca in a:
        yerler.append(yerler[-1] + len(parca))
    farklar = []
    for tur, a1, a2, b1, b2 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        if tur != "equal":
            farklar.append((yerler[a1], yerler[a2], "".join(b[b1:b2])))
    return farklar


def yaziyi_degistir(yerler, bas, son, yeni):
    """Replaces text[bas:son]; an insertion goes to the end of the writing before it."""
    if bas == son:
        adaylar = [(yer, oge) for yer, oge in yerler if yer <= bas <= yer + len(oge.text)]
        if not adaylar:
            return False
        yer, oge = adaylar[0]
        oge.text = oge.text[:bas - yer] + yeni + oge.text[bas - yer:]
        oge.set("{http://www.w3.org/XML/1998/namespace}space", "preserve")
        return True
    yazildi = False
    for yer, oge in yerler:
        x, y = max(bas - yer, 0), son - yer
        if x < len(oge.text) and y > 0:
            oge.text = oge.text[:x] + ("" if yazildi else yeni) + oge.text[y:]
            oge.set("{http://www.w3.org/XML/1998/namespace}space", "preserve")
            yazildi = True
    return yazildi


def yeni_paragraf(ornek, satir):
    """A copy of the paragraph with only this writing, in the look of its longest writing."""
    p = copy.deepcopy(ornek)
    yazilar = [oge for oge in p.iter() if oge.tag == qn("w:t")]
    kosu = max(yazilar, key=lambda oge: len(oge.text or ""), default=None)
    kosu = copy.deepcopy(kosu.getparent()) if kosu is not None else None
    for cocuk in list(p):
        if cocuk.tag != qn("w:pPr"):
            p.remove(cocuk)
    bolum = p.find(qn("w:pPr") + "/" + qn("w:sectPr"))
    if bolum is not None:  # the end of a section must not be there twice
        bolum.getparent().remove(bolum)
    if kosu is None:
        kosu = p.makeelement(qn("w:r"), {})
    for cocuk in list(kosu):
        if cocuk.tag != qn("w:rPr"):
            kosu.remove(cocuk)
    yazi = kosu.makeelement(qn("w:t"), {"{http://www.w3.org/XML/1998/namespace}space": "preserve"})
    yazi.text = satir
    kosu.append(yazi)
    p.append(kosu)
    return p


def paragrafi_sil(p):
    """A cell needs a paragraph and a section ends in one: those only lose their writing."""
    ust = p.getparent()
    if ust is None:
        return
    tek = ust.tag == qn("w:tc") and len(ust.findall(qn("w:p"))) == 1
    if tek or p.find(qn("w:pPr") + "/" + qn("w:sectPr")) is not None:
        for oge in p.iter():
            if oge.tag in YAZI:
                oge.text = ""
        if tek:
            bos_satiri_sil(ust.getparent())
        return
    ust.remove(p)


def bos_satiri_sil(satir):
    """A table row whose last writing was removed goes away; the table keeps at least one row."""
    tablo = satir.getparent()
    if satir.tag != qn("w:tr") or tablo is None or len(tablo.findall(qn("w:tr"))) == 1:
        return
    birlesik = satir.find(".//" + qn("w:vMerge")) is not None
    resimli = any(oge.tag in (qn("w:drawing"), qn("w:pict")) for oge in satir.iter())
    if not birlesik and not resimli and not any((oge.text or "").strip() for oge in satir.iter() if oge.tag in YAZI):
        tablo.remove(satir)


def isle(metin, yerler, yeni_satirlar):
    """Changes the open document so that its text becomes yeni_satirlar. False if a line had no place."""
    eski_satirlar = metin.split("\n")
    baslar, paragraflar = satir_paragraflari(metin, yerler)
    isler = difflib.SequenceMatcher(None, eski_satirlar, yeni_satirlar, autojunk=False).get_opcodes()
    tamam = True
    for tur, a1, a2, b1, b2 in reversed(isler):  # from the end: the earlier places stay right
        if tur == "equal":
            continue
        # an empty line has no writing to change: it is passed over, a new line is added in its place
        eskiler = [i for i in range(a1, a2) if paragraflar[i] is not None]
        yeniler = [satir for satir in yeni_satirlar[b1:b2] if satir.strip()]
        ortak = min(len(eskiler), len(yeniler))
        if yeniler[ortak:]:
            sira = eskiler[-1] + 1 if eskiler else a1
            tamam = satirlari_ekle(paragraflar, yerler, baslar, sira, yeniler[ortak:]) and tamam
        for i in reversed(eskiler[ortak:]):
            tamam = satiri_sil(eski_satirlar, baslar, paragraflar, yerler, i) and tamam
        for i, satir in reversed(list(zip(eskiler, yeniler))):
            for bas, son, yeni in reversed(satir_farki(eski_satirlar[i], satir)):
                tamam = yaziyi_degistir(yerler, baslar[i] + bas, baslar[i] + son, yeni) and tamam
    return tamam


def paragraf_icine_ekle(yerler, bas, satirlar):
    """New lines inside one paragraph whose lines end with a line break, before text[bas:]."""
    onceki = [oge for yer, oge in yerler if yer < bas and oge.getparent().tag == qn("w:r")]
    if not onceki:
        return False
    kosu = onceki[-1].getparent()
    for satir in reversed(satirlar):
        yeni = copy.deepcopy(kosu)
        for cocuk in list(yeni):
            if cocuk.tag != qn("w:rPr"):
                yeni.remove(cocuk)
        yeni.append(yeni.makeelement(qn("w:br"), {}))
        yazi = yeni.makeelement(qn("w:t"), {"{http://www.w3.org/XML/1998/namespace}space": "preserve"})
        yazi.text = satir
        yeni.append(yazi)
        # what follows the writing in its run (the break, the next line) comes after the new line
        for es in list(onceki[-1].itersiblings()):
            yeni.append(es)
        kosu.addnext(yeni)
    return True


def satirlari_ekle(paragraflar, yerler, baslar, sira, satirlar):
    """New paragraphs before the line `sira`, in the look of the one above (or below, at the top)."""
    if 0 < sira < len(paragraflar) and paragraflar[sira] is not None and paragraflar[sira] is paragraflar[sira - 1]:
        return paragraf_icine_ekle(yerler, baslar[sira], satirlar)
    once = next((paragraflar[i] for i in range(min(sira, len(paragraflar)) - 1, -1, -1)
                 if paragraflar[i] is not None and paragraflar[i].getparent() is not None), None)
    if once is not None:
        for satir in reversed(satirlar):
            once.addnext(yeni_paragraf(once, satir))
        return True
    sonra = next((p for p in paragraflar[sira:] if p is not None and p.getparent() is not None), None)
    if sonra is None:
        return False
    for satir in satirlar:
        sonra.addprevious(yeni_paragraf(sonra, satir))
    return True


def satiri_sil(satirlar, baslar, paragraflar, yerler, i):
    if not satirlar[i]:
        return True
    p = paragraflar[i]
    if p is None:
        return False
    if sum(diger is p for diger in paragraflar) == 1:
        paragrafi_sil(p)
        return True
    return yaziyi_degistir(yerler, baslar[i], baslar[i] + len(satirlar[i]), "")


def kopya_yaz(asil, yeni_satirlar, yol):
    """The Word file `asil` with the new text. False (nothing written) if the text does not come out exactly."""
    belge, metin, yerler = word_oku(asil)
    if not isle(metin, yerler, yeni_satirlar):
        return False
    for parca, kok in belge.kokler:
        if not hasattr(parca, "element"):
            from lxml import etree
            parca._blob = etree.tostring(kok, xml_declaration=True, encoding="UTF-8", standalone=True)
    belge.save(yol)
    cikan = word_oku(yol)[1]
    return dolular(cikan.split("\n")) == dolular(yeni_satirlar)


def dolular(satirlar):
    return [" ".join(satir.split()) for satir in satirlar if satir.strip()]
