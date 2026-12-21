export default {
 async fetch(request,env){
  const url=new URL(request.url)
  const headers={'cache-control':'private, no-store'}
  const json=(body,status=200)=>Response.json(body,{status,headers})
  if(url.pathname==='/')return new Response(page,{headers:{...headers,'content-type':'text/html; charset=utf-8'}})
  if(url.pathname!=='/api')return new Response('Not found',{status:404})
  const db=env.DB
  if(request.method==='GET'){
   const {results}=await db.prepare('SELECT * FROM cases ORDER BY id DESC').all()
   return json({tickets:results,articles:articles.map(({title,team,answer})=>({title,team,answer}))})
  }
  if(request.method!=='POST'||request.headers.get('content-type')!=='application/json'||request.headers.get('origin')!==url.origin)return json({},403)
  const body=await request.json().catch(()=>null)
  if(!body)return json({},400)
  if(body.action==='create'){
   const q=body.question?.trim?.(),p=body.priority
   if(!q||q.length>1500||!['normal','high','urgent'].includes(p))return json({},400)
   const t=processCase(q,p)
   await db.prepare('INSERT INTO cases(question,priority,category,status,answer,source,auto,created) VALUES(?,?,?,?,?,?,?,?)')
     .bind(q,p,t.category,t.status,t.ai_response,t.resolution_summary,+t.resolved,Date.now()).run()
  }else if(['resolved','escalated'].includes(body.action)&&Number.isInteger(body.id)&&typeof body.note==='string'&&body.note.length<=2000){
   const result=await db.prepare('UPDATE cases SET status=?,note=? WHERE id=?').bind(body.action,body.note,body.id).run()
   if(!result.meta.changes)return json({},404)
  }else return json({},400)
  return json({ok:true})
 }
}
