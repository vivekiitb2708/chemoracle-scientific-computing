'use strict'
/* Reads the Thermo test files published with allotropy and compares the numbers with
   allotropy's own published results for the same files. The files are not stored here.
     git clone https://github.com/Benchling-Open-Source/allotropy
     node scripts/check_instrument_files.js allotropy */
const fs=require('node:fs')
const path=require('node:path')
const {readFile}=require('../reader')
const folders=['genesys30','genesys_on_board','visionlite','nanodrop_8000','nanodrop_eight','nanodrop_one']
const walk=dir=>fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(dir,e.name)):path.join(dir,e.name)).sort()
const same=(a,b)=>a!==null&&Math.abs(a-b)<=1e-9*Math.max(1,Math.abs(b))

// Collect each published measurement: its sample name with its absorbance and concentration, or a whole spectrum.
function published(node,found=[]){
  if(Array.isArray(node))node.forEach(n=>published(n,found))
  else if(node&&typeof node==='object'){
    if(node['measurement identifier']){
      const cube=node['absorption spectrum data cube']
      const numbers=[]
      const take=(n,key)=>{
        if(!n||typeof n!=='object')return
        if(['absorbance','mass concentration'].includes(key)&&typeof n.value==='number')numbers.push(n.value)
        for(const [k,v] of Object.entries(n))if(!/data cube/.test(k))take(v,Array.isArray(n)?key:k)
      }
      take(node,'')
      found.push({sample:String(node['sample document']?.['sample identifier']??''),numbers,spectrum:cube?.data?.measures?.[0]||null,at:cube?.data?.dimensions?.[0]||null})
    }else Object.values(node).forEach(n=>published(n,found))
  }
  return found
}
function compare(file,expected){
  const {tables}=readFile(fs.readFileSync(file)),rows=tables.flatMap(t=>t.rows)
  let checked=0
  for(const m of published(expected)){
    if(m.spectrum){
      const fits=want=>tables.some(t=>
        t.columns.some(c=>{const v=t.rows.map(r=>r.values[c.index]);return v.length===want.length&&want.every((x,i)=>same(v[i],x))})|| // down a column
        t.rows.some(r=>r.values.some((_,k)=>want.every((x,i)=>same(r.values[k+i]??null,x))))) // along a row
      if(!fits(m.spectrum))throw Error('Spectrum differs for sample '+m.sample)
      checked+=m.spectrum.length
    }
    if(m.numbers.length){
      const named=!['','N/A'].includes(m.sample)
      const hit=rows.some(r=>(!named||r.cells.includes(m.sample))&&m.numbers.every(n=>r.values.some(v=>same(v,n))))
      if(!hit)throw Error(`Sample ${m.sample}: ${m.numbers.join(', ')} not found on one line`)
      checked+=m.numbers.length
    }
  }
  return {checked,table:tables[0]}
}
function main(root){
  if(!root)throw Error('Give the path of an allotropy copy.')
  let read=0,compared=0,numbers=0,failed=0
  for(const folder of folders)for(const file of walk(path.join(root,'tests/parsers/thermo_fisher_'+folder,'testdata')).filter(f=>/\.(csv|txt|tsv)$/i.test(f))){
    const name=path.basename(file),json=file.replace(/\.\w+$/,'.json')
    try{
      if(fs.existsSync(json)){
        const {checked,table}=compare(file,JSON.parse(fs.readFileSync(json,'utf8').replace(/: NaN\b/g,': null')))
        if(!checked)throw Error('Nothing to compare')
        compared++;numbers+=checked
        console.log(`${name}: ${table.rows.length} rows, ${checked} published numbers match`)
      }else console.log(`${name}: ${readFile(fs.readFileSync(file)).tables[0].rows.length} rows, no published result to compare`)
      read++
    }catch(error){failed++;console.error(`${name}: FAILED. ${error.message}`)}
  }
  console.log(`${read} files read. ${compared} compared, ${numbers} numbers match.`)
  if(failed||read<21)process.exitCode=1
}
module.exports={compare}
if(require.main===module)main(process.argv[2])
