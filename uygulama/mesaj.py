"""Avukatın mesajını, notlarını ve Claude'un cevabını dosyanın etiket havuzuyla çevirir.

Gizleme sırası: model taraması (tara) -> dosyanın havuzu -> son_kapi.
Benzer değer kuralı (docs/KOPRU-SOHBET.md):
  1. Tek kişinin adı, soyadı ya da başka yazılışı: sorulmadan ona bağlanır.
  2. İki kişiye uyuyorsa ya da yalnız benziyorsa: avukata sorulur.
  3. Benzeri yoksa: yeni etiket.
Hata metnine ve istisnaya özel veri yazılmaz.
"""
import os
import re

from sansurleme.maskeleme import (EKLER, ETIKET, ETIKET_ADI, HITAPLAR, MESAJ_SONU, SAYI_TURLERI, TAM_TARIH,
                                  UNVANLAR, anahtar, arama_dizini, bicim_adi, cakismalari_coz, degerini_bul,
                                  degistir, dizinde_bul, duz, etiket_degerleri, kimlik, kisa_hali_mi, kok, sade,
                                  unvansiz, yeni_etiketi_yaz)
from sansurleme.turkce_ek import ek_duzelt

from . import belgeler

EN_KISA_SAYI = 7  # digits: shorter numbers are alike by chance
BUYUK_KELIME = re.compile(r"[A-ZÇĞİÖŞÜ]\w+")
UZUN_SAYI = re.compile(r"(?<![\w+])(?:TR ?|\+)?\d(?:[ .()/-]?\d){6,}(?!\d)")
ETIKET_YERI = re.compile(r"\[[\w ]+\]")
TURKCE_HARFLER = str.maketrans("çğıöşü", "cgiosu")


class AcikKaldi(Exception):
    """The last check found an open value. The value is never put in the message."""


# ---- havuzdaki kişiler ve benzerlik ----

def kisiler(havuz):
    """{"İSİM_1": {tur, ana, degerler}}: one entry for every label number."""
    sonuc, numaralar = {}, {}
    for etiket, deger in havuz["sozluk"].items():
        if anahtar(etiket) == kok(etiket):
            numara = etiket.strip("[]")
            numaralar[kok(etiket)] = numara
            sonuc[numara] = {"tur": havuz["turler"][kok(etiket)], "ana": deger, "degerler": []}
    for etiket, deger in havuz["sozluk"].items():
        if kok(etiket) in numaralar:
            sonuc[numaralar[kok(etiket)]]["degerler"].append(deger)
    return sonuc


def harf_farki(bir, iki):
    """How many letters must be added, removed or changed."""
    onceki = list(range(len(iki) + 1))
    for i, harf in enumerate(bir, start=1):
        satir = [i]
        for j, diger in enumerate(iki, start=1):
            satir.append(min(onceki[j] + 1, satir[j - 1] + 1, onceki[j - 1] + (harf != diger)))
        onceki = satir
    return onceki[-1]


def yakin_kelime(yazilan, bilinen):
    yazilan, bilinen = yazilan.translate(TURKCE_HARFLER), bilinen.translate(TURKCE_HARFLER)
    if yazilan == bilinen:
        return True
    sinir = 2 if len(yazilan) >= 7 else 1
    if len(yazilan) < 3 or len(bilinen) < 3 or abs(len(yazilan) - len(bilinen)) > sinir:
        return False
    return harf_farki(yazilan, bilinen) <= sinir


def benzer_ad(yazilan, tam):
    """Every written word is near a word of the name, in the same order."""
    kalan = tam.split()
    for kelime in yazilan.split():
        while kalan and not yakin_kelime(kelime, kalan[0]):
            kalan.pop(0)
        if not kalan:
            return False
        kalan.pop(0)
    return True


def benzer_sayi(bir, iki):
    """At most two different digits; two digits that changed places are two differences."""
    if len(bir) != len(iki) or len(bir) < EN_KISA_SAYI or not (bir + iki).isdigit():
        return False
    return sum(a != b for a, b in zip(bir, iki)) <= 2


def uyan_adlar(kisi_listesi, deger):
    """(the people this name belongs to, the people it only looks like)."""
    aranan = kimlik("KISI", deger)
    adlar = {numara: kisi for numara, kisi in kisi_listesi.items() if kisi["tur"] == "KISI"}
    ayni = [numara for numara, kisi in adlar.items() if kimlik("KISI", kisi["ana"]) == aranan]
    if len(ayni) == 1:
        return ayni, []
    uyan, benzeyen = [], []
    for numara, kisi in adlar.items():
        bilinen = [kimlik("KISI", yazim) for yazim in kisi["degerler"]]
        if any(aranan == ad or kisa_hali_mi(aranan, ad) for ad in bilinen):
            uyan.append(numara)
        elif benzer_ad(aranan, kimlik("KISI", kisi["ana"])):
            benzeyen.append(numara)
    return uyan, [] if uyan else benzeyen


