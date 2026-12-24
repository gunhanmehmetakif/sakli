"""From the uploaded file to the approved document: scan, check, approve."""
import base64
import binascii
import functools
import re
import shutil
import threading
import uuid
from bisect import bisect_left, bisect_right
from pathlib import Path

import kayit
import veritabani
from belge import TABLOLAR, belge_ac, belge_kapat, belgeyi_tara, sansurlu_yaz, uzantiyi_denetle
from excel_dosyasi import satirlari_getir, tablolari_listele
from maskeleme import (TUR_ADI, bilinenleri_ekle, cakismalari_coz, degistir, diger_yazimlari_bul, dokunanlar, elle_ekle, etiket_degerleri, etiketle, kimleri_bul, kok,
                       parcalara_cevir, son_kapi, satirlara_bol)
from pdf_dosyasi import deger_kutulari, sansurlu_sayfalar, sayfa_boyutlari, sayfa_resmi
from risk import PUANLAR, karar_ver, risk_hesapla
from tablo_tarama import tabloyu_kisalt
from veritabani import KullaniciHatasi, baglan, simdi

EN_BUYUK_DOSYA = 20 * 1024 * 1024
GORUNUMLER = {".pdf": "pdf", ".docx": "word", ".xlsx": "tablo", ".csv": "tablo", ".txt": "metin"}
BUYUK_TASLAK = 1000  # places with private data. A bigger table does not send everything again after every click.
EKRAN_BOYU, YAPAY_ZEKA_BOYU = 1600, 1400  # long side of a page picture in points
TASLAKLAR = {}  # draft id -> dictionary. A draft lives only in memory until it is approved.
KILIT = threading.RLock()  # the screen calls these functions from different threads


def gecici_klasor():
    return veritabani.YEREL / "gecici"


def belge_klasoru(no):
    return veritabani.YEREL / "belgeler" / str(no)


def yarim_kalanlari_sil():
    """At the start: files of drafts that were open when the program closed."""
    shutil.rmtree(gecici_klasor(), ignore_errors=True)
    for klasor in (veritabani.YEREL / "belgeler").glob("gecici_*"):
        shutil.rmtree(klasor, ignore_errors=True)


# --- upload ---

def dosya_ekle(ad, icerik):
    """Keep a copy of the file and return a new draft."""
    ad = Path(str(ad).replace("\\", "/")).name
    uzanti = Path(ad).suffix.lower()
    try:
        uzantiyi_denetle(uzanti)
    except ValueError as hata:
        raise KullaniciHatasi(str(hata))
    if len(icerik) > EN_BUYUK_DOSYA:
        raise KullaniciHatasi("Dosya en çok 20 MB olabilir.")
    taslak_id = uuid.uuid4().hex
    gecici_klasor().mkdir(parents=True, exist_ok=True)
    yol = gecici_klasor() / (taslak_id + uzanti)
    yol.write_bytes(icerik)
    with KILIT:
        TASLAKLAR[taslak_id] = {"id": taslak_id, "ad": ad, "uzanti": uzanti, "yol": yol, "metin": None, "bulunan": [],
                                "taranan": set(), "acik": set(), "ayrilan": set(), "bulgu_idleri": {}}
    return {"taslak_id": taslak_id, "ad": ad}


def base64_ekle(ad, yazi):
    yazi = str(yazi).split(",")[-1]
    if len(yazi) * 3 / 4 > EN_BUYUK_DOSYA + 3:
        raise KullaniciHatasi("Dosya en çok 20 MB olabilir.")
    try:
        icerik = base64.b64decode(yazi, validate=True)
    except (binascii.Error, ValueError):
        raise KullaniciHatasi("Dosya okunamadı. Yeniden yükleyin.")
    return dosya_ekle(ad, icerik)


def yoldan_ekle(yol):
    yol = Path(yol)
    if yol.stat().st_size > EN_BUYUK_DOSYA:
        raise KullaniciHatasi(f"{yol.name}: dosya en çok 20 MB olabilir.")
    return dosya_ekle(yol.name, yol.read_bytes())


def taslak_bul(taslak_id):
    if taslak_id not in TASLAKLAR:
        raise KullaniciHatasi("Bu belge artık açık değil. Dosyayı yeniden yükleyin.")
    return TASLAKLAR[taslak_id]


