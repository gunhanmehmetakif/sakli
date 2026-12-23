"""Measure one local model on the marked test documents.

urun = the real program (rules + chosen models). Others compare single models.
Usage: python olcum.py <folder in testler/> <urun|kural|hf> [model folder] [--ayrinti] [--duzeltmesiz]
"""
import csv
import os
import re
import sys
import time
from pathlib import Path

os.environ["HF_HUB_OFFLINE"] = "1"  # never go online: documents stay on this computer
os.environ["TRANSFORMERS_VERBOSITY"] = "error"

from kurallar import kuralla_bul
from maskeleme import belge_tara as urun_tara
from yapay_model import buyuk_harfi_duzelt, modelleri_yukle, parcala

KLASOR = Path(__file__).parent
ISARET = re.compile(r"\[\[([A-Z]+):(.+?)\]\]", re.DOTALL)
MODEL_ISI = ("KISI", "KURUM", "MAHKEME", "YER", "ADRES")  # the types a model is expected to find

# Not private by themselves (any date, any amount), so they are not hidden
YOKSAY = {"O", "DATE", "TIME", "MONEY", "MISC", "PERCENT", "AMOUNT", "CURRENCY"}


def isaretleri_oku(isaretli):
    """Return clean text and the expected (type, start, end) list."""
    temiz, beklenen, son = "", [], 0
    for e in ISARET.finditer(isaretli):
        temiz += isaretli[son:e.start()]
        beklenen.append((e.group(1), len(temiz), len(temiz) + len(e.group(2))))
        temiz += e.group(2)
        son = e.end()
    return temiz + isaretli[son:], beklenen


def kelimeye_tamamla(parca, konumlar):
    """If any letter of a word is marked, take the whole word. Neighbour words become one span."""
    araliklar = []
    for e in re.finditer(r"\w+", parca):
        if any(i in konumlar for i in range(e.start(), e.end())):
            if araliklar and not parca[araliklar[-1][1]:e.start()].strip():
                araliklar[-1] = (araliklar[-1][0], e.end())
            else:
                araliklar.append((e.start(), e.end()))
    return araliklar


def hf_yukle(yol):
    """Token classification models. Same decoding for every model: highest scoring label."""
    import torch
    from transformers import AutoModelForTokenClassification, AutoTokenizer
    ceviri = AutoTokenizer.from_pretrained(yol)
    model = AutoModelForTokenClassification.from_pretrained(yol).eval()
    etiketler = {int(i): re.sub(r"^[BIESLU]-", "", ad) for i, ad in model.config.id2label.items()}

    def bul(parca):
        g = ceviri(parca, return_offsets_mapping=True, return_tensors="pt")
        yerler = g.pop("offset_mapping")[0].tolist()
        with torch.no_grad():
            secilen = model(**g).logits[0].argmax(-1).tolist()
        konumlar = {i for (x, y), no in zip(yerler, secilen)
                    if etiketler[no].upper() not in YOKSAY for i in range(x, y)}
        return kelimeye_tamamla(parca, konumlar)
    return bul


def model_yukle(cesit, yol):
    """Return a function: text piece -> list of (start, end). "a+b" runs both models."""
    if "+" in yol:
        modeller = [model_yukle(cesit, y) for y in yol.split("+")]
        return lambda parca: [aralik for m in modeller for aralik in m(parca)]
    return hf_yukle(yol)


def belge_tara(metin, model, duzelt=True):
    araliklar = [(x, y) for x, y, _ in kuralla_bul(metin)]
    if model:
        for bas, parca in parcala(buyuk_harfi_duzelt(metin) if duzelt else metin):
            araliklar += [(bas + x, bas + y) for x, y in model(parca)]
    return araliklar


