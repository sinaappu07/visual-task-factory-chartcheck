"""Run with:  python -m pytest -q   (or: python -m unittest discover tests)"""
import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from chartcheck import mutation, pipeline  # noqa: E402
from chartcheck.grader import grade  # noqa: E402
from chartcheck.render import render  # noqa: E402
from chartcheck.spec import CHART_TYPES, DIFFICULTIES, make_spec  # noqa: E402
from chartcheck.verify import VerificationError, verify_render, verify_spec  # noqa: E402


class SpecTests(unittest.TestCase):
    def test_deterministic(self):
        for ct in CHART_TYPES:
            for d in DIFFICULTIES:
                self.assertEqual(make_spec(99, ct, d), make_spec(99, ct, d))

    def test_every_combo_verifies_over_many_seeds(self):
        for seed in range(300):
            for ct in CHART_TYPES:
                for d in DIFFICULTIES:
                    verify_spec(make_spec(seed, ct, d))

    def test_answers_are_unambiguous(self):
        for seed in range(200):
            sp = make_spec(seed, "bar", "hard")
            vals = sp["series"][0]["values"]
            self.assertEqual(len(set(vals)), len(vals))

    def test_questions_vary_across_seeds(self):
        texts = {q["text"] for seed in range(40) for q in make_spec(seed, "bar", "medium")["questions"]}
        self.assertGreater(len(texts), 60)


class GraderTests(unittest.TestCase):
    Q_LABEL = dict(answer="IT", answer_type="label", choices=["CSE", "IT", "ECE"], tolerance=None)
    Q_NUM = dict(answer=50, answer_type="number", choices=None, tolerance=3)
    Q_BOOL = dict(answer="yes", answer_type="bool", choices=["yes", "no"], tolerance=None)

    def test_label(self):
        self.assertTrue(grade(self.Q_LABEL, "ANSWER: IT")["correct"])
        self.assertTrue(grade(self.Q_LABEL, "ANSWER: it")["correct"])
        self.assertFalse(grade(self.Q_LABEL, "ANSWER: CSE")["correct"])
        self.assertFalse(grade(self.Q_LABEL, "ANSWER: CSE, IT, ECE")["correct"])
        self.assertFalse(grade(self.Q_LABEL, "")["correct"])

    def test_the_word_it_does_not_match_option_IT(self):
        q = dict(self.Q_LABEL, answer="CSE")
        self.assertTrue(grade(q, "It is CSE")["correct"])

    def test_number_tolerance_edges(self):
        for v, ok in ((50, True), (53, True), (47, True), (54, False), (46, False)):
            self.assertEqual(grade(self.Q_NUM, "ANSWER: %d" % v)["correct"], ok, v)
        self.assertTrue(grade(self.Q_NUM, "ANSWER: about 51.5 units")["correct"])

    def test_bool(self):
        self.assertTrue(grade(self.Q_BOOL, "ANSWER: YES.")["correct"])
        self.assertFalse(grade(self.Q_BOOL, "ANSWER: no")["correct"])
        self.assertFalse(grade(self.Q_BOOL, "ANSWER: yes and no")["correct"])


class RenderTests(unittest.TestCase):
    def test_render_matches_spec_for_all_combos(self):
        with tempfile.TemporaryDirectory() as tmp:
            for ct in CHART_TYPES:
                for d in DIFFICULTIES:
                    sp = make_spec(5, ct, d)
                    verify_render(sp, render(sp, Path(tmp) / "x.png"))

    def test_buggy_renderer_is_caught(self):
        with tempfile.TemporaryDirectory() as tmp:
            sp = make_spec(5, "bar", "medium")
            for fault in ("reverse_labels", "sorted_values", "wrong_value"):
                with self.assertRaises(VerificationError):
                    verify_render(sp, render(sp, Path(tmp) / "x.png", _fault=fault))


class PipelineTests(unittest.TestCase):
    def test_generate_evaluate_mutate(self):
        tmp = Path(tempfile.mkdtemp())
        try:
            manifest = pipeline.generate(12, 4242, tmp / "t", log=lambda *_: None)
            self.assertEqual(len(manifest), 12)
            self.assertEqual({m["chart_type"] for m in manifest}, set(CHART_TYPES))
            self.assertEqual({m["difficulty"] for m in manifest}, set(DIFFICULTIES))
            oracle = pipeline.evaluate(tmp / "t", "oracle", log=lambda *_: None)
            self.assertEqual(oracle["accuracy"], 1.0)
            rnd = pipeline.evaluate(tmp / "t", "random", log=lambda *_: None)
            self.assertLess(rnd["accuracy"], 0.6)
            mut = mutation.run_all(tmp / "t", log=lambda *_: None)
            self.assertEqual(mut["score"], 1.0)
        finally:
            shutil.rmtree(tmp)

    def test_solvers_never_see_the_key(self):
        tmp = Path(tempfile.mkdtemp())
        try:
            pipeline.generate(4, 1, tmp / "t", log=lambda *_: None)
            for p in (tmp / "t").glob("cc-*/public.json"):
                self.assertNotIn("answer", p.read_text().replace("answer_type", ""))
        finally:
            shutil.rmtree(tmp)


class ParityTests(unittest.TestCase):
    def test_javascript_generator_matches_python(self):
        if not shutil.which("node"):
            self.skipTest("node not installed")
        out = subprocess.run(["node", str(ROOT / "tests" / "parity_dump.js")], capture_output=True, text=True, check=True).stdout
        js_specs = json.loads(out)
        self.assertEqual(len(js_specs), 150 * 12)
        for js in js_specs:
            py = make_spec(js["seed"], js["chart_type"], js["difficulty"])
            self.assertEqual(js, py, js["id"])


if __name__ == "__main__":
    unittest.main()