def iptal(taslak_id):
    with KILIT:
        taslak = TASLAKLAR.pop(taslak_id, None)
    if taslak:
        try:
            taslak["yol"].unlink(missing_ok=True)
        except OSError:
            pass  # deleted at the next start


# --- scan and check ---

def dosyayi_ac(yol):
    try:
        return belge_ac(yol)
    except ValueError as hata:  # belge_ac writes a clear message
        raise KullaniciHatasi(str(hata))


def tara(taslak_id, modeller, ilerleme=None):
    taslak = taslak_bul(taslak_id)
    acik = dosyayi_ac(taslak["yol"])
    belge_kapat(acik)
    with baglan() as bag:
        havuz = veritabani.havuz_oku(bag)
    bulunan, uyarilar = belgeyi_tara(acik, modeller, ilerleme)
    bulunan = bilinenleri_ekle(acik["metin"], bulunan, havuz)
    if taslak["uzanti"] in TABLOLAR:
        uyarilar = uyarilar + sinir_uyarisi(acik["metin"], "yaklaşık ")
    with KILIT:
        taslak["metin"], taslak["bulunan"] = acik["metin"], bulunan
        taslak["belge"], taslak["uyarilar"] = acik["belge"], acik["uyarilar"] + uyarilar
        taslak["harf_yerleri"], taslak["resimler"] = acik["yerler"], acik["resimler"]
        taslak["sayfalar"] = sayfa_boyutlari(taslak["yol"]) if taslak["uzanti"] == ".pdf" else []
        taslak["taranan"] = {i for bas, son, _ in bulunan for i in range(bas, son)}
        return goster(taslak)


def sinir_uyarisi(metin, yaklasik=""):
    _, giden, toplam = tabloyu_kisalt(metin)
    if giden == toplam:
        return []
    return [f"Tablo büyük: sohbette yapay zekâya {toplam} satırın {yaklasik}ilk {giden} satırı gider. İndirilen dosya tamdır."]


def taranmis_taslak(taslak_id):
    taslak = taslak_bul(taslak_id)
    if taslak["metin"] is None:
        raise KullaniciHatasi("Belge henüz taranmadı.")
    return taslak


def etiketleri_hesapla(taslak, havuz):
    """Return [(start, end, label, key)]. The key (type, who) means one finding: all writings of the same value."""
    for kim in taslak["ayrilan"]:
        havuz["numaralar"].pop(("KISI", kim), None)  # forget the old person, so this one gets a new number
    kimler = kimleri_bul(taslak["metin"], taslak["bulunan"])
    degisimler, _ = etiketle(taslak["metin"], taslak["bulunan"], havuz)
    return [(bas, son, etiket, (tur, kim)) for (bas, son, etiket), (_, tur, _, kim) in zip(degisimler, kimler)]


def bulgulari_topla(taslak, yerler, havuz):
    """One finding for every different value. Return {key: finding}."""
    bulgular = {}
    for bas, son, etiket, anahtar in yerler:
        tur = anahtar[0]
        if anahtar not in bulgular:
            ana = "[" + havuz["numaralar"][anahtar] + "]"
            bulgu_id = taslak["bulgu_idleri"].setdefault(anahtar, f"b{len(taslak['bulgu_idleri']) + 1}")
            bulgular[anahtar] = {"id": bulgu_id, "tur": tur, "tur_adi": TUR_ADI.get(tur, tur), "etiket": ana,
                                 "gercek": havuz["sozluk"][ana], "gizli": anahtar not in taslak["acik"],
                                 "adet": 0, "elle": True, "diger_belgeler": []}
        bulgular[anahtar]["adet"] += 1
        if any(i in taslak["taranan"] for i in range(bas, son)):
            bulgular[anahtar]["elle"] = False
    return bulgular


def diger_belgeleri_bul(bag, etiket):
    """Names of the approved documents that use the same number."""
    satirlar = bag.execute("SELECT ad FROM belgeler WHERE instr(metin, ?) OR instr(metin, ?) ORDER BY no",
                           (etiket, etiket[:-1] + "_"))
    return [s["ad"] for s in satirlar]


