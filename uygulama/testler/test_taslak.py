"""Taslaklar: oluşturma, kopya, düzeltme, elle yazma, sürümler, Word. Sahte claude, geçici klasör, uydurma veri.

    python -m unittest uygulama.testler.test_taslak
"""
import json
import threading
import time
import unittest
import zipfile
from pathlib import Path
from unittest import mock

import docx

from sansurleme.word_dosyasi import word_oku
from uygulama import belgeler, degisiklik, kayit, mesaj, sohbet, taslak, word_kopya
from uygulama.testler import sahte_claude as sahte
from uygulama.testler.test_degisiklik import BelgeTaban
from uygulama.testler.test_sohbet import AD, DIGER_AD, TC, SahteTarayici

YENI_AD = "Nermin Yıldırak"


class AdBulanTarayici(SahteTarayici):
    """Marks one name the pool does not know yet."""

    def metin_tara(self, metin, havuzlar=(), bekleme=0):
        satirlar = super().metin_tara(metin)
        return [satir.replace(YENI_AD, "{İsim|" + YENI_AD + "}") for satir in satirlar]


def kalip(nesne):
    return "⟦" + json.dumps(nesne, ensure_ascii=False) + "⟧"


def blok(govde, ad="İhtarname", **ek):
    return kalip({"is": "taslak", "ad": ad, **ek}) + "\n" + govde + "\n⟦taslak sonu⟧"


GOVDE = ("# İHTARNAME\n\nKiracı [İSİM_1], kimlik [TC_1]. ⟦kaynak:b1:2⟧\n"
         "**Borç:** ........ TL, son gün ........")


class TaslakTaban(BelgeTaban):
    TAMAMLAT = False

    def setUp(self):
        super().setUp()
        self.tarayici = AdBulanTarayici()
        self.sohbet._tarayici = self.tarayici
        if not self.TAMAMLAT:  # the second round has its own tests
            self.sohbet._taslagi_tamamlat = lambda calisma: None

    def yap(self, *cevap, **ek):
        """The requests of an answer made of these blocks."""
        return self.sor("\n".join(cevap), **ek)["istekler"]

    def taslak_yap(self, govde=GOVDE, **ek):
        istek = self.yap(blok(govde, **ek))[0]
        self.assertEqual(istek["durum"], "yapildi", istek)
        return istek, istek["sonuc"]["belge"]["id"]

    def klasorler(self):
        return sorted(belgeler.belge_kimlikleri())

    def duzelt(self, belge_id, *degisiklikler):
        return self.yap(kalip({"is": "taslak_duzelt", "taslak": belge_id, "degisiklikler": list(degisiklikler)}))[0]

    def docx_kaynak(self):
        """An uploaded Word document b9 with a bold word, approved in d1."""
        belge = docx.Document()
        belge.core_properties.author = DIGER_AD
        belge.add_heading("KİRA SÖZLEŞMESİ", level=1)
        p = belge.add_paragraph("Kiracı ")
        p.add_run(AD).bold = True
        p.add_run(" kirayı öder.")
        belge.add_paragraph("Aylık kira 16.000 TL.")
        belge.add_paragraph("Depozito yoktur.")
        yol = self.kok / "Sözleşme.docx"
        belge.save(yol)
        belgeler.bilgi_yaz("b1", {**belgeler.bilgi_oku("b1"), "ozet": ""})  # the fixture has no digest
        kimlik = belgeler.belge_al(str(yol), dosya_id="d1")["id"]
        satirlar = word_oku(yol)[1].replace(AD, "{İsim|" + AD + "}").split("\n")
        self.assertTrue(belgeler.onayla(kimlik, ["d1"], satirlar, [])["tamam"])
        return kimlik, satirlar


