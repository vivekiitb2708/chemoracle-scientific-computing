const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const root = path.join(__dirname,'..')
for (const page of ['index.html','lab.html','calibrate.html','calc.html','data.html','eval.html','audit.html','research.html']) {
  test(page+' links to local assets and the renamed repository',()=>{
    const html=fs.readFileSync(path.join(root,page),'utf8')
    assert.ok(!html.includes('/-chemoracle'))
    for (const [,url] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
      if (/^(https:|#)/.test(url)) continue
      assert.ok(fs.existsSync(path.join(root,url.split('#')[0])),url)
    }
  })
}
