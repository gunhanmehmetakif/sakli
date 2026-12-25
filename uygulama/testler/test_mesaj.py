"""Mesaj gizleme testleri: geçici veri klasörü, uydurma adlar, sahte tarama (model yok).

python -m unittest uygulama.testler.test_mesaj
"""
import json
import os
import tempfile
import unittest
from unittest import mock

from uygulama import belgeler, mesaj
from uygulama.tarayici import TaramaHatasi

AD = "Akif Demirsoy"
IBAN = "TR33 0006 1005 1978 6457 8413 26"
TELEFON = "0555 000 00 01"


def tara(*degerler):
    """A fake scan: marks exactly the given (Tür, değer) pairs."""
    def isaretle(metin):
        metin = belgeler.suslu_gizle(metin)
        for tur, deger in degerler:
            metin = metin.replace(deger, "{" + tur + "|" + deger + "}")
        return metin.split("\n")
    return isaretle


def isim(*adlar):
    return tara(*[("İsim", ad) for ad in adlar])


class Taban(unittest.TestCase):
    def setUp(self):
        gecici = tempfile.TemporaryDirectory()
        self.addCleanup(gecici.cleanup)
        eski = os.environ.get("SAKLI_VERI")
        os.environ["SAKLI_VERI"] = gecici.name
        self.addCleanup(lambda: os.environ.__setitem__("SAKLI_VERI", eski) if eski else os.environ.pop("SAKLI_VERI"))
        # the pool of an approved document
        satirlar = ["{İsim|" + AD + "}", "{Hesap numarası|" + IBAN + "}", "{Telefon|" + TELEFON + "}"]
        mesaj.gizle_metin("d1", satirlar, [])
        self.havuz_once = belgeler.havuz_kayitlari("d1")

    def hazirla(self, metin, tarama=None, kararlar=None, acik=()):
        return mesaj.mesaj_hazirla("d1", metin, kararlar or {}, list(acik), tarama or isim())


