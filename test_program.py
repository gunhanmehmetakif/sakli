"""Tests. Start: python -m unittest test_program"""
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import docx
import pymupdf

import kayit
import main
import maskeleme
from belge import belge_ac, belge_no_bul, geri_cevir, gizli_kaydet
from kurallar import iban_gecerli_mi, kelimeleri_oku, kuralla_bul, tc_gecerli_mi
from maskeleme import belge_tara, cakismalari_coz, ekli_etiketler, elle_ekle, geri_koy, maskele, satirlara_bol, tekrarlari_bul, turleri_say
from turkce_ek import ek_duzelt
from risk import GONDERILEBILIR, GONDERME, KONTROL_ET, risk_hesapla
from yapay_model import kelimeleri_birlestir, modelleri_yukle, parcala


def bul(metin):
    return [(t, metin[b:s]) for b, s, t in cakismalari_coz(kuralla_bul(metin))]


class KuralTestleri(unittest.TestCase):
    def test_tc(self):
        self.assertTrue(tc_gecerli_mi("10000000146"))
        self.assertTrue(tc_gecerli_mi("100 000 001 46"))
        for yanlis in ("10000000147", "00000000000", "123", "", "abc"):
            self.assertFalse(tc_gecerli_mi(yanlis))

    def test_iban(self):
        self.assertTrue(iban_gecerli_mi("TR33 0006 1005 1978 6457 8413 26"))  # published example
        self.assertFalse(iban_gecerli_mi("TR34 0006 1005 1978 6457 8413 26"))

    def test_telefon_bicimleri(self):
        for no in ("0555 000 00 01", "0(555) 000 00 01", "0555-000-00-01", "0555.000.00.01", "+90 555 000 00 01",
                   "+90 (555) 000 00 01", "05550000001", "555 000 00 01", "(0326) 000 00 01", "0326 000 00 01"):
            self.assertEqual(bul(f"Tel: {no}, arayın"), [("TELEFON", no)])

    def test_ozel_olmayan_sayilar(self):
        for metin in ("Fatura 20270001234", "Tutar 45 TL 200", "Tarih 12.03.2027", "Sipariş 5550000001", "31 Aralık 2026"):
            self.assertEqual(bul(metin), [])

    def test_plaka_ve_dogum(self):
        self.assertEqual(bul("Araç 31 ABC 123 geldi"), [("PLAKA", "31 ABC 123")])
        self.assertEqual(bul("Doğum tarihi: 04.05.1998, işe giriş 01.02.2020"), [("DOGUM", "04.05.1998")])
        self.assertEqual(bul("4 Mayıs 1998 doğumlu"), [("DOGUM", "4 Mayıs 1998")])

    def test_satir_sonunda_bolunen_numara(self):
        for metin, tur, deger in (("Tel 0555 000 00\n01 aransın", "TELEFON", "0555 000 00\n01"), ("Kimlik 1000000\n0146 olan", "TC", "1000000\n0146"),
                                  ("TR33 0006 1005 1978\n6457 8413 26", "IBAN", "TR33 0006 1005 1978\n6457 8413 26")):
            bulunan = belge_tara(metin, [])
            self.assertEqual([(t, metin[b:s]) for b, s, t in bulunan], [(tur, deger)])
            self.assertEqual(geri_koy(*maskele(metin, bulunan)), metin)
        for metin in ("Kod\t0555 000 00\n01\tAnkara", "0555 000 00\n01", "Kimlik 1000000\n0147", "Tel 0555\n\n000 00 01", "Adet 05\n55 000 00 01"):
            self.assertEqual(belge_tara(metin, []), [])

    def test_tarihin_yarisi_kapanmaz(self):
        for metin, parcalar, beklenen in (("Kayıt 12.09.2023", ["12"], []), ("Doğum Tarihi: 12.09.2003", ["12"], ["12.09.2003"]),
                                          ("DOĞUM\n2003-09-12", ["2003", "09", "12"], ["2003-09-12"]), ("Kayıt 2023-09-12", ["2023"], []),
                                          ("Ad\tDoğum tarihi\nEce\t12.09.2003", ["09"], ["12.09.2003"]), ("12.09.2003 doğumlu", ["2003"], ["12.09.2003"]),
                                          ("Kayıt: Elif 12.09.2023", ["Elif 12"], ["Elif"]), ("Kadıköy, 12.09.2003", ["12"], ["12.09.2003"])):
            modelin = [(metin.index(p), metin.index(p) + len(p), "DOGUM") for p in parcalar]
            with patch.object(maskeleme, "modelle_bul", return_value=modelin):
                self.assertEqual([metin[b:s] for b, s, _ in belge_tara(metin, [])], beklenen)
        self.assertEqual(bul("Doğum: 1998-05-04, kayıt 2020-01-02"), [("DOGUM", "1998-05-04")])

    def test_sicil_ve_dosya_numaralari(self):
        for metin, tur, deger in (("Baro sicil no: 12345)", "NUMARA", "12345"), ("Personel Sicil No\tAB-0123", "NUMARA", "AB-0123"),
                                  ("işyeri sicil no: 9 9999 99 99 0000001 099 99-99 / 000. Son", "NUMARA", "9 9999 99 99 0000001 099 99-99 / 000"),
                                  ("süreci 2025/123456 sayılı dosyada", "DOSYANO", "2025/123456"), ("Sözleşme No: AB-2020/015", "DOSYANO", "AB-2020/015")):
            self.assertEqual(bul(metin), [(tur, deger)])
        for metin in ("4857 sayılı Kanun", "Sicil no yazılmadı", "Belge no: 3"):
            self.assertEqual(bul(metin), [])

    def test_satir_sonunda_bolunen_isim(self):
        for metin, beklenen in (("Amiri Ali\nKaya ile", ["Ali\nKaya"]), ("Ali\nVeli", ["Ali", "Veli"]), ("Gelen Ali Kaya\nElif Demir", ["Ali Kaya", "Elif Demir"])):
            isim = beklenen[0].split()[0]
            with patch.object(maskeleme, "modelle_bul", return_value=[(metin.index(isim), len(metin) - 4 * metin.endswith(" ile"), "KISI")]):
                self.assertEqual([metin[b:s] for b, s, _ in belge_tara(metin, [])], beklenen)

    def test_ayni_deger_ayni_tur(self):
        metin = "Sicil no: AB-0123 geldi. Araç 41\nAB-0123 gitti"
        with patch.object(maskeleme, "modelle_bul", return_value=[(31, 36, "PLAKA"), (36, 40, "PLAKA")]):
            self.assertEqual({t for b, s, t in belge_tara(metin, []) if metin[b:s] == "AB-0123"}, {"NUMARA"})

    def test_departman_adi_kurum_degildir(self):
        metin = "İnsan Kaynakları Müdürü, İnsan Kaynakları A.Ş."
        with patch.object(maskeleme, "modelle_bul", return_value=[(0, 5, "KURUM"), (25, len(metin), "KURUM")]):
            self.assertEqual([b[0] for b in belge_tara(metin, [])], [25])

    def test_barkod_ve_dogrulama_kodu(self):
        for metin, kod in (("Barkod No: YOKX7K2M9QP4", "YOKX7K2M9QP4"), ("BELGE DOĞRULAMA KODU\n1234-5678-AB", "1234-5678-AB"),
                           ("Barkod Numarası\t869000001234 ile", "869000001234"), ("doğrulama kodu: ab12cd34.", "ab12cd34")):
            self.assertEqual(bul(metin), [("NUMARA", kod)])
        for metin in ("Barkod numarası ile kontrol edilebilir.", "Doğrulama 12.03.2027 tarihinde", "barkod okuyucu 2 adet"):
            self.assertEqual(bul(metin), [])

    def test_hassas_kelime(self):
        self.assertEqual(bul("DİYABET teşhisi"), [])  # health data stays open: the person is already hidden
        with tempfile.TemporaryDirectory() as klasor:
            liste = Path(klasor) / "kelimeler.csv"
            liste.write_text("kelime;tur\nAnka Projesi;DIGER\n", encoding="utf-8")
            self.assertEqual(kelimeleri_oku(liste), [("DIGER", "anka projesi")])


