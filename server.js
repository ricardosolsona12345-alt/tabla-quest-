const http=require("http"),fs=require("fs"),path=require("path"),{WebSocketServer}=require("ws");
const srv=http.createServer((q,r)=>{
  if(q.url==="/health"){r.end("ok");return}
  r.writeHead(200,{"content-type":"text/html; charset=utf-8"});
  r.end(fs.readFileSync(path.join(__dirname,"index.html")));
});
const wss=new WebSocketServer({server:srv,path:"/ws"}),rooms=new Map();
function bc(name){
  const R=rooms.get(name);if(!R||R.t)return;
  R.t=setTimeout(()=>{R.t=0;
    const s=JSON.stringify({t:"s",peers:[...R.m].map(([id,c])=>({id,p:c.p}))});
    for(const [,c] of R.m)if(c.ws.readyState===1)c.ws.send(s);
  },40);
}
wss.on("connection",ws=>{
  let rn,id;
  ws.on("message",d=>{
    let m;try{m=JSON.parse(d)}catch(e){return}
    if(m.t==="j"&&!rn){
      rn=String(m.r).slice(0,48);id=String(m.id).slice(0,16);
      if(!rooms.has(rn))rooms.set(rn,{m:new Map(),t:0});
      const R=rooms.get(rn);if(R.m.size>=30){ws.close();return}
      R.m.set(id,{ws,p:{}});bc(rn);
    }else if(m.t==="p"&&rn&&m.patch&&typeof m.patch==="object"){
      const c=rooms.get(rn)?.m.get(id);if(!c)return;
      for(const k in m.patch){if(m.patch[k]===null)delete c.p[k];else c.p[k]=m.patch[k]}
      if(JSON.stringify(c.p).length>4096){ws.close();return}
      bc(rn);
    }
  });
  ws.on("close",()=>{
    if(!rn)return;const R=rooms.get(rn);if(!R)return;
    R.m.delete(id);if(!R.m.size)rooms.delete(rn);else bc(rn);
  });
});
srv.listen(process.env.PORT||3000,()=>console.log("Elemental Quest listo"));
