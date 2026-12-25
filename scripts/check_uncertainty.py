"""Check weighting, intervals and limits with NumPy and SciPy. Run from the repo root.

The JavaScript engine uses centred sums. This script uses the full parameter
covariance matrix and numerical derivatives instead, so the two routes differ.
Use --write to refresh tests/fixtures-uncertainty.json.
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from scipy import stats

PATH = Path("tests/fixtures-uncertainty.json")
POWER = {"none": 0, "1/x": 1, "1/x2": 2}


def reference(case):
    data = np.array([[p["x"], p["y"]] for p in case["standards"]])
    power = POWER[case["weighting"]]
    if power:
        data = data[data[:, 0] > 0]
    x, y = data.T
    weights = x ** -power if power else np.ones_like(x)
    design = np.column_stack([np.ones_like(x), x])
    normal = design.T @ (weights[:, None] * design)
    beta = np.linalg.solve(normal, design.T @ (weights * y))
    residual = y - design @ beta
    df = len(x) - 2
    s = np.sqrt((weights * residual ** 2).sum() / df)
    covariance = s ** 2 * np.linalg.inv(normal)
    t = stats.t.ppf(0.5 + case["confidence"] / 2, df)
    out = {"slope": beta[1], "intercept": beta[0], "s": s, "t": t,
           "slopeSE": np.sqrt(covariance[1, 1]), "interceptSE": np.sqrt(covariance[0, 0]),
           "samples": []}
    for sample in case["samples"]:
        signal = np.mean(sample["readings"])

        def concentration(p):
            return (p[2] - p[0]) / p[1] * sample["dilution"]

        point = np.array([beta[0], beta[1], signal])
        found = concentration(point)
        at = (found / sample["dilution"]) ** -power if power else 1.0
        full = np.zeros((3, 3))
        full[:2, :2] = covariance
        full[2, 2] = s ** 2 / (at * len(sample["readings"]))
        steps = np.abs(point) * 1e-5 + 1e-9
        gradient = np.array([(concentration(point + d) - concentration(point - d)) / (2 * d.sum())
                             for d in np.diag(steps)])
        se = np.sqrt(gradient @ full @ gradient)
        out["samples"].append({"concentration": found, "standardError": se, "halfWidth": t * se})
    return json.loads(json.dumps(out))


def main():
    data = json.loads(PATH.read_text(encoding="utf-8"))
    if "--write" in sys.argv:
        for case in data["cases"]:
            case["expected"] = reference(case)
        PATH.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    script = """
    const {calibrate,estimate,studentT}=require('./calibration')
    const {cases}=require('./tests/fixtures-uncertainty.json')
    console.log(JSON.stringify({cases:cases.map(c=>{
      const m=calibrate(c)
      return {...m,samples:c.samples.map(s=>{const r=estimate(m,s);return {concentration:r.concentration,...r.interval}})}
    }),t:[1,2,3,4,5,8,13,30,100,498].flatMap(df=>[0.5,0.9,0.95,0.99,0.999].map(c=>[c,df,studentT(c,df)]))}))"""
    actual = json.loads(subprocess.check_output(["node", "-e", script], encoding="utf-8"))
    for confidence, df, value in actual["t"]:
        np.testing.assert_allclose(value, stats.t.ppf(0.5 + confidence / 2, df), rtol=1e-9)
    for case, found in zip(data["cases"], actual["cases"], strict=True):
        expected = reference(case)
        for source in (case["expected"], found):
            for key in ("slope", "intercept", "s", "t", "slopeSE", "interceptSE"):
                np.testing.assert_allclose(source[key], expected[key], rtol=1e-8, atol=1e-12, err_msg=case["name"])
            for mine, theirs in zip(source["samples"], expected["samples"], strict=True):
                for key in theirs:
                    np.testing.assert_allclose(mine[key], theirs[key], rtol=1e-7, err_msg=case["name"])
    print(f"{len(actual['cases'])} calibrations with intervals and {len(actual['t'])} t values match SciPy")


if __name__ == "__main__":
    main()
