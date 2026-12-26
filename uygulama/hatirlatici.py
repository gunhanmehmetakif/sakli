"""Uygulama kapalıyken hatırlatma: tek bir Windows görevi Sakli.exe --hatirlat komutunu çalıştırır.

Görevde ve bildirimde hatırlatmanın metni, dosya ya da kişi adı yazmaz; yalnız saat ve sayı.
Nothing heavy is imported here: the task must not load the window or the models.
"""
import base64
import ctypes
import hashlib
import json
import os
import subprocess
import sys
import tempfile
import threading
from datetime import datetime, timedelta
from html import escape

from . import kayit

GOREV = r"Sakli\Hatirlat"
UYGULAMA_KIMLIGI = "Ybs.Sakli"  # also in sakli.iss
GOSTERILEN_DOSYASI = "bildirilen.json"
ZAMAN_BICIMI = "%Y-%m-%dT%H:%M"
ERKEN = timedelta(seconds=30)  # the task may start a moment before the minute
SYNCHRONIZE = 0x00100000

KILIT = threading.Lock()
bekleyen_veri = None  # the newest record that waits for the task to be updated
son_kurulan = None  # (task name, time) that was set last in this run
kurulamadi = False


def veri_kimligi():
    return hashlib.sha1(kayit.veri_klasoru().lower().encode("utf-8")).hexdigest()[:10]


def uygulama_acik_mi():
    """The open application holds this mutex (ana.ilk_kopya_mi)."""
    kernel32 = ctypes.windll.kernel32
    kernel32.OpenMutexW.restype = ctypes.c_void_p
    tutamak = kernel32.OpenMutexW(SYNCHRONIZE, False, "Sakli-" + veri_kimligi())
    if not tutamak:
        return False
    kernel32.CloseHandle(ctypes.c_void_p(tutamak))
    return True


def gorev_komutu():
    """(program, argument) of the task. None: only the installed program with its own records sets one."""
    if not getattr(sys, "frozen", False) or os.environ.get("SAKLI_VERI"):
        return None
    return sys.executable, "--hatirlat"


# ---- which reminder, when ----

def bekleyenler(veri):
    """{(id, zaman): time} of the unfinished reminders."""
    sonuc = {}
    for h in veri.get("hatirlatmalar", []):
        if h.get("bitti"):
            continue
        try:
            sonuc[(str(h.get("id")), h["zaman"])] = datetime.strptime(h["zaman"], ZAMAN_BICIMI)
        except (KeyError, TypeError, ValueError):
            pass  # no usable time
    return sonuc


def gecenler(veri, sinir, gosterilen):
    """Reminders whose time has come and that were not shown yet."""
    return {anahtar: zaman for anahtar, zaman in bekleyenler(veri).items()
            if zaman <= sinir and anahtar not in gosterilen}


def ayar_acik_mi(veri):
    return bool(veri.get("ayarlar", {}).get("bildirim", True))


def siradaki(veri, sinir):
    """The time of the task, or None if there must be no task."""
    if not ayar_acik_mi(veri):
        return None
    return min((zaman for zaman in bekleyenler(veri).values() if zaman > sinir), default=None)


def bildirim_metni(zamanlar):
    if len(zamanlar) == 1:
        return "Saat " + zamanlar[0].strftime("%H.%M") + " için bir hatırlatmanız var."
    return str(len(zamanlar)) + " hatırlatmanız var."


# ---- shown reminders, in their own small file (the record is never written here) ----

def gosterilenleri_oku():
    try:
        with open(kayit.yol(GOSTERILEN_DOSYASI), "r", encoding="utf-8") as f:
            return {(kimlik, zaman) for kimlik, zaman in json.load(f)}
    except (FileNotFoundError, ValueError, TypeError):
        return set()


def gosterildi_yaz(veri, eski, yeni):
    """Keeps only the reminders that still exist."""
    kalan = (eski | set(yeni)) & set(bekleyenler(veri))
    if kalan != eski:
        kayit.dosya_yaz(kayit.veri_klasoru(), GOSTERILEN_DOSYASI, kayit.json_metni(sorted(kalan)))


# ---- the Windows task ----

def gorev_xml(zaman, program, parametre):
    return f"""<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.2" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <Triggers>
    <TimeTrigger>
      <StartBoundary>{zaman.strftime("%Y-%m-%dT%H:%M:%S")}</StartBoundary>
      <EndBoundary>2099-12-31T23:59:00</EndBoundary>
    </TimeTrigger>
  </Triggers>
  <Principals>
    <Principal id="Author">
      <LogonType>InteractiveToken</LogonType>
      <RunLevel>LeastPrivilege</RunLevel>
    </Principal>
  </Principals>
  <Settings>
    <MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy>
    <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>
    <StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>
    <StartWhenAvailable>true</StartWhenAvailable>
    <ExecutionTimeLimit>PT5M</ExecutionTimeLimit>
  </Settings>
  <Actions Context="Author">
    <Exec>
      <Command>{escape(program)}</Command>
      <Arguments>{escape(parametre)}</Arguments>
    </Exec>
  </Actions>
</Task>
"""