class MaskelemeTestleri(unittest.TestCase):
    metin = "Elif Demir aradı. ELİF DEMİR'in no 0555 000 00 01."

    def test_ayni_kisi_ayni_etiket_ve_geri_koyma(self):
        bulunan = elle_ekle(self.metin, kuralla_bul(self.metin), "elif demir")
        gizli, sozluk = maskele(self.metin, bulunan)
        self.assertEqual(gizli, "[İSİM_1] aradı. [İSİM_1_YAZIM_2]'in no [TELEFON_1].")
        self.assertEqual(geri_koy("[İSİM_1] için [TELEFON_1]", sozluk), "Elif Demir için 0555 000 00 01")
        self.assertEqual(turleri_say(self.metin, bulunan), {"KISI": 1, "TELEFON": 1})

    def test_on_ve_uzeri_etiket(self):
        sozluk = {"[İSİM_1]": "Ali", "[İSİM_10]": "Veli"}
        self.assertEqual(geri_koy("[İSİM_10] ve [İSİM_1]", sozluk), "Veli ve Ali")

    def test_cakisma_acik_harf_birakmaz(self):
        self.assertEqual(cakismalari_coz([(5, 9, "YER"), (0, 7, "ADRES"), (12, 14, "KISI")]),
                         [(0, 9, "ADRES"), (12, 14, "KISI")])

    def test_sirket_kisaltmasi_bolunmez(self):
        self.assertEqual(kelimeleri_birlestir("Ak Ltd. Şti.", {i: "KURUM" for i in range(12)}), [(0, 11, "KURUM")])

    def test_bir_kez_bulunan_her_yerde_gizlenir(self):
        metin = "Deniz geldi. Bunu Deniz istedi, deniz kenarında."
        self.assertEqual(tekrarlari_bul(metin, [(0, 5, "KISI")]), [(0, 5, "KISI"), (18, 23, "KISI")])

    def test_bos_metin(self):
        self.assertEqual(maskele("", []), ("", {}))

    def test_uzun_metin_atlanmaz(self):
        metin = "kelime " * 300 + "SON"
        self.assertEqual("".join(p for _, p in parcala(metin)), metin)
        self.assertTrue(all(metin[b:b + len(p)] == p and len(p) <= 1200 for b, p in parcala(metin)))

    def test_parca_satir_sonunda_biter(self):
        metin = "Bir satır yazı\n" * 200
        self.assertTrue(all(p.endswith("\n") for _, p in parcala(metin)))

    def isimleri_maskele(self, metin, *isimler):
        bulunan = [(metin.index(i), metin.index(i) + len(i), "KISI") for i in isimler]
        return maskele(metin, sorted(bulunan))

    def test_kisa_ad_ve_ekli_ad_ayni_kisi(self):
        gizli, sozluk = self.isimleri_maskele("Umut Kaya geldi. UMUT KAYA imzaladı. Kayanın evi", "Umut Kaya", "UMUT KAYA", "Kayanın")
        self.assertEqual(gizli, "[İSİM_1] geldi. [İSİM_1_YAZIM_2] imzaladı. [İSİM_1_SOYAD]nın evi")
        self.assertEqual(sozluk, {"[İSİM_1]": "Umut Kaya", "[İSİM_1_YAZIM_2]": "UMUT KAYA", "[İSİM_1_SOYAD]": "Kaya"})

    def test_iki_kisi_karismaz(self):
        metin = "Umut Kaya, Ece Kaya; Kaya"
        self.assertEqual(maskele(metin, [(0, 9, "KISI"), (11, 19, "KISI"), (21, 25, "KISI")])[0], "[İSİM_1], [İSİM_2]; [İSİM_3]")
        gizli, _ = self.isimleri_maskele("Ali Ak ve Aliye Ak: Aliye", "Ali Ak", "Aliye Ak")
        self.assertEqual(gizli, "[İSİM_1] ve [İSİM_2]: Aliye")

    def test_kisa_yazim_aynen_geri_gelir(self):
        metin = "Mehmet Akif Yılmaz, Mehmet Akif, Yılmaz, Mehmet, M. Yılmaz, MEHMET AKİF YILMAZ, Yılmaz"
        yer, bulunan = 0, []
        for isim in metin.split(", "):
            bulunan.append((yer, yer + len(isim), "KISI"))
            yer += len(isim) + 2
        gizli, sozluk = maskele(metin, bulunan)
        self.assertEqual(gizli, "[İSİM_1], [İSİM_1_AD], [İSİM_1_SOYAD], [İSİM_1_YAZIM_2], [İSİM_1_YAZIM_3], [İSİM_1_YAZIM_4], [İSİM_1_SOYAD]")
        self.assertEqual(geri_koy(gizli, sozluk), metin)
        self.assertEqual(turleri_say(metin, bulunan), {"KISI": 1})

    def test_iki_mehmet_tahmin_edilmez(self):
        gizli, sozluk = self.isimleri_maskele("Can Ak ve Can Su geldi. Yalnız CAN kaldı", "Can Ak", "Can Su", "CAN")
        self.assertEqual(gizli, "[İSİM_1] ve [İSİM_2] geldi. Yalnız [İSİM_3] kaldı")

    def test_belgede_olmayan_bicim(self):
        sozluk = {"[İSİM_1]": "Mehmet Akif Yılmaz"}
        self.assertEqual(geri_koy("Sayın [İSİM_1_SOYAD], isim_1_ad ve [İSİM_9]", sozluk), "Sayın Yılmaz, Mehmet Akif ve [İSİM_9]")

    def test_ek_duzeltme(self):
        for isim, ek, dogru in (("Ayşe", "in", "nin"), ("Mehmet", "nın", "in"), ("Umut", "ye", "a"), ("Ali", "den", "den"),
                                ("Ahmet", "de", "te"), ("Songül", "la", "le"), ("AYŞE", "İN", "NİN"), ("Can", "xyz", "xyz")):
            self.assertEqual(ek_duzelt(isim, ek), dogru)

    def test_belgedeki_ek_degismez(self):
        gizli, sozluk = self.isimleri_maskele("Shakespeare'in eseri", "Shakespeare")
        self.assertEqual(geri_koy(gizli, sozluk, ekli_etiketler(gizli)), "Shakespeare'in eseri")

    def test_iki_satirli_adres(self):
        metin = "Gül Sk. No:5\n  Bursa"
        bolunen = satirlara_bol(metin, [(0, len(metin), "ADRES")])
        self.assertEqual(maskele(metin, bolunen)[0], "[ADRES_1]\n  [ADRES_2]")
        self.assertEqual(geri_koy(*maskele(metin, bolunen)), metin)

    def test_bozulan_ve_silinen_etiket(self):
        sozluk = {"[İSİM_1]": "Ali", "[TC_1]": "111"}
        self.assertEqual(geri_koy("isim_1'in ve [ISIM_1], İSİM_2 olmayan", sozluk), "Ali'nin ve Ali, İSİM_2 olmayan")

    def test_ek_gizlenmez(self):
        self.assertEqual(kelimeleri_birlestir("Elif'in", {i: "KISI" for i in range(7)}), [(0, 4, "KISI")])


