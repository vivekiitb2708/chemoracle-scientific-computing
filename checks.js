'use strict'
/* Looks for problems in a calibration and names the most likely cause.
   Limits, sources and measured error rates are in METHODS.md.
   A pass means that this check found nothing. It does not show that a result is right. */
const calibrationChecks=(()=>{
  const engine=typeof module!=='undefined'?require('./calibration'):calibration
  const defaults={warningLevel:0.01,noteLevel:0.05,readBack:0.15,readBackLowest:0.20,wideRange:20,maxAbsorbance:null}
  const sum=a=>a.reduce((s,v)=>s+v,0)
  const mean=a=>sum(a)/a.length
  const figures=(v,n)=>String(Number(v.toPrecision(n)))
  const percent=v=>figures(100*v,2)+'%'

  function levelsOf(points){
    const map=new Map()
    points.forEach((p,i)=>{if(!map.has(p.x))map.set(p.x,[]);map.get(p.x).push({...p,row:i+1})})
    return [...map].sort((a,b)=>a[0]-b[0]).map(([x,items])=>({x,items,mean:mean(items.map(p=>p.y))}))
  }

  // Readings are printed to a few decimals. Scatter smaller than that rounding means nothing,
  // so no check may treat the readings as more precise than their last printed digit.
  function rounding(points){
    const places=points.map(({y})=>{
      const m=String(y).match(/^-?\d*\.?(\d*)(?:e([+-]\d+))?$/)
      return m?m[1].length-Number(m[2]||0):0
    })
    return 10**(-2*Math.max(...places))/12
  }

  // Is a curve a clearly better fit than the line? Adds one squared term and tests it.
  function curvature(model){
    const used=model.points.filter(p=>p.used),df=used.length-3
    if(df<1)return null
    const scale=model.high,w=used.map(p=>p.weight),u=used.map(p=>p.x/scale)
    const square=engine.line(u,u.map(v=>v*v),w)
    const q=square.residuals,sqq=sum(q.map((v,i)=>w[i]*v*v))
    if(!(sqq>1e-12*sum(w)))return null
    const bend=sum(q.map((v,i)=>w[i]*v*used[i].y))/sqq
    const rss=sum(used.map(p=>p.weight*p.residual**2)),explained=bend*bend*sqq
    const signal=sum(used.map(p=>p.weight*(p.y-model.yMean)**2))
    if(rss<=1e-22*signal)return {p:1,df,difference:0}
    const floor=rounding(model.points)*mean(w)
    const left=Math.max(rss-explained,floor*df,1e-22*signal),p=engine.tailT(Math.sqrt(explained/(left/df)),df)
    // Largest relative difference between results read from the curve and from the line.
    const lowest=Math.min(...used.filter(v=>v.x>0).map(v=>v.x))
    let difference=0
    for(let i=0;i<=200;i++){
      const x=lowest+(model.high-lowest)*i/200,v=x/scale
      const gap=bend*(v*v-square.intercept-square.slope*v)
      difference=Math.max(difference,Math.abs(gap/model.slope/x))
    }
    return {p,df,difference}
  }

  // Does one reading stand apart from a line through the others? Adjusted for the number of readings.
  function outlier(model){
    const used=model.points.map((p,i)=>({...p,row:i+1})).filter(p=>p.used),n=used.length,df=n-3
    if(df<1)return null
    const rss=sum(used.map(p=>p.weight*p.residual**2)),signal=sum(used.map(p=>p.weight*(p.y-model.yMean)**2))
    if(rss<=1e-22*signal)return {p:1}
    const floor=rounding(model.points)
    let worst=null
    for(const p of used){
      const leverage=p.weight*(1/model.sumWeights+(p.x-model.xMean)**2/model.sxx)
      if(1-leverage<1e-9)continue
      const own=p.weight*p.residual**2/(1-leverage),rest=Math.max((rss-own)/df,floor*p.weight,1e-22*signal)
      const t=Math.sqrt(own/rest)
      if(!worst||t>worst.t)worst={t,point:p}
    }
    return worst&&{...worst,df,p:Math.min(1,n*engine.tailT(worst.t,df))}
  }

  function readBack(model,o){
    const used=model.points.filter(p=>p.used&&p.x>0),lowest=Math.min(...used.map(p=>p.x))
    return levelsOf(used).map(l=>({x:l.x,found:(l.mean-model.intercept)/model.slope,limit:l.x===lowest?o.readBackLowest:o.readBack}))
      .map(l=>({...l,error:l.found/l.x-1})).map(l=>({...l,failed:Math.abs(l.error)>l.limit}))
  }

  // Compare two descriptions of the scatter: constant, or growing with concentration.
  function betterWeighting(model,o){
    if(model.weighting!=='none')return null
    const above=model.points.filter(p=>p.x>0),xs=above.map(p=>p.x)
    if(new Set(xs).size<4||Math.max(...xs)/Math.min(...xs)<o.wideRange)return null
    const standards=above.map(({x,y})=>({x,y})),n=above.length
    const fitWith=weighting=>{try{return engine.calibrate({standards,weighting,unit:model.unit,confidence:model.confidence})}catch{return null}}
    const floor=rounding(model.points)
    const likelihood=m=>-n/2*Math.log(Math.max(sum(m.points.map(p=>p.weight*p.residual**2))/n,floor*mean(m.points.map(p=>p.weight))))+sum(m.points.map(p=>Math.log(p.weight)))/2
    const plain=fitWith('none')
    if(!plain)return null
    if(plain.s**2*plain.df<=1e-22*sum(plain.points.map(p=>(p.y-plain.yMean)**2)))return null
    const poor=readBack(model,o).some(l=>l.failed)
    // Without a failed read-back, ask for strong evidence: about 50 to 1.
    const gain=m=>likelihood(m)-likelihood(plain),needed=poor?0:4
    const options=['1/x2','1/x'].map(weighting=>({weighting,m:fitWith(weighting)}))
      .filter(v=>v.m&&!readBack(v.m,o).some(l=>l.failed)&&gain(v.m)>needed)
      .sort((a,b)=>gain(b.m)-gain(a.m))
    return options.length?{weighting:options[0].weighting,label:options[0].m.weightingLabel,poor}:null
  }

  // Compare scatter at the lowest and highest levels that have three or more readings.
  function scatter(model){
    const levels=levelsOf(model.points.filter(p=>p.used)).filter(l=>l.items.length>=3)
    if(levels.length<2)return null
    const floor=rounding(model.points)
    const variance=l=>Math.max(sum(l.items.map(p=>(p.y-l.mean)**2))/(l.items.length-1),floor)*l.items[0].weight
    const low=levels[0],high=levels[levels.length-1],ratio=variance(high)/variance(low)
    return {p:engine.tailF(ratio,high.items.length-1,low.items.length-1),low:low.x,high:high.x,ratio:Math.sqrt(ratio)}
  }

  function review({model,samples=[],limits=null,options={}}){
    const o={...defaults,...options},unit=model.unit,found=[]
    if(o.maxAbsorbance!==null&&!(Number.isFinite(o.maxAbsorbance)&&o.maxAbsorbance>0))throw Error('Enter a positive absorbance limit, or leave it empty.')
    const add=(id,title,level,message,extra={})=>found.push({id,title,level,message,...extra})
    const amount=v=>figures(v,3)+' '+unit
    const used=model.points.filter(p=>p.used),levels=levelsOf(used),all=levelsOf(model.points)
    const after='Not judged until the problem above is settled.'
    let cause=null
    const warn=(id,title,message,extra)=>{cause=id;add(id,title,'warning',message,extra)}

    const zero=all.find(l=>l.x===0),first=all.find(l=>l.x>0)
    if(!zero)add('blank','Zero standard','note','There is no zero standard. The checks cannot show whether the blank is clean.')
    else if(zero.mean>=first.mean)warn('blank','Zero standard',`The zero standard reads as high as the ${amount(first.x)} standard. Check the blank and the order of the standards. The lowest standard may also be too weak to measure.`)
    else add('blank','Zero standard','pass','The zero standard reads below the lowest standard.')

    const better=cause?null:betterWeighting(model,o)
    if(cause)add('weighting','Weighting','skipped',after)
    else if(better)warn('weighting','Weighting',`${better.poor?'Low standards read back badly, and the':'The'} scatter grows with concentration. Compare ${better.label} before reporting.`,{suggested:better.weighting})
    else if(model.weighting==='none'&&model.high/first.x<o.wideRange)add('weighting','Weighting','skipped',`The standards span less than ${o.wideRange} times, so weighting was not tested.`)
    else add('weighting','Weighting','pass',model.weighting==='none'?'No sign that weighting is needed.':model.weightingLabel+' was chosen by the user.'+(model.zeroStandardsLeftOut?` ${model.zeroStandardsLeftOut} zero standard${model.zeroStandardsLeftOut>1?'s were':' was'} left out.`:''))

    const curve=curvature(model),odd=outlier(model)
    const curveTitle='Straight line',oddTitle='Suspicious standard'
    if(cause){add('curve',curveTitle,'skipped',after);add('standard',oddTitle,'skipped',after)}
    else{
      const curveWorse=curve&&curve.p<o.warningLevel&&curve.p<=(odd?odd.p:1),oddWorse=!curveWorse&&odd&&odd.p<o.warningLevel
      const name=odd&&odd.point&&`${amount(odd.point.x)} standard (row ${odd.point.row})`
      const read=odd&&odd.point&&`It reads back as ${amount(odd.point.readBack)}.`
      const bend=curve&&`from the line by up to ${percent(curve.difference)}`
      if(curveWorse)warn('curve',curveTitle,`The standards bend away from a straight line. A curve through them differs ${bend}. Use a narrower range or a curved method.`,{p:curve.p,difference:curve.difference})
      else if(oddWorse)add('curve',curveTitle,'skipped',after)
      else if(!curve)add('curve',curveTitle,'note','There are too few readings to test for a curve. Use at least four standards.')
      else if(curve.p<o.noteLevel)add('curve',curveTitle,'note',`There is a weak sign of a curve, which differs ${bend}. Look at the residual graph.`,{p:curve.p,difference:curve.difference})
      else add('curve',curveTitle,'pass','No sign of a curve.',{p:curve.p})
      if(oddWorse)warn('standard',oddTitle,`The ${name} does not fit the others. ${read} Check the entry and the solution. It has not been removed.`,{p:odd.p,row:odd.point.row})
      else if(curveWorse)add('standard',oddTitle,'skipped',after)
      else if(!odd)add('standard',oddTitle,'note','There are too few readings to test for a suspicious standard. Use at least four standards.')
      else if(odd.p<o.noteLevel)add('standard',oddTitle,'note',`The ${name} fits less well than the others. ${read}`,{p:odd.p,row:odd.point.row})
      else add('standard',oddTitle,'pass','No standard stands apart from the others.',{p:odd.p})
    }

    if(cause)add('readback','Read-back','skipped',after)
    else{
      const back=readBack(model,o),bad=back.filter(l=>l.failed).sort((a,b)=>Math.abs(b.error)-Math.abs(a.error))[0]
      if(bad)warn('readback','Read-back',`The ${amount(bad.x)} standard reads back as ${amount(bad.found)}, outside the ${percent(bad.limit)} limit. Do not report samples near it.`,{x:bad.x,error:bad.error})
      else add('readback','Read-back','pass',`All standards read back within ${percent(Math.max(...back.map(l=>Math.abs(l.error))))} of their stated value.`)
    }
    if(cause)add('slope','Slope','skipped',after)
    else if(model.slopeUncertainty>0.05)warn('slope','Slope','The slope is too uncertain for the 95% interval to be trusted. Add standards or readings.')
    else add('slope','Slope','pass','The slope is known well enough for the 95% interval.')

    if(levels.length<5)add('levels','Number of standards','note',`There are ${levels.length} different concentrations. Use at least five to judge a straight line.`)
    else add('levels','Number of standards','pass',`There are ${levels.length} different concentrations.`)
    const fewest=Math.min(...levels.map(l=>l.items.length)),spread=scatter(model)
    if(fewest<3)add('readings','Readings per standard','note','Some standards have fewer than three readings. Mild curves can be missed. Use three.')
    else add('readings','Readings per standard','pass','Every standard has at least three readings.')
    if(cause)add('scatter','Even scatter','skipped',after)
    else if(!spread)add('scatter','Even scatter','skipped','Needs at least three readings at two or more standards.')
    else if(spread.p<o.noteLevel)add('scatter','Even scatter','note',`Readings at ${amount(spread.high)} scatter more than at ${amount(spread.low)}${model.weighting==='none'?'. Consider weighting.':', even after weighting.'}`,{p:spread.p})
    else add('scatter','Even scatter','pass','No sign that scatter grows with concentration.',{p:spread.p})

    if(o.maxAbsorbance!==null){
      const top=Math.max(...used.map(p=>p.y))
      if(top>o.maxAbsorbance)add('absorbance','High absorbance','warning',`A standard reads ${figures(top,4)}, above your limit of ${o.maxAbsorbance}.`)
      else add('absorbance','High absorbance','pass',`All standards read at or below your limit of ${o.maxAbsorbance}.`)
    }else add('absorbance','High absorbance','skipped','No absorbance limit was entered.')
    if(limits){
      if(cause)add('limits','Quantitation limit','skipped',after)
      else if(limits.belowStandards)add('limits','Quantitation limit','note',`${figures(limits.quantitation,2)} ${unit} lies below the lowest standard, so it is an estimate.`)
      else add('limits','Quantitation limit','pass','The limit lies inside the range of the standards.')
    }

    const problems=found.filter(c=>c.level==='warning')
    const results=samples.map(s=>{
      const reasons=[]
      if(s.status!=='in range')return {id:s.id,verdict:'withheld',reasons:[s.status==='above'?'Reads above the top standard. Dilute further and measure again.':'Reads below the lowest standard. Use a less diluted sample or lower standards.']}
      if(o.maxAbsorbance!==null&&s.absorbance>o.maxAbsorbance)reasons.push(`Absorbance is above your limit of ${o.maxAbsorbance}.`)
      if(limits&&!cause&&s.measured<limits.quantitation)reasons.push(s.measured<limits.detection?'Below the detection limit. Do not report a value.':'Below the quantitation limit. Do not report an exact value.')
      reasons.push(...problems.map(c=>c.message))
      return {id:s.id,verdict:reasons.length?'review':'no problem found',reasons}
    })
    return {checks:found,main:problems.length?problems[0]:null,samples:results,options:o}
  }
  return {review,defaults}
})()
if(typeof module!=='undefined')module.exports=calibrationChecks
