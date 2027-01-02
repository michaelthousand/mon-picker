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
    else if(c==='-damage'||c==='-heal'||c==='-sethp'){if(!who)continue;const b=hp[key(who)]??100,n=num(a[1]);hp[key(who)]=n;if(c==='-damage'){if(mv&&!from){const h=hit(who);if(!h.n)h.from=b;h.to=n;h.n++}else{const src=of&&of.s!==who.s?of:/^(psn|tox|brn)$/.test(from)?sick[key(who)]||null:null;ev('chip',{...who,from:b,to:n,by:plain(from),src});chip={...who,by:src,via:({psn:'poison',tox:'poison',brn:'burn'})[from]||plain(from)}}}else ev('heal',{...who,from:b,to:n,by:plain(from)||(c==='-sethp'?'':mv?.name||'')})}
    else if(c==='faint'){if(who){mon(who).fainted=turn;const by=mv?.hits.some(h=>same(h,who)&&h.to===0)?{s:mv.s,i:mv.i,via:mv.name}:same(chip,who)&&chip.by?{...chip.by,via:chip.via}:null;if(by&&by.s!==who.s)mon(by).kos.push({i:who.i,t:turn,via:by.via});ev('faint',{...who,by})}}
    else if(c==='-miss'){const t=at(a[1]);if(t&&mv)hit(t).res='missed';else if(mv)mv.fail='missed'}
    else if(c==='-immune'){if(mv&&who&&!same(who,mv))hit(who).res='immune'}
    else if(c==='-fail'){if(mv){if(!who||same(who,mv))mv.fail='failed';else hit(who).res||='failed'}}
    else if(c==='-notarget'){if(mv)mv.fail='nothing to hit'}
    else if(c==='-block'||c==='-activate'){const w=idOf(plain(a[1]));if(w==='confusion'&&who)ev('conf',who);if(w==='substitute'&&who&&mv&&!same(who,mv))hit(who).sub=1;if(mv&&who&&!same(who,mv)&&(c==='-block'||/^(protect|detect|spikyshield|kingsshield|banefulbunker|silktrap|burningbulwark|obstruct|maxguard|wideguard|quickguard|matblock|craftyshield)$/.test(w)))hit(who).res='blocked by '+plain(a[1]);else if(c==='-activate'&&/^ability: /.test(a[1]||'')){learn(who,'abilities',a[1]);const d=at(tag('of'));if(w==='commander'&&who&&d)ev('cmd',{...who,d:d.i})}}
    else if(c==='-crit'){const h=hit(who);if(h)h.crit=true}
    else if(c==='-supereffective'||c==='-resisted'){const h=hit(who);if(h)h.eff=c==='-resisted'?-1:1}
    else if(c==='-curestatus'){if(who){delete sick[key(who)];ev('cure',{...who,v:a[1]})}}
    else if(c==='-prepare'){if(who)ev('prep',who)}
    else if(c==='-hitcount'){const h=mv?.hits.find(h=>same(h,who));if(h)h.cnt=+a[1]}
    else if(c==='cant'){const why=plain(a[1]);if(who)ev('cant',{...who,why});if(why==='flinch'&&lastFake&&lastFake.t===turn){const h=lastFake.hits.find(h=>same(h,who));if(h)h.flinch=true}}
    else if(c==='-boost'||c==='-unboost'){if(who)ev('boost',{...who,stat:a[1],n:(c==='-boost'?1:-1)*+a[2],by:from?plain(from):mv?.name||change,src:mv?{s:mv.s,i:mv.i}:null})}
    else if(c==='-clearallboost')ev('clear',{all:true});else if(c==='-clearboost'){if(who)ev('clear',who)}else if(c==='-setboost'){if(who)ev('setb',{...who,stat:a[1],n:+a[2]})}
    else if(c==='-ability'){learn(who,'abilities',a[1]);change=a[1];if(who)ev('ability',{...who,name:a[1]})}
    else if(c==='-item'||c==='-enditem'){if(!/^move: (Knock Off|Thief|Trick|Switcheroo|Bestow)/.test(from)||c==='-enditem')learn(who,'items',a[1]);if(who)ev(c==='-item'?'item':'itemused',{...who,name:a[1]})}
    else if(c==='-weather'){if(has('upkeep'))continue;const w=WX[idOf(a[0])];if(!w){ev('field',{what:'wx',v:'',on:false});continue}const src=of||(mv&&{s:mv.s,i:mv.i});ev('field',{what:'wx',v:w,on:true,...(src||{}),by:plain(from)||mv?.name||''})}
    else if(c==='-fieldstart'||c==='-fieldend'){const w=idOf(plain(a[0])),src=of||(mv&&{s:mv.s,i:mv.i});ev('field',{what:TER[w]?'ter':w==='trickroom'?'tr':w,v:TER[w]||w,on:c==='-fieldstart',...(c==='-fieldstart'?src||{}:{}),by:plain(from)||mv?.name||''})}
    else if(c==='-sidestart'||c==='-sideend'){const s=(a[0]||'').slice(0,2);ev('side',{s,v:idOf(plain(a[1])),on:c==='-sidestart',src:c==='-sidestart'&&mv?{s:mv.s,i:mv.i}:null})}
    else if(c==='-end'&&who&&idOf(plain(a[1]))==='substitute'){if(mv&&!same(who,mv))hit(who).sub=2;ev('subend',who)}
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
// tier and r0, r1: your level and rating before and after, if you entered them
export function fromForm(c,no){const g=formGame(c,no);Object.assign(g.sides.p1,{rating:c.r0||null,after:c.r1||null});g.tier=c.tier||'';return g}
function formGame(c,no){if(c.live||c.tt!==0&&c.turns?.some(t=>t.a.length))return fromTurns(c,no);
  const side=(q,name)=>{const four=(q.four||[]).slice(0,4),d=q.d||{},mons=q.six.map(k=>{const i=four.indexOf(k),x=i<0?{}:d[k]||{},s=q.set?.[k];return{species:k,no:no(k),order:i<0?null:i,lead:i===0||i===1,items:[],abilities:[],moves:[],mv:x.mv||[],hits:x.hits||[],fainted:x.out?0:null,kos:Array.from({length:x.ko||0},()=>({i:-1,t:0,via:''})),...(s?{sheet:s}:{})}}),z=q.mega?no(q.mega):null,i=mons.findIndex(m=>m.no===z&&m.order!==null);
    return{name:name||'',rating:null,after:null,size:4,mons,special:i<0?[]:[{kind:'mega',i,t:0,to:q.mega}]}};
  const p1=side(c.me,'You'),p2=side(c.them,c.name);for(const[a,b]of[[p1,p2],[p2,p1]])a.mons.forEach(m=>m.hits=m.hits.map(h=>({m:h.m,p:h.p,to:b.mons.findIndex(q=>q.species===h.to)})));
  return{v:VERSION,hand:true,known:[...p1.mons,...p2.mons].some(m=>m.kos.length||m.fainted!==null),format:'Pokemon Champions',gen:0,date:c.date||0,rated:true,set:null,turns:0,winner:({w:'p1',l:'p2',t:'tie'})[c.res]||null,end:c.end==='ff'?'forfeit':'',events:[],sides:{p1,p2}}}
