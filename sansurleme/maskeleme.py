"""Replace private data with labels, and put it back into the answer of the AI."""
import re
from bisect import bisect_left, bisect_right

from .kurallar import TARIH, bolunen_sayilari_bul, kucult, kuralla_bul, rakamlar
from .turkce_ek import ek_duzelt
from .yapay_model import modelle_bul

ETIKET_ADI = {"KISI": "İSİM", "DOGUM": "DOĞUM_TARİHİ", "DOSYANO": "DOSYA_NO", "DIGER": "DİĞER"}
# [İSİM_1], [İSİM_1_SOYAD], also when the brackets were lost: isim_1. Then maybe an ending: 'in
TUR_ADI = {"KISI": "İsim", "KURUM": "Kurum", "YER": "Yer", "ADRES": "Adres", "TC": "TC kimlik no", "IBAN": "IBAN",
           "DOGUM": "Doğum tarihi", "TELEFON": "Telefon", "EPOSTA": "E-posta", "PLAKA": "Plaka", "NUMARA": "Numara",
           "DOSYANO": "Dosya no", "DIGER": "Diğer"}
BICIM = r"(?:_(?:AD|SOYAD|YAZIM_\d+)\b)?"
ETIKET = re.compile(rf"(\[[\w ]+\]|\b\w+?_\d+{BICIM})(?:(['’])([^\W\d_]+))?", re.IGNORECASE)
EKLER = ["ının", "inin", "ın", "in", "un", "ün", "nın", "nin", "nun", "nün", "yı", "yi", "yu", "yü",
         "ya", "ye", "da", "de", "ta", "te", "dan", "den", "tan", "ten", "la", "le", "yla", "yle"]
SAYI_TURLERI = ("TC", "IBAN", "TELEFON", "NUMARA")
AYIRAC = r"[\s.()/-]*"
SON = r"(?=(?:" + "|".join(sorted({ek.replace("ı", "i") for ek in EKLER})) + r")?(?!\w))"
MESAJ_SONU = SON.replace("(?:", "(?:a|e|i|u|ü|", 1)


ALAN = r"[\w-]+(?:\.[\w-]+)*"  # ornek.com
EPOSTA = r"[\w.+-]+@[\w-]+(?:\.[\w-]+)+"
BOLUNEN_EPOSTA = re.compile(rf"[\w.+-]+(?:\n@{ALAN}|@\n{ALAN}|@{ALAN}\.?\n\.?{ALAN})(?![\w@-])")
UNVANLAR = ("av", "avukat", "dr", "doktor", "prof", "doç", "op", "uzm", "müh", "mimar", "sayin", "sn", "bay", "bayan")
TAM_TARIH = re.compile(rf"(?<![\d./-])(?:{TARIH})(?!\d)")
DOGUM_SOZU = re.compile(r"do[ğg](?:um|\.)|\bd\. ?t\.", re.IGNORECASE)
# Names of dates that are not private
BASKA_TARIH = re.compile(r"\btarihi\b|kay[ıi]t|düzenle|fesih|feshi|sözleşme|mezun|giriş|çıkış|başla|bitiş|imza|fatura|vade|ödeme|teslim|toplantı|karar|duruşma", re.IGNORECASE)
DEPARTMAN_ADLARI = ("insan", "insan kaynaklari")  # the models take the department for a company
HITAPLAR = ("bey", "hanim", "beyefendi", "hanimefendi")  # these come after the name


def cakismalari_coz(bulunan):
    """Two finds may overlap. Take both areas together so that no letter stays open; the longer one gives the type."""
    sonuc = []
    for bas, son, tur in sorted(bulunan, key=lambda b: b[:2]):  # same place: the first one (the rule) stays
        if sonuc and bas < sonuc[-1][1]:
            eski_bas, eski_son, eski_tur = sonuc[-1]
            if son - bas > eski_son - eski_bas:
                eski_tur = tur
            sonuc[-1] = (eski_bas, max(son, eski_son), eski_tur)
        else:
            sonuc.append((bas, son, tur))
    return sonuc


