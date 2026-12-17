const get = id => document.getElementById(id)
const standards = `0,0.012
2,0.169
4,0.336
6,0.487
8,0.651
10,0.811`
const xPos = c => 48 + 38*c
const yPos = a => 210 - 184*a
const model = fit(standards,0.412,2)
for(let i=0;i<=5;i++){
  const x=xPos(2*i), y=yPos(i/5)
  get('grid').innerHTML += `<path d="M48 ${y}H428 M${x} 26V210"/>
    <g fill="#b2cbd4" stroke="none" font-size="14" text-anchor="middle">
    <text x="22" y="${y+5}">${(i/5).toFixed(1)}</text>
    <text x="${x}" y="230">${2*i}</text></g>`
}
get('grid').innerHTML += '<g fill="#b2cbd4" stroke="none" font-size="13"><text x="48" y="14">Absorbance</text><text x="170" y="248">Concentration (mg/L)</text></g>'
get('curve').setAttribute('d',`M48 ${yPos(model.b)} L428 ${yPos(model.b+10*model.m)}`)
get('points').innerHTML=model.rows.map(([x,y])=>`<circle cx="${xPos(x)}" cy="${yPos(y)}" r="5"/>`).join('')
function preview(){
  const r=fit(standards,get('sample').value,2)
  const x=xPos(r.c), y=yPos(r.a)
  get('value').textContent=r.a.toFixed(3)
  get('answer').textContent=r.outside?'Withheld':r.original.toFixed(2)+' mg/L'
  get('note').textContent=r.outside?'Outside the fitted range. Check the dilution and repeat.':'Within range. Move the slider above 0.82 to test the warning.'
  get('guide').setAttribute('d',r.outside?`M48 ${y}H428`:`M48 ${y}H${x}V210`)
  get('dot').setAttribute('visibility',r.outside?'hidden':'visible')
  get('dot').setAttribute('cx',x)
  get('dot').setAttribute('cy',y)
}
get('sample').oninput=preview
preview()
