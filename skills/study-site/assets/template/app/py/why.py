"""Shows HOW Python got each answer.

The student's code is run once, with every value it uses noted down on the way.
From those real values we build small steps: put the values in, compare, look at
each item, then the result. Nothing is evaluated twice."""
import ast
import builtins
import copy
import operator
import re
import sys
import types

import rx

W = "__w__"
ATOM = (int, float, complex, bool, type(None), str, bytes)
SEQ = (str, list, tuple, range)
OPS = {ast.Add: "+", ast.Sub: "-", ast.Mult: "*", ast.Div: "/", ast.FloorDiv: "//", ast.Mod: "%", ast.Pow: "**", ast.BitAnd: "&", ast.BitOr: "|", ast.BitXor: "^"}
FUN = {ast.Add: operator.add, ast.Sub: operator.sub, ast.Mult: operator.mul, ast.Div: operator.truediv, ast.FloorDiv: operator.floordiv, ast.Mod: operator.mod}
MAXM = 16


def disp(o, d=0):
    t = type(o)
    if t in (str, bytes):
        r = repr(o)
        return r if len(r) < 48 else r[:30] + "…" + r[-9:]
    if t in ATOM:
        return repr(o)
    if t in (list, tuple, set, frozenset):
        if not o:
            return {list: "[]", tuple: "()"}.get(t, "set()")
        if d > 2:
            return "…"
        x = list(o)
        if t in (set, frozenset):
            try:
                x.sort()
            except TypeError:
                x.sort(key=lambda v: disp(v, 3))
        s = ", ".join(disp(v, d + 1) for v in x[:20]) + (", …" if len(x) > 20 else "")
        return "[" + s + "]" if t is list else "(" + s + ("," if len(x) == 1 else "") + ")" if t is tuple else "{" + s + "}"
    if t is dict:
        return "{" + ", ".join(disp(k, d + 1) + ": " + disp(v, d + 1) for k, v in list(o.items())[:12]) + "}" if d <= 2 else "…"
    if t in (type({}.keys()), type({}.values()), type({}.items())):
        return disp(list(o), d)
    if t is range:
        return repr(o)
    if isinstance(o, BaseException):
        return "‹" + t.__name__ + "›"
    return "‹" + str(getattr(t, "__name__", "object")) + "›"


def solid(o):
    """Worth writing in place of a name."""
    return type(o) in ATOM + (list, tuple, set, frozenset, dict, range) and "‹" not in disp(o) and len(disp(o)) < 74


def snap(o, d=0):
    """A picture of the value as it is now. Objects stay themselves; huge collections are not copied."""
    t = type(o)
    if t not in (list, set, dict, tuple) or len(o) > 200 or d > 3:
        return o
    if t is set:
        return set(o)
    return {k: snap(v, d + 1) for k, v in o.items()} if t is dict else t(snap(v, d + 1) for v in o)


def mine(o, d=0):
    """True for objects of the student's own classes, alone or inside a collection.
    Their methods must never be run by the explanation."""
    t = type(o)
    if t in (list, tuple, set, frozenset, dict):
        return d < 4 and len(o) <= 200 and any(mine(x, d + 1) for x in (list(o) + list(o.values()) if t is dict else o))
    return t.__module__ == "__main__"


def pure(x):
    """`self.width` can be read at once; `soup.find(...).text` must wait for the call."""
    while isinstance(x, ast.Attribute):
        x = x.value
    return isinstance(x, ast.Name)


# ---------------------------------------------------------------- noting values down
class Mark(ast.NodeTransformer):
    """Wraps expressions so their value is noted. Line numbers stay the same."""

    def __init__(self):
        self.n, self.nodes = 0, {}

    def number(self, tree):
        def go(x, root, comp):
            if isinstance(x, ast.stmt):
                root, comp = x, None
            x._n, x._root, x._comp = self.n, root, comp
            self.nodes[self.n] = x
            self.n += 1
            if isinstance(x, ast.Lambda):
                go(x.args, root, comp)
                go(x.body, x, None)
                return
            if isinstance(x, (ast.ListComp, ast.SetComp, ast.DictComp)):
                for i, g in enumerate(x.generators):
                    go(g.target, root, x)
                    go(g.iter, root, x if i else comp)
                    for c in g.ifs:
                        go(c, root, x)
                for k in ("elt", "key", "value"):
                    if hasattr(x, k):
                        go(getattr(x, k), root, x)
                return
            for c in ast.iter_child_nodes(x):
                go(c, root, comp)
        go(tree, None, None)

    def wrap(self, x, new, how="v"):
        return ast.copy_location(ast.Call(func=ast.copy_location(ast.Name(W, ast.Load()), x), args=[ast.copy_location(ast.Constant(x._n), x), ast.copy_location(ast.Constant(how), x)] + new, keywords=[]), x)

    def plain(self, x):
        return self.generic_visit(x)

    def visit_Call(self, x):
        f = x.func
        if isinstance(f, ast.Attribute):
            f.value = self.visit(f.value)
        elif not isinstance(f, ast.Name):
            x.func = self.visit(f)
        x.args = [self.visit(a) for a in x.args]
        for k in x.keywords:
            k.value = self.visit(k.value)
        return x if isinstance(f, ast.Name) and f.id in ("super", "locals", "globals") else self.wrap(x, [x])

    def load(self, x):
        self.generic_visit(x)
        return self.wrap(x, [x]) if isinstance(getattr(x, "ctx", ast.Load()), ast.Load) else x

    visit_Name = visit_Attribute = visit_Subscript = visit_BinOp = visit_Compare = visit_BoolOp = visit_IfExp = visit_JoinedStr = load

    def visit_UnaryOp(self, x):
        return x if isinstance(x.operand, ast.Constant) else self.load(x)

    def visit_FormattedValue(self, x):
        x.value = self.visit(x.value)
        return x

    def comp(self, x):
        for g in x.generators:
            g.iter = self.wrap(g.target, [self.visit(g.iter)], "it")
            g.ifs = [self.visit(c) for c in g.ifs]
        for k in ("elt", "key", "value"):
            if hasattr(x, k):
                e = getattr(x, k)
                setattr(x, k, self.wrap(e, [self.visit(e)], "elt"))
        return self.wrap(x, [x])

    visit_ListComp = visit_SetComp = visit_DictComp = comp

    def visit_GeneratorExp(self, x):
        return x

    def visit_AugAssign(self, x):
        simple = all(isinstance(n, (ast.Name, ast.Attribute, ast.Constant, ast.Subscript, ast.expr_context)) for n in ast.walk(x.target))
        t = copy.deepcopy(x.target)
        x.value = self.visit(x.value)
        if simple:
            for n in ast.walk(t):
                if hasattr(n, "ctx"):
                    n.ctx = ast.Load()
            x.value = self.wrap(x, [t, x.value], "aug")
        return x

    def func(self, x):
        x.body = [self.visit(s) for s in x.body]
        return x

    visit_FunctionDef = visit_AsyncFunctionDef = visit_ClassDef = func

    def visit_AnnAssign(self, x):
        if x.value:
            x.value = self.visit(x.value)
        return x

    def visit_Match(self, x):
        return x

    visit_Delete = visit_Global = visit_Nonlocal = visit_Import = visit_ImportFrom = visit_Match


class Why:
    def __init__(self, tracer):
        self.T, self.nodes, self.off = tracer, {}, False

    def prepare(self, src):
        """The tree to run, or None when it can't be prepared."""
        try:
            m = Mark()
            m.number(ast.parse(src))
            self.nodes = m.nodes
            return ast.fix_missing_locations(m.visit(copy.deepcopy(ast.parse(src)) if not m.nodes else copy.deepcopy(m.nodes[0])))
        except (RecursionError, AttributeError, TypeError, ValueError):
            return None

    def frame(self, f):
        for F in reversed(self.T.frames):
            if F["f"] is f:
                return F

    def note(self, n, how, *v):
        """This is the function the marked code calls. It always hands the value back."""
        if how == "it":
            return self.items(n, v[0], sys._getframe(1))
        if not self.off:
            try:
                f = sys._getframe(1)
                F = self.frame(f)
                if F and not F.get("cls"):
                    x = self.nodes[n]
                    far = type(x) is ast.Name and F["n"] != "Global" and x.id not in f.f_locals
                    F.setdefault("ev", []).append((x, how, snap(v[0]), snap(v[-1]), far))
            except Exception:
                pass
        return v[-1]

    def items(self, n, it, f):
        x, F = self.nodes[n], self.frame(f)
        view = snap(it) if type(it) in SEQ + (dict,) else None
        for i, v in enumerate(it):
            if F and not self.off:
                F.setdefault("ev", []).append((x, "item", v, (i, view), False))
            yield v

    # ------------------------------------------------------------ building the steps
    def explain(self, F, ev, line, kw):
        """Small steps for the line that just finished, or None."""
        try:
            got = F.pop("ev", [])
            rets = F.pop("rets", [])
            out = Build(self, F, rets, "x" in kw)
            roots = []
            for e in got:
                if not roots or roots[-1][0] is not e[0]._root:
                    roots.append((e[0]._root, []))
                roots[-1][1].append(e)
            for r, es in roots:
                if isinstance(r, ast.For):
                    for e in es:
                        if e[0] is r.iter:
                            F.setdefault("last", {})[r.lineno] = e[3]
                out.root(r, es)
            if ev == "line" and self.T.info.get(line, {}).get("k") == "For":
                out.loop(line, kw.get("nx"))
            return out.done()
        except Exception:
            if DEBUG:
                raise
            return None


import os
DEBUG = int(os.environ.get("WHY_DEBUG") or 0)


def nth(i):
    return f"index {i}", f"الفهرس {i}"


def tick(s):
    return "`" + str(s).replace("`", "'") + "`"


def many(a, ar=False):
    a = list(a)
    if ar:
        return " و".join(a)
    return a[0] if len(a) == 1 else ", ".join(a[:-1]) + " and " + a[-1]


