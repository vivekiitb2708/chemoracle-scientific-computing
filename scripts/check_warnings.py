"""Check the probabilities behind the warnings with NumPy and SciPy. Run from the repo root.

The curve test is repeated as a comparison of two complete fits, and each
suspicious standard is tested by refitting the line without it.
"""
import json
import subprocess

import numpy as np
from scipy import stats

rng = np.random.default_rng(20261226)
POWER = {"none": 0, "1/x": 1, "1/x2": 2}


def make(weighting, readings):
    x = np.repeat([1.0, 2, 4, 6, 8, 10], readings)
    y = 0.01 + 0.08 * x - 0.0004 * x ** 2 * rng.integers(0, 2) + rng.normal(0, 0.003, len(x))
    if rng.random() < 0.3:
        y[rng.integers(len(y))] += 0.02
    return {"weighting": weighting, "standards": [{"x": a, "y": b} for a, b in zip(x.tolist(), y.tolist())]}


def fit(x, y, w, degree):
    design = np.vander(x, degree + 1)
    beta = np.linalg.solve(design.T @ (w[:, None] * design), design.T @ (w * y))
    return beta, (w * (y - design @ beta) ** 2).sum()


def expected(case):
    x, y = np.array([[p["x"], p["y"]] for p in case["standards"]]).T
    w = x ** -POWER[case["weighting"]]
    n = len(x)
    line, rss = fit(x, y, w, 1)
    curve, smaller = fit(x, y, w, 2)
    grid = np.linspace(x.min(), x.max(), 201)
    out = {"curve": stats.f.sf((rss - smaller) / (smaller / (n - 3)), 1, n - 3),
           "difference": np.abs((np.polyval(curve, grid) - np.polyval(line, grid)) / line[0] / grid).max()}
    probabilities = []
    for i in range(n):
        keep = np.arange(n) != i
        beta, rest = fit(x[keep], y[keep], w[keep], 1)
        design = np.vander(x[keep], 2)
        point = np.array([x[i], 1.0])
        spread = 1 / w[i] + point @ np.linalg.inv(design.T @ (w[keep][:, None] * design)) @ point
        t = (y[i] - point @ beta) / np.sqrt(rest / (n - 3) * spread)
        probabilities.append(2 * stats.t.sf(abs(t), n - 3))
    out["standard"] = min(1.0, n * min(probabilities))
    low, high = (np.var(y[x == v], ddof=1) * w[x == v][0] if (x == v).sum() > 2 else None for v in (x.min(), x.max()))
    out["scatter"] = None if low is None else stats.f.sf(high / low, (x == x.max()).sum() - 1, (x == x.min()).sum() - 1)
    return out


def main():
    cases = [make(w, r) for w in POWER for r in (1, 2, 3, 5) for _ in range(25)]
    # These levels make every check report its probability instead of naming one cause.
    script = """
    const {calibrate}=require('./calibration'),{review}=require('./checks')
    const cases=JSON.parse(require('node:fs').readFileSync(0,'utf8'))
    console.log(JSON.stringify(cases.map(c=>{
      const {checks}=review({model:calibrate(c),options:{warningLevel:0,noteLevel:1.1,readBack:9,readBackLowest:9}})
      const get=id=>checks.find(k=>k.id===id)
      return {curve:get('curve').p,difference:get('curve').difference,standard:get('standard').p,scatter:get('scatter').p??null}
    })))"""
    actual = json.loads(subprocess.check_output(["node", "-e", script], input=json.dumps(cases), encoding="utf-8"))
    for case, found in zip(cases, actual, strict=True):
        for key, value in expected(case).items():
            if value is None:
                assert found[key] is None
            else:
                np.testing.assert_allclose(found[key], value, rtol=1e-6, atol=1e-12, err_msg=key)
    print(f"{len(cases)} calibrations: curve, standard and scatter probabilities match SciPy")


if __name__ == "__main__":
    main()