def etiketli_belgeler(bag):
    """{isim_1: [names of the approved documents with this label]}. One walk, because a table may have thousands of labels."""
    belgeler_ = {}
    for s in bag.execute("SELECT ad, metin FROM belgeler ORDER BY no"):
        for k in {kok(etiket) for etiket in set(re.findall(r"\[[\w ]+\]", s["metin"]))}:
            belgeler_.setdefault(k, []).append(s["ad"])
    return belgeler_


def taslak_parcalari(metin, yerler, bulgular, yer=0):
    parcalar = []
    for bas, son, etiket, anahtar in yerler:
        if bas > yer:
            parcalar.append({"metin": metin[yer:bas]})
        bulgu = bulgular[anahtar]
        parcalar.append({"id": bulgu["id"], "tur": bulgu["tur"], "tur_adi": bulgu["tur_adi"], "etiket": etiket,
                         "gercek": metin[bas:son], "gizli": bulgu["gizli"]})
        yer = son
    if yer < len(metin):
        parcalar.append({"metin": metin[yer:]})
    return parcalar


def gizli_sayilari(bulgular):
    """{'TC': 1, 'KISI': 2}. A finding that the user opened is a wrong find: it is not counted."""
    sayilar = {}
    for bulgu in bulgular.values():
        if bulgu["gizli"]:
            sayilar[bulgu["tur"]] = sayilar.get(bulgu["tur"], 0) + 1
    return sayilar


def uyariyi_ekle(bulgu, biliniyor):
    bulgu.pop("uyari", None)
    if biliniyor and not bulgu["gizli"]:
        bulgu["uyari"] = f"Bu veri daha önce gizlendi. Açık kalırsa yapay zekâ {bulgu['etiket']} etiketinin karşılığını anlayabilir."


def degiseni_goster(taslak, anahtar):
    """The short answer for a big table: only the finding that was clicked. None if the label numbers may have changed."""
    yerler, bulgular = taslak["son_hal"]
    if taslak["uzanti"] not in TABLOLAR or len(yerler) <= BUYUK_TASLAK:
        return None
    with baglan() as bag:
        if veritabani.etiket_say(bag) != taslak["etiket_sayisi"]:
            return None
        bulgu = bulgular[anahtar]
        bulgu["gizli"] = anahtar not in taslak["acik"]
        uyariyi_ekle(bulgu, bulgu["etiket"] in taslak["bilinenler"])
        puan, karar, neden = risk_hesapla(gizli_sayilari(bulgular), *veritabani.esikleri_oku(bag))
    return {"taslak_id": taslak["id"], "degisen": bulgu, "risk": {"puan": puan, "karar": karar, "neden": neden}}


def goster(taslak):
    """The draft for the screen. The labels are a preview: the numbers become final when the user approves."""
    with baglan() as bag:
        havuz = veritabani.havuz_oku(bag)
        yerler = etiketleri_hesapla(taslak, havuz)
        bulgular = bulgulari_topla(taslak, yerler, havuz)
        taslak["etiket_sayisi"] = veritabani.etiket_say(bag)
        belgeler_, yeniler = etiketli_belgeler(bag), {y[0] for y in havuz["yeni"]}
        for bulgu in bulgular.values():
            bulgu["diger_belgeler"] = belgeler_.get(kok(bulgu["etiket"]), [])
            uyariyi_ekle(bulgu, bulgu["etiket"] not in yeniler)
        puan, karar, neden = risk_hesapla(gizli_sayilari(bulgular), *veritabani.esikleri_oku(bag))
    cevap = {"taslak_id": taslak["id"], "ad": taslak["ad"], "uzanti": taslak["uzanti"],
             "parcalar": taslak_parcalari(taslak["metin"], yerler, bulgular), "bulgular": list(bulgular.values()),
             "risk": {"puan": puan, "karar": karar, "neden": neden}, "gorunum": GORUNUMLER[taslak["uzanti"]]}
    taslak["son_hal"] = yerler, bulgular  # the rows of a table and the Word file are asked separately
    taslak["bilinenler"] = {b["etiket"] for b in bulgular.values()} - yeniler
    if taslak["uyarilar"]:
        cevap["uyarilar"] = taslak["uyarilar"]
    if taslak["uzanti"] == ".pdf":
        cevap["sayfalar"], cevap["resimler"] = sayfa_kutulari(taslak, yerler, bulgular), taslak["resimler"]
    if taslak["uzanti"] in TABLOLAR:
        cevap["tablolar"] = tablolari_listele(taslak["belge"])
        ilk_yerleri_ekle(taslak, yerler, bulgular)
    return cevap


