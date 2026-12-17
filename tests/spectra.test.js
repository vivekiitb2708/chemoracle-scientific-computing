const test=require('node:test'),assert=require('node:assert/strict')
const {processSpectrum,traceCSV}=require('../research/spectra')
const options={mode:'uv',windowSize:1,baseline:false,normalize:false,threshold:50}
const run=(s,o)=>processSpectrum(s,{...options,...o})
const data='x,A,B\n1,0,1\n2,4,2\n3,0,5\n4,1,2\n5,0,1'
test('overlay and threshold',()=>{
 const r=run(data)
 assert.deepEqual(r.traces.map(t=>t.peaks[0].x),[2,3])
 assert.equal(r.traces[0].peaks.length,1)
 assert.match(traceCSV(r),/3,0,0,5,5/)
})
test('descending IR absorbance and baseline',()=>{
 const r=run('5,5\n4,4\n3,9\n2,2\n1,1',{mode:'ir',baseline:true})
 assert.deepEqual(r.traces[0].signal,[0,0,6,0,0])
})
test('centered smoothing uses shorter edges',()=>assert.deepEqual(run(data,{windowSize:3}).traces[0].signal,[2,4/3,5/3,1/3,0.5]))
test('normalize and plateau',()=>{
 const t=run('1,-2\n2,3\n3,3\n4,3\n5,-2',{mode:'raman',normalize:true}).traces[0]
 assert.deepEqual(t.peaks,[{x:3,height:1,index:2}])
})
test('flat signals',()=>{
 const s='1,2\n2,2\n3,2\n4,2\n5,2'
 assert.equal(run(s).traces[0].peaks.length,0)
 assert.throws(()=>run(s,{normalize:true}))
})
for(const s of ['1,2',data.replace('3,0','2,0'),data.replace('4,1','4,'),data.replace('2,4','2,4,2'),data.replace('5,0','5,NaN')])
 test('invalid '+s.slice(-8),()=>assert.throws(()=>run(s)))
test('reject irregular smoothing, bad threshold and oversized windows',()=>{
 assert.throws(()=>run(data.replace('3,0','3.1,0'),{windowSize:3}))
 assert.throws(()=>run(data,{windowSize:9}))
 assert.throws(()=>run(data,{threshold:-1}))
})
