// Serve only the bundled app, never the workspace or user backups.
const http=require('http'), os=require('os'),fs=require('fs')
const page=fs.readFileSync(__dirname+'/ClosetA.html')
const server=http.createServer((req,res)=>{
 if(req.url!=='/'||req.method!=='GET'){res.writeHead(404);return res.end()}
 res.writeHead(200,{'Content-Type':'text/html;charset=utf-8','Cache-Control':'no-cache'})
 res.end(page)
})
server.listen(8088,'0.0.0.0',()=>{
 console.log('在同一可信 Wi-Fi 下用手机打开以下地址。按 Ctrl+C 停止。')
 for(const v of Object.values(os.networkInterfaces()).flat())
 if(v.family==='IPv4'&&!v.internal)console.log('http://'+v.address+':8088/')
})
