"""Tests of the label pool shared by many documents, and of the last check (son_kapi)."""
import random
import re
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import pymupdf

from sansurleme import maskeleme
from sansurleme.belge import belge_ac, belge_kapat, gizli_kaydet
from sansurleme.maskeleme import bilinenleri_ekle, bos_havuz, etiketle


class DizinEsdegerlikTesti(unittest.TestCase):
    def test_rastgele_bilinen_degerler(self):
        rng = random.Random(2301)
        values = [("KISI", "Elif Demir"), ("KISI", "Can Su"), ("KISI", "Demir"),
                  ("YER", "Gebze"), ("KURUM", "Pelitaşı"),
                  ("NUMARA", "0102"), ("NUMARA", "KV-0102"),
                  ("TC", "10000000146"), ("TELEFON", "0555 000 00 01"),
                  ("IBAN", "TR12 3456 7890 1234 5678 9012 34"),
                  ("EPOSTA", "ali@ornek.com")]
        pieces = ["Elif Demir", "ELIF  DEMIR", "Can Su'ya", "elifdemir",
                  "Demirin", "Gebzede", "Pelitaşınin", "0102nin", "KV-0102nin",
                  "10000000146", "10000000146x", "1000000014610000000146",
                  "+90 (555) 000 00 01", "5550000001", "05550000001",
                  "TR12 3456 7890 1234 5678 9012 34", "ali@ornek.com",
                  "ali@ornek.comx", "10000000146\n5550000001"]
        for _ in range(80):
            metin = " ".join(rng.choice(pieces) for _ in range(8))
            duz_metin = maskeleme.duz(metin)
            dizin = maskeleme.arama_dizini(duz_metin)
            for tur, deger in values:
                for son_eki in (True, False):
                    desen = maskeleme.acik_deseni(tur, deger)
                    if son_eki and tur not in maskeleme.SAYI_TURLERI:
                        desen += maskeleme.SON
                    yavas = [e.span() for e in re.finditer(desen, duz_metin)]
                    hizli = [e.span() for e in maskeleme.dizinde_bul(duz_metin, tur, deger, dizin, son_eki)]
                    self.assertEqual(hizli, yavas, (tur, deger, metin))


class YeniYazimTesti(unittest.TestCase):
    def test_telefonun_diger_yazimi(self):
        metin = "Tel 0555 000 00 01 ve 5550000001x"
        bas = metin.index("0555")
        bulunan = bilinenleri_ekle(metin, [(bas, bas + len("0555 000 00 01"), "TELEFON")], bos_havuz())
        self.assertEqual([metin[a:b] for a, b, _ in bulunan], ["0555 000 00 01", "5550000001"])
        havuz = bos_havuz()
        etiketle(metin, bulunan, havuz)
        self.assertIsNone(maskeleme.son_kapi("Tel 0555 000 00 01 ve 5550000001x", havuz,
                                          [("TELEFON", "0555 000 00 01")]))

    def test_kisa_numara_rakam_siniri(self):
        havuz = bos_havuz()
        etiketle("123", [(0, 3, "NUMARA")], havuz)
        self.assertEqual(bilinenleri_ekle("Tutar 12345 TL", [], havuz), [])
        self.assertIsNone(maskeleme.son_kapi("Tutar 12345 TL", havuz))


class KlasorluTest(unittest.TestCase):
    """Every test starts with an empty temporary folder."""

    def setUp(self):
        gecici = tempfile.TemporaryDirectory()
        self.addCleanup(gecici.cleanup)
        self.klasor = Path(gecici.name)


