import contextlib
import ctypes
import os
import shutil
import stat
import tempfile
import threading
import unittest
from ctypes import wintypes
from pathlib import Path
from unittest import mock

from uygulama import kayit


# ---- a real Windows lock, also used by test_degisiklik ----

@contextlib.contextmanager
def kilitli(yol):
    kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)
    kernel32.CreateFileW.restype = wintypes.HANDLE
    kernel32.CreateFileW.argtypes = [wintypes.LPCWSTR, wintypes.DWORD, wintypes.DWORD, ctypes.c_void_p,
                                     wintypes.DWORD, wintypes.DWORD, wintypes.HANDLE]
    kernel32.CloseHandle.argtypes = [wintypes.HANDLE]
    tutamak = kernel32.CreateFileW(str(yol), 0x80000000, 0, None, 3, 0, None)  # read, share nothing, existing
    if tutamak == wintypes.HANDLE(-1).value:
        raise ctypes.WinError(ctypes.get_last_error())
    try:
        yield
    finally:
        kernel32.CloseHandle(tutamak)


def anlik(klasor):
    """{path: bytes} of every file under the folder."""
    return {str(yol.relative_to(klasor)): yol.read_bytes() for yol in Path(klasor).rglob("*") if yol.is_file()}


def ornek_veri(sayi=1):
    return {
        "dosyalar": [{"id": "d1", "ad": "Yalıçınar kira tahliyesi", "kisa": "Çiğdem Öğüt, şüphe ığ", "arsiv": False,
                      "kaldi": None, "notlar": [{"id": "n1", "metin": "a, \"b\"\nc", "boy": 1.5, "ai": True}]}],
        "belgeler": [{"id": "b1", "metin": ["satır 1", "=2+2"], "acik": []}],
        "sureler": [
            {"id": "s%d" % i, "dosya": "d1", "is": "Rapora itiraz, \"son\" gün", "tarih": "2027-01-05",
             "saat": "", "tur": "sure", "kaynak": "Örnek rapor\ns. 1", "bitti": False} for i in range(sayi)
        ] + [{"id": "s9", "dosya": "d1", "is": "=SUM(A1)", "tarih": "2027-01-06", "saat": "10:30",
              "tur": "durusma", "bitti": True}],
        "hatirlatmalar": [
            {"id": "h1", "dosya": None, "metin": "+90 telefon", "zaman": "2026-12-24T17:12", "neden": "", "bitti": False},
            {"id": "h2", "dosya": "d1", "metin": "-5 gün", "zaman": "2026-12-25T09:00", "neden": "@ara", "bitti": True},
            {"id": "h3", "dosya": "d1", "metin": "null", "zaman": "x", "neden": "true", "bitti": False, "ek": [1, {"a": None}]},
        ],
        "ayarlar": {"ad": "Av. Şükrü", "kuruldu": True, "alanlar": ["İsim", "Telefon"], "model": "opus", "bagli": False},
    }


class Temel(unittest.TestCase):
    def setUp(self):
        self.klasor = tempfile.mkdtemp()
        self.onceki = os.environ.get("SAKLI_VERI")
        os.environ["SAKLI_VERI"] = self.klasor

    def tearDown(self):
        if self.onceki is None:
            del os.environ["SAKLI_VERI"]
        else:
            os.environ["SAKLI_VERI"] = self.onceki
        shutil.rmtree(self.klasor, ignore_errors=True)

    def bozuklar(self):
        kok = os.path.join(self.klasor, "kayit_bozuk")
        return os.listdir(kok) if os.path.isdir(kok) else []


