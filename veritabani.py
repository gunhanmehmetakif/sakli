"""The local database (SQLite): documents, labels with their real values, chats and settings."""
import json
import sqlite3
from contextlib import contextmanager
from datetime import datetime
from pathlib import Path

from maskeleme import bos_havuz, havuza_ekle
from risk import GONDERME_ESIGI, KONTROL_ESIGI

YEREL = Path(__file__).parent / "yerel"  # this folder must never leave this computer

TABLOLAR = [
    """CREATE TABLE IF NOT EXISTS belgeler (no INTEGER PRIMARY KEY AUTOINCREMENT, ad TEXT, uzanti TEXT,
       departman TEXT, tarih TEXT, puan INTEGER, bulgu_sayisi INTEGER, metin TEXT)""",
    "CREATE TABLE IF NOT EXISTS etiketler (etiket TEXT PRIMARY KEY, tur TEXT, kim TEXT, deger TEXT)",
    "CREATE TABLE IF NOT EXISTS sohbetler (id INTEGER PRIMARY KEY AUTOINCREMENT, baslik TEXT, tarih TEXT)",
    """CREATE TABLE IF NOT EXISTS mesajlar (id INTEGER PRIMARY KEY AUTOINCREMENT, sohbet_id INTEGER, kim TEXT,
       metin TEXT, model TEXT, tarih TEXT, durum TEXT, girdi_token INTEGER, cikti_token INTEGER)""",
    "CREATE TABLE IF NOT EXISTS mesaj_belgeleri (mesaj_id INTEGER, belge_no INTEGER)",
    # values the user left open on purpose in one document
    "CREATE TABLE IF NOT EXISTS acik_degerler (belge_no INTEGER, tur TEXT, deger TEXT)",
    "CREATE TABLE IF NOT EXISTS ayarlar (ad TEXT PRIMARY KEY, deger TEXT)",
]


TERCIHLER = {"karakter": True, "son_model": None}  # choices of the screen and their first values


class KullaniciHatasi(Exception):
    """An error with a clear Turkish message. The screen shows it as it is. alan: the text box with the wrong value."""

    def __init__(self, mesaj, alan=None):
        super().__init__(mesaj)
        self.alan = alan


def simdi():
    return datetime.now().strftime("%Y-%m-%d %H:%M")


@contextmanager
def baglan():
    """Every job opens its own connection and closes it. If there is an error, nothing of the job is saved."""
    YEREL.mkdir(parents=True, exist_ok=True)
    bag = sqlite3.connect(YEREL / "uygulama.db", timeout=30, isolation_level=None)
    bag.row_factory = sqlite3.Row
    try:
        bag.execute("BEGIN IMMEDIATE")  # two threads cannot take the same number
        yield bag
        bag.execute("COMMIT")
    except BaseException:
        if bag.in_transaction:
            bag.execute("ROLLBACK")
        raise
    finally:
        bag.close()


def tablolari_kur():
    with baglan() as bag:
        for komut in TABLOLAR:
            bag.execute(komut)
        sutunlar = [s["name"] for s in bag.execute("PRAGMA table_info(mesajlar)")]
        for sutun in ("girdi_token", "cikti_token"):  # a database of the earlier version does not have them; its rows stay
            if sutun not in sutunlar:
                bag.execute(f"ALTER TABLE mesajlar ADD COLUMN {sutun} INTEGER")


# --- labels ---

def havuz_oku(bag):
    """Read all labels into the pool that etiketle() uses."""
    havuz = bos_havuz()
    for s in bag.execute("SELECT etiket, tur, kim, deger FROM etiketler ORDER BY rowid"):
        havuza_ekle(havuz, s["etiket"], s["tur"], s["kim"], s["deger"])
    return havuz


def etiket_say(bag):
    return bag.execute("SELECT COUNT(*) FROM etiketler").fetchone()[0]  # labels are never deleted


def etiketleri_kaydet(bag, yeniler):
    bag.executemany("INSERT INTO etiketler (etiket, tur, kim, deger) VALUES (?, ?, ?, ?)", yeniler)


def acik_degerleri_oku(bag, belge_no):
    return [(s["tur"], s["deger"]) for s in bag.execute("SELECT tur, deger FROM acik_degerler WHERE belge_no = ?", (belge_no,))]


# --- settings ---

def ayar_oku(ad, varsayilan=None):
    with baglan() as bag:
        satir = bag.execute("SELECT deger FROM ayarlar WHERE ad = ?", (ad,)).fetchone()
    return satir["deger"] if satir else varsayilan


def ayar_yaz(ad, deger):
    with baglan() as bag:
        bag.execute("INSERT OR REPLACE INTO ayarlar (ad, deger) VALUES (?, ?)", (ad, str(deger)))


def ayar_sil(ad):
    with baglan() as bag:
        bag.execute("DELETE FROM ayarlar WHERE ad = ?", (ad,))


def tercihler():
    return {ad: json.loads(ayar_oku("tercih_" + ad, json.dumps(ilk))) for ad, ilk in TERCIHLER.items()}


def tercih_kaydet(ad, deger):
    if ad not in TERCIHLER:
        raise KullaniciHatasi("Bilinmeyen tercih.")
    if not isinstance(deger, bool if ad == "karakter" else (str, type(None))):
        raise KullaniciHatasi("Tercih kaydedilemedi.")
    ayar_yaz("tercih_" + ad, json.dumps(deger))
    return tercihler()


def esikleri_oku(bag):
    """Return (control limit, do-not-send limit)."""
    ayarlar = {s["ad"]: s["deger"] for s in bag.execute("SELECT ad, deger FROM ayarlar")}
    return int(ayarlar.get("esik_kontrol", KONTROL_ESIGI)), int(ayarlar.get("esik_gonderme", GONDERME_ESIGI))


def esigi_denetle(yazi, ad, alan):
    """The value comes from a text box: letters, empty text and negative numbers are possible."""
    yazi = str("" if yazi is None else yazi).strip()
    if not yazi:
        raise KullaniciHatasi(f"{ad} boş bırakılamaz.", alan)
    try:
        sayi = int(yazi)
    except ValueError:
        raise KullaniciHatasi(f"{ad} için tam sayı yazın.", alan)
    if sayi < 0:
        raise KullaniciHatasi(f"{ad} sıfırdan küçük olamaz.", alan)
    if sayi > 100000:
        raise KullaniciHatasi(f"{ad} en çok 100000 olabilir.", alan)
    return sayi


def esikleri_kaydet(kontrol, gonderme):
    kontrol = esigi_denetle(kontrol, "Kontrol eşiği", "kontrol")
    gonderme = esigi_denetle(gonderme, "Gönderme eşiği", "gonderme")
    if kontrol >= gonderme:
        raise KullaniciHatasi("Kontrol eşiği, gönderme eşiğinden küçük olmalı.", "kontrol")
    with baglan() as bag:
        for ad, deger in (("esik_kontrol", kontrol), ("esik_gonderme", gonderme)):
            bag.execute("INSERT OR REPLACE INTO ayarlar (ad, deger) VALUES (?, ?)", (ad, str(deger)))
    return {"kontrol": kontrol, "gonderme": gonderme}
