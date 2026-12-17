"""Independent numerical cross-check for the bundled examples, run from repo root."""
import json
import math
import subprocess
from statistics import mean, stdev

from scipy.stats import linregress

script = """
const {analyse,modes}=require('./chemdata')
console.log(JSON.stringify(Object.keys(modes).map(id=>analyse(id,modes[id][2]))))
"""
results = json.loads(subprocess.check_output(["node", "-e", script]))


def check(actual, expected):
    if not math.isclose(actual, expected, rel_tol=1e-9, abs_tol=1e-10):
        raise AssertionError((actual, expected))


for result in results:
    x, y = zip(*result["rows"])
    metrics = result["metrics"]
    mode = result["mode"]
    if mode == "recovery":
        check(metrics["Recovery (%)"], 100 * mean(y) / x[0])
        check(metrics["Sample SD (mg/L)"], stdev(y))
        check(metrics["RSD (%)"], 100 * stdev(y) / mean(y))
    elif mode == "kinetics":
        for fit in result["candidates"]:
            order = fit["order"]
            transform = [float, math.log, lambda z: 1 / z][order]
            inverse = [float, math.exp, lambda z: 1 / z][order]
            ref = linregress(x, list(map(transform, y)))
            check(fit["k"], abs(ref.slope))
            errors = [(obs - inverse(ref.slope * t + ref.intercept)) ** 2
                      for t, obs in zip(x, y)]
            check(fit["rmse"], math.sqrt(mean(errors)))
    else:
        if mode == "arrhenius":
            x, y = [1 / t for t in x], list(map(math.log, y))
        ref = linregress(x, y)
        check(metrics["Slope"], ref.slope)
        check(metrics["Intercept"], ref.intercept)
        check(metrics["Slope SE"], ref.stderr)
        check(metrics["R²"], ref.rvalue ** 2)
        if mode == "arrhenius":
            check(metrics["Ea (kJ/mol)"], -ref.slope * 0.008314462618)
    print(mode, "OK")
