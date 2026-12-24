"""Tests of excel_dosyasi.py. Start: python -m unittest sansurleme.testler.test_excel
All data is invented and every file is in a temporary folder. The test with the real Excel program runs only with EXCEL_DENE=1."""
import html
import io
import os
import re
import tempfile
import time
import unittest
import zipfile
from datetime import date
from pathlib import Path

from openpyxl import Workbook, load_workbook
from openpyxl.chart import BarChart, Reference
from openpyxl.comments import Comment
from openpyxl.drawing.image import Image
from openpyxl.formatting.rule import CellIsRule
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.workbook.defined_name import DefinedName
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.worksheet.table import Table
from PIL import Image as Resim

from sansurleme.excel_dosyasi import csv_oku, csv_yaz, excel_oku, excel_yaz, sayi_goster, satirlari_getir, tablolari_listele

GIZLILER = {"Elif Taşkın": "[İSİM_1]", "Ali Kaya": "[İSİM_2]", "Taşkın": "[İSİM_1_SOYAD]", "10000000146": "[TC_1]",
            "0555 000 00 01": "[TELEFON_1]", "15.03.1985": "[DOĞUM_TARİHİ_1]", "elif@ornek.com": "[EPOSTA_1]"}


def bul(metin, gizliler=GIZLILER):
    """A small copy of the real search: every place of every value, the longest value first."""
    desen = "|".join(re.escape(g) for g in sorted(gizliler, key=len, reverse=True))
    return [(e.start(), e.end(), gizliler[e.group()]) for e in re.finditer(rf"(?<!\w)(?:{desen})(?!\w)", metin)]


def kalanlar(yol, aranan):
    """Search every file in the zip, also the names of the files."""
    bulunan = []
    with zipfile.ZipFile(yol) as paket:
        for isim in paket.namelist():
            ham = paket.read(isim)
            yazi = isim + html.unescape(ham.decode("utf-8", "ignore")) + ham.decode("utf-16-le", "ignore")
            bulunan += [(isim, a) for a in aranan if a in yazi]
    return bulunan


def ortak_listeye_tasi(yol):
    """openpyxl writes the text into the cells; Excel keeps every different text once, in xl/sharedStrings.xml. Do it like Excel."""
    with zipfile.ZipFile(yol) as paket:
        dosyalar = {i: paket.read(i).decode("utf-8") if i.endswith((".xml", ".rels")) else paket.read(i) for i in paket.namelist()}
    yazilar = []

    def tasi(e):
        if e.group(1) not in yazilar:
            yazilar.append(e.group(1))
        return f't="s"><v>{yazilar.index(e.group(1))}</v>'
    for isim in dosyalar:
        if isim.startswith("xl/worksheets/sheet"):
            dosyalar[isim] = re.sub(r't="inlineStr"><is>(.*?)</is>', tasi, dosyalar[isim])
    ns = "http://schemas.openxmlformats.org/"
    dosyalar["xl/sharedStrings.xml"] = f'<sst xmlns="{ns}spreadsheetml/2006/main">' + "".join(f"<si>{y}</si>" for y in yazilar) + "</sst>"
    dosyalar["[Content_Types].xml"] = dosyalar["[Content_Types].xml"].replace("</Types>", '<Override PartName="/xl/sharedStrings.xml" '
        'ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/></Types>')
    dosyalar["xl/_rels/workbook.xml.rels"] = dosyalar["xl/_rels/workbook.xml.rels"].replace("</Relationships>",
        f'<Relationship Id="rId99" Type="{ns}officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/></Relationships>')
    with zipfile.ZipFile(yol, "w") as paket:
        for isim, icerik in dosyalar.items():
            paket.writestr(isim, icerik)


