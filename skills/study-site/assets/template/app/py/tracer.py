"""Step recorder for the step visualizer.

The same file runs in two places: on a normal Python to prepare the lesson
examples, and inside the browser (Pyodide) for code the student writes.
Each step is the line that has just FINISHED, with memory as it is after it.
"""
import ast
import builtins
import io
import os
import sys
import types

import why

FILE = "<student>"
MAX_STEPS = 400
MAX_OUT = 20000
ATOMS = (int, float, complex, bool, type(None))


class TooLong(BaseException):
    pass


class Out(io.StringIO):
    def write(self, s):
        if self.tell() > MAX_OUT:
            raise TooLong()
        return super().write(s)


def line_info(src):
    """What kind of statement starts on each line, and where its body is."""
    info = {}
    for node in ast.walk(ast.parse(src)):
        if not isinstance(node, (ast.stmt, ast.excepthandler)):
            continue
        d = {"k": type(node).__name__, "end": node.end_lineno}
        if isinstance(node, (ast.If, ast.While)):
            d["end"] = node.test.end_lineno
            d["t"] = ast.unparse(node.test)
        if isinstance(node, ast.For):
            d["end"] = node.iter.end_lineno
            d["v"] = ast.unparse(node.target)
            d["t"] = ast.unparse(node.iter)
        if isinstance(node, ast.With):
            d["end"] = node.items[-1].context_expr.end_lineno
        if isinstance(node, (ast.FunctionDef, ast.ClassDef, ast.AsyncFunctionDef, ast.Try, ast.ExceptHandler)):
            d["end"] = node.lineno
            d["n"] = getattr(node, "name", None)
        if isinstance(node, ast.Assign):
            d["v"] = ", ".join(ast.unparse(t) for t in node.targets)
        if isinstance(node, (ast.AugAssign, ast.AnnAssign)):
            d["v"] = ast.unparse(node.target)
        if isinstance(node, ast.Expr) and isinstance(node.value, ast.Call):
            d["k"] = "Call"
            d["n"] = ast.unparse(node.value.func)
        if hasattr(node, "body") and isinstance(node.body, list) and node.body:
            d["b"] = [node.body[0].lineno, node.body[-1].end_lineno]
        info.setdefault(node.lineno, d)
    return info


