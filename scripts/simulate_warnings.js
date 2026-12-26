'use strict'
/* How often are good calibrations warned about, and bad ones missed?
   Runs the real checks on simulated data with a fixed seed. */
const {calibrate}=require('../calibration')
const {review}=require('../checks')
let state=0
const uniform=()=>{ // mulberry32
  state=state+0x6D2B79F5|0
  let t=Math.imul(state^state>>>15,1|state)
  t=t+Math.imul(t^t>>>7,61|t)^t
  return ((t^t>>>14)>>>0)/4294967296
}
const normal=()=>Math.sqrt(-2*Math.log(1-uniform()))*Math.cos(2*Math.PI*uniform())
const six=[0,2,4,6,8,10],wide=[0,0.1,0.5,1,5,10,50,100]
const straight=x=>0.01+0.08*x,bent=k=>x=>k*(1-Math.exp(-0.08*x/k)),even=()=>0.003
const wrongReading=rows=>{const i=Math.floor(uniform()*rows.length);rows[i].y*=uniform()<0.5?0.8:1.2;return rows}
const cases=[
  {name:'Good calibration',x:six,signal:straight,noise:even,want:null},
  {name:'Good, twice the noise',x:six,signal:straight,noise:()=>0.006,want:null},
  {name:'Good, quiet, 3 decimals',x:six,signal:straight,noise:()=>0.0004,decimals:3,want:null},
  {name:'Good, wide range, even noise',x:[0,1,2,5,10,20,40],signal:x=>0.01+0.02*x,noise:()=>0.001,want:null},
  {name:'Strong curve, up to 8% wrong',x:six,signal:bent(2),noise:even,want:'curve'},
  {name:'Moderate curve, up to 4% wrong',x:six,signal:bent(4),noise:even,want:'curve'},
  {name:'Mild curve, up to 2% wrong',x:six,signal:bent(8),noise:even,want:'curve'},
  {name:'One reading 20% wrong',x:six,signal:straight,noise:even,change:wrongReading,want:'standard'},
  {name:'Wide range, noise 3% of signal',x:wide,signal:x=>0.05*x,noise:x=>Math.hypot(0.0015*x,0.0001),want:'weighting'},
  {name:'Same data with 1/x² chosen',x:wide,signal:x=>0.05*x,noise:x=>Math.hypot(0.0015*x,0.0001),weighting:'1/x2',want:null},
  {name:'Wide range, noisy low standards',x:wide,signal:x=>0.01+0.01*x,noise:()=>0.002,want:'readback'}
]
function run(c,readings=1,runs=4000){
  state=20261226
  const count={}
  let notes=0
  for(let i=0;i<runs;i++){
    let rows=c.x.flatMap(x=>Array.from({length:readings},()=>({x,y:c.signal(x)+c.noise(x)*normal()})))
    if(c.change)rows=c.change(rows)
    rows.forEach(r=>{r.y=Number(r.y.toFixed(c.decimals||4))}) // as an instrument would print them
    const {main,checks}=review({model:calibrate({standards:rows,weighting:c.weighting})})
    const key=main?main.id:'none'
    count[key]=(count[key]||0)+1
    if(!main&&checks.some(k=>k.level==='note'&&['curve','standard','scatter'].includes(k.id)))notes++
  }
  const percent=Object.fromEntries(Object.entries(count).map(([k,v])=>[k,100*v/runs]))
  return {percent,notes:100*notes/runs,right:percent[c.want||'none']||0}
}
module.exports={run,cases}
if(require.main===module)for(const c of cases)for(const n of [1,3]){
  const {percent,notes}=run(c,n)
  console.log((c.name+', '+n+' reading'+(n>1?'s':'')).padEnd(46)+Object.entries(percent).sort((a,b)=>b[1]-a[1]).map(([k,v])=>k+' '+v.toFixed(1)+'%').join(' · ')+(c.want?'':' · note only '+notes.toFixed(1)+'%'))
}
