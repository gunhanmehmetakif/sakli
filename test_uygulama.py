"""Tests of the desktop app. Start: python -m unittest test_uygulama
Everything is written to a temporary folder. The AI, the models and the key store are fake."""
import base64
import csv
import inspect
import json
import random
import re
import tempfile
import threading
import time
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import docx
import pymupdf

import belge
import kayit
import maskeleme
import sohbet
import taslak
import uygulama
import veritabani
import yapay_zeka
from api import Api
from belge import belge_ac, belge_kapat, gizli_kaydet
from kurallar import kuralla_bul
from maskeleme import bilinenleri_ekle, bos_havuz, elle_ekle, etiketle
from risk import GONDERILEBILIR, GONDERME, KONTROL_ET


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
        self.assertIsNone(sohbet.son_kapi("Tel 0555 000 00 01 ve 5550000001x", havuz,
                                          [("TELEFON", "0555 000 00 01")]))

    def test_kisa_numara_rakam_siniri(self):
        havuz = bos_havuz()
        etiketle("123", [(0, 3, "NUMARA")], havuz)
        self.assertEqual(bilinenleri_ekle("Tutar 12345 TL", [], havuz), [])
        self.assertIsNone(sohbet.son_kapi("Tutar 12345 TL", havuz))


ISIMLER = ("Elif Demir", "Ali Kaya", "Elif Kaya", "Ece Su", "Can Su", "Elif")


def sahte_tarama(metin, modeller, ilerleme=None):
    """The rules are real; the fake model knows a few names."""
    bulunan = kuralla_bul(metin)
    for isim in ISIMLER:
        bulunan = elle_ekle(metin, bulunan, isim)
    return [b for b in bulunan if metin[b[0]:b[1]] != "elif"]  # it does not know small letters


class UygulamaTesti(unittest.TestCase):
    """Every test starts with an empty temporary folder."""

    def setUp(self):
        gecici = tempfile.TemporaryDirectory()
        self.addCleanup(gecici.cleanup)
        self.klasor = Path(gecici.name)
        for hedef, ad, yeni in ((veritabani, "YEREL", self.klasor / "yerel"),
                                (kayit, "KAYIT_DOSYASI", self.klasor / "veri" / "kayitlar.csv"),
                                (belge, "belge_tara", sahte_tarama), (sohbet, "belge_tara", sahte_tarama),
                                (yapay_zeka, "keyring", SahteKasa())):
            yama = patch.object(hedef, ad, yeni)
            yama.start()
            self.addCleanup(yama.stop)
        taslak.TASLAKLAR.clear()
        self.api = self.api_ac()

    def api_ac(self):
        api = Api()
        api._modeller, api._model_durumu = ["sahte"], "hazir"
        api._modeller_bitti.set()
        self.olaylar = []
        api._olay = lambda ad, veri: self.olaylar.append((ad, veri))
        return api

    def al(self, cevap):
        self.assertTrue(cevap["ok"], cevap)
        json.dumps(cevap)  # the screen gets JSON
        return cevap["veri"]

    def hata(self, cevap):
        self.assertFalse(cevap["ok"], cevap)
        return cevap["hata"]

    def tara(self, metin, ad="a.txt"):
        taslak_id = self.al(self.api.dosya_yukle(ad, base64.b64encode(metin.encode()).decode()))["taslak_id"]
        return self.al(self.api.belge_tara(taslak_id))

    def onayla(self, metin, ad="a.txt"):
        return self.al(self.api.belge_onayla(self.tara(metin, ad)["taslak_id"], "Satış"))

    def gizli_metin(self, no):
        return (veritabani.YEREL / "belgeler" / str(no) / "sansurlu.txt").read_text(encoding="utf-8")

    def tablo(self, komut):
        with veritabani.baglan() as bag:
            return [tuple(s) for s in bag.execute(komut)]


class SahteKasa:
    """In place of the Windows key store."""
    errors = yapay_zeka.keyring.errors

    def __init__(self):
        self.anahtarlar = {}

    def get_password(self, kasa, ad):
        return self.anahtarlar.get(ad)

    def set_password(self, kasa, ad, anahtar):
        self.anahtarlar[ad] = anahtar

    def delete_password(self, kasa, ad):
        if ad not in self.anahtarlar:
            raise self.errors.PasswordDeleteError()
        del self.anahtarlar[ad]