def belge_tara(metin, modeller, ilerleme=None):
    """Rules + models. Without models only the rules work."""
    return bulgulari_duzenle(metin, kuralla_bul(metin) + modelle_bul(modeller, metin, ilerleme))


def bulgulari_duzenle(metin, bulunan):
    """Raw finds of the rules and models -> clean list: no overlaps, whole dates, the same value everywhere."""
    bulunan = [(bas, son, tur) for bas, son, tur in bulunan if tur != "KURUM" or sade(metin[bas:son]) not in DEPARTMAN_ADLARI]
    bulunan = tarihleri_tamamla(metin, cakismalari_coz(bulunan))
    bulunan = satirlara_bol(metin, cakismalari_coz(bulunan + tekrarlari_bul(metin, bulunan)))
    kuralin = {metin[bas:son]: tur for bas, son, tur in kuralla_bul(metin)}  # the same value has the same type everywhere
    return [(bas, son, kuralin.get(metin[bas:son], tur)) for bas, son, tur in kesin_turleri_koru(metin, bulunan)]


def dokunanlar(bulunan, bas, son):
    """The finds that touch this area. The list must be sorted and without overlaps."""
    ilk = bisect_right(bulunan, bas, key=lambda b: b[1])
    return bulunan[ilk:bisect_left(bulunan, son, key=lambda b: b[0])]


def dogum_tarihi_mi(metin, bas, son):
    """Is the word "doğum" next to this date, or in the column name above it?"""
    satir_basi = metin.rfind("\n", 0, bas) + 1
    if DOGUM_SOZU.search(metin, max(satir_basi, bas - 40), bas) or re.match(r" do[ğg]umlu", metin[son:son + 8], re.IGNORECASE):
        return True
    sutun = metin.count("\t", satir_basi, bas)
    for satir in reversed(metin[max(0, satir_basi - 5000):satir_basi].split("\n")[:-1]):  # a table in a PDF has tabs
        hucreler = satir.split("\t")
        if len(hucreler) < 2:
            break
        if sutun < len(hucreler) and DOGUM_SOZU.search(hucreler[sutun]):
            return True
    return False


def tarihleri_tamamla(metin, bulunan):
    """A model may find only "12" of 12.09.2023. A date is hidden completely, or not at all if its line names another date."""
    cikan, eklenen = set(), []
    for e in TAM_TARIH.finditer(metin):
        bas, son = e.span()
        parcalar = dokunanlar(bulunan, bas, son)
        if not parcalar or parcalar[0][0] <= bas and parcalar[0][1] >= son:
            continue
        hepsi = all(any(x <= bas + k.start() and bas + k.end() <= y for x, y, _ in parcalar) for k in re.finditer(r"\w+", e.group()))
        cikan.update(parcalar)
        kalanlar = [(parcalar[0][0], bas, parcalar[0][2]), (son, parcalar[-1][1], parcalar[-1][2])]  # "Elif 12" -> "Elif"
        eklenen += [k for k in kalanlar if re.search(r"\w", metin[k[0]:max(k[:2])])]
        satir = metin[metin.rfind("\n", 0, bas) + 1:son + len(metin[son:].split("\n")[0])]
        if hepsi or dogum_tarihi_mi(metin, bas, son) or not BASKA_TARIH.search(satir):
            eklenen.append((bas, son, parcalar[0][2] if hepsi else "DOGUM"))
    return cakismalari_coz([b for b in bulunan if b not in cikan] + eklenen)


def yalniz_baslik_mi(fazla):
    """"T.C. Kimlik No:" is only a heading, not private data."""
    fazla = re.sub(r"\bt\. ?c\b", "tc", sade(fazla))
    return all(kelime in ("tc", "kimlik", "no", "iban") for kelime in re.findall(r"\w+", fazla))


