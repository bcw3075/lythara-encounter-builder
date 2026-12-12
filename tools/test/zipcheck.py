"""The released zip matches the tree (0.57.0, EB-16): every file in dist/lythara-encounter-builder.zip equals the repo's copy, and every file the
zip should hold (module.json and everything under scripts/) is in it. Run from the repo root: python3 tools/test/zipcheck.py"""
import hashlib, os, sys, zipfile
ZIP = "dist/lythara-encounter-builder.zip"
want = {"module.json"} | {os.path.join(d, f).replace(os.sep, "/") for d, _, fs in os.walk("scripts") for f in fs}
bad = []
with zipfile.ZipFile(ZIP) as z:
    names = {n for n in z.namelist() if not n.endswith("/")}
    for n in sorted(names):
        if not os.path.isfile(n): bad.append(f"in the zip, not in the tree: {n}"); continue
        if hashlib.sha256(z.read(n)).digest() != hashlib.sha256(open(n, "rb").read()).digest(): bad.append(f"differs from the tree: {n}")
    for n in sorted(want - names): bad.append(f"in the tree, not in the zip: {n}")
print("\n".join(bad) if bad else f"zip matches the tree ({len(names)} files)")
sys.exit(1 if bad else 0)
