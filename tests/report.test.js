const test=require('node:test'), assert=require('node:assert/strict')
const {compileProject,standalone}=require('../research/report')
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path')
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8')
const sample={version:'0.9',source:'Synthetic example',title:'Spectrum',author:'',notes:'',
  csv:read('examples/spectral-pair.csv'),settings:{mode:'uv',threshold:15,windowSize:1,baseline:true,normalize:false},
  manuscript:'Methods\nInstrument, reference and replicates\nResults\nSD\nPEAK: A 450 nm\nPEAK: B 480 nm'}
test('two traces yield one supported and one disputed position',()=>{
  const p=compileProject(sample)
  assert.deepEqual(p.spectrum.traces.map(t=>t.peaks.map(v=>v.x)),[[450,580],[466,580]])
  assert.equal(p.review.matches.length,1)
  assert.equal(p.review.findings.length,1)
  assert.match(p.review.findings[0].advice,/466/)
  assert.match(standalone(p),/Processed height/)
})
test('discard derived data from imported project',()=>{
  const p=compileProject(sample)
  const altered=JSON.parse(JSON.stringify(p))
  altered.spectrum.traces[0].peaks=[]
  altered.review.findings=[]
  assert.deepEqual(compileProject(altered),p)
})
test('escape text in HTML including quotes and title',()=>{
  const untrusted='</title><script>alert(1)</script><img src=x>'
  const doc=standalone(compileProject({...sample,notes:untrusted,title:untrusted,author:untrusted,manuscript:'This proves '+untrusted}))
  assert.doesNotMatch(doc,/<script|<img/)
  assert.match(doc,/&lt;script&gt;/)
})
test('standalone spectrum and review',()=>{
  assert.equal(compileProject({...sample,csv:''}).spectrum,null)
  assert.equal(compileProject({...sample,manuscript:''}).review,null)
  assert.throws(()=>compileProject({...sample,csv:'',manuscript:''}))
  assert.throws(()=>compileProject({...sample,version:'unknown'}))
})
test('UI flow with simulated DOM, report export and stale invalidation',async()=>{
  const e={},hooks={}
  let downloaded
  const node=()=>({value:'',click(){},setAttribute(){}})
  for(const [,id] of read('research.html').matchAll(/id="(\w+)"/g))e[id]=node()
  const ctx=vm.createContext({document:{getElementById:id=>e[id],querySelectorAll:()=>[],createElement:node},
    location:{hash:'#report'},window:{addEventListener:(name,fn)=>hooks[name]=fn,scrollTo(){}},
    confirm:()=>true,Blob,setTimeout(){},URL:{createObjectURL:b=>{downloaded=b}}})
  for(const f of ['audit-chem','audit-engine','research/spectra','research/review','research/report','research/studio'])
    vm.runInContext(read(f+'.js'),ctx)
  assert.equal(e.report.hidden,false)
  assert.match(e.paper.innerHTML,/466 nm/)
  assert.match(e.paper.innerHTML,/0.2 M/)
  assert.equal(e.csv.value, sample.csv.trim())
  e.json.onclick()
  const file=downloaded
  e.csv.value='invalid'
  e.csv.oninput()
  assert.equal(e.json.disabled,true)
  assert.equal(e.paper.textContent,'')
  await e.project.onchange({target:{files:[file]}})
  assert.equal(e.json.disabled,false)
  e.html.onclick()
  assert.match(await downloaded.text(),/Manuscript screening/)
  e.values.onclick()
  assert.match(await downloaded.text(),/^x,A_raw,A_processed,B_raw,B_processed/)
  e.vector.onclick()
  assert.match(await downloaded.text(),/^<svg/)
  ctx.location.hash='#review'
  hooks.hashchange()
  assert.equal(e.review.hidden,false)
  e.blank.onclick()
  e.manuscript.value='Results\nSD'
  e.manuscript.oninput()
  assert.equal(e.json.disabled,false)
  assert.equal(e.vector.disabled,true)
})
