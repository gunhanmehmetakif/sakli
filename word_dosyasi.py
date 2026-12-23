"""Read a Word file and change parts of its text. Fonts, tables and pictures stay the same."""
import re

import docx
from docx.oxml import parse_xml
from docx.oxml.ns import qn
from lxml import etree

YAZI = {qn("w:t"), qn("w:delText"), qn("a:t")}  # normal text, text deleted with "track changes", text in shapes
GIZLI_BAGLAR = ("thumbnail", "custom-properties", "people")  # preview picture and author names: not needed


def xml_parcalari(belge):
    """Yield (part, root) for the body, headers, footers, footnotes and comments."""
    for parca in belge.part.package.iter_parts():
        if hasattr(parca, "element"):
            yield parca, parca.element
        elif str(parca.partname).startswith("/word/") and parca.content_type.endswith("+xml"):
            yield parca, parse_xml(parca.blob)


def word_oku(yol):
    """Return (document, text, places). A place is (start in the text, xml element)."""
    belge = docx.Document(yol)
    belge.kokler = list(xml_parcalari(belge))
    metin, yerler = "", []
    for _, kok in belge.kokler:
        for olay, oge in etree.iterwalk(kok, events=("start", "end")):
            if oge.tag == qn("w:p"):  # every paragraph is on its own line
                metin += "" if metin.endswith("\n") else "\n"
            elif olay == "start" and oge.tag in (qn("w:tab"), qn("w:br")) and oge.getparent().tag == qn("w:r"):
                metin += "\t" if oge.tag == qn("w:tab") else "\n"
            elif olay == "start" and (oge.tag in YAZI or (oge.tag == qn("w:instrText") and "@" in (oge.text or ""))):
                oge.text = re.sub(r"[\u200b\u00ad\ufeff]", "", oge.text or "")  # invisible letters hide names from the rules
                yerler.append((len(metin), oge))
                metin += oge.text
    return belge, metin, yerler


def resim_sayisi(belge):
    return sum(str(parca.partname).startswith("/word/media/") for parca in belge.part.package.iter_parts())


def word_yaz(belge, yerler, degisimler, yol):
    """Word may split one name into many pieces: the first piece gets the new text, the others lose their part."""
    for bas, son, yeni in reversed(degisimler):
        for yer, oge in yerler:
            x, y = max(bas - yer, 0), son - yer
            if x < len(oge.text) and y > 0:
                oge.text = oge.text[:x] + yeni + oge.text[y:]
                oge.set("{http://www.w3.org/XML/1998/namespace}space", "preserve")
                yeni = ""
    for parca, kok in belge.kokler:
        if not hasattr(parca, "element"):
            parca._blob = etree.tostring(kok, xml_declaration=True, encoding="UTF-8", standalone=True)
    belge.save(yol)


def gizli_yazilari_sil(oge, sozluk):
    """Names that Word does not show on the page: description of a picture, name of a bookmark, variables."""
    tur = str(oge.tag).split("}")[-1]
    if tur in ("docPr", "cNvPr"):
        oge.set("name", "Resim")
    if tur in ("alias", "tag", "docVar"):
        oge.set(qn("w:val"), "")
    for ozellik in ("descr", "title", "alt", qn("w:tooltip")):
        oge.attrib.pop(ozellik, None)
    alan = {"bookmarkStart": qn("w:name"), "hyperlink": qn("w:anchor"), "docVar": qn("w:name"), "shape": "id"}.get(tur)
    if alan and oge.get(alan):
        for etiket, deger in sozluk.items():  # the same new name everywhere, so links in the document still work
            for yazi in (deger, deger.replace(" ", "_")):
                oge.set(alan, oge.get(alan).replace(yazi, etiket.strip("[]")))


def word_bilgilerini_sil(belge, sozluk, belge_adi):
    """Names also hide outside the text: author, company, comment owner, e-mail links."""
    for alan in ("author", "last_modified_by", "title", "subject", "comments", "keywords", "category"):
        setattr(belge.core_properties, alan, "")
    belge.core_properties.subject = belge_adi  # tells later which dictionary belongs to this file
    for _, kok in belge.kokler:
        for oge in kok.iter():
            gizli_yazilari_sil(oge, sozluk)
            for ad in (qn("w:author"), qn("w:initials")):
                if oge.get(ad):
                    oge.set(ad, "Yazar")
    paket = belge.part.package
    for parca in [paket] + list(paket.iter_parts()):
        for no, bag in list(parca.rels.items()):
            if bag.reltype.endswith(GIZLI_BAGLAR):
                del parca.rels[no]
            elif bag.is_external:
                for etiket, deger in sozluk.items():
                    bag._target = bag._target.replace(deger, etiket.strip("[]"))
                if "@" in bag._target:
                    bag._target = "mailto:gizli"
            elif bag.reltype.endswith("extended-properties"):
                bag.target_part._blob = re.sub(rb"<(Company|Manager)>.*?</\1>", b"", bag.target_part.blob, flags=re.S)


def word_baglarini_ac(belge, geri_koy):
    """EPOSTA_1 in a link becomes the real address again."""
    for parca in belge.part.package.iter_parts():
        for bag in parca.rels.values():
            if bag.is_external:
                bag._target = geri_koy(bag._target)


def word_no(yol):
    return docx.Document(yol).core_properties.subject


def metinden_word(metin, yol, belge_adi):
    """Make a simple Word file. A PDF is hard to edit; this one is easy."""
    belge = docx.Document()
    for satir in metin.split("\n"):
        belge.add_paragraph(satir)
    belge.core_properties.subject = belge_adi
    belge.save(yol)
