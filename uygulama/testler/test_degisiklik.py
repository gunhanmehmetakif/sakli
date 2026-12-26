"""Belge değişikliği, birleştirme ve öğrenilenler. Sahte claude, geçici klasör, uydurma veri.

    python -m unittest uygulama.testler.test_degisiklik
"""
import json
import unittest
from pathlib import Path
from unittest import mock

import docx

from uygulama import belgeler, degisiklik, kayit, mesaj, sohbet
from uygulama.testler import sahte_claude as sahte
from uygulama.testler.test_kayit import anlik, kilitli
from uygulama.testler.test_sohbet import AD, DIGER_AD, TC, Taban

SATIRLAR = ["KİRA SÖZLEŞMESİ", f"Kiracı {{İsim|{AD}}}.", "Aylık kira 16.000 TL.", f"Kefil {{İsim|{DIGER_AD}}}."]


class BelgeTaban(Taban):
    def setUp(self):
        super().setUp()
        self.belge_al("b1", SATIRLAR, ["d1"])

    def belge_al(self, kimlik, satirlar, dosyalar):
        Path(belgeler.belge_klasoru(kimlik)).mkdir(parents=True, exist_ok=True)
        belgeler.bilgi_yaz(kimlik, {"ad": "Gizli Ad", "bicim": "txt", "uzanti": ".txt", "sira": 1, "dosyalar": [],
                                    "acik": []})
        belgeler.metin_yaz(kimlik, satirlar)
        self.assertTrue(belgeler.onayla(kimlik, dosyalar, satirlar, [])["tamam"])

    def gizli(self, kimlik="b1", dosya="d1"):
        return (Path(belgeler.dosya_klasoru(dosya)) / "belgeler" / (kimlik + ".txt")).read_text(encoding="utf-8")

    def metin(self, kimlik="b1"):
        return degisiklik.metin_oku(kimlik)

    def iste(self, *istekler, **ek):
        satirlar = "\n".join("⟦" + json.dumps(i, ensure_ascii=False) + "⟧" for i in istekler)
        return self.sor("Tamam.\n" + satirlar, **ek)["istekler"]

    def karar(self, istek, karar="onay", ek=None):
        return self.sohbet.istek_sonucu("d1", "s1", istek["id"], karar, ek)


def degistir(eski, yeni, satir=3):
    return {"is": "degistir", "belge": "b1", "satir": satir, "eski": eski, "yeni": yeni}


