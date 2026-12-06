"""Solvers answer a task. Only the oracle may see the key; everything else gets the
picture and the public question - exactly what a model under test gets."""
import base64
import json
import os
import time
import urllib.error
import urllib.request

from .rng import Rng

PROMPT = (
    "You are looking at a chart image. Answer the question using only what the chart shows.\n"
    "Question: {text}\n{hint}"
    "Think briefly if you need to, then finish with a single line of the form 'ANSWER: <your answer>'."
)


def build_prompt(q):
    if q["answer_type"] == "label":
        hint = "Choose exactly one of: %s.\n" % ", ".join(q["choices"])
    elif q["answer_type"] == "bool":
        hint = "Answer with yes or no.\n"
    else:
        hint = "Give a single number (no units).\n"
    return PROMPT.format(text=q["text"], hint=hint)


class Oracle:
    name, needs_key = "oracle", True

    def answer(self, ctx):
        return "ANSWER: %s" % ctx["key"]["answer"]


class RandomGuess:
    name, needs_key = "random", False

    def __init__(self, seed=7):
        self.r = Rng(seed)

    def answer(self, ctx):
        q = ctx["question"]
        if q["answer_type"] == "number":
            return "ANSWER: %d" % self.r.int(0, ctx["task"]["axis_max"])
        ch = q["choices"]
        return "ANSWER: %s" % ch[self.r.int(0, len(ch) - 1)]


class FirstChoice:
    """Prior baseline: always the first listed option / mid-axis value."""
    name, needs_key = "prior", False

    def answer(self, ctx):
        q = ctx["question"]
        if q["answer_type"] == "number":
            return "ANSWER: %d" % (ctx["task"]["axis_max"] // 2)
        return "ANSWER: %s" % q["choices"][0]


class Anthropic:
    needs_key = False

    def __init__(self, model=None, api_key=None):
        self.model = model or os.environ.get("CHARTCHECK_MODEL", "claude-sonnet-5-5")
        self.key = api_key or os.environ.get("ANTHROPIC_API_KEY")
        if not self.key:
            raise SystemExit("Set ANTHROPIC_API_KEY in your environment first.")
        self.name = self.model

    def answer(self, ctx):
        with open(ctx["image_path"], "rb") as f:
            b64 = base64.b64encode(f.read()).decode()
        body = json.dumps({"model": self.model, "max_tokens": 600, "messages": [{"role": "user", "content": [
            {"type": "image", "source": {"type": "base64", "media_type": "image/png", "data": b64}},
            {"type": "text", "text": build_prompt(ctx["question"])}]}]}).encode()
        for attempt in range(6):
            req = urllib.request.Request("https://api.anthropic.com/v1/messages", data=body, headers={
                "x-api-key": self.key, "anthropic-version": "2023-06-01", "content-type": "application/json"})
            try:
                with urllib.request.urlopen(req, timeout=120) as resp:
                    data = json.loads(resp.read())
                return "".join(b.get("text", "") for b in data.get("content", []))
            except urllib.error.HTTPError as e:
                if e.code in (429, 500, 502, 503, 529) and attempt < 5:
                    time.sleep(2 ** attempt)
                    continue
                raise SystemExit("API error %s: %s" % (e.code, e.read().decode()[:300]))
        return ""


def make_solver(name, model=None):
    if name == "oracle":
        return Oracle()
    if name == "random":
        return RandomGuess()
    if name == "prior":
        return FirstChoice()
    if name == "anthropic":
        return Anthropic(model)
    raise SystemExit("unknown solver %r (oracle | random | prior | anthropic)" % name)
