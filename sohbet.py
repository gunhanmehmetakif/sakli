"""Chat: hide the private data in the message, send it with the approved documents, read the answer."""
import csv
import re
import textwrap
import threading
import time

import veritabani
import yapay_zeka
from kurallar import kucult, rakamlar
from maskeleme import (EKLER, TUR_ADI, anahtar, belge_tara, cakismalari_coz, degerini_bul, degistir, ekli_etiketler, etiketle, geri_koy,
                       kesin_turleri_koru, kimleri_bul, kimlik, kisa_hali_mi, kok, parcalara_cevir, sade, satirlara_bol)
from tablo_tarama import tabloyu_kisalt
from taslak import TABLOLAR, belge_gorselleri, diger_belgeleri_bul
from turkce_ek import ek_duzelt
from veritabani import KullaniciHatasi, baglan, simdi

SAYI_TURLERI = ("TC", "IBAN", "TELEFON", "NUMARA")
AYIRAC = r"[\s.()/-]*"
SON = r"(?=(?:" + "|".join(sorted({sade(ek) for ek in EKLER})) + r")?(?!\w))"  # the name may have an ending: Demirin
MESAJ_SONU = SON.replace("(?:", "(?:a|e|i|u|ü|", 1)  # also elife, elifi: only for people in the documents of the chat
EN_UZUN_ETIKET = 40
EN_COK_SAYFA = 10  # page pictures in one request. They are sent again with every message, so more would be slow and expensive.
OLAY_ARASI = 0.08  # seconds. The screen does not need every letter separately.
CSV_SUTUNLARI = ["tarih", "sohbet", "kim", "model", "belgeler", "metin"]
KIM_ADI = {"kullanici": "Kullanıcı", "yapay_zeka": "Yapay zekâ"}

SURENLER = {}  # answer id -> {"dur": Event, "sohbet_id": number, "is": Thread}
KILIT = threading.Lock()


# --- find known values ---

def duz(metin):
    """Small letters, ı = i. The length does not change, so positions stay correct."""
    return kucult(metin).replace("ı", "i")


def acik_deseni(tur, deger):
    """A pattern that finds the value in duz(text), also with other spaces, dashes and capital letters."""
    if tur in ("KISI", "EPOSTA"):
        deger = kimlik(tur, deger)  # a name without its title
    hane = rakamlar(deger)
    if tur in SAYI_TURLERI and len(hane) >= 10:
        if tur == "TELEFON":
            basi, hane = r"(?:(?:\+?90|0)" + AYIRAC + r")?\(?", hane[-10:]
        else:
            basi = r"(?:tr" + AYIRAC + ")?" if tur == "IBAN" else ""
        return r"(?<!\d)" + basi + AYIRAC.join(hane) + r"(?!\d)"
    return r"(?<!\w)" + r"\s+".join(re.escape(kelime) for kelime in sade(deger).split())


def gecebilir_mi(tur, deger, duz_metin, rakam_metni):
    """A quick test before the slow pattern: a table may bring thousands of labels."""
    hane = rakamlar(deger)
    if tur in SAYI_TURLERI and len(hane) >= 10:
        return hane[-10:] in rakam_metni
    if tur in ("KISI", "EPOSTA"):
        deger = kimlik(tur, deger)
    return all(kelime in duz_metin for kelime in sade(deger).split())


def bilinenleri_bul(metin, havuz):
    """Values that are already in the label table. Return [(start, end, type, label)]."""
    bulunan, duz_metin, rakam_metni = [], duz(metin), rakamlar(metin)
    for etiket, deger in havuz["sozluk"].items():
        tur = havuz["turler"][kok(etiket)]
        tek_kelime = " " not in kimlik(tur, deger)
        if len(kimlik(tur, deger)) < 3 or not gecebilir_mi(tur, deger, duz_metin, rakam_metni):
            continue
        for e in re.finditer(acik_deseni(tur, deger) + ("" if tur in SAYI_TURLERI else SON), duz_metin):
            if tur in ("KISI", "KURUM", "YER") and tek_kelime and not metin[e.start()].isupper():
                continue  # "Deniz" is a name, "deniz" is the sea
            bulunan.append((e.start(), e.end(), tur, etiket))
    return bulunan


