'use strict'
// Reads the calibration page's text input. All fitting is done in calibration.js.
const calibrationEngine=typeof module!=='undefined'?require('./calibration'):calibration
const checkCalibration=input=>(typeof module!=='undefined'?require('./checks'):calibrationChecks).review(input)
function number(s){
 if(!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(String(s).trim())||!Number.isFinite(+s))throw Error('Enter finite decimal values in every field.')
 return +s
}
// options: weighting, maxAbsorbance, and check to run the warnings in checks.js
function fit(csv,reading,dilution,options={}){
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
 const model=calibrationEngine.calibrate({standards:rows.map(([x,y])=>({x,y})),weighting:options.weighting||'none'})
 const sample=calibrationEngine.estimate(model,{readings:[a],dilution:d})
 // Scatter about a weighted line depends on concentration, so its limits use the intercept.
 const limits=calibrationEngine.limits(model,{basis:model.weighting==='none'?'residual':'intercept'})
 const limit=String(options.maxAbsorbance??'').trim()
 const review=options.check?checkCalibration({model,limits,samples:[sample],options:{maxAbsorbance:limit?number(limit):null}}):null
 return {rows,m:model.slope,b:model.intercept,r2:model.r2,residuals:model.points.map(p=>p.residual),lo:model.low,hi:model.high,
  a,d,c:sample.measured,original:sample.concentration,outside:sample.status!=='in range',
  interval:sample.interval,limits,...(review?{weighting:model.weighting,review}:{})}
}
if(typeof module!=='undefined')module.exports=fit
