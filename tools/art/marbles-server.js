// Local helper for the marble looks: serves the repo and saves images posted to /save?name=x.webp into docs/art/img.
// node tools/art/marbles-server.js  ->  http://127.0.0.1:8793/tools/art/marbles-lab.html
const http=require('http'),fs=require('fs'),path=require('path'),root=path.resolve(__dirname,'../..');
const T={'.html':'text/html','.js':'text/javascript','.webp':'image/webp'};
http.createServer((q,r)=>{const u=new URL(q.url,'http://x');
 if(q.method==='POST'&&u.pathname==='/save'){const n=path.basename(u.searchParams.get('name')||'');if(!/^[\w-]+\.(webp|json)$/.test(n))return r.writeHead(400).end();
  const b=[];q.on('data',d=>b.push(d)).on('end',()=>{fs.writeFileSync(path.join(root,'docs/art/img',n),Buffer.concat(b));r.end('ok')});return}
 const f=path.join(root,decodeURIComponent(u.pathname));
 if(!/^(docs|tools)[\\/]art[\\/]/.test(path.relative(root,f))||!fs.existsSync(f)||fs.statSync(f).isDirectory())return r.writeHead(404).end();
 r.writeHead(200,{'content-type':T[path.extname(f)]||'application/octet-stream','cache-control':'no-store'});fs.createReadStream(f).pipe(r)}).listen(8793,'127.0.0.1');