class GidisDonus(Temel):
    def test_bos_klasor_yeni(self):
        self.assertEqual(kayit.oku(), {"durum": "yeni", "veri": None})

    def test_turkce_ve_butun_alanlar(self):
        veri = ornek_veri()
        self.assertEqual(kayit.yaz(veri), {"tamam": True})
        sonuc = kayit.oku()
        self.assertEqual(sonuc["durum"], "tamam")
        self.assertEqual(sonuc["veri"], veri)

    def test_cok_uzun_metin_kaydi_kilitlemez(self):
        veri = ornek_veri()
        veri["sureler"][0]["is"] = "a" * 140_000  # longer than the usual limit of the csv module
        for _ in range(3):  # the second and third writes read the record before
            self.assertEqual(kayit.yaz(veri), {"tamam": True})
        self.assertEqual(kayit.oku(), {"durum": "tamam", "veri": veri})

    def test_tur_korunur(self):
        kayit.yaz(ornek_veri())
        veri = kayit.oku()["veri"]
        self.assertIsNone(veri["hatirlatmalar"][0]["dosya"])
        self.assertIs(veri["hatirlatmalar"][0]["bitti"], False)
        self.assertNotIn("kaynak", veri["sureler"][-1])
        self.assertEqual(veri["sureler"][0]["saat"], "")
        self.assertEqual(veri["hatirlatmalar"][2]["metin"], "null")
        self.assertEqual(veri["hatirlatmalar"][2]["neden"], "true")

    def test_csv_excel_icin_bom_ve_formul(self):
        kayit.yaz(ornek_veri())
        with open(os.path.join(self.klasor, "kayit", "sureler.csv"), "rb") as f:
            icerik = f.read()
        self.assertTrue(icerik.startswith(b"\xef\xbb\xbf"))
        self.assertNotIn(b",=SUM", icerik)

    def test_bos_listeler_ve_eksik_anahtar(self):
        veri = {"dosyalar": [], "sureler": [], "hatirlatmalar": [], "ayarlar": {}}
        kayit.yaz(veri)
        self.assertEqual(kayit.oku()["veri"], veri)

    def test_ikinci_yazma_yedek_birakir(self):
        kayit.yaz(ornek_veri(1))
        kayit.yaz(ornek_veri(2))
        self.assertTrue(os.path.isdir(os.path.join(self.klasor, "kayit_yedek")))
        self.assertEqual(len(kayit.oku()["veri"]["sureler"]), 3)


class Bozuk(Temel):
    def hazirla(self):
        kayit.yaz(ornek_veri(1))
        kayit.yaz(ornek_veri(2))

    def bozdur(self, dosya):
        with open(os.path.join(self.klasor, "kayit", dosya), "w", encoding="utf-8") as f:
            f.write("{bozuk")

    def test_bozuk_json_yedekten(self):
        self.hazirla()
        self.bozdur("dosyalar.json")
        sonuc = kayit.oku()
        self.assertEqual(sonuc["durum"], "yedekten")
        self.assertEqual(len(sonuc["veri"]["sureler"]), 2)
        self.assertEqual(len(self.bozuklar()), 1)

    def test_bozuk_csv_yedekten(self):
        self.hazirla()
        self.bozdur("sureler.csv")
        self.assertEqual(kayit.oku()["durum"], "yedekten")

    def test_bozuk_kayit_bos_kayitla_ezilmez(self):
        self.hazirla()
        self.bozdur("ayarlar.json")
        kayit.oku()
        kayit.yaz({"dosyalar": [], "sureler": [], "hatirlatmalar": [], "ayarlar": {}})
        izler = []
        for kok, _, dosyalar in os.walk(os.path.join(self.klasor, "kayit_bozuk")):
            izler += dosyalar
        self.assertIn("sureler.csv", izler)

    def test_ikisi_de_bozuk(self):
        self.hazirla()
        self.bozdur("dosyalar.json")
        with open(os.path.join(self.klasor, "kayit_yedek", "tamam.json"), "w") as f:
            f.write("?")
        sonuc = kayit.oku()
        self.assertEqual(sonuc, {"durum": "okunamadi", "veri": None})
        self.assertTrue(os.path.isdir(os.path.join(self.klasor, "kayit")))
        self.assertTrue(os.path.isdir(os.path.join(self.klasor, "kayit_yedek")))
        self.assertGreaterEqual(len(self.bozuklar()), 1)

    def test_bozuk_kayit_uzerine_yazarken_kenara_alinir(self):
        kayit.yaz(ornek_veri(1))
        self.bozdur("sureler.csv")
        self.assertEqual(kayit.yaz(ornek_veri(3))["tamam"], True)
        self.assertEqual(len(self.bozuklar()), 1)
        self.assertEqual(kayit.oku()["durum"], "tamam")

    def test_eksik_satir_sayisi(self):
        kayit.yaz(ornek_veri(2))
        yol = os.path.join(self.klasor, "kayit", "hatirlatmalar.csv")
        with open(yol, "r", encoding="utf-8-sig") as f:
            satirlar = f.read().splitlines()
        with open(yol, "w", encoding="utf-8-sig", newline="") as f:
            f.write("\n".join(satirlar[:2]) + "\n")
        self.assertEqual(kayit.oku()["durum"], "okunamadi")


