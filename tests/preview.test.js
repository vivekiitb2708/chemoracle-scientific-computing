const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const path=require('node:path')
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8')
test('preview uses the example CSV and withholds extrapolations across the slider',()=>{
 const elements={}
 for(const [,id] of read('index.html').matchAll(/id="(\w+)"/g)){
   elements[id]={innerHTML:'',setAttribute(k,v){this[k]=v}}
 }
 elements.sample.value='.412'
 const context={document:{getElementById:id=>elements[id]}}
 vm.runInNewContext(read('calibration.js')+'\n'+read('engine.js')+'\n'+read('preview.js'),context)
 assert.equal(elements.answer.textContent,'10.03 mg/L')
 assert.equal(vm.runInNewContext('standards',context),read('examples/standards.csv').trim().split('\n').slice(1).join('\n'))
 for(let i=0;i<=1000;i++){
   elements.sample.value=String(i/1000)
   elements.sample.oninput()
   const outside=i<12||i>810
   assert.equal(elements.answer.textContent==='Withheld',outside,'step '+i)
   assert.equal(elements.dot.visibility,outside?'hidden':'visible')
 }
})
