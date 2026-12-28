"""Sohbet testleri: gerçek claude çağrılmaz, sahte_claude.py çalışır. Her test geçici klasörde, uydurma veriyle.

    python -m unittest uygulama.testler.test_sohbet
"""
import json
import os
import queue
import sys
import tempfile
import time
import unittest
import uuid
from pathlib import Path
from unittest import mock

from uygulama import belgeler, claude_cli, mesaj, sohbet
from uygulama.testler import sahte_claude as sahte

SAHTE = str(Path(sahte.__file__))
AD = "Murat Karaçelik"
DIGER_AD = "Zerrin Aksoylu"
TC = "10000000146"


class SahteTarayici:
    durum = "hazir"

    def __init__(self):
        self.taranan = []

    def metin_tara(self, metin, havuzlar=(), bekleme=0):
        if self.durum != "hazir":
            hata = RuntimeError("tarama yok")
            hata.kod = "hazir_degil"
            raise hata
        self.taranan.append(metin)
        return belgeler.suslu_gizle(metin).split("\n")


class Taban(unittest.TestCase):
    def setUp(self):
        gecici = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
        self.addCleanup(gecici.cleanup)
        self.kok = Path(gecici.name)
        self.veri = self.kok / "veri"
        self.projeler = self.kok / "projeler"
        yamalar = [mock.patch.dict(os.environ, {"SAKLI_VERI": str(self.veri), "SAHTE_KLASOR": str(self.kok),
                                                "ANTHROPIC_API_KEY": "yok", "CLAUDECODE": "1"}),
                   mock.patch.object(claude_cli, "baslangic", lambda: [sys.executable, SAHTE]),
                   mock.patch.object(claude_cli, "projeler_klasoru", lambda: self.projeler),
                   mock.patch.dict(sohbet.YAPANLAR, clear=True)]
        for yama in yamalar:
            yama.start()
            self.addCleanup(yama.stop)
        self.olaylar = queue.Queue()
        self.tarayici = SahteTarayici()
        self.sohbet = sohbet.Sohbet(self.olaylar.put, self.tarayici)
        self.addCleanup(self.sohbet.kapat)
        # one approved document with a pool behind it
        mesaj.gizle_metin("d1", f"{{İsim|{AD}}} ve {{Kimlik numarası|{TC}}}", [])
        self.belge = self.belge_yaz("b1", "KİRA SÖZLEŞMESİ\nKiracı [İSİM_1].\nAylık kira 16.000 TL.")

    def belge_yaz(self, kimlik, metin, dosya="d1"):
        yer = Path(belgeler.dosya_klasoru(dosya)) / "belgeler"
        yer.mkdir(parents=True, exist_ok=True)
        (yer / (kimlik + ".txt")).write_text(metin, encoding="utf-8")
        asil = Path(belgeler.belge_klasoru(kimlik))
        asil.mkdir(parents=True, exist_ok=True)
        belgeler.bilgi_yaz(kimlik, {"ad": "Gizli Ad", "bicim": "pdf", "dosyalar": [dosya], "acik": []})
        return yer / (kimlik + ".txt")

    def senaryo(self, *cagrilar):
        (self.kok / "senaryo.json").write_text(json.dumps(list(cagrilar)), encoding="utf-8")

    def cagrilar(self):
        kayit = self.kok / "cagrilar.jsonl"
        if not kayit.exists():
            return []
        return [json.loads(satir) for satir in kayit.read_text(encoding="utf-8").splitlines()]

    def istek(self, metin="Kira ne kadar?", **ek):
        return {"dosyaId": "d1", "sohbetId": "s1", "mesajId": "m1", "metin": metin, "belgeler": ["b1"],
                "model": "sonnet", "izinler": {}, "acik": [], "tahta": {}, "gecmis": [], **ek}

    def bekle(self, son=("bitti", "hata")):
        alinan = []
        bitis = time.monotonic() + 30
        while True:
            olay = self.olaylar.get(timeout=max(0.1, bitis - time.monotonic()))
            alinan.append(olay)
            if olay["olay"] in son:
                return alinan

    def sor(self, *parcalar, **ek):
        self.senaryo(sahte.cevap(*parcalar))
        self.assertEqual(self.sohbet.gonder(self.istek(**ek)), {"tamam": True})
        return self.bekle()[-1]

    def kayit(self, sohbet_id="s1"):
        return sohbet.kayit_oku(sohbet_id, "d1")


