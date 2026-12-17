'use strict'
const chemRules=typeof module!=='undefined'?require('./audit-chem'):chemistry
const units={
  mass:{g:1,mg:1e-3,kg:1000},
  volume:{L:1,mL:1e-3,uL:1e-6,'µL':1e-6},
  concentration:{M:1,'mol/L':1,mM:1e-3,'mmol/L':1e-3,uM:1e-6,'µM':1e-6},
  molar:{'g/mol':1,'kg/mol':1000},
  amount:{mol:1,mmol:1e-3}
}
function quantity(text,kind){
  const m=text?.match(/^((?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)\s+([^\s]+)$/i)
  if(!m||!Object.hasOwn(units[kind],m[2]))throw Error('Expected a number, space and '+Object.keys(units[kind]).join(' or ')+'.')
  const value=Number(m[1]), factor=units[kind][m[2]]
  if(!(value>=1e-12&&value<=1e12))throw Error('Use positive values from 1e−12 to 1e12.')
  const mantissa=m[1].split(/e/i)[0]
  const digits=!mantissa.includes('.')&&mantissa.endsWith('0')?null:mantissa.replace('.','').replace(/^0+/,'').length
  return {value,unit:m[2],factor,base:value*factor,digits}
}
function numeric(expected,claim,inputs,method){
  const target=expected/claim.factor
  const relative=Math.abs(claim.value-target)/target
  const limit=inputs.length && inputs.every(x=>x.digits)?Math.min(...inputs.map(x=>x.digits)):null
  const precision=limit && claim.digits>limit?'Reported digits exceed the least precise measured input ('+limit+').':''
  const outside=relative>0.001+1e-12
  const rounded=outside && claim.digits && claim.digits<=15 && Number(target.toPrecision(claim.digits))===claim.value
  const status=outside&&!rounded?'Mismatch':precision||rounded?'Review':'Match'
  const warning=rounded?'Consistent with rounding to the reported digits.':precision
  return {status,method,expected:target,unit:claim.unit,relativeError:relative,
    message:'Calculated '+Number(target.toPrecision(8))+' '+claim.unit+' · deviation '+Number((relative*100).toPrecision(4))+'%'+(warning?' · '+warning:'')}
}
function checkLine(line){
  const [type,...a]=line.split('|').map(s=>s.trim())
  const counts={balance:1,mass:2,molarity:4,dilution:4,ratio:5,compare:3}
  if(!Object.hasOwn(counts,type)||a.length!==counts[type])throw Error('Check the rule and number of fields. Use the examples as templates.')
  if(type==='balance'){
    const {balanced,differences,suggested}=chemRules.equation(a[0])
    const diff=Object.entries(differences).filter(([,v])=>v).map(([k,v])=>k+' '+(v>0?'+':'')+v).join(', ')
    return {status:balanced?'Match':'Mismatch',differences,suggested,method:'Atom counts · left minus right',
      message:balanced?'All element totals agree.':'Difference: '+diff+'. '+(suggested?'Balanced form: '+suggested:'No unique positive balance found.')}
  }
  if(type==='mass'){
    const result=numeric(chemRules.molarMass(a[0]),quantity(a[1],'molar'),[],'Σ(atom count × atomic weight)')
    return {...result,composition:chemRules.atoms(a[0])}
  }
  if(type==='molarity'){
    const m=quantity(a[1],'mass'),v=quantity(a[2],'volume'),M=chemRules.molarMass(a[0])
    return numeric(m.base/M/v.base,quantity(a[3],'concentration'),[m,v],'c = m / (M × V) · M = '+Number(M.toPrecision(8))+' g/mol')
  }
  if(type==='dilution'){
    const c=quantity(a[0],'concentration'),v=quantity(a[1],'volume'),final=quantity(a[2],'volume')
    if(v.base>final.base)throw Error('Final volume cannot be smaller than the aliquot for dilution.')
    return numeric(c.base*v.base/final.base,quantity(a[3],'concentration'),[c,v,final],'C₂ = C₁ × V₁ / V₂')
  }
  if(type==='ratio'){
    const eq=chemRules.equation(a[0])
    if(!eq.balanced||!eq.suggested)throw Error('Supply a balanced equation with a unique ratio.')
    const [start,end]=[a[1],a[3]].map((f,i)=>eq.species.find(s=>s.side===i && s.formula===f))
    if(!start||!end)throw Error('Name a reactant followed by a product from this equation.')
    const n=quantity(a[2],'amount')
    return numeric(n.base*end.n/start.n,quantity(a[4],'amount'),[n],'Theoretical product = reactant × '+end.n+'/'+start.n+' · assumes complete conversion and excess co-reactants')
  }
  if(!Object.hasOwn(units,a[0]))throw Error('Use mass, volume, amount, concentration or molar.')
  const first=quantity(a[1],a[0])
  const result=numeric(first.base,quantity(a[2],a[0]),[],'Convert first value into second unit · neither value independently verified')
  return {...result,message:result.message.replace('Calculated','First value equals')}
}
function audit(text){
  if(typeof text!=='string'||text.length>50000)throw Error('Limit input to 50,000 characters.')
  const checks=[]
  text.split(/\r?\n/).forEach((raw,i)=>{
    const input=raw.trim()
    if(!input||input.startsWith('#'))return
    if(checks.length>=100)throw Error('Use up to 100 checks.')
    let finding
    try{
      if(input.length>500)throw Error('Each check must be at most 500 characters.')
      finding=checkLine(input)
    }catch(e){finding={status:'Unchecked',message:e.message}}
    checks.push({line:i+1,input,...finding})
  })
  if(!checks.length)throw Error('Enter a check or load the example.')
  const counts={Match:0,Mismatch:0,Review:0,Unchecked:0}
  checks.forEach(r=>counts[r.status]++)
  return {version:'0.6',relativeTolerance:0.001,counts,checks}
}
if(typeof module!=='undefined')module.exports={audit,quantity}