class DegisiklikTesti(BelgeTaban):
    def test_kart_onay_ve_geri_alma(self):
        self.belge_al("b2", ["Ek."], ["d1", "d2"])
        kart, yakin, uymayan = self.iste(degistir("16.000", "18.000"), degistir("Kefil [İSİM_2]", "Kefil yok", 2),
                                         degistir("20.000", "1"))
        self.assertEqual((kart["satir"], kart["eskiSatir"], kart["yeniSatir"]),
                         (3, "Aylık kira 16.000 TL.", "Aylık kira 18.000 TL."))
        self.assertNotIn("digerDosyalar", kart)
        self.assertEqual((yakin["satir"], yakin["yeniSatir"]), (4, "Kefil yok."))
        self.assertEqual(uymayan["durum"], "olmadi")
        self.assertIn("16.000", self.gizli())
        sonuc = self.karar(kart)
        self.assertTrue(sonuc["tamam"], sonuc)
        self.assertEqual(sonuc["metin"][2], "Aylık kira 18.000 TL.")
        self.assertIn("18.000", self.gizli())
        self.assertNotIn(AD, self.gizli())
        self.assertEqual(self.karar(kart), {"tamam": False})  # only once
        self.assertTrue(self.karar(yakin)["tamam"])
        liste = degisiklik.degisiklik_listesi("b1")["degisiklikler"]
        self.assertEqual([d["satir"] for d in liste], [3, 4])
        self.assertEqual(belgeler.belge_indir("b1", "d1", self.metin(), [], lambda a, u: self.fail("soru")),
                         {"tamam": False, "hata": "degismis"})
        for bir in liste:
            self.assertTrue(degisiklik.degisiklik_geri_al("b1", bir["id"])["tamam"])
        self.assertEqual(belgeler.coz(self.metin())[0], belgeler.coz(SATIRLAR)[0])
        self.assertEqual(degisiklik.degisiklik_listesi("b1")["degisiklikler"], [])

    def test_iki_bekleyen_degisiklik_birbirini_bozmaz(self):
        bir, iki, ayni = self.iste(degistir("16.000", "18.000"), degistir("Aylık", "Yıllık"),
                                   degistir("16.000", "20.000"))
        self.assertTrue(self.karar(bir)["tamam"])
        self.assertTrue(self.karar(iki)["tamam"])
        self.assertEqual(self.metin()[2], "Yıllık kira 18.000 TL.")
        self.assertEqual(self.karar(ayni), {"tamam": False, "hata": "uymuyor"})

    def test_duzeltilen_satir_taranir_ve_gizlenir(self):
        kart = self.iste(degistir("16.000", "18.000"))[0]
        yazilan = f"Aylık kira 17.000 TL, ödeyen {AD}."
        sonuc = self.karar(kart, "duzelt", {"metin": yazilan})
        self.assertTrue(sonuc["tamam"], sonuc)
        self.assertIn("{İsim|" + AD + "}", self.metin()[2])
        self.assertIn("17.000 TL, ödeyen [İSİM_1]", self.gizli())
        self.sor("Peki.")
        istem = self.cagrilar()[-1]["istem"]
        self.assertIn("düzeltildi", istem)
        self.assertNotIn(AD, istem)

    def test_oto_ve_onay_bekleyenler(self):
        kart = self.iste(degistir("16.000", "18.000"), izinler={"belge": "oto"})[0]
        self.assertEqual(kart["durum"], "yapildi")
        self.assertEqual(kart["sonuc"]["metin"][2], "Aylık kira 18.000 TL.")
        self.iste(degistir("18.000", "19.000"))
        self.sor("Peki.")
        istem = self.cagrilar()[-1]["istem"]
        self.assertIn("onay bekliyor", istem)
        self.assertEqual(self.kayit()["bekleyen"], [])
        self.assertIn("18.000", self.gizli())

    def test_word_olarak_indirme(self):
        self.assertTrue(self.karar(self.iste(degistir("16.000", "18.000"))[0])["tamam"])
        for gizli, beklenen, olmayan in ((True, "İSİM_1", AD), (False, AD, "İSİM_1")):
            hedef = self.kok / f"c{int(gizli)}.docx"
            sonuc = degisiklik.duzenlenmis_indir("b1", "d1", gizli, lambda a, u: str(hedef))
            self.assertTrue(sonuc["tamam"], sonuc)
            yazi = "\n".join(p.text for p in docx.Document(hedef).paragraphs)
            self.assertIn(beklenen, yazi)
            self.assertIn("18.000", yazi)
            self.assertNotIn(olmayan, yazi)


