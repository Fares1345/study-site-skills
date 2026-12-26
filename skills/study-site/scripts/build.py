"""Prepares and checks a study site. Run it after every change to the content.
python build.py <site>            slides, traces, evidence marks, then every check
python build.py <site> --check    only the checks
python build.py <site> --accept   also accept removed question ids (students lose progress on those)
Needs: pip install pymupdf pillow"""
import collections, io, json, os, pathlib, re, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
sys.stdout.reconfigure(encoding="utf8")
if len(sys.argv) == 3 and sys.argv[1] == "--worker":  # one program, in its own process and folder
    sys.path.insert(0, sys.argv[2]); import tracer
    job = json.loads(sys.stdin.buffer.read().decode("utf8")); real = sys.stdout
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as d:
        os.chdir(d); r = tracer.grade(job["src"], job["tests"]) if "tests" in job else tracer.run(job["src"], job.get("stdin") or (), job.get("files")); os.chdir("/")
    real.write(json.dumps(r, ensure_ascii=False, default=str)); sys.exit()
if len(sys.argv) < 2: sys.exit(__doc__)
R = pathlib.Path(sys.argv[1]).resolve(); A = R / "app"; D = A / "data"; FLAGS = sys.argv[2:]
rd = lambda f: json.loads((D / f).read_text("utf8"))
def wr(f, x): (D / f).write_text(json.dumps(x, ensure_ascii=False, separators=(",", ":")), "utf8")
K, C = rd("course.json"), rd("content.json"); Q = C["questions"]; bad, warn = [], []
one = lambda x: x[0] if isinstance(x, list) and x else x or ""
units = {u["n"]: u for u in K["units"]}
pdf = lambda n: R / "sources/slides" / f"L{n:02d}.pdf"

def slides():
    try: import pymupdf; from PIL import Image
    except ImportError: warn.append("slides and quotes were not checked: pip install pymupdf pillow"); return None
    docs = {n: pymupdf.open(pdf(n)) for n in units if pdf(n).exists()}
    if "--check" in FLAGS: return docs
    if K.get("slides") is False:  # the owner may not share the slides: no page images, the quotes stay
        for f in (A / "pages").glob("*-*.webp"): f.unlink()
        for u in units.values(): u.pop("pages", None)
        (D / "course.json").write_text(json.dumps(K, ensure_ascii=False, indent=1), "utf8"); print("slides: kept out of the site"); return docs
    (A / "pages").mkdir(exist_ok=True); size = 0
    for n, d in docs.items():
        for i, p in enumerate(d, 1):
            f = A / "pages" / f"{n}-{i}.webp"
            if not f.exists() or f.stat().st_mtime < pdf(n).stat().st_mtime:
                x = p.get_pixmap(matrix=pymupdf.Matrix(1100 / p.rect.width, 1100 / p.rect.width)); Image.frombytes("RGB", (x.width, x.height), x.samples).save(f, quality=62, method=4)
            size += f.stat().st_size
        units[n]["pages"] = len(d)
    if docs: (D / "course.json").write_text(json.dumps(K, ensure_ascii=False, indent=1), "utf8"); print(f"slides: {sum(map(len, docs.values()))} pages, {size // 1024} KB")
    return docs

def work(job):
    try: p = subprocess.run([sys.executable, "-W", "ignore", __file__, "--worker", str(A / "py")], input=json.dumps(job).encode(), capture_output=True, timeout=30)
    except subprocess.TimeoutExpired: return {"fail": "did not stop within 30 seconds"}
    return {"fail": p.stderr.decode("utf8", "replace")[-300:]} if p.returncode else json.loads(p.stdout.decode("utf8"))
def pool(r):
    keep, ix = [], {}
    def put(o):
        s = json.dumps(o, ensure_ascii=False)
        if s not in ix: ix[s] = len(keep); keep.append(o)
        return ix[s]
    for s in r["steps"]:
        s["h"] = {k: put(v) for k, v in s["h"].items()}; s["s"] = [put(f) for f in s["s"]]
        if "f" in s: s["f"] = put(s["f"])
    r["pool"] = keep; return r