class OlusturmaTesti(TaslakTaban):
    def test_olusturma_etiketler_ve_alanlar(self):
        bitti = self.sor("Taslağı hazırladım.\n" + blok(GOVDE, bag=["b1"]))
        istek = bitti["istekler"][0]
        self.assertEqual(bitti["metin"], "Taslağı hazırladım.")
        self.assertEqual((istek["is"], istek["ad"], istek["bag"], istek["durum"]),
                         ("taslak", "İhtarname", ["b1"], "yapildi"))
        self.assertEqual(set(istek), {"id", "is", "ad", "bag", "durum", "sonuc"})
        sonuc = istek["sonuc"]
        kimlik = sonuc["belge"]["id"]
        self.assertEqual((sonuc["yeni"], sonuc["uymayan"], sonuc["bos"], sonuc["belge"]["kaynak"]), (True, 0, 2, ""))
        self.assertEqual(sonuc["metin"][2], f"Kiracı {{İsim|{AD}}}, kimlik {{Kimlik numarası|{TC}}}. ")
        self.assertNotIn("kaynak", "\n".join(sonuc["metin"]))
        self.assertIn(AD, sonuc["etiketler"]["d1"])
        gizli = self.gizli(kimlik)
        self.assertIn("[İSİM_1]", gizli)
        self.assertNotIn(AD, gizli)
        self.assertNotIn(TC, gizli)
        bilgi = belgeler.bilgi_oku(kimlik)
        self.assertEqual((bilgi["bicim"], bilgi["ozet"], bilgi["dosyalar"]), ("taslak", "", ["d1"]))
        self.assertIsNone(belgeler.tarama_isi(kimlik))
        self.assertEqual(belgeler.belge_indir(kimlik, "d1", sonuc["metin"], [], lambda a, u: self.fail("soru")),
                         {"tamam": False, "hata": "yazilamadi"})
        self.assertEqual(belgeler.metinler()[kimlik], sonuc["metin"])
        self.sor("Peki.")
        cagri = self.cagrilar()[-1]
        self.assertIn(f'- {{"is": "taslak", "taslak": "{kimlik}"}}: yapıldı, metni belgeler/{kimlik}.txt', cagri["istem"])
        self.assertNotIn("İHTARNAME", cagri["istem"])
        self.assertNotIn(AD, cagri["istem"])
        self.assertIn(f"{kimlik} | taslak | sayfa bilinmiyor",
                      (Path(cagri["cwd"]) / "belgeler.txt").read_text(encoding="utf-8"))

    def test_govde_akista_hic_gorunmez(self):
        cevap = "Hazır.\n" + blok(GOVDE + "\nGİZLİGÖVDE satırı") + "\n" + blok("İKİNCİGÖVDE", "Yazı") + "\nBitti."
        senaryo = [sahte.baslangic_olayi(), sahte.blok()]
        for i in range(0, len(cevap), 7):
            senaryo += [sahte.yazi(cevap[i:i + 7]), {"bekle": 0.01}]
        self.senaryo(senaryo + [sahte.sonuc(cevap)])
        with mock.patch.object(sohbet, "PARCA_ARALIGI", 0):
            self.sohbet.gonder(self.istek())
            olaylar = self.bekle()
        parcalar = [o["metin"] for o in olaylar if o["olay"] == "parca"]
        self.assertTrue(parcalar)
        for metin in parcalar + [olaylar[-1]["metin"]]:
            for kalinti in ("GÖVDE", "İHTAR", "⟦", "taslak"):
                self.assertNotIn(kalinti, metin)
        self.assertEqual(len([o for o in olaylar if o["olay"] == "is" and o["is"] == "yaz"]), 2)
        self.assertEqual([i["durum"] for i in olaylar[-1]["istekler"]], ["yapildi"] * 2)
        self.assertNotIn("GİZLİGÖVDE", json.dumps(self.kayit(), ensure_ascii=False))

    def test_yarim_blok(self):
        onceki = self.klasorler()
        bitti = self.sor("Hazır.\n" + kalip({"is": "taslak", "ad": "İhtarname"}) + "\n# Yarım metin")
        self.assertEqual(bitti["metin"], "Hazır.")
        istek = bitti["istekler"][0]
        self.assertEqual((istek["durum"], istek["hata"]), ("olmadi", "yarim"))
        self.assertEqual(self.klasorler(), onceki)
        self.assertEqual(self.sohbet.istek_sonucu("d1", "s1", istek["id"], "onay"), {"tamam": False})

    def test_tarayici_hazir_degil_ve_yeniden_deneme(self):
        onceki = self.klasorler()
        self.tarayici.durum = "yukleniyor"
        istek = self.yap(blok(GOVDE))[0]
        self.assertEqual((istek["durum"], istek["hata"]), ("olmadi", "hazir_degil"))
        self.assertEqual(self.klasorler(), onceki)
        self.assertEqual(self.sohbet.istek_sonucu("d1", "s1", istek["id"], "onay"),
                         {"tamam": False, "hata": "hazir_degil"})
        self.tarayici.durum = "hazir"
        sonuc = self.sohbet.istek_sonucu("d1", "s1", istek["id"], "onay")
        self.assertTrue(sonuc["tamam"], sonuc)
        self.assertTrue(sonuc["sonuc"]["yeni"])
        self.assertEqual(self.sohbet.istek_sonucu("d1", "s1", istek["id"], "onay"), {"tamam": False})
        self.sor("Peki.")
        self.assertIn("yapıldı, metni", self.cagrilar()[-1]["istem"])
        self.assertNotIn("yapılamadı", self.cagrilar()[-1]["istem"])

    def test_onay_basarisizsa_klasor_kalmaz(self):
        onceki = self.klasorler()
        with mock.patch.object(belgeler, "onayla", return_value={"tamam": False, "hata": "acik_kaldi"}):
            istek = self.yap(blok(GOVDE))[0]
        self.assertEqual((istek["durum"], istek["hata"]), ("olmadi", "acik_kaldi"))
        self.assertEqual(self.klasorler(), onceki)
        with mock.patch.object(kayit, "dosya_yaz", side_effect=OSError("disk")):
            sonuc = taslak.taslak_al("Ad", ["Metin."], "d1", "2026-12-01")
        self.assertEqual(sonuc, {"tamam": False, "hata": "yazilamadi"})
        self.assertEqual(self.klasorler(), onceki)

    def test_ozet_ve_durdurulan_cevap_taslak_yapmaz(self):
        onceki = self.klasorler()
        self.senaryo(sahte.cevap(blok(GOVDE)))
        self.sohbet.gonder(self.istek(""), ozet=True)
        bitti = self.bekle()[-1]
        self.assertEqual((bitti["istekler"], self.klasorler()), ([], onceki))

        durduruldu = threading.Event()

        def durduran(metin, *a, **k):
            self.sohbet.durdur("d1")
            durduruldu.set()
            return metin.split("\n")

        self.tarayici.metin_tara = durduran
        self.senaryo(sahte.cevap(blok(GOVDE)))
        (self.kok / "cagrilar.jsonl").unlink()
        self.sohbet.gonder(self.istek())
        self.assertTrue(durduruldu.wait(30))
        time.sleep(0.5)
        self.assertEqual(self.klasorler(), onceki)

    def test_taslagi_bastan_yazma(self):
        _, kimlik = self.taslak_yap()
        istek = self.yap(blok("Yeni metin [İSİM_1].", taslak=kimlik))[0]
        sonuc = istek["sonuc"]
        self.assertEqual((sonuc["belge"]["id"], sonuc["yeni"]), (kimlik, False))
        self.assertEqual(sonuc["metin"], [f"Yeni metin {{İsim|{AD}}}."])
        self.assertEqual(len(taslak.taslak_surumleri(kimlik)["surumler"]), 1)
        olmaz = self.yap(blok("x", taslak="b1"))[0]
        self.assertEqual(olmaz["hata"], "uymuyor")


