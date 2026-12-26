"""Belgeleri ayrı bir süreçte tarar: model kütüphaneleri yüklenirken pencere donmaz.

Ana süreç:  Tarayici  -> sıra tutar, sürece bir seferde tek iş verir.
Alt süreç:  calis()   -> modelleri bir kez yükler, gelen belgeyi tarar, sonucu borudan yollar.

Kısa metinler (mesaj, not) ikinci bir borudan gider: belge taranırken iki parça arasında araya girer.
"""
import multiprocessing
import multiprocessing.connection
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
METIN_BEKLEME = 60  # seconds


class Durduruldu(Exception):
    pass


class TaramaHatasi(Exception):
    """The text was not scanned. kod: hazir_degil | tarama"""

    def __init__(self, kod):
        super().__init__(kod)
        self.kod = kod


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


def havuzlari_ekle(metin, bulunan, havuzlar):
    from sansurleme.maskeleme import bilinenleri_ekle, bos_havuz, havuza_ekle

    for kayitlar in havuzlar:
        havuz = bos_havuz()
        for kayit in kayitlar:
            havuza_ekle(havuz, *kayit)
        bulunan = bilinenleri_ekle(metin, bulunan, havuz)
    return bulunan


def metin_sonucu(metin, havuzlar, modeller):
    """A short text (a message, a note) -> marked lines. Nothing is written to the disk."""
    from sansurleme.belge import ozel_isaretleri_duzelt
    from sansurleme.maskeleme import belge_tara
    from uygulama.belgeler import isaretle

    duzgun = ozel_isaretleri_duzelt(metin)  # the length stays, so the places are right for the text too
    bulunan = havuzlari_ekle(duzgun, belge_tara(duzgun, modeller), havuzlar)
    return isaretle(metin, bulunan)


def metin_isi(metin_boru, modeller):
    mesaj = metin_boru.recv()
    try:
        cevap = {"no": mesaj["no"], "metin": metin_sonucu(mesaj["metin"], mesaj["havuzlar"], modeller)}
    except Exception:  # the message may carry private text: the answer has no text
        cevap = {"no": mesaj["no"]}
    metin_boru.send(cevap)


def belge_sonucu(yol, havuzlar, modeller, ilerleme=None):
    """Tek belgeyi açar ve tarar. havuzlar: her biri (etiket, tur, kim, deger) listesi."""
    from sansurleme.belge import belge_ac, belge_kapat, belgeyi_tara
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
        bulunan = havuzlari_ekle(metin, bulunan, havuzlar)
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


def tek_is(boru, mesaj, modeller, metin_boru):
    son = [0.0]

    def ilerleme(yapilan, toplam):
        durdurma_bak(boru, mesaj["id"])
        while metin_boru.poll():  # a message does not wait for the end of a big document
            metin_isi(metin_boru, modeller)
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


def calis(boru, yukle, metin_boru):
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
            gelen = multiprocessing.connection.wait([boru, metin_boru])
            if metin_boru in gelen:
                metin_isi(metin_boru, modeller)
            if boru not in gelen:
                continue
            mesaj = boru.recv()
            if mesaj["is"] == "cik":
                return
            if mesaj["is"] == "tara":
                tek_is(boru, mesaj, modeller, metin_boru)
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
        self._metin_boru = None
        self._metin_kilit = threading.Lock()  # one short text at a time
        self._metin_no = 0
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
        if is_ is None:
            return  # the record of the document cannot be read now
        with self._kilit:
            self._durdurulan.discard(is_["id"])
        self._kuyruk.put({**is_, "is": "tara", "yeniden": yeniden})

    def durdur(self, kimlik):
        with self._kilit:
            self._durdurulan.add(kimlik)
            if self._simdiki == kimlik:
                self._yolla({"is": "durdur", "id": kimlik})

    def metin_tara(self, metin, havuzlar=(), bekleme=METIN_BEKLEME):
        """Marked lines of a short text, or TaramaHatasi. Never an unscanned text."""
        with self._metin_kilit:
            with self._kilit:
                boru, surec = self._metin_boru, self._surec
            if self.durum != "hazir" or not boru or self._kapandi:
                raise TaramaHatasi("hazir_degil")
            if not surec.is_alive():
                self._kuyruk.put({"is": "ac"})  # so that the next try works
                raise TaramaHatasi("tarama")
            self._metin_no += 1
            try:
                boru.send({"no": self._metin_no, "metin": metin, "havuzlar": list(havuzlar)})
                cevap = self._metin_cevabi(boru, time.monotonic() + bekleme)
            except (EOFError, OSError, ValueError):
                raise TaramaHatasi("tarama")
        if "metin" not in cevap:
            raise TaramaHatasi("tarama")
        return cevap["metin"]

    def _metin_cevabi(self, boru, son):
        while boru.poll(max(0, son - time.monotonic())):
            cevap = boru.recv()
            if cevap["no"] == self._metin_no:  # a late answer of an earlier text is dropped
                return cevap
        return {}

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
            metin_boru, metin_alt_uc = multiprocessing.Pipe()
            surec = multiprocessing.Process(target=calis, args=(alt_uc, self._yukle, metin_alt_uc), daemon=True)
            surec.start()
            alt_uc.close()  # so that a dead process is seen as the end of the pipe
            metin_alt_uc.close()
            with self._kilit:
                self._boru, self._surec, self._metin_boru = boru, surec, metin_boru
            mesaj = boru.recv()
            self._durum_yaz(mesaj["durum"])
        except (EOFError, OSError):
            self._durum_yaz("hata")

    def _sureci_kapat(self):
        with self._kilit:
            surec, boru, metin_boru = self._surec, self._boru, self._metin_boru
            self._surec = self._boru = self._metin_boru = None
        if boru:
            boru.close()
        if metin_boru:
            metin_boru.close()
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
            if is_["is"] == "ac":
                if not self._surec or not self._surec.is_alive():
                    self._sureci_ac()
                continue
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
