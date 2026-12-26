'use strict'
// Reads the calibration page's text input. All fitting is done in calibration.js.
const calibrationEngine=typeof module!=='undefined'?require('./calibration'):calibration
const checkCalibration=input=>(typeof module!=='undefined'?require('./checks'):calibrationChecks).review(input)
function number(s){
 if(!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(String(s).trim())||!Number.isFinite(+s))throw Error('Enter finite decimal values in every field.')
 return +s
}
/* Turn a file or pasted table into the two columns this page needs. The page states their order and unit,
   so anything that disagrees, or any row that cannot be used, stops with a reason. Nothing is dropped. */
function standardsFrom(result,suggest){
 const table=result.tables[0],columns=table.columns.filter(c=>c.kind!=='empty')
 const need='This page needs two columns: concentration in mg/L, then absorbance.'
 if(result.tables.length>1)throw Error(need+` The data has ${result.tables.length} separate tables. Keep only the standards.`)
 if(columns.length!==2||columns.some(c=>c.kind==='text')){
  const names=columns.slice(0,6).map(c=>c.name).join(', ')+(columns.length>6?' and '+(columns.length-6)+' more':'')
  throw Error(need+` The data was read: ${table.rows.length} rows with ${names}. Copy the two columns into the box below.`)
 }
 for(const c of columns){
  if(c.problems.length)throw Error(`Line ${c.problems[0].line} has "${c.problems[0].text.slice(0,40)}" where a number is needed.`)
  if(c.blank)throw Error(`Line ${table.rows.find(r=>!r.cells[c.index]).line} has an empty value.`)
 }
 const [first,second]=columns.map(c=>c.named?suggest(c.name):{role:null,unit:null})
 if(first.role==='absorbance'||second.role==='concentration')throw Error(need+' The column names suggest the opposite order.')
 if(first.role==='wavelength')throw Error(need+' This looks like a spectrum, with wavelength in the first column.')
 if(first.unit&&first.unit.toLowerCase()!=='mg/l')throw Error(need+` The first column is in ${first.unit}. Convert it to mg/L first.`)
 const cell=(row,c)=>row.cells[c.index].replace(/^\u2212/,'-').replace(',','.')
 const mark=result.decimal===','?'decimal comma':'decimal point'
 return {text:'mg_L,absorbance\n'+table.rows.map(r=>columns.map(c=>cell(r,c)).join(',')).join('\n'),
  note:`Read ${table.rows.length} rows, separated by ${result.separator} with a ${mark}. The first column is used as concentration in mg/L and the second as absorbance.${result.certain?'':' The decimal mark is not clear, so compare the numbers with your file.'}`}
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
if(typeof module!=='undefined'){module.exports=fit;module.exports.standardsFrom=standardsFrom}
