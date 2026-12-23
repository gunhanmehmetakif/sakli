"""Find names, companies, places and addresses with two local models. Nothing is sent to the internet."""
import os
import re
from pathlib import Path

os.environ["HF_HUB_OFFLINE"] = "1"  # the libraries may not go online
os.environ["TRANSFORMERS_VERBOSITY"] = "error"

KLASOR = Path(__file__).parent
MODEL_YOLLARI = [KLASOR / "modeller" / "ytu-modernbert", KLASOR / "modeller" / "btniq-kvkk"]

# Label of the model -> our type. Labels that are not here are ignored.
TURLER = {
    # ytu-modernbert
    "KISI_AD_SOYAD": "KISI", "TUZEL_KISI": "KURUM", "ADRES": "ADRES",
    "DOGUM_TARIHI": "DOGUM", "TCKN": "TC", "TELEFON": "TELEFON", "EMAIL": "EPOSTA", "IBAN_TR": "IBAN", "PLAKA": "PLAKA",
    "VKN": "NUMARA", "HESAP_NO": "NUMARA", "KART_NO": "NUMARA", "PASAPORT_NO": "NUMARA",
    "KIMLIK_BELGE_NO": "NUMARA", "SURUCU_BELGESI_NO": "NUMARA",
    # btniq-kvkk
    "PERSON": "KISI", "ORG": "KURUM", "LOC": "YER", "ADDRESS": "ADRES", "IBAN": "IBAN", "PHONE": "TELEFON",
    "PLATE": "PLAKA", "PASSPORT": "NUMARA", "SGK": "NUMARA",
}
SAYILAR = ("TC", "IBAN", "TELEFON", "NUMARA")
EN_AZ_RAKAM = 6  # a model sometimes takes a year for an account number
EN_UZUN = 1200  # letters read at once. The models find more when they see the whole context.
EN_COK_PARCA = 512  # word pieces a model can read at once


def buyuk_harfi_duzelt(metin):
    """HASAN ÇELİK -> Hasan Çelik. The models read normal writing better."""
    kucuk = {"I": "ı", "İ": "i"}
    return re.sub(r"[A-ZÇĞİÖŞÜ]{2,}",
                  lambda e: e.group()[0] + "".join(kucuk.get(h, h.lower()) for h in e.group()[1:]), metin)


def parcala(metin):
    """Yield (start, piece). A piece ends at a line end, or at a space if the line is very long."""
    bas = 0
    while bas < len(metin):
        son = bas + EN_UZUN
        if son < len(metin):
            son = metin.rfind("\n", bas, son) + 1 or metin.rfind(" ", bas, son) + 1 or son
        yield bas, metin[bas:son]
        bas = son


def modelleri_yukle():
    """Return the list of loaded models. A missing model is skipped."""
    from transformers import AutoModelForTokenClassification, AutoTokenizer
    from transformers.utils import logging
    logging.disable_progress_bar()
    modeller = []
    for yol in MODEL_YOLLARI:
        if (yol / "model.safetensors").exists():
            ceviri = AutoTokenizer.from_pretrained(str(yol))
            model = AutoModelForTokenClassification.from_pretrained(str(yol)).eval()
            modeller.append((ceviri, model))
    return modeller


def harf_turleri(ceviri, model, parca):
    """Ask the model; return {letter position: type}."""
    import torch
    girdi = ceviri(parca, return_offsets_mapping=True, return_tensors="pt")
    if girdi["input_ids"].shape[1] > EN_COK_PARCA:  # too long for the model: read it in two halves
        orta = parca.rfind(" ", 1, len(parca) // 2) + 1 or len(parca) // 2
        turler = harf_turleri(ceviri, model, parca[:orta])
        for yer, tur in harf_turleri(ceviri, model, parca[orta:]).items():
            turler[orta + yer] = tur
        return turler
    yerler = girdi.pop("offset_mapping")[0].tolist()
    with torch.no_grad():
        puanlar = model(**girdi).logits[0]
    turler = {}
    for (bas, son), no in zip(yerler, puanlar.argmax(-1).tolist()):
        etiket = model.config.id2label[no].split("-", 1)[-1]  # B-PER -> PER
        if etiket in TURLER:
            for i in range(bas, son):
                turler[i] = TURLER[etiket]
    return turler


def kelimeleri_birlestir(parca, turler):
    """Marked letters -> whole words -> neighbour words of the same type become one piece."""
    bulunan = []
    for e in re.finditer(r"\w+", parca):
        isaretli = [turler[i] for i in range(e.start(), e.end()) if i in turler]
        ek = parca[:e.start()].endswith(("'", "’")) and len(e.group()) <= 4  # Elif'in -> skip "in"
        if not isaretli or ek:
            continue
        tur = isaretli[0]
        if bulunan and bulunan[-1][2] == tur:
            ara = parca[bulunan[-1][1]:e.start()]
            if not ara.strip() or (tur == "ADRES" and len(ara) <= 3) or (tur == "KURUM" and ara.strip() == ".") \
                    or (tur == "KISI" and ara.strip() == "." and len(parca[:bulunan[-1][1]].split()[-1]) == 1):
                # these belong together: "No:5, Ankara", "Ltd. Şti.", "M. Yılmaz"
                bulunan[-1] = (bulunan[-1][0], e.end(), tur)
                continue
        bulunan.append((e.start(), e.end(), tur))
    return bulunan


def modelle_bul(modeller, metin, ilerleme=None):
    """Return a list of (start, end, type). ilerleme(done, all) is called after every piece of the text."""
    bulunan = []
    # The models take "T.C." for a name or a company. Spaces of the same length keep the positions correct.
    metin = re.sub(r"\bT\. ?C\.", lambda e: " " * len(e.group()), metin)
    parcalar = list(parcala(buyuk_harfi_duzelt(metin)))
    for no, (konum, parca) in enumerate(parcalar, start=1):
        for ceviri, model in modeller:
            for bas, son, tur in kelimeleri_birlestir(parca, harf_turleri(ceviri, model, parca)):
                if tur in SAYILAR and sum(harf.isdigit() for harf in parca[bas:son]) < EN_AZ_RAKAM:
                    continue
                bulunan.append((konum + bas, konum + son, tur))
        if ilerleme:
            ilerleme(no, len(parcalar))
    return bulunan