class KopyaVeDuzeltmeTesti(TaslakTaban):
    def test_kopya_cok_satirli_ve_uymayan(self):
        kaynak, satirlar = self.docx_kaynak()
        sira = next(i for i, s in enumerate(satirlar) if "16.000" in s) + 1
        depozito = next(i for i, s in enumerate(satirlar) if "Depozito" in s) + 1
        istek = self.yap(kalip({"is": "kopya", "belge": kaynak, "ad": "Yeni [İSİM_1]", "degisiklikler": [
            {"satir": sira, "eski": "16.000", "yeni": "18.000"},
            {"satir": sira, "eski": "TL.", "ekle": "Artış yıllıktır.\nÖdeme peşindir: [İSİM_1]."},
            {"satir": depozito, "eski": "Depozito", "sil": True},
            {"satir": 1, "eski": "olmayan söz", "yeni": "x"}]}))[0]
        self.assertEqual(istek["durum"], "yapildi", istek)
        sonuc = istek["sonuc"]
        kimlik = sonuc["belge"]["id"]
        self.assertEqual((sonuc["uymayan"], sonuc["belge"]["kaynak"], istek["bag"], istek["ad"]),
                         (1, kaynak, [kaynak], f"Yeni {AD}"))
        metin = "\n".join(sonuc["metin"])
        self.assertIn("18.000 TL.\nArtış yıllıktır.\nÖdeme peşindir: {İsim|" + AD + "}.", metin)
        self.assertNotIn("Depozito", metin)
        self.assertNotIn(AD, self.gizli(kimlik))
        self.assertIn("16.000", self.gizli(kaynak))  # the source stays
        self.assertTrue(Path(belgeler.belge_klasoru(kimlik), "asil.docx").is_file())
        self.assertEqual(json.loads(Path(belgeler.belge_klasoru(kimlik), "kaynak.json").read_text(encoding="utf-8")),
                         satirlar)
        fark = taslak.taslak_farki(kimlik)["satirlar"]
        self.assertIn(("cikan", None), [(f["tur"], f["satir"]) for f in fark])
        self.assertIn("giren", [f["tur"] for f in fark])
        self.sor("Peki.")
        istem = self.cagrilar()[-1]["istem"]
        self.assertIn("1 değişiklik yerine konamadı", istem)
        self.assertIn(f"kaynak: {kaynak}",
                      (Path(self.cagrilar()[-1]["cwd"]) / "belgeler.txt").read_text(encoding="utf-8"))

    def test_kopya_word_olmayan_kaynak_ve_hic_uymama(self):
        istek = self.yap(kalip({"is": "kopya", "belge": "b1", "ad": "Kopya"}))[0]
        self.assertEqual(istek["durum"], "yapildi", istek)
        kimlik = istek["sonuc"]["belge"]["id"]
        self.assertFalse(Path(belgeler.belge_klasoru(kimlik), "asil.docx").exists())
        self.assertEqual(belgeler.coz(istek["sonuc"]["metin"])[0], belgeler.coz(self.metin())[0])
        onceki = self.klasorler()
        istek = self.yap(kalip({"is": "kopya", "belge": "b1", "ad": "Kopya",
                                "degisiklikler": [{"satir": 1, "eski": "yok", "yeni": "x"}]}))[0]
        self.assertEqual((istek["durum"], istek["hata"]), ("olmadi", "uymuyor"))
        self.assertEqual(self.klasorler(), onceki)

    def test_yanlis_kimlik_sozlerin_oldugu_belgeye_gider(self):
        kaynak, satirlar = self.docx_kaynak()
        sira = next(i for i, s in enumerate(satirlar) if "Depozito" in s) + 1
        istek = self.yap(kalip({"is": "kopya", "belge": "b1", "ad": "Kopya", "degisiklikler": [
            {"satir": sira, "eski": "Depozito yoktur.", "yeni": "Depozito 5.000 TL."}]}))[0]
        self.assertEqual((istek["durum"], istek["bag"]), ("yapildi", [kaynak]))
        self.assertEqual(istek["sonuc"]["belge"]["kaynak"], kaynak)
        self.assertIn("Depozito 5.000 TL.", istek["sonuc"]["metin"])

    def test_yalniz_satir_numarasi_ekler_ama_silmez(self):
        eski = belgeler.coz(self.metin())[0].split("\n")
        istek = self.yap(kalip({"is": "kopya", "belge": "b1", "ad": "Kopya", "degisiklikler": [
            {"satir": 0, "ekle": "# BAŞLIK"}, {"satir": 1, "ekle": "Yeni madde."},
            {"satir": 1, "sil": True}, {"satir": 999, "ekle": "x"}]}))[0]
        self.assertEqual(istek["sonuc"]["uymayan"], 2)  # a removal must name the words of its line
        self.assertEqual(belgeler.coz(istek["sonuc"]["metin"])[0].split("\n"),
                         ["# BAŞLIK", eski[0], "Yeni madde."] + eski[1:])

    def test_degistir_taslakta_sorulmadan_duzeltir(self):
        _, kimlik = self.taslak_yap("Kira 16.000 TL.\nKiracı [İSİM_1].")
        yukleme, taslakta = self.yap(kalip({"is": "degistir", "belge": "b1", "satir": 3, "eski": "16.000",
                                            "yeni": "18.000"}),
                                     kalip({"is": "degistir", "belge": kimlik, "satir": 1, "eski": "16.000",
                                            "yeni": "19.000"}))
        self.assertEqual((yukleme["is"], yukleme["durum"]), ("degistir", "bekliyor"))
        self.assertEqual((taslakta["is"], taslakta["durum"]), ("taslak_duzelt", "yapildi"))
        self.assertIn("19.000", self.gizli(kimlik))
        self.assertIn("16.000", self.gizli())

    def test_disk_hatasinda_eski_hal_kalir(self):
        _, kimlik = self.taslak_yap("Kira 16.000 TL.")
        onceki = (self.gizli(kimlik), self.metin(kimlik), belgeler.bilgi_oku(kimlik))
        asil = belgeler.json_yaz

        def bozuk(yol, nesne):
            if yol.endswith("surumler.json") and nesne:
                raise OSError("disk")
            asil(yol, nesne)

        with mock.patch.object(belgeler, "json_yaz", bozuk):
            istek = self.duzelt(kimlik, {"satir": 1, "eski": "16.000", "yeni": "18.000"})
        self.assertEqual((istek["durum"], istek["hata"]), ("olmadi", "yazilamadi"))
        self.assertEqual((self.gizli(kimlik), self.metin(kimlik), belgeler.bilgi_oku(kimlik)), onceki)
        self.assertEqual(taslak.taslak_surumleri(kimlik), {"surumler": []})

    def test_geri_alma(self):
        yeni, kimlik = self.taslak_yap("Kira 16.000 TL.")
        duzeltme = self.duzelt(kimlik, {"satir": 1, "eski": "16.000", "yeni": "18.000"})
        self.assertEqual(self.sohbet.istek_sonucu("d1", "s1", yeni["id"], "ret"), {"tamam": False, "hata": "degismis"})
        sonuc = self.sohbet.istek_sonucu("d1", "s1", duzeltme["id"], "ret")
        self.assertTrue(sonuc["tamam"], sonuc)
        self.assertEqual(sonuc["metin"], ["Kira 16.000 TL."])
        self.assertEqual(self.gizli(kimlik), "Kira 16.000 TL.")
        self.assertEqual(self.sohbet.istek_sonucu("d1", "s1", duzeltme["id"], "ret"), {"tamam": False})
        self.assertEqual(self.sohbet.istek_sonucu("d1", "s1", yeni["id"], "ret"), {"tamam": True, "silinen": kimlik})
        self.assertNotIn(kimlik, self.klasorler())
        self.assertFalse(Path(belgeler.dosya_klasoru("d1"), "belgeler", kimlik + ".txt").exists())
        self.sor("Peki.")
        self.assertIn("avukat geri aldı", self.cagrilar()[-1]["istem"])

    def test_avukat_yazdiktan_sonra_geri_alinamaz(self):
        istek, kimlik = self.taslak_yap("Kira 16.000 TL.")
        self.assertTrue(taslak.taslak_yaz(kimlik, ["Elle."], self.tarayici.metin_tara)["tamam"])
        self.assertEqual(self.sohbet.istek_sonucu("d1", "s1", istek["id"], "ret"), {"tamam": False, "hata": "degismis"})
        self.assertEqual(self.metin(kimlik), ["Elle."])


