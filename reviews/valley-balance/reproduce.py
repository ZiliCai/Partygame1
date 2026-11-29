"""Replay every published Monte Carlo experiment from repository root."""
import argparse
import concurrent.futures
import json
import os
from pathlib import Path
import subprocess

here = Path(__file__).resolve().parent
parser = argparse.ArgumentParser()
parser.add_argument('--jobs', type=int, default=5)
parser.add_argument('--variants', nargs='+', help='Optional subset of experiment names')
args = parser.parse_args()
def run(task):
    variant,suite,n = task
    env = dict(os.environ, VALLEY_VARIANT=variant, TSX_DISABLE_CACHE='1')
    tail = ['initiative.ts',str(n),'2016'] if suite=='initiative' else ['run.ts',suite,str(n)]
    command = ['node','--import','tsx',str(here/tail[0]),*tail[1:]]
    subprocess.run(command,cwd=here.parents[1],env=env,check=True)
if __name__=='__main__':
    spec=json.loads((here/'experiments.json').read_text())
    jobs=[(v,s,n) for s,variants in spec.items() for v,ns in variants.items() for n in ns if not args.variants or v in args.variants]
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.jobs) as pool:
        list(pool.map(run,jobs))
