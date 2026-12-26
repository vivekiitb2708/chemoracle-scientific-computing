'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const fit=require('../engine')
const {analyse}=require('../chemdata')
const {parse,compare}=require('../scripts/check_nist')
const {cases}=require('./fixtures-calibration.json')
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<=1e-13+1e-10*Math.abs(expected),actual+' is not '+expected)
for(const c of cases)test('reference calibration: '+c.name,()=>{
  const e=c.expected,a=fit(c.csv,c.reading,c.dilution),m=analyse('regression',c.csv).metrics
  near(a.m,e.slope);near(a.b,e.intercept);near(a.r2,e.r2);near(a.original,e.original)
  near(m.Slope,e.slope);near(m.Intercept,e.intercept);near(m['R²'],e.r2);near(m['Slope SE'],e.slopeSE)
})
// Made-up numbers in the NIST file layout. No NIST data is stored here.
const layout=(slope='2.00000000000000')=>`Certified Values  (lines 31 to 40)

Parameter      Estimate             of Estimate
  B0        1.00000000000000        0.000000000000000E+00
  B1        ${slope}        0.000000000000000E+00

Residual
Standard Deviation   0.000000000000000
R-Squared            1.00000000000000

Data:       y          x
${Array.from({length:36},(_,i)=>`  ${1+2*i}   ${i}`).join('\n')}
`
test('NIST file layout is read and compared',()=>{
  const file=parse(layout())
  assert.equal(file.rows.length,36)
  assert.deepEqual(file.rows[1],[1,3])
  assert.equal(compare(file).length,8)
})
test('NIST check rejects wrong values and incomplete files',()=>{
  assert.throws(()=>compare(parse(layout('2.00000100000000'))),/slope/)
  assert.throws(()=>parse(layout().replace(/\n {2}71 {3}35/,'')),/36/)
  assert.throws(()=>parse('<html>moved</html>'),/layout/)
})