def son_kapi(metin, havuz, acilanlar=()):
    """The last check before the text leaves the computer. Return the label of an open value, or None.

    acilanlar: [(type, value)] that the user left open on purpose in this document.
    """
    duz_metin, rakam_metni = duz(metin), rakamlar(metin)
    izinli = [e.span() for tur, deger in acilanlar for e in re.finditer(acik_deseni(tur, deger), duz_metin)]
    for etiket, deger in havuz["sozluk"].items():
        tur = havuz["turler"][kok(etiket)]
        tam_ad = tur == "KISI" and " " in kimlik(tur, deger)
        if not (tam_ad or tur in SAYI_TURLERI or tur == "EPOSTA") or not gecebilir_mi(tur, deger, duz_metin, rakam_metni):
            continue
        for e in re.finditer(acik_deseni(tur, deger), duz_metin):
            if not any(bas <= e.start() and e.end() <= son for bas, son in izinli):
                return etiket
    return None


# --- mask the message ---

def hazir_etiketleri_koru(metin, havuz):
    """[İSİM_1] written by the user stays. Commas of the same length take its place while we search."""
    degerler = {anahtar(etiket): deger for etiket, deger in havuz["sozluk"].items()}

    def ortu(e):
        return "," * len(e.group()) if degerini_bul(e.group(), degerler) else e.group()
    return re.sub(r"\[[\w ]+\]", ortu, metin)


def belgedeki_kisiler(metinler, havuz):
    """Main labels of the people in these documents."""
    koklar = {kok(e) for metin in metinler for e in re.findall(r"\[[\w ]+\]", metin)}
    return [etiket for etiket in havuz["sozluk"] if anahtar(etiket) == kok(etiket)
            and kok(etiket) in koklar and havuz["turler"][kok(etiket)] == "KISI"]


def belge_kisilerini_bul(metin, kisiler, havuz):
    """People of the documents in the chat are found in small letters and with endings too: elif, elifin, ELİF'in."""
    bulunan, duz_metin = [], duz(metin)
    for etiket in kisiler:
        ad = kimlik("KISI", havuz["sozluk"][etiket])
        for deger in {ad, *ad.split()}:
            if len(deger) >= 3:
                bulunan += [(e.start(), e.end(), "KISI") for e in re.finditer(acik_deseni("KISI", deger) + MESAJ_SONU, duz_metin)]
    return bulunan


def ekli_bulguyu_at(metin, taranan, bilinen):
    """The model found "elifin", but "elif" is a known person: keep the known one, the ending stays in the text."""
    sonlar = {}
    for bas, son, tur in bilinen:
        if tur == "KISI":
            sonlar.setdefault(bas, []).append(son)
    return [b for b in taranan if b[2] != "KISI" or not any(metin[son:b[1]].isalpha() for son in sonlar.get(b[0], []))]


def kisi_adaylari(kim, havuz):
    """Labels of the known people this name fits. The same full name comes first."""
    kisiler = {etiket: kimlik("KISI", deger) for etiket, deger in havuz["sozluk"].items()
               if havuz["turler"][kok(etiket)] == "KISI" and anahtar(etiket) == kok(etiket)}
    ayni = [etiket for etiket, ad in kisiler.items() if ad == kim]
    if ayni and " " in kim:
        return ayni
    return ayni + [etiket for etiket, ad in kisiler.items() if kisa_hali_mi(kim, ad)]


def kisileri_bagla(metin, bulunan, havuz, ekli_kisiler, sohbet_kisileri):
    """"Elif" in the message is [İSİM_1] only if one known person fits.

    If more fit, first the documents of this message decide, then all documents of the chat.
    """
    for _, tur, deger, kim in kimleri_bul(metin, bulunan):
        if tur != "KISI":
            continue
        adaylar = kisi_adaylari(kim, havuz)
        for kisiler in (ekli_kisiler, sohbet_kisileri):
            uyanlar = [etiket for etiket in adaylar if etiket in kisiler]
            if len(uyanlar) == 1:
                adaylar = uyanlar
        if len(adaylar) > 1:
            raise KullaniciHatasi(f"“{deger}” birden çok kişiye uyuyor: {', '.join(adaylar[:5])}. "
                                  "Adı yazarken çıkan önerilerden doğru kişiyi seçin.")
        if adaylar:
            havuz["numaralar"][("KISI", kim)] = adaylar[0].strip("[]")


