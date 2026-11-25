#!/usr/bin/env python3
"""Sim tests for AI Visibility Check — node pure-logic suite + inline-script syntax check."""
import subprocess, sys, os, re
HERE = os.path.dirname(os.path.abspath(__file__))

def run(cmd):
    r = subprocess.run(cmd, cwd=HERE, capture_output=True, text=True)
    print(r.stdout.strip())
    if r.stderr.strip():
        print(r.stderr.strip())
    return r.returncode

fails = 0
fails += run(["node", "test_pure.js"])

# inline <script> (the app wiring, not logic.js) must parse
html = open(os.path.join(HERE, "index.html")).read()
scripts = re.findall(r"<script>(.*?)</script>", html, re.S)
assert len(scripts) == 1, f"expected 1 inline script, got {len(scripts)}"
tmp = os.path.join(HERE, ".inline-check.js")
open(tmp, "w").write(scripts[0])
fails += run(["node", "--check", tmp])
os.remove(tmp)
# page must load logic.js and carry the honest note + brand markers
for marker in ["logic.js", "AIVisibilityCheck", "does not query the AIs itself",
               "#0D1B3E", "#2B5CE6", "ai-visibility-tracker", "FREE_OFFER" ]:
    ok = marker in html or marker in open(os.path.join(HERE, "logic.js")).read()
    print(("PASS " if ok else "FAIL ") + "marker: " + marker)
    fails += 0 if ok else 1
print("SIM TOTAL: " + ("ALL PASS" if fails == 0 else f"{fails} FAILURE(S)"))
sys.exit(1 if fails else 0)