// The same game with its turns typed in. Each turn is {a:[...]}, in the order things happened:
// {t:'mv',s,k,m,n,c,x,h:[{s,k,p,ko,cr,r,st,b,cf}],sb,e} a move (n: its name, c: 1 for a status move, x: it failed, b and sb: stat changes on the target and on itself like {spe:-1}, cf: confused, e: 1 once those could be entered; r: 'miss' | 'block' | 'immune' | 'sub' it hit a Substitute | 'broke' it broke one), {t:'sw',s,k,i,to} a switch (k null and i a slot when
// filling a gap), {t:'no',s,k,why} couldn't move, {t:'ko',s,k} fainted some other way, {t:'mg',s,k} Mega Evolved, {t:'hp',s,k,v} ended the turn at v%, {t:'st',s,k,v} got a status, {t:'fld',w,v} the weather (wx) or terrain (ter) is now v.
// c.k, from live games: what each one's ability is, as {me:{id:{a: ability, m: Mega ability, f: Mega id, sp: Speed}}}. With it, weather, terrain and Intimidate happen by themselves. s is 'me' or 'them', k a species id.
// {t:'chg',s,k,w,v,ko} HP that changed without an attack: w is one of these, v the percent of full HP it gained or lost, ko: it fainted from it.
export const CHG={sitrus:{n:'Sitrus Berry',v:25,f:'item: Sitrus Berry'},lefties:{n:'Leftovers',v:6,f:'item: Leftovers'},grassy:{n:'Grassy Terrain',v:6,f:'Grassy Terrain'},drain:{n:'Draining move',v:25,f:'drain'},heal:{n:'Healing move',v:50,f:'a healing move'},up:{n:'Other healing',v:10,f:'something else'},
  brn:{n:'Burn',v:-6,f:'brn'},psn:{n:'Poison',v:-12,f:'psn'},sand:{n:'Sandstorm',v:-6,f:'Sandstorm'},lorb:{n:'Life Orb',v:-10,f:'item: Life Orb'},recoil:{n:'Recoil',v:-15,f:'Recoil'},touch:{n:'Rocky Helmet or Rough Skin',v:-15,f:'Rocky Helmet or Rough Skin'},down:{n:'Other damage',v:-10,f:'something else'}};
const PS={me:'p1',them:'p2'};
export function walk(c,till=1/0){const W={sl:{},dead:{me:[],them:[]},st:{me:{},them:{}}};for(const s in PS)W.sl[s]=[c[s].four[0]||null,c[s].four[1]||null];(c.turns||[]).slice(0,till).forEach(t=>t.a.forEach(a=>step(W,a)));return W}
function step(W,a){const gone=(s,k)=>{if(!W.dead[s].includes(k))W.dead[s].push(k);const i=W.sl[s].indexOf(k);if(i>=0)W.sl[s][i]=null};
  if(a.t==='sw'){const i=a.k?W.sl[a.s].indexOf(a.k):a.i;if(i>=0)W.sl[a.s][i]=a.to}else if(a.t==='ko'||a.t==='chg'&&a.ko)gone(a.s,a.k);
  else if(a.t==='mv'){if(/^(slp|frz)$/.test(W.st[a.s][a.k]))delete W.st[a.s][a.k];a.h.forEach(h=>{if(h.st&&!h.r)W.st[h.s][h.k]=h.st;if(h.ko)gone(h.s,h.k)})}}