def zengin_dosya(yol):
    """One file with everything: chart, picture, merged cells, formulas, notes, hidden sheet, lists, links."""
    kitap = Workbook()
    s = kitap.active
    s.title = "Müşteriler"
    s.append(["Müşteri Listesi"])
    s.merge_cells("A1:F1")
    s.append(["Ad Soyad", "TC", "Telefon", "Doğum Tarihi", "Tutar", "Özet"])
    s.append(["Elif Taşkın", 10000000146, 5550000001, date(1985, 3, 15), 1500.5, '=A3&" - "&B3'])
    s.append(["Ali Kaya", "123", "yok", date(1990, 1, 2), 2500, '=IF(A4="Ali Kaya",1,0)'])
    s.append(["Elif Taşkın", "456", "yok", date(1991, 1, 2), "=E3+E4", "=LEFT(A3,3)"])
    for hucre in s[2]:
        hucre.font, hucre.fill = Font(bold=True, color="FFFFFF"), PatternFill("solid", fgColor="1F4E78")
    s["C3"].number_format = "0### ### ## ##"
    s["D3"].number_format = "dd.mm.yyyy"
    s["E3"].number_format, s["E3"].alignment = "#,##0.00", Alignment(horizontal="center")
    s.column_dimensions["A"].width, s.row_dimensions[3].height = 30, 30
    s.conditional_formatting.add("E3:E5", CellIsRule(operator="greaterThan", formula=["2000"], fill=PatternFill("solid", bgColor="FF0000")))
    s["A3"].comment = Comment("Elif Taşkın: elif@ornek.com adresine yaz", "Elif Taşkın")
    s["A3"].hyperlink = "mailto:elif@ornek.com"
    s.oddHeader.left.text = "Elif Taşkın raporu"
    liste = DataValidation(type="list", formula1='"Elif Taşkın,Ali Kaya"', promptTitle="Seç", prompt="Ali Kaya gibi")
    liste.add("G3:G5")
    s.add_data_validation(liste)
    grafik = BarChart()
    grafik.title = "Elif Taşkın satışları"
    grafik.add_data(Reference(s, min_col=5, min_row=2, max_row=5), titles_from_data=True)
    grafik.set_categories(Reference(s, min_col=1, min_row=3, max_row=5))
    s.add_chart(grafik, "H2")
    resim = io.BytesIO()
    Resim.new("RGB", (20, 20), "red").save(resim, "PNG")
    s.add_image(Image(resim), "H20")
    kisi = kitap.create_sheet("Elif Taşkın")
    kisi.append(["Ad", "Durum", "Not"])
    kisi.append(["Ali Kaya", "açık", "5"])
    kisi.add_table(Table(displayName="Elif_Taşkın_Tablosu", ref="A1:C2"))
    gizli = kitap.create_sheet("Arşiv")
    gizli.append(["Ali Kaya", "='Elif Taşkın'!B2"])
    gizli.sheet_state = "hidden"
    kitap.defined_names["Elif_Taşkın"] = DefinedName("Elif_Taşkın", attr_text="'Elif Taşkın'!$A$1")
    kitap.properties.creator = kitap.properties.lastModifiedBy = "Elif Taşkın"
    kitap.save(yol)
    ortak_listeye_tasi(yol)