class Build:
    def __init__(self, why, F, rets, broke):
        self.why, self.F, self.rets, self.broke = why, F, rets, broke
        self.vis, self.m, self.x, self.real = [], [], None, False
        self.vals, self.cur = {}, None

    # ---- one small step
    def add(self, en, ar, v=None, h=None, o=None, p=None, real=True):
        s = {"e": en, "a": ar}
        if self.x:
            s["x"] = self.x
        if v is not None:
            if not self.vis or self.vis[-1] != v:
                self.vis.append(v)
            s["v"] = len(self.vis) - 1
        if h:
            s["h"] = h
        if o is not None:
            s["o"] = o if len(o) < 160 else o[:150] + "…"
        if p is not None:
            s["p"] = p
        self.m.append(s)
        self.real |= real

    def done(self):
        if not self.real or not self.m:
            return None
        m = self.m if len(self.m) <= MAXM else self.m[:MAXM - 1] + self.m[-1:]
        return {"v": self.vis, "m": m} if self.vis else {"m": m}

    def cells(self, o):
        t = type(o)
        if t is str:
            return {"c": list(o[:60]), "s": 1}
        if t is dict:
            return {"c": [disp(k) for k in list(o)[:24]], "n": 1}
        if t in (set, frozenset):
            return {"c": disp(o)[1:-1].split(", ") if all(type(x) in (int, float, str) and ", " not in str(x) for x in o) else [disp(x) for x in o], "n": 1}
        return {"c": [disp(x) for x in list(o)[:24]]}

    # ---- the statement written again with values in place of names
    def show(self, mark=None):
        vals = self.vals

        class Put(ast.NodeTransformer):
            def visit(s, x):
                n = getattr(x, "_n", None)
                if n in vals:
                    t = vals[n]
                    return ast.Name("\x01" + t + "\x02" if mark and n in mark else t, ast.Load())
                return s.generic_visit(x)
        r = self.cur
        if isinstance(r, (ast.If, ast.While)):
            r = r.test
        elif isinstance(r, ast.Lambda):
            r = r.body
        elif isinstance(r, ast.For):
            r = r.iter
        elif isinstance(r, ast.AugAssign) and r._n in vals:
            t = ast.unparse(r.target) + " = "
            return t + vals[r._n]
        elif isinstance(r, ast.With):
            r = r.items[0].context_expr
        if isinstance(r, ast.JoinedStr) or any(isinstance(n, ast.JoinedStr) for n in ast.walk(r)):
            # values inside an f-string are written plainly
            r = copy.deepcopy(r)
            for j in ast.walk(r):
                if isinstance(j, ast.JoinedStr) and j._n not in vals:
                    j.values = [ast.Constant("\x01" + str(vals.get(("f", p.value._n), vals[p.value._n])) + "\x02") if isinstance(p, ast.FormattedValue) and getattr(p.value, "_n", None) in vals else p for p in j.values]
            s = ast.unparse(Put().visit(r))
            return s.replace("\\x01", "\x01").replace("\\x02", "\x02")
        s = ast.unparse(Put().visit(copy.deepcopy(r)))
        return s if len(s) < 230 else s[:220] + "…"

    # ---- a whole statement
    def root(self, r, es):
        if isinstance(r, (ast.FunctionDef, ast.AsyncFunctionDef, ast.ClassDef, ast.Module, ast.Try)):
            return
        self.cur, self.vals = r, {}
        self.x = self.show()
        self.args, last = {}, None
        self.obj = {}
        out = [e for e in es if e[0]._comp is None or e[1] == "v" and isinstance(e[0], (ast.ListComp, ast.SetComp, ast.DictComp)) and e[0]._comp is None]
        names = []
        for x, how, a, b, far in out:
            if type(x) is ast.Call and not self.known(x):
                break
            if type(x) in (ast.Name, ast.Attribute) and pure(x):
                names.append((x, b, far))
        early = {id(n[0]) for n in names}
        if any(type(e[0]) not in (ast.Name, ast.Attribute) for e in out) or self.broke:
            self.put(names)
        for e in es:
            x, how, a, b, far = e
            if x._comp is not None and not (how == "v" and x is x._comp):
                self.inside(e)
                continue
            self.obj[x._n] = b
            if type(x) in (ast.Name, ast.Attribute):
                if not pure(x):
                    if solid(b):
                        self.attr(x, b)
                        self.value(x, b)
                        self.m[-1]["x"] = self.show({x._n})
                        self.x = self.m[-1]["x"].replace("\x01", "").replace("\x02", "")
                elif id(x) not in early:
                    self.put([(x, b, far)])
                continue
            if how == "aug":
                self.aug(x, a, b)
                continue
            before = len(self.m)
            try:
                self.op(x, b)
            except (KeyError, TypeError, IndexError, ValueError, rx.No):
                if DEBUG == 2:
                    raise
                del self.m[before:]
            self.value(x, b)
            new = self.show({x._n})
            if len(self.m) > before:
                self.m[-1]["x"] = new
            self.x = new.replace("\x01", "").replace("\x02", "")

        if self.broke:
            self.why_not()

    def why_not(self):
        """The operation that failed has its inputs but no result."""
        for x in reversed(list(ast.walk(self.cur))):
            if getattr(x, "_n", None) in self.obj or getattr(x, "_comp", None) is not None:
                continue
            try:
                if type(x) is ast.Subscript and not isinstance(x.slice, ast.Slice):
                    o, i = self.val(x.value), self.val(x.slice)
                    if type(o) is dict and not mine(i) and not mine(o) and i not in o:
                        return self.add(f"The keys are {tick(disp(list(o)))}. {tick(disp(i))} is not one of them.", f"المفاتيح هي {tick(disp(list(o)))}. و{tick(disp(i))} مو منها.", self.cells(o), [[0, len(o), "no"]])
                    if type(o) in SEQ and type(i) is int and not -len(o) <= i < len(o):
                        return self.add(f"There are {len(o)} items, so the last index is {len(o) - 1}. Index {i} does not exist.", f"العدد {len(o)}، فآخر فهرس هو {len(o) - 1}. والفهرس {i} مو موجود.", self.cells(o), [[0, len(o), "old"]])
                    if type(o) in (tuple, str) and isinstance(x.ctx, ast.Store):
                        n = type(o).__name__
                        return self.add(f"This is a {tick(n)}, and the items of a {tick(n)} can't be changed.", f"هذا {tick(n)}، وعناصره ما تتغير.", self.cells(o), [[i, i + 1, "no"]])
                if type(x) is ast.BinOp:
                    a, b = self.val(x.left), self.val(x.right)
                    if type(x.op) in (ast.Div, ast.FloorDiv, ast.Mod) and b == 0:
                        return self.add(f"{tick(disp(a))} divided by `0` has no answer, so Python raises an error.", f"قسمة {tick(disp(a))} على `0` ما لها جواب، فبايثون يعطي خطأ.")
                    if type(a) is not type(b):
                        return self.add(f"{tick(disp(a))} is a {tick(type(a).__name__)} and {tick(disp(b))} is a {tick(type(b).__name__)}. `{OPS.get(type(x.op), '')}` can't mix them.", f"{tick(disp(a))} نوعه {tick(type(a).__name__)} و{tick(disp(b))} نوعه {tick(type(b).__name__)}. و`{OPS.get(type(x.op), '')}` ما تخلط بينهم.")
                if type(x) is ast.Call and isinstance(x.func, ast.Attribute) and x.func.attr == "remove":
                    o, i = self.val(x.func.value), self.val(x.args[0])
                    if not mine(o) and not mine(i) and i not in o:
                        return self.add(f"`remove` looks for {tick(disp(i))}, but it is not there.", f"`remove` تدوّر {tick(disp(i))}، لكنه مو موجود.", self.cells(o), [[0, len(o), "no"]])
                if type(x) is ast.Call and isinstance(x.func, ast.Name) and x.func.id in ("int", "float") and type(self.val(x.args[0])) is str:
                    v = self.val(x.args[0])
                    return self.add(f"{tick(disp(v))} is not written as {'a whole number' if x.func.id == 'int' else 'a number'}, so it can't be turned into one.", f"{tick(disp(v))} مو مكتوب كرقم {'صحيح' if x.func.id == 'int' else ''}، فما ينقلب رقم.")
            except (KeyError, TypeError, IndexError):
                continue

    def value(self, x, v):
        t = disp(v)
        if type(x) is ast.Call and isinstance(self.cur, ast.Expr) and self.cur.value is x:
            return
        if "‹" in t:
            return
        self.vals[x._n] = t
        if type(v) is str:
            self.vals[("f", x._n)] = v

    def known(self, x):
        """False for functions the student wrote: they have their own steps."""
        f = x.func
        return isinstance(f, ast.Attribute) or hasattr(builtins, getattr(f, "id", ""))

    def parent(self, x):
        for y in ast.walk(self.cur):
            for c in ast.iter_child_nodes(y):
                if c is x:
                    return y

    def put(self, names):
        use, seen, far = set(), [], []
        for x, v, f in names:
            p = self.parent(x)
            if isinstance(p, ast.Attribute) and type(v) is not str or isinstance(p, ast.Subscript) and p.value is x or not solid(v):
                continue
            if isinstance(p, (ast.Assign, ast.Expr, ast.Return, ast.For)):
                continue
            if type(x) is ast.Attribute and type(v) not in ATOM:
                continue
            self.vals[x._n] = disp(v)
            if type(v) is str:
                self.vals[("f", x._n)] = v
            use.add(x._n)
            k = (ast.unparse(x), disp(v))
            if k not in seen:
                seen.append(k)
            if f:
                far.append(x.id)
        if not use:
            return
        en = "Put the values in: " + many(f"{tick(a)} is {tick(b)}" for a, b in seen) + "."
        ar = "نحط القيم مكان الأسماء: " + many((f"{tick(a)} = {tick(b)}" for a, b in seen), True) + "."
        if far:
            f = many(dict.fromkeys(tick(a) for a in far))
            en += f" There is no {f} inside the function, so Python takes the global one."
            ar += f" ما فيه {many(dict.fromkeys(tick(a) for a in far), True)} داخل الدالة، فبايثون ياخذ المتغير العام."
        self.x = self.show(use)
        self.add(en, ar, real=self.broke or isinstance(self.cur, (ast.If, ast.While)))
        self.x = self.x.replace("\x01", "").replace("\x02", "")

    def attr(self, x, v):
        if x.attr != "text" or type(v) is not str:
            self.add(f"`.{x.attr}` of that object is {tick(disp(v))}.", f"`.{x.attr}` حق هذا الكائن {tick(disp(v))}.")
        else:
            self.add(f"`.text` takes only the words between the tags: {tick(disp(v))}.", f"`.text` تاخذ بس الكلام اللي بين الوسمين: {tick(disp(v))}.")

    def aug(self, x, a, b):
        op, t = OPS.get(type(x.op), "?"), ast.unparse(x.target)
        if type(x.op) not in FUN or type(a) not in (int, float, str) or type(b) not in (int, float, str):
            return
        r = FUN[type(x.op)](a, b)
        if len(disp(r)) > 74:
            return
        self.vals[x._n] = f"\x01{disp(a)}\x02 {op} {disp(b)}"
        self.x = self.show()
        self.add(f"`{op}=` starts from the old value: {tick(t)} was {tick(disp(a))}.", f"`{op}=` تبدأ من القيمة القديمة: {tick(t)} كانت {tick(disp(a))}.")
        self.vals[x._n] = "\x01" + disp(r) + "\x02"
        self.x = self.show()
        e, ar, *_ = self.math(type(x.op), a, b, r)
        self.add(e, ar)

    # ---- operators
    def math(self, op, a, b, r):
        A, B, R = tick(disp(a)), tick(disp(b)), tick(disp(r))
        s = OPS.get(op, "?")
        both = f"`{disp(a)} {s} {disp(b)}`"
        if op is ast.Add and type(a) is str:
            return f"`+` between texts glues them: {R}.", f"`+` بين نصين تلصقهم: {R}."
        if op is ast.Add and type(a) in (list, tuple):
            return f"`+` puts the second one after the first: {R}.", f"`+` تحط الثانية بعد الأولى: {R}."
        if op is ast.Mult and (type(a) in (str, list, tuple) or type(b) in (str, list, tuple)):
            w, n = (a, b) if type(b) is int else (b, a)
            return f"{tick(disp(w))} is repeated {n} times: {R}.", f"نكرر {tick(disp(w))} عدد {n} مرات: {R}."
        if op is ast.Mod and type(a) is not str:
            if type(a) is int and type(b) is int:
                return f"`%` is the remainder: {a} = {b} × {a // b} + {r}, so {r} is left.", f"`%` باقي القسمة: {a} = {b} × {a // b} + {r}، فالباقي {r}."
            return f"`%` is the remainder: {R}.", f"`%` باقي القسمة: {R}."
        if op is ast.FloorDiv:
            return f"`//` divides and rounds down: {a} ÷ {b} = {a / b:.4g}, so {R}.", f"`//` تقسم وتنزل لأقرب عدد صحيح تحت: {a} ÷ {b} = {a / b:.4g} فتصير {R}."
        if op is ast.Div:
            return f"{both} is {R}. `/` always gives a float.", f"{both} تطلع {R}. و `/` دايم تعطي float."
        if op is ast.Pow:
            return f"`**` is power: {both} is {R}.", f"`**` أُس: {both} تطلع {R}."
        return f"{both} is {R}.", f"{both} تطلع {R}."

    def op(self, x, v):
        g = lambda n: self.val(n)
        t = type(x)
        if t is ast.Compare and any(mine(self.val(n)) for n in [x.left] + x.comparators):
            if isinstance(x.ops[0], (ast.Eq, ast.NotEq)):
                self.add(f"These are objects, so their class decides if they are equal. The answer is {tick(disp(v))}.", f"هذي كائنات، فالكلاس حقها يقرر إذا متساوية. الجواب {tick(disp(v))}.")
            return
        if t is ast.IfExp and mine(g(x.test)):
            return
        if t is ast.BinOp:
            a, b = g(x.left), g(x.right)
            if type(a) in (set, frozenset) and type(b) in (set, frozenset):
                return self.sets(OPS[type(x.op)], a, b, v)
            return self.add(*self.math(type(x.op), a, b, v))
        if t is ast.Compare:
            return self.compare(x, v)
        if t is ast.BoolOp:
            return self.logic(x, v)
        if t is ast.UnaryOp:
            if isinstance(x.op, ast.Not):
                return self.add(f"`not` flips it: {tick(v)}.", f"`not` تعكسها: {tick(v)}.")
            return self.add(f"The value is {tick(disp(v))}.", f"القيمة {tick(disp(v))}.")
        if t is ast.IfExp:
            c = bool(g(x.test))
            return self.add(f"The condition is {tick(c)}, so take the side {'before `if`' if c else 'after `else`'}.", f"الشرط {tick(c)}، فناخذ اللي {'قبل `if`' if c else 'بعد `else`'}.")
        if t is ast.JoinedStr:
            return self.add("Every `{}` is swapped for its value.", "كل `{}` ينحط مكانها قيمتها.")
        if t is ast.Subscript:
            return self.index(x, v)
        if t in (ast.ListComp, ast.SetComp, ast.DictComp):
            if self.F.get("comp", {}).pop(x._n, None) is not None:
                self.add(f"No items left. The result is {tick(disp(v))}.", f"خلصت العناصر. النتيجة {tick(disp(v))}.")
            return
        if t is ast.Call:
            return self.call(x, v)

    def val(self, n):
        if isinstance(n, ast.Constant):
            return n.value
        if getattr(n, "_n", None) in self.obj:
            return self.obj[n._n]
        if isinstance(n, ast.UnaryOp) and isinstance(n.operand, ast.Constant):
            return -n.operand.value if isinstance(n.op, ast.USub) else (_ for _ in ()).throw(KeyError)
        if isinstance(n, (ast.List, ast.Tuple, ast.Set)):
            return {ast.List: list, ast.Tuple: tuple, ast.Set: set}[type(n)](self.val(e) for e in n.elts)
        if isinstance(n, ast.Dict):
            return {self.val(k): self.val(e) for k, e in zip(n.keys, n.values)}
        raise KeyError(ast.dump(n))

    def logic(self, x, v):
        a = isinstance(x.op, ast.And)
        w = "and" if a else "or"
        got = []
        for y in x.values:
            try:
                got.append(self.val(y))
            except KeyError:
                break
        if len(got) < len(x.values):
            side, sar = (tick(disp(got[-1])),) * 2
            self.add(f"`{w}`: the left side is {side}, and that settles it. Python never looks at the rest.", f"`{w}`: الطرف الأول {sar} وهذا يكفي، فبايثون ما يشوف الباقي.")
        elif a:
            self.add(f"`and` needs every side to be true. Here the answer is {tick(disp(v))}.", f"`and` تحتاج كل الأطراف صح. هنا الجواب {tick(disp(v))}.")
        else:
            self.add(f"`or` needs just one true side. Here the answer is {tick(disp(v))}.", f"`or` يكفيها طرف واحد صح. هنا الجواب {tick(disp(v))}.")

    def compare(self, x, v):
        if len(x.ops) > 1:
            return self.add(f"Every comparison in the chain must be true: {tick(v)}.", f"لازم كل مقارنة في السلسلة تصح: {tick(v)}.")
        a, b, op = self.val(x.left), self.val(x.comparators[0]), type(x.ops[0])
        A, B = tick(disp(a)), tick(disp(b))
        yes, yar = ("Yes, `True`.", "إيه، `True`.") if v else ("No, `False`.", "لا، `False`.")
        if op in (ast.In, ast.NotIn):
            return self.member(a, b, op is ast.NotIn, v)
        if op in (ast.Is, ast.IsNot):
            n = "not " if op is ast.IsNot else ""
            return self.add(f"`is {n[:-1]}`".replace(" `", "`") + f" asks about the object itself, not its value. {yes}", f"`is` تسأل: هل هو نفس الكائن؟ مو بس نفس القيمة. {yar}")
        if op in (ast.Eq, ast.NotEq):
            q, qa = ("equal to", "يساوي") if op is ast.Eq else ("different from", "يختلف عن")
            if type(a) is str and type(b) is str and a != b and a and b and max(len(a), len(b)) > 1:
                i = next((i for i, (p, q2) in enumerate(zip(a, b)) if p != q2), None)
                if i is not None and max(len(a), len(b)) <= 40:
                    return self.add(f"Compare letter by letter. At index {i}, {tick(a[i])} is not {tick(b[i])}, so they differ. {yes}", f"نقارن حرف حرف. عند الفهرس {i}، {tick(a[i])} غير {tick(b[i])}، فالنصين مختلفين. {yar}", {"c": list(a), "s": 1}, [[0, i, "yes"], [i, i + 1, "no"]])
            if type(a) is not type(b) and type(a) in (int, float, str) and str in (type(a), type(b)):
                return self.add(f"One is a text and the other is a number, so they are never equal. {yes}", f"واحد نص والثاني رقم، فما يتساوون أبدًا. {yar}")
            m, ma = ("", "")
            if type(a) is type(b) and type(a) in (list, tuple):
                m, ma = " The order counts.", " والترتيب مهم."
            elif type(a) is type(b) and type(a) in (set, dict):
                m, ma = " The order does not count.", " والترتيب ما يهم."
            return self.add(f"Is {A} {q} {B}?{m} {yes}", f"هل {A} {qa} {B}؟{ma} {yar}")
        w = {ast.Lt: ("less than", "أصغر من"), ast.LtE: ("less than or equal to", "أصغر من أو يساوي"), ast.Gt: ("greater than", "أكبر من"), ast.GtE: ("greater than or equal to", "أكبر من أو يساوي")}[op]
        if type(a) is str and type(b) is str:
            i = next((i for i, (p, q) in enumerate(zip(a, b)) if p != q), None)
            if i is None and a != b:
                n = tick(disp(min(a, b, key=len)))
                return self.add(f"The letters are the same until {n} ends. The shorter text counts as smaller. {yes}", f"الحروف نفسها لين يخلص {n}. والنص الأقصر يعتبر أصغر. {yar}")
            if i is not None:
                return self.add(f"Texts are compared by letter codes: {tick(a[i])} is {ord(a[i])} and {tick(b[i])} is {ord(b[i])}. {yes}", f"النصوص تتقارن بأكواد الحروف: {tick(a[i])} كوده {ord(a[i])} و{tick(b[i])} كوده {ord(b[i])}. {yar}")
        return self.add(f"Is {A} {w[0]} {B}? {yes}", f"هل {A} {w[1]} {B}؟ {yar}")

    def member(self, a, b, neg, v):
        A = tick(disp(a))
        n, na = (" `not in` flips it, so the answer is " + tick(v) + ".", " و`not in` تعكسها، فالجواب " + tick(v) + ".") if neg else (f" The answer is {tick(v)}.", f" الجواب {tick(v)}.")
        hit = v != neg
        if type(b) is str:
            i = b.find(a)
            return self.add(f"Look for {A} inside the text. " + (f"It is there, at index {i}." if hit else "It is not there.") + n, f"ندوّر {A} داخل النص. " + (f"موجود عند الفهرس {i}." if hit else "مو موجود.") + na, self.cells(b), [[i, i + len(a), "yes"]] if hit else [[0, min(len(b), 60), "no"]])
        if type(b) is range:
            return self.add(f"{tick(b)} holds {tick(disp(list(b)))}." + (f" {A} is one of them." if hit else f" {A} is not one of them.") + n, f"{tick(b)} فيها {tick(disp(list(b)))}." + (f" و{A} منها." if hit else f" و{A} مو منها.") + na, self.cells(list(b)), [[list(b).index(a), list(b).index(a) + 1, "yes"]] if hit and len(b) < 24 else None)
        if type(b) in (set, frozenset, dict):
            c = self.cells(b)
            i = c["c"].index(disp(a)) if hit and disp(a) in c["c"] else None
            w, wa = ("keys", "المفاتيح") if type(b) is dict else ("items", "العناصر")
            return self.add(f"Look at the {w}. " + (f"{A} is there." if hit else f"{A} is not there.") + n, f"نشوف {wa}. " + (f"{A} موجود." if hit else f"{A} مو موجود.") + na, c, [[i, i + 1, "yes"]] if i is not None else None)
        if type(b) in (list, tuple):
            i = list(b).index(a) if hit else len(b)
            return self.add(f"Compare {A} with each item from the left. " + (f"It matches at index {i}." if hit else "None of them match.") + n, f"نقارن {A} مع كل عنصر من اليسار. " + (f"تطابق عند الفهرس {i}." if hit else "ولا واحد تطابق.") + na, self.cells(b), [[0, i, "no"], [i, i + 1, "yes"]] if hit else [[0, len(b), "no"]])
        self.add("The answer is " + tick(v) + ".", "الجواب " + tick(v) + ".")

    def sets(self, op, a, b, v):
        every = a | b
        if len(every) > 9:
            return self.add(f"The result is {tick(disp(v))}.", f"النتيجة {tick(disp(v))}.")
        c = self.cells(every)
        order = sorted(every, key=lambda q: c["c"].index(disp(q)))
        rule = {"&": ("`&` keeps what is in both sets.", "`&` تاخذ الموجود في المجموعتين."), "|": ("`|` keeps everything from both, once.", "`|` تاخذ كل شيء من الثنتين بدون تكرار."), "-": ("`-` keeps what is in the first and not in the second.", "`-` تاخذ اللي في الأولى ومو في الثانية."), "^": ("`^` keeps what is in only one of them.", "`^` تاخذ اللي في وحدة منهم بس.")}[op]
        self.add(rule[0] + f" First: {tick(disp(a))}, second: {tick(disp(b))}.", rule[1] + f" الأولى: {tick(disp(a))} والثانية: {tick(disp(b))}.", c)
        h, keep = [], []
        where = lambda q: (q in a, q in b)
        for f in ((True, False), (True, True), (False, True)):
            g = [q for q in order if where(q) == f]
            if not g:
                continue
            ok = g[0] in v
            keep += g if ok else []
            h = h + [[order.index(q), order.index(q) + 1, "yes" if ok else "no"] for q in g]
            w = {(True, True): ("in both", "في الثنتين"), (True, False): ("only in the first", "في الأولى بس"), (False, True): ("only in the second", "في الثانية بس")}[f]
            l, one = [tick(disp(q)) for q in g], len(g) == 1
            self.add(f"{many(l)} {'is' if one else 'are'} {w[0]}: " + ("keep " if ok else "leave ") + ("it" if one else "them") + ("." if ok else " out."), f"{many(l, True)} {w[1]}: " + (("ناخذه." if one else "ناخذهم.") if ok else ("نتركه." if one else "نتركهم.")), c, h, disp(set(keep)))

    # ---- places and slices
    def index(self, x, v):
        o = self.val(x.value)
        if isinstance(x.slice, ast.Slice):
            if type(o) not in SEQ or len(o) > 40:
                return self.add(f"The slice gives {tick(disp(v))}.", f"القص يعطي {tick(disp(v))}.")
            s = [None if q is None else self.val(q) for q in (x.slice.lower, x.slice.upper, x.slice.step)]
            pick = list(range(len(o)))[slice(*s)]
            step = s[2] or 1
            c = self.cells(o)
            if s == [None, None, None]:
                return self.add("`[:]` takes every item into a new copy.", "`[:]` تاخذ كل العناصر في نسخة جديدة.", c, [[0, len(o), "yes"]])
            a = s[0] if s[0] is not None else (0 if step > 0 else len(o) - 1)
            say, sar = [], []
            if s[0] is None:
                say.append("no start is written, so begin at the " + ("beginning" if step > 0 else "end"))
                sar.append("ما فيه بداية، فنبدأ من " + ("الأول" if step > 0 else "الآخر"))
            else:
                say.append(f"start at index {a}" + (f" from the end (that is index {a + len(o)})" if a < 0 else ""))
                sar.append(f"نبدأ من الفهرس {a}" + (f" يعني {a + len(o)} لأن السالب يعد من الآخر" if a < 0 else ""))
            if s[1] is None:
                say.append("no stop is written, so go all the way")
                sar.append("ما فيه نهاية، فنكمل للآخر")
            else:
                say.append(f"stop before index {s[1]}" + (f" (that is index {s[1] + len(o)})" if s[1] < 0 else ""))
                sar.append(f"نوقف قبل الفهرس {s[1]}" + (f" (يعني {s[1] + len(o)})" if s[1] < 0 else ""))
            if step != 1:
                say.append(f"move by {step}" + (", so backwards" if step < 0 else ""))
                sar.append(f"نمشي بمقدار {step}" + (" يعني للخلف" if step < 0 else ""))
            t = ", then ".join(say)
            self.add(t[0].upper() + t[1:] + ".", "، ".join(sar) + ".", c, [[pick[0], pick[0] + 1, "now"]] if pick else None)
            return self.add(f"Take {', '.join(f'index {p}' if i == 0 else str(p) for i, p in enumerate(pick))}: {tick(disp(v))}." if pick else "Nothing is in that range, so it is empty.", f"ناخذ الفهارس {'، '.join(map(str, pick))}: {tick(disp(v))}." if pick else "ما فيه شيء في هذا المدى، فيطلع فاضي.", c, [[p, p + 1, "yes"] for p in pick])
        i = self.val(x.slice)
        if type(o) is dict and (mine(i) or mine(list(o))):
            return
        if type(o) is dict:
            c = self.cells(o)
            k = list(o).index(i)
            return self.add(f"Look for the key {tick(disp(i))} and take its value: {tick(disp(v))}.", f"ندوّر المفتاح {tick(disp(i))} وناخذ قيمته: {tick(disp(v))}.", c, [[k, k + 1, "yes"]] if k < 24 else None)
        if type(o) in SEQ and type(i) is int and len(o) <= 40:
            p = i if i >= 0 else i + len(o)
            if i < 0:
                return self.add(f"A negative index counts from the end: {i} is {'the last one' if i == -1 else f'number {-i} from the end'}, {tick(disp(v))}.", f"السالب يعد من الآخر: {i} هو {'آخر واحد' if i == -1 else f'رقم {-i} من الآخر'}، {tick(disp(v))}.", self.cells(o), [[p, p + 1, "yes"]])
            first = self.once("zero")
            return self.add(f"Index {i} holds {tick(disp(v))}." + (" Counting starts at 0." if first else ""), f"الفهرس {i} فيه {tick(disp(v))}." + (" العد يبدأ من 0." if first else ""), self.cells(o), [[p, p + 1, "yes"]])
        self.add(f"That place holds {tick(disp(v))}.", f"هذا المكان فيه {tick(disp(v))}.")

    # ---- comprehensions, one item at a time
    def inside(self, e):
        x, how, a, b, far = e
        c = x._comp
        S = self.F.setdefault("comp", {}).setdefault(c._n, {"res": [], "at": {}, "v": None, "vals": {}})
        self.obj[x._n] = b
        if how == "item":
            i, view = b
            S["at"][ast.unparse(x)] = disp(a)
            S["v"], S["i"] = view, i
            S["vals"] = {}
            S["key"] = None
            return
        if how == "v":
            if solid(b):
                S["vals"][x._n] = disp(b)
            test = next((g for g in c.generators if x in g.ifs), None)
            if test:
                self.step(c, S, x, b, None)
                S["said"] = True
            return
        if how == "elt":
            if isinstance(c, ast.DictComp) and x is c.key and x is not c.value:
                S["key"] = disp(b)
                return
            r = (S["key"] + ": " if S.get("key") else "") + disp(b)
            if not (isinstance(c, ast.SetComp) and r in S["res"]):
                S["res"].append(r)
            self.step(c, S, x, None, r)

    def step(self, c, S, x, test, got):
        class Put(ast.NodeTransformer):
            def visit(s, y):
                if y is not top and getattr(y, "_n", None) in S["vals"] and isinstance(y, (ast.Name, ast.Attribute, ast.Subscript)):
                    return ast.Name(S["vals"][y._n], ast.Load())
                return s.generic_visit(y)
        top = copy.deepcopy(x)
        t = ast.unparse(Put().visit(top)) if not isinstance(x, (ast.Name, ast.Constant)) else None
        at = many(tick(f"{k} = {w}") for k, w in S["at"].items())
        ara = many((tick(f"{k} = {w}") for k, w in S["at"].items()), True)
        L, R = ("[", "]") if isinstance(c, ast.ListComp) else ("{", "}")
        o = L + ", ".join(S["res"]) + R
        v = self.cells(S["v"]) if S["v"] is not None and len(S["v"]) <= 24 else None
        i = S["i"]
        if got is None:
            ok = bool(test)
            return self.add(f"{at}: is {tick(t or disp(test))} true? " + ("Yes, so it passes." if ok else "No, so it is dropped."), f"{ara}: هل {tick(t or disp(test))} صح؟ " + ("إيه، يعدّي." if ok else "لا، نتركه."), v, [[i, i + 1, "yes" if ok else "no"]] if v else None, o)
        self.add(f"{at}: {tick(t)} gives {tick(got)}. Put it in the result." if t else f"{at}: put {tick(got)} in the result.", f"{ara}: {tick(t)} تعطي {tick(got)}. نحطها في النتيجة." if t else f"{ara}: نحط {tick(got)} في النتيجة.", v, [[i, i + 1, "yes"]] if v else None, o)

    # ---- for: where the loop is now
    def loop(self, line, nx):
        r = next(n for n in self.why.nodes.values() if isinstance(n, ast.For) and n.lineno == line)
        L = self.F.setdefault("loops", {})
        b = self.why.T.info[line]["b"]
        if nx is None or not b[0] <= nx <= b[1]:
            L.pop(line, None)
            return
        s = L.get(line)
        if s is None:
            f = self.F["f"]
            o = None
            if isinstance(r.iter, ast.Name):
                o = f.f_locals.get(r.iter.id, f.f_globals.get(r.iter.id))
            elif r.iter in [n for n in ast.walk(r) if isinstance(n, ast.Constant)]:
                o = r.iter.value
            else:
                o = self.F.get("last", {}).get(line)
            s = L[line] = {"i": -1, "o": o, "n": len(o) if type(o) in SEQ + (dict, set) else 0}
        s["i"] += 1
        o, i = s["o"], s["i"]
        if type(o) not in SEQ + (dict,) + (type({}.keys()), type({}.values()), type({}.items())) or len(o) > 24 or i >= len(o):
            return
        c = self.cells(o)
        x, item = tick(ast.unparse(r.target)), tick(c["c"][i] if type(o) is not str else disp(o[i]))
        self.cur, self.x = None, None
        moved = type(o) is list and len(o) != s["n"]
        en, ar = f"The loop is at index {i} and takes {item}.", f"الحلقة الحين عند الفهرس {i} وتاخذ {item}."
        if moved and i:
            en += f" Careful: the list had {s['n']} items when the loop began and now has {len(o)}. The items moved, so one can be skipped."
            ar += f" انتبه: القائمة كانت {s['n']} عناصر وصارت {len(o)}. العناصر تحركت، فممكن ينط عنصر."
        self.add(en, ar, c, [[0, i, "old"], [i, i + 1, "now"]])

    # ---- calls
    def call(self, x, v):
        f = x.func
        a = []
        for q in x.args:
            try:
                a.append(self.val(q))
            except KeyError:
                a.append(None)
        k = {}
        for q in x.keywords:
            try:
                k[q.arg] = self.val(q.value)
            except KeyError:
                k[q.arg] = None
        V = tick(disp(v))
        if isinstance(f, ast.Name) and f.id in ("bool", "max", "min", "sorted", "set", "sum", "abs", "round", "int", "float", "len") and any(mine(q, 0 if f.id != "len" else 4) for q in a):
            return
        if isinstance(f, ast.Name):
            w = f.id
            if not self.known(x):
                r = next((r for r in reversed(self.rets) if r[0] in (w, "__init__")), None)
                if r and r[0] == "__init__":
                    return self.add(f"{tick(w)} built a new object.", f"{tick(w)} سوّى كائن جديد.", real=False)
                if w == "BeautifulSoup":
                    return self.add("`BeautifulSoup` reads the page text and builds a tree of tags we can search.", "`BeautifulSoup` تقرأ نص الصفحة وتبني شجرة وسوم نقدر نبحث فيها.")
                if "‹" in V:
                    return
                return self.add(f"{tick(w)} came back with {V}.", f"{tick(w)} رجعت بـ {V}.", real=not (isinstance(self.cur, ast.Expr) and self.cur.value is x))
            m = getattr(self, "f_" + w, None)
            return m and m(a, k, v, V)
        if not isinstance(f, ast.Attribute):
            return self.add(f"The function came back with {V}.", f"الدالة رجعت بـ {V}.")
        o = self.val(f.value)
        w = f.attr
        if type(o) in (list, dict, set) and w not in ("append", "insert", "pop", "copy", "extend", "items", "keys", "values", "reverse") and (mine(o) or any(mine(q) for q in a)):
            return
        if mine(o):
            r = next((r for r in reversed(self.rets) if r[0] == w), None)
            if r and v is not None:
                self.add(f"{tick(w)} came back with {V}.", f"{tick(w)} رجعت بـ {V}.")
            return
        if isinstance(o, types.ModuleType):
            m = getattr(self, "m_" + o.__name__.split(".")[0], None)
            return m and m(w, a, k, v, V)
        if isinstance(o, re.Pattern):
            return self.regex(w, o.pattern, a, v) if not o.flags & ~re.U else None
        n = type(o).__name__
        if n in ("BeautifulSoup", "Tag"):
            return self.html(o, w, a, k, v, V)
        if type(o).__module__ == "sqlite3" or n in ("Connection", "Cursor"):
            return self.sql(w, a, v, V)
        if hasattr(o, "readline"):
            return self.file(o, w, a, v, V)
        if w == "assertEqual" and len(a) > 1:
            ok = a[0] == a[1]
            return self.add(f"Is {tick(disp(a[0]))} equal to {tick(disp(a[1]))}? " + ("Yes, the test passes." if ok else "No, the test fails."), f"هل {tick(disp(a[0]))} يساوي {tick(disp(a[1]))}؟ " + ("إيه، الاختبار نجح." if ok else "لا، الاختبار فشل."))
        if w == "decode":
            return self.add(f"`decode` turns the bytes back into text: {V}.", f"`decode` ترجّع البايتات نص: {V}.")
        if w == "to_bytes":
            return self.add(f"The number {o} is written in {a[0]} bytes: {tick(disp(list(v)))}.", f"الرقم {o} ينكتب في {a[0]} بايت: {tick(disp(list(v)))}.")
        if w == "from_bytes":
            return self.add(f"The bytes {tick(disp(list(a[0])))} are read back as the number {V}.", f"البايتات {tick(disp(list(a[0])))} ترجع رقم: {V}.")
        if n == "HASH":
            return self.add("`hexdigest()` writes the hash as 64 characters, `0`-`9` and `a`-`f`. The same text always gives the same hash.", "`hexdigest()` تكتب الهاش بـ 64 خانة من `0`-`9` و`a`-`f`. نفس النص دايم يعطي نفس الهاش.")
        if n == "Match" and w == "group":
            return self.add(f"`group()` gives the part of the text that matched: {V}.", f"`group()` تعطي الجزء اللي تطابق من النص: {V}.")
        for t, p in ((str, "s_"), (list, "l_"), (dict, "d_"), (set, "e_")):
            if type(o) is t:
                m = getattr(self, p + w, None)
                return m and m(o, a, k, v, V)
        r = next((r for r in reversed(self.rets) if r[0] == w), None)
        if r and v is not None:
            self.add(f"{tick(w)} came back with {V}.", f"{tick(w)} رجعت بـ {V}.")

    # built-in functions
    def f_len(self, a, k, v, V):
        o = a[0]
        w = ("characters",) if type(o) is str else ("keys",) if type(o) is dict else ("items",)
        self.add(f"Count them: {v} {w[0]}." + (" Spaces count too." if type(o) is str and " " in o else ""), f"نعدّهم: العدد {v}." + (" والمسافة تنحسب." if type(o) is str and " " in o else ""), self.cells(o) if type(o) in SEQ + (dict, set) and 0 < len(o) <= 40 else None, [[0, len(o), "yes"]] if len(o) <= 40 else None)

    def f_int(self, a, k, v, V):
        o = a[0]
        if type(o) is str:
            self.add(f"The text {tick(disp(o))} becomes the number {V}.", f"النص {tick(disp(o))} يصير رقم {V}.")
        elif type(o) is float:
            self.add(f"`int` cuts off everything after the point: {V}. It does not round.", f"`int` تقص اللي بعد الفاصلة: {V}. ما تقرّب.")
        else:
            self.add(f"As a whole number: {V}.", f"كعدد صحيح: {V}.")

    def f_float(self, a, k, v, V):
        self.add(f"{tick(disp(a[0]))} becomes a decimal number: {V}.", f"{tick(disp(a[0]))} يصير رقم عشري: {V}.")

    def f_str(self, a, k, v, V):
        r = next((r for r in reversed(self.rets) if r[0] == "__str__"), None)
        self.add(f"`__str__` runs and gives {V}." if r else f"{tick(disp(a[0]))} becomes a text: {V}.", f"تشتغل `__str__` وتعطي {V}." if r else f"{tick(disp(a[0]))} يصير نص: {V}.")

    def f_bool(self, a, k, v, V):
        o = a[0] if a else None
        A = tick(disp(o))
        if "Match" in A:
            return self.add("There is a match, and a match counts as `True`.", "فيه تطابق، والتطابق ينحسب `True`.")
        if o is None:
            return self.add("There was no match, so we have `None`, and `None` counts as `False`." if self.vis else "`None` counts as `False`.", "ما فيه تطابق، يعني `None`، و`None` تنحسب `False`." if self.vis else "`None` تنحسب `False`.")
        self.add(f"{A} is " + ("not empty and not zero, so `True`." if v else "zero or empty, so `False`."), f"{A} " + ("مو فاضي ومو صفر، فيصير `True`." if v else "صفر أو فاضي، فيصير `False`."))

    def f_abs(self, a, k, v, V):
        self.add(f"`abs` removes the minus sign: {V}.", f"`abs` تشيل السالب: {V}.")

    def f_round(self, a, k, v, V):
        self.add(f"Rounded to {'the nearest whole number' if len(a) < 2 else f'{a[1]} decimal places'}: {V}.", f"بعد التقريب: {V}.")

    def f_type(self, a, k, v, V):
        n = type(a[0]).__name__
        self.add(f"{tick(disp(a[0]))} is of type {tick(n)}.", f"نوع {tick(disp(a[0]))} هو {tick(n)}.")

    def f_sum(self, a, k, v, V):
        o = a[0]
        if type(o) not in (list, tuple, range) or len(o) > 8:
            return self.add(f"Add them all: {V}.", f"نجمعهم كلهم: {V}.")
        t = a[1] if len(a) > 1 else 0
        for i, q in enumerate(o):
            self.add(f"{disp(t)} + {disp(q)} = {disp(t + q)}", f"{disp(t)} + {disp(q)} = {disp(t + q)}", self.cells(o), [[0, i, "old"], [i, i + 1, "now"]], disp(t + q))
            t += q

    def best(self, a, k, v, V, big):
        o = a[0] if len(a) == 1 else a
        w = ("biggest", "الأكبر") if big else ("smallest", "الأصغر")
        if k.get("key") is not None or "key" in k or type(o) not in (list, tuple, str) or len(o) > 9:
            return self.add(f"The {w[0]} is {V}.", f"{w[1]} هو {V}.")
        b = 0
        self.add(f"Start with {tick(disp(o[0]))} as the {w[0]} so far.", f"نبدأ بـ {tick(disp(o[0]))} على أنه {w[1]} للحين.", self.cells(o), [[0, 1, "yes"]], disp(o[0]))
        for i in range(1, len(o)):
            win = o[i] > o[b] if big else o[i] < o[b]
            s = ">" if big else "<"
            old = o[b]
            b = i if win else b
            self.add(f"{tick(f'{disp(o[i])} {s} {disp(old)}')} is " + (f"true, so {tick(disp(o[i]))} takes over." if win else "false, nothing changes."), f"{tick(f'{disp(o[i])} {s} {disp(old)}')} " + (f"صح، فياخذ {tick(disp(o[i]))} المكان." if win else "غلط، ما يتغير شيء."), self.cells(o), [[i, i + 1, "now"], [b, b + 1, "yes"]], disp(o[b]))

    def f_max(self, a, k, v, V):
        self.best(a, k, v, V, True)

    def f_min(self, a, k, v, V):
        self.best(a, k, v, V, False)

    def order(self, o, k, r):
        rev = bool(k.get("reverse"))
        keys = [q[2] for q in self.rets[-len(o):]] if "key" in k and len(self.rets) >= len(o) else None
        c = self.cells(o)
        if "key" in k and keys is None:
            return self.add("Each item is compared by its key, not by itself. " + f"The order becomes {tick(disp(r))}.", "كل عنصر يتقارن بالـ key حقه، مو بنفسه. " + f"والترتيب يصير {tick(disp(r))}.", c)
        if keys:
            t = [f"{disp(p)} → {disp(q)}" for p, q in zip(o, keys)]
            self.add(f"`key` gives the value used to compare each item: {', '.join(tick(z) for z in t[:8])}.", f"`key` تعطي القيمة اللي نقارن فيها كل عنصر: {'، '.join(tick(z) for z in t[:8])}.", c)
        left, done = list(range(len(o))), []
        ks = keys or o
        if len(o) > 7:
            return self.add(f"Put them in order, {'biggest' if rev else 'smallest'} first: {tick(disp(r))}.", f"نرتبهم {'من الأكبر' if rev else 'من الأصغر'}: {tick(disp(r))}.", c)
        while left:
            i = (max if rev else min)(left, key=lambda q: ks[q])
            left.remove(i)
            done.append(i)
            by = "" if not keys else f" (its key is {disp(ks[i])})"
            bya = "" if not keys else f" (الـ key حقه {disp(ks[i])})"
            self.add(f"The {'biggest' if rev else 'smallest'} one left is {tick(disp(o[i]))}{by}.", f"{'أكبر' if rev else 'أصغر'} واحد باقي هو {tick(disp(o[i]))}{bya}.", c, [[q, q + 1, "old"] for q in done[:-1]] + [[i, i + 1, "yes"]], disp([o[q] for q in done]))

    def f_sorted(self, a, k, v, V):
        self.order(list(a[0]), k, v)

    def f_set(self, a, k, v, V):
        if not a or type(a[0]) not in SEQ or len(a[0]) > 24:
            return
        seen, h, o = set(), [], a[0]
        for i, q in enumerate(o):
            h.append([i, i + 1, "no" if q in seen else "yes"])
            seen.add(q)
        d = len(o) - len(seen)
        self.add("A set keeps each value once. " + (f"{d} repeated {'one is' if d == 1 else 'ones are'} left out." if d else "Nothing is repeated here."), "المجموعة تاخذ كل قيمة مرة وحدة. " + (f"المكرر انترك ({d})." if d else "هنا ما فيه تكرار."), self.cells(o), h, disp(v))

    def f_range(self, a, k, v, V):
        L = list(v)
        if len(L) > 24:
            return
        self.add(f"Starts at {v.start} and stops before {v.stop}" + (f", moving by {v.step}" if v.step != 1 else "") + f": {tick(disp(L))}.", f"تبدأ من {v.start} وتوقف قبل {v.stop}" + (f" وتمشي بمقدار {v.step}" if v.step != 1 else "") + f": {tick(disp(L))}.")

    def f_map(self, a, k, v, V):
        if len(a) > 1 and type(a[1]) in SEQ:
            self.F["lazy"] = ("map", list(a[1]))
        self.add("`map` only gets ready. It does not run the function until something asks for the values.", "`map` بس تجهّز. ما تشغّل الدالة لين أحد يطلب القيم.")

    def f_filter(self, a, k, v, V):
        if len(a) > 1 and type(a[1]) in SEQ:
            self.F["lazy"] = ("filter", list(a[1]))
        self.add("`filter` only gets ready. It tests the items when something asks for them.", "`filter` بس تجهّز. تختبر العناصر لما أحد يطلبها.")

    def f_list(self, a, k, v, V):
        if not a:
            return
        n = type(a[0]).__name__
        if n in ("map", "filter"):
            z = self.F.pop("lazy", None)
            src = z[1] if z and z[0] == n and len(z[1]) <= 9 else None
            if src is None:
                return self.add(f"`list` asks for every value: {V}.", f"`list` تطلب كل القيم: {V}.")
            rs = self.rets[-len(src):] if len(self.rets) >= len(src) else None
            c, got, h = self.cells(src), [], []
            for i, q in enumerate(src):
                if n == "map":
                    got.append(v[i])
                    self.add(f"{tick(disp(q))} goes into the function and {tick(disp(v[i]))} comes out.", f"{tick(disp(q))} يدخل الدالة ويطلع {tick(disp(v[i]))}.", c, [[0, i, "old"], [i, i + 1, "now"]], disp(got))
                elif rs:
                    ok = bool(rs[i][2])
                    got += [q] if ok else []
                    h = h + [[i, i + 1, "yes" if ok else "no"]]
                    self.add(f"The test on {tick(disp(q))} gave {tick(disp(rs[i][2]))}: " + ("keep it." if ok else "drop it."), f"اختبار {tick(disp(q))} طلع {tick(disp(rs[i][2]))}: " + ("ناخذه." if ok else "نتركه."), c, h, disp(got))
            if n == "filter" and not rs:
                self.add(f"Only the items that passed are left: {V}.", f"بقى اللي نجح بس: {V}.", c)
            return
        self.add(f"Every item goes into a new list: {V}.", f"كل عنصر يدخل قائمة جديدة: {V}.")

    def f_tuple(self, a, k, v, V):
        self.add(f"The same items as a tuple: {V}.", f"نفس العناصر على شكل tuple: {V}.")

    def f_zip(self, a, k, v, V):
        self.add("`zip` pairs the items: first with first, second with second. It stops at the shorter one.", "`zip` تزوّج العناصر: الأول مع الأول والثاني مع الثاني، وتوقف عند الأقصر.")

    def f_next(self, a, k, v, V):
        self.add(f"`next` takes one row and moves forward: {V}.", f"`next` تاخذ صف واحد وتتقدم: {V}.")

    def f_bytes(self, a, k, v, V):
        self.add(f"Each letter becomes its number, one byte each: {tick(disp(list(v))) if v else V}.", f"كل حرف يصير رقمه، بايت لكل حرف: {tick(disp(list(v))) if v else V}.")

    def f_open(self, a, k, v, V):
        m = k.get("mode") or (a[1] if len(a) > 1 else "r")
        t = {"r": ("read. The pointer starts at the beginning, and the file must exist", "قراءة. المؤشر في البداية، ولازم الملف موجود"), "w": ("write. Anything already in the file is erased", "كتابة. واللي كان في الملف ينمسح"), "a": ("append. New data goes after what is already there", "إضافة. الجديد ينكتب بعد الموجود"), "x": ("create. It fails if the file exists", "إنشاء. ويعطي خطأ لو الملف موجود")}.get(m[0])
        if t:
            b, ba = (" The `b` means raw bytes.", " وحرف `b` يعني بايتات.") if "b" in m else ("", "")
            self.add(f"Mode {tick(disp(m))} means {t[0]}.{b}", f"الوضع {tick(disp(m))} يعني {t[1]}.{ba}")

    def f_print(self, a, k, v, V):
        s, e = k.get("sep"), k.get("end")
        if type(s) is str:
            self.add(f"`sep` puts {tick(disp(s))} between the values.", f"`sep` تحط {tick(disp(s))} بين القيم.")
        if type(e) is str and not self.F.get("said_end"):
            self.F["said_end"] = 1
            self.add(f"`end` writes {tick(disp(e))} after the values, so the next print stays on the same line." if "\n" not in e else f"`end` writes {tick(disp(e))} after the values.", f"`end` تكتب {tick(disp(e))} بعد القيم، فالطباعة الجاية تكمل بنفس السطر." if "\n" not in e else f"`end` تكتب {tick(disp(e))} بعد القيم.")

    # text
    def same(self, en, ar):
        return lambda o, a, k, v, V: self.add(en + f": {V}.", ar + f": {V}.")

    def s_upper(self, o, a, k, v, V):
        self.add(f"Every letter becomes capital: {V}.", f"كل حرف يصير كبير: {V}.")

    def s_lower(self, o, a, k, v, V):
        self.add(f"Every letter becomes small: {V}.", f"كل حرف يصير صغير: {V}.")

    def s_title(self, o, a, k, v, V):
        self.add(f"The first letter of every word becomes capital: {V}.", f"أول حرف من كل كلمة يصير كبير: {V}.")

    def s_capitalize(self, o, a, k, v, V):
        self.add(f"Only the first letter becomes capital: {V}.", f"أول حرف بس يصير كبير: {V}.")

    def trim(self, o, a, v, V, l, r):
        w = tick(disp(a[0])) if a else "spaces and new lines"
        wa = tick(disp(a[0])) if a else "المسافات والأسطر"
        i = o.find(v) if v else 0
        side = ("both ends", "الطرفين") if l and r else ("the left end", "اليسار") if l else ("the right end", "اليمين")
        self.add(f"Remove {w} from {side} only: {V}.", f"نشيل {wa} من {side[1]} بس: {V}.", {"c": [{"\n": "↵"}.get(c, c) for c in o[:60]], "s": 1}, [[0, i, "no"], [i, i + len(v), "yes"], [i + len(v), len(o), "no"]]) if 0 < len(o) <= 60 else self.add(f"Remove {w} from {side[0]}: {V}.", f"نشيل {wa} من {side[1]}: {V}.")

    def s_strip(self, o, a, k, v, V):
        self.trim(o, a, v, V, 1, 1)

    def s_lstrip(self, o, a, k, v, V):
        self.trim(o, a, v, V, 1, 0)

    def s_rstrip(self, o, a, k, v, V):
        self.trim(o, a, v, V, 0, 1)

    def spots(self, o, w):
        out, i = [], o.find(w)
        while i >= 0 and w:
            out.append([i, i + len(w), "now"])
            i = o.find(w, i + len(w))
        return out

    def s_replace(self, o, a, k, v, V):
        s = self.spots(o, a[0])[:a[2] if len(a) > 2 else None]
        if len(o) <= 60:
            self.add(f"Find {tick(disp(a[0]))} in the text: {len(s)} found." if s else f"{tick(disp(a[0]))} is not in the text.", f"ندوّر {tick(disp(a[0]))} في النص: لقينا {len(s)}." if s else f"{tick(disp(a[0]))} مو موجود في النص.", self.cells(o), s or None)
        self.add(f"Write {tick(disp(a[1]))} in its place: {V}. This is a new text; the old one did not change." if s else f"So the result is the same: {V}.", f"نكتب {tick(disp(a[1]))} مكانه: {V}. هذا نص جديد، والقديم ما تغيّر." if s else f"فالنتيجة نفسها: {V}.")

    def s_split(self, o, a, k, v, V):
        if len(o) > 60 or len(a) > 1:
            return self.add(f"Cut the text into parts: {V}.", f"نقطع النص أجزاء: {V}.")
        w = a[0] if a and a[0] is not None else None
        cut = self.spots(o, w) if w else [[m.start(), m.end(), "now"] for m in re.finditer(r"\s+", o)]
        c = self.cells(o)
        self.add(f"Cut at every {tick(disp(w)) if w else 'space'}: {len(cut)} cut{'s' if len(cut) != 1 else ''}.", f"نقطع عند كل {tick(disp(w)) if w else 'مسافة'}: {len(cut)} قطع.", c, cut)
        if len(v) <= 5:
            p = 0
            for i, q in enumerate(v):
                p = o.find(q, p)
                h = [[p, p + len(q), "yes"]] + [[z[0], z[1], "no"] for z in cut]
                p += len(q) + (len(w) if w else 0)
                self.add(f"Part {i + 1} is {tick(disp(q))}." + (" There is nothing between the two cuts." if not q else ""), f"الجزء {i + 1} هو {tick(disp(q))}." + (" ما فيه شيء بين القطعتين." if not q else ""), c, h, disp(v[:i + 1]))
        else:
            self.add(f"What is between the cuts becomes a list: {V}.", f"اللي بين القطعات يصير قائمة: {V}.", c, [[z[0], z[1], "no"] for z in cut])

    def s_join(self, o, a, k, v, V):
        p = a[0]
        if type(p) not in (list, tuple) or len(p) > 6 or not all(type(q) is str for q in p):
            return self.add(f"Join the parts with {tick(disp(o))} between them: {V}.", f"نجمع الأجزاء وبينها {tick(disp(o))}: {V}.")
        for i in range(len(p)):
            self.add(f"Take {tick(disp(p[0]))}." if not i else (f"Then {tick(disp(o))} and {tick(disp(p[i]))}." if o else f"Then {tick(disp(p[i]))}, with nothing between."), f"ناخذ {tick(disp(p[0]))}." if not i else (f"بعدها {tick(disp(o))} ثم {tick(disp(p[i]))}." if o else f"بعدها {tick(disp(p[i]))} بدون شيء بينهم."), self.cells(p), [[0, i, "old"], [i, i + 1, "now"]], disp(o.join(p[:i + 1])))

    def s_find(self, o, a, k, v, V):
        self.add(f"The first {tick(disp(a[0]))} is at index {v}." if v >= 0 else f"{tick(disp(a[0]))} is not there, so `-1`.", f"أول {tick(disp(a[0]))} عند الفهرس {v}." if v >= 0 else f"{tick(disp(a[0]))} مو موجود، فيرجع `-1`.", self.cells(o), [[v, v + len(a[0]), "yes"]] if v >= 0 else None)

    s_index = s_find

    def s_count(self, o, a, k, v, V):
        self.add(f"{tick(disp(a[0]))} appears {v} times.", f"{tick(disp(a[0]))} يتكرر {v} مرات.", self.cells(o), self.spots(o, a[0]))

    def s_startswith(self, o, a, k, v, V):
        n = len(a[0])
        self.add(f"The text begins with {tick(disp(o[:n]))}. Is it {tick(disp(a[0]))}? {'Yes' if v else 'No'}, {V}.", f"النص يبدأ بـ {tick(disp(o[:n]))}. هل هي {tick(disp(a[0]))}؟ {'إيه' if v else 'لا'}، {V}.", self.cells(o), [[0, n, "yes" if v else "no"]])

    def s_endswith(self, o, a, k, v, V):
        n = len(a[0])
        self.add(f"The text ends with {tick(disp(o[-n:]))}. Is it {tick(disp(a[0]))}? {'Yes' if v else 'No'}, {V}.", f"النص ينتهي بـ {tick(disp(o[-n:]))}. هل هي {tick(disp(a[0]))}؟ {'إيه' if v else 'لا'}، {V}.", self.cells(o), [[len(o) - n, len(o), "yes" if v else "no"]])

    def s_encode(self, o, a, k, v, V):
        self.add("`encode` turns the text into bytes, because the hash works on bytes only." if self.near("sha256") else "`encode` turns the text into bytes.", "`encode` تحوّل النص لبايتات، لأن الهاش يشتغل على البايتات بس." if self.near("sha256") else "`encode` تحوّل النص لبايتات.")

    def near(self, w):
        return any(isinstance(n, ast.Attribute) and n.attr == w for n in ast.walk(self.cur))

    # lists
    def l_append(self, o, a, k, v, V):
        self.add(f"{tick(disp(a[0]))} goes to the end, at index {len(o)}.", f"{tick(disp(a[0]))} تروح للآخر، عند الفهرس {len(o)}.", {"c": [disp(q) for q in o[:23]] + [disp(a[0])]} if len(o) < 23 else None, [[len(o), len(o) + 1, "yes"]])

    def l_insert(self, o, a, k, v, V):
        n = list(o)
        n.insert(*a)
        i = min(a[0], len(o)) if a[0] >= 0 else max(0, len(o) + a[0])
        self.add(f"Place it at index {i}. Everything from there moves one step right.", f"نحطه عند الفهرس {i}، واللي بعده كله يتحرك خطوة لليمين.", self.cells(n), [[i, i + 1, "yes"], [i + 1, len(n), "now"]])

    def l_pop(self, o, a, k, v, V):
        i = a[0] if a else len(o) - 1
        i = i + len(o) if i < 0 else i
        self.add((f"`pop()` with no index takes out the last item: {V}." if not a else f"`pop({a[0]})` takes out the item at index {i}: {V}."), (f"`pop()` بدون رقم تطلّع آخر عنصر: {V}." if not a else f"`pop({a[0]})` تطلّع العنصر اللي عند الفهرس {i}: {V}."), self.cells(o), [[i, i + 1, "no"]])

    def l_remove(self, o, a, k, v, V):
        i = o.index(a[0])
        c = self.cells(o)
        self.add(f"`remove` looks for the value {tick(disp(a[0]))} from the left.", f"`remove` تدوّر القيمة {tick(disp(a[0]))} من اليسار.", c, [[0, i, "old"], [i, i + 1, "now"]])
        more = o.count(a[0]) > 1
        self.add(f"The first match is at index {i}. Only this one is removed." + (" The other copies stay." if more else ""), f"أول تطابق عند الفهرس {i}. هذا بس ينحذف." + (" والباقي المكرر يبقى." if more else ""), c, [[i, i + 1, "no"]], disp(o[:i] + o[i + 1:]))

    def l_reverse(self, o, a, k, v, V):
        self.add("The same list is turned around: last becomes first.", "نفس القائمة تنقلب: الأخير يصير الأول.", self.cells(o), None, disp(o[::-1]))

    def l_sort(self, o, a, k, v, V):
        if "key" in k:
            return self.order(o, k, o)
        self.order(o, k, sorted(o, reverse=bool(k.get("reverse"))))
        self.add("`sort` changes the list itself and returns `None`.", "`sort` تغيّر القائمة نفسها وترجّع `None`.")

    def l_index(self, o, a, k, v, V):
        self.add(f"The first {tick(disp(a[0]))} is at index {v}.", f"أول {tick(disp(a[0]))} عند الفهرس {v}.", self.cells(o), [[0, v, "old"], [v, v + 1, "yes"]])

    def l_count(self, o, a, k, v, V):
        self.add(f"{tick(disp(a[0]))} appears {v} times.", f"{tick(disp(a[0]))} يتكرر {v} مرات.", self.cells(o), [[i, i + 1, "yes"] for i, q in enumerate(o) if q == a[0]])

    def l_extend(self, o, a, k, v, V):
        self.add(f"Every item of {tick(disp(a[0]))} is added at the end.", f"كل عنصر من {tick(disp(a[0]))} ينضاف في الآخر.")

    def l_copy(self, o, a, k, v, V):
        self.add("A new list with the same items.", "قائمة جديدة بنفس العناصر.")

    # dictionaries and sets
    def d_get(self, o, a, k, v, V):
        if a[0] in o:
            i = list(o).index(a[0])
            return self.add(f"The key {tick(disp(a[0]))} is there, so take its value: {V}.", f"المفتاح {tick(disp(a[0]))} موجود، فناخذ قيمته: {V}.", self.cells(o), [[i, i + 1, "yes"]])
        self.add(f"The key {tick(disp(a[0]))} is not there. " + (f"`get` gives the second value instead: {V}." if len(a) > 1 else "`get` gives `None` and no error."), f"المفتاح {tick(disp(a[0]))} مو موجود. " + (f"فـ `get` تعطي القيمة الثانية: {V}." if len(a) > 1 else "فـ `get` تعطي `None` بدون خطأ."), self.cells(o), [[0, len(o), "no"]])

    def d_keys(self, o, a, k, v, V):
        self.add(f"Only the keys: {V}.", f"المفاتيح بس: {V}.")

    def d_values(self, o, a, k, v, V):
        self.add(f"Only the values: {V}.", f"القيم بس: {V}.")

    def d_items(self, o, a, k, v, V):
        self.add(f"Each key with its value: {V}.", f"كل مفتاح مع قيمته: {V}.")

    def e_add(self, o, a, k, v, V):
        self.add(f"{tick(disp(a[0]))} is already in the set, so nothing changes." if a[0] in o else f"{tick(disp(a[0]))} is not in the set yet, so it goes in.", f"{tick(disp(a[0]))} موجود من قبل، فما يتغير شيء." if a[0] in o else f"{tick(disp(a[0]))} مو موجود، فيدخل.", self.cells(o) if o else None)

    def e_discard(self, o, a, k, v, V):
        self.add(f"{tick(disp(a[0]))} is removed." if a[0] in o else f"{tick(disp(a[0]))} is not there. `discard` stays quiet; `remove` would give a KeyError.", f"{tick(disp(a[0]))} ينحذف." if a[0] in o else f"{tick(disp(a[0]))} مو موجود. `discard` تسكت، لكن `remove` كانت بتعطي KeyError.", self.cells(o))

    def e_remove(self, o, a, k, v, V):
        self.add(f"{tick(disp(a[0]))} is there, so it is removed.", f"{tick(disp(a[0]))} موجود، فينحذف.", self.cells(o))

    def e_update(self, o, a, k, v, V):
        self.add(f"Every item of {tick(disp(a[0]))} is added. Repeated ones count once.", f"كل عنصر من {tick(disp(a[0]))} ينضاف، والمكرر مرة وحدة.")

    # ---- libraries
    def m_re(self, w, a, k, v, V):
        if a and isinstance(a[0], re.Pattern) and not a[0].flags & ~re.U:
            a[0] = a[0].pattern
        if w == "compile":
            return self.regex("compile", a[0], a[1:], v)
        if len(a) > (3 if w == "sub" else 2) or k:
            return self.add(f"The result is {V}.", f"النتيجة {V}.")
        self.regex(w, a[0], a[1:], v)

    def m_json(self, w, a, k, v, V):
        s = a[0] if w == "loads" else v
        if type(s) is not str:
            return
        r = [(p, q) for p, q in (("true", "True"), ("false", "False"), ("null", "None")) if re.search(r"[:\[,]\s*" + p, s)]
        if w == "loads":
            t, ta = "`loads` reads the text and builds Python values.", "`loads` تقرأ النص وتبني منه قيم بايثون."
            m = [f"{tick('{…}')} becomes a {tick('dict')}"] * ("{" in s) + [f"{tick('[…]')} becomes a {tick('list')}"] * ("[" in s) + [f"{tick(p)} becomes {tick(q)}" for p, q in r]
            ma = [f"{tick('{…}')} يصير {tick('dict')}"] * ("{" in s) + [f"{tick('[…]')} يصير {tick('list')}"] * ("[" in s) + [f"{tick(p)} تصير {tick(q)}" for p, q in r]
        else:
            t, ta = "`dumps` writes the Python value as one text.", "`dumps` تكتب قيمة بايثون كنص واحد."
            m = ["texts get double quotes"] * ('"' in s) + [f"{tick(q)} becomes {tick(p)}" for p, q in r]
            ma = ['النصوص تاخذ علامات تنصيص مزدوجة'] * ('"' in s) + [f"{tick(q)} تصير {tick(p)}" for p, q in r]
        self.add(t, ta)
        if m:
            z = many(m)
            self.add(z[0].upper() + z[1:] + ".", "، ".join(ma) + ".", o=disp(v))

    def m_hashlib(self, w, a, k, v, V):
        self.add(f"`{w}` mixes the bytes into a fixed-size code. Change one letter and the whole code changes.", f"`{w}` تخلط البايتات وتطلع كود طوله ثابت. غيّر حرف واحد ويتغير الكود كله.")

    def m_copy(self, w, a, k, v, V):
        if w == "copy":
            self.add("`copy` makes a new outer list, but the objects inside are the same ones. Change one of them and both lists see it.", "`copy` تسوي قائمة جديدة من برا بس، والكائنات اللي داخلها هي نفسها. غيّر واحد منها وتشوفه القائمتين.")
        else:
            self.add("`deepcopy` copies the list and every object inside it. Nothing is shared.", "`deepcopy` تنسخ القائمة وكل كائن داخلها. ما فيه شيء مشترك.")

    def m_csv(self, w, a, k, v, V):
        if w == "reader":
            self.add("The reader gives one row at a time, already cut at the commas. Every value in a row is a text.", "الـ reader يعطي صف صف، ومقطوع عند الفواصل. وكل قيمة في الصف نص.")

    def m_sqlite3(self, w, a, k, v, V):
        self.add("Opens the database. The rest goes through this connection.", "يفتح قاعدة البيانات، والباقي كله يمر من هذا الاتصال.")

    def m_logging(self, w, a, k, v, V):
        import logging
        L = ["DEBUG", "INFO", "WARNING", "ERROR", "CRITICAL"]
        c = {"c": L, "n": 1}
        t = min(4, max(0, logging.root.level // 10 - 1))
        if w == "basicConfig":
            return self.add(f"The level is {tick(L[t])}. Messages below it are ignored.", f"المستوى {tick(L[t])}. أي رسالة تحته تُتجاهل.", c, [[0, t, "no"], [t, 5, "yes"]])
        if w.upper() in L:
            i = L.index(w.upper())
            ok = i >= t
            self.add(f"Is {tick(L[i])} at or above the level {tick(L[t])}? " + ("Yes, so it is written." if ok else "No, so it is ignored."), f"هل {tick(L[i])} يساوي المستوى {tick(L[t])} أو أعلى؟ " + ("إيه، فتنكتب." if ok else "لا، فتُتجاهل."), c, [[t, 5, "old"], [i, i + 1, "yes" if ok else "no"]])

    def sql(self, w, a, v, V):
        if w == "execute" and a and type(a[0]) is str:
            q = a[0].split()[0].upper()
            t = {"CREATE": ("makes a new empty table with these columns", "يسوي جدول جديد فاضي بهذي الأعمدة"), "INSERT": ("adds one new row", "يضيف صف جديد"), "UPDATE": ("changes values that are already there", "يغيّر قيم موجودة"), "DELETE": ("removes rows", "يحذف صفوف"), "SELECT": ("asks for rows. They come one by one", "يطلب صفوف، وتجي وحدة وحدة"), "DROP": ("deletes the whole table", "يحذف الجدول كله")}.get(q)
            m = re.search(r"\bWHERE\s+(.+)", a[0], re.I | re.S)
            if t:
                e, ar = f"{tick(q)} {t[0]}.", f"{tick(q)} {t[1]}."
                if m:
                    e += f" Only the rows where {tick(m[1].strip())} is true."
                    ar += f" بس الصفوف اللي {tick(m[1].strip())} فيها صح."
                self.add(e, ar)
        elif w == "commit":
            self.add("`commit` saves the changes for good.", "`commit` تحفظ التغييرات نهائيًا.")
        elif w == "fetchall":
            self.add(f"All the rows, each one a tuple: {V}.", f"كل الصفوف، وكل صف tuple: {V}.")

    def file(self, o, w, a, v, V):
        if w == "readline":
            self.add(f"Read until the end of the line: {V}. The pointer now waits at the next line." if v else "No lines are left, so it gives an empty text.", f"نقرأ لين نهاية السطر: {V}. والمؤشر وقف عند السطر الجاي." if v else "ما بقى أسطر، فيعطي نص فاضي.")
        elif w == "read":
            self.add(f"Read {f'{a[0]} from the pointer' if a else 'everything from the pointer to the end'}: {V}.", f"نقرأ {f'{a[0]} من مكان المؤشر' if a else 'كل شيء من المؤشر للآخر'}: {V}.")
        elif w == "seek":
            self.add(f"Jump straight to byte {a[0]}.", f"نقفز مباشرة للبايت {a[0]}.")
        elif w == "tell":
            self.add(f"The pointer is at byte {v}.", f"المؤشر عند البايت {v}.")
        elif w == "write" and type(a[0]) is str and "\n" not in a[0]:
            self.add("`write` adds no new line by itself.", "`write` ما تضيف سطر جديد من نفسها.", real=False)

    def html(self, o, w, a, k, v, V):
        if w == "get":
            return self.add(f"Take the value of the attribute {tick(a[0])}: {V}.", f"ناخذ قيمة الصفة {tick(a[0])}: {V}.")
        if w not in ("find", "find_all") or not a or type(a[0]) is not str or not all(type(q) is str for q in k.values()):
            return
        tags = [t for t in o.find_all(True)][:12]
        name = lambda t: "<" + t.name + "".join(f" {p}={' '.join(q) if type(q) is list or 'List' in type(q).__name__ else q}" for p, q in t.attrs.items()) + ">"
        want = {p.rstrip("_"): q for p, q in k.items()}
        en = f"a {tick('<' + a[0] + '>')} tag" + "".join(f" with {tick(f'{p}={q}')}" for p, q in want.items())
        ar = f"وسم {tick('<' + a[0] + '>')}" + "".join(f" فيه {tick(f'{p}={q}')}" for p, q in want.items())
        c = {"c": [name(t) for t in tags]}
        got = [v] if w == "find" else list(v)
        self.add(f"We want {en}. Look at the tags from top to bottom.", f"نبي {ar}. نشوف الوسوم من فوق لتحت.", c)
        h, n = [], 0
        for i, t in enumerate(tags):
            ok = any(t is g for g in got)
            h = h + [[i, i + 1, "yes" if ok else "no"]]
            miss = f"it is not {tick('<' + a[0] + '>')}" if t.name != a[0] else "the attribute does not match"
            missa = f"مو {tick('<' + a[0] + '>')}" if t.name != a[0] else "الصفة ما تطابق"
            n += ok
            self.add(f"{tick(name(t))}: " + ("this one fits." if ok else miss + "."), f"{tick(name(t))}: " + ("هذا يطابق." if ok else missa + "."), c, h)
            if ok and w == "find":
                return self.add("`find` stops at the first one.", "`find` توقف عند أول واحد.", c, h)
        if w == "find_all":
            self.add(f"`find_all` gives all of them: {n}.", f"`find_all` تعطيهم كلهم: {n}.", c, h)

    # ---- regular expressions, really compared
    def regex(self, w, pat, a, v):
        try:
            toks = rx.parse(pat)
            if w == "compile":
                return self.pattern(pat, toks, "This is what the pattern asks for. Nothing is searched yet.", "هذا اللي يطلبه النمط، وللحين ما بحثنا في شيء.")
            s = a[1] if w == "sub" else a[0]
            if type(s) is not str or len(s) > 60 or w not in ("search", "match", "fullmatch", "findall", "sub", "split"):
                raise rx.No
            M = rx.Match(toks + ([rx.Tok("$", src="")] if w == "fullmatch" else []), s)
            real = {"search": lambda: [re.search(pat, s)], "match": lambda: [re.match(pat, s)], "fullmatch": lambda: [re.fullmatch(pat, s)]}.get(w, lambda: list(re.finditer(pat, s)))()
            real = [m.span() for m in real if m]
            tries, spans, i = [], [], 0
            only = w in ("match", "fullmatch") or toks and toks[0].k == "^"
            while i <= len(s):
                e, path = M.at(i)
                tries.append((i, e, path, M.best))
                if e is not None:
                    spans.append((i, e))
                    if e == i or w in ("search", "match", "fullmatch"):
                        break
                    i = e
                else:
                    i += 1
                if only:
                    break
            if spans != real or any(p == q for p, q in spans):
                raise rx.No
        except (rx.No, RecursionError, IndexError):
            return self.add(f"The pattern is {tick(pat)}. The result is {tick(disp(v))}.", f"النمط {tick(pat)}. والنتيجة {tick(disp(v))}.")
        self.pattern(pat, toks, "First read the pattern, piece by piece.", "أول شي نقرأ النمط قطعة قطعة.")
        c = {**self.cells(s), "p": [t.src for t in toks], "k": 1}
        if w in ("match", "fullmatch"):
            self.add("`match` only tries at the very start of the text." if w == "match" else "`fullmatch` must cover the whole text.", "`match` تجرّب من بداية النص بس." if w == "match" else "`fullmatch` لازم تغطي النص كله.", c, [[0, 1, "now"]])
        multi = w in ("findall", "sub", "split")
        parts, at, n = [], 0, 0
        j = 0
        while j < len(tries):
            i, e, path, best = tries[j]
            if e is None:
                if best is None or i >= len(s):
                    j += 1
                    continue
                t, pos, p, why = best
                if not p or all(q[1] == q[2] for q in p):
                    # several places in a row that fail at once
                    z = j
                    while z + 1 < len(tries) and tries[z + 1][1] is None and tries[z + 1][3] and tries[z + 1][0] < len(s) and tries[z + 1][3][0] is t and tries[z + 1][3][3] == why and all(q[1] == q[2] for q in tries[z + 1][3][2]):
                        z += 1
                    self.fail(c, toks, t, s, i, tries[z][0], pos, (), why, only)
                    j = z + 1
                    continue
                self.fail(c, toks, t, s, i, i, pos, p, why, only)
                j += 1
                continue
            n += 1
            if not multi:
                done = [[0, i, "old"]] if i else []
                for t, p, q, extra in path:
                    if not t.src:
                        continue
                    k = toks.index(t)
                    en, ar = t.name()
                    if t.k in "^$":
                        self.add("`^`: we are at the start of the text. Good." if t.k == "^" else "`$`: we are at the end of the text. Good.", "`^`: احنا في بداية النص. تمام." if t.k == "^" else "`$`: احنا في نهاية النص. تمام.", c, done + [[p, p, "now"]], p=k)
                        continue
                    if t.k == "look":
                        self.add(f"{tick(t.src)}: {en}. " + (f"Found {tick(s[slice(*extra)])}." if type(extra) is tuple else "That holds."), f"{tick(t.src)}: {ar}. " + (f"لقينا {tick(s[slice(*extra)])}." if type(extra) is tuple else "متحقق."), c, done + ([[extra[0], extra[1], "yes"]] if type(extra) is tuple else []), p=k)
                        continue
                    if p == q:
                        self.add(f"{tick(t.src)}: nothing here fits, and that is allowed.", f"{tick(t.src)}: ما فيه شيء يناسب، وهذا مسموح.", c, done, p=k)
                        continue
                    done = done + [[p, q, "yes"]]
                    b, ba = (f" It could take {extra} more, but gives {'it' if extra == 1 else 'them'} back so the rest can fit.", f" كانت تقدر تاخذ {extra} زيادة، بس تركتها عشان الباقي يطابق.") if type(extra) is int else ("", "")
                    self.add(f"{tick(t.src)} is {en}. {tick(s[p:q])} fits.{b}", f"{tick(t.src)} يعني {ar}. و{tick(s[p:q])} يطابق.{ba}", c, done, p=k)
                self.add(f"Every piece fits, so the match is {tick(s[i:e])}, from index {i} to {e - 1}.", f"كل القطع تطابقت، فالتطابق هو {tick(s[i:e])} من الفهرس {i} إلى {e - 1}.", c, [[i, e, "yes"]])
            else:
                piece = s[i:e]
                if w == "findall":
                    parts.append(piece)
                    self.add(f"At index {i}, {tick(piece)} fits. Add it to the list and go on after it.", f"عند الفهرس {i}، {tick(piece)} يطابق. نضيفه للقائمة ونكمل بعده.", c, [[0, i, "old"], [i, e, "yes"]], disp(list(v[:n])))
                elif w == "sub":
                    parts += [s[at:i], a[0]]
                    self.add(f"At index {i}, {tick(piece)} fits. Write {tick(disp(a[0]))} instead.", f"عند الفهرس {i}، {tick(piece)} يطابق. نكتب مكانه {tick(disp(a[0]))}.", c, [[0, i, "old"], [i, e, "yes"]], disp("".join(parts)))
                else:
                    parts.append(s[at:i])
                    self.add(f"At index {i}, {tick(piece)} fits. Cut here: the part before it is {tick(disp(s[at:i]))}.", f"عند الفهرس {i}، {tick(piece)} يطابق. نقطع هنا: الجزء اللي قبله {tick(disp(s[at:i]))}.", c, [[0, at, "old"], [at, i, "yes"], [i, e, "no"]], disp(parts))
                at = e
            j += 1
        if multi:
            self.add(f"No more matches. The result is {tick(disp(v))}.", f"ما بقى تطابق. النتيجة {tick(disp(v))}.", c, [[p, q, "yes"] for p, q in spans])
        elif not spans:
            self.add("No place worked, so the result is `None`." if not only else "It did not fit, so the result is `None`.", "ولا مكان ضبط، فالنتيجة `None`." if not only else "ما تطابق، فالنتيجة `None`.", c, [[0, len(s), "no"]])

    def once(self, k):
        seen = self.why.__dict__.setdefault("seen", set())
        return k not in seen and not seen.add(k)

    def pattern(self, pat, toks, en, ar):
        if not self.once(("re", pat)):
            return
        self.add(en, ar, {"p": [t.src for t in toks], "k": 1, "d": [list(t.name()) for t in toks]})

    def fail(self, c, toks, t, s, i, z, pos, p, why, only):
        k = toks.index(t) if t in toks else None
        en, ar = t.name()
        src = tick(t.src or "end")
        old = [[0, i, "old"]] if i else []
        tail, ta = ("", "") if only else (" Move one place to the right.", " نتحرك خانة لليمين.")
        if not p:
            here = s[i:z + 1]
            if t.k == "look":
                return self.add(f"{src}: {en}. That is not the case, so it fails.", f"{src}: {ar}. وهذا مو متحقق، فما يطابق.", c, [[pos, len(s), "no"]], p=k)
            if t.k == "^":
                return self.add("`^` needs the start of the text.", "`^` تبي بداية النص.", c, [[i, z + 1, "no"]], p=k)
            what = tick(here) if z == i else many(tick(q) for q in dict.fromkeys(here)) if len(here) <= 6 else tick(here)
            wa = tick(here) if z == i else many((tick(q) for q in dict.fromkeys(here)), True) if len(here) <= 6 else tick(here)
            a, b = self.need(t)
            return self.add((f"Index {i}" if z == i else f"Indexes {i} to {z}") + f": we need {a}, but we see {what}. No match." + ("" if only else " Move on."), (f"الفهرس {i}" if z == i else f"الفهارس من {i} إلى {z}") + f": نحتاج {b}، والموجود {wa}. ما تطابق." + ("" if only else " نكمل."), c, old + [[i, z + 1, "no"]], p=k)
        ok = [[q[1], q[2], "yes"] for q in p if q[2] > q[1]]
        took = s[i:max(q[2] for q in p)]
        a, b = self.need(t)
        if why == "end":
            self.add(f"Start at index {i}: {tick(took)} fits so far. But `$` needs the end of the text, and {tick(s[pos])} comes next. No match from here.{tail}", f"نبدأ من الفهرس {i}: {tick(took)} مطابق للحين. لكن `$` تبي نهاية النص، والجاي {tick(s[pos])}. ما تطابق من هنا.{ta}", c, old + ok + [[pos, pos + 1, "no"]], p=k)
        elif why == "over":
            self.add(f"Start at index {i}: {tick(took)} fits so far. We still need {a}, but the text is over. No match from here.{tail}", f"نبدأ من الفهرس {i}: {tick(took)} مطابق للحين. باقي نحتاج {b}، والنص خلص. ما تطابق من هنا.{ta}", c, old + ok, p=k)
        else:
            self.add(f"Start at index {i}: {tick(took)} fits so far. Then we need {a}, but we see {tick(s[pos])}. No match from here.{tail}", f"نبدأ من الفهرس {i}: {tick(took)} مطابق للحين. بعده نحتاج {b}، والموجود {tick(s[pos])}. ما تطابق من هنا.{ta}", c, old + ok + [[pos, pos + 1, "no"]], p=k)

    def need(self, t):
        if t.k == "str":
            return tick(t.text), tick(t.text)
        if t.k in ("ch", "any"):
            return t.en, t.ar
        if t.k == "$":
            return "the end of the text", "نهاية النص"
        return t.name()
