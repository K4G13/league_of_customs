let me={};
async function account(){
 me=await api('/api/me').catch(()=>({}));
 $('who').innerHTML=me.id?'<a class="who" href="/auth/logout">Wyloguj</a>':'<a class="who" href="/auth/login">Zaloguj przez Discorda</a>';
 $('admin').hidden=!me.admin;
 $('mine').hidden=!me.member;
 if(me.admin){
  $('guild').value=me.guild||'';$('role').value=me.role||'';
  if(typeof devList==='function') devList();
 }
 if(me.member){
  await fetchAll();
  $('lol').innerHTML='<option value="">nie wybrano</option>'+players().sort((a,b)=>a.name.localeCompare(b.name,'pl')).map(p=>{const member=discordMembers.find(m=>m.puuid===p.key);return `<option value="${esc(p.key)}">${member?esc(member.nick)+' — ':''}${esc(p.name)}</option>`}).join('');
  $('lol').value=me.puuid||'';
  if(me.admin) await loadLinkedAccounts();
 }
}
async function loadLinkedAccounts(){
 const status=$('linked-msg'), rows=$('linked-rows');
 status.textContent='Ładowanie…';
 rows.innerHTML='';
 try{
  const members=await api('/api/members');
  const linked=members.filter(m=>m.puuid);
  if(!linked.length){
   status.textContent='Brak połączonych kont.';
   return;
  }
  const known=Object.fromEntries(players().map(p=>[p.key,p]));
  status.textContent=`Połączone konta: ${linked.length}`;
  rows.innerHTML='<tr><th>Połączony gracz</th></tr>'+linked.map(m=>{
   const player=known[m.puuid];
   const identity={key:m.puuid,name:player?.name||'Nick LoL niedostępny',gameName:player?.name||null,avatar:player?.g.at(-1).p.avatar};
   return `<tr><td>${playerIdentity(identity)}</td></tr>`;
  }).join('');
 }catch(e){
  status.textContent='Nie udało się pobrać listy: '+e.message;
 }
}
const act=(url,data,ok)=>async()=>{try{const r=await api(url,data());$('smsg').textContent=ok(r);account()}catch(e){$('smsg').textContent=e.message}};
$('savelink').onclick=act('/api/link',()=>({puuid:$('lol').value}),()=>'Zapisano konto LoL.');
$('savecfg').onclick=act('/api/config',()=>({guild:$('guild').value,role:$('role').value}),r=>'Zapisano. Osoby z rolą: '+r.count);
$('unlink').onclick=()=>{if(confirm('Odpiąć wszystkim konta LoL?'))act('/api/unlink',()=>({}),()=>'Odpięto konta.')()};
$('refresh-linked').onclick=loadLinkedAccounts;
$('t2').addEventListener('click',account);
account();
