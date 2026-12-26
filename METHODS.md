# Method and browser acceptance checks

Fit absorbance y against concentration x with a free intercept using ordinary least squares. Slope is the sum of centered cross-products divided by the sum of squared centered concentrations. Intercept is mean(y) minus slope times mean(x). Residuals are observed minus fitted. R² equals one minus residual sum of squares divided by total centered sum of squares.

For a sample reading A, invert the line as (A − intercept) / slope. Multiply by final volume divided by aliquot volume only after checking the diluted concentration against the observed standard range. A tolerance of 1e-12 times that range accommodates rounding. The displayed values use up to five significant digits for presentation. JSON retains numerical precision.

Standards should have negligible concentration error. Check linear response, independent errors and approximately constant variance. Repeated rows receive equal weight. No automatic outlier deletion or matrix correction is provided. Weighting is never chosen for you. A high R² alone cannot demonstrate accuracy.

## Reading files

`reader.js` turns an exported text file into tables of numbers. It runs on your computer and never changes the file.

1. Record the name, size and SHA-256 fingerprint. The calibration page adds these to its JSON export. If you edit the numbers afterwards, they are removed.
2. Work out how the text is stored: UTF-8, UTF-16 or older Western text.
3. Try tab, semicolon, vertical bar and comma, then spaces. Keep the one that gives the largest table of numbers.
4. Decide between decimal point and decimal comma from the whole file. If 1,234 could mean either, say that the mark is not clear.
5. Find the column names, keep the settings above the table as information, and list any text found among the numbers.

A reading marked OVER, NaN or similar is reported with its line number. It is never dropped or replaced. Excel, PDF and binary instrument files are refused with the next step to take.

The reader does not decide units, wavelength, column meaning or which rows are standards. It only offers suggestions from column names. The calibration page states that it uses the first column as concentration in mg/L and the second as absorbance. It stops if the names suggest another order, another unit or a spectrum.

| Source | Status |
|---|---|
| Thermo Genesys 30 and 150, VISIONlite, NanoDrop 8000, Eight and One | Tested on 21 published test files |
| Agilent, Shimadzu, PerkinElmer, Hach, Jasco and others | Not tested. No files available yet |

