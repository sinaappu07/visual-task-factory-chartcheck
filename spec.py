"""Chart specification + question generation.

A *spec* is pure data (JSON-serialisable): which chart, which numbers, which
difficulty knobs, and 5 questions whose answers are computed from the numbers,
never from the picture. The RNG draw order below is mirrored exactly in
index.html so seeds are portable.
"""
from .rng import Rng

CHART_TYPES = ["bar", "line", "pie", "stacked"]
DIFFICULTIES = ["easy", "medium", "hard"]

MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

DOMAINS = [
    dict(key="sales", title="Monthly sales", unit="Rs lakh", noun="month", ordered=True,
         labels=MONTHS, lo=20, hi=95),
    dict(key="aqi", title="Average AQI by city", unit="AQI", noun="city", ordered=False,
         labels=["Delhi", "Mumbai", "Kolkata", "Chennai", "Bengaluru", "Hyderabad", "Pune",
                 "Jaipur", "Lucknow", "Patna", "Ahmedabad", "Surat"], lo=60, hi=320),
    dict(key="branch", title="Students enrolled by branch", unit="students", noun="branch",
         ordered=False,
         labels=["CSE", "ECE", "ME", "CE", "EE", "IT", "AI&DS", "Chemical", "Biotech",
                 "Mining", "Textile", "Aerospace"], lo=40, hi=180),
    dict(key="overs", title="Runs scored per over", unit="runs", noun="over", ordered=True,
         labels=["Over %d" % i for i in range(1, 13)], lo=2, hi=24),
    dict(key="rain", title="Monthly rainfall", unit="mm", noun="month", ordered=True,
         labels=MONTHS, lo=5, hi=320),
    dict(key="opd", title="OPD patients by department", unit="patients", noun="department",
         ordered=False,
         labels=["Cardiology", "Neurology", "Orthopedics", "Pediatrics", "ENT", "Dermatology",
                 "Oncology", "Radiology", "Urology", "Dental", "Ophthalmology", "Gynecology"],
         lo=30, hi=260),
    dict(key="downloads", title="Weekly app downloads", unit="thousand", noun="week",
         ordered=True, labels=["Wk %d" % i for i in range(1, 13)], lo=10, hi=90),
]

SERIES_SETS = [["2024", "2025", "2026"], ["North", "South", "West"], ["Online", "Retail", "Wholesale"]]

# trunc: 1 always, 0 never, None -> 50/50 drawn from the RNG
DIFF = {
    "easy": dict(nmin=4, nmax=5, value_labels=True, similar=False, grid=True, rotate=False, trunc=0),
    "medium": dict(nmin=6, nmax=8, value_labels=False, similar=False, grid=True, rotate=False, trunc=None),
    "hard": dict(nmin=9, nmax=12, value_labels=False, similar=True, grid=False, rotate=True, trunc=1),
}


def _draw_distinct(r, n, lo, hi):
    used, vals = set(), []
    for _ in range(n):
        v = r.int(lo, hi)
        while v in used:
            v = r.int(lo, hi)
        used.add(v)
        vals.append(v)
    return vals


def _gaps_ok(vals, g):
    s = sorted(vals, reverse=True)
    if len(set(vals)) != len(vals):
        return False
    if s[0] - s[1] < g:
        return False
    if len(s) >= 3 and s[1] - s[2] < g:
        return False
    return s[-2] - s[-1] >= g


def _diffs_ok(vals, g):
    d = sorted([vals[i + 1] - vals[i] for i in range(len(vals) - 1)], reverse=True)
    return d[0] - d[1] >= g


