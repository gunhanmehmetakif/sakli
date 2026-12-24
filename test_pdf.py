"""Tests of the PDF pages. Start: python -m unittest test_pdf
The PDFs are made here; nothing in them belongs to a real person."""
import base64
import random
import unittest
from unittest.mock import patch

import pymupdf

import belge
import pdf_dosyasi
import sohbet
import taslak
import veritabani
from belge import belge_ac, belge_kapat, gizli_kaydet
from kurallar import kuralla_bul
from maskeleme import elle_ekle, kodlari_ekle
from test_uygulama import SohbetTesti, UygulamaTesti

ALANLAR = [("T.C. Kimlik No", "10000000146"), ("Adı Soyadı", "Elif Demir"), ("Program", "Yönetim Bilişim Sistemleri"),
           ("Sınıf", "3. Sınıf"), ("Kayıt Tarihi", "12.09.2023")]
KOD = "YOKX7K2M9QP4"
YAZI = "Kurul üyeleri uzun toplantıda yeni raporu dikkatle dinledi ve birçok soru sordu, sonra karar verdi. " * 5


def yaz(sayfa, x, y, yazi, boy=10, **ek):
    sayfa.insert_text((x, y), yazi, fontsize=boy, fontname="arial", fontfile="C:/Windows/Fonts/arial.ttf", **ek)


def karekod_ciz(sayfa, x, y, vektor):
    """Something that looks like a QR code: 25 x 25 black and white squares."""
    r = random.Random(1)
    kareler = [(i, j) for i in range(25) for j in range(25) if r.random() < 0.5]
    if vektor:
        sekil = sayfa.new_shape()
        for i, j in kareler:
            sekil.draw_rect((x + i * 3, y + j * 3, x + i * 3 + 3, y + j * 3 + 3))
        sekil.finish(fill=(0, 0, 0), color=None)
        sekil.commit()
        return
    resim = pymupdf.Pixmap(pymupdf.csGRAY, (0, 0, 250, 250), False)
    resim.clear_with(255)
    for i, j in kareler:
        resim.set_rect((i * 10, j * 10, i * 10 + 10, j * 10 + 10), (0,))
    sayfa.insert_image((x, y, x + 75, y + 75), pixmap=resim)


def ogrenci_belgesi(yol, vektor=False, aci=0):
    """A table whose fields are written in a mixed order, a photo, a QR code, a barcode with its number."""
    belge = pymupdf.open()
    sayfa = belge.new_page()
    for i in (3, 0, 4, 2, 1):
        ad, deger = ALANLAR[i]
        yaz(sayfa, 170, 100.5 + i * 20, deger)
        yaz(sayfa, 50, 100 + i * 20, ad)
    for i in range(6):
        sayfa.draw_line((45, 86 + i * 20), (400, 86 + i * 20), width=0.5)
    for x in (45, 160, 400):
        sayfa.draw_line((x, 86), (x, 186), width=0.5)
    foto = pymupdf.Pixmap(pymupdf.csRGB, (0, 0, 60, 80), False)
    foto.clear_with(150)
    sayfa.insert_image((450, 80, 510, 160), pixmap=foto)
    karekod_ciz(sayfa, 50, 600, vektor)
    r, x = random.Random(2), 200
    for _ in range(50):
        en = r.choice((0.8, 1.6))
        sayfa.draw_rect((x, 620, x + en, 650), fill=(0, 0, 0), color=None)
        x += en + r.choice((0.8, 1.6))
    yaz(sayfa, 220, 660, KOD, 7)
    yaz(sayfa, 50, 720, "Bu belge elektronik olarak üretilmiştir.", 7)
    sayfa.insert_link({"kind": pymupdf.LINK_URI, "from": pymupdf.Rect(50, 600, 90, 640), "uri": "https://ornek.invalid/" + KOD})
    sayfa.add_text_annot((300, 30), "Elif Demir notu")
    belge.embfile_add("ek.txt", b"Elif Demir", filename="Elif Demir.txt")
    belge.set_metadata({"author": "Elif Demir"})
    belge.set_toc([[1, "Elif Demir", 1]])
    sayfa.set_rotation(aci)
    belge.save(yol)
    belge.close()