class Kesilme(Temel):
    def test_her_yer_degistirmede_kesilme(self):
        eski, yeni = ornek_veri(1), ornek_veri(4)
        gercek = os.replace
        # first count the replaces a normal second write makes
        sayac = []
        kayit.yaz(eski)
        with mock.patch("os.replace", side_effect=lambda a, b: (sayac.append(1), gercek(a, b))[1]):
            kayit.yaz(yeni)
        toplam = len(sayac)
        self.assertGreaterEqual(toplam, 6)
        for kesilen in range(toplam):
            with self.subTest(kesilen=kesilen):
                shutil.rmtree(self.klasor, ignore_errors=True)
                os.makedirs(self.klasor)
                kayit.yaz(eski)
                adim = []

                def patlat(a, b):
                    if len(adim) == kesilen:
                        raise OSError("kesildi")
                    adim.append(1)
                    return gercek(a, b)

                with mock.patch("os.replace", side_effect=patlat):
                    self.assertEqual(kayit.yaz(yeni), {"tamam": False})
                sonuc = kayit.oku()
                self.assertIn(sonuc["durum"], ("tamam", "yedekten"))
                self.assertIn(sonuc["veri"], (eski, yeni))
                # the next normal write must work and give the new record
                self.assertEqual(kayit.yaz(yeni), {"tamam": True})
                self.assertEqual(kayit.oku(), {"durum": "tamam", "veri": yeni})

    def test_surec_olurse_yarim_kayit_yeni(self):
        eski = ornek_veri(1)
        kayit.yaz(eski)
        # a half-written kayit_yeni (no tamam.json) is ignored
        yari = os.path.join(self.klasor, "kayit_yeni")
        os.makedirs(yari)
        with open(os.path.join(yari, "dosyalar.json"), "w") as f:
            f.write("{}")
        self.assertEqual(kayit.oku(), {"durum": "tamam", "veri": eski})
        self.assertEqual(kayit.yaz(ornek_veri(2)), {"tamam": True})

    def test_yarim_kalan_tam_kayit_sonraki_yazmada_korunur(self):
        # cut between the folder moves: the newest full record is still in kayit_yeni
        kayit.yaz(ornek_veri(1))
        os.replace(kayit.yol("kayit"), kayit.yol("kayit_yeni"))
        with mock.patch.object(kayit, "klasore_yaz", side_effect=OSError):
            self.assertEqual(kayit.yaz(ornek_veri(2)), {"tamam": False})
        self.assertEqual(kayit.oku(), {"durum": "tamam", "veri": ornek_veri(1)})

    def test_kayit_yok_yedek_var(self):
        eski = ornek_veri(1)
        kayit.yaz(eski)
        kayit.yaz(ornek_veri(2))
        shutil.rmtree(os.path.join(self.klasor, "kayit"))
        self.assertEqual(kayit.oku()["durum"], "yedekten")

    def test_yazilamayan_veri(self):
        kayit.yaz(ornek_veri(1))
        self.assertEqual(kayit.yaz({"dosyalar": [], "sureler": "liste degil"}), {"tamam": False})
        self.assertEqual(kayit.yaz({"x": float("nan"), "sureler": [], "hatirlatmalar": []}), {"tamam": False})
        self.assertEqual(kayit.yaz(None), {"tamam": False})
        self.assertEqual(kayit.oku()["durum"], "tamam")


