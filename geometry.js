'use strict'
// Idealized unit directions. Positions are illustrative, not optimized coordinates.
function coordination(shape,azimuth,elevation){
  const vertices=shape==='tetra'?
    [[1,1,1],[1,-1,-1],[-1,1,-1],[-1,-1,1]]:
    [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0]]
  if(shape==='octa')vertices.push([0,0,1],[0,0,-1])
  const a=azimuth*Math.PI/180,b=elevation*Math.PI/180
  return vertices.map(coords=>{
    const [x,y,z]=coords.map(v=>v/Math.hypot(...coords))
    const p=x*Math.cos(a)+z*Math.sin(a),q=z*Math.cos(a)-x*Math.sin(a)
    return [p,y*Math.cos(b)-q*Math.sin(b),q*Math.cos(b)+y*Math.sin(b)]
  }).sort((v,w)=>v[2]-w[2])
}
if(typeof module!=='undefined')module.exports=coordination
else {
  const element=id=>document.getElementById(id)
  function draw(){
    const shape=element('geometry').value
    const points=coordination(shape,+element('yaw').value,+element('tilt').value)
    const angle={tetra:'109.47°',square:'90° and 180°',octa:'90° and 180°'}[shape]
    element('angles').textContent=points.length+' ligands · '+angle
    const project=([x,y,z])=>[210+124*x/(1-z*.17),150-124*y/(1-z*.17),z]
    const atom=([x,y,z],metal=false)=>'<circle cx="'+x+'" cy="'+y+'" r="'+(metal?28:15+z*3)+'" fill="url(#'+(metal?'centerBall':'ligandBall')+')"/>'
    const side=front=>points.map(project).filter(v=>(v[2]>=0)===front)
    function layer(front){
      const group=side(front)
      return group.map(([x,y])=>'<line x1="210" y1="150" x2="'+x+'" y2="'+y+'" stroke="'+(front?'#9ed9d6':'#507e92')+'" stroke-width="7"/>').join('')+
        group.map(p=>atom(p)).join('')
    }
    element('structure').innerHTML=layer(false)+atom([210,150,0],true)+layer(true)
  }
  for(const id of ['geometry','yaw','tilt'])element(id).oninput=draw
  draw()
}
