"""Console menu. Start: python main.py"""
from pathlib import Path

from belge import belge_ac, belge_no_bul, belgeyi_tara, geri_cevir, gizli_kaydet
from kayit import departman_raporu, kayit_ekle, kayitlari_oku, rapor_kaydet
from maskeleme import ETIKET_ADI, elle_ekle, maskele, turleri_say
from risk import PUANLAR, risk_hesapla
from yapay_model import MODEL_YOLLARI, modelleri_yukle

KLASOR = Path(__file__).parent
DEPARTMANLAR = ["Muhasebe", "İnsan Kaynakları", "Satış", "Satın Alma", "Hukuk", "Yönetim"]


def sayi_al(mesaj, en_az, en_cok):
    """Ask until the user gives a whole number in the range."""
    while True:
        giris = input(mesaj).strip()
        try:
            sayi = int(giris)
        except ValueError:
            print("  Lütfen rakam girin.")
            continue
        if en_az <= sayi <= en_cok:
            return sayi
        print(f"  {en_az} ile {en_cok} arasında bir sayı girin.")


def secim_yap(baslik, secenekler):
    print(f"\n{baslik}")
    for no, ad in enumerate(secenekler, start=1):
        print(f"  {no}. {ad}")
    return sayi_al("Seçim: ", 1, len(secenekler)) - 1


def eksikleri_sor(metin, bulunan):
    """The last check belongs to the user: show the masked text, add what was missed."""
    while True:
        gizli, _ = maskele(metin, bulunan)
        print("\n" + "-" * 60 + f"\n{gizli}\n" + "-" * 60)
        kelime = input("Kaçan bir isim veya kelime varsa yazın (yoksa Enter): ").strip()
        if not kelime:
            return bulunan
        turler = list(PUANLAR)
        tur = turler[secim_yap("Bu veri ne?", [ETIKET_ADI.get(t, t) for t in turler])]  # the type changes the risk score
        yeni = elle_ekle(metin, bulunan, kelime, tur)
        if yeni == bulunan:
            print("  Bu kelime açık metinde bulunamadı.")
        bulunan = yeni


def belge_isle(modeller):
    try:
        acik = belge_ac(input("\nDosya yolu (.pdf, .docx, .xlsx, .csv veya .txt): "))
    except (ValueError, OSError) as hata:
        print(f"  {hata}")
        return
    metin = acik["metin"]
    departman = DEPARTMANLAR[secim_yap("Belge hangi departmanın?", DEPARTMANLAR)]
    print("\nTaranıyor...")
    bulunan, uyarilar = belgeyi_tara(acik, modeller)
    for uyari in acik["uyarilar"] + uyarilar:
        print(f"  UYARI: {uyari}")
    bulunan = eksikleri_sor(metin, bulunan)
    sayilar = turleri_say(metin, bulunan)
    puan, karar, neden = risk_hesapla(sayilar)
    print(f"\nKARAR: {karar} (risk puanı {puan})\n{neden}")
    for tur, adet in sayilar.items():
        print(f"  {ETIKET_ADI.get(tur, tur)}: {adet}")
    no = kayit_ekle(departman, puan, karar, sayilar)
    print(f"Kayıt no {no}. Gizlenmiş dosya:")
    for dosya in gizli_kaydet(acik, bulunan, no):
        print(f"  {dosya}")
    print("PDF'teki resimler kapatılır. Diğer belgelerde resimler açık kalır, göndermeden önce bakın.")


def belgeyi_geri_cevir():
    """The user edited the masked file; the labels that are left become real values again."""
    yol = input("\nDüzenlenmiş gizli dosyanın yolu: ")
    numaralar = belge_no_bul(yol)
    if len(numaralar) > 1:
        print(f"  Dosyanın adı ve içi farklı belge numarası gösteriyor: {numaralar}")
    no = numaralar[0] if len(numaralar) == 1 else sayi_al("Belgenin kayıt numarası: ", 1, 1000000)
    try:
        yeni, adet = geri_cevir(yol, no)
    except (ValueError, OSError) as hata:
        print(f"  {hata}")
        return
    print(f"{adet} etiket gerçek bilgiye çevrildi: {yeni}")


def raporu_goster():
    kayitlar, bozuk = kayitlari_oku()
    if bozuk:
        print(f"  Uyarı: {bozuk} bozuk satır atlandı.")
    if not kayitlar:
        print("  Henüz kayıt yok.")
        return
    rapor = departman_raporu(kayitlar)
    print(f"\n{'Departman':18}{'Belge':>7}{'Gizlenen':>10}  Türler")
    for birim in rapor:
        turler = ", ".join(f"{ETIKET_ADI.get(tur, tur)} {adet}" for tur, adet in birim["turler"].items())
        print(f"{birim['departman']:18}{birim['belge']:>7}{birim['gizlenen']:>10}  {turler}")
    yol = KLASOR / "veri" / "rapor.csv"
    rapor_kaydet(rapor, yol)
    print(f"Rapor CSV olarak kaydedildi: {yol}")


def ana_program():
    print("Modeller yükleniyor...")
    modeller = modelleri_yukle()
    if len(modeller) < len(MODEL_YOLLARI):
        print("UYARI: Bazı modeller bulunamadı. İsim ve adresler kaçabilir, metni dikkatle kontrol edin.")
    menu = ["Belge tara ve gizle", "Düzenlenmiş dosyayı geri çevir", "Yönetici raporu", "Çıkış"]
    while True:
        secim = secim_yap("BELGE MASKELEME", menu)
        try:
            if secim == 0:
                belge_isle(modeller)
            elif secim == 1:
                belgeyi_geri_cevir()
            elif secim == 2:
                raporu_goster()
            else:
                break
        except PermissionError:
            print("  Dosya başka programda açık (Excel, Word?). Kapatıp yeniden deneyin.")
    print("Güle güle.")


if __name__ == "__main__":
    ana_program()
