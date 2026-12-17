'use strict'
const runWorksheet=typeof module==='undefined'?audit:require('../audit-engine').audit

// These are review prompts. A missing phrase is not proof of a missing experiment.
function reviewText(text, spectrum=null){
  if(typeof text!=='string'||text.length>50000||!text.trim())throw Error('Enter up to 50,000 characters of manuscript text.')
  const lines=text.split(/\r?\n/), findings=[]
  const flag=(line,level,rule,advice)=>{
    if(findings.length>=250)throw Error('More than 250 findings. Review a shorter excerpt.')
    findings.push({line,level,rule,quote:line?lines[line-1].slice(0,240):'',advice})
  }
  const heading=/^\s*#{0,4}\s*(abstract|introduction|methods|materials and methods|experimental|results(?: and discussion)?|discussion|conclusions?|references)\s*:?\s*$/i
  const heads=lines.map(s=>s.match(heading)?.[1].toLowerCase()||'')
  const section=(re)=>{
    const start=heads.findIndex(s=>re.test(s))
    if(start===-1)return null
    let end=start+1
    while(end<lines.length&&!heads[end])end++
    return {line:start+1,body:lines.slice(start+1,end).join('\n').trim()}
  }
  const methods=section(/methods|experimental/)
  const results=section(/^results/)
  if(!methods?.body)flag(0,'Check','Methods','No populated Methods or Experimental section recognized. Provide sample preparation, acquisition and processing details.')
  else{
    for(const [rule,re,advice] of [
      ['Instrument',/\b(instrument|spectrometer|spectrophotometer|model)\b/i,'Identify instrument and model.'],
      ['Reference',/\b(blank|reference|background|control|calibration)\b/i,'Explain the reference, blank or control used.'],
      ['Replication',/\b(replicates?|duplicates?|triplicates?)\b|\bn\s*=\s*\d/i,'Report the number and independence of replicates.']
    ])if(!re.test(methods.body))flag(methods.line,'Check',rule,advice)
  }
  if(!results?.body)flag(0,'Check','Results','No populated Results heading recognized. Include numerical evidence and units.')
  else if(!/±|uncertaint|confidence interval|standard deviation|\b(SD|RSD|SE)\b/i.test(results.body))
    flag(results.line,'Check','Uncertainty','No uncertainty marker found. State relevant precision and how it was calculated.')
  const refs=section(/^references/)
  const ids=new Set([...((refs?.body)||'').matchAll(/^\s*\[(\d+)\]/gm)].map(m=>m[1]))
  const cited=new Set()
  let peaks=0, worksheets=0
  const matches=[]
  lines.forEach((line,i)=>{
    const n=i+1
    if(refs && n>=refs.line)return
    for(const [,id] of line.matchAll(/\[(\d+)\]/g)){
      if(!ids.has(id)&&!cited.has(id))flag(n,'Check','Citation','No matching numbered reference for ['+id+']. Verify the entry and source.')
      cited.add(id)
    }
    if(/\b(proves?|guarantees?|definitively|conclusively|zero error|always accurate)\b/i.test(line))
      flag(n,'Check','Claim strength','Check whether the evidence supports this wording. Consider alternative explanations.')
    if(/^\s*AUDIT\s*:/i.test(line)){
      worksheets++
      const claim=line.replace(/^\s*AUDIT\s*:\s*/i,'')
      let item
      try{item=runWorksheet(claim).checks[0]}catch{}
      if(!item||item.status!=='Match')flag(n,item?.status||'Unchecked','Calculation',item?.message||'Use AUDIT: followed by one ChemAudit rule.')
      else matches.push({line:n,rule:'Calculation',detail:item.message})
    }
    if(!/^\s*PEAK\s*:/i.test(line))return
    peaks++
    const m=line.trim().match(/^PEAK\s*:\s*([AB])\s+(-?\d+(?:\.\d+)?)\s+(nm|cm-1|cm⁻¹)$/)
    const trace=spectrum?.traces.find(t=>t.id===m?.[1])
    if(!m||!trace||!Number.isFinite(Number(m[2]))){
      flag(n,'Unchecked','Peak','Load the named trace and use PEAK: A 450 nm or PEAK: B 1550 cm-1.')
      return
    }
    const nm=spectrum.settings.mode==='uv'
    if(nm!==(m[3]==='nm')){flag(n,'Mismatch','Peak unit','Expected '+(nm?'nm':'cm⁻¹')+' for this technique.');return}
    const x=spectrum.x,target=Number(m[2])
    if(target<x[0]||target>x[x.length-1]){flag(n,'Unchecked','Peak','Position lies outside the recorded range.');return}
    const closest=trace.peaks.reduce((best,p)=>!best||Math.abs(p.x-target)<Math.abs(best.x-target)?p:best,null)
    if(!closest){flag(n,'Unchecked','Peak','No candidate maxima at these settings. Inspect the original trace.');return}
    const k=closest.index
    const tolerance=Math.min(x[k]-x[k-1],x[k+1]-x[k])/2
    const detail='Nearest candidate '+closest.x+' '+m[3]+' · grid tolerance ±'+Number(tolerance.toPrecision(5))
    if(Math.abs(closest.x-target)>tolerance)flag(n,'Mismatch','Peak',detail+'. Check preprocessing and peak assignment.')
    else matches.push({line:n,rule:'Peak',detail})
  })
  return {findings,matches,peaks,worksheets,lines:lines.length}
}
if(typeof module!=='undefined')module.exports={reviewText}
