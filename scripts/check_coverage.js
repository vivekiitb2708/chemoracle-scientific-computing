'use strict'
/* Does a 95% interval contain the true value about 95% of the time?
   Simulated data with a fixed seed, so every run gives the same answer. */
const {calibrate,estimate}=require('../calibration')
let state=20261226
const uniform=()=>{ // mulberry32
  state=state+0x6D2B79F5|0
  let t=Math.imul(state^state>>>15,1|state)
  t=t+Math.imul(t^t>>>7,61|t)^t
  return ((t^t>>>14)>>>0)/4294967296
}
const normal=()=>Math.sqrt(-2*Math.log(1-uniform()))*Math.cos(2*Math.PI*uniform())
const cases=[
  {name:'6 standards, 1 reading',x:[0,2,4,6,8,10],readings:1,weighting:'none',noise:()=>0.003,from:1,to:9},
  {name:'6 standards, 3 readings',x:[0,2,4,6,8,10],readings:3,weighting:'none',noise:()=>0.003,from:1,to:9},
  {name:'1/x² weighting, noise 3% of signal',x:[0.1,0.5,1,5,10,50,100],readings:1,weighting:'1/x2',noise:x=>0.0015*x,slope:0.05,offset:0,from:1,to:90},
  {name:'No weighting on the same data',x:[0.1,0.5,1,5,10,50,100],readings:1,weighting:'none',noise:x=>0.0015*x,slope:0.05,offset:0,from:1,to:90,wrong:true}
]
function run({x,readings,weighting,noise,slope=0.08,offset=0.01,from,to},runs=20000){
  let inside=0,counted=0
  for(let i=0;i<runs;i++){
    const signal=v=>offset+slope*v+noise(v)*normal()
    const model=calibrate({standards:x.map(v=>({x:v,y:signal(v)})),weighting})
    const truth=from*(to/from)**uniform()
    const {interval}=estimate(model,{readings:Array.from({length:readings},()=>signal(truth))})
    if(!interval)continue
    counted++
    if(interval.low<=truth&&truth<=interval.high)inside++
  }
  return {percent:100*inside/counted,counted}
}
module.exports={run,cases}
if(require.main===module)for(const c of cases){
  const {percent,counted}=run(c)
  console.log(c.name.padEnd(38)+percent.toFixed(1)+'% of '+counted+(c.wrong?'   (wrong model, shown for comparison)':''))
  if(!c.wrong&&Math.abs(percent-95)>1){console.error('Coverage is not close to 95%.');process.exitCode=1}
}
