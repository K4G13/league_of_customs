let all=[], discordMembers=[];
const avatar=p=>p?.avatar!=null?`<img class="av" alt="" src="https://ddragon.leagueoflegends.com/cdn/${ver}/img/profileicon/${p.avatar}.png">`:`<span class="av">${esc((p?.name||'?')[0])}</span>`;
const discordIcon=m=>{
 const ext=m.discordAvatar?.startsWith('a_')?'gif':'png';
 const path=m.discordAvatar?`avatars/${esc(m.id)}/${esc(m.discordAvatar)}.${ext}`:`embed/avatars/${(BigInt(m.id)>>22n)%6n}.png`;
 return `<img class="av" alt="" src="https://cdn.discordapp.com/${path}?size=64">`;
};
function playerIdentity(p){
 const member=p.discordNick?p:discordMembers.find(m=>m.puuid&&m.puuid===p.key);
 const lolName=p.gameName||p.lolNick||p.name||(member?.puuid?'Nick LoL niedostępny':'?');
 const discord=member?`<span class="player-line">${discordIcon(member)}${esc(member.nick||'Użytkownik Discord')}</span>`:'';
 const showLol=!member||Boolean(member.puuid||p.gameName||p.lolNick);
 return `<span class="player-identity">${discord}${showLol?`<span class="player-line">${avatar({...p,name:lolName})}${esc(lolName)}</span>`:''}</span>`;
}
const link=p=>`<a href="#" class="who" data-p="${esc(p.key)}">${playerIdentity(p)}</a>`;
const sum=(a,f)=>a.reduce((s,x)=>s+(f(x)||0),0), div=(a,b)=>b?a/b:0, n1=v=>v.toFixed(1);

function timeline(m){
 if(!m.frames?.length||!m.events) return '<p>Brak przebiegu. Kliknij „Pobierz nowe mecze”.</p>';
 const end=Math.max(m.duration*1000,m.frames.at(-1).t), X=t=>20+t/end*960;
 const by=id=>m.players.find(p=>p.pid===id), who=id=>{const p=by(id);return p?icon(p)+esc(p.name):'Miniony lub wieża'};
 const diff=m.frames.map(f=>sum(m.players,p=>(p.team===100?1:-1)*f.g[p.pid]));
 const max=Math.max(1000,...diff.map(Math.abs)), Y=d=>90-d/max*75;
 const tip=h=>`tabindex="0" data-tip="${esc(h)}"`;
 let s=`<line x1="20" x2="980" y1="90" y2="90" stroke="#000"/><text x="20" y="12">Przewaga złota: Niebiescy ↑, Czerwoni ↓ (maks. ${max})</text><polyline fill="none" stroke="#000" points="${m.frames.map((f,i)=>X(f.t)+','+Y(diff[i])).join(' ')}"/>`;
 s+=m.frames.map((f,i)=>`<circle cx="${X(f.t)}" cy="${Y(diff[i])}" r="4" fill="${diff[i]<0?'#d33':'#27c'}" ${tip(clock(f.t)+': '+(diff[i]<0?'Czerwoni':'Niebiescy')+' +'+Math.abs(diff[i]))}/>`).join('');
 s+='<line x1="20" x2="980" y1="200" y2="200" stroke="#000"/>';
 for(let t=0;t<=end;t+=300000) s+=`<text x="${X(t)}" y="258" text-anchor="middle">${clock(t)}</text>`;
 const mon={DRAGON:'smoka',BARON_NASHOR:'Barona',RIFTHERALD:'Heralda',HORDE:'larwę Pustki'};
 for(const e of m.events){
  let h,team,shape;
  if(e.type==='CHAMPION_KILL'){const a=(e.assistingParticipantIds||[]).map(by).filter(Boolean);team=by(e.victimId)?.team===100?200:100;shape='c';h=`${who(e.killerId)} zabija: ${who(e.victimId)}`+(a.length?'<br>Asysty: '+a.map(p=>esc(p.name)).join(', '):'')}
  else if(e.type==='BUILDING_KILL'){team=e.teamId===100?200:100;shape='s';h=`${side(e.teamId)} tracą ${e.buildingType==='INHIBITOR_BUILDING'?'inhibitor':'wieżę'} (${{TOP_LANE:'góra',MID_LANE:'środek',BOT_LANE:'dół'}[e.laneType]||'?'})<br>${who(e.killerId)}`}
  else if(e.type==='ELITE_MONSTER_KILL'){team=by(e.killerId)?.team;shape='d';h=`${who(e.killerId)} zabija ${mon[e.monsterType]||esc(e.monsterType)}`}
  else continue;
  const x=X(e.timestamp), y=team===100?182:218, a=`fill="${team===100?'#27c':'#d33'}" stroke="#000" ${tip('<b>'+clock(e.timestamp)+'</b> '+h)}`;
  s+=shape==='c'?`<circle cx="${x}" cy="${y}" r="6" ${a}/>`:shape==='s'?`<rect x="${x-6}" y="${y+(team===100?-14:2)}" width="12" height="12" ${a}/>`:`<path d="M${x} ${y+(team===100?-32:20)}l8 8-8 8-8-8z" ${a}/>`;
 }
 return `<p>Koło: zabójstwo, kwadrat: budynek, romb: potwór.</p><div style="overflow-x:auto"><svg class="chart" viewBox="0 0 1000 265" font-size="12" fill="#444">${s}</svg></div>`;
}

