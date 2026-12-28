"""Saklı kaydı: ekrandaki VERI nesnesini diske yazar ve geri okur.

Düzen (veri klasörünün içinde):
  kayit/         son tam kayıt (dosyalar.json, ayarlar.json, sureler.csv, hatirlatmalar.csv, tamam.json)
  kayit_yeni/    yazılmakta olan yeni kayıt; tamam.json en son yazılır
  kayit_yedek/   bir önceki tam kayıt
  kayit_bozuk/   bozuk bulunan kayıtlar, tarihli klasörlerde (silinmez)

Claude'un okuduğu gizli metinler (beyin_klasoru):
  SAKLI_VERI varsa onun beyin/ klasörü;
  yoksa %PROGRAMDATA%\\Sakli_<8 harf>\\beyin: yolda kişi adı olmaz. Ad kayit/yer.json'da durur.

Dört dosya hiçbir zaman tek tek değiştirilmez. Yeni kayıt kayit_yeni/ içinde tamamlanır,
sonra klasörler yer değiştirir. Her an en az bir tam kayıt diskte durur.
"""
import csv
import filecmp
import json
import os
import re
import secrets
import shutil
import string
import subprocess
import threading
import time

KILIT = threading.RLock()

SURE_ALANLARI = ["id", "dosya", "is", "tarih", "saat", "tur", "kaynak", "bitti"]
HATIRLATMA_ALANLARI = ["id", "dosya", "metin", "zaman", "neden", "bitti"]
AYRI_ANAHTARLAR = ("sureler", "hatirlatmalar", "ayarlar")
FORMUL_BASLANGICLARI = ("=", "+", "-", "@", "\t", "\r")
YER_DOSYASI = "yer.json"
YER_ADI = re.compile(r"Sakli_[a-z]{8}")
SISTEM_SID = "S-1-5-18"

hazir_beyin = {}  # data folder -> Claude's folder, prepared once in a run


class OkunamadiHatasi(OSError):
    """A file is there but cannot be read. It is never taken for an empty one."""


def veri_klasoru():
    ozel = os.environ.get("SAKLI_VERI")
    if ozel:
        return os.path.abspath(ozel)
    return os.path.join(os.environ.get("LOCALAPPDATA", os.path.expanduser("~")), "Sakli")


def yol(ad):
    return os.path.join(veri_klasoru(), ad)


# ---- Claude'un klasörü ----

def kayit_klasorleri():
    return [yol("kayit"), yol("kayit_yeni"), yol("kayit_yedek")]


def yer_adi():
    for klasor in kayit_klasorleri():
        try:
            with open(os.path.join(klasor, YER_DOSYASI), "r", encoding="utf-8") as f:
                ad = json.load(f)["klasor"]
        except (OSError, ValueError, KeyError, TypeError):
            continue
        if isinstance(ad, str) and YER_ADI.fullmatch(ad):
            return ad
    return None


def yer_yaz(klasor, ad):
    dosya_yaz(klasor, YER_DOSYASI, json_metni({"klasor": ad}))


def yeni_yer_adi():
    ad = "Sakli_" + "".join(secrets.choice(string.ascii_lowercase) for _ in range(8))
    var = [klasor for klasor in kayit_klasorleri() if os.path.isdir(klasor)]
    if not var:
        os.makedirs(yol("kayit"))
        var = [yol("kayit")]
    for klasor in var:  # every record keeps the name: losing it would lose the folder
        yer_yaz(klasor, ad)
    return ad


def yalniz_yer_mi(klasor):
    """A folder with nothing but yer.json is not a record yet."""
    try:
        return set(os.listdir(klasor)) <= {YER_DOSYASI, YER_DOSYASI + ".tmp"}
    except OSError:
        return False


def sistem_komutu(ad, *secenekler):
    """A Windows tool, without a window."""
    program = os.path.join(os.environ.get("SystemRoot", r"C:\Windows"), "System32", ad)
    sonuc = subprocess.run([program, *secenekler], capture_output=True, check=True, timeout=60,
                           creationflags=subprocess.CREATE_NO_WINDOW)
    return sonuc.stdout.decode("ascii", errors="ignore")


def izinleri_kis(klasor):
    """Only this Windows account and SYSTEM may open the folder. SIDs work in every language."""
    try:
        sid = re.search(r"S-1-[\d-]+", sistem_komutu("whoami.exe", "/user", "/fo", "csv", "/nh")).group()
        sistem_komutu("icacls.exe", klasor, "/inheritance:r", "/grant:r",
                      "*" + sid + ":(OI)(CI)F", "*" + SISTEM_SID + ":(OI)(CI)F")
    except (subprocess.SubprocessError, AttributeError):
        raise OSError("klasör izni verilemedi")


