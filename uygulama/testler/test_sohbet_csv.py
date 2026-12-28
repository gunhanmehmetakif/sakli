import csv
import os
import tempfile
import unittest

from uygulama.sohbet_csv import csv_satirlari, hucre, sohbet_csv

MESAJLAR = [
    {"kim": "ben", "zaman": "2026-12-26 14:05", "metin": "Süre ne zaman doluyor?"},
    {"kim": "yz", "zaman": "", "metin": "İki hafta;\n\"son gün\" 9 Ocak.", "kaynaklar": ["Dava dilekçesi, satır 4"]},
    {"kim": "yz", "metin": "  "},
    {"kim": "ben", "metin": "=1+1"}]


class SohbetCsvTesti(unittest.TestCase):
    def test_satirlar(self):
        satirlar = csv_satirlari(MESAJLAR)
        self.assertEqual(len(satirlar), 4)  # the header and three messages: the empty one is left out
        self.assertEqual(satirlar[1], [1, "2026-12-26 14:05", "Avukat", "Süre ne zaman doluyor?", ""])
        self.assertEqual(satirlar[2][2:], ["Mim", "İki hafta;\n\"son gün\" 9 Ocak.", "Dava dilekçesi, satır 4"])
        self.assertEqual(satirlar[3][0], 3)

    def test_formul(self):
        for metin in ("=1+1", "+90", "-5", "@A1"):
            self.assertEqual(hucre(metin), "'" + metin)
        self.assertEqual(hucre("a=b"), "a=b")
        self.assertEqual(hucre(None), "")

    def test_dosya_geri_okunur(self):
        with tempfile.TemporaryDirectory() as yer:
            sonuc = sohbet_csv(MESAJLAR, lambda ad, uzanti: os.path.join(yer, "çıktı"))
            self.assertEqual(sonuc, {"tamam": True, "ad": "çıktı.csv"})
            yol = os.path.join(yer, "çıktı.csv")
            with open(yol, "rb") as dosya:
                self.assertTrue(dosya.read().startswith(b"\xef\xbb\xbf"))
            with open(yol, encoding="utf-8-sig", newline="") as dosya:
                okunan = list(csv.reader(dosya, delimiter=";"))
            self.assertEqual(okunan, [[str(h) for h in satir] for satir in csv_satirlari(MESAJLAR)])

    def test_yazilmayanlar(self):
        self.assertEqual(sohbet_csv([], self.fail), {"tamam": False, "hata": "bos"})
        self.assertEqual(sohbet_csv(MESAJLAR, lambda *_: None), {"tamam": False, "vazgecildi": True})
        with tempfile.TemporaryDirectory() as yer:
            yol = os.path.join(yer, "yok", "a.csv")
            self.assertEqual(sohbet_csv(MESAJLAR, lambda *_: yol), {"tamam": False, "hata": "yazilamadi"})


if __name__ == "__main__":
    unittest.main()
