import argparse
import json
import sys
import time
from pathlib import Path

from . import harbor_export, mutation, pipeline, report


def _save(res, path):
    Path(path).parent.mkdir(parents=True, exist_ok=True)
    Path(path).write_text(json.dumps(res, indent=1))


def cmd_demo(a):
    t0 = time.time()
    print("== SYNOVA ChartCheck: end-to-end demo ==")
    print("[1/6] generate + verify %d task packages (seed %d)" % (a.n, a.seed))
    pipeline.generate(a.n, a.seed, a.tasks)
    print("[2/6] evaluate baselines (oracle = key sanity check, random/prior = chance floor)")
    for s in ("oracle", "random", "prior"):
        _save(pipeline.evaluate(a.tasks, s), "%s/%s.json" % (a.results, s))
    print("[3/6] mutation testing")
    _save(mutation.run_all(a.tasks), "%s/mutation.json" % a.results)
    print("[4/6] export Harbor-style task folders (first %d)" % a.harbor_limit)
    print("  exported %d folders to %s" % (harbor_export.export(a.tasks, a.harbor, a.harbor_limit), a.harbor))
    print("[5/6] build report + website data")
    report.build(a.results, a.tasks, a.data)
    print("  wrote %s/report.md and %s/data.js" % (a.data, a.data))
    print("[6/6] done in %.1fs. Open index.html to explore, or run:  python -m chartcheck evaluate --solver anthropic" % (time.time() - t0))


def main():
    p = argparse.ArgumentParser(prog="chartcheck", description="Visual Task Factory: generate, verify, evaluate, report.")
    sub = p.add_subparsers(dest="cmd", required=True)

    g = sub.add_parser("generate"); g.add_argument("--n", type=int, default=36); g.add_argument("--seed", type=int, default=2026); g.add_argument("--out", default="samples")
    g.set_defaults(f=lambda a: pipeline.generate(a.n, a.seed, a.out))

    e = sub.add_parser("evaluate"); e.add_argument("--solver", required=True, choices=["oracle", "random", "prior", "anthropic"])
    e.add_argument("--model"); e.add_argument("--tasks", default="samples"); e.add_argument("--out"); e.add_argument("--workers", type=int, default=4)

    def run_eval(a):
        res = pipeline.evaluate(a.tasks, a.solver, a.model, a.workers if a.solver == "anthropic" else 1)
        _save(res, a.out or "results/%s.json" % res["solver"])
    e.set_defaults(f=run_eval)

    m = sub.add_parser("mutate"); m.add_argument("--tasks", default="samples"); m.add_argument("--out", default="results/mutation.json")
    m.set_defaults(f=lambda a: _save(mutation.run_all(a.tasks), a.out))

    r = sub.add_parser("report"); r.add_argument("--results", default="results"); r.add_argument("--tasks", default="samples"); r.add_argument("--out", default="data")
    r.set_defaults(f=lambda a: report.build(a.results, a.tasks, a.out))

    h = sub.add_parser("harbor"); h.add_argument("--tasks", default="samples"); h.add_argument("--out", default="harbor_tasks"); h.add_argument("--limit", type=int, default=8)
    h.set_defaults(f=lambda a: print("exported", harbor_export.export(a.tasks, a.out, a.limit)))

    d = sub.add_parser("demo"); d.add_argument("--n", type=int, default=36); d.add_argument("--seed", type=int, default=2026)
    d.add_argument("--tasks", default="samples"); d.add_argument("--results", default="results"); d.add_argument("--data", default="data")
    d.add_argument("--harbor", default="harbor_tasks"); d.add_argument("--harbor-limit", dest="harbor_limit", type=int, default=8)
    d.set_defaults(f=cmd_demo)

    a = p.parse_args()
    a.f(a)


if __name__ == "__main__":
    sys.exit(main())
