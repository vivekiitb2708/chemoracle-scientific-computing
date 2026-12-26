'use strict'
/* Calculates a confirmed mapping once, for the page, the report, the CSV and the project file.
   The project file holds the original file and every choice, so opening it repeats the calculation. */
const calibrationReport=(()=>{
  const node=typeof module!=='undefined'
  const engine=node?require('./calibration'):calibration
  const checks=node?require('./checks'):calibrationChecks
  const reader=node?require('./reader'):fileReader
  const mapper=node?require('./mapping'):tableMapping
  const version='1.1.0'
  const detailFields={lab:120,title:120,analyst:120,instrument:160,measured:40,reported:40,comments:600}
  const detailNames={lab:'Laboratory',title:'Report title or number',analyst:'Analyst',instrument:'Instrument',measured:'Measured on',reported:'Report date',comments:'Comments'}
  const digits=v=>String(Number(v.toPrecision(5)))
  const two=v=>String(Number(v.toPrecision(2)))
  const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
  const basisText={residual:'the scatter about the line',intercept:'the uncertainty of the intercept',blank:'the blank readings'}

  function analyse(data,{weighting='none',maxAbsorbance=''}={}){
    const text=String(maxAbsorbance).trim(),limit=text?mapper.typed(text):null
    if(limit&&(limit.problem||limit.value<=0))throw Error('Enter a positive absorbance limit, or leave it empty.')
    const model=engine.calibrate({standards:data.standards,weighting,unit:data.unit})
    const samples=data.samples.map(s=>engine.estimate(model,s))
    const basis=model.weighting==='none'?'residual':data.blanks.length>=3?'blank':'intercept'
    const limits=engine.limits(model,{basis,blanks:data.blanks})
    const review=checks.review({model,samples,limits,options:{maxAbsorbance:limit?limit.value:null}})
    return {data,model,samples,limits,basis,review}
  }
  const verdictWords={'no problem found':'No problem found',review:'Review',withheld:'Withheld'}
  // One line for each sample, already rounded for people.
  function sampleRows({samples,review}){
    return samples.map((s,i)=>{
      const r=review.samples[i],held=r.verdict==='withheld'
      const [value,half]=held?['Withheld','']:engine.formatRange(s.concentration,s.interval.halfWidth).split(' ± ')
      return {id:s.id,absorbance:digits(s.absorbance)+(s.readings.length>1?` (mean of ${s.readings.length})`:''),dilution:digits(s.dilution),
        value,half,held,verdict:r.verdict,status:verdictWords[r.verdict],reasons:r.reasons.filter(t=>t!==review.main?.message)}
    })
  }
  function summary({samples,review}){
    if(!samples.length)return 'No samples are marked. Only the calibration line is shown.'
    const count=v=>review.samples.filter(s=>s.verdict===v).length
    const parts=[[count('no problem found'),'with no problem found'],[count('review'),'to review'],[count('withheld'),'withheld']]
    return `Of ${samples.length} sample${samples.length===1?'':'s'}: `+parts.filter(p=>p[0]).map(p=>p.join(' ')).join(', ')+'.'
  }

  // Charts as text, so the page and the saved report draw the same thing.
  const at=v=>String(Number(v.toFixed(2)))
  function frame(width,height,label,body){
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escape(label)}" font-family="Arial,sans-serif" font-size="13" fill="#1c2422">${body}</svg>`
  }
  function steps(low,high){
    const raw=(high-low)/4||1,power=10**Math.floor(Math.log10(raw)),step=[1,2,2.5,5,10].find(m=>m*power>=raw*0.999)*power
    const out=[]
    for(let i=Math.ceil(low/step-1e-9);i*step<=high+step*1e-9;i++)out.push(Number((i*step).toPrecision(12)))
    return out
  }
  function lineChart({model,samples},width=630,height=310){
    const p=model.points,fit=x=>model.intercept+model.slope*x
    const top=Math.max(...p.map(v=>v.y),fit(model.high)),low=Math.min(0,...p.map(v=>v.y))
    const X=x=>at(64+(width-90)*x/model.high),Y=y=>at(height-60-(height-90)*(y-low)/(top-low))
    let s=`<text x="64" y="16">Absorbance</text>`
    for(const y of steps(low,top))s+=`<path d="M64 ${Y(y)}H${width-26}" stroke="#dfe5e2"/><text x="56" y="${at(Number(Y(y))+4)}" text-anchor="end">${y}</text>`
    for(const x of steps(0,model.high))s+=`<text x="${X(x)}" y="${height-40}" text-anchor="middle">${x}</text>`
    s+=`<text x="${at((width+38)/2)}" y="${height-12}" text-anchor="middle">Concentration, ${escape(model.unit)} (● standard, × sample)</text>`
    s+=`<path d="M${X(model.low)} ${Y(fit(model.low))}L${X(model.high)} ${Y(fit(model.high))}" stroke="#1d5c4d" stroke-width="2"/>`
    for(const v of p)s+=`<circle cx="${X(v.x)}" cy="${Y(v.y)}" r="4.5" fill="${v.used?'#1d5c4d':'#fff'}" stroke="#1d5c4d"/>`
    for(const v of samples.filter(v=>v.status==='in range'))s+=`<path d="M${at(X(v.measured)-5)} ${at(Y(v.absorbance)-5)}l10 10m0 -10l-10 10" stroke="#b4481e" stroke-width="2"/>`
    return frame(width,height,'Absorbance against concentration, with the fitted line, standards and samples',s)
  }
  function residualChart({model},width=630,height=310){
    const p=model.points.filter(v=>v.used),span=Math.max(...p.map(v=>Math.abs(v.residual)),1e-12)*1.1
    const X=x=>at(74+(width-100)*x/model.high),Y=y=>at((height-60)/2+10-(height-100)/2*y/span)
    let s='<text x="8" y="16">Absorbance minus the line</text>'
    for(const y of steps(-span,span))s+=`<path d="M74 ${Y(y)}H${width-26}" stroke="${y?'#dfe5e2':'#1d5c4d'}"/><text x="68" y="${at(Number(Y(y))+4)}" text-anchor="end">${y}</text>`
    for(const x of steps(0,model.high))s+=`<text x="${X(x)}" y="${height-40}" text-anchor="middle">${x}</text>`
    s+=`<text x="${at((width+48)/2)}" y="${height-12}" text-anchor="middle">Concentration, ${escape(model.unit)}</text>`
    for(const v of p)s+=`<circle cx="${X(v.x)}" cy="${Y(v.residual)}" r="4.5" fill="#1d5c4d"/>`
    return frame(width,height,'Distance of each standard from the line',s)
  }

  const style=`*{box-sizing:border-box}body{margin:0 auto;max-width:190mm;padding:8mm 4mm;font:10pt/1.35 Arial,"Liberation Sans",sans-serif;color:#1c2422;background:#fff}
h1{font-size:17pt;line-height:1.2;margin:0 0 1mm}h2{font-size:11pt;margin:3mm 0 .8mm}p{margin:0 0 1.5mm}
table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:.8mm 2mm .8mm 0;border-bottom:1px solid #d5ddd9;vertical-align:top;overflow-wrap:anywhere}th{font-size:9pt;color:#4b5753;overflow-wrap:normal}.results td:nth-child(6){width:38%}
.meta td{border:0;padding:.3mm 3mm .3mm 0}.meta td:nth-child(odd){color:#4b5753;width:25mm}
.banner{background:#fff0d9;padding:1.5mm 3mm;font-weight:700;margin-bottom:3mm}.lead{border-left:1mm solid #1d5c4d;padding:.5mm 3mm;margin:2mm 0}.lead.review{border-color:#c26a12}
.results td{font-size:10.5pt}.results strong{font-size:11.5pt}.withheld td{background:#fbeee8}.review td{background:#fff8ea}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:0 7mm}.pair>*{min-width:0}svg{display:block;width:100%;height:auto}
.small{font-size:9pt;color:#4b5753}.tag{font-weight:700}.warning .tag{color:#9a4a00}.note .tag{color:#765300}
.sign{display:grid;grid-template-columns:1fr 1fr;gap:10mm;margin-top:7mm}.sign div{border-top:1px solid #1c2422;padding-top:1mm}
tr,svg,.sign,.lead{break-inside:avoid}h2{break-after:avoid}
@page{margin:10mm}@media print{body{max-width:none;padding:0}.banner,.withheld td,.review td{print-color-adjust:exact;-webkit-print-color-adjust:exact}}
@media(max-width:600px){.pair{grid-template-columns:1fr}}`
  function render(project,analysis){
    const {model,data,limits,review,basis}=analysis,d=project.details,rows=sampleRows(analysis),given=v=>v?escape(v):'Not given'
    const meta=[['Laboratory',given(d.lab)],['Analyst',given(d.analyst)],['Instrument',given(d.instrument)],['Wavelength',data.wavelength?data.wavelength+' nm':'Not given'],['Measured on',given(d.measured)],['Report date',given(d.reported)]]
    let metaRows=''
    for(let i=0;i<meta.length;i+=2)metaRows+=`<tr>${meta.slice(i,i+2).map(([k,v])=>`<td>${k}</td><td>${v}</td>`).join('')}</tr>`
    const listed=review.checks.filter(c=>c.level==='warning'||c.level==='note').sort((a,b)=>(a.level==='note')-(b.level==='note'))
    const names=level=>review.checks.filter(c=>c.level===level).map(c=>c.title.toLowerCase()).join(', ')
    const standards=model.points.map((p,i)=>`<tr><td>${escape(data.standards[i].label)}</td><td>${digits(p.x)}</td><td>${digits(p.y)}</td><td>${p.used?String(Number(p.readBack.toPrecision(4))):'Not used'}</td></tr>`).join('')
    return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(d.title||'UV–Vis calibration report')}</title><style>${style}</style></head><body>
${project.synthetic?'<div class="banner">SYNTHETIC EXAMPLE. Not a real analysis.</div>\n':''}<h1>${escape(d.title||'UV–Vis calibration report')}</h1>
<table class="meta"><tbody>${metaRows}</tbody></table>
<div class="lead${review.main?' review':''}">${review.main?`<strong>Review before reporting.</strong> ${escape(review.main.message)} `:''}${summary(analysis)}</div>
${rows.length?`<h2>Results</h2>
<table class="results"><thead><tr><th>Sample</th><th>Absorbance</th><th>Dilution ×</th><th>Concentration, ${escape(model.unit)}</th><th>95% interval</th><th>Status</th></tr></thead><tbody>${rows.map(r=>`<tr class="${r.held?'withheld':r.verdict==='review'?'review':''}"><td>${escape(r.id)}</td><td>${r.absorbance}</td><td>${r.dilution}</td><td><strong>${r.value}</strong></td><td>${r.held?'':'± '+r.half}</td><td>${r.held?'':`<span class="tag">${r.status}</span> `}${escape(r.reasons.join(' '))}</td></tr>`).join('')}</tbody></table>`:''}
<div class="pair"><div><h2>Calibration line</h2>${lineChart(analysis,420,200)}</div><div><h2>Distance of standards from the line</h2>${residualChart(analysis,420,200)}</div></div>
<div class="pair"><div><h2>Standards</h2><table class="small"><thead><tr><th>Standard</th><th>${escape(model.unit)}</th><th>Absorbance</th><th>Reads back as</th></tr></thead><tbody>${standards}</tbody></table></div>
<div><h2>Checks</h2>${listed.map(c=>`<p class="${c.level}"><span class="tag">${c.level==='warning'?'Warning':'Note'}.</span> ${escape(c.message)}</p>`).join('')}<p><strong>No issue found:</strong> ${names('pass')||'none'}.</p>${names('skipped')?`<p><strong>Not tested:</strong> ${names('skipped')}.</p>`:''}</div></div>
${data.leftOut.length?`<h2>Rows left out</h2>${data.leftOut.map(r=>`<p>Line ${r.line}, ${escape(r.name)}, absorbance ${escape(r.reading||'empty')}. Reason: ${escape(r.reason)}</p>`).join('')}`:''}
${d.comments?`<h2>Comments</h2><p>${escape(d.comments).replace(/\n/g,'<br>')}</p>`:''}
<h2>Method</h2>
<p>A = ${digits(model.slope)} × C ${model.intercept<0?'−':'+'} ${digits(Math.abs(model.intercept))}. ${model.weightingLabel}, ${model.n} readings${model.zeroStandardsLeftOut?`, ${model.zeroStandardsLeftOut} at zero not used`:''}. R² ${model.r2===null?'undefined':digits(model.r2)}, for information only. Detection limit ${two(limits.detection)} and quantitation limit ${two(limits.quantitation)} ${escape(model.unit)} before dilution, from ${basisText[basis]}. The 95% interval covers the calibration line and the sample readings. It leaves out pipetting, dilution, sample preparation and errors in the standards.</p>
<p class="small">Source: ${escape(project.file.name)}, ${project.file.bytes} bytes, SHA-256 ${project.file.sha256}. Calculated with ChemOracle ${escape(project.version)}. The project file saved with this report repeats the calculation. The checks do not show that a result is right. Not for diagnosing patients or releasing medicines.</p>
<div class="sign"><div>Prepared by, date</div><div>Checked by, date</div></div>
</body></html>
`
  }

  // Spreadsheets run text that starts with = + - or @, so such names get a leading apostrophe.
  function toCSV(analysis){
    const {samples,review,model}=analysis
    const cell=v=>typeof v==='number'?String(Number(v.toPrecision(8))):`"${String(v).replace(/^([=+\-@\t\r])/,"'$1").replace(/"/g,'""')}"`
    const head=['sample','file_lines','readings','mean_absorbance','dilution','concentration','low_95','high_95','unit','status','reasons']
    const lines=samples.map((s,i)=>{
      const r=review.samples[i],held=r.verdict==='withheld'
      return [s.id,analysis.data.samples[i].lines.join(' '),s.readings.length,s.absorbance,s.dilution,...(held?['','','']:[s.concentration,s.interval.low,s.interval.high]),model.unit,verdictWords[r.verdict],r.reasons.join(' ')].map(cell).join(',')
    })
    return '\uFEFF'+[head.join(','),...lines].join('\r\n')+'\r\n'
  }

  const encode=bytes=>{let s='';for(let i=0;i<bytes.length;i+=32768)s+=String.fromCharCode(...bytes.subarray(i,i+32768));return btoa(s)}
  const decode=text=>Uint8Array.from(atob(text),c=>c.charCodeAt(0))
  const numbers=({model,limits,samples,review})=>({slope:model.slope,intercept:model.intercept,scatter:model.sigma,detection:limits.detection,quantitation:limits.quantitation,
    samples:samples.map((s,i)=>({id:s.id,concentration:s.concentration,halfWidth:s.interval?s.interval.halfWidth:null,verdict:review.samples[i].verdict}))})

  function createProject({bytes,result,table,mapping,settings,details,synthetic=false},analysis){
    return {format:'calibration-project',projectVersion:1,version,synthetic,
      file:{...result.file,content:encode(bytes)},
      reading:{separator:result.separator,decimal:result.decimal,table:result.tables.indexOf(table)},
      mapping:structuredClone(mapping),settings:{weighting:settings.weighting,maxAbsorbance:String(settings.maxAbsorbance).trim()},
      details:Object.fromEntries(Object.keys(detailFields).map(k=>[k,String(details[k]||'').trim()])),
      results:numbers(analysis)}
  }
  // Read the original file again, apply the saved choices, calculate, and compare with the saved numbers.
  function openProject(text){
    const fail=why=>{throw Error('This project cannot be opened. '+why)}
    let p
    try{p=JSON.parse(text)}catch{fail('It is not a project saved by this page.')}
    if(!p||p.format!=='calibration-project')fail('It is not a project saved by this page.')
    if(p.projectVersion!==1)fail('It comes from a newer version of this page.')
    const text_=(v,n)=>typeof v==='string'&&v.length<=n,bad='Part of it is missing or damaged.'
    if(!p.file||!text_(p.file.content,14000000)||!text_(p.file.name,300)||!text_(p.version,20)||typeof p.synthetic!=='boolean'||!p.reading||!p.mapping||!p.settings||!p.details||!p.results)fail(bad)
    let bytes
    try{bytes=decode(p.file.content)}catch{fail(bad)}
    if(reader.sha256(bytes)!==p.file.sha256)fail('The instrument file inside it does not match its fingerprint. It has been changed or damaged.')
    let result,table,mapping
    try{
      result=reader.readFile(bytes,{name:p.file.name,separator:p.reading.separator,decimal:p.reading.decimal})
      table=result.tables[p.reading.table]
      mapping=mapper.start(table)
    }catch{fail(bad)}
    const m=p.mapping,column=c=>c===null||(Number.isInteger(c)&&c>=0&&c<table.columns.length)
    if(!m.columns||!mapper.roles.every(r=>column(m.columns[r]))||!text_(m.unit,30)||!text_(m.wavelength,20)||typeof m.repeats!=='boolean'||!Array.isArray(m.rows)||m.rows.length!==table.rows.length)fail(bad)
    m.rows.forEach((r,i)=>{
      if(!r||r.line!==table.rows[i].line||!['',...Object.keys(mapper.types)].includes(r.type)||!text_(r.concentration,60)||!text_(r.dilution,60)||!text_(r.reason,120))fail(bad)
      Object.assign(mapping.rows[i],{type:r.type,concentration:r.concentration,dilution:r.dilution,reason:r.reason})
    })
    for(const r of mapper.roles)mapping.columns[r]=m.columns[r]
    Object.assign(mapping,{unit:m.unit,wavelength:m.wavelength,repeats:m.repeats})
    if(!text_(p.settings.weighting,10)||!text_(p.settings.maxAbsorbance,20)||!Object.entries(detailFields).every(([k,n])=>text_(p.details[k],n)))fail(bad)
    const settings={weighting:p.settings.weighting,maxAbsorbance:p.settings.maxAbsorbance}
    const details=Object.fromEntries(Object.keys(detailFields).map(k=>[k,p.details[k]]))
    const data=mapper.build(result,table,mapping,{decimalConfirmed:true})
    if(!data.ready)fail(data.problems[0].text)
    let analysis
    try{analysis=analyse(data,settings)}catch(e){fail(e.message)}
    return {bytes,result,table,mapping,settings,details,synthetic:p.synthetic,savedVersion:p.version,analysis,differences:compare(p.results,numbers(analysis))}
  }
  function compare(saved,now){
    const out=[],close=(a,b)=>a===b||(typeof a==='number'&&typeof b==='number'&&Math.abs(a-b)<=1e-9*Math.max(Math.abs(a),Math.abs(b))+1e-15)
    for(const k of ['slope','intercept','scatter','detection','quantitation'])if(!close(saved[k],now[k]))out.push(k)
    const list=Array.isArray(saved.samples)?saved.samples:[]
    if(list.length!==now.samples.length)out.push('number of samples')
    now.samples.forEach((s,i)=>{const o=list[i];if(!o||o.id!==s.id||o.verdict!==s.verdict||!close(o.concentration,s.concentration)||!close(o.halfWidth,s.halfWidth))out.push('sample '+s.id)})
    return out
  }
  return {version,detailFields,detailNames,analyse,sampleRows,summary,lineChart,residualChart,render,toCSV,createProject,openProject,basisText,digits,two}
})()
if(typeof module!=='undefined')module.exports=calibrationReport
