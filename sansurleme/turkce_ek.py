"""Turkish endings after a name: Ayşe'nin, Mehmet'in, Umut'a. The AI may write a wrong one, because it only sees a label."""
from .kurallar import kucult

EK_TURLERI = {
    "tamlayan": ["in", "ın", "un", "ün", "nin", "nın", "nun", "nün"],
    "yonelme": ["e", "a", "ye", "ya"],
    "belirtme": ["i", "ı", "u", "ü", "yi", "yı", "yu", "yü"],
    "bulunma": ["de", "da", "te", "ta"],
    "ayrilma": ["den", "dan", "ten", "tan"],
    "birliktelik": ["le", "la", "yle", "yla"],
}
UNLULER = "aeıioöuü"
DAR_UNLU = {"a": "ı", "ı": "ı", "e": "i", "i": "i", "o": "u", "u": "u", "ö": "ü", "ü": "ü"}


def ek_duzelt(isim, ek):
    """("Ayşe", "in") -> "nin". An ending that is not in the table stays the same."""
    harfler = [h for h in kucult(isim) if h.isalpha()]
    unluler = [h for h in harfler if h in UNLULER]
    tur = next((ad for ad, ekler in EK_TURLERI.items() if kucult(ek) in ekler), None)
    if not unluler or tur is None:
        return ek
    dar = DAR_UNLU[unluler[-1]]
    genis = "a" if unluler[-1] in "aıou" else "e"
    unlu_ile_biter = harfler[-1] in UNLULER
    sert = "t" if harfler[-1] in "fstkçşhp" else "d"
    yeni = {
        "tamlayan": ("n" if unlu_ile_biter else "") + dar + "n",
        "yonelme": ("y" if unlu_ile_biter else "") + genis,
        "belirtme": ("y" if unlu_ile_biter else "") + dar,
        "bulunma": sert + genis,
        "ayrilma": sert + genis + "n",
        "birliktelik": ("y" if unlu_ile_biter else "") + "l" + genis,
    }[tur]
    return yeni.replace("i", "İ").upper() if ek.isupper() else yeni
