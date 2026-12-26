'use strict'
const $=id=>document.getElementById(id)
// Build elements from text only, so nothing in a file can run as code.
function make(tag,props={},...children){
  const node=document.createElement(tag)
  for(const [k,v] of Object.entries(props))k in node&&k!=='list'?node[k]=v:node.setAttribute(k,v)
  node.append(...children.filter(c=>c!==null))
  return node
}
const exampleFile=`Sample Name,500 nm   [A]
Blank,0.012
Std 1,0.169
Std 2,0.336
Std 3,0.487
Std 4,0.651
Std 5,0.811
S1,0.412
S2,0.265
S3,0.598
S4,0.930
`
const separators=['tab','semicolon','vertical bar','comma','spaces']
const levelNames={warning:'Warning',note:'Note',pass:'No issue',skipped:'Not tested'}
const digits=v=>String(Number(v.toPrecision(5)))
let bytes=null,fileName='',result=null,table=null,mapping=null,template=null,decimalConfirmed=false,ticket=0

function say(text,error=false){$('openMessage').textContent=text;$('openMessage').className=error?'error':''}
function openBytes(data,name,options={}){
  const read=fileReader.readFile(data,{name,...options})
  const first=read.tables[0]
  const next=tableMapping.start(first)
  bytes=data;fileName=name;result=read;table=first;mapping=next
  decimalConfirmed=Boolean(options.decimal)
  if(template)useTemplate()
  showColumns();showRows();update()
  for(const id of ['columns','rows','results'])$(id).hidden=false
}
function close(){
  bytes=result=table=mapping=null
  for(const id of ['columns','rows','results'])$(id).hidden=true
}
function useTemplate(){
  const {mapping:filled,missing,marked}=tableMapping.applyTemplate(template,table)
  mapping=filled
  $('weighting').value=template.weighting;$('maximum').value=template.maxAbsorbance
  say(`Template used. It marked ${marked} row${marked===1?'':'s'}. Check them below.`+(missing.length?` Not found in this file: ${missing.slice(0,6).join(', ')}${missing.length>6?' and more':''}.`:''),missing.length>0)
}
function options(select,list,value){
  select.replaceChildren(...list.map(([v,t])=>make('option',{value:v,textContent:t})))
  select.value=value
}
function showColumns(){
  $('readAs').textContent=`${fileName}: ${table.rows.length} rows and ${table.columns.length} columns, lines ${table.firstLine} to ${table.lastLine}. Text type ${result.encoding}.`
  $('readWarnings').replaceChildren(...result.warnings.map(w=>make('li',{textContent:w})))
  options($('table'),result.tables.map((t,i)=>[String(i),`Lines ${t.firstLine} to ${t.lastLine}`]),String(result.tables.indexOf(table)))
  options($('separator'),separators.map(s=>[s,s]),result.separator)
  options($('decimal'),[...(result.certain||decimalConfirmed?[]:[['','Choose']]),['.','Point, 0.5'],[',','Comma, 0,5']],result.certain||decimalConfirmed?result.decimal:'')
  const columns=table.columns.filter(c=>c.kind!=='empty')
  for(const role of tableMapping.roles){
    const usable=role==='name'?columns:columns.filter(c=>c.numbers)
    options($('c-'+role),[['',role==='absorbance'?'Choose':'None'],...usable.map(c=>[String(c.index),c.name])],mapping.columns[role]===null?'':String(mapping.columns[role]))
  }
  $('unit').value=mapping.unit;$('wavelength').value=mapping.wavelength
  const s=tableMapping.suggestColumns(table,fileReader.suggest)
  const words=tableMapping.roles.filter(r=>s.columns[r]!==null).map(r=>`${r}: ${table.columns[s.columns[r]].name}`)
  if(s.unit)words.push('unit: '+s.unit)
  if(s.wavelength)words.push(`wavelength: ${s.wavelength} nm`)
  $('acceptColumns').hidden=!words.length
  $('columnSuggestions').textContent=(words.length?'From the column names. '+words.join(' · '):'No suggestions from the column names.')+(s.spectrum?' This looks like a spectrum. This page needs one row for each standard and sample.':'')
}
function showRows(){
  $('unitHead').textContent=mapping.unit.trim()?`(${mapping.unit.trim()})`:''
  const A=mapping.columns.absorbance
  $('body').replaceChildren(...mapping.rows.map((r,i)=>{
    const name=tableMapping.nameOf(table,mapping,i)
    const type=make('select',{'aria-label':'Use '+name+' as'})
    options(type,[['','Choose'],...Object.entries(tableMapping.types)],r.type)
    const field=(key,label,when)=>{
      const input=make('input',{value:when?r[key]:'',disabled:!when,'aria-label':label+' of '+name,autocomplete:'off',maxLength:key==='reason'?120:30})
      if(key!=='reason')input.inputMode='decimal'
      input.oninput=()=>{r[key]=input.value;update()}
      return make('td',{},input)
    }
    type.onchange=()=>{r.type=type.value;showRows();update();$('body').rows[i].querySelector('select').focus({preventScroll:true})}
    return make('tr',{},make('td',{textContent:r.line}),make('td',{textContent:name}),
      make('td',{className:'number',textContent:A===null?'':table.rows[i].cells[A]||'empty'}),make('td',{},type),
      field('concentration','Concentration',r.type==='standard'),field('dilution','Dilution',r.type==='sample'),field('reason','Reason for leaving out',r.type==='out'))
  }))
  const guesses=rowGuesses()
  $('acceptRows').hidden=!guesses.length
  $('rowSuggestions').textContent=guesses.length?'From the names. '+['blank','standard'].map(t=>{const n=guesses.filter(g=>g.type===t).map(g=>g.name);return n.length?`${tableMapping.types[t]}: ${n.slice(0,8).join(', ')}${n.length>8?' and more':''}`:''}).filter(Boolean).join(' · '):''
}
const rowGuesses=()=>mapping.columns.name===null?[]:mapping.rows.map((r,i)=>({r,name:tableMapping.nameOf(table,mapping,i)})).map(g=>({...g,type:tableMapping.suggestType(g.name)})).filter(g=>g.type&&!g.r.type)

