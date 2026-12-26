'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {calibrate,estimate,limits}=require('../calibration')
const {review}=require('../checks')
const fit=require('../engine')
const {run,cases}=require('../scripts/simulate_warnings')
const fixtures=Object.fromEntries(require('./fixtures-calibration.json').cases.map(c=>[c.name,c]))
const rows=(...pairs)=>pairs.map(([x,y])=>({x,y}))
const demo=rows([0,0.012],[2,0.169],[4,0.336],[6,0.487],[8,0.651],[10,0.811])
const look=(standards,readings=[0.412],options={},weighting='none')=>{
  const model=calibrate({standards,weighting})
  const result=review({model,limits:limits(model,{basis:weighting==='none'?'residual':'intercept'}),samples:readings.map((r,i)=>estimate(model,{id:'S'+(i+1),readings:[r]})),options})
  return {...result,level:Object.fromEntries(result.checks.map(c=>[c.id,c.level]))}
}
const page=(name,options={})=>{const c=fixtures[name];return fit(c.csv,c.reading,c.dilution,{check:true,...options}).review}

test('demo has no warning and says only that no problem was found',()=>{
  const r=page('demo')
  assert.equal(r.main,null)
  assert.deepEqual(r.samples[0],{id:'',verdict:'no problem found',reasons:[]})
  assert.doesNotMatch(JSON.stringify(r),/valid|certified|accura|guarantee|compliant/i)
})
for(const [name,cause,text] of [
  ['saturating response','curve',/bend away.*up to 8\.9%/],
  ['mistyped standard','standard',/6 mg\/L standard \(row 4\).*9\.42 mg\/L.*not been removed/],
  ['wide range','weighting',/Compare 1\/x² weighting/]
])test('one named cause: '+name,()=>{
  const r=page(name)
  assert.equal(r.main.id,cause)
  assert.match(r.main.message,text)
  assert.equal(r.checks.filter(c=>c.level==='warning').length,1)
  assert.equal(r.samples[0].verdict,'review')
})
test('choosing the suggested weighting settles the wide-range warning',()=>{
  assert.equal(page('wide range').main.suggested,'1/x2')
  assert.equal(page('wide range',{weighting:'1/x2'}).main,null)
})
test('samples outside the standards are withheld with the right advice',()=>{
  const r=look(demo,[0.93,0.001])
  assert.deepEqual(r.samples.map(s=>s.verdict),['withheld','withheld'])
  assert.match(r.samples[0].reasons[0],/Dilute further/)
  assert.match(r.samples[1].reasons[0],/less diluted/)
})
test('weak samples are marked for review',()=>{
  const r=look(demo,[0.02,0.035,0.2])
  assert.match(r.samples[0].reasons[0],/detection limit/)
  assert.match(r.samples[1].reasons[0],/quantitation limit/)
  assert.equal(r.samples[2].verdict,'no problem found')
})
test('blank as high as the lowest standard is the main cause',()=>{
  const r=look(rows([0,0.18],[2,0.169],[4,0.336],[6,0.487],[8,0.651],[10,0.811]))
  assert.equal(r.main.id,'blank')
  assert.equal(r.level.standard,'skipped')
  assert.equal(look(demo.slice(1)).level.blank,'note')
})
test('absorbance limit applies to standards and samples only when entered',()=>{
  assert.equal(look(demo).level.absorbance,'skipped')
  assert.equal(look(demo,[0.412],{maxAbsorbance:0.7}).level.absorbance,'warning')
  assert.equal(look(demo,[0.412],{maxAbsorbance:1}).level.absorbance,'pass')
  assert.throws(()=>look(demo,[0.412],{maxAbsorbance:-1}),/positive/)
})
test('small designs say what could not be tested',()=>{
  const r=look(demo.slice(0,3),[0.2])
  assert.deepEqual([r.level.curve,r.level.standard,r.level.levels,r.level.readings,r.level.scatter],['note','note','note','note','skipped'])
})
test('uneven scatter is noted when readings are repeated',()=>{
  const at=(x,...y)=>y.map(v=>({x,y:v}))
  const r=look([...at(2,0.170,0.171,0.170),...at(4,0.330,0.332,0.331),...at(6,0.49,0.50,0.48),...at(8,0.65,0.66,0.64),...at(10,0.78,0.84,0.81)])
  assert.equal(r.level.scatter,'note')
})
test('rounding in the last printed digit is not a suspicious standard',()=>{
  assert.equal(look(rows([0,0.010],[2,0.170],[4,0.330],[6,0.491],[8,0.650],[10,0.810])).main,null)
})
test('exact data gives no warning',()=>{
  for(const f of [x=>0.05*x+0.01,x=>x,x=>0.1*x+0.3])
    assert.equal(look([0,0.1,0.5,1,5,10,50,100].map(x=>({x,y:f(x)})),[2]).main,null)
})
test('limits can be set by the lab, and data is never changed',()=>{
  const data=structuredClone(demo)
  assert.equal(look(data,[0.412],{readBackLowest:0.01}).main.id,'readback')
  assert.deepEqual(data,demo)
})
// Allow a few percent around the measured rates in METHODS.md.
for(const c of cases)test('simulated: '+c.name,()=>{
  const one=run(c,1,1000).right,three=run(c,3,1000).right
  const least={'Moderate curve, up to 4% wrong':[55,99],'Mild curve, up to 2% wrong':[13,96],'One reading 20% wrong':[70,80],'Wide range, noisy low standards':[50,58]}[c.name]||[95,96]
  assert.ok(one>=least[0]&&three>=least[1],one+'% and '+three+'%')
})