class TamamlamaTesti(TaslakTaban):
    TAMAMLAT = True

    def iki_tur(self, ilk, ikinci):
        """Two answers one after the other; the events of the second one."""
        cagri = len(self.cagrilar())
        self.senaryo(*[sahte.cevap("Peki.")] * cagri, sahte.cevap(ilk), sahte.cevap(ikinci))
        self.assertEqual(self.sohbet.gonder(self.istek(mesajId="m2")), {"tamam": True})
        return self.bekle()[-1], self.bekle()[-1]

    def test_yerine_konamayan_degisiklik_bir_kez_tamamlatilir(self):
        _, kimlik = self.taslak_yap()
        gizli = self.gizli(kimlik).split("\n")
        borc = next(i for i, satir in enumerate(gizli) if "Borç" in satir) + 1
        ilk = kalip({"is": "taslak_duzelt", "taslak": kimlik, "degisiklikler": [
            {"satir": 1, "eski": "İHTARNAME", "yeni": "İHTAR"}, {"satir": borc, "eski": "[İSİM_1] yok", "yeni": "x"}]})
        ikinci = kalip({"is": "taslak_duzelt", "taslak": kimlik, "degisiklikler": [
            {"satir": borc, "eski": "Borç", "yeni": "Alacak"}]})
        once, sonra = self.iki_tur(ilk, ikinci)
        self.assertEqual((once["istekler"][0]["durum"], once["istekler"][0]["sonuc"]["uymayan"]), ("yapildi", 1))
        self.assertEqual((sonra["olay"], sonra["istekler"][0]["durum"]), ("bitti", "yapildi"))
        self.assertIn("# İHTAR\n", self.gizli(kimlik))
        self.assertIn("**Alacak:**", self.gizli(kimlik))
        istem = self.cagrilar()[-1]["istem"]
        self.assertIn("[İSİM_1] yok", istem)
        self.assertNotIn(AD, istem)

    def test_ikinci_tur_da_uymazsa_durur(self):
        _, kimlik = self.taslak_yap()
        kotu = kalip({"is": "taslak_duzelt", "taslak": kimlik, "degisiklikler": [{"satir": 1, "eski": "yok", "yeni": "x"}]})
        once, sonra = self.iki_tur(kotu, kotu)
        self.assertEqual([o["istekler"][0]["hata"] for o in (once, sonra)], ["uymuyor", "uymuyor"])
        time.sleep(1)
        self.assertEqual(len(self.cagrilar()), 3)
        self.assertEqual(self.sor("Peki.")["olay"], "bitti")  # the file is free again


