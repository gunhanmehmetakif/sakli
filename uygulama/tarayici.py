"""Belgeleri ayrı bir süreçte tarar: model kütüphaneleri yüklenirken pencere donmaz.

Ana süreç:  Tarayici  -> sıra tutar, sürece bir seferde tek iş verir.
Alt süreç:  calis()   -> modelleri bir kez yükler, gelen belgeyi tarar, sonucu borudan yollar.
"""
import multiprocessing
import os
import queue
import sys
import threading
import time

# Measured on this computer: about 0.3 ms a letter, so a million letters is about five minutes.
EN_COK_HARF = 1_000_000
EN_COK_SAYFA = 400
ILERLEME_ARALIGI = 0.2  # seconds: at most five messages a second
SIFRELI_OFIS = b"\xd0\xcf\x11\xe0"  # a password protected docx or xlsx is not a zip file


class Durduruldu(Exception):
    pass


# ---- alt süreç ----

def modelleri_hazirla():
    """Modellerin listesi; biri bile eksikse None."""
    os.environ["HF_HUB_OFFLINE"] = "1"  # the models never go to the internet
    os.environ["USE_HUB_KERNELS"] = "NO"  # nor look for faster code there
    from sansurleme import yapay_model
    for yol in yapay_model.MODEL_YOLLARI:
        if not (yol / "model.safetensors").exists():
            return None
    modeller = yapay_model.modelleri_yukle()
    if len(modeller) != len(yapay_model.MODEL_YOLLARI):
        return None
    return modeller


def on_denetim(yol):
    """Açmadan önce bakılanlar: {hata, sinir} ya da None."""
    uzanti = os.path.splitext(yol)[1].lower()
    if uzanti in (".docx", ".xlsx"):
        with open(yol, "rb") as f:
            if f.read(4) == SIFRELI_OFIS:
                return {"hata": "sifreli"}
    if uzanti != ".pdf":
        return None
    import pymupdf
    try:
        with pymupdf.open(yol) as belge:
            if belge.needs_pass:
                return {"hata": "sifreli"}
            if belge.page_count > EN_COK_SAYFA:
                return {"hata": "buyuk", "sinir": str(EN_COK_SAYFA) + " sayfa"}
    except Exception:
        return {"hata": "bozuk"}
    return None


def satir_sayfalari(metin, yerler):
    """PDF'te her satırın sayfa numarası; yazısız satır bir öncekinin sayfasındadır."""
    sayfalar, sayfa, bas = [], None, 0
    for satir in metin.split("\n"):
        for i in range(bas, bas + len(satir)):
            if yerler[i]:
                sayfa = yerler[i]["sayfa"] + 1
                break
        sayfalar.append(sayfa)
        bas += len(satir) + 1
    return sayfalar


def belge_sonucu(yol, havuzlar, modeller, ilerleme=None):
    """Tek belgeyi açar ve tarar. havuzlar: her biri (etiket, tur, kim, deger) listesi."""
    from sansurleme.belge import belge_ac, belge_kapat, belgeyi_tara
    from sansurleme.maskeleme import bilinenleri_ekle, bos_havuz, havuza_ekle
    from uygulama.belgeler import isaretle

    engel = on_denetim(yol)
    if engel:
        return {"is": "hata", **engel}
    try:
        acik = belge_ac(yol)
    except ValueError as hata:
        yazisiz = "yazı yok" in str(hata) or "boş" in str(hata)
        return {"is": "hata", "hata": "yazi_yok" if yazisiz else "bozuk"}
    try:
        metin = acik["metin"]
        if len(metin) > EN_COK_HARF:
            return {"is": "hata", "hata": "buyuk", "sinir": "1.000.000 harf"}
        bulunan, uyarilar = belgeyi_tara(acik, modeller, ilerleme)
        for kayitlar in havuzlar:
            havuz = bos_havuz()
            for kayit in kayitlar:
                havuza_ekle(havuz, *kayit)
            bulunan = bilinenleri_ekle(metin, bulunan, havuz)
        sayfalar = [None] * len(metin.split("\n"))
        sayfa, bos = None, []
        if acik["uzanti"] == ".pdf":
            sayfalar = satir_sayfalari(metin, acik["yerler"])
            sayfa = acik["belge"].page_count
            dolu = {yer["sayfa"] + 1 for yer in acik["yerler"] if yer}
            bos = [no for no in range(1, sayfa + 1) if no not in dolu]
        return {"is": "bitti", "metin": isaretle(metin, bulunan), "sayfalar": sayfalar, "sayfa": sayfa,
                "bosSayfalar": bos, "uyarilar": acik["uyarilar"] + uyarilar}
    finally:
        belge_kapat(acik)


def durdurma_bak(boru, kimlik):
    while boru.poll():
        mesaj = boru.recv()  # EOFError when the app is gone
        if mesaj["is"] == "durdur" and mesaj["id"] == kimlik:
            raise Durduruldu


