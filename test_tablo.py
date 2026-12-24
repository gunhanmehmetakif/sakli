"""Tests of Excel, CSV and Word documents in the app. Start: python -m unittest test_tablo
Whether the real Word program can open our file is tested only with WORD_DENE=1."""
import base64
import io
import os
import unittest
import zipfile
from unittest.mock import patch

import docx
from openpyxl import Workbook, load_workbook

import belge
import maskeleme
import tablo_tarama
import taslak
from test_uygulama import SohbetTesti, UygulamaTesti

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


class TabloTestleri(SohbetTesti):
    def setUp(self):
        super().setUp()
        yama = patch.object(tablo_tarama, "modelle_bul", side_effect=sahte_model)
        self.model = yama.start()
        self.addCleanup(yama.stop)

    def yukle(self, icerik, ad="a.xlsx"):
        taslak_id = self.al(self.api.dosya_yukle(ad, base64.b64encode(icerik).decode()))["taslak_id"]
        return self.al(self.api.belge_tara(taslak_id))

    def test_csv_telefonun_diger_yazimi(self):
        t = self.yukle("Tel;Not\r\n0555 000 00 01;5550000001x\r\n".encode("cp1254"), "a.csv")
        self.assertEqual(len(t["bulgular"]), 1)
        self.assertEqual(t["bulgular"][0]["adet"], 2)
        no = self.al(self.api.belge_onayla(t["taslak_id"], "Satış"))["no"]
        self.assertIn("[TELEFON_1_YAZIM_2]x", taslak.sansurlu_dosya(no)[0].read_bytes().decode("utf-8-sig"))

    def test_excel_akisi(self):
        t = self.yukle(excel_yap(SATIRLAR))
        self.assertEqual((t["gorunum"], t["tablolar"][0]["ad"], t["tablolar"][0]["satir_sayisi"]), ("tablo", "Personel", 4))
        self.assertEqual([(b["gercek"], b["tur"], b["adet"]) for b in t["bulgular"]],
                         [("Elif Demir", "KISI", 2), ("10000000146", "TC", 1), ("Ali Kaya", "KISI", 1), ("Ece Su", "KISI", 1), ("10000000147", "TC", 1)])
        self.assertEqual([tuple(b["ilk_yer"].values()) for b in t["bulgular"]], [(1, 2, 1), (1, 2, 2), (1, 2, 5), (1, 3, 1), (1, 3, 2)])
        satirlar = self.al(self.api.taslak_satirlar(t["taslak_id"], 1, 2, 2))
        not_hucresi = satirlar[0]["hucreler"][4]
        self.assertEqual(set(not_hucresi), {"parcalar", "kalin", "italik", "hizala", "zemin", "yazi_rengi"})
        self.assertEqual([p.get("etiket") or p["metin"] for p in not_hucresi["parcalar"]], ["[İSİM_2]", " aradı"])
        self.assertEqual((satirlar[1]["no"], satirlar[1]["hucreler"][2]["parcalar"]), (3, [{"metin": "Depo"}]))
        self.assertIsNone(self.al(self.api.taslak_satirlar(t["taslak_id"], 1, 4, 1))[0]["hucreler"][4])
        ali = t["bulgular"][2]["id"]
        self.al(self.api.bulgu_degistir(t["taslak_id"], ali, False))
        no = self.al(self.api.belge_onayla(t["taslak_id"], "Satış"))["no"]
        s = load_workbook(taslak.sansurlu_dosya(no)[0]).active
        self.assertEqual([h.value for h in s[2]], ["[İSİM_1]", "[TC_1]", "Satış", 5, "Ali Kaya aradı"])
        b = self.al(self.api.belge_getir(no))
        self.assertEqual((b["gorunum"], b["tablolar"][0]["satir_sayisi"]), ("tablo", 4))
        hucre = self.al(self.api.belge_satirlar(no, 1, 2, 1))[0]["hucreler"][0]
        self.assertEqual((hucre["parcalar"][0]["etiket"], hucre["parcalar"][0]["gercek"]), ("[İSİM_1]", "Elif Demir"))
        self.assertIn("Tablo", self.hata(self.api.belge_satirlar(no, 9, 1, 1)))
        self.hata(self.api.taslak_word(t["taslak_id"]))
        self.al(self.gonder("Kaç kişi var?", [no]))
        self.bekle()
        self.assertIn("Sayfa: Personel\nSatır 1: Ad Soyad; TC", self.giden[0])
        self.assertIn("Satır 3: Ad Soyad: [İSİM_3]; TC: [TC_2]; Birim: Depo", self.giden[0])

    def test_csv_akisi(self):
        t = self.yukle("Ad Soyad;Tel\r\nElif Demir;0555 000 00 01\r\n".encode("cp1254"), "a.csv")
        no = self.al(self.api.belge_onayla(t["taslak_id"], "Satış"))["no"]
        self.assertEqual(taslak.sansurlu_dosya(no)[0].read_bytes().decode("utf-8-sig"), "Ad Soyad;Tel\r\n[İSİM_1];[TELEFON_1]\r\n")

    def test_ayni_hucre_bir_kez_okunur(self):
        self.yukle(excel_yap([["Birim", "Tutar", "Not"]] + [["Satış", i, f"Can Su {i % 3}"] for i in range(300)]))
        yazi = self.model.call_args[0][1]
        self.assertEqual((yazi.count("Satış"), yazi.count("Can Su")), (1, 3))

    def test_uzun_numara_sutunu(self):
        def numarayi_bul(modeller, metin, ilerleme=None):
            return [(e.start(), e.end(), "NUMARA") for e in maskeleme.re.finditer(r"8000\d{5}", metin)]
        satirlar = [["Birim", "Ref", "Kod"]] + [["Satış", 800000000 + i, 900000000 + i] for i in range(50)]
        self.model.side_effect = numarayi_bul
        t = self.yukle(excel_yap(satirlar))
        self.assertEqual(len(t["bulgular"]), 50)
        self.assertTrue("“Ref”" in t["uyarilar"][0] and "gizlendi" in t["uyarilar"][0])
        self.assertTrue("“Kod”" in t["uyarilar"][1] and "açık" in t["uyarilar"][1])

    def test_tarama_ilerlemesi(self):
        def okuyan(modeller, metin, ilerleme=None):
            ilerleme(1, 2)
            return []
        self.model.side_effect = okuyan
        t = self.yukle(excel_yap(SATIRLAR))
        self.assertEqual(self.olaylar, [("tarama_ilerleme", {"taslak_id": t["taslak_id"], "yapilan": 1, "toplam": 2})])

    def test_buyuk_tabloda_kisa_cevap(self):
        with patch.object(taslak, "BUYUK_TASLAK", 2):
            t = self.yukle(excel_yap(SATIRLAR))
            elif_ = t["bulgular"][0]["id"]
            r = self.al(self.api.bulgu_degistir(t["taslak_id"], elif_, False))
            self.assertEqual((set(r), r["degisen"]["id"], r["degisen"]["gizli"]), ({"taslak_id", "degisen", "risk"}, elif_, False))
            self.assertLess(r["risk"]["puan"], t["risk"]["puan"])
            hucre = self.al(self.api.taslak_satirlar(t["taslak_id"], 1, 2, 1))[0]["hucreler"][0]
            self.assertFalse(hucre["parcalar"][0]["gizli"])
            self.onayla("Elif Demir")  # the numbers may have changed now: the whole draft comes
            r = self.al(self.api.bulgu_degistir(t["taslak_id"], elif_, False))
            self.assertIn("parcalar", r)
            r = self.al(self.api.bulgu_degistir(t["taslak_id"], elif_, False))
            self.assertIn("daha önce gizlendi", r["degisen"]["uyari"])

    def test_buyuk_tablo_uyarilari(self):
        with patch.object(tablo_tarama, "EN_COK_HARF", 300), patch.object(tablo_tarama, "EN_COK_GIDEN", 1000):
            t = self.yukle(excel_yap([["Birim", "Tutar", "Not"]] + [["Satış", i, f"Açıklama yazısı {i}"] for i in range(100)]))
            self.assertIn("modelleri okumadı", t["uyarilar"][0])
            self.assertIn("101 satırın yaklaşık ilk", t["uyarilar"][1])
            belge_ = self.al(self.api.belge_onayla(t["taslak_id"], "Satış"))
            self.assertIn("101 satırın ilk", belge_["uyarilar"][0])
            self.al(self.gonder("Özetle", [belge_["no"]]))
            self.bekle()
        self.assertIn("(Tabloda 101 dolu satır var, yalnız ilk", self.giden[0])
        self.assertNotIn("Açıklama yazısı 99", self.giden[0])

    def test_hata_metinleri(self):
        for ad, beklenen in (("a.doc", "Bu eski biçimi Word'de açıp yeni biçimde kaydedin."), ("a.xls", "Bu eski biçimi Excel'de açıp yeni biçimde kaydedin.")):
            self.assertEqual(self.hata(self.api.dosya_yukle(ad, "YQ==")), beklenen)
        for icerik, beklenen in ((b"\xd0\xcf\x11\xe0" + "EncryptedPackage".encode("utf-16-le"), "şifreli"), (b"bozuk", "Bozuk")):
            taslak_id = self.al(self.api.dosya_yukle("a.xlsx", base64.b64encode(icerik).decode()))["taslak_id"]
            self.assertIn(beklenen, self.hata(self.api.belge_tara(taslak_id)))

    def test_konsol_gidis_donus(self):
        (self.klasor / "a.xlsx").write_bytes(excel_yap(SATIRLAR))
        acik = belge.belge_ac(self.klasor / "a.xlsx")
        bulunan, _ = belge.belgeyi_tara(acik, [])
        yol = belge.gizli_kaydet(acik, bulunan, 3, self.klasor, self.klasor)[0]
        gizli = belge.belge_ac(yol)["metin"]
        self.assertEqual(gizli.count("["), 6)
        self.assertNotEqual(gizli, acik["metin"])

    def test_cok_kisili_tablo_hizi(self):
        """Every label costs a little; the time may not grow with the square of the rows."""
        harf = "abcdefghijklmnoprstuvyz"
        isimler = [["Ad" + harf[i % 23] + " Soy" + harf[i // 23 % 23] + harf[i // 529], 20000000000 + i, 5] for i in range(4000)]
        t = self.yukle(excel_yap([["Ad Soyad", "TC", "Birim"]] + isimler))
        self.assertEqual(len(t["bulgular"]), 8000)


class WordTestleri(UygulamaTesti):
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

    def test_word_akisi(self):
        taslak_id = taslak.yoldan_ekle(self.word_yap())["taslak_id"]
        t = self.al(self.api.belge_tara(taslak_id))
        self.assertEqual(t["gorunum"], "word")
        self.assertIn("1 resim", t["uyarilar"][0])

        def oku(cevap):
            return docx.Document(io.BytesIO(base64.b64decode(self.al(cevap)["dosya"])))
        self.assertEqual(oku(self.api.taslak_word(taslak_id)).paragraphs[0].text, "Sayın [İSİM_1]")
        elif_ = next(b["id"] for b in t["bulgular"] if b["gercek"] == "Elif Demir")
        self.al(self.api.bulgu_degistir(taslak_id, elif_, False))
        self.assertEqual(oku(self.api.taslak_word(taslak_id)).paragraphs[0].text, "Sayın Elif Demir")
        self.al(self.api.bulgu_degistir(taslak_id, elif_, True))
        no = self.al(self.api.belge_onayla(taslak_id, "Satış"))["no"]
        self.assertEqual(oku(self.api.belge_word(no)).tables[0].cell(0, 0).text, "[İSİM_2]")
        self.assertEqual(self.al(self.api.belge_getir(no))["gorunum"], "word")
        with zipfile.ZipFile(taslak.sansurlu_dosya(no)[0]) as paket:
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
        taslak_id = taslak.yoldan_ekle(yol)["taslak_id"]
        self.al(self.api.belge_tara(taslak_id))
        yeni = taslak.sansurlu_dosya(self.al(self.api.belge_onayla(taslak_id, "Satış"))["no"])[0]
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