For 19 of the 21 files, `node scripts/check_instrument_files.js` compares the numbers with results published by [allotropy](https://github.com/Benchling-Open-Source/allotropy), an independent reader. All 4,598 published absorbance and concentration values were found in the right row or column. The other two files have no published result. The files are not stored in this repository.

## Choosing columns and marking rows

`calibrate.html` turns an instrument file into results. `mapping.js` holds the rules.

- Nothing is chosen for you. A new file starts with no columns, no unit and no marked rows. Suggestions from names appear beside a button and are used only when you press it.
- Each row is marked as blank, standard, sample or left out. Results appear only when every row is marked.
- A blank is used as a standard at zero.
- A row that is left out is listed with the results, with your reason or "No reason given".
- Samples with the same name are treated separately unless you choose to average them.
- Typed numbers may use a point or a comma. 1,234 is refused because it could mean two things.
- Up to 500 rows can be marked. Spectra need another tool.
- With weighting, the detection limit uses the blanks when there are three or more, and otherwise the intercept.

A template is a small file that you save and open yourself. It holds column names, the unit, wavelength, weighting, absorbance limit, and the names and concentrations of blanks and standards. It does not hold sample names or readings. If a new file lacks something in the template, the page lists it and leaves it open.

## Report and project file

`calibration-report.js` calculates once and uses the same numbers for the page, report, CSV and project.

- **Report.** Results first, then graphs, standards, checks, method and sign-off lines. A typical run prints on one A4 or US Letter page. More samples continue on further pages. Save it as an HTML file, or print it to PDF.
- **CSV.** One line for each sample, with up to eight figures. Withheld values are empty. Names that start with =, +, - or @ get an apostrophe, because spreadsheets can run them as formulas.
- **Project.** Holds the original instrument file, every choice, the report details and the calculated numbers. Treat it like the original data.

When a project is opened, the page checks the file against its fingerprint, reads it again, repeats the calculation and compares the numbers with the saved ones. A difference above 1 part in a billion is listed. The fingerprint finds damage and accidental changes. It is not a signature, so it cannot show who made a project or stop someone from making a new one.

`node scripts/build-calibration-example.js` rebuilds [the example project](examples/calibration-project.json) and [its report](examples/calibration-report.html). The data is synthetic.

## Calculation engine

`calibration.js` holds the only straight-line fit. The calibration page and ChemData both use it. The calibration page takes one sample in mg/L, with a choice of weighting. Use `calibrate.html` for many samples, repeated sample readings and other units.

### Weighting

Weights are 1, 1/x or 1/x². Sums, means and the scatter s use these weights: s = √[Σw(y − fitted)² / (n − 2)]. A standard at zero has no 1/x weight, so it is left out of a weighted fit and the number left out is reported. The working range then starts at the lowest standard used.

### 95% interval for a sample

For a sample read p times, with mean absorbance A and x₀ = (A − intercept) / slope:

    standard error = dilution × (s / slope) × √[ 1/(w₀p) + 1/Σw + (x₀ − x̄)² / Σw(x − x̄)² ]
    interval = concentration ± t × standard error, with n − 2 degrees of freedom

w₀ is the weight at x₀. Without weighting, w₀ = 1 and Σw = n, which gives the usual textbook expression. See Hibbert, *Analyst* 2006, 131, 1273 (doi:10.1039/B615398D) and Appendix E.4 of the Eurachem/CITAC guide *Quantifying Uncertainty in Analytical Measurement*.

The interval includes the calibration line and the scatter of the sample reading. It leaves out pipetting, dilution, sample preparation, errors in the standards and differences between days. It is approximate. When (t × slope error / slope)² is above 0.05, the slope is too uncertain and the interval is marked as unreliable.

When the standards fit the line better than their last printed digit can show, the scatter is taken as the rounding of that digit, (last digit) / √12. Without this rule, three readings that happen to fit exactly would give a range of ± 0 and a detection limit near zero. A note says when it is used. Concentrations do not change.

### Detection and quantitation limits

Detection limit = 3.3σ / slope and quantitation limit = 10σ / slope, one of the approaches in ICH Q2(R2). The result states which σ was used: scatter about the line, error of the intercept, or at least three blank readings. The guideline asks for calibration samples in the range of the limits themselves, and for the limits to be checked with real samples near them. A limit below the lowest standard is therefore labelled an estimate. With weighting, the scatter about the line is not a valid σ, so blanks or the intercept must be chosen. The calibration page then uses the intercept.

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

## Checks and warnings

`checks.js` looks for problems and names the most likely cause first. When a warning explains the others, the remaining checks say "Not judged until the problem above is settled". A result with a warning is shown and marked for review. A result outside the standards is withheld. No standard is removed and no weighting is chosen automatically.

"No problem found" means only that these checks found nothing. It does not show that a result is right.

| Check | Limit | Result |
|---|---|---|
| Zero standard | Reads as high as the lowest standard | Warning |
| Weighting | Standards span 20 times or more, and growing scatter describes the readings better than constant scatter | Warning |
| Straight line | Adding a squared term improves the fit: p below 0.01, or 0.01 to 0.05 | Warning, or note |
| Suspicious standard | One reading lies far from a line through the others: p below 0.01, or 0.01 to 0.05, multiplied by the number of readings | Warning, or note |
| Read-back | A standard reads back more than 15% from its stated value, or 20% for the lowest | Warning |
| Slope | (t × slope error / slope)² above 0.05 | Warning |
| High absorbance | Above a limit entered by the user. There is no default | Warning |
| Weak sample | Below the detection or quantitation limit | Review |
| Sample range | Outside the lowest or highest standard | Withheld |
| Printed digits | The standards fit better than their last printed digit allows | Note |
| Number of standards | Fewer than five different concentrations, following ICH Q2(R2) | Note |
| Readings per standard | Fewer than three at any standard | Note |
| Even scatter | Highest standard scatters more than the lowest: p below 0.05, three or more readings each | Note |

The 15% and 20% limits come from FDA guidance for measuring drugs in biological samples. They are a starting point, not a UV–Vis standard. The calculation accepts other limits, but the pages do not offer them yet.

Weighting compares two descriptions of the scatter by their likelihood. If a standard also reads back badly, the better description is suggested. If not, growing scatter must be about 50 times more likely.

Readings are printed to a few decimals. The checks never treat scatter as smaller than the rounding in the last printed digit. Without this rule, a quiet instrument that prints three decimals gave false warnings in about 9% of good calibrations.

### How often the warnings are right

Each value comes from 4,000 simulated calibrations. Run `node scripts/simulate_warnings.js` to repeat them. "Right" means no warning for good data, and the correct cause for bad data.

| Simulated data | One reading | Three readings |
|---|---|---|
| Good calibration | 98.0% | 98.0% |
| Good, quiet instrument, 3 decimals | 100.0% | 99.3% |
| Good, wide range with even noise | 96.9% | 98.0% |
| Strong curve, up to 8% wrong | 97.1% | 100.0% |
| Moderate curve, up to 4% wrong | 60.1% | 100.0% |
| Mild curve, up to 2% wrong | 17.2% | 98.2% |
| One reading 20% wrong | 74.3% | 84.5% |
| Wide range, noise 3% of signal | 97.7% | 100.0% |
| The same data after choosing 1/x² | 97.8% | 97.8% |
| Wide range, low standards too weak | 57.7% | 65.3% |

- So 2% to 3% of good calibrations get a false warning. A further 1% to 13% get a note about a curve, a standard or scatter.
- With one reading per standard, mild curves are usually missed. Three readings find nearly all of them.
- A 20% error on the blank or on a weak standard can be smaller than the noise, so it cannot be seen.
- When low standards are too weak, most other cases get a warning about the zero standard, which is also reasonable advice.
- Real instruments can behave differently. These rates have not been measured on laboratory data.

## Manual browser checks

- Open index.html and confirm both plots show six points.
- Import examples/standards.csv and compare with the default fit. The page should state that it read 6 rows separated by comma.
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

- **Warnings.** `python scripts/check_warnings.py` recomputes the curve, suspicious-standard and scatter probabilities for 300 simulated calibrations with SciPy.

Three of the five synthetic cases are faulty on purpose: a curved response, a mistyped standard, and a wide range that needs weighting. Each must give its own warning.
