"""claude.exe yerine testlerde çalışan betik: kayıtlı akış biçiminde satır basar.

SAHTE_KLASOR içinde senaryo.json (her çağrı için bir olay listesi) okunur, cagrilar.jsonl yazılır.
"""
import json
import os
import sys
import time


def baslangic_olayi():
    return {"type": "system", "subtype": "init"}


def blok(tur="text"):
    return {"type": "stream_event", "parent_tool_use_id": None,
            "event": {"type": "content_block_start", "content_block": {"type": tur}}}


def yazi(metin):
    return {"type": "stream_event", "parent_tool_use_id": None,
            "event": {"type": "content_block_delta", "delta": {"type": "text_delta", "text": metin}}}


def arac(ad, girdi):
    return {"type": "assistant", "message": {"content": [{"type": "tool_use", "name": ad, "input": girdi}]}}


def kullanim(toplam):
    tur = {"input_tokens": 2, "cache_read_input_tokens": toplam - 12, "output_tokens": 10}
    return {"type": "stream_event", "event": {"type": "message_delta", "usage": {"iterations": [tur]}}}


def hata_mesaji(hata, metin):
    return {"type": "assistant", "error": hata, "message": {"content": [{"type": "text", "text": metin}]}}


def sinir(durum, an):
    return {"type": "rate_limit_event", "rate_limit_info": {"status": durum, "resetsAt": an}}


def sonuc(metin="", hatali=False, durum=None, **ek):
    return {"type": "result", "subtype": "success", "is_error": hatali, "api_error_status": durum, "result": metin,
            "modelUsage": {"claude-sonnet-5-6": {"contextWindow": 1000}}, **ek}


def cevap(*parcalar):
    """A whole answer that comes in the given pieces."""
    return [baslangic_olayi(), blok()] + [yazi(p) for p in parcalar] + [kullanim(250), sonuc("".join(parcalar))]


def main():
    klasor = os.environ["SAHTE_KLASOR"]
    if sys.argv[1:] == ["auth", "status"]:
        print(json.dumps({"loggedIn": True, "email": "deneme@ornek.com"}))
        return
    istem = sys.stdin.buffer.read().decode("utf-8")
    kayit = os.path.join(klasor, "cagrilar.jsonl")
    sira = 0
    if os.path.exists(kayit):
        with open(kayit, encoding="utf-8") as f:
            sira = len(f.readlines())
    with open(kayit, "a", encoding="utf-8") as f:
        ayarlar = sorted(ad for ad in os.environ if ad.startswith(("CLAUDE", "ANTHROPIC")))
        f.write(json.dumps({"argv": sys.argv[1:], "istem": istem, "cwd": os.getcwd(), "ortam": ayarlar,
                            "klasorde": sorted(os.listdir("."))}) + "\n")
    with open(os.path.join(klasor, "senaryo.json"), encoding="utf-8") as f:
        senaryo = json.load(f)
    sys.stderr.write("x" * 200_000)  # a full error pipe must not stop us
    for olay in senaryo[min(sira, len(senaryo) - 1)]:
        if "bekle" in olay:
            time.sleep(olay["bekle"])
        else:
            sys.stdout.buffer.write((json.dumps(olay, ensure_ascii=False) + "\n").encode("utf-8"))
            sys.stdout.flush()


if __name__ == "__main__":
    main()