class Tracer:
    def __init__(self, stdin=(), files=None):
        self.steps, self.keep, self.ids = [], [], {}
        self.out = Out()
        self.stdin = list(stdin)
        self.frames = []
        self.seen_files = None
        self.last_exc = None
        self.files0 = files or {}
        self.why = why.Why(self)
        self.spans = {}

    # ---- turning live objects into plain data
    def oid(self, o):
        k = id(o)
        if k not in self.ids:
            self.ids[k] = len(self.ids) + 1
            self.keep.append(o)
        return self.ids[k]

    def enc(self, o, heap, depth=0):
        t = type(o)
        if t in (int, float, complex, bool, type(None)):
            return [t.__name__, repr(o)]
        if t in (str, bytes):
            r = repr(o)
            return [t.__name__, r if len(r) < 90 else r[:86] + "…" + r[-1]]
        i = self.oid(o)
        if i in heap:
            return i
        if t in (list, tuple, set, frozenset):
            heap[i] = e = {"k": t.__name__}
            items = list(o)
            if t in (set, frozenset):
                try:
                    items.sort()
                except TypeError:
                    items.sort(key=repr)
            e["v"] = [self.enc(x, heap) for x in items[:24]]
            if len(items) > 24:
                e["more"] = len(items) - 24
        elif isinstance(o, dict):
            heap[i] = e = {"k": "dict"}
            e["v"] = [[self.enc(a, heap), self.enc(b, heap)] for a, b in list(o.items())[:24]]
        elif isinstance(o, types.FunctionType):
            c = o.__code__
            n = c.co_argcount + c.co_kwonlyargcount
            heap[i] = {"k": "fn", "n": o.__name__, "v": ", ".join(c.co_varnames[:n])}
        elif isinstance(o, type) and o.__module__ == "__main__":
            heap[i] = {"k": "class", "n": o.__name__,
                       "v": [k for k, v in vars(o).items() if isinstance(v, (types.FunctionType, staticmethod, classmethod))]}
        elif isinstance(o, io.IOBase):
            heap[i] = e = {"k": "file", "n": str(getattr(o, "name", "")), "mode": str(getattr(o, "mode", ""))}
            try:
                e["pos"] = "closed" if o.closed else o.tell()
            except OSError:
                e["pos"] = "…"
        elif isinstance(o, types.GeneratorType):
            heap[i] = {"k": "gen", "n": o.__name__, "v": "done" if o.gi_frame is None else ("new" if o.gi_frame.f_lasti < 1 or not o.gi_running and o.gi_frame.f_lineno == o.gi_code.co_firstlineno else "paused")}
        elif isinstance(o, BaseException):
            heap[i] = {"k": "exc", "n": t.__name__, "v": str(o)}
        elif t.__module__ == "__main__" and hasattr(o, "__dict__"):
            heap[i] = e = {"k": "obj", "n": t.__name__}
            e["v"] = [[a, self.enc(b, heap)] for a, b in vars(o).items()]
        else:
            name = t.__name__
            if t in (types.BuiltinFunctionType, types.MethodType) or isinstance(o, type):
                return ["other", getattr(o, "__name__", name)]
            return ["other", "<" + name + ">"]
        return i

    def snap(self):
        heap, stack = {}, []
        for f in self.frames:
            fr = f["f"]
            vs = []
            # inside a comprehension, module f_locals holds only the loop variable
            names = {**fr.f_globals, **fr.f_locals} if f["n"] == "Global" else fr.f_locals
            for n, v in list(names.items()):
                if n.startswith("__") or n.startswith("."):
                    continue
                if isinstance(v, types.ModuleType):
                    continue
                vs.append([n, self.enc(v, heap)])
            stack.append({"n": f["n"], "v": vs})
        return stack, heap

    def disk(self):
        d = {}
        try:
            for n in sorted(os.listdir(".")):
                if os.path.isfile(n) and not n.endswith((".db", ".pyc")):
                    with builtins.open(n, "rb") as h:
                        b = h.read(400)
                    try:
                        s = b.decode("utf8")
                        bad = any(ord(c) < 9 for c in s)
                    except UnicodeDecodeError:
                        bad = True
                    d[n] = {"b": list(b)} if bad else {"t": s.replace("\r\n", "\n")}
        except OSError:
            pass
        return d

    def add(self, ev, line, **kw):
        if len(self.steps) >= MAX_STEPS:
            raise TooLong()
        stack, heap = self.snap()
        s = {"e": ev, "l": line, "s": stack, "h": heap, "o": self.out.tell()}
        s.update({k: v for k, v in kw.items() if v is not None})
        if "r" in kw:
            s["r"] = self.enc(kw["r"], heap)
        if self.files0 or self.seen_files:
            d = self.disk()
            s["f"] = d
        F = self.frames[-1]
        hold = ev == "line" and self.spans.get(line) and kw.get("nx") != line and kw.get("nx") in self.spans[line]
        w = None if hold or ev not in ("line", "return", "exc") else self.why.explain(F, ev, line, kw)
        if ev == "return" and len(self.frames) > 1:
            self.frames[-2].setdefault("rets", []).append((F["n"], None, kw["r"]))
        last = self.steps[-1] if self.steps else None
        # a finished call line that changed nothing adds no information
        if ev == "line" and last and last["e"] == "return" and last["o"] == s["o"] and kw.get("was_call"):
            a = [x for x in last["s"][:-1]]
            if a == s["s"]:
                s.pop("was_call", None)
                return
        s.pop("was_call", None)
        if w:
            s["w"] = w
        self.steps.append(s)

    # ---- the hook Python calls on every event
    def trace(self, frame, event, arg):
        if frame.f_code.co_filename != FILE:
            return None
        F = self.frames[-1] if self.frames else None
        if event == "call":
            name = frame.f_code.co_name
            if name == "<module>":
                self.frames.append({"f": frame, "n": "Global", "l": None})
                return self.trace
            caller = F["l"] if F else None
            is_class = frame.f_code.co_flags & 0x2 == 0
            if F:
                F["called"] = True
            self.frames.append({"f": frame, "n": name, "l": None, "cls": is_class})
            if not is_class:
                again = frame.f_lasti > 5 and frame.f_code.co_flags & 0x20 and frame.f_lineno != frame.f_code.co_firstlineno
                self.add("resume" if again else "call", frame.f_lineno, fn=name, at=caller)
                if again:
                    self.frames[-1]["l"] = None
            return self.trace
        if not F or F["f"] is not frame:
            return self.trace
        if event == "line":
            if F["l"] is not None and not F.get("cls") and not F.get("exc"):
                self.add("line", F["l"], nx=frame.f_lineno, was_call=F.pop("called", None))
            F["l"] = frame.f_lineno
            F.pop("called", None)
            F["exc"] = False
        elif event == "exception":
            t, v, _ = arg
            if t in (StopIteration, GeneratorExit):
                return self.trace
            F["exc"] = True
            if self.last_exc is not v:
                self.last_exc = v
                self.add("exc", frame.f_lineno, x=[t.__name__, str(v)])
            else:
                self.add("up", frame.f_lineno, x=[t.__name__, str(v)])
        elif event == "return":
            if F.get("cls"):
                self.frames.pop()
            elif F["n"] == "Global":
                if F["l"] is not None and not F.get("exc"):
                    self.add("line", F["l"], was_call=F.pop("called", None))
            else:
                if not F.get("exc"):
                    gen = frame.f_code.co_flags & 0x20
                    k = self.info.get(F["l"], {}).get("k", "")
                    if F["l"] and arg is None and F["n"][0] != "<" and k not in ("Return", "") and not F.get("just"):
                        self.add("line", F["l"], was_call=F.pop("called", None))
                    yields = gen and arg is not None
                    self.add("yield" if yields else "return", F["l"] or frame.f_lineno, fn=F["n"], r=arg)
                self.frames.pop()
        return self.trace

    def input(self, prompt=""):
        self.out.write(str(prompt))
        if not self.stdin:
            raise EOFError("No input left. Type the values in the input box.")
        v = str(self.stdin.pop(0))
        self.out.write(v + "\n")
        return v


