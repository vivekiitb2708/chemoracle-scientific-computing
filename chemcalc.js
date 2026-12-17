'use strict'
// Each input is [display label including unit, example, allowed domain].
const calculators = {
  beer: {
    title: 'Beer–Lambert concentration', formula: 'c = 10⁶ A / (ε l)', unit: 'µmol/L',
    note: 'Use blank-corrected absorbance and the absorptivity at the measurement wavelength. Check the linear range separately.',
    fields: [['Absorbance A', 0.5, 'nonnegative'], ['ε (L mol⁻¹ cm⁻¹)', 12500, 'positive'], ['Path length l (cm)', 1, 'positive']],
    solve: (a,e,l) => 1e6*a/e/l
  },
  mass: {
    title: 'Solution mass', formula: 'm = C V M / 1000', unit: 'g',
    note: 'Assumes pure solute. Use the molar mass of the actual hydrate or salt and the final solution volume.',
    fields: [['Target C (mol/L)', 0.1, 'positive'], ['Final V (mL)', 250, 'positive'], ['Molar mass M (g/mol)', 58.44, 'positive']],
    solve: (c,v,m) => c*v*m/1000
  },
  dilute: {
    title: 'Stock dilution', formula: 'V₁ = C₂ V₂ / C₁', unit: 'mL stock',
    note: 'Conserves solute amount. V₂ is the total volume after dilution. The result is the aliquot volume.',
    fields: [['Stock C₁ (mmol/L)', 100, 'positive'], ['Target C₂ (mmol/L)', 4, 'positive'], ['Final V₂ (mL)', 50, 'positive']],
    solve: (s,c,v) => {
      if (c>s) throw Error('Dilution cannot increase concentration.')
      return c/s*v
    }
  },
  decay: {
    title: 'First-order half-life', formula: 't½ = ln(2) / k', unit: 's',
    note: 'Applies to a single first-order process with a constant rate coefficient.',
    fields: [['Rate coefficient k (s⁻¹)', 0.002, 'positive']],
    solve: k => Math.LN2/k
  },
  gibbs: {
    title: 'Standard Gibbs energy', formula: 'ΔG° = ΔH° − T ΔS° / 1000', unit: 'kJ/mol',
    note: 'Use standard reaction enthalpy and entropy at the same temperature. This does not predict reaction speed.',
    fields: [['ΔH° (kJ/mol)', -40, 'signed'], ['ΔS° (J/mol/K)', -100, 'signed'], ['Temperature T (K)', 298.15, 'positive']],
    solve: (h,s,t) => h-t*s/1000
  },
  nernst: {
    title: 'Nernst potential', formula: 'E = E° − RT ln(Q) / (nF)', unit: 'V',
    note: 'Use a dimensionless activity quotient for the balanced reaction as written and E° at the selected temperature.',
    fields: [['E° (V)', 1.1, 'signed'], ['Reaction quotient Q', 10, 'positive'], ['Electrons n', 2, 'integer'], ['Temperature T (K)', 298.15, 'positive']],
    solve: (e,q,n,t) => e-8.314462618*t*Math.log(q)/(n*96485.33212)
  }
}

function calculate(id, raw, uncertainty = []) {
  if (!Object.hasOwn(calculators,id)) throw Error('Unknown method.')
  const method = calculators[id]
  if (!Array.isArray(raw) || raw.length !== method.fields.length) throw Error('Check input count.')
  const values = method.fields.map(([label,,domain],i) => {
    const s = String(raw[i]).trim()
    const x = Number(s)
    if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(s) ||
        !Number.isFinite(x) || Math.abs(x)>1e30 || (x!==0 && Math.abs(x)<1e-30) ||
        (x===0 && /[1-9]/.test(s.split(/e/i)[0])) ||
        (domain==='positive' && x<=0) || (domain==='nonnegative' && x<0) ||
        (domain==='integer' && (!Number.isSafeInteger(x) || x<1)))
      throw Error(label+' requires a '+domain+' decimal in the supported range.')
    return x
  })
  const value = method.solve(...values)
  if (!Number.isFinite(value)) throw Error('Numerical range exceeded.')
  let standardUncertainty = null
  if (!Array.isArray(uncertainty)) throw Error("Expected uncertainty array.")
  if (uncertainty.length) {
    if (id!=='beer' || uncertainty.length!==3 || !Array.from(uncertainty).every(u=>Number.isFinite(u)&&u>=0&&u<=1e30))
      throw Error('Provide three nonnegative standard uncertainties for Beer–Lambert.')
    const [,e,l]=values
    standardUncertainty=Math.hypot(1e6*uncertainty[0]/e/l,value*uncertainty[1]/e,value*uncertainty[2]/l)
  }
  const inputs = Object.fromEntries(method.fields.map(([label],i)=>[label,values[i]]))
  return {version:'0.3',id,inputs,formula:method.formula,value,unit:method.unit,
    inputUncertainties:uncertainty,standardUncertainty,assumptions:method.note}
}
if (typeof module!=='undefined') module.exports={calculate,calculators}