def ayni_mi(eski, yeni):
    """Is every file of the old folder in the new one, byte for byte?"""
    for klasor, _, dosyalar in os.walk(eski):
        for ad in dosyalar:
            kaynak = os.path.join(klasor, ad)
            hedef = os.path.join(yeni, os.path.relpath(kaynak, eski))
            if not os.path.isfile(hedef) or not filecmp.cmp(kaynak, hedef, shallow=False):
                return False
    return True


def beyni_tasi(eski, yeni):
    """Copy, compare, rename the old one, delete it. The rename decides:

    while the old folder has its name it is the true one and is copied again; after that the new one is.
    """
    atilacak = eski + "_eski"
    if os.path.isdir(atilacak):
        shutil.rmtree(atilacak, ignore_errors=True)
    if not os.path.isdir(eski):
        return
    shutil.copytree(eski, yeni, dirs_exist_ok=True)
    if not ayni_mi(eski, yeni):
        raise OSError("taşıma doğrulanamadı")
    os.replace(eski, atilacak)
    shutil.rmtree(atilacak, ignore_errors=True)


def beyin_klasoru():
    """Claude'un klasörü. Raises OSError if it cannot be prepared: nothing is written elsewhere then."""
    if os.environ.get("SAKLI_VERI"):
        return yol("beyin")
    with KILIT:
        if veri_klasoru() not in hazir_beyin:
            ad = yer_adi() or yeni_yer_adi()
            ust = os.path.join(os.environ.get("PROGRAMDATA", r"C:\ProgramData"), ad)
            os.makedirs(ust, exist_ok=True)
            izinleri_kis(ust)  # before anything is put in it
            beyin = os.path.join(ust, "beyin")
            beyni_tasi(yol("beyin"), beyin)
            os.makedirs(beyin, exist_ok=True)
            hazir_beyin[veri_klasoru()] = beyin
        return hazir_beyin[veri_klasoru()]


# ---- CSV: her hücre okunur metin, türü "tipler" sütunu korur ----

def hucre_yaz(deger):
    """Returns (hücre, tip). tip None ise düz metindir."""
    if deger is None:
        return "", "n"
    if isinstance(deger, bool):
        return json.dumps(deger), "b"
    if isinstance(deger, (int, float)):
        return json.dumps(deger, allow_nan=False), "i"
    if isinstance(deger, str):
        if deger.startswith(FORMUL_BASLANGICLARI):
            return "'" + deger, "k"
        return deger, None
    return json.dumps(deger, ensure_ascii=False, allow_nan=False), "j"


def hucre_oku(hucre, tip):
    if tip is None:
        return hucre
    if tip == "n":
        return None
    if tip == "b" or tip == "i" or tip == "j":
        return json.loads(hucre)
    if tip == "k":
        return hucre[1:]
    raise ValueError("bilinmeyen tip")


def satir_yaz(kayit, alanlar):
    if not isinstance(kayit, dict):
        raise ValueError("kayıt sözlük değil")
    hucreler = []
    tipler = {}
    for alan in alanlar:
        if alan not in kayit:
            hucreler.append("")
            tipler[alan] = "y"
            continue
        hucre, tip = hucre_yaz(kayit[alan])
        hucreler.append(hucre)
        if tip:
            tipler[alan] = tip
    diger = {}
    for anahtar in kayit:
        if anahtar not in alanlar:
            diger[anahtar] = kayit[anahtar]
    diger_metin = json.dumps(diger, ensure_ascii=False, allow_nan=False) if diger else ""
    hucreler.append(json.dumps(tipler) if tipler else "")
    hucreler.append(diger_metin)
    return hucreler


def satir_oku(satir, alanlar):
    kayit = {}
    tipler = json.loads(satir[len(alanlar)] or "{}")
    for sira in range(len(alanlar)):
        alan = alanlar[sira]
        tip = tipler.get(alan)
        if tip == "y":
            continue
        kayit[alan] = hucre_oku(satir[sira], tip)
    diger = satir[len(alanlar) + 1]
    if diger:
        kayit.update(json.loads(diger))
    return kayit


def csv_metni(kayitlar, alanlar):
    if not isinstance(kayitlar, list):
        raise ValueError("liste bekleniyordu")
    from io import StringIO
    tampon = StringIO(newline="")
    yazici = csv.writer(tampon)
    yazici.writerow(alanlar + ["tipler", "diger"])
    for kayit in kayitlar:
        yazici.writerow(satir_yaz(kayit, alanlar))
    return tampon.getvalue()


