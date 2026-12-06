"""Mutation testing: deliberately break things and prove the checks notice.

  A. answer mutants    - wrong answers the grader MUST reject, and harmless variants it MUST accept
  B. renderer mutants  - a buggy renderer (reversed labels, sorted bars, shifted value) the
                         render-verification MUST catch
  C. answer-key mutants - a corrupted key the independent recompute MUST catch
"""
import copy
import tempfile
from pathlib import Path

from .grader import grade
from .pipeline import load_tasks
from .render import render
from .verify import VerificationError, verify_render, verify_spec


def _wrong_other(q, step):
    ch = q["choices"]
    i = ch.index(q["answer"])
    return ch[(i + step) % len(ch)]


def answer_mutants(q):
    """yield (name, expect_correct, response)"""
    t, at = q["answer"], q["answer_type"]
    if at == "label":
        if len(q["choices"]) > 1:
            yield "label:neighbour_label", False, "ANSWER: %s" % _wrong_other(q, 1)
            yield "label:other_label", False, "ANSWER: %s" % _wrong_other(q, 2 if len(q["choices"]) > 2 else 1)
            yield "label:hedge_all_options", False, "It could be any of these. ANSWER: %s" % ", ".join(q["choices"])
        yield "label:empty", False, ""
        yield "label:uppercase_variant", True, "ANSWER: %s" % t.upper()
        yield "label:verbose_sentence", True, "Looking at the chart, the answer is %s.\nANSWER: %s." % (t, t)
        yield "label:no_marker_sentence", True, "It is %s" % t
    elif at == "bool":
        yield "bool:flipped", False, "ANSWER: %s" % ("no" if t == "yes" else "yes")
        yield "bool:both_words", False, "ANSWER: yes and no"
        yield "bool:caps_with_dot", True, "ANSWER: %s." % t.upper()
    else:
        tol = q["tolerance"]
        yield "number:plus_tol_plus_1", False, "ANSWER: %d" % (t + tol + 1)
        yield "number:minus_tol_minus_1", False, "ANSWER: %d" % (t - tol - 1)
        yield "number:times_ten", False, "ANSWER: %d" % (t * 10)
        yield "number:no_number", False, "ANSWER: about the same"
        yield "number:exact_tolerance_edge_plus", True, "ANSWER: %d" % (t + tol)
        yield "number:exact_tolerance_edge_minus", True, "ANSWER: %d" % (t - tol)
        yield "number:with_unit_text", True, "ANSWER: ~%d units" % t
        yield "number:decimal_form", True, "ANSWER: %d.0" % t


def run_all(tasks_dir, log=print):
    tasks = load_tasks(tasks_dir)
    rows = {}

    def bump(cat, name, expect, ok):
        r = rows.setdefault((cat, name), dict(category=cat, mutant=name, expected=expect, total=0, as_expected=0))
        r["total"] += 1
        r["as_expected"] += int(ok)

    for t in tasks:  # A
        for q in t["key"]:
            for name, expect, resp in answer_mutants(q):
                bump("A answer mutants", name, "accepted" if expect else "rejected", grade(q, resp)["correct"] == expect)

    with tempfile.TemporaryDirectory() as tmp:  # B
        for t in tasks:
            sp = t["spec"]
            for fault in ("reverse_labels", "sorted_values", "wrong_value"):
                if fault != "reverse_labels" and len(sp["series"]) != 1:
                    continue
                if fault == "sorted_values" and sp["series"][0]["values"] == sorted(sp["series"][0]["values"]):
                    continue
                try:
                    ex = render(sp, Path(tmp) / "x.png", _fault=fault)
                    verify_render(sp, ex)
                    caught = False
                except VerificationError:
                    caught = True
                bump("B renderer mutants", "render:" + fault, "rejected", caught)

    for t in tasks:  # C
        for qi in range(len(t["spec"]["questions"])):
            sp = copy.deepcopy(t["spec"])
            q = sp["questions"][qi]
            if q["answer_type"] == "number":
                q["answer"] += q["tolerance"] + 3
            elif q["answer_type"] == "bool":
                q["answer"] = "no" if q["answer"] == "yes" else "yes"
            else:
                q["answer"] = _wrong_other(q, 1)
            try:
                verify_spec(sp)
                caught = False
            except VerificationError:
                caught = True
            bump("C answer-key mutants", "key:corrupted_" + q["answer_type"], "rejected", caught)

    out = sorted(rows.values(), key=lambda r: (r["category"], r["mutant"]))
    total = sum(r["total"] for r in out)
    good = sum(r["as_expected"] for r in out)
    for r in out:
        log("  %-22s %-36s expect %-8s %3d/%3d" % (r["category"], r["mutant"], r["expected"], r["as_expected"], r["total"]))
    log("  MUTATION SCORE: %d/%d behaved as expected (%.1f%%)" % (good, total, 100 * good / max(1, total)))
    return dict(score=good / max(1, total), total=total, as_expected=good, rows=out)
