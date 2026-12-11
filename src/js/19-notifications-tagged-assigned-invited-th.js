/* ---------- notifications: tagged, assigned, invited; the sender can mark a priority ---------- */
let bellOpen=false,bellF="all",nextPrio="";
const NPRI=()=>L("notif_priority");
const priCls=v=>{const i=NPRI().indexOf(v);return i===0?"u":i===1?"h":""};
const priMark=v=>v&&priCls(v)?`<span class="npri ${priCls(v)}"><i></i>${esc(v)}</span>`:"";
const myNotifs=()=>me?withId(S.notifs).filter(n=>isPerson(n.to,me)).sort((a,b)=>(b.at||0)-(a.at||0)):[];
function notify(to,n){if(!db||!canWrite)return;const pr=n.priority!=null?n.priority:nextPrio;
  const who=[...new Set((to||[]).filter(Boolean))].filter(x=>!isPerson(x,me)&&people().some(q=>q.name===x&&q.active!==false));
  for(const x of who){const ref=db.collection(COLL.notifs).doc();const d=Object.assign({to:x,from:me||"",at:Date.now(),read:false},n,{priority:pr||""});S.notifs[ref.id]=d;ref.set(d).catch(()=>{delete S.notifs[ref.id]})}}
const ROLE_F=[["owner","owner"],["lead","Lead"],["qa","QA"],["approver","Approver"]];
function roleNotes(t,prev){const out=[];for(const[k,l]of ROLE_F){if(t[k]&&(!prev||t[k]!==prev[k]))out.push([t[k],k==="owner"?"assigned you a task":`made you ${l} on a card`])}
  for(const x of t.support||[])if(!prev||!(prev.support||[]).includes(x))out.push([x,"added you to a card"]);return out}
function notifyCreate(c,id,b){try{
  if(c==="comments"&&(b.mentions||[]).length)notify(b.mentions,{kind:b.task?"card":b.step?"step":b.access?"access":"comment",what:b.task?"mentioned you on a card":b.step?"asked you about a step":"mentioned you",brand:b.brand||"",task:b.task||"",step:b.step||"",access:b.access||"",title:b.task&&S.tasks[b.task]?S.tasks[b.task].title:b.step&&S.steps[b.step]?S.steps[b.step].name:"",text:String(b.text||"").slice(0,280)});
  if(c==="esc"&&b.by){const base={kind:"escalation",brand:b.brand||"",title:b.title||"",text:String(b.ask||"").slice(0,280),priority:NPRI().includes(b.priority)?b.priority:""};
    if(b.state==="Proposed"&&b.lead)notify([b.lead],Object.assign({what:"sent you an escalation",page:"mine"},base));else if(b.state==="Open")notify(activePeople().filter(isLeader).filter(x=>x!==escTop()),Object.assign({what:"escalated to Leadership",page:"leadership"},base))}
  if(c==="tasks")for(const[x,what]of roleNotes(b,null))notify([x],{kind:"assign",what,brand:b.brand||"",task:id,title:b.title||"",text:b.deadline?"Due "+fmtD(b.deadline,true):""})}catch(e){}}
function notifySave(c,id,cur,patch){try{if(!cur)return;
  if(c==="esc"){const nx=Object.assign({},cur,patch);const base={kind:"escalation",brand:nx.brand||"",title:nx.title||"",text:String(nx.ask||"").slice(0,280),priority:NPRI().includes(nx.priority)?nx.priority:""};
    if(patch.state==="Final"&&patch.lead)notify([patch.lead],Object.assign({what:"sent you an escalation from Leadership",page:"mine"},base));
    else if(patch.state==="Open"&&cur.state!=="Open")notify(activePeople().filter(isLeader).filter(x=>x!==escTop()),Object.assign({what:"passed an escalation up to Leadership",page:"leadership"},base));
    else if(patch.lead&&patch.lead!==cur.lead)notify([patch.lead],Object.assign({what:"passed an escalation up to you",page:"mine"},base))}
  if(c==="tasks"){const nx=Object.assign({},cur,patch);if(["owner","lead","qa","approver","support"].some(k=>k in patch))for(const[x,what]of roleNotes(nx,cur))notify([x],{kind:"assign",what,brand:nx.brand||"",task:id,title:nx.title||"",text:nx.deadline?"Due "+fmtD(nx.deadline,true):""});
    if("notes"in patch){const o=mentionsIn(cur.notes||"");const m=mentionsIn(patch.notes||"").filter(x=>!o.includes(x));if(m.length)notify(m,{kind:"card",what:"mentioned you on a card",brand:nx.brand||"",task:id,title:nx.title||"",text:String(patch.notes).slice(0,280)})}}
  if(c==="sow"){if(patch.ns_log){const k=e=>(e.t||"")+"|"+(e.at||e.when||"");const had=new Set((cur.ns_log||[]).map(k));for(const e of patch.ns_log.filter(e=>!had.has(k(e)))){const m=mentionsIn(e.t||"");if(m.length)notify(m,{kind:"nextstep",what:"mentioned you in a SOW next step",brand:id,title:"",text:String(e.t).slice(0,280)})}}
    if("blocker"in patch){const o=mentionsIn(cur.blocker||"");const m=mentionsIn(patch.blocker||"").filter(x=>!o.includes(x));if(m.length)notify(m,{kind:"blocker",what:"mentioned you in a SOW blocker",brand:id,text:String(patch.blocker).slice(0,280)})}
    if(patch.meetings){const ob={};for(const m of cur.meetings||[])ob[m.id]=m;
      for(const m of patch.meetings){const o=ob[m.id];const base={kind:"meeting",brand:id,meeting:m.id,title:m.title||"",text:m.note||"",when:m.when||"",tz:m.tz||"",link:m.link||"",priority:m.priority||""};
        if(!o){notify(m.people,Object.assign({what:"tagged you in a meeting"},base));continue}
        const added=(m.people||[]).filter(x=>!(o.people||[]).includes(x));if(added.length)notify(added,Object.assign({what:"tagged you in a meeting"},base));
        const kept=(m.people||[]).filter(x=>(o.people||[]).includes(x));
        if(m.when&&m.link&&!(o.when&&o.link))notify(kept,Object.assign({what:"booked a meeting you are in"},base));
        else if(m.outcome&&!o.outcome)notify(m.people,Object.assign({what:"added the outcome of a meeting you were in"},base,{text:(m.outcome.summary||"").slice(0,280)}))}}}}catch(e){}}
