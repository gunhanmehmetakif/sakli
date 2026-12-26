"""Kütüphane testleri: saklama, dosyadan okuma, Claude'a verilen gizli kopya ve kanun kaynağı.

    python -m unittest uygulama.testler.test_kutuphane
"""
import json
import os
import unittest
from pathlib import Path
from unittest import mock

from docx import Document

from uygulama import belgeler, kayit, kutuphane, mesaj, sohbet
from uygulama.testler.test_sohbet import AD, TC, Taban

METIN = ["4857 İş Kanunu", "Madde 17 - Bildirim süreleri.", f"Örnek: {AD}, kimlik {TC}, 10/6/2003-4857 md.",
         "Başvuru telefonu 0532 111 22 33."]


class KutuphaneTabani(Taban):
    def kanunlar(self, *kanunlar):
        """[(id, name, lines)] -> the texts on disk and the screen's record."""
        for kimlik, _, satirlar in kanunlar:
            self.assertEqual(kutuphane.yaz(kimlik, satirlar), {"tamam": True})
        liste = [{"id": kimlik, "ad": ad, "alan": "İş hukuku", "tarih": "2026-12-20", "metin": []}
                 for kimlik, ad, _ in kanunlar]
        veri = {"dosyalar": [], "belgeler": [], "kutuphane": liste, "sureler": [], "hatirlatmalar": [], "ayarlar": {}}
        self.assertTrue(kayit.yaz(veri)["tamam"])

    def klasor(self):
        return Path(belgeler.dosya_klasoru("d1"))

    def kopya(self, kimlik="is"):
        return (self.klasor() / "kutuphane" / (kimlik + ".txt")).read_text(encoding="utf-8")


class SaklamaTesti(KutuphaneTabani):
    def test_yaz_oku_sil(self):
        self.assertEqual(kutuphane.oku(), {})
        self.assertEqual(kutuphane.yaz("is", METIN), {"tamam": True})
        self.assertTrue((self.veri / "kutuphane" / "is.json").is_file())
        self.assertEqual(kutuphane.oku(), {"is": METIN})
        self.assertEqual(kutuphane.sil("is"), {"tamam": True})
        self.assertEqual(kutuphane.sil("is"), {"tamam": True})
        self.assertEqual(kutuphane.oku(), {})

    def test_gecersiz_girdi(self):
        for kimlik, satirlar in (("..", ["a"]), ("a/b", ["a"]), ("is", "a"), ("is", [1])):
            self.assertEqual(kutuphane.yaz(kimlik, satirlar), {"tamam": False})
        self.assertEqual(kutuphane.sil("../x"), {"tamam": False})

    def test_kilitli_ve_bozuk_bos_sayilmaz(self):
        kutuphane.yaz("is", METIN)
        with mock.patch("builtins.open", side_effect=PermissionError):
            self.assertEqual(kutuphane.oku(), {"is": None})
            with self.assertRaises(belgeler.OkunamadiHatasi):
                kutuphane.satirlar_oku("is")
        for bozuk in ("{yarım", '{"a": 1}'):
            (self.veri / "kutuphane" / "is.json").write_text(bozuk, encoding="utf-8")
            self.assertEqual(kutuphane.oku(), {"is": None})

    def test_kopru(self):
        from uygulama.ana import Kopru
        kopru = Kopru()
        self.addCleanup(kopru._kapat)
        self.assertEqual(kopru.kutuphane_yaz("is", METIN), {"tamam": True})
        self.assertEqual(kopru.kutuphane_oku(), {"tamam": True, "metinler": {"is": METIN}})
        self.assertEqual(kopru.kutuphane_sil("is"), {"tamam": True})
        kopru._pencere = mock.Mock(create_file_dialog=mock.Mock(return_value=None))
        self.assertEqual(kopru.kutuphane_sec(), {"tamam": False, "vazgecildi": True})
        yol = self.kok / "kanun.txt"
        yol.write_text("Madde 1\n\n  Metin  \n", encoding="utf-8")
        kopru._pencere.create_file_dialog.return_value = (str(yol),)
        self.assertEqual(kopru.kutuphane_sec(), {"tamam": True, "ad": "kanun", "satirlar": ["Madde 1", "Metin"]})


class DosyadanTesti(KutuphaneTabani):
    def test_word_ve_pdf(self):
        word = Document()
        word.add_paragraph("Madde 1 - Amaç")
        word.add_paragraph("Bu Kanunun amacı.")
        word.save(self.kok / "k.docx")
        self.assertEqual(kutuphane.dosyadan(str(self.kok / "k.docx"))["satirlar"], ["Madde 1 - Amaç", "Bu Kanunun amacı."])
        import fitz
        pdf = fitz.open()
        pdf.new_page().insert_text((72, 72), "Madde 1\nKapsam")
        pdf.save(self.kok / "k.pdf")
        pdf.close()
        self.assertEqual(kutuphane.dosyadan(str(self.kok / "k.pdf"))["satirlar"], ["Madde 1", "Kapsam"])
        os.remove(self.kok / "k.pdf")  # it was closed

    def test_hata_kodlari(self):
        for ad, icerik, hata in (("a.doc", b"x", "eski_bicim"), ("a.zip", b"x", "tur"), ("b.txt", b"", "bos"),
                                 ("c.pdf", b"x", "bozuk"), ("d.txt", b"  \n ", "yazi_yok")):
            (self.kok / ad).write_bytes(icerik)
            self.assertEqual(kutuphane.dosyadan(str(self.kok / ad))["hata"], hata, ad)
        self.assertEqual(kutuphane.dosyadan(str(self.kok / "yok.txt"))["hata"], "bulunamadi")
        with mock.patch.object(belgeler, "EN_BUYUK_DOSYA", 0):
            self.assertEqual(kutuphane.dosyadan(str(self.kok / "d.txt"))["hata"], "buyuk")


