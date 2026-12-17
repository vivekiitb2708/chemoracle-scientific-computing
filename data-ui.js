'use strict'
const el=id=>document.getElementById(id)
const fmt=v=>v===null?'Undefined':String(+v.toPrecision(5))
let current, generation=0

function plot(r){
  const extent=a=>[Math.min(...a),Math.max(...a)]
  const [left,right]=extent(r.x)
  const X=v=>105+555*(v-left)/(right-left)
  const [lo,hi]=extent([...r.y,...r.predicted])
  const Y=v=>hi===lo?145:245-190*(v-lo)/(hi-lo)
  const span=Math.max(...r.residuals.map(Math.abs))||1
  const R=v=>345-39*v/span
  let s='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 700 450" role="img" aria-label="Observed data, fitted or reference line and residuals" font-family="sans-serif" font-size="15" fill="#163948"><rect width="700" height="450" fill="#fafdfc"/>'
  const label=(x,y,v,anchor='middle')=>s+='<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'">'+v+'</text>'
  const line=(x,y,u,v)=>s+='<path stroke="#c9dcdc" d="M'+x+' '+y+' L'+u+' '+v+'"/>'
  const tick=v=>String(+v.toPrecision(4))
  label(20,27,r.axes[1],'start')
  label(665,27,'● Observed     ━ '+(r.mode==='recovery'?'Reference':'Fit'),'end')
  for(let i=0;i<=4;i++){
    const x=105+555*i/4
    line(x,55,x,384)
    label(x,411,tick(left+(right-left)*i/4))
    if(hi!==lo||i===2){
      const y=245-190*i/4
      line(105,y,660,y)
      label(95,y+5,tick(lo+(hi-lo)*i/4),'end')
    }
  }
  label(382,438,r.axes[0])
  label(20,282,'Residuals · observed − '+(r.mode==='recovery'?'reference':'fitted'),'start')
  for(const v of [-span,0,span]){
    line(105,R(v),660,R(v))
    label(95,R(v)+5,tick(v),'end')
  }
  const points=r.predicted.map((v,i)=>X(r.x[i])+','+Y(v)).join(' ')
  s+='<polyline points="'+points+'" stroke="#038976" fill="none" stroke-width="3"/>'
  r.x.forEach((x,i)=>{
    for(const y of [Y(r.y[i]),R(r.residuals[i])])
      s+='<circle cx="'+X(x)+'" cy="'+y+'" r="4" fill="#234587" stroke="white"/>'
  })
  return s+'</svg>'
}
function render(source){
  generation++
  current=null
  el('report').hidden=true
  el('source').textContent=source
  const mode=el('method').value
  el('title').textContent=modes[mode][0]
  el('error').textContent=''
  try{
    const r=analyse(mode,el('series').value)
    current={...r,source}
    el('stats').innerHTML=Object.entries(r.metrics).map(([k,v])=>'<div>'+k+'<b>'+fmt(v)+'</b></div>').join('')
    el('graph').innerHTML=plot(r)
    el('note').textContent=r.note
    el('comparison').textContent=(r.candidates||[]).map(c=>'Order '+c.order+' · '+(c.excluded?'Excluded':'k = '+fmt(c.k)+' '+c.unit+' · RMSE = '+fmt(c.rmse)+' mol/L')).join('\n')
    el('table').textContent=r.columns+',residual (plot units)\n'+r.rows.map((row,i)=>row.join(',')+','+fmt(r.residuals[i])).join('\n')
    el('report').hidden=false
  }catch(e){el('error').textContent=e.message}
}
function demo(){
  const [,header,data]=modes[el('method').value]
  el('columns').textContent=header
  el('series').value=data
  el('file').value=''
  render('SYNTHETIC EXAMPLE')
}
for(const [key,[title]] of Object.entries(modes)) el('method').add(new Option(title,key))
el('method').value='kinetics'
el('method').onchange=el('reset').onclick=demo
el('series').oninput=()=>render('EDITED INPUT')
el('file').onchange=async event=>{
  const file=event.target.files[0]
  if(!file)return
  render('READING FILE')
  const token=generation
  current=null
  el('report').hidden=true
  try{
    if(file.size>100000)throw Error('Choose a file up to 100 KB.')
    const data=await file.text()
    if(token!==generation)return
    el('series').value=data
    render('IMPORTED DATA')
  }catch(e){if(token===generation)el('error').textContent=e.message}
}
function download(ext,type,data){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([data],{type}))
  a.download='chemdata-'+current.mode+'.'+ext
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
el('save').onclick=()=>download('json','application/json',JSON.stringify(current,null,2))
el('svg').onclick=()=>download('svg','image/svg+xml',plot(current))
el('print').onclick=()=>window.print()
el('theme').onclick=e=>{e.target.textContent=document.documentElement.classList.toggle('light')?'Dark mode':'Light mode'}
demo()