class BirlestirmeTesti(BelgeTaban):
    def birlestir(self, kalan="İSİM_1", a="[İSİM_1]", b="[İSİM_2]"):
        kart = self.iste({"is": "birlestir", "a": a, "b": b})[0]
        self.assertEqual(kart["etiketA"], a.strip("[]"))
        return self.karar(kart, ek={"kalan": kalan})

    def test_birlestirme_ve_geri_alma(self):
        self.belge_al("b2", ["{İsim|Selim Uzunoğlu} tanık."], ["d1"])
        self.sor(f"[İSİM_2] kim?", metin=f"{{İsim|{DIGER_AD}}} kim?")
        sonuc = self.birlestir()
        self.assertTrue(sonuc["tamam"], sonuc)
        self.assertEqual(sonuc["etiketler"]["d1"][DIGER_AD], "İSİM_1_YAZIM_2")
        self.assertIn("Kefil [İSİM_1_YAZIM_2].", self.gizli())
        self.assertIn("[İSİM_3] tanık.", self.gizli("b2"))
        self.assertNotIn("[İSİM_2]", json.dumps(self.kayit()["gecmis"], ensure_ascii=False))
        metin, bilinmeyen = mesaj.gercege_cevir("d1", "[İSİM_1_YAZIM_2] ve [İSİM_2]")
        self.assertEqual((metin, bilinmeyen), (f"{{İsim|{DIGER_AD}}} ve [İSİM_2]", ["İSİM_2"]))
        self.assertEqual(mesaj.gizle_metin("d1", "{İsim|Yeni Kişioğlu}", []), "[İSİM_4]")
        self.sor("Peki.")
        self.assertIn("--session-id", self.cagrilar()[-1]["argv"])
        sonuc = self.sohbet.birlestirme_geri_al("d1")
        self.assertTrue(sonuc["tamam"], sonuc)
        self.assertIn("Kefil [İSİM_2].", self.gizli())
        self.assertEqual(mesaj.gizle_metin("d1", "{İsim|Yeni Kişioğlu}", []), "[İSİM_4]")
        self.assertEqual(self.sohbet.birlestirme_geri_al("d1"), {"tamam": False, "hata": "yok"})

    def test_kisi_olmayan_birlesmez(self):
        onceki = belgeler.havuz_kayitlari("d1")
        self.assertEqual(self.birlestir(b="[TC_1]"), {"tamam": False, "hata": "uymuyor"})
        self.assertEqual(self.birlestir(kalan="İSİM_9"), {"tamam": False, "hata": "uymuyor"})
        self.assertEqual(belgeler.havuz_kayitlari("d1"), onceki)

    def test_yarida_kalirsa_onceki_hal(self):
        self.belge_al("b2", [f"{{İsim|{DIGER_AD}}} imzaladı."], ["d1"])
        onceki = (belgeler.havuz_kayitlari("d1"), self.gizli(), self.gizli("b2"))
        kart = self.iste({"is": "birlestir", "a": "[İSİM_1]", "b": "[İSİM_2]"})[0]
        asil = kayit.dosya_yaz
        sayac = []

        def bozuk(klasor, ad, metin):
            if ad.endswith(".txt"):
                sayac.append(ad)
                if len(sayac) == 2:
                    raise OSError("disk")
            asil(klasor, ad, metin)

        with mock.patch.object(kayit, "dosya_yaz", bozuk):
            self.assertEqual(self.karar(kart, ek={"kalan": "İSİM_1"}), {"tamam": False, "hata": "yazilamadi"})
        self.assertEqual((belgeler.havuz_kayitlari("d1"), self.gizli(), self.gizli("b2")), onceki)


class Kesildi(BaseException):
    """The program is killed: no `except` of the program runs."""


