"""Belge testleri. Her test geçici bir veri klasöründe, uydurma belgeyle çalışır.

Hızlı testler (modelsiz, yalnız kurallar):  python -m unittest uygulama.testler.test_belgeler
Gerçek modellerle (ayrı süreçte de olur):    python -m unittest uygulama.testler.test_belgeler.GercekModelTesti
Yalnız hızlı olanlar:                        python -m unittest uygulama.testler.test_belgeler -k Hizli
"""
import csv
import json
import os
import queue
import re
import shutil
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path
from unittest import mock

import docx
import openpyxl
import psutil
import pymupdf

from sansurleme.belge import belge_ac, belge_kapat
from sansurleme.yapay_model import MODEL_YOLLARI
from uygulama import belgeler, tarayici

PROJE = Path(__file__).resolve().parents[2]
DAVA = PROJE / "sansurleme" / "ornek_belgeler" / "dava_dosyasi"
TC = "10000000146"
TELEFON = "0555 000 00 01"
EPOSTA = "deneme@ornek.com"
AD = "Murat Karaçelik"
SATIRLAR = [f"Davacı {AD} başvurdu.", "", f"TC: {TC} Telefon: {TELEFON}", f"E-posta: {EPOSTA} | {{not}}"]
MODEL_VAR = all((yol / "model.safetensors").exists() for yol in MODEL_YOLLARI)


def bos_model():
    return []  # only the rules work


def eksik_model():
    return None


def yavas_model():
    """A model that takes its time for every part, so that there is something to stop."""
    import torch

    class Yavas:
        config = type("C", (), {"id2label": {0: "O"}})

        def __call__(self, **girdi):
            time.sleep(0.2)
            return type("S", (), {"logits": torch.zeros(1, girdi["input_ids"].shape[1], 1)})

    def ceviri(parca, **_):
        import torch
        return {"input_ids": torch.zeros(1, 1), "offset_mapping": torch.zeros(1, 1, 2, dtype=torch.long)}

    return [(ceviri, Yavas())]


def isaretli(satirlar, degerler):
    """Marks the values in the lines, the way the screen does: [(Tür, değer)]."""
    sonuc = []
    for satir in satirlar:
        satir = belgeler.suslu_gizle(satir)
        for tur, deger in degerler:
            satir = satir.replace(deger, "{" + tur + "|" + deger + "}")
        sonuc.append(satir)
    return sonuc


DEGERLER = [("İsim", AD), ("Kimlik numarası", TC), ("Telefon", TELEFON), ("E-posta", EPOSTA)]


def pdf_yap(yol, sayfalar, sifre=None):
    """sayfalar: one text per page; an empty text gives an empty page."""
    belge = pymupdf.open()
    for yazi in sayfalar:
        sayfa = belge.new_page()
        if yazi:
            sayfa.insert_font(fontname="arial", fontfile="C:/Windows/Fonts/arial.ttf")
            sayfa.insert_text((50, 60), yazi, fontname="arial", fontsize=11)
    ek = {"encryption": pymupdf.PDF_ENCRYPT_AES_256, "user_pw": sifre, "owner_pw": sifre} if sifre else {}
    belge.save(yol, **ek)
    belge.close()


def duz_metin(yol):
    acik = belge_ac(yol)
    belge_kapat(acik)
    return acik["metin"]


class Taban(unittest.TestCase):
    def setUp(self):
        self.gecici = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.addCleanup(self.gecici.cleanup)
        self.klasor = Path(self.gecici.name)
        self.veri = self.klasor / "veri"
        eski = os.environ.get("SAKLI_VERI")
        os.environ["SAKLI_VERI"] = str(self.veri)
        self.addCleanup(lambda: os.environ.__setitem__("SAKLI_VERI", eski) if eski else os.environ.pop("SAKLI_VERI"))

    def dosya(self, ad="belge.txt", satirlar=SATIRLAR):
        yol = self.klasor / ad
        yol.write_text("\n".join(satirlar), encoding="utf-8")
        return str(yol)

    def al(self, yol, **secenek):
        sonuc = belgeler.belge_al(yol, **secenek)
        self.assertTrue(sonuc["tamam"], sonuc)
        return sonuc["id"]

    def beyin(self):
        """All the text the AI could ever read."""
        return {str(y.relative_to(self.veri)): y.read_text(encoding="utf-8")
                for y in (self.veri / "beyin").rglob("*") if y.is_file()}