def kesin_turleri_koru(metin, bulunan):
    """A model may find "TC 10000000146" as an account number. The rule has checked the digits, so its type wins.

    If the rest is only a heading, the place of the rule is used: then the number has one label everywhere.
    """
    kesinler = cakismalari_coz([b for b in kuralla_bul(metin) if b[2] in ("TC", "IBAN")])
    sonuc = []
    for bas, son, tur in bulunan:
        for kesin_bas, kesin_son, kesin_tur in dokunanlar(kesinler, bas, son):
            if bas <= kesin_bas and kesin_son <= son:
                tur = kesin_tur
                if yalniz_baslik_mi(metin[bas:kesin_bas] + " " + metin[kesin_son:son]):
                    bas, son = kesin_bas, kesin_son
                break
        sonuc.append((bas, son, tur))
    return sonuc


def satirlara_bol(metin, bulunan):
    """An address on two lines becomes two finds. Then every line gets its own text back."""
    parcalar = [(bas + e.start(), bas + e.end(), tur) for bas, son, tur in bulunan
                for e in re.finditer(r"[^\s](?:[^\n\t]*[^\s])?", metin[bas:son])]
    for bas, son, tur in bolunen_epostalari_bul(metin) + bolunen_sayilari_bul(metin) + bolunen_isimleri_bul(metin, parcalar):
        parcalar = bolunen_degeri_birlestir(metin, parcalar, bas, son, tur)
    return parcalar


def bolunen_epostalari_bul(metin):
    """A PDF may break an e-mail at the end of the line: "ali@ornek" + ".com" is one value. Two whole e-mails stay two."""
    bulunan = []
    for e in BOLUNEN_EPOSTA.finditer(metin):
        ilk, ikinci = e.group().split("\n")
        if re.fullmatch(EPOSTA, ilk + ikinci) and not (re.fullmatch(EPOSTA, ilk) and ikinci[0] != "."):
            bulunan.append((*e.span(), "EPOSTA"))
    return bulunan


def bolunen_isimleri_bul(metin, bulunan):
    """"... müdürü Ali" + "Kaya ile ..." is one person. Names that stand under each other in a list stay separate."""
    return [(bas, son2, "KISI") for (bas, son, tur), (bas2, son2, tur2) in zip(bulunan, bulunan[1:])
            if tur == tur2 == "KISI" and metin[son:bas2] == "\n" and metin[max(bas - 1, 0):bas] == " "
            and metin[bas:son].isalpha() and metin[bas2:son2].isalpha()]


def bolunen_degeri_birlestir(metin, bulunan, bas, son, tur):
    """Join the pieces only if every word was already found: we join, we do not search again."""
    parcalar = dokunanlar(bulunan, bas, son)
    kelimeler = [(bas + k.start(), bas + k.end()) for k in re.finditer(r"\w+", metin[bas:son])]
    if len(parcalar) < 2 or not all(any(x <= k and k_son <= y for x, y, _ in parcalar) for k, k_son in kelimeler):
        return bulunan
    butun = (min(bas, parcalar[0][0]), max(son, parcalar[-1][1]), tur)
    return sorted([b for b in bulunan if b not in parcalar] + [butun])


def yerlerini_bul(metin, degerler):
    """degerler: [(value, type)]. Find all places of all values in one walk: a table may have thousands of them."""
    dizin, bulunan = {}, []  # first word -> {(place of the word in the value, length): {value: [types]}}
    for deger, tur in degerler:
        ilk = re.search(r"\w+", deger)
        if ilk:
            boylar = dizin.setdefault(ilk.group(), {})
            boylar.setdefault((ilk.start(), len(deger)), {}).setdefault(deger, []).append(tur)
    for kelime in re.finditer(r"\w+", metin):
        for (once, boy), ayni_boydakiler in dizin.get(kelime.group(), {}).items():
            bas = kelime.start() - once
            son = bas + boy
            turler = ayni_boydakiler.get(metin[bas:son]) if bas >= 0 else None
            if turler and not re.match(r"\w", metin[son:son + 1]) and (once == 0 or not re.match(r"\w", metin[max(bas - 1, 0):bas])):
                bulunan += [(bas, son, tur) for tur in turler]
    return bulunan


def tekrarlari_bul(metin, bulunan):
    """A value found once is hidden everywhere. Capital letters must match: "Deniz" is a name, "deniz" is the sea."""
    return yerlerini_bul(metin, sorted({(metin[bas:son], tur) for bas, son, tur in bulunan if son - bas >= 3}))


