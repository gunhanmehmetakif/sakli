"""Bir sohbeti Excel'de açılan .csv dosyası olarak yazar. İçinde gerçek adlar vardır."""
import csv
import os

BASLIK = ["Sıra", "Tarih", "Kim", "Mesaj", "Kaynaklar"]
FORMUL_BASLANGICLARI = ("=", "+", "-", "@", "\t", "\r")


def hucre(metin):
    """Excel "=" ile başlayan hücreyi hesaplar; başına kesme işareti konunca düz yazı kalır."""
    metin = str(metin or "")
    if metin.startswith(FORMUL_BASLANGICLARI):
        return "'" + metin
    return metin


def csv_satirlari(mesajlar):
    """Mesaj listesi -> tablo satırları. İlk satır başlıktır."""
    satirlar = [BASLIK]
    sira = 0
    for mesaj in mesajlar:
        metin = str(mesaj.get("metin") or "").strip()
        if not metin:
            continue
        sira = sira + 1
        kim = "Avukat" if mesaj.get("kim") == "ben" else "Mim"
        kaynaklar = ", ".join(mesaj.get("kaynaklar") or [])
        satirlar.append([sira, hucre(mesaj.get("zaman")), kim, hucre(metin), hucre(kaynaklar)])
    return satirlar


def sohbet_csv(mesajlar, yer_sor):
    """Kaydetme yerini sorar, dosyayı yazar. Boş sohbet yazılmaz."""
    satirlar = csv_satirlari(mesajlar)
    if len(satirlar) == 1:
        return {"tamam": False, "hata": "bos"}
    yol = yer_sor("Sohbet.csv", ".csv")
    if not yol:
        return {"tamam": False, "vazgecildi": True}
    if not yol.lower().endswith(".csv"):
        yol = yol + ".csv"
    try:
        # utf-8-sig: Türkçe harfler; ";": Türkçe Excel sütunlara bununla ayırır
        with open(yol, "w", encoding="utf-8-sig", newline="") as dosya:
            csv.writer(dosya, delimiter=";").writerows(satirlar)
    except OSError:  # Excel dosyayı açık tutuyor olabilir
        return {"tamam": False, "hata": "yazilamadi"}
    return {"tamam": True, "ad": os.path.basename(yol)}
