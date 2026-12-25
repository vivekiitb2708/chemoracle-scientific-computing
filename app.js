const el=id=>document.getElementById(id)
const demo=`mg_L,absorbance
0,0.012
2,0.169
4,0.336
6,0.487
8,0.651
10,0.811`
const fmt=v=>Number(v.toPrecision(5))
function chart(r,res){
 const {lo,hi,rows,residuals,m,b}=r
 const ys=res?residuals:rows.map(p=>p[1]).concat([m*lo+b,m*hi+b])
 const range=Math.max(1e-10,...ys.map(Math.abs))
 const low=res?-range:Math.min(0,...ys),high=res?range:Math.max(...ys)
 const H=res?90:190,X=x=>75+475*(x-lo)/(hi-lo),Y=y=>18+H*(high-y)/(high-low)
 let s='<svg viewBox="0 0 580 '+(H+55)+'" role="img" aria-label="'+(res?'Residuals':'Absorbance fit')+'"><g fill="#b9cfe1" font-size="13">'
 for(let j=0;j<=4;j++){
  const v=low+(high-low)*j/4,x=lo+(hi-lo)*j/4
  s+=`<line x1="75" x2="550" y1="${Y(v)}" y2="${Y(v)}" stroke="#354e61"/><text x="68" y="${Y(v)+4}" text-anchor="end">${+v.toPrecision(3)}</text><text x="${X(x)}" y="${H+40}" text-anchor="middle">${+x.toPrecision(3)}</text>`
 }
 s+=`<path stroke="#69ebcf" stroke-width="2" d="M75 ${Y(res?0:m*lo+b)} L550 ${Y(res?0:m*hi+b)}"/>`
 rows.forEach(([x,y],i)=>{const v=res?residuals[i]:y;s+=`<circle cx="${X(x)}" cy="${Y(v)}" r="5" fill="#ffc585"><title>${x} mg/L · ${fmt(v)}</title></circle>`})
 return s+'</g></svg>'
}
// Show the result to the same decimal place as its two-figure interval.
function withRange(value,half){
 if(!(half>0))return fmt(value)+' ± 0'
 const places=Math.min(12,Math.max(0,1-Math.floor(Math.log10(Number(half.toPrecision(2))))))
 return value.toFixed(places)+' ± '+Number(half.toPrecision(2)).toFixed(places)
}
function rangeText({interval:i,limits:l,original}){
 const two=v=>Number(v.toPrecision(2)),low=l.belowStandards?' These limits lie below the lowest standard, so they are estimates outside the tested range.':''
 return (i?`<p id=interval><strong>95% interval: ${withRange(original,i.halfWidth)} mg/L</strong><br>Assumes the standards follow a straight line. Covers the calibration line and one sample reading. Leaves out pipetting, dilution and sample preparation.${i.reliable?'':' The slope is too uncertain for this interval to be trusted. Add standards or readings.'}</p>`:'')+
  `<p id=limits>Detection limit ${two(l.detection)} mg/L · quantitation limit ${two(l.quantitation)} mg/L, in the diluted sample, from the ${l.basis==='intercept'?'uncertainty of the intercept':'scatter about the line'}.${low}</p>`
}
const levelNames={warning:'Warning',note:'Note',pass:'No issue',skipped:'Not tested'}
const escapeText=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))
function checkList({checks}){
 const order=Object.keys(levelNames)
 return '<small>CHECKS</small><ul id=checks>'+checks.slice().sort((a,b)=>order.indexOf(a.level)-order.indexOf(b.level))
  .map(c=>`<li class="${c.level}"><strong>${levelNames[c.level]}</strong><span>${escapeText(c.title)}. ${escapeText(c.message)}</span></li>`).join('')+'</ul>'
}
function verdictText({samples:[s]}){
 if(s.verdict==='no problem found')return '<p id=verdict>These checks found no problem. This does not show that the result is right. Look at the residual graph before reporting.</p>'
 return `<p id=verdict class=warn><b>${s.verdict==='withheld'?'Withheld':'Review before reporting'}</b>${s.reasons.map(escapeText).join('<br>')}</p>`
}
let openedFile=null
function showNote(text){el('readnote').textContent=text;el('readnote').hidden=!text}
// The page's own comma format is used as it is. Other pasted tables go through the reader.
function standardsText(){
 const text=el('data').value,own=/^\s*(?:mg_L,absorbance\s*\n)?(?:[^,;\t\n]*,[^,;\t\n]*(?:\n|$))+\s*$/
 if(openedFile||!text.trim()||(own.test(text)&&(text.trim().startsWith('mg_L,absorbance')||!/[a-z]{2}/i.test(text))))return text
 const read=standardsFrom(fileReader.readText(text),fileReader.suggest)
 showNote(read.note)
 return read.text
}
function update(){
 const panel=el('result')
 try{
 if(!openedFile)showNote('')
 const r=fit(standardsText(),el('reading').value,el('dilution').value,{weighting:el('weighting').value,maxAbsorbance:el('maximum').value,check:true})
 panel.innerHTML=`<div class=line><div><small>ORIGINAL · mg/L</small><b>${r.outside?'Withheld':fmt(r.original)}</b></div><div><small>DILUTED · mg/L</small><b>${fmt(r.c)}</b></div><div><small>R²</small><b>${fmt(r.r2)}</b></div></div>
 ${verdictText(r.review)}
 ${rangeText(r)}
 <small>ABSORBANCE vs CONCENTRATION (mg/L)</small>${chart(r,false)}
 <small>RESIDUALS (OBSERVED − FITTED) vs CONCENTRATION (mg/L)</small>${chart(r,true)}
 ${checkList(r.review)}
 <p>A = ${fmt(r.m)} × C ${r.b<0?'−':'+'} ${fmt(Math.abs(r.b))} · C₀ = (A − intercept) × ${r.d} / slope</p>
 <div class=line><button class=primary id=save>Export analysis ↓</button><button onclick="print()">Print / PDF</button></div>`
 el('save').onclick=()=>download('calibration.json',{source:el('origin').textContent,...(openedFile?{file:openedFile}:{}),method:r.weighting==='none'?'Unweighted OLS v0.1, mg/L':'Least squares with '+r.weighting+' weighting, mg/L',...r,original:r.outside?null:r.original})
 }catch(e){panel.textContent=e.message}
}
function download(name,obj){
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}))
 link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000)
}
el('reset').onclick=()=>{
 openedFile=null;el('file').value='';el('data').value=demo;el('reading').value='0.412';el('dilution').value='2';el('weighting').value='none';el('maximum').value='';el('origin').textContent='SYNTHETIC DEMO';update()
}
for(const id of ['data','reading','dilution','weighting','maximum'])el(id).oninput=()=>{
 if(id==='data')openedFile=null
 el('origin').textContent=openedFile?'FILE INPUT':'EDITED INPUT';update()
}
el('file').onchange=async e=>{
 const f=e.target.files[0];if(!f)return
 openedFile=null;showNote('');el('data').value='';el('origin').textContent='FILE INPUT'
 el('result').textContent='Reading the file…'
 try{
  if(f.size>10000000)throw Error('Choose a file under 10 MB.')
  const opened=fileReader.readFile(new Uint8Array(await f.arrayBuffer()),{name:f.name})
  if(e.target.files[0]!==f)return
  const read=standardsFrom(opened,fileReader.suggest)
  el('data').value=read.text;openedFile=opened.file;showNote(f.name+'. '+read.note);update()
 }catch(error){if(e.target.files[0]===f)el('result').textContent=error.message}
}
el('reset').click()
const cases=[
 ['Calibration','R² = 0.9998 proves the assay is accurate.','Unsupported','A constant bias can preserve a perfect fit. Check recovery against independent reference material and examine residuals.'],
 ['Coordination chemistry','Octahedral [Fe(CN)₆]⁴⁻ and [FeF₆]⁴⁻ must have the same spin because both contain Fe(II).','Incorrect','Both are d⁶. The strong cyanide field favours low spin with zero unpaired electrons. Fluoride favours high spin with four. Compare splitting with pairing energy.'],
 ['Dilution','A 5.00 mL aliquot diluted to 25.00 mL reads 2.00 mg/L. The original was 10.0 mg/L assuming no analyte loss.','Supported','Conservation of solute gives 2.00 × 25.00 / 5.00 = 10.0 mg/L.'],
 ['Precision','Three replicate readings agree within 0.1%, so matrix interference is negligible.','Unsupported','Replicates can share a systematic bias. Compare matrix-matched and solvent calibration or investigate spike recovery.']
]
el('cases').innerHTML=cases.map(([topic,claim],i)=>`<article><small>0${i+1} / ${topic}</small><blockquote>${claim}</blockquote><div class=line>${['Supported','Incorrect','Unsupported'].map(v=>'<button>'+v+'</button>').join('')}</div><p></p><label>Reviewer feedback<textarea rows=2></textarea></label></article>`).join('')+'<button id=export>Export reviews ↓</button>'
const reviews=cases.map(([topic,claim])=>({topic,claim,firstVerdict:null,feedback:''}))
document.querySelectorAll('#cases article').forEach((card,i)=>{
 card.querySelectorAll('button').forEach(btn=>btn.onclick=()=>{
 reviews[i].firstVerdict??=btn.textContent
 card.querySelector('p').textContent='First choice · '+reviews[i].firstVerdict+' | Reference · '+cases[i][2]+' — '+cases[i][3]
 })
 card.querySelector('textarea').oninput=e=>reviews[i].feedback=e.target.value
})
el('export').onclick=()=>download('reviews.json',{source:'Constructed examples',reviews})
const intro=document.querySelector('section').innerHTML
function switchTab(review){
 el('workspace').style.display=review?'none':''
 el('cases').hidden=!review
 el('lab').classList.toggle('on',!review);el('review').classList.toggle('on',review)
 document.querySelector('section').innerHTML=review?'<small>SCIENTIFIC REVIEW / 02</small><h1>Audit the <i>claim.</i></h1><p>Four constructed examples. Choose a verdict to reveal the rationale. Unsupported means the evidence is insufficient.</p>':intro
}
el('review').onclick=()=>switchTab(true);el('lab').onclick=()=>switchTab(false)
