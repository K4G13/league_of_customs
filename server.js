const http=require('http'),fs=require('fs'),path=require('path');
const PORT=process.env.PORT||3000;
const APP_DIR=path.join(__dirname,'public','app');

// ujednolica format klienta (LCU) i Match-V5
function participantRunes(p,s){
  const styles=p.perks?.styles;
  if(Array.isArray(styles)&&styles.length){
    const primary=styles.find(x=>x.description==='primaryStyle')||styles[0];
    const secondary=styles.find(x=>x.description==='subStyle')||styles[1];
    return {
      primary:{style:primary?.style||0,selections:(primary?.selections||[]).map(x=>x.perk).filter(Boolean)},
      secondary:{style:secondary?.style||0,selections:(secondary?.selections||[]).map(x=>x.perk).filter(Boolean)},
      shards:Object.values(p.perks.statPerks||{}).filter(Boolean)
    };
  }
  const primary=[s.perk0,s.perk1,s.perk2,s.perk3].filter(Boolean);
  const secondary=[s.perk4,s.perk5].filter(Boolean);
  if(!s.perkPrimaryStyle&&!s.perkSubStyle&&!primary.length&&!secondary.length) return null;
  return {
    primary:{style:s.perkPrimaryStyle||0,selections:primary},
    secondary:{style:s.perkSubStyle||0,selections:secondary},
    shards:[s.statPerk0,s.statPerk1,s.statPerk2].filter(Boolean)
  };
}
function norm(j){
  const i=j.info||j, ids=j.participantIdentities||[];
  const players=(i.participants||[]).map(p=>{
    const s=p.stats||p, who=(ids.find(x=>x.participantId===p.participantId)||{}).player||p;
    const name=who.gameName||who.riotIdGameName||who.summonerName||'?';
    return {avatar:who.profileIcon, spells:[p.spell1Id,p.spell2Id], runes:participantRunes(p,s), wards:s.wardsPlaced||0, pinks:s.visionWardsBoughtInGame||0, cleared:s.wardsKilled||0, penta:s.pentaKills||0, pid:p.participantId, items:[0,1,2,3,4,5,6].map(n=>s['item'+n]||0), name, key:who.puuid||name, team:p.teamId, champ:p.championId, win:!!s.win,
      k:s.kills, d:s.deaths, a:s.assists, dmg:s.totalDamageDealtToChampions, taken:s.totalDamageTaken,
      gold:s.goldEarned, cs:(s.totalMinionsKilled||0)+(s.neutralMinionsKilled||0), vision:s.visionScore};
  });
  if(players.length!==10) throw Error('To nie jest mecz 5v5 (brak 10 graczy).');
  const teams=(i.teams||[]).map(t=>({team:t.teamId, bans:(t.bans||[]).map(b=>b.championId).filter(c=>c>0),
    tower:t.towerKills, inhib:t.inhibitorKills, baron:t.baronKills, dragon:t.dragonKills, herald:t.riftHeraldKills, grubs:t.hordeKills}));
  const types=['CHAMPION_KILL','BUILDING_KILL','ELITE_MONSTER_KILL','ITEM_PURCHASED','ITEM_UNDO'];
  const events=j.timeline?.frames?.flatMap(f=>f.events||[]).filter(e=>types.includes(e.type))||null;
  const raw=j.timeline?.frames||[];
  const frames=raw.map(f=>{const o={t:f.timestamp,g:{},x:{},c:{}};for(const q of Object.values(f.participantFrames||{})){o.g[q.participantId]=q.totalGold;o.x[q.participantId]=q.xp;o.c[q.participantId]=q.minionsKilled+q.jungleMinionsKilled}return o});
  // role: smite = dżungla, najmniej CS = wsparcie, reszta według pozycji na mapie
  const early=raw.slice(2,10), cs=p=>frames[Math.min(10,frames.length-1)]?.c[p.pid]||0;
  const lane=p=>early.reduce((a,f)=>{const q=Object.values(f.participantFrames||{}).find(q=>q.participantId===p.pid);return a+(q?.position?q.position.y-q.position.x:0)},0);
  if(early.length) for(const t of [100,200]){
    let r=players.filter(p=>p.team===t);
    const jg=r.find(p=>p.spells.includes(11)); if(jg){jg.role='JUNGLE';r=r.filter(p=>p!==jg)}
    const sup=[...r].sort((a,b)=>cs(a)-cs(b))[0]; sup.role='SUPPORT'; r=r.filter(p=>p!==sup).sort((a,b)=>lane(b)-lane(a));
    if(r.length===3) ['TOP','MID','BOT'].forEach((n,k)=>r[k].role=n);
  }
  const buys=j.buys?.map(b=>({pid:players.find(p=>p.name===b.name)?.pid, t:b.t, item:b.item}))||null;
  return {v:5, buys, frames, id:String(i.gameId), date:i.gameCreation, duration:i.gameDuration, players, teams, events};
}
const body=req=>new Promise((ok,no)=>{let b='';req.on('data',c=>{b+=c;if(b.length>2e6){req.destroy();no(Error('Za duże dane'))}});req.on('end',()=>{try{ok(JSON.parse(b||'{}'))}catch(e){no(e)}})});
const send=(res,c,o)=>{res.writeHead(c,{'Content-Type':'application/json'});res.end(JSON.stringify(o))};
const contentType=file=>({
  '.css':'text/css; charset=utf-8',
  '.html':'text/html; charset=utf-8',
  '.ico':'image/x-icon',
  '.js':'text/javascript; charset=utf-8',
  '.json':'application/json; charset=utf-8',
  '.png':'image/png',
  '.svg':'image/svg+xml',
  '.woff':'font/woff',
  '.woff2':'font/woff2'
}[path.extname(file).toLowerCase()]||'application/octet-stream');
const serveFile=(res,file)=>{res.writeHead(200,{'Content-Type':contentType(file)});fs.createReadStream(file).pipe(res)};