class HizliMetinTesti(Taban):
    def test_isaret_gidis_donus(self):
        metin = "Şükrü İğde {ek} | ayraç\n\n" + f"TC {TC}\nAdres: Gül Sok.\nNo: 5"
        bas = metin.index("Şükrü")
        adres = metin.index("Gül")
        bulunan = [(bas, bas + 10, "KISI"), (metin.index(TC), metin.index(TC) + 11, "TC"),
                   (adres, adres + len("Gül Sok.\nNo: 5"), "ADRES")]
        satirlar = belgeler.isaretle(metin, bulunan)
        self.assertEqual(satirlar[0], "{İsim|Şükrü İğde} ｛ek｝ | ayraç")
        self.assertEqual(satirlar[1], "")
        self.assertEqual(satirlar[-2:], ["Adres: {Adres|Gül Sok.}", "{Adres|No: 5}"])
        duz, isaretler = belgeler.coz(satirlar)
        self.assertEqual(duz, metin)
        self.assertEqual(isaretler[:2], bulunan[:2])
        self.assertEqual([duz[b:s] for b, s, _ in isaretler[2:]], ["Gül Sok.", "No: 5"])

    def test_diger_uzun_sayi_numara_sayilir(self):
        _, isaretler = belgeler.coz(["{Diğer|AB 1234567} {Diğer|mavi}"])
        self.assertEqual([tur for _, _, tur in isaretler], ["NUMARA", "DIGER"])

    def test_iki_belgede_ayni_kisi_ve_kapat_ac(self):
        bir = self.al(self.dosya("a.txt"))
        iki = self.al(self.dosya("b.txt", [f"Tanık Ayşe Yıldırım, {AD} ile görüştü. {TC}"]))
        ilk = belgeler.onayla(bir, ["d1"], isaretli(SATIRLAR, DEGERLER), [])
        self.assertTrue(ilk["tamam"], ilk)
        self.assertEqual(ilk["etiketler"]["d1"][AD], "İSİM_1")
        satirlar = isaretli([f"Tanık Ayşe Yıldırım, {AD} ile görüştü. {TC}"],
                            [("İsim", "Ayşe Yıldırım"), ("İsim", AD), ("Kimlik numarası", TC)])
        havuz_once = belgeler.havuz_kayitlari("d1")
        onizleme = belgeler.etiketle(iki, "d1", satirlar, [])["etiketler"]
        self.assertEqual(belgeler.havuz_kayitlari("d1"), havuz_once)  # the preview saves nothing
        sonra = belgeler.onayla(iki, ["d1"], satirlar, [])["etiketler"]["d1"]  # the pool is read from disk
        self.assertEqual(sonra, onizleme)
        self.assertEqual((sonra[AD], sonra["Ayşe Yıldırım"], sonra[TC]), ("İSİM_1", "İSİM_2", "TC_1"))
        self.assertEqual(belgeler.etiketle(bir, "", satirlar, [])["etiketler"]["Ayşe Yıldırım"], "İSİM_1")
        for metin in self.beyin().values():
            for _, deger in DEGERLER + [("İsim", "Ayşe Yıldırım")]:
                self.assertNotIn(deger, metin)
        self.assertIn("{not}", "".join(self.beyin().values()))

    def test_son_kapi_yakalar_ve_hicbir_sey_yazilmaz(self):
        kimlik = self.al(self.dosya())
        yarim = isaretli(SATIRLAR, DEGERLER)
        yarim[0] = yarim[0] + " " + AD  # the same name once more, not marked
        sonuc = belgeler.onayla(kimlik, ["d1"], yarim, [])
        self.assertEqual(sonuc, {"tamam": False, "hata": "acik_kaldi", "deger": AD})
        self.assertFalse((self.veri / "beyin").exists())
        self.assertFalse(Path(belgeler.havuz_yolu("d1")).exists())
        self.assertEqual(belgeler.metinler(), {})

    def test_acilan_deger(self):
        kimlik = self.al(self.dosya())
        satirlar = isaretli(SATIRLAR, DEGERLER)
        sonuc = belgeler.onayla(kimlik, ["d1"], satirlar, [TELEFON])
        self.assertTrue(sonuc["tamam"], sonuc)
        self.assertNotIn(TELEFON, sonuc["etiketler"]["d1"])
        metin = self.beyin()[os.path.join("beyin", "dosya_d1", "belgeler", kimlik + ".txt")]
        self.assertIn(TELEFON, metin)
        self.assertNotIn(TC, metin)
        # hidden before, opened now: the pool knows it, but the lawyer opened it on purpose
        self.assertTrue(belgeler.onayla(kimlik, ["d1"], satirlar, [])["tamam"])
        self.assertTrue(belgeler.onayla(kimlik, ["d1"], satirlar, [TELEFON])["tamam"])

    def test_dosyadan_cikarma_ve_silme(self):
        kimlik = self.al(self.dosya())
        satirlar = isaretli(SATIRLAR, DEGERLER)
        self.assertTrue(belgeler.onayla(kimlik, ["d1", "d2"], satirlar, [])["tamam"])
        self.assertEqual(len(self.beyin()), 2)
        self.assertTrue(belgeler.onayla(kimlik, ["d2"], satirlar, [])["tamam"])
        self.assertEqual(list(self.beyin()), [os.path.join("beyin", "dosya_d2", "belgeler", kimlik + ".txt")])
        self.assertTrue(belgeler.dosya_sil("d2")["tamam"])
        self.assertEqual(self.beyin(), {})
        self.assertFalse(Path(belgeler.havuz_yolu("d2")).exists())
        self.assertEqual(belgeler.bilgi_oku(kimlik)["dosyalar"], [])
        self.assertTrue(belgeler.onayla(kimlik, ["d1"], satirlar, [])["tamam"])
        self.assertTrue(belgeler.belge_sil(kimlik)["tamam"])
        self.assertEqual(self.beyin(), {})
        self.assertFalse(Path(belgeler.belge_klasoru(kimlik)).exists())
        self.assertEqual(belgeler.metinler(), {})

    def test_yol_kacmasi(self):
        kimlik = self.al(self.dosya())
        disarida = self.klasor / "kalsin.txt"
        disarida.write_text("x", encoding="utf-8")
        for kotu in ("..", "../..", "a/b", "a\\b", "", "C:", None, 5):
            self.assertFalse(belgeler.belge_sil(kotu)["tamam"])
            self.assertFalse(belgeler.dosya_sil(kotu)["tamam"])
            self.assertFalse(belgeler.metin_yaz(kotu, [])["tamam"])
            self.assertIsNone(belgeler.tarama_isi(kotu))
            self.assertFalse(belgeler.onayla(kotu, ["d1"], [], [])["tamam"])
        for kotu in ("..", "a/b", None):
            self.assertEqual(belgeler.onayla(kimlik, ["d1", kotu], isaretli(SATIRLAR, DEGERLER), [])["hata"], "yazilamadi")
        self.assertFalse((self.veri / "beyin").exists())
        self.assertTrue(disarida.exists())
        self.assertTrue(Path(belgeler.belge_klasoru(kimlik)).exists())

    def test_alma_hatalari_ve_ayni_belge(self):
        yol = self.dosya("Gizli Kisi.txt")
        ilk = belgeler.belge_al(yol)
        self.assertEqual((ilk["ad"], ilk["bicim"], ilk["boyut"]), ("Gizli Kisi", "txt", os.path.getsize(yol)))
        self.assertEqual(belgeler.belge_al(yol), {"tamam": False, "hata": "ayni", "id": ilk["id"]})
        self.assertTrue(belgeler.belge_al(yol, True)["tamam"])
        self.assertNotIn("Gizli", " ".join(os.listdir(belgeler.belge_klasoru(ilk["id"]))))
        for ad, hata in (("a.png", "tur"), ("a.doc", "eski_bicim"), ("a.xls", "eski_bicim")):
            self.assertEqual(belgeler.belge_al(self.dosya(ad))["hata"], hata)
        self.assertEqual(belgeler.belge_al(self.dosya("bos.txt", [""]))["hata"], "bos")
        self.assertEqual(belgeler.belge_al(str(self.klasor / "yok.txt"))["hata"], "bulunamadi")
        buyuk = self.klasor / "buyuk.txt"
        with open(buyuk, "wb") as f:
            f.truncate(belgeler.EN_BUYUK_DOSYA + 1)
        self.assertEqual(belgeler.belge_al(str(buyuk)), {"tamam": False, "hata": "buyuk", "sinir": "50 MB"})