def kodlari_ekle(metin, bulunan, kodlar):
    """Numbers next to a barcode in a PDF: the same number is hidden in the other places too."""
    return kesin_turleri_koru(metin, satirlara_bol(metin, cakismalari_coz(bulunan + kodlar + tekrarlari_bul(metin, kodlar))))


def elle_ekle(metin, bulunan, kelime, tur="KISI"):
    """The user saw something that was missed: hide it everywhere in the document."""
    kelime = kelime.strip()
    if not kelime:
        return bulunan
    yeni = [(e.start(), e.end(), tur) for e in re.finditer(r"(?<!\w)" + re.escape(kucult(kelime)) + r"(?!\w)", kucult(metin))]
    return cakismalari_coz(bulunan + yeni)


def sade(deger):
    """The same value in one form: "DENIZ  Yalçın" and "Deniz Yalçın" must be equal."""
    return " ".join(kucult(deger).replace("ı", "i").split())


def unvansiz(isim):
    """Av. Umut Yalçın -> Umut Yalçın, Burak Bey -> Burak."""
    kelimeler = isim.split()
    while len(kelimeler) > 1 and sade(kelimeler[0]).strip(".") in UNVANLAR:
        kelimeler.pop(0)
    while len(kelimeler) > 1 and sade(kelimeler[-1]) in HITAPLAR:
        kelimeler.pop()
    return " ".join(kelimeler)


def kimlik(tur, deger):
    """Two writings with the same result are the same value: "0555 000 00 01" and "+90 555 0000001"."""
    hane = rakamlar(deger)
    if (tur == "TC" and len(hane) == 11) or (tur == "IBAN" and len(hane) == 24):
        return hane
    telefon = re.fullmatch(r"(?:0090|90|0)?([2-5]\d{9})", hane)
    if tur == "TELEFON" and telefon:
        return telefon.group(1)
    if tur == "EPOSTA":
        return sade(deger).replace(" ", "")  # it may be broken at the end of a line
    return sade(unvansiz(deger)) if tur == "KISI" else sade(deger)


def duz(metin):
    """Small letters, dotless i = i. The length does not change, so positions stay correct."""
    return kucult(metin).replace("\u0131", "i")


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
    son = r"(?!\d)" if tur in SAYI_TURLERI and len(hane) < 10 else ""
    bas = r"(?<!\w)"
    return bas + r"\s+".join(re.escape(kelime) for kelime in sade(deger).split()) + son


def gecebilir_mi(tur, deger, duz_metin, rakam_metni):
    """A quick test before the slow pattern: a table may bring thousands of labels."""
    hane = rakamlar(deger)
    if tur in SAYI_TURLERI and len(hane) >= 10:
        return hane[-10:] in rakam_metni
    if tur in ("KISI", "EPOSTA"):
        deger = kimlik(tur, deger)
    return all(kelime in duz_metin for kelime in sade(deger).split())


def arama_dizini(metin):
    """Index words and digit runs once; keep original positions for regex boundary checks."""
    kelimeler = {}
    for e in re.finditer(r"\w+", metin):
        kelimeler.setdefault(e.group(), []).append(e.start())
    rakam_yerleri = [e.start() for e in re.finditer(r"\d", metin)]
    rakam_metni = "".join(metin[yer] for yer in rakam_yerleri)
    sayilar = {}
    for i in range(len(rakam_metni) - 9):
        sayilar.setdefault(rakam_metni[i:i + 10], []).append(i)
    return kelimeler, sorted(kelimeler), sayilar, rakam_yerleri


