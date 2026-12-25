"""Claude Code (claude.exe) ile konuşan tek yer: komut, süreç, akış satırları, hata ve oturum kaydı."""
import json
import os
import shutil
import subprocess
import time
import uuid
from pathlib import Path

MODELLER = {"opus": "claude-opus-5-6", "sonnet": "claude-sonnet-5-6", "haiku": "claude-haiku-5-5"}
ARACLAR = "Read,Glob,Grep"
WEB_ARACLARI = "WebSearch,WebFetch"
BAGLANTI_SOZLERI = ("connection refused", "connection error", "unable to connect", "econnrefused", "econnreset",
                    "enotfound", "etimedout", "eai_again", "getaddrinfo", "fetch failed", "socket hang up")
PENCERESIZ = getattr(subprocess, "CREATE_NO_WINDOW", 0)
YENI_PENCERE = getattr(subprocess, "CREATE_NEW_CONSOLE", 0)


# ---- claude.exe ----

def claude_yolu():
    """PATH, sonra ~/.local/bin; yoksa None."""
    yol = shutil.which("claude.exe") or shutil.which("claude")
    if yol:
        return yol
    yedek = Path.home() / ".local" / "bin" / "claude.exe"
    return str(yedek) if yedek.exists() else None


def baslangic():
    """Komutun ilk parçaları ya da None."""
    yol = claude_yolu()
    return [yol] if yol else None


def komut(bas, model, sistem, oturum, devam):
    return bas + ["-p", "--model", MODELLER.get(model, MODELLER["sonnet"]), "--restricted", "--safe-mode",
                  "--tools", ARACLAR, "--strict-mcp-config", "--disable-slash-commands",
                  "--permission-mode", "dontAsk", "--system-prompt", sistem, "--output-format", "stream-json",
                  "--verbose", "--include-partial-messages", "--resume" if devam else "--session-id", oturum]


def web_komutu(bas, model, sistem):
    """The separate search: it may only search and keeps no session."""
    return bas + ["-p", "--model", MODELLER.get(model, MODELLER["sonnet"]), "--restricted", "--safe-mode",
                  "--tools", WEB_ARACLARI, "--allowedTools", WEB_ARACLARI, "--strict-mcp-config",
                  "--disable-slash-commands", "--permission-mode", "dontAsk", "--no-session-persistence",
                  "--system-prompt", sistem, "--output-format", "stream-json", "--verbose"]


def ortam():
    """The settings of a Claude session that started us must not reach the child."""
    yeni = {}
    for ad, deger in os.environ.items():
        if not ad.upper().startswith(("CLAUDE", "ANTHROPIC")):
            yeni[ad] = deger
    yeni["CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC"] = "1"
    yeni["CLAUDE_CODE_MAX_RETRIES"] = "2"
    return yeni


# ---- süreç ----

def surec_ac(parcalar, klasor):
    # stderr is thrown away: a full pipe would stop the process, and everything we need is on stdout
    return subprocess.Popen(parcalar, cwd=klasor, env=ortam(), stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                            stderr=subprocess.DEVNULL, text=True, encoding="utf-8", errors="replace",
                            creationflags=PENCERESIZ)


def istem_yaz(surec, istem):
    try:
        surec.stdin.write(istem)
        surec.stdin.close()
    except (OSError, ValueError):
        pass  # the process ended early: its output says why


def olaylar(surec):
    """stream-json satırları; okunamayan satır atlanır."""
    for satir in surec.stdout:
        try:
            olay = json.loads(satir)
        except ValueError:
            continue
        if isinstance(olay, dict):
            yield olay


def durdur(surec):
    """Süreci çocuklarıyla birlikte kapatır."""
    if surec.poll() is not None:
        return
    try:
        subprocess.run(["taskkill", "/T", "/F", "/PID", str(surec.pid)], capture_output=True,
                       creationflags=PENCERESIZ, timeout=10)
    except (OSError, subprocess.SubprocessError):
        pass
    if surec.poll() is None:
        surec.kill()


