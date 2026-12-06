"""generate -> verify -> write task packages; evaluate solvers against them."""
import datetime
import hashlib
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

from .grader import grade
from .render import render
from .solvers import make_solver
from .spec import CHART_TYPES, DIFFICULTIES, make_spec
from .verify import verify_render, verify_spec


def public_view(spec):
    return dict(id=spec["id"], chart_type=spec["chart_type"], title=spec["title"], unit=spec["unit"],
                axis_max=(spec["axis"] or {}).get("max", 100), image="chart.png",
                questions=[dict(id=q["id"], text=q["text"], answer_type=q["answer_type"], choices=q["choices"])
                           for q in spec["questions"]])


def build_task(seed, chart_type, difficulty, out_dir):
    spec = make_spec(seed, chart_type, difficulty)
    folder = Path(out_dir) / spec["id"]
    folder.mkdir(parents=True, exist_ok=True)
    extracted = render(spec, folder / "chart.png")
    verify_spec(spec)
    verify_render(spec, extracted)
    (folder / "spec.json").write_text(json.dumps(spec, indent=1))
    (folder / "public.json").write_text(json.dumps(public_view(spec), indent=1))
    key = [{k: q[k] for k in ("id", "type", "answer", "answer_type", "choices", "tolerance", "params")} for q in spec["questions"]]
    (folder / "answer_key.json").write_text(json.dumps(key, indent=1))
    sha = hashlib.sha256((folder / "chart.png").read_bytes()).hexdigest()
    return spec, sha


def generate(n, seed, out_dir, log=print):
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    manifest, seen = [], set()
    for i in range(n):
        ct, diff, s = CHART_TYPES[i % len(CHART_TYPES)], DIFFICULTIES[(i // len(CHART_TYPES)) % len(DIFFICULTIES)], seed + i
        spec, sha = build_task(s, ct, diff, out)
        fingerprint = (spec["domain"], tuple(spec["labels"]), tuple(tuple(x["values"]) for x in spec["series"]))
        assert fingerprint not in seen, "duplicate task content"
        seen.add(fingerprint)
        manifest.append(dict(id=spec["id"], seed=s, chart_type=ct, difficulty=diff, domain=spec["domain"],
                             n=spec["knobs"]["n"], knobs=spec["knobs"], sha256=sha,
                             question_types=[q["type"] for q in spec["questions"]]))
        log("  [ok] %-28s %-7s %-6s n=%-2d verified (spec + render)" % (spec["id"], ct, diff, spec["knobs"]["n"]))
    (out / "manifest.json").write_text(json.dumps(manifest, indent=1))
    return manifest


def load_tasks(tasks_dir):
    tasks = []
    for p in sorted(Path(tasks_dir).glob("cc-*/public.json")):
        d = p.parent
        tasks.append(dict(dir=d, public=json.loads(p.read_text()), key=json.loads((d / "answer_key.json").read_text()),
                          spec=json.loads((d / "spec.json").read_text())))
    return tasks


def evaluate(tasks_dir, solver_name, model=None, workers=1, log=print):
    solver = make_solver(solver_name, model)
    jobs = []
    for t in load_tasks(tasks_dir):
        keys = {k["id"]: k for k in t["key"]}
        for q in t["public"]["questions"]:
            ctx = dict(task=t["public"], question=q, image_path=str(t["dir"] / "chart.png"))
            if solver.needs_key:
                ctx["key"] = keys[q["id"]]
            jobs.append((t, keys[q["id"]], ctx))

    def run(job):
        t, key, ctx = job
        resp = solver.answer(ctx)
        g = grade(key, resp)
        sp = t["spec"]
        return dict(task_id=sp["id"], chart_type=sp["chart_type"], difficulty=sp["difficulty"], domain=sp["domain"],
                    q_id=key["id"], q_type=key["type"], answer_type=key["answer_type"], truth=key["answer"],
                    correct=g["correct"], parsed=g["parsed"], reason=g["reason"], response=(resp or "")[:700],
                    knobs=sp["knobs"])

    if workers > 1:
        with ThreadPoolExecutor(workers) as ex:
            rows = list(ex.map(run, jobs))
    else:
        rows = [run(j) for j in jobs]
    acc = sum(r["correct"] for r in rows) / max(1, len(rows))
    log("  %-18s %3d questions  accuracy %.1f%%" % (solver.name, len(rows), acc * 100))
    return dict(solver=solver.name, created=datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"),
                n=len(rows), accuracy=acc, rows=rows)