class KopyaTesti(KutuphaneTabani):
    def test_gizli_kopya_ve_liste(self):
        self.kanunlar(("is", "4857 İş Kanunu", METIN), ("k1", f"{AD} notları", ["Madde 1"]))
        self.assertEqual(self.sor("Tamam.")["olay"], "bitti")
        kopya = self.kopya()
        for gizli in (AD, TC, "0532 111 22 33"):
            self.assertNotIn(gizli, kopya)
        self.assertIn("[İSİM_1]", kopya)
        self.assertIn("10/6/2003-4857", kopya)  # law numbers stay
        self.assertEqual(len(kopya.split("\n")), len(METIN))
        liste = (self.klasor() / "kutuphane.txt").read_text(encoding="utf-8")
        self.assertIn("is | 4857 İş Kanunu | 2026-12-20", liste)
        self.assertNotIn(AD, liste)

    def test_uzun_kanunda_soyad_ve_numara_bulunur(self):
        dolgu = [f"Madde {i} - Genel hüküm (Değişik: 10/6/2003-4857/{i} md.)." for i in range(1, 60)]
        satirlar = dolgu + ["Karaçelik'in talebi reddedilir."] + dolgu + ["Telefon 0532 111", "22 33 idi."] + dolgu
        self.assertLess(len(sohbet.supheli_satirlar("d1", satirlar)), 10)
        self.assertNotIn("Karaçelik", sohbet.kanun_gizle("d1", "\n".join(satirlar[:61])))
        self.kanunlar(("is", "İş Kanunu", satirlar))
        self.assertEqual(self.sor("Tamam.")["olay"], "bitti")
        self.assertEqual(os.listdir(self.klasor() / "kutuphane"), [])  # a number over two lines: left out

    def test_degismeyen_yazilmaz_degisen_yazilir(self):
        self.kanunlar(("is", "İş Kanunu", METIN))
        sohbet.kutuphane_yaz("d1")
        with mock.patch.object(sohbet, "kanun_yaz", wraps=sohbet.kanun_yaz), \
                mock.patch.object(sohbet, "kanun_gizle", wraps=sohbet.kanun_gizle) as gizle:
            sohbet.kutuphane_yaz("d1")
            self.assertEqual(gizle.call_count, 1)  # only the list
            mesaj.gizle_metin("d1", "{İsim|Zerrin Aksoylu}", [])  # the pool changed
            sohbet.kutuphane_yaz("d1")
            self.assertEqual(gizle.call_count, 3)
        kutuphane.yaz("is", METIN + ["Yeni satır."])
        sohbet.kutuphane_yaz("d1")
        self.assertIn("Yeni satır.", self.kopya())

    def test_kaldirilan_silinir(self):
        self.kanunlar(("is", "İş Kanunu", METIN), ("tbk", "Borçlar", ["Madde 1"]))
        sohbet.kutuphane_yaz("d1")
        self.assertTrue((self.klasor() / "kutuphane" / "tbk.txt").exists())
        self.kanunlar(("is", "İş Kanunu", METIN))
        sohbet.kutuphane_yaz("d1")
        self.assertEqual(os.listdir(self.klasor() / "kutuphane"), ["is.txt"])
        self.assertNotIn("tbk", (self.klasor() / "kutuphane.txt").read_text(encoding="utf-8"))

    def test_gecmeyen_kanun_yazilmaz_mesaj_gider(self):
        self.kanunlar(("is", "İş Kanunu", METIN), ("tbk", "Borçlar", ["Madde 1"]))
        sohbet.kutuphane_yaz("d1")
        asil = sohbet.kanun_gizle

        def gizle(dosya_id, metin):
            if "Bildirim" in metin:
                raise mesaj.AcikKaldi("açık kaldı")
            return asil(dosya_id, metin)

        mesaj.gizle_metin("d1", "{İsim|Zerrin Aksoylu}", [])
        with mock.patch.object(sohbet, "kanun_gizle", gizle):
            self.assertEqual(self.sor("Tamam.")["olay"], "bitti")
        self.assertEqual(os.listdir(self.klasor() / "kutuphane"), ["tbk.txt"])

    def test_kanun_kaynagi(self):
        self.kanunlar(("is", "İş Kanunu", METIN))
        bitti = self.sor("Süre ⟦kanun:is:2⟧ ve ⟦kaynak:b1:2⟧ ⟦kanun:is:2⟧ ⟦kanun:is:99⟧ ⟦kanun:yok:1⟧ ⟦kanun:b1:1⟧.")
        self.assertEqual(bitti["kaynaklar"], [{"kanun": "is", "satir": 2}, {"belge": "b1", "satir": 2, "sayfa": None}])
        self.assertEqual(bitti["metin"].count("⟦k:0⟧"), 2)
        self.assertEqual(bitti["istekler"], [])

    def test_dosya_silinince_izi_gider(self):
        self.kanunlar(("is", "İş Kanunu", METIN))
        sohbet.kutuphane_yaz("d1")
        self.assertTrue(os.path.exists(sohbet.kanun_izi_yolu("d1")))
        self.assertEqual(self.sohbet.dosya_sil("d1"), {"tamam": True})
        self.assertFalse(os.path.exists(sohbet.kanun_izi_yolu("d1")))


if __name__ == "__main__":
    unittest.main()
