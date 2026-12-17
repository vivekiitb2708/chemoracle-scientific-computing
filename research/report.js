'use strict'
const spectrumAPI=typeof module==='undefined'?{processSpectrum,techniques}:require('./spectra')
const reviewer=typeof module==='undefined'?reviewText:require('./review').reviewText
const escapeHTML=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const pretty=v=>String(Number(v.toPrecision(6)))
function compileProject(input){
  if(!input||input.version!=='0.9')throw Error('Open a v0.9 ChemReport JSON file.')
  const {title,author,notes,manuscript,csv,settings,source}=input
  for(const [s,max] of [[title,140],[author,100],[notes,5000],[manuscript,50000],[csv,500000]]){
    if(typeof s!=='string'||s.length>max)throw Error('Check project text and size limits.')
  }
  if(!title.trim()||(!csv.trim()&&!manuscript.trim()))throw Error('Supply a title and at least one spectrum or manuscript.')
  if(!['Synthetic example','User input','Edited example'].includes(source))throw Error('Invalid source label.')
  const spectrum=csv.trim()?spectrumAPI.processSpectrum(csv,settings):null
  const review=manuscript.trim()?reviewer(manuscript,spectrum):null
  return {version:'0.9',title,author,notes,manuscript,csv,source,settings:spectrum?.settings||null,spectrum,review}
}
function spectraSVG(s){
  const [name,xLabel,rawLabel]=spectrumAPI.techniques[s.settings.mode]
  const x=s.x, a=x[0],b=x[x.length-1]
  const values=s.traces.flatMap(t=>t.signal)
  const low=Math.min(...values), high=Math.max(...values)
  const X=v=>112+710*(s.settings.mode==='ir'?b-v:v-a)/(b-a)
  const Y=v=>low===high?198:338-278*(v-low)/(high-low)
  const parts=['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 910 416" role="img" aria-label="'+name+' spectrum with candidate maxima" font-family="Arial,sans-serif" font-size="15" fill="#173949"><rect width="910" height="416" fill="#f7fbfa"/>']
  const label=(p,q,text,align='middle')=>parts.push('<text x="'+p+'" y="'+q+'" text-anchor="'+align+'">'+escapeHTML(text)+'</text>')
  label(24,29,name+' · '+(s.settings.normalize?'Normalized signal':rawLabel),'start')
  for(let i=0;i<=5;i++){
    const v=a+(b-a)*i/5, y=low+(high-low)*i/5
    const px=X(v),py=Y(y)
    parts.push('<path d="M'+px+' 60V338 M112 '+py+'H822" stroke="#d5e5e4"/>')
    label(px,364,pretty(v))
    if(low!==high||!i)label(101,py+5,pretty(y),'end')
  }
  label(462,399,xLabel)
  s.traces.forEach((t,j)=>{
    const color=j?'#ba4c20':'#006b83'
    const coords=t.signal.map((v,i)=>X(x[i]).toFixed(2)+','+Y(v).toFixed(2)).join(' ')
    parts.push('<polyline fill="none" stroke="'+color+'" stroke-width="2.5" points="'+coords+'"/>')
    const legend=648+100*j
    parts.push('<path stroke="'+color+'" stroke-width="3" d="M'+legend+' 24h30"/>')
    label(legend+44,29,t.id)
    for(const peak of t.peaks)parts.push('<circle fill="'+color+'" stroke="white" cx="'+X(peak.x)+'" cy="'+Y(peak.height)+'" r="4"><title>'+t.id+' · '+peak.x+' · '+pretty(peak.height)+'</title></circle>')
  })
  return parts.join('')+'</svg>'
}
function methodText(s){
  const o=s.settings
  return [spectrumAPI.techniques[o.mode][0],s.x.length+' points per trace',
    o.baseline?'linear endpoint subtraction':'no baseline subtraction',
    o.windowSize===1?'no smoothing':o.windowSize+'-point centered mean, truncated edges',
    o.normalize?'independent min–max scaling':'original signal units',
    'peak cutoff '+o.threshold+'% of each processed range above minimum'].join(' · ')
}
function findingsHTML(r){
  return r.findings.map(f=>'<article><strong>'+f.level+' · '+f.rule+' · '+(f.line?'Line '+f.line:'Document')+'</strong><p>'+escapeHTML(f.quote)+'</p>'+escapeHTML(f.advice)+'</article>').join('')+
    r.matches.map(m=>'<article><strong>Consistent · '+m.rule+' · Line '+m.line+'</strong><p>'+escapeHTML(m.detail)+'</p></article>').join('')
}
function peakTable(s){
  return '<table><thead><tr><th>Trace</th><th>'+spectrumAPI.techniques[s.settings.mode][1]+'</th><th>Processed height</th></tr></thead><tbody>'+
    s.traces.map(t=>t.peaks.map(p=>'<tr><td>'+t.id+'</td><td>'+p.x+'</td><td>'+pretty(p.height)+'</td></tr>').join('')).join('')+'</tbody></table>'
}
function reportBody(p){
  const s=p.spectrum,r=p.review
  let out='<small>CHEMORACLE · 0.9 · '+escapeHTML(p.source)+'</small><h1>'+escapeHTML(p.title)+'</h1><p>Prepared by '+escapeHTML(p.author.trim()||'Unspecified')+'</p>'
  if(s){
    const total=s.traces.reduce((n,t)=>n+t.peaks.length,0)
    out+='<h2>01 · Spectral analysis</h2><p>'+methodText(s)+'</p>'+spectraSVG(s)+'<p>'+total+' candidate maxima. Peak positions are sampled coordinates. Processing may shift or remove peaks.</p>'+(total?peakTable(s):'')
  }
  if(r){
    out+='<h2>02 · Manuscript screening</h2><p>'+r.findings.length+' items to review · '+r.matches.length+' consistent annotated claims. Only explicit PEAK and AUDIT lines receive numerical checks.</p>'+findingsHTML(r)
  }
  out+='<h2>03 · Reviewer notes</h2><pre>'+escapeHTML(p.notes.trim()||'No reviewer notes supplied.')+'</pre><p>Exploratory rule-based output. No chemical identification, reference authentication or independent scientific approval. Check the original data before use.</p>'
  if(r)out+='<h2>Appendix · Submitted text</h2><pre>'+escapeHTML(p.manuscript.split(/\r?\n/).map((line,i)=>(i+1)+'  '+line).join('\n'))+'</pre>'
  return out
}
const reportStyle='body{margin:auto;max-width:900px;padding:5%;font:16px/1.55 system-ui;color:#17384a}h2{margin-top:32px}small,strong{color:#00695e}article{padding:12px 0;border-top:1px solid #c2d5dd}table{border-collapse:collapse;width:100%}th,td{text-align:left;padding:8px;border-bottom:1px solid #c2d5dd}svg{width:100%}pre{white-space:pre-wrap;font:14px/1.6 monospace}*{overflow-wrap:anywhere}article,svg,tr{break-inside:avoid}'
function standalone(p){
  return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+escapeHTML(p.title)+'</title><style>'+reportStyle+'</style><body>'+reportBody(p)+'</body></html>'
}
if(typeof module!=='undefined')module.exports={compileProject,standalone,reportBody,spectraSVG}