EN_UZUN_HUCRE = 2 ** 31 - 1


def csv_oku(dosya_yolu, alanlar):
    csv.field_size_limit(EN_UZUN_HUCRE)  # the usual 131072 would make a record with one long text unreadable
    with open(dosya_yolu, "r", encoding="utf-8-sig", newline="") as f:
        try:
            satirlar = list(csv.reader(f))
        except csv.Error:
            raise ValueError("tablo bozuk") from None
    if not satirlar or satirlar[0] != alanlar + ["tipler", "diger"]:
        raise ValueError("başlık bozuk")
    sonuc = []
    for satir in satirlar[1:]:
        if len(satir) != len(alanlar) + 2:
            raise ValueError("satır bozuk")
        sonuc.append(satir_oku(satir, alanlar))
    return sonuc


# ---- bir kayıt klasörünü yazma ve okuma ----

def dosya_yaz(klasor, ad, metin):
    """Geçici dosyaya yaz, diske işle, sonra yerine koy."""
    hedef = os.path.join(klasor, ad)
    gecici = hedef + ".tmp"
    with open(gecici, "w", encoding="utf-8-sig" if ad.endswith(".csv") else "utf-8", newline="") as f:
        f.write(metin)
        f.flush()
        os.fsync(f.fileno())
    degistir(gecici, hedef)


def degistir(kaynak, hedef):
    for deneme in range(3):
        try:
            os.replace(kaynak, hedef)
            return
        except PermissionError:
            if deneme == 2:
                raise
            time.sleep(0.1 * (deneme + 1))  # a reader or a virus scan lets go in a moment


def json_metni(nesne):
    return json.dumps(nesne, ensure_ascii=False, allow_nan=False, indent=1)


def klasore_yaz(klasor, veri):
    if not isinstance(veri, dict):
        raise ValueError("veri sözlük değil")
    govde = {}
    for anahtar in veri:
        if anahtar not in AYRI_ANAHTARLAR:
            govde[anahtar] = veri[anahtar]
    sureler = veri.get("sureler", [])
    hatirlatmalar = veri.get("hatirlatmalar", [])
    ayarlar = veri.get("ayarlar", {})
    ad = yer_adi()
    os.makedirs(klasor)
    if ad:
        yer_yaz(klasor, ad)
    dosya_yaz(klasor, "dosyalar.json", json_metni(govde))
    dosya_yaz(klasor, "ayarlar.json", json_metni(ayarlar))
    dosya_yaz(klasor, "sureler.csv", csv_metni(sureler, SURE_ALANLARI))
    dosya_yaz(klasor, "hatirlatmalar.csv", csv_metni(hatirlatmalar, HATIRLATMA_ALANLARI))
    # last: a folder without tamam.json is never a complete record
    sayilar = {"sureler": len(sureler), "hatirlatmalar": len(hatirlatmalar)}
    dosya_yaz(klasor, "tamam.json", json_metni(sayilar))


def klasorden_oku(klasor):
    """Tam ve sağlam kayıtsa veriyi, eksik ya da bozuksa None verir.

    A file that is there but cannot be opened raises OkunamadiHatasi: the record may be sound.
    """
    for deneme in range(3):
        try:
            return klasoru_coz(klasor)
        except FileNotFoundError:
            return None
        except OSError:
            if deneme == 2:
                raise OkunamadiHatasi("kayıt okunamadı") from None
            time.sleep(0.05)
        except (ValueError, TypeError, KeyError, AttributeError):
            return None


def klasoru_coz(klasor):
    with open(os.path.join(klasor, "tamam.json"), "r", encoding="utf-8") as f:
        sayilar = json.load(f)
    with open(os.path.join(klasor, "dosyalar.json"), "r", encoding="utf-8") as f:
        veri = json.load(f)
    with open(os.path.join(klasor, "ayarlar.json"), "r", encoding="utf-8") as f:
        ayarlar = json.load(f)
    sureler = csv_oku(os.path.join(klasor, "sureler.csv"), SURE_ALANLARI)
    hatirlatmalar = csv_oku(os.path.join(klasor, "hatirlatmalar.csv"), HATIRLATMA_ALANLARI)
    if not isinstance(veri, dict) or not isinstance(sayilar, dict):
        return None
    if len(sureler) != sayilar.get("sureler") or len(hatirlatmalar) != sayilar.get("hatirlatmalar"):
        return None
    veri["sureler"] = sureler
    veri["hatirlatmalar"] = hatirlatmalar
    veri["ayarlar"] = ayarlar
    return veri