const BRINGS={Drought:['wx','sun'],Drizzle:['wx','rain'],'Sand Stream':['wx','sand'],'Snow Warning':['wx','snow'],'Electric Surge':['ter','electric'],'Grassy Surge':['ter','grassy'],'Psychic Surge':['ter','psychic'],'Misty Surge':['ter','misty']},WXS={sun:'sunnyday',rain:'raindance',sand:'sandstorm',snow:'snowscape'},FIRM=/^(Clear Body|Inner Focus|Oblivious|Own Tempo|Scrappy|Hyper Cutter|White Smoke|Good as Gold|Full Metal Body)$/;
// Written out as a battle log and read back, so typed games get everything replays do
function fromTurns(c,no){const L=['|player|p1|A','|player|p2|B','|teamsize|p1|4','|teamsize|p2|4'],W=walk({...c,turns:[]}),hp={},at=(s,k)=>`${PS[s]}${'ab'[W.sl[s].indexOf(k)]||''}: ${k}`,H=(s,k)=>hp[s+k]??100;let gaps=0,tr=0;const SCR={reflect:5,lightscreen:5,auroraveil:5,tailwind:4},ends=[],used={},fresh={},inMouth={};
  for(const s in PS)c[s].six.forEach(k=>L.push(`|poke|${PS[s]}|${k}|`));L.push('|start');for(const s in PS)W.sl[s].forEach(k=>k&&L.push(`|switch|${at(s,k)}|${k}|100/100`));
  const LEAD=['me','them'].flatMap(s=>W.sl[s].filter(Boolean).map(k=>({s,k})));
  const F={wx:['',0],ter:['',0]},evo={},K=(s,k)=>c.k?.[s]?.[k],abOf=(s,k)=>evo[s]===k?K(s,k)?.m:K(s,k)?.a;let now=0,late=0; // late: replacing a KO, so it arrives after the turn has been counted

  const field=(w,v,len=5,src='')=>{if(w==='wx')L.push(`|-weather|${WXS[v]||'none'}${src}`);else L.push(v?`|-fieldstart|move: ${v} Terrain${src}`:`|-fieldend|move: ${F.ter[0]} Terrain`);F[w]=[v,v?Math.max(1,now)+late+len-1:0]};
  const arrive=(s,k)=>{const ab=abOf(s,k),B=BRINGS[ab],o=s==='me'?'them':'me';if(B&&(F[B[0]][0]!==B[1]||late&&F[B[0]][1]===now))field(...B,5,`|[from] ability: ${ab}|[of] ${at(s,k)}`);seeds();if(ab==='Special Order')L.push(`|-ability|${at(s,k)}|Special Order|boost`,`|-boost|${at(s,k)}|spa|1`);
    const dz=W.sl[s].find(q=>q==='dondozo'),tg=W.sl[s].find(q=>/^tatsugiri/.test(q||'')&&evo[s]!==q&&abOf(s,q)==='Commander');if(dz&&tg&&!inMouth[s]){inMouth[s]=1;L.push(`|-activate|${at(s,tg)}|ability: Commander|[of] ${at(s,dz)}`,...['atk','spa','spe','def','spd'].map(q=>`|-boost|${at(s,dz)}|${q}|2`))}
    if(ab==='Intimidate')L.push(`|-ability|${at(s,k)}|Intimidate`);if(ab==='Intimidate')for(const f of W.sl[o])if(f){const d=abOf(o,f)||'',x=at(o,f);if(d==='Guard Dog')L.push(`|-boost|${x}|atk|1`);else if(!FIRM.test(d)){L.push(`|-unboost|${x}|atk|1`);if(d==='Defiant')L.push(`|-boost|${x}|atk|2`);if(d==='Competitive')L.push(`|-boost|${x}|spa|2`)}}};
  const item=(s,k)=>used[s+k]?'':K(s,k)?.i||'',seeds=()=>{const v=F.ter[0],n=v&&v[0].toUpperCase()+v.slice(1)+' Seed';for(const s in PS)for(const k of W.sl[s])if(k&&v&&item(s,k)===n){used[s+k]=1;L.push(`|-enditem|${at(s,k)}|${n}`,`|-boost|${at(s,k)}|${/^(electric|grassy)$/.test(v)?'def':'spd'}|1`)}};
  const evolve=(s,k)=>{if(evo[s])return;evo[s]=k;L.push(`|detailschange|${at(s,k)}|${c[s].mega}`,`|-mega|${at(s,k)}|${k}`);if(c.k)arrive(s,k)};
  // Typed games from before Mega timing was recorded: count it from the first turn it did something
  const timed=c.turns.some(t=>t.a.some(a=>a.t==='mg'));
  const shift=(x,b)=>{for(const k in b||{})L.push(`|-${b[k]>0?'':'un'}boost|${x}|${k}|${Math.abs(b[k])}`)},die=(s,k,why)=>{L.push(`|-damage|${at(s,k)}|0 fnt${why||''}`,`|faint|${at(s,k)}`);hp[s+k]=0};
  if(c.k)LEAD.sort((a,b)=>(K(b.s,b.k)?.sp||0)-(K(a.s,a.k)?.sp||0)).forEach(q=>arrive(q.s,q.k));
  c.turns.forEach((t,n)=>{now=n+1;L.push(`|turn|${n+1}`);if(!timed)for(const s in PS)if(c[s].mega&&!evo[s]){const a=t.a.find(a=>a.t==='mv'&&a.s===s&&no(a.k)===no(c[s].mega));if(a)evolve(s,a.k)}t.a.forEach(a=>{
    if(a.t==='mg'){if(c[a.s].mega)evolve(a.s,a.k);return}if(a.t==='hp'){L.push('|',`|-sethp|${at(a.s,a.k)}|${a.v}/100`);hp[a.s+a.k]=a.v;return}if(a.t==='chg'){const q=CHG[a.w],b=H(a.s,a.k),x=at(a.s,a.k);if(!q||!b)return;L.push('|');if(a.ko){die(a.s,a.k,`|[from] ${q.f}`);step(W,a);return}const n=Math.max(1,Math.min(100,b+a.v));if(a.w==='sitrus'){used[a.s+a.k]=1;L.push(`|-enditem|${x}|Sitrus Berry`)}if(n!==b)L.push(`|-${a.v>0?'heal':'damage'}|${x}|${n}/100|[from] ${q.f}`);hp[a.s+a.k]=n;return}if(a.t==='st'){L.push(`|-status|${at(a.s,a.k)}|${a.v}`);W.st[a.s][a.k]=a.v;return}if(a.t==='fld'){L.push('|');if(F[a.w][0]!==a.v)field(a.w,a.v);return}
    if(a.t==='sw'){const out=!a.k||H(a.s,a.k)===0;step(W,a);L.push('|',`|switch|${at(a.s,a.to)}|${a.to}|${H(a.s,a.to)}/100`);if(c.k){fresh[a.s+a.to]=now;late=out?1:0;arrive(a.s,a.to);late=0}return}
    if(a.t==='no')L.push(`|cant|${at(a.s,a.k)}|${a.why}`);
    else if(a.t==='ko'){L.push('|');die(a.s,a.k,'|[from] other')}
    else{const me=at(a.s,a.k),st=W.st[a.s][a.k];if(st==='slp'||st==='frz')L.push(`|-curestatus|${me}|${st}|[msg]`);
      // A hit bigger than what we thought was left means it healed at some point. A KO means it had no more than the hit did.
      a.h.forEach(h=>{if(h.r||!h.p)return;const b=H(h.s,h.k),v=h.ko?h.p:h.p>=b?Math.min(100,h.p+1):b;if(v!==b){L.push(`|-sethp|${at(h.s,h.k)}|${v}/100`);hp[h.s+h.k]=v}});
      L.push(`|move|${me}|${a.n||a.m}|${a.h[0]?at(a.h[0].s,a.h[0].k):''}`);if(a.x)L.push(`|-fail|${me}`);
      else if(SCR[a.m]){const side=`${PS[a.s]}: A|move: ${a.n||a.m}`;if(!ends.some(q=>q[1]===`|-sideend|${side}`&&q[0]>=now)){L.push(`|-sidestart|${side}`);ends.push([now+SCR[a.m]-1,`|-sideend|${side}`])}}else if(a.m==='trickroom'){const on=!(tr>now-1&&tr);tr=on?now+4:0;const q=ends.find(q=>/Trick Room/.test(q[1])&&q[0]>=now);if(q)ends.splice(ends.indexOf(q),1);if(on)ends.push([now+4,'|-fieldend|move: Trick Room']);L.push(`|-field${on?'start':'end'}|move: Trick Room`)}else if(a.m==='substitute'){const b=H(a.s,a.k);L.push(`|-start|${me}|Substitute`);if(b>25){hp[a.s+a.k]=b-25;L.push(`|-damage|${me}|${b-25}/100`)}}else if(TER[a.m]){field('ter',TER[a.m]);seeds()}else if(WX[a.m])field('wx',WX[a.m]);
      a.h.forEach(h=>{const x=at(h.s,h.k);if(h.r){L.push(h.r==='miss'?`|-miss|${me}|${x}`:h.r==='sub'?`|-activate|${x}|move: Substitute|[damage]`:h.r==='broke'?`|-end|${x}|Substitute`:h.r==='block'?`|-activate|${x}|move: Protect`:`|-immune|${x}`);return}
        L.push(`|-hitcount|${x}|1`);if(h.cr)L.push(`|-crit|${x}`);if(h.ko)die(h.s,h.k);else if(h.p){hp[h.s+h.k]=Math.max(1,H(h.s,h.k)-h.p);L.push(`|-damage|${x}|${hp[h.s+h.k]}/100`)}else if(!a.c)gaps++;
        if(h.st&&!h.ko)L.push(`|-status|${x}|${h.st}`);if(!h.ko){if(h.cf)L.push(`|-start|${x}|confusion`);shift(x,h.b)}});if(!a.x){const low=Object.values(a.sb||{}).some(v=>v<0);if(low&&item(a.s,a.k)==='White Herb'){used[a.s+a.k]=1;L.push(`|-enditem|${me}|White Herb`);shift(me,Object.fromEntries(Object.entries(a.sb).filter(q=>q[1]>0)))}else shift(me,a.sb)}}
    step(W,a)});for(const w in F)if(F[w][0]&&F[w][1]===now){L.push('|');field(w,'')}ends.forEach(q=>q[0]===now&&L.push('|',q[1]));for(const s in PS)for(const k of W.sl[s])if(k&&abOf(s,k)==='Speed Boost'&&fresh[s+k]!==now)L.push('|',`|-boost|${at(s,k)}|spe|1`);L.push('|')});
  if(c.end==='ff')L.push('|-message|A forfeited.');const g=parse(L.join('\n'),no);
  Object.assign(g,{typed:true,auto:!!c.k?.me,noFx:!c.turns.some(t=>t.a.some(a=>a.e)),gaps,known:true,format:'Pokemon Champions',date:c.date||0,rated:true,winner:({w:'p1',l:'p2',t:'tie'})[c.res]||null});g.sides.p1.name='You';g.sides.p2.name=c.name||'';
  for(const s in PS){const S=g.sides[PS[s]];c[s].four.forEach(k=>{const m=k&&S.mons.find(m=>m.species===k);if(m&&m.order===null)m.order=S.mons.filter(q=>q.order!==null).length});S.mons.forEach(m=>{const q=c[s].set?.[m.species];if(q)m.sheet=q});
    if(c[s].mega&&!evo[s]&&!c.live){const i=S.mons.findIndex(m=>m.no===no(c[s].mega)&&m.order!==null);if(i>=0)S.special.push({kind:'mega',i,t:0,to:c[s].mega})}}
  return g}