def dizinde_bul(metin, tur, deger, dizin, son_eki=True):
    """Run the original pattern only at indexed candidate positions."""
    kelimeler, sirali_kelimeler, sayilar, rakam_yerleri = dizin
    hane = rakamlar(deger)
    if tur in SAYI_TURLERI and len(hane) >= 10:
        adaylar = sayilar.get(hane[-10:], [])
        if not adaylar:
            return []
        desen = re.compile(acik_deseni(tur, deger))
        bulunan = {}
        for i in adaylar:
            # A phone may start with +90 or 0 before the last ten digits.
            bas_i = i - (len(hane[-10:] if tur == "TELEFON" else hane) - 10) - 3
            bas = rakam_yerleri[bas_i] + 1 if bas_i >= 0 else 0
            son = rakam_yerleri[i + 10] + 1 if i + 10 < len(rakam_yerleri) else len(metin)
            for e in desen.finditer(metin, bas, son):
                bulunan[e.span()] = e
        return [bulunan[yer] for yer in sorted(bulunan)]
    if tur in ("KISI", "EPOSTA"):
        deger = kimlik(tur, deger)
    ilk = re.search(r"\w+", sade(deger))
    if not ilk or ilk.start() != 0:
        adaylar = None
    else:
        adaylar = list(kelimeler.get(ilk.group(), []))
        if len(re.findall(r"\w+", sade(deger))) == 1:
            sira = bisect_left(sirali_kelimeler, ilk.group())
            while sira < len(sirali_kelimeler) and sirali_kelimeler[sira].startswith(ilk.group()):
                kelime = sirali_kelimeler[sira]
                if kelime != ilk.group():
                    adaylar += kelimeler[kelime]
                sira += 1
            adaylar = sorted(adaylar)
        if not adaylar:
            return []
    desen = re.compile(acik_deseni(tur, deger) + (SON if son_eki and tur not in SAYI_TURLERI else ""))
    if adaylar is None:
        return list(desen.finditer(metin))
    return [e for yer in adaylar if (e := desen.match(metin, yer))]


def bilinenleri_bul(metin, havuz):
    """Values that are already in the label table. Return [(start, end, type, label)]."""
    bulunan, duz_metin = [], duz(metin)
    dizin = arama_dizini(duz_metin)
    for etiket, deger in havuz["sozluk"].items():
        tur = havuz["turler"][kok(etiket)]
        tek_kelime = " " not in kimlik(tur, deger)
        if len(kimlik(tur, deger)) < 3:
            continue
        for e in dizinde_bul(duz_metin, tur, deger, dizin):
            if tur in ("KISI", "KURUM", "YER") and tek_kelime and not metin[e.start()].isupper():
                continue  # "Deniz" is a name, "deniz" is the sea
            bulunan.append((e.start(), e.end(), tur, etiket))
    return bulunan


def son_kapi(metin, havuz, acilanlar=()):
    """The last check before the text leaves the computer. Return the label of an open value, or None.

    acilanlar: [(type, value)] that the user left open on purpose in this document.
    """
    duz_metin = duz(metin)
    dizin = arama_dizini(duz_metin)
    izinli = [e.span() for tur, deger in acilanlar for e in re.finditer(acik_deseni(tur, deger), duz_metin)]
    for etiket, deger in havuz["sozluk"].items():
        tur = havuz["turler"][kok(etiket)]
        tam_ad = tur == "KISI" and " " in kimlik(tur, deger)
        if not (tam_ad or tur in SAYI_TURLERI or tur == "EPOSTA"):
            continue
        for e in dizinde_bul(duz_metin, tur, deger, dizin, False):
            if not any(bas <= e.start() and e.end() <= son for bas, son in izinli):
                return etiket
    return None


def isim_kelimeleri(isimler):
    """{word: [names with this word]}, so a long list of names is not searched again for every name."""
    kelimeler = {}
    for ad in isimler:
        for kelime in set(ad.split()):
            kelimeler.setdefault(kelime, []).append(ad)
    return kelimeler


def eki_ayir(isim, isimler, kelimeler):
    """Yalçının -> Yalçın, if Yalçın is also a name in this document. The ending stays in the text."""
    if any(" " in ad for ad in kelimeler.get(sade(isim), ())):  # Emine Kaya: "Emine" is a name itself
        return isim
    for ek in EKLER:
        kok = isim[:-len(ek)]
        if len(kok) >= 3 and sade(isim).endswith(sade(ek)) and (sade(kok) in kelimeler or sade(kok) in isimler):
            return kok
    return isim


