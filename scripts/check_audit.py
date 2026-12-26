"""Independent reference examples. Run with Python 3.10+ from the repo root."""
import json
import math
import subprocess
from decimal import Decimal


def batch(lines):
    script = """const text=require('node:fs').readFileSync(0,'utf8')
console.log(JSON.stringify(require('./audit-engine').audit(text).checks))"""
    return json.loads(subprocess.check_output(
        ["node", "-e", script], input="\n".join(lines), encoding="utf-8"))


def verify():
    # Closed-form coefficients for CxHy combustion, independent of matrix elimination.
    cases = []
    for x in range(3, 23):
        for y in (2*x-2, 2*x, 2*x+2):
            formula = f"C{x if x > 1 else ''}H{y}"
            raw = [4, 4*x+y, 4*x, 2*y]
            coeff = [v // math.gcd(*raw) for v in raw]
            terms = [(str(n)+" " if n != 1 else "")+f
                     for n, f in zip(coeff, [formula, "O2", "CO2", "H2O"])]
            cases.append((f"balance | {formula} + O2 -> CO2 + H2O",
                          " + ".join(terms[:2])+" → "+" + ".join(terms[2:])))
    for row, (_, expected) in zip(batch([c[0] for c in cases]), cases, strict=True):
        if row.get("suggested") != expected:
            raise AssertionError(row)
    d = Decimal
    expected = [
        d("63.546")+d("32.06")+9*d("15.999")+10*d("1.008"),
        d("5.844")/(d("22.990")+d("35.45"))/d("0.500"),
        d("100")*5/25, d("1")*2, d("0.2")*1000]
    lines = ["mass | CuSO4·5H2O | 249.68 g/mol",
             "molarity | NaCl | 5.844 g | 500 mL | 0.2 M",
             "dilution | 100 mM | 5 mL | 25 mL | 20 mM",
             "ratio | 2 H2 + O2 -> 2 H2O | O2 | 1 mol | H2O | 2 mol",
             "compare | concentration | 0.2 M | 200 mM"]
    for row, value in zip(batch(lines), expected, strict=True):
        if not math.isclose(row["expected"], float(value), rel_tol=1e-12):
            raise AssertionError(row)
    print("60 equation checks and 5 decimal reference values passed")


if __name__ == "__main__":
    verify()