class HizliEskiBelgeTesti(Taban):
    """A value learned from a later document is hidden in the earlier ones of the same file."""

    SATIR = [f"Tanık {AD} dinlendi. TC {TC}"]

    def onayla(self, ad, satirlar, degerler, dosyalar, acik=()):
        kimlik = self.al(self.dosya(ad, satirlar))
        sonuc = belgeler.onayla(kimlik, dosyalar, isaretli(satirlar, degerler), list(acik))
        self.assertTrue(sonuc["tamam"], sonuc)
        return kimlik, sonuc

    def kopya(self, dosya_id, kimlik):
        return self.beyin()[os.path.join("beyin", "dosya_" + dosya_id, "belgeler", kimlik + ".txt")]

    def test_ilk_belgede_acik_kalan_yeni_ad(self):
        eski, _ = self.onayla("a.txt", self.SATIR, [], ["d1"])
        self.assertIn(AD, self.kopya("d1", eski))
        _, sonuc = self.onayla("b.txt", SATIRLAR, DEGERLER, ["d1"])
        yeni_metin = ["Tanık {İsim|" + AD + "} dinlendi. TC {Kimlik numarası|" + TC + "}"]
        self.assertEqual(sonuc["degisen"], {eski: yeni_metin})
        self.assertEqual(sonuc["bakilacak"], [])
        self.assertEqual(sonuc["etiketler"]["d1"][AD], "İSİM_1")
        self.assertEqual(belgeler.metinler()[eski], yeni_metin)
        self.assertEqual(self.kopya("d1", eski), "Tanık [İSİM_1] dinlendi. TC [TC_1]")
        self.assertEqual(self.onayla("c.txt", ["boş"], [], ["d1"])[1]["degisen"], {})

    def test_duzeltilemeyen_eski_belge_soylenir(self):
        eski, _ = self.onayla("a.txt", self.SATIR, [], ["d1"])
        asil = belgeler.gizli_yaz

        def yazamaz(kimlik, hazir):
            if kimlik == eski:
                raise OSError
            asil(kimlik, hazir)

        belgeler.gizli_yaz = yazamaz
        self.addCleanup(setattr, belgeler, "gizli_yaz", asil)
        _, sonuc = self.onayla("b.txt", SATIRLAR, DEGERLER, ["d1"])
        self.assertEqual((sonuc["degisen"], sonuc["bakilacak"]), ({}, [eski]))

    def test_bilerek_acilan_deger_acik_kalir(self):
        eski, _ = self.onayla("a.txt", self.SATIR, [("İsim", AD), ("Kimlik numarası", TC)], ["d1"], [AD])
        _, sonuc = self.onayla("b.txt", SATIRLAR, DEGERLER, ["d1"])
        self.assertEqual(sonuc["degisen"], {})
        self.assertIn(AD, self.kopya("d1", eski))
        self.assertNotIn(TC, self.kopya("d1", eski))

    def test_iki_dosyadaki_belge(self):
        iki_dosyada, _ = self.onayla("a.txt", self.SATIR, [], ["d1", "d2"])
        yalniz_d2, _ = self.onayla("c.txt", [f"Kimlik {TC} burada."], [], ["d2"])
        _, sonuc = self.onayla("b.txt", SATIRLAR, DEGERLER, ["d1"])
        self.assertEqual(set(sonuc["degisen"]), {iki_dosyada, yalniz_d2})  # d2 learns through the shared one
        for dosya_id, kimlik in (("d1", iki_dosyada), ("d2", iki_dosyada), ("d2", yalniz_d2)):
            self.assertNotIn(TC, self.kopya(dosya_id, kimlik))
            self.assertNotIn(AD, self.kopya(dosya_id, kimlik))

    def test_degismeyen_belge_dosyalari_donguye_sokmaz(self):
        dosyalar, cagri = ["d1", "d2", "d3"], []
        self.onayla("a.txt", self.SATIR, DEGERLER, dosyalar)

        def hep_ayni(metin, acik, havuz):
            """The places are found again, but they are all marked already."""
            cagri.append(1)
            if len(cagri) > 100:
                raise KeyboardInterrupt("the files call each other forever")
            return list(metin)

        with mock.patch.object(belgeler, "eksik_isaretler", hep_ayni):
            _, sonuc = self.onayla("b.txt", SATIRLAR, DEGERLER, dosyalar)
        self.assertEqual((sonuc["degisen"], sonuc["bakilacak"]), ({}, []))

    def test_ek_almis_ad_da_gizlenir(self):
        eski, _ = self.onayla("a.txt", [f"Bu kişi {AD}tir."], [], ["d1"])
        self.onayla("b.txt", SATIRLAR, DEGERLER, ["d1"])
        self.assertNotIn(AD, self.kopya("d1", eski))

    def test_taramada_dosya_havuzu(self):
        self.onayla("b.txt", SATIRLAR, DEGERLER, ["d1"])
        sonuc = belgeler.belge_al(self.dosya("a.txt", self.SATIR), False, "d1")
        is_ = belgeler.tarama_isi(sonuc["id"])
        self.assertEqual(belgeler.bilgi_oku(sonuc["id"])["dosyalar"], [])
        self.assertIn("{İsim|" + AD + "}", tarayici.belge_sonucu(is_["yol"], is_["havuzlar"], [])["metin"][0])


