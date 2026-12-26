'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const {readFile}=require('../reader')
const map=require('../mapping')
const report=require('../calibration-report')
const {build}=require('../scripts/build-calibration-example')
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8')
const published=()=>JSON.parse(read('examples/calibration-project.json'))
const plain=html=>html.replace(/<style>.*?<\/style>/s,'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ')
// Map a file the way a user would, then change it.
function make(text,{change=()=>{},settings={weighting:'none',maxAbsorbance:''},details={},concentrations='2 4 6 8 10'}={}){
  const bytes=new TextEncoder().encode(text),result=readFile(bytes,{name:'run.csv'}),table=result.tables[0],mapping=map.start(table)
  mapping.unit='mg/L';mapping.columns.name=0;mapping.columns.absorbance=1
  mapping.rows.forEach((r,i)=>{r.type=map.suggestType(table.rows[i].cells[0])||'sample'})
  map.pasteConcentrations(mapping,concentrations);change(mapping)
  const analysis=report.analyse(map.build(result,table,mapping),settings)
  const project=report.createProject({bytes,result,table,mapping,settings,details},analysis)
  return {analysis,project,html:report.render(project,analysis),csv:report.toCSV(analysis)}
}
const example=read('examples/instrument-export.csv')

test('published example project and report can be rebuilt exactly',()=>{
  const {project,html}=build()
  assert.equal(project,read('examples/calibration-project.json'))
  assert.equal(html,read('examples/calibration-report.html'))
  assert.match(plain(html),/SYNTHETIC EXAMPLE.*S1 0\.412 2 10\.03 ± 0\.25.*S2 0\.265 1 3\.17 ± 0\.13.*S3 0\.598 5 36\.70 ± 0\.65.*S4 0\.93 2 Withheld Reads above/)
})
test('a reopened project gives the same report, CSV and project',()=>{
  const settings={weighting:'1/x',maxAbsorbance:'2,5'}
  const first=make(example,{settings,details:{lab:'Lab Ä',comments:'Two\nlines'},change:m=>{m.repeats=true;m.wavelength='500';m.rows[7].dilution='2,5';m.rows[2].type='out';m.rows[2].reason='Spilled'}})
  const p=report.openProject(JSON.stringify(first.project))
  assert.deepEqual(p.differences,[])
  const again=report.createProject(p,p.analysis)
  assert.deepEqual(again,first.project)
  assert.equal(report.render(again,p.analysis),first.html)
  assert.equal(report.toCSV(p.analysis),first.csv)
})
test('changed numbers are listed when a project is opened',()=>{
  const p=published()
  p.results.samples[1].concentration*=1.00001;p.results.detection*=2
  assert.deepEqual(report.openProject(JSON.stringify(p)).differences,['detection','sample S2'])
  const tiny=published();tiny.results.slope*=1+1e-13
  assert.deepEqual(report.openProject(JSON.stringify(tiny)).differences,[])
})
test('a changed instrument file inside a project is refused',()=>{
  const p=published(),text=atob(p.file.content)
  p.file.content=btoa(text.replace('0.412','0.421'))
  assert.throws(()=>report.openProject(JSON.stringify(p)),/fingerprint/)
})
test('damaged projects are refused',()=>{
  const changes=[p=>{p.format='x'},p=>{delete p.file},p=>{p.file.content='%%'},p=>{p.reading.table=9},p=>{p.reading.separator='x'},p=>{p.mapping.rows.pop()},p=>{p.mapping.rows[0].line=99},
    p=>{p.mapping.rows[0].type='toString'},p=>{p.mapping.columns.absorbance=7},p=>{p.mapping.columns.absorbance=null},p=>{p.mapping.unit=5},p=>{p.settings.weighting='1/y'},p=>{p.settings.maxAbsorbance='-1'},p=>{p.details.lab=null},p=>{p.synthetic='no'},p=>{p.mapping.rows[1].concentration='x'}]
  for(const change of changes){const p=published();change(p);assert.throws(()=>report.openProject(JSON.stringify(p)),/cannot be opened/,String(change))}
  assert.throws(()=>report.openProject('null'),/cannot be opened/)
  assert.throws(()=>report.openProject(JSON.stringify({...published(),projectVersion:2})),/newer version/)
})
test('text from files and fields cannot become part of the page',()=>{
  const {html}=make(example.replace('S1,','<script>x</script>,').replace('Std 2,','"Std 2 <img src=x>",'),{details:{title:'</title><script>1</script>',lab:'<b>"',comments:'<i>'}})
  assert.doesNotMatch(html,/<script|<img|<b>|<i>/)
  assert.match(html,/default-src 'none'/)
})
test('report states what a reader needs and makes no claim of approval',()=>{
  const text=plain(make(example,{change:m=>{m.rows[3].type='out'}}).html)
  for(const part of [/Laboratory Not given/,/Wavelength Not given/,/SHA-256 [0-9a-f]{64}/,/ChemOracle 1\.1\.0/,/leaves out pipetting/,/Line 5, Std 3, absorbance 0\.487\. Reason: No reason given/,/Prepared by.*Checked by/,/Not tested:/,/Not for diagnosing/])assert.match(text,part)
  assert.doesNotMatch(text,/valid|certif|accredit|complian|guarantee|SYNTHETIC/i)
})
test('a faulty calibration leads the report with its warning',()=>{
  const {html,csv}=make(example.replace('Std 3,0.487','Std 3,0.847'))
  assert.match(plain(html),/Review before reporting\. The 6 mg\/L standard \(Std 3, line 5\)/)
  assert.match(csv,/"Review","The 6 mg\/L standard/)
})
test('CSV leaves withheld values empty and disarms formulas',()=>{
  const {csv}=make(example.replace('S1,','=1+1,').replace('S2,','"a ""b"", c",'))
  const lines=csv.slice(1).trim().split('\r\n')
  assert.equal(lines.length,5)
  assert.ok(lines[1].startsWith(`"'=1+1","8",1,0.412,1,5.0125179,`))
  assert.ok(lines[2].startsWith('"a ""b"", c",'))
  assert.match(lines[4],/^"S4","11",1,0\.93,1,"","","","mg\/L","Withheld"/)
})
test('a calibration without samples still gives a report',()=>{
  const {html}=make(example.split('\n').slice(0,7).join('\n'))
  assert.match(plain(html),/No samples are marked/)
  assert.doesNotMatch(html,/<h2>Results/)
})
test('charts contain only finite numbers',()=>{
  const flat=make('N,A\nStd 1,0.010\nStd 2,0.020\nStd 3,0.030\nS,0.02',{concentrations:'1 2 3'})
  for(const {html} of [flat,make(example)])assert.doesNotMatch(html,/NaN|Infinity|undefined(?! *,)/)
})