def kisa_hali_mi(kisa, tam):
    """Is "m. yilmaz" or "mehmet" a short form of "mehmet akif yilmaz"? The words must be in the same order."""
    kalan = tam.split()
    if len(kisa.split()) >= len(kalan):
        return False
    for kelime in kisa.split():
        while kalan and not (kalan[0] == kelime or (kelime.endswith(".") and kalan[0].startswith(kelime[:-1]))):
            kalan.pop(0)
        if not kalan:
            return False
        kalan.pop(0)
    return True


def uzun_halleri(isim, isimler, kelimeler):
    """The longer names this name fits. "M. Yılmaz" is searched only among the names with "yılmaz"."""
    listeler = [kelimeler.get(kelime, []) for kelime in isim.split() if not kelime.endswith(".")]
    return [ad for ad in min(listeler, key=len, default=isimler) if kisa_hali_mi(isim, ad)]


def tam_adlari_bul(isimler):
    """{umut: umut yalçın}, only if exactly one person fits. Otherwise we do not guess."""
    kelimeler, tam_adlar = isim_kelimeleri(isimler), {}
    uzunlar = {isim: uzun_halleri(isim, isimler, kelimeler) for isim in isimler}
    for isim in isimler:
        sahipler = [ad for ad in uzunlar[isim] if not uzunlar[ad]]
        tam_adlar[isim] = sahipler[0] if len(sahipler) == 1 else isim
    return tam_adlar


def bicim_adi(deger, ana, tur, yazimlar):
    """The label also tells HOW the value was written, so that exactly the same writing comes back."""
    if deger == ana:
        return ""
    kelimeler = ana.split()
    if tur == "KISI" and len(kelimeler) > 1:
        if deger == " ".join(kelimeler[:-1]):
            return "_AD"
        if deger == kelimeler[-1]:
            return "_SOYAD"
    if deger not in yazimlar:
        yazimlar.append(deger)
    return f"_YAZIM_{yazimlar.index(deger) + 2}"


def bos_havuz():
    """The label pool. All documents of the desktop app share one pool, so the same value has the same number."""
    return {"numaralar": {},  # (type, plain value) -> İSİM_1
            "sozluk": {},     # [İSİM_1_SOYAD] -> Yılmaz
            "sayac": {},      # type -> last number
            "yazimlar": {},   # isim_1 -> other writings of this value
            "turler": {},     # isim_1 -> type
            "yeni": []}       # labels made after the pool was read: (label, type, plain value, real value)


def kok(etiket):
    """[İSİM_1_SOYAD] -> isim_1: the part that says WHO."""
    return re.sub(r"_(ad|soyad|yazim_\d+)$", "", anahtar(etiket))


def havuza_ekle(havuz, etiket, tur, kim, deger):
    """Put a saved label into the pool. The meaning of a label never changes."""
    havuz["sozluk"][etiket] = deger
    havuz["turler"][kok(etiket)] = tur
    if anahtar(etiket) == kok(etiket):
        ad = etiket.strip("[]")
        kim = kimlik(tur, kim if tur == "KISI" else deger)
        havuz["numaralar"].setdefault((tur, kim), ad)  # two people with the same name: the first one stays
        havuz["sayac"][tur] = max(havuz["sayac"].get(tur, 0), int(ad.split("_")[-1]))
    elif "_yazim_" in anahtar(etiket):
        havuz["yazimlar"].setdefault(kok(etiket), []).append(deger)


def bilinenleri_ekle(metin, bulunan, havuz):
    """Hide values that earlier documents have hidden. A name alone ("Elif") is skipped: it may be another person."""
    yeni = [(bas, son, tur) for bas, son, tur, _ in bilinenleri_bul(metin, havuz)
            if tur in SAYI_TURLERI or tur == "EPOSTA" or (tur == "KISI" and " " in metin[bas:son])]
    aranan = []
    for etiket, deger in havuz["sozluk"].items():
        tur = havuz["turler"][kok(etiket)]
        if tur not in SAYI_TURLERI and tur not in ("KISI", "EPOSTA") and len(deger) >= 3:
            aranan.append((deger, tur))
    yeni += yerlerini_bul(metin, aranan)
    return kesin_turleri_koru(metin, satirlara_bol(metin, cakismalari_coz(yeni + bulunan + diger_yazimlari_bul(metin, yeni + bulunan))))


