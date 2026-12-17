'use strict'
const get=id=>document.getElementById(id)
const defaultSettings={mode:'uv',windowSize:1,baseline:false,normalize:false,threshold:15}
const example={
  version:'0.9',title:'Paired UV–Vis spectra · example',author:'',notes:'',
  csv:`x,A,B
300,0.040000,0.040000
302,0.040200,0.040200
304,0.040400,0.040400
306,0.040600,0.040600
308,0.040800,0.040800
310,0.041000,0.041000
312,0.041200,0.041200
314,0.041400,0.041400
316,0.041600,0.041600
318,0.041800,0.041800
320,0.042000,0.042000
322,0.042200,0.042200
324,0.042400,0.042400
326,0.042600,0.042600
328,0.042800,0.042800
330,0.043000,0.043000
332,0.043200,0.043200
334,0.043400,0.043400
336,0.043600,0.043600
338,0.043800,0.043800
340,0.044000,0.044000
342,0.044200,0.044200
344,0.044400,0.044400
346,0.044600,0.044600
348,0.044800,0.044800
350,0.045000,0.045000
352,0.045200,0.045200
354,0.045400,0.045400
356,0.045601,0.045600
358,0.045802,0.045800
360,0.046003,0.046000
362,0.046205,0.046200
364,0.046408,0.046400
366,0.046613,0.046600
368,0.046822,0.046800
370,0.047037,0.047000
372,0.047260,0.047201
374,0.047497,0.047402
376,0.047754,0.047603
378,0.048042,0.047805
380,0.048374,0.048008
382,0.048773,0.048213
384,0.049267,0.048422
386,0.049895,0.048637
388,0.050710,0.048860
390,0.051783,0.049097
392,0.053206,0.049354
394,0.055096,0.049642
396,0.057598,0.049974
398,0.060894,0.050373
400,0.065199,0.050867
402,0.070767,0.051495
404,0.077890,0.052310
406,0.086892,0.053383
408,0.098125,0.054806
410,0.111954,0.056696
412,0.128745,0.059198
414,0.148841,0.062494
416,0.172541,0.066799
418,0.200065,0.072367
420,0.231534,0.079490
422,0.266929,0.088492
424,0.306072,0.099725
426,0.348601,0.113554
428,0.393955,0.130345
430,0.441373,0.150441
432,0.489902,0.174141
434,0.538420,0.201665
436,0.585674,0.233134
438,0.630331,0.268529
440,0.671038,0.307672
442,0.706488,0.350201
444,0.735491,0.395555
446,0.757040,0.442974
448,0.770370,0.491502
450,0.775000,0.540020
452,0.770770,0.587274
454,0.757841,0.631932
456,0.736692,0.672639
458,0.708090,0.708090
460,0.673041,0.737094
462,0.632736,0.758645
464,0.588481,0.771976
466,0.541630,0.776610
468,0.493517,0.772384
470,0.445394,0.759461
472,0.398384,0.738320
474,0.353442,0.709729
476,0.311329,0.674695
478,0.272609,0.634411
480,0.237644,0.590184
482,0.206617,0.543372
484,0.179548,0.495309
486,0.156322,0.447254
488,0.136723,0.400334
490,0.120460,0.355507
492,0.107197,0.313545
494,0.096581,0.275018
496,0.088257,0.240300
498,0.081889,0.209587
500,0.077171,0.182913
502,0.073833,0.160181
504,0.071647,0.141194
506,0.070426,0.125684
508,0.070023,0.113341
510,0.070331,0.103840
512,0.071275,0.096855
514,0.072812,0.092085
516,0.074924,0.089256
518,0.077613,0.088134
520,0.080899,0.088523
522,0.084815,0.090270
524,0.089405,0.093257
526,0.094715,0.097401
528,0.100796,0.102646
530,0.107698,0.108955
532,0.115465,0.116309
534,0.124135,0.124694
536,0.133734,0.134100
538,0.144275,0.144512
540,0.155755,0.155906
542,0.168150,0.168245
544,0.181415,0.181474
546,0.195482,0.195519
548,0.210259,0.210281
550,0.225628,0.225642
552,0.241448,0.241456
554,0.257553,0.257558
556,0.273757,0.273760
558,0.289855,0.289857
560,0.305629,0.305630
562,0.320851,0.320851
564,0.335287,0.335288
566,0.348709,0.348709
568,0.360892,0.360892
570,0.371628,0.371628
572,0.380729,0.380729
574,0.388032,0.388032
576,0.393403,0.393403
578,0.396746,0.396746
580,0.398000,0.398000
582,0.397146,0.397146
584,0.394203,0.394203
586,0.389232,0.389232
588,0.382329,0.382329
590,0.373628,0.373628
592,0.363292,0.363292
594,0.351509,0.351509
596,0.338487,0.338487
598,0.324451,0.324451
600,0.309629,0.309629
602,0.294255,0.294255
604,0.278557,0.278557
606,0.262753,0.262753
608,0.247048,0.247048
610,0.231628,0.231628
612,0.216659,0.216659
614,0.202282,0.202282
616,0.188614,0.188614
618,0.175748,0.175748
620,0.163752,0.163752
622,0.152671,0.152671
624,0.142526,0.142526
626,0.133321,0.133321
628,0.125042,0.125042
630,0.117661,0.117661
632,0.111136,0.111136
634,0.105418,0.105418
636,0.100451,0.100451
638,0.096174,0.096174
640,0.092524,0.092524
642,0.089440,0.089440
644,0.086857,0.086857
646,0.084718,0.084718
648,0.082965,0.082965
650,0.081548,0.081548
652,0.080417,0.080417
654,0.079530,0.079530
656,0.078849,0.078849
658,0.078339,0.078339
660,0.077972,0.077972
662,0.077722,0.077722
664,0.077567,0.077567
666,0.077489,0.077489
668,0.077473,0.077473
670,0.077506,0.077506
672,0.077578,0.077578
674,0.077681,0.077681
676,0.077807,0.077807
678,0.077952,0.077952
680,0.078111,0.078111
682,0.078280,0.078280
684,0.078458,0.078458
686,0.078641,0.078641
688,0.078829,0.078829
690,0.079021,0.079021
692,0.079214,0.079214
694,0.079410,0.079410
696,0.079607,0.079607
698,0.079805,0.079805
700,0.080003,0.080003`,settings:{...defaultSettings,baseline:true},source:'Synthetic example',
  manuscript:`Methods
Two synthetic absorbance traces were generated on a 2 nm grid. A linear baseline was removed.
Results
The peak for A was reported at 450 nm, and B at 480 nm.
PEAK: A 450 nm
PEAK: B 480 nm
AUDIT: molarity | NaCl | 5.844 g | 500.0 mL | 0.1000 M
Conclusion
This proves the samples are chemically identical [1].`
}
let active,source,revision=0,dirty=false
const textFields=['csv','manuscript','title','author','notes']
function snapshot(){
  const inputs=Object.fromEntries(textFields.map(id=>[id,get(id).value]))
  return {...inputs,source,version:'0.9',settings:{mode:get('mode').value,windowSize:+get('windowSize').value,
    threshold:+get('threshold').value,baseline:get('baseline').checked,normalize:get('normalize').checked}}
}
function inspect(){
  const s=active?.spectrum
  if(!s)return
  const i=Number(get('cursor').value)
  get('point').textContent=s.x[i]+' '+(s.settings.mode==='uv'?'nm':'cm⁻¹')+'  ·  '+
    s.traces.map(t=>t.id+' raw '+pretty(t.raw[i])+' → processed '+pretty(t.signal[i])).join('  ·  ')
}
function refresh(){
  revision++
  active=null
  get('origin').textContent=source
  get('cutoff').textContent=get('threshold').value+'%'
  get('signalTools').hidden=true
  get('remove').disabled=!get('csv').value.trim()
  for(const id of ['plot','issues','counts','context','error','paper','peaks','method','point'])get(id).textContent=''
  for(const id of ['html','json','print','vector','values'])get(id).disabled=true
  try{
    const project=compileProject(snapshot())
    const s=project.spectrum,r=project.review
    if(s){
      get('plot').innerHTML=spectraSVG(s)
      get('method').textContent=methodText(s)
      get('peaks').innerHTML=s.traces.some(t=>t.peaks.length)?peakTable(s):'No maxima detected.'
      get('cursor').max=s.x.length-1
      get('signalTools').hidden=false
      get('vector').disabled=get('values').disabled=false
    }else get('plot').textContent='No spectral data. Paste numbers, import a file or load the demo.'
    get('context').textContent=s?methodText(s):'No spectrum attached. Peak checks will be marked unchecked.'
    get('counts').textContent=r?r.findings.length+' review items · '+r.matches.length+' consistent checks · '+r.peaks+' peak annotations · '+r.worksheets+' calculation annotations':'No draft attached.'
    get('issues').innerHTML=r?findingsHTML(r):''
    get('paper').innerHTML=reportBody(project)
    active=project
    inspect()
    for(const id of ['html','json','print'])get(id).disabled=false
  }catch(e){get('error').textContent=e.message+' Check the inputs in all three stages.'}
}
function replace(project){
  const settings=project.settings||defaultSettings
  for(const id of textFields)get(id).value=project[id]
  for(const id of ['mode','windowSize','threshold'])get(id).value=settings[id]
  for(const id of ['baseline','normalize'])get(id).checked=settings[id]
  source=project.source
  dirty=false
  get('cursor').value=0
  refresh()
}
function update(){
  dirty=true
  if(source==='Synthetic example')source='Edited example'
  refresh()
}
function canReplace(){return !dirty||confirm('Replace the current inputs? Export your project first to keep edits.')}
function tab(){
  const page=['spectra','review','report'].find(id=>location.hash==='#'+id)||'spectra'
  for(const id of ['spectra','review','report'])get(id).hidden=id!==page
  for(const link of document.querySelectorAll('#tabs a'))link.setAttribute('aria-current',link.hash==='#'+page?'page':'false')
  window.scrollTo(0,0)
}
function download(name,type,text){
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([text],{type}))
  link.download=name
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
for(const id of [...textFields,...Object.keys(defaultSettings)])get(id).oninput=update
get('cursor').oninput=inspect
get('remove').onclick=()=>{if(confirm('Remove spectral data from this project?')){get('csv').value='';update()}}
get('demo').onclick=()=>{if(canReplace())replace(example)}
get('blank').onclick=()=>{
  if(canReplace())replace({csv:'',manuscript:'',author:'',notes:'',title:'Research report',source:'User input'})
}
for(const [id,field,limit] of [['csvFile','csv',500000],['txtFile','manuscript',50000],['project','project',10000000]]){
  get(id).onchange=async event=>{
    const file=event.target.files[0]
    if(!file)return
    event.target.value=''
    const token=++revision
    try{
      if(file.size>limit)throw Error('File exceeds '+limit+' bytes.')
      const text=await file.text()
      if(token!==revision)return
      if(field==='project'){
        const replay=compileProject(JSON.parse(text))
        if(canReplace())replace(replay)
      }else{
        if(get(field).value&&!confirm('Replace this input? The other inputs and settings will be retained.'))return
        get(field).value=text
        update()
      }
    }catch{if(token===revision)get('error').textContent='Import rejected. Check the format and size. Current inputs retained.'}
  }
}
get('vector').onclick=()=>download('spectrum.svg','image/svg+xml',spectraSVG(active.spectrum))
get('values').onclick=()=>download('signals.csv','text/csv',traceCSV(active.spectrum))
get('html').onclick=()=>download('report.html','text/html',standalone(active))
get('json').onclick=()=>download('project.json','application/json',JSON.stringify(active))
get('print').onclick=()=>window.print()
get('theme').onclick=e=>{e.target.textContent=document.documentElement.classList.toggle('light')?'Dark mode':'Light mode'}
window.addEventListener('hashchange',tab)
replace(example)
tab()