// jeden występ gracza w meczu
function game(m,p){
 const mates=m.players.filter(x=>x.team===p.team), foe=p.role&&m.players.find(x=>x.team!==p.team&&x.role===p.role);
 const min=m.duration/60, f=m.frames?.[15], kp=div(p.k+p.a,sum(mates,x=>x.k));
 const kills=(m.events||[]).filter(e=>e.type==='CHAMPION_KILL'), fb=kills[0];
 const dmg=div(p.dmg,sum(mates,x=>x.dmg)), vis=div(p.vision,sum(mates,x=>x.vision));
 const d=k=>f&&foe?f[k][p.pid]-f[k][foe.pid]:null;
 return {m,p,min,kp,dmg,gold:div(p.gold,sum(mates,x=>x.gold)),cs:d('c'),gd:d('g'),xp:d('x'),
  fb:fb&&(fb.killerId===p.pid||fb.assistingParticipantIds?.includes(p.pid))?1:0, victim:fb?.victimId===p.pid?1:0,
  solo:kills.filter(e=>e.killerId===p.pid&&!e.assistingParticipantIds?.length).length,
  // 0-100: KDA 30, udział w zabójstwach 30, obrażenia lub wizja 25, wygrana 15
  score:30*Math.min((p.k+p.a)/Math.max(p.d,1),6)/6+30*kp+25*Math.min(Math.max(dmg,vis)/.35,1)+(p.win?15:0)};
}
function players(){
 const map={};
 for(const m of all) for(const p of m.players){
  const e=map[p.key]||={key:p.key,name:p.name,avatar:p.avatar,g:[]};
  e.name=p.name;e.avatar=p.avatar;e.g.push(game(m,p));
 }
 // 5 "wirtualnych" meczów po 50 pkt, żeby jedna gra nie dawała 1. miejsca
 return Object.values(map).map(e=>({...e,rating:(sum(e.g,x=>x.score)+250)/(e.g.length+5)})).sort((a,b)=>b.rating-a.rating);
}
const wr=g=>{const v=100*div(g.filter(x=>x.p.win).length,g.length);return `<span class="wr" style="background:linear-gradient(90deg,#bde5bd ${v}%,#f2c0c0 ${v}%)">${n1(v)}%</span>`};
const kda=g=>n1(sum(g,x=>x.p.k+x.p.a)/Math.max(sum(g,x=>x.p.d),1));
const table=(head,rows)=>`<div class="box"><table><tr>${head.map(h=>`<th>${h}</th>`).join('')}</tr>${rows.map(r=>`<tr>${r.map(c=>`<td>${c}</td>`).join('')}</tr>`).join('')}</table></div>`;