# --- tables and Word files on the screen ---

def ilk_yerleri_ekle(taslak, yerler, bulgular):
    """The screen jumps to the first cell of a finding. A finding in a note or a chart has no cell."""
    baslar = [y[0] for y in taslak["harf_yerleri"]]
    for bas, _, _, anahtar in yerler:
        hucre_bas, uzunluk, tablo, satir, sutun = taslak["harf_yerleri"][max(bisect_right(baslar, bas) - 1, 0)]
        if "ilk_yer" not in bulgular[anahtar] and hucre_bas <= bas < hucre_bas + uzunluk:
            bulgular[anahtar]["ilk_yer"] = {"tablo": tablo, "satir": satir, "sutun": sutun}


def satir_cevabi(belge, tablo_no, bas, adet, parcala):
    """parcala(cell) gives the text pieces of a cell."""
    try:
        satirlar = satirlari_getir(belge, int(tablo_no), int(bas), int(adet))
    except ValueError as hata:
        raise KullaniciHatasi(str(hata))
    for satir in satirlar:
        satir["hucreler"] = [h and {"parcalar": parcala(h), **{ad: h[ad] for ad in ("kalin", "italik", "hizala", "zemin", "yazi_rengi")}}
                             for h in satir["hucreler"]]
    return satirlar


def tablo_mu(uzanti):
    if uzanti not in TABLOLAR:
        raise KullaniciHatasi("Bu belge bir tablo değil.")


def taslak_satirlar(taslak_id, tablo_no, bas, adet):
    with KILIT:
        taslak = taranmis_taslak(taslak_id)
        tablo_mu(taslak["uzanti"])
        yerler, bulgular = taslak["son_hal"]

        def parcala(hucre):
            if hucre["bas"] is None:
                return []
            x, y = bisect_right(yerler, hucre["bas"], key=lambda k: k[1]), bisect_left(yerler, hucre["son"], key=lambda k: k[0])
            icindekiler = [(max(b, hucre["bas"]), min(s, hucre["son"]), e, a) for b, s, e, a in yerler[x:y]]
            return taslak_parcalari(taslak["metin"][:hucre["son"]], icindekiler, bulgular, hucre["bas"])
        return satir_cevabi(taslak["belge"], tablo_no, bas, adet, parcala)


@functools.lru_cache(maxsize=2)
def onayli_tablo(yol, zaman):
    """Opening a big table takes a second, and the screen asks for its rows piece by piece."""
    return dosyayi_ac(yol)["belge"]


def belge_tablosu(no):
    yol, _ = sansurlu_dosya(no)
    tablo_mu(yol.suffix)
    return onayli_tablo(yol, yol.stat().st_mtime_ns)


def belge_satirlar(no, tablo_no, bas, adet):
    with baglan() as bag:
        havuz = veritabani.havuz_oku(bag)
    degerler = etiket_degerleri(havuz)
    return satir_cevabi(belge_tablosu(no), tablo_no, bas, adet, lambda hucre: parcalara_cevir(hucre["deger"], havuz, degerler))


def dosya_cevabi(yol):
    return {"dosya": base64.b64encode(yol.read_bytes()).decode()}


def word_mu(uzanti):
    if uzanti != ".docx":
        raise KullaniciHatasi("Bu belge bir Word belgesi değil.")


def taslak_word(taslak_id):
    """The Word file as it would be approved now."""
    with KILIT:
        taslak = taranmis_taslak(taslak_id)
        word_mu(taslak["uzanti"])
        yerler, bulgular = taslak["son_hal"]
        yol = gecici_klasor() / f"{taslak_id}_onizleme.docx"
        degisimler = [(bas, son, etiket) for bas, son, etiket, anahtar in yerler if bulgular[anahtar]["gizli"]]
        try:
            sansurlu_yaz(dosyayi_ac(taslak["yol"]), degisimler, {}, 0, yol)
            return dosya_cevabi(yol)
        finally:
            yol.unlink(missing_ok=True)


