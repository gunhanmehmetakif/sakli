"""Tests of the usage report. Start: python -m unittest test_rapor"""
import csv
import json
import sqlite3
import sys
import threading
from datetime import date, datetime, timedelta
from types import SimpleNamespace
from unittest.mock import patch

import kayit
import rapor
import sohbet
import veritabani
import yapay_zeka
from test_uygulama import SohbetTesti, UygulamaTesti

ASIL_SOR = yapay_zeka.claude_sor  # the tests put a fake one in its place
ESKI_TABLOLAR = """
CREATE TABLE belgeler (no INTEGER PRIMARY KEY AUTOINCREMENT, ad TEXT, uzanti TEXT, departman TEXT, tarih TEXT, puan INTEGER, bulgu_sayisi INTEGER, metin TEXT);
CREATE TABLE sohbetler (id INTEGER PRIMARY KEY AUTOINCREMENT, baslik TEXT, tarih TEXT);
CREATE TABLE mesajlar (id INTEGER PRIMARY KEY AUTOINCREMENT, sohbet_id INTEGER, kim TEXT, metin TEXT, model TEXT, tarih TEXT, durum TEXT);
INSERT INTO sohbetler VALUES (1, 'Eski sohbet', '2026-12-01 10:00');
INSERT INTO mesajlar VALUES (1, 1, 'kullanici', 'Soru', '', '2026-12-01 10:00', 'tamam');
INSERT INTO mesajlar VALUES (2, 1, 'yapay_zeka', 'Cevap', 'haiku', '2026-12-01 10:01', 'tamam');
"""


class TokenTestleri(SohbetTesti):
    def test_claude_token_alanlari(self):
        """These are the fields we add up; "cost" and the per-model list are not used."""
        olay = {"type": "result", "result": "tamam", "usage": {"input_tokens": 2, "cache_creation_input_tokens": 30,
                "cache_read_input_tokens": 500, "output_tokens": 7, "server_tool_use": {"web_search_requests": 9}}}
        self.assertEqual(yapay_zeka.claude_satiri(json.dumps(olay)), ("", None, {"girdi": 532, "cikti": 7}))
        for bos in ({"type": "result"}, {"type": "result", "usage": {"input_tokens": 0, "output_tokens": 0}}):
            self.assertEqual(yapay_zeka.claude_satiri(json.dumps(bos)), ("", None, None))

    def test_gemini_token_alanlari(self):
        def bilgi(**alanlar):
            return SimpleNamespace(text="a", usage_metadata=SimpleNamespace(**alanlar))
        parcalar = [bilgi(prompt_token_count=100, candidates_token_count=1), SimpleNamespace(text="b"),
                    bilgi(prompt_token_count=100, cached_content_token_count=60, candidates_token_count=20, thoughts_token_count=5)]
        istemci = SimpleNamespace(models=SimpleNamespace(generate_content_stream=lambda **k: iter(parcalar)))
        soru, dur = [{"kim": "kullanici", "metin": "Selam"}], threading.Event()
        with patch.object(yapay_zeka, "gemini_istemcisi", return_value=istemci), patch.object(yapay_zeka, "gemini_anahtari"):
            self.assertEqual(yapay_zeka.sor("gemini_api", "x", soru, dur, len), {"girdi": 100, "cikti": 25})
            self.assertIsNone(yapay_zeka.sor("gemini_api", "x", soru, dur, lambda yazi: dur.set()))  # stopped: not complete

    def test_hatada_bildirilen_token(self):
        satir = json.dumps({"type": "result", "is_error": True, "result": "limit", "usage": {"input_tokens": 9, "output_tokens": 1}})
        with patch.object(yapay_zeka, "claude_komutu", lambda yol, model: [sys.executable, "-c", f"print({satir!r})"]):
            with self.assertRaises(veritabani.KullaniciHatasi) as hata:
                ASIL_SOR("haiku", [{"kim": "kullanici", "metin": "a"}], threading.Event(), len)
        self.assertEqual(hata.exception.kullanim, {"girdi": 9, "cikti": 1})

    def test_mesajla_kaydedilir(self):
        with patch.object(yapay_zeka, "claude_sor", lambda m, mesajlar, dur, parca: parca("Cevap") or {"girdi": 40, "cikti": 2}):
            self.al(self.gonder("Bir"))
            self.bekle()
        self.al(self.gonder("İki"))  # the fake AI reports nothing
        self.bekle()
        with patch.object(yapay_zeka, "claude_sor", side_effect=RuntimeError):
            self.al(self.gonder("Üç"))
            self.bekle()
        self.assertEqual(self.tablo("SELECT girdi_token, cikti_token FROM mesajlar WHERE kim = 'yapay_zeka'"), [(40, 2), (None, None), (None, None)])
        toplam = self.al(self.api.rapor("bugun"))["toplam"]
        self.assertEqual((toplam["soru"], toplam["cevap"], toplam["toplam_token"], toplam["olculmeyen_cevap"]), (3, 2, 42, 1))

    def test_silinen_sohbet_sayilir(self):
        def sahte(model, mesajlar, dur, parca_geldi):
            parca_geldi("Elif Demir")
            basladi.set()
            dur.wait(5)
            return {"girdi": 40, "cikti": 2}
        basladi = threading.Event()
        with patch.object(yapay_zeka, "claude_sor", side_effect=sahte):
            sohbet_id = self.al(self.gonder("Bir"))["sohbet_id"]
            basladi.wait(5)
            self.al(self.api.sohbet_sil(sohbet_id))  # the answer is still running
            self.bekle()
        self.assertEqual(self.tablo("SELECT metin, durum FROM mesajlar"), [("", "silindi")] * 2)
        toplam = self.al(self.api.rapor("bugun"))["toplam"]
        self.assertEqual((toplam["soru"], toplam["cevap"], toplam["toplam_token"]), (1, 1, 42))
        self.assertIsNone(sohbet.cevabi_kaydet(2, "Elif Demir", "yarim", {"girdi": 40, "cikti": 2}))  # an answer that ends later
        self.assertEqual(self.tablo("SELECT metin, durum, girdi_token FROM mesajlar WHERE id = 2"), [("", "silindi", 40)])
        self.assertIn("mesaj yok", self.hata(self.api.sohbet_csv(None, False)))


