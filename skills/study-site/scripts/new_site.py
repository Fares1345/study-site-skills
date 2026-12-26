"""Starts a study site from the template.
python new_site.py <folder> --id net101 --code NET101 --title "Computer Networks" [--lang en|ar] [--example]"""
import argparse, html, json, pathlib, re, shutil, sys
sys.stdout.reconfigure(encoding="utf8")
A = pathlib.Path(__file__).resolve().parent.parent / "assets"
p = argparse.ArgumentParser(description=__doc__); p.add_argument("folder"); p.add_argument("--id", required=True); p.add_argument("--code", required=True); p.add_argument("--title", required=True)
p.add_argument("--lang", choices=["en", "ar"], default="en", help="language of the questions; the menu is Arabic either way"); p.add_argument("--example", action="store_true", help="fill it with the small networks example")
o = p.parse_args(); out = pathlib.Path(o.folder).resolve()
if not re.fullmatch(r"[a-z][a-z0-9-]{1,30}", o.id): sys.exit("--id: small letters, digits and - only. It names the saved progress, so it must never change later.")
if not re.fullmatch(r"[A-Za-z0-9 ._-]{1,20}", o.code): sys.exit("--code: letters and digits only, for example NET101")
if out.exists() and any(out.iterdir()): sys.exit(f"{out} is not empty. Choose a new folder.")
shutil.copytree(A / "template", out, dirs_exist_ok=True, ignore=shutil.ignore_patterns("node_modules", "__pycache__"))
for f in out.rglob("*"):
    if f.is_file() and f.suffix in {".js", ".mjs", ".html", ".css", ".json", ".svg"}:
        s = f.read_bytes().decode("utf8"); n = s.replace("__ID__", o.id).replace("__CODE__", o.code).replace("__TITLE__", html.escape(o.title))
        if n != s: f.write_bytes(n.encode("utf8"))
D = out / "app/data"; D.mkdir(exist_ok=True)
for d in ("sources/slides", "sources/papers", "app/papers", "app/pages"): (out / d).mkdir(parents=True, exist_ok=True)
if o.example:
    for f in ("course.json", "content.json"): shutil.copy2(A / "example" / f, D / f)
    for f in (A / "example/sources").glob("*.pdf"): shutil.copy2(f, out / "sources/slides" / f.name)
    c = json.loads((D / "course.json").read_text("utf8")); c.update(id=o.id, code=o.code)
else:
    c = {"id": o.id, "code": o.code, "title": o.title, "lang": o.lang, "exam": "الفاينل", "python": False, "units": [{"n": 1, "title": "Lecture 1"}], "focus": [], "papers": [], "folds": [], "scene": [], "demo": None}
    (D / "content.json").write_text(json.dumps({"lectures": {"1": {"cards": [], "traps": []}}, "questions": [], "cards": [], "tasks": [], "demos": []}, ensure_ascii=False, indent=1), "utf8")
(D / "course.json").write_text(json.dumps(c, ensure_ascii=False, indent=1), "utf8")
print(f"Site ready: {out}\nNext: put the slides in sources/slides as L01.pdf, L02.pdf ... then write app/data, then run build.py")