def programs():
    T = {}; jobs = [(x, {"src": x["code"], "stdin": x.get("stdin"), "files": x.get("files")}) for x in Q + C.get("demos", []) if x.get("code") and K.get("python") and (x.get("trace") or x.get("kind") == "out" or x in C.get("demos", []))]
    tasks = [(x, {"src": x["sol"], "tests": x["tests"]}) for x in C.get("tasks", [])]
    with ThreadPoolExecutor(4) as ex: done = list(ex.map(lambda j: work(j[1]), jobs)); graded = list(ex.map(lambda j: work(j[1]), tasks))
    norm = lambda s: re.sub(r"\s+", " ", str(s).replace("`", "")).strip()
    for (x, _), r in zip(jobs, done):
        if "fail" in r: bad.append(f"{x['id']}: the code did not run: {r['fail']}"); continue
        if x.get("kind") == "out" and not x.get("noRun"):
            want = norm(one(x["opts"][x["right"]]) if x.get("opts") else one(x.get("answer"))); got = norm(r["out"]); err = r["err"] and r["err"]["t"]
            if want != got and not (err and (err in want or "error" in want.lower())): bad.append(f"{x['id']}: the saved answer is {want!r}, but Python prints {got!r}{' then ' + err if err else ''}")
        if r["cut"]: warn.append(f"{x['id']}: the run was cut at 400 steps")
        if x.get("trace") or x in C.get("demos", []): T[x["id"]] = pool(r)
    for (x, _), r in zip(tasks, graded):
        if "fail" in r or r["err"] or not all(y["ok"] for y in r["rows"]): bad.append(f"task {x['id']}: its own solution fails its tests")
    if "--check" not in FLAGS: wr("traces.json", T)
    print(f"programs run: {len(jobs)}, solutions tested: {len(tasks)}")

flat = lambda s: re.sub(r"[^\w]+", "", s.lower())
def quotes(docs):
    M = {}
    for q in Q:
        f = q.get("from")
        if not f: warn.append(f"{q['id']}: no source slide") if not q.get("exam") else None; continue
        n = f.get("lec", q["lec"]); d = (docs or {}).get(n)
        if d is None: continue
        if not 1 <= f["page"] <= len(d): bad.append(f"{q['id']}: lecture {n} has no slide {f['page']}"); continue
        p = d[f["page"] - 1]; box = p.search_for(f["quote"]) or [r for part in re.split(r"\n|…|\.\.\.", f["quote"]) if len(part.strip()) > 3 for r in p.search_for(part.strip())]
        if box: M[q["id"]] = [[round((r.x0 - 2) / p.rect.width, 4), round(r.y0 / p.rect.height, 4), round((r.width + 4) / p.rect.width, 4), round(r.height / p.rect.height, 4)] for r in box[:8]]
        elif f.get("visual"): warn.append(f"{q['id']}: source is a picture, check slide {f['page']} by eye")
        elif flat(f["quote"]) not in flat(p.get_text()): bad.append(f"{q['id']}: the quote is not on lecture {n}, slide {f['page']}")
    if "--check" not in FLAGS: wr("marks.json", M)
    print(f"quotes marked on slides: {len(M)}")

