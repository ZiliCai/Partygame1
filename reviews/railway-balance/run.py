"""Run from the repository root. Usage: python3 reviews/railway-balance/run.py OUTDIR"""
import itertools
import json
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

out = Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)
counts = {"hard": 2000, "mixed": 240, "rush": 120, "hoard": 120, "swap": 600}

def run(spec):
    mode, n, seed = spec
    cmd = ["node", "--import", "tsx", "reviews/railway-balance/audit.ts",
           mode, str(n), str(counts[mode]), str(seed)]
    result = subprocess.check_output(cmd, text=True)
    json.loads(result)
    (out / f"{mode}-{n}-{seed}.json").write_text(result)
    print(f"{mode} {n} {seed} complete", flush=True)

with ThreadPoolExecutor(max_workers=4) as pool:
    list(pool.map(run, itertools.product(counts, range(2, 6), [73633, 281897])))
