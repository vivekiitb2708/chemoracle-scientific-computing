'use strict'
/* Turns a table read from a file into standards and samples, using only what a person has confirmed.
   Suggestions are offered separately and never used until someone accepts them.
   Templates hold column names, settings and named standards. They never hold samples or readings. */
const tableMapping=(()=>{
  const MAX_ROWS=500
  const types={blank:'Blank',standard:'Standard',sample:'Sample',out:'Leave out'}
  const roles=['name','absorbance','concentration','dilution']
  const filled=t=>t.columns.filter(c=>c.kind!=='empty')

  // People may type a decimal point or a decimal comma. 1,234 is refused, because it could mean two things.
  function typed(text){
    const s=String(text??'').trim().replace(/^\u2212/,'-')
    if(!s)return {value:null,problem:'empty'}
    if(/^-?[1-9]\d{0,2},\d{3}$/.test(s))return {value:null,problem:'unclear'}
    if(!/^-?(?:\d+[.,]?\d*|[.,]\d+)(?:e[+-]?\d+)?$/i.test(s))return {value:null,problem:'not a number'}
    const value=Number(s.replace(',','.'))
    return Number.isFinite(value)?{value,problem:null}:{value:null,problem:'not a number'}
  }

  // Suggested column for each role. Two columns that fit equally well give no suggestion.
  function suggestColumns(table,suggest){
    const guesses=filled(table).map(c=>({c,...(c.named?suggest(c.name):{role:null,unit:null,wavelength:null})}))
    const pick=role=>{const fit=guesses.filter(g=>g.role===role&&(role==='name'||g.c.numbers));return fit.length===1?fit[0]:null}
    const found=Object.fromEntries(roles.map(r=>[r,pick(r)]))
    return {columns:Object.fromEntries(roles.map(r=>[r,found[r]?found[r].c.index:null])),
      unit:found.concentration?.unit||null,wavelength:found.absorbance?.wavelength||null,
      spectrum:guesses.some(g=>g.role==='wavelength')}
  }
  function suggestType(name){
    if(/^(?:blank|blk|zero|leerwert|blanco|blanc)\b/i.test(name))return 'blank'
    if(/^(?:std|standard|cal|calibrator|stnd)(?:[\s_.\-#]*\d|\b)/i.test(name))return 'standard'
    return null
  }

  function start(table){
    if(table.rows.length>MAX_ROWS)throw Error(`This table has ${table.rows.length} rows. Up to ${MAX_ROWS} can be marked. It may be a spectrum, not a list of standards and samples.`)
    return {columns:{name:null,absorbance:null,concentration:null,dilution:null},unit:'',wavelength:'',repeats:false,
      rows:table.rows.map(r=>({line:r.line,type:'',concentration:'',dilution:'1',reason:''}))}
  }
  const cell=(table,i,column)=>column===null?'':table.rows[i].cells[column]
  const nameOf=(table,mapping,i)=>cell(table,i,mapping.columns.name)||'Line '+table.rows[i].line

  // Copy typed-in values from a chosen column, so they can be seen and corrected.
  function fillFrom(table,mapping,role){
    const column=mapping.columns[role]
    if(column===null)return
    table.rows.forEach((r,i)=>{mapping.rows[i][role]=r.values[column]===null?r.cells[column]:String(r.values[column])})
  }
  function pasteConcentrations(mapping,text){
    const values=String(text).trim().split(/[\s;]+/).filter(Boolean),rows=mapping.rows.filter(r=>r.type==='standard')
    if(!rows.length)throw Error('Mark the standards first.')
    if(values.length!==rows.length)throw Error(`You pasted ${values.length} value${values.length===1?'':'s'} for ${rows.length} standard${rows.length===1?'':'s'}. Paste one for each, in the order of the table.`)
    const bad=values.find(v=>typed(v).problem)
    if(bad!==undefined)throw Error(`"${bad.slice(0,20)}" is not a clear number.`)
    rows.forEach((r,i)=>{r.concentration=values[i]})
  }

  // Everything still missing, then the data for calibration.js once nothing is.
  function build(result,table,mapping,{decimalConfirmed=false}={}){
    const problems=[],m=mapping,A=m.columns.absorbance
    const lines=rows=>{const l=rows.map(r=>r.line);return (l.length>1?'lines ':'line ')+l.slice(0,5).join(', ')+(l.length>5?` and ${l.length-5} more`:'')}
    if(!result.certain&&!decimalConfirmed)problems.push({id:'decimal',text:'Choose the decimal mark. The file does not make it clear.'})
    if(A===null)problems.push({id:'absorbance',text:'Choose the absorbance column.'})
    const chosen=roles.map(r=>m.columns[r]).filter(c=>c!==null)
    if(new Set(chosen).size<chosen.length)problems.push({id:'columns',text:'One column is chosen for two things.'})
    const unit=m.unit.trim(),wave=typed(m.wavelength)
    if(!unit)problems.push({id:'unit',text:'Enter the concentration unit of the standards.'})
    else if(unit.length>30)problems.push({id:'unit',text:'Use a unit of up to 30 characters.'})
    if(m.wavelength.trim()&&(wave.problem||wave.value<100||wave.value>3000))problems.push({id:'wavelength',text:'Enter the wavelength in nm, from 100 to 3000, or leave it empty.'})
    const open=m.rows.filter(r=>!Object.hasOwn(types,r.type))
    if(open.length)problems.push({id:'rows',text:`Mark ${open.length===m.rows.length?'the rows':lines(open)} as blank, standard, sample or left out.`})

    const standards=[],readings=[],leftOut=[]
    m.rows.forEach((r,i)=>{
      const name=nameOf(table,m,i),label=name==='Line '+r.line?'line '+r.line:`${name}, line ${r.line}`
      if(r.type==='out'){leftOut.push({line:r.line,name,reading:cell(table,i,A),reason:r.reason.trim()||'No reason given'});return}
      if(!Object.hasOwn(types,r.type)||A===null)return
      const y=table.rows[i].values[A]
      if(y===null){problems.push({id:'reading',line:r.line,text:`Line ${r.line} has ${cell(table,i,A)?`"${cell(table,i,A).slice(0,20)}"`:'no value'} instead of an absorbance. Leave the row out or correct the file.`});return}
      if(r.type==='blank')standards.push({x:0,y,label,line:r.line,blank:true})
      else if(r.type==='standard'){
        const x=typed(r.concentration)
        if(x.problem||x.value<0)problems.push({id:'concentration',line:r.line,text:x.problem==='empty'?`Enter the concentration of ${label}.`:x.problem==='unclear'?`Write the concentration of ${label} without a thousands mark, such as 1234 or 1.234.`:`The concentration of ${label} must be a number of zero or more.`})
        else standards.push({x:x.value,y,label,line:r.line})
      }else{
        const d=typed(r.dilution)
        if(d.problem||d.value<1)problems.push({id:'dilution',line:r.line,text:`The dilution of ${label} must be 1 or more.`})
        else readings.push({name,line:r.line,y,dilution:d.value})
      }
    })
    const blanks=standards.filter(s=>s.blank).map(s=>s.y)
    if(!open.length&&A!==null&&!problems.some(p=>p.id==='concentration'||p.id==='reading')&&new Set(standards.map(s=>s.x)).size<3)
      problems.push({id:'standards',text:'Mark standards at three or more different concentrations. A blank counts as one.'})

    const samples=[]
    for(const s of readings){
      const same=m.repeats&&samples.find(v=>v.id===s.name)
      if(!same)samples.push({id:s.name,readings:[s.y],dilution:s.dilution,lines:[s.line]})
      else if(same.dilution!==s.dilution)problems.push({id:'dilution',line:s.line,text:`Repeated readings of ${s.name} have different dilutions.`})
      else{same.readings.push(s.y);same.lines.push(s.line)}
    }
    const names=readings.map(s=>s.name),repeated=[...new Set(names.filter((n,i)=>names.indexOf(n)!==i))]
    return {ready:!problems.length,problems,standards,samples,blanks,leftOut,unit,wavelength:wave.value,repeated}
  }

  function toTemplate(result,table,mapping,settings={}){
    const m=mapping,column=c=>c===null?null:{name:table.columns[c].named?table.columns[c].name:null,index:c}
    const standards=m.rows.map((r,i)=>({name:cell(table,i,m.columns.name),type:r.type,concentration:r.concentration.trim()}))
      .filter(s=>s.name&&(s.type==='blank'||s.type==='standard')).map(s=>s.type==='blank'?{name:s.name,type:s.type}:s)
    return {format:'calibration-template',version:1,separator:result.separator,decimal:result.decimal,
      columns:Object.fromEntries(roles.map(r=>[r,column(m.columns[r])])),unit:m.unit.trim(),wavelength:m.wavelength.trim(),repeats:m.repeats,
      weighting:settings.weighting||'none',maxAbsorbance:settings.maxAbsorbance||'',standards}
  }
  function readTemplate(text){
    const fail=()=>{throw Error('This is not a template saved by this page.')}
    let t
    try{t=JSON.parse(text)}catch{fail()}
    const short=(v,n=200)=>typeof v==='string'&&v.length<=n
    if(!t||t.format!=='calibration-template')fail()
    if(t.version!==1)throw Error('This template comes from a newer version of this page.')
    if(!short(t.separator,20)||!['.',','].includes(t.decimal)||!t.columns||!short(t.unit,30)||!short(t.wavelength,20)||typeof t.repeats!=='boolean'||
      !['none','1/x','1/x2'].includes(t.weighting)||!short(t.maxAbsorbance,20)||!Array.isArray(t.standards)||t.standards.length>MAX_ROWS)fail()
    for(const r of roles){const c=t.columns[r];if(c!==null&&!(c&&(c.name===null||short(c.name))&&Number.isInteger(c.index)&&c.index>=0))fail()}
    for(const s of t.standards)if(!s||!short(s.name)||!['blank','standard'].includes(s.type)||(s.type==='standard'&&!short(s.concentration,40)))fail()
    return t
  }
  // Fill a new mapping from a template. Anything that does not match is left open and listed.
  function applyTemplate(template,table){
    const mapping=start(table),missing=[]
    for(const r of roles){
      const want=template.columns[r]
      if(!want)continue
      const fit=want.name===null?table.columns.filter(c=>c.index===want.index&&!c.named):table.columns.filter(c=>c.named&&c.name===want.name)
      if(fit.length===1)mapping.columns[r]=fit[0].index
      else missing.push(want.name===null?'column '+(want.index+1):`column "${want.name}"`)
    }
    Object.assign(mapping,{unit:template.unit,wavelength:template.wavelength,repeats:template.repeats})
    if(mapping.columns.dilution!==null)fillFrom(table,mapping,'dilution')
    const names=table.rows.map((_,i)=>cell(table,i,mapping.columns.name)),used=new Set()
    let marked=0
    names.forEach((n,i)=>{
      const k=template.standards.findIndex((s,j)=>s.name===n&&!used.has(j)) // repeated names are matched in order
      if(!n||k<0)return
      used.add(k);marked++
      mapping.rows[i].type=template.standards[k].type
      if(template.standards[k].type==='standard')mapping.rows[i].concentration=template.standards[k].concentration
    })
    template.standards.forEach((s,j)=>{if(!used.has(j))missing.push(`standard "${s.name}"`)})
    return {mapping,missing,marked}
  }
  return {types,roles,typed,start,suggestColumns,suggestType,nameOf,fillFrom,pasteConcentrations,build,toTemplate,readTemplate,applyTemplate}
})()
if(typeof module!=='undefined')module.exports=tableMapping