class HavuzTestleri(KlasorluTest):
    def test_yazim_numarasi_ortak_ilerler(self):
        havuz = bos_havuz()
        etiketle("Elif Demir", [(0, 10, "KISI")], havuz)
        self.assertEqual(etiketle("ELİF DEMİR", [(0, 10, "KISI")], havuz)[0], [(0, 10, "[İSİM_1_YAZIM_2]")])
        self.assertEqual(etiketle("elif demir", [(0, 10, "KISI")], havuz)[0], [(0, 10, "[İSİM_1_YAZIM_3]")])
        self.assertEqual(etiketle("ELİF DEMİR", [(0, 10, "KISI")], havuz)[0], [(0, 10, "[İSİM_1_YAZIM_2]")])

    def test_bilinen_degerler_belgede_aranir(self):
        havuz = bos_havuz()
        etiketle("Umut Er, Anka AŞ", [(0, 7, "KISI"), (9, 16, "KURUM")], havuz)
        etiketle("Umut Er, Umut", [(0, 7, "KISI"), (9, 13, "KISI")], havuz)
        self.assertEqual(bilinenleri_ekle("Umut Er, Anka AŞ, Umut, UMUT ER, Umut Eren", [], havuz),
                         [(0, 7, "KISI"), (9, 16, "KURUM"), (24, 31, "KISI")])

    def test_gecerli_tc_turunu_korur(self):
        iban = "TR33 0006 1005 1978 6457 8413 26"
        for metin, tur, deger in (("TC 10000000146", "TC", "10000000146"), ("T.C. KİMLİK NO: 10000000146", "TC", "10000000146"),
                                  (f"IBAN No: {iban}.", "IBAN", iban), ("Ali 10000000146", "TC", "Ali 10000000146"),
                                  ("No 7 10000000146", "TC", "No 7 10000000146"), ("TC 10000000147", "NUMARA", "TC 10000000147")):
            with patch.object(maskeleme, "modelle_bul", return_value=[(0, len(metin), "NUMARA")]):
                bas, son, bulunan_tur = maskeleme.belge_tara(metin, [])[0]
            self.assertEqual((bulunan_tur, metin[bas:son]), (tur, deger))
        metin = "TC 10000000146 ve 10000000146"
        with patch.object(maskeleme, "modelle_bul", return_value=[(0, 14, "NUMARA")]):
            bulunan = maskeleme.belge_tara(metin, [])
        self.assertEqual(maskeleme.maskele(metin, bulunan)[0], "TC [TC_1] ve [TC_1]")
        self.assertEqual(maskeleme.turleri_say(metin, bulunan), {"TC": 1})

    def test_ayni_numara_farkli_yazilis(self):
        metin = "0555 000 00 03, 05550000003, +90 555 000 00 03, (0555) 000-00-03, 0555 000 00 04; 100 000 001 46 ve 10000000146"
        bulunan = maskeleme.belge_tara(metin, [])
        gizli, sozluk = maskeleme.maskele(metin, bulunan)
        self.assertEqual(gizli, "[TELEFON_1], [TELEFON_1_YAZIM_2], [TELEFON_1_YAZIM_3], [TELEFON_1_YAZIM_4], [TELEFON_2]; [TC_1] ve [TC_1_YAZIM_2]")
        self.assertEqual(maskeleme.geri_koy(gizli, sozluk), metin)
        self.assertEqual(maskeleme.turleri_say(metin, bulunan), {"TELEFON": 2, "TC": 1})
        havuz = bos_havuz()  # a label saved by the earlier version has the old key
        maskeleme.havuza_ekle(havuz, "[TELEFON_7]", "TELEFON", "0555 000 00 03", "0555 000 00 03")
        self.assertEqual(maskeleme.maskele("05550000003", [(0, 11, "TELEFON")], havuz)[0], "[TELEFON_7_YAZIM_2]")

    def maskele_isimleri(self, *isimler):
        metin, bulunan = ", ".join(isimler), []
        for isim in isimler:
            yer = bulunan[-1][1] + 2 if bulunan else 0
            bulunan.append((yer, yer + len(isim), "KISI"))
        gizli, sozluk = maskeleme.maskele(metin, bulunan)
        self.assertEqual(maskeleme.geri_koy(gizli, sozluk), metin)
        return gizli

    def test_unvanli_ad(self):
        self.assertEqual(self.maskele_isimleri("Burak Öztürk", "Burak Bey", "Av. Burak Öztürk", "Sayın Burak Bey"),
                         "[İSİM_1], [İSİM_1_YAZIM_2], [İSİM_1_YAZIM_3], [İSİM_1_YAZIM_4]")
        self.assertEqual(self.maskele_isimleri("Av. Umut Yalçın", "Umut Yalçın", "Yalçın"), "[İSİM_1_YAZIM_2], [İSİM_1], [İSİM_1_SOYAD]")
        self.assertEqual(self.maskele_isimleri("Ayşe Ak", "Ayşe Kurt", "Ayşe Hanım"), "[İSİM_1], [İSİM_2], [İSİM_3]")

    def test_unvanli_ad_kapida(self):
        havuz = bos_havuz()
        etiketle("Av. Umut Yalçın, Ece Hanım", [(0, 15, "KISI"), (17, 26, "KISI")], havuz)
        self.assertEqual(maskeleme.son_kapi("umut yalçın geldi", havuz), "[İSİM_1]")
        self.assertIsNone(maskeleme.son_kapi("Ece Hanım geldi", havuz))  # not a full name
        self.assertEqual(bilinenleri_ekle("Umut Yalçın, Ece Hanım", [], havuz), [(0, 11, "KISI")])

    def test_bolunen_eposta(self):
        for metin, sonuc in (("Yaz: ali.kaya@ornek\n.com hemen", "Yaz: [EPOSTA_1] hemen"), ("ali@\nornek.com, ali@ornek.com", "[EPOSTA_1_YAZIM_2], [EPOSTA_1]"),
                             ("ali@ornek.com\nece@ornek.com", "[EPOSTA_1]\n[EPOSTA_2]")):
            # the real models find the words one by one
            modelin = [(e.start(), e.end(), "EPOSTA") for e in re.finditer(r"ali|ece|kaya|ornek|com", metin)]
            with patch.object(maskeleme, "modelle_bul", return_value=modelin):
                gizli, sozluk = maskeleme.maskele(metin, maskeleme.belge_tara(metin, []))
            self.assertEqual(gizli, sonuc)
            self.assertEqual(maskeleme.geri_koy(gizli, sozluk), metin)
        havuz = bos_havuz()
        etiketle("ali@\nornek.com", [(0, 14, "EPOSTA")], havuz)
        self.assertEqual(maskeleme.son_kapi("ali@ornek.com", havuz), "[EPOSTA_1]")

    def test_pdfte_bolunen_eposta(self):
        belge = pymupdf.open()
        for y, satir in ((80, "Adres: ali.kaya@ornek"), (100, ".com hemen yazin"), (120, "Son satir")):
            belge.new_page() if y == 80 else None
            belge[0].insert_text((50, y), satir)
        belge.save(self.klasor / "a.pdf")
        acik = belge_ac(self.klasor / "a.pdf")
        bas = acik["metin"].index("ali")
        bulunan = maskeleme.satirlara_bol(acik["metin"], [(bas, acik["metin"].index(" hemen"), "EPOSTA")])
        self.assertEqual(len(bulunan), 1)
        pdf, _ = gizli_kaydet(acik, bulunan, 1, self.klasor, self.klasor)
        sonuc = belge_ac(pdf)
        self.assertEqual(sonuc["metin"].split(), "Adres: [EPOSTA_1] hemen yazin Son satir".split())
        belge_kapat(sonuc)
        self.assertNotIn("ali.kaya@ornek.com", sonuc["metin"])


if __name__ == "__main__":
    unittest.main()
