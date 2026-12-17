'use strict'
const fs=require('node:fs')
const path=require('node:path')
const {compileProject,standalone}=require('../research/report')
const root=path.join(__dirname,'..','examples')
const input={
  version:'0.9',source:'Synthetic example',title:'UV–Vis comparison · Two discrepancies in a draft',
  author:'ChemOracle · demonstration worksheet',
  notes:'Trace B has a candidate at 466 nm. Recheck the original spectrum and the reported 480 nm position before revising the text. The salt calculation gives 0.1000 mol in 0.5000 L, or 0.2000 M. The reported value is half the calculated concentration. These independent checks demonstrate reporting errors, not sample identity.',
  settings:{mode:'uv',baseline:true,normalize:false,threshold:15,windowSize:1},
  csv:fs.readFileSync(path.join(root,'spectral-pair.csv'),'utf8').trim(),
  manuscript:`Methods
The two synthetic curves use a 2 nm interval and linear endpoint correction. No instrument, blank or independent replicates were used.
Results
Trace A is reported at 450 nm and B at 480 nm. No experimental uncertainty was measured.
PEAK: A 450 nm
PEAK: B 480 nm
A separate worksheet records 5.844 g NaCl in 500.0 mL final solution.
AUDIT: molarity | NaCl | 5.844 g | 500.0 mL | 0.1000 M`
}
const result=compileProject(input)
if(require.main===module){
  fs.writeFileSync(path.join(root,'demo-project.json'),JSON.stringify(input,null,2)+'\n')
  fs.writeFileSync(path.join(root,'demo-report.html'),standalone(result)+'\n')
}
module.exports={input,result}
