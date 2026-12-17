'use strict'
const tags=['None','Calibration','Electronic structure','Charge balance','Equilibrium','Evidence','Units','Sign convention','Statistics','Other']
const dimensions=['Correctness','Reasoning','Clarity']
function pairs(cases,source,random=Math.random){
  const imported=source!=null
  const lines=imported?source.trim().split(/\r?\n/).map(line=>JSON.parse(line)):cases.map(c=>({id:c[0]}))
  if(!lines.length||lines.length>cases.length)throw Error('Invalid batch size')
  const seen=new Set()
  return lines.map(row=>{
    const c=cases.find(c=>c[0]===row.id)
    if(!c||seen.has(row.id))throw Error('Unknown or repeated case ID')
    seen.add(row.id)
    const answers=imported?row.answers:c.slice(3,5)
    const labels=imported?row.models:['constructed-0','constructed-1']
    for(const list of [answers,labels]){
      if(!Array.isArray(list)||list.length!==2||list.some(v=>typeof v!=='string'||!v.trim()||v.length>16000))
        throw Error('Expected two nonempty strings for answers and models')
    }
    if(imported&&(row.prompt!==c[2]||labels[0]===labels[1]))throw Error('Check prompt and distinct model labels')
    const order=random()<0.5?[0,1]:[1,0]
    const key=imported?null:typeof c[5]==='number'?'AB'[order.indexOf(c[5])]:c[5]
    return {id:c[0],topic:c[1],prompt:c[2],source:imported?'imported-unverified':'constructed',
      collected:imported && typeof row.collected==="string"?row.collected:null,answers:order.map(i=>answers[i]),models:order.map(i=>labels[i]),key,reference:c[6],diagnostic:imported?null:c[7]}
  })
}
function review(pair,preference,scores,errors,feedback){
  if(!['A','B','tie','neither'].includes(preference))throw Error('Select a preference.')
  if(!Array.isArray(scores)||scores.length!==6||scores.some(v=>![0,1,2].includes(v)))throw Error('Rate all six criteria.')
  if(!Array.isArray(errors)||errors.length!==2||errors.some(v=>!tags.includes(v)))throw Error('Classify both answers.')
  if(typeof feedback!=='string'||feedback.trim().length<12)throw Error('Explain your decision in at least 12 characters.')
  const ratings=[0,1].map(i=>({error:errors[i],...Object.fromEntries(dimensions.map((d,j)=>[d,scores[3*i+j]]))}))
  return {...pair,version:'0.5',preference,ratings,feedback:feedback.trim(),agreement:pair.key===null?null:pair.key===preference}
}
function summary(records){
  const keyed=records.filter(r=>r.agreement!==null)
  const counts=new Map()
  for(const r of records)r.models.forEach((model,i)=>{
    const s=counts.get(model)||{model,n:0,wins:0,ties:0,neither:0,correct:0}
    s.n++
    if(r.preference==='AB'[i])s.wins++
    if(r.preference==='tie')s.ties++
    if(r.preference==='neither')s.neither++
    s.correct+=r.ratings[i].Correctness
    counts.set(model,s)
  })
  return {matched:keyed.filter(r=>r.agreement).length,keyed:keyed.length,models:[...counts.values()]}
}
if(typeof module!=='undefined')module.exports={pairs,review,summary,tags,dimensions}
