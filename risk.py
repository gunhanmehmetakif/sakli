"""Decide whether the document may be sent to an AI service."""

# How much harm is possible if this type is missed. The owner of the business can change these.
PUANLAR = {
    "TC": 40, "IBAN": 30, "DOGUM": 15, "ADRES": 15, "TELEFON": 10,
    "EPOSTA": 10, "PLAKA": 10, "NUMARA": 10, "DOSYANO": 10, "KISI": 5, "KURUM": 3, "YER": 1, "DIGER": 5,
}
KONTROL_ESIGI = 30
GONDERME_ESIGI = 100

GONDERILEBILIR = "GÖNDERİLEBİLİR"
KONTROL_ET = "KONTROL ET"
GONDERME = "GÖNDERME"


def karar_ver(puan, kontrol=KONTROL_ESIGI, gonderme=GONDERME_ESIGI):
    """Return (decision, reason). The user can change the two limits on the settings screen."""
    if puan >= gonderme:
        return GONDERME, f"Risk puanı {gonderme} veya üstünde."
    if puan >= kontrol:
        return KONTROL_ET, "Gizlenmiş metni okuyup kaçan veri olmadığını doğrulayın."
    return GONDERILEBILIR, "Düşük risk. Yine de metne göz atın."


def risk_hesapla(sayilar, kontrol=KONTROL_ESIGI, gonderme=GONDERME_ESIGI):
    """sayilar: {'TC': 1, 'KISI': 2}. Return (score, decision, reason)."""
    puan = 0
    for tur, adet in sayilar.items():
        puan += PUANLAR.get(tur, 0) * adet
    karar, neden = karar_ver(puan, kontrol, gonderme)
    return puan, karar, neden