def belge_word(no):
    yol, _ = sansurlu_dosya(no)
    word_mu(yol.suffix)
    return dosya_cevabi(yol)


def sayfa_kutulari(taslak, yerler, bulgular):
    """The pages of a PDF with a box for every finding. The screen draws the boxes over the picture of the page."""
    sayfalar = [{**sayfa, "kutular": []} for sayfa in taslak["sayfalar"]]
    for bas, son, etiket, anahtar in yerler:
        for sayfa_no, kutu in deger_kutulari(taslak["harf_yerleri"], bas, son):
            sayfalar[sayfa_no]["kutular"].append({"bulgu_id": bulgular[anahtar]["id"], "etiket": etiket,
                                                  "x": kutu.x0, "y": kutu.y0, "w": kutu.width, "h": kutu.height})
    return sayfalar


def resim_cevabi(yol, sayfa_no):
    png = sayfa_resmi(yol, int(sayfa_no), EKRAN_BOYU)
    if png is None:
        raise KullaniciHatasi("Sayfa bulunamadı.")
    return {"resim": "data:image/png;base64," + base64.b64encode(png).decode()}


def taslak_sayfa(taslak_id, sayfa_no):
    """The original page. It goes only to the screen."""
    taslak = taslak_bul(taslak_id)
    if taslak["uzanti"] != ".pdf":
        raise KullaniciHatasi("Yalnız PDF belgelerinin sayfa görüntüsü vardır.")
    return resim_cevabi(taslak["yol"], sayfa_no)


def resim_degistir(taslak_id, resim_id, gizli):
    with KILIT:
        taslak = taranmis_taslak(taslak_id)
        for resim in taslak["resimler"]:
            if resim["id"] == resim_id:
                resim["gizli"] = bool(gizli)
                return goster(taslak)
    raise KullaniciHatasi("Resim bulunamadı.")


def bulgu_anahtari(taslak, bulgu_id):
    for anahtar, no in taslak["bulgu_idleri"].items():
        if no == bulgu_id:
            return anahtar
    raise KullaniciHatasi("Bulgu bulunamadı.")


def bulgu_degistir(taslak_id, bulgu_id, gizli):
    with KILIT:
        taslak = taranmis_taslak(taslak_id)
        anahtar = bulgu_anahtari(taslak, bulgu_id)
        if gizli:
            taslak["acik"].discard(anahtar)
        else:
            taslak["acik"].add(anahtar)
        return degiseni_goster(taslak, anahtar) or goster(taslak)


def kelime_ekle(taslak_id, kelime, tur):
    """The user saw something that was missed."""
    if tur not in PUANLAR:
        raise KullaniciHatasi("Verinin türünü seçin.")
    with KILIT:
        taslak = taranmis_taslak(taslak_id)
        metin = taslak["metin"]
        eklenen = elle_ekle(metin, [], str(kelime or ""), tur)
        if not eklenen:
            raise KullaniciHatasi("Bu kelime belgede bulunamadı.")
        eklenenler = elle_ekle(metin, taslak["bulunan"], kelime, tur)
        taslak["bulunan"] = satirlara_bol(metin, cakismalari_coz(eklenenler + diger_yazimlari_bul(metin, eklenenler)))
        for bas, tur_, deger, kim in kimleri_bul(metin, taslak["bulunan"]):
            if dokunanlar(eklenen, bas, bas + len(deger)):
                taslak["acik"].discard((tur_, kim))  # the word was opened before: hide it again
        return goster(taslak)


def kisi_ayir(taslak_id, bulgu_id):
    """The same name in another document, but a different person."""
    with KILIT:
        taslak = taranmis_taslak(taslak_id)
        tur, kim = bulgu_anahtari(taslak, bulgu_id)
        if tur != "KISI":
            raise KullaniciHatasi("Yalnız kişi adları ayrılabilir.")
        taslak["ayrilan"].add(kim)
        return goster(taslak)


# --- approve ---

def yeni_belge_no(bag):
    """One more than the biggest number in the CSV, in the database and in the folder. Old numbers are never used again."""
    satir = bag.execute("SELECT seq FROM sqlite_sequence WHERE name = 'belgeler'").fetchone()
    no = max(kayit.siradaki_no(kayit.KAYIT_DOSYASI), satir["seq"] + 1 if satir else 1)
    while belge_klasoru(no).exists():
        no += 1
    return no


