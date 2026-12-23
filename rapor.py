"""The usage report: documents and hidden values from the CSV, messages and tokens from the database."""
import csv
import re
from datetime import date, timedelta

import kayit
import sohbet
from maskeleme import TUR_ADI
from veritabani import KullaniciHatasi, baglan
from yapay_zeka import model_adi

DONEMLER = {"bugun": 1, "7gun": 7, "30gun": 30, "tumu": None}  # number of days, today included
EN_COK_GUN = 90
OLCULER = {"belge": "Belge", "gizlenen": "Gizlenen veri", "sohbet": "Sohbet", "soru": "Soru", "cevap": "Cevap",
           "girdi_token": "Girdi token", "cikti_token": "Çıktı token", "toplam_token": "Toplam token",
           "olculmeyen_cevap": "Token sayısı bildirilmeyen cevap"}


def gun(tarih):
    """The day of a record as yyyy-mm-dd. Excel may have saved the CSV with dates like 23.12.2026."""
    e = re.match(r"(\d{1,2})\.(\d{1,2})\.(\d{4})", str(tarih))
    return f"{e.group(3)}-{int(e.group(2)):02}-{int(e.group(1)):02}" if e else str(tarih)[:10]


def donemi_sec(satirlar, donem, bugun):
    """Keep the rows of the period. The dates are local time, so a day ends at midnight here."""
    if DONEMLER[donem] is None:
        return satirlar
    ilk = str(bugun - timedelta(days=DONEMLER[donem] - 1))
    return [s for s in satirlar if ilk <= gun(s["tarih"]) <= str(bugun)]


def mesajlari_oku():
    """Return the messages. An error without any answer is not an answer, and neither is one that is still running."""
    with baglan() as bag:
        satirlar = bag.execute("SELECT id, sohbet_id, kim, model, tarih, girdi_token, cikti_token FROM mesajlar "
                               "WHERE durum <> 'hata' OR metin <> '' OR girdi_token IS NOT NULL").fetchall()
    return [dict(s) for s in satirlar if s["id"] not in sohbet.SURENLER]


def token_say(cevaplar):
    """Only the numbers that the AI service reported. An answer without a number is counted separately."""
    olculen = [c for c in cevaplar if c["girdi_token"] is not None]
    girdi, cikti = sum(c["girdi_token"] for c in olculen), sum(c["cikti_token"] for c in olculen)
    return {"cevap": len(cevaplar), "girdi_token": girdi, "cikti_token": cikti, "toplam_token": girdi + cikti,
            "olculmeyen_cevap": len(cevaplar) - len(olculen)}


def tur_listesi(sayilar):
    """{"TC": 2} -> [{"tur_adi": "TC kimlik no", "adet": 2}], the biggest number first."""
    return [{"tur_adi": TUR_ADI.get(tur, tur), "adet": adet} for tur, adet in sorted(sayilar.items(), key=lambda s: -s[1])]


def gunlere_bol(mesajlar, ilk, bugun):
    """One row for every day, also for the days without a message."""
    gunler = {str(ilk + timedelta(days=i)): {"soru": 0, "toplam_token": 0} for i in range((bugun - ilk).days + 1)}
    for m in mesajlar:
        if gun(m["tarih"]) in gunler:
            satir = gunler[gun(m["tarih"])]
            satir["soru"] += m["kim"] == "kullanici"
            satir["toplam_token"] += (m["girdi_token"] or 0) + (m["cikti_token"] or 0)
    return [{"tarih": tarih, **satir} for tarih, satir in gunler.items()]


def ilk_gun(satirlar, donem, bugun):
    if DONEMLER[donem]:
        return bugun - timedelta(days=DONEMLER[donem] - 1)
    gunler = []
    for s in satirlar:
        try:
            gunler.append(date.fromisoformat(gun(s["tarih"])))
        except ValueError:
            pass  # the user changed the date in the CSV
    return max(min(gunler, default=bugun), bugun - timedelta(days=EN_COK_GUN - 1))


def rapor(donem):
    if donem not in DONEMLER:
        raise KullaniciHatasi("Bilinmeyen dönem.")
    bugun = date.today()
    kayitlar = donemi_sec(kayit.kayitlari_oku(kayit.KAYIT_DOSYASI)[0], donem, bugun)
    mesajlar = donemi_sec(mesajlari_oku(), donem, bugun)
    cevaplar = [m for m in mesajlar if m["kim"] == "yapay_zeka"]
    birimler, turler, modeller = kayit.departman_raporu(kayitlar), {}, {}
    for birim in birimler:
        for tur, adet in birim["turler"].items():
            turler[tur] = turler.get(tur, 0) + adet
    for cevap in cevaplar:
        modeller.setdefault(model_adi(cevap["model"]), []).append(cevap)
    toplam = {"belge": len(kayitlar), "gizlenen": sum(turler.values()), "sohbet": len({m["sohbet_id"] for m in mesajlar}),
              "soru": len(mesajlar) - len(cevaplar), **token_say(cevaplar)}
    return {"toplam": toplam, "birimler": [{**b, "turler": tur_listesi(b["turler"])} for b in birimler], "turler": tur_listesi(turler),
            "modeller": sorted(({"ad": ad, **token_say(c)} for ad, c in modeller.items()), key=lambda m: -m["toplam_token"]),
            "gunler": gunlere_bol(mesajlar, ilk_gun(kayitlar + mesajlar, donem, bugun), bugun)}


def csv_satirlari(veri):
    """The report as rows: section, name, measure, number."""
    satirlar = [("Toplam", "", OLCULER[olcu], sayi) for olcu, sayi in veri["toplam"].items()]
    for bolum, liste, ad in (("Birim", "birimler", "departman"), ("Model", "modeller", "ad"), ("Gün", "gunler", "tarih")):
        for satir in veri[liste]:
            satirlar += [(bolum, satir[ad], OLCULER[olcu], satir[olcu]) for olcu in OLCULER if olcu in satir]
            satirlar += [(bolum, satir[ad], t["tur_adi"], t["adet"]) for t in satir.get("turler", [])]
    return satirlar


def csv_yaz(veri, yol):
    with open(yol, "w", encoding="utf-8-sig", newline="") as f:
        yazici = csv.writer(f, delimiter=";")
        yazici.writerow(["bolum", "ad", "olcu", "deger"])
        for satir in csv_satirlari(veri):
            yazici.writerow([sohbet.hucre(deger) for deger in satir])