def mesaji_sansurle(metin, taranan, havuz, ekli_metinler=(), sohbet_metinleri=()):
    """taranan: finds of the rules and models. The other two: masked texts of the documents of this message and of the chat. New labels are added to havuz["yeni"]. Return the masked message."""
    korunan = hazir_etiketleri_koru(metin, havuz)
    bilinen = bilinenleri_bul(korunan, havuz)
    for bas, son, tur, etiket in bilinen:
        if tur != "KISI":  # the same phone number with other spaces gets the old number
            numara = re.sub(r"_YAZIM_\d+$", "", etiket.strip("[]"))
            havuz["numaralar"].setdefault((tur, kimlik(tur, korunan[bas:son])), numara)
    ekli_kisiler = belgedeki_kisiler(ekli_metinler, havuz)
    sohbet_kisileri = belgedeki_kisiler([*ekli_metinler, *sohbet_metinleri], havuz)
    bilinen = [b[:3] for b in bilinen] + belge_kisilerini_bul(korunan, sohbet_kisileri, havuz)
    bulunan = cakismalari_coz(bilinen + ekli_bulguyu_at(korunan, taranan, bilinen))
    bulunan = kesin_turleri_koru(korunan, satirlara_bol(korunan, bulunan))
    kisileri_bagla(korunan, bulunan, havuz, ekli_kisiler, sohbet_kisileri)
    degisimler, _ = etiketle(korunan, bulunan, havuz)
    # "elif demir" typed quickly is simply [İSİM_1]; other writings matter only in documents
    havuz["yeni"] = [y for y in havuz["yeni"] if "_YAZIM_" not in y[0]]
    return degistir(metin, [(bas, son, re.sub(r"_YAZIM_\d+", "", etiket)) for bas, son, etiket in degisimler])


# --- read and write chats ---

def belge_nolari(bag, mesaj_id):
    return [s["belge_no"] for s in bag.execute("SELECT belge_no FROM mesaj_belgeleri WHERE mesaj_id = ? ORDER BY rowid", (mesaj_id,))]


def cevap_parcalari(metin, havuz):
    """The AI saw only the label, so its ending may be wrong: [İSİM_6]'in becomes Arslan'ın. The CSV does the same."""
    parcalar = parcalara_cevir(metin, havuz)
    for etiket, yazi in zip(parcalar, parcalar[1:]):
        e = re.match(r"(['’])([^\W\d_]+)", yazi.get("metin", ""))
        if e and etiket.get("tur") == "KISI":
            yazi["metin"] = e.group(1) + ek_duzelt(etiket["gercek"], e.group(2)) + yazi["metin"][e.end():]
    return parcalar


def gercek_baslik(baslik, havuz):
    """The title is saved with labels; the user sees the real names."""
    return geri_koy(baslik, havuz["sozluk"], ekli_etiketler(baslik))


def mesaj_sozlugu(bag, satir, havuz):
    cevir = cevap_parcalari if satir["kim"] == "yapay_zeka" else parcalara_cevir
    return {"id": satir["id"], "kim": satir["kim"], "parcalar": cevir(satir["metin"], havuz),
            "belgeler": belge_nolari(bag, satir["id"]), "model": satir["model"], "tarih": satir["tarih"], "durum": satir["durum"]}


def mesaj_ekle(bag, sohbet_id, kim, metin, model, durum):
    return bag.execute("INSERT INTO mesajlar (sohbet_id, kim, metin, model, tarih, durum) VALUES (?, ?, ?, ?, ?, ?)",
                       (sohbet_id, kim, metin, model, simdi(), durum)).lastrowid


def mesaj_getir(bag, mesaj_id, havuz):
    satir = bag.execute("SELECT * FROM mesajlar WHERE id = ?", (mesaj_id,)).fetchone()
    return mesaj_sozlugu(bag, satir, havuz) if satir else None


