const fs=require('node:fs')
const read=p=>fs.readFileSync(p,'utf8')
fs.mkdirSync('dist/server',{recursive:true})

fs.writeFileSync('dist/server/index.js', 'const page='+JSON.stringify(read('desk.html'))+';\n'+read('dist/engine.js').split("if(typeof module")[0]+read('worker.mjs'))
