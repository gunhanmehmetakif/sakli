"""All functions the screen can call. Every answer is {"ok": True, "veri": ...} or {"ok": False, "hata": "..."}."""
import functools
import shutil
import threading
import traceback
from pathlib import Path

import rapor
import sohbet
import taslak
import veritabani
import yapay_zeka
from kayit import DEPARTMANLAR
from veritabani import KullaniciHatasi
from yapay_model import MODEL_YOLLARI, modelleri_yukle

UYGULAMA_ADI = "Saklı"
KARAKTER_ADI = "Nokta"


def hatayi_yaz(hata):
    """Write only the type and the place of the error. The error text may contain private data."""
    yerler = " <- ".join(f"{Path(y.filename).name}:{y.lineno}" for y in reversed(traceback.extract_tb(hata.__traceback__)))
    try:
        with open(veritabani.YEREL / "hata.log", "a", encoding="utf-8") as f:
            f.write(f"{veritabani.simdi()} {type(hata).__name__} {yerler}\n")
    except OSError:
        pass


def cevapla(fonksiyon):
    """The only error handler: the screen never sees a raw Python error."""
    @functools.wraps(fonksiyon)
    def saran(self, *girdiler):
        try:
            return {"ok": True, "veri": fonksiyon(self, *girdiler)}
        except KullaniciHatasi as hata:
            cevap = {"ok": False, "hata": str(hata)}
            if hata.alan:
                cevap["alan"] = hata.alan
            return cevap
        except PermissionError as hata:
            hatayi_yaz(hata)
            return {"ok": False, "hata": "Dosya başka programda açık (Excel, Word?). Kapatıp yeniden deneyin."}
        except Exception as hata:
            hatayi_yaz(hata)
            return {"ok": False, "hata": "Beklenmeyen bir sorun oluştu. Yeniden deneyin."}
    return saran


