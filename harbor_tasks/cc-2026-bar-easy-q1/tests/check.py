import json, sys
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