async function fetchAll(){
 all=(await api('/api/matches')).sort((a,b)=>a.date-b.date);
 try{
  const me=await api('/api/me');
  discordMembers=me.member?await api('/api/members'):[];
 }catch(e){
  discordMembers=[];
  if($('smsg')) $('smsg').textContent='Nie udało się pobrać kont Discord: '+e.message;
 }
}
async function showRanking(){
 await fetchAll();
 $('stats').innerHTML='<h2>Ranking</h2><p>Ocena meczu 0-100: KDA 30, udział w zabójstwach 30, obrażenia lub wizja 25, wygrana 15. Przy małej liczbie gier wynik jest ściągany do 50.</p>'+
 table(['Gracz','Miejsce','Punkty','Mecze','Win rate','KDA'],players().map((e,i)=>[link(e),i+1,n1(e.rating),e.g.length,wr(e.g),kda(e.g)]));
}
async function showPlayer(key){
 $('t4').click(); await showRanking();
 const e=players().find(x=>x.key===key); if(!e)return;
 const g=e.g, T=sum(g,x=>x.min), per=k=>(sum(g,x=>x.p[k])/T).toFixed(2), avg=k=>sum(g,x=>x[k])/g.length;
 const at15=k=>{const v=g.map(x=>x[k]).filter(v=>v!==null);if(!v.length)return '-';const a=sum(v,x=>x)/v.length;return (a>0?'+':'')+n1(a)};
 const best=f=>g.reduce((a,b)=>f(b)>f(a)?b:a), tag=x=>`${icon(x.p)}${new Date(x.m.date).toLocaleDateString('pl')}`;
 const bk=best(x=>(x.p.k+x.p.a)/Math.max(x.p.d,1)), bd=best(x=>x.p.dmg/x.min), bc=best(x=>x.p.cs/x.min), bv=best(x=>x.p.vision/x.min);
 const ch={};for(const x of g)(ch[x.p.champ]||=[]).push(x);
 const wins=g.filter(x=>x.p.win).length;
 $('stats').innerHTML=`<button onclick="showRanking()">Wróć do rankingu</button><h2>${playerIdentity(e)}</h2><div class="grid">`+
 table(['Ogólne',''],[['Bilans',`${wins}W ${g.length-wins}L`],['Win rate',wr(g)],['KDA',kda(g)],['CS/min',per('cs')],['Złoto/min',per('gold')],['Udział w złocie',n1(100*avg('gold'))+'%'],['Udział w zabójstwach',n1(100*avg('kp'))+'%'],['Punkty rankingowe',n1(e.rating)]])+
 table(['Champion','Gry','Win rate','KDA'],Object.values(ch).sort((a,b)=>b.length-a.length).map(c=>[icon(c[0].p),c.length,wr(c),kda(c)]))+
 table(['Rekordy','Wynik','Mecz'],[['KDA',`${bk.p.k}/${bk.p.d}/${bk.p.a}`,tag(bk)],['DPM',n1(bd.p.dmg/bd.min),tag(bd)],['CS/min',n1(bc.p.cs/bc.min),tag(bc)],['Wizja/min',n1(bv.p.vision/bv.min),tag(bv)]])+
 table(['Early game (15 min)',''],[['Różnica CS',at15('cs')],['Różnica złota',at15('gd')],['Różnica XP',at15('xp')],['Udział w first blood',n1(100*avg('fb'))+'%'],['Ofiara first blood',n1(100*avg('victim'))+'%']])+
 table(['Agresja',''],[['Obrażenia/min',per('dmg')],['Udział w obrażeniach',n1(100*avg('dmg'))+'%'],['K+A/min',((sum(g,x=>x.p.k+x.p.a))/T).toFixed(2)],['Solo kille',sum(g,x=>x.solo)],['Pentakille',sum(g,x=>x.p.penta)]])+
 table(['Wizja',''],[['Vision score/min',per('vision')],['Wardy/min',per('wards')],['Control wardy/min',per('pinks')],['Zniszczone wardy/min',per('cleared')]])+'</div>';
}
document.addEventListener('click',e=>{const a=e.target.closest('[data-p]');if(a){e.preventDefault();showPlayer(a.dataset.p)}});
function show(e){const el=e.target.closest?.('[data-tip]'),t=$('tip');t.hidden=!el;if(!el)return;t.innerHTML=el.dataset.tip;const r=el.getBoundingClientRect();t.style.left=Math.max(4,Math.min(r.left,innerWidth-290))+'px';t.style.top=r.bottom+8+'px'}
for(const ev of ['mouseover','focusin','click'])document.addEventListener(ev,show);
addEventListener('scroll',()=>$('tip').hidden=true,true);
