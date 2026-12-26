# Method and browser acceptance checks

Fit absorbance y against concentration x with a free intercept using ordinary least squares. Slope is the sum of centered cross-products divided by the sum of squared centered concentrations. Intercept is mean(y) minus slope times mean(x). Residuals are observed minus fitted. R² equals one minus residual sum of squares divided by total centered sum of squares.

For a sample reading A, invert the line as (A − intercept) / slope. Multiply by final volume divided by aliquot volume only after checking the diluted concentration against the observed standard range. A tolerance of 1e-12 times that range accommodates rounding. The displayed values use up to five significant digits for presentation. JSON retains numerical precision.

Standards should have negligible concentration error. Check linear response, independent errors and approximately constant variance. Repeated rows receive equal weight. No automatic outlier deletion, weighting, uncertainty intervals, matrix correction or detection limits are provided. A high R² alone cannot demonstrate accuracy.

## Manual browser checks

- Open index.html and confirm both plots show six points.
- Import examples/standards.csv and compare with the default fit.
- Clear the dilution field and confirm prior results disappear.
- Enter 1.2 for the sample and 2 for dilution. Check JSON has outside true and original null.
- Inspect print preview. Use JSON for a complete record of long input tables.
- Select a verdict, change it and export. Confirm the first verdict is preserved.

## Independent checks

These checks cover the arithmetic of the unweighted straight-line fit. They do not show that a laboratory method, instrument or result is suitable.

- **Exact arithmetic.** `python scripts/check_calibration.py` recomputes five synthetic calibrations with Python fractions, which have no rounding error. Both line fits must agree within 1 part in 10 billion.
- **NIST certified values.** `node scripts/check_nist.js` downloads the [Norris dataset](https://itl.nist.gov/div898/strd/lls/data/Norris.shtml) and applies the same limit. The data is NIST Standard Reference Data and is not stored in this repository. If you are offline, pass the path of a copy you already have.

Three of the five synthetic cases show known limits of the current calibration page. It gives a result without naming the problem when the response is curved, when one standard is mistyped, and when a wide range needs weighting. The tests record that arithmetic so that later changes are deliberate.
