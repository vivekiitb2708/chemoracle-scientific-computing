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