class ElleYazmaTesti(TaslakTaban):
    def test_yazma_surumler_fark_ve_ad(self):
        _, kimlik = self.taslak_yap("Bir satır.\nİki [İSİM_1].")
        tara = self.tarayici.metin_tara
        satirlar = self.metin(kimlik)
        self.assertEqual(taslak.taslak_yaz(kimlik, satirlar, tara), {"tamam": True, "ayni": True})
        self.tarayici.taranan.clear()
        sonuc = taslak.taslak_yaz(kimlik, satirlar + [f"Tanık {YENI_AD} dinlensin."], tara)
        self.assertTrue(sonuc["tamam"], sonuc)
        self.assertEqual(self.tarayici.taranan, [f"Tanık {YENI_AD} dinlensin."])  # only the new line
        self.assertEqual(sonuc["metin"][2], "Tanık {İsim|" + YENI_AD + "} dinlensin.")
        self.assertNotIn(YENI_AD, self.gizli(kimlik))
        fark = taslak.taslak_farki(kimlik)["satirlar"]
        self.assertEqual([(f["tur"], f["satir"]) for f in fark], [("ayni", 1), ("ayni", 2), ("giren", 3)])
        surumler = taslak.taslak_surumleri(kimlik)["surumler"]
        self.assertEqual([s["kim"] for s in surumler], ["yz"])
        donus = taslak.taslak_surume_don(kimlik, surumler[0]["id"], tara)
        self.assertEqual(donus["metin"], satirlar)
        self.assertEqual([s["kim"] for s in taslak.taslak_surumleri(kimlik)["surumler"]], ["ben", "yz"])
        self.assertEqual(taslak.taslak_surume_don(kimlik, "yok", tara), {"tamam": False, "hata": "uymuyor"})
        with mock.patch.object(taslak, "EN_COK_SURUM", 3):
            for i in range(5):
                taslak.taslak_yaz(kimlik, [str(i)], tara)
        self.assertEqual(len(taslak.taslak_surumleri(kimlik)["surumler"]), 3)
        self.assertEqual(taslak.taslak_adi(kimlik, "Yeni ad"), {"tamam": True})
        self.assertEqual(belgeler.bilgi_oku(kimlik)["ad"], "Yeni ad")
        self.assertEqual(taslak.taslak_yaz("b1", ["x"], tara), {"tamam": False, "hata": "yazilamadi"})
        self.tarayici.durum = "yukleniyor"
        self.assertEqual(taslak.taslak_yaz(kimlik, ["yeni"], tara), {"tamam": False, "hata": "hazir_degil"})

    def test_eski_taslak_alinir_ve_tek_yedek(self):
        klasor = Path(kayit.yol("kayit"))
        klasor.mkdir(parents=True, exist_ok=True)
        (klasor / "ayarlar.json").write_text("bir", encoding="utf-8")
        yedek = Path(kayit.yol("kayit_yedek_taslak")) / "ayarlar.json"
        with mock.patch.object(taslak.shutil, "copytree", side_effect=OSError("disk")):
            self.assertEqual(taslak.taslak_al("Eski", ["x"], "d1", "2026-11-01"),
                             {"tamam": False, "hata": "yazilamadi"})
        self.tarayici.durum = "yukleniyor"  # no scan is needed
        sonuc = taslak.taslak_al("Eski", [f"Sayın {AD},", "saygılar."], "d1", "2026-11-01")
        self.assertTrue(sonuc["tamam"], sonuc)
        self.assertEqual(sonuc["belge"]["gun"], "2026-11-01")
        self.assertIn("{İsim|" + AD + "}", sonuc["metin"][0])
        self.assertNotIn(AD, self.gizli(sonuc["belge"]["id"]))
        (klasor / "ayarlar.json").write_text("iki", encoding="utf-8")
        self.assertTrue(taslak.taslak_al("Eski2", ["y"], "d1", "2026-11-01")["tamam"])
        self.assertEqual(yedek.read_text(encoding="utf-8"), "bir")