def uyan_sayilar(kisi_listesi, deger):
    uyan, benzeyen = [], []
    for numara, kisi in kisi_listesi.items():
        if kisi["tur"] not in SAYI_TURLERI:
            continue
        aranan = kimlik(kisi["tur"], deger)
        bilinen = [kimlik(kisi["tur"], yazim) for yazim in kisi["degerler"]]
        if aranan in bilinen:
            uyan.append(numara)
        elif any(benzer_sayi(aranan, sayi) for sayi in bilinen):
            benzeyen.append(numara)
    return uyan, [] if uyan else benzeyen


def uyanlar(kisi_listesi, tur, deger):
    if tur == "KISI":
        return uyan_adlar(kisi_listesi, deger)
    if tur in SAYI_TURLERI:
        return uyan_sayilar(kisi_listesi, deger)
    uyan = [numara for numara, kisi in kisi_listesi.items()
            if kisi["tur"] == tur and kimlik(tur, deger) in [kimlik(tur, yazim) for yazim in kisi["degerler"]]]
    return uyan, []


# ---- metinde havuzdaki değerleri arama ----

def ad_kelimeleri(havuz):
    """Every word of every known name: the given name and the surname alone are private too."""
    kelimeler = set()
    for etiket, deger in havuz["sozluk"].items():
        if havuz["turler"][kok(etiket)] == "KISI":
            kelimeler.update(k for k in sade(unvansiz(deger)).split() if len(k) >= 3 and not k.endswith("."))
    return kelimeler - set(UNVANLAR) - set(HITAPLAR)


def hitap_gelir(duz_metin, yer):
    return re.match(r"\s+(?:bey|hanim)", duz_metin[yer:]) is not None


def havuz_yerleri(metin, havuz):
    """[(start, end, type)]: every place where a value of the pool stands in the text."""
    duz_metin = duz(metin)
    dizin = arama_dizini(duz_metin)
    havuz_parcasi = belgeler.gecebilenler(metin, havuz)
    aranan = [(havuz["turler"][kok(etiket)], deger) for etiket, deger in havuz_parcasi["sozluk"].items()]
    aranan += [("KISI", kelime) for kelime in ad_kelimeleri(havuz) if kelime in duz_metin]
    son_eki = re.compile(MESAJ_SONU)
    bulunan = []
    for tur, deger in aranan:
        if len(kimlik(tur, deger)) < 3:
            continue
        tek_kelime = tur in ("KISI", "KURUM", "YER") and " " not in kimlik(tur, deger)
        # as the last check does: a full name is found with any ending
        eksiz = tur in SAYI_TURLERI or tur == "KISI" and not tek_kelime
        for e in dizinde_bul(duz_metin, tur, deger, dizin, False):
            if not eksiz and not son_eki.match(duz_metin, e.end()):
                continue
            # "Deniz" is a name, "deniz" is the sea
            if tek_kelime and not metin[e.start()].isupper() and not hitap_gelir(duz_metin, e.end()):
                continue
            bulunan.append((e.start(), e.end(), tur))
    return bulunan


def benzer_adlar(metin, havuz):
    """Names the models may miss: "Alif bey", "Alif Demirsoy"."""
    bilinen = ad_kelimeleri(havuz)
    duz_metin = duz(metin)
    kelimeler = list(BUYUK_KELIME.finditer(metin))

    def ada_benzer(e):
        kelime = sade(e.group())
        if kelime in UNVANLAR or kelime in HITAPLAR:
            return False
        return kelime in bilinen or any(yakin_kelime(kelime, ad) for ad in bilinen)

    bulunan = []
    for sira, e in enumerate(kelimeler):
        if not ada_benzer(e):
            continue
        sonraki = kelimeler[sira + 1] if sira + 1 < len(kelimeler) else None
        if hitap_gelir(duz_metin, e.end()):
            bulunan.append((e.start(), e.end(), "KISI"))
        elif sonraki and metin[e.end():sonraki.start()] == " " and ada_benzer(sonraki):
            if sade(e.group()) in bilinen or sade(sonraki.group()) in bilinen:
                bulunan.append((e.start(), sonraki.end(), "KISI"))
    return bulunan