class ExcelTesti(unittest.TestCase):
    def setUp(self):
        gecici = tempfile.TemporaryDirectory()
        self.addCleanup(gecici.cleanup)
        self.klasor = Path(gecici.name)
        self.yol, self.yeni = self.klasor / "a.xlsx", self.klasor / "b.xlsx"

    def sansurle(self, gizliler=GIZLILER):
        belge, metin, yerler = excel_oku(self.yol)
        return metin, excel_yaz(belge, yerler, bul(metin, gizliler), self.yeni, "belge_7")

    def kitap_yaz(self, satirlar):
        kitap = Workbook()
        for satir in satirlar:
            kitap.active.append(satir)
        kitap.save(self.yol)
        ortak_listeye_tasi(self.yol)

    def xml_degistir(self, parca, eski, yeni):
        """Make a file that openpyxl cannot write."""
        with zipfile.ZipFile(self.yol) as paket:
            dosyalar = {i: paket.read(i) for i in paket.namelist()}
        self.assertIn(eski.encode(), dosyalar[parca])
        dosyalar[parca] = dosyalar[parca].replace(eski.encode(), yeni.encode())
        with zipfile.ZipFile(self.yol, "w") as paket:
            for isim, icerik in dosyalar.items():
                paket.writestr(isim, icerik)

    def test_metin(self):
        zengin_dosya(self.yol)
        belge, metin, yerler = excel_oku(self.yol)
        self.assertIn("Satır 3: Ad Soyad: Elif Taşkın; TC: 10000000146; Telefon: 0555 000 00 01; Doğum Tarihi: 15.03.1985; "
                      "Tutar: 1.500,50", metin)
        self.assertIn("Sayfa: Arşiv (gizli sayfa)", metin)
        self.assertIn("Not: Elif Taşkın: elif@ornek.com adresine yaz", metin)
        for bas, uzunluk, no, satir, sutun in yerler:
            self.assertEqual(metin[bas:bas + uzunluk], belge["tablolar"][no - 1]["hucreler"][satir, sutun]["yazi"])

    def test_hicbir_parcada_kalmaz(self):
        zengin_dosya(self.yol)
        _, uyarilar = self.sansurle()
        aranan = [*GIZLILER, "5550000001", "31121", "Elif_Taşkın", "Elif"]
        self.assertEqual(kalanlar(self.yeni, aranan), [])
        self.assertEqual(uyarilar, ["Dosyada 1 resim var. Resimlerin içindeki yazılar denetlenmedi."])
        self.assertEqual(load_workbook(self.yeni).properties.subject, "belge_7")
        kitap = load_workbook(self.yeni)
        self.assertEqual(kitap.sheetnames, ["Müşteriler", "İSİM_1", "Arşiv"])
        s = kitap["Müşteriler"]
        self.assertEqual([h.value for h in s[3]][:6], ["[İSİM_1]", "[TC_1]", "[TELEFON_1]", "[DOĞUM_TARİHİ_1]", 1500.5, '=A3&" - "&B3'])
        self.assertEqual(s["E5"].value, "=E3+E4")
        self.assertEqual(s["C3"].number_format, "0### ### ## ##")
        self.assertEqual(kitap["Arşiv"]["B1"].value, "='İSİM_1'!B2")
        self.assertEqual((len(s._charts), len(s._images), len(s.merged_cells.ranges)), (1, 1, 1))

    def test_degismeyen_parcalar_ayni(self):
        zengin_dosya(self.yol)
        self.sansurle()
        with zipfile.ZipFile(self.yol) as eski, zipfile.ZipFile(self.yeni) as yeni:
            for isim in ("xl/styles.xml", "xl/theme/theme1.xml", "xl/media/image1.png", "xl/drawings/drawing1.xml"):
                self.assertEqual(eski.read(isim), yeni.read(isim), isim)

    def test_iki_kez_yazilir(self):
        zengin_dosya(self.yol)
        belge, metin, yerler = excel_oku(self.yol)
        ilk, ikinci = self.klasor / "1.xlsx", self.klasor / "2.xlsx"
        excel_yaz(belge, yerler, bul(metin), ilk)
        excel_yaz(belge, yerler, bul(metin), ikinci)
        self.assertEqual(ilk.read_bytes(), ikinci.read_bytes())

    def test_yalniz_secilen_hucre(self):
        """Two cells share one text; the user hides only the first."""
        self.kitap_yaz([["Ad", "No", "Yer"], ["Ali Kaya", 1, "x"], ["Ali Kaya", 2, "y"]])
        belge, metin, yerler = excel_oku(self.yol)
        excel_yaz(belge, yerler, bul(metin)[:1], self.yeni)
        s = load_workbook(self.yeni).active
        self.assertEqual((s["A2"].value, s["A3"].value), ("[İSİM_2]", "Ali Kaya"))

    def test_zengin_metin(self):
        self.kitap_yaz([["Sayın Ali Kaya geldi"]])
        self.xml_degistir("xl/sharedStrings.xml", "<t>Say&#305;n Ali Kaya geldi</t>",
                          "<r><t>Sayın Ali </t></r><r><rPr><b/></rPr><t>Ka</t></r><r><t>ya geldi</t></r>")
        self.sansurle()
        self.assertEqual(kalanlar(self.yeni, ["Kaya", ">Ka<"]), [])
        self.assertEqual(load_workbook(self.yeni).active["A1"].value, "Sayın [İSİM_2] geldi")
        with zipfile.ZipFile(self.yeni) as paket:
            self.assertIn(b"<b/>", paket.read("xl/worksheets/sheet1.xml"))

    def test_eski_formul_sonucu(self):
        """LEFT(A2;3) still keeps "Ali"; the total does not use a hidden cell and stays."""
        self.kitap_yaz([["Ad", "Tutar", "Kısa"], ["Ali Kaya", 5, "=LEFT(A2,3)"], ["x", "=SUM(B2:B2)", "=C2"]])
        for f, v in (("LEFT(A2,3)", "Ali"), ("C2", "Ali"), ("SUM(B2:B2)", "5")):
            self.xml_degistir("xl/worksheets/sheet1.xml", f"<f>{f}</f><v></v>", f"<f>{f}</f><v>{v}</v>")
        self.sansurle()
        self.assertEqual(kalanlar(self.yeni, ["Ali"]), [])
        s = load_workbook(self.yeni, data_only=True).active
        self.assertEqual((s["B3"].value, s["C2"].value, s["C3"].value), (5, None, None))
        self.assertEqual(load_workbook(self.yeni).active["C2"].value, "=LEFT(A2,3)")

    def test_paylasilan_formul(self):
        """The first cell of a formula group is hidden; the others must still have their formula."""
        self.kitap_yaz([["Ali Kaya", "=1"], ["x", "=1"], ["y", "=1"]])
        parca = "xl/worksheets/sheet1.xml"
        self.xml_degistir(parca, '<c r="B1"><f>1</f><v></v>', '<c r="B1" t="str"><f t="shared" ref="B1:B3" si="0">A1&amp;""</f><v>Ali Kaya</v>')
        for no in (2, 3):
            self.xml_degistir(parca, f'<c r="B{no}"><f>1</f><v></v>', f'<c r="B{no}" t="str"><f t="shared" si="0"/><v>x</v>')
        self.sansurle()
        self.assertEqual([h.value for h in load_workbook(self.yeni).active["B"]], ["[İSİM_2]", '=A2&""', '=A3&""'])

    def test_tablo_basligi(self):
        """Column names of a table must be equal to the header cells."""
        kitap = Workbook()
        kitap.active.append(["Gün", "Ali Kaya", "Elif Taşkın"])
        kitap.active.append(["Pazartesi", "08-16", "16-24"])
        kitap.active.add_table(Table(displayName="Vardiya", ref="A1:C2"))
        kitap.save(self.yol)
        self.sansurle()
        s = load_workbook(self.yeni).active
        self.assertEqual(s.tables["Vardiya"].column_names, [h.value for h in s[1]])
        self.assertEqual(s["B1"].value, "[İSİM_2]")

    def test_uzun_liste_uyarisi(self):
        kitap = Workbook()
        kitap.active["A1"] = "Ali Kaya"
        kitap.active.add_data_validation(DataValidation(type="list", formula1='"' + ",".join(["Ali Kaya"] * 28) + '"', sqref="B1"))
        kitap.save(self.yol)
        uzun = "[" + "İSİM" * 3 + "_1]"
        self.assertIn("açılır liste", self.sansurle({"Ali Kaya": uzun})[1][0])
        self.assertFalse(load_workbook(self.yeni).active.data_validations.dataValidation)

    def test_sayi_bicimleri(self):
        from datetime import datetime
        bas = datetime(1899, 12, 30)
        for ham, bicim, beklenen in (
                ("10000000146", "General", "10000000146"), ("1.0000000146E10", "0", "10000000146"), ("0.5", "General", "0,5"),
                ("5550000001", r"\(0###\)\ ###\ ##\ ##", "(0555) 000 00 01"),
                ("5550000001", r"[<=9999999]###\ ##\ ##;\(0###\)\ ###\ ##\ ##", "(0555) 000 00 01"),
                ("1234567.891", "#,##0.00", "1.234.567,89"), ("-1234.5", '#,##0.00 "TL"', "-1.234,50 TL"),
                ("0.256", "0.0%", "25,6%"), ("7", "00000", "00007"), ("31121", "dd.mm.yyyy", "15.03.1985"),
                ("31121", "[$-41F]d mmmm yyyy;@", "15 Mart 1985"), ("31121", "yyyy-mm-dd", "1985-03-15"),
                ("31121.5", "dd/mm/yyyy hh:mm", "15.03.1985 12:00"), ("bozuk", "0", "bozuk")):
            self.assertEqual(sayi_goster(ham, bicim, bas), beklenen, bicim)

    def test_hatalar(self):
        ole = b"\xd0\xcf\x11\xe0" + b"\0" * 600
        for ham, beklenen in ((b"", "boş"), (b"abc", "Bozuk"), (ole, "eski biçimi"), (ole + "EncryptedPackage".encode("utf-16-le"), "şifreli")):
            self.yol.write_bytes(ham)
            with self.assertRaisesRegex(ValueError, beklenen):
                excel_oku(self.yol)
        self.kitap_yaz([])
        with self.assertRaisesRegex(ValueError, "boş"):
            excel_oku(self.yol)
        self.kitap_yaz([["Ali Kaya"]])
        ham = self.yol.read_bytes()
        self.yol.write_bytes(ham[:len(ham) // 2])
        with self.assertRaisesRegex(ValueError, "Bozuk"):
            excel_oku(self.yol)

    def test_zip_bombasi(self):
        with zipfile.ZipFile(self.yol, "w", zipfile.ZIP_DEFLATED) as paket, paket.open("xl/a.xml", "w") as f:
            for _ in range(201):
                f.write(bytes(1024 * 1024))
        with self.assertRaisesRegex(ValueError, "çok büyüyor"):
            excel_oku(self.yol)

    def test_dis_varlik(self):
        """An XML file must not read another file of this computer."""
        (self.klasor / "sir.txt").write_text("COKGIZLI", encoding="utf-8")
        self.kitap_yaz([["Ali Kaya"]])
        self.xml_degistir("xl/sharedStrings.xml", "<sst", f'<!DOCTYPE a [<!ENTITY x SYSTEM "{(self.klasor / "sir.txt").as_uri()}">]><sst')
        with self.assertRaisesRegex(ValueError, "XML"):
            excel_oku(self.yol)

    def test_gorunum(self):
        zengin_dosya(self.yol)
        belge, metin, _ = excel_oku(self.yol)
        tablo = tablolari_listele(belge)[0]
        self.assertEqual((tablo["ad"], tablo["satir_sayisi"], tablo["birlesik"]), ("Müşteriler", 5, ["A1:F1"]))
        self.assertEqual(tablo["sutunlar"][0], {"harf": "A", "genislik": 215})
        satirlar = satirlari_getir(belge, 1, 2, 500)
        self.assertEqual([s["no"] for s in satirlar], [2, 3, 4, 5])
        baslik, tutar = satirlar[0]["hucreler"][0], satirlar[1]["hucreler"][4]
        self.assertEqual((baslik["kalin"], baslik["zemin"], baslik["yazi_rengi"]), (True, "#1f4e78", "#ffffff"))
        self.assertEqual((tutar["hizala"], tutar["deger"], satirlar[1]["yukseklik"]), ("center", "1.500,50", 40))
        self.assertEqual(metin[tutar["bas"]:tutar["son"]], "1.500,50")

    def test_csv_bicimi_korunur(self):
        for kodlama in ("utf-8", "utf-8-sig", "cp1254", "utf-16"):
            for a in ";,\t":
                ham = f'Ad{a}Not{a}TC\r\n"Ali Kaya"{a}"a ""b"" {a} Ali Kaya"{a}10000000146\n\r\nElif Taşkın{a}{a}"x\r\ny"'
                self.yol.write_bytes(ham.encode(kodlama))
                belge, metin, yerler = csv_oku(self.yol)
                self.assertIn("TC: 10000000146", metin)
                self.assertEqual(csv_yaz(belge, yerler, bul(metin), self.yeni), [])
                beklenen = ham.replace("Ali Kaya", "[İSİM_2]").replace("10000000146", "[TC_1]").replace("Elif Taşkın", "[İSİM_1]")
                self.assertEqual(self.yeni.read_bytes(), beklenen.encode(kodlama))
                self.assertEqual(satirlari_getir(belge, 1, 2, 1)[0]["hucreler"][0]["deger"], "Ali Kaya")

    def test_csv_hatalari(self):
        for ham in (b"", b" \n", b"PK\x03\x04abc", b"a\0b"):
            self.yol.write_bytes(ham)
            with self.assertRaises(ValueError):
                csv_oku(self.yol)

    def test_bes_bin_satir(self):
        """Every person is different, so this is the slowest case."""
        satirlar = [["Ad Soyad", "TC", "Telefon", "Doğum Tarihi", "Tutar", "Bakiye"]]
        gizliler = {}
        for i in range(5000):
            isim, tc = f"Kişi{i} Soyad{i}", 20000000000 + i
            gizliler[isim], gizliler[str(tc)] = f"[İSİM_{i}]", f"[TC_{i}]"
            satirlar.append([isim, tc, f"0555 {i:03}", date(1980, 1, 1), i, f"=F{i + 1}+E{i + 2}" if i else "=E2"])
        self.kitap_yaz(satirlar)
        bas = time.perf_counter()
        belge, metin, yerler = excel_oku(self.yol)
        okuma = time.perf_counter() - bas
        yalin = sum(uzunluk for _, uzunluk, *_ in yerler)
        degisimler = [(yer, yer + n, gizliler[metin[yer:yer + n]]) for yer, n, *_ in yerler if metin[yer:yer + n] in gizliler]
        bas = time.perf_counter()
        excel_yaz(belge, yerler, degisimler, self.yeni)
        print(f"\n5000 satır: okuma {okuma:.1f} sn, yazma {time.perf_counter() - bas:.1f} sn, metin {len(metin)} harf (yalnız hücreler {yalin})")
        with zipfile.ZipFile(self.yeni) as paket:
            for isim in paket.namelist():
                self.assertNotRegex(paket.read(isim).decode("utf-8", "ignore"), r"Kişi\d|>2000000\d{4}<")

    @unittest.skipUnless(os.environ.get("EXCEL_DENE"), "needs the real Excel program")
    def test_gercek_excel(self):
        """Excel makes the file (pivot table, chart, table), we hide the names, Excel opens it again."""
        import win32com.client
        excel = win32com.client.DispatchEx("Excel.Application")  # always a new Excel, never the one the user has open
        self.addCleanup(excel.Quit)
        self.addCleanup(lambda: [k.Close(False) for k in list(excel.Workbooks)])
        excel.DisplayAlerts = False
        zengin_dosya(self.yol)
        kitap = excel.Workbooks.Open(str(self.yol))
        s = kitap.Worksheets("Müşteriler")
        s.Columns("C:D").AutoFit()
        self.assertEqual([s.Range(a).Text for a in ("C3", "D3")], ["0555 000 00 01", "15.03.1985"])
        ozet = kitap.PivotCaches().Create(1, "Müşteriler!R2C1:R5C6").CreatePivotTable("'Arşiv'!R5C1", "Ozet")
        for alan, yer in (("Ad Soyad", 1), ("TC", 1), ("Doğum Tarihi", 1)):
            ozet.PivotFields(alan).Orientation = yer
        ozet.AddDataField(ozet.PivotFields("Tutar"))
        kitap.Save()
        kitap.Close()
        self.sansurle()
        self.assertEqual(kalanlar(self.yeni, [*GIZLILER, "5550000001", "31121", "1985-03-15", "Elif"]), [])
        kitap = excel.Workbooks.Open(str(self.yeni))
        s = kitap.Worksheets("Müşteriler")
        self.assertEqual((kitap.FullName, s.Range("A3").Text, s.Range("F5").Text), (str(self.yeni), "[İSİM_1]", "[İS"))
        self.assertEqual((s.ChartObjects().Count, s.Shapes.Count >= 3, s.Range("E3:E5").FormatConditions.Count), (1, True, 1))
        self.assertEqual(kitap.Worksheets("Arşiv").PivotTables().Count, 1)
        kitap.Close(False)


if __name__ == "__main__":
    unittest.main()