class WordTesti(TaslakTaban):
    def indir(self, kimlik, gizli):
        hedef = self.kok / f"cikan{int(gizli)}.docx"
        adlar = []
        sonuc = taslak.taslak_word_indir(kimlik, "d1", gizli, lambda a, u: adlar.append(a) or str(hedef))
        self.assertTrue(sonuc["tamam"], sonuc)
        self.assertEqual(adlar, ["Taslak.docx"])
        return sonuc, hedef

    def her_parca(self, yol):
        with zipfile.ZipFile(yol) as paket:
            return "".join(paket.read(ad).decode("utf-8", errors="ignore") for ad in paket.namelist())

    def test_ozgun_bicim_korunur_ve_gizli_kopya(self):
        kaynak, satirlar = self.docx_kaynak()
        sira = next(i for i, s in enumerate(satirlar) if "16.000" in s) + 1
        istek = self.yap(kalip({"is": "kopya", "belge": kaynak, "ad": "Yeni", "degisiklikler": [
            {"satir": sira, "eski": "16.000", "yeni": "**18.000**"}]}))[0]
        kimlik = istek["sonuc"]["belge"]["id"]
        for gizli in (False, True):
            sonuc, hedef = self.indir(kimlik, gizli)
            self.assertFalse(sonuc["sade"], gizli)
            paragraflar = docx.Document(hedef).paragraphs
            yazi = "\n".join(p.text for p in paragraflar)
            self.assertIn("18.000", yazi)
            self.assertNotIn("**", yazi)
            self.assertEqual(paragraflar[0].style.name, "Heading 1")
            self.assertTrue(any(kosu.bold for kosu in paragraflar[1].runs))
        self.assertNotIn(AD, self.her_parca(hedef))
        self.assertNotIn(DIGER_AD, self.her_parca(hedef))
        self.assertNotIn(AD.split()[1], self.her_parca(hedef))
        with mock.patch.object(taslak.word_kopya, "kopya_yaz", return_value=False):
            self.assertTrue(self.indir(kimlik, True)[0]["sade"])

    def test_silinen_kalemin_tablo_satiri_da_gider(self):
        asil, cikti = str(self.veri / "tablo.docx"), str(self.veri / "cikti.docx")
        belge = docx.Document()
        tablo = belge.add_table(3, 2)
        for i, yazi in enumerate(["Kalem", "Tutar", "İzin", "100", "Toplam", "300"]):
            tablo.cell(i // 2, i % 2).text = yazi
        belge.save(asil)
        satirlar = [s for s in word_oku(asil)[1].split("\n") if s not in ("İzin", "100")]
        self.assertTrue(word_kopya.kopya_yaz(asil, satirlar, cikti))
        kalan = [[h.text for h in satir.cells] for satir in docx.Document(cikti).tables[0].rows]
        self.assertEqual(kalan, [["Kalem", "Tutar"], ["Toplam", "300"]])

    def test_pdf_satirlari_paragraf_olur(self):
        uzun = "Bu satır sayfanın kenarına kadar uzanan bir cümlenin"
        metin = "\n".join(["Madde 1 - Konu", uzun, "devamıdır ve burada biter.", "Kısa.", "Madde 2 - Süre", uzun, "- madde işareti",
                           "Ad:\tDeğer"])
        self.assertEqual(taslak.satirlari_birlestir(metin).split("\n"),
                         ["Madde 1 - Konu", uzun + " devamıdır ve burada biter.", "Kısa.", "Madde 2 - Süre", uzun,
                          "- madde işareti", "Ad:\tDeğer"])

    def test_sade_word(self):
        _, kimlik = self.taslak_yap()
        for gizli, beklenen, olmayan in ((True, "İSİM_1", AD), (False, AD, "İSİM_1")):
            sonuc, hedef = self.indir(kimlik, gizli)
            self.assertTrue(sonuc["sade"])
            yazi = "\n".join(p.text for p in docx.Document(hedef).paragraphs)
            self.assertIn(beklenen, yazi)
            self.assertNotIn(olmayan, self.her_parca(hedef))
            self.assertNotIn("**", yazi)
        self.assertEqual(taslak.taslak_word_indir(kimlik, "d1", True, lambda a, u: None),
                         {"tamam": False, "vazgecildi": True})


if __name__ == "__main__":
    unittest.main()
