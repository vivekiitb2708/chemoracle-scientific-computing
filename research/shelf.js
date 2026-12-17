'use strict'
// Keep only original inputs in memory. Never cache project data across sessions.
function inputsOnly(project){
  const {version,title,author,notes,manuscript,csv,settings,source}=project
  return {version,title,author,notes,manuscript,csv,settings,source}
}
async function readShelf(files,compile){
  if(!files.length||files.length>10||files.reduce((total,file)=>total+file.size,0)>20000000)
    throw Error('Select 1–10 project files, up to 20 MB combined.')
  const result=[]
  for(const file of files){
    if(file.size>10000000)throw Error('Each project must be at most 10 MB.')
    const p=compile(JSON.parse(await file.text()))
    result.push({name:file.name,inputs:inputsOnly(p),points:p.spectrum?.x.length||0,flags:p.review?.findings.length||0})
  }
  return result
}
if(typeof module!=='undefined')module.exports={readShelf}
else{
  const item=id=>document.getElementById(id)
  let entries=[], sequence=0
  function drawShelf(){
    const list=item('entries')
    list.replaceChildren()
    item('emptyShelf').disabled=!entries.length
    entries.forEach(entry=>{
      const row=document.createElement('div')
      row.className='bar'
      const title=document.createElement('span')
      title.textContent=entry.inputs.title+' · '+entry.name+' · '+entry.points+' points · '+entry.flags+' review items'
      const button=document.createElement('button')
      button.textContent='Open'
      button.onclick=()=>{
        if(!canReplace())return
        replace(entry.inputs)
        item('shelf').open=false
      }
      row.append(title,button)
      list.append(row)
    })
  }
  item('shelfFiles').onchange=async e=>{
    const files=Array.from(e.target.files)
    if(!files.length)return
    e.target.value=''
    const token=++sequence
    item('shelfMessage').textContent='Recalculating selected projects…'
    try{
      const selected=await readShelf(files,compileProject)
      if(sequence!==token)return
      entries=selected
      drawShelf()
      item('shelfMessage').textContent=entries.length+' saved projects loaded. Edits in the studio do not change these snapshots.'
    }catch{
      if(sequence===token)item('shelfMessage').textContent='Could not import the selection. Use up to ten valid project JSON files within the size limits. Existing shelf retained.'
    }
  }
  item('emptyShelf').onclick=()=>{
    sequence++
    entries=[]
    drawShelf()
    item('shelfMessage').textContent='Shelf cleared. The active studio project is unchanged.'
  }
  drawShelf()
}
