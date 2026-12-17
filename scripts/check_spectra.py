"""Run from repo root. Independent NumPy checks against the synthetic data."""
import json
import subprocess
import numpy as np

data = np.loadtxt("examples/spectral-pair.csv", delimiter=",", skiprows=1)
script = """
const {processSpectrum}=require('./research/spectra')
const csv=require('node:fs').readFileSync('examples/spectral-pair.csv','utf8')
const results=[1,3,5,7,9].map(windowSize=>processSpectrum(csv,{
 mode:'uv',threshold:15,windowSize,normalize:true,baseline:true
}))
console.log(JSON.stringify(results))
"""
results = json.loads(subprocess.check_output(["node", "-e", script]))
x = data[:, 0]
for result in results:
    width = result["settings"]["windowSize"]
    kernel = np.ones(width)
    for i, trace in enumerate(result["traces"]):
        y = data[:, i+1]
        corrected = y - np.interp(x, x[[0, -1]], y[[0, -1]])
        filtered = np.convolve(corrected, kernel, "same") / np.convolve(np.ones_like(y), kernel, "same")
        expected = (filtered - filtered.min()) / np.ptp(filtered)
        np.testing.assert_allclose(trace["signal"], expected, rtol=1e-10, atol=1e-12)
        maxima = np.flatnonzero((expected[1:-1] > expected[:-2]) &
                                (expected[1:-1] > expected[2:]) &
                                (expected[1:-1] >= 0.15)) + 1
        np.testing.assert_array_equal([p["x"] for p in trace["peaks"]], x[maxima])
print("Five window sizes × two traces verified against NumPy")
