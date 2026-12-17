const test=require('node:test'), assert=require('node:assert/strict')
const {reviewText}=require('../research/review')
const {processSpectrum}=require('../research/spectra')
const r=processSpectrum('446,1\n448,2\n450,8\n452,3\n454,1',{mode:'uv',windowSize:1,threshold:20,baseline:false,normalize:false})
const doc='Methods\nSpectrometer with blank, n=3\nResults\nSD reported [1].\n'
const check=line=>reviewText(doc+line+'\nReferences\n[1] Placeholder',r)
test('match and grid boundary',()=>{
 for(const v of [449,450,451]){
   const result=check('PEAK: A '+v+' nm')
   assert.equal(result.findings.length,0);assert.equal(result.matches.length,1)
 }
})
for(const [s,status] of [['PEAK: B 450 nm','Unchecked'],['PEAK: A 452 nm','Mismatch'],
 ['PEAK: A 450 cm-1','Mismatch'],['PEAK: A 420 nm','Unchecked'],['AUDIT: balance | Fe + O2 -> Fe2O3','Mismatch'],
 ['AUDIT:','Unchecked'],['This proves accuracy [2].','Check']]){
 test(s,()=>{const f=check(s).findings[0];assert.equal(f.line,5);assert.equal(f.level,status)})
}
test('balanced embedded check',()=>assert.equal(check('AUDIT: balance | 2 H2 + O2 -> 2 H2O').matches.length,1))
test('standalone review without trace',()=>assert.ok(reviewText('PEAK: A 450 nm').findings.some(f=>f.level==='Unchecked')))
test('limits and missing sections',()=>{
 assert.throws(()=>reviewText(''))
 assert.throws(()=>reviewText('proves\n'.repeat(300)))
 assert.equal(reviewText('Title').findings.length,2)
})
