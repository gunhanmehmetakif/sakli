"""python -m unittest uygulama.testler.test_pencere_yeri"""
import os
import tempfile
import unittest

from uygulama import pencere_yeri

ALAN = (0, 0, 1536, 816)


class YerTesti(unittest.TestCase):
    def setUp(self):
        self.klasor = tempfile.TemporaryDirectory()
        self.addCleanup(self.klasor.cleanup)
        eski = os.environ.get("SAKLI_VERI")
        os.environ["SAKLI_VERI"] = self.klasor.name
        self.addCleanup(lambda: os.environ.pop("SAKLI_VERI") if eski is None else os.environ.update(SAKLI_VERI=eski))

    def yaz(self, metin):
        with open(os.path.join(self.klasor.name, "pencere.json"), "w", encoding="utf-8") as f:
            f.write(metin)

    def test_ekranda_olan_yer_degismez(self):
        self.assertEqual(pencere_yeri.sigdir((100, 50, 1000, 640), ALAN), (100, 50, 1000, 640))

    def test_disari_tasan_iceri_alinir(self):
        self.assertEqual(pencere_yeri.sigdir((900, 400, 1000, 640), ALAN), (536, 176, 1000, 640))
        self.assertEqual(pencere_yeri.sigdir((-300, -80, 1000, 640), ALAN), (0, 0, 1000, 640))

    def test_ekrandan_buyuk_kuculur(self):
        self.assertEqual(pencere_yeri.sigdir((40, 40, 3000, 2000), ALAN), ALAN)

    def test_soldaki_ikinci_ekran(self):
        self.assertEqual(pencere_yeri.sigdir((-1800, 10, 1000, 640), (-1920, 0, 1920, 1040)), (-1800, 10, 1000, 640))

    def test_ortala(self):
        self.assertEqual(pencere_yeri.ortala(1000, 640, ALAN), (268, 88, 1000, 640))

    def test_kayit_okunur_bozuksa_yok_sayilir(self):
        self.assertIsNone(pencere_yeri.oku())
        self.yaz('{"sol": 5, "ust": 6, "en": 1000, "boy": 700, "buyuk": true}')
        self.assertEqual(pencere_yeri.oku(), ((5, 6, 1000, 700), True))
        for bozuk in ("", "{", "[]", '{"sol": 5}', '{"sol": 5, "ust": 6, "en": 10, "boy": 700, "buyuk": true}'):
            self.yaz(bozuk)
            self.assertIsNone(pencere_yeri.oku(), bozuk)


if __name__ == "__main__":
    unittest.main()