def olc(kume, cesit, yol, ayrinti, duzelt=True):
    if cesit == "urun":
        model = modelleri_yukle()
    else:
        model = None if cesit == "kural" else model_yukle(cesit, yol)
    sayac, fazla, harf = {}, 0, 0
    basla = time.time()
    dosyalar = sorted((KLASOR / "testler" / kume).glob("*.txt"))
    for dosya in dosyalar:
        metin, beklenen = isaretleri_oku(dosya.read_text(encoding="utf-8"))
        harf += len(metin)
        if cesit == "urun":
            araliklar = [(x, y) for x, y, _ in urun_tara(metin, model)]
        else:
            araliklar = belge_tara(metin, model, duzelt)
        gizli = {i for x, y in araliklar for i in range(x, y)}
        for tur, bas, son in beklenen:
            if tur == "SAGLIK":  # health data stays open on purpose
                continue
            # in a file number only the digits are private: "2025/310 Esas" -> "Esas" may stay open
            onemli = [i for i in range(bas, son) if (metin[i].isdigit() if tur == "DOSYANO" else metin[i].isalnum())]
            acik = [i for i in onemli if i not in gizli]
            s = sayac.setdefault(tur, {"tam": 0, "kismen": 0, "kacti": 0})
            sonuc = "tam" if not acik else "kismen" if len(acik) < len(onemli) else "kacti"
            s[sonuc] += 1
            if ayrinti and sonuc != "tam":
                print(f"{sonuc:6} {dosya.name} {tur}: {metin[bas:son]!r}")
        for x, y in sorted(set(araliklar)):
            if not any(x < son and y > bas for _, bas, son in beklenen):
                fazla += 1
                if ayrinti:
                    print(f"FAZLA  {dosya.name}: {metin[x:y]!r}")
    return {"sayac": sayac, "fazla": fazla, "sure": time.time() - basla,
            "belge": len(dosyalar), "harf": harf}


def yazdir(ad, kume, s):
    print(f"\n{ad} / {kume}: {s['belge']} belge, {s['harf']} harf, {s['sure']:.1f} sn, yanlış yakalama {s['fazla']}")
    for tur, d in sorted(s["sayac"].items()):
        print(f"  {tur:8} tam {d['tam']:3}  kısmen {d['kismen']:3}  kaçtı {d['kacti']:3}")
    for baslik, turler in (("MODEL İŞİ", MODEL_ISI), ("HEPSİ", tuple(s["sayac"]))):
        tam = sum(d["tam"] for t, d in s["sayac"].items() if t in turler)
        toplam = sum(sum(d.values()) for t, d in s["sayac"].items() if t in turler)
        print(f"  {baslik}: {tam}/{toplam} = %{100 * tam / max(toplam, 1):.1f}")


def kaydet(ad, kume, s):
    """Append one row per type. Only counts are written, never the private values."""
    yol = KLASOR / "testler" / "sonuclar.csv"
    yeni = not yol.exists()
    with open(yol, "a", newline="", encoding="utf-8-sig" if yeni else "utf-8") as f:
        w = csv.writer(f, delimiter=";")
        if yeni:
            w.writerow(["zaman", "model", "kume", "tur", "tam", "kismen", "kacti", "yanlis_yakalama", "sure_sn"])
        for tur, d in sorted(s["sayac"].items()):
            w.writerow([time.strftime("%Y-%m-%d %H:%M"), ad, kume, tur, d["tam"], d["kismen"], d["kacti"],
                        s["fazla"], round(s["sure"], 1)])


if __name__ == "__main__":
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    kume, cesit = args[0], args[1]
    yol = args[2] if len(args) > 2 else None
    ad = "+".join(Path(y).name for y in yol.split("+")) if yol else cesit
    if "--duzeltmesiz" in sys.argv:
        ad += " (duzeltmesiz)"
    sonuc = olc(kume, cesit, yol, "--ayrinti" in sys.argv, "--duzeltmesiz" not in sys.argv)
    yazdir(ad, kume, sonuc)
    kaydet(ad, kume, sonuc)