export const other=s=>s==='p1'?'p2':'p1';
const landed=h=>!h.res;
// Did a goal happen? Returns {st:'yes'|'no'|'skip'|'ask', txt}. 'skip' means it never came up.
// goal: as saved in the app. my: which side. mine and foe: species numbers. dex tells which moves only have a status effect.
// A goal that counts on fainted allies or hits taken is yours to answer unless it plainly worked: the stacks aren't counted here.
export function judge(goal,g,my,mine,foe,env){const r=judged(goal,g,my,mine,foe,env);
  if(g.typed&&(r.st==='no'&&(goal.mv||'').startsWith('ab:')&&!(g.auto&&(goal.t==='wx'||goal.mv==='ab:Intimidate'))||r.st==='skip'&&g.gaps&&/hit it|hit you/.test(r.txt)))return{st:'ask',txt:'The turns you entered don\'t say.'};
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
// ---- Luck: what chance did against what it does on average. Only counts things that win or lose somebody an action: misses, paralysis, sleep,
// freezing, flinches and confusion. One action is 1. Crits, added statuses and random stat changes count for part of a move each (see WORTH).
// Champions rules: paralysis stops 1 action in 8. Sleep always costs the first action it would have taken, then wakes 1 time in 3 on the second and always by the third.
// Freezing thaws 1 time in 4 on each of the first two actions and always by the third.
// env: mv(id) -> {name,acc,phys,crit,sec:[{c,flinch,st}],multi,thaw}, share(side,mon,mega,ability) -> how likely it has that ability, known(side,mon,mega) -> {ab,types,lens (chance it holds Wide Lens),item}
const CRIT=[0,1/24,1/8,1/2,1],POX=['Poison','Steel'],SAFE={par:['Electric'],brn:['Fire'],frz:['Ice'],psn:POX,tox:POX};
function chance(m,a,d,f){let p=m.acc;if(p===true||p===undefined||a.ab==='No Guard'||d.ab==='No Guard')return null;const id=m.id;
  if(['thunder','hurricane'].includes(id)){if(f.wx==='rain')return null;if(f.wx==='sun')p=50}if(id==='blizzard'&&f.wx==='snow'||id==='toxic'&&a.types.includes('Poison'))return null;
  p=p/100*(a.ab==='Compound Eyes'?1.3:a.ab==='Victory Star'?1.1:a.ab==='Hustle'&&m.phys?.8:1)*(d.ab==='Sand Veil'&&f.wx==='sand'||d.ab==='Snow Cloak'&&f.wx==='snow'?.8:1)*(d.item==='Bright Powder'?.9:1)*(f.grav?5/3:1);
  const n=Math.max(-6,Math.min(6,f.acc-f.eva));p*=n>=0?(3+n)/3:3/(3-n);return p>=1?null:{p0:p,p1:Math.min(1,p*1.1)}}
// How much each extra is worth next to losing a move, from which side won 3,654 ladder games when they landed more or less often than they should (December 2026).
// prot: Protect used again right after it worked, with an attack coming. 544 of those swung games about 80% as much as a hit or a miss did (January 2027).
const WORTH={crit:.4,st:.5,stat:.2,prot:.8};
// Share one counter: each success in a row makes the next a third as likely. On ladder games a second worked 197 times in 578 and a third 6 in 52.
const STALL=/^(protect|detect|spikyshield|kingsshield|banefulbunker|silktrap|burningbulwark|obstruct|endure)$/;
// Abilities that go off 30% of the time. foe: it sits on the one being hit, and lands on the attacker. ct: only on contact.
// Checked on ladder games (December 2026): Flame Body went off 34 times in 123, Cursed Body 12 in 40.
export const MAYBE={'Flame Body':{st:'brn',foe:1,ct:1},Static:{st:'par',foe:1,ct:1},'Poison Point':{st:'psn',foe:1,ct:1},'Effect Spore':{any:1,foe:1,ct:1},'Cursed Body':{dis:1,foe:1},'Poison Touch':{st:'psn',ct:1},'Toxic Chain':{st:'tox'}};
export function luck(g,my,env){const E=g.events,X=[],Q={p1:{},p2:{}},side=k=>g.sides[k],crit={p1:{n:0,x:0},p2:{n:0,x:0}},fx={p1:{n:0,x:0},p2:{n:0,x:0}},stat={p1:{n:0,x:0},p2:{n:0,x:0}},prot={p1:{n:0,x:0},p2:{n:0,x:0}},ex=[],rolls={};let wx='',ter='',grav=false,turn=-1,acted=new Set,pend={};
  const q=e=>Q[e.s][e.i]??={st:'',miss:0,rest:false,acc:0,eva:0,inv:false,conf:false,mega:side(e.s).special.find(z=>z.i===e.i&&z.kind==='mega'&&!z.t)?.to||''},key=e=>e.s+e.i,kn=e=>env.known(e.s,side(e.s).mons[e.i],q(e).mega);
  const add=(e,kind,p,ok,m='')=>X.push({s:e.s,i:e.i,t:e.t,kind,p,ok,w:1,m});
  const next=(k,e)=>{for(let j=k+1;j<E.length&&E[j].t===e.t;j++)if(key(E[j])===key(e)&&['move','cant','chip'].includes(E[j].k))return E[j];return null};
  E.forEach((e,k)=>{if(e.t!==turn){turn=e.t;acted=new Set;pend={}}const z=e.s&&e.i!==undefined?q(e):null;
    // A flinch chance is settled when its target gets to its action
    if((e.k==='move'&&!e.copied||e.k==='cant')&&!acted.has(key(e))&&pend[key(e)]){const c=pend[key(e)];if(!c.sure&&(e.k==='move'||e.why==='flinch'||e.why==='par'))add(e,'flinch',1-c.c,e.why!=='flinch',c.m)}
    if(z?.conf&&['move','cant','chip'].includes(e.k)){z.conf=false;add(e,'conf',2/3,!(e.k==='chip'&&e.by==='confusion'))}
    if(e.k==='start'&&z&&e.v==='Disable')z.dis=e.t+4;if(e.k==='switch'){z.gd=null;z.dis=0;z.acc=z.eva=0;z.inv=z.conf=z.cf=false}
    else if(e.k==='special'){if(e.kind==='mega')z.mega=e.to}
    else if(e.k==='field'){if(e.what==='wx')wx=e.on?e.v:'';else if(e.what==='ter')ter=e.on?e.v:'';else if(e.what==='gravity')grav=e.on}
    else if(e.k==='boost'){if(e.stat==='accuracy')z.acc+=e.n;else if(e.stat==='evasion')z.eva+=e.n}
    else if(e.k==='prep')z.inv=true;else if(e.k==='conf')z.conf=true;
    else if(e.k==='status'){z.st=e.v;z.miss=0;z.rest=!!e.src&&e.src.s===e.s&&e.src.i===e.i}
    else if(e.k==='cure'){const n=next(k,e),pr=E[k-1],own=n&&n.k!=='chip'&&!(pr?.k==='itemused'&&key(pr)===key(e));
      if(own&&e.v==='slp'&&z.st==='slp'&&!z.rest&&z.miss===1)add(e,'slp',1/3,true);if(own&&e.v==='frz'&&z.st==='frz'&&z.miss<2&&!(n.k==='move'&&env.mv(n.m).thaw))add(e,'frz',1/4,true);z.st=''}
    else if(e.k==='cant'){if(e.why==='par')add(e,'par',7/8,false);else if(e.why==='slp'){if(!z.rest&&z.miss===1)add(e,'slp',1/3,false);z.miss++}else if(e.why==='frz'){if(z.miss<2)add(e,'frz',1/4,false);z.miss++}acted.add(key(e))}
    else if(e.k==='move'&&!e.copied){if(z.st==='par')add(e,'par',7/8,true);const m={...env.mv(e.m),id:e.m},a=kn(e),T=e.hits.filter(h=>key(h)!==key(e)&&(!h.res||h.res==='missed'));z.inv=false;
      // Only when something was aimed at it afterwards: otherwise it didn't matter, or it moved last and had to fail
      if(STALL.test(e.m)){const n=z.gd?.t===e.t-1?z.gd.n:0,ok=!e.fail;if(n&&E.slice(k+1).some(x=>x.t===e.t&&x.k==='move'&&x.s!==e.s&&x.hits?.some(h=>key(h)===key(e)))){const p=3**-n;prot[e.s].x+=p;if(ok)prot[e.s].n++;ex.push({s:e.s,i:e.i,t:e.t,kind:'prot',p,ok,got:ok?1:0,w:WORTH.prot,m:e.name,n,d:WORTH.prot*((ok?1:0)-p)*(e.s===my?1:-1)})}z.gd=ok?{t:e.t,n:n+1}:null}else z.gd=null;
      const plus=(kind,r,ok,h,more)=>{const w=kind==='crit'?crit:kind==='stat'?stat:fx;w[e.s].x+=r;if(ok)w[e.s].n++;ex.push({s:e.s,i:e.i,t:e.t,kind,p:r,ok,got:ok?1:0,w:WORTH[kind],m:e.name,to:h,...more,d:WORTH[kind]*((ok?1:0)-r)*(e.s===my?1:-1)})};
      const soon=f=>{for(let j=k+1;j<E.length&&!['move','switch','cant'].includes(E[j].k);j++)if(f(E[j]))return E[j];return null},moved=(s,i,b)=>soon(x=>x.k==='boost'&&x.s===s&&x.i===i&&b[x.stat]);
      T.forEach(h=>{const hz=q(h),d=kn(h),ok=!h.res,c=hz.inv?null:chance(m,a,d,{wx,grav,acc:z.acc,eva:hz.eva});
        if(c){const x={s:e.s,i:e.i,t:e.t,kind:'acc',c,ok,w:1/T.length,m:e.name,to:h,n:ok?m.multi?Math.min(m.multi,h.cnt||h.n||1):1:0,multi:m.multi||0};X.push(x);if(a.lens>0&&a.lens<1)(rolls[key(e)]??=[]).push(x);else x.p=a.lens?c.p1:c.p0}
        if(!ok||h.s===e.s)return;const hits=h.cnt||h.n||0;
        if(h.n>0&&m.crit>0&&m.crit<4&&!['Shell Armor','Battle Armor'].includes(d.ab)){const r=CRIT[Math.min(4,m.crit+(a.ab==='Super Luck'?1:0)+(['Scope Lens','Razor Claw'].includes(a.item)?1:0))];if(r<1)plus('crit',1-(1-r)**hits,!!h.crit,h)}
        // An ability that might go off. While nobody has seen it, the odds follow how likely it is to have that ability, less each time it didn't.
        if(h.n>0&&!g.noFx&&env.share)for(const nm in MAYBE){const A=MAYBE[nm],hold=A.foe?h:e,vic=A.foe?e:h,vz=q(vic),v=A.foe?a:d;if(A.ct&&(!m.contact||a.item==='Protective Pads'||a.ab==='Long Reach')||!A.foe&&(h.to===0||['Shield Dust'].includes(d.ab)||d.item==='Covert Cloak'||m.sec?.some(s=>s.st||s.any)))continue;
          if(A.dis?vz.dis>=e.t:vz.st||ter==='misty'||A.st&&SAFE[A.st]?.some(y=>v.types.includes(y))||A.any&&(v.types.includes('Grass')||v.ab==='Overcoat'||v.item==='Safety Goggles'))continue;
          const hz2=q(hold),sh=(hz2.sh??={})[nm]??=env.share(hold.s,side(hold.s).mons[hold.i],hz2.mega,nm);if(!sh)continue;const one=1-.7**(A.foe||!hits?Math.max(1,hits):hits),p=sh*one,got=soon(x=>key(x)===key(vic)&&(A.dis?x.k==='start'&&x.v==='Disable':x.k==='status'&&(A.any||x.v===A.st)));
          hz2.sh[nm]=got?1:sh*(1-one)/(1-p);fx[hold.s].x+=p;if(got)fx[hold.s].n++;ex.push({s:hold.s,i:hold.i,t:e.t,kind:'st',p,one,ok:!!got,got:got?1:0,w:WORTH.st,m:nm,to:{s:vic.s,i:vic.i},v:A.dis?'dis':got?.v,d:WORTH.st*((got?1:0)-p)*(hold.s===my?1:-1)})}
        if(h.to===0||a.ab==='Sheer Force'||d.ab==='Shield Dust'||d.item==='Covert Cloak')return;const up=a.ab==='Serene Grace'?2:1;
        m.sec?.forEach(v=>{const r=Math.min(1,v.c*up);if(v.self)return;if(v.flinch){if(!acted.has(key(h))&&d.ab!=='Inner Focus'){const w=pend[key(h)];pend[key(h)]=r>=1||w?.sure?{sure:true}:{c:w?1-(1-w.c)*(1-r):r,m:e.name}}return}
          if(r>=1)return;if(v.st||v.any){if(!hz.st&&!(v.st&&SAFE[v.st]?.some(y=>d.types.includes(y)))){const q=soon(x=>x.k==='status'&&key(x)===key(h));plus('st',r,!!q,h,{v:q?.v})}return}
          if(g.noFx)return;if(v.v){if(d.ab!=='Own Tempo'&&!hz.cf){const q=soon(x=>x.k==='start'&&/^confusion/i.test(x.v)&&key(x)===key(h));if(q)hz.cf=true;plus('st',r,!!q,h,{v:'conf'})}return}
          if(v.b&&!/^(Clear Body|White Smoke|Full Metal Body|Mirror Armor)$/.test(d.ab)&&d.item!=='Clear Amulet'){const q=moved(h.s,h.i,v.b);plus('stat',r,!!q,h,{b:q?{[q.stat]:q.n}:v.b,on:h})}})});
      // A chance to raise its own stats is rolled once, however many it hit
      if(!g.noFx&&a.ab!=='Sheer Force'&&T.some(h=>!h.res&&h.s!==e.s))m.sec?.forEach(v=>{const c=Math.min(1,v.c*(a.ab==='Serene Grace'?2:1));if(!v.self||c>=1)return;const q=moved(e.s,e.i,v.b);plus('stat',c,!!q,null,{b:q?{[q.stat]:q.n}:v.b,on:{s:e.s,i:e.i}})});
      acted.add(key(e))}});
  // An unseen Wide Lens: start from how many run it, then weigh how well both stories fit every roll it made this game
  const lens=[];for(const k in rolls){const R=rolls[k],x=R[0],u=kn(x).lens,fit=v=>R.reduce((a,r)=>{const p=r.c[v];return a*(r.multi&&r.ok?p**r.n*(r.n<r.multi?1-p:1):r.ok?p:1-p)},1),A=u*fit('p1'),B=(1-u)*fit('p0'),w=A+B?A/(A+B):u;R.forEach(r=>{r.v=w});lens.push({s:x.s,i:x.i,was:u,now:w})}
  const mean=(p,n)=>{let e=0;for(let j=1;j<=n;j++)e+=p**j;return e/n};
  for(const x of X){if(x.kind==='acc'){const f=v=>x.multi?mean(v,x.multi):v;x.odds=x.v===undefined?x.p:x.v*x.c.p1+(1-x.v)*x.c.p0;x.p=x.v===undefined?f(x.p):x.v*f(x.c.p1)+(1-x.v)*f(x.c.p0);x.got=x.multi?x.n/x.multi:x.ok?1:0}else x.got=x.ok?1:0;x.d=x.w*(x.got-x.p)*(x.s===my?1:-1)}
  const base=X.reduce((a,x)=>a+x.d,0),net=base+ex.reduce((a,x)=>a+x.d,0),sd=Math.sqrt([...X,...ex].reduce((a,x)=>a+x.w*x.w*x.p*(1-x.p),0));
  return{prot,net,base,sd,list:X,ex,all:[...X,...ex],crit,fx,stat,lens}}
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
        if(O.length&&O.every(h=>h.to>=0)){f.tk++;O.forEach(h=>{if(h.to===i)f.taken+=h.p})}return}f.mk++;if(!g.gaps){f.dk++;f.tk++;const z=FL[k][i],w=f.fld??={g:0,on:{f:0,a:0,t:0},off:{f:0,a:0,t:0}};w.g++;for(const q of['on','off'])for(const v of['f','a','t'])w[q][v]+=z[q][v]}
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
// ---- What a team is likely to lead and bring. A record is {m: six ids with the two leads first, s: how many came in}.
// Step 1 uses only the ladder: how often each Pokemon leads, which pairs go together, and what the same or nearly the same six did.
// The settings were picked by predicting ladder games it hadn't seen. Step 2 moves that toward your own games, counting each as w ladder-sized votes.
const lo=p=>Math.log(p/(1-p)),cap=p=>Math.max(.01,Math.min(.99,p)),pk=(a,b)=>a<b?a+'|'+b:b+'|'+a;
// Groups of four that keep turning up on the same teams. L: ladder teams, all: the wider pool usage is judged on, need: a Pokemon each group must have.
// Popular Pokemon land together by luck, so a group has to beat that by a lot (lift). Each pick is the one that explains the most teams not already
// covered, and never shares three with an earlier pick, since one team holds 15 different fours.
export function cores(L,{all=L,need='',most=10,lift=12,least=.01}={}){const U=new Map,use={};for(const x of all)for(const k of x.m)use[k]=(use[k]||0)+1;
  for(const x of L){const m=[...x.m].sort(),k=m.join(),u=U.get(k)||{m,n:0};u.n++;U.set(k,u)}
  const T=[...U.values()],F=new Map,floor=Math.max(6,least*L.length),out=[];
  T.forEach((u,t)=>{const m=u.m;for(let a=0;a<m.length;a++)for(let b=a+1;b<m.length;b++)for(let c=b+1;c<m.length;c++)for(let d=c+1;d<m.length;d++){const q=[m[a],m[b],m[c],m[d]];if(need&&!q.includes(need))continue;const k=q.join(),f=F.get(k)||{k:q,n:0,t:[]};f.n+=u.n;f.t.push(t);F.set(k,f)}});
  // How often luck alone would put these four on one team, going by how common each is
  const luck=q=>L.length*q.reduce((a,k)=>k===need?a:a*use[k]/all.length,need?60/125:360/1296);
  let C=[...F.values()].filter(f=>f.n>=floor&&f.n>=lift*luck(f.k));const got=new Set;
  while(out.length<most&&C.length){let top=null,v=0;for(const f of C){const w=f.t.reduce((a,t)=>a+(got.has(t)?0:T[t].n),0);if(w>v||w===v&&top&&f.n>top.n){top=f;v=w}}if(!top||v<floor/2)break;
    top.t.forEach(t=>got.add(t));out.push({k:top.k,n:top.n,x:top.n/luck(top.k)});C=C.filter(f=>f.k.filter(k=>top.k.includes(k)).length<3)}
  return{list:out.sort((a,b)=>b.n-a.n),cover:[...got].reduce((a,t)=>a+T[t].n,0)/(L.length||1)}}