def diger_yazimlari_bul(metin, bulunan):
    """Find other writings of values already found in this document."""
    aranan = {(tur, metin[bas:son]) for bas, son, tur in bulunan
              if tur in SAYI_TURLERI or tur == "EPOSTA" or tur == "KISI" and " " in kimlik(tur, metin[bas:son])}
    acik = list(metin)
    for bas, son, _ in bulunan:
        acik[bas:son] = " " * (son - bas)
    duz_acik = duz("".join(acik))
    dizin = arama_dizini(duz_acik)
    sonuc = []
    for tur, deger in aranan:
        for e in dizinde_bul(duz_acik, tur, deger, dizin):
            sonuc.append((e.start(), e.end(), tur))
    return sonuc


def kimleri_bul(metin, bulunan):
    """Return a list of (start, type, value, who). "Elif", "Elif Hanım" and "ELİF DEMİR" may be the same person as "Elif Demir"."""
    isimler = {sade(metin[bas:son]) for bas, son, tur in bulunan if tur == "KISI"}
    kelimeler = isim_kelimeleri(isimler)
    isimler = {sade(eki_ayir(isim, isimler, kelimeler)) for isim in isimler}
    kelimeler = isim_kelimeleri(isimler)
    tam_adlar = tam_adlari_bul({kimlik("KISI", isim) for isim in isimler})
    veriler = []
    for bas, son, tur in bulunan:
        deger = metin[bas:son]
        if tur == "KISI":
            deger = eki_ayir(deger, isimler, kelimeler)
        kim = kimlik(tur, deger)
        if tur == "KISI":
            kim = tam_adlar.get(kim, kim)
        veriler.append((bas, tur, deger, kim))
    return veriler


def ana_yazimlari_sec(veriler):
    """The main writing: the full name, if possible without a title and not in capitals."""
    def kusurlar(deger):
        return "\n" in deger, deger != unvansiz(deger), deger.isupper()
    ana_yazim = {}
    for _, tur, deger, kim in veriler:
        eski = ana_yazim.get((tur, kim))
        if kimlik(tur, deger) == kim and (eski is None or kusurlar(deger) < kusurlar(eski)):
            ana_yazim[(tur, kim)] = deger
    return ana_yazim


def etiketle(metin, bulunan, havuz=None):
    """Give every value a label. Return (list of (start, end, label), dictionary label -> real value).

    The number says WHO (İSİM_1), the ending says how it was written (İSİM_1_SOYAD).
    With a pool, a known value gets its old number and new labels are added to the pool.
    """
    havuz = bos_havuz() if havuz is None else havuz
    veriler = kimleri_bul(metin, bulunan)
    ana_yazim = ana_yazimlari_sec(veriler)
    degisimler, sozluk = [], {}
    for bas, tur, deger, kim in veriler:
        if (tur, kim) not in havuz["numaralar"]:
            no = havuz["sayac"].get(tur, 0) + 1
            yeni_etiketi_yaz(havuz, f"[{ETIKET_ADI.get(tur, tur)}_{no}]", tur, kim, ana_yazim.get((tur, kim), deger))
        numara = havuz["numaralar"][(tur, kim)]
        ana = havuz["sozluk"][f"[{numara}]"]
        yazimlar = list(havuz["yazimlar"].get(anahtar(numara), []))
        etiket = f"[{numara}{bicim_adi(deger, ana, tur, yazimlar)}]"
        if etiket not in havuz["sozluk"]:
            yeni_etiketi_yaz(havuz, etiket, tur, kimlik(tur, ana), deger)
        sozluk[f"[{numara}]"] = ana
        sozluk[etiket] = deger
        degisimler.append((bas, bas + len(deger), etiket))
    return degisimler, sozluk


