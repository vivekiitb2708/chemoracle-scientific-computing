const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm')
const plan=require('../pilot')
const coordination=require('../geometry')
const {input,result}=require('../scripts/build-sample')
const {standalone,compileProject}=require('../research/report')
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8')
test('published report regenerates from input and matches the demo',()=>{
  const project=JSON.parse(read('examples/demo-project.json'))
  assert.deepEqual(project,input)
  assert.deepEqual(compileProject(project),result)
  assert.equal(standalone(result),read('examples/demo-report.html').trim())
  assert.deepEqual(result.review.findings.map(f=>f.rule),['Peak','Calculation'])
  assert.equal(result.review.matches.length,1)
})
for(const [shape,n,dot] of [['tetra',4,-1/3],['square',4,0],['octa',6,0]]){
  test(shape+' preserves bond angles across rotations',()=>{
    for(const a of [0,32,90,180]){
      const v=coordination(shape,a,-23)
      assert.equal(v.length,n)
      for(const p of v){
        assert.ok(Math.abs(Math.hypot(...p)-1)<1e-12)
        for(const q of v)if(p!==q){
          const d=p.reduce((acc,t,i)=>acc+t*q[i],0)
          assert.ok(Math.abs(d-dot)<1e-12||(shape!=='tetra'&&Math.abs(d+1)<1e-12))
        }
      }
    }
  })
}
test('pilot planner accepts negative savings and rejects invalid inputs',()=>{
 assert.equal(plan('review',10,6,12).hours,-1)
 assert.equal(plan('uv',30,15,5).hours,5)
 for(const args of [['bad',1,1,1],['uv',1.2,1,1],['review',0,1,1],['spectra',1,NaN,2]])
   assert.throws(()=>plan(...args))
})
test('home widgets render and enquiry excludes measurements',()=>{
 const elements={}
 for(const [,id] of read('index.html').matchAll(/id="(\w+)"/g))elements[id]={}
 elements.geometry.value='tetra';elements.tilt.value=23;elements.yaw.value=32
 elements.kind.value='uv';elements.runs.valueAsNumber=7789
 elements.before.valueAsNumber=20;elements.after.valueAsNumber=10
 const context=vm.createContext({document:{getElementById:id=>elements[id]}})
 for(const file of ['calibration.js','engine.js','preview.js','geometry.js','pilot.js']){
   elements.sample.value=0.412
   for(const k of Object.values(elements))k.setAttribute=()=>{}
   vm.runInContext(read(file),context)
 }
 assert.match(elements.angles.textContent,/109.47/)
 assert.doesNotMatch(elements.structure.innerHTML,/NaN/)
 assert.doesNotMatch(elements.request.href,/7789/)
 assert.match(elements.estimate.textContent,/1298.17/)
})
const {readShelf}=require('../research/shelf')
test('project shelf ignores cached results, preserves original fields and rejects broken sets',async()=>{
 const fake={...result,review:{findings:[]}}
 const files=[new Blob([JSON.stringify(fake)]),new Blob([JSON.stringify(input)])]
 const entries=await readShelf(files,compileProject)
 assert.equal(entries.length,2)
 assert.equal(entries[0].flags,2)
 assert.equal(entries[0].points,201)
 assert.deepEqual(entries[0].inputs,input)
 assert.ok(!('spectrum' in entries[0].inputs))
 await assert.rejects(readShelf([...files,new Blob(['invalid'])],compileProject))
 await assert.rejects(readShelf(Array(11).fill(files[0]),compileProject))
 await assert.rejects(readShelf([{size:10000001}],compileProject))
})