class CevapTesti(Taban):
    def test_cevap_gercek_adla_gelir_ve_disari_ad_gitmez(self):
        tahta = {"notlar": [{"id": "n1", "tur": "Not", "metin": f"{AD} aradı"}], "ipler": [["n1", "b1"]],
                 "resimler": [{"id": "r1", "aciklama": "kapı", "izin": False}],
                 "hatirlatmalar": [{"metin": f"{AD} ara", "zaman": "2027-01-02T10:00"}],
                 "sureler": [{"is": "İtiraz", "tarih": "2027-01-05", "saat": "", "kaynak": "Gizli Ad, s. 1"}]}
        self.senaryo([sahte.baslangic_olayi(), sahte.arac("Read", {"file_path": "C:\\x\\belgeler\\b1.txt"}),
                      sahte.arac("Grep", {"pattern": "kira"}), sahte.blok("thinking"), sahte.blok(),
                      sahte.yazi("Kiracı [İSİM_1] ⟦kaynak:b1:2⟧ ve [İSİM_9] ⟦kaynak:b1:40⟧ ⟦kaynak:b7:1⟧."),
                      sahte.kullanim(250), sahte.sonuc()])
        istek = self.istek(f"{{İsim|{AD}}} ne kadar ödüyor? ⟦b:b1⟧", tahta=tahta)
        self.assertEqual(self.sohbet.gonder(istek), {"tamam": True})
        olaylar = self.bekle()
        bitti = olaylar[-1]
        self.assertEqual(bitti["metin"], f"Kiracı {{İsim|{AD}}} ⟦k:0⟧ ve [İSİM_9]  .")
        self.assertEqual(bitti["kaynaklar"], [{"belge": "b1", "satir": 2, "sayfa": None}])
        self.assertEqual(bitti["bilinmeyen"], ["İSİM_9"])
        self.assertEqual(bitti["dolu"], 25)
        self.assertEqual((bitti["dosyaId"], bitti["sohbetId"], bitti["mesajId"]), ("d1", "s1", "m1"))
        isler = [(o["is"], o["belge"]) for o in olaylar if o["olay"] == "is"]
        self.assertIn(("oku", "b1"), isler)
        self.assertIn(("ara", ""), isler)
        cagri = self.cagrilar()[0]
        for metin in [cagri["istem"], json.dumps(cagri["argv"], ensure_ascii=False)]:
            self.assertNotIn(AD, metin)
            self.assertNotIn(TC, metin)
        self.assertIn("[İSİM_1] ne kadar ödüyor? (belge b1)", cagri["istem"])
        yer = Path(cagri["cwd"])
        for ad in ("tahta.txt", "belgeler.txt", "ogrenilen.txt"):
            self.assertNotIn(AD.split()[0], (yer / ad).read_text(encoding="utf-8"))
        self.assertEqual((yer / "belgeler.txt").read_text(encoding="utf-8"), "b1 | pdf | bilinmiyor | KİRA SÖZLEŞMESİ Kiracı [İSİM_1]. Aylık kira 16.000 TL.")
        tahta_metni = (yer / "tahta.txt").read_text(encoding="utf-8")
        self.assertIn("n:n1 | Not | [İSİM_1", tahta_metni)
        self.assertIn("r:r1 | kapı | görme izni yok", tahta_metni)
        self.assertNotIn("Gizli Ad", tahta_metni)
        for bayrak in ("--restricted", "--safe-mode", "--strict-mcp-config", "--session-id"):
            self.assertIn(bayrak, cagri["argv"])
        self.assertEqual(cagri["argv"][cagri["argv"].index("--model") + 1], "claude-sonnet-5-6")
        self.assertEqual(cagri["ortam"], ["CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC", "CLAUDE_CODE_MAX_RETRIES"])
        self.assertNotIn(AD, json.dumps(self.kayit()["gecmis"], ensure_ascii=False))

    def test_yarim_etiket_ve_kalip_gosterilmez(self):
        parcalar = ["Kiracı [İS", "İM_1]", "'in kirası ", '⟦{"is": "ara", ', '"sorgu": "kira"}⟧', " 16.000 TL."]
        senaryo = [sahte.baslangic_olayi(), sahte.blok()]
        for parca in parcalar:
            senaryo += [sahte.yazi(parca), {"bekle": 0.25}]
        self.senaryo(senaryo + [sahte.sonuc()])
        self.sohbet.gonder(self.istek())
        olaylar = self.bekle()
        parca_metinleri = [o["metin"] for o in olaylar if o["olay"] == "parca"]
        self.assertGreaterEqual(len(parca_metinleri), 2)
        for metin in parca_metinleri:
            for kalinti in ("[", "⟦", "İS", "sorgu"):
                self.assertNotIn(kalinti, metin.replace("{İsim|", ""))
        self.assertIn(AD, olaylar[-1]["metin"])
        self.assertEqual(olaylar[-1]["istekler"][0]["is"], "ara")
        self.assertEqual(olaylar[-1]["istekler"][0]["durum"], "bekliyor")

    def test_bozuk_ve_eksik_istek_okunamadi(self):
        bitti = self.sor('Tamam.\n⟦{"is": "not", "tur": "Not"}⟧\n⟦{bozuk}⟧\n⟦değiştir|b1|3⟧\n⟦{"is": "sil"}⟧')
        self.assertEqual(bitti["metin"], "Tamam.")
        self.assertEqual([(i["is"], i["durum"]) for i in bitti["istekler"]], [("okunamadi", "olmadi")] * 4)

    def test_ogren_unut_sonuc_ve_geri_alma(self):
        bitti = self.sor('⟦{"is": "ogren", "metin": "[İSİM_1] kiracıdır."}⟧')
        ogren = bitti["istekler"][0]
        self.assertEqual((ogren["durum"], ogren["metin"]), ("yapildi", f"{{İsim|{AD}}} kiracıdır."))
        kimlik = sohbet.ogrenilenler("d1")[0]["id"]
        bitti = self.sor('⟦{"is": "unut", "ogrenilen": "o:' + kimlik + '"}⟧')
        self.assertIn(f"o:{kimlik} | [İSİM_1] kiracıdır.",
                      (Path(self.cagrilar()[-1]["cwd"]) / "ogrenilen.txt").read_text(encoding="utf-8"))
        self.assertEqual(sohbet.ogrenilenler("d1"), [])
        unut = bitti["istekler"][0]
        self.assertEqual(self.sohbet.istek_sonucu("d1", "s1", unut["id"], "ret"), {"tamam": True})
        self.assertEqual(sohbet.ogrenilenler("d1")[0]["id"], kimlik)
        (self.kok / "cagrilar.jsonl").unlink()
        self.sor("Peki.")
        istem = self.cagrilar()[0]["istem"]
        self.assertIn('"is": "unut"', istem)
        self.assertIn("avukat geri aldı", istem)
        self.assertNotIn(AD, istem)
        self.assertEqual(self.kayit()["bekleyen"], [])

    def test_geri_alinan_is_tek_kez_soylenir(self):
        istekler = self.sor('⟦{"is": "not", "tur": "olay", "metin": "Bir"}⟧\n⟦{"is": "not", "tur": "olay", "metin": "İki"}⟧')["istekler"]
        for kimlik, karar in ((istekler[0]["id"], "onay"), (istekler[0]["id"], "ret"), (istekler[1]["id"], "ret")):
            self.assertEqual(self.sohbet.istek_sonucu("d1", "s1", kimlik, karar), {"tamam": True})
        self.sor("Peki.")
        istem = self.cagrilar()[-1]["istem"]
        self.assertNotIn("onaylandı", istem)
        self.assertEqual((istem.count("avukat geri aldı"), istem.count("reddedildi")), (1, 1))
        self.assertEqual(self.kayit()["bekleyen"], [])

    def test_ikinci_asama_baglantisi(self):
        bitti = self.sor('⟦{"is": "birlestir", "a": "[İSİM_1]", "b": "[İSİM_2]"}⟧')
        istek = bitti["istekler"][0]
        self.assertEqual(self.sohbet.istek_sonucu("d1", "s1", "yok", "onay"), {"tamam": False})
        self.assertEqual(self.sohbet.istek_sonucu("d1", "s1", istek["id"], "onay"),
                         {"tamam": False, "hata": "uymuyor"})  # no İSİM_2 in this file
        sohbet.YAPANLAR["birlestir"] = lambda *a: {"tamam": True, "kim": a[2]["a"]}
        self.assertEqual(self.sohbet.istek_sonucu("d1", "s1", istek["id"], "onay")["kim"], "[İSİM_1]")

    def test_notun_bagi(self):
        def bag(deger):
            return '⟦' + json.dumps({"is": "not", "tur": "olay", "metin": "x", "bag": deger}) + '⟧'
        cevap = [bag("b1"), bag(["not:1", "n:n4", "r:r1", "fazla"]), bag(["not:3", "not:0", "not:9", "not:x", "", True, {}]),
                 bag({"a": 1}), bag(["not:1", "not:1", 7]), '⟦{"is": "not", "tur": "olay", "metin": "y"}⟧',
                 '⟦{"is": "bagla", "a": "b1", "b": "n:n4", "bag": "b1"}⟧']
        istekler = self.sor("\n".join(cevap))["istekler"]
        ilk = "i:" + istekler[0]["id"]
        self.assertEqual([i.get("bag") for i in istekler],
                         [["b1"], [ilk, "n:n4", "r:r1"], None, None, [ilk, "7"], None, None])
        self.assertEqual([i["is"] for i in istekler], ["not"] * 6 + ["bagla"])
        self.assertTrue(all(i["durum"] == "bekliyor" for i in istekler))

    def test_ozet(self):
        self.sor("İlk cevap.")
        self.senaryo(sahte.cevap("Özet: kira soruldu."))
        self.assertEqual(self.sohbet.gonder(self.istek(""), ozet=True), {"tamam": True})
        bitti = self.bekle()[-1]
        self.assertTrue(bitti["ozet"])
        self.assertIn("özetle", self.cagrilar()[-1]["istem"])
        self.assertEqual(len(self.kayit()["gecmis"]), 2)


