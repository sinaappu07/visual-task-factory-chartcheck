"""Export tasks as Harbor-style task folders (instruction.md, task.toml, environment/,
solution/solve.sh, tests/test.sh). Layout follows the public Harbor task docs; the
folders have NOT been executed with the Harbor CLI by the authors of this repo."""
import shlex
import shutil
from pathlib import Path

from .pipeline import load_tasks
from .solvers import build_prompt

TASK_TOML = '''version = "1.0"

[metadata]
author_name = "SYNOVA"
difficulty = "{difficulty}"
category = "visual-reasoning"
tags = ["chart-reading", "{chart_type}", "multimodal", "synthetic"]

[verifier]
timeout_sec = 120.0

[agent]
timeout_sec = 600.0

[environment]
build_timeout_sec = 300.0
'''

CHECK = '''import json, sys
sys.path.insert(0, "/tests")
from grader import grade

answer_path, key_path, reward_path = sys.argv[1:4]
try:
    response = open(answer_path).read()
except OSError:
    response = ""
key = json.load(open(key_path))
result = grade(key, "ANSWER: " + response.strip())
open(reward_path, "w").write("1" if result["correct"] else "0")
print(result)
'''


def export(tasks_dir, out_dir, limit=None):
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    grader_src = (Path(__file__).parent / "grader.py").read_text()
    count = 0
    for t in load_tasks(tasks_dir):
        if limit is not None and count >= limit:
            break
        sp, keys = t["spec"], {k["id"]: k for k in t["key"]}
        q = t["public"]["questions"][0]
        key = keys[q["id"]]
        d = out / ("%s-%s" % (sp["id"], q["id"]))
        for sub in ("environment", "solution", "tests"):
            (d / sub).mkdir(parents=True, exist_ok=True)
        (d / "instruction.md").write_text(
            "# Read a chart\n\nThe chart image is at `/app/chart.png`. Look at it and answer the question.\n\n"
            "%s\n\nWrite only your final answer (a label, yes/no, or a number) to `/app/answer.txt`.\n" % build_prompt(q).split("Think briefly")[0].strip())
        (d / "task.toml").write_text(TASK_TOML.format(difficulty=sp["difficulty"], chart_type=sp["chart_type"]))
        shutil.copy(t["dir"] / "chart.png", d / "environment" / "chart.png")
        (d / "environment" / "Dockerfile").write_text("FROM python:3.12-slim\nWORKDIR /app\nCOPY chart.png /app/chart.png\n")
        (d / "solution" / "solve.sh").write_text("#!/bin/bash\necho %s > /app/answer.txt\n" % shlex.quote(str(key["answer"])))
        (d / "tests" / "test.sh").write_text("#!/bin/bash\nmkdir -p /logs/verifier\npython3 /tests/check.py /app/answer.txt /tests/expected.json /logs/verifier/reward.txt\n")
        (d / "tests" / "check.py").write_text(CHECK)
        (d / "tests" / "grader.py").write_text(grader_src)
        import json
        (d / "tests" / "expected.json").write_text(json.dumps(key))
        count += 1
    return count