class HizliDosyaTesti(Taban):
    """Scanning in this process with the rules only, and the five formats going out."""

    def tara(self, yol):
        return tarayici.belge_sonucu(str(yol), [], [])

    def test_bozuk_sifreli_yazisiz_pdf(self):
        bozuk = self.klasor / "bozuk.pdf"
        bozuk.write_bytes(b"%PDF-1.7 bozuk")
        self.assertEqual(self.tara(bozuk), {"is": "hata", "hata": "bozuk"})
        sifreli, yazisiz = self.klasor / "s.pdf", self.klasor / "y.pdf"
        pdf_yap(sifreli, ["gizli"], sifre="1234")
        self.assertEqual(self.tara(sifreli), {"is": "hata", "hata": "sifreli"})
        pdf_yap(yazisiz, ["", ""])
        self.assertEqual(self.tara(yazisiz), {"is": "hata", "hata": "yazi_yok"})
        ofis = self.klasor / "o.docx"
        ofis.write_bytes(tarayici.SIFRELI_OFIS + bytes(100))
        self.assertEqual(self.tara(ofis), {"is": "hata", "hata": "sifreli"})
        kimlik = self.al(str(yazisiz))
        olay = belgeler.sonuc_isle({"is": "hata", "id": kimlik, "hata": "yazi_yok"})
        self.assertEqual(olay, {"olay": "hata", "id": kimlik, "hata": "yazi_yok"})
        self.assertFalse(Path(belgeler.belge_klasoru(kimlik)).exists())  # the copy is gone

    def test_kismen_yazisiz_pdf_ve_sayfa_siniri(self):
        yol = self.klasor / "k.pdf"
        pdf_yap(yol, [f"Sayfa bir TC {TC}", "", "Sayfa uc"])
        sonuc = self.tara(yol)
        self.assertEqual((sonuc["sayfa"], sonuc["bosSayfalar"]), (3, [2]))
        self.assertEqual(len(sonuc["sayfalar"]), len(sonuc["metin"]))
        self.assertEqual(sonuc["sayfalar"][:3], [1, 1, 3])  # the empty page is an empty line
        self.assertIn("{Kimlik numarası|" + TC + "}", sonuc["metin"][0])
        cok = self.klasor / "c.pdf"
        pdf_yap(cok, [""] * (tarayici.EN_COK_SAYFA + 1))
        self.assertEqual(self.tara(cok)["hata"], "buyuk")

    def test_onceki_belgenin_havuzu_aramada_kullanilir(self):
        yol = self.dosya("h.txt", [f"Sonra {AD} geldi."])
        havuz = [("[İSİM_1]", "KISI", "murat karacelik", AD)]
        self.assertEqual(tarayici.belge_sonucu(yol, [havuz], [])["metin"], ["Sonra {İsim|" + AD + "} geldi."])

    def indir(self, yol, degerler):
        kimlik = self.al(str(yol))
        sonuc = self.tara(yol)
        self.assertEqual(sonuc["is"], "bitti", sonuc)
        satirlar = sonuc["metin"]
        satirlar = [s.replace(AD, "{İsim|" + AD + "}") if "{İsim|" not in s else s for s in satirlar]
        hedef = self.klasor / "cikti"
        hedef.mkdir(exist_ok=True)
        onerilen = []

        def yer_sor(ad, uzanti):
            onerilen.append(ad)
            return str(hedef / ad)

        cevap = belgeler.belge_indir(kimlik, "d1", satirlar, [], yer_sor)
        self.assertTrue(cevap.get("tamam"), cevap)
        self.assertRegex(onerilen[0], r"^belge_\d+_gizli\.\w+$")
        yazilan = duz_metin(hedef / cevap["ad"])
        for deger in degerler:
            self.assertNotIn(deger, yazilan)
        self.assertIn("İSİM_1", yazilan)
        self.assertFalse([a for a in os.listdir(belgeler.belge_klasoru(kimlik)) if a.startswith("kopya")])
        self.assertEqual(belgeler.belge_indir(kimlik, "d1", satirlar, [], lambda a, u: None),
                         {"tamam": False, "vazgecildi": True})

    def test_bes_bicim_indirilir(self):
        satirlar = [f"Davacı {AD}", f"TC: {TC}", f"E-posta: {EPOSTA}"]
        degerler = [AD, TC, EPOSTA]
        self.indir(self.dosya("a.txt", satirlar), degerler)
        word = docx.Document()
        for satir in satirlar:
            word.add_paragraph(satir)
        word.save(self.klasor / "a.docx")
        self.indir(self.klasor / "a.docx", degerler)
        kitap = openpyxl.Workbook()
        kitap.active.append(["Ad Soyad", "TC", "E-posta"])
        kitap.active.append([AD, TC, EPOSTA])
        kitap.save(self.klasor / "a.xlsx")
        self.indir(self.klasor / "a.xlsx", degerler)
        with open(self.klasor / "a.csv", "w", encoding="utf-8-sig", newline="") as f:
            csv.writer(f, delimiter=";").writerows([["Ad Soyad", "TC", "E-posta"], [AD, TC, EPOSTA]])
        self.indir(self.klasor / "a.csv", degerler)
        pdf_yap(self.klasor / "a.pdf", ["\n".join(satirlar)])
        self.indir(self.klasor / "a.pdf", degerler)

    def test_indirmede_acik_kalan_yazilmaz(self):
        kimlik = self.al(self.dosya())
        yarim = isaretli(SATIRLAR, DEGERLER)
        yarim[0] += " " + AD
        sonuc = belgeler.belge_indir(kimlik, "d1", yarim, [], lambda a, u: self.fail("soru sorulmamalı"))
        self.assertEqual(sonuc["hata"], "acik_kaldi")