function chart(model,estimates){
  const NS='http://www.w3.org/2000/svg',svg=document.createElementNS(NS,'svg')
  const add=(tag,a,text)=>{const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(a))n.setAttribute(k,v);if(text!==undefined)n.textContent=text;svg.append(n)}
  const shown=estimates.filter(s=>s.status==='in range'),top=Math.max(...model.points.map(p=>p.y),model.intercept+model.slope*model.high),low=Math.min(0,...model.points.map(p=>p.y))
  const X=x=>64+540*x/model.high,Y=y=>250-220*(y-low)/(top-low)
  svg.setAttribute('viewBox','0 0 630 310');svg.setAttribute('role','img');svg.setAttribute('aria-label','Absorbance against concentration, with the fitted line, standards and samples')
  svg.setAttribute('font-size','13');svg.setAttribute('fill','#1c2422')
  for(let i=0;i<=4;i++){
    const y=low+(top-low)*i/4,x=model.high*i/4
    add('path',{d:`M64 ${Y(y)}H604`,stroke:'#dfe5e2'})
    add('text',{x:56,y:Y(y)+4,'text-anchor':'end'},String(Number(y.toPrecision(3))))
    add('text',{x:X(x),y:270,'text-anchor':'middle'},String(Number(x.toPrecision(3))))
  }
  add('text',{x:334,y:298,'text-anchor':'middle'},`Concentration, ${model.unit} (● standard, × sample)`)
  add('text',{x:64,y:16},'Absorbance')
  add('path',{d:`M${X(model.low)} ${Y(model.intercept+model.slope*model.low)}L${X(model.high)} ${Y(model.intercept+model.slope*model.high)}`,stroke:'#1d5c4d','stroke-width':2})
  for(const p of model.points)add('circle',{cx:X(p.x),cy:Y(p.y),r:4.5,fill:p.used?'#1d5c4d':'#fff',stroke:'#1d5c4d'})
  for(const s of shown)add('path',{d:`M${X(s.measured)-5} ${Y(s.absorbance)-5}l10 10m0 -10l-10 10`,stroke:'#b4481e','stroke-width':2})
  return svg
}
function show(data){
  const limit=$('maximum').value.trim(),max=limit?tableMapping.typed(limit).value??NaN:null
  const model=calibration.calibrate({standards:data.standards,weighting:$('weighting').value,unit:data.unit})
  const estimates=data.samples.map(s=>calibration.estimate(model,s))
  const basis=model.weighting==='none'?'residual':data.blanks.length>=3?'blank':'intercept'
  const limits=calibration.limits(model,{basis,blanks:data.blanks})
  const review=calibrationChecks.review({model,samples:estimates,limits,options:{maxAbsorbance:max}})
  const count=v=>review.samples.filter(s=>s.verdict===v).length
  const parts=[]
  const summary=!estimates.length?'No samples are marked. The calibration line is shown below.'
    :[[count('no problem found'),'with no problem found'],[count('review'),'to review'],[count('withheld'),'withheld']].filter(p=>p[0]).map(p=>p.join(' ')).join(', ').replace(/^/,`Of ${estimates.length} sample${estimates.length===1?'':'s'}: `)+'.'
  parts.push(make('div',{className:'verdict'+(review.main?' review':'')},make('strong',{textContent:review.main?'Review before reporting. ':''}),review.main?review.main.message+' ':'',summary,review.main?'':' These checks do not show that a result is right.'))
  if(estimates.length)parts.push(make('div',{className:'scroll'},make('table',{},make('thead',{},make('tr',{},...['Sample','Absorbance','Dilution ×',`Concentration, ${model.unit}`,'95% interval','Status'].map(t=>make('th',{textContent:t})))),
    make('tbody',{},...estimates.map((s,i)=>{
      const r=review.samples[i],held=r.verdict==='withheld',own=r.reasons.filter(t=>t!==review.main?.message)
      const [value,half]=held?['Withheld','']:calibration.formatRange(s.concentration,s.interval.halfWidth).split(' ± ')
      return make('tr',{},make('td',{textContent:s.id}),make('td',{textContent:digits(s.absorbance)+(s.readings.length>1?` (mean of ${s.readings.length})`:'')}),make('td',{textContent:digits(s.dilution)}),
        make('td',{},make('strong',{textContent:value})),make('td',{textContent:held?'':'± '+half}),
        make('td',{},make('span',{className:'tag '+(held?'withheld':r.verdict==='review'?'review':'ok'),textContent:held?'Withheld':r.verdict==='review'?'Review':'No problem found'}),own.length?' '+own.join(' '):''))
    })))),make('p',{className:'quiet',textContent:'The interval covers the calibration line and the sample readings. It leaves out pipetting, dilution and sample preparation.'}))
  parts.push(make('h3',{textContent:'Calibration line'}),make('div',{id:'chart'},chart(model,estimates)))
  const basisText={residual:'the scatter about the line',intercept:'the uncertainty of the intercept',blank:'the blank readings'}[basis]
  parts.push(make('p',{textContent:`A = ${digits(model.slope)} × C ${model.intercept<0?'−':'+'} ${digits(Math.abs(model.intercept))}. ${model.weightingLabel}. ${model.n} readings used, R² ${model.r2===null?'undefined':digits(model.r2)}.`+(model.zeroStandardsLeftOut?` ${model.zeroStandardsLeftOut} at zero left out of the weighted fit.`:'')+(data.wavelength?` Wavelength ${data.wavelength} nm.`:' Wavelength not given.')}),
    make('p',{textContent:`Detection limit ${Number(limits.detection.toPrecision(2))} and quantitation limit ${Number(limits.quantitation.toPrecision(2))} ${model.unit} before dilution, from ${basisText}.`}))
  const order=Object.keys(levelNames)
  parts.push(make('h3',{textContent:'Checks'}),make('table',{id:'checks'},make('tbody',{},...[...review.checks].sort((a,b)=>order.indexOf(a.level)-order.indexOf(b.level)).map(c=>
    make('tr',{className:c.level},make('td',{},make('span',{className:'tag',textContent:levelNames[c.level]})),make('td',{textContent:c.title}),make('td',{textContent:c.message}))))))
  if(data.leftOut.length)parts.push(make('h3',{textContent:'Rows left out'}),make('ul',{id:'leftOut'},...data.leftOut.map(r=>make('li',{textContent:`Line ${r.line}, ${r.name}, absorbance ${r.reading||'empty'}. ${r.reason}.`.replace(/([.!?])\.$/,'$1')}))))
  parts.push(make('p',{className:'quiet',textContent:`Source: ${result.file.name}, ${result.file.bytes} bytes, SHA-256 ${result.file.sha256}`,style:'overflow-wrap:anywhere'}))
  $('answer').replaceChildren(...parts)
}
function update(){
  $('unitHead').textContent=mapping.unit.trim()?`(${mapping.unit.trim()})`:''
  const data=tableMapping.build(result,table,mapping,{decimalConfirmed})
  $('repeatsBox').hidden=!data.repeated.length
  $('repeatsText').textContent=data.repeated.length?`Average repeated readings of the same sample: ${data.repeated.slice(0,5).join(', ')}${data.repeated.length>5?' and more':''}`:''
  $('repeats').checked=mapping.repeats
  $('todo').hidden=data.ready
  $('todo').replaceChildren(...(data.ready?[]:[make('strong',{textContent:'Still needed'}),make('ul',{},...data.problems.slice(0,8).map(p=>make('li',{textContent:p.text})),data.problems.length>8?make('li',{textContent:`and ${data.problems.length-8} more`}):null)]))
  $('answer').replaceChildren()
  if(data.ready)try{show(data)}catch(e){$('answer').replaceChildren(make('p',{className:'error',textContent:e.message}))}
}
async function pick(input,use){
  const f=input.files[0],mine=++ticket
  if(!f)return
  try{
    if(f.size>10000000)throw Error('Choose a file under 10 MB.')
    const data=new Uint8Array(await f.arrayBuffer())
    if(mine===ticket)use(data,f.name)
  }catch(e){if(mine===ticket){if(input.id==='file')close();say(e.message,true)}}
}
$('file').onchange=()=>pick($('file'),(data,name)=>{$('synthetic').hidden=true;say('');openBytes(data,name)})
$('template').onchange=()=>pick($('template'),data=>{
  template=tableMapping.readTemplate(new TextDecoder().decode(data))
  if(!result){say('Template ready. Now open an instrument file.');return}
  useTemplate();showColumns();showRows();update()
})
$('example').onclick=()=>{
  ticket++;template=null;$('file').value='';$('template').value='';$('weighting').value='none';$('maximum').value=''
  $('synthetic').hidden=false
  say('Example opened with every step filled in. Change anything to see what happens.')
  openBytes(new TextEncoder().encode(exampleFile),'instrument-export.csv')
  acceptColumns();mapping.unit='mg/L'
  acceptRows();tableMapping.pasteConcentrations(mapping,'2 4 6 8 10')
  mapping.rows.forEach(r=>{if(!r.type)r.type='sample'})
  mapping.rows[6].dilution='2';mapping.rows[8].dilution='5';mapping.rows[9].dilution='2'
  showColumns();showRows();update()
}
function acceptColumns(){
  const s=tableMapping.suggestColumns(table,fileReader.suggest)
  for(const r of tableMapping.roles)if(s.columns[r]!==null){mapping.columns[r]=s.columns[r];if(r==='concentration'||r==='dilution')tableMapping.fillFrom(table,mapping,r)}
  if(s.unit)mapping.unit=s.unit
  if(s.wavelength)mapping.wavelength=String(s.wavelength)
}
const acceptRows=()=>rowGuesses().forEach(g=>{g.r.type=g.type})
const refresh=()=>{showColumns();showRows();update()}
$('acceptColumns').onclick=()=>{acceptColumns();refresh()}
$('acceptRows').onclick=()=>{acceptRows();refresh()}
$('restSamples').onclick=()=>{mapping.rows.forEach(r=>{if(!r.type)r.type='sample'});refresh()}
$('clearRows').onclick=()=>{mapping.rows.forEach(r=>{r.type=''});refresh()}
$('applyPaste').onclick=()=>{
  $('pasteMessage').textContent=''
  try{tableMapping.pasteConcentrations(mapping,$('paste').value);$('paste').value='';refresh()}catch(e){$('pasteMessage').textContent=e.message}
}
$('table').onchange=()=>{
  try{const next=result.tables[Number($('table').value)],m=tableMapping.start(next);table=next;mapping=m;say('');refresh()}
  catch(e){say(e.message,true);$('table').value=String(result.tables.indexOf(table))}
}
const reread=()=>{
  const decimal=$('decimal').value
  try{say('');openBytes(bytes,fileName,{separator:$('separator').value,...(decimal?{decimal}:{})})}
  catch(e){say(e.message,true);showColumns()}
}
$('separator').onchange=$('decimal').onchange=reread
for(const role of tableMapping.roles)$('c-'+role).onchange=()=>{
  const v=$('c-'+role).value
  mapping.columns[role]=v===''?null:Number(v)
  if(role==='concentration'||role==='dilution')tableMapping.fillFrom(table,mapping,role)
  refresh()
}
$('unit').oninput=()=>{mapping.unit=$('unit').value;update()}
$('wavelength').oninput=()=>{mapping.wavelength=$('wavelength').value;update()}
$('repeats').onchange=()=>{mapping.repeats=$('repeats').checked;update()}
$('weighting').onchange=$('maximum').oninput=()=>update()
$('saveTemplate').onclick=()=>{
  const data=tableMapping.toTemplate(result,table,mapping,{weighting:$('weighting').value,maxAbsorbance:$('maximum').value.trim()})
  const link=make('a',{href:URL.createObjectURL(new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'})),download:'calibration-template.json'})
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000)
}
if(location.hash==='#example')$('example').click()
