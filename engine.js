'use strict'
// Reads the calibration page's text input. All fitting is done in calibration.js.
const calibrationEngine=typeof module!=='undefined'?require('./calibration'):calibration
function number(s){
 if(!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(String(s).trim())||!Number.isFinite(+s))throw Error('Enter finite decimal values in every field.')
 return +s
}
function fit(csv,reading,dilution){
 const lines=csv.trim().split(/\r?\n/)
 if(lines[0].trim()==='mg_L,absorbance')lines.shift()
 if(lines.length<3||lines.length>500)throw Error('Use 3–500 standards.')
 const rows=lines.map((line,i)=>{
  const pair=line.split(',')
  if(pair.length!==2)throw Error('Check the two columns in row '+(i+1))
  return pair.map(number)
 })
 const a=number(reading),d=number(dilution)
 if(d<1||rows.some(([x])=>x<0))throw Error('Use nonnegative concentrations and a dilution factor ≥ 1.')
 const xs=rows.map(r=>r[0]),lo=Math.min(...xs),hi=Math.max(...xs)
 if(new Set(xs).size<3)throw Error('Use at least three distinct concentrations.')
 const model=calibrationEngine.calibrate({standards:rows.map(([x,y])=>({x,y}))})
 const sample=calibrationEngine.estimate(model,{readings:[a],dilution:d})
 return {rows,m:model.slope,b:model.intercept,r2:model.r2,residuals:model.points.map(p=>p.residual),lo:model.low,hi:model.high,
  a,d,c:sample.measured,original:sample.concentration,outside:sample.status!=='in range',
  interval:sample.interval,limits:calibrationEngine.limits(model)}
}
if(typeof module!=='undefined')module.exports=fit
