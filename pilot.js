'use strict'
const workflows={
  uv:['UV–Vis calibration','One two-column calibration export, dilution checks and a printable worksheet.','Check an in-range result and a withheld extrapolation against the agreed reference.'],
  spectra:['Paired spectral analysis','Two traces on a shared grid, preprocessing settings, a vector plot and a peak table.','Agree on position tolerances and compare detected peaks with the analyst’s reference.'],
  review:['Chemistry answer review','One small paired response set, a scoring rubric and a discrepancy report.','Agree on a rubric and adjudicate disagreements before reusing labels.']
}
function plan(key,runs,before,after){
  if(!Object.hasOwn(workflows,key))throw Error('Select a workflow.')
  if(!Number.isInteger(runs)||runs<1||runs>100000||[before,after].some(n=>!Number.isFinite(n)||n<0||n>1440))throw Error('Enter 1–100,000 runs and 0–1,440 minutes per run.')
  const [title,scope,acceptance]=workflows[key]
  const hours=runs*(before-after)/60
  const summary=[title,'Estimated monthly runs: '+runs,'Current minutes per run: '+before,
    'Trial minutes per run: '+after,'Estimated monthly hours saved: '+hours.toFixed(2),
    'Scope: '+scope,'Acceptance: '+acceptance,'Pricing by agreement. No work or payment authorized.'].join('\n')
  return {hours,summary}
}
if(typeof module!=='undefined')module.exports=plan
else{
  const find=id=>document.getElementById(id)
  let brief
  function calculatePlan(){
    const key=find('kind').value
    find('scope').textContent=workflows[key][1]
    find('accept').textContent=workflows[key][2]
    find('request').href='https://github.com/vivekiitb2708/chemoracle-scientific-computing/issues/new?title='+encodeURIComponent('Pilot enquiry · '+workflows[key][0])
    try{
      brief=plan(key,...['runs','before','after'].map(id=>find(id).valueAsNumber))
      find('estimate').textContent=Math.abs(brief.hours).toFixed(2)+' h/month '+(brief.hours<0?'added':'saved')
      find('brief').disabled=false
    }catch(error){find('estimate').textContent=error.message;find('brief').disabled=true}
  }
  find('brief').onclick=()=>{
    const link=document.createElement('a')
    link.href=URL.createObjectURL(new Blob([brief.summary],{type:'text/plain'}))
    link.download='pilot-scope.txt'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),1000)
  }
  for(const id of ['kind','runs','before','after'])find(id).oninput=calculatePlan
  calculatePlan()
}