# ---- sonuç ----

def hata_kodu(sonuc, hata_adi, sinir_bilgisi):
    """sonuc: result olayı (ya da None). Hata yoksa None, varsa (kod, açılış saati)."""
    if sinir_bilgisi and sinir_bilgisi.get("status") == "rejected":
        if sonuc is None or sonuc.get("is_error"):
            return "sinir", saat_yaz(sinir_bilgisi.get("resetsAt"))
    if sonuc is None:
        return "cevapsiz", None
    if not sonuc.get("is_error"):
        return None
    durum = sonuc.get("api_error_status")
    metin = str(sonuc.get("result", "")).lower()
    if hata_adi == "authentication_failed":
        return "oturum", None
    if hata_adi == "model_not_found":
        return "model", None
    if durum == 529 or hata_adi == "overloaded" or "overloaded" in metin:
        return "mesgul", None
    if durum is None and any(soz in metin for soz in BAGLANTI_SOZLERI):
        return "internet", None
    return "cevapsiz", None


def saat_yaz(an):
    """Epoch seconds -> "14:00" on this computer, or None."""
    try:
        return time.strftime("%H:%M", time.localtime(an)) if an else None
    except (OverflowError, OSError, ValueError, TypeError):
        return None


def doluluk(kullanim, sonuc, model):
    """Bağlamın yüzde kaçı dolu; bilinmiyorsa None. kullanim: son message_delta'nın usage'ı."""
    if not kullanim or not sonuc:
        return None
    turlar = kullanim.get("iterations") or [kullanim]
    son = turlar[-1]
    toplam = 0
    for ad in ("input_tokens", "cache_creation_input_tokens", "cache_read_input_tokens", "output_tokens"):
        toplam += son.get(ad) or 0
    modeller = sonuc.get("modelUsage") or {}
    bilgi = modeller.get(MODELLER.get(model)) or next(iter(modeller.values()), {})
    pencere = bilgi.get("contextWindow")
    if not pencere:
        return None
    return min(100, round(100 * toplam / pencere))


# ---- bağlantı ----

def claude_durumu():
    """{kurulu, bagli, eposta}. E-posta yalnız ekranda gösterilir."""
    durum = {"kurulu": False, "bagli": False, "eposta": ""}
    bas = baslangic()
    if not bas:
        return durum
    durum["kurulu"] = True
    try:
        cevap = subprocess.run(bas + ["auth", "status"], env=ortam(), capture_output=True, text=True,
                               encoding="utf-8", errors="replace", creationflags=PENCERESIZ, timeout=30)
        bilgi = json.loads(cevap.stdout)
        durum["bagli"] = bool(bilgi.get("loggedIn"))
        durum["eposta"] = str(bilgi.get("email") or "")
    except (OSError, ValueError, AttributeError, subprocess.SubprocessError):
        pass
    return durum


def claude_baglan():
    """Görünen bir pencerede giriş açar; süreci verir, claude yoksa None."""
    bas = baslangic()
    if not bas:
        return None
    return subprocess.Popen(bas + ["auth", "login"], env=ortam(), creationflags=YENI_PENCERE)


# ---- oturum kaydı ----

def gecerli_oturum(kimlik):
    try:
        return str(uuid.UUID(kimlik)) == kimlik
    except (ValueError, TypeError, AttributeError):
        return False


def projeler_klasoru():
    return Path.home() / ".claude" / "projects"


def oturum_sil(kimlik):
    """Yalnız bu kimliğin .jsonl dosyasını ve aynı adlı klasörünü siler."""
    if not gecerli_oturum(kimlik):
        return
    kok = projeler_klasoru()
    if not kok.is_dir():
        return
    for proje in kok.iterdir():
        dosya, klasor = proje / (kimlik + ".jsonl"), proje / kimlik
        try:
            if dosya.is_file():
                dosya.unlink()
            if klasor.is_dir():
                shutil.rmtree(klasor)
        except OSError:
            pass