class Api:
    """Names that start with _ are not visible to the screen."""

    def __init__(self):
        self._pencere = None
        self._olay = lambda ad, veri: None  # uygulama.py puts the real function here
        self._modeller = []
        self._model_durumu = "yukleniyor"
        self._modeller_bitti = threading.Event()
        self._ekleme_dur = threading.Event()
        veritabani.tablolari_kur()
        taslak.yarim_kalanlari_sil()

    def _modelleri_yukle(self):
        """Runs in the background, because loading takes some seconds."""
        try:
            self._modeller = modelleri_yukle()
        except Exception as hata:
            hatayi_yaz(hata)
        self._model_durumu = "hazir" if len(self._modeller) == len(MODEL_YOLLARI) else "eksik"
        self._modeller_bitti.set()
        self._olay("modeller", {"durum": self._model_durumu})

    def _kapat(self):
        self._ekleme_dur.set()
        sohbet.hepsini_durdur()

    def _kayit_yeri_sor(self, ad, aciklama):
        """Return the path the user chose, or None."""
        import webview
        uzanti = Path(ad).suffix
        yol = self._pencere.create_file_dialog(webview.FileDialog.SAVE, save_filename=ad, file_types=(f"{aciklama} (*{uzanti})",))
        if not yol:
            return None
        yol = Path(yol if isinstance(yol, str) else yol[0])
        return yol if yol.suffix.lower() == uzanti else yol.with_name(yol.name + uzanti)

    @cevapla
    def durum(self):
        eklenen = [s for s in yapay_zeka.saglayicilar() if s["eklendi"]]
        return {"uygulama_adi": UYGULAMA_ADI, "karakter_adi": KARAKTER_ADI, "modeller": self._model_durumu,
                "ilk_kurulum": not eklenen and not taslak.belgeler(), "departmanlar": DEPARTMANLAR}

    # --- drafts ---

    @cevapla
    def dosya_yukle(self, ad, icerik):
        return taslak.base64_ekle(ad, icerik)

    @cevapla
    def dosya_sec(self):
        import webview
        yollar = self._pencere.create_file_dialog(webview.FileDialog.OPEN, allow_multiple=True,
                                                  file_types=("Belgeler (*.pdf;*.docx;*.xlsx;*.csv;*.txt)",))
        eklenen = []
        try:
            for yol in yollar or []:
                eklenen.append(taslak.yoldan_ekle(yol))
        except Exception:
            for t in eklenen:
                taslak.iptal(t["taslak_id"])
            raise
        return eklenen

    @cevapla
    def belge_tara(self, taslak_id):
        self._modeller_bitti.wait()  # a document opened very early waits for the models

        def ilerleme(yapilan, toplam):
            self._olay("tarama_ilerleme", {"taslak_id": taslak_id, "yapilan": yapilan, "toplam": toplam})
        return taslak.tara(taslak_id, self._modeller, ilerleme)

    @cevapla
    def bulgu_degistir(self, taslak_id, bulgu_id, gizli):
        return taslak.bulgu_degistir(taslak_id, bulgu_id, gizli)

    @cevapla
    def taslak_sayfa(self, taslak_id, sayfa_no):
        return taslak.taslak_sayfa(taslak_id, sayfa_no)

    @cevapla
    def taslak_word(self, taslak_id):
        return taslak.taslak_word(taslak_id)

    @cevapla
    def taslak_satirlar(self, taslak_id, tablo_no, bas, adet):
        return taslak.taslak_satirlar(taslak_id, tablo_no, bas, adet)

    @cevapla
    def resim_degistir(self, taslak_id, resim_id, gizli):
        return taslak.resim_degistir(taslak_id, resim_id, gizli)

    @cevapla
    def kelime_ekle(self, taslak_id, kelime, tur):
        return taslak.kelime_ekle(taslak_id, kelime, tur)

    @cevapla
    def kisi_ayir(self, taslak_id, bulgu_id):
        return taslak.kisi_ayir(taslak_id, bulgu_id)

    @cevapla
    def belge_onayla(self, taslak_id, departman):
        if departman not in DEPARTMANLAR:
            raise KullaniciHatasi("Departman seçin.")
        return taslak.onayla(taslak_id, departman)

    @cevapla
    def taslak_iptal(self, taslak_id):
        taslak.iptal(taslak_id)

    # --- approved documents ---

    @cevapla
    def belgeler(self):
        return taslak.belgeler()

    @cevapla
    def belge_getir(self, no):
        return taslak.belge_getir(no)

    @cevapla
    def belge_sayfa(self, no, sayfa_no):
        return taslak.belge_sayfa(no, sayfa_no)

    @cevapla
    def belge_word(self, no):
        return taslak.belge_word(no)

    @cevapla
    def belge_satirlar(self, no, tablo_no, bas, adet):
        return taslak.belge_satirlar(no, tablo_no, bas, adet)

    @cevapla
    def belge_indir(self, no):
        kaynak, ad = taslak.sansurlu_dosya(no)
        yol = self._kayit_yeri_sor(ad, "Sansürlü belge")
        if yol is None:
            return None
        shutil.copyfile(kaynak, yol)
        return {"yol": str(yol)}

    @cevapla
    def belge_sil(self, no):
        taslak.belge_sil(no)

    # --- chat ---

    @cevapla
    def sohbetler(self):
        return sohbet.sohbetler()

    @cevapla
    def sohbet_getir(self, sohbet_id):
        return sohbet.sohbet_getir(sohbet_id)

    @cevapla
    def sohbet_sil(self, sohbet_id):
        sohbet.sohbet_sil(sohbet_id)

    @cevapla
    def sohbet_csv(self, sohbet_id, gercek_adlar=False):
        satirlar = sohbet.sohbet_satirlari(sohbet_id, gercek_adlar)
        if not satirlar:
            raise KullaniciHatasi("Dışa aktarılacak mesaj yok.")
        yol = self._kayit_yeri_sor(f"sohbet_{sohbet_id}.csv" if sohbet_id is not None else "sohbetler.csv", "CSV dosyası")
        if yol is None:
            return None
        sohbet.csv_yaz(satirlar, yol)
        return {"yol": str(yol), "satir": len(satirlar)}

    @cevapla
    def isim_oner(self, yazi):
        return sohbet.isim_oner(yazi)

    @cevapla
    def mesaj_gonder(self, sohbet_id, metin, belge_nolari, saglayici, model):
        if self._model_durumu == "yukleniyor":
            raise KullaniciHatasi("Sansür modelleri yükleniyor. Biraz sonra yeniden gönderin.")
        if self._model_durumu != "hazir":
            raise KullaniciHatasi("Sansür modelleri eksik. Mesaj güvenle sansürlenemediği için gönderilmedi.")
        return sohbet.mesaj_gonder(sohbet_id, metin, belge_nolari, saglayici, model, self._modeller,
                                   lambda ad, veri: self._olay(ad, veri))

    @cevapla
    def mesaj_durdur(self, cevap_id):
        sohbet.mesaj_durdur(cevap_id)

    # --- settings and report ---

    @cevapla
    def saglayicilar(self):
        return yapay_zeka.saglayicilar()

    @cevapla
    def saglayici_ekle(self, tur, anahtar=None):
        return yapay_zeka.saglayici_ekle(tur, anahtar, self._ekleme_dur)

    @cevapla
    def saglayici_sil(self, tur):
        return yapay_zeka.saglayici_sil(tur)

    @cevapla
    def rapor(self, donem):
        return rapor.rapor(donem)

    @cevapla
    def rapor_csv(self, donem):
        veri = rapor.rapor(donem)
        yol = self._kayit_yeri_sor(f"rapor_{donem}.csv", "CSV dosyası")
        if yol is None:
            return None
        rapor.csv_yaz(veri, yol)
        return {"yol": str(yol)}

    @cevapla
    def esikler(self):
        with veritabani.baglan() as bag:
            kontrol, gonderme = veritabani.esikleri_oku(bag)
        return {"kontrol": kontrol, "gonderme": gonderme}

    @cevapla
    def esik_kaydet(self, kontrol, gonderme):
        return veritabani.esikleri_kaydet(kontrol, gonderme)

    @cevapla
    def tercihler(self):
        return veritabani.tercihler()

    @cevapla
    def tercih_kaydet(self, ad, deger):
        return veritabani.tercih_kaydet(ad, deger)
