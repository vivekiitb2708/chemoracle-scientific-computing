"""Check both line fits against exact rational arithmetic. Run from the repo root.

Python fractions carry no rounding error, so this is independent of the
floating-point formulas in engine.js and chemdata.js.
Use --write to refresh the expected values in tests/fixtures-calibration.json.
"""
import json
import math
import subprocess
import sys
from fractions import Fraction
from pathlib import Path

PATH = Path("tests/fixtures-calibration.json")


def exact(case):
    rows = [tuple(map(Fraction, line.split(","))) for line in case["csv"].split("\n")]
    n = len(rows)
    mean_x = sum(x for x, _ in rows) / n
    mean_y = sum(y for _, y in rows) / n
    sxx = sum((x - mean_x) ** 2 for x, _ in rows)
    slope = sum((x - mean_x) * (y - mean_y) for x, y in rows) / sxx
    intercept = mean_y - slope * mean_x
    rss = sum((y - slope * x - intercept) ** 2 for x, y in rows)
    total = sum((y - mean_y) ** 2 for _, y in rows)
    original = (Fraction(case["reading"]) - intercept) / slope * Fraction(case["dilution"])
    return {"slope": float(slope), "intercept": float(intercept),
            "r2": float(1 - rss / total), "original": float(original),
            "slopeSE": math.sqrt(rss / (n - 2) / sxx)}


def main():
    data = json.loads(PATH.read_text(encoding="utf-8"))
    if "--write" in sys.argv:
        for case in data["cases"]:
            case["expected"] = exact(case)
        PATH.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n",
                        encoding="utf-8", newline="\n")
    script = """
    const fit=require('./engine'),{analyse}=require('./chemdata')
    const {cases}=require('./tests/fixtures-calibration.json')
    console.log(JSON.stringify(cases.map(c=>{
      const a=fit(c.csv,c.reading,c.dilution),m=analyse('regression',c.csv).metrics
      return [{slope:a.m,intercept:a.b,r2:a.r2,original:a.original},
        {slope:m.Slope,intercept:m.Intercept,r2:m['R²'],slopeSE:m['Slope SE']}]
    })))"""
    actual = json.loads(subprocess.check_output(["node", "-e", script], encoding="utf-8"))
    for case, engines in zip(data["cases"], actual, strict=True):
        expected = exact(case)
        if case["expected"] != expected:
            raise AssertionError(f"Stored values differ from exact values: {case['name']}")
        for result in engines:
            for key, value in result.items():
                if not math.isclose(value, expected[key], rel_tol=1e-10, abs_tol=1e-13):
                    raise AssertionError((case["name"], key, value, expected[key]))
    print(f"{len(actual)} calibrations match exact arithmetic in both engines")


if __name__ == "__main__":
    main()
