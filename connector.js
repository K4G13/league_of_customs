// Uruchom na PC z włączonym klientem LoL: node connector.js https://adres-strony
const http=require('http'),https=require('https'),fs=require('fs');
const ORIGIN=(process.argv[2]||'http://localhost:3000').replace(/\/$/,'');
const LOCK=process.env.LOL_LOCKFILE||'C:\\Riot Games\\League of Legends\\lockfile';
function lcu(path){
  return new Promise((ok,no)=>{
    let l; try{l=fs.readFileSync(LOCK,'utf8').split(':')}catch{return no(Error('Włącz klienta LoL.'))}
    https.get({host:'127.0.0.1',port:l[2],path,auth:'riot:'+l[3],rejectUnauthorized:false},r=>{
      let b='';r.setEncoding('utf8');r.on('data',d=>b+=d);
      r.on('end',()=>{if(r.statusCode!==200) return no(Error('Klient odpowiedział błędem '+r.statusCode+'.'));try{ok(JSON.parse(b))}catch(e){no(e)}});
    }).on('error',()=>no(Error('Brak połączenia z klientem.')));
  });
}
const cache=new Map();
async function game(id){
  if(!cache.has(id)){
    const g=await lcu('/lol-match-history/v1/games/'+id);
    g.timeline=await lcu('/lol-match-history/v1/game-timelines/'+id).catch(()=>null);
    cache.set(id,g);
  }
  return cache.get(id);
}
// ostatnie customy 5v5 z historii zalogowanego gracza
async function list(){
  const h=await lcu('/lol-match-history/v1/products/lol/current-summoner/matches?begIndex=0&endIndex=99');
  const out=[];
  for(const g of h.games.games.filter(g=>g.gameType==='CUSTOM_GAME')){
    const d=await game(String(g.gameId)).catch(()=>null);
    if(d&&d.participants.length===10) out.push({id:String(g.gameId),date:d.gameCreation});
  }
  return out;
}
http.createServer((req,res)=>{
  if(req.headers.origin!==ORIGIN){res.writeHead(403);return res.end()}
  res.setHeader('Access-Control-Allow-Origin',ORIGIN);
  res.setHeader('Access-Control-Allow-Private-Network','true');
  if(req.method==='OPTIONS'){res.writeHead(204);return res.end()}
  const fail=t=>{res.writeHead(502);res.end(JSON.stringify({error:t}))};
  const ok=o=>{res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify(o))};
  const id=(req.url.match(/^\/game\/(\d+)$/)||[])[1];
  const run=id?game(id).then(ok):req.url==='/games'?list().then(ok):Promise.reject(Error('Błędny adres.'));
  run.catch(e=>fail(e.message));
}).listen(5123,'127.0.0.1',()=>console.log('Łącznik działa dla '+ORIGIN));
