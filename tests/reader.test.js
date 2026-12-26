'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const {createHash}=require('node:crypto')
const {readFile,readText,suggest,sha256,toNumber}=require('../reader')
const fit=require('../engine')
const {standardsFrom}=fit
const bytes=text=>new TextEncoder().encode(text)
const utf16=(text,big=false,mark=true)=>{
  const b=Buffer.from((mark?'\uFEFF':'')+text,'utf16le')
  return new Uint8Array(big?b.swap16():b)
}
const pairs=[[0,0.012],[2,0.169],[4,0.336],[6,0.487],[8,0.651],[10,0.811]]
const values=r=>r.tables[0].rows.map(row=>row.values)
const make=(separator,decimal,quote='')=>['Conc','Abs'].join(separator)+'\r\n'+pairs.map(p=>p.map(v=>quote+String(v).replace('.',decimal)+quote).join(separator)).join('\r\n')

for(const [name,separator,decimal,quote] of [['comma',',','.'],['tab','\t','.'],['semicolon',';',','],['tab',  '\t',','],['vertical bar','|','.'],['comma',',',',','"'],['spaces','   ','.']])
  test(`reads ${name} separated text with ${decimal} decimals${quote?' in quotes':''}`,()=>{
    const r=readFile(bytes(make(separator,decimal,quote)))
    assert.deepEqual([r.separator,r.decimal,r.certain],[name,decimal,true])
    assert.deepEqual(values(r),pairs)
    assert.deepEqual(r.tables[0].columns.map(c=>c.name),['Conc','Abs'])
  })
