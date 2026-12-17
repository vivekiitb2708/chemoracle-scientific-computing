# ChemCalc v0.3 · Calculation reference

Open calc.html directly, or select ChemCalc from the homepage. Examples are synthetic. Calculations run entirely in JavaScript without a model or a network service. No inputs are saved automatically. JSON and printouts may contain unpublished results, so keep them private.

| Method ID | Ordered inputs | Computation | Example check |
|---|---|---|---|
| beer | A, ε in L mol⁻¹ cm⁻¹, l in cm | 10⁶ A/(εl) in µmol/L | 0.5, 12500, 1 → 40 |
| mass | C in mol/L, final mL, g/mol | C V M/1000 in g | 0.1, 250, 58.44 → 1.461 |
| dilute | stock and target in mmol/L, final mL | target × final / stock in mL | 100, 4, 50 → 2 |
| decay | k in s⁻¹ | ln(2)/k in s | 0.002 → 346.574 |
| gibbs | ΔH° in kJ/mol, ΔS° in J/mol/K, T in K | ΔH° − TΔS°/1000 in kJ/mol | −40, −100, 298.15 → −10.185 |
| nernst | E° in V, Q, electron count n, T in K | E° − RT ln(Q)/(nF) in V | 0, 10, 1, 298.15 → −0.05915935 |

## Local API

Run this from the repository root using Node 20 or later.

```js
const { calculate } = require('./chemcalc.js')
const result = calculate('beer', [0.5,12500,1], [0.005,125,0.01])
console.log(result.value, result.standardUncertainty, result.unit)
```

The third argument is optional. Supply three independent standard uncertainties in input order for beer only. The example returns 40 µmol/L with combined standard uncertainty about 0.693 µmol/L. Use the root sum of squares of (10⁶ uA / (εl)), (c uε / ε) and (c ul / l). This first-order approximation assumes small uncertainties and no covariance. It excludes matrix effects, systematic bias and model error. It is not a confidence interval. A missing uncertainty returns null.

The function throws on invalid method, field count or domain. Use arrays of decimal inputs. Nonzero nominal magnitudes must lie between 10⁻³⁰ and 10³⁰. Use positive quantities except signed thermodynamic inputs and potentials, and nonnegative A. Electron count must be a positive safe integer. Assumes pure solute, conserved analyte, constant first-order k and matched temperature for thermodynamic data. Use dimensionless activities for Q. R = 8.314462618 J mol⁻¹ K⁻¹ and F = 96485.33212 C mol⁻¹.

Six significant digits are a display convention. Exported JSON preserves JavaScript numeric precision. Tests compare to within 10⁻⁹ × max(1, |expected|) in the displayed unit before rounding. These are numerical checks, not experimental validation. The software does not assess solubility, linearity, reaction feasibility or suitability for regulated work.

## References

- [IUPAC Gold Book · Beer–Lambert law](https://doi.org/10.1351/goldbook.B00626)
- OpenStax Chemistry 2e · [Molarity](https://openstax.org/books/chemistry-2e/pages/3-3-molarity), [Integrated rate laws](https://openstax.org/books/chemistry-2e/pages/12-4-integrated-rate-laws), [Free energy](https://openstax.org/books/chemistry-2e/pages/16-4-free-energy), [Potential, free energy and equilibrium](https://openstax.org/books/chemistry-2e/pages/17-4-potential-free-energy-and-equilibrium)