def benzer_sayilar(metin, havuz):
    """A mistyped number does not pass the check of the rules, so it is looked for here."""
    kisi_listesi = kisiler(havuz)
    bulunan = []
    for e in UZUN_SAYI.finditer(metin):
        uyan, benzeyen = uyan_sayilar(kisi_listesi, e.group())
        if uyan or benzeyen:
            bulunan.append((e.start(), e.end(), kisi_listesi[(uyan + benzeyen)[0]]["tur"]))
    return bulunan


# ---- bulunanları düzenleme ----

def yan_yana_adlar(metin, bulunan):
    """"Akif" and "Demirsoy" found one by one are one person."""
    sonuc = []
    for bas, son, tur in bulunan:
        if sonuc and tur == sonuc[-1][2] == "KISI" and metin[sonuc[-1][1]:bas] == " ":
            sonuc[-1] = (sonuc[-1][0], son, tur)
        else:
            sonuc.append((bas, son, tur))
    return sonuc


def eksiz_son(kelime, bilinen):
    """"Akifin" -> "Akif", only if the rest is a known name. Returns the number of letters of the ending."""
    if sade(kelime) in bilinen:
        return 0
    for ek in EKLER + ["a", "e", "i", "ı", "u", "ü"]:
        if sade(kelime).endswith(sade(ek)) and sade(kelime[:-len(ek)]) in bilinen:
            return len(ek)
    return 0


def adi_kirp(metin, bas, son, bilinen):
    """The title, "bey" and the ending stay in the text. Returns (start, end) or None."""
    kelimeler = list(re.finditer(r"[^\s]+", metin[bas:son]))
    while kelimeler and sade(kelimeler[0].group()).strip(".") in UNVANLAR:
        kelimeler.pop(0)
    while kelimeler and sade(kelimeler[-1].group()) in HITAPLAR:
        kelimeler.pop()
    if not kelimeler:
        return None
    yeni_son = bas + kelimeler[-1].end() - eksiz_son(kelimeler[-1].group(), bilinen)
    return bas + kelimeler[0].start(), yeni_son


def duzenle(metin, bulunan, havuz):
    bilinen = ad_kelimeleri(havuz)
    sonuc = []
    for bas, son, tur in yan_yana_adlar(metin, cakismalari_coz(bulunan)):
        if tur == "KISI":
            yer = adi_kirp(metin, bas, son, bilinen)
            if yer is None:
                continue
            bas, son = yer
        sonuc.append((bas, son, tur))
    return sonuc


def acik_tarih_mi(metin, bas, son, tur):
    """Dates go open; only a birth date is hidden."""
    return tur != "DOGUM" and TAM_TARIH.fullmatch(metin[bas:son]) is not None


def taranani_tamamla(satirlar, havuz):
    """(plain text, finds) from the lines of the scan and from the pool."""
    metin, taranan = belgeler.coz(satirlar)
    taranan = [b for b in taranan if not acik_tarih_mi(metin, *b)]
    # the pool comes first: at the same place its type wins
    bulunan = havuz_yerleri(metin, havuz) + benzer_adlar(metin, havuz) + benzer_sayilar(metin, havuz) + taranan
    return metin, duzenle(metin, bulunan, havuz)


# ---- etiket verme ----

def yeni_numara(havuz, tur, deger):
    numara = f"{ETIKET_ADI.get(tur, tur)}_{havuz['sayac'].get(tur, 0) + 1}"
    yeni_etiketi_yaz(havuz, f"[{numara}]", tur, kimlik(tur, deger), deger)
    return numara


def etiket_ver(havuz, tur, deger):
    """The label of this writing. The person is found by the rule; no question is asked here."""
    kisi_listesi = kisiler(havuz)
    uyan, _ = uyanlar(kisi_listesi, tur, deger)
    numara = uyan[0] if len(uyan) == 1 else yeni_numara(havuz, tur, deger)
    tur = havuz["turler"][kok(numara)]
    ana = havuz["sozluk"][f"[{numara}]"]
    yazimlar = list(havuz["yazimlar"].get(anahtar(numara), []))
    etiket = f"[{numara}{bicim_adi(deger, ana, tur, yazimlar)}]"
    if etiket not in havuz["sozluk"]:
        yeni_etiketi_yaz(havuz, etiket, tur, kimlik(tur, ana), deger)
    return etiket