def butun_icerik(yol):
    """Everything in the file as bytes and all readable text, also outside the page."""
    with pymupdf.open(yol) as belge:
        ham = b"".join(belge.xref_object(i).encode() + (belge.xref_stream(i) or b"") for i in range(1, belge.xref_length()))
        metin = " ".join(s.get_text(flags=bayrak & ~pymupdf.TEXT_MEDIABOX_CLIP, clip=pymupdf.INFINITE_RECT())
                         for s in belge for bayrak in (pymupdf.TEXTFLAGS_TEXT, pymupdf.TEXTFLAGS_TEXT | pymupdf.TEXT_IGNORE_ACTUALTEXT))
        return ham, metin.replace("\xa0", " ") + str(belge.metadata)


def farkli_noktalar(yol, yeni_yol, kutular):
    """How many points of the page changed outside the boxes?"""
    with pymupdf.open(yol) as eski, pymupdf.open(yeni_yol) as yeni:
        a, b = eski[0].get_pixmap(), yeni[0].get_pixmap()
    adet, en, eski, yeni = 0, a.width, a.samples, b.samples
    for i in range(0, len(eski), 3):
        if eski[i:i + 3] != yeni[i:i + 3] and max(abs(x - y) for x, y in zip(eski[i:i + 3], yeni[i:i + 3])) > 3:
            y, x = divmod(i // 3, en)
            adet += not any(k.x0 - 2 <= x <= k.x1 + 2 and k.y0 - 3 <= y <= k.y1 + 2 for k in kutular)
    return adet


class PdfTestleri(UygulamaTesti):
    def sansurle(self, ad="a.pdf", isimler=("Elif Demir",)):
        """Mask the file; return the opened original, its new path and the boxes that were closed."""
        acik = belge_ac(self.klasor / ad)
        bulunan = kodlari_ekle(acik["metin"], kuralla_bul(acik["metin"]), acik["kodlar"])
        for isim in isimler:
            bulunan = elle_ekle(acik["metin"], bulunan, isim)
        yol = gizli_kaydet(acik, bulunan, 1, self.klasor, self.klasor)[0]
        belge_kapat(acik)
        with pymupdf.open(yol) as belge:
            kapaklar = [kutu for kutu, renk in pdf_dosyasi.cizim_parcalari(belge[0])
                        if renk and max(abs(a - b) for a, b in zip(renk, pdf_dosyasi.ACIK_KAPAK)) < 0.01]
        return acik, yol, kapaklar

    def kaydet(self, belge, ad="a.pdf"):
        belge.save(self.klasor / ad)
        belge.close()

    def test_tablo_satirlari_birlikte_okunur(self):
        ogrenci_belgesi(self.klasor / "a.pdf")
        acik = belge_ac(self.klasor / "a.pdf")
        belge_kapat(acik)
        self.assertEqual(acik["metin"].split("\n")[:5], [f"{ad}\t{deger}" for ad, deger in ALANLAR])
        for i, yer in enumerate(acik["yerler"]):  # every letter has its own box
            self.assertEqual(yer is None, acik["metin"][i].isspace())

    def test_iki_sutun_karismaz(self):
        belge = pymupdf.open()
        sayfa = belge.new_page()
        yaz(sayfa, 50, 60, "Tarih")
        yaz(sayfa, 310, 60, "01.02.2026")
        for x, yazi in ((50, YAZI), (310, YAZI.replace("Kurul", "Depo"))):
            sayfa.insert_textbox((x, 90, x + 235, 500), yazi, fontname="arial", fontfile="C:/Windows/Fonts/arial.ttf", fontsize=10)
        self.kaydet(belge)
        acik = belge_ac(self.klasor / "a.pdf")
        belge_kapat(acik)
        self.assertEqual(" ".join(acik["metin"].split()), "Tarih 01.02.2026 " + YAZI + YAZI.replace("Kurul", "Depo").strip())

    def test_sayfanin_kalani_ayni(self):
        for vektor in (False, True):
            ogrenci_belgesi(self.klasor / "a.pdf", vektor)
            acik, yol, kapaklar = self.sansurle()
            self.assertEqual(sorted(r["tur"] for r in acik["resimler"]), ["barkod", "karekod", "resim"])
            self.assertEqual(farkli_noktalar(self.klasor / "a.pdf", yol, kapaklar), 0)
            ham, metin = butun_icerik(yol)
            for deger in ("Elif", "Demir", "10000000146", KOD):
                self.assertNotIn(deger, metin)
                self.assertNotIn(deger.encode(), ham)
            self.assertIn("Kayıt Tarihi", metin)
            with pymupdf.open(yol) as belge:
                self.assertEqual((belge[0].get_image_info(), belge[0].get_links(), belge.embfile_count(), belge.get_toc()), ([], [], 0, []))
                for resim in acik["resimler"]:  # one colour: nothing of the code can be seen in the drawn page
                    kutu = pdf_dosyasi.resim_kutusu(resim)
                    self.assertIsNone(pdf_dosyasi.kod_turu(belge[0], kutu))

    def test_tuzaklar(self):
        """Text outside the page, in a hidden layer and in a hidden description."""
        belge = pymupdf.open()
        sayfa = belge.new_page()
        yaz(sayfa, 60, 100, "Görünen yazı")
        yaz(sayfa, 60, -200, "Elif Demir")
        sayfa.insert_text((60, 300), "Elif Demir", oc=belge.add_ocg("Elif", on=False))
        no = belge.get_new_xref()
        belge.update_object(no, "<<>>")
        belge.update_stream(no, b"/Span <</ActualText (Elif Demir)>> BDC BT /arial 12 Tf 60 400 Td <0001> Tj ET EMC")
        belge.xref_set_key(sayfa.xref, "Contents", "[" + " ".join(f"{i} 0 R" for i in [*sayfa.get_contents(), no]) + "]")
        self.kaydet(belge)
        _, yol, _ = self.sansurle()
        ham, metin = butun_icerik(yol)
        self.assertNotIn("Elif", metin)
        self.assertNotIn(b"Elif", ham)
        self.assertIn("Görünen", metin)

    def test_dar_yer_ve_iki_satir(self):
        """The label is made narrow between words, grows into empty space, and the neighbours stay."""
        belge = pymupdf.open()
        sayfa = belge.new_page()
        yaz(sayfa, 60, 100, "Su, Ali'nin evi")
        yaz(sayfa, 60, 130, "Ali")
        self.kaydet(belge)
        _, yol, kapaklar = self.sansurle(isimler=("Ali",))
        self.assertEqual(farkli_noktalar(self.klasor / "a.pdf", yol, kapaklar), 0)
        dar, genis = sorted(kapaklar, key=lambda k: k.width)
        self.assertGreater(genis.width, 2 * dar.width)
        self.assertEqual(butun_icerik(yol)[1].count("[İSİM_1]"), 4)  # two labels, read twice
        self.assertEqual(butun_icerik(yol)[1].count("İ1"), 2)  # the narrow box shows a short mark
        self.assertNotIn("Ali'nin", butun_icerik(yol)[1])

    def test_satir_sonunda_bolunen_numaralar(self):
        belge = pymupdf.open()
        sayfa = belge.new_page()
        for i, satir in enumerate(("Bize her gün şu numaradan ulaşın: 0555 000 00", "01 numaralı hat açıktır. IBAN: TR33 0006 1005 1978",
                                   "6457 8413 26 hesabına yatırın.")):
            yaz(sayfa, 60, 100 + i * 14, satir)
        self.kaydet(belge)
        _, yol, kapaklar = self.sansurle()
        metin = butun_icerik(yol)[1]
        self.assertEqual((len(kapaklar), "[TELEFON_1]" in metin, "[IBAN_1]" in metin), (4, True, True))
        for parca in ("0555", "TR33", "8413"):
            self.assertNotIn(parca, metin)
        self.assertEqual(farkli_noktalar(self.klasor / "a.pdf", yol, kapaklar), 0)

    def test_ekran_sayfalari(self):
        ogrenci_belgesi(self.klasor / "a.pdf", aci=90)
        icerik = base64.b64encode((self.klasor / "a.pdf").read_bytes()).decode()
        taslak_id = self.al(self.api.dosya_yukle("a.pdf", icerik))["taslak_id"]
        t = self.al(self.api.belge_tara(taslak_id))
        sayfa = t["sayfalar"][0]
        self.assertEqual((len(t["sayfalar"]), sayfa["no"], sayfa["genislik"], sayfa["yukseklik"]), (1, 1, 842, 595))
        self.assertEqual({k["bulgu_id"] for k in sayfa["kutular"]}, {b["id"] for b in t["bulgular"]})
        self.assertTrue(all(0 <= k["x"] <= 842 and 0 <= k["y"] <= 595 for k in sayfa["kutular"] + t["resimler"]))
        self.assertTrue(all(r["gizli"] for r in t["resimler"]))
        self.assertTrue(self.al(self.api.taslak_sayfa(taslak_id, 1))["resim"].startswith("data:image/png;base64,iVBOR"))
        self.assertIn("Sayfa", self.hata(self.api.taslak_sayfa(taslak_id, 2)))
        foto = next(r for r in t["resimler"] if r["tur"] == "resim")
        t = self.al(self.api.resim_degistir(taslak_id, foto["id"], False))
        self.assertEqual([r["id"] for r in t["resimler"] if not r["gizli"]], [foto["id"]])
        self.hata(self.api.resim_degistir(taslak_id, "yok", False))
        no = self.al(self.api.belge_onayla(taslak_id, "Satış"))["no"]
        belge = self.al(self.api.belge_getir(no))
        self.assertEqual(belge["sayfalar"], [{"no": 1, "genislik": 842, "yukseklik": 595, "kutular": []}])
        self.assertTrue(self.al(self.api.belge_sayfa(no, 1))["resim"].startswith("data:image/png;base64,"))
        with pymupdf.open(taslak.sansurlu_dosya(no)[0]) as acik:
            self.assertEqual(len(acik[0].get_image_info()), 1)  # only the opened photo is still there
        t = self.tara("Elif Demir")
        self.assertNotIn("sayfalar", t)
        self.hata(self.api.taslak_sayfa(t["taslak_id"], 1))


class GorselTestleri(SohbetTesti):
    """Pictures of the masked pages go to the AI."""

    def pdf_onayla(self, sayfa_sayisi=1):
        belge = pymupdf.open()
        for i in range(sayfa_sayisi):
            yaz(belge.new_page(), 60, 100, f"Elif Demir, sayfa {i + 1}")
        belge.save(self.klasor / "b.pdf")
        belge.close()
        taslak_id = taslak.yoldan_ekle(self.klasor / "b.pdf")["taslak_id"]
        self.al(self.api.belge_tara(taslak_id))
        return self.al(self.api.belge_onayla(taslak_id, "Satış"))["no"]

    def test_onay_pdf_ciktisindaki_acik_degeri_reddeder(self):
        self.onayla("10000000146")
        belge = pymupdf.open()
        yaz(belge.new_page(), 60, 100, "Merhaba")
        yol = self.klasor / "kontrol.pdf"
        belge.save(yol)
        belge.close()
        taslak_id = taslak.yoldan_ekle(yol)["taslak_id"]
        self.al(self.api.belge_tara(taslak_id))
        asil_yaz = taslak.sansurlu_yaz

        def acik_katman_ekle(acik, degisimler, sozluk, no, hedef, resimler):
            sonuc = asil_yaz(acik, degisimler, sozluk, no, hedef, resimler)
            pdf = pymupdf.open(hedef)
            yaz(pdf[0], 60, 130, "10000000146")
            pdf.saveIncr()
            pdf.close()
            return sonuc

        with patch.object(taslak, "sansurlu_yaz", acik_katman_ekle):
            self.assertIn("Onaylanmadı", self.hata(self.api.belge_onayla(taslak_id, "Satış")))
        self.assertEqual(len(self.al(self.api.belgeler())), 1)

    def test_pdfte_bilerek_acilan_tc_sohbete_gider(self):
        self.onayla("10000000146")
        belge = pymupdf.open()
        yaz(belge.new_page(), 60, 100, "10000000146")
        yol = self.klasor / "acik.pdf"
        belge.save(yol)
        belge.close()
        taslak_id = taslak.yoldan_ekle(yol)["taslak_id"]
        t = self.al(self.api.belge_tara(taslak_id))
        tc = next(b for b in t["bulgular"] if b["tur"] == "TC")
        self.al(self.api.bulgu_degistir(taslak_id, tc["id"], False))
        no = self.al(self.api.belge_onayla(taslak_id, "Satış"))["no"]
        self.al(self.gonder("Özetle", [no]))
        self.bekle()
        self.assertIn("10000000146", self.giden[-1])

    def test_gorsel_gider_ve_hatirlanir(self):
        no = self.pdf_onayla()
        sohbet_id = self.al(self.gonder("Özetle", [no]))["sohbet_id"]
        self.bekle()
        self.assertTrue(len(self.gorseller) == 1 and self.gorseller[0].startswith(b"\x89PNG"))
        self.assertIn("Belge_1, sayfa 1:", self.giden[0])
        self.al(self.gonder("Devam", [], sohbet_id))
        self.bekle()
        self.assertEqual(len(self.gorseller), 1)

    def test_sayfa_siniri(self):
        uzun, kisa = self.pdf_onayla(12), self.pdf_onayla(2)
        self.al(self.gonder("Özetle", [uzun, kisa]))
        self.bekle()
        self.assertEqual(len(self.gorseller), sohbet.EN_COK_SAYFA)
        self.assertIn("(Belge_1 12 sayfadır, yalnız ilk 8 sayfasının görüntüsü var.", self.giden[0])
        self.assertIn("Belge_2, sayfa 2:", self.giden[0])

    def test_eski_surumun_dosyasindan_gorsel_gitmez(self):
        no = self.pdf_onayla()
        yol, _ = taslak.sansurlu_dosya(no)
        belge = pymupdf.open(stream=yol.read_bytes())
        belge.set_metadata({"keywords": ""})
        belge.save(yol)
        belge.close()
        self.al(self.gonder("Özetle", [no]))
        self.bekle()
        self.assertEqual(self.gorseller, [])
        self.al(self.api.belge_sayfa(no, 1))  # the screen still shows it

    def test_kapi_pdf_metnine_de_bakar(self):
        no = self.pdf_onayla()
        yol, _ = taslak.sansurlu_dosya(no)
        belge = pymupdf.open(stream=yol.read_bytes())
        yaz(belge[0], 60, 300, "Elif Demir")  # as if the masking had failed
        belge.save(yol)
        belge.close()
        self.assertIn("Belge_1 (b.pdf) içinde [İSİM_1]", self.hata(self.gonder("Özetle", [no])))
        self.assertEqual(self.giden, [])

    def test_cizilmis_imza_kapanir(self):
        belge_ = pymupdf.open()
        sayfa = belge_.new_page()
        yaz(sayfa, 60, 60, "Elif Demir")
        sayfa.draw_rect((50, 90, 300, 130), radius=0.2)  # a normal box with round corners
        sekil = sayfa.new_shape()
        for x in range(60, 160, 20):
            sekil.draw_bezier((x, 180), (x + 5, 150), (x + 15, 210), (x + 20, 180))
        sekil.finish(color=(0, 0, 1), closePath=False)
        sekil.commit()
        yol = self.klasor / "imza.pdf"
        belge_.save(yol)
        t = self.al(self.api.belge_tara(taslak.yoldan_ekle(yol)["taslak_id"]))
        self.assertEqual([(r["tur"], r["gizli"]) for r in t["resimler"]], [("resim", True)])
        no = self.al(self.api.belge_onayla(t["taslak_id"], "Satış"))["no"]
        cizimler = pymupdf.open(taslak.sansurlu_dosya(no)[0])[0].get_drawings()
        self.assertFalse(any(c["color"] == (0, 0, 1) for c in cizimler))
        self.assertTrue(any(c["type"] == "s" for c in cizimler))

    def test_dar_sutunda_bolunen_numara(self):
        belge_ = pymupdf.open()
        sayfa = belge_.new_page()
        for i, (sol, sag) in enumerate((("Cep: 0555 000", "Bu satır yandaki sütunun uzun yazısıdır"), ("00 01", "ve numaranın arasına girer"),
                                        ("Adet 12", "burada numara yok"))):
            yaz(sayfa, 60, 100 + i * 13, sol)
            yaz(sayfa, 260, 100 + i * 13, sag)
        yol = self.klasor / "sutun.pdf"
        belge_.save(yol)
        acik = belge_ac(yol)
        bulunan, _ = belge.belgeyi_tara(acik, [])
        self.assertEqual([acik["metin"][b:s] for b, s, _ in bulunan], ["0555 000", "00 01"])
        belge_kapat(acik)


if __name__ == "__main__":
    unittest.main()
