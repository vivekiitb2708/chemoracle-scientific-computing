# ChemOracle · v1.0 pilot
**Chemistry AI evaluation, experimental analysis and reproducible calculations**

[GitHub Pages demo (after deployment)](https://vivekiitb2708.github.io/chemoracle-scientific-computing/) · [Sample CSV](examples/standards.csv) · [Methods and checks](METHODS.md)

Independent AI-assisted portfolio prototype by **Vivek Kumar Verma** · BS Chemistry, IIT Bombay

## Start here

[Download the browser tools](https://github.com/vivekiitb2708/chemoracle-scientific-computing/archive/refs/heads/main.zip) · [Sample report source](examples/demo-report.html) · [Replay file](examples/demo-project.json) · [Lab pilot details](PILOT.md)

Extract the ZIP and open **index.html** in a modern browser. No package installation or account is needed for the browser tools. Keep the folder structure intact.

- **Researchers** can open **examples/demo-report.html** to inspect a 14 nm spectral discrepancy and a concentration error. Open **research.html**, select **Open JSON** and choose **examples/demo-project.json** to reproduce both findings.
- **AI evaluation teams** can open **eval.html**, compare anonymous responses, record a verdict and export the rationale.
- **Lab managers** can use the homepage pilot planner to compare current and trial times. The public enquiry link includes only the selected service. Keep all data and files private.

The 1.0 pilot is a local browser application. No hosted accounts, paid checkout, institution-level access controls or cloud storage are included. The research JSON schema remains 0.9 for backward compatibility.

## Research studio · One experiment, three stages

**[Workflow and scientific limits](RESEARCH.md)** · [Synthetic CSV](examples/spectral-pair.csv) · [Independent validation](scripts/check_spectra.py)

Open **research.html** from the extracted repository, or [launch the studio after Pages deployment](https://vivekiitb2708.github.io/chemoracle-scientific-computing/research.html). No dependencies or API keys are needed for the browser workflow.

| Stage | Try this with the included example |
|---|---|
| ChemSpectra · 0.7 | Compare two UV–Vis traces with candidate maxima at 450 and 466 nm and a shared peak at 580 nm. |
| ChemReview · 0.8 | Inspect the 480 nm claim and the incorrect salt concentration. Change the draft and check the result again. |
| ChemReport · 0.9 | Add notes. Download a standalone HTML report and save a JSON project for replay. |

These modules use deterministic rules. Numerical manuscript checks require explicit annotations. The studio does not identify compounds or authenticate references.

## ChemAudit · Find the factor-of-two error

**[Audit guide](CHEMAUDIT.md)** · [Sample worksheet](examples/audit.txt) · [Verification engine](audit-engine.js) · [Independent checks](scripts/check_audit.py)

Open **audit.html** locally or [try ChemAudit after Pages deployment](https://vivekiitb2708.github.io/chemoracle-scientific-computing/audit.html). Inspect line 4 of the sample. The amount of NaCl is correct, but the reported concentration ignores the final volume. Correct it to 0.2000 M and rerun the worksheet.

Six structured checks cover neutral equation balancing, formula mass, molarity, dilution, stoichiometric ratios and unit comparisons. Export JSON or print a report. Unsupported lines stay visible for manual review. This version accepts structured text only.

## ChemEval · Try a blind chemistry review

**[Reviewer guide](CHEMEVAL.md)** · [12 constructed cases](eval-cases.js) · [Scoring logic](eval-engine.js) · [Model pair collector](scripts/collect_pairs.py)

Open **eval.html** locally or [launch ChemEval after Pages deployment](https://vivekiitb2708.github.io/chemoracle-scientific-computing/eval.html). Start with AN01. Two responses disagree about a calibration result. Identify the decisive step, score both explanations and lock your verdict to reveal the draft reference.

Bring your own model pairs for a separate session. Export reviewer feedback, primary errors and criterion-level ratings as JSONL. No live model scores are claimed.

## ChemData · Experimental analysis

Open **data.html** or [launch ChemData on Pages](https://vivekiitb2708.github.io/chemoracle-scientific-computing/data.html) after deployment. Compare three reaction orders, fit an Arrhenius line, inspect regression residuals or calculate replicate recovery. Paste two Excel columns or load a CSV. Save a vector figure and JSON record.

[Methods, worked results and local workbook conversion](CHEMDATA.md)

## ChemCalc · Six local calculators

Open **calc.html** for Beer–Lambert concentration, solute mass, dilution, first-order half-life, Gibbs energy and Nernst potential. Try a synthetic example, edit its inputs and export the calculation as JSON or print it. For Beer–Lambert, add standard uncertainties to see their combined effect.

[Methods and local API](CHEMCALC.md) · [Release history](CHANGELOG.md)

## Calibrate from an instrument file

Open **calibrate.html** and choose **Try an example**, or open your own export. Confirm the columns, mark blanks, standards and samples, and enter the standard concentrations. Every sample gets a concentration with a 95% interval and a status. Print a one-page report or save it as PDF, export the results as CSV, and save a project that repeats the calculation later. Save the settings as a template for the next file. The repository includes [an example report](examples/calibration-report.html). See [how it works](METHODS.md#choosing-columns-and-marking-rows).

## Try it in a minute

Open **index.html** locally with the other files alongside it. Move the sample slider and choose **Open workbench**. No install, server or API key required.

1. Inspect six synthetic standards. At absorbance 0.412 and dilution factor 2, expect 10.03 ± 0.25 mg/L in the original sample (95% interval from the calibration line).
2. Change absorbance to 1.2. The diluted sample falls outside the standards and the original estimate is withheld. Then restore 0.412 and change the 6 mg/L standard from 0.487 to 0.847. The page names that standard and marks the result for review.
3. Load the demo again. Inspect residuals, download the JSON analysis or print to PDF.
4. Open **Review lab**. Evaluate four constructed claims and export your initial verdicts and written feedback.

## Bring your own standards

Open a CSV or text file, or paste two columns from a spreadsheet: concentration in mg/L, then absorbance. Commas, tabs, semicolons or spaces work, with a decimal point or a decimal comma and any column names. The page states how it read the numbers. Check them against your file. For files with sample names or more columns, open **calibrate.html** instead. Save Excel workbooks as CSV first. Include 3–500 rows with at least three distinct concentrations. Use matched blank correction and the same concentration unit throughout.

## Engineering

- **calibration.js** is the calculation engine: weighted and unweighted fitting, sample intervals, detection limits and range checks. **engine.js** reads the calibration page's input for it.
- **app.js** draws SVG plots, handles CSV and exports local records.
- **tests/** contains numerical and input validation checks. Run `node --test` with Node 20+. They run on Linux, macOS and Windows.
- **scripts/check_pages.py** uses the pages like a person would, in Chromium, Firefox and WebKit.
- **checks.js** looks for problems such as curved data or a mistyped standard and marks the result for review. See [how often the warnings are right](METHODS.md#how-often-the-warnings-are-right).
- **reader.js** reads text exported by instruments and spreadsheets. See [Reading files](METHODS.md#reading-files).
- **scripts/check_calibration.py** compares both line fits with exact arithmetic. **scripts/check_nist.js** compares them with certified results from NIST. See [Methods](METHODS.md#independent-checks).

The page has no analytics or upload API. Export before closing or refreshing. Keep private research data out of public repositories.

## Evidence and scope

Synthetic examples only. The review prompts are constructed teaching cases. No live LLM evaluation, independent scientific validation or institutional endorsement is claimed. Exploratory use only. This prototype does not establish method validity or suitability for regulated reporting.

## [Custom reporting pilot](PILOT.md)

Interested in adapting a recurring calibration report? [Start a conversation on GitHub](https://github.com/vivekiitb2708/chemoracle-scientific-computing/issues) with your instrument type and desired output. Use synthetic examples only. Issues are public.

## Licence

[Apache License 2.0](LICENSE). You may use, change and redistribute the code, including commercially, under its terms. The licence does not cover the project name.
