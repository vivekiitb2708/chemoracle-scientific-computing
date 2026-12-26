'use strict'
/* Compare both line fits with the certified results for the NIST Norris dataset.
   The dataset is NIST Standard Reference Data, so it is downloaded, not stored here.
     node scripts/check_nist.js              download from NIST
     node scripts/check_nist.js Norris.dat   use a copy you already have
   Only this developer script uses the network. The browser tools never do. */
const fs=require('node:fs')
const fit=require('../engine')
const {analyse}=require('../chemdata')
const source='https://www.itl.nist.gov/div898/strd/lls/data/LINKS/DATA/Norris.dat'
const number='([-+]?\\d*\\.?\\d+(?:E[-+]?\\d+)?)'
function parse(text){
  const lines=text.split(/\r?\n/)
  const start=lines.findLastIndex(l=>/^\s*Data:\s+y\s+x\s*$/i.test(l))
  const get=label=>text.match(new RegExp(label+'\\s+'+number+'(?:\\s+'+number+')?','i'))
  const b0=get('\\n\\s*B0'),b1=get('\\n\\s*B1')
  const sd=get('Residual\\s+Standard Deviation'),r2=get('R-Squared')
  if(start<0||!b0||!b1||!sd||!r2)throw Error('Unexpected NIST file layout.')
  const rows=lines.slice(start+1).filter(l=>l.trim()).map(l=>l.trim().split(/\s+/).map(Number).reverse())
  if(rows.length!==36||rows.some(r=>r.length!==2||!r.every(Number.isFinite)))throw Error('Expected 36 pairs of numbers.')
  return {rows,certified:{intercept:+b0[1],slope:+b1[1],slopeSE:+b1[2],residualSD:+sd[1],r2:+r2[1]}}
}
function compare({rows,certified:c}){
  const csv=rows.map(r=>r.join(',')).join('\n')
  const a=fit(csv,rows[0][1],1),m=analyse('regression',csv).metrics
  const sd=Math.sqrt(a.residuals.reduce((s,v)=>s+v*v,0)/(rows.length-2))
  const checks=[['engine','slope',a.m],['engine','intercept',a.b],['engine','r2',a.r2],['engine','residualSD',sd],
    ['chemdata','slope',m.Slope],['chemdata','intercept',m.Intercept],['chemdata','r2',m['R²']],['chemdata','slopeSE',m['Slope SE']]]
  return checks.map(([engine,name,value])=>{
    const error=Math.abs(value-c[name])
    if(!(error<=1e-10*Math.abs(c[name])+1e-13))throw Error(`${engine} ${name}: ${value}, certified ${c[name]}`)
    return {engine,name,value,certified:c[name],error}
  })
}
async function load(file){
  if(file)return fs.readFileSync(file,'latin1')
  const response=await fetch(source,{signal:AbortSignal.timeout(30000)})
  if(!response.ok)throw Error('NIST returned '+response.status+'. Download the file and pass its path.')
  return response.text()
}
module.exports={parse,compare}
if(require.main===module)load(process.argv[2]).then(text=>{
  for(const r of compare(parse(text)))console.log(`${r.engine.padEnd(9)}${r.name.padEnd(11)}${r.value}  certified ${r.certified}`)
  console.log('Norris: all values agree within 1 part in 10 billion')
}).catch(error=>{console.error('NIST check failed: '+error.message);process.exitCode=1})