def bulunanlari_gizle(metin, bulunan, acik, havuz, etiketler=None):
    """The hidden text. New labels are added to the pool in memory. Raises AcikKaldi.

    etiketler: a dictionary that is filled with {value: label} for the screen.
    """
    aciklar = {belgeler.suslu_ac(deger) for deger in acik}
    degisimler = []
    # long names first, so that a short form in the same text finds its person
    for bas, son, tur in sorted(bulunan, key=lambda b: (-len(metin[b[0]:b[1]].split()), b[0])):
        if metin[bas:son] not in aciklar:
            etiket = etiket_ver(havuz, tur, metin[bas:son])
            degisimler.append((bas, son, etiket))
            if etiketler is not None:
                etiketler[belgeler.suslu_gizle(metin[bas:son])] = etiket.strip("[]")
    gizli = degistir(metin, sorted(degisimler))
    acilanlar = belgeler.acilanlari_bul(metin, bulunan, aciklar, havuz)
    if belgeler.acik_kalan(gizli, havuz, acilanlar) is not None:
        raise AcikKaldi("açık kaldı")
    return gizli


def havuzu_kaydet(dosya_id, kayitlar, havuz):
    if havuz["yeni"]:
        os.makedirs(belgeler.asillar(), exist_ok=True)
        belgeler.json_yaz(belgeler.havuz_yolu(dosya_id), kayitlar + havuz["yeni"])


def gizle_metin(dosya_id, isaretli_metin, acik):
    """Marked text (a string or a list of lines) -> hidden text that passed the last check."""
    satirlar = isaretli_metin.split("\n") if isinstance(isaretli_metin, str) else isaretli_metin
    with belgeler.KILIT:
        belgeler.denetle(dosya_id)
        havuz, kayitlar = belgeler.havuz_oku(dosya_id)
        metin, isaretler = belgeler.coz(satirlar)
        bulunan = duzenle(metin, havuz_yerleri(metin, havuz) + isaretler, havuz)
        gizli = bulunanlari_gizle(metin, bulunan, acik, havuz)
        havuzu_kaydet(dosya_id, kayitlar, havuz)  # first the pool: the meaning of a label must not be lost
    return gizli


def gizle_notlar(dosya_id, metinler, acik, tara):
    """Board notes and other plain texts -> hidden texts. No questions are asked."""
    taranan = [tara(metin) if metin.strip() else metin.split("\n") for metin in metinler]
    with belgeler.KILIT:
        belgeler.denetle(dosya_id)
        havuz, kayitlar = belgeler.havuz_oku(dosya_id)
        sonuc = []
        for satirlar in taranan:
            metin, bulunan = taranani_tamamla(satirlar, havuz)
            sonuc.append(bulunanlari_gizle(metin, bulunan, acik, havuz))
        havuzu_kaydet(dosya_id, kayitlar, havuz)
    return sonuc


def isaretle_tara(dosya_idler, satir, acik, tara):
    """A marked line that was typed or changed -> marked line with everything the scan and the pools find."""
    metin, isaretler = belgeler.coz(satir.split("\n"))
    bulunan = list(isaretler)
    if metin.strip():
        bulunan += [b for b in belgeler.coz(tara(metin))[1] if not acik_tarih_mi(metin, *b)]
    for dosya_id in dosya_idler:
        with belgeler.KILIT:
            havuz, _ = belgeler.havuz_oku(dosya_id)
        bulunan = duzenle(metin, havuz_yerleri(metin, havuz) + benzer_sayilar(metin, havuz) + bulunan, havuz)
    aciklar = {belgeler.suslu_ac(deger) for deger in acik}
    bulunan = [b for b in bulunan if metin[b[0]:b[1]] not in aciklar]
    return "\n".join(belgeler.isaretle(metin, bulunan))


# ---- avukatın mesajı ----

def dosyadaki_yazilis(kisi_listesi, numara, tur, yazilan):
    """What replaces the written value after the lawyer chose this person."""
    ana = kisi_listesi[numara]["ana"]
    if tur == "KISI" and " " not in yazilan:
        for kelime in ana.split():
            if yakin_kelime(sade(yazilan), sade(kelime)) and uyan_adlar(kisi_listesi, kelime)[0] == [numara]:
                return kelime
    return ana


def kararlari_uygula(metin, bulunan, kararlar, kisi_listesi):
    """(new text, new finds, places that are already decided)."""
    parcalar, yeni_bulunan, kararli, yer, kayma = [], [], set(), 0, 0
    for bas, son, tur in bulunan:
        yazilan = metin[bas:son]
        secim = kararlar.get(yazilan)
        yeni = yazilan
        if secim in kisi_listesi:
            tur = kisi_listesi[secim]["tur"]
            yeni = dosyadaki_yazilis(kisi_listesi, secim, tur, yazilan)
        parcalar += [metin[yer:bas], yeni]
        yeni_bulunan.append((bas + kayma, bas + kayma + len(yeni), tur))
        if secim:
            kararli.add(bas + kayma)
        kayma += len(yeni) - len(yazilan)
        yer = son
    return "".join(parcalar) + metin[yer:], yeni_bulunan, kararli


