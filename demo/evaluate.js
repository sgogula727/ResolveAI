const {articles, retrieve, processCase} = require('./dist/engine')
const questions = [
 ['Forgot my password again','reset password'],
 ['Can I download a receipt for last month?','export invoice'],
 ['How do I stop my membership?','cancel subscription'],
 ['Update the credit card on file','edit card'],
 ['Change my account email','edit email'],
 ['Turn on two factor authentication','enable 2fa'],
 ['How can I make a new project?','create project'],
 ['Share dashboards with my colleagues','share dashboard'],
 ['Is there a way to duplicate a form?','copy form'],
 ['Remove an old shortcut','delete shortcut'],
 ['Find a specific campaign','search campaign'],
 ['Rename my folder','rename folder'],
 ['How to schedule a report weekly?','schedule report'],
 ['Export a list of tasks','export task'],
 ['Where do I import a dataset?','import dataset'],
 ['Show me the history of my board','audit board'],
 ['Can I archive a notebook?','archive notebook'],
 ['Give another user ownership of the calendar','transfer calendar'],
 ['Pin a view to favorites','pin view'],
 ['Sort our surveys by date','sort survey']
]
let correct=0, answered=0, wrong=0
for (const [q,title] of questions){
 const result=processCase(q)
 if(retrieve(q)[0].title===title) correct++
 else console.log('Retrieval miss:',q)
 if(result.resolved){
   answered++
   if(result.resolution_summary!==title)wrong++
 }
}
console.log({chunks:articles.length,questions:questions.length,correct,answered,wrong})
