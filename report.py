"""Aggregate results into a markdown report and data/data.js (used by index.html)."""
import json
from pathlib import Path

from .pipeline import load_tasks


def _group(rows, keyfn):
    out = {}
    for r in rows:
        k = str(keyfn(r))
        a = out.setdefault(k, [0, 0])
        a[0] += int(r["correct"])
        a[1] += 1
    return {k: dict(correct=a[0], total=a[1], accuracy=a[0] / a[1]) for k, a in sorted(out.items())}


def summarize(res):
    rows = res["rows"]
    return dict(
        solver=res["solver"], created=res.get("created"), n=res["n"], accuracy=res["accuracy"],
        by_difficulty=_group(rows, lambda r: r["difficulty"]),
        by_chart=_group(rows, lambda r: r["chart_type"]),
        by_qtype=_group(rows, lambda r: r["q_type"]),
        by_domain=_group(rows, lambda r: r["domain"]),
        by_truncated=_group([r for r in rows if r["chart_type"] in ("bar", "line")], lambda r: "truncated axis" if r["knobs"]["truncated_axis"] else "zero-based axis"),
        by_labels=_group(rows, lambda r: "value labels shown" if r["knobs"]["value_labels"] else "no value labels"),
        by_colors=_group(rows, lambda r: "similar colours" if r["knobs"]["similar_colors"] else "distinct colours"),
    )


def weakest(summary, min_total=6, k=4):
    slices = []
    for dim in ("by_difficulty", "by_chart", "by_qtype", "by_truncated", "by_labels", "by_colors"):
        for name, v in summary[dim].items():
            if v["total"] >= min_total:
                slices.append((v["accuracy"], dim[3:], name, v["correct"], v["total"]))
    return sorted(slices)[:k]


def build(results_dir, tasks_dir, out_dir):
    rdir, out = Path(results_dir), Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    summaries = []
    for p in sorted(rdir.glob("*.json")):
        if p.name == "mutation.json":
            continue
        summaries.append(summarize(json.loads(p.read_text())))
    mut_path = rdir / "mutation.json"
    mutation = json.loads(mut_path.read_text()) if mut_path.exists() else None
    manifest = json.loads((Path(tasks_dir) / "manifest.json").read_text())
    samples = []
    for t in load_tasks(tasks_dir):
        sp = t["spec"]
        samples.append(dict(id=sp["id"], chart_type=sp["chart_type"], difficulty=sp["difficulty"], title=sp["title"],
                            image="%s/%s/chart.png" % (Path(tasks_dir).name, sp["id"]),
                            questions=[dict(text=q["text"], answer=q["answer"], type=q["answer_type"], tol=q["tolerance"]) for q in sp["questions"]]))
    data = dict(manifest=manifest, findings=summaries, mutation=mutation, samples=samples)
    (out / "data.js").write_text("window.CC_DATA = " + json.dumps(data) + ";\n")

    md = ["# ChartCheck evaluation report", ""]
    for s in summaries:
        md += ["## %s - %.1f%% over %d questions" % (s["solver"], s["accuracy"] * 100, s["n"]), ""]
        for dim, title in (("by_difficulty", "Difficulty"), ("by_chart", "Chart type"), ("by_qtype", "Question type"),
                           ("by_truncated", "Axis"), ("by_labels", "Value labels"), ("by_colors", "Colours")):
            md += ["**%s**" % title, "", "| slice | correct | total | accuracy |", "|---|---|---|---|"]
            md += ["| %s | %d | %d | %.0f%% |" % (k, v["correct"], v["total"], v["accuracy"] * 100) for k, v in s[dim].items()]
            md.append("")
        w = weakest(s)
        md += ["Weakest slices: " + "; ".join("%s = %s (%d/%d)" % (d, n, c, t) for _, d, n, c, t in w), ""]
    if mutation:
        md += ["## Mutation testing", "", "Score: %d/%d (%.1f%%)" % (mutation["as_expected"], mutation["total"], mutation["score"] * 100), ""]
        md += ["| category | mutant | expected | as expected |", "|---|---|---|---|"]
        md += ["| %s | %s | %s | %d/%d |" % (r["category"], r["mutant"], r["expected"], r["as_expected"], r["total"]) for r in mutation["rows"]]
    (out / "report.md").write_text("\n".join(md) + "\n")
    return summaries
