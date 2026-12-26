'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {calibrate,estimate,limits}=require('../calibration')
const {run,cases:simulated}=require('../scripts/check_coverage')
const {cases}=require('./fixtures-uncertainty.json')
const near=(actual,expected,relative=1e-7)=>assert.ok(Math.abs(actual-expected)<=1e-12+relative*Math.abs(expected),actual+' is not '+expected)
const demo=[[0,0.012],[2,0.169],[4,0.336],[6,0.487],[8,0.651],[10,0.811]].map(([x,y])=>({x,y}))
for(const c of cases)test('SciPy reference: '+c.name,()=>{
  const model=calibrate(c)
  for(const key of ['slope','intercept','s','t','slopeSE','interceptSE'])near(model[key],c.expected[key])
  c.samples.forEach((sample,i)=>{
    const r=estimate(model,sample),e=c.expected.samples[i]
    near(r.concentration,e.concentration);near(r.interval.standardError,e.standardError);near(r.interval.halfWidth,e.halfWidth)
  })
})
test('demo gives 10.03 ± 0.25 mg/L with estimated limits',()=>{
  const model=calibrate({standards:demo}),r=estimate(model,{id:'S1',readings:[0.412],dilution:2}),l=limits(model)
  assert.equal(r.concentration.toFixed(2),'10.03')
  assert.equal(r.interval.halfWidth.toFixed(2),'0.25')
  assert.deepEqual([l.detection.toFixed(2),l.quantitation.toFixed(2),l.belowStandards],['0.14','0.42',true])
})
test('samples outside the standards get a status and no interval',()=>{
  const model=calibrate({standards:demo})
  assert.deepEqual([0.001,0.412,0.93].map(v=>{const r=estimate(model,{readings:[v]});return [r.status,r.interval!==null]}),
    [['below',false],['in range',true],['above',false]])
})
test('any unit scales results and is kept',()=>{
  const a=estimate(calibrate({standards:demo}),{readings:[0.412]})
  const model=calibrate({standards:demo.map(p=>({x:p.x*1000,y:p.y})),unit:'µg/L'})
  assert.equal(model.unit,'µg/L')
  near(estimate(model,{readings:[0.412]}).interval.halfWidth,1000*a.interval.halfWidth)
})
test('weighting leaves out zero standards and reports how many',()=>{
  const model=calibrate({standards:[...demo,{x:0,y:0.011}],weighting:'1/x2'})
  assert.equal(model.zeroStandardsLeftOut,2)
  assert.deepEqual([model.n,model.low],[5,2])
  assert.deepEqual(model.points.filter(p=>!p.used).map(p=>p.weight),[0,0])
  assert.equal(calibrate({standards:demo}).zeroStandardsLeftOut,0)
})
test('subtracting one blank from every reading does not change results',()=>{
  const a=estimate(calibrate({standards:demo}),{readings:[0.412],dilution:2})
  const b=estimate(calibrate({standards:demo.map(p=>({x:p.x,y:p.y-0.012}))}),{readings:[0.4],dilution:2})
  near(b.concentration,a.concentration,1e-12);near(b.interval.halfWidth,a.interval.halfWidth,1e-9)
})
test('limits state their basis and refuse an undefined one',()=>{
  const model=calibrate({standards:demo}),blanks=[0.010,0.012,0.014]
  near(limits(model,{basis:'blank',blanks}).sigma,0.002)
  near(limits(model,{basis:'intercept'}).detection,3.3*model.interceptSE/model.slope)
  assert.throws(()=>limits(model,{basis:'blank',blanks:[0.01]}),/three blank/)
  assert.throws(()=>limits(calibrate({standards:demo,weighting:'1/x'})),/blank readings or the intercept/)
})
test('a poorly known slope marks the interval as unreliable',()=>{
  const model=calibrate({standards:[[0,0.1],[5,0.3],[10,0.35]].map(([x,y])=>({x,y}))})
  assert.equal(estimate(model,{readings:[0.25]}).interval.reliable,false)
  assert.equal(estimate(calibrate({standards:demo}),{readings:[0.412]}).interval.reliable,true)
})
test('readings that fit perfectly are not treated as perfectly known',()=>{
  const at=(...y)=>calibrate({standards:y.map((v,i)=>({x:i+1,y:v}))})
  const model=at(0.027,0.037,0.047),last=0.001/Math.sqrt(12)
  assert.equal(model.limitedByRounding,true)
  near(model.sigma,last)
  near(limits(model).quantitation,10*last/model.slope)
  assert.ok(estimate(model,{readings:[0.04]}).interval.halfWidth>0.1)
  near(limits(calibrate({standards:demo}),{basis:'blank',blanks:[0.012,0.012,0.012]}).sigma,last)
  assert.equal(calibrate({standards:demo}).limitedByRounding,false)
})
test('inputs are not changed',()=>{
  const standards=structuredClone(demo),readings=[0.412]
  estimate(calibrate({standards}),{readings}).readings.push(1)
  assert.deepEqual([standards,readings],[demo,[0.412]])
})
test('invalid inputs are rejected',()=>{
  const bad=[{standards:demo.slice(0,2)},{standards:demo,weighting:'1/y'},{standards:demo,unit:' '},{standards:demo,confidence:1},
    {standards:[...demo,{x:-1,y:0}]},{standards:[...demo,{x:'3',y:0.2}]},{standards:[...demo,{x:3,y:NaN}]},
    {standards:demo.map(p=>({x:p.x,y:-p.y}))},{standards:demo.slice(0,3),weighting:'1/x'}]
  for(const input of bad)assert.throws(()=>calibrate(input),Error,JSON.stringify(input))
  const model=calibrate({standards:demo})
  for(const sample of [{readings:[]},{readings:[NaN]},{readings:['0.4']},{readings:[0.4],dilution:0.5}])assert.throws(()=>estimate(model,sample))
})
for(const c of simulated.filter(c=>!c.wrong))test('95% interval covers the true value: '+c.name,()=>{
  const {percent}=run(c,4000)
  assert.ok(Math.abs(percent-95)<1.5,percent+'%')
})