function bellBtn(){if(!me)return"";const n=myNotifs().filter(x=>!x.read).length;
  return`<button class="bellb" data-act="bell" aria-expanded="${bellOpen}" aria-label="Notifications${n?", "+n+" unread":""}" title="Notifications"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>${n?`<span class="bellcnt">${n>99?"99+":n}</span>`:""}</button>`}
const meetWhen=(w,tz)=>{if(!w)return"";const d=w.slice(0,10),h=+w.slice(11,13),mi=w.slice(14,16);return`${fmtD(d,true)}${w.length>10?`, ${h%12||12}:${mi}${h<12?"am":"pm"}`:""}${tz?" "+tz:""}`};
function renderBell(){let el=$("#bellp");if(!bellOpen||!me){if(el)el.remove();return}
  const all=myNotifs();const un=all.filter(n=>!n.read);const F={all:["All",all],unread:["Unread",un],urgent:[NPRI()[0]||"Urgent",all.filter(n=>n.priority&&priCls(n.priority)==="u")],meeting:["Meetings",all.filter(n=>n.kind==="meeting")],mention:["Mentions",all.filter(n=>!["assign","meeting"].includes(n.kind))],assign:["Assigned",all.filter(n=>n.kind==="assign")]};
  const xs=(F[bellF]||F.all)[1].slice(0,40);
  const html=`<div class="bellh"><b>Notifications</b><span class="grow"></span>${un.length?`<button class="linkb" data-act="nt-all">Mark all read</button>`:""}</div>
   <div class="bellf">${Object.entries(F).filter(([k,[,a]])=>k==="all"||a.length).map(([k,[l,a]])=>`<button class="${bellF===k?"on":""}" data-act="nt-f" data-v="${k}">${esc(l)}${k!=="all"?" "+a.length:""}</button>`).join("")}</div>
   ${xs.map(n=>`<div class="bi ${n.read?"read":""}"><span class="dot"></span><span class="av">${esc(ini(n.from||"?"))}</span><div><div class="t">${priMark(n.priority)}<b>${esc(n.from||"Someone")}</b> ${esc(n.what||"tagged you")}${n.brand&&S.brands[n.brand]?` · <b>${esc(bname(n.brand))}</b>`:""}</div>${n.title||n.text?`<div class="q">${n.title?esc(n.title)+(n.text?": ":""):""}${n.text?linkMentions(n.text):""}</div>`:""}
     <div class="ft">${n.when?esc(meetWhen(n.when,n.tz))+" · ":""}${esc(agoText(n.at))}<span class="grow"></span>${n.link?`<a class="ntlk" href="${esc(n.link)}" target="_blank" rel="noopener">Join meeting</a>`:""}<button class="ntlk" data-act="nt-open" data-id="${esc(n._id)}">Open</button>${n.read?"":`<button class="ntmr" data-act="nt-read" data-id="${esc(n._id)}">Mark read</button>`}</div></div></div>`).join("")||`<p class="faint" style="padding:16px">Nothing here yet. When someone tags you, assigns you a card or adds you to a meeting, it shows here.</p>`}`;
  if(!el){el=document.createElement("div");el.id="bellp";el.className="bellp";el.setAttribute("role","dialog");el.setAttribute("aria-label","Notifications");document.body.appendChild(el)}
  el.innerHTML=html;const b=$(".bellb");if(b){const r=b.getBoundingClientRect();el.style.left=Math.max(12,Math.min(innerWidth-el.offsetWidth-12,r.right-el.offsetWidth))+"px";el.style.top=(r.bottom+8)+"px"}}
function ntRead(id){const n=S.notifs[id];if(!n||n.read)return;n.read=true;if(db)db.doc(COLL.notifs+"/"+id).update({read:true}).catch(()=>{})}
function ntOpen(id){const n=S.notifs[id];if(!n)return;ntRead(id);bellOpen=false;renderBell();render();
  if(n.task&&S.tasks[n.task])openDrawer("task",n.task);else if(n.step&&n.brand)openDrawer("step",n.brand,n.step);else if(n.access&&S.access[n.access])openDrawer("access",n.access);else if(n.brand&&["meeting","nextstep","blocker"].includes(n.kind))openDrawer("sow",n.brand);else if(n.kind==="escalation")go(n.page||"mine");else if(n.brand)go("brand-"+n.brand)}
