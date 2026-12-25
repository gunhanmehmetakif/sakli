"""Tahta resimleri: kopyada EXIF yok, izin kalkınca silinir. Uydurma resimler, sahte claude.

    python -m unittest uygulama.testler.test_resim
"""
import base64
import io
import json
import unittest
from pathlib import Path

from PIL import Image

from uygulama import resim
from uygulama.testler import sahte_claude as sahte
from uygulama.testler.test_sohbet import Taban


class ResimTesti(Taban):
    def yap(self, ad="foto.jpg", boyut=(3000, 1000)):
        exif = Image.Exif()
        exif[0x010F] = "UydurmaKamera"
        yol = self.kok / ad
        Image.new("RGB", boyut, "red").save(yol, exif=exif)
        return str(yol)

    def al(self):
        sonuc = resim.resim_al(self.yap(), "d1")
        self.assertTrue(sonuc["tamam"], sonuc)
        return sonuc["id"]

    def test_al_oku_izin_sil(self):
        kimlik = self.al()
        veri = resim.resim_oku(kimlik)["veri"]
        self.assertTrue(veri.startswith("data:image/jpeg;base64,"))
        ekrandaki = Image.open(io.BytesIO(base64.b64decode(veri.split(",")[1])))
        self.assertEqual(max(ekrandaki.size), 1600)
        kopya = Path(resim.kopya_yolu("d1", kimlik))
        self.assertFalse(kopya.exists())
        self.assertEqual(resim.resim_izni("d2", kimlik, True), {"tamam": False, "hata": "bulunamadi"})
        self.assertEqual(resim.resim_izni("d1", kimlik, True), {"tamam": True})
        with Image.open(kopya) as acilan:
            self.assertEqual((acilan.format, max(acilan.size), dict(acilan.getexif())), ("PNG", 1600, {}))
        self.assertNotIn(b"UydurmaKamera", kopya.read_bytes())
        self.assertEqual(resim.izinliler("d1"), [kimlik])
        self.assertEqual(resim.resim_izni("d1", kimlik, False), {"tamam": True})
        self.assertFalse(kopya.exists())
        self.assertEqual(resim.resim_sil(kimlik), {"tamam": True})
        self.assertEqual(resim.resim_oku(kimlik), {"tamam": False, "hata": "bulunamadi"})

    def test_kotu_dosyalar(self):
        bozuk = self.kok / "bozuk.png"
        bozuk.write_bytes(b"resim degil")
        yarim = self.kok / "yarim.jpg"
        yarim.write_bytes(Path(self.yap()).read_bytes()[:400])
        for yol, hata in ((bozuk, "bozuk"), (yarim, "bozuk"), (self.kok / "yok.png", "bulunamadi"),
                          (self.yap("a.bmp"), "tur"), (self.yap("buyuk.png", (9000, 9000)), "bozuk")):
            self.assertEqual(resim.resim_al(str(yol), "d1")["hata"], hata, str(yol))

    def test_resim_iste_ve_iznin_kalkmasi(self):
        kimlik = self.al()
        tahta = {"resimler": [{"id": kimlik, "aciklama": "kapı", "izin": False}]}
        istek = json.dumps({"is": "resim_iste", "resim": kimlik})
        self.senaryo(sahte.cevap("⟦" + istek + "⟧"), sahte.cevap("Gördüm."), sahte.cevap("Peki."))
        self.sohbet.gonder(self.istek(tahta=tahta, izinler={"web": "oto", "belge": "oto"}))
        kart = self.bekle()[-1]["istekler"][0]
        self.assertEqual(kart["durum"], "bekliyor")
        self.assertEqual(self.sohbet.istek_sonucu("d1", "s1", kart["id"], "onay"), {"tamam": True})
        self.assertEqual(self.bekle()[-1]["devam"], kart["id"])
        devam = self.cagrilar()[-1]
        self.assertIn(f"resimler/{kimlik}.png", devam["istem"])
        self.assertIn("--resume", devam["argv"])
        self.assertIn("görme izni var", (Path(devam["cwd"]) / "tahta.txt").read_text(encoding="utf-8"))
        resim.resim_izni("d1", kimlik, False)
        self.sohbet.gonder(self.istek(tahta=tahta))
        self.bekle()
        self.assertIn("--session-id", self.cagrilar()[-1]["argv"])

    def test_dosya_silinince(self):
        kimlik = self.al()
        resim.dosya_sil("d1")
        self.assertIsNone(resim.bilgi_oku(kimlik))


if __name__ == "__main__":
    unittest.main()
