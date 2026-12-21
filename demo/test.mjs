import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import worker from './dist/server/index.js'
new Function(readFileSync('desk.html','utf8').split('<script>')[1].split('</script>')[0])
const db=new DatabaseSync(':memory:')
db.exec(readFileSync('drizzle/0000_cases.sql','utf8'))
const DB={prepare(sql){const stmt=db.prepare(sql);return {all:()=>({results:stmt.all()}),bind:(...args)=>({run:()=>({meta:stmt.run(...args)})})}}}
const env = {DB, DESK_PASSWORD:'test-password'}
const authorization = 'Basic ' + btoa('admin:' + env.DESK_PASSWORD)
for(const path of ['/','/api']){
 const request = new Request('https://desk.test'+path)
 assert.equal((await worker.fetch(request,{DB})).status,503)
 assert.equal((await worker.fetch(request,env)).status,401)
 assert.equal((await worker.fetch(new Request(request,{headers:{authorization}}),env)).status,200)
}
async function api(data){
 const r=await worker.fetch(new Request('https://desk.test/api',data?{method:'POST',headers:{authorization,origin:'https://desk.test','content-type':'application/json'},body:JSON.stringify(data)}:{headers:{authorization}}),env)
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