class RiskTestleri(unittest.TestCase):
    def test_sinirlar(self):
        self.assertEqual(risk_hesapla({})[:2], (0, GONDERILEBILIR))
        self.assertEqual(risk_hesapla({"KISI": 4, "KURUM": 3})[:2], (29, GONDERILEBILIR))
        self.assertEqual(risk_hesapla({"IBAN": 1})[:2], (30, KONTROL_ET))
        self.assertEqual(risk_hesapla({"TC": 1, "IBAN": 1, "ADRES": 1, "TELEFON": 1, "YER": 4})[:2], (99, KONTROL_ET))
        self.assertEqual(risk_hesapla({"TC": 1, "IBAN": 2})[:2], (100, GONDERME))
        self.assertEqual(risk_hesapla({"DIGER": 1})[:2], (5, GONDERILEBILIR))


class KayitTestleri(unittest.TestCase):
    def setUp(self):
        self.klasor = tempfile.TemporaryDirectory()
        self.yol = Path(self.klasor.name) / "veri" / "kayitlar.csv"

    def tearDown(self):
        self.klasor.cleanup()

    def test_yazip_geri_okuma_ve_rapor(self):
        kayit.kayit_ekle("Satış", 10, GONDERILEBILIR, {"KISI": 2}, self.yol)
        kayit.kayit_ekle("İnsan Kaynakları", 40, GONDERME, {"IBAN": 1}, self.yol)
        no = kayit.kayit_ekle("İnsan Kaynakları", 45, KONTROL_ET, {"TC": 1, "KISI": 1}, self.yol)
        kayitlar, bozuk = kayit.kayitlari_oku(self.yol)
        self.assertEqual((no, len(kayitlar), bozuk), (3, 3, 0))
        self.assertEqual(kayit.departman_raporu(kayitlar), [
            {"departman": "İnsan Kaynakları", "belge": 2, "gizlenen": 3, "turler": {"IBAN": 1, "TC": 1, "KISI": 1}},
            {"departman": "Satış", "belge": 1, "gizlenen": 2, "turler": {"KISI": 2}}])
        self.assertEqual(kayit.departman_raporu([]), [])
        kayit.rapor_kaydet(kayit.departman_raporu(kayitlar), self.yol.with_name("rapor.csv"))
        self.assertIn("Satış;1;2;0;0", self.yol.with_name("rapor.csv").read_text(encoding="utf-8-sig"))

    def test_bozuk_satir_programi_durdurmaz(self):
        kayit.kayit_ekle("Satış", 10, GONDERILEBILIR, {"KISI": 2}, self.yol)
        with open(self.yol, "a", encoding="utf-8") as f:
            f.write("abc;x;Satış\n5;2026-01-01;Satış;KONTROL ET;-3;0;0;0;0;0;0;0;0;0;0;0\n")
        kayitlar, bozuk = kayit.kayitlari_oku(self.yol)
        self.assertEqual((len(kayitlar), bozuk), (1, 2))

    def test_belge_hatalari(self):
        bos = Path(self.klasor.name) / "bos.txt"
        bos.write_text("  \n", encoding="utf-8")
        bozuk_pdf = Path(self.klasor.name) / "bozuk.pdf"
        bozuk_pdf.write_bytes(b"pdf degil")
        for yol in ("yok.txt", "", str(bos), str(bozuk_pdf), __file__):
            with self.assertRaises(ValueError):
                belge_ac(yol)
        eski = Path(self.klasor.name) / "eski.txt"
        eski.write_bytes("Şükrü Çiğdem".encode("cp1254"))
        self.assertEqual(belge_ac(f'"{eski}"')["metin"], "Şükrü Çiğdem")


    def test_ozel_bosluk_ve_tire(self):
        yol = Path(self.klasor.name) / "ozel.txt"
        yol.write_text("Tel 0(555)\u00a0000\u202f00\u201007", encoding="utf-8")
        self.assertEqual(bul(belge_ac(yol)["metin"]), [("TELEFON", "0(555) 000 00-07")])


