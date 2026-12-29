const http=require('http'),fs=require('fs'),path=require('path');
http.createServer((q,r)=>{const f=path.join(__dirname,path.basename(q.url.split('?')[0]));fs.readFile(f,(e,d)=>{if(e){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':{'.html':'text/html','.webp':'image/webp','.png':'image/png'}[path.extname(f)]||'text/plain'});r.end(d)})}).listen(8799,'127.0.0.1');