class HavuzTestleri(UygulamaTesti):
    def test_ayni_deger_her_belgede_ayni_numara(self):
        self.onayla("Ali Kaya geldi. Elif Demir aradı.")
        self.onayla("ELİF DEMİR ve Ece Su. Elif sordu.")
        self.assertEqual(self.gizli_metin(1), "[İSİM_1] geldi. [İSİM_2] aradı.")
        self.assertEqual(self.gizli_metin(2), "[İSİM_2_YAZIM_2] ve [İSİM_3]. [İSİM_2_AD] sordu.")
        self.assertEqual(self.tablo("SELECT deger FROM etiketler WHERE etiket = '[İSİM_2]'"), [("Elif Demir",)])

    def test_yazim_numarasi_ortak_ilerler(self):
        havuz = bos_havuz()
        etiketle("Elif Demir", [(0, 10, "KISI")], havuz)
        self.assertEqual(etiketle("ELİF DEMİR", [(0, 10, "KISI")], havuz)[0], [(0, 10, "[İSİM_1_YAZIM_2]")])
        self.assertEqual(etiketle("elif demir", [(0, 10, "KISI")], havuz)[0], [(0, 10, "[İSİM_1_YAZIM_3]")])
        self.assertEqual(etiketle("ELİF DEMİR", [(0, 10, "KISI")], havuz)[0], [(0, 10, "[İSİM_1_YAZIM_2]")])

    def test_tek_ad_baska_belgeye_baglanmaz(self):
        self.onayla("Elif Demir aradı.")
        self.onayla("Elif aradı.")
        self.assertEqual(self.gizli_metin(2), "[İSİM_2] aradı.")

    def test_bilinen_degerler_belgede_aranir(self):
        havuz = bos_havuz()
        etiketle("Umut Er, Anka AŞ", [(0, 7, "KISI"), (9, 16, "KURUM")], havuz)
        etiketle("Umut Er, Umut", [(0, 7, "KISI"), (9, 13, "KISI")], havuz)
        self.assertEqual(bilinenleri_ekle("Umut Er, Anka AŞ, Umut, UMUT ER, Umut Eren", [], havuz),
                         [(0, 7, "KISI"), (9, 16, "KURUM"), (24, 31, "KISI")])
        with veritabani.baglan() as bag:
            veritabani.etiketleri_kaydet(bag, havuz["yeni"])
        t = self.tara("Dün Anka AŞ aradı")  # the fake model does not know this company
        self.assertEqual([(b["etiket"], b["elle"]) for b in t["bulgular"]], [("[KURUM_1]", False)])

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

    def test_unvanli_ad_kapida_ve_mesajda(self):
        havuz = bos_havuz()
        etiketle("Av. Umut Yalçın, Ece Hanım", [(0, 15, "KISI"), (17, 26, "KISI")], havuz)
        self.assertEqual(sohbet.son_kapi("umut yalçın geldi", havuz), "[İSİM_1]")
        self.assertIsNone(sohbet.son_kapi("Ece Hanım geldi", havuz))  # not a full name
        self.assertEqual(sohbet.mesaji_sansurle("Umut Yalçın ve Umut Bey", [(0, 11, "KISI"), (15, 23, "KISI")], havuz), "[İSİM_1] ve [İSİM_1]")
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
        self.assertEqual(sohbet.son_kapi("ali@ornek.com", havuz), "[EPOSTA_1]")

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

    def test_ayni_adli_iki_kisi(self):
        self.onayla("Elif Demir aradı.", "ilk.txt")
        t = self.tara("Elif Demir ve ELİF DEMİR ödedi.")
        self.assertEqual((len(t["bulgular"]), t["bulgular"][0]["adet"], t["bulgular"][0]["diger_belgeler"]), (1, 2, ["ilk.txt"]))
        t = self.al(self.api.kisi_ayir(t["taslak_id"], t["bulgular"][0]["id"]))
        self.assertEqual((t["bulgular"][0]["etiket"], t["bulgular"][0]["diger_belgeler"]), ("[İSİM_2]", []))
        self.al(self.api.belge_onayla(t["taslak_id"], "Satış"))
        self.assertEqual(self.gizli_metin(2), "[İSİM_2] ve [İSİM_2_YAZIM_2] ödedi.")
        self.onayla("Elif Demir")  # nobody separated this one: the first person
        self.assertEqual(self.gizli_metin(3), "[İSİM_1]")
        self.assertEqual([(o["etiket"], o["belgeler"]) for o in self.al(self.api.isim_oner("elif"))],
                         [("[İSİM_1]", ["ilk.txt", "a.txt"]), ("[İSİM_2]", ["a.txt"])])


