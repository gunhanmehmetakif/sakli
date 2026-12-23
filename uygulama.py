"""Desktop window. Start: python uygulama.py (or double click baslat.bat)"""
import ctypes
import json
import os
import sys
import threading
from pathlib import Path

if sys.stdout is None:  # pythonw has no console; some libraries still try to write
    sys.stdout = sys.stderr = open(os.devnull, "w", encoding="utf-8")

SAYFA = Path(__file__).parent / "arayuz" / "index.html"


def olay_kodu(ad, veri):
    """The JavaScript line that calls window.olay. json.dumps escapes the text, so data can never become code."""
    ad, veri = [json.dumps(x).replace("<", "\\u003c") for x in (ad, veri)]
    return f"window.olay && window.olay({ad}, {veri})"


def ana_program():
    import webview
    from api import UYGULAMA_ADI, Api

    webview.settings["OPEN_EXTERNAL_LINKS_IN_BROWSER"] = False
    webview.settings["ALLOW_DOWNLOADS"] = False
    api = Api()
    # The page is served from 127.0.0.1; only the arayuz folder is visible there, not yerel
    pencere = webview.create_window(UYGULAMA_ADI, str(SAYFA), js_api=api, width=1440, height=900, min_size=(1000, 680),
                                    text_select=True)  # the user selects a missed word with the mouse
    kapandi = threading.Event()

    def olay(ad, veri):
        try:
            if not kapandi.is_set():
                pencere.run_js(olay_kodu(ad, veri))
        except Exception:
            pass  # the window closed at this moment

    api._pencere, api._olay = pencere, olay
    pencere.events.closing += kapandi.set
    threading.Thread(target=api._modelleri_yukle, daemon=True).start()
    webview.start()
    kapandi.set()
    api._kapat()
    os._exit(0)  # everything is saved; the normal end of .NET and torch keeps the program in memory for 20 seconds


if __name__ == "__main__":
    try:
        ana_program()
    except Exception as hata:  # without a console the user would see nothing
        ctypes.windll.user32.MessageBoxW(None, f"Program açılamadı ({type(hata).__name__}).\nKurulum: pip install -r requirements.txt", "Hata", 0x10)
