"""Saklı penceresi: pywebview ile ekranı açar, kaydı Python köprüsüyle verir."""
import ctypes
import json
import multiprocessing
import os
import queue
import sys
import threading
import time
import webbrowser
from pathlib import Path

if __package__ in (None, ""):
    sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
    from uygulama import hatirlatici
else:
    from . import hatirlatici

# the reminder task ends here: no window and no model is loaded for it
if __name__ == "__main__" and sys.argv[1:] == ["--hatirlat"]:
    sys.exit(hatirlatici.calistir())

if __package__ in (None, ""):
    from uygulama import (belgeler, claude_cli, cubuk, degisiklik, kayit, kutuphane, mesaj, pencere_yeri, resim, sohbet,
                          sohbet_csv, tarayici, taslak)
else:
    from . import (belgeler, claude_cli, cubuk, degisiklik, kayit, kutuphane, mesaj, pencere_yeri, resim, sohbet,
                   sohbet_csv, tarayici, taslak)

os.environ.setdefault("HF_HUB_OFFLINE", "1")

BASLIK = "Saklı"
GENISLIK, YUKSEKLIK = 1530, 760
EN_AZ_GENISLIK, EN_AZ_YUKSEKLIK = 1000, 640
ALREADY_EXISTS = 183
SW_RESTORE = 9
KAPANIS_BEKLEME = 8  # seconds
BIRAKMA_BEKLEME = 2  # seconds
BIRAKMA_OMRU = 5  # a drop that nobody asked for is forgotten after this
BELGE_SUZGECI = "Belgeler (*.pdf;*.docx;*.xlsx;*.csv;*.txt)"
RESIM_SUZGECI = "Resimler (*.png;*.jpg;*.jpeg;*.webp)"
KANUN_SUZGECI = "Kanun metni (*.txt;*.pdf;*.docx)"

mutex_tutamak = None  # kept alive for the whole run
kurulum_tutamak = None  # the setup looks for this one (AppMutex in sakli.iss)


def ekran_klasoru():
    if getattr(sys, "frozen", False):
        return Path(sys._MEIPASS) / "ekran"
    return Path(__file__).resolve().parent / "ekran"


def veri_kimligi():
    return hatirlatici.veri_kimligi()


def pencere_basligi():
    # a custom data folder (tests) gets its own title, so it counts as another app
    if os.environ.get("SAKLI_VERI"):
        return BASLIK + " [" + veri_kimligi() + "]"
    return BASLIK


def ilk_kopya_mi():
    """True ise bu süreç ilk açılan; değilse mutex başkasının."""
    global mutex_tutamak, kurulum_tutamak
    kernel32 = ctypes.windll.kernel32
    kernel32.CreateMutexW.restype = ctypes.c_void_p
    kurulum_tutamak = kernel32.CreateMutexW(None, False, "SakliAcik")
    mutex_tutamak = kernel32.CreateMutexW(None, False, "Sakli-" + veri_kimligi())
    return kernel32.GetLastError() != ALREADY_EXISTS


def acigi_one_getir():
    user32 = ctypes.windll.user32
    user32.FindWindowW.restype = ctypes.c_void_p
    for _ in range(30):
        pencere = user32.FindWindowW(None, pencere_basligi())
        if pencere:
            if user32.IsIconic(ctypes.c_void_p(pencere)):
                user32.ShowWindow(ctypes.c_void_p(pencere), SW_RESTORE)
            user32.SetForegroundWindow(ctypes.c_void_p(pencere))
            return True
        time.sleep(0.1)
    return False


