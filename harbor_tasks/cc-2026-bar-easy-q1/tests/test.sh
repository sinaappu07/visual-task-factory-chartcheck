#!/bin/bash
mkdir -p /logs/verifier
python3 /tests/check.py /app/answer.txt /tests/expected.json /logs/verifier/reward.txt