class HataTesti(Taban):
    def hata(self, *olaylar):
        self.senaryo([sahte.baslangic_olayi()] + list(olaylar))
        self.assertEqual(self.sohbet.gonder(self.istek()), {"tamam": True})
        son = self.bekle()[-1]
        self.assertEqual(son["olay"], "hata")
        return son

    def test_her_hata_kodu(self):
        durumlar = [
            ("oturum", [sahte.hata_mesaji("authentication_failed", "Not logged in"),
                        sahte.sonuc("Not logged in", True)]),
            ("model", [sahte.hata_mesaji("model_not_found", "yok"), sahte.sonuc("yok", True, 404)]),
            ("mesgul", [sahte.sonuc("Overloaded", True, 529)]),
            ("internet", [sahte.hata_mesaji("server_error", "x"),
                          sahte.sonuc("API Error: Connection refused (ECONNREFUSED)", True)]),
            ("cevapsiz", [sahte.sonuc("bilinmeyen", True, 500)]),
            ("cevapsiz", []),
        ]
        for kod, olaylar in durumlar:
            with self.subTest(kod):
                son = self.hata(*olaylar)
                self.assertEqual((son["hata"], son["saat"], son["yarim"]), (kod, None, ""))

    def test_sinir_saati_ve_yarim_cevap(self):
        son = self.hata(sahte.sinir("rejected", 1798216800), sahte.blok(), sahte.yazi("[İSİM_1] için "),
                        sahte.sonuc("limit", True, 429))
        self.assertEqual(son["hata"], "sinir")
        self.assertRegex(son["saat"], r"^\d\d:\d\d$")
        self.assertEqual(son["yarim"], f"{{İsim|{AD}}} için")

    def test_claude_yoksa(self):
        with mock.patch.object(claude_cli, "baslangic", lambda: None):
            self.assertEqual(self.sohbet.gonder(self.istek()), {"tamam": False, "hata": "kurulu_degil"})
            self.assertEqual(claude_cli.claude_durumu(), {"kurulu": False, "bagli": False, "eposta": ""})

    def test_durum(self):
        self.assertEqual(claude_cli.claude_durumu(),
                         {"kurulu": True, "bagli": True, "eposta": "deneme@ornek.com"})