export function ladder(L){const M={},P={};for(const x of L){x.m.forEach((k,i)=>{const f=M[k]??={on:0,ld:0,kn:0,br:0};f.on++;if(i<2)f.ld++;if(x.s===4){f.kn++;if(i<4)f.br++}
  for(let j=i+1;j<x.m.length;j++){const q=P[pk(k,x.m[j])]??={n:0,l:0};q.n++;if(i===0&&j===1)q.l++}})}return{L,M,P}}
const norm=a=>{const t=a.reduce((x,y)=>x+y,0)||1;return a.map(x=>x/t)},NEAR={6:1,5:.1,4:.05};
// Tuned on older ladder games and checked on 2,150 newer teams (December 2026): the real leads are the top pair 19% of the time and in the top three 42%, against 7% and 20% for guessing.
// pk0: how many sightings a pair needs to count on its own. pw, pf: pull overconfident chances back to how often they came true.
// Your games count the same as anyone's: weighting them more was tried, and it predicted worse than leaving them out.
export function foresee(six,C,own=[],tw=1,K=12,H={}){const{pk0=80,pw=.75,pf=.65}=H;const n=six.length,pairs=[],fours=[],f0={on:0,ld:0,kn:0,br:0};
  for(let a=0;a<n;a++)for(let b=a+1;b<n;b++){pairs.push([a,b]);for(let c=b+1;c<n;c++)for(let d=c+1;d<n;d++)fours.push([a,b,c,d])}
  const M=six.map(k=>C.M[k]||f0),pl=M.map(f=>(f.ld+1)/(f.on+3)),pb=M.map(f=>(f.br+8/3)/(f.kn+4)),ix=new Map(six.map((k,i)=>[k,i])),pi=(a,b)=>pairs.findIndex(p=>p[0]===Math.min(a,b)&&p[1]===Math.max(a,b)),fi=q=>{const s=[...q].sort((a,b)=>a-b).join();return fours.findIndex(f=>f.join()===s)};
  let Z=norm(pairs.map(([a,b])=>{const e=pl[a]*pl[b]*.6,q=C.P[pk(six[a],six[b])]||{n:0,l:0};return Math.exp(lo(pl[a])+lo(pl[b]))*(q.l+pk0*e)/(q.n+pk0)/e}));
  // Teams close to this one, as votes for a pair and for a four
  const votes=(R,wt)=>{const p=pairs.map(()=>0),f=fours.map(()=>0),on=six.map(()=>0),br=six.map(()=>0);let W=0,F=0;for(const x of R){let c=0;for(const k of x.m)if(ix.has(k))c++;const u=(NEAR[c+6-n]||0)*wt(x);if(!u)continue;const q=x.m.map(k=>ix.get(k));
      if(q[0]!==undefined&&q[1]!==undefined){p[pi(q[0],q[1])]+=u;W+=u}if(x.s===4){q.forEach((i,j)=>{if(i===undefined)return;on[i]+=u;if(j<4)br[i]+=u});if(q.slice(0,4).every(i=>i!==undefined)){f[fi(q.slice(0,4))]+=u;F+=u}}}return{p,f,W,F,on,br}},mix=(z,v,W,k)=>z.map((x,i)=>(v[i]+k*x)/(W+k));
  const V=votes(C.L,()=>1);Z=norm(mix(Z,V.p,V.W,8).map(z=>z**pw));const b1=pb.map((p,i)=>cap((V.br[i]+8*p)/(V.on[i]+8)));let Y=mix(norm(fours.map(q=>Math.exp(q.reduce((a,i)=>a+lo(b1[i]),0)))),V.f,V.F,8).map(z=>z**pf);Y=norm(Y);
  // Your games: first how each of these Pokemon was used against you, then any near-identical teams
  const wt=x=>(x.team?tw:1)*(x.w??1),A=six.map(()=>({a:0,t:0,on:0,ld:0,kn:0,br:0}));for(const x of own){const near=NEAR[x.m.filter(k=>ix.has(k)).length+6-n]||0;x.m.forEach((k,j)=>{const i=ix.get(k);if(i===undefined)return;const q=A[i];q[x.team?'t':'a']+=wt(x);
    const u=wt(x)*(1-near);q.on+=u;if(j<2)q.ld+=u;if(x.s===4){q.kn+=u;if(j<4)q.br+=u}})}
  if(own.length){const m=marg(Z,pairs,n),g=marg(Y,fours,n),sl=A.map((q,i)=>lo(cap((q.ld+K*m[i])/(q.on+K)))-lo(cap(m[i]))),sb=A.map((q,i)=>lo(cap((q.br+K*g[i])/(q.kn+K)))-lo(cap(g[i])));
    Z=norm(Z.map((z,k)=>z*Math.exp(sl[pairs[k][0]]+sl[pairs[k][1]])));Y=norm(Y.map((z,k)=>z*Math.exp(fours[k].reduce((a,i)=>a+sb[i],0))));const v=votes(own,wt);Z=mix(Z,v.p,v.W,K);Y=mix(Y,v.f,v.F,K)}
  const ml=marg(Z,pairs,n),mb=marg(Y,fours,n),a=A.reduce((s,q)=>s+q.a,0)/n,t=A.reduce((s,q)=>s+q.t,0)/n,by=f=>(x,y)=>f(y)-f(x);
  return{leads:pairs.map((q,k)=>{const best=fours.map((f,i)=>({f,p:Y[i]})).filter(z=>q.every(i=>z.f.includes(i))).sort(by(z=>z.p))[0];return{k:q.map(i=>six[i]),p:Z[k],back:best?best.f.filter(i=>!q.includes(i)).map(i=>six[i]):null}}).sort(by(z=>z.p)),
    fours:fours.map((q,k)=>({k:q.map(i=>six[i]),p:Y[k]})).sort(by(z=>z.p)),mons:six.map((k,i)=>({k,lead:ml[i],bring:Math.max(mb[i],ml[i])})).sort(by(z=>z.bring)),mix:{lad:K/(K+a+t),all:a/(K+a+t),team:t/(K+a+t)}}}
