function number(s){
 if(!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(String(s).trim())||!Number.isFinite(+s))throw Error('Enter finite decimal values in every field.')
 return +s
}
function fit(csv,reading,dilution){
 const lines=csv.trim().split(/\r?\n/)
 if(lines[0].trim()==='mg_L,absorbance')lines.shift()
 if(lines.length<3||lines.length>500)throw Error('Use 3–500 standards.')
 const rows=lines.map((line,i)=>{
  const pair=line.split(',')
  if(pair.length!==2)throw Error('Check the two columns in row '+(i+1))
  return pair.map(number)
 })
 const a=number(reading),d=number(dilution)
 if(d<1||rows.some(([x])=>x<0))throw Error('Use nonnegative concentrations and a dilution factor ≥ 1.')
 const xs=rows.map(r=>r[0]),lo=Math.min(...xs),hi=Math.max(...xs)
 if(new Set(xs).size<3)throw Error('Use at least three distinct concentrations.')
 const sum=f=>rows.reduce((s,[x,y])=>s+f(x,y),0)
 const n=rows.length,X=sum(x=>x)/n,Y=sum((x,y)=>y)/n
 const m=sum((x,y)=>(x-X)*(y-Y))/sum(x=>(x-X)**2),b=Y-m*X
 if(!(m>0))throw Error('Expected a positive calibration slope.')
 const residuals=rows.map(([x,y])=>y-(m*x+b))
 const rss=residuals.reduce((s,v)=>s+v*v,0)
 const r2=1-rss/sum((x,y)=>(y-Y)**2),c=(a-b)/m,original=c*d
 if(![r2,m,b,original].every(Number.isFinite))throw Error('Numerical range exceeded.')
 return {rows,m,b,r2,residuals,lo,hi,a,d,c,original,outside:c<lo-1e-12*(hi-lo)||c>hi+1e-12*(hi-lo)}
}
if(typeof module!=='undefined')module.exports=fit