class TaslakTestleri(UygulamaTesti):
    def test_iki_acik_taslak_cakismaz(self):
        bir, iki = self.tara("Ali Kaya geldi."), self.tara("Ece Su geldi.")
        self.assertEqual([t["bulgular"][0]["etiket"] for t in (bir, iki)], ["[İSİM_1]", "[İSİM_1]"])  # only a preview
        self.assertEqual(self.tablo("SELECT * FROM etiketler"), [])
        self.al(self.api.belge_onayla(iki["taslak_id"], "Satış"))
        self.al(self.api.belge_onayla(bir["taslak_id"], "Satış"))
        self.assertEqual(self.tablo("SELECT etiket, deger FROM etiketler"), [("[İSİM_1]", "Ece Su"), ("[İSİM_2]", "Ali Kaya")])
        self.assertEqual(self.gizli_metin(2), "[İSİM_2] geldi.")

    def test_onay_yarida_kalirsa_iz_kalmaz(self):
        self.onayla("Ali Kaya")
        eski_csv = kayit.KAYIT_DOSYASI.read_bytes()
        t = self.tara("Ece Su")

        def yaz_ve_patla(*girdiler):
            with open(kayit.KAYIT_DOSYASI, "a", encoding="utf-8") as f:
                f.write("yarim")
            raise PermissionError
        for hedef, ad, yan_etki in ((taslak, "sansurlu_yaz", RuntimeError), (kayit, "kayit_ekle", yaz_ve_patla)):
            with patch.object(hedef, ad, side_effect=yan_etki):
                self.hata(self.api.belge_onayla(t["taslak_id"], "Satış"))
            self.assertEqual([k.name for k in (veritabani.YEREL / "belgeler").iterdir()], ["1"])
            self.assertEqual(kayit.KAYIT_DOSYASI.read_bytes(), eski_csv)
            self.assertEqual(len(self.tablo("SELECT * FROM etiketler")), 1)
            self.assertEqual(len(self.al(self.api.belgeler())), 1)
        self.assertEqual(self.al(self.api.belge_onayla(t["taslak_id"], "Satış"))["no"], 2)  # the draft is still there
        self.hata(self.api.belge_onayla(t["taslak_id"], "Satış"))  # second click

    def test_ac_kapat_ve_kelime_ekleme(self):
        t = self.tara("Ali Kaya, TC 10000000146, Anka Projesi")
        self.assertEqual(t["risk"]["puan"], 45)
        kisi = next(b for b in t["bulgular"] if b["tur"] == "KISI")
        t = self.al(self.api.bulgu_degistir(t["taslak_id"], kisi["id"], False))
        self.assertEqual(t["risk"]["puan"], 40)
        self.assertIn("bulunamadı", self.hata(self.api.kelime_ekle(t["taslak_id"], "yok", "DIGER")))
        self.hata(self.api.kelime_ekle(t["taslak_id"], "Anka", "YANLIS"))
        t = self.al(self.api.kelime_ekle(t["taslak_id"], "anka projesi", "DIGER"))
        self.assertEqual([(b["tur"], b["elle"]) for b in t["bulgular"]], [("KISI", False), ("TC", False), ("DIGER", True)])
        self.assertEqual("".join(p.get("metin") or p["gercek"] for p in t["parcalar"]), "Ali Kaya, TC 10000000146, Anka Projesi")
        belge = self.al(self.api.belge_onayla(t["taslak_id"], "Satış"))
        self.assertEqual(self.gizli_metin(1), "Ali Kaya, TC [TC_1], [DİĞER_1]")
        self.assertEqual(belge["bulgu_sayisi"], 2)
        self.assertEqual(self.tablo("SELECT * FROM etiketler WHERE tur = 'KISI'"), [])  # an opened value is not kept

    def test_word_ve_pdf(self):
        self.onayla("Ali Kaya")
        word = docx.Document()
        word.add_paragraph("Ece Su ve Ali Kaya")
        word.core_properties.author = "Ece Su"
        word.save(self.klasor / "Ece Su.docx")
        pdf = pymupdf.open()
        pdf.new_page().insert_text((50, 80), "Ali Kaya, TC 10000000146")
        pdf.save(self.klasor / "Ali Kaya.pdf")
        for no, dosya in ((2, "Ece Su.docx"), (3, "Ali Kaya.pdf")):
            self.api._pencere = SimpleNamespace(create_file_dialog=lambda *a, **k: (str(self.klasor / dosya),))
            taslak_id = self.al(self.api.dosya_sec())[0]["taslak_id"]
            self.al(self.api.belge_tara(taslak_id))
            self.al(self.api.belge_onayla(taslak_id, "Satış"))
            uzanti = Path(dosya).suffix
            klasor = veritabani.YEREL / "belgeler" / str(no)
            self.assertEqual({d.name for d in klasor.iterdir()}, {f"orijinal{uzanti}", f"sansurlu{uzanti}", "sansurlu.txt"})
            self.assertEqual((klasor / f"orijinal{uzanti}").read_bytes(), (self.klasor / dosya).read_bytes())
            acik = taslak.belge_ac(klasor / f"sansurlu{uzanti}")
            self.assertIn("[İSİM_1]", acik["metin"])
            self.assertNotIn("Kaya", acik["metin"])
            taslak.belge_kapat(acik)
            self.assertEqual(taslak.sansurlu_dosya(no)[1], f"Belge_{no}{uzanti}")
        self.assertEqual(list(taslak.gecici_klasor().iterdir()), [])
        self.assertEqual(docx.Document(veritabani.YEREL / "belgeler" / "2" / "sansurlu.docx").core_properties.author, "")

    def test_yanlis_dosyalar(self):
        self.hata(self.api.dosya_yukle("a.exe", "YQ=="))
        self.hata(self.api.dosya_yukle("a.txt", "%%%"))
        self.assertIn("20 MB", self.hata(self.api.dosya_yukle("a.txt", "A" * (28 * 1024 * 1024))))
        bos = self.al(self.api.dosya_yukle("a.txt", ""))
        self.assertIn("okunabilir yazı yok", self.hata(self.api.belge_tara(bos["taslak_id"])))
        self.hata(self.api.belge_onayla(bos["taslak_id"], "Satış"))
        self.al(self.api.taslak_iptal(bos["taslak_id"]))

    def test_belge_silinir_numarasi_geri_gelmez(self):
        self.onayla("Ali Kaya")
        self.al(self.api.belge_sil(1))
        self.assertFalse((veritabani.YEREL / "belgeler" / "1").exists())
        kayit.KAYIT_DOSYASI.unlink()
        self.assertEqual(self.onayla("Ali Kaya")["no"], 2)
        self.assertEqual(self.gizli_metin(2), "[İSİM_1]")


