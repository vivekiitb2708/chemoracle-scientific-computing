const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const path=require('node:path')
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8')
test('report and graph change with method and stale results disappear',()=>{
  const els={}
  for(const [,id] of read('data.html').matchAll(/id="(\w+)"/g)) els[id]={}
  els.method.add=()=>{}
  const context={document:{getElementById:id=>els[id]},Option:function(){}}
  vm.runInNewContext(read('calibration.js')+'\n'+read('chemdata.js')+'\n'+read('data-ui.js'),context)
  for(const [mode,axis] of Object.entries({arrhenius:'1/T (K⁻¹)',kinetics:'Time (s)',regression:'Residuals',recovery:'Found (mg/L)'})){
    els.method.value=mode
    els.method.onchange()
    assert.equal(els.report.hidden,false)
    assert.ok(els.graph.innerHTML.includes(axis))
    assert.doesNotMatch(els.graph.innerHTML,/NaN|Infinity/)
    assert.ok(els.table.textContent.includes('residual'))
  }
  els.series.value='invalid'
  els.series.oninput()
  assert.equal(els.report.hidden,true)
})