NEED = {"pick": "i", "cells": "ch", "tab": "hr", "flow": "n", "vs": "c", "path": "r", "ana": "p", "mem": "r", "num": ["lo", "hi"], "venn": ["a", "b", "m", "n", "on", "op", "o"], "rx": "r", "time": "r"}
def content():
    seen, stems, papers = set(), {}, {p["id"]: p for p in K.get("papers", [])}
    for q in Q + C.get("cards", []) + C.get("tasks", []) + C.get("demos", []):
        i = q.get("id")
        if not i or i in seen: bad.append(f"id missing or used twice: {i!r}")
        seen.add(i)
        if q.get("lec") not in units: bad.append(f"{i}: lecture {q.get('lec')!r} is not in course.json")
        if q.get("fold") and q["fold"] not in {f["id"] for f in K.get("folds", [])}: bad.append(f"{i}: unknown fold {q['fold']!r}")
        for b in (q.get("pic") or {}).get("b", []):
            if b.get("k") not in NEED or any(k not in b for k in NEED[b["k"]]): bad.append(f"{i}: picture block {b.get('k')!r} is unknown or incomplete")
        if q.get("pic") and not q["pic"].get("t"): bad.append(f"{i}: picture has no title (t)")
    for q in Q:
        i = q["id"]; o = [one(x) for x in q.get("opts") or []]; k = flat(one(q["q"]) + q.get("code", ""))
        if q["kind"] not in ("mcq", "tf", "out", "open"): bad.append(f"{i}: unknown kind {q['kind']!r}")
        if o:
            if not isinstance(q.get("right"), int) or not 0 <= q["right"] < len(o): bad.append(f"{i}: right answer is not one of the choices"); continue
            if len({x.strip() for x in o}) < len(o): bad.append(f"{i}: two choices are the same")
            if q["kind"] != "tf" and (miss := [j for j in range(len(o)) if j != q["right"] and str(j) not in q.get("wrong", {})]): warn.append(f"{i}: no reason given for wrong choice {', '.join('ABCDEF'[j] for j in miss)}")
            if str(q["right"]) in q.get("wrong", {}): bad.append(f"{i}: `wrong` explains the right answer")
            k += flat("".join(o))
        elif not q.get("answer"): bad.append(f"{i}: open question without an answer")
        if not q.get("why"): bad.append(f"{i}: no explanation (why)")
        if q.get("exam") and q["exam"] not in papers: bad.append(f"{i}: unknown paper {q['exam']!r}")
        if k in stems and not (q.get("exam") and q["exam"] != stems[k].get("exam")): bad.append(f"{i}: same question as {stems[k]['id']}")
        stems.setdefault(k, q)
    ours = [q for q in Q if q.get("opts") and len(q["opts"]) > 2 and not q.get("exam")]
    if len(ours) >= 12:
        pos = collections.Counter(q["right"] for q in ours); top, n = pos.most_common(1)[0]
        if n / len(ours) > .4: warn.append(f"{n} of {len(ours)} right answers are choice {'ABCDEF'[top]}. Spread them out")
        long = sum(len(one(q["opts"][q["right"]])) > 1.15 * max(len(one(x)) for j, x in enumerate(q["opts"]) if j != q["right"]) for q in ours)
        if long / len(ours) > .4: warn.append(f"the right answer is clearly the longest in {long} of {len(ours)} questions, which gives it away")
    for p in papers.values():
        if p.get("pdf") and not (A / "papers" / p["pdf"]).exists(): bad.append(f"paper {p['id']}: app/papers/{p['pdf']} is missing")
    if K.get("demo") and K["demo"] not in {q["id"] for q in Q}: bad.append("course.json: demo is not a question id")
    for n in units:
        if str(n) not in C["lectures"]: bad.append(f"lecture {n}: no summary in content.json")
        if not any(q["lec"] == n for q in Q): warn.append(f"lecture {n}: no questions")
    lock = R / "ids.lock.json"; old = set(json.loads(lock.read_text("utf8"))) if lock.exists() else set(); gone = sorted(old - seen)
    if gone and "--accept" not in FLAGS: bad.append(f"ids disappeared, so students lose that progress: {', '.join(gone[:8])}{' …' if len(gone) > 8 else ''}. Put them back, or run with --accept")
    elif not bad: lock.write_text(json.dumps(sorted(seen)), "utf8")

docs = slides(); programs(); quotes(docs); content()
kinds = collections.Counter(q["kind"] for q in Q); print("questions:", len(Q), dict(kinds), "| by lecture:", dict(sorted(collections.Counter(q["lec"] for q in Q).items())), "| cards:", len(C.get("cards", [])))
for w in warn[:40]: print("  look at:", w)
if len(warn) > 40: print(f"  … and {len(warn) - 40} more")
for b in bad: print("  WRONG:", b)
print("RESULT:", f"{len(bad)} wrong, {len(warn)} to look at" if bad or warn else "all checks passed"); sys.exit(bool(bad))