class MesajTesti(Taban):
    def test_adi_tek_kisiye_baglanir(self):
        for tarama in (isim("Akif bey"), isim("Akif"), isim()):  # also when the model misses it
            sonuc = self.hazirla("Akif bey aradı.", tarama)
            self.assertEqual(sonuc, {"tamam": True, "metin": "{İsim|Akif} bey aradı.", "sorular": [], "etiketler": {"Akif": "İSİM_1_AD"}})
        self.assertEqual(belgeler.havuz_kayitlari("d1"), self.havuz_once)  # preparing saves nothing
        self.assertEqual(mesaj.gizle_metin("d1", sonuc["metin"], []), "[İSİM_1_AD] bey aradı.")
        yeni = belgeler.havuz_kayitlari("d1")
        self.assertEqual(yeni[:len(self.havuz_once)], self.havuz_once)  # old labels do not change
        self.assertEqual(yeni[-1], ["[İSİM_1_AD]", "KISI", "akif demirsoy", "Akif"])
        self.assertEqual(mesaj.gizle_metin("d1", "{İsim|Demirsoy}'un eşi", []), "[İSİM_1_SOYAD]'un eşi")
        self.assertEqual(self.hazirla("Akifin evi", isim("Akifin"))["metin"], "{İsim|Akif}in evi")

    def test_benzeyen_ad_sorulur(self):
        for metin, yazilan in (("Alif bey geldi.", "Alif"), ("Alif Demirsoy geldi.", "Alif Demirsoy")):
            for tarama in (isim(yazilan), isim()):
                sorular = self.hazirla(metin, tarama)["sorular"]
                self.assertEqual(sorular, [{"yazilan": yazilan, "tur": "İsim",
                                            "adaylar": [{"etiket": "İSİM_1", "deger": AD}]}])
        secildi = self.hazirla("Alif bey geldi.", kararlar={"Alif": "İSİM_1"})
        self.assertEqual(secildi, {"tamam": True, "metin": "{İsim|Akif} bey geldi.", "sorular": [], "etiketler": {"Akif": "İSİM_1_AD"}})
        yeni = self.hazirla("Alif bey geldi.", kararlar={"Alif": "yeni"})
        self.assertEqual((yeni["metin"], yeni["sorular"]), ("{İsim|Alif} bey geldi.", []))
        self.assertEqual(mesaj.gizle_metin("d1", yeni["metin"], []), "[İSİM_2] bey geldi.")
        self.assertEqual(self.hazirla("Alif bey")["sorular"], [])  # now a person of this file

    def test_iki_kisiye_uyan_soyad(self):
        mesaj.gizle_metin("d1", "{İsim|Selin Demirsoy}", [])
        sorular = self.hazirla("Demirsoy geldi.", isim("Demirsoy"))["sorular"]
        self.assertEqual([a["etiket"] for a in sorular[0]["adaylar"]], ["İSİM_1", "İSİM_2"])
        secildi = self.hazirla("Demirsoy geldi.", kararlar={"Demirsoy": "İSİM_2"})
        self.assertEqual(secildi["metin"], "{İsim|Selin Demirsoy} geldi.")
        self.assertEqual(mesaj.gizle_metin("d1", secildi["metin"], []), "[İSİM_2] geldi.")

    def test_yanlis_yazilan_numara_sorulur(self):
        iban = "TR33 0006 1005 1978 6457 8413 62"  # last two digits changed places
        telefon = "0555 000 00 02"
        for tur, deger, etiket in (("Hesap numarası", iban, "IBAN_1"), ("Telefon", telefon, "TELEFON_1")):
            for tarama in (tara((tur, deger)), tara()):
                sorular = self.hazirla("No: " + deger + " yaz", tarama)["sorular"]
                self.assertEqual([s["yazilan"] for s in sorular], [deger])
                self.assertEqual(sorular[0]["adaylar"][0]["etiket"], etiket)
        sonuc = self.hazirla("Ara: " + telefon, kararlar={telefon: "TELEFON_1"})
        self.assertEqual(sonuc["metin"], "Ara: {Telefon|" + TELEFON + "}")

    def test_yeni_kisi_tarih_ve_acik_deger(self):
        sonuc = self.hazirla("Veli Karaca 12.03.2025 günü geldi.",
                             tara(("İsim", "Veli Karaca"), ("Diğer", "12.03.2025")))
        self.assertEqual((sonuc["metin"], sonuc["sorular"]), ("{İsim|Veli Karaca} 12.03.2025 günü geldi.", []))
        self.assertEqual(mesaj.gizle_metin("d1", sonuc["metin"], []), "[İSİM_2] 12.03.2025 günü geldi.")
        acik = self.hazirla("Alif bey", acik=["Alif"])
        self.assertEqual((acik["metin"], acik["sorular"]), ("{İsim|Alif} bey", []))
        self.assertEqual(mesaj.gizle_metin("d1", acik["metin"], ["Alif"]), "Alif bey")

    def test_tarama_olmadan_metin_yok(self):
        def hazir_degil(metin):
            raise TaramaHatasi("hazir_degil")

        self.assertEqual(self.hazirla("Akif", hazir_degil), {"tamam": False, "hata": "hazir_degil"})
        with self.assertRaises(TaramaHatasi):
            mesaj.gizle_notlar("d1", ["Akif"], [], hazir_degil)

    def test_acik_kalan_gonderilmez(self):
        # if the search of the pool misses a value, the last check stops the text
        with mock.patch("uygulama.mesaj.havuz_yerleri", return_value=[]):
            with self.assertRaises(mesaj.AcikKaldi) as hata:
                mesaj.gizle_metin("d1", "{Yer|Deneme} " + AD, [])
            self.assertEqual(self.hazirla(AD + "umuz"), {"tamam": False, "hata": "acik_kaldi"})
        self.assertNotIn("Demirsoy", str(hata.exception))
        self.assertEqual(belgeler.havuz_kayitlari("d1"), self.havuz_once)

    def test_notlar(self):
        sonuc = mesaj.gizle_notlar("d1", ["Akif bey aranacak", "Alif Demirsoy tanık", "", "iban " + IBAN], [],
                                   isim("Alif Demirsoy"))
        self.assertEqual(sonuc, ["[İSİM_1_AD] bey aranacak", "[İSİM_2] tanık", "", "iban [IBAN_1]"])
        saklanan = json.dumps(belgeler.havuz_kayitlari("d1"), ensure_ascii=False)
        self.assertIn("Alif Demirsoy", saklanan)

    def test_gercege_cevir(self):
        metin, bilinmeyen = mesaj.gercege_cevir("d1", "[İSİM_1]'in hesabı [IBAN_1] {x} [İSİM_9] [İSİM_1_SOYAD]")
        self.assertEqual(metin, "{İsim|" + AD + "}'un hesabı {Hesap numarası|" + IBAN + "} ｛x｝ [İSİM_9] "
                                "{İsim|Demirsoy}")
        self.assertEqual(bilinmeyen, ["İSİM_9"])

    def test_acik_deger_var(self):
        temiz = "[İSİM_1] ve [TELEFON_1] hakkında akif olmayan bir not"
        self.assertFalse(mesaj.acik_deger_var("d1", "[İSİM_1] ve [TELEFON_1] hakkında", []))
        for acik_metin in ("Akif geldi", "akif bey geldi", "akif demirsoyumuz", "Demirsoy'un evi", "tel +90 555 000 00 01", IBAN):
            self.assertTrue(mesaj.acik_deger_var("d1", temiz + " " + acik_metin, []), acik_metin)
        self.assertFalse(mesaj.acik_deger_var("d1", "Akif geldi", ["Akif"]))
        self.assertFalse(mesaj.acik_deger_var("d1", "Ankara'da toplantı", []))
        mesaj.gizle_metin("d1", "{Yer|Ankara} {Kurum|Deneme Holding}", [])  # hidden later
        self.assertTrue(mesaj.acik_deger_var("d1", "Ankara'da toplantı", []))
        self.assertTrue(mesaj.acik_deger_var("d1", "Deneme Holding'e yazı", []))


if __name__ == "__main__":
    unittest.main()