def pencere_boyutu():
    """Mantıksal piksel; çalışma alanına sığmıyorsa küçülür."""
    genislik, yukseklik = GENISLIK, YUKSEKLIK
    en_az = (EN_AZ_GENISLIK, EN_AZ_YUKSEKLIK)
    try:
        user32 = ctypes.windll.user32
        user32.SetProcessDPIAware()
        alan = ctypes.create_string_buffer(16)
        user32.SystemParametersInfoW(48, 0, alan, 0)  # SPI_GETWORKAREA
        sol, ust, sag, alt = ctypes.cast(alan, ctypes.POINTER(ctypes.c_int))[0:4]
        olcek = user32.GetDpiForSystem() / 96
        genislik = min(genislik, int((sag - sol) / olcek))
        yukseklik = min(yukseklik, int((alt - ust) / olcek))
    except (OSError, AttributeError, ValueError):
        pass
    en_az = (min(en_az[0], genislik), min(en_az[1], yukseklik))
    return genislik, yukseklik, en_az


class Kopru:
    """Ekranın window.pywebview.api üzerinden çağırdığı işler."""

    def __init__(self):
        self._durum = threading.Condition()  # underscore: hidden from the page
        self._suren = 0
        self._pencere = None
        self._olaylar = queue.Queue()  # to the page, in order
        self._sayfa_hazir = threading.Event()
        self._tarayici = tarayici.Tarayici(self._tarama_mesaji)
        self._sohbet = sohbet.Sohbet(self._sohbet_olayi, self._tarayici)
        self._birakilan = {}  # file name -> (time, full path) of dropped files
        self._birakma = threading.Condition()
        threading.Thread(target=self._olaylari_yolla, daemon=True).start()

    def pencere(self, ad):
        cubuk.komut(self._pencere, ad)

    def buyuk_mu(self):
        return cubuk.buyuk_mu(self._pencere)

    def oku(self):
        return kayit.oku()

    def yaz(self, veri):
        with self._durum:
            self._suren += 1
        try:
            sonuc = kayit.yaz(veri)
            if sonuc["tamam"]:
                hatirlatici.arkada_guncelle(veri)
            return sonuc
        finally:
            with self._durum:
                self._suren -= 1
                self._durum.notify_all()

    def klasor_ac(self):
        return kayit.klasor_ac()

    def hatirlatma_durumu(self):
        return hatirlatici.durum()

    def baglanti_ac(self, adres):
        """A web page opens in the browser of the computer, never in this window."""
        if not isinstance(adres, str) or not adres.lower().startswith(("http://", "https://")):
            return {"tamam": False}
        return {"tamam": bool(webbrowser.open(adres))}

    # ---- belgeler ----

    def belge_sec(self):
        import webview
        yollar = self._pencere.create_file_dialog(webview.FileDialog.OPEN, allow_multiple=True,
                                                  file_types=(BELGE_SUZGECI,))
        return {"yollar": list(yollar or [])}

    def resim_sec(self):
        import webview
        yollar = self._pencere.create_file_dialog(webview.FileDialog.OPEN, allow_multiple=True,
                                                  file_types=(RESIM_SUZGECI,))
        return {"yollar": list(yollar or [])}

    def birakilanlar(self, adlar):
        """Sürüklenen dosyaların tam yolu; bırakma olayı biraz geç gelebilir."""
        with self._birakma:
            self._eski_birakmalari_at()
            self._birakma.wait_for(lambda: all(ad in self._birakilan for ad in adlar), timeout=BIRAKMA_BEKLEME)
            yollar, bulunamayan = [], []
            for ad in adlar:
                if self._birakilan.get(ad):
                    yollar.append(self._birakilan[ad].pop(0)[1])
                else:
                    bulunamayan.append(ad)
            self._birakilan.clear()
        return {"yollar": yollar, "bulunamayan": bulunamayan}

    def _eski_birakmalari_at(self):
        sinir = time.monotonic() - BIRAKMA_OMRU
        for ad in list(self._birakilan):
            yeniler = [bir for bir in self._birakilan[ad] if bir[0] > sinir]
            if yeniler:
                self._birakilan[ad] = yeniler
            else:
                del self._birakilan[ad]

    def belge_al(self, yol, zorla=False, dosyaId=""):
        sonuc = belgeler.belge_al(yol, zorla, dosyaId)
        if sonuc["tamam"]:
            self._tarayici.ekle(belgeler.tarama_isi(sonuc["id"]))
        return sonuc

    def tarama_durdur(self, id):
        self._tarayici.durdur(id)
        return {"tamam": True}

    def tarama_yeniden(self, id):
        is_ = belgeler.tarama_isi(id)
        if is_:
            self._tarayici.ekle(is_, yeniden=True)
        return {"tamam": bool(is_)}

    def belge_sil(self, id):
        self._tarayici.durdur(id)
        return belgeler.belge_sil(id)

    def metinler(self):
        return belgeler.metinler()

    def metin_yaz(self, id, metin):
        return belgeler.metin_yaz(id, metin)

    def etiketle(self, id, dosyaId, metin, acik):
        return belgeler.etiketle(id, dosyaId, metin, acik)

    def onayla(self, id, dosyaIdler, metin, acik):
        return belgeler.onayla(id, dosyaIdler, metin, acik)

    def dosya_sil(self, dosyaId):
        if not self._sohbet.dosya_sil(dosyaId)["tamam"]:
            return {"tamam": False}
        resim.dosya_sil(dosyaId)
        return belgeler.dosya_sil(dosyaId)

    def belge_indir(self, id, dosyaId, metin, acik):
        return belgeler.belge_indir(id, dosyaId, metin, acik, self._kayit_yeri_sor)

    def hazirlik(self):
        return {"durum": self._tarayici.durum}

    # ---- kütüphane ----

    def kutuphane_oku(self):
        try:
            return {"tamam": True, "metinler": kutuphane.oku()}
        except OSError:
            return {"tamam": False}

    def kutuphane_yaz(self, id, satirlar):
        return kutuphane.yaz(id, satirlar)

    def kutuphane_sil(self, id):
        return kutuphane.sil(id)

    def kutuphane_sec(self):
        import webview
        yollar = self._pencere.create_file_dialog(webview.FileDialog.OPEN, file_types=(KANUN_SUZGECI,))
        if not yollar:
            return {"tamam": False, "vazgecildi": True}
        return kutuphane.dosyadan(yollar[0])

    # ---- değişiklik, birleştirme, resim ----

    def degisiklik_listesi(self, belgeId):
        return degisiklik.degisiklik_listesi(belgeId)

    def degisiklik_geri_al(self, belgeId, degisiklikId):
        return degisiklik.degisiklik_geri_al(belgeId, degisiklikId)

    def duzenlenmis_indir(self, belgeId, dosyaId, gizli):
        return degisiklik.duzenlenmis_indir(belgeId, dosyaId, gizli, self._kayit_yeri_sor)

    def taslak_indir(self, ad, satirlar, dosyaId, gizli):
        """A draft made in the chat. `ad` is not used: a name in it must not reach the file."""
        return degisiklik.taslak_indir(satirlar, dosyaId, gizli, self._kayit_yeri_sor)

    def birlestirme_geri_al(self, dosyaId):
        return self._sohbet.birlestirme_geri_al(dosyaId)

    def resim_al(self, yol, dosyaId):
        return resim.resim_al(yol, dosyaId)

    def resim_oku(self, id):
        return resim.resim_oku(id)

    def resim_sil(self, id):
        return resim.resim_sil(id)

    def resim_izni(self, dosyaId, id, izin):
        return resim.resim_izni(dosyaId, id, izin)

    # ---- taslaklar ----

    def taslak_yaz(self, belgeId, satirlar):
        return taslak.taslak_yaz(belgeId, satirlar, self._tarayici.metin_tara)

    def taslak_adi(self, belgeId, ad):
        return taslak.taslak_adi(belgeId, ad)

    def taslak_surumleri(self, belgeId):
        return taslak.taslak_surumleri(belgeId)

    def taslak_surume_don(self, belgeId, surumId):
        return taslak.taslak_surume_don(belgeId, surumId, self._tarayici.metin_tara)

    def taslak_farki(self, belgeId):
        return taslak.taslak_farki(belgeId)

    def taslak_al(self, ad, satirlar, dosyaId, gun):
        return taslak.taslak_al(ad, satirlar, dosyaId, gun)

    def taslak_word_indir(self, belgeId, dosyaId, gizli):
        return taslak.taslak_word_indir(belgeId, dosyaId, gizli, self._kayit_yeri_sor)

    # ---- sohbet ----

    def mesaj_hazirla(self, dosyaId, metin, kararlar, acik):
        return mesaj.mesaj_hazirla(dosyaId, metin, kararlar, acik, self._tarayici.metin_tara)

    def sohbet_gonder(self, istek):
        return self._sohbet.gonder(istek)

    def sohbet_ozetle(self, istek):
        return self._sohbet.gonder(istek, ozet=True)

    def sohbet_durdur(self, dosyaId):
        return self._sohbet.durdur(dosyaId)

    def sohbet_sil(self, sohbetId):
        return self._sohbet.sil(sohbetId)

    def istek_sonucu(self, dosyaId, sohbetId, istekId, karar, ek=None):
        return self._sohbet.istek_sonucu(dosyaId, sohbetId, istekId, karar, ek)

    def ogrenilen_listesi(self, dosyaId):
        return self._sohbet.ogrenilen_listesi(dosyaId)

    def ogrenilen_yaz(self, dosyaId, id, metin):
        return self._sohbet.ogrenilen_duzelt(dosyaId, id, metin)

    def ogrenilen_sil(self, dosyaId, id):
        return self._sohbet.ogrenilen_sil(dosyaId, id)

    def sohbet_csv(self, mesajlar):
        return sohbet_csv.sohbet_csv(mesajlar, self._kayit_yeri_sor)

    def claude_durumu(self):
        return claude_cli.claude_durumu()

    def claude_baglan(self):
        surec = claude_cli.claude_baglan()
        if not surec:
            return {"tamam": False, "hata": "kurulu_degil"}
        threading.Thread(target=self._baglanti_bekle, args=(surec,), daemon=True).start()
        return {"tamam": True}

    def _baglanti_bekle(self, surec):
        surec.wait()
        self._sohbet_olayi({"olay": "baglanti", "bagli": claude_cli.claude_durumu()["bagli"]})

    # ---- the page side of the bridge ----

    def _kayit_yeri_sor(self, ad, uzanti):
        import webview
        suzgec = uzanti[1:].upper() + " (*" + uzanti + ")"
        yol = self._pencere.create_file_dialog(webview.FileDialog.SAVE, save_filename=ad, file_types=(suzgec,))
        if isinstance(yol, (list, tuple)):
            yol = yol[0] if yol else None
        return yol

    def _tarama_mesaji(self, mesaj):
        olay = belgeler.sonuc_isle(mesaj)
        if olay:
            self._olaylar.put(("belgeOlayi", olay))

    def _sohbet_olayi(self, olay):
        self._olaylar.put(("sohbetOlayi", olay))

    def _olaylari_yolla(self):
        while True:
            islev, olay = self._olaylar.get()
            self._sayfa_hazir.wait()
            try:
                self._pencere.evaluate_js(islev + "(" + json.dumps(olay) + ")")
            except Exception:
                pass  # the window is closing; the text is already on disk

    def _birakildi(self, olay):
        with self._birakma:
            for dosya in olay["dataTransfer"]["files"]:
                yol = dosya.get("pywebviewFullPath")
                if yol:
                    self._birakilan.setdefault(dosya["name"], []).append((time.monotonic(), yol))
            self._birakma.notify_all()

    def _sayfa_yuklendi(self):
        from webview.dom import DOMEventHandler
        dinleyici = DOMEventHandler(self._birakildi, prevent_default=False, stop_propagation=False)
        self._pencere.dom.document.events.drop += dinleyici
        self._sayfa_hazir.set()
        self._tarayici.baslat()

    def _kapat(self):
        self._sohbet.kapat()
        self._tarayici.kapat()

    def _bitmesini_bekle(self):
        with self._durum:
            self._durum.wait_for(lambda: self._suren == 0, timeout=30)