class HizliSurecTesti(Taban):
    """The separate scan process."""

    def ac(self, yukle):
        self.mesajlar = queue.Queue()
        tara = tarayici.Tarayici(self.mesajlar.put, yukle)
        self.addCleanup(tara.kapat)
        tara.baslat()
        return tara

    def bekle(self, sart, sure=30):
        son = time.monotonic() + sure
        while True:
            mesaj = self.mesajlar.get(timeout=max(0.1, son - time.monotonic()))
            if sart(mesaj):
                return mesaj

    def test_tarama_olaylari_ve_surecin_olmesi(self):
        tara = self.ac(bos_model)
        self.bekle(lambda m: m.get("durum") == "hazir")
        kimlik = self.al(self.dosya())
        tara.ekle(belgeler.tarama_isi(kimlik))
        sonuc = self.bekle(lambda m: m["is"] in ("bitti", "hata"))
        olay = belgeler.sonuc_isle(sonuc)
        self.assertEqual(olay["olay"], "bitti")
        self.assertEqual((olay["sayfa"], olay["bosSayfalar"], set(olay["sayfalar"])), (None, [], {None}))
        self.assertIn("{Telefon|" + TELEFON + "}", olay["metin"][2])
        self.assertEqual(belgeler.metinler()[kimlik], olay["metin"])
        tara._surec.kill()
        tara._surec.join()
        tara.ekle(belgeler.tarama_isi(kimlik))
        self.assertEqual(self.bekle(lambda m: m["is"] in ("bitti", "hata"))["hata"], "tarama")
        self.assertEqual(tara.durum, "hata")
        tara.ekle(belgeler.tarama_isi(kimlik), yeniden=True)
        self.assertEqual(self.bekle(lambda m: m["is"] in ("bitti", "hata"))["is"], "bitti")
        self.assertEqual(tara.durum, "hazir")
        self.assertTrue(Path(belgeler.belge_klasoru(kimlik)).exists())  # "tarama" keeps the copy
        surec = tara._surec
        tara.kapat()
        self.assertFalse(surec.is_alive())

    def test_durdurma(self):
        tara = self.ac(yavas_model)
        uzun = self.al(self.dosya("u.txt", ["Uydurma bir satır yazısı burada duruyor."] * 3000))
        kisa = self.al(self.dosya("k.txt", ["kısa"]))
        tara.ekle(belgeler.tarama_isi(uzun))
        tara.ekle(belgeler.tarama_isi(kisa))
        self.bekle(lambda m: m["is"] == "ilerleme")
        basla = time.monotonic()
        tara.durdur(uzun)
        sonuc = self.bekle(lambda m: m["is"] in ("bitti", "hata"))
        self.assertEqual(sonuc["id"], kisa)  # nothing comes for the stopped one
        self.assertLess(time.monotonic() - basla, 5)
        self.assertTrue(belgeler.belge_sil(uzun)["tamam"])

    def test_kisa_metin_belge_taranirken_araya_girer(self):
        tara = self.ac(yavas_model)
        with self.assertRaisesRegex(tarayici.TaramaHatasi, "hazir_degil"):
            tara.metin_tara(f"TC {TC}")
        self.bekle(lambda m: m.get("durum") == "hazir")
        havuz = [("[İSİM_1]", "KISI", "murat karacelik", AD)]
        uzun = self.al(self.dosya("u.txt", ["Uydurma bir satır yazısı burada duruyor."] * 800))
        tara.ekle(belgeler.tarama_isi(uzun))
        self.bekle(lambda m: m["is"] == "ilerleme")
        basla = time.monotonic()
        satirlar = tara.metin_tara(f"{AD} {{x}}\nTC\u00a0{TC}", [havuz])
        self.assertLess(time.monotonic() - basla, 3)
        self.assertEqual(satirlar, ["{İsim|" + AD + "} ｛x｝", "TC\u00a0{Kimlik numarası|" + TC + "}"])
        sonuc = self.bekle(lambda m: m["is"] in ("bitti", "hata"))
        self.assertEqual((sonuc["is"], len(sonuc["metin"])), ("bitti", 800))  # the document goes on
        self.assertEqual(tara.metin_tara(f"TC {TC}"), ["TC {Kimlik numarası|" + TC + "}"])  # also when idle
        tara._surec.kill()
        tara._surec.join()
        with self.assertRaisesRegex(tarayici.TaramaHatasi, "tarama"):
            tara.metin_tara("Deneme")
        self.bekle(lambda m: m.get("durum") == "hazir")  # a new process was started
        self.assertEqual(tara.metin_tara("Deneme"), ["Deneme"])

    def test_eksik_model(self):
        tara = self.ac(eksik_model)
        self.bekle(lambda m: m.get("durum") == "eksik")
        tara.ekle({"id": "b1", "yol": self.dosya(), "havuzlar": []})
        self.assertEqual(self.bekle(lambda m: m["is"] != "durum"), {"is": "hata", "id": "b1", "hata": "tarama"})

    def test_ana_surec_oldurulunce_tarama_sureci_kalmaz(self):
        kod = ("import time\nfrom uygulama import tarayici\nfrom uygulama.testler.test_belgeler import bos_model\n"
               "if __name__ == '__main__':\n"
               "    t = tarayici.Tarayici(lambda m: None, bos_model)\n    t.baslat()\n"
               "    while t.durum != 'hazir':\n        time.sleep(0.05)\n"
               "    print(t._surec.pid, flush=True)\n    time.sleep(60)\n")
        betik = self.klasor / "ana_deneme.py"
        betik.write_text(kod, encoding="utf-8")
        ana = subprocess.Popen([sys.executable, str(betik)], stdout=subprocess.PIPE, text=True,
                               env={**os.environ, "PYTHONPATH": str(PROJE)})
        self.addCleanup(ana.stdout.close)
        cocuk = psutil.Process(int(ana.stdout.readline()))
        ana.kill()
        ana.wait()
        cocuk.wait(timeout=10)
        self.assertFalse(cocuk.is_running())