module.exports=db=>{
  const auth=require('./auth')(db);
  const save=async j=>{
    const m=norm(j);
    const old=await db.oldMatch(m.id);
    if(!m.buys&&old)m.buys=JSON.parse(old.data).buys||null;
    await db.saveMatch(m.id,JSON.stringify(m));
    return m;
  };
  return async(req,res)=>{
    const url=(req.url||'/').split('?')[0];
    try{
      if(await auth(req,res,url,body)) return;
      if(url==='/api/matches'&&req.method==='GET'){
        const rows=await db.allMatches();
        return send(res,200,rows.map(r=>({...JSON.parse(r.data),squad:r.squad})));
      }
      if(url.startsWith('/api/')){
        const b=await body(req);
        if(url==='/api/matches') return send(res,200,await save(b));
        if(url==='/api/delete'){
          if(b.all===true) await db.deleteAllMatches();
          else if(b.id) await db.deleteMatch(String(b.id));
          else throw Error('Nie wskazano meczu.');
          return send(res,200,{});
        }
        if(url==='/api/squad'){
          await db.updateSquad(String(b.id),b.squad||null);
          return send(res,200,{});
        }
      }
      if(url==='/connector.js') return serveFile(res,path.join(__dirname,'connector.js'));
      const builtIndex=path.join(APP_DIR,'index.html');
      const spaFallback=path.join(APP_DIR,'200.html');
      const appEntry=fs.existsSync(spaFallback)?spaFallback:builtIndex;
      if(fs.existsSync(appEntry)){
        const requested=url==='/'?appEntry:path.resolve(APP_DIR,'.'+decodeURIComponent(url));
        if(requested.startsWith(APP_DIR+path.sep)&&fs.existsSync(requested)&&fs.statSync(requested).isFile())
          return serveFile(res,requested);
        if(path.extname(url)) return send(res,404,{error:'Nie znaleziono pliku.'});
        return serveFile(res,appEntry);
      }
      return serveFile(res,path.join(__dirname,'public','index.html'));
    }catch(e){send(res,400,{error:e.message})}
  };
};

if(require.main===module){
  require('./db')().then(db=>{
    http.createServer(module.exports(db)).listen(PORT,()=>console.log('http://localhost:'+PORT));
  });
}
