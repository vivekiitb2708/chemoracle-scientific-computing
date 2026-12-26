# Release history

## Unreleased

Licensed the project under Apache 2.0. Added reference tests for the calibration line, including NIST certified values and exact arithmetic. Tests now run on Linux, macOS and Windows.

Moved both line fits into one engine, **calibration.js**. It adds weighting, repeated readings, many samples, any concentration unit, confidence intervals, and detection and quantitation limits. The calibration page now shows the 95% interval and the limits, and adds both to its JSON export. Existing fields and results are unchanged.

Added warnings for curved data, a suspicious standard, missing weighting, poor read-back, a high blank, weak samples and an uncertain slope. The page marks affected results for review, offers 1/x and 1/x² weighting, and accepts an absorbance limit. The JSON export lists every check.

Added a reader for instrument and spreadsheet text files. It handles UTF-16, tabs, semicolons, decimal commas, quotes and any column names. The calibration page uses it for files and pasted columns, states how the numbers were read, and adds the file's fingerprint to the JSON export. The 50 KB file limit is now 10 MB.

Added **calibrate.html**. It opens an instrument file, asks the user to confirm columns and mark each row, and gives results for many samples in any unit. Settings can be saved as a template file. Nothing is chosen without confirmation.

Added a printable calibration report, a CSV of results and a project file. Opening a project repeats the calculation from the original instrument file and lists any number that differs. These pages identify themselves as version 1.1.0.

Ranges and limits no longer treat readings as more exact than their last printed digit. This only widens ranges for standards that fit almost perfectly. Concentrations are unchanged.

## 1.0 · Local pilot

Added a reproducible sample report, in-memory project shelf, rotatable ideal coordination models and a pilot planner that exports a local scope brief. Retained the 0.9 project schema. No hosted account or billing service is active.

## 0.9 · ChemReport

Local HTML and print reports, reviewer notes and JSON project replay from original inputs. Shared studio navigation across all workbenches.

## 0.8 · ChemReview

Line-level checks for annotated spectral positions and ChemAudit calculations. English section and citation screening prompts.

## 0.7 · ChemSpectra

Paired spectral overlays, endpoint baseline correction, smoothing, normalization, sampled maxima, SVG and processed CSV export.

## 0.6 · ChemAudit

Local worksheet checks, neutral equation balancing, unit conversion, rounding and precision flags, JSON and printable reports. Added independent decimal and stoichiometry checks. Unstructured documents and charged equations remain outside scope.

## 0.5 · ChemEval

Twelve constructed comparisons, shuffled response positions, reviewer rubric, JSONL import and export, and a local pair collection utility. No model performance claims.

## 0.4 · ChemData

Four analysis modes, local CSV and pasted Excel data, optional Python workbook conversion, residual charts, SVG and JSON export, and an independent SciPy example check.

## 0.3 · ChemCalc

Six local calculators with unit-labelled inputs, printable records and JSON export. Beer–Lambert supports optional uncertainty propagation. Navigation points to the renamed repository. Light mode is available on the calculator page.

## 0.2 · Interactive preview

Added the calibration slider, separate workbench and reporting pilot links.

## 0.1 · Calibration workbench

Introduced CSV calibration, residual plots, dilution checks and four illustrative review exercises.
