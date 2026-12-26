// Real Python (Pyodide) in a separate thread, so an endless loop never freezes the page.
const CDN = "https://cdn.jsdelivr.net/pyodide/v314.0.8/full/";
let py;
const ready = (async () => {
  const { loadPyodide } = await import(CDN + "pyodide.mjs");
  py = await loadPyodide({ indexURL: CDN });
  for (const n of ["tracer", "why", "rx"]) py.FS.writeFile(`/home/pyodide/${n}.py`, await (await fetch(new URL(`./py/${n}.py`, import.meta.url))).text());
  py.runPython(`
import sys, os, json, shutil
sys.path.insert(0, "/home/pyodide")
import tracer
_n = 0
def _go(job):
    job = json.loads(job)
    global _n
    os.chdir("/"); shutil.rmtree(f"/tmp/w{_n}", ignore_errors=True); _n += 1
    os.makedirs(f"/tmp/w{_n}"); os.chdir(f"/tmp/w{_n}")
    if "logging" in sys.modules:
        import logging
        for h in logging.root.handlers[:]: logging.root.removeHandler(h); h.close()
        logging.root.setLevel(logging.WARNING)
    if "tests" in job: r = tracer.grade(job["src"], job["tests"])
    else: r = tracer.run(job["src"], job.get("stdin") or (), job.get("files"))
    return json.dumps(r, ensure_ascii=False, default=str)
`);
  postMessage({ ready: 1 });
})().catch(e => postMessage({ dead: String(e && e.message || e) }));
onmessage = async e => {
  await ready; if (!py) return;
  const { id, job } = e.data;
  try {
    let note = "";
    try { await py.loadPackagesFromImports(job.src); } catch (x) { note = "pkg"; }
    py.globals.set("_job", JSON.stringify(job));
    postMessage({ id, res: JSON.parse(py.runPython("_go(_job)")), note });
  } catch (x) { postMessage({ id, fail: String(x && x.message || x) }); }
};