const marg=(Z,S,n)=>{const o=Array(n).fill(0);S.forEach((q,k)=>q.forEach(i=>o[i]+=Z[k]));return o};
// ---- The board as each turn begins. snaps[0] is the leads, snaps[t] is after turn t, once anyone who fainted has been replaced.
// Each side: mons by index with hp, status, stat changes, whether it's out or fainted, plus turns left on Tailwind and screens.
// sub: HP left on its Substitute, as a percent of its own full HP. subh: hits it has taken that nobody could see the size of (board.js works those out).
export function timeline(g){const S={p1:{on:{},m:{},tail:0,ref:0,ls:0,veil:0},p2:{on:{},m:{},tail:0,ref:0,ls:0,veil:0}},F={wx:'',ter:'',tr:0},out=[];
  for(const k in S)g.sides[k].mons.forEach((m,i)=>S[k].m[i]={hp:100,st:'',b:{},seen:false,ko:false,mega:'',gone:false,first:0,gd:-1,mv:[],sub:0,subh:[]});
  const LEN={tailwind:['tail',4],reflect:['ref',5],lightscreen:['ls',5],auroraveil:['veil',5]},put=(e,hp)=>{const m=S[e.s]?.m[e.i];if(m&&hp!==null&&hp!==undefined)m.hp=hp};
  const shot=t=>{const left=e=>e?Math.max(1,e-t):0,one=k=>{const a=S[k],act=Object.values(a.on).filter(i=>i!==null&&!a.m[i].ko);return{act:act.slice(),mons:g.sides[k].mons.map((_,i)=>({...a.m[i],b:{...a.m[i].b},mv:[...a.m[i].mv],subh:[...a.m[i].subh]})),size:g.sides[k].size||4,tail:left(a.tail),ref:left(a.ref),ls:left(a.ls),veil:left(a.veil)}};out.push({t,wx:F.wx,ter:F.ter,tr:left(F.tr),p1:one('p1'),p2:one('p2')})};
  let t=0;for(const e of g.events){while(e.t>t){shot(t);t++}const m=e.i!==undefined&&S[e.s]?.m[e.i];
    if(e.k==='switch'){const a=S[e.s],was=a.on[e.slot];let keep=0;if(was!==undefined&&was!==null){const o=a.m[was];o.b={};if(o.pass===e.t)keep=o.sub;o.sub=0;o.subh=[]}a.on[e.slot]=e.i;m.seen=true;m.inn=m.cmd=false;m.b={};m.sub=keep;m.subh=[];m.first=e.t+1;if(e.hp!==null)m.hp=e.hp}
    else if(e.k==='move'){if(!e.copied&&e.name!=='Struggle'&&!m.mv.includes(e.name))m.mv.push(e.name);if(/^(protect|detect|spikyshield|kingsshield|banefulbunker|silktrap|burningbulwark|obstruct)$/.test(e.m)&&!e.fail)m.gd=e.t;if(/^(shedtail|batonpass)$/.test(e.m)&&!e.fail)m.pass=e.t;e.hits.forEach(h=>{if(h.n>0)put(h,h.to);const d=S[h.s]?.m[h.i];if(d&&h.sub===1)d.subh.push([e.s,e.i,e.name]);if(d&&h.sub===2){d.sub=0;d.subh=[]}})}else if(e.k==='start'&&idOf(e.v)==='substitute'){m.sub=25;m.subh=[]}else if(e.k==='subend'){m.sub=0;m.subh=[]}else if(e.k==='chip'||e.k==='heal')put(e,e.to);
    // Tatsugiri is in Dondozo's mouth: it can't act or be hit until Dondozo faints, and Dondozo can't leave
    else if(e.k==='cmd'){m.inn=true;S[e.s].m[e.d].cmd=true}
    else if(e.k==='faint'){if(m.cmd)Object.values(S[e.s].m).forEach(q=>q.inn=false);m.inn=m.cmd=false;m.ko=true;m.hp=0;m.b={};m.sub=0;m.subh=[];const a=S[e.s];for(const s in a.on)if(a.on[s]===e.i)a.on[s]=null}
    else if(e.k==='status')m.st=e.v;else if(e.k==='cure')m.st='';else if(e.k==='boost')m.b[e.stat]=Math.max(-6,Math.min(6,(m.b[e.stat]||0)+e.n));else if(e.k==='setb')m.b[e.stat]=e.n;
    else if(e.k==='clear'){if(e.all)for(const k in S)Object.values(S[k].m).forEach(x=>x.b={});else if(m)m.b={}}
    else if(e.k==='special'&&e.kind==='mega')m.mega=e.to;else if(e.k==='itemused')m.gone=true;
    else if(e.k==='field'){if(e.what==='tr')F.tr=e.on?e.t+5:0;else if(e.what==='wx')F.wx=e.on?e.v:'';else if(e.what==='ter')F.ter=e.on?e.v:e.v===F.ter||!e.v?'':F.ter}
    else if(e.k==='side'&&LEN[e.v]){const[k,n]=LEN[e.v];S[e.s][k]=e.on?e.t+n:0}}
  while(t<=g.turns){shot(t);t++}return out}
