const fit=require('../engine'),assert=require('node:assert/strict'),test=require('node:test')
const csv='0,1\n1,3\n2,5'
test('offset and dilution',()=>assert.equal(fit(csv,4,5).original,7.5))
test('range',()=>assert.ok(fit(csv,6,1).outside))
test('boundary',()=>assert.ok(!fit(csv,5,1).outside))
test('residuals',()=>assert.deepEqual(fit(csv,3,1).residuals,[0,0,0]))
for(const args of [[csv,'',1],[csv,1,0],['0,2\n1,1\n2,0',1,1],['0,1\n1,2',2,1],['0,1\n0,2\n1,3',1,1],[csv+',x',1,1]])test('reject '+JSON.stringify(args),()=>assert.throws(()=>fit(...args)))