class Es_Zamanli(Temel):
    def test_cok_yazma(self):
        sonuclar = []

        def is_yap(sayi):
            sonuclar.append(kayit.yaz(ornek_veri(sayi)))

        parcalar = [threading.Thread(target=is_yap, args=(n,)) for n in range(1, 13)]
        for p in parcalar:
            p.start()
        for p in parcalar:
            p.join()
        self.assertTrue(all(s == {"tamam": True} for s in sonuclar))
        sonuc = kayit.oku()
        self.assertEqual(sonuc["durum"], "tamam")
        self.assertIn(len(sonuc["veri"]["sureler"]), range(2, 14))
        self.assertEqual(self.bozuklar(), [])

    def test_yazarken_okuma(self):
        kayit.yaz(ornek_veri(1))
        durumlar = []

        def oku_dongu():
            for _ in range(15):
                durumlar.append(kayit.oku()["durum"])

        okuyucu = threading.Thread(target=oku_dongu)
        okuyucu.start()
        for n in range(1, 8):
            kayit.yaz(ornek_veri(n))
        okuyucu.join()
        self.assertEqual(set(durumlar), {"tamam"})


class Kilit(Temel):
    def test_kilitli_kayit_yedege_dusmez(self):
        kayit.yaz(ornek_veri(1))
        kayit.yaz(ornek_veri(2))
        once = anlik(self.klasor)
        with kilitli(os.path.join(self.klasor, "kayit", "dosyalar.json")):
            self.assertEqual(kayit.oku(), {"durum": "okunamadi", "veri": None})
            self.assertEqual(kayit.yaz(ornek_veri(3)), {"tamam": False})
        self.assertEqual(anlik(self.klasor), once)
        self.assertEqual(kayit.oku(), {"durum": "tamam", "veri": ornek_veri(2)})

    def test_kilitli_yarim_kayit_silinmez(self):
        kayit.yaz(ornek_veri(1))
        kayit.yaz(ornek_veri(2))
        os.replace(kayit.yol("kayit"), kayit.yol("kayit_yeni"))
        once = anlik(self.klasor)
        with kilitli(os.path.join(self.klasor, "kayit_yeni", "tamam.json")):
            self.assertEqual(kayit.oku()["durum"], "okunamadi")
            self.assertEqual(kayit.yaz(ornek_veri(3)), {"tamam": False})
        self.assertEqual(anlik(self.klasor), once)


class Izin(Temel):
    def test_klasor_yazilamaz(self):
        kayit.yaz(ornek_veri(1))
        with mock.patch("builtins.open", side_effect=PermissionError("izin yok")):
            self.assertEqual(kayit.yaz(ornek_veri(2)), {"tamam": False})
        self.assertEqual(kayit.oku(), {"durum": "tamam", "veri": ornek_veri(1)})

    def test_disk_dolu(self):
        kayit.yaz(ornek_veri(1))
        with mock.patch("os.fsync", side_effect=OSError(28, "No space left")):
            self.assertEqual(kayit.yaz(ornek_veri(2)), {"tamam": False})
        self.assertEqual(kayit.oku()["veri"], ornek_veri(1))

    def test_salt_okunur_dosya(self):
        kayit.yaz(ornek_veri(1))
        yol = os.path.join(self.klasor, "kayit", "ayarlar.json")
        os.chmod(yol, stat.S_IREAD)
        self.assertEqual(kayit.oku()["durum"], "tamam")
        os.chmod(yol, stat.S_IWRITE | stat.S_IREAD)

    def test_veri_klasoru_dosya(self):
        # the data folder path is occupied by a plain file
        dosya = os.path.join(self.klasor, "dosya.txt")
        with open(dosya, "w") as f:
            f.write("x")
        os.environ["SAKLI_VERI"] = dosya
        self.assertEqual(kayit.yaz(ornek_veri(1)), {"tamam": False})


