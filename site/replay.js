// Reads a Pokemon Showdown battle log into one game record, and checks goals against it.
// The app keeps the original log and runs this each time, so anything added here works on every saved game.
export const VERSION=1;
export const idOf=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]/g,'');
const WX={sunnyday:'sun',desolateland:'sun',raindance:'rain',primordialsea:'rain',sandstorm:'sand',snow:'snow',snowscape:'snow',hail:'snow'};
const TER={electricterrain:'electric',grassyterrain:'grassy',psychicterrain:'psychic',mistyterrain:'misty'};
const plain=s=>String(s||'').replace(/^(move|ability|item): ?/,'').trim();
const strip=s=>s.replace(/<[^>]*>/g,'').replace(/&rarr;/g,'→').replace(/&amp;/g,'&').replace(/&#39;|&apos;/g,"'").replace(/&quot;/g,'"');
// Pulls the log out of whatever was pasted: a raw log, replay JSON, or a downloaded replay page.
export function logFrom(text){let t=String(text||'').trim();
  if(t[0]==='{'){try{t=JSON.parse(t).log||''}catch{return''}}
  else{const m=t.match(/<script[^>]*class="battle-log-data"[^>]*>([\s\S]*?)<\/script>/);if(m)t=m[1].replace(/\\\//g,'/')}
  return/^\|player\|p[12]\|/m.test(t)&&/^\|(start|switch)\|?/m.test(t)?t.replace(/\r/g,''):''}
// Leaves out chat, joins and timer lines before saving.
export const slim=log=>log.split('\n').filter(l=>!/^\|(c|c:|chat|j|J|l|L|n|N|join|leave|name|inactive|inactiveoff|html|debug|-hint)\|/.test(l)).join('\n');
// A replay link in any of its forms gives the replay's id.
export const linksIn=text=>[...new Set([...String(text||'').matchAll(/replay\.pokemonshowdown\.com\/([a-z0-9]+-?[a-z0-9-]*\d[a-z0-9-]*)/gi)].map(m=>m[1].replace(/\.(json|log)$/,'')))];
// no(species name) gives a number shared by every form of a species.
export function parse(log,no){
  const g={v:VERSION,format:'',gen:0,date:0,rated:false,set:null,turns:0,winner:null,end:'',events:[],sides:{}};
  for(const k of['p1','p2'])g.sides[k]={name:'',rating:null,after:null,size:0,mons:[],special:[]};
  const nick={p1:{},p2:{}},hp={};let turn=0,mv=null,change='',lastFake=null,chip=null;const sick={};
  const side=k=>g.sides[k],ev=(k,o)=>{const e={t:turn,k,...o};g.events.push(e);return e};
  const at=ident=>{const m=/^(p[12])[a-c]?: (.*)$/.exec(ident||'');if(!m)return null;const i=nick[m[1]][m[2]];return i===undefined?null:{s:m[1],i}};
  const key=x=>x&&x.s+x.i,same=(a,b)=>!!a&&!!b&&a.s===b.s&&a.i===b.i,num=c=>/^0/.test(c||'')?0:(q=>q?Math.round(100*q[1]/(q[2]||100)):null)(/^(\d+)(?:\/(\d+))?/.exec(c||''));
  const find=(k,species)=>{const M=side(k).mons,n=no(species);let i=M.findIndex(m=>m.no===n);if(i<0){M.push({species,no:n,order:null,lead:false,items:[],abilities:[],moves:[],fainted:null,kos:[]});i=M.length-1}return i};
  const mon=x=>x&&side(x.s).mons[x.i],learn=(x,k,v)=>{const m=mon(x);v=plain(v);if(m&&v&&!m[k].includes(v))m[k].push(v)};
  const hit=x=>{if(!mv||!x)return null;return mv.hits.find(h=>same(h,x))||(mv.hits.push({...x,from:hp[key(x)]??100,to:hp[key(x)]??100,n:0}),mv.hits.at(-1))};
  for(const line of log.split('\n')){
    if(line==='|'||line===''){mv=null;continue}const p=line.split('|');if(p[0]!==''||!p[1])continue;const c=p[1],a=p.slice(2),tag=n=>(x=>x&&x.slice(n.length+3))(a.find(y=>typeof y==='string'&&y.startsWith(`[${n}] `))),has=n=>a.includes(`[${n}]`),who=at(a[0]);
    const from=tag('from')||'',of=at(tag('of'));if(/^item: /.test(from))learn(/^-damage|^-heal/.test(c)&&of&&c==='-damage'?of:who,'items',from);if(/^ability: /.test(from))learn(of||who,'abilities',from);
    if(c==='player'){if(a[1]&&side(a[0])&&!side(a[0]).name){side(a[0]).name=a[1];side(a[0]).rating=+a[3]||null}}
    else if(c==='gen')g.gen=+a[0];else if(c==='tier')g.format=a[0];else if(c==='rated')g.rated=true;else if(c==='gametype')g.type=a[0];else if(c==='t:'){g.date||=+a[0]*1000}
    else if(c==='uhtml'&&a[0]==='bestof'){const m=/Game (\d+).*?game-bestof\d+-([a-z0-9-]+)/s.exec(line);if(m)g.set={n:+m[1],id:m[2]}}
    else if(c==='poke'){const sp=a[1].split(',')[0].replace(/-\*$/,'');find(a[0],sp)}
    else if(c==='teamsize')side(a[0]).size=+a[1];
    else if(c==='showteam'){a.slice(1).join('|').split(']').forEach(x=>{const f=x.split('|');if(!f[0]&&!f[1])return;const m=side(a[0]).mons[find(a[0],f[1]||f[0])];m.sheet={item:f[2]||'',ability:f[3]||'',moves:(f[4]||'').split(',').filter(Boolean),nature:f[5]||''}})}
    else if(c==='turn'){turn=+a[0];g.turns=turn;mv=null}
    else if(c==='switch'||c==='drag'||c==='replace'){const[,s,slot,n]=/^(p[12])([a-c]?): (.*)$/.exec(a[0])||[];if(!s)continue;const i=find(s,a[1].split(',')[0]);nick[s][n]=i;const m=side(s).mons[i],x={s,i};
      if(m.order===null){m.order=side(s).mons.filter(q=>q.order!==null).length;m.lead=turn===0}hp[key(x)]=num(a[2]);if(c!=='replace')ev('switch',{...x,slot,hp:hp[key(x)],by:c==='drag'?'dragged':plain(from)});mv=null}
    else if(c==='move'){if(!who)continue;const m=a[1],t=at(a[2]);if(!/lockedmove|ability: Dancer|Magic Bounce/i.test(from))learn(who,'moves',m);mv=ev('move',{...who,m:idOf(m),name:m,aim:t,hits:[],fail:has('notarget')||has('still')&&!a[2]?'nothing to hit':'',copied:/ability|Magic Bounce/i.test(from)});
      const sp=tag('spread');if(sp)sp.split(',').forEach(q=>{const foe=/^(p[12])([a-c])$/.exec(q);if(!foe)return});if(t&&!same(t,who))hit(t);if(has('miss')&&t)hit(t).res='missed';if(mv.m==='fakeout')lastFake=mv}
    else if(c==='-damage'||c==='-heal'||c==='-sethp'){if(!who)continue;const b=hp[key(who)]??100,n=num(a[1]);hp[key(who)]=n;if(c==='-damage'){if(mv&&!from){const h=hit(who);if(!h.n)h.from=b;h.to=n;h.n++}else{const src=of&&of.s!==who.s?of:/^(psn|tox|brn)$/.test(from)?sick[key(who)]||null:null;ev('chip',{...who,from:b,to:n,by:plain(from),src});chip={...who,by:src,via:({psn:'poison',tox:'poison',brn:'burn'})[from]||plain(from)}}}else ev('heal',{...who,from:b,to:n,by:plain(from)||mv?.name||''})}
    else if(c==='faint'){if(who){mon(who).fainted=turn;const by=mv?.hits.some(h=>same(h,who)&&h.to===0)?{s:mv.s,i:mv.i,via:mv.name}:same(chip,who)&&chip.by?{...chip.by,via:chip.via}:null;if(by&&by.s!==who.s)mon(by).kos.push({i:who.i,t:turn,via:by.via});ev('faint',{...who,by})}}
    else if(c==='-miss'){const t=at(a[1]);if(t&&mv)hit(t).res='missed';else if(mv)mv.fail='missed'}
    else if(c==='-immune'){if(mv&&who&&!same(who,mv))hit(who).res='immune'}
    else if(c==='-fail'){if(mv){if(!who||same(who,mv))mv.fail='failed';else hit(who).res||='failed'}}
    else if(c==='-notarget'){if(mv)mv.fail='nothing to hit'}
    else if(c==='-block'||c==='-activate'){const w=idOf(plain(a[1]));if(mv&&who&&!same(who,mv)&&(c==='-block'||/^(protect|detect|spikyshield|kingsshield|banefulbunker|silktrap|burningbulwark|obstruct|maxguard|wideguard|quickguard|matblock|craftyshield)$/.test(w)))hit(who).res='blocked by '+plain(a[1]);else if(c==='-activate'&&/^ability: /.test(a[1]||''))learn(who,'abilities',a[1])}
    else if(c==='-crit'){const h=hit(who);if(h)h.crit=true}
    else if(c==='-supereffective'||c==='-resisted'){const h=hit(who);if(h)h.eff=c==='-resisted'?-1:1}
    else if(c==='-curestatus'){if(who)delete sick[key(who)]}
    else if(c==='cant'){const why=plain(a[1]);if(who)ev('cant',{...who,why});if(why==='flinch'&&lastFake&&lastFake.t===turn){const h=lastFake.hits.find(h=>same(h,who));if(h)h.flinch=true}}
    else if(c==='-boost'||c==='-unboost'){if(who)ev('boost',{...who,stat:a[1],n:(c==='-boost'?1:-1)*+a[2],by:from?plain(from):mv?.name||change,src:mv?{s:mv.s,i:mv.i}:null})}
    else if(c==='-ability'){learn(who,'abilities',a[1]);change=a[1];if(who)ev('ability',{...who,name:a[1]})}
    else if(c==='-item'||c==='-enditem'){if(!/^move: (Knock Off|Thief|Trick|Switcheroo|Bestow)/.test(from)||c==='-enditem')learn(who,'items',a[1]);if(who)ev(c==='-item'?'item':'itemused',{...who,name:a[1]})}
    else if(c==='-weather'){if(has('upkeep'))continue;const w=WX[idOf(a[0])];if(!w){ev('field',{what:'wx',v:'',on:false});continue}const src=of||(mv&&{s:mv.s,i:mv.i});ev('field',{what:'wx',v:w,on:true,...(src||{}),by:plain(from)||mv?.name||''})}
    else if(c==='-fieldstart'||c==='-fieldend'){const w=idOf(plain(a[0])),src=of||(mv&&{s:mv.s,i:mv.i});ev('field',{what:TER[w]?'ter':w==='trickroom'?'tr':w,v:TER[w]||w,on:c==='-fieldstart',...(c==='-fieldstart'?src||{}:{}),by:plain(from)||mv?.name||''})}
    else if(c==='-sidestart'||c==='-sideend'){const s=(a[0]||'').slice(0,2);ev('side',{s,v:idOf(plain(a[1])),on:c==='-sidestart',src:c==='-sidestart'&&mv?{s:mv.s,i:mv.i}:null})}
    else if(c==='-status'||c==='-start'){if(c==='-status'&&who){const q=of||(mv&&{s:mv.s,i:mv.i});if(q&&q.s!==who.s)sick[key(who)]={s:q.s,i:q.i}}if(who)ev(c.slice(1),{...who,v:c==='-start'?plain(a[1]):a[1],src:mv?{s:mv.s,i:mv.i}:null});if(c==='-start'&&a[1]==='Dynamax'&&who)special('dynamax',who,/Gmax/.test(a[2]||'')?'Gigantamax':'')}
    else if(c==='detailschange'||c==='-formechange'){if(who)mon(who).now=a[1].split(',')[0]}
    // Every once-per-battle mechanic lands in one list, so new ones only need a line here.
    else if(c==='-mega'){learn(who,'items',a[2]);special('mega',who,mon(who)?.now||'')}
    else if(c==='-primal')special('primal',who,'');else if(c==='-burst')special('ultra',who,'');else if(c==='-zpower')special('z',who,'');else if(c==='-terastallize')special('tera',who,a[1]||'')
    else if(c==='-message'){if(/forfeited/.test(a[0]))g.end='forfeit';else if(/inactivity|ran out of time/.test(a[0]))g.end='time'}
    else if(c==='win')g.winner=side('p1').name===a[0]?'p1':side('p2').name===a[0]?'p2':null;else if(c==='tie')g.winner='tie'
    else if(c==='raw'){const m=/^(.*?)'s rating: (\d+) → (\d+)/.exec(strip(a.join('|')));if(m)for(const k of['p1','p2'])if(side(k).name===m[1]){side(k).rating=+m[2];side(k).after=+m[3]}}
  }
  function special(kind,x,to){if(!x)return;side(x.s).special.push({kind,i:x.i,t:turn,to});ev('special',{...x,kind,to})}
  return g}
// A game typed in by hand (Pokemon Champions). Gives the same record as parse, minus what can't be known: turns, hits and damage.
// c: {date, res:'w'|'l'|'t', end:'ff' if someone forfeited, name, me, them}, each side {six:[species ids], four:[lead, lead, back, back] with null for unseen, mega, d:{id:{ko,out,mv,hits:[{m,p,to}]}} (p: percent of full HP, to: who it hit, if given), set:{id:{item,ability,moves,nature}}}
export function fromForm(c,no){
  const side=(q,name)=>{const four=(q.four||[]).slice(0,4),d=q.d||{},mons=q.six.map(k=>{const i=four.indexOf(k),x=i<0?{}:d[k]||{},s=q.set?.[k];return{species:k,no:no(k),order:i<0?null:i,lead:i===0||i===1,items:[],abilities:[],moves:[],mv:x.mv||[],hits:x.hits||[],fainted:x.out?0:null,kos:Array.from({length:x.ko||0},()=>({i:-1,t:0,via:''})),...(s?{sheet:s}:{})}}),z=q.mega?no(q.mega):null,i=mons.findIndex(m=>m.no===z&&m.order!==null);
    return{name:name||'',rating:null,after:null,size:4,mons,special:i<0?[]:[{kind:'mega',i,t:0,to:q.mega}]}};
  const p1=side(c.me,'You'),p2=side(c.them,c.name);for(const[a,b]of[[p1,p2],[p2,p1]])a.mons.forEach(m=>m.hits=m.hits.map(h=>({m:h.m,p:h.p,to:b.mons.findIndex(q=>q.species===h.to)})));
  return{v:VERSION,hand:true,known:[...p1.mons,...p2.mons].some(m=>m.kos.length||m.fainted!==null),format:'Pokemon Champions',gen:0,date:c.date||0,rated:true,set:null,turns:0,winner:({w:'p1',l:'p2',t:'tie'})[c.res]||null,end:c.end==='ff'?'forfeit':'',events:[],sides:{p1,p2}}}
export const other=s=>s==='p1'?'p2':'p1';
const landed=h=>!h.res;
// Did a goal happen? Returns {st:'yes'|'no'|'skip'|'ask', txt}. 'skip' means it never came up.
// goal: as saved in the app. my: which side. mine and foe: species numbers. dex tells which moves only have a status effect.
// A goal that counts on fainted allies or hits taken is yours to answer unless it plainly worked: the stacks aren't counted here.
export function judge(goal,g,my,mine,foe,env){const r=judged(goal,g,my,mine,foe,env);
  return goal.pw&&r.st!=='skip'&&!(goal.t==='ko'&&r.st==='yes')?{st:'ask',txt:`${r.txt} The app doesn't know how strong the move was by then.`}:r}
function judged(goal,g,my,mine,foe,env){
  const me=g.sides[my],them=g.sides[other(my)],i=me.mons.findIndex(m=>m.no===mine),lim=+goal.when||0,tn=t=>t?`turn ${t}`:'the lead',late=t=>lim&&t>lim,E=g.events;
  if(i<0)return{st:'skip',txt:'It wasn\'t on the team in this game.'};const M=me.mons[i];
  if(M.order===null)return{st:'skip',txt:me.size&&me.mons.filter(m=>m.order!==null).length<me.size?'It never came in.':'You didn\'t bring it.'};
  if(goal.t==='own')return{st:'ask',txt:'Only you can judge this one.'};
  // When someone quits, whoever was still standing isn't marked down for things it never got to.
  const cut=!!g.end&&M.fainted===null,quit=' The game ended early.',miss=why=>cut&&(!lim||g.turns<=lim)?{st:'skip',txt:why+quit}:{st:'no',txt:why};
  const kos=(n,had)=>{if(!cut)return{st:'no',txt:had+(M.fainted?` It fainted on turn ${M.fainted}.`:'')};
    const left=(them.size||4)-Math.max(them.mons.filter(m=>m.fainted!==null).length,me.mons.reduce((a,m)=>a+m.kos.length,0)),on={};E.forEach(e=>{if(e.k==='switch'&&e.s===my)on[e.slot]=e.i});
    return g.winner===my&&n-M.kos.length===1&&left>0&&(g.hand||Object.values(on).includes(i))?{st:'ask',txt:`${had} They quit${g.hand?'':` with ${left} left`} while it was still in. Was it about to get the last KO it needed?`}:{st:'skip',txt:had+quit}};
  const j=foe===undefined||foe===null?-1:them.mons.findIndex(m=>m.no===foe);
  if(foe!==undefined&&foe!==null){if(j<0)return{st:'skip',txt:'They didn\'t have it.'};if(them.mons[j].order===null)return{st:'skip',txt:'It never came in.'}}
  if(g.hand){if(goal.t==='kos'&&g.known){const n=M.kos.length;const had=n?`${n} ${n===1?'KO':'KOs'}.`:'No KOs.';return n>=(goal.n||1)?{st:'yes',txt:had}:kos(goal.n||1,had)}
    if((goal.t==='ko'||goal.t==='live')&&j>=0&&(goal.n||1)===1){const out=goal.t==='ko',[a,b,bi]=out?[M,them.mons[j],j]:[them.mons[j],M,i],h=a.hits.filter(h=>h.to===bi&&(!goal.mv||h.m===goal.mv)).sort((x,y)=>y.p-x.p)[0];
      if(h){const txt=`${env.move(h.m)} did ${h.p}%.`;if(h.p>=100)return{st:out?'yes':'no',txt};if(g.known&&b.fainted===null)return{st:out?'no':'yes',txt};return{st:'ask',txt:txt+' It may not have been at full HP.'}}}
    if(['wx','sc','dis','sup','set'].includes(goal.t)&&goal.mv&&!goal.mv.startsWith('ab:')&&M.mv.length&&!M.mv.includes(goal.mv))return miss(`You didn't mark ${env.move(goal.mv)} as used.`);
    return{st:'ask',txt:'The app can\'t tell from a Champions game.'}}
  if(goal.t==='kos'){const n=goal.n||1,K=M.kos,L=K.map(k=>`${them.mons[k.i].species} on turn ${k.t} (${k.via})`).join(', ');
    if(K.length>=n)return{st:'yes',txt:`${K.length} ${K.length===1?'KO':'KOs'}: ${L}.`};
    return kos(n,K.length?`Only ${K.length}: ${L}.`:'No KOs.')}
  const isMe=x=>x&&x.s===my&&x.i===i,isFoe=x=>x&&x.s!==my&&(j<0||x.i===j),used=E.filter(e=>e.k==='move'&&isMe(e)),gone=()=>M.fainted!==null?` It fainted on turn ${M.fainted}.`:'';
  const say=(hits,why,tried)=>{const ok=hits.find(h=>!late(h.t));if(ok)return{st:'yes',t:ok.t,txt:`Yes, on ${tn(ok.t)}.`};if(hits.length)return{st:'no',txt:`Too late, on ${tn(hits[0].t)}.`};return tried?{st:'no',txt:why}:miss(why)};
  if(goal.t==='wx'){const ab=goal.mv.startsWith('ab:')?goal.mv.slice(3):'',n=ab||env.move(goal.mv);const up=E.filter(e=>e.k==='field'&&e.on&&(e.what==='wx'||e.what==='ter')&&isMe(e)&&idOf(e.by)===idOf(n));return say(up,ab?`${ab} never set it.${gone()}`:used.some(e=>e.m===goal.mv)?`${n} was used but didn't go up.`:`${n} was never used.${gone()}`,!ab&&used.some(e=>e.m===goal.mv))}
  if(goal.mv==='tailwind')return say(E.filter(e=>e.k==='side'&&e.on&&e.v==='tailwind'&&isMe(e.src)),`Tailwind never went up.${gone()}`);
  if(goal.mv==='trickroom')return say(E.filter(e=>e.k==='field'&&e.on&&e.what==='tr'&&isMe(e)),`Trick Room never went up.${gone()}`);
  if(goal.mv==='ab:Intimidate'){const r=[];E.forEach((e,k)=>{if(e.k!=='ability'||!isMe(e)||e.name!=='Intimidate')return;for(let q=k+1;q<E.length&&!['ability','move','switch'].includes(E[q].k)||q<E.length&&E[q].k==='ability'&&E[q].s!==my;q++)if(E[q].k==='boost'&&E[q].stat==='atk'&&E[q].n<0&&isFoe(E[q])){r.push(E[q]);break}});return say(r,'It never lowered their Attack.')}
  if(['sc','dis','sup','set'].includes(goal.t)){const n=env.move(goal.mv),u=used.filter(e=>e.m===goal.mv);if(!u.length)return miss(`${n} was never used.${gone()}`);
    if(goal.t==='sup'||goal.t==='set'){const f=u.find(e=>e.fail);return say(u.filter(e=>!e.fail),`${n} failed on ${tn(f?.t)}.`,true)}
    const good=u.filter(e=>!e.fail&&e.hits.some(h=>isFoe(h)&&landed(h)));if(good.length)return say(good);
    const at=u.flatMap(e=>e.hits.filter(isFoe).map(h=>({...h,t:e.t})));if(!at.length)return{st:'no',txt:j>=0&&u.some(e=>e.hits.length)?`Used, but never on ${them.mons[j].species}.`:`${n} ${u[0].fail==='failed'?'failed':'had nothing to hit'} on ${tn(u[0].t)}.`};return{st:'no',txt:`On ${tn(at[0].t)} it was ${at[0].res||'stopped'}.`}}
  if(goal.t==='live'||goal.t==='ko'){const out=goal.t==='ko',H=E.filter(e=>e.k==='move'&&(out?isMe(e):isFoe(e))&&(!goal.mv||e.m===goal.mv)).flatMap(e=>e.hits.filter(h=>(out?isFoe(h):isMe(h))&&h.n>0&&!h.res).map(h=>({...h,t:e.t,name:e.name})));
    const what=out?'You never hit it':'It never hit you';if(!H.length)return{st:'skip',txt:`${what}${goal.mv?` with ${env.move(goal.mv)}`:''}.`};
    const need=goal.n===2?2:1;let best=null;
    if(need===1)for(const h of H){const dead=h.to===0,fair=h.from>=(out?100:95);const d=h.from-h.to;
        const r=dead?(fair?{st:out?'yes':'no',txt:`${h.name} KO'd from ${h.from}% on ${tn(h.t)}${h.crit?' with a crit':''}.`}:{st:out?'skip':'ask',txt:`${h.name} KO'd on ${tn(h.t)}, but it was already down to ${h.from}%.`}):{st:out?(fair?'no':'skip'):'yes',txt:`${h.name} did ${d}% on ${tn(h.t)}.`};
        const rank={no:3,yes:2,ask:1,skip:0};if(!best||(out?r.st==='yes'&&best.st!=='yes'||best.st==='skip':rank[r.st]>rank[best.st]))best=r}
    else{const dead=H.findIndex(h=>h.to===0);if(H.length<2&&dead<0)return{st:'skip',txt:'Only one hit happened.'};best=out?dead>=0&&dead<2?{st:'yes',txt:`KO'd in ${dead+1===1?'one hit':'two hits'} on ${tn(H[dead].t)}.`}:{st:'no',txt:`Still at ${H[1].to}% after two hits.`}:dead>=0&&dead<2?{st:'no',txt:`Fainted to hit ${dead+1} on ${tn(H[dead].t)}.`}:{st:'yes',txt:`Took two hits and had ${H[1].to}% left.`}}
    return best}
  if(goal.t==='fast'){let tr=false;const tw={p1:false,p2:false},spe={},T={};let bad=false;
    for(const e of E){if(e.k==='field'&&e.what==='tr')tr=e.on;if(e.k==='side'&&e.v==='tailwind')tw[e.s]=e.on;if(e.k==='boost'&&e.stat==='spe')spe[e.s+e.i]=(spe[e.s+e.i]||0)+e.n;if(e.k==='switch')spe[e.s+e.i]=0;
      if(e.k==='move'&&(isMe(e)||isFoe(e))&&!e.copied){const q=T[e.t]??={a:[]};q.a.push({me:isMe(e),p:env.prio(e.m),ok:!tr&&tw[my]===!!goal.x&&!tw[other(my)]&&!spe[e.s+e.i]})}}
    for(const t in T){const q=T[t].a;if(q.length===2&&q[0].me!==q[1].me){if(q[0].p===q[1].p&&q[0].ok&&q[1].ok)return q[0].me?{st:'yes',txt:`You moved first on ${tn(+t)}.`}:{st:'no',txt:`It moved first on ${tn(+t)}.`};bad=true}}
    return{st:'skip',txt:bad?`They never moved in the same turn at normal speed${goal.x?' with only your Tailwind up':''}.`:'They never moved in the same turn.'}}
  return{st:'ask',txt:''}}

// Who had the upper hand while each Pokemon was out, like Corsi in hockey: all the damage its side dealt and took while it was on the field,
// by anyone, and the same for the rest of the game. Only counts damage one side did to the other, so recoil and hitting your partner are out.
// Gives {p1:[...], p2:[...]}, one per Pokemon: {on:{f,a,t}, off:{f,a,t}} with f dealt, a taken, t turns; null if it never came in.
export function field(g){const R={},at={p1:{},p2:{}},seen={p1:{},p2:{}},all={p1:0,p2:0};
  for(const k of['p1','p2'])R[k]=g.sides[k].mons.map(m=>m.order===null?null:{on:{f:0,a:0,t:0},off:{f:0,a:0,t:0}});
  const out=k=>[...new Set(Object.values(at[k]))],mark=t=>{if(t)for(const k in at)out(k).forEach(i=>(seen[k][i]??=new Set).add(t))};
  const hurt=(k,n)=>{if(!(n>0))return;const o=other(k);all[k]+=n;out(k).forEach(i=>R[k][i]&&(R[k][i].on.a+=n));out(o).forEach(i=>R[o][i]&&(R[o][i].on.f+=n))};
  for(const e of g.events){if(e.k==='switch')at[e.s][e.slot]=e.i;mark(e.t);
    if(e.k==='move')e.hits.forEach(h=>{if(h.s!==e.s&&h.n>0&&!h.res)hurt(h.s,h.from-h.to)});
    else if(e.k==='chip'&&e.src&&e.src.s!==e.s)hurt(e.s,e.from-e.to);
    else if(e.k==='faint')for(const z in at[e.s])if(at[e.s][z]===e.i)delete at[e.s][z]}
  for(const k of['p1','p2'])R[k].forEach((r,i)=>{if(!r)return;r.on.t=seen[k][i]?.size||0;r.off={f:all[other(k)]-r.on.f,a:all[k]-r.on.a,t:Math.max(0,g.turns-r.on.t)}});return R}
// Adds up a list of games. Each is {g, my, early, goals:[{key, name, st}]}. An early forfeit only counts for who was brought and the result; the caller decides which games belong together.
export function patterns(list){
  const rec=()=>({n:0,w:0,l:0}),add=(r,res)=>{r.n++;if(res)r[res]++;return r},get=(m,k,f)=>m[k]??=f(),foes={},leads={},fours={},mine={},special={},goals={},all=rec(),fresh=m=>({no:m.no,species:m.species,brought:rec(),of:0,led:0,kos:0,lost:0,moves:{},dealt:0,taken:0,dk:0,tk:0,kn:0,mk:0});let sets=new Set;
  for(const{g,my,goals:G,early}of list){const me=g.sides[my],them=g.sides[other(my)],res=g.winner===my?'w':g.winner===other(my)?'l':'';add(all,res);if(g.set)sets.add(g.set.id);
    const known=s=>!s.size||s.mons.filter(m=>m.order!==null).length>=s.size,all4=known(them);
    them.mons.forEach((m,i)=>{const f=get(foes,m.no,()=>({no:m.no,species:m.species,seen:rec(),brought:rec(),led:0,unsure:0,kos:0,how:{},moves:{},dealt:0,taken:0,dk:0,tk:0,kn:0,mk:0}));add(f.seen,res);if(m.order!==null){add(f.brought,res);if(m.lead)f.led++;if(!early)f.kos+=m.kos.length;them.special.filter(q=>q.i===i).forEach(q=>f.how[q.kind]=(f.how[q.kind]||0)+1)}else if(!all4)f.unsure++});
    const FL=g.hand||early?null:field(g);
    for(const[S,k,M]of[[me,my,mine],[them,other(my),foes]])S.mons.forEach((m,i)=>{if(m.order===null)return;const f=get(M,m.no,()=>M===mine?fresh(m):0);const seen=new Set;if(early)return;
      if(!g.hand||g.known)f.kn++;if(g.hand){if(m.mv.length)f.mk++;m.mv.forEach(id=>{(f.moves[id]??={id,name:'',used:0,games:0,hits:0,dmg:0,kos:0,stopped:0}).games++});
        // A side's damage counts for a game once any of its hits were entered. Damage taken needs to know who each hit landed on.
        const O=(S===me?them:me).mons.flatMap(q=>q.hits);if(S.mons.some(q=>q.hits.length)){f.dk++;m.hits.forEach(h=>{const q=f.moves[h.m];f.dealt+=h.p;if(q){q.hits++;q.dmg+=h.p}})}
        if(O.length&&O.every(h=>h.to>=0)){f.tk++;O.forEach(h=>{if(h.to===i)f.taken+=h.p})}return}f.dk++;f.tk++;f.mk++;const z=FL[k][i],w=f.fld??={g:0,on:{f:0,a:0,t:0},off:{f:0,a:0,t:0}};w.g++;for(const q of['on','off'])for(const v of['f','a','t'])w[q][v]+=z[q][v];
      for(const e of g.events){
        if(e.k==='move'){if(e.s===k&&e.i===i&&!e.copied){const q=f.moves[e.m]??={id:e.m,name:e.name,used:0,games:0,hits:0,dmg:0,kos:0,stopped:0};q.name||=e.name;q.used++;if(!seen.has(e.m)){seen.add(e.m);q.games++}
            const H=e.hits.filter(h=>h.s!==k);H.forEach(h=>{if(h.n>0&&!h.res){q.hits++;q.dmg+=h.from-h.to;f.dealt+=h.from-h.to}});if(e.fail||H.length&&H.every(h=>h.res))q.stopped++}
          e.hits.forEach(h=>{if(h.s===k&&h.i===i&&h.n>0&&!h.res&&e.s!==k)f.taken+=h.from-h.to})}
        else if(e.k==='chip'&&e.s===k&&e.i===i)f.taken+=e.from-e.to}
      m.kos.forEach(q=>{const z=Object.values(f.moves).find(z=>z.name===q.via);if(z)z.kos++})});
    const in4=me.mons.filter(m=>m.order!==null),two=me.mons.filter(m=>m.lead),group=(M,L)=>{const S=[...M].sort((a,b)=>String(a.no).localeCompare(String(b.no)));add(get(L,S.map(m=>m.no).join(),()=>({...rec(),mons:S.map(m=>m.species)})),res)};
    if(two.length===2)group(two,leads);if(in4.length===4)group(in4,fours);
    me.mons.forEach((m,i)=>{const f=get(mine,m.no,()=>fresh(m));f.of++;if(m.order===null)return;add(f.brought,res);if(m.lead)f.led++;if(early)return;f.kos+=m.kos.length;if(m.fainted!==null)f.lost++});
    if(me.special.length)me.special.forEach(q=>add(get(special,q.kind+me.mons[q.i].no+idOf(q.to),()=>({...rec(),kind:q.kind,species:me.mons[q.i].species,to:q.to})),res));else add(get(special,'none',()=>({...rec(),kind:'none'})),res);
    (early?[]:G||[]).forEach(q=>{const f=get(goals,q.key,()=>({key:q.key,name:q.name,yes:rec(),no:rec(),skip:0,ask:0}));if(q.st==='yes'||q.st==='no')add(f[q.st],res);else f[q.st]++})}
  const by=(o,f)=>Object.values(o).sort((a,b)=>f(b)-f(a));
  return{all,sets:sets.size,foes:by(foes,f=>f.seen.n*1000+f.brought.n),leads:by(leads,f=>f.n*1000+f.w),fours:by(fours,f=>f.n*1000+f.w),mine:by(mine,f=>f.brought.n),special:by(special,f=>f.n),goals:Object.values(goals)}}