class DosyaTestleri(unittest.TestCase):
    """Mask a file, edit it like the user does, put the values back."""
    metin = "Davacı Şule Işık, TC 10000000146"
    tireli = "e-devlet kaydı"

    def setUp(self):
        self.gecici = tempfile.TemporaryDirectory()
        self.klasor = Path(self.gecici.name)

    def tearDown(self):
        self.gecici.cleanup()

    def gizle(self, yol, no):
        acik = belge_ac(yol)
        bulunan = elle_ekle(acik["metin"], kuralla_bul(acik["metin"]), "Şule Işık")
        return gizli_kaydet(acik, bulunan, no, self.klasor, self.klasor)

    def test_word(self):
        belge = docx.Document()
        p = belge.add_paragraph("Davacı ")
        p.add_run("Şu").bold = True  # Word splits names like this
        p.add_run("le Işık, TC 10000000146")
        belge.add_table(1, 1).cell(0, 0).text = "Şule Işık"
        belge.sections[0].header.paragraphs[0].text = "ŞULE IŞIK dosyası"
        belge.core_properties.author = "Şule Işık"
        belge.save(self.klasor / "a.docx")
        gizli_yol = self.gizle(self.klasor / "a.docx", 4)[0]
        gizli = docx.Document(gizli_yol)
        self.assertEqual(gizli.paragraphs[0].text, "Davacı [İSİM_1], TC [TC_1]")
        self.assertTrue(gizli.paragraphs[0].runs[1].bold)
        self.assertEqual((gizli.tables[0].cell(0, 0).text, gizli.core_properties.author), ("[İSİM_1]", ""))
        self.assertEqual(gizli.core_properties.subject, "belge_4")
        self.assertEqual(gizli.sections[0].header.paragraphs[0].text, "[İSİM_1_YAZIM_2] dosyası")
        gizli.paragraphs[0].runs[-1].text = " davadan vazgeçti."  # the user deletes the TC number and writes something new
        gizli.save(gizli_yol)
        yeni, _ = geri_cevir(gizli_yol, belge_no_bul(gizli_yol)[0], self.klasor, self.klasor)
        self.assertEqual(docx.Document(yeni).paragraphs[0].text, "Davacı Şule Işık davadan vazgeçti.")

    def test_belge_numarasi(self):
        gizli = self.gizle_ornek(4)
        self.assertEqual(belge_no_bul(gizli), [4])
        yeni_ad = self.klasor / "düzenlenmiş.docx"
        yeni_ad.write_bytes(gizli.read_bytes())
        self.assertEqual(belge_no_bul(yeni_ad), [4])  # the user renamed the file
        yanlis_ad = self.klasor / "belge_9_gizli.docx"
        yanlis_ad.write_bytes(gizli.read_bytes())
        self.assertEqual(belge_no_bul(yanlis_ad), [4, 9])  # the menu asks the user

    def gizle_ornek(self, no):
        belge = docx.Document()
        belge.add_paragraph(self.metin)
        belge.save(self.klasor / "ornek.docx")
        return self.gizle(self.klasor / "ornek.docx", no)[0]

    def test_pdf(self):
        belge = pymupdf.open()
        belge.new_page().insert_text((50, 80), self.metin, fontname="tr", fontfile="C:/Windows/Fonts/arial.ttf")
        belge[0].insert_text((50, 100), self.tireli, fontname="tr", fontfile="C:/Windows/Fonts/arial.ttf")
        belge.set_metadata({"author": "Şule Işık"})
        belge.save(self.klasor / "a.pdf")
        pdf, word = self.gizle(self.klasor / "a.pdf", 7)
        self.assertEqual(belge_ac(pdf)["metin"].replace(" ,", ",").split(), "Davacı [İSİM_1], TC [TC_1] e-devlet kaydı".split())
        self.assertEqual(pymupdf.open(pdf).metadata["author"], "")
        for dosya in (pdf, word):
            yeni, adet = geri_cevir(dosya, 7, self.klasor, self.klasor)
            self.assertEqual(adet, 2)
            self.assertIn("Şule Işık", belge_ac(yeni)["metin"])
            self.assertIn("10000000146", belge_ac(yeni)["metin"])