def sorular_bul(metin, bulunan, kararli, acik, kisi_listesi):
    aciklar = {belgeler.suslu_ac(deger) for deger in acik}
    sorular = {}
    for bas, son, tur in bulunan:
        yazilan = metin[bas:son]
        if bas in kararli or yazilan in aciklar:
            continue
        uyan, benzeyen = uyanlar(kisi_listesi, tur, yazilan)
        if len(uyan) == 1 or not (uyan or benzeyen):
            continue
        adaylar = [{"etiket": numara, "deger": kisi_listesi[numara]["ana"]} for numara in uyan or benzeyen]
        sorular[yazilan] = {"yazilan": yazilan, "tur": belgeler.TUR_ADLARI.get(tur, "Diğer"), "adaylar": adaylar}
    return list(sorular.values())


def mesaj_hazirla(dosya_id, metin, kararlar, acik, tara):
    """{tamam, metin, sorular} or {tamam: False, hata}. tara(text) gives the marked lines. Nothing is saved."""
    try:
        satirlar = tara(metin)
    except Exception as hata:  # never an unscanned text
        return {"tamam": False, "hata": getattr(hata, "kod", "tarama")}
    try:
        with belgeler.KILIT:
            belgeler.denetle(dosya_id)
            havuz, _ = belgeler.havuz_oku(dosya_id)
        duz_hali, bulunan = taranani_tamamla(satirlar, havuz)
        kisi_listesi = kisiler(havuz)
        duz_hali, bulunan, kararli = kararlari_uygula(duz_hali, bulunan, kararlar or {}, kisi_listesi)
        sorular = sorular_bul(duz_hali, bulunan, kararli, acik, kisi_listesi)
        isaretli = "\n".join(belgeler.isaretle(duz_hali, bulunan))
        etiketler = {}
        if not sorular:
            bulunanlari_gizle(duz_hali, bulunan, acik, havuz, etiketler)  # a trial: the pool in memory is thrown away
        return {"tamam": True, "metin": isaretli, "sorular": sorular, "etiketler": etiketler}
    except AcikKaldi:
        return {"tamam": False, "hata": "acik_kaldi"}
    except Exception:  # never let a traceback with private text reach the log
        return {"tamam": False, "hata": "tarama"}


# ---- Claude'dan gelen metin ----

def gercege_cevir(dosya_id, gizli_metin, ek_siniri=None):
    """(marked text with the real values, labels that are not in the pool).

    ek_siniri: (start, end): only the endings after labels that end in this range are corrected.
    """
    with belgeler.KILIT:
        havuz, _ = belgeler.havuz_oku(dosya_id)
    # a label that was merged into another person has an empty value: it counts as unknown
    degerler = {etiket: deger for etiket, deger in etiket_degerleri(havuz).items() if deger}
    metin = belgeler.suslu_gizle(gizli_metin)
    degisimler, bilinmeyen = [], []
    for e in ETIKET.finditer(metin):
        etiket, _, ek = e.groups()
        deger = degerini_bul(etiket, degerler)
        if deger is None:
            if re.fullmatch(r"\[\w+?_\d+\w*\]", etiket) and etiket.strip("[]") not in bilinmeyen:
                bilinmeyen.append(etiket.strip("[]"))
            continue
        ad = belgeler.TUR_ADLARI.get(havuz["turler"][kok(etiket)], "Diğer")
        deger = belgeler.suslu_gizle(deger.replace("\n", " "))
        degisimler.append((e.start(), e.end(1), "{" + ad + "|" + deger + "}"))
        yazan = ek_siniri is None or ek_siniri[0] < e.end(1) <= ek_siniri[1]  # the AI wrote this label
        if ek and yazan and anahtar(etiket).startswith("isim_"):
            degisimler.append((e.start(3), e.end(3), ek_duzelt(deger, ek)))  # the AI wrote this ending
    return degistir(metin, degisimler), bilinmeyen


def acik_deger_var(dosya_id, gizli_metin, acik):
    """Is any value of the pool open in this text? Also one that was hidden after the text was sent."""
    with belgeler.KILIT:
        havuz, _ = belgeler.havuz_oku(dosya_id)
    metin = ETIKET_YERI.sub(lambda e: " " * len(e.group()), gizli_metin)
    duz_metin = duz(metin)
    izinli = [e.span() for deger in acik
              for e in re.finditer(re.escape(duz(belgeler.suslu_ac(deger))), duz_metin)]
    return any(not any(x <= bas and son <= y for x, y in izinli) for bas, son, _ in havuz_yerleri(metin, havuz))