def sohbet_satiri(bag, sohbet_id):
    satir = bag.execute("SELECT * FROM sohbetler WHERE id = ?", (sohbet_id,)).fetchone()
    if satir is None:
        raise KullaniciHatasi("Sohbet bulunamadı.")
    return satir


def sohbetler():
    with baglan() as bag:
        havuz = veritabani.havuz_oku(bag)
        return [{"id": s["id"], "baslik": gercek_baslik(s["baslik"], havuz), "tarih": s["tarih"]}
                for s in bag.execute("SELECT * FROM sohbetler ORDER BY id DESC")]


def sohbet_getir(sohbet_id):
    with baglan() as bag:
        satir, havuz = sohbet_satiri(bag, sohbet_id), veritabani.havuz_oku(bag)
        mesajlar = bag.execute("SELECT * FROM mesajlar WHERE sohbet_id = ? ORDER BY id", (sohbet_id,)).fetchall()
        return {"id": satir["id"], "baslik": gercek_baslik(satir["baslik"], havuz), "mesajlar": [mesaj_sozlugu(bag, m, havuz) for m in mesajlar]}


def sohbet_sil(sohbet_id):
    """The texts are deleted. The rows stay without text, because the report still counts the questions and tokens."""
    for bilgi in list(SURENLER.values()):
        if bilgi["sohbet_id"] == sohbet_id:
            bilgi["dur"].set()
    with baglan() as bag:
        sohbet_satiri(bag, sohbet_id)
        bag.execute("DELETE FROM mesaj_belgeleri WHERE mesaj_id IN (SELECT id FROM mesajlar WHERE sohbet_id = ?)", (sohbet_id,))
        bag.execute("DELETE FROM mesajlar WHERE sohbet_id = ? AND durum = 'hata' AND metin = '' AND girdi_token IS NULL", (sohbet_id,))
        bag.execute("UPDATE mesajlar SET metin = '', durum = 'silindi' WHERE sohbet_id = ?", (sohbet_id,))
        bag.execute("DELETE FROM sohbetler WHERE id = ?", (sohbet_id,))


def isim_oner(yazi):
    """The user types a name: return the labels with a word that starts like this. People come first."""
    aranan = sade(str(yazi or ""))
    if len(aranan) < 2:
        return []
    with baglan() as bag:
        havuz = veritabani.havuz_oku(bag)
        return onerileri_bul(bag, havuz, aranan)


def onerileri_bul(bag, havuz, aranan):
    oneriler = []
    for etiket, deger in havuz["sozluk"].items():
        if anahtar(etiket) == kok(etiket) and (" " + sade(deger)).find(" " + aranan) >= 0:
            tur = havuz["turler"][kok(etiket)]
            oneriler.append({"etiket": etiket, "gercek": deger, "tur_adi": TUR_ADI.get(tur, tur)})
    oneriler.sort(key=lambda o: o["tur_adi"] != TUR_ADI["KISI"])
    oneriler = oneriler[:5]
    for oneri in oneriler:  # two people may have the same name: the document tells who is who
        oneri["belgeler"] = diger_belgeleri_bul(bag, oneri["etiket"])
    return oneriler


# --- send a message ---

def belge_metni(bag, no):
    satir = bag.execute("SELECT metin FROM belgeler WHERE no = ?", (no,)).fetchone()
    return satir["metin"] if satir else ""


def belge_parcasi(bag, no):
    """The AI sees Belge_3, never the file name."""
    satir = bag.execute("SELECT metin, uzanti FROM belgeler WHERE no = ?", (no,)).fetchone()
    if satir:
        metin = tabloyu_kisalt(satir["metin"])[0] if satir["uzanti"] in TABLOLAR else satir["metin"]
        metin = f"Belge_{no}:\n<belge>\n{metin}\n</belge>"
    else:
        metin = f"Belge_{no}: kullanıcı bu belgeyi sildi."
    return {"no": no, "metin": metin, "acilanlar": veritabani.acik_degerleri_oku(bag, no)}


def sohbet_belgeleri(bag, sohbet_id):
    """Numbers of all documents used in this chat until now. A deleted document may be among them."""
    return [s["belge_no"] for s in bag.execute("""SELECT DISTINCT belge_no FROM mesaj_belgeleri JOIN mesajlar ON id = mesaj_id
                                                  WHERE sohbet_id = ?""", (sohbet_id,))]


