"""A small regex matcher that remembers what it compared, so the page can show it.
Its answer is always checked against Python's own `re`; if they differ, nothing is shown."""


class No(Exception):
    pass


NAMES = {
    frozenset("0123456789"): ("a digit", "رقم"),
    frozenset("abcdefghijklmnopqrstuvwxyz"): ("a small letter", "حرف صغير"),
    frozenset("ABCDEFGHIJKLMNOPQRSTUVWXYZ"): ("a capital letter", "حرف كبير"),
}
_low, _up, _dig = "abcdefghijklmnopqrstuvwxyz", "ABCDEFGHIJKLMNOPQRSTUVWXYZ", "0123456789"
NAMES[frozenset(_low + _up)] = ("a letter", "حرف")
NAMES[frozenset(_low + _dig)] = ("a small letter or a digit", "حرف صغير أو رقم")
NAMES[frozenset(_up + _dig)] = ("a capital letter or a digit", "حرف كبير أو رقم")
NAMES[frozenset(_low + _up + _dig)] = ("a letter or a digit", "حرف أو رقم")
SHORT = {
    "d": (str.isdigit, "a digit", "رقم"), "w": (lambda c: c.isalnum() or c == "_", "a letter, a digit or `_`", "حرف أو رقم أو `_`"),
    "s": (str.isspace, "a space", "مسافة"),
}


class Tok:
    def __init__(self, k, **kw):
        self.k, self.lo, self.hi, self.src = k, 1, 1, ""
        self.__dict__.update(kw)

    def name(self):
        """(English, Arabic) meaning, with how many times."""
        k = self.k
        if k == "^":
            return "the text must start here", "لازم يبدأ النص من هنا"
        if k == "$":
            return "the text must end here", "لازم ينتهي النص هنا"
        if k == "look":
            a, b = seq_name(self.alts[0])
            if self.neg:
                return f"look ahead: there must be no {a}", f"نظرة للأمام: لازم ما يكون فيه {b}"
            return f"only look ahead: {a}. It uses up no characters", f"نظرة للأمام بس: {b}. ما تستهلك ولا حرف"
        if k == "str":
            return f"exactly `{self.text}`", f"نفس `{self.text}` بالضبط"
        if k == "group":
            if len(self.alts) > 1:
                w = [a[0].text if len(a) == 1 and a[0].k == "str" else "".join(t.src for t in a) for a in self.alts]
                a, b = "one of " + ", ".join(f"`{x}`" for x in w), "واحد من " + "، ".join(f"`{x}`" for x in w)
            else:
                a, b = seq_name(self.alts[0])
        else:
            a, b = self.en, self.ar
        lo, hi = self.lo, self.hi
        if (lo, hi) == (1, 1):
            return a, b
        n = {(0, None): ("zero or more times", "صفر أو أكثر"), (1, None): ("one or more times", "مرة أو أكثر"), (0, 1): ("once or not at all", "مرة أو ولا مرة")}.get((lo, hi))
        if not n:
            n = (f"exactly {lo} times", f"{lo} مرات بالضبط") if lo == hi else (f"at least {lo} times", f"{lo} مرات على الأقل") if hi is None else (f"{lo} to {hi} times", f"من {lo} إلى {hi} مرات")
        return f"{a}, {n[0]}", f"{b}، {n[1]}"


def seq_name(items):
    # `.*X` inside a lookahead simply means: X is somewhere ahead
    out_en, out_ar = [], []
    for t in items:
        if t.k == "any" and (t.lo, t.hi) == (0, None):
            continue
        a, b = t.name()
        out_en.append(a)
        out_ar.append(b)
    if not out_en:
        return "anything", "أي شيء"
    some = len(items) > 1 and items[0].k == "any" and items[0].hi is None
    return " then ".join(out_en) + (" somewhere" if some else ""), " ثم ".join(out_ar) + (" في أي مكان" if some else "")


