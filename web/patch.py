"""Make OpenBar's source build for browsers: python3 patch.py <src/work>."""
import pathlib, re, shutil, sys
here = pathlib.Path(__file__).parent
work = pathlib.Path(sys.argv[1])
shutil.copytree(here / "wsopt", work / "wsopt", dirs_exist_ok=True)
opts = re.compile(r"&websocket\.DialOptions\{(.*?)\}\)", re.S)
n = 0
for f in work.rglob("*.go"):
    if f.name.endswith("_test.go") or "wsopt" in f.parts or "cmd" in f.parts:
        continue
    s = f.read_text()
    if "&websocket.DialOptions{" not in s:
        continue
    def sub(m):
        client = re.search(r"HTTPClient:\s*([\w.]+)", m[1])
        header = re.search(r"HTTPHeader:\s*([\w.]+)", m[1])
        return f"wsopt.New({client[1] if client else 'nil'}, {header[1] if header else 'nil'}))"
    s, k = opts.subn(sub, s)
    n += k
    s = s.replace('\t"github.com/coder/websocket"\n', '\t"candle/wsopt"\n\t"github.com/coder/websocket"\n', 1)
    f.write_text(s)
print(f"patched {n} WebSocket dials")
assert n, "nothing patched: OpenBar's source changed"
