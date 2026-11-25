#!/usr/bin/env python3
"""Live checks for AI Visibility Check — curl the deployed app + hub and verify real markers.
Usage: python3 test_live.py [base_url]  (default https://apps.visionquantech.com)
Exit 0 only if every check passes."""
import subprocess, sys, hashlib, os

BASE = sys.argv[1].rstrip("/") if len(sys.argv) > 1 else "https://apps.visionquantech.com"
LOCAL = os.path.join(os.path.dirname(os.path.abspath(__file__)), "index.html")
LOGIC = os.path.join(os.path.dirname(os.path.abspath(__file__)), "logic.js")

def curl(url):
    r = subprocess.run(["curl", "-s", "-o", "-", "-w", "\n%{http_code}", url],
                       capture_output=True, text=True, timeout=60)
    body, _, code = r.stdout.rpartition("\n")
    return body, int(code)

checks = []
def check(name, cond):
    checks.append((name, bool(cond)))
    print(("PASS " if cond else "FAIL ") + name)

body, code = curl(BASE + "/ai-visibility-check/")
check("live page 200", code == 200)
check("live title is the check, not hub fallback",
      "AI Visibility Check" in body and "VisionQuantech — Free AI Apps" not in body)
for marker in ["Does ChatGPT recommend you", "8 customer questions", "mention score",
               "ChatGPT", "Perplexity", "Claude", "Gemini", "localStorage"]:
    check(f"live marker: {marker}", marker in body)
local = open(LOCAL, "rb").read()
check("live page byte-identical to local index.html",
      hashlib.md5(body.encode()).hexdigest() == hashlib.md5(local).hexdigest())
check("local build size > 15KB", len(local) > 15000)
logic_body, lcode = curl(BASE + "/ai-visibility-check/logic.js")
check("logic.js 200", lcode == 200)
check("logic.js byte-identical to local",
      hashlib.md5(logic_body.encode()).hexdigest() == hashlib.md5(open(LOGIC, "rb").read()).hexdigest())
hub, hcode = curl(BASE + "/")
check("hub 200", hcode == 200)
check("hub card present", "ai-visibility-check" in hub)
sm, scode = curl(BASE + "/sitemap.xml")
check("sitemap 200", scode == 200)
check("sitemap entry present", "ai-visibility-check" in sm)
import re
external = [u for u in re.findall(r"https://[^\"' >]+", body) if "visionquantech.com" not in u]
check("no external (non-VQ) fetch targets in page", external == [])

fails = [n for n, ok in checks if not ok]
print(f"LIVE: {len(checks) - len(fails)}/{len(checks)} passed")
sys.exit(1 if fails else 0)
