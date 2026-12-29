// Local ClientFlow application server. Uses only built-in Node.js modules.
const http=require("node:http");
const fs=require("node:fs");
const path=require("node:path");
const store=require("./src/lib/business-store.cjs");
const publicDir=path.join(__dirname,"public");
const cssPath=path.join(__dirname,"src/app/globals.css");
const send=(res,status,type,body)=>{res.writeHead(status,{"Content-Type":type,"Cache-Control":"no-store"});res.end(body)};
const json=(res,status,obj)=>send(res,status,"application/json; charset=utf-8",JSON.stringify(obj));
const server=http.createServer(async(req,res)=>{
  const url=new URL(req.url,"http://localhost");
  if(url.pathname==="/api/settings"){
    if(req.method==="GET") return json(res,200,store.getSettings());
    if(req.method!=="PATCH") return json(res,405,{error:"Method not supported."});
    try {
      let body="";
      for await(const chunk of req){body+=chunk;if(body.length>800000) throw new Error("Settings are too large.")}
      return json(res,200,store.saveSettings(JSON.parse(body)));
    } catch(e){return json(res,400,{error:e.message || "Unable to save settings."})}
  }
  if(url.pathname==="/api/records"){
    if(req.method==="GET") return json(res,200,store.read());
    if(!["POST","PATCH","DELETE"].includes(req.method)) return json(res,405,{error:"Method not supported."});
    try {
      let body="";
      for await(const chunk of req){body+=chunk;if(body.length>100000) throw new Error("Request is too large.")}
      const data=JSON.parse(body);
      return json(res,200,store.change(req.method,data.type,data.id,data.record));
    } catch(e){return json(res,e.status || 400,{error:e.message || "Unable to save record."})}
  }
  if(url.pathname==="/app.css") return send(res,200,"text/css; charset=utf-8",fs.readFileSync(cssPath,"utf8").replace('@import "tailwindcss";',"")+ "\n"+fs.readFileSync(path.join(publicDir,"live.css"),"utf8"));
  if(url.pathname==="/live.js") return send(res,200,"text/javascript; charset=utf-8",fs.readFileSync(path.join(publicDir,"live.js")));
  if(url.pathname==="/live.css") return send(res,200,"text/css; charset=utf-8",fs.readFileSync(path.join(publicDir,"live.css")));
  if(url.pathname==="/premium.css") return send(res,200,"text/css; charset=utf-8",fs.readFileSync(path.join(__dirname,"src/app/premium.css")));
  if(url.pathname==="/" || url.pathname==="/dashboard" || url.pathname==="/live.html" || url.pathname.startsWith("/workspace/"))
    return send(res,200,"text/html; charset=utf-8",fs.readFileSync(path.join(publicDir,"live.html")));
  send(res,404,"text/plain","Page not found");
});
const port=Number(process.env.PORT || 3000);
server.listen(port,"127.0.0.1",()=>console.log("ClientFlow is running at http://localhost:"+port+"/dashboard"));
