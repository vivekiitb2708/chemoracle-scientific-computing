'use strict'
/* The only straight-line calibration engine. No page code and no dependencies.
   line()      weighted or unweighted least squares for any x and y
   calibrate() standards to a calibration, with blanks at zero handled for weighting
   estimate()  one sample to a concentration with a confidence interval
   limits()    detection and quantitation limits
   Formulas, sources and a worked example are in METHODS.md. */
const calibration=(()=>{
  const sum=a=>a.reduce((s,v)=>s+v,0)
  const mean=a=>sum(a)/a.length
  const weightings={
    none:{label:'Unweighted',at:()=>1},
    '1/x':{label:'1/x weighting',at:x=>1/x},
    '1/x2':{label:'1/x² weighting',at:x=>1/(x*x)}
  }
  function finite(value,name){
    if(typeof value!=='number'||!Number.isFinite(value))throw Error('Enter a finite number for '+name+'.')
    return value
  }
  function line(x,y,weights){
    const n=x.length,w=weights||x.map(()=>1)
    const W=sum(w),xMean=sum(x.map((v,i)=>w[i]*v))/W,yMean=sum(y.map((v,i)=>w[i]*v))/W
    const dx=x.map(v=>v-xMean),dy=y.map(v=>v-yMean)
    const sxx=sum(dx.map((v,i)=>w[i]*v*v))
    if(n<3||new Set(x).size<3||Math.max(...dx)-Math.min(...dx)<=1e-12*Math.max(...x.map(Math.abs)))
      throw Error('Use at least three sufficiently distinct x values.')
    const slope=sum(dx.map((v,i)=>w[i]*v*dy[i]))/sxx
    const intercept=yMean-slope*xMean
    const fitted=dx.map(v=>yMean+slope*v)
    const residuals=y.map((v,i)=>v-fitted[i])
    const rss=sum(residuals.map((v,i)=>w[i]*v*v)),tss=sum(dy.map((v,i)=>w[i]*v*v))
    const df=n-2,s=Math.sqrt(rss/df)
    return {n,df,slope,intercept,fitted,residuals,rss,s,sumWeights:W,xMean,yMean,sxx,
      slopeSE:s/Math.sqrt(sxx),interceptSE:s*Math.sqrt(1/W+xMean*xMean/sxx),
      r2:new Set(y).size===1?null:1-rss/tss}
  }

  // Readings are printed to a few decimals. Scatter smaller than that rounding means nothing,
  // so nothing may treat the readings as more precise than their last printed digit.
  // Returns the variance of rounding: (last digit)² / 12.
  function rounding(values){
    const places=values.map(y=>{
      const m=String(y).match(/^-?\d*\.?(\d*)(?:e([+-]\d+))?$/)
      return m?m[1].length-Number(m[2]||0):0
    })
    return 10**(-2*Math.max(...places))/12
  }

  // Student t quantile from the regularized incomplete beta function.
  function logGamma(z){
    const c=[676.5203681218851,-1259.1392167224028,771.32342877765313,-176.61502916214059,
      12.507343278686905,-0.13857109526572012,9.9843695780195716e-6,1.5056327351493116e-7]
    if(z<0.5)return Math.log(Math.PI/Math.sin(Math.PI*z))-logGamma(1-z)
    z-=1
    const t=z+7.5
    return 0.5*Math.log(2*Math.PI)+(z+0.5)*Math.log(t)-t+Math.log(c.reduce((s,v,i)=>s+v/(z+i+1),0.99999999999980993))
  }
  function incompleteBeta(x,a,b){
    if(x<=0)return 0
    if(x>=1)return 1
    if(x>(a+1)/(a+b+2))return 1-incompleteBeta(1-x,b,a)
    const front=Math.exp(logGamma(a+b)-logGamma(a)-logGamma(b)+a*Math.log(x)+b*Math.log1p(-x))/a
    const guard=v=>Math.abs(v)<1e-300?1e-300:v
    let c=1,d=1/guard(1-(a+b)*x/(a+1)),f=d
    for(let m=1;m<=1000;m++){
      const even=m*(b-m)*x/((a+2*m-1)*(a+2*m))
      d=1/guard(1+even*d);c=guard(1+even/c);f*=d*c
      const odd=-(a+m)*(a+b+m)*x/((a+2*m)*(a+2*m+1))
      d=1/guard(1+odd*d);c=guard(1+odd/c)
      const step=d*c
      f*=step
      if(Math.abs(step-1)<1e-15)return front*f
    }
    throw Error('Could not calculate the confidence interval.')
  }
  // Chance of a value at least this far from zero (t), or at least this large (F).
  const tailT=(t,df)=>incompleteBeta(df/(df+t*t),df/2,0.5)
  const tailF=(f,df1,df2)=>incompleteBeta(df2/(df2+df1*f),df2/2,df1/2)
  function studentT(confidence,df){
    if(!(confidence>0&&confidence<1)||!Number.isInteger(df)||df<1)throw Error('Check the confidence level and number of standards.')
    const outside=t=>tailT(t,df)
    let lo=0,hi=1
    while(outside(hi)>1-confidence){hi*=2;if(hi>1e12)throw Error('Confidence level is too high.')}
    for(let i=0;i<200&&hi-lo>1e-14*hi;i++){
      const mid=(lo+hi)/2
      if(outside(mid)>1-confidence)lo=mid
      else hi=mid
    }
    return (lo+hi)/2
  }

  function calibrate({standards,weighting='none',unit='mg/L',confidence=0.95}){
    if(!Object.hasOwn(weightings,weighting))throw Error('Choose no weighting, 1/x or 1/x².')
    if(!Array.isArray(standards)||standards.length<3||standards.length>500)throw Error('Use 3–500 standards.')
    if(typeof unit!=='string'||!unit.trim()||unit.length>30)throw Error('Enter a concentration unit of up to 30 characters.')
    const rows=standards.map(({x,y,label},i)=>{
      finite(x,'the concentration of standard '+(i+1))
      finite(y,'the absorbance of standard '+(i+1))
      if(x<0)throw Error('Use nonnegative concentrations.')
      return {x,y,used:weighting==='none'||x>0,...(label?{label:String(label)}:{})}
    })
    const used=rows.filter(r=>r.used),x=used.map(r=>r.x)
    if(new Set(x).size<3)throw Error('Use at least three distinct concentrations'+(used.length<rows.length?' above zero for weighting.':'.'))
    const model=line(x,used.map(r=>r.y),x.map(weightings[weighting].at))
    if(!(model.slope>0))throw Error('Expected a positive calibration slope.')
    if(![model.slope,model.intercept,model.s,model.slopeSE,model.interceptSE].every(Number.isFinite))throw Error('Numerical range exceeded.')
    const t=studentT(confidence,model.df)
    const floor=rounding(used.map(r=>r.y))*model.sumWeights/model.n,sigma=Math.sqrt(Math.max(model.s**2,floor))
    const points=rows.map(r=>{
      const fitted=model.intercept+model.slope*r.x,readBack=(r.y-model.intercept)/model.slope
      return {...r,weight:r.used?weightings[weighting].at(r.x):0,fitted,residual:r.y-fitted,readBack,
        readBackError:r.x>0?readBack/r.x-1:null}
    })
    const {slope,intercept,slopeSE,interceptSE,r2,s,n,df,sumWeights,xMean,yMean,sxx}=model
    return {unit:unit.trim(),weighting,weightingLabel:weightings[weighting].label,confidence,t,
      slope,intercept,slopeSE,interceptSE,r2,s,sigma,limitedByRounding:sigma>s,n,df,sumWeights,xMean,yMean,sxx,
      low:Math.min(...x),high:Math.max(...x),points,zeroStandardsLeftOut:rows.length-used.length,
      // Above about 0.05 the slope is too uncertain for the interval formula to be trusted.
      slopeUncertainty:(t*sigma/Math.sqrt(sxx)/slope)**2}
  }
  function estimate(model,{id='',readings,dilution=1}){
    if(!Array.isArray(readings)||!readings.length||readings.length>100)throw Error('Enter 1–100 readings for each sample.')
    readings.forEach(v=>finite(v,'the sample absorbance'))
    finite(dilution,'the dilution factor')
    if(dilution<1)throw Error('Use a dilution factor of 1 or more.')
    const y=mean(readings),x=(y-model.intercept)/model.slope,concentration=x*dilution
    if(![x,concentration].every(Number.isFinite))throw Error('Numerical range exceeded.')
    const slack=1e-12*(model.high-model.low)
    const status=x<model.low-slack?'below':x>model.high+slack?'above':'in range'
    const result={id,readings:[...readings],dilution,absorbance:y,measured:x,concentration,status,interval:null}
    if(status!=='in range')return result
    const at=weightings[model.weighting].at(x)
    const se=model.sigma/model.slope*Math.sqrt(1/(at*readings.length)+1/model.sumWeights+(x-model.xMean)**2/model.sxx)
    const half=model.t*se*dilution
    return {...result,interval:{confidence:model.confidence,standardError:se*dilution,halfWidth:half,
      low:concentration-half,high:concentration+half,reliable:model.slopeUncertainty<=0.05}}
  }
  function limits(model,{basis='residual',blanks=[]}={}){
    let sigma
    if(basis==='residual'){
      if(model.weighting!=='none')throw Error('With weighting, use blank readings or the intercept for the limits.')
      sigma=model.sigma
    }else if(basis==='intercept')sigma=model.sigma*Math.sqrt(1/model.sumWeights+model.xMean**2/model.sxx)
    else if(basis==='blank'){
      if(!Array.isArray(blanks)||blanks.length<3)throw Error('Enter at least three blank readings.')
      blanks.forEach(v=>finite(v,'the blank absorbance'))
      const m=mean(blanks)
      sigma=Math.sqrt(Math.max(sum(blanks.map(v=>(v-m)**2))/(blanks.length-1),rounding(blanks)))
    }else throw Error('Choose residual, intercept or blank for the limits.')
    const lowest=Math.min(...model.points.filter(p=>p.x>0).map(p=>p.x))
    const detection=3.3*sigma/model.slope,quantitation=10*sigma/model.slope
    return {basis,sigma,detection,quantitation,lowestStandard:lowest,belowStandards:quantitation<lowest}
  }
  // A result and its range, both rounded to the decimal place of the two-figure range.
  function formatRange(value,half){
    if(!(half>0))return Number(value.toPrecision(5))+' ± 0'
    const two=Number(half.toPrecision(2)),places=Math.min(12,Math.max(0,1-Math.floor(Math.log10(two))))
    return value.toFixed(places)+' ± '+two.toFixed(places)
  }
  return {formatRange,rounding,line,calibrate,estimate,limits,studentT,tailT,tailF,weightings:Object.keys(weightings)}
})()
if(typeof module!=='undefined')module.exports=calibration
