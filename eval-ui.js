'use strict'
const get=id=>document.getElementById(id)
const controls=[], drafts=new Map()
let batch, index, records
function field(container,title,items){
  const label=document.createElement('label')
  label.textContent=title
  const select=document.createElement('select')
  select.required=true
  select.add(new Option('Select',''))
  items.forEach(item=>select.add(new Option(item,item)))
  label.append(select)
  container.append(label)
  controls.push(select)
}
for(const side of ['A','B']){
  const card=document.createElement('article')
  card.innerHTML='<small>RESPONSE '+side+'</small><p class="answer" id="'+side+'"></p><div class="criteria"></div>'
  dimensions.forEach(d=>field(card.querySelector('div'),d,[0,1,2]))
  field(card,'Primary error',tags)
  get('cards').append(card)
}
controls.push(get('choice'),get('feedback'))
function report(){
  const done=[...records.values()]
  const s=summary(done)
  get('counter').textContent=done.length+' / '+batch.length+' reviewed'
  get('progress').max=batch.length
  get('progress').value=done.length
  get('export').disabled=!done.length
  let msg=s.keyed?'Draft preference agreement: '+s.matched+' / '+s.keyed+'. This measures alignment with a constructed key.':
    'Score both responses to begin. Model names are hidden during review.'
  if(batch[0].key===null){
    msg=done.length===batch.length?s.models.map(m=>m.model+' · '+m.n+' pairs · '+m.wins+' preferred · '+m.ties+' ties · '+m.neither+' neither · mean correctness '+(m.correct/m.n).toFixed(2)+'/2').join('\n'):'Imported responses · Finish the batch for reviewer scores by model. No answer key is applied.'
  }
  get('board').textContent=msg
}
function show(i){
  index=i
  const pair=batch[i], saved=records.get(i)
  get('notice').textContent=''
  get('picker').replaceChildren()
  batch.forEach((p,j)=>get('picker').add(new Option((records.has(j)?'✓ ':'')+p.id+' · '+p.topic,j)))
  get('picker').value=String(i)
  get('source').textContent=pair.key===null?'IMPORTED · UNVERIFIED':'CONSTRUCTED EXAMPLES'
  get('topic').textContent=pair.id+' / '+pair.topic.toUpperCase()
  get('question').textContent=pair.prompt
  get('A').textContent=pair.answers[0]
  get('B').textContent=pair.answers[1]
  controls.forEach((field,j)=>{
    field.disabled=!!saved
    field.value=drafts.get(i)?.[j]??''
  })
  get('submit').hidden=!!saved
  get('result').hidden=!saved
  get('reference').textContent=saved?pair.reference:''
  get('verdict').textContent=!saved?'':pair.key===null?'REVIEW SAVED · NO PREFERENCE KEY':'DRAFT KEY · '+pair.key.toUpperCase()+' / '+pair.diagnostic.toUpperCase()
  get('next').hidden=records.size===batch.length
  report()
}
function start(items){
  if(batch && drafts.size && !confirm('Replace this session? Unsaved drafts and reviews will be lost.'))return
  batch=items
  records=new Map()
  drafts.clear()
  show(0)
}
get('form').oninput=()=>drafts.set(index,controls.map(c=>c.value))
get('form').onsubmit=e=>{
  e.preventDefault()
  if(records.has(index))return
  const fields=controls.map(c=>c.value)
  try{
    if(fields.some(x=>x===''))throw Error('Fill in each field.')
    const entry=review(batch[index],fields[8],[0,1,2,4,5,6].map(j=>Number(fields[j])),[fields[3],fields[7]],fields[9])
    drafts.set(index,fields)
    records.set(index,entry)
    show(index)
    get('result').focus()
  }catch(error){get('notice').textContent=error.message;get('feedback').focus()}
}
get('picker').onchange=e=>show(Number(e.target.value))
get('next').onclick=()=>{
  show(batch.findIndex((_,j)=>!records.has(j)))
  get('question').focus()
}
get('demo').onclick=()=>start(pairs(challengeSet))
get('file').onchange=async e=>{
  const file=e.target.files[0]
  if(!file)return
  e.target.value=''
  try{
    if(file.size>1000000)throw Error('File too large.')
    start(pairs(challengeSet,await file.text()))
  }catch{get('notice').textContent='Import failed. Check the prompt, IDs, two model labels, two answers and 1 MB limit. Current reviews retained.'}
}
function save(name,rows){
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([rows.map(r=>JSON.stringify(r)).join('\n')+'\n'],{type:'application/x-ndjson'}))
  link.download=name+'.jsonl'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
get('export').onclick=()=>save('chem-eval-reviews',[...records.values()])
get('prompts').onclick=()=>save('chem-eval-prompts',challengeSet.map(([id,topic,prompt])=>({id,topic,prompt})))
get('theme').onclick=e=>{e.target.textContent=document.documentElement.classList.toggle('light')?'Dark mode':'Light mode'}
start(pairs(challengeSet))