class KapiTesti(Taban):
    def baslamaz(self, hata, **ek):
        self.senaryo(sahte.cevap("olmamalı"))
        with mock.patch.object(claude_cli, "surec_ac", side_effect=AssertionError("süreç açıldı")) as ac:
            self.assertEqual(self.sohbet.gonder(self.istek(**ek)), {"tamam": False, "hata": hata})
            ac.assert_not_called()
        self.assertEqual(self.cagrilar(), [])
        self.assertTrue(self.olaylar.empty())

    def test_belgede_acik_deger(self):
        self.belge.write_text(f"Kiracı {AD}.", encoding="utf-8")
        self.baslamaz("acik_kaldi")

    def test_bilerek_acilan_deger_gider(self):
        self.belge.write_text(f"Kiracı {AD}.", encoding="utf-8")
        bilgi = belgeler.bilgi_oku("b1")
        belgeler.bilgi_yaz("b1", {**bilgi, "acik": [AD]})
        self.assertEqual(self.sor("Tamam.")["olay"], "bitti")

    def test_klasordeki_baska_metin(self):
        (Path(belgeler.dosya_klasoru("d1")) / "eski.md").write_text("TC " + TC, encoding="utf-8")
        self.baslamaz("acik_kaldi")

    def test_tarama_hazir_degil(self):
        self.tarayici.durum = "yukleniyor"
        self.baslamaz("hazir_degil", tahta={"notlar": [{"id": "n1", "tur": "Not", "metin": "bir not"}]})

    def test_gizlenemeyen_mesaj(self):
        with mock.patch.object(mesaj, "gizle_metin", side_effect=mesaj.AcikKaldi("açık kaldı")):
            self.baslamaz("acik_kaldi")

    def test_ayni_dosyada_tek_cevap_ve_durdurma(self):
        self.senaryo([sahte.baslangic_olayi(), sahte.blok(), sahte.yazi("Bir"), {"bekle": 30}],
                     sahte.cevap("Diğer dosya."), sahte.cevap("Yeni cevap."))
        self.belge_yaz("b2", "Boş belge.", "d2")
        self.sohbet.gonder(self.istek())
        self.bekle(("parca",))
        self.assertEqual(self.sohbet.gonder(self.istek()), {"tamam": False, "hata": "mesgul"})
        diger = self.istek(dosyaId="d2", sohbetId="s2")
        self.assertEqual(self.sohbet.gonder(diger), {"tamam": True})
        self.assertEqual(self.bekle()[-1]["dosyaId"], "d2")
        surec = self.sohbet._suren["d1"]["surec"]
        self.assertEqual(self.sohbet.durdur("d1"), {"tamam": True})
        surec.wait(10)
        self.assertEqual(self.sohbet.gonder(self.istek()), {"tamam": True})
        son = self.bekle()
        self.assertEqual(son[-1]["metin"], "Yeni cevap.")
        self.assertEqual([o for o in son if o["olay"] == "hata"], [])
        self.assertIn("--resume", self.cagrilar()[-1]["argv"])