def tek_is(boru, mesaj, modeller):
    son = [0.0]

    def ilerleme(yapilan, toplam):
        durdurma_bak(boru, mesaj["id"])
        if time.monotonic() - son[0] >= ILERLEME_ARALIGI or yapilan == toplam:
            son[0] = time.monotonic()
            boru.send({"is": "ilerleme", "id": mesaj["id"], "yapilan": yapilan, "toplam": toplam})

    try:
        cevap = belge_sonucu(mesaj["yol"], mesaj["havuzlar"], modeller, ilerleme)
    except Durduruldu:
        cevap = {"is": "durdu"}
    except (EOFError, BrokenPipeError):
        raise
    except Exception:  # the message may carry private text: only the code goes out
        cevap = {"is": "hata", "hata": "tarama"}
    boru.send({**cevap, "id": mesaj["id"]})


def ana_surec_bitince_cik():
    ana = multiprocessing.parent_process()
    if ana:
        ana.join()
        os._exit(0)


def calis(boru, yukle):
    """Alt sürecin tamamı."""
    sys.stdout = sys.stderr = open(os.devnull, "w", encoding="utf-8")  # nothing private on the console
    threading.Thread(target=ana_surec_bitince_cik, daemon=True).start()
    try:
        try:
            modeller = yukle()
            durum = "eksik" if modeller is None else "hazir"
        except Exception:
            durum = "hata"
        boru.send({"is": "durum", "durum": durum})
        if durum != "hazir":
            return
        while True:
            mesaj = boru.recv()
            if mesaj["is"] == "cik":
                return
            if mesaj["is"] == "tara":
                tek_is(boru, mesaj, modeller)
    except (EOFError, OSError):
        return  # the pipe is closed: the app is gone


# ---- ana süreç ----

class Tarayici:
    """Sıradaki belgeleri tarama sürecine tek tek verir."""

    def __init__(self, bildir, yukle=modelleri_hazirla):
        self.durum = "yukleniyor"
        self._bildir = bildir  # called with every message: durum, ilerleme, bitti, hata
        self._yukle = yukle
        self._kuyruk = queue.Queue()
        self._kilit = threading.Lock()
        self._durdurulan = set()
        self._simdiki = None
        self._surec = None
        self._boru = None
        self._is_parcacigi = None
        self._kapandi = False

    def baslat(self):
        with self._kilit:
            if self._is_parcacigi or self._kapandi:
                return
            self._is_parcacigi = threading.Thread(target=self._calis, daemon=True)
            self._is_parcacigi.start()

    def ekle(self, is_, yeniden=False):
        """is_: {id, yol, havuzlar}. yeniden: süreç hazır değilse baştan açılır."""
        with self._kilit:
            self._durdurulan.discard(is_["id"])
        self._kuyruk.put({**is_, "is": "tara", "yeniden": yeniden})

    def durdur(self, kimlik):
        with self._kilit:
            self._durdurulan.add(kimlik)
            if self._simdiki == kimlik:
                self._yolla({"is": "durdur", "id": kimlik})

    def kapat(self):
        with self._kilit:
            self._kapandi = True
            if self._simdiki:
                self._yolla({"is": "durdur", "id": self._simdiki})
            self._yolla({"is": "cik"})
        self._kuyruk.put(None)
        surec = self._surec
        if surec:
            surec.join(2)
            if surec.is_alive():
                surec.kill()
                surec.join(2)

    def _yolla(self, mesaj):
        try:
            if self._boru:
                self._boru.send(mesaj)
            return True
        except (OSError, ValueError):
            return False

    def _durum_yaz(self, durum):
        self.durum = durum
        self._bildir({"is": "durum", "durum": durum})

    def _sureci_ac(self):
        self._sureci_kapat()
        self._durum_yaz("yukleniyor")
        try:
            boru, alt_uc = multiprocessing.Pipe()
            surec = multiprocessing.Process(target=calis, args=(alt_uc, self._yukle), daemon=True)
            surec.start()
            alt_uc.close()  # so that a dead process is seen as the end of the pipe
            with self._kilit:
                self._boru, self._surec = boru, surec
            mesaj = boru.recv()
            self._durum_yaz(mesaj["durum"])
        except (EOFError, OSError):
            self._durum_yaz("hata")

    def _sureci_kapat(self):
        with self._kilit:
            surec, boru = self._surec, self._boru
            self._surec = self._boru = None
        if boru:
            boru.close()
        if surec:
            surec.join(2)
            if surec.is_alive():
                surec.kill()
                surec.join(2)

    def _calis(self):
        self._sureci_ac()
        while True:
            is_ = self._kuyruk.get()
            if is_ is None or self._kapandi:
                return
            if is_["yeniden"] and (self.durum != "hazir" or not self._surec.is_alive()):
                self._sureci_ac()
            self._tara(is_)

    def _tara(self, is_):
        kimlik = is_["id"]
        if self.durum == "hazir" and not self._surec.is_alive():
            self._durum_yaz("hata")
        with self._kilit:
            if kimlik in self._durdurulan:
                return
            self._simdiki = kimlik
            gitti = self.durum == "hazir" and self._yolla(is_)
        cevap = {"is": "hata", "id": kimlik, "hata": "tarama"}
        while gitti:
            try:
                mesaj = self._boru.recv()
            except (EOFError, OSError):
                if not self._kapandi:
                    self._durum_yaz("hata")
                break
            if mesaj["is"] == "ilerleme":
                if kimlik not in self._durdurulan:
                    self._bildir(mesaj)
                continue
            cevap = mesaj
            break
        with self._kilit:
            self._simdiki = None
            durduruldu = kimlik in self._durdurulan
        if not durduruldu and not self._kapandi:
            self._bildir(cevap)
