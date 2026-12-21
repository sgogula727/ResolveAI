// Each visitor has their own browser queue. Never copy data from the private desk.
function browserStore(body) {
  const key = 'resolveai:public:v1'
  const tickets = JSON.parse(localStorage.getItem(key) || '[]')
  if (body?.action === 'create') {
    const {question, priority} = body
    const result = processCase(question, priority)
    tickets.unshift({
      id: (tickets[0]?.id || 0) + 1, question, priority,
      category: result.category, status: result.status,
      answer: result.ai_response, source: result.resolution_summary,
      auto: Number(result.resolved), note: '', created: Date.now()
    })
  } else if (body) {
    const ticket = tickets.find(t => t.id === body.id)
    if (!ticket) throw Error('Ticket missing')
    ticket.status = body.action
    ticket.note = body.note
  }
  if (body) localStorage.setItem(key, JSON.stringify(tickets))
  return {tickets, articles}
}
