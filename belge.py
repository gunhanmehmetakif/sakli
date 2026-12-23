"""Open a document (.txt, .docx, .pdf, .xlsx, .csv), hide its private data, and later put the data back into the edited file."""
import json
import re
from pathlib import Path

from excel_dosyasi import csv_oku, csv_yaz, excel_no, excel_oku, excel_yaz, uyarilari_bul
from maskeleme import belge_tara, cakismalari_coz, degistir, ekli_etiketler, etiketle, etiketleri_bul, geri_koy, kodlari_ekle
from pdf_dosyasi import kod_numaralari, pdf_kapat, pdf_no, pdf_oku, pdf_sansurle, pdf_yaz, sutunda_bolunenler
from word_dosyasi import metinden_word, resim_sayisi, word_baglarini_ac, word_bilgilerini_sil, word_no, word_oku, word_yaz
from tablo_tarama import tablo_tara

KLASOR = Path(__file__).parent
CIKTILAR = KLASOR / "ciktilar"
UZANTILAR = (".txt", ".docx", ".pdf", ".xlsx", ".csv")
TABLOLAR = (".xlsx", ".csv")
ESKI_BICIMLER = {".doc": "Bu eski biçimi Word'de açıp yeni biçimde kaydedin.", ".xls": "Bu eski biçimi Excel'de açıp yeni biçimde kaydedin."}
SOZLUKLER = KLASOR / "sozlukler"  # label -> real value. These files must never leave this computer.


def ozel_isaretleri_duzelt(metin):
    """PDF and Word use special spaces and dashes that do not match the rules. The length never changes."""
    metin = re.sub(r"[\u00a0\u2000-\u200a\u202f]", " ", metin)
    return re.sub(r"[\u2010-\u2015\u2212]", "-", metin)


def txt_oku(yol):
    ham = yol.read_bytes()
    try:
        metin = ham.decode("utf-8-sig")
    except UnicodeDecodeError:
        metin = ham.decode("cp1254", errors="replace")  # old Turkish Windows files
    return re.sub(r"[\u200b\u00ad\ufeff]", "", metin.replace("\r\n", "\n"))


def uzantiyi_denetle(uzanti):
    if uzanti in ESKI_BICIMLER:
        raise ValueError(ESKI_BICIMLER[uzanti])
    if uzanti not in UZANTILAR:
        raise ValueError("Yalnız .pdf, .docx, .xlsx, .csv ve .txt dosyaları açılabilir.")


def belge_ac(yol):
    """Return the opened document as a dictionary. Raise ValueError with a clear message if it cannot be read."""
    yol = Path(str(yol).strip().strip('"'))
    if not yol.is_file():
        raise ValueError("Dosya bulunamadı.")
    uzanti = yol.suffix.lower()
    uzantiyi_denetle(uzanti)
    belge, yerler, resimler, uyarilar = None, [], [], []
    try:
        if uzanti == ".txt":
            metin = txt_oku(yol)
        elif uzanti == ".docx":
            belge, metin, yerler = word_oku(yol)
            if resim_sayisi(belge):
                uyarilar = [f"Belgede {resim_sayisi(belge)} resim var. Word'de resimler gizlenmez, içlerindeki yazılara siz bakın."]
        elif uzanti == ".xlsx":
            belge, metin, yerler = excel_oku(yol)
            uyarilar = uyarilari_bul(belge["dosyalar"], {})
        elif uzanti == ".csv":
            belge, metin, yerler = csv_oku(yol)
        else:
            belge, metin, yerler, resimler = pdf_oku(yol)
    except Exception as hata:
        if uzanti in TABLOLAR and type(hata) is ValueError:
            raise  # excel_dosyasi.py writes a clear message
        raise ValueError("Dosya açılamadı. Bozuk veya şifreli olabilir.")
    if not metin.strip():
        raise ValueError("Belgede okunabilir yazı yok. Taranmış resim olabilir.")
    metin = ozel_isaretleri_duzelt(metin)
    return {"uzanti": uzanti, "belge": belge, "metin": metin, "yerler": yerler, "uyarilar": uyarilar,
            "resimler": resimler, "kodlar": kod_numaralari(metin, yerler, resimler)}  # these two only for PDF


def belgeyi_tara(acik, modeller, ilerleme=None):
    """Return (finds, warnings). ilerleme(done, all) tells how far the models are."""
    if acik["uzanti"] in TABLOLAR:
        return tablo_tara(acik["metin"], acik["yerler"], modeller, ilerleme)
    bulunan = kodlari_ekle(acik["metin"], belge_tara(acik["metin"], modeller, ilerleme), acik["kodlar"])
    if acik["uzanti"] == ".pdf":
        bulunan = cakismalari_coz(sutunda_bolunenler(acik["metin"], acik["yerler"]) + bulunan)
    return bulunan, []


