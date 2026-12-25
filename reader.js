'use strict'
/* Reads text exported by instruments and spreadsheets. It finds tables and reports how it read them.
   It never decides units, wavelength or which rows are standards: suggest() only offers a guess
   for a person to confirm. The original bytes are never changed. */
const fileReader=(()=>{
  const MAX_BYTES=10000000,MAX_ROWS=50000,MAX_COLUMNS=2000
  const separators=[['\t','tab'],[';','semicolon'],['|','vertical bar'],[',','comma']]
  // Marks that instruments print in place of a number.
  const missing=/^(?:over|ovrflw|overflow|over ?range|out of range|sat(?:urated|\.)?|err(?:or)?|n\/?a|nan|inf(?:inity)?|-+|\*+|#+|[<>].*)?$/i

  function sha256(bytes){
    const rotate=(v,n)=>v>>>n|v<<32-n,primes=[]
    for(let n=2;primes.length<64;n++)if(primes.every(p=>n%p))primes.push(n)
    const part=(v,root)=>Math.floor((v**(1/root)%1)*4294967296)|0
    const k=primes.map(p=>part(p,3)),h=primes.slice(0,8).map(p=>part(p,2))
    const padded=new Uint8Array((bytes.length+72>>6)*64)
    padded.set(bytes);padded[bytes.length]=0x80
    const view=new DataView(padded.buffer)
    view.setUint32(padded.length-8,Math.floor(bytes.length/536870912));view.setUint32(padded.length-4,bytes.length*8>>>0)
    const w=new Int32Array(64)
    for(let start=0;start<padded.length;start+=64){
      for(let i=0;i<64;i++){
        if(i<16)w[i]=view.getInt32(start+4*i)
        else{
          const a=w[i-15],b=w[i-2]
          w[i]=w[i-16]+(rotate(a,7)^rotate(a,18)^a>>>3)+w[i-7]+(rotate(b,17)^rotate(b,19)^b>>>10)|0
        }
      }
      let [a,b,c,d,e,f,g,z]=h
      for(let i=0;i<64;i++){
        const t=z+(rotate(e,6)^rotate(e,11)^rotate(e,25))+(e&f^~e&g)+k[i]+w[i]|0
        const u=(rotate(a,2)^rotate(a,13)^rotate(a,22))+(a&b^a&c^b&c)|0
        z=g;g=f;f=e;e=d+t|0;d=c;c=b;b=a;a=t+u|0
      }
      ;[a,b,c,d,e,f,g,z].forEach((v,i)=>{h[i]=h[i]+v|0})
    }
    return h.map(v=>(v>>>0).toString(16).padStart(8,'0')).join('')
  }

  function decode(bytes){
    const starts=(...b)=>b.every((v,i)=>bytes[i]===v)
    if(!bytes.length)throw Error('The file is empty.')
    if(starts(0x50,0x4B,3,4))throw Error('This is an Excel or other packaged file. Save the sheet as CSV and open that.')
    if(starts(0xD0,0xCF,0x11,0xE0))throw Error('This is an old Excel or instrument database file. Save or export it as CSV and open that.')
    if(starts(0x25,0x50,0x44,0x46))throw Error('This is a PDF. Export the readings from the instrument software as CSV or text.')
    const as=name=>new TextDecoder(name).decode(bytes)
    if(starts(0xFF,0xFE))return {encoding:'UTF-16',text:as('utf-16le')}
    if(starts(0xFE,0xFF))return {encoding:'UTF-16',text:as('utf-16be')}
    const sample=bytes.subarray(0,4000),zeros=[0,0]
    sample.forEach((v,i)=>{if(!v)zeros[i%2]++})
    const half=sample.length/2
    if(zeros[1]>0.4*half&&zeros[0]<0.05*half)return {encoding:'UTF-16',text:as('utf-16le')}
    if(zeros[0]>0.4*half&&zeros[1]<0.05*half)return {encoding:'UTF-16',text:as('utf-16be')}
    if(zeros[0]+zeros[1])throw Error('This is a binary instrument file. Export the readings as CSV or text.')
    try{return {encoding:'UTF-8',text:new TextDecoder('utf-8',{fatal:true}).decode(bytes)}}
    catch{return {encoding:'Windows-1252',text:as('windows-1252'),guessed:true}}
  }

  // Split into rows of cells. Quotes count only at the start of a cell, so 5" stays as it is.
  function split(text,separator){
    if(separator===' ')return text.split('\n').map((l,i)=>({line:i+1,cells:l.trim()?l.trim().split(/\s+/):['']}))
    const rows=[]
    let cells=[],cell='',quoted=false,start=true,line=1,first=1
    const endCell=()=>{cells.push(cell.trim());cell='';start=true}
    const endRow=()=>{endCell();rows.push({line:first,cells});cells=[]}
    for(let i=0;i<text.length;i++){
      const c=text[i]
      if(quoted){
        if(c!=='"'){cell+=c;if(c==='\n')line++}
        else if(text[i+1]==='"'){cell+='"';i++}
        else quoted=false
      }else if(c==='"'&&start){quoted=true;start=false}
      else if(c===separator)endCell()
      else if(c==='\n'){endRow();line++;first=line}
      else{cell+=c;if(c!==' ')start=false}
    }
    if(quoted)return null
    if(cell||cells.length)endRow()
    return rows
  }

  const plain={'.':/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i,',':/^[+-]?(?:\d+,?\d*|,\d+)(?:e[+-]?\d+)?$/i}
  function toNumber(cell,decimal){
    const s=cell.replace(/^\u2212/,'-')
    if(!plain[decimal].test(s))return null
    const v=Number(s.replace(',','.'))
    return Number.isFinite(v)?v:null
  }
  function decimalMark(rows){
    let commas=0,points=0,plainCommas=0
    for(const {cells} of rows)for(const c of cells){
      if(/^[+\-\u2212]?\d*,\d+(?:e[+-]?\d+)?$/i.test(c)){commas++;if(!/^[+\-\u2212]?[1-9]\d{0,2},\d{3}$/.test(c))plainCommas++}
      else if(/^[+\-\u2212]?\d*\.\d+(?:e[+-]?\d+)?$/i.test(c))points++
    }
    // 1,234 could be a decimal or a thousand. Only 0,123 or 1,23 settles it.
    return {decimal:commas>points?',':'.',certain:!(commas&&points)&&!(commas&&!plainCommas)}
  }

  function findTables(rows,decimal){
    const number=c=>toNumber(c,decimal)!==null
    const width=r=>{let n=r.cells.length;while(n&&!r.cells[n-1])n--;return n}
    const tables=[]
    for(let i=0;i<rows.length;i++){
      const columns=rows[i].cells.length
      if(columns<2||!rows[i].cells.some(number))continue
      const numeric=rows[i].cells.map(number),block=[rows[i]]
      let j=i+1
      for(;j<rows.length;j++){
        const {cells}=rows[j],w=width(rows[j])
        if(w<2||w>columns)break
        // A row of only OVER or blank marks still belongs to the table, or its sample would be lost.
        const has=cells.some(number)
        if(!has&&!cells.some((c,k)=>numeric[k]&&c&&missing.test(c)))break
        if(!has&&cells.some((c,k)=>numeric[k]&&!missing.test(c)))break
        cells.forEach((c,k)=>{if(number(c))numeric[k]=true})
        block.push(rows[j])
      }
      // The first row is a header when it has words above numbers, even if other names are wavelengths.
      let header=null
      const words=block[0].cells.some((c,k)=>c&&!number(c)&&!missing.test(c)&&block.length>1&&block.slice(1).every(r=>!r.cells[k]||number(r.cells[k])||missing.test(r.cells[k]))&&block.slice(1).some(r=>number(r.cells[k]||'')))
      if(words)header=block.shift()
      else if(i){
        const above=rows[i-1],w=width(above)
        if(w>=2&&w<=columns&&!above.cells.some(number)&&!(tables.length&&tables[tables.length-1].end>=i-1))header=above
      }
      tables.push({header,block,columns,end:j-1})
      i=j-1
    }
    return tables.map(({header,block,columns})=>{
      const names=Array.from({length:columns},(_,k)=>header?.cells[k]||'')
      const cells=block.map(r=>({line:r.line,cells:Array.from({length:columns},(_,k)=>r.cells[k]||'')}))
      return {headerLine:header?header.line:null,firstLine:cells[0].line,lastLine:cells[cells.length-1].line,
        columns:names.map((name,k)=>{
          const values=cells.map(r=>r.cells[k]),numbers=values.filter(number).length
          const problems=numbers?cells.filter(r=>!number(r.cells[k])&&r.cells[k]).map(r=>({line:r.line,text:r.cells[k]})):[]
          return {index:k,name:name||'Column '+(k+1),named:Boolean(name),numbers,blank:values.filter(v=>!v).length,
            kind:!numbers?(values.some(Boolean)?'text':'empty'):problems.length?'mixed':'number',problems}
        }),
        rows:cells.map(r=>({line:r.line,cells:r.cells,values:r.cells.map(c=>toNumber(c,decimal))}))}
    }).sort((a,b)=>size(b)-size(a))
  }
  const size=t=>t.columns.reduce((s,c)=>s+c.numbers,0)

  function readText(text,options={}){
    const clean=text.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')
    if(!clean.trim())throw Error('The file has no text in it.')
    const attempt=([separator,name])=>{
      const rows=split(clean,separator)
      if(!rows)return null
      const mark=options.decimal?{decimal:options.decimal,certain:true}:decimalMark(rows)
      const tables=findTables(rows,mark.decimal)
      return tables.length?{separator:name,...mark,tables,rows,score:size(tables[0])}:null
    }
    const wanted=options.separator?separators.concat([[' ','spaces']]).filter(s=>s[1]===options.separator):separators
    if(options.separator&&!wanted.length||options.decimal&&!plain[options.decimal])throw Error('Choose a listed separator and decimal mark.')
    let best=null
    for(const option of wanted){const found=attempt(option);if(found&&(!best||found.score>best.score))best=found}
    if(!best&&!options.separator)best=attempt([' ','spaces'])
    if(!best)throw Error('No table of numbers was found. The file needs at least two columns, with numbers in one of them.')
    const {rows,score,...result}=best,main=result.tables[0]
    // Lines such as "Upper,480" above the readings are file information. Anything below is kept as a table.
    const setting=t=>t.lastLine<main.firstLine&&(t.rows.length===1||t.columns.filter(c=>c.kind!=='empty').length===2&&t.columns[0].kind==='text')
    result.tables=result.tables.filter(t=>t===main||!setting(t))
    if(rows.length>MAX_ROWS||main.columns.length>MAX_COLUMNS)throw Error('The file has too many rows or columns.')
    const inside=new Set(result.tables.flatMap(t=>[t.headerLine,...t.rows.map(r=>r.line)]))
    const warnings=[]
    if(!result.certain)warnings.push('The decimal mark is not clear. Check that the numbers below match your file.')
    if(main.headerLine===null)warnings.push('No column names were found.')
    if(result.tables.length>1)warnings.push(`The file has ${result.tables.length} tables. The largest is shown first.`)
    for(const c of main.columns)if(c.problems.length)warnings.push(`Column "${c.name}" has text among its numbers, first on line ${c.problems[0].line}: "${c.problems[0].text.slice(0,40)}".`)
    return {...result,information:rows.filter(r=>!inside.has(r.line)&&r.cells.some(Boolean)).slice(0,200),warnings}
  }
  function readFile(bytes,{name='',...options}={}){
    if(!(bytes instanceof Uint8Array))bytes=new Uint8Array(bytes)
    if(bytes.length>MAX_BYTES)throw Error('Choose a file under 10 MB.')
    const {encoding,text,guessed}=decode(bytes),result=readText(text,options)
    if(guessed)result.warnings.push('Some letters may be wrong, because the file does not say how its text is stored. Numbers are not affected.')
    return {file:{name,bytes:bytes.length,sha256:sha256(bytes)},encoding,...result}
  }

  // A guess from the column name, always for a person to confirm.
  function suggest(name){
    const unit=name.match(/[[(]\s*([^\])]+?)\s*[\])]\s*$/)?.[1]||name.match(/(?:^|[\s_])((?:[mµμunpk]?g|[mµμunp]?mol)[/_](?:[mµμud]?L|kg)|pp[mb]|[mµμun]M|%)\s*$/i)?.[1]||null
    const nm=name.match(/(?:^|[^\d.])(\d{3,4}(?:[.,]\d+)?)\s*nm\b/i)?.[1]||name.match(/^A(?:bs)?\s*(\d{3})$/i)?.[1]
    const wavelength=nm?Number(nm.replace(',','.')):null
    const role=/dilut|verdünn/i.test(name)?'dilution':/wavelength|^nm$|^λ/i.test(name)?'wavelength'
      :wavelength||/abs|^od\b|^a$|\[a\]|extin|ordinate/i.test(name)?'absorbance'
      :/conc|konz|standard value|^c$/i.test(name)||(unit&&unit!=='%'&&!/^a$/i.test(unit))?'concentration'
      :/sample|name|^id$|probe|muestra/i.test(name)?'name':null
    return {role,unit:role==='concentration'&&unit?unit.replace('_','/'):null,wavelength}
  }
  return {readFile,readText,suggest,sha256,toNumber}
})()
if(typeof module!=='undefined')module.exports=fileReader