class SohbetTesti(UygulamaTesti):
    """A chat with a fake AI. self.giden: what was sent."""

    def setUp(self):
        super().setUp()
        veritabani.ayar_yaz("claude_cli", "1")
        self.giden, self.cevap = [], ["Merhaba [İSİ", "M_1]", " nasıl?"]
        yama = patch.object(yapay_zeka, "claude_sor", self.sahte_sor)
        yama.start()
        self.addCleanup(yama.stop)
        yama = patch.object(sohbet, "OLAY_ARASI", 0)
        yama.start()
        self.addCleanup(yama.stop)

    def sahte_sor(self, model, mesajlar, dur, parca_geldi):
        bloklar = yapay_zeka.claude_bloklari(mesajlar)
        self.giden.append("\n\n".join(b["text"] for b in bloklar if b["type"] == "text"))
        self.gorseller = [base64.b64decode(b["source"]["data"]) for b in bloklar if b["type"] == "image"]
        for parca in self.cevap:
            parca_geldi(parca)

    def gonder(self, metin, belgeler=(), sohbet_id=None):
        return self.api.mesaj_gonder(sohbet_id, metin, list(belgeler), "claude_cli", "haiku")

    def bekle(self):
        for bilgi in list(sohbet.SURENLER.values()):
            bilgi["is"].join(5)


