'use strict'
const techniques = {
  uv: ['UV–Vis','Wavelength (nm)','Absorbance'],
  ir: ['FTIR','Wavenumber (cm⁻¹)','Absorbance'],
  raman: ['Raman','Raman shift (cm⁻¹)','Intensity (a.u.)']
}
function parseSpectrum(text) {
  if(typeof text!=='string'||text.length>500000)throw Error('Use at most 500,000 characters.')
  const lines=text.trim().split(/\r?\n/)
  if(/^x[,\t]A([,\t]B)?$/i.test(lines[0]))lines.shift()
  if(lines.length<5||lines.length>5000)throw Error('Use 5–5,000 points. Optional header: x,A or x,A,B.')
  const rows=lines.map((line,i)=>{
    const parts=line.split(/[,\t]/).map(s=>s.trim())
    if(![2,3].includes(parts.length)||parts.some(s=>!/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i.test(s)
      || Math.abs(+s)>1e12 || (Math.abs(+s)<1e-12 && /[1-9]/.test(s.split(/e/i)[0]))))
      throw Error('Check numeric fields at data row '+(i+1)+'.')
    return parts.map(Number)
  })
  const ascending=rows[1][0]>rows[0][0]
  if(rows.some((row,i)=>row.length!==rows[0].length||i>0&&(ascending?row[0]<=rows[i-1][0]:row[0]>=rows[i-1][0])))
    throw Error('Keep columns consistent and coordinates strictly increasing or decreasing.')
  return ascending?rows:rows.reverse()
}
function processSpectrum(text,settings) {
  const {mode,windowSize,baseline,normalize,threshold}=settings
  if(!Object.hasOwn(techniques,mode)||![1,3,5,7,9].includes(windowSize)||
    !Number.isFinite(threshold)||threshold<0||threshold>100||
    typeof baseline!=='boolean'||typeof normalize!=='boolean')throw Error('Check preprocessing settings.')
  const rows=parseSpectrum(text), x=rows.map(row=>row[0]), n=x.length
  if(mode!=='raman'&&x[0]<=0)throw Error('Use positive wavelength or wavenumber.')
  if(windowSize>n)throw Error('Window exceeds sample count.')
  const step=(x[n-1]-x[0])/(n-1)
  if(windowSize>1&&x.some((v,i)=>i&&Math.abs(v-x[i-1]-step)>step*0.001))
    throw Error('Moving averages require a uniform grid within 0.1%. Turn smoothing off.')
  const traces=rows[0].slice(1).map((_,j)=>{
    const raw=rows.map(r=>r[j+1])
    const adjusted=raw.map((v,i)=>baseline?v-(raw[0]+(raw[n-1]-raw[0])*(x[i]-x[0])/(x[n-1]-x[0])):v)
    const radius=(windowSize-1)/2
    const smooth=adjusted.map((v,i)=>{
      const points=adjusted.slice(Math.max(0,i-radius),i+radius+1)
      return points.reduce((a,b)=>a+b,0)/points.length
    })
    const lo=Math.min(...smooth),hi=Math.max(...smooth),range=hi-lo
    const flat=range<=Math.max(...raw.map(Math.abs))*1e-12
    if(flat&&normalize)throw Error('Cannot normalize a constant or nearly flat trace. Turn normalization off.')
    const signal=smooth.map(v=>normalize?(v-lo)/range:v)
    const peaks=[]
    if(!flat)for(let i=1;i<n-1;i++){
      let end=i
      while(end<n-1&&smooth[end+1]===smooth[i])end++
      if(end<n-1&&smooth[i]>smooth[i-1]&&smooth[end]>smooth[end+1]&&
          smooth[i]>=lo+range*threshold/100){
        const k=Math.floor((i+end)/2)
        peaks.push({x:x[k],height:signal[k],index:k})
      }
      i=end
    }
    return {id:'AB'[j],raw,signal,peaks}
  })
  return {x,traces,settings:{mode,windowSize,baseline,normalize,threshold}}
}
function traceCSV(result){
  const {x,traces}=result
  return [['x',...traces.flatMap(t=>[t.id+'_raw',t.id+'_processed'])].join(','),
    ...x.map((v,i)=>[v,...traces.flatMap(t=>[t.raw[i],t.signal[i]])].join(','))].join('\n')+'\n'
}
if(typeof module!=='undefined')module.exports={processSpectrum,traceCSV,techniques}
