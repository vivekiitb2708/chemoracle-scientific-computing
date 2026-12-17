'use strict'
const demoSheet=`# Synthetic laboratory worksheet
balance | Fe + O2 -> Fe2O3
mass | CuSO4·5H2O | 249.68 g/mol
molarity | NaCl | 5.844 g | 500.0 mL | 0.1000 M
dilution | 100. mM | 5.0 mL | 25.00 mL | 20.00 mM
ratio | 2 H2 + O2 -> 2 H2O | O2 | 1.00 mol | H2O | 1.00 mol
compare | concentration | 0.200 M | 200 mM`
const byId=id=>document.getElementById(id)
const sheet=byId('worksheet')
let record, revision=0, source='SYNTHETIC EXAMPLE'
function invalidate(message){
  revision++
  record=null
  byId('metrics').replaceChildren()
  byId('findings').replaceChildren()
  byId('save').disabled=byId('print').disabled=true
  byId('source').textContent=''
  byId('notice').textContent=message
}
function append(parent,tag,text,cls=''){
  const node=document.createElement(tag)
  node.className=cls
  node.textContent=text
  parent.append(node)
  return node
}
function runAudit(){
  invalidate('')
  try{
    const result=audit(sheet.value)
    for(const [label,n] of Object.entries(result.counts)){
      const box=append(byId('metrics'),'div',label)
      append(box,'b',String(n),label)
    }
    for(const check of result.checks){
      const card=append(byId('findings'),'article','',check.status)
      append(card,'small','LINE '+check.line+' · '+check.status.toUpperCase())
      append(card,'code',check.input)
      append(card,'p',check.message)
      if(check.method)append(card,'span',check.method)
    }
    record={...result,source,scope:'Structured rule checks only. Comments omitted. No experimental validation.'}
    byId('source').textContent=source+' · v0.6'
    byId('save').disabled=byId('print').disabled=false
  }catch(error){invalidate(error.message)}
}
function edited(){
  source='EDITED INPUT'
  byId('file').value=''
  invalidate('Run the audit to refresh the report.')
}
for(const line of demoSheet.split('\n').filter(s=>s.includes('|'))){
  const button=append(byId('templates'),'button','+ '+line.split('|')[0].trim())
  button.onclick=()=>{
    sheet.value+=(sheet.value?'\n':'')+line
    edited()
    sheet.focus()
    sheet.setSelectionRange(sheet.value.length,sheet.value.length)
  }
}
sheet.oninput=edited
byId('run').onclick=runAudit
byId('reset').onclick=()=>{
  if(sheet.value && sheet.value!==demoSheet && !confirm('Replace the current worksheet with synthetic examples?'))return
  source='SYNTHETIC EXAMPLE'
  byId('file').value=''
  sheet.value=demoSheet
  runAudit()
}
byId('clear').onclick=()=>{
  if(sheet.value && sheet.value!==demoSheet && !confirm('Clear all current claims?'))return
  sheet.value=''
  edited()
  sheet.focus()
}
byId('file').onchange=async e=>{
  const file=e.target.files[0]
  if(!file)return
  e.target.value=''
  if(file.size>50000){byId('notice').textContent='Choose a text file up to 50 KB. Existing worksheet retained.';return}
  if(sheet.value && sheet.value!==demoSheet && !confirm('Replace your worksheet with the selected file?'))return
  invalidate('Reading file…')
  const token=revision
  try{
    const text=await file.text()
    if(token!==revision)return
    sheet.value=text
    source='IMPORTED INPUT'
    runAudit()
  }catch{if(token===revision)invalidate('Could not read this file.')}
}
byId('print').onclick=()=>{if(record)window.print()}
byId('save').onclick=()=>{
  if(!record)return
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([JSON.stringify(record,null,2)],{type:'application/json'}))
  link.download='chem-audit.json'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
byId('theme').onclick=e=>{e.target.textContent=document.documentElement.classList.toggle('light')?'Dark mode':'Light mode'}
byId('reset').onclick()