class HizliKopruTesti(Taban):
    def test_kopru_yalniz_sozlesmedeki_adlari_gosterir(self):
        from uygulama.ana import Kopru
        kopru = Kopru()
        adlar = {ad for ad in dir(kopru) if not ad.startswith("_")}
        self.assertEqual(adlar, {"pencere", "buyuk_mu", "oku", "yaz", "klasor_ac", "belge_sec", "birakilanlar", "belge_al",
                                 "tarama_durdur", "belge_sil", "tarama_yeniden", "metinler", "metin_yaz", "etiketle",
                                 "onayla", "dosya_sil", "belge_indir", "hazirlik", "mesaj_hazirla", "sohbet_gonder",
                                 "sohbet_durdur", "sohbet_sil", "sohbet_ozetle", "istek_sonucu", "claude_durumu",
                                 "claude_baglan", "sohbet_csv", "degisiklik_listesi", "degisiklik_geri_al", "duzenlenmis_indir", "taslak_indir",
                                 "birlestirme_geri_al", "ogrenilen_listesi", "ogrenilen_yaz", "ogrenilen_sil",
                                 "resim_sec", "resim_al", "resim_oku", "resim_sil", "resim_izni", "baglanti_ac",
                                 "hatirlatma_durumu", "kutuphane_oku", "kutuphane_yaz", "kutuphane_sil",
                                 "kutuphane_sec", "taslak_yaz", "taslak_adi", "taslak_surumleri",
                                 "taslak_surume_don", "taslak_farki", "taslak_al", "taslak_word_indir"})
        self.assertEqual(kopru.hazirlik(), {"durum": "yukleniyor"})
        kopru._birakildi({"dataTransfer": {"files": [{"name": "a.txt", "pywebviewFullPath": "C:\\x\\a.txt"}]}})
        self.assertEqual(kopru.birakilanlar(["a.txt", "b%20.txt"]),
                         {"yollar": ["C:\\x\\a.txt"], "bulunamayan": ["b%20.txt"]})


