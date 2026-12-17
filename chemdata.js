'use strict'
const modes = {
  regression: ['Linear fit','x,y','1,2.1\n2,3.9\n3,6.2\n4,7.8\n5,10.1'],
  kinetics: ['Reaction order','time_s,mol_L','0,1\n10,0.71\n20,0.50\n30,0.36\n40,0.25\n50,0.18'],
  arrhenius: ['Arrhenius','temperature_K,k_s-1','280,0.012\n290,0.025\n300,0.05\n310,0.095\n320,0.17'],
  recovery: ['Precision & recovery','reference_mg_L,found_mg_L','10,9.8\n10,10.1\n10,9.9\n10,10.2']
}
const sum = a => a.reduce((s,x)=>s+x,0)
const mean = a => sum(a)/a.length
const ss = a => sum(a.map(v=>v*v))
function parseSeries(mode,text) {
  if(!Object.hasOwn(modes,mode)) throw Error('Choose a method.')
  const lines=text.trim().split(/\r?\n/)
  if(lines[0].trim()===modes[mode][1]) lines.shift()
  if(lines.length<3||lines.length>500) throw Error('Use 3–500 rows.')
  return lines.map((line,i)=>{
    const fields=line.split(/,|\t/).map(s=>s.trim())
    if(fields.length!==2 || fields.some(s=>!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(s) ||
      Math.abs(+s)>1e12 || (Math.abs(+s)<1e-12 && /[1-9]/.test(s.split(/e/i)[0]))))
      throw Error('Check data row '+(i+1)+'. Use two decimal values (0 or magnitude 1e−12 to 1e12).')
    return fields.map(Number)
  })
}
function linear(x,y) {
  const X=mean(x), Y=mean(y), dx=x.map(v=>v-X), dy=y.map(v=>v-Y)
  if(new Set(x).size<3 || Math.max(...dx)-Math.min(...dx)<=1e-12*Math.max(...x.map(Math.abs)))
    throw Error('Use at least three sufficiently distinct x values.')
  const slope=sum(dx.map((v,i)=>v*dy[i]))/ss(dx)
  const predicted=dx.map(v=>Y+slope*v)
  const residuals=y.map((v,i)=>v-predicted[i])
  const rss=ss(residuals)
  return {predicted,residuals,metrics:{Slope:slope,Intercept:Y-slope*X,
    'Slope SE':Math.sqrt(rss/(x.length-2)/ss(dx)),
    'R²':new Set(y).size===1?null:1-rss/ss(dy),'RMSE':Math.sqrt(rss/x.length)}}
}
function analyse(mode,text) {
  const rows=parseSeries(mode,text).sort((a,b)=>a[0]-b[0])
  let x=rows.map(r=>r[0]),y=rows.map(r=>r[1])
  const base={version:'0.4',mode,columns:modes[mode][1],rows}
  if(mode!=='regression' && y.some(v=>v<=0)) throw Error('Column two must be positive.')
  if(mode==='recovery'){
    if(new Set(x).size!==1||x[0]<=0) throw Error('Use one positive reference level for all replicates.')
    const avg=mean(y), sd=Math.sqrt(ss(y.map(v=>v-avg))/(y.length-1))
    return {...base,x:x.map((_,i)=>i+1),y,axes:['Replicate','Found (mg/L)'],predicted:x,
      residuals:y.map(v=>v-x[0]),metrics:{'Mean (mg/L)':avg,'Sample SD (mg/L)':sd,
        'RSD (%)':100*sd/avg,'Recovery (%)':100*avg/x[0]},
      note:'Line = known reference. Residuals show bias against that value. Use independent replicate measurements.'}
  }
  if(mode==='kinetics'){
    if(x[0]<0) throw Error('Time must be nonnegative.')
    const candidates=[0,1,2].map(order=>{
      const transform=[c=>c,c=>Math.log(c),c=>1/c][order]
      const {metrics:m,predicted:p}=linear(x,y.map(transform))
      const k=order===2?m.Slope:-m.Slope
      const predicted=p.map([v=>v,v=>Math.exp(v),v=>1/v][order])
      if(k<=0 || (m.Intercept<=0 && order!==1) || predicted.some(v=>!Number.isFinite(v)||v<=0||v>1e100))
        return {order,excluded:true}
      const residuals=y.map((v,i)=>v-predicted[i])
      return {order,k,unit:['mol/L/s','1/s','L/mol/s'][order],predicted,residuals,rmse:Math.sqrt(ss(residuals)/x.length)}
    })
    const best=candidates.filter(c=>!c.excluded).sort((a,b)=>a.rmse-b.rmse)[0]
    if(!best || new Set(y).size===1) throw Error('No valid decay fit. Check time and concentration.')
    return {...base,x,y,axes:['Time (s)','Concentration (mol/L)'],candidates,
      predicted:best.predicted,residuals:best.residuals,
      metrics:{'Lowest RMSE order':best.order,['k ('+best.unit+')']:best.k,'RMSE (mol/L)':best.rmse},
      note:'Transformed fits compared on the concentration scale. A lower error alone cannot establish a mechanism.'}
  }
  const arr=mode==='arrhenius'
  if(arr){
    if(x.some(t=>t<=0)) throw Error('Use absolute temperature above zero.')
    x=x.map(t=>1/t)
    y=y.map(Math.log)
  }
  const fit=linear(x,y)
  if(arr){
    fit.metrics['Ea (kJ/mol)']=-8.314462618*fit.metrics.Slope/1000
    fit.metrics['Ea SE (kJ/mol)']=8.314462618*fit.metrics['Slope SE']/1000
  }
  return {...base,x,y,...fit,axes:arr?['1/T (K⁻¹)','ln(k / s⁻¹)']:['x','y'],
    note:arr?'Natural log of first-order rate constants. Assume one regime across temperatures.':'Unweighted least squares. Check for curvature, drift and changing residual spread.'}
}
if(typeof module!=='undefined') module.exports={analyse,modes}