class OkunamayanDosyaTesti(BelgeTaban):
    def setUp(self):
        super().setUp()
        self.belge_al("b2", [f"{{İsim|{DIGER_AD}}} imzaladı."], ["d1"])
        self.sor('⟦{"is": "ogren", "metin": "bilgi"}⟧')
        self.havuz = Path(belgeler.havuz_yolu("d1"))
        self.yedek = Path(belgeler.yedek_yolu("d1"))
        self.ogrenilen = Path(sohbet.ogrenilen_yolu("d1"))
        self.sohbet_kaydi = Path(sohbet.sohbet_yolu("s1"))

    def birlestir(self):
        return self.sohbet._birlestir("d1", "s1", {"a": "[İSİM_1]", "b": "[İSİM_2]"}, "onay", {"kalan": "İSİM_1"})

    def her_iki_halde(self, yol, dene, klasor=None):
        """dene() fails and changes nothing, with the file locked and with it broken."""
        klasor = klasor or self.veri
        once = anlik(klasor)
        with kilitli(yol):
            dene()
        self.assertEqual(anlik(klasor), once)
        saglam = yol.read_bytes()
        yol.write_bytes(b'[["yar')
        once = anlik(klasor)
        dene()
        self.assertEqual(anlik(klasor), once)
        yol.write_bytes(saglam)

    def test_havuz(self):
        def dene():
            onay = belgeler.onayla("b1", ["d1"], self.metin(), [])
            self.assertEqual(onay, {"tamam": False, "hata": "yazilamadi"})
            self.assertEqual(self.birlestir(), {"tamam": False, "hata": "yazilamadi"})
            self.assertRaises(belgeler.OkunamadiHatasi, mesaj.gizle_metin, "d1", "{İsim|Yeni Kişi}", [])

        self.her_iki_halde(self.havuz, dene)
        self.assertTrue(self.birlestir()["tamam"])

    def test_birlestirme_yedegi(self):
        self.assertTrue(self.birlestir()["tamam"])

        def dene():
            self.assertEqual(self.sohbet.birlestirme_geri_al("d1"), {"tamam": False, "hata": "yazilamadi"})
            self.assertEqual(self.birlestir(), {"tamam": False, "hata": "yazilamadi"})

        self.her_iki_halde(self.yedek, dene)

    def test_sohbet_kaydi(self):
        def dene():
            self.assertEqual(self.birlestir(), {"tamam": False, "hata": "yazilamadi"})
            self.assertEqual(self.sohbet.istek_sonucu("d1", "s1", "i1", "onay"),
                             {"tamam": False, "hata": "yazilamadi"})
            self.assertFalse(self.sohbet.gonder(self.istek())["tamam"])

        # a send rewrites Claude's folder first: only the private records are compared
        self.her_iki_halde(self.sohbet_kaydi, dene, self.veri / "asillar")

    def test_ogrenilen(self):
        kimlik = self.sohbet.ogrenilen_listesi("d1")["liste"][0]["id"]

        def dene():
            self.assertEqual(self.sohbet._ogren("d1", {}, "yeni bilgi"), "olmadi")
            self.assertEqual(self.sohbet._unut("d1", {}, kimlik), "olmadi")
            self.assertEqual(self.sohbet.ogrenilen_sil("d1", kimlik), {"tamam": False})
            self.assertFalse(self.sohbet.ogrenilen_duzelt("d1", kimlik, "başka")["tamam"])
            self.assertEqual(self.sohbet.ogrenilen_listesi("d1"), {"liste": []})

        self.her_iki_halde(self.ogrenilen, dene)
        self.assertEqual(len(self.sohbet.ogrenilen_listesi("d1")["liste"]), 1)

    def test_geri_alirken_kilitli_havuz_sonraki_kisiyi_silmez(self):
        self.assertTrue(self.birlestir()["tamam"])
        mesaj.gizle_metin("d1", "{İsim|Selin Arkan}", [])
        once = anlik(self.veri)
        with kilitli(self.havuz):
            self.assertFalse(self.sohbet.birlestirme_geri_al("d1")["tamam"])
        self.assertEqual(anlik(self.veri), once)
        self.assertTrue(self.sohbet.birlestirme_geri_al("d1")["tamam"])
        self.assertIn("Selin Arkan", [k[3] for k in belgeler.havuz_kayitlari("d1")])

    def test_iki_kez_kilitli_ucuncude_acik(self):
        sayac = []

        def iki_kez(yol, *a, **k):
            if str(yol) == str(self.havuz) and len(sayac) < 2:
                sayac.append(1)
                raise PermissionError("kilitli")
            return open(yol, *a, **k)

        with mock.patch.object(belgeler, "open", iki_kez, create=True):
            self.assertTrue(belgeler.havuz_kayitlari("d1"))
        self.assertEqual(len(sayac), 2)

    def test_dosya_yoksa_bos_baslar(self):
        self.assertEqual(belgeler.havuz_kayitlari("yok"), [])
        self.assertEqual(sohbet.ogrenilenler("yok"), [])
        self.assertEqual(sohbet.kayit_oku("yok", "d1")["gecmis"], [])

    def hal(self):
        return belgeler.havuz_kayitlari("d1"), self.gizli(), self.gizli("b2")

    def kesilen(self, sira, hata):
        """The merge stops at its write number `sira`. True if it had so many writes."""
        asil, sayac = kayit.dosya_yaz, []

        def kes(klasor, ad, metin):
            sayac.append(ad)
            if len(sayac) == sira:
                raise hata
            asil(klasor, ad, metin)

        with mock.patch.object(kayit, "dosya_yaz", kes):
            try:
                degisiklik.birlestir("d1", {"a": "İSİM_1", "b": "İSİM_2"}, {"kalan": "İSİM_1"})
            except Kesildi:
                pass
        return len(sayac) >= sira

    def test_her_yazmada_kesilme_acilista_geri_alinir(self):
        once = self.hal()
        sira = 1
        while self.kesilen(sira, Kesildi()):
            degisiklik.yarim_birlestirmeleri_geri_al()
            self.assertEqual(self.hal(), once, sira)
            self.assertEqual(degisiklik.yedek_oku("d1"), [], sira)
            sira += 1
        self.assertEqual(sira, 6)  # backup, pool, two documents, the "done" mark
        self.assertTrue(degisiklik.yedek_oku("d1")[-1]["bitti"])
        degisiklik.yarim_birlestirmeleri_geri_al()
        self.assertNotEqual(self.hal(), once)  # a finished merge stays

    def test_her_yazmada_hata_eski_hali_birakir(self):
        once = self.hal()
        for sira in range(1, 6):
            self.assertTrue(self.kesilen(sira, OSError("disk")))
            self.assertEqual(self.hal(), once, sira)
            self.assertEqual(degisiklik.yedek_oku("d1"), [], sira)

    def test_bozuk_sohbet_silinir_kilitli_silinmez(self):
        once = anlik(self.veri)
        with kilitli(self.sohbet_kaydi):
            self.assertEqual(self.sohbet.sil("s1"), {"tamam": False})
            self.assertEqual(self.sohbet.dosya_sil("d1"), {"tamam": False})
        self.assertEqual(anlik(self.veri), once)
        with kilitli(Path(belgeler.belge_klasoru("b1")) / "bilgi.json"):
            self.assertEqual(self.sohbet.dosya_sil("d1"), {"tamam": False})
            self.assertEqual(belgeler.dosya_sil("d1"), {"tamam": False})
        self.assertEqual(anlik(self.veri), once)
        self.sohbet_kaydi.write_bytes(b"{yar")
        self.assertEqual(self.sohbet.sil("s1"), {"tamam": True})
        self.assertFalse(self.sohbet_kaydi.exists())


