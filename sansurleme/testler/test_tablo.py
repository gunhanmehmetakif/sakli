"""Tests of scanning tables and of masking Word files. Start: python -m unittest sansurleme.testler.test_tablo
Whether the real Word program can open our file is tested only with WORD_DENE=1."""
import base64
import io
import os
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest.mock import patch

import docx
from openpyxl import Workbook, load_workbook

from sansurleme import belge, maskeleme, tablo_tarama

SATIRLAR = [["Ad Soyad", "TC", "Birim", "Kod", "Not"], ["Elif Demir", "10000000146", "Satış", 5, "Ali Kaya aradı"],
            ["Ece Su", "10000000147", "Depo", 6, "yok"], ["Elif Demir", "-", "Satış", 7, None]]


def sahte_model(modeller, metin, ilerleme=None):
    """Knows two names, wherever they are."""
    return [b for isim in ("Ali Kaya", "Can Su") for b in maskeleme.elle_ekle(metin, [], isim)]


def excel_yap(satirlar, ad="Personel"):
    kitap, dosya = Workbook(), io.BytesIO()
    kitap.active.title = ad
    for satir in satirlar:
        kitap.active.append(satir)
    kitap.save(dosya)
    return dosya.getvalue()


class KlasorluTest(unittest.TestCase):
    """Every test starts with an empty temporary folder."""

    def setUp(self):
        gecici = tempfile.TemporaryDirectory()
        self.addCleanup(gecici.cleanup)
        self.klasor = Path(gecici.name)

    def isimleri_gizle(self, yol):
        """Hide two names in a Word file; return the new path."""
        acik = belge.belge_ac(yol)
        bulunan = maskeleme.kuralla_bul(acik["metin"])
        for isim in ("Elif Demir", "Ali Kaya"):
            bulunan = maskeleme.elle_ekle(acik["metin"], bulunan, isim)
        return acik, belge.gizli_kaydet(acik, bulunan, 1, self.klasor, self.klasor)[0]


class TabloTestleri(KlasorluTest):
    def setUp(self):
        super().setUp()
        yama = patch.object(tablo_tarama, "modelle_bul", side_effect=sahte_model)
        self.model = yama.start()
        self.addCleanup(yama.stop)

    def tara(self, icerik, ad="a.xlsx"):
        (self.klasor / ad).write_bytes(icerik)
        acik = belge.belge_ac(self.klasor / ad)
        return acik, *belge.belgeyi_tara(acik, [])

    def test_excel(self):
        acik, bulunan, _ = self.tara(excel_yap(SATIRLAR))
        yol = belge.gizli_kaydet(acik, bulunan, 1, self.klasor, self.klasor)[0]
        s = load_workbook(yol).active
        self.assertEqual([h.value for h in s[2]], ["[İSİM_1]", "[TC_1]", "Satış", 5, "[İSİM_2] aradı"])
        self.assertEqual([h.value for h in s[3]], ["[İSİM_3]", "[TC_2]", "Depo", 6, "yok"])

    def test_csv(self):
        acik, bulunan, _ = self.tara("Ad Soyad;Tel\r\nElif Demir;0555 000 00 01\r\n".encode("cp1254"), "a.csv")
        yol = belge.gizli_kaydet(acik, bulunan, 1, self.klasor, self.klasor)[0]
        self.assertEqual(yol.read_bytes().decode("utf-8-sig"), "Ad Soyad;Tel\r\n[İSİM_1];[TELEFON_1]\r\n")

    def test_ayni_hucre_bir_kez_okunur(self):
        self.tara(excel_yap([["Birim", "Tutar", "Not"]] + [["Satış", i, f"Can Su {i % 3}"] for i in range(300)]))
        yazi = self.model.call_args[0][1]
        self.assertEqual((yazi.count("Satış"), yazi.count("Can Su")), (1, 3))

    def test_uzun_numara_sutunu(self):
        def numarayi_bul(modeller, metin, ilerleme=None):
            return [(e.start(), e.end(), "NUMARA") for e in maskeleme.re.finditer(r"8000\d{5}", metin)]
        self.model.side_effect = numarayi_bul
        satirlar = [["Birim", "Ref", "Kod"]] + [["Satış", 800000000 + i, 900000000 + i] for i in range(50)]
        _, bulunan, uyarilar = self.tara(excel_yap(satirlar))
        self.assertEqual(len(bulunan), 50)
        self.assertTrue("“Ref”" in uyarilar[0] and "gizlendi" in uyarilar[0])
        self.assertTrue("“Kod”" in uyarilar[1] and "açık" in uyarilar[1])


