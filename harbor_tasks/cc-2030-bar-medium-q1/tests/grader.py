"""Deterministic auto-grader. Free-form model replies are reduced to one answer and
compared against the verified key; no model is used for grading."""
import re

_ANS = re.compile(r"ANSWER\s*[:\-]\s*(.+)", re.IGNORECASE)
_NUM = re.compile(r"-?\d[\d,]*\.?\d*")


def _norm(s):
    s = s.casefold().replace("→", " to ").replace("->", " to ").replace("–", " to ")
    s = re.sub(r"[^\w&\s]", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def _clean(s):
    s = s.replace("→", " to ").replace("->", " to ").replace("–", " to ")
    s = re.sub(r"[^\w&\s]", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def extract_final(response):
    if response is None:
        return ""
    hits = _ANS.findall(response)
    if hits:
        return hits[-1].strip()
    lines = [l.strip() for l in response.strip().splitlines() if l.strip()]
    return lines[-1] if lines else ""


def _whole(needle, hay):
    return re.search(r"(?<!\w)%s(?!\w)" % re.escape(needle), hay) is not None


def grade(question, response):
    """Return dict(correct, parsed, reason)."""
    final = extract_final(response)
    if not final:
        return dict(correct=False, parsed="", reason="empty answer")
    at, truth = question["answer_type"], question["answer"]
    if at == "bool":
        words = re.findall(r"\b(yes|no)\b", final.casefold())
        if len(set(words)) != 1:
            return dict(correct=False, parsed=final, reason="no single yes/no found")
        return dict(correct=words[0] == truth, parsed=words[0], reason="bool compare")
    if at == "number":
        m = _NUM.search(final)
        if not m:
            return dict(correct=False, parsed=final, reason="no number found")
        try:
            val = float(m.group(0).replace(",", "").rstrip("."))
        except ValueError:
            return dict(correct=False, parsed=final, reason="unparseable number")
        ok = abs(val - truth) <= question["tolerance"]
        return dict(correct=ok, parsed=val, reason="|%g - %g| %s tol %g" % (val, truth, "<=" if ok else ">", question["tolerance"]))
    nf, nt = _norm(final), _norm(truth)
    if nf == nt:
        return dict(correct=True, parsed=final, reason="exact label")
    # sentence-style answers: look for option names. Case-sensitive first so "It is CSE" does
    # not also match the option "IT"; the case-insensitive pass skips 1-2 letter options.
    cs = _clean(final)
    present = {c for c in question["choices"] if _whole(_clean(c), cs)}
    if not present:
        ci = cs.casefold()
        present = {c for c in question["choices"] if len(c) > 2 and _whole(_clean(c).casefold(), ci)}
    if present == {truth}:
        return dict(correct=True, parsed=final, reason="only the true label is named")
    if len(present) > 1:
        return dict(correct=False, parsed=final, reason="hedged: several labels named")
    return dict(correct=False, parsed=final, reason="wrong label")