def dosyalari_yaz(taslak, degisimler, sozluk, no, klasor):
    """Write the three files into a temporary folder. Return a list of warnings."""
    klasor.mkdir(parents=True)
    shutil.copyfile(taslak["yol"], klasor / f"orijinal{taslak['uzanti']}")
    acik = dosyayi_ac(taslak["yol"])  # opened again, because writing changes the opened document
    try:
        uyarilar = sansurlu_yaz(acik, degisimler, sozluk, no, klasor / f"sansurlu{taslak['uzanti']}", taslak["resimler"])
    finally:
        belge_kapat(acik)
    metin = degistir(taslak["metin"], degisimler)
    (klasor / "sansurlu.txt").write_text(metin, encoding="utf-8")
    return uyarilar + (sinir_uyarisi(metin) if taslak["uzanti"] in TABLOLAR else [])


def onayla(taslak_id, departman):
    """Save everything or nothing: files, labels, database row and CSV row."""
    if not str(departman or "").strip():
        raise KullaniciHatasi("Departman seçin.")
    with KILIT:
        taslak = taranmis_taslak(taslak_id)
        gecici = belge_klasoru(f"gecici_{taslak_id}")
        csv_yolu = kayit.KAYIT_DOSYASI
        eski_csv = csv_yolu.read_bytes() if csv_yolu.exists() else None
        tasinan = None
        csv_yazildi = False
        try:
            with baglan() as bag:
                no = yeni_belge_no(bag)
                sayilar, uyarilar = etiketli_kaydet(bag, taslak, departman, no, gecici)
                gecici.rename(belge_klasoru(no))
                tasinan = belge_klasoru(no)
                puan, karar, _ = risk_hesapla(sayilar, *veritabani.esikleri_oku(bag))
                csv_yazildi = True
                kayit.kayit_ekle(departman, puan, karar, sayilar, csv_yolu, no)
        except BaseException:
            shutil.rmtree(gecici, ignore_errors=True)
            if tasinan:
                shutil.rmtree(tasinan, ignore_errors=True)
            if csv_yazildi:
                csvyi_geri_al(csv_yolu, eski_csv)
            raise
        iptal(taslak_id)
    return belge_getir(no, parcali=False) | ({"uyarilar": uyarilar} if uyarilar else {})


def etiketli_kaydet(bag, taslak, departman, no, klasor):
    """The labels are calculated again with the newest pool: another draft may have taken the number. Return (counts, warnings)."""
    havuz = veritabani.havuz_oku(bag)
    yerler = etiketleri_hesapla(taslak, havuz)
    bulgular = bulgulari_topla(taslak, yerler, havuz)
    gizliler = [y for y in yerler if bulgular[y[3]]["gizli"]]
    kullanilan = {kok(etiket) for _, _, etiket, _ in gizliler}
    sozluk = {etiket: deger for etiket, deger in havuz["sozluk"].items() if kok(etiket) in kullanilan}
    degisimler = [(bas, son, etiket) for bas, son, etiket, _ in gizliler]
    uyarilar = dosyalari_yaz(taslak, degisimler, sozluk, no, klasor)
    acilanlar = {(anahtar[0], taslak["metin"][bas:son]) for bas, son, _, anahtar in yerler if not bulgular[anahtar]["gizli"]}
    metin = (klasor / "sansurlu.txt").read_text(encoding="utf-8")
    etiket = son_kapi(metin, havuz, acilanlar)
    if not etiket and taslak["uzanti"] == ".pdf":
        pdf = belge_ac(klasor / "sansurlu.pdf")
        try:
            etiket = son_kapi(pdf["metin"], havuz, acilanlar)
        finally:
            belge_kapat(pdf)
    if etiket:
        raise KullaniciHatasi(f"Onaylanmadı: {etiket} açık kaldı. Kontrol ekranında gizleyin; görünmüyorsa Kelime ekle ile ekleyip yeniden onaylayın.")
    veritabani.etiketleri_kaydet(bag, [y for y in havuz["yeni"] if kok(y[0]) in kullanilan])
    bag.executemany("INSERT INTO acik_degerler (belge_no, tur, deger) VALUES (?, ?, ?)", [(no, *a) for a in sorted(acilanlar)])
    sayilar = gizli_sayilari(bulgular)
    bag.execute("INSERT INTO belgeler (no, ad, uzanti, departman, tarih, puan, bulgu_sayisi, metin) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                (no, taslak["ad"], taslak["uzanti"], departman, simdi(), risk_hesapla(sayilar)[0],
                 sum(sayilar.values()), degistir(taslak["metin"], degisimler)))
    return sayilar, uyarilar