const slotAt=(g,k,i,t)=>{let s='';for(const e of g.events){if(e.t>=t)break;if(e.k==='switch'&&e.s===k&&e.i===i)s=e.slot}return s};
// What someone actually did on a turn: a move and its target, a switch, or null when it never got to act
export function acted(g,k,i,t){const T=g.events.filter(e=>e.t===t),f=T.findIndex(e=>e.k==='move'),sl=slotAt(g,k,i,t),sw=T.find((e,j)=>e.k==='switch'&&e.s===k&&e.slot===sl&&(f<0||j<f));if(sw)return{t:'sw',to:sw.i,n:'switch',id:'switch'};const m=T.find(e=>e.k==='move'&&e.s===k&&e.i===i&&!e.copied);return m?{t:'mv',id:m.m,n:m.name,aim:m.aim?.s===other(k)?m.aim.i:-1}:null}
// Who a side has out as a turn starts
export const outOn=(g,k,t)=>{const s={};for(const e of g.events){if(e.t>=t)break;if(e.k==='switch'&&e.s===k)s[e.slot]=e.i}return Object.values(s)};
const didOf=(g,k,i,t)=>{const v=acted(g,k,i,t);return v?v.t==='sw'?{to:g.sides[k].mons[v.to].no}:{m:v.id,...(v.aim>=0?{at:g.sides[other(k)].mons[v.aim].no}:{})}:null};
// What both of a side's Pokemon did on a turn, by species number. did is null for one that never got to act.
export const turnDid=(g,k,t)=>outOn(g,k,t).map(i=>({no:g.sides[k].mons[i].no,did:didOf(g,k,i,t)}));
// A turn against a game plan. A: {species number: {m: move id, at: their species number, to: who comes in}}, a switch has to and no m.
// Each one is ok, off, none when it never got to act, or out when it wasn't there to follow the plan. A different target is only noted.
// ok overall: true when everyone followed, false when someone did something else, null when it can't be said.
export function planCheck(g,k,A,t=1){const S=g.sides,on=outOn(g,k,t),L=[];for(const[no,a]of Object.entries(A)){const i=on.find(i=>S[k].mons[i].no===+no);if(i===undefined){L.push({no:+no,a,did:null,st:'out',aim:0});continue}const did=didOf(g,k,i,t);let st='none',aim=0;
    if(did){st=(a.m?did.m===a.m:!did.m&&did.to===a.to)?'ok':'off';if(st==='ok'&&a.at&&did.at&&did.at!==a.at){const e=g.events.find(e=>e.t===t&&e.k==='move'&&e.s===k&&e.i===i&&!e.copied);aim=(e.hits||[]).some(h=>h.s!==k&&S[h.s].mons[h.i].no===a.at)?0:1}}
    L.push({no:+no,a,did,st,aim})}
  return{L,ok:!L.length||L.some(q=>q.st==='off')?L.length?false:null:L.every(q=>q.st==='ok')?true:null}}
