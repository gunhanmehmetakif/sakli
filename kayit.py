"""Keep the scan history in a CSV file and make the manager report."""
import csv
from datetime import datetime
from pathlib import Path

from risk import PUANLAR

DEPARTMANLAR = ["Muhasebe", "İnsan Kaynakları", "Satış", "Satın Alma", "Hukuk", "Yönetim"]
KAYIT_DOSYASI = Path(__file__).parent / "veri" / "kayitlar.csv"
SAYI_SUTUNLARI = ["puan"] + list(PUANLAR)
SUTUNLAR = ["no", "tarih", "departman", "karar"] + SAYI_SUTUNLARI


def kayitlari_oku(yol=KAYIT_DOSYASI):
    """Return (rows, number of broken rows). Numbers come from the file as text, so they are converted here."""
    kayitlar, bozuk = [], 0
    if not Path(yol).exists():
        return kayitlar, bozuk
    with open(yol, encoding="utf-8-sig", newline="") as f:
        for satir in csv.DictReader(f, delimiter=";"):
            try:
                for sutun in ["no"] + SAYI_SUTUNLARI:
                    satir[sutun] = int(satir[sutun])
                    if satir[sutun] < 0:
                        raise ValueError
                kayitlar.append(satir)
            except (ValueError, TypeError, KeyError):
                bozuk += 1
    return kayitlar, bozuk


def siradaki_no(yol=KAYIT_DOSYASI):
    kayitlar, _ = kayitlari_oku(yol)
    return max([k["no"] for k in kayitlar], default=0) + 1


def kayit_ekle(departman, puan, karar, sayilar, yol=KAYIT_DOSYASI, no=None):
    """Add one row and return its number. The file name and the private values are never written."""
    no = no or siradaki_no(yol)
    satir = {"no": no, "tarih": datetime.now().strftime("%Y-%m-%d %H:%M"),
             "departman": departman, "karar": karar, "puan": puan}
    for tur in PUANLAR:
        satir[tur] = sayilar.get(tur, 0)
    yeni_dosya = not Path(yol).exists()
    Path(yol).parent.mkdir(exist_ok=True)
    # utf-8-sig puts a mark at the start of a new file, so Excel shows Turkish letters correctly
    with open(yol, "a", encoding="utf-8-sig" if yeni_dosya else "utf-8", newline="") as f:
        yazici = csv.DictWriter(f, SUTUNLAR, delimiter=";")
        if yeni_dosya:
            yazici.writeheader()
        yazici.writerow(satir)
    return no


def departman_raporu(kayitlar):
    """Return one row per department: documents, hidden values and the number of every type. Most documents first."""
    birimler = {}
    for kayit in kayitlar:
        ad = kayit["departman"]
        if ad not in birimler:
            birimler[ad] = {"departman": ad, "belge": 0, "gizlenen": 0, "turler": {}}
        birim = birimler[ad]
        birim["belge"] += 1
        for tur in PUANLAR:
            if kayit[tur] > 0:
                birim["gizlenen"] += kayit[tur]
                birim["turler"][tur] = birim["turler"].get(tur, 0) + kayit[tur]
    return sorted(birimler.values(), key=lambda birim: birim["belge"], reverse=True)


def rapor_kaydet(rapor, yol):
    with open(yol, "w", encoding="utf-8-sig", newline="") as f:
        yazici = csv.DictWriter(f, ["departman", "belge", "gizlenen"] + list(PUANLAR), delimiter=";", restval=0)
        yazici.writeheader()
        for birim in rapor:
            yazici.writerow({"departman": birim["departman"], "belge": birim["belge"], "gizlenen": birim["gizlenen"], **birim["turler"]})
