// Fictional SaaS help center. Each entry is one independently searchable chunk.
const articles = []
function add(team,title,answer){
  articles.push({team,title,answer,vector:vector(title)})
}
const synonyms={forgot:'reset',forgotten:'reset',recover:'reset',receipt:'invoice',download:'export',stop:'cancel',membership:'subscription',plan:'subscription',remove:'delete',duplicate:'copy',make:'create',new:'create',change:'edit',update:'edit',find:'search',lost:'reset',restore:'recover',pw:'password'}
function vector(text){
  const terms=text.toLowerCase().match(/[a-z0-9]+/g)||[]
  return new Set(terms.map(w=>w.replace(/s$/,'')).map(w=>synonyms[w]||w))
}
add('Accounts','reset password','Select Forgot password on the sign-in page. Enter your account email and follow the newest reset link in your inbox.')
add('Billing','export invoice','You can get a PDF for each payment. Open Billing, choose Invoice history, then select Download PDF next to the payment you need.')
add('Billing','cancel subscription','In Billing, open Manage subscription and confirm Cancel at renewal. Check your email for confirmation.')
add('Billing','edit card','Open Billing and add a payment method. Set the new card as default before removing the old one.')
add('Accounts','edit email','In Account settings, select Email and verify the new address from your inbox.')
add('Accounts','enable 2fa','Open Security, select Two-factor authentication and pair your authenticator app. Save your recovery codes privately.')
const operations={
 create:'Select New, name the item and save it as a draft.',
 edit:'Open the item, click Edit and save your changes.',
 delete:'Select the item and choose Move to trash from its menu.',
 recover:'Open Trash and select Restore beside the item within 30 days.',
 export:'Choose Export from the item menu and select JSON.',
 import:'Select Import, upload a JSON export and review the preview before saving.',
 copy:'Choose Duplicate from the item menu and give the copy a unique name.',
 share:'Open Share, enter a teammate’s email and choose Viewer or Editor.',
 rename:'Double-click the title, enter a unique name and press Enter.',
 archive:'From the item menu select Archive to hide it from active views.',
 unarchive:'Filter by Archived and select Return to active.',
 pin:'Select the star beside the title to keep it in Favorites.',
 search:'Use the search box above the list and filter by owner or title.',
 sort:'Click the Modified column twice to see the oldest items first.',
 filter:'Select Filters, choose a property and apply the matching rule.',
 tag:'Open Details and select Add label. Type a tag and press Enter.',
 lock:'Under Permissions enable Owner edits only.',
 transfer:'As owner, open Permissions and select a new owner. They must accept by email.',
 audit:'Select Activity and filter the history by date or teammate.',
 publish:'Open Preview and select Publish to workspace after reviewing visibility.',
 schedule:'Open Automations and choose a run time and time zone.'
}
for(const item of 'dashboard report chart segment campaign survey template form workflow alert integration project folder notebook document collection board task pipeline dataset view calendar checklist shortcut'.split(' ')){
 for(const [verb,step] of Object.entries(operations))add('Workspace',verb+' '+item,'Open the '+item+' library in Workspace. '+step)
}
function retrieve(text){
 const q=vector(text)
 if(q.has('invoice') && /\b(where|find|get|view|see|copy|print)\b/i.test(text)) q.add('export')
 // Binary term vectors. Rank by cosine and require coverage of the entire intent.
 return articles.map(a=>{
   const hits=[...a.vector].filter(w=>q.has(w)).length
   return {...a,score:hits/Math.sqrt((q.size||1)*a.vector.size),complete:hits===a.vector.size}
 }).sort((a,b)=>b.score-a.score)
}
function route(text){
 if(/hack|fraud|unauthori|compromis|stolen/i.test(text))return 'Security'
 if(/refund|charg|bill|payment|invoice|subscription|card/i.test(text))return 'Billing'
 if(/password|login|sign in|account/i.test(text))return 'Accounts'
 return 'Support'
}
function processCase(text,priority='normal'){
 const start=performance.now(), matches=retrieve(text), best=matches[0], team=route(text)
 const resolved=best.complete && !matches[1].complete && !/urgent|high/i.test(priority) &&
 !/refund|charg|hack|fraud|unauthori|compromis|stolen|human|agent|error|fail|broken|still|didn|won.t|doesn|unable|can.t|cannot|wrong|not working/i.test(text)
 const category=resolved?best.team:team
 const handoff=category==='Billing' && /twice|double|duplicate/i.test(text)
   ? 'Seeing two charges is worrying. I’ve sent your message to the billing queue for review. If you have the payment date, you can add it here. Please leave out card details.'
   : 'I’ll need a little help with this one. I’ve sent your question to the '+category+' queue. You can add more details here without starting over.'
 return {category,resolved,escalated:!resolved,status:resolved?'resolved':'escalated',
 ai_response:resolved?best.answer:handoff,
 resolution_summary:resolved?best.title:'Human review required',
 tools:['retrieve', 'route',resolved?'answer':'escalate'],ms:performance.now()-start}
}
if(typeof module!=='undefined'){
 module.exports={processCase,articles,retrieve}
 if(require.main===module){
 const {text,priority}=JSON.parse(require('fs').readFileSync(0,'utf8'))
 console.log(JSON.stringify(processCase(text,priority)))
 }
}