def yeni_etiketi_yaz(havuz, etiket, tur, kim, deger):
    havuza_ekle(havuz, etiket, tur, kim, deger)
    havuz["yeni"].append((etiket, tur, kim, deger))


def degistir(metin, degisimler):
    """Write the new values into the text. The list is sorted; the text between two changes stays."""
    parcalar, yer = [], 0
    for bas, son, yeni in degisimler:
        parcalar += [metin[yer:bas], yeni]
        yer = son
    return "".join(parcalar) + metin[yer:]


def maskele(metin, bulunan, havuz=None):
    """Return (masked text, dictionary)."""
    degisimler, sozluk = etiketle(metin, bulunan, havuz)
    return degistir(metin, degisimler), sozluk


def anahtar(etiket):
    """[İSİM_1], isim_1 and [ISIM 1] are the same label."""
    return sade(etiket.strip("[]")).replace(" ", "_")


def ekli_etiketler(gizli_metin):
    """The labels with an ending in the original document. These endings are correct and never change."""
    return sorted({e.group() for e in ETIKET.finditer(gizli_metin) if e.group(3)})


def degerini_bul(etiket, degerler):
    """Return the real value, or None. The AI may ask for a surname that was not in the document: take it from the full name."""
    ad = anahtar(etiket)
    if ad in degerler:
        return degerler[ad]
    e = re.fullmatch(r"(\w+?_\d+)_(ad|soyad|yazim_\d+)", ad)
    if not e or e.group(1) not in degerler:
        return None
    tam = degerler[e.group(1)]
    if e.group(2) == "ad":
        return " ".join(unvansiz(tam).split()[:-1]) or tam
    return tam.split()[-1] if e.group(2) == "soyad" else tam


def etiketleri_bul(metin, sozluk, dogru_ekler=()):
    """Find the labels that are still in the text. Return a list of (start, end, real value)."""
    degerler = {anahtar(etiket): deger for etiket, deger in sozluk.items()}
    degisimler = []
    for e in ETIKET.finditer(metin):
        etiket, kesme, ek = e.groups()
        deger = degerini_bul(etiket, degerler)
        if deger is None:
            continue
        if ek and e.group() not in dogru_ekler and anahtar(etiket).startswith("isim_"):
            deger += kesme + ek_duzelt(deger, ek)  # the AI wrote this ending
            degisimler.append((e.start(), e.end(), deger))
        else:
            degisimler.append((e.start(), e.end(1), deger))
    return degisimler


def geri_koy(cevap, sozluk, dogru_ekler=()):
    """Put the real values back. This happens only on this computer. Deleted labels are not a problem."""
    return degistir(cevap, etiketleri_bul(cevap, sozluk, dogru_ekler))


def etiket_degerleri(havuz):
    return {anahtar(etiket): deger for etiket, deger in havuz["sozluk"].items()}


def parcalara_cevir(metin, havuz, degerler=None):
    """Split a masked text for the screen: plain pieces and label pieces with their real values."""
    degerler = etiket_degerleri(havuz) if degerler is None else degerler
    parcalar, yer = [], 0
    for e in re.finditer(r"\[[\w ]+\]", metin):
        deger = degerini_bul(e.group(), degerler)
        if deger is None:
            continue
        if e.start() > yer:
            parcalar.append({"metin": metin[yer:e.start()]})
        tur = havuz["turler"][kok(e.group())]
        parcalar.append({"id": kok(e.group()), "tur": tur, "tur_adi": TUR_ADI.get(tur, tur), "etiket": e.group(), "gercek": deger, "gizli": True})
        yer = e.end()
    if yer < len(metin):
        parcalar.append({"metin": metin[yer:]})
    return parcalar


def turleri_say(metin, bulunan):
    """Count different values per type: the same person written in three ways counts once."""
    turler = {ad: tur for tur, ad in ETIKET_ADI.items()}
    kumeler = {}
    for _, _, etiket in etiketle(metin, bulunan)[0]:
        ad, no = re.match(r"\[(\w+?)_(\d+)", etiket).groups()
        kumeler.setdefault(turler.get(ad, ad), set()).add(no)
    return {tur: len(kume) for tur, kume in kumeler.items()}
