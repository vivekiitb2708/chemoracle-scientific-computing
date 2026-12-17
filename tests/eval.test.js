const test=require('node:test')
const assert=require('node:assert/strict')
const cases=require('../eval-cases')
const {pairs,review,summary,tags}=require('../eval-engine')
const assess=(pair,pref)=>review(pair,pref,[2,2,2,0,1,1],['None','Units'],'Check the unit conversion.')
const sample={id:cases[0][0],prompt:cases[0][2],models:['model-x','model-y'],answers:['one','two']}
for (const item of cases) test('blind order and key '+item[0],()=>{
  const [a]=pairs([item],null,()=>0)
  const [b]=pairs([item],null,()=>0.8)
  assert.ok(tags.includes(a.diagnostic))
  assert.deepEqual(a.answers,[...b.answers].reverse())
  assert.equal(b.key,({A:'B',B:'A'})[a.key]||a.key)
  assert.equal(assess(a,a.key).agreement,true)
})
test('independent numerical checks for keyed examples',()=>{
 const close=(a,b,t)=>assert.ok(Math.abs(a-b)<t)
 const preferred=id=>{const c=cases.find(x=>x[0]===id);return c[3+c[5]]}
 close(Number(preferred('AN01').match(/original was ([\d.]+)/)[1]),(0.410-0.01)/0.08*5,1e-10)
 close(Number(preferred('IN01').match(/≈ ([\d.]+)/)[1]),Math.sqrt(4*6),0.005)
 close(100*(9.8-8)/2,parseFloat(preferred('AN03').split('= ').pop()),1e-8)
 close(2*1.8e-10/(0.01+Math.sqrt(0.01**2+4*1.8e-10)),1.8e-8,1e-13)
 close((8.314462618*298.15*Math.log(100)/(2*96485.33212))*1000,59.2,0.05)
 close(0.6/12000*1e6,50,1e-8)
})
test('model identities follow answers without example key',()=>{
 const [p]=pairs(cases,JSON.stringify(sample),()=>1)
 assert.equal(p.answers[0],'two')
 const r=assess(p,'A')
 assert.equal(r.key,null)
 assert.equal(r.agreement,null)
 assert.equal(r.diagnostic,null)
 const report=summary([r,assess(p,'tie'),assess(p,'neither')])
 assert.equal(report.keyed,0)
 assert.deepEqual(report.models[0],{model:'model-y',n:3,wins:1,ties:1,neither:1,correct:6})
})
test('reject malformed import rows',()=>{
 for(const change of [{id:'no'}, {prompt:'different'}, {answers:['one']},{models:['x','x']},{answers:['','b']}]){
   assert.throws(()=>pairs(cases,JSON.stringify({...sample,...change})))
 }
 assert.throws(()=>pairs(cases,[sample,sample].map(r=>JSON.stringify(r)).join('\n')))
})
test('reject invalid ratings, preference and missing feedback',()=>{
 const [p]=pairs(cases)
 assert.throws(()=>assess(p,'skip'))
 assert.throws(()=>review(p,'A',[2,2,2,0,1,3],['None','Units'],'Detailed critique'))
 assert.throws(()=>review(p,'A',[2,2,2,0,1,2],['None','Units'],''))
})