class SohbetTestleri(SohbetTesti):
    def test_mesaj_ve_belge_sansurlu_gider(self):
        self.onayla("Elif Demir, tel 0555 000 00 01", "Elif Demir dosyası.txt")
        sonuc = self.al(self.gonder("elif demir'in 05550000001 numarası ve Ece Su? [İSİM_1_SOYAD] kim, Elif nerede?", [1]))
        self.bekle()
        self.assertIn("Belge_1:\n<belge>\n[İSİM_1], tel [TELEFON_1]\n</belge>", self.giden[0])
        self.assertIn("[İSİM_1]'in [TELEFON_1] numarası ve [İSİM_2]? [İSİM_1_SOYAD] kim, [İSİM_1_AD] nerede?", self.giden[0])
        for acik in ("Elif", "elif", "Demir", "0555", "Ece", "dosyası.txt"):
            self.assertNotIn(acik, self.giden[0])
        mesajlar = self.al(self.api.sohbet_getir(sonuc["sohbet_id"]))["mesajlar"]
        self.assertEqual([(m["kim"], m["durum"], m["belgeler"]) for m in mesajlar], [("kullanici", "tamam", [1]), ("yapay_zeka", "tamam", [])])
        self.assertEqual((mesajlar[1]["id"], mesajlar[1]["parcalar"][1]["gercek"]), (sonuc["cevap_id"], "Elif Demir"))
        self.al(self.gonder("Devam et", [], sonuc["sohbet_id"]))
        self.bekle()
        self.assertEqual(self.giden[1].count("<belge>"), 1)
        self.assertIn("Merhaba [İSİM_1] nasıl?", self.giden[1])

    def test_ekran_gercek_adla_ve_dogru_ekle_gosterir(self):
        self.onayla("Ali Kaya")
        self.cevap = ["[İSİM_1]'in evi"]
        sonuc = self.al(self.gonder("Ali Kaya'nın evi nerede?", [1]))
        self.bekle()
        sohbet_ = self.al(self.api.sohbet_getir(sonuc["sohbet_id"]))
        self.assertEqual(sohbet_["mesajlar"][1]["parcalar"][1], {"metin": "'nın evi"})
        self.assertEqual([sohbet_["baslik"], self.al(self.api.sohbetler())[0]["baslik"]], ["Ali Kaya'nın evi nerede?"] * 2)

    def test_csv_isaretsiz_duz_yazi(self):
        self.assertEqual(sohbet.duz_yazi("**Özet:**\n- bir\n- iki - üç"), "Özet:\n• bir\n• iki - üç")

    def test_akista_yarim_etiket_gitmez(self):
        self.onayla("Elif Demir")
        self.al(self.gonder("Selam", [1]))
        self.bekle()
        parcalar = [veri["parcalar"] for ad, veri in self.olaylar if ad == "cevap_parca"]
        self.assertEqual(parcalar[0], [{"metin": "Merhaba "}])
        self.assertEqual(parcalar[1][1]["etiket"], "[İSİM_1]")
        self.assertEqual(self.olaylar[-1][0], "cevap_bitti")
        self.assertEqual(sohbet.yarim_etiketi_kes("a [b] c ["), "a [b] c ")

    def test_belirsiz_isim_secilmez(self):
        self.onayla("Elif Demir")
        t = self.tara("Elif Demir")
        self.al(self.api.kisi_ayir(t["taslak_id"], t["bulgular"][0]["id"]))
        self.al(self.api.belge_onayla(t["taslak_id"], "Satış"))
        for metin in ("Elif Demir nerede?", "Elif nerede?"):
            self.assertIn("[İSİM_1], [İSİM_2]", self.hata(self.gonder(metin)))
        self.assertEqual((self.giden, self.al(self.api.sohbetler())), ([], []))
        self.al(self.gonder("[İSİM_2] nerede?"))
        self.bekle()
        self.assertIn("[İSİM_2] nerede?", self.giden[0])

    def test_son_kapi(self):
        with patch.object(belge, "belge_tara", lambda *girdiler: []):  # everything is missed
            self.onayla("ELİF  Demirin parası, 0 (555) 000-00-01, TR330006100519786457841326, 10000000146")
        self.assertEqual(sohbet.son_kapi(self.gizli_metin(1), bos_havuz()), None)
        self.onayla("Elif Demir")
        self.assertIn("Belge_1 (a.txt) içinde [İSİM_1]", self.hata(self.gonder("Özetle", [1])))
        self.assertEqual((self.giden, self.al(self.api.sohbetler())), ([], []))
        for tur, deger in (("TELEFON", "+90 555 000 00 01"), ("IBAN", "TR33 0006 1005 1978 6457 8413 26"), ("TC", "100 000 001 46")):
            havuz = bos_havuz()
            etiketle(deger, [(0, len(deger), tur)], havuz)
            self.assertEqual(sohbet.son_kapi(self.gizli_metin(1), havuz), f"[{tur}_1]")

    def kapida_ac(self, metin):
        """Scan, open the first finding on purpose, approve. Return the opened finding."""
        t = self.tara(metin)
        t = self.al(self.api.bulgu_degistir(t["taslak_id"], t["bulgular"][0]["id"], False))
        self.al(self.api.belge_onayla(t["taslak_id"], "Satış"))
        return t["bulgular"][0]

    def test_bilerek_acilan_deger(self):
        self.assertNotIn("uyari", self.kapida_ac("Elif Demir ödedi, ELİF DEMİR"))  # Belge_1; no label exists yet
        self.onayla("Elif Demir")  # Belge_2: now [İSİM_1]
        self.assertIn("[İSİM_1]", self.kapida_ac("Elif Demir, tel 0555 000 00 01")["uyari"])  # Belge_3
        self.cevap = ["Elif Demir ödedi."]
        sonuc = self.al(self.gonder("Özetle", [1, 3]))
        self.bekle()
        self.assertIn("ELİF DEMİR", self.giden[0])
        self.al(self.gonder("Elif Demir ne yaptı?", [], sonuc["sohbet_id"]))  # the answer above does not lock the chat
        self.bekle()
        self.assertIn("[İSİM_1] ne yaptı?", self.giden[1])
        with patch.object(belge, "belge_tara", lambda *girdiler: []), \
                patch.object(taslak, "bilinenleri_ekle", lambda metin, bulunan, havuz: bulunan):
            t = self.tara("Elif Demir kaçtı")
            self.assertIn("Onaylanmadı", self.hata(self.api.belge_onayla(t["taslak_id"], "Satış")))
        with patch.object(sohbet, "mesaji_sansurle", lambda metin, *digerleri: metin):
            self.assertIn("metinde [İSİM_1]", self.hata(self.gonder("Elif Demir", [1])))
        self.assertEqual(len(self.giden), 2)
        self.al(self.api.belge_sil(1))
        self.assertEqual({no for no, in self.tablo("SELECT belge_no FROM acik_degerler")}, {3})

    def test_bilinen_tc_yazimlari_ve_onay_kapisi(self):
        self.onayla("10000000146")
        for metin in ("100 000 001 46", "TC10000000146", "10000000146_belge", "100.000.001.46"):
            t = self.tara(metin)
            self.assertTrue(t["bulgular"], metin)
            self.al(self.api.belge_onayla(t["taslak_id"], "Satış"))
        with patch.object(belge, "belge_tara", lambda *args: []), \
                patch.object(taslak, "bilinenleri_ekle", lambda metin, bulunan, havuz: bulunan):
            t = self.tara("100 000 001 46", "kacmis.txt")
            self.assertIn("Onaylanmadı", self.hata(self.api.belge_onayla(t["taslak_id"], "Satış")))
        self.assertEqual(len(self.al(self.api.belgeler())), 5)

    def test_tc_sinirleri_ve_bilerek_acilan_yazim(self):
        havuz = bos_havuz()
        etiketle("10000000146", [(0, 11, "TC")], havuz)
        for metin in ("99910000000146123", "１０００００００１４６"):
            self.assertIsNone(sohbet.son_kapi(metin, havuz))
            self.assertEqual(bilinenleri_ekle(metin, [], havuz), [])
        metin = "100-000-001-46"
        self.assertEqual(sohbet.son_kapi(metin, havuz), "[TC_1]")
        self.assertEqual(bilinenleri_ekle(metin, [], havuz), [(0, len(metin), "TC")])
        self.assertEqual(sohbet.son_kapi("x10000000146y", havuz), "[TC_1]")
        self.assertIsNone(sohbet.son_kapi(metin, havuz, [("NUMARA", "10000000146")]))

    def test_sonradan_havuza_giren_tc_silince_sohbet_surer(self):
        with patch.object(belge, "belge_tara", lambda *args: []):
            self.onayla("10000000146", "eski.txt")
        sohbet_id = self.al(self.gonder("Özetle", [1]))["sohbet_id"]
        self.bekle()
        self.onayla("10000000146", "yeni.txt")
        hata = self.hata(self.gonder("Devam", [], sohbet_id))
        self.assertIn("Belge_1 (eski.txt)", hata)
        self.al(self.api.belge_sil(1))
        self.al(self.gonder("Devam", [], sohbet_id))
        self.bekle()
        self.assertIn("Belge_1: kullanıcı bu belgeyi sildi.", self.giden[-1])

    def test_acilan_kisa_ad_uzununu_acmaz(self):
        havuz = bos_havuz()
        etiketle("Elif Kaya", [(0, 9, "KISI")], havuz)
        self.assertEqual(sohbet.son_kapi("Elif Kaya", havuz, [("KISI", "Elif")]), "[İSİM_1]")
        self.assertIsNone(sohbet.son_kapi("ELİF  KAYA'nın", havuz, [("KISI", "Elif Kaya")]))

    def test_belirsiz_isimde_ekli_belgeye_bakilir(self):
        self.onayla("Elif Demir")
        self.onayla("Elif Kaya")
        self.onayla("Elif Demir ile Elif Kaya")
        for belge, etiket in ((1, "[İSİM_1_AD]"), (2, "[İSİM_2_AD]")):
            self.al(self.gonder("Elif nerede?", [belge]))
            self.bekle()
            self.assertIn(f"{etiket} nerede?", self.giden[-1])
        for belgeler in ([3], [1, 2], []):
            self.assertIn("birden çok", self.hata(self.gonder("Elif nerede?", belgeler)))

    def test_sohbetteki_onceki_belgelere_de_bakilir(self):
        self.onayla("Elif Demir")
        self.onayla("Elif Kaya")
        self.onayla("Ali Kaya")
        sohbet_id = self.al(self.gonder("Selam", [1]))["sohbet_id"]
        self.bekle()
        for metin, belgeler, beklenen in (("elifin borcu?", [], "[İSİM_1]in borcu?"),  # the document of the first message
                                          ("Elif kim?", [2], "[İSİM_2_AD] kim?"),  # this message's document comes first
                                          ("Ya ali?", [3, 1], "Ya [İSİM_3]?")):
            self.al(self.gonder(metin, belgeler, sohbet_id))
            self.bekle()
            self.assertIn(beklenen, self.giden[-1])
        self.assertEqual(self.giden[-1].count("<belge>"), 3)  # every document once
        self.assertIn("birden çok", self.hata(self.gonder("Elif kim?", [], sohbet_id)))
        self.al(self.api.belge_sil(2))
        self.al(self.gonder("Elif kim?", [], sohbet_id))  # only one Elif is left in the chat
        self.bekle()
        self.assertIn("Belge_2: kullanıcı bu belgeyi sildi.", self.giden[-1])
        self.assertTrue(self.giden[-1].count("<belge>") == 2 and "[İSİM_1_AD] kim?" in self.giden[-1])

    def test_ekli_belgenin_kisileri_kucuk_harfle(self):
        self.onayla("Elif Demir ve Can Su")
        self.al(self.gonder("elif, elifin, ELİF'in, elife, elif demirin, demirden; elifnaz, canan, su", [1]))
        self.bekle()
        self.assertIn("[İSİM_1], [İSİM_1]in, [İSİM_1]'in, [İSİM_1]e, [İSİM_1]in, [İSİM_1]den; elifnaz, canan, su", self.giden[0])
        self.al(self.gonder("demir kapı"))  # without the document it is an ordinary word
        self.bekle()
        self.assertIn("demir kapı", self.giden[1])

    def test_modelin_ekli_bulgusu(self):
        havuz = bos_havuz()
        etiketle("Elif Demir", [(0, 10, "KISI")], havuz)
        self.assertEqual(sohbet.mesaji_sansurle("elifin evi", [(0, 6, "KISI")], havuz, ["[İSİM_1]"]), "[İSİM_1]in evi")
        self.assertEqual(sohbet.mesaji_sansurle("Elif Kurt", [(0, 9, "KISI")], havuz, ["[İSİM_1]"]), "[İSİM_2]")

    def test_gonderilemeyen_durumlar(self):
        self.hata(self.gonder("  "))
        self.assertIn("bulunamadı", self.hata(self.gonder("Selam", [9])))
        self.assertIn("model", self.hata(self.api.mesaj_gonder(None, "Selam", [], "claude_cli", "uydurma")))
        self.assertIn("ekleyin", self.hata(self.api.mesaj_gonder(None, "Selam", [], "gemini_api", "x")))
        for durum in ("yukleniyor", "eksik"):
            self.api._model_durumu = durum
            self.assertIn("modelleri", self.hata(self.gonder("Selam")))
        self.assertEqual(self.giden, [])

    def test_durdurma_ve_hata(self):
        def bekleyen(model, mesajlar, dur, parca_geldi):
            parca_geldi("Yarım cevap")
            dur.wait(5)
        with patch.object(yapay_zeka, "claude_sor", bekleyen):
            sonuc = self.al(self.gonder("Selam"))
            self.assertIn("süren", self.hata(self.gonder("Bir daha", [], sonuc["sohbet_id"])))
            time.sleep(0.4)
            self.al(self.api.mesaj_durdur(sonuc["cevap_id"]))
            self.bekle()
        self.assertEqual((self.olaylar[-1][0], self.olaylar[-1][1]["mesaj"]["durum"]), ("cevap_bitti", "yarim"))
        with patch.object(yapay_zeka, "claude_sor", side_effect=RuntimeError("gizli ayrıntı")):
            self.al(self.gonder("Selam"))
            self.bekle()
        self.assertEqual(self.olaylar[-1][0], "cevap_hata")
        self.assertNotIn("ayrıntı", self.olaylar[-1][1]["hata"])

    def test_csv_gidis_donus_ve_formul(self):
        self.onayla("Elif Demir")
        self.cevap = ["=1+1; \"tırnak\"\nikinci satır [İSİM_1]'in"]
        sonuc = self.al(self.gonder("- [İSİM_1] kim?", [1]))
        self.bekle()
        yol = self.klasor / "s.csv"
        self.api._pencere = SimpleNamespace(create_file_dialog=lambda *a, **k: (str(yol),))
        self.assertEqual(self.al(self.api.sohbet_csv(None, False))["satir"], 2)
        self.assertTrue(yol.read_bytes().startswith(b"\xef\xbb\xbf"))
        with open(yol, encoding="utf-8-sig", newline="") as f:
            satirlar = list(csv.DictReader(f, delimiter=";"))
        self.assertEqual(list(satirlar[0]), ["tarih", "sohbet", "kim", "model", "belgeler", "metin"])
        self.assertEqual((satirlar[0]["metin"], satirlar[0]["belgeler"]), ("'- [İSİM_1] kim?", "Belge_1"))
        self.assertEqual(satirlar[1]["metin"], "'=1+1; \"tırnak\"\nikinci satır [İSİM_1]'in")
        self.al(self.api.sohbet_csv(sonuc["sohbet_id"], True))
        self.assertIn("Elif Demir'in", yol.read_text(encoding="utf-8-sig"))
        self.api._pencere = SimpleNamespace(create_file_dialog=lambda *a, **k: None)
        self.assertIsNone(self.al(self.api.sohbet_csv(None, False)))

    def test_kapanip_acilinca_durur(self):
        self.onayla("Elif Demir")
        self.tara("Ali Kaya")  # an open draft is forgotten
        sonuc = self.al(self.gonder("Selam", [1]))
        self.bekle()
        self.al(self.api.esik_kaydet("3", "5"))
        self.api = self.api_ac()
        self.assertEqual(self.al(self.api.belgeler())[0]["risk"]["karar"], GONDERME)
        self.assertEqual(len(self.al(self.api.sohbet_getir(sonuc["sohbet_id"]))["mesajlar"]), 2)
        self.assertEqual(self.al(self.api.belge_getir(1))["parcalar"][0]["gercek"], "Elif Demir")
        self.assertFalse(taslak.gecici_klasor().exists())
        self.assertFalse(self.al(self.api.durum())["ilk_kurulum"])
        self.assertIn("Hukuk", self.al(self.api.durum())["departmanlar"])
        self.al(self.api.sohbet_sil(sonuc["sohbet_id"]))
        self.assertEqual(self.tablo("SELECT metin, durum FROM mesajlar"), [("", "silindi")] * 2)  # only for the report
        self.assertEqual(self.tablo("SELECT * FROM sohbetler") + self.tablo("SELECT * FROM mesaj_belgeleri"), [])