def gorev_var_mi(ad):
    try:
        kayit.sistem_komutu("schtasks.exe", "/Query", "/TN", ad)
        return True
    except subprocess.CalledProcessError:
        return False


def gorev_ayarla(zaman, ad, komut):
    """Creates or moves the task; zaman None removes it."""
    if zaman is None:
        if gorev_var_mi(ad):
            kayit.sistem_komutu("schtasks.exe", "/Delete", "/TN", ad, "/F")
        return
    with tempfile.TemporaryDirectory() as klasor:
        dosya = os.path.join(klasor, "gorev.xml")
        with open(dosya, "w", encoding="utf-16") as f:
            f.write(gorev_xml(zaman, *komut))
        kayit.sistem_komutu("schtasks.exe", "/Create", "/TN", ad, "/XML", dosya, "/F")


# ---- called by the open application ----

def guncelle(veri, ad=GOREV, komut=None):
    """After a save. The screen itself warns while it is open, so what has passed counts as shown."""
    global son_kurulan, kurulamadi
    komut = komut or gorev_komutu()
    if komut is None or not isinstance(veri, dict):
        return
    try:
        simdi = datetime.now()
        eski = gosterilenleri_oku()
        gosterildi_yaz(veri, eski, gecenler(veri, simdi, eski))
        zaman = siradaki(veri, simdi)
        if (ad, zaman) != son_kurulan:
            gorev_ayarla(zaman, ad, komut)
            son_kurulan = (ad, zaman)
        kurulamadi = False
    except Exception:
        kurulamadi = True  # nothing is logged: the record is private


def arkada_guncelle(veri):
    global bekleyen_veri
    bekleyen_veri = veri
    # not a daemon: closing the window must not cut the task off
    threading.Thread(target=sirayla_guncelle).start()


def sirayla_guncelle():
    with KILIT:
        guncelle(bekleyen_veri)


def durum():
    return {"tamam": not kurulamadi}


# ---- Sakli.exe --hatirlat ----

def kaydi_oku():
    """Reads only: nothing is moved or repaired. Raises OkunamadiHatasi for a held file."""
    for ad in ("kayit_yeni", "kayit", "kayit_yedek"):  # the order of kayit.oku
        veri = kayit.klasorden_oku(kayit.yol(ad))
        if veri is not None:
            return veri
    return None


def bildirim_betigi(metin, kimlik):
    xml = ('<toast scenario="reminder" activationType="protocol" launch="sakli:ac">'
           '<visual><binding template="ToastGeneric"><text>Saklı</text><text>' + escape(metin) + '</text>'
           '</binding></visual><actions>'
           '<action content="Saklı\'yı aç" activationType="protocol" arguments="sakli:ac"/>'
           '<action content="Kapat" activationType="system" arguments="dismiss"/>'
           '</actions></toast>')
    return "\n".join([
        "$ErrorActionPreference = 'Stop'",
        "$null = [Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType=WindowsRuntime]",
        "$null = [Windows.Data.Xml.Dom.XmlDocument, Windows.Data.Xml.Dom, ContentType=WindowsRuntime]",
        "$x = New-Object Windows.Data.Xml.Dom.XmlDocument",
        "$x.LoadXml('" + xml.replace("'", "''") + "')",
        "$n = New-Object Windows.UI.Notifications.ToastNotification $x",
        "[Windows.UI.Notifications.ToastNotificationManager]::CreateToastNotifier('" + kimlik + "').Show($n)",
    ])


def bildirim_goster(metin, kimlik=UYGULAMA_KIMLIGI):
    betik = base64.b64encode(bildirim_betigi(metin, kimlik).encode("utf-16-le")).decode("ascii")
    kayit.sistem_komutu(r"WindowsPowerShell\v1.0\powershell.exe", "-NoProfile", "-NonInteractive",
                        "-WindowStyle", "Hidden", "-EncodedCommand", betik)


def calistir(goster=bildirim_goster, ad=GOREV, komut=None):
    """Shows what is due, sets the task for the next one and ends. Returns the exit code."""
    komut = komut or gorev_komutu()
    try:
        veri = kaydi_oku()
        if veri is None:
            return 0
        sinir = datetime.now() + ERKEN
        if ayar_acik_mi(veri):
            bildir(veri, sinir, goster)
        if komut:
            gorev_ayarla(siradaki(veri, sinir), ad, komut)
        return 0
    except Exception:
        return 1  # a windowed program would show a traceback box


def bildir(veri, sinir, goster):
    eski = gosterilenleri_oku()
    yeni = gecenler(veri, sinir, eski)
    if not yeni:
        return
    if not uygulama_acik_mi():  # the open window has its own warning
        try:
            goster(bildirim_metni(sorted(yeni.values())))
        except (OSError, subprocess.SubprocessError):
            return  # not shown: it is tried again next time
    gosterildi_yaz(veri, eski, yeni)