def gorselleri_ekle(parcalar):
    """Add the page pictures of the masked PDFs. If there are too many pages, the newest documents get them."""
    kalan = EN_COK_SAYFA
    for parca in reversed(parcalar):
        sayfalar = belge_gorselleri(parca["no"], kalan) if parca["no"] else None
        if sayfalar is None:
            continue
        adet = len(sayfalar["gorseller"])
        kalan -= adet
        parca["pdf_metni"] = sayfalar["metin"]
        parca["gorseller"] = [(f"Belge_{parca['no']}, sayfa {i}", png) for i, png in enumerate(sayfalar["gorseller"], start=1)]
        if adet < sayfalar["sayfa_sayisi"]:
            parca["metin"] += f"\n(Belge_{parca['no']} {sayfalar['sayfa_sayisi']} sayfadır, yalnız ilk {adet} sayfasının görüntüsü var. " \
                              "Kalan sayfalar yalnız metindir.)"


def gidecek_mesajlar(bag, sohbet_id):
    """All earlier messages with their documents. A document is written only once.

    "parcalar" are the same texts one by one, for the last check: an open value is allowed only where the user opened it.
    """
    mesajlar, yazilan, butun_acilanlar = [], set(), []
    for m in bag.execute("SELECT * FROM mesajlar WHERE sohbet_id = ? ORDER BY id", (sohbet_id,)).fetchall():
        if m["durum"] == "hata" or not m["metin"].strip():
            continue
        yeniler = [no for no in belge_nolari(bag, m["id"]) if no not in yazilan]
        yazilan.update(yeniler)
        parcalar = [belge_parcasi(bag, no) for no in yeniler]
        for parca in parcalar:
            butun_acilanlar += parca["acilanlar"]
        # the AI has read the open values in the documents, so its answers may repeat them
        parcalar.append({"no": None, "metin": m["metin"], "acilanlar": list(butun_acilanlar) if m["kim"] == "yapay_zeka" else []})
        mesajlar.append({"kim": m["kim"], "parcalar": parcalar})
    gorselleri_ekle([p for m in mesajlar for p in m["parcalar"]])
    for m in mesajlar:
        m["metin"] = "\n\n".join(p["metin"] for p in m["parcalar"])
        m["gorseller"] = [g for p in m["parcalar"] for g in p.get("gorseller", [])]
    return mesajlar


def acik_veri_varsa_dur(mesajlar, havuz):
    """Nothing is sent if a known private value is still readable in the text or in the PDF the pictures are made of."""
    for parca in [p for m in mesajlar for p in m["parcalar"]]:
        etiket = son_kapi(parca["metin"], havuz, parca["acilanlar"]) or son_kapi(parca.get("pdf_metni", ""), havuz, parca["acilanlar"])
        if etiket and parca["no"]:
            raise KullaniciHatasi(f"Gönderilmedi: Belge_{parca['no']} içinde {etiket} açık duruyor. "
                                  "Belgeyi silip yeniden yükleyin ve bu veriyi gizleyin.")
        if etiket:
            raise KullaniciHatasi(f"Gönderilmedi: metinde {etiket} açık duruyor. Mesajı düzeltin veya yeni sohbet açın.")


def istegi_denetle(metin, saglayici, model, modeller):
    if not metin:
        raise KullaniciHatasi("Mesaj boş.")
    if not modeller:
        raise KullaniciHatasi("Sansür modelleri hazır değil, mesaj gönderilmedi.")
    bilgi = yapay_zeka.saglayici_bilgisi(saglayici)
    if not bilgi["eklendi"]:
        raise KullaniciHatasi("Önce Ayarlar'dan bu yapay zekâyı ekleyin.")
    if model not in [m["id"] for m in bilgi["modeller"]]:
        raise KullaniciHatasi("Bir model seçin.")


