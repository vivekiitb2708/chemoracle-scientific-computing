'use strict'
/* Rebuilds the published example project and report from examples/instrument-export.csv. */
const fs=require('node:fs'),path=require('node:path')
const {readFile}=require('../reader')
const map=require('../mapping')
const report=require('../calibration-report')
const folder=path.join(__dirname,'..','examples')
function build(){
  const bytes=new Uint8Array(fs.readFileSync(path.join(folder,'instrument-export.csv')))
  const result=readFile(bytes,{name:'instrument-export.csv'}),table=result.tables[0],mapping=map.start(table)
  Object.assign(mapping,{unit:'mg/L',wavelength:'500'});Object.assign(mapping.columns,{name:0,absorbance:1})
  mapping.rows.forEach((r,i)=>{r.type=map.suggestType(table.rows[i].cells[0])||'sample'})
  map.pasteConcentrations(mapping,'2 4 6 8 10')
  mapping.rows[6].dilution='2';mapping.rows[8].dilution='5';mapping.rows[9].dilution='2'
  const settings={weighting:'none',maxAbsorbance:''},details={title:'Example calibration report',reported:'2026-12-26'}
  const analysis=report.analyse(map.build(result,table,mapping),settings)
  const project=report.createProject({bytes,result,table,mapping,settings,details,synthetic:true},analysis)
  return {project:JSON.stringify(project,null,2)+'\n',html:report.render(project,analysis),csv:report.toCSV(analysis)}
}
module.exports={build}
if(require.main===module){
  const {project,html}=build()
  fs.writeFileSync(path.join(folder,'calibration-project.json'),project)
  fs.writeFileSync(path.join(folder,'calibration-report.html'),html)
}