class OturumTesti(Taban):
    def oturum(self, cagri):
        argv = cagri["argv"]
        return argv[-2], argv[-1]

    def eski_kayit(self, kimlik):
        proje = self.projeler / "proje"
        (proje / kimlik).mkdir(parents=True)
        (proje / (kimlik + ".jsonl")).write_text("{}", encoding="utf-8")
        (proje / "baskasi.jsonl").write_text("{}", encoding="utf-8")
        return proje

    def iki_mesaj(self, arada):
        self.sor("Bir.", metin=f"{DIGER_AD} aradı mı?")
        ilk = self.oturum(self.cagrilar()[0])
        proje = self.eski_kayit(ilk[1])
        arada()
        gecmis = [{"kim": "ben", "metin": f"{DIGER_AD} aradı mı?"}, {"kim": "yz", "metin": ["Bir."]}]
        self.sor("İki.", metin="Peki?", gecmis=gecmis)
        ikinci = self.cagrilar()[1]
        return ilk, ikinci, proje

    def test_degisiklik_yoksa_surer(self):
        ilk, ikinci, proje = self.iki_mesaj(lambda: None)
        self.assertEqual(self.oturum(ikinci), ("--resume", ilk[1]))
        self.assertNotIn("önceki konuşması", ikinci["istem"])
        self.assertTrue((proje / (ilk[1] + ".jsonl")).exists())

    def yenilendi(self, ilk, ikinci, proje):
        bayrak, kimlik = self.oturum(ikinci)
        self.assertEqual(bayrak, "--session-id")
        self.assertNotEqual(kimlik, ilk[1])
        self.assertIn("önceki konuşması", ikinci["istem"])
        self.assertFalse((proje / (ilk[1] + ".jsonl")).exists())
        self.assertFalse((proje / ilk[1]).exists())
        self.assertTrue((proje / "baskasi.jsonl").exists())

    def test_sonradan_gizlenen_deger(self):
        ilk, ikinci, proje = self.iki_mesaj(lambda: mesaj.gizle_metin("d1", f"{{İsim|{DIGER_AD}}}", []))
        self.yenilendi(ilk, ikinci, proje)
        self.assertNotIn(DIGER_AD, ikinci["istem"])
        self.assertIn("[İSİM_2]", ikinci["istem"])

    def test_belge_degisti(self):
        ilk, ikinci, proje = self.iki_mesaj(lambda: self.belge.write_text("Yeni metin.", encoding="utf-8"))
        self.yenilendi(ilk, ikinci, proje)

    def test_kayip_oturum_yeniden_kurulur(self):
        self.sor("Bir.")
        kayip = sahte.sonuc("", True, startup_failure_reason="resume_target_not_found")
        self.senaryo(sahte.cevap("x"), [kayip], sahte.cevap("İki."))
        gecmis = [{"kim": "ben", "metin": "Kira ne kadar?"}, {"kim": "yz", "metin": "Bir."}]
        self.sohbet.gonder(self.istek("Peki?", gecmis=gecmis))
        olaylar = self.bekle()
        self.assertEqual(olaylar[-1]["metin"], "İki.")
        son = self.cagrilar()[-1]
        self.assertEqual(self.oturum(son)[0], "--session-id")
        self.assertIn("Yardımcı: Bir.", son["istem"])

    def test_sohbet_ve_dosya_silme(self):
        self.sor('⟦{"is": "ogren", "metin": "bilgi"}⟧')
        ilk = self.oturum(self.cagrilar()[0])[1]
        proje = self.eski_kayit(ilk)
        self.assertEqual(self.sohbet.sil("s1"), {"tamam": True})
        self.assertFalse(Path(sohbet.sohbet_yolu("s1")).exists())
        self.assertFalse((proje / (ilk + ".jsonl")).exists())
        self.assertTrue((proje / "baskasi.jsonl").exists())
        self.sor("Yine.")
        self.assertEqual(self.sohbet.dosya_sil("d1"), {"tamam": True})
        self.assertFalse(Path(sohbet.sohbet_yolu("s1")).exists())
        self.assertFalse(Path(sohbet.ogrenilen_yolu("d1")).exists())

    def test_gecersiz_kimlik_hicbir_sey_silmez(self):
        proje = self.eski_kayit(str(uuid.uuid4()))
        onceki = sorted(proje.iterdir())
        for kimlik in ("", "..", "*", "baskasi", None, "../proje"):
            claude_cli.oturum_sil(kimlik)
        self.assertEqual(sorted(proje.iterdir()), onceki)


class KopruTesti(Taban):
    def test_olaylar_sirayla_sayfaya_gider(self):
        from uygulama.ana import Kopru
        kopru = Kopru()
        cagrilan = queue.Queue()
        kopru._pencere = mock.Mock(evaluate_js=cagrilan.put)
        kopru._sohbet._tarayici = self.tarayici
        self.senaryo(sahte.cevap("Tamam."))
        self.assertEqual(kopru.sohbet_gonder(self.istek()), {"tamam": True})
        kopru._sayfa_hazir.set()
        while True:
            betik = cagrilan.get(timeout=30)
            self.assertTrue(betik.startswith("sohbetOlayi("))
            if '"bitti"' in betik:
                break
        self.assertEqual(kopru.dosya_sil("d1"), {"tamam": True})
        kopru._kapat()


if __name__ == "__main__":
    unittest.main()