def mesaj_gonder(sohbet_id, metin, numaralar, saglayici, model, modeller, olay):
    """Save the masked message and start the answer in the background. olay(name, data) tells the screen."""
    metin = str(metin or "").strip()
    numaralar = list(dict.fromkeys(int(no) for no in numaralar or []))
    istegi_denetle(metin, saglayici, model, modeller)
    with baglan() as bag:
        havuz = veritabani.havuz_oku(bag)
    taranan = belge_tara(hazir_etiketleri_koru(metin, havuz), modeller)  # slow, so the database is not kept busy
    dur = threading.Event()
    with KILIT:
        if sohbet_id is not None and any(b["sohbet_id"] == sohbet_id for b in SURENLER.values()):
            raise KullaniciHatasi("Önce süren cevabın bitmesini bekleyin.")
        with baglan() as bag:  # if the last check fails, nothing of this is saved
            havuz = veritabani.havuz_oku(bag)
            gizli = mesaji_sansurle(metin, taranan, havuz, [belge_metni(bag, no) for no in numaralar],
                                    [belge_metni(bag, no) for no in sohbet_belgeleri(bag, sohbet_id)])
            if sohbet_id is None:
                baslik = textwrap.shorten(gizli, 48, placeholder="…").strip("…") or "Yeni sohbet"
                sohbet_id = bag.execute("INSERT INTO sohbetler (baslik, tarih) VALUES (?, ?)", (baslik, simdi())).lastrowid
            sohbet_satiri(bag, sohbet_id)
            mesaj_id = mesaj_ekle(bag, sohbet_id, "kullanici", gizli, "", "tamam")
            for no in numaralar:
                if bag.execute("SELECT no FROM belgeler WHERE no = ?", (no,)).fetchone() is None:
                    raise KullaniciHatasi(f"Belge_{no} bulunamadı.")
                bag.execute("INSERT INTO mesaj_belgeleri (mesaj_id, belge_no) VALUES (?, ?)", (mesaj_id, no))
            veritabani.etiketleri_kaydet(bag, havuz["yeni"])
            mesajlar = gidecek_mesajlar(bag, sohbet_id)
            acik_veri_varsa_dur(mesajlar, havuz)
            cevap_id = mesaj_ekle(bag, sohbet_id, "yapay_zeka", "", model, "yarim")
            mesaj = mesaj_getir(bag, mesaj_id, havuz)
        is_ = threading.Thread(target=cevabi_al, args=(sohbet_id, cevap_id, saglayici, model, mesajlar, havuz, dur, olay), daemon=True)
        SURENLER[cevap_id] = {"dur": dur, "sohbet_id": sohbet_id, "is": is_}
    is_.start()
    return {"sohbet_id": sohbet_id, "mesaj": mesaj, "cevap_id": cevap_id}


# --- the answer ---

def yarim_etiketi_kes(metin):
    """The answer comes in pieces: "[İSİ" is not shown until the label is complete."""
    bas = metin.rfind("[")
    if bas >= 0 and "]" not in metin[bas:] and len(metin) - bas <= EN_UZUN_ETIKET:
        return metin[:bas]
    return metin


def cevabi_al(sohbet_id, cevap_id, saglayici, model, mesajlar, havuz, dur, olay):
    """Runs in its own thread."""
    time.sleep(0.2)  # the screen must first get the return value of mesaj_gonder
    cevap = {"metin": "", "son_olay": 0.0}

    def parca_geldi(yeni):
        cevap["metin"] += yeni
        if time.monotonic() - cevap["son_olay"] >= OLAY_ARASI:
            cevap["son_olay"] = time.monotonic()
            olay("cevap_parca", {"sohbet_id": sohbet_id, "cevap_id": cevap_id,
                                 "parcalar": cevap_parcalari(yarim_etiketi_kes(cevap["metin"]), havuz)})

    hata, tokenlar = None, None
    try:
        tokenlar = yapay_zeka.sor(saglayici, model, mesajlar, dur, parca_geldi)
        if not dur.is_set() and not cevap["metin"].strip():
            hata = "Yapay zekâ boş cevap verdi. Yeniden deneyin."
    except KullaniciHatasi as h:
        hata, tokenlar = str(h), getattr(h, "kullanim", None)
    except Exception:
        hata = "Yapay zekâdan cevap alınamadı. Yeniden deneyin."
    durum = "yarim" if dur.is_set() else "hata" if hata else "tamam"
    try:
        mesaj = cevabi_kaydet(cevap_id, cevap["metin"], durum, tokenlar)
    except Exception:
        mesaj, hata = None, "Cevap kaydedilemedi."
    finally:
        SURENLER.pop(cevap_id, None)
    if hata and durum != "yarim":
        olay("cevap_hata", {"sohbet_id": sohbet_id, "cevap_id": cevap_id, "hata": hata})
    elif mesaj:
        olay("cevap_bitti", {"sohbet_id": sohbet_id, "mesaj": mesaj})