def parse(p):
    pos = 0

    def alts(depth):
        nonlocal pos
        out, cur = [], []
        while pos < len(p):
            c = p[pos]
            if c == ")":
                if not depth:
                    raise No
                break
            if c == "|":
                pos += 1
                out.append(cur)
                cur = []
                continue
            cur.append(one(depth))
        out.append(cur)
        return [glue(x) for x in out]

    def one(depth):
        nonlocal pos
        s, c = pos, p[pos]
        pos += 1
        if c in "^$":
            return Tok(c, src=c)
        if c == ".":
            t = Tok("any", ok=lambda x: x != "\n", en="any character", ar="أي حرف")
        elif c == "[":
            t = klass()
        elif c == "\\":
            if pos >= len(p):
                raise No
            e = p[pos]
            pos += 1
            if e in SHORT:
                f, a, b = SHORT[e]
                t = Tok("ch", ok=f, en=a, ar=b)
            elif e.isalnum():
                raise No
            else:
                t = Tok("str", text=e)
        elif c == "(":
            k, neg = "group", False
            if p.startswith("?=", pos) or p.startswith("?!", pos):
                k, neg = "look", p[pos + 1] == "!"
                pos += 2
            elif p.startswith("?:", pos):
                pos += 2
            elif p.startswith("?", pos):
                raise No
            a = alts(depth + 1)
            if pos >= len(p):
                raise No
            pos += 1
            t = Tok(k, alts=a, neg=neg)
        elif c in "*+?{":
            raise No
        else:
            t = Tok("str", text=c)
        if pos < len(p) and p[pos] in "*+?{":
            q = p[pos]
            if q == "{":
                e = p.find("}", pos)
                a = p[pos + 1:e].split(",")
                if e < 0 or not all(x.strip().isdigit() or not x for x in a) or not a[0]:
                    raise No
                t.lo, t.hi = int(a[0]), int(a[0]) if len(a) == 1 else int(a[1]) if a[1] else None
                pos = e + 1
            else:
                t.lo, t.hi = {"*": (0, None), "+": (1, None), "?": (0, 1)}[q]
                pos += 1
            if pos < len(p) and p[pos] in "*+?{" or t.k == "look":
                raise No
            t.q = 1
            if t.k == "str":
                ch = t.text
                t = Tok("ch", ok=lambda x: x == ch, en=f"`{ch}`", ar=f"`{ch}`", lo=t.lo, hi=t.hi)
        t.src = p[s:pos]
        return t

    def klass():
        nonlocal pos
        neg = pos < len(p) and p[pos] == "^"
        pos += neg
        chars, preds, words, first = set(), [], [], True
        while True:
            if pos >= len(p):
                raise No
            c = p[pos]
            if c == "]" and not first:
                pos += 1
                break
            first = False
            pos += 1
            if c == "\\":
                c = p[pos]
                pos += 1
                if c in SHORT:
                    preds.append(SHORT[c][0])
                    words.append(SHORT[c][1:])
                    continue
                if c.isalnum():
                    raise No
            if pos + 1 < len(p) and p[pos] == "-" and p[pos + 1] != "]":
                e = p[pos + 1]
                pos += 2
                if e == "\\":
                    raise No
                chars |= {chr(x) for x in range(ord(c), ord(e) + 1)}
            else:
                chars.add(c)
        base = {}
        if not words and not neg and frozenset(chars) in NAMES:
            a, b = NAMES[frozenset(chars)]
        else:
            rest, en, ar = set(chars), [w[0] for w in words], [w[1] for w in words]
            for k in (_low + _up + _dig, _low + _up, _up + _dig, _low + _dig, _low, _up, _dig):
                if set(k) <= rest:
                    rest -= set(k)
                    en.append(NAMES[frozenset(k)][0])
                    ar.append(NAMES[frozenset(k)][1])
            if rest:
                r = " ".join(sorted(rest)).replace("`", "")
                en.append(f"one of `{r}`" if len(rest) > 1 else f"`{r}`")
                ar.append(f"واحد من `{r}`" if len(rest) > 1 else f"`{r}`")
            a, b = " or ".join(en), " أو ".join(ar)
        if neg:
            a, b = "anything except " + a, "أي شيء غير " + b
        return Tok("ch", ok=lambda x: (x in chars or any(f(x) for f in preds)) != neg, en=a, ar=b)

    out = alts(0)
    if len(out) > 1:
        return [Tok("group", alts=out, neg=False, src=p)]
    return out[0]


def glue(items):
    """Plain characters in a row become one piece of text."""
    out = []
    for t in items:
        if t.k == "str" and out and out[-1].k == "str" and t.lo == t.hi == 1:
            out[-1] = Tok("str", text=out[-1].text + t.text, src=out[-1].src + t.src)
        else:
            out.append(t)
    return out


class Match:
    """All ways to match `items` at one position, best failure kept."""

    def __init__(self, items, text):
        self.items, self.text, self.n, self.best, self.quiet = items, text, 0, None, 0

    def at(self, s):
        self.best = None
        for e, path in self.seq(self.items, 0, s, ()):
            return e, path
        return None, None

    def bad(self, t, pos, path, why):
        if not self.quiet and (self.best is None or pos > self.best[1]):
            self.best = (t, pos, path, why)

    def seq(self, items, i, pos, path):
        self.n += 1
        if self.n > 30000:
            raise No
        if i == len(items):
            yield pos, path
            return
        t, x = items[i], self.text
        go = lambda p, take: self.seq(items, i + 1, p, path + (take,))
        if t.k == "^":
            if pos == 0:
                yield from go(pos, (t, pos, pos, None))
            else:
                self.bad(t, pos, path, "start")
        elif t.k == "$":
            if pos == len(x) or pos == len(x) - 1 and x[pos] == "\n":
                yield from go(pos, (t, pos, pos, None))
            else:
                self.bad(t, pos, path, "end")
        elif t.k == "str":
            k = 0
            while k < len(t.text) and pos + k < len(x) and x[pos + k] == t.text[k]:
                k += 1
            if k == len(t.text):
                yield from go(pos + k, (t, pos, pos + k, None))
            else:
                self.bad(t, pos + k, path + ((t, pos, pos + k, "part"),) if k else path, "char" if pos + k < len(x) else "over")
        elif t.k in ("ch", "any"):
            k = 0
            while (t.hi is None or k < t.hi) and pos + k < len(x) and t.ok(x[pos + k]):
                k += 1
            if k < t.lo:
                self.bad(t, pos + k, path + ((t, pos, pos + k, "part"),) if k else path, ("char" if pos + k < len(x) else "over"))
            for j in range(k, t.lo - 1, -1):
                yield from go(pos + j, (t, pos, pos + j, k - j or None))
        elif t.k == "look":
            self.quiet += 1
            hit = None
            for a in t.alts:
                hit = next(self.seq(a, 0, pos, ()), None)
                if hit:
                    break
            self.quiet -= 1
            if bool(hit) != t.neg:
                yield from go(pos, (t, pos, pos, hit[1][-1][1:3] if hit and hit[1] else None))
            else:
                self.bad(t, pos, path, "look")
        else:
            yield from self.group(t, items, i, pos, path, 0, pos)

    def group(self, t, items, i, start, path, k, pos):
        if t.hi is None or k < t.hi:
            for a in t.alts:
                for e, _ in self.seq(a, 0, pos, path):
                    if e == pos and k >= t.lo:
                        continue
                    yield from self.group(t, items, i, start, path, k + 1, e)
        if k >= t.lo:
            yield from self.seq(items, i + 1, pos, path + ((t, start, pos, None),))