class TaslakTesti(BelgeTaban):
    SATIRLAR = ["# Taslak", f"Sayın {{İsim|{AD}}}, **önemli** ihtar.", "## Sonuç", "Ek ｛not｝."]

    def indir(self, gizli, satirlar=None, ad="Taslak.docx"):
        hedef = self.veri / ad
        self.istenen = []

        def sor(oneri, uzanti):
            self.istenen.append(oneri)
            return str(hedef) if ad else None

        sonuc = degisiklik.taslak_indir(satirlar or self.SATIRLAR, "d1", gizli, sor)
        return sonuc, hedef

    def test_gizli_word_baslik_ve_kalin(self):
        sonuc, hedef = self.indir(True)
        self.assertEqual(sonuc, {"tamam": True, "ad": "Taslak.docx"})
        self.assertEqual(self.istenen, ["Taslak.docx"])
        p = docx.Document(str(hedef)).paragraphs
        self.assertEqual([x.text for x in p], ["Taslak", "Sayın [İSİM_1], önemli ihtar.", "Sonuç", "Ek {not}."])
        self.assertEqual([p[0].style.name, p[2].style.name], ["Heading 1", "Heading 2"])
        self.assertEqual([r.text for r in p[1].runs if r.bold], ["önemli"])

    def test_gercek_adlarla_kayit_degismez(self):
        once = anlik(self.veri / "asillar")
        sonuc, hedef = self.indir(False)
        self.assertTrue(sonuc["tamam"])
        self.assertEqual(docx.Document(str(hedef)).paragraphs[1].text, f"Sayın {AD}, önemli ihtar.")
        self.assertEqual(anlik(self.veri / "asillar"), once)

    def test_acik_kalan_yazilmaz(self):
        ilk, soyad = AD.split()
        for satir in (f"{AD} geldi.", f"**{ilk}** {soyad} geldi."):
            with mock.patch.object(belgeler, "gizle", return_value={"metin": satir, "acilanlar": []}):
                sonuc, hedef = self.indir(True, [satir])
            self.assertEqual(sonuc["hata"], "acik_kaldi", satir)
            self.assertFalse(hedef.exists())
            self.assertEqual(self.istenen, [])

    def test_vazgecince_dosya_yok(self):
        sonuc, hedef = self.indir(True, ad="")
        self.assertEqual(sonuc, {"tamam": False, "vazgecildi": True})
        self.assertFalse((self.veri / "asillar" / "taslak.docx").exists())


class OgrenilenTesti(BelgeTaban):
    def test_listele_duzelt_sil(self):
        self.sor('⟦{"is": "ogren", "metin": "bilgi"}⟧')
        kimlik = self.sohbet.ogrenilen_listesi("d1")["liste"][0]["id"]
        self.assertEqual(self.sohbet.ogrenilen_duzelt("d1", kimlik, f"{AD} kiracıdır."), {"tamam": True})
        self.assertEqual(self.sohbet.ogrenilen_listesi("d1")["liste"][0]["metin"], f"{{İsim|{AD}}} kiracıdır.")
        self.sor("Peki.")
        yer = Path(self.cagrilar()[-1]["cwd"])
        self.assertNotIn(AD, (yer / "ogrenilen.txt").read_text(encoding="utf-8"))
        self.assertEqual(self.sohbet.ogrenilen_sil("d1", kimlik), {"tamam": True})
        self.assertEqual(self.sohbet.ogrenilen_listesi("d1"), {"liste": []})


if __name__ == "__main__":
    unittest.main()