class RaporTestleri(UygulamaTesti):
    def doldur(self):
        """Documents and messages on different days. Return today."""
        bugun = date.today()
        for once, departman, sayilar in ((0, "Satış", {"TC": 1, "KISI": 2}), (6, "Satış", {"KISI": 1}), (7, "Hukuk", {"IBAN": 3}), (200, "Hukuk", {})):
            an = datetime.combine(bugun - timedelta(days=once), datetime.min.time())
            with patch.object(kayit, "datetime", SimpleNamespace(now=lambda: an)):
                kayit.kayit_ekle(departman, 0, "x", sayilar, kayit.KAYIT_DOSYASI)
        with veritabani.baglan() as bag:
            for once, sohbet_id, model, girdi, cikti in ((0, 1, "haiku", 100, 10), (6, 1, "gemini-x", 5, 5), (7, 2, "haiku", None, None), (29, 3, "opus", 7, 1)):
                gun = f"{bugun - timedelta(days=once)} 23:59"
                bag.execute("INSERT INTO mesajlar (sohbet_id, kim, metin, tarih, durum) VALUES (?, 'kullanici', 's', ?, 'tamam')", (sohbet_id, gun))
                bag.execute("INSERT INTO mesajlar (sohbet_id, kim, metin, model, tarih, durum, girdi_token, cikti_token) VALUES (?, 'yapay_zeka', 'c', ?, ?, 'tamam', ?, ?)",
                            (sohbet_id, model, gun, girdi, cikti))
        return bugun

    def test_toplamlar_tutarli(self):
        bugun = self.doldur()
        for donem, gun_sayisi, belge, soru in (("bugun", 1, 1, 1), ("7gun", 7, 2, 2), ("30gun", 30, 3, 4), ("tumu", 90, 4, 4)):
            r = self.al(self.api.rapor(donem))
            toplam = r["toplam"]
            self.assertEqual((toplam["belge"], toplam["soru"], len(r["gunler"])), (belge, soru, gun_sayisi), donem)
            for liste, alanlar in (("birimler", ("belge", "gizlenen")), ("modeller", ("cevap", "girdi_token", "cikti_token", "toplam_token", "olculmeyen_cevap")),
                                   ("gunler", ("soru", "toplam_token"))):
                for alan in alanlar:
                    self.assertEqual(sum(s[alan] for s in r[liste]), toplam[alan], (donem, liste, alan))
            self.assertEqual(sum(t["adet"] for t in r["turler"]), toplam["gizlenen"])
            self.assertEqual(sum(t["adet"] for b in r["birimler"] for t in b["turler"]), toplam["gizlenen"])
            self.assertEqual((r["gunler"][-1]["tarih"], toplam["girdi_token"] + toplam["cikti_token"]), (str(bugun), toplam["toplam_token"]))
        self.assertEqual((toplam["sohbet"], toplam["olculmeyen_cevap"], r["birimler"][0]["departman"]), (3, 1, "Satış"))
        self.assertEqual(r["modeller"][0], {"ad": "Claude Haiku", "cevap": 2, "girdi_token": 100, "cikti_token": 10, "toplam_token": 110, "olculmeyen_cevap": 1})
        self.assertIn("dönem", self.hata(self.api.rapor("dün")))

    def test_bos_rapor(self):
        r = self.al(self.api.rapor("tumu"))
        self.assertEqual((set(r["toplam"].values()), r["birimler"], len(r["gunler"])), ({0}, [], 1))

    def test_silinen_belge_sayilir(self):
        self.onayla("Ali Kaya")
        self.al(self.api.belge_sil(1))
        self.assertEqual(self.al(self.api.rapor("bugun"))["toplam"]["belge"], 1)

    def test_csv(self):
        self.doldur()
        with open(kayit.KAYIT_DOSYASI, encoding="utf-8-sig") as f:  # Excel saved it with its own date format
            icerik = f.read().replace(str(date.today()), date.today().strftime("%d.%m.%Y"))
        kayit.KAYIT_DOSYASI.write_text(icerik.replace(";Satış;", ";=1+1;"), encoding="utf-8")
        yol = self.klasor / "r.csv"
        self.api._pencere = SimpleNamespace(create_file_dialog=lambda *a, **k: (str(yol),))
        self.assertEqual(self.al(self.api.rapor_csv("bugun")), {"yol": str(yol)})
        with open(yol, encoding="utf-8-sig", newline="") as f:
            satirlar = list(csv.reader(f, delimiter=";"))
        self.assertIn(["Birim", "'=1+1", "Belge", "1"], satirlar)
        self.assertIn(["Model", "Claude Haiku", "Toplam token", "110"], satirlar)
        self.api._pencere = SimpleNamespace(create_file_dialog=lambda *a, **k: None)
        self.assertIsNone(self.al(self.api.rapor_csv("bugun")))

    def test_eski_veritabani(self):
        """A database of the earlier version gets the new columns; its rows do not change."""
        yol = veritabani.YEREL / "uygulama.db"
        yol.unlink()
        bag = sqlite3.connect(yol)
        bag.executescript(ESKI_TABLOLAR)
        bag.close()
        for _ in range(2):  # the second start must not fail either
            self.api = self.api_ac()
        self.assertEqual(self.tablo("SELECT * FROM mesajlar"), [(1, 1, "kullanici", "Soru", "", "2026-12-01 10:00", "tamam", None, None),
                                                               (2, 1, "yapay_zeka", "Cevap", "haiku", "2026-12-01 10:01", "tamam", None, None)])
        self.assertEqual(self.al(self.api.sohbet_getir(1))["mesajlar"][1]["parcalar"], [{"metin": "Cevap"}])
        self.assertEqual(self.al(self.api.rapor("tumu"))["toplam"]["olculmeyen_cevap"], 1)


if __name__ == "__main__":
    import unittest
    unittest.main()