// ---- Threat report: every attack that did damage to the other side, as it really happened.
// a, b: who hit and who got hit {s, i, sp: form at the time, no}. d: share of full HP lost, from: HP before, ko, cr: a crit, cap: HP or a Focus Sash cut it short, so it could have done more.
export function hitsOf(g){const up={p1:{},p2:{}},who=(s,i)=>({s,i,sp:up[s][i]||g.sides[s].mons[i].species,no:g.sides[s].mons[i].no}),L=[];
  for(const k in up)(g.sides[k].special||[]).forEach(z=>{if(z.kind==='mega'&&!z.t&&z.to)up[k][z.i]=z.to});
  for(const e of g.events){if(e.k==='special'&&e.kind==='mega'&&e.to)up[e.s][e.i]=e.to;if(e.k!=='move')continue;
    for(const h of e.hits||[]){if(h.s===e.s||!(h.n>0)||h.from==null||h.to==null||!(h.from>h.to))continue;const ko=h.to<=0;L.push({t:e.t,m:e.m,name:e.name,n:h.n,a:who(e.s,e.i),b:who(h.s,h.i),d:h.from-h.to,from:h.from,to:Math.max(0,h.to),ko,cr:!!h.crit,cap:ko||h.from>=99&&h.to<=1})}}return L}
export const LOWHP=35;
// How hard a move really hits. Cut-short hits only count when they already beat the average of the rest, and then it's an at-least. Crits are left out unless there's nothing else.
export function hitAvg(H){const av=L=>L.reduce((a,h)=>a+h.d,0)/L.length,use=H.some(h=>!h.cr)?H.filter(h=>!h.cr):H,clean=use.filter(h=>!h.cap),base=clean.length?av(clean):0,more=use.filter(h=>h.cap&&h.d>Math.max(base,LOWHP)),L=[...clean,...more];return L.length?{avg:av(L),n:L.length,least:more.length>0,L}:null}
// Groups hits by the one on the other end, then by move. end: 'a' for who's hitting us, 'b' for who we hit. H: hits with the game they came from as x.
export function threats(H,end){const M=new Map;for(const h of H){const k=idOf(h[end].sp);if(!M.has(k))M.set(k,{k,sp:h[end].sp,H:[]});M.get(k).H.push(h)}
  return[...M.values()].map(q=>{const mv=new Map;q.H.forEach(h=>{const k=h.m;if(!mv.has(k))mv.set(k,{m:k,name:h.name,H:[]});mv.get(k).H.push(h)});const ko=q.H.filter(h=>h.ko),low=ko.filter(h=>h.from<=LOWHP).length,dmg=q.H.reduce((a,h)=>a+h.d,0);
    return{...q,games:new Set(q.H.map(h=>h.x)).size,ko:ko.length,low,dmg,score:dmg+50*(ko.length-low),moves:[...mv.values()].map(z=>({...z,ko:z.H.filter(h=>h.ko).length,avg:hitAvg(z.H)})).sort((a,b)=>b.H.reduce((t,h)=>t+h.d,0)-a.H.reduce((t,h)=>t+h.d,0))}}).sort((a,b)=>b.score-a.score||b.H.length-a.H.length)}