class MenuTestleri(unittest.TestCase):
    def test_hatali_giris_tekrar_sorar(self):
        with patch("builtins.input", side_effect=["abc", "-5", "", "2.5", "99", "3"]), patch("builtins.print"):
            self.assertEqual(main.sayi_al("? ", 1, 4), 3)


class ModelTestleri(unittest.TestCase):
    """Uses the real local models (a few seconds)."""

    @classmethod
    def setUpClass(cls):
        cls.modeller = modelleri_yukle()
        if len(cls.modeller) < 2:
            raise unittest.SkipTest("models are missing")

    def test_kira_sozlesmesi(self):
        metin = belge_ac(Path(__file__).parent / "ornek_belgeler" / "03_kira_sozlesmesi.txt")["metin"]
        bulunan = belge_tara(metin, self.modeller)
        gizli, sozluk = maskele(metin, bulunan)
        self.assertIn("T.C. KİMLİK NO: [TC_1]", gizli)
        self.assertEqual(risk_hesapla(turleri_say(metin, bulunan))[:2], (95, KONTROL_ET))
        for deger in ("ÇELİK", "Çelik", "ŞAHİN", "Şahin", "11111111110", "Antakya"):
            self.assertNotIn(deger, gizli)


if __name__ == "__main__":
    unittest.main()
