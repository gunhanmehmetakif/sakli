# DİKKAT: büyük indirme, yalnız Wi-Fi. Yarım kalan dosyayı sürdürür, dosyaları tek tek indirir.
# Örnek (final-projesi içinde): bash sansurleme/araclar/model_indir.sh sansurleme/modeller "btniq/kvkk-ner-bert-turkish||btniq-kvkk"
# usage: sirali.sh <modeller dir> <repo|subdir|localname> ...   resumable, one file at a time
D="$1"; shift
for x in "$@"; do IFS='|' read -r repo sub ad <<< "$x"; mkdir -p "$D/$ad"
 for f in $(curl -s "https://huggingface.co/api/models/$repo" | python -I -c "
import sys,json
sub=sys.argv[1]
for s in json.load(sys.stdin)['siblings']:
    n=s['rfilename']
    if sub and not n.startswith(sub+'/'): continue
    r=n[len(sub)+1:] if sub else n
    if '/' in r or r.endswith(('.onnx','.onnx_data','.msgpack','.py','.gitattributes')): continue
    print(r)" "$sub" | tr -d '\r'); do
  case "$f" in pytorch_model.bin) curl -sfI "https://huggingface.co/$repo/resolve/main/${sub:+$sub/}model.safetensors" >/dev/null && continue;; esac
  curl -sSfL --retry 8 --retry-all-errors --retry-delay 2 -C - -o "$D/$ad/$f" "https://huggingface.co/$repo/resolve/main/${sub:+$sub/}$f" || echo "HATA $repo $f"
 done; echo "BİTTİ $ad $(du -sm "$D/$ad" | cut -f1) MB"; done