class WordTestleri(KlasorluTest):
    def word_yap(self):
        d = docx.Document()
        d.add_paragraph("Sayın Elif Demir")
        d.add_table(1, 1).cell(0, 0).text = "Ali Kaya"
        resim = self.klasor / "r.png"
        resim.write_bytes(base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="))
        d.add_picture(str(resim))
        d.inline_shapes[0]._inline.docPr.set("descr", "Elif Demir fotoğrafı")
        d.save(self.klasor / "a.docx")
        return self.klasor / "a.docx"

    def test_word(self):
        acik, yol = self.isimleri_gizle(self.word_yap())
        self.assertIn("1 resim", acik["uyarilar"][0])
        yeni = docx.Document(yol)
        self.assertEqual((yeni.paragraphs[0].text, yeni.tables[0].cell(0, 0).text), ("Sayın [İSİM_1]", "[İSİM_2]"))
        with zipfile.ZipFile(yol) as paket:
            for ad in paket.namelist():
                self.assertNotIn("Elif", paket.read(ad).decode("utf-8", "ignore"), ad)

    @unittest.skipUnless(os.environ.get("WORD_DENE"), "needs the real Word program")
    def test_gercek_word(self):
        """Word makes a file with a name in every kind of place, we hide the name, Word opens it again."""
        import win32com.client
        word = win32com.client.DispatchEx("Word.Application")  # always a new Word, never the one the user has open
        self.addCleanup(word.Quit, 0)
        word.Visible, word.DisplayAlerts = False, 0
        d = word.Documents.Add()
        d.Content.Text = "Gövde Elif Demir\rTablo:\rSilinecek Elif Demir\rAdres\rSon"
        d.Tables.Add(d.Paragraphs(2).Range, 1, 2).Cell(1, 2).Range.Text = "Elif Demir"
        bolum = d.Sections(1)
        bolum.Headers(1).Range.Text, bolum.Footers(1).Range.Text = "Üst Elif Demir", "Alt Elif Demir"
        d.Footnotes.Add(d.Paragraphs(1).Range).Range.Text = "Dipnot Elif Demir"
        d.Endnotes.Add(d.Paragraphs(1).Range).Range.Text = "Sonnot Elif Demir"
        d.Comments.Add(d.Paragraphs(1).Range, "Yorum Elif Demir").Author = "Elif Demir"
        kutu = d.Shapes.AddTextbox(1, 100, 400, 200, 50)
        kutu.TextFrame.TextRange.Text, kutu.AlternativeText, kutu.Name = "Kutu Elif Demir", "Elif Demir açıklaması", "Elif Demir kutusu"
        adres = d.Content
        adres.Find.Execute("Adres")
        d.Hyperlinks.Add(adres, "mailto:elif@ornek.com", ScreenTip="Elif Demir adresi")
        denetim = d.ContentControls.Add(1, d.Paragraphs(d.Paragraphs.Count).Range)
        denetim.Title = denetim.Tag = "Elif Demir"
        d.Bookmarks.Add("Elif_Demir", d.Paragraphs(1).Range)
        d.Variables.Add("kisi", "Elif Demir")
        d.TrackRevisions = True
        silinen = d.Content
        silinen.Find.Execute("Silinecek Elif Demir")
        silinen.Delete()
        d.Content.InsertAfter(" eklenen Elif Demir")
        yol = self.klasor / "g.docx"
        d.SaveAs2(str(yol), 16)
        d.Close(0)
        _, yeni = self.isimleri_gizle(yol)
        with zipfile.ZipFile(yeni) as paket:
            kalan = [(ad, m) for ad in paket.namelist() for m in maskeleme.re.findall(r".{40}Elif.{20}|elif@", paket.read(ad).decode("utf-8", "ignore"))]
        self.assertEqual(kalan, [])
        d = word.Documents.Open(str(yeni), ReadOnly=True)
        yerler = {"gövde": d.Paragraphs(1).Range.Text, "tablo": d.Tables(1).Cell(1, 2).Range.Text, "üst": d.Sections(1).Headers(1).Range.Text,
                  "alt": d.Sections(1).Footers(1).Range.Text, "dipnot": d.Footnotes(1).Range.Text, "sonnot": d.Endnotes(1).Range.Text,
                  "yorum": d.Comments(1).Range.Text, "kutu": d.Shapes(1).TextFrame.TextRange.Text, "silinen": d.Revisions(1).Range.Text}
        sayi = d.Revisions.Count
        d.Close(0)
        for yer, metin in yerler.items():
            self.assertIn("[İSİM_1]", metin, yer)
        self.assertGreaterEqual(sayi, 2)


if __name__ == "__main__":
    unittest.main()
