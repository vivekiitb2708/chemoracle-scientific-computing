const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const vm=require('node:vm')
const {atoms,molarMass,equation}=require('../audit-chem')
const {audit}=require('../audit-engine')
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8')
const check=line=>audit(line).checks[0]
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' vs '+b)
for(const [f,m] of Object.entries({H2O:18.015,NaCl:58.44,'CuSO4·5H2O':249.677,
  'Ca3(PO4)2':310.174,'K4[Fe(CN)6]':368.345,'Al2(SO4)3':342.132}))
  test('molar mass '+f,()=>near(molarMass(f),m))
test('nested formula',()=>assert.deepEqual(atoms('K4[ON(SO3)2]2'),{K:4,O:14,N:2,S:4}))
for(const f of ['Xx','H0','Fe3+','NaCl(aq)','Ca(OH','Mg()2','CuSO4.5H2O','Na·','H01','[OH)','2H2','C10000','(H9999)9999'])
  test('unsupported '+f,()=>assert.throws(()=>atoms(f)))
for(const [raw,expected] of [
  ['Fe + O2 -> Fe2O3','4 Fe + 3 O2 → 2 Fe2O3'],
  ['C2H6 + O2 -> CO2 + H2O','2 C2H6 + 7 O2 → 4 CO2 + 6 H2O'],
  ['Ca(OH)2 + H3PO4 -> Ca3(PO4)2 + H2O','3 Ca(OH)2 + 2 H3PO4 → Ca3(PO4)2 + 6 H2O'],
  ['CuSO4·5H2O -> CuSO4 + H2O','CuSO4·5H2O → CuSO4 + 5 H2O'],
  ['KClO3 -> KCl + O2','2 KClO3 → 2 KCl + 3 O2']
])test(raw,()=>{
  assert.equal(equation(raw).suggested,expected)
  assert.equal(equation(expected).balanced,true)
})
test('nonunique and impossible balances',()=>{
  for(const raw of ['C + O2 -> CO + CO2','H2 -> H2O','H2 + O2 -> H2'])
    assert.equal(equation(raw).suggested,null)
})
test('atom delta direction',()=>assert.deepEqual(equation('Fe+O2->Fe2O3').differences,{Fe:-1,O:-1}))
test('example totals and source line',()=>{
 const r=audit(read('examples/audit.txt'))
 assert.deepEqual(r.counts,{Match:2,Mismatch:3,Review:1,Unchecked:0})
 assert.equal(r.checks[0].line,2)
 near(r.checks[2].expected,0.2)
})
test('converted values',()=>{
 near(check('molarity | NaCl | 5844 mg | 0.500 L | 200 mM').expected,200)
 near(check('dilution | 2.0 M | 50 µL | 1.0 mL | 100 mM').expected,100)
 near(check('ratio | 2 H2 + O2 -> 2 H2O | O2 | 100 mmol | H2O | 0.20 mol').expected,0.2)
})
test('precision and threshold',()=>{
 assert.equal(check('dilution | 1.0 M | 1.00 mL | 2.00 mL | 0.500 M').status,'Review')
 assert.equal(check('compare | mass | 1 g | 1001 mg').status,'Match')
 assert.equal(check('compare | mass | 1 g | 1002 mg').status,'Mismatch')
})
for(const input of ['free text','mass | NaCl | 58.44 mg','compare | mass | 1 g | 1 M',
  'ratio | H2+O2->H2O | H2 | 1 mol | H2O | 1 mol','molarity | NaCl | 5 g | 0 mL | 2 M',
  'balance | Fe2+ + Cl- -> FeCl2','dilution | 2 M | 20 mL | 10 mL | 4 M',
  'compare | volume | Infinity mL | 5 mL','balance | 0H2 -> H2'])
  test('manual review '+input,()=>assert.equal(check(input).status,'Unchecked'))
test('input bounds',()=>{
 assert.throws(()=>audit('# comment'))
 assert.throws(()=>audit('a\n'.repeat(101)))
 assert.throws(()=>audit('a'.repeat(50001)))
})
test('render, invalidate, safely display untrusted input, export',async()=>{
 const elements={}
 let blob
 const node=()=>({value:'',children:[],append(n){this.children.push(n)},replaceChildren(){this.children=[]},click(){}})
 for(const [,id] of read('audit.html').matchAll(/id="(\w+)"/g))elements[id]=node()
 const ctx=vm.createContext({document:{createElement:node,getElementById:id=>elements[id]},
  URL:{createObjectURL:b=>{blob=b}},Blob,setTimeout(){},confirm:()=>true})
 for(const f of ['audit-chem.js','audit-engine.js','audit-ui.js'])vm.runInContext(read(f),ctx)
 assert.equal(elements.worksheet.value,read('examples/audit.txt').trim())
 assert.equal(elements.findings.children.length,6)
 elements.worksheet.value='<img src=x>'
 elements.worksheet.oninput()
 assert.ok(elements.save.disabled)
 assert.equal(elements.findings.children.length,0)
 elements.run.onclick()
 assert.equal(elements.findings.children[0].children[1].textContent,'<img src=x>')
 elements.save.onclick()
 assert.equal(JSON.parse(await blob.text()).counts.Unchecked,1)
 await elements.file.onchange({target:{files:[new Blob(['mass | NaCl | 58.44 g/mol'])]}})
 assert.equal(elements.findings.children[0].className,'Match')
})
test('legitimate rounding beyond tolerance asks for review',()=>{
 const row=check('mass | NaCl | 58 g/mol')
 assert.equal(row.status,'Review')
 assert.match(row.message,/rounding/)
})