# ---- bozuk kayıtlar ----

def bozuk_yeri():
    kok = yol("kayit_bozuk")
    ad = time.strftime("%Y%m%d-%H%M%S")
    hedef = os.path.join(kok, ad)
    sira = 1
    while os.path.exists(hedef):
        sira += 1
        hedef = os.path.join(kok, ad + "-" + str(sira))
    os.makedirs(kok, exist_ok=True)
    return hedef


def kenara_kopyala(klasor):
    shutil.copytree(klasor, bozuk_yeri())


def kenara_tasi(klasor):
    os.replace(klasor, bozuk_yeri())


# ---- sözleşme ----

def oku():
    """{durum, veri}. durum: yeni | tamam | yedekten | okunamadi"""
    with KILIT:
        try:
            return kaydi_bul()
        except OkunamadiHatasi:  # held by another program: nothing is moved, no older record is opened
            return {"durum": "okunamadi", "veri": None}


def kaydi_bul():
    yeni, kayit, yedek = yol("kayit_yeni"), yol("kayit"), yol("kayit_yedek")
    var = [k for k in (yeni, kayit, yedek) if os.path.isdir(k) and not yalniz_yer_mi(k)]
    if not var:
        return {"durum": "yeni", "veri": None}
    # a complete kayit_yeni is the newest record (cut between the two folder moves)
    for klasor in (yeni, kayit):
        veri = klasorden_oku(klasor)
        if veri is not None:
            return {"durum": "tamam", "veri": veri}
    kayit_bozuk = os.path.isdir(kayit) and not yalniz_yer_mi(kayit)
    if os.path.isdir(yedek):
        veri = klasorden_oku(yedek)
        if veri is not None:
            if kayit_bozuk:
                try:
                    kenara_tasi(kayit)
                except OSError:
                    pass
            return {"durum": "yedekten", "veri": veri}
    for klasor in (kayit, yedek):
        if os.path.isdir(klasor) and not yalniz_yer_mi(klasor):
            try:
                kenara_kopyala(klasor)
            except OSError:
                pass
    return {"durum": "okunamadi", "veri": None}


def yaz(veri):
    """{tamam: bool}. Hata olursa {tamam: False}; kayıt içeriği hiçbir yere yazılmaz."""
    with KILIT:
        yeni, kayit, yedek = yol("kayit_yeni"), yol("kayit"), yol("kayit_yedek")
        bizim = False  # an older kayit_yeni is never removed after an error
        try:
            os.makedirs(veri_klasoru(), exist_ok=True)
            if os.path.isdir(yeni):
                yarim_kalani_bitir(yeni, kayit, yedek)
            bizim = True
            klasore_yaz(yeni, veri)
            eskiyi_kenara_al(kayit, yedek)
            degistir(yeni, kayit)
            return {"tamam": True}
        except Exception:
            if bizim and os.path.isdir(kayit):
                shutil.rmtree(yeni, ignore_errors=True)
            return {"tamam": False}


def yarim_kalani_bitir(yeni, kayit, yedek):
    """Son yazma yer değiştirirken kesildiyse kayit_yeni en yeni kayıttır: silinmez, yerine konur."""
    if klasorden_oku(yeni) is None:
        shutil.rmtree(yeni)
    else:
        eskiyi_kenara_al(kayit, yedek)
        degistir(yeni, kayit)


def eskiyi_kenara_al(kayit, yedek):
    """kayit -> kayit_yedek. Bozuk olan yedeğin yerine geçmez, kenara alınır."""
    if os.path.isdir(kayit) and yalniz_yer_mi(kayit):
        shutil.rmtree(kayit)  # the new record carries the name
    if os.path.isdir(kayit):
        if klasorden_oku(kayit) is None:
            kenara_tasi(kayit)
        else:
            if os.path.isdir(yedek):
                if klasorden_oku(yedek) is None:
                    kenara_tasi(yedek)
                else:
                    shutil.rmtree(yedek)
            degistir(kayit, yedek)
    elif os.path.isdir(yedek) and klasorden_oku(yedek) is None:
        kenara_tasi(yedek)


def klasor_ac():
    """Veri klasörünü Gezgin'de açar (kayit/ klasörünün üstü)."""
    try:
        os.makedirs(veri_klasoru(), exist_ok=True)
        os.startfile(veri_klasoru())
        return {"tamam": True}
    except OSError:
        return {"tamam": False}