class AyarTestleri(UygulamaTesti):
    def test_esik_hatalari(self):
        for kontrol, gonderme in (("abc", "100"), ("", "100"), ("30", None), ("-1", "100"), ("100", "30"), ("50", "50"), ("2.5", "9")):
            self.hata(self.api.esik_kaydet(kontrol, gonderme))
        self.assertEqual(self.al(self.api.esikler()), {"kontrol": 30, "gonderme": 100})

    def test_esik_hatasi_alani_soyler(self):
        for kontrol, gonderme, alan in (("abc", "100", "kontrol"), ("30", "", "gonderme"), ("30", "-1", "gonderme"), ("100", "30", "kontrol")):
            self.assertEqual(self.api.esik_kaydet(kontrol, gonderme)["alan"], alan)
        self.assertNotIn("alan", self.api.belge_getir(99))

    def test_tercihler(self):
        self.assertEqual(self.al(self.api.tercihler()), {"karakter": True, "son_model": None})
        self.al(self.api.tercih_kaydet("karakter", False))
        self.al(self.api.tercih_kaydet("son_model", "claude_cli|haiku"))
        self.assertEqual(self.al(self.api_ac().tercihler()), {"karakter": False, "son_model": "claude_cli|haiku"})
        self.hata(self.api.tercih_kaydet("esik_kontrol", "5"))
        self.hata(self.api.tercih_kaydet("karakter", "evet"))

    def test_esik_degisince_kararlar_degisir(self):
        self.onayla("Ali Kaya, TC 10000000146")
        self.assertEqual(self.al(self.api.belgeler())[0]["risk"]["karar"], KONTROL_ET)
        self.al(self.api.esik_kaydet(" 10 ", "45"))
        self.assertEqual(self.al(self.api.belgeler())[0]["risk"]["karar"], GONDERME)
        self.al(self.api.esik_kaydet("46", "100"))
        self.assertEqual(self.al(self.api.belge_getir(1))["risk"]["karar"], GONDERILEBILIR)

    def test_gemini_sahte_istemci(self):
        modeller = [SimpleNamespace(name="models/gemini-ornek", display_name="Örnek", supported_actions=["generateContent"]),
                    SimpleNamespace(name="models/gemini-ornek-tts", display_name="Ses", supported_actions=["generateContent"]),
                    SimpleNamespace(name="models/embedding", display_name="E", supported_actions=["embedContent"])]
        cagrilar = []

        def akis(**girdi):
            cagrilar.append(girdi)
            return iter([SimpleNamespace(text="Mer"), SimpleNamespace(text=None), SimpleNamespace(text="haba")])
        istemci = SimpleNamespace(models=SimpleNamespace(list=lambda: modeller, generate_content_stream=akis))
        with patch.object(yapay_zeka, "gemini_istemcisi", return_value=istemci):
            bilgi = self.al(self.api.saglayici_ekle("gemini_api", "sahte-anahtar"))
            self.assertEqual((bilgi["eklendi"], bilgi["modeller"]), (True, [{"id": "gemini-ornek", "ad": "Örnek"}]))
            gelen = []
            yapay_zeka.sor("gemini_api", "gemini-ornek", [{"kim": "kullanici", "metin": "Selam", "gorseller": [("Belge_1, sayfa 1", b"png")]}],
                           threading.Event(), gelen.append)
        self.assertEqual("".join(gelen), "Merhaba")
        self.assertEqual(cagrilar[0]["contents"][0]["parts"][1:], [{"text": "Belge_1, sayfa 1:"}, {"inline_data": {"mime_type": "image/png", "data": b"png"}}])
        self.assertEqual(cagrilar[0]["contents"][0]["role"], "user")
        self.assertNotIn(b"sahte-anahtar", (veritabani.YEREL / "uygulama.db").read_bytes())
        self.assertFalse(self.al(self.api.saglayici_sil("gemini_api"))["eklendi"])
        self.assertEqual(yapay_zeka.keyring.anahtarlar, {})
        hata = Exception("ham hata")
        hata.code = 429
        with patch.object(yapay_zeka, "gemini_istemcisi", side_effect=hata):
            self.assertIn("sınırına", self.hata(self.api.saglayici_ekle("gemini_api", "x")))

    def test_codex_eklenemez(self):
        self.hata(self.api.saglayici_ekle("codex_cli", None))
        self.assertEqual([s["tur"] for s in self.al(self.api.saglayicilar())], ["claude_cli", "codex_cli", "gemini_api"])

    def test_claude_programi(self):
        """A small Python program plays the CLI: it shows that the text goes in as UTF-8 and that stopping works."""
        import sys
        olay = '{"type":"stream_event","event":{"type":"content_block_delta","delta":{"type":"text_delta","text":%s}}}'
        yankila = f"import sys,json;m=sys.stdin.buffer.read().decode('utf-8');print('{olay}' % json.dumps(m))"
        bekle = "import time;time.sleep(30)"
        hatali = "print('{\"type\":\"result\",\"is_error\":true,\"result\":\"Not logged in\"}')"
        soru, gelen = [{"kim": "kullanici", "metin": "Şükrü [İSİM_1]"}], []
        with patch.object(yapay_zeka, "claude_komutu", lambda yol, model: [sys.executable, "-c", yankila]):
            yapay_zeka.claude_sor("haiku", soru, threading.Event(), gelen.append)
        self.assertIn("Şükrü [İSİM_1]", json.loads("".join(gelen))["message"]["content"][0]["text"])
        with patch.object(yapay_zeka, "claude_komutu", lambda yol, model: [sys.executable, "-c", hatali]):
            with self.assertRaisesRegex(veritabani.KullaniciHatasi, "oturum"):
                yapay_zeka.claude_sor("haiku", soru, threading.Event(), gelen.append)
        with patch.object(yapay_zeka, "claude_komutu", lambda yol, model: [sys.executable, "-c", bekle]):
            dur, bas = threading.Event(), time.monotonic()
            threading.Timer(0.5, dur.set).start()
            yapay_zeka.claude_sor("haiku", soru, dur, gelen.append)
            self.assertLess(time.monotonic() - bas, 5)
            with patch.object(yapay_zeka, "ZAMAN_ASIMI", 0.5), self.assertRaisesRegex(veritabani.KullaniciHatasi, "uzun"):
                yapay_zeka.claude_sor("haiku", soru, threading.Event(), gelen.append)


