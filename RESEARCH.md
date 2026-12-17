# Research studio · Operator guide

Extract the whole repository and open **research.html**. The three tabs share one local session. No sample or manuscript data is uploaded by the studio. Export before closing or navigating away. Use **Start blank** before entering real work. Importing a single file retains the other inputs and preprocessing settings. Replacing part of a demonstration leaves the project labelled **Edited example**.

## Walkthrough

1. **ChemSpectra** opens with [two synthetic UV–Vis signals](examples/spectral-pair.csv). Move the inspection slider to compare raw and processed values. The 201 coordinates span 300–700 nm. A has maxima at 450 and 580 nm. B has maxima at 466 and 580 nm.
2. **ChemReview** finds that the annotated claim of 480 nm on B differs from the nearest candidate by 14 nm. Change the annotation and corresponding prose to 466 nm. The annotated calculation also reports 0.1000 M instead of 0.2000 M. Correct both and observe how the review changes. No fabricated citation is supplied for the unmatched [1] marker.
3. **ChemReport** assembles results and notes. Save the JSON project before closing. Open it again to rerun the calculations. Use the HTML version for offline reading or the print dialog to save PDF. Check the preview before distribution.

## ChemSpectra · Signal processing

Paste or import UTF-8 comma- or tab-separated numbers. Optional exact header **x,A** or **x,A,B**. The first column must increase or decrease strictly. Both traces use the same coordinates. No interpolation or alignment is performed. Use 5–5,000 rows, up to 500 KB per file. Nonzero magnitudes must be within 1e−12 and 1e12. Decimal points and scientific notation are accepted.

| Technique | Coordinate | Signal |
|---|---|---|
| UV–Vis | Positive wavelength, nm | Absorbance |
| FTIR | Positive wavenumber, cm⁻¹, displayed high to low | Absorbance, convert transmittance separately |
| Raman | Shift, cm⁻¹ | Intensity in arbitrary units |

The technique is selected manually. Confirm units, axis and instrument settings before interpreting the trace. Proprietary binary exports are unsupported.

- Sort internally by increasing coordinate. Optionally subtract the straight line through the endpoints. Use only if those endpoints represent baseline. This can distort broad bands.
- Optionally average 3, 5, 7 or 9 neighboring points including the center. At boundaries the window is shortened. Intervals must be uniform within 0.1% of mean spacing. Smoothing can shift, merge or suppress peaks.
- Optional per-trace scaling uses (signal − minimum) / range. Relative amplitudes across traces are lost. Nearly flat signals with processed range no greater than 1e−12 times the largest absolute raw value cannot be normalized.
- Peak candidates are interior local maxima at or above minimum + cutoff × range / 100. Equal plateaus use the lower middle sampled index. This is a height filter, not a prominence, uncertainty or significance test. No compound identification or sub-grid peak fitting is performed.
- SVG shows processed signals. CSV includes raw and processed values in ascending coordinate order. Keep the original input and settings with any figure.

## ChemReview · Scope of screening

English plain text only, up to 50,000 characters or a 50 KB text file. Remove the spectrum for a text-only project. For spectra-only reports, clear the manuscript. Supported headings on their own lines include Methods, Materials and Methods, Experimental, Results, Results and Discussion, Conclusion and References. Put References last. Use one numbered entry per line starting with [1], [2] and so forth.

Keywords flag possible omissions in instrument descriptions, controls, replication and uncertainty. The reviewer must resolve these prompts. Single numbered citations are checked for matching entries only. Ranges, DOIs, source quality and scientific validity are outside scope. Results are limited to 250 findings. Quotes show at most the first 240 characters of a line.

For numerical review, put one explicit annotation on each line before References.

```text
PEAK: A 450 nm
PEAK: B 1660 cm-1
AUDIT: molarity | NaCl | 5.844 g | 500.0 mL | 0.1000 M
```

Use **nm** for UV–Vis or **cm-1** for FTIR and Raman. The examples illustrate different modes. A position matches the nearest detected candidate within half the smaller neighboring grid interval. This grid tolerance does not represent calibrated instrument uncertainty. Missing traces or candidates require manual inspection. Calculations follow [ChemAudit rules](CHEMAUDIT.md). Unmarked numerical prose is not evaluated.

## ChemReport · Reproducibility and privacy

The static HTML file embeds the figure, processing method, peak table, review items, notes and manuscript appendix. It excludes raw arrays. Report metadata is supplied by the user. There is no electronic signature or approval workflow. The JSON project contains the underlying text, CSV, metadata, settings and derived output. Opening v0.9 JSON (up to 10 MB) discards stored derived results and recomputes from the supplied inputs. This does not authenticate the source. Keep all confidential files outside public repositories.

Run from the repository root with Node 22 for tests. The independent comparison additionally uses Python 3 and NumPy.

```sh
node --test
python scripts/check_spectra.py
```

The NumPy script recomputes the baseline, smoothed and scaled intensities, and candidate positions for the two synthetic traces across five window sizes. It uses relative tolerance 1e−10 and absolute tolerance 1e−12 for signals. These checks do not establish laboratory accuracy.

## Pilot design

Ask a lab manager to select one recurring instrument export and a report format. With permission, compare ten de-identified runs against the analyst’s established workflow. Record manual preparation time, differences in reported peak positions, missed issues and false flags. Agree on acceptance criteria with the method owner before testing. Quote a fixed setup fee only after scoping column mapping, report layout and sign-off needs. No time savings or customer demand have been measured.

## v1.0 project shelf

Open the shelf in research.html to load up to ten v0.9-schema project JSON files and compare sample counts and screening items. Each file is limited to 10 MB and each selection to 20 MB in total. The shelf holds input snapshots only in memory. Switching between saved snapshots recalculates the analysis. Export edits before switching. Clearing the shelf does not erase the active project, source files or downloaded exports. Close the tab when finished on a shared machine.

To regenerate the synthetic report and input, run **node scripts/build-sample.js** from the repository root. This writes only examples/demo-project.json and examples/demo-report.html. Run **node --test** to verify that the saved sample agrees with the calculation engine.