class BeyinKlasoru(unittest.TestCase):
    """PROGRAMDATA and LOCALAPPDATA point into a temporary folder; SAKLI_VERI is not set."""

    def setUp(self):
        gecici = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.addCleanup(gecici.cleanup)
        ortam = mock.patch.dict(os.environ, {"PROGRAMDATA": os.path.join(gecici.name, "pd"),
                                             "LOCALAPPDATA": os.path.join(gecici.name, "la")})
        ortam.start()
        self.addCleanup(ortam.stop)
        os.environ.pop("SAKLI_VERI", None)
        kayit.hazir_beyin.clear()
        self.addCleanup(kayit.hazir_beyin.clear)
        self.eski = kayit.yol("beyin")

    def yaz(self, klasor, metin):
        os.makedirs(os.path.join(klasor, "dosya_d1"), exist_ok=True)
        kayit.dosya_yaz(os.path.join(klasor, "dosya_d1"), "a.txt", metin)

    def oku(self, klasor):
        with open(os.path.join(klasor, "dosya_d1", "a.txt"), encoding="utf-8") as f:
            return f.read()

    def yeniden_ac(self):
        kayit.hazir_beyin.clear()
        return kayit.beyin_klasoru()

    def test_sakli_veri_varken_programdata_yok(self):
        os.environ["SAKLI_VERI"] = os.path.join(os.environ["LOCALAPPDATA"], "deneme")
        self.assertEqual(kayit.beyin_klasoru(), kayit.yol("beyin"))
        self.assertFalse(os.path.exists(os.environ["PROGRAMDATA"]))

    def test_tasima_izin_ve_adin_korunmasi(self):
        self.yaz(self.eski, "gizli metin")
        beyin = kayit.beyin_klasoru()
        self.assertRegex(os.path.relpath(beyin, os.environ["PROGRAMDATA"]), r"^Sakli_[a-z]{8}[\\/]beyin$")
        self.assertEqual(self.oku(beyin), "gizli metin")
        self.assertFalse(os.path.exists(self.eski))
        izinler = kayit.sistem_komutu("icacls.exe", os.path.dirname(beyin))
        self.assertEqual(izinler.count(":(OI)(CI)(F)"), 2)  # this account and SYSTEM, nothing inherited
        # the name alone is not a record, and it lives through every save
        self.assertEqual(kayit.oku(), {"durum": "yeni", "veri": None})
        for sayi in (1, 2, 3):
            self.assertEqual(kayit.yaz(ornek_veri(sayi)), {"tamam": True})
            self.assertEqual(self.yeniden_ac(), beyin)
        self.assertEqual(kayit.oku()["durum"], "tamam")
        self.assertFalse(os.path.exists(kayit.yol("kayit_bozuk")))

    def test_ad_sonradan_verilince_kayit_bozulmaz(self):
        kayit.yaz(ornek_veri())
        beyin = kayit.beyin_klasoru()
        self.assertEqual(kayit.oku()["durum"], "tamam")
        kayit.yaz(ornek_veri(2))
        kayit.yaz(ornek_veri(3))
        self.assertEqual(self.yeniden_ac(), beyin)

    def test_yarim_kalan_tasima_duzelir(self):
        self.yaz(self.eski, "gizli metin")
        for yama in ("shutil.copytree", "os.replace", "ayni_mi"):
            hata = mock.Mock(return_value=False) if yama == "ayni_mi" else mock.Mock(side_effect=OSError)
            kayit.yer_adi() or kayit.yeni_yer_adi()  # written with the real os.replace
            with mock.patch("uygulama.kayit." + yama, hata), self.assertRaises(OSError):
                self.yeniden_ac()
            self.assertEqual(self.oku(self.eski), "gizli metin")  # the old one stays
        self.assertEqual(self.oku(self.yeniden_ac()), "gizli metin")
        self.assertFalse(os.path.exists(self.eski))

    def test_silinemeyen_eski_klasor_yeniyi_ezmez(self):
        self.yaz(self.eski, "eski")
        with mock.patch("uygulama.kayit.shutil.rmtree"):
            beyin = kayit.beyin_klasoru()
        self.yaz(beyin, "yeni")
        self.assertEqual(self.oku(self.yeniden_ac()), "yeni")
        self.assertFalse(os.path.exists(self.eski + "_eski"))


if __name__ == "__main__":
    unittest.main()