def explain_error(e, src):
    line = None
    if isinstance(e, SyntaxError):
        line = e.lineno
        return {"t": type(e).__name__, "m": e.msg, "l": line, "c": e.offset}
    tb = e.__traceback__
    while tb:
        if tb.tb_frame.f_code.co_filename == FILE:
            line = tb.tb_lineno
        tb = tb.tb_next
    return {"t": type(e).__name__, "m": str(e), "l": line}


def run(src, stdin=(), files=None, trace=True, ns=None):
    """Run student code. Returns steps, output and the error, if any."""
    T = Tracer(stdin, files)
    res = {"src": src, "steps": T.steps, "err": None, "cut": False}
    try:
        info = line_info(src)
        code = compile(src, FILE, "exec")
        T.info = info
        tree = T.why.prepare(src) if trace else None
        if tree:
            try:
                code = compile(tree, FILE, "exec")
            except (SyntaxError, ValueError, TypeError, RecursionError):
                tree = None
        for n in ast.walk(ast.parse(src)):
            if isinstance(n, (ast.Assign, ast.Expr, ast.Return, ast.AugAssign)) and n.end_lineno > n.lineno:
                T.spans.update({i: range(n.lineno, n.end_lineno + 1) for i in range(n.lineno, n.end_lineno + 1)})
    except SyntaxError as e:
        res.update(out="", info={}, err=explain_error(e, src))
        return res
    res["info"] = {str(k): v for k, v in info.items()}
    T.seen_files = "open(" in src or "filename=" in src
    for n, t in (files or {}).items():
        with open(n, "w", encoding="utf8", newline="") as h:
            h.write(t)
    mod = types.ModuleType("__main__")
    g = mod.__dict__
    if ns is not None:
        g = ns
        g["__name__"] = "__main__"
    g["input"] = T.input
    g[why.W] = T.why.note
    old, olde, oldmain, old_input = sys.stdout, sys.stderr, sys.modules.get("__main__"), builtins.input
    sys.stdout = sys.stderr = T.out
    sys.modules["__main__"] = mod
    builtins.input = T.input
    del g["input"]
    try:
        if trace:
            sys.settrace(T.trace)
        exec(code, g)
    except TooLong:
        res["cut"] = True
    except SystemExit:
        pass
    except BaseException as e:
        sys.settrace(None)
        res["err"] = explain_error(e, src)
    finally:
        sys.settrace(None)
        T.why.off = True
        sys.stdout, sys.stderr, builtins.input = old, olde, old_input
        if oldmain is not None:
            sys.modules["__main__"] = oldmain
    res["out"] = T.out.getvalue()
    return res


def grade(src, tests):
    """Runs only the student's own code in their own browser worker, so exec/eval are intended here.

    tests: list of [expression, expected expression]. Used for write-the-code tasks."""
    import copy
    ns = {}
    r = run(src, trace=False, ns=ns)
    if r["err"]:
        return {"err": r["err"], "rows": []}
    rows = []
    for expr, want in tests:
        buf = Out()
        old = sys.stdout
        sys.stdout = buf
        try:
            w = eval(want, {})
            g = eval(expr, ns)
            ok = g == w and type(g) == type(w)
            got = repr(g)
        except BaseException as e:
            ok, got = False, type(e).__name__ + ": " + str(e)
        finally:
            sys.stdout = old
        rows.append({"e": expr, "w": repr(w), "g": got, "ok": ok})
    return {"err": None, "rows": rows}