@unittest.skipUnless(MODEL_VAR, "modeller yok")
class GercekModelTesti(Taban):
    def test_dava_dosyasi_uctan_uca(self):
        mesajlar = queue.Queue()
        tara = tarayici.Tarayici(mesajlar.put)
        self.addCleanup(tara.kapat)
        basla = time.monotonic()
        tara.baslat()
        self.assertEqual(mesajlar.get(timeout=30)["durum"], "yukleniyor")
        self.assertEqual(mesajlar.get(timeout=120)["durum"], "hazir")
        print(f"\nmodel yükleme {time.monotonic() - basla:.1f} sn", flush=True)
        surec = psutil.Process(tara._surec.pid)
        degerler = set()
        for yol in sorted(DAVA.iterdir()):
            kimlik = self.al(str(yol))
            bilgi = belgeler.bilgi_oku(kimlik)
            bilgi["dosyalar"] = ["d1"]  # so that the scan also looks for what the file already hides
            belgeler.bilgi_yaz(kimlik, bilgi)
            basla = time.monotonic()
            tara.ekle(belgeler.tarama_isi(kimlik))
            mesaj = mesajlar.get(timeout=120)
            while mesaj["is"] == "ilerleme":
                mesaj = mesajlar.get(timeout=120)
            self.assertEqual(mesaj["is"], "bitti", mesaj)
            print(f"{yol.suffix} {sum(map(len, mesaj['metin']))} harf, tarama {time.monotonic() - basla:.1f} sn", flush=True)
            sonuc = belgeler.onayla(kimlik, ["d1"], mesaj["metin"], [])
            self.assertTrue(sonuc["tamam"], sonuc.get("hata"))  # the value itself is not printed
            degerler |= set(sonuc["etiketler"]["d1"])
            hedef = self.klasor / ("indirilen_" + kimlik + yol.suffix)
            indirme = belgeler.belge_indir(kimlik, "d1", mesaj["metin"], [], lambda ad, uzanti: str(hedef))
            self.assertTrue(indirme.get("tamam"), indirme.get("hata"))
        bellek = surec.memory_info()
        print(f"tarama süreci belleği {bellek.rss / 1e9:.1f} GB, en çok {bellek.peak_wset / 1e9:.1f} GB", flush=True)
        metin = "\n".join(self.beyin().values())
        acik = [d for d in degerler if re.search(r"(?<!\w)" + re.escape(belgeler.suslu_ac(d)) + r"(?!\w)", metin)]
        self.assertEqual(len(self.beyin()), 5)
        self.assertEqual(len(acik), 0, f"{len(acik)} / {len(degerler)} değer beyin/ altında açık")


if __name__ == "__main__":
    unittest.main()
