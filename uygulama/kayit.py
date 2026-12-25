"""Saklı kaydı: ekrandaki VERI nesnesini diske yazar ve geri okur.

Düzen (veri klasörünün içinde):
  kayit/         son tam kayıt (dosyalar.json, ayarlar.json, sureler.csv, hatirlatmalar.csv, tamam.json)
  kayit_yeni/    yazılmakta olan yeni kayıt; tamam.json en son yazılır
  kayit_yedek/   bir önceki tam kayıt
  kayit_bozuk/   bozuk bulunan kayıtlar, tarihli klasörlerde (silinmez)

Dört dosya hiçbir zaman tek tek değiştirilmez. Yeni kayıt kayit_yeni/ içinde tamamlanır,
sonra klasörler yer değiştirir. Her an en az bir tam kayıt diskte durur.
"""
import csv
import json
import os
import shutil
import threading
import time

KILIT = threading.RLock()

SURE_ALANLARI = ["id", "dosya", "is", "tarih", "saat", "tur", "kaynak", "bitti"]
HATIRLATMA_ALANLARI = ["id", "dosya", "metin", "zaman", "neden", "bitti"]
AYRI_ANAHTARLAR = ("sureler", "hatirlatmalar", "ayarlar")
FORMUL_BASLANGICLARI = ("=", "+", "-", "@", "\t", "\r")


def veri_klasoru():
    ozel = os.environ.get("SAKLI_VERI")
    if ozel:
        return os.path.abspath(ozel)
    return os.path.join(os.environ.get("LOCALAPPDATA", os.path.expanduser("~")), "Sakli")


def yol(ad):
    return os.path.join(veri_klasoru(), ad)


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


def csv_oku(dosya_yolu, alanlar):
    with open(dosya_yolu, "r", encoding="utf-8-sig", newline="") as f:
        satirlar = list(csv.reader(f))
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
            time.sleep(0.05)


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
    os.makedirs(klasor)
    dosya_yaz(klasor, "dosyalar.json", json_metni(govde))
    dosya_yaz(klasor, "ayarlar.json", json_metni(ayarlar))
    dosya_yaz(klasor, "sureler.csv", csv_metni(sureler, SURE_ALANLARI))
    dosya_yaz(klasor, "hatirlatmalar.csv", csv_metni(hatirlatmalar, HATIRLATMA_ALANLARI))
    # last: a folder without tamam.json is never a complete record
    sayilar = {"sureler": len(sureler), "hatirlatmalar": len(hatirlatmalar)}
    dosya_yaz(klasor, "tamam.json", json_metni(sayilar))


def klasorden_oku(klasor):
    """Tam ve sağlam kayıtsa veriyi, değilse None verir."""
    try:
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
    except (OSError, ValueError, TypeError, KeyError, AttributeError):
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
        yeni, kayit, yedek = yol("kayit_yeni"), yol("kayit"), yol("kayit_yedek")
        var = [k for k in (yeni, kayit, yedek) if os.path.isdir(k)]
        if not var:
            return {"durum": "yeni", "veri": None}
        # a complete kayit_yeni is the newest record (cut between the two folder moves)
        for klasor in (yeni, kayit):
            veri = klasorden_oku(klasor)
            if veri is not None:
                return {"durum": "tamam", "veri": veri}
        kayit_bozuk = os.path.isdir(kayit)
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
            if os.path.isdir(klasor):
                try:
                    kenara_kopyala(klasor)
                except OSError:
                    pass
        return {"durum": "okunamadi", "veri": None}


def yaz(veri):
    """{tamam: bool}. Hata olursa {tamam: False}; kayıt içeriği hiçbir yere yazılmaz."""
    with KILIT:
        yeni, kayit, yedek = yol("kayit_yeni"), yol("kayit"), yol("kayit_yedek")
        try:
            os.makedirs(veri_klasoru(), exist_ok=True)
            if os.path.isdir(yeni):
                yarim_kalani_bitir(yeni, kayit, yedek)
            klasore_yaz(yeni, veri)
            eskiyi_kenara_al(kayit, yedek)
            degistir(yeni, kayit)
            return {"tamam": True}
        except Exception:
            if os.path.isdir(kayit):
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
