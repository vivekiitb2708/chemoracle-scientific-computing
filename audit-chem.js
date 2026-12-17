'use strict'
// CIAAW 2024 abridged standard atomic weights, central values only.
// https://ciaaw.org/abridged-atomic-weights.htm
const weights = Object.freeze({
  "H": 1.008,
  "He": 4.0026,
  "Li": 6.94,
  "Be": 9.0122,
  "B": 10.81,
  "C": 12.011,
  "N": 14.007,
  "O": 15.999,
  "F": 18.998,
  "Ne": 20.18,
  "Na": 22.99,
  "Mg": 24.305,
  "Al": 26.982,
  "Si": 28.085,
  "P": 30.974,
  "S": 32.06,
  "Cl": 35.45,
  "Ar": 39.95,
  "K": 39.098,
  "Ca": 40.078,
  "Sc": 44.956,
  "Ti": 47.867,
  "V": 50.942,
  "Cr": 51.996,
  "Mn": 54.938,
  "Fe": 55.845,
  "Co": 58.933,
  "Ni": 58.693,
  "Cu": 63.546,
  "Zn": 65.38,
  "Ga": 69.723,
  "Ge": 72.63,
  "As": 74.922,
  "Se": 78.971,
  "Br": 79.904,
  "Kr": 83.798,
  "Rb": 85.468,
  "Sr": 87.62,
  "Y": 88.906,
  "Zr": 91.222,
  "Nb": 92.906,
  "Mo": 95.95,
  "Ru": 101.07,
  "Rh": 102.91,
  "Pd": 106.42,
  "Ag": 107.87,
  "Cd": 112.41,
  "In": 114.82,
  "Sn": 118.71,
  "Sb": 121.76,
  "Te": 127.6,
  "I": 126.9,
  "Xe": 131.29,
  "Cs": 132.91,
  "Ba": 137.33,
  "La": 138.91,
  "Ce": 140.12,
  "Pr": 140.91,
  "Nd": 144.24,
  "Sm": 150.36,
  "Eu": 151.96,
  "Gd": 157.25,
  "Tb": 158.93,
  "Dy": 162.5,
  "Ho": 164.93,
  "Er": 167.26,
  "Tm": 168.93,
  "Yb": 173.05,
  "Lu": 174.97,
  "Hf": 178.49,
  "Ta": 180.95,
  "W": 183.84,
  "Re": 186.21,
  "Os": 190.23,
  "Ir": 192.22,
  "Pt": 195.08,
  "Au": 196.97,
  "Hg": 200.59,
  "Tl": 204.38,
  "Pb": 207.2,
  "Bi": 208.98,
  "Th": 232.04,
  "Pa": 231.04,
  "U": 238.03
})
function atoms(formula) {
  if (!formula || formula.length>120) throw Error('Use a formula of 1–120 characters.')
  const total={}
  function add(target,source,multiplier){
    for(const [symbol,n] of Object.entries(source)){
      const value=(target[symbol]||0)+n*multiplier
      if(value>1e6)throw Error('Atom count exceeds limit.')
      target[symbol]=value
    }
  }
  for(const [i,part] of formula.split('·').entries()){
    let pos=0
    function count(){
      const digits=part.slice(pos).match(/^\d+/)?.[0]
      if(!digits)return 1
      if(digits.startsWith('0')||digits.length>4)throw Error('Use positive integer subscripts up to 9999.')
      pos+=digits.length
      return Number(digits)
    }
    function group(end,depth){
      if(depth>8)throw Error('Too many nested groups.')
      const result={}
      while(pos<part.length && part[pos]!==end){
        const c=part[pos]
        if(c==='('||c==='['){
          pos++
          const inner=group(c==='('?')':']',depth+1)
          add(result,inner,count())
        }else{
          const symbol=part.slice(pos).match(/^[A-Z][a-z]?/)?.[0]
          if(!symbol||!Object.hasOwn(weights,symbol))throw Error('Unsupported symbol or syntax near '+part.slice(pos,pos+10))
          pos+=symbol.length
          add(result,{[symbol]:1},count())
        }
      }
      if(!Object.keys(result).length || (end && part[pos++]!==end))throw Error('Empty or unmatched group.')
      return result
    }
    const multiplier=i?count():1
    add(total,group(null,0),multiplier)
  }
  return total
}
function molarMass(formula){
  return Object.entries(atoms(formula)).reduce((s,[e,n])=>s+n*weights[e],0)
}
function gcd(a,b){
  while(b)[a,b]=[b,a%b]
  return a<0n?-a:a
}
// Fraction-free elimination. Suggest only a unique positive primitive vector.
function coefficients(matrix){
  const a=matrix.map(row=>row.map(BigInt)), pivots=[]
  const width=a[0].length
  for(let col=0;col<width;col++){
    const rank=pivots.length
    const k=a.findIndex((row,i)=>i>=rank && row[col]!==0n)
    if(k<0)continue
    ;[a[k],a[rank]]=[a[rank],a[k]]
    const p=a[rank]
    a.forEach((row,i)=>{
      if(i===rank||!row[col])return
      const next=row.map((v,j)=>v*p[col]-row[col]*p[j])
      const divisor=next.reduce(gcd,0n)||1n
      a[i]=next.map(v=>v/divisor)
    })
    pivots.push(col)
  }
  if(pivots.length!==width-1)return null
  const free=a[0].findIndex((_,j)=>!pivots.includes(j))
  const scale=pivots.reduce((v,j,i)=>v*a[i][j],1n)
  const result=Array(width).fill(scale<0n?-scale:scale)
  pivots.forEach((j,i)=>{result[j]=-a[i][free]*result[free]/a[i][j]})
  if(result.some(v=>v<=0n))return null
  const divisor=result.reduce(gcd,0n)
  return result.map(v=>String(v/divisor))
}
function equation(text){
  const sides=text.split(/->|→/)
  if(sides.length!==2)throw Error('Use one -> between sides.')
  const species=[]
  sides.forEach((side,i)=>side.split('+').forEach(term=>{
    const m=term.trim().match(/^(?:([1-9]\d{0,3})\s*)?([A-Z(\[].*)$/)
    if(!m)throw Error('Use neutral formulas and positive whole coefficients.')
    species.push({formula:m[2],side:i,n:Number(m[1]||1),counts:atoms(m[2])})
  }))
  if(species.length>12)throw Error('Maximum 12 species.')
  const elements=[...new Set(species.flatMap(s=>Object.keys(s.counts)))]
  const matrix=elements.map(e=>species.map(s=>(s.side?-1:1)*(s.counts[e]||0)))
  const delta=matrix.map(row=>row.reduce((v,c,i)=>v+c*species[i].n,0))
  const differences=Object.fromEntries(elements.map((e,i)=>[e,delta[i]]))
  const coeff=coefficients(matrix)
  const suggested=coeff?sides.map((_,side)=>species.map((s,i)=>s.side===side?
    (coeff[i]==='1'?'':coeff[i]+' ')+s.formula:null).filter(Boolean).join(' + ')).join(' → '):null
  return {balanced:delta.every(v=>v===0),differences,suggested,species}
}
const chemistry={atoms,molarMass,equation}
if(typeof module!=='undefined')module.exports=chemistry