test('reads UTF-16 with and without its mark, UTF-8 with a mark, and older Western text',()=>{
  const text='Näme\tAbs\nä1\t0.5\nä2\t0.6\n'
  for(const [data,encoding] of [[utf16(text),'UTF-16'],[utf16(text,true),'UTF-16'],[utf16(text.replace(/ä/g,'a'),false,false),'UTF-16'],[bytes('\uFEFF'+text),'UTF-8'],[new Uint8Array(Buffer.from(text,'latin1')),'Windows-1252']]){
    const r=readFile(data)
    assert.equal(r.encoding,encoding)
    assert.deepEqual(r.tables[0].rows.map(x=>x.values[1]),[0.5,0.6])
  }
})
test('file name, size and fingerprint are recorded, and the bytes are not changed',()=>{
  const data=bytes(make(',','.')),copy=data.slice()
  assert.deepEqual(readFile(data,{name:'run.csv'}).file,{name:'run.csv',bytes:data.length,sha256:createHash('sha256').update(data).digest('hex')})
  assert.deepEqual(data,copy)
  for(const n of [0,1,55,56,63,64,65,1000]){
    const b=new Uint8Array(n).map((_,i)=>i*37)
    assert.equal(sha256(b),createHash('sha256').update(b).digest('hex'),n+' bytes')
  }
})
test('settings above the readings are kept as information',()=>{
  const r=readText('Mode,ABS\nLower,325\nUpper,480\n,,\nwavelength(nm) , ABS , %T\n325.0,2.385,0.41\n326.0,2.450,0.35\n327.0,2.510,0.31\n')
  assert.equal(r.tables.length,1)
  assert.deepEqual([r.tables[0].headerLine,r.tables[0].firstLine,r.tables[0].lastLine],[5,6,8])
  assert.deepEqual(r.information.map(i=>i.cells.join('=')),['Mode=ABS','Lower=325','Upper=480'])
})
test('wavelengths used as column names stay in the header',()=>{
  const t=readText('Sample Id\tng/µL\t220,0\t220,5\nA\t1,5\t0,11\t0,12\nB\t2,5\t0,21\t0,22\n').tables[0]
  assert.deepEqual(t.columns.map(c=>c.name),['Sample Id','ng/µL','220,0','220,5'])
  assert.deepEqual(t.rows.map(r=>r.values.slice(1)),[[1.5,0.11,0.12],[2.5,0.21,0.22]])
})
test('a reading marked OVER is reported, never dropped',()=>{
  const r=readText('Sample,Abs\nS1,0.4\nS2,OVER\nS3,0.6\n')
  assert.equal(r.tables[0].rows.length,3)
  assert.deepEqual(r.tables[0].columns[1].problems,[{line:3,text:'OVER'}])
  assert.match(r.warnings.join(),/line 3: "OVER"/)
  assert.equal(readText('Conc\tAbs\n1\t0.1\nOVER\tOVER\n3\t0.3\n').tables[0].rows.length,3)
})
test('two groups of readings stay separate and are announced',()=>{
  const r=readText('Std,Abs\nA,0.1\nB,0.2\nC,0.3\n\nSample,Abs\nX,0.4\nY,0.5\n')
  assert.equal(r.tables.length,2)
  assert.match(r.warnings.join(),/2 tables/)
})
test('an unclear decimal mark is reported and can be chosen',()=>{
  const text='a;b\n1,234;2,345\n3,456;4,567\n'
  assert.equal(readText(text).certain,false)
  assert.match(readText(text).warnings.join(),/not clear/)
  assert.equal(readText('a;b\n0,234;2,345\n').certain,true)
  assert.equal(readText('a;b\n1,5;2.5\n2,5;3\n').certain,false)
  assert.equal(readText('a;b\n1,5;2,5\n',{decimal:','}).tables[0].rows[0].values[0],1.5)
})
test('numbers with thousands marks or units are not guessed',()=>{
  for(const s of ['1,234.5','1.234,5','1 234','0.5 AU','','1e999','0x10'])assert.equal(toNumber(s,'.'),null,s)
  assert.deepEqual(['\u22120.5','.5','5.','1E-3'].map(s=>toNumber(s,'.')),[-0.5,0.5,5,0.001])
})
test('quotes, line endings and stray marks inside cells',()=>{
  assert.deepEqual(readText('"Name, full",Abs\r"a ""b""",0.1\r5" tube,0.2\r').tables[0].rows.map(r=>r.cells[0]),['a "b"','5" tube'])
  assert.deepEqual(readText('"Long\nname",Abs\nS1,0.1\n').tables[0].rows[0].line,3)
})
test('files that are not text give the next step',()=>{
  const reason=(...b)=>{try{readFile(new Uint8Array(b))}catch(e){return e.message}}
  assert.match(reason(0x50,0x4B,3,4,20),/Save the sheet as CSV/)
  assert.match(reason(0xD0,0xCF,0x11,0xE0),/CSV/)
  assert.match(reason(0x25,0x50,0x44,0x46),/PDF/)
  assert.match(reason(1,2,0,0,0,5,0,9),/binary/)
  assert.match(reason(),/empty/)
  assert.throws(()=>readFile(bytes('hello\nworld')),/No table/)
  assert.throws(()=>readFile(new Uint8Array(10000001)),/10 MB/)
})
test('column names only give suggestions',()=>{
  assert.deepEqual(suggest('500 nm   [A]'),{role:'absorbance',unit:null,wavelength:500})
  assert.deepEqual(suggest('Concentration [mg/L]'),{role:'concentration',unit:'mg/L',wavelength:null})
  assert.deepEqual(['Sample Name','Dilution factor','wavelength(nm)','%T','A260/A280'].map(n=>suggest(n).role),['name','dilution','wavelength',null,null])
})
test('random tables survive every separator, decimal mark and encoding',()=>{
  let seed=7
  const random=()=>(seed=seed*48271%2147483647)/2147483647
  for(let i=0;i<400;i++){
    const decimal=random()<0.5?'.':',',separator=['\t',';','|'][Math.floor(random()*3)],columns=2+Math.floor(random()*6)
    const rows=Array.from({length:1+Math.floor(random()*20)},()=>Array.from({length:columns},()=>Number(((random()-0.2)*10**(random()*4-1)).toFixed(4))||0))
    rows[0][0]=0.5
    const text='Run;1\n\n'.replace(';',separator)+rows[0].map((_,k)=>'Name '+'abcdefgh'[k]).join(separator)+'\n'+rows.map(r=>r.map(v=>String(v).replace('.',decimal)).join(separator)).join('\n')
    const r=readFile(random()<0.5?bytes(text):utf16(text,random()<0.5))
    assert.deepEqual(values(r),rows,text)
  }
})
test('a large file is read quickly',()=>{
  const text='nm,A\n'+Array.from({length:40000},(_,i)=>`${200+i/100},${(i%997)/1000}`).join('\n'),start=Date.now()
  assert.equal(readText(text).tables[0].rows.length,40000)
  assert.ok(Date.now()-start<5000)
})

const load=text=>standardsFrom(readText(text),suggest)
test('calibration page accepts ordinary two-column tables and says how it read them',()=>{
  const own=fit(load(make(',','.')).text,'0.412','2')
  for(const text of [make(';',','),make('\t','.'),make(',','.','"')])assert.deepEqual(fit(load(text).text,'0.412','2'),own)
  assert.match(load(make(';',',')).note,/semicolon with a decimal comma.*first column is used as concentration/)
  assert.equal(load('Conc\tAbs\n1\t0.10\n2\t0.20\n3\t0.30').text.split('\n')[1],'1,0.10')
})
test('calibration page stops with a reason instead of guessing',()=>{
  const body='\n1,0.1\n2,0.2\n3,0.3'
  for(const [text,reason] of [
    ['Abs,Conc\n0.1,1\n0.2,2\n0.3,3',/opposite order/],['Conc (µg/L),Abs'+body,/µg\/L.*Convert/],['nm,A\n400,0.1\n401,0.2\n402,0.3',/spectrum/],
    ['Sample,500 nm [A]\nx,0.1\ny,0.2\nz,0.3',/Copy the two columns/],['Conc,Abs\n1,0.1\n2,OVER\n3,0.3',/Line 3 has "OVER"/],
    ['Conc,Abs\n1,0.1\n2,\n3,0.3',/Line 3 has an empty value/],['Conc,Abs'+body+'\n\nConc,Abs'+body,/2 separate tables/]
  ])assert.throws(()=>load(text),reason,text)
})
