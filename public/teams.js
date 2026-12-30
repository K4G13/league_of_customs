let draft=null, known=[];
const names=[];
const info=n=>known.find(p=>p.name.toLowerCase()===n.toLowerCase());

async function showTeams(){
 await fetchAll();
 let list;try{list=await api('/api/members')}catch(e){$('teams').textContent=e.message;return}
 const stats=Object.fromEntries(players().map(e=>[e.key,e]));
 known=list.map(m=>{
  const e=stats[m.puuid];
  return {
   id:m.id,
   name:m.nick+(e?` (${e.name})`: ''),
   discordNick:m.nick,
   lolNick:e?.name||null,
   gameName:e?.name||null,
   key:m.puuid,
   discordAvatar:m.discordAvatar||null,
   rating:e?.rating,
   avatar:e?.g.at(-1).p.avatar||null
  };
 });
 $('teams').innerHTML=`<h2>Losowanie drużyn</h2><datalist id="known">${known.map(p=>`<option value="${esc(p.name)}">`).join('')}</datalist>
 <div class="search"><input id="q" placeholder="Szukaj gracza…" autocomplete="off"><div id="sug"></div></div><div id="names" class="row"></div>
 <button id="draw">Losuj kapitanów</button><p id="tmsg" role="status"></p><div id="draft" class="zones"></div>`;
 const found=()=>{const q=$('q').value.trim().toLowerCase();return known.filter(p=>!names.includes(p.name)&&`${p.discordNick||''} ${p.lolNick||''} ${p.name||''}`.toLowerCase().includes(q)).sort((a,b)=>a.discordNick.localeCompare(b.discordNick,'pl'))};
 const suggest=()=>{
  const list=found();
    $('sug').innerHTML=names.length<10?list.map(p=>`<button data-add="${esc(p.name)}">${playerIdentity(p)}</button>`).join(''):'';
 };
 const picked=()=>$('names').innerHTML=`<b>Wybrani: ${names.length}/10</b>`+names.map((n,i)=>{const p=info(n)||{name:n};return `<button data-rm="${i}" title="Usuń">${playerIdentity(p)} ✕</button>`}).join('');
 const add=n=>{if(names.length<10&&!names.includes(n))names.push(n);draft=null;$('draft').innerHTML='';$('q').value='';picked();$('q').focus();suggest()};
 $('q').oninput=$('q').onfocus=suggest;
 $('q').onkeydown=e=>{
  if(e.key==='Escape')$('sug').innerHTML='';
  if(e.key==='Enter'){e.preventDefault();const p=found()[0];if($('q').value.trim()&&p)add(p.name)}
 };
 $('sug').onclick=e=>{const b=e.target.closest('[data-add]');if(b){e.stopPropagation();add(b.dataset.add)}};
 $('names').onclick=e=>{const b=e.target.closest('[data-rm]');if(b){names.splice(+b.dataset.rm,1);draft=null;$('draft').innerHTML='';picked()}};
 picked();
 $('draw').onclick=()=>{
  if(names.length!==10){$('tmsg').textContent='Wybierz 10 graczy.';return}
  const mix=[...names];
  for(let i=9;i>0;i--){const j=Math.floor(Math.random()*(i+1));[mix[i],mix[j]]=[mix[j],mix[i]]}
  draft=mix.map((name,i)=>({name,zone:i<2?i+1:0,captain:i<2}));
  $('tmsg').textContent='Przeciągnij graczy do drużyn (na telefonie: dotknij).';render();
 };
 render();
}
function move(i,zone){
 const p=draft[i];
 if(!p||p.captain||(zone&&p.zone!==zone&&draft.filter(x=>x.zone===zone).length>=5))return;
 p.zone=zone;render();
}
function render(){
 if(!draft)return;
 $('draft').innerHTML=['Dostępni','Drużyna 1','Drużyna 2'].map((title,z)=>{
  const list=draft.map((p,i)=>({...p,i})).filter(p=>p.zone===z).sort((a,b)=>b.captain-a.captain);
  const avg=list.length?(sum(list,p=>info(p.name)?.rating??50)/list.length).toFixed(1):'-';
  return `<div class="zone" data-z="${z}"><h3>${title} (${list.length})</h3>${z?`<p>Średni ranking: ${avg}</p>`:''}${list.map(p=>{const player=info(p.name)||p;return `<div class="chip" draggable="${!p.captain}" data-n="${p.i}">${playerIdentity(player)}${p.captain?' <b>(kapitan)</b>':''}</div>`}).join('')}</div>`}).join('');
}
$('teams').addEventListener('dragstart',e=>{const c=e.target.closest?.('[data-n]');if(c)e.dataTransfer.setData('text/plain',c.dataset.n)});
$('teams').addEventListener('dragover',e=>{if(e.target.closest?.('[data-z]'))e.preventDefault()});
$('teams').addEventListener('drop',e=>{const z=e.target.closest?.('[data-z]');if(!z)return;e.preventDefault();const n=e.dataTransfer.getData('text/plain');if(n!=='')move(+n,+z.dataset.z)});
$('teams').addEventListener('click',e=>{const c=e.target.closest('[data-n]');if(!c)return;const i=+c.dataset.n,z=draft[i].zone;
 const full=t=>draft.filter(x=>x.zone===t).length>=5;
 move(i,z===0?(full(1)?2:1):z===1&&!full(2)?2:0)});
document.addEventListener('click',e=>{if($('sug')&&!e.target.closest('.search'))$('sug').innerHTML=''});