def cevabi_kaydet(cevap_id, metin, durum, tokenlar=None):
    """Return the saved message, or None if the chat was deleted in the meantime: then only the tokens are saved."""
    with baglan() as bag:
        silindi = bag.execute("SELECT id FROM mesajlar WHERE id = ? AND durum = 'silindi'", (cevap_id,)).fetchone()
        if silindi:
            metin, durum = "", "silindi"
        tokenlar = tokenlar or {"girdi": None, "cikti": None}  # None: the service did not tell
        bag.execute("UPDATE mesajlar SET metin = ?, durum = ?, tarih = ?, girdi_token = ?, cikti_token = ? WHERE id = ?",
                    (metin, durum, simdi(), tokenlar["girdi"], tokenlar["cikti"], cevap_id))
        return None if silindi else mesaj_getir(bag, cevap_id, veritabani.havuz_oku(bag))


def mesaj_durdur(cevap_id):
    bilgi = SURENLER.get(cevap_id)
    if bilgi:
        bilgi["dur"].set()


def hepsini_durdur():
    """The window is closing: no AI program may stay open."""
    surenler = list(SURENLER.values())
    for bilgi in surenler:
        bilgi["dur"].set()
    for bilgi in surenler:
        bilgi["is"].join(timeout=3)


# --- CSV ---

def hucre(yazi):
    """Excel would run a cell that starts with = + - @ as a formula. A quote mark makes it plain text."""
    yazi = str(yazi)
    return "'" + yazi if yazi.lstrip()[:1] in ("=", "+", "-", "@") else yazi


def duz_yazi(metin):
    """The AI may write **bold** words and "- " lists. Excel shows such signs as they are, so make plain text."""
    return re.sub(r"^(\s*)- ", r"\1• ", metin.replace("**", ""), flags=re.MULTILINE)


def sohbet_satirlari(sohbet_id, gercek_adlar):
    """One row for every message. sohbet_id None: all chats. The labels stay unless the user wants the real names."""
    with baglan() as bag:
        havuz = veritabani.havuz_oku(bag)
        mesajlar = bag.execute("""SELECT mesajlar.*, baslik FROM mesajlar JOIN sohbetler ON sohbetler.id = sohbet_id
                                  WHERE (? IS NULL OR sohbet_id = ?) AND metin <> '' ORDER BY sohbet_id, mesajlar.id""",
                               (sohbet_id, sohbet_id)).fetchall()
        satirlar = []
        for m in mesajlar:
            metin, baslik = m["metin"], m["baslik"]
            if gercek_adlar:
                dogru_ekler = ekli_etiketler(metin) if m["kim"] == "kullanici" else ()  # the user's own endings are correct
                metin = geri_koy(metin, havuz["sozluk"], dogru_ekler)
                baslik = gercek_baslik(baslik, havuz)
            if m["kim"] == "yapay_zeka":
                metin = duz_yazi(metin)
            belgeler = ", ".join(f"Belge_{no}" for no in belge_nolari(bag, m["id"]))
            satirlar.append({"tarih": m["tarih"], "sohbet": baslik, "kim": KIM_ADI[m["kim"]], "model": m["model"],
                             "belgeler": belgeler, "metin": metin})
    return satirlar


def csv_yaz(satirlar, yol):
    with open(yol, "w", encoding="utf-8-sig", newline="") as f:
        yazici = csv.DictWriter(f, CSV_SUTUNLARI, delimiter=";")
        yazici.writeheader()
        for satir in satirlar:
            yazici.writerow({sutun: hucre(deger) for sutun, deger in satir.items()})