def _axis(max_v, min_v, truncated):
    step = 5 if max_v <= 60 else 10 if max_v <= 150 else 20 if max_v <= 400 else 50
    amax = ((max_v * 112 // 100 + step - 1) // step) * step
    amin = (min_v * 3 // 4) // 5 * 5 if truncated else 0
    if amin >= min_v:
        amin = 0
    return dict(min=amin, max=amax, step=step, truncated=amin > 0)


def _argmax(a):
    best = 0
    for i in range(1, len(a)):
        if a[i] > a[best]:
            best = i
    return best


def _argmin(a):
    best = 0
    for i in range(1, len(a)):
        if a[i] < a[best]:
            best = i
    return best


def _second(a):
    first = _argmax(a)
    best = -1
    for i in range(len(a)):
        if i != first and (best < 0 or a[i] > a[best]):
            best = i
    return best


def _pair(r, n):
    i = r.int(0, n - 1)
    j = r.int(0, n - 2)
    if j >= i:
        j += 1
    return i, j


def make_spec(seed, chart_type, difficulty):
    if chart_type not in CHART_TYPES or difficulty not in DIFFICULTIES:
        raise ValueError("unknown chart_type/difficulty")
    cfg = DIFF[difficulty]
    r = Rng(seed)
    cands = [d for d in DOMAINS if (chart_type != "line" or d["ordered"])]
    dom = cands[r.int(0, len(cands) - 1)]
    n = r.int(cfg["nmin"], cfg["nmax"])
    if chart_type == "stacked":
        n = min(n, 8)
    if chart_type == "pie":
        n = min(n, 10)
    labels = dom["labels"][:n] if dom["ordered"] else r.shuffled(dom["labels"])[:n]
    tr = r.next()
    trunc_flag = cfg["trunc"] == 1 or (cfg["trunc"] is None and tr < 0.5)
    truncated_wanted = trunc_flag and chart_type in ("bar", "line")
    lo, hi = dom["lo"], dom["hi"]
    g = max(2, (hi - lo) * 4 // 100)

    series = []
    if chart_type == "stacked":
        names = SERIES_SETS[r.int(0, 2)]
        lo2, hi2 = max(1, lo // 3), max(max(1, lo // 3) + 10, hi // 3)
        for _attempt in range(200):
            cols = [_draw_distinct(r, len(names), lo2, hi2) for _ in range(n)]
            rows = [[cols[c][s] for c in range(n)] for s in range(len(names))]
            totals = [sum(cols[c]) for c in range(n)]
            if _gaps_ok(totals, 2):
                break
        else:
            raise RuntimeError("could not draw unambiguous stacked data")
        series = [dict(name=names[s], values=rows[s]) for s in range(len(names))]
        plotted_max, plotted_min = max(totals), min(totals)
    else:
        for _attempt in range(200):
            vals = _draw_distinct(r, n, lo, hi)
            if _gaps_ok(vals, g) and (chart_type != "line" or _diffs_ok(vals, g)):
                break
        else:
            raise RuntimeError("could not draw unambiguous data")
        series = [dict(name=dom["title"], values=vals)]
        plotted_max, plotted_min = max(vals), min(vals)

    axis = None if chart_type == "pie" else _axis(plotted_max, plotted_min, truncated_wanted)
    knobs = dict(n=n, truncated_axis=bool(axis and axis["truncated"]), value_labels=cfg["value_labels"],
                 similar_colors=cfg["similar"], gridlines=cfg["grid"], rotate_labels=cfg["rotate"])

    spec = dict(id="cc-%d-%s-%s" % (seed, chart_type, difficulty), seed=seed, chart_type=chart_type,
                difficulty=difficulty, domain=dom["key"], title=dom["title"], unit=dom["unit"],
                noun=dom["noun"], ordered=dom["ordered"], labels=labels, series=series,
                axis=axis, knobs=knobs)
    spec["questions"] = _questions(r, spec)
    return spec


def _q(i, qtype, text, answer, atype, choices=None, tol=None, params=None):
    return dict(id="q%d" % i, type=qtype, text=text, answer=answer, answer_type=atype,
                choices=choices, tolerance=tol, params=params or {})


def _questions(r, spec):
    ct, labels, noun, unit = spec["chart_type"], spec["labels"], spec["noun"], spec["unit"]
    n = len(labels)
    qs = []
    if ct == "stacked":
        names = [s["name"] for s in spec["series"]]
        totals = [sum(s["values"][c] for s in spec["series"]) for c in range(n)]
        mx = max(max(s["values"]) for s in spec["series"])
        qs.append(_q(1, "total_max", "Which %s has the highest total (all segments combined)?" % noun,
                     labels[_argmax(totals)], "label", labels))
        qs.append(_q(2, "total_min", "Which %s has the lowest total (all segments combined)?" % noun,
                     labels[_argmin(totals)], "label", labels))
        c = r.int(0, n - 1)
        col = [s["values"][c] for s in spec["series"]]
        qs.append(_q(3, "segment_max", "In %s, which segment is the largest?" % labels[c],
                     names[_argmax(col)], "label", names, params=dict(cat=labels[c])))
        c2 = r.int(0, n - 1)
        s2 = r.int(0, len(names) - 1)
        qs.append(_q(4, "segment_value", "What is the value of the %s segment for %s? (in %s)" % (names[s2], labels[c2], unit),
                     spec["series"][s2]["values"][c2], "number", None, (mx * 8 + 99) // 100,
                     dict(cat=labels[c2], series=names[s2])))
        i, j = _pair(r, n)
        qs.append(_q(5, "total_compare", "Is the total for %s higher than the total for %s? Answer yes or no." % (labels[i], labels[j]),
                     "yes" if totals[i] > totals[j] else "no", "bool", ["yes", "no"],
                     params=dict(a=labels[i], b=labels[j])))
        return qs

    vals = spec["series"][0]["values"]
    mxv = max(vals)
    tol = (mxv * 6 + 99) // 100
    if ct == "pie":
        total = sum(vals)
        qs.append(_q(1, "max", "Which %s has the largest share?" % noun, labels[_argmax(vals)], "label", labels))
        qs.append(_q(2, "min", "Which %s has the smallest share?" % noun, labels[_argmin(vals)], "label", labels))
        i = r.int(0, n - 1)
        qs.append(_q(3, "share", "What percentage of the total does %s represent?" % labels[i],
                     (vals[i] * 200 + total) // (2 * total), "number", None, 2, dict(label=labels[i])))
        a, b = _pair(r, n)
        qs.append(_q(4, "compare", "Is the share of %s larger than the share of %s? Answer yes or no." % (labels[a], labels[b]),
                     "yes" if vals[a] > vals[b] else "no", "bool", ["yes", "no"], params=dict(a=labels[a], b=labels[b])))
        qs.append(_q(5, "second", "Which %s has the second-largest share?" % noun, labels[_second(vals)], "label", labels))
        return qs

    qs.append(_q(1, "max", "Which %s has the highest value?" % noun, labels[_argmax(vals)], "label", labels))
    qs.append(_q(2, "min", "Which %s has the lowest value?" % noun, labels[_argmin(vals)], "label", labels))
    i = r.int(0, n - 1)
    qs.append(_q(3, "value", "What is the approximate value for %s? (in %s)" % (labels[i], unit), vals[i],
                 "number", None, tol, dict(label=labels[i])))
    a, b = _pair(r, n)
    qs.append(_q(4, "compare", "Is %s higher than %s? Answer yes or no." % (labels[a], labels[b]),
                 "yes" if vals[a] > vals[b] else "no", "bool", ["yes", "no"], params=dict(a=labels[a], b=labels[b])))
    if ct == "line":
        diffs = [vals[k + 1] - vals[k] for k in range(n - 1)]
        k = _argmax(diffs)
        pairs = ["%s to %s" % (labels[x], labels[x + 1]) for x in range(n - 1)]
        qs.append(_q(5, "trend", "Between which two consecutive %ss is the biggest increase? Answer like 'A to B'." % noun,
                     pairs[k], "label", pairs))
    else:
        qs.append(_q(5, "second", "Which %s has the second-highest value?" % noun, labels[_second(vals)], "label", labels))
    return qs