def tek_satir_yap(degisimler):
    """An e-mail or a number that was broken at the end of a line is written in one piece."""
    return [(bas, son, yeni.replace("\n", "" if "@" in yeni else " ")) for bas, son, yeni in degisimler]


def belge_yaz(acik, degisimler, yol, belge_adi=""):
    """Save a copy of the document with the changes. The original file is never changed. Return a list of warnings."""
    if acik["uzanti"] == ".xlsx":
        return excel_yaz(acik["belge"], acik["yerler"], degisimler, yol, belge_adi)
    if acik["uzanti"] == ".csv":
        return csv_yaz(acik["belge"], acik["yerler"], degisimler, yol)
    if acik["uzanti"] == ".txt":
        yol.write_text(degistir(acik["metin"], degisimler), encoding="utf-8")
        return []
    degisimler = tek_satir_yap(degisimler)
    if acik["uzanti"] == ".docx":
        word_yaz(acik["belge"], acik["yerler"], degisimler, yol)
    else:
        pdf_yaz(acik["belge"], acik["yerler"], degisimler, yol)
    return []


def sansurlu_yaz(acik, degisimler, sozluk, no, yol, resimler=None):
    """Write the masked copy. Names outside the text (author, links) are also removed. Return a list of warnings.

    resimler: the pictures of a PDF with the choices of the user. Without it all pictures are hidden.
    """
    if acik["uzanti"] == ".pdf":
        pdf_sansurle(acik["belge"], acik["yerler"], degisimler, resimler or acik["resimler"], f"belge_{no}", yol)
        return []
    if acik["uzanti"] == ".docx":
        word_bilgilerini_sil(acik["belge"], sozluk, f"belge_{no}")
    return belge_yaz(acik, degisimler, yol, f"belge_{no}")


def belge_kapat(acik):
    """An open PDF file cannot be moved or deleted on Windows."""
    if acik["uzanti"] == ".pdf":
        pdf_kapat(acik["belge"])


def gizli_kaydet(acik, bulunan, no, klasor=CIKTILAR, sozluk_klasoru=SOZLUKLER):
    """Write the masked file and its dictionary. The original file name is not used: it may contain a name."""
    degisimler, sozluk = etiketle(acik["metin"], bulunan)
    klasor.mkdir(exist_ok=True)
    sozluk_klasoru.mkdir(exist_ok=True)
    gizli_metin = degistir(acik["metin"], degisimler)
    icerik = {"etiketler": sozluk, "ekler": ekli_etiketler(gizli_metin)}
    (sozluk_klasoru / f"belge_{no}.json").write_text(json.dumps(icerik, ensure_ascii=False, indent=1), encoding="utf-8")
    dosyalar = [klasor / f"belge_{no}_gizli{acik['uzanti']}"]
    sansurlu_yaz(acik, degisimler, sozluk, no, dosyalar[0])
    if acik["uzanti"] == ".pdf":  # a PDF is hard to edit, so there is also a Word copy
        dosyalar.append(klasor / f"belge_{no}_gizli.docx")
        metinden_word(gizli_metin, dosyalar[1], f"belge_{no}")
    return dosyalar


def belge_no_bul(yol):
    """The number is in the file name (belge_12_gizli.docx) and inside the file. Return all different numbers."""
    yol = Path(str(yol).strip().strip('"'))
    yazilar = [yol.name]
    try:
        if yol.suffix.lower() == ".docx":
            yazilar.append(word_no(yol))
        elif yol.suffix.lower() == ".pdf":
            yazilar.append(pdf_no(yol))
        elif yol.suffix.lower() == ".xlsx":
            yazilar.append(excel_no(yol))
    except Exception:
        pass  # a broken file gives its error message when it is opened
    return sorted({int(no) for yazi in yazilar for no in re.findall(r"belge_(\d+)", yazi or "")})


def geri_cevir(yol, no, klasor=CIKTILAR, sozluk_klasoru=SOZLUKLER):
    """Put the real values into the edited file. Return (new file, number of labels replaced)."""
    sozluk_yolu = sozluk_klasoru / f"belge_{no}.json"
    if not sozluk_yolu.exists():
        raise ValueError(f"{no} numaralı belgenin sözlüğü bu bilgisayarda yok.")
    icerik = json.loads(sozluk_yolu.read_text(encoding="utf-8"))
    sozluk, ekler = icerik["etiketler"], icerik["ekler"]
    acik = belge_ac(yol)
    degisimler = etiketleri_bul(acik["metin"], sozluk, ekler)
    if acik["uzanti"] == ".docx":
        word_baglarini_ac(acik["belge"], lambda metin: geri_koy(metin, sozluk))
    klasor.mkdir(exist_ok=True)
    yeni = klasor / f"belge_{no}_acik{acik['uzanti']}"
    belge_yaz(acik, degisimler, yeni)
    return yeni, len(degisimler)
