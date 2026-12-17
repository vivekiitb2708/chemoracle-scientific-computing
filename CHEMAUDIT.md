# ChemAudit · Worksheet verification

Open **audit.html** next to its scripts. Use the synthetic example or paste structured claims. Select **Run audit** after every edit. The page works locally without a model, telemetry or a server. JSON includes all non-comment claims and their line numbers. Print to PDF for a human-readable record. Keep exports containing research data private.

## A worked investigation

[Example worksheet](examples/audit.txt) includes six checks. Expect two matches, three mismatches and one precision review.

| Line | Expected observation |
|---|---|
| 2 | Fe and O are undercounted on the left. The smallest positive balance is 4 Fe + 3 O₂ → 2 Fe₂O₃. |
| 3 | CuSO₄·5H₂O has one Cu, one S, nine O and ten H. 249.677 g/mol agrees with 249.68 g/mol. |
| 4 | 5.844 g NaCl divided by 58.44 g/mol gives 0.1000 mol. In 0.5000 L that is **0.2000 M**. The claim confuses amount with concentration. |
| 5 | The dilution gives 20 mM. An aliquot of 5.0 mL has only two significant digits, so the reported 20.00 mM deserves review. |
| 6 | One mole of O₂ corresponds to two moles of H₂O under the stated ideal stoichiometry. |
| 7 | 0.200 M and 200 mM represent the same concentration. Agreement does not establish that either measurement is accurate. |

## Input contract

One claim per line. Ignore blanks and lines beginning with #. Use decimal points, optional scientific notation, case-sensitive units and a space between value and unit. The final quantity is the reported value.

| Rule | Example | Check |
|---|---|---|
| balance | `balance \| H2 + O2 -> H2O` | Atom totals, left minus right |
| mass | `mass \| Ca(OH)2 \| 74.09 g/mol` | Σ count × weight |
| molarity | `molarity \| NaCl \| 5844 mg \| 500 mL \| 200 mM` | Mass divided by molar mass and final solution volume |
| dilution | `dilution \| 1.0 M \| 5 mL \| 100 mL \| 50 mM` | Stock concentration × aliquot / final volume |
| ratio | `ratio \| 2 H2 + O2 -> 2 H2O \| O2 \| 1 mol \| H2O \| 2 mol` | Reactant amount × product coefficient / reactant coefficient |
| compare | `compare \| volume \| 1 L \| 1000 mL` | Convert the first quantity into the second unit |

Use ASCII vertical bars as in the downloadable worksheet. Quantity types are mass (kg, g, mg), volume (L, mL, uL, µL), concentration (M, mol/L, mM, mmol/L, uM, µM), amount (mol, mmol) and molar (g/mol, kg/mol).

- Neutral formulas only. Use ASCII counts, parentheses or square brackets, and a middle dot for a hydrate. Case matters. Use one -> or → arrow. No charges, isotopic labels, physical states, fractional coefficients or name resolution.
- Up to 100 checks, 500 characters each, 50,000 total characters, 50 KB file import. Positive input values 1e−12 through 1e12. Up to 12 species, 120 characters per formula, eight group levels and 1–9999 explicit subscripts or coefficients. Element counts are capped at one million per formula.
- Formula masses use central values from [CIAAW abridged standard atomic weights 2024](https://ciaaw.org/abridged-atomic-weights.htm) for 84 elements. This omits natural isotopic variation and atomic-weight uncertainties. Values are approximate molar masses for ordinary materials, not monoisotopic masses.
- Atom totals use integer counts. A fraction-free elimination of the element matrix gives a suggested equation only when the null space has one dimension and a strictly positive vector. The vector is reduced by its greatest common divisor. Ratio checks require a balanced input and assume complete conversion of the named limiting reactant with other reactants in excess. No charge, mechanism, yield or feasibility check is implied.
- Molarity assumes pure solute and the specified hydration state. Dilution assumes conservation of dissolved solute. These arithmetic checks do not establish method suitability.

## Decision rules

**Match** means atom counts agree or absolute relative error against the calculated value is at most 0.001, allowing a 1e−12 numerical margin. **Mismatch** means a discrepancy outside this screening band or unequal atom totals. **Review** flags a value consistent with rounding to the reported significant digits (up to 15) outside the band, or apparent overprecision for molarity, dilution or ratio. A mismatch takes priority over excess precision. **Unchecked** means manual review is required.

Trailing zeros in integers without a decimal point have ambiguous precision. Use 2.00e2 for three significant digits. The precision check uses the least precise measured input, ignores atomic-weight uncertainties and treats stoichiometric coefficients as exact. This is a heuristic, not uncertainty propagation. The fixed screening threshold is a demonstration choice, not a laboratory acceptance limit.

## Local API and validation

Run from the repository root with Node 22 and Python 3.10+.

```sh
node --test
python scripts/check_audit.py
node -e "console.log(require('./audit-engine').audit('balance | Fe + O2 -> Fe2O3'))"
```

The audit function returns version, relativeTolerance, counts and checks. Each check includes line, input, status and message. Numeric findings also include expected, unit and relativeError. Equation findings include differences and suggested. The independent Python script compares 60 hydrocarbon balances against closed-form coefficients and five calculations against decimal arithmetic. These tests cover selected inputs only.

## Paid pilot hypothesis

A chemistry content lead could supply an authorized, de-identified answer sheet for conversion to the six supported rule types. Agree on acceptable deviations with the lead first. Compare time per reviewed item against manual spreadsheet review and have a second reviewer classify missed errors, false alarms and unchecked claims. Offer template mapping and a repeatable discrepancy report as a fixed-scope service. Only explore recurring review if new batches arrive regularly and the measured benefit justifies the cost. No commercial or clinical validation is claimed.
