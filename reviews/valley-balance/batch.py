"""Run deterministic, independent TS processes, limiting local CPU use."""
import argparse
import concurrent.futures
import os
from pathlib import Path
import subprocess

HERE = Path(__file__).resolve().parent
parser = argparse.ArgumentParser()
parser.add_argument('suite', choices=['survey', 'confirm', 'mirrors', 'matrix', 'anchor'])
parser.add_argument('variants', nargs='+')
parser.add_argument('--players', nargs='+', type=int, default=[2, 3, 4])
parser.add_argument('--jobs', type=int, default=5)
args = parser.parse_args()
def run(task):
    variant, n = task
    env = dict(os.environ, TSX_DISABLE_CACHE='1', VALLEY_VARIANT=variant)
    subprocess.run(['node', '--import', 'tsx', str(HERE/'run.ts'), args.suite, str(n)],
                   cwd=HERE.parents[1], check=True, env=env)
with concurrent.futures.ThreadPoolExecutor(max_workers=args.jobs) as pool:
    list(pool.map(run, [(variant, n) for variant in args.variants for n in args.players]))
