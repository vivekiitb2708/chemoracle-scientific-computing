# Method and browser acceptance checks

Fit absorbance y against concentration x with a free intercept using ordinary least squares. Slope is the sum of centered cross-products divided by the sum of squared centered concentrations. Intercept is mean(y) minus slope times mean(x). Residuals are observed minus fitted. R² equals one minus residual sum of squares divided by total centered sum of squares.

For a sample reading A, invert the line as (A − intercept) / slope. Multiply by final volume divided by aliquot volume only after checking the diluted concentration against the observed standard range. A tolerance of 1e-12 times that range accommodates rounding. The displayed values use up to five significant digits for presentation. JSON retains numerical precision.

Standards should have negligible concentration error. Check linear response, independent errors and approximately constant variance. Repeated rows receive equal weight. No automatic outlier deletion or matrix correction is provided. Weighting is never chosen for you. A high R² alone cannot demonstrate accuracy.

## Calculation engine

`calibration.js` holds the only straight-line fit. The calibration page and ChemData both use it. The calibration page still takes one sample in mg/L with an unweighted fit. Many samples, repeated readings, other units and weighting are ready in the engine, and reach the page with the new import screen.

### Weighting

Weights are 1, 1/x or 1/x². Sums, means and the scatter s use these weights: s = √[Σw(y − fitted)² / (n − 2)]. A standard at zero has no 1/x weight, so it is left out of a weighted fit and the number left out is reported. The working range then starts at the lowest standard used.

### 95% interval for a sample

For a sample read p times, with mean absorbance A and x₀ = (A − intercept) / slope:

    standard error = dilution × (s / slope) × √[ 1/(w₀p) + 1/Σw + (x₀ − x̄)² / Σw(x − x̄)² ]
    interval = concentration ± t × standard error, with n − 2 degrees of freedom

w₀ is the weight at x₀. Without weighting, w₀ = 1 and Σw = n, which gives the usual textbook expression. See Hibbert, *Analyst* 2006, 131, 1273 (doi:10.1039/B615398D) and Appendix E.4 of the Eurachem/CITAC guide *Quantifying Uncertainty in Analytical Measurement*.

The interval includes the calibration line and the scatter of the sample reading. It leaves out pipetting, dilution, sample preparation, errors in the standards and differences between days. It is approximate. When (t × slope error / slope)² is above 0.05, the slope is too uncertain and the interval is marked as unreliable.

### Detection and quantitation limits

Detection limit = 3.3σ / slope and quantitation limit = 10σ / slope, one of the approaches in ICH Q2(R2). The result states which σ was used: scatter about the line, error of the intercept, or at least three blank readings. The guideline asks for calibration samples in the range of the limits themselves, and for the limits to be checked with real samples near them. A limit below the lowest standard is therefore labelled an estimate. With weighting, the scatter about the line is not a valid σ, so blanks or the intercept must be chosen.

### Blank subtraction

The line has a free intercept. Subtracting the same blank from every standard and sample therefore changes the intercept but not the concentration or interval. The engine does not subtract blanks.

### Worked example

The built-in synthetic standards, with a sample reading of 0.412 and a dilution of 2:

1. n = 6, x̄ = 5, Σ(x − x̄)² = 70, slope = 0.0798857, intercept = 0.0115714
2. s = √(0.0000450857 / 4) = 0.00335729
3. x₀ = (0.412 − 0.0115714) / 0.0798857 = 5.01252 mg/L, or 10.0250 mg/L before dilution
4. standard error = 2 × (0.00335729 / 0.0798857) × √(1 + 1/6 + 0.01252² / 70) = 0.0907871
5. t for 4 degrees of freedom = 2.77645, so the interval is 10.03 ± 0.25 mg/L
6. detection limit = 3.3 × 0.00335729 / 0.0798857 = 0.14 mg/L, quantitation limit = 0.42 mg/L

## Manual browser checks

- Open index.html and confirm both plots show six points.
- Import examples/standards.csv and compare with the default fit.
- Clear the dilution field and confirm prior results disappear.
- Enter 1.2 for the sample and 2 for dilution. Check JSON has outside true and original null.
- Inspect print preview. Use JSON for a complete record of long input tables.
- Select a verdict, change it and export. Confirm the first verdict is preserved.

## Independent checks

These checks cover the arithmetic of the straight-line fit, intervals and limits. They do not show that a laboratory method, instrument or result is suitable.

- **Exact arithmetic.** `python scripts/check_calibration.py` recomputes five synthetic calibrations with Python fractions, which have no rounding error. Both line fits must agree within 1 part in 10 billion.
- **NIST certified values.** `node scripts/check_nist.js` downloads the [Norris dataset](https://itl.nist.gov/div898/strd/lls/data/Norris.shtml) and applies the same limit. The data is NIST Standard Reference Data and is not stored in this repository. If you are offline, pass the path of a copy you already have.

- **SciPy.** `python scripts/check_uncertainty.py` recomputes weighting, intervals and t values by a different route, using the full covariance matrix.
- **Coverage.** `node scripts/check_coverage.js` simulates 20,000 samples per case. The 95% interval contained the true value in 95.0% to 95.2% of samples when the chosen weighting matched the data. With no weighting on data that needed it, this fell to 86.6%.

Three of the five synthetic cases show known limits of the current calibration page. It gives a result without naming the problem when the response is curved, when one standard is mistyped, and when a wide range needs weighting. The tests record that arithmetic so that later changes are deliberate.