class Kapanis:
    """Pencere, son değişiklik diske yazılmadan kapanmaz."""

    def __init__(self, pencere):
        self.pencere = pencere
        self.bekliyor = False
        self.kapanabilir = False

    def kapanirken(self):
        if self.kapanabilir:
            return True
        if not self.bekliyor:
            self.bekliyor = True
            # the window thread must stay free: the page needs it to finish writing
            threading.Thread(target=self.bekle_ve_kapat, daemon=True).start()
        return False

    def yazma_bitsin(self, bitti):
        while self.pencere.evaluate_js("yaziliyor || yazilacak"):
            time.sleep(0.05)
        bitti.set()

    def bekle_ve_kapat(self):
        bitti = threading.Event()
        threading.Thread(target=self.yazma_bitsin, args=(bitti,), daemon=True).start()
        if not bitti.wait(KAPANIS_BEKLEME):
            soru = "Son değişiklik kaydedilemedi. Şimdi kapatırsanız kaybolur. Yine de kapatılsın mı?"
            if not self.pencere.create_confirmation_dialog(BASLIK, soru):
                self.bekliyor = False
                return
        self.kapanabilir = True
        pencere_yeri.kaydet(self.pencere)
        self.pencere.destroy()


def main():
    # a click on a notification starts "Sakli.exe sakli:..."; the argument is never read
    if getattr(sys, "frozen", False):  # the same identity as the shortcut in sakli.iss
        ctypes.windll.shell32.SetCurrentProcessExplicitAppUserModelID(hatirlatici.UYGULAMA_KIMLIGI)
    if not ilk_kopya_mi():
        acigi_one_getir()
        return 0
    import webview

    port = os.environ.get("SAKLI_DENEME_PORTU")
    if port and not getattr(sys, "frozen", False):
        webview.settings["REMOTE_DEBUGGING_PORT"] = int(port)

    try:
        kayit.beyin_klasoru()  # an older version kept it elsewhere: it is moved before anything reads it
    except OSError:
        pass  # sending says that it cannot be done; nothing leaves the computer
    degisiklik.yarim_birlestirmeleri_geri_al()  # a merge that was cut off last time
    if hatirlatici.gorev_komutu():  # after a new setup there is no task until something is saved
        hatirlatici.arkada_guncelle(kayit.oku()["veri"])
    depo = os.path.join(kayit.veri_klasoru(), "webview")
    os.makedirs(depo, exist_ok=True)
    adres = (ekran_klasoru() / "ekranlar" / "index.html").as_uri()
    genislik, yukseklik, en_az = pencere_boyutu()
    kopru = Kopru()
    pencere = webview.create_window(pencere_basligi(), adres, js_api=kopru,
                                    width=genislik, height=yukseklik, min_size=en_az,
                                    text_select=True)  # pywebview turns selecting off by default
    kopru._pencere = pencere
    pencere.events.before_show += lambda: cubuk.hazirla(pencere)
    pencere.events.before_show += lambda: pencere_yeri.koy(pencere)
    pencere.events.loaded += kopru._sayfa_yuklendi
    pencere.events.closing += Kapanis(pencere).kapanirken
    webview.start(private_mode=False, storage_path=depo)
    kopru._bitmesini_bekle()
    kopru._kapat()
    return 0


if __name__ == "__main__":
    multiprocessing.freeze_support()  # the scan process of the installed program starts here
    sys.exit(main())
