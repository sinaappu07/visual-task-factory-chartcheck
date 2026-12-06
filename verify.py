"""Independent verification of answer keys.

Two separate checks guard every task:
  1. verify_spec   - answers are re-derived with a *different code path* (sorting /
                     dict lookups, not the argmax scans used when the question was made).
  2. verify_render - numbers are read back out of the drawn matplotlib artists (bar
                     heights, line y-data, pie wedge angles) and the answers are
                     re-derived from the picture's own geometry.
If either disagrees with the stored key, the task is rejected.
"""


class VerificationError(Exception):
    pass


def _rank(labels, vals, reverse=True):
    return [l for _, l in sorted(zip(vals, labels), key=lambda t: t[0], reverse=reverse)]


def recompute(data, q):
    """data = dict(labels=[...], series=[dict(name, values)]); q = question dict."""
    labels, series = data["labels"], data["series"]
    t, p = q["type"], q.get("params", {})
    if len(series) > 1:
        names = [s["name"] for s in series]
        totals = [sum(s["values"][c] for s in series) for c in range(len(labels))]
        tot = dict(zip(labels, totals))
        if t == "total_max":
            return _rank(labels, totals)[0]
        if t == "total_min":
            return _rank(labels, totals)[-1]
        if t == "segment_max":
            c = labels.index(p["cat"])
            return _rank(names, [s["values"][c] for s in series])[0]
        if t == "segment_value":
            return series[names.index(p["series"])]["values"][labels.index(p["cat"])]
        if t == "total_compare":
            return "yes" if tot[p["a"]] > tot[p["b"]] else "no"
        raise VerificationError("unknown stacked question type %s" % t)
    vals = series[0]["values"]
    by = dict(zip(labels, vals))
    if t == "max":
        return _rank(labels, vals)[0]
    if t == "min":
        return _rank(labels, vals)[-1]
    if t == "second":
        return _rank(labels, vals)[1]
    if t == "value":
        return by[p["label"]]
    if t == "share":
        return (by[p["label"]] * 200 + sum(vals)) // (2 * sum(vals))
    if t == "compare":
        return "yes" if by[p["a"]] > by[p["b"]] else "no"
    if t == "trend":
        d = [(vals[i + 1] - vals[i], "%s to %s" % (labels[i], labels[i + 1])) for i in range(len(vals) - 1)]
        return max(d, key=lambda x: x[0])[1]
    raise VerificationError("unknown question type %s" % t)


def verify_spec(spec):
    for q in spec["questions"]:
        got = recompute(spec, q)
        if got != q["answer"]:
            raise VerificationError("%s %s: key=%r but independent recompute=%r" % (spec["id"], q["id"], q["answer"], got))
    return True


def verify_render(spec, extracted):
    """extracted = data read back from the rendered figure's artists."""
    if extracted["labels"] != spec["labels"]:
        raise VerificationError("%s: drawn labels %r != spec labels %r" % (spec["id"], extracted["labels"], spec["labels"]))
    if len(extracted["series"]) != len(spec["series"]):
        raise VerificationError("%s: series count mismatch" % spec["id"])
    for es, ss in zip(extracted["series"], spec["series"]):
        if es["name"] != ss["name"] or [round(v) for v in es["values"]] != ss["values"]:
            raise VerificationError("%s: drawn values for %r do not match the spec" % (spec["id"], ss["name"]))
    for q in spec["questions"]:
        got = recompute(extracted | {"labels": extracted["labels"]}, q)
        if got != q["answer"]:
            raise VerificationError("%s %s: picture implies %r but key says %r" % (spec["id"], q["id"], got, q["answer"]))
    return True