def csvyi_geri_al(yol, eski):
    try:
        if eski is None:
            yol.unlink(missing_ok=True)
        else:
            yol.write_bytes(eski)
    except PermissionError:
        pass  # the file is open in Excel: then nothing was written either


# --- approved documents ---

def belge_sozlugu(satir, esikler):
    """The decision is calculated with the limits of today."""
    karar, neden = karar_ver(satir["puan"], *esikler)
    return {"no": satir["no"], "ad": satir["ad"], "uzanti": satir["uzanti"], "departman": satir["departman"],
            "tarih": satir["tarih"], "risk": {"puan": satir["puan"], "karar": karar, "neden": neden},
            "bulgu_sayisi": satir["bulgu_sayisi"]}


def belgeler():
    with baglan() as bag:
        esikler = veritabani.esikleri_oku(bag)
        return [belge_sozlugu(s, esikler) for s in bag.execute("SELECT * FROM belgeler ORDER BY no DESC")]


def belge_satiri(bag, no):
    satir = bag.execute("SELECT * FROM belgeler WHERE no = ?", (no,)).fetchone()
    if satir is None:
        raise KullaniciHatasi("Belge bulunamadı.")
    return satir


def belge_getir(no, parcali=True):
    with baglan() as bag:
        satir = belge_satiri(bag, no)
        belge = belge_sozlugu(satir, veritabani.esikleri_oku(bag))
        if parcali:
            belge["parcalar"] = parcalara_cevir(satir["metin"], veritabani.havuz_oku(bag))
            belge["gorunum"] = GORUNUMLER[belge["uzanti"]]
    if parcali and belge["uzanti"] in TABLOLAR:
        belge["tablolar"] = tablolari_listele(belge_tablosu(no))
    if parcali and belge["uzanti"] == ".pdf":
        belge["sayfalar"] = [{**sayfa, "kutular": []} for sayfa in sayfa_boyutlari(sansurlu_dosya(no)[0])]
    return belge


def belge_sayfa(no, sayfa_no):
    """A page of the approved, masked file. A file of the earlier version is shown as it is."""
    yol, _ = sansurlu_dosya(no)
    if yol.suffix != ".pdf":
        raise KullaniciHatasi("Yalnız PDF belgelerinin sayfa görüntüsü vardır.")
    return resim_cevabi(yol, sayfa_no)


def belge_gorselleri(no, en_cok):
    """Page pictures of the approved file for the AI, or None: not a PDF, deleted, or made by the earlier version."""
    yol = belge_klasoru(no) / "sansurlu.pdf"
    return sansurlu_sayfalar(yol, en_cok, YAPAY_ZEKA_BOYU) if yol.exists() else None


def sansurlu_dosya(no):
    """Return (path, name for the user). The original file name may contain a person's name, so it is not used."""
    with baglan() as bag:
        uzanti = belge_satiri(bag, no)["uzanti"]
    yol = belge_klasoru(no) / f"sansurlu{uzanti}"
    if not yol.exists():
        raise KullaniciHatasi("Sansürlü dosya bu bilgisayarda bulunamadı.")
    return yol, f"Belge_{no}{uzanti}"


def belge_sil(no):
    """The labels stay: old chats still use them."""
    silinecek = belge_klasoru(f"gecici_sil_{no}")
    with KILIT, baglan() as bag:
        belge_satiri(bag, no)
        bag.execute("DELETE FROM belgeler WHERE no = ?", (no,))
        bag.execute("DELETE FROM acik_degerler WHERE belge_no = ?", (no,))
        if belge_klasoru(no).exists():
            belge_klasoru(no).rename(silinecek)  # fails if a file is open in Word: then nothing is deleted
    shutil.rmtree(silinecek, ignore_errors=True)
