import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import worker from './dist/server/index.js'
new Function(readFileSync('desk.html','utf8').split('<script>')[1].split('</script>')[0])
const db=new DatabaseSync(':memory:')
db.exec(readFileSync('drizzle/0000_cases.sql','utf8'))
const DB={prepare(sql){const stmt=db.prepare(sql);return {all:()=>({results:stmt.all()}),bind:(...args)=>({run:()=>({meta:stmt.run(...args)})})}}}
async function api(data){
 const r=await worker.fetch(new Request('https://desk.test/api',data?{method:'POST',headers:{origin:'https://desk.test','content-type':'application/json'},body:JSON.stringify(data)}:{}),{DB})
 assert.equal(r.status,200)
 return r.json()
}
await api({action:'create',question:'Forgot password',priority:'normal'})
await api({action:'create',question:'Refund please',priority:'urgent'})
let {tickets,articles}=await api()
assert.equal(articles.length,510)
assert.deepEqual(tickets.map(t=>t.status),['escalated','resolved'])
for(const action of ['resolved','escalated']){
 await api({action,id:2,note:'Reviewed'})
 const t=(await api()).tickets[0]
 assert.equal(t.note,'Reviewed')
 assert.equal(t.status,action)
}
console.log('Workflow passed')