class ApiTestleri(UygulamaTesti):
    def test_threadlerden_cagri(self):
        """pywebview runs every call in its own thread."""
        sonuclar = []

        def is_yap(i):
            t = self.tara("Ali Kaya" if i % 2 else "Ece Su")
            sonuclar.append(self.api.belge_onayla(t["taslak_id"], "Satış"))
        isler = [threading.Thread(target=is_yap, args=(i,)) for i in range(8)]
        for i in isler:
            i.start()
        for i in isler:
            i.join()
        self.assertEqual(sorted(self.al(s)["no"] for s in sonuclar), list(range(1, 9)))
        self.assertEqual(len(self.tablo("SELECT * FROM etiketler")), 2)
        self.assertEqual([k["no"] for k in kayit.kayitlari_oku(kayit.KAYIT_DOSYASI)[0]], list(range(1, 9)))

    def test_sozlesmedeki_fonksiyonlar(self):
        sozlesme = (Path(__file__).parent / "docs" / "SOZLESME.md").read_text(encoding="utf-8")
        beklenen = set(re.findall(r"^(?:\| )?`(\w+)\(", sozlesme, re.MULTILINE))
        self.assertEqual({ad for ad, _ in inspect.getmembers(self.api) if not ad.startswith("_")}, beklenen)

    def test_ham_hata_gosterilmez(self):
        with patch.object(taslak, "belgeler", side_effect=RuntimeError("Elif Demir")):
            self.assertNotIn("Elif", self.hata(self.api.belgeler()))
        self.assertNotIn("Elif", (veritabani.YEREL / "hata.log").read_text(encoding="utf-8"))

    def test_olay_kacisi(self):
        kod = uygulama.olay_kodu("cevap_parca", {"metin": "</script>'\"\n\u2028ş"})
        self.assertNotIn("</script>", kod)
        self.assertTrue(kod.isascii())


if __name__ == "__main__":
    unittest.main()
