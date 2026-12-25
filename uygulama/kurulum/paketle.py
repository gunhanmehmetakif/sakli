# Builds the setup file: python uygulama/kurulum/paketle.py
# 1) PyInstaller puts Python, the code and the screens into one folder
# 2) Inno Setup turns that folder into cikti/Sakli-Kurulum.exe
import os
import subprocess
import sys
from pathlib import Path

KURULUM = Path(__file__).resolve().parent
UYGULAMA = KURULUM.parent
CIKTI = KURULUM / "cikti"
INNO = Path(os.environ["LOCALAPPDATA"]) / "Programs" / "Inno Setup 6" / "ISCC.exe"
SURUM = "0.1.0"

SANSURLEME = UYGULAMA.parent / "sansurleme"

# Installed on this computer but not used by the program ("kernels" even breaks the packed one)
GEREKSIZ = [
    "tornado", "setuptools", "PIL", "tkinter", "matplotlib", "pandas", "sklearn", "scipy", "IPython",
    "torchvision", "torchaudio", "tensorflow", "cv2", "llvmlite", "numba", "fastapi", "uvicorn", "websockets",
    "starlette", "hf_xet", "librosa", "soundfile", "accelerate", "datasets", "pytest", "kernels",
]
# Loaded by name while the program runs, so PyInstaller cannot see them
GIZLI = [
    "sansurleme.belge", "sansurleme.maskeleme", "sansurleme.yapay_model",
    "transformers.models.bert.modeling_bert", "transformers.models.modernbert.modeling_modernbert",
]


def programi_topla():
    komut = [
        sys.executable, "-m", "PyInstaller", "--noconfirm", "--windowed",
        "--name", "Sakli",
        "--paths", str(UYGULAMA.parent),
        "--icon", str(KURULUM / "sakli.ico"),
        "--add-data", f"{UYGULAMA / 'ekran'};ekran",
        "--add-data", f"{SANSURLEME / 'veri'};sansurleme/veri",
        "--add-data", f"{SANSURLEME / 'modeller'};sansurleme/modeller",
        "--distpath", str(CIKTI / "program"),
        "--workpath", str(CIKTI / "ara"),
        "--specpath", str(CIKTI),
        "--log-level", "ERROR",
    ]
    for ad in GEREKSIZ:
        komut += ["--exclude-module", ad]
    for ad in GIZLI:
        komut += ["--hidden-import", ad]
    subprocess.run(komut + [str(UYGULAMA / "ana.py")], check=True)


def kurulumu_yap():
    subprocess.run([str(INNO), "/Qp", f"/DSurum={SURUM}", str(KURULUM / "sakli.iss")], check=True)


if __name__ == "__main__":
    programi_topla()
    kurulumu_yap()
    dosya = CIKTI / "Sakli-Kurulum.exe"
    print(dosya, round(dosya.stat().st_size / 1024 / 1024, 1), "MB")
