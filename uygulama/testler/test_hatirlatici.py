import base64
import os
import subprocess
import sys
import tempfile
import unittest
from datetime import datetime, timedelta
from pathlib import Path
from unittest import mock
from xml.etree import ElementTree

from uygulama import hatirlatici, kayit
from uygulama.testler.test_kayit import anlik, kilitli

KOK = Path(__file__).resolve().parents[2]
KOMUT = (r"C:\Deneme & Klasör\Sakli.exe", "--hatirlat")
SIMDI = datetime.now().replace(second=0, microsecond=0)


def zaman(dakika):
    return (SIMDI + timedelta(minutes=dakika)).strftime(hatirlatici.ZAMAN_BICIMI)


def veri(*dakikalar, bildirim=True):
    hatirlatmalar = [{"id": "h" + str(sira), "dosya": "d1", "metin": "Uydurma iş " + str(sira),
                      "zaman": zaman(dakika), "neden": "", "bitti": False}
                     for sira, dakika in enumerate(dakikalar)]
    return {"dosyalar": [{"id": "d1", "ad": "Uydurma dosya"}], "sureler": [],
            "hatirlatmalar": hatirlatmalar, "ayarlar": {"bildirim": bildirim}}


class Hatirlatici(unittest.TestCase):
    def setUp(self):
        klasor = tempfile.TemporaryDirectory()
        self.addCleanup(klasor.cleanup)
        self.klasor = klasor.name
        self.gorevler, self.bildirimler = [], []
        yamalar = [mock.patch.dict(os.environ, {"SAKLI_VERI": self.klasor}),
                   mock.patch.object(hatirlatici, "gorev_ayarla", lambda z, ad, komut: self.gorevler.append(z)),
                   mock.patch.object(hatirlatici, "son_kurulan", None),
                   mock.patch.object(hatirlatici, "kurulamadi", False)]
        for yama in yamalar:
            yama.start()
            self.addCleanup(yama.stop)

    def calistir(self):
        return hatirlatici.calistir(goster=self.bildirimler.append, komut=KOMUT)

    def test_gorev_xml_ozel_veri_tasimaz(self):
        xml = hatirlatici.gorev_xml(SIMDI, *KOMUT)
        ElementTree.fromstring(xml.encode("utf-16"))
        self.assertNotIn("Uydurma", xml)
        self.assertIn("<Command>C:\\Deneme &amp; Klasör\\Sakli.exe</Command>", xml)
        for parca in ("InteractiveToken", "LeastPrivilege", "<StartWhenAvailable>true",
                      "<DisallowStartIfOnBatteries>false", "<StopIfGoingOnBatteries>false", "IgnoreNew"):
            self.assertIn(parca, xml)

    def test_en_yakin_gelecek(self):
        kayitlar = veri(-60, 90, 30, 10)
        kayitlar["hatirlatmalar"][3]["bitti"] = True
        kayitlar["hatirlatmalar"].append({"id": "x", "zaman": "bozuk"})
        self.assertEqual(hatirlatici.siradaki(kayitlar, SIMDI), SIMDI + timedelta(minutes=30))
        self.assertIsNone(hatirlatici.siradaki(veri(-5), SIMDI))
        self.assertIsNone(hatirlatici.siradaki(veri(5, bildirim=False), SIMDI))

    def test_kacirilanlar_tek_bildirimde_bir_kez(self):
        kayit.yaz(veri(-300, -200, -100, 60))
        once = anlik(os.path.join(self.klasor, "kayit"))
        self.assertEqual(self.calistir(), 0)
        self.assertEqual(self.bildirimler, ["3 hatırlatmanız var."])
        self.assertEqual(self.gorevler, [SIMDI + timedelta(minutes=60)])
        self.calistir()
        self.assertEqual(len(self.bildirimler), 1)
        self.assertEqual(anlik(os.path.join(self.klasor, "kayit")), once)

    def test_tek_hatirlatma_saatle_yazilir(self):
        kayit.yaz(veri(0))
        self.calistir()
        self.assertEqual(self.bildirimler, ["Saat " + SIMDI.strftime("%H.%M") + " için bir hatırlatmanız var."])

    def test_ertelenen_yeniden_gosterilir(self):
        kayit.yaz(veri(-20))
        self.calistir()
        kayit.yaz(veri(-10))
        self.calistir()
        self.assertEqual(len(self.bildirimler), 2)

    def test_gosterilemeyen_sonra_denenir(self):
        kayit.yaz(veri(-1, 60))
        hata = mock.Mock(side_effect=subprocess.CalledProcessError(1, "powershell"))
        self.assertEqual(hatirlatici.calistir(goster=hata, komut=KOMUT), 0)
        self.assertEqual(self.gorevler, [SIMDI + timedelta(minutes=60)])
        self.calistir()
        self.assertEqual(len(self.bildirimler), 1)

    def test_ayar_kapali(self):
        kayit.yaz(veri(-1, 60, bildirim=False))
        self.calistir()
        self.assertEqual((self.bildirimler, self.gorevler), ([], [None]))

    def test_uygulama_acikken_susar(self):
        kayit.yaz(veri(-1, 60))
        with mock.patch.object(hatirlatici, "uygulama_acik_mi", lambda: True):
            self.calistir()
        self.assertEqual((self.bildirimler, self.gorevler), ([], [SIMDI + timedelta(minutes=60)]))
        self.calistir()  # what the open window showed is not told again
        self.assertEqual(self.bildirimler, [])

    def test_acik_uygulama_kilitten_anlasilir(self):
        self.assertFalse(hatirlatici.uygulama_acik_mi())
        kod = "from uygulama import ana; print(ana.ilk_kopya_mi(), flush=True); input()"
        acik = subprocess.Popen([sys.executable, "-c", kod], cwd=KOK, stdin=subprocess.PIPE,
                                stdout=subprocess.PIPE, text=True)
        try:
            self.assertEqual(acik.stdout.readline().strip(), "True")
            self.assertTrue(hatirlatici.uygulama_acik_mi())
        finally:
            acik.communicate("\n", timeout=30)

    def test_bozuk_kayitta_hicbir_sey_yazilmaz(self):
        kayit.yaz(veri(-1, 60))
        Path(self.klasor, "kayit", "dosyalar.json").write_text("{", encoding="utf-8")
        once = anlik(self.klasor)
        self.assertEqual(self.calistir(), 0)
        self.assertEqual(anlik(self.klasor), once)
        self.assertEqual((self.bildirimler, self.gorevler), ([], []))

    def test_kilitli_kayitta_hicbir_sey_yazilmaz(self):
        kayit.yaz(veri(-1, 60))
        once = anlik(self.klasor)
        with kilitli(Path(self.klasor, "kayit", "dosyalar.json")):
            self.assertEqual(self.calistir(), 1)
        self.assertEqual(anlik(self.klasor), once)
        self.assertEqual((self.bildirimler, self.gorevler), ([], []))

    def test_guncelle_ayni_zamanda_gorevi_yeniden_kurmaz(self):
        for kayitlar in (veri(-1, 60), veri(-1, 60, 90), veri(-1, 30), veri(-1, 30, bildirim=False)):
            hatirlatici.guncelle(kayitlar, komut=KOMUT)
        self.assertEqual(self.gorevler, [SIMDI + timedelta(minutes=60), SIMDI + timedelta(minutes=30), None])
        self.assertIn(("h0", zaman(-1)), hatirlatici.gosterilenleri_oku())  # the screen has shown it

    def test_python_ile_calisirken_gorev_kurulmaz(self):
        hatirlatici.guncelle(veri(60))
        self.assertEqual(self.gorevler, [])
        with mock.patch.object(sys, "frozen", True, create=True):
            self.assertIsNone(hatirlatici.gorev_komutu())  # SAKLI_VERI is set

    def test_kurulamayan_gorev_durumda_gorunur(self):
        with mock.patch.object(hatirlatici, "gorev_ayarla", mock.Mock(side_effect=OSError)):
            hatirlatici.guncelle(veri(60), komut=KOMUT)
        self.assertEqual(hatirlatici.durum(), {"tamam": False})
        hatirlatici.guncelle(veri(60), komut=KOMUT)  # tried again
        self.assertEqual(hatirlatici.durum(), {"tamam": True})

    def test_bildirim_betigi(self):
        with mock.patch.object(kayit, "sistem_komutu") as komut:
            hatirlatici.bildirim_goster("2 hatırlatmanız var.")
        betik = base64.b64decode(komut.call_args.args[-1]).decode("utf-16-le")
        for parca in ('scenario="reminder"', "Saklı''yı aç", "Ybs.Sakli", "sakli:ac"):
            self.assertIn(parca, betik)

    def test_gorev_yolu_agir_paket_yuklemez(self):
        sonuc = subprocess.run([sys.executable, "-X", "importtime", str(KOK / "uygulama" / "ana.py"), "--hatirlat"],
                               capture_output=True, text=True, timeout=60,
                               env={**os.environ, "SAKLI_VERI": self.klasor})
        self.assertEqual(sonuc.returncode, 0)
        yuklenen = {satir.split("|")[-1].strip().split(".")[0] for satir in sonuc.stderr.splitlines()}
        for ad in ("torch", "transformers", "webview", "sansurleme", "numpy"):
            self.assertNotIn(ad, yuklenen)


if __name__ == "__main__":
    unittest.main()
