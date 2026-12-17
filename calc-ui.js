'use strict'
const byId = id => document.getElementById(id)
const selector = byId('method')
const host = byId('fields')
let record
let example
const display = number => String(Number(number.toPrecision(6)))

function update() {
  record = null
  byId('summary').textContent = ''
  byId('status').textContent = example ? 'SYNTHETIC EXAMPLE' : 'EDITED INPUTS'
  try {
    const values = Array.from(host.querySelectorAll('input'), field => field.value.trim())
    const optional = values.splice(calculators[selector.value].fields.length)
    if (host.querySelector(":invalid")) throw Error("Finish entering the number.")
    if (optional.some(Boolean) && optional.some(v=>!v))
      throw Error('Fill all three uncertainties or leave all blank.')
    const uncertainty = optional.some(Boolean) ? optional.map(Number) : []
    const r = calculate(selector.value, values, uncertainty)
    record = {...r,example,uncertaintyModel:uncertainty.length?'Independent inputs, first-order propagation, k=1':null}
    const spread = uncertainty.length ? ' ± '+display(r.standardUncertainty) : ''
    byId('answer').textContent = display(r.value)+spread+' '+r.unit
    byId('summary').textContent = Object.entries(r.inputs).map(([label,v],i)=>
      label+' = '+v+(uncertainty.length?' ± '+uncertainty[i]:'')).join('\n')+
      (uncertainty.length?'\n'+record.uncertaintyModel:'\nUncertainty not estimated.')
  } catch(error) {
    byId('answer').textContent = error.message
  }
  byId('print').disabled = byId('save').disabled = !record
}
function render() {
  const method = calculators[selector.value]
  example = true
  host.replaceChildren()
  byId('title').textContent = method.title
  byId('formula').textContent = method.formula
  byId('assumptions').textContent = method.note
  function add(label,value) {
    const wrapper = document.createElement('label')
    wrapper.textContent = label
    const input = document.createElement('input')
    input.type = 'number'
    input.step = 'any'
    input.value = value
    wrapper.append(input)
    host.append(wrapper)
  }
  method.fields.forEach(([label,value])=>add(label,value))
  if (selector.value==='beer') {
    const note = document.createElement('p')
    note.textContent = 'Optional standard uncertainties · Use the same units and independent, small input errors. Enter 0 for an exact quantity.'
    host.append(note)
    method.fields.forEach(([label])=>add('u · '+label,''))
  }
  update()
}
Object.entries(calculators).forEach(([id,m])=>selector.add(new Option(m.title,id)))
selector.onchange = byId('reset').onclick = render
host.oninput = ()=>{example=false;update()}
byId('theme').onclick = event=>{
  event.target.textContent = document.documentElement.classList.toggle('light')?'Dark mode':'Light mode'
}
byId('print').onclick = ()=>window.print()
byId('save').onclick = ()=>{
  if (!record) return
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([JSON.stringify(record,null,2)],{type:'application/json'}))
  link.download = 'chemoracle-'+record.id+'.json'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
render()
