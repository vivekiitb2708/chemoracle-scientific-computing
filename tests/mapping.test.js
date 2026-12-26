'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const {readText,suggest}=require('../reader')
const {calibrate,estimate,limits}=require('../calibration')
const {review}=require('../checks')
const map=require('../mapping')
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8')
const example=read('examples/instrument-export.csv')
const open=text=>{const result=readText(text),table=result.tables[0];return {result,table,m:map.start(table)}}
const build=({result,table,m},o)=>map.build(result,table,m,o)
const ids=b=>b.problems.map(p=>p.id)
// Everything a person would confirm for the example file.
function confirmed(text=example){
  const o=open(text)
  o.m.columns.name=0;o.m.columns.absorbance=1;o.m.unit='mg/L'
  o.m.rows.forEach((r,i)=>{const n=o.table.rows[i].cells[0];r.type=n==='Blank'?'blank':n.startsWith('Std')?'standard':'sample'})
  map.pasteConcentrations(o.m,'2 4 6 8 10')
  return o
}
test('page example is the same as the published example file',()=>assert.ok(read('calibrate-ui.js').includes('`'+example+'`')))
test('nothing is assumed: a new file has no columns, unit or marks',()=>{
  const o=open(example),b=build(o)
  assert.deepEqual(o.m.columns,{name:null,absorbance:null,concentration:null,dilution:null})
  assert.ok(o.m.rows.every(r=>r.type===''))
  assert.equal(b.ready,false)
  assert.deepEqual(ids(b),['absorbance','unit','rows'])
})
test('suggestions are separate and come from names only',()=>{
  const {table}=open(example),s=map.suggestColumns(table,suggest)
  assert.deepEqual(s,{columns:{name:0,absorbance:1,concentration:null,dilution:null},unit:null,wavelength:500,spectrum:false})
  assert.deepEqual(['Blank','Std 1','STD_2','Standard','cal3','S1','Stdin','Calcium','Blankets','Zero'].map(map.suggestType),['blank','standard','standard','standard','standard',null,null,null,null,'blank'])
  const two=open('Name,500 nm [A],280 nm [A]\na,0.1,0.2\nb,0.2,0.3\n').table
  assert.equal(map.suggestColumns(two,suggest).columns.absorbance,null)
})
test('confirmed example gives the published results',()=>{
  const o=confirmed()
  o.m.rows[6].dilution='2';o.m.rows[8].dilution='5';o.m.rows[9].dilution='2'
  const b=build(o),model=calibrate({standards:b.standards,unit:b.unit})
  assert.equal(b.ready,true)
  const results=b.samples.map(s=>estimate(model,s))
  assert.deepEqual(results.map(r=>[r.id,r.concentration.toFixed(2),r.interval&&r.interval.halfWidth.toFixed(2),r.status]),
    [['S1','10.03','0.25','in range'],['S2','3.17','0.13','in range'],['S3','36.70','0.65','in range'],['S4','22.99',null,'above']])
})
test('warnings name the row in the file',()=>{
  const o=confirmed(example.replace('Std 3,0.487','Std 3,0.847')),b=build(o),model=calibrate({standards:b.standards,unit:b.unit})
  assert.match(review({model,limits:limits(model)}).main.message,/6 mg\/L standard \(Std 3, line 5\)/)
})
test('a missing or unusable value stops with its line',()=>{
  const o=confirmed(example.replace('S2,0.265','S2,OVER'))
  assert.match(build(o).problems[0].text,/Line 9 has "OVER"/)
  Object.assign(o.m.rows[7],{type:'out',reason:'Too dark'})
  const b=build(o)
  assert.equal(b.ready,true)
  assert.deepEqual(b.leftOut,[{line:9,name:'S2',reading:'OVER',reason:'Too dark'}])
  o.m.rows[7].reason=' '
  assert.equal(build(o).leftOut[0].reason,'No reason given')
  o.m.rows[2].concentration=''
  assert.match(build(o).problems[0].text,/Enter the concentration of Std 2, line 4/)
})
test('typed numbers accept both decimal marks and refuse unclear ones',()=>{
  assert.deepEqual(['2,5','2.5','0,125',' 7 ','1e-3'].map(t=>map.typed(t).value),[2.5,2.5,0.125,7,0.001])
  assert.deepEqual(['1,234','abc','','1.2.3','5 mg'].map(t=>map.typed(t).problem),['unclear','not a number','empty','not a number','not a number'])
})
test('dilutions, units, wavelength and column choices are checked',()=>{
  const bad=change=>{const o=confirmed();change(o.m);return ids(build(o))}
  assert.deepEqual(bad(m=>{m.rows[6].dilution='0.5'}),['dilution'])
  assert.deepEqual(bad(m=>{m.unit=' '}),['unit'])
  assert.deepEqual(bad(m=>{m.wavelength='5'}),['wavelength'])
  assert.deepEqual(bad(m=>{m.columns.name=1}),['columns'])
  assert.deepEqual(bad(m=>{m.rows[1].concentration='-2'}),['concentration'])
  assert.deepEqual(bad(m=>{m.rows.forEach((r,i)=>{if(i>1)r.type='sample'})}),['standards'])
})
test('an unclear decimal mark must be chosen',()=>{
  const o=open('Name;Abs\na;1,234\nb;2,345\nc;3,456\n')
  assert.ok(ids(build(o)).includes('decimal'))
  assert.ok(!ids(build(o,{decimalConfirmed:true})).includes('decimal'))
})
test('repeated samples are averaged only when asked',()=>{
  const o=confirmed(example.replace('S2,0.265','S1,0.416'))
  assert.deepEqual(build(o).repeated,['S1'])
  assert.equal(build(o).samples.length,4)
  o.m.repeats=true
  assert.deepEqual(build(o).samples[0],{id:'S1',readings:[0.412,0.416],dilution:1,lines:[8,9]})
  o.m.rows[7].dilution='2'
  assert.match(build(o).problems[0].text,/different dilutions/)
})
test('pasted concentrations must match the standards one to one',()=>{
  const o=confirmed()
  assert.throws(()=>map.pasteConcentrations(o.m,'1 2 3'),/3 values for 5 standards/)
  assert.throws(()=>map.pasteConcentrations(o.m,'1 2 3 4 x'),/"x"/)
  map.pasteConcentrations(o.m,'1\n2\r\n3\t4 5,5')
  assert.deepEqual(o.m.rows.slice(1,6).map(r=>r.concentration),['1','2','3','4','5,5'])
  assert.throws(()=>map.pasteConcentrations(map.start(o.table),'1'),/Mark the standards/)
})
test('concentration and dilution columns fill the table so they can be checked',()=>{
  const o=open('Sample Name,Dilution factor,Ordinate [A],Concentration [mg/L]\nx,1,0.1,2.5\ny,4,0.2,OVER\n')
  Object.assign(o.m.columns,map.suggestColumns(o.table,suggest).columns)
  map.fillFrom(o.table,o.m,'dilution');map.fillFrom(o.table,o.m,'concentration')
  assert.deepEqual(o.m.rows.map(r=>[r.dilution,r.concentration]),[['1','2.5'],['4','OVER']])
})
test('long tables and spectra are refused with a reason',()=>{
  assert.throws(()=>open('nm,A\n'+Array.from({length:501},(_,i)=>`${200+i},0.1`).join('\n')),/501 rows.*spectrum/)
  assert.equal(map.suggestColumns(readText('nm,A\n400,0.1\n401,0.2\n').tables[0],suggest).spectrum,true)
})
test('template keeps settings and standards but no samples or readings',()=>{
  const o=confirmed(example.replace(/S(\d),/g,'Client-$1,'))
  o.m.wavelength='500'
  const text=JSON.stringify(map.toTemplate(o.result,o.table,o.m,{weighting:'1/x',maxAbsorbance:'2'}))
  assert.doesNotMatch(text,/Client|0\.412|0\.169/)
  const next=open(example.replace('Std 1,0.169','Std 1,0.171').replace(/S(\d),/g,'New-$1,'))
  const {mapping,missing,marked}=map.applyTemplate(map.readTemplate(text),next.table)
  assert.deepEqual([missing,marked,mapping.unit,mapping.wavelength],[[],6,'mg/L','500'])
  assert.deepEqual(mapping.rows.slice(0,6).map(r=>r.concentration),['','2','4','6','8','10'])
  assert.ok(mapping.rows.slice(6).every(r=>r.type===''))
})
test('template lists what a different file lacks and never guesses it',()=>{
  const o=confirmed(),t=map.toTemplate(o.result,o.table,o.m)
  const other=open('Sample Name,600 nm [A]\nStd 1,0.1\nStd 1,0.2\n')
  const {mapping,missing,marked}=map.applyTemplate(t,other.table)
  assert.equal(mapping.columns.absorbance,null)
  assert.equal(marked,1)
  assert.deepEqual(missing,['column "500 nm   [A]"','standard "Blank"','standard "Std 2"','standard "Std 3"','standard "Std 4"','standard "Std 5"'])
})
test('damaged or foreign templates are refused',()=>{
  const o=confirmed(),good=map.toTemplate(o.result,o.table,o.m)
  assert.deepEqual(map.readTemplate(JSON.stringify(good)),good)
  for(const change of [t=>{t.format='x'},t=>{t.columns=null},t=>{t.columns.name={name:5,index:0}},t=>{t.columns.name.index=-1},t=>{delete t.columns.dilution},t=>{t.unit=7},t=>{t.weighting='1/y'},t=>{t.standards[0].type='sample'},t=>{t.standards=[null]},t=>{t.repeats='yes'}]){
    const t=structuredClone(good);change(t)
    assert.throws(()=>map.readTemplate(JSON.stringify(t)),/not a template/)
  }
  assert.throws(()=>map.readTemplate('{'),/not a template/)
  assert.throws(()=>map.readTemplate(JSON.stringify({...good,version:2})),/newer version/)
})
