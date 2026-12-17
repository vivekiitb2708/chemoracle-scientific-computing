const {analyse,modes}=require('../chemdata')
const test=require('node:test'),assert=require('node:assert/strict')
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8, a+' vs '+b)
for(const [mode,[,header,data]] of Object.entries(modes))
  test(mode+' demo and header',()=>assert.equal(analyse(mode,header+'\n'+data).rows.length,data.split('\n').length))
test('least squares and slope error',()=>{
 const m=analyse('regression','0,1\n1,3\n2,4\n3,8').metrics
 near(m.Slope,2.2); near(m.Intercept,0.7); near(m['Slope SE'],Math.sqrt(0.18))
})
test('constant response has no R²',()=>assert.equal(analyse('regression','0,1\n1,1\n2,1').metrics['R²'],null))
test('Arrhenius recovers 50 kJ/mol',()=>{
 const data=[280,300,320,340].map(t=>t+','+1e8*Math.exp(-50000/(8.314462618*t))).join('\n')
 near(analyse('arrhenius',data).metrics['Ea (kJ/mol)'],50)
})
for(const [order,f] of [t=>1-0.1*t,t=>Math.exp(-0.1*t),t=>1/(1+0.1*t)].entries())
 test('order '+order,()=>{
  const r=analyse('kinetics',[0,1,2,3,4].map(t=>t+','+f(t)).join('\n'))
  assert.equal(r.metrics['Lowest RMSE order'],order);near(r.candidates[order].k,0.1)
 })
test('precision against known reference',()=>{
 const m=analyse('recovery','10\t8\n10\t9\n10\t10').metrics
 near(m['Recovery (%)'],90);near(m['Sample SD (mg/L)'],1)
})
for(const [mode,data] of [['regression','0,1\n0,2\n0,3'],['recovery','1,1\n2,2\n3,3'],['arrhenius','0,1\n2,2\n3,3'],['kinetics','0,1\n1,2\n2,3'],['regression','1,1\n2,\n3,3']])
 test('reject '+mode+data.slice(0,3),()=>assert.throws(()=>analyse(mode,data)))
