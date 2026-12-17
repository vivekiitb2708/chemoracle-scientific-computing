# ChemData · Experimental analysis

Open data.html in a current browser with JavaScript enabled. No account or external calculation service is used. Switching methods resets the example. Save results before leaving. Treat exports as private if inputs are confidential.

## Input

Select a method before importing. Paste two numeric columns directly from Excel or upload a UTF-8 comma- or tab-separated file up to 100 KB. Provide 3–500 rows, decimal points and no thousands separators, quotes or missing values. Omit headers or copy the exact names below. Nonzero magnitudes must be between 1e−12 and 1e12. The engine sorts by the first column and retains replicates.

| Analysis | Columns | Synthetic example result |
|---|---|---|
| Linear | time-independent generic pair `x,y` | slope 1.99, intercept 0.05 |
| Reaction order | `time_s,mol_L` | First order has lowest concentration RMSE, k ≈ 0.034383 s⁻¹ |
| Arrhenius | `temperature_K,k_s-1` | Ea 49.486 kJ/mol, slope-derived SE 0.204 kJ/mol |
| Precision and recovery | `reference_mg_L,found_mg_L` | Mean recovery 100%, RSD 1.826% |

### Optional XLSX extraction

For trusted local workbooks install openpyxl in your Python environment. Select two adjacent numeric columns, excluding headers, formulas, dates and blank cells. The converter refuses to overwrite a file.

```sh
python -m pip install openpyxl
python scripts/excel_to_csv.py experiment.xlsx Sheet1 A2:B7 run.csv
```

Import run.csv into the matching mode. The browser does not open binary workbooks directly.

## Interpretation

- **Regression** fits y = b + mx with a free intercept and unweighted ordinary least squares. Slope SE = √[RSS / ((n−2) Σ(x−mean(x))²)]. R² = 1−RSS/TSS is undefined for constant responses. RMSE = √(RSS/n). Assume negligible x error and independent constant-variance residuals for SE interpretation. Check the residual graph.
- **Kinetics** fits C, ln C and 1/C against time. Rate constants are respectively −slope, −slope and slope. Concentrations must be positive, times nonnegative. Exclude nonpositive rates, nonphysical initial values and invalid predictions. Compare back-transformed residuals in mol/L over observed times. The graph joins fitted values at sampled times. Transforms change weighting and can bias predictions. Near ties, short runs and nonconstant variance require further review. Ranking is descriptive only.
- **Arrhenius** fits ln(k / s⁻¹) against 1/T for positive first-order rates and kelvin temperatures. Ea = −R × slope with R = 8.314462618 J mol⁻¹ K⁻¹. Divide by 1000 for kJ/mol. Apply the same scale to slope SE. Temperature uncertainty and systematic error are omitted. Residuals and RMSE are in log space.
- **Replicates** require one known positive reference and positive measured values. Sample SD uses n−1. RSD is 100 × SD / mean. Recovery is 100 × mean / reference. This is a reference-material calculation, not a spike-recovery subtraction. Plot residuals are found minus reference.

## Reproduction

Run `node --test` for unit and integration checks. With SciPy installed, run `python scripts/check_reference.py` from the repository root for independent checks of the bundled examples. Relative tolerance 1e−9, absolute tolerance 1e−10. Agreement on examples does not validate an experimental method.

The local Node API is `require('./chemdata').analyse(mode, text)`. Choose regression, kinetics, arrhenius or recovery. Exported JSON retains sorted rows, model coordinates, metrics and residuals. SVG contains the two plots. Expand the table before printing if you want rows included. No automatic outlier removal.

## Pilot test

Ask a laboratory analyst to compare ten representative synthetic runs with their current spreadsheet. Record time per run, mismatched units, unexplained discrepancies and manual edits. Have the method owner specify acceptance tolerances in advance. A fixed-scope paid workflow adaptation is worth testing if the results agree and the lab manager values the measured time savings. Demand remains unverified.

[Discuss a custom report](PILOT.md)
