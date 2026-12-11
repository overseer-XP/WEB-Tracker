/* ---------- SOW meetings: booked with the founder, the people needed, the Teams link, then the outcome ---------- */
const meetsOf=bid=>((S.sow[bid]||{}).meetings||[]);
const meetState=m=>m.outcome||m.done?"dn":m.when&&m.link?"bk":"wt";
const avs=ps=>`<span class="avs">${(ps||[]).slice(0,5).map(x=>`<i title="${esc(x)}">${esc(ini(x))}</i>`).join("")}${(ps||[]).length>5?`<i>+${ps.length-5}</i>`:""}</span>`;
function meetRow(bid,m,full){const st=meetState(m);const nn=m.outcome?(m.outcome.next||[]).length:0;
  return`<div class="mt1"><span class="sd ${st}" title="${esc(m.status||"")}"></span><div><b>${esc(m.title||"Meeting")}</b><small>${esc(m.status||"")}${m.when?" · "+esc(meetWhen(m.when,m.tz)):""}</small>${full&&m.note?`<div class="mtn">${linkMentions(m.note)}</div>`:""}
   <div class="mtr">${avs(m.people)}${m.link&&st!=="dn"?`<a class="jn" href="${esc(m.link)}" target="_blank" rel="noopener">Join</a>`:""}${m.outcome?`<button class="oc" data-act="mt-out" data-id="${esc(bid)}" data-m="${esc(m.id)}">Outcome${nn?` · ${nn} next step${nn===1?"":"s"}`:""}</button>`:""}
   ${full&&canWrite?`<span class="grow"></span><button class="linkb" data-act="mt-edit" data-id="${esc(bid)}" data-m="${esc(m.id)}">Edit</button>${m.outcome?"":`<button class="linkb" data-act="mt-done" data-id="${esc(bid)}" data-m="${esc(m.id)}">Done · add outcome</button>`}<button class="linkb nsrm" data-act="mt-del" data-id="${esc(bid)}" data-m="${esc(m.id)}">Remove</button>`:""}</div></div></div>`}
function meetCell(bid){const ms=meetsOf(bid);const open=ms.filter(m=>!m.outcome&&!m.done),dn=ms.filter(m=>m.outcome||m.done).slice(-1);
  return`<div class="mtl">${open.concat(dn).map(m=>meetRow(bid,m,false)).join("")||`<span class="faint" style="font-size:12.5px">None</span>`}${canWrite&&S.sow[bid]?`<button class="mtadd" data-act="mt-edit" data-id="${esc(bid)}">+ Add meeting</button>`:""}</div>`}
function meetBlock(bid){const ms=meetsOf(bid);return`<div class="mtl big">${ms.map(m=>meetRow(bid,m,true)).join("")||`<span class="faint">No meetings yet.</span>`}${canWrite?`<button class="mtadd" type="button" data-act="mt-edit" data-id="${esc(bid)}">+ Add meeting</button>`:""}</div>`}
function meetSave(bid,list,label){const after=()=>{if(drawerCtx&&drawerCtx.kind==="sow"&&drawerCtx.id===bid)openDrawer("sow",bid,null,true)};return Promise.resolve(save("sow",bid,{meetings:list},label+" · "+bname(bid))).then(after)}
function meetEdit(bid,mid){if(!me){toast("Pick your name at the top first.");return}const cur=meetsOf(bid).find(m=>m.id===mid)||{people:[]};const ST=L("meeting_status");
  const m=$("#modal");m.innerHTML=`<form class="box mtbox" id="mtform"><h3>${mid?"Edit meeting":"Add meeting"} · ${esc(bname(bid))}</h3>
   <div class="f"><label for="mt-title">Meeting</label><input id="mt-title" name="title" required value="${esc(cur.title||"")}" placeholder="For example: Workshop 1 (Commercial)"></div>
   <div class="mtg2"><div class="f"><label for="mt-status">Status</label>${ST.length?`<select id="mt-status" name="status">${opts(ST,cur.status||ST[0],false)}</select>`:`<input id="mt-status" name="status" value="${esc(cur.status||"")}">`}</div>
   <div class="f"><label for="mt-when">When (${esc(tzNow().tz)})</label><input id="mt-when" name="when" type="datetime-local" value="${esc(cur.when||"")}"></div></div>
   <div class="f"><label for="mt-link">Meeting link</label><input id="mt-link" name="link" type="url" value="${esc(cur.link||"")}" placeholder="Paste the Teams link"></div>
   <div class="f"><label>People needed</label><div class="mtpp">${activePeople().filter(x=>people().some(q=>q.name===x&&(q.kind||"team")==="team")).map(x=>`<label class="mtpc"><input type="checkbox" name="pp" value="${esc(x)}" ${(cur.people||[]).includes(x)?"checked":""}>${esc(x)}</label>`).join("")}</div><small class="hint">Everyone ticked gets a notification, and another when the meeting is booked.</small></div>
   ${NPRI().length?`<div class="f"><label for="mt-pri">Priority of the notification</label><select id="mt-pri" name="priority"><option value="">Normal</option>${opts(NPRI(),cur.priority||"",false)}</select></div>`:""}
   <div class="f"><label for="mt-note">Note</label><textarea id="mt-note" name="note" placeholder="For example: booked by founder, awaiting GF V2 slides. @tag anyone who needs to know">${esc(cur.note||"")}</textarea></div>
   <div class="row"><button class="btn pri" type="submit">${mid?"Save meeting":"Add meeting"}</button><button class="btn" type="button" data-act="mclose">Cancel</button></div></form>`;m.hidden=false;$("#mt-title").focus();
  $("#mtform").onsubmit=e=>{e.preventDefault();const f=e.target;const v=k=>(f.elements[k]&&f.elements[k].value||"").trim();if(!v("title")){toast("Name the meeting.");return}
    const lk=v("link");if(lk&&!/^https?:\/\//i.test(lk)){toast("The meeting link must start with https://");return}
    const ppl=[...f.querySelectorAll("input[name=pp]:checked")].map(x=>x.value).concat(mentionsIn(v("note"))).filter((x,i,a)=>a.indexOf(x)===i);
    const rec=Object.assign({},cur,{id:cur.id||("m"+Date.now().toString(36)),title:v("title"),status:v("status"),when:v("when"),tz:v("when")?tzNow().tz:(cur.tz||""),link:lk,people:ppl,note:v("note"),priority:v("priority")});
    if(!cur.id){rec.by=me;rec.at=Date.now()}else rec.edited={by:me,at:Date.now()};
    const list=meetsOf(bid).filter(x=>x.id!==rec.id).concat([rec]).sort((a,b)=>String(a.at||"").localeCompare(String(b.at||"")));
    m.hidden=true;meetSave(bid,cur.id?meetsOf(bid).map(x=>x.id===rec.id?rec:x):list,(cur.id?"Meeting changed: ":"Meeting added: ")+rec.title)}}
const MO_TO=[["next","SOW next step"],["task","Task on the brand board"],["meeting","New meeting"],["","Just record it"]];
function moRow(x){x=x||{};return`<div class="mon"><input name="mo_t" value="${esc(x.text||"")}" placeholder="What needs to happen" aria-label="Next step"><select name="mo_w" aria-label="Owner"><option value="">Owner</option>${opts(activePeople(),x.who||"",false)}</select><input name="mo_d" type="date" value="${esc(x.due||"")}" aria-label="Due"><select name="mo_to" aria-label="Add as">${MO_TO.map(([v,l])=>`<option value="${v}" ${(x.to??"next")===v?"selected":""}>${esc(l)}</option>`).join("")}</select></div>`}
function meetOutcome(bid,mid){const mt=meetsOf(bid).find(m=>m.id===mid);if(!mt)return;if(!me){toast("Pick your name at the top first.");return}const o=mt.outcome||{};
  const m=$("#modal");m.innerHTML=`<form class="box wide mobox" id="moform"><h3>Meeting outcome · ${esc(mt.title||"")}</h3><p class="muted" style="margin:0">${esc(bname(bid))}${mt.when?" · "+esc(meetWhen(mt.when,mt.tz)):""}${(mt.people||[]).length?" · "+esc(mt.people.join(", ")):""}</p>
   <div class="f"><label for="mo-sum">Summary</label><textarea id="mo-sum" name="summary" placeholder="What was agreed, in a few lines">${esc(o.summary||"")}</textarea></div>
   <div class="f"><label for="mo-dec">Decisions</label><textarea id="mo-dec" name="decisions" placeholder="One decision per line">${esc((o.decisions||[]).join("\n"))}</textarea></div>
   <div class="f"><label>Next steps</label><div id="mo-rows">${(o.next||[]).concat(o.next&&o.next.length?[]:[{},{},{}]).map(moRow).join("")}</div><button class="linkb" type="button" data-act="mo-row">+ Add a next step</button><small class="hint">Each SOW next step or task notifies its owner. Steps already saved are not added again.</small></div>
   <div class="f"><label for="mo-chg">Changes to the SOW or GF</label><textarea id="mo-chg" name="changes">${esc(o.changes||"")}</textarea></div>
   <div class="f"><label for="mo-link">Notes or recording link</label><input id="mo-link" name="olink" type="url" value="${esc(o.link||"")}" placeholder="https://..."></div>
   <div class="row"><button class="btn pri" type="submit">Save outcome</button><button class="btn" type="button" data-act="mclose">Cancel</button></div></form>`;m.hidden=false;$("#mo-sum").focus();
  $("#moform").onsubmit=async e=>{e.preventDefault();const f=e.target;const v=k=>(f.elements[k]&&f.elements[k].value||"").trim();const lk=v("olink");if(lk&&!/^https?:\/\//i.test(lk)){toast("The link must start with https://");return}
    const rows=[...f.querySelectorAll(".mon")].map(r=>({text:r.querySelector("[name=mo_t]").value.trim(),who:r.querySelector("[name=mo_w]").value,due:r.querySelector("[name=mo_d]").value,to:r.querySelector("[name=mo_to]").value})).filter(x=>x.text);
    const prev=new Set((o.next||[]).map(x=>x.text+"|"+x.who));const fresh=rows.filter(x=>!prev.has(x.text+"|"+x.who));
    const doneSt=L("meeting_status").find(x=>/done|held|complete/i.test(x));
    const out={summary:v("summary"),decisions:v("decisions").split(/\n+/).map(s=>s.trim()).filter(Boolean),next:rows,changes:v("changes"),link:lk,by:me,at:Date.now()};
    const list=meetsOf(bid).map(x=>x.id===mid?Object.assign({},x,{outcome:out,done:true},doneSt?{status:doneSt}:{}):x);
    const nsRows=fresh.filter(x=>x.to==="next");const newMeets=fresh.filter(x=>x.to==="meeting").map((x,i)=>({id:"m"+(Date.now()+i+1).toString(36),title:x.text,status:L("meeting_status")[0]||"",when:"",tz:"",link:"",people:x.who?[x.who]:[],note:"From the outcome of "+(mt.title||"a meeting"),priority:"",by:me,at:Date.now()}));
    const patch={meetings:list.concat(newMeets)};
    if(nsRows.length){const txt=`Outcome: ${mt.title||"meeting"}\n`+nsRows.map(x=>`- ${x.text}${x.who?" (@"+x.who+(x.due?", due "+fmtD(x.due,true):"")+")":x.due?" (due "+fmtD(x.due,true)+")":""}`).join("\n");patch.ns_log=nsLog(S.sow[bid]||{}).filter(q=>!q.legacy||!((S.sow[bid]||{}).ns_log||[]).length).concat([nsEntry(txt)]);patch.next_step=txt}
    m.hidden=true;await save("sow",bid,patch,"Meeting outcome: "+(mt.title||"")+" · "+bname(bid));
    for(const x of fresh.filter(x=>x.to==="task"))await create("tasks",null,{brand:bid,title:x.text,owner:x.who||"",support:[],status:L("task_status")[0]||"",priority:"",start:isoToday(),deadline:x.due||"",notes:"From the outcome of "+(mt.title||"a meeting"),brief_link:"",creative_link:"",source:"Meeting outcome"},x.text);
    if(drawerCtx&&drawerCtx.kind==="sow"&&drawerCtx.id===bid)openDrawer("sow",bid,null,true);toast("Outcome saved")}}
function meetView(bid,mid){const mt=meetsOf(bid).find(m=>m.id===mid);if(!mt||!mt.outcome)return;const o=mt.outcome;const lab=Object.fromEntries(MO_TO);
  const m=$("#modal");m.innerHTML=`<div class="box wide mobox"><h3>Meeting outcome · ${esc(mt.title||"")}</h3><p class="muted" style="margin:0">${esc(bname(bid))}${mt.when?" · "+esc(meetWhen(mt.when,mt.tz)):""} · notes by ${esc(o.by||"")}, ${esc(agoText(o.at))}</p>
   ${o.summary?`<h4 class="dh">Summary</h4><div class="mobx">${nsFmt(o.summary,false)}</div>`:""}
   ${(o.decisions||[]).length?`<h4 class="dh">Decisions</h4><ul class="mobx">${o.decisions.map(x=>`<li>${esc(x)}</li>`).join("")}</ul>`:""}
   ${(o.next||[]).length?`<h4 class="dh">Next steps</h4><div class="tw"><table><thead><tr><th>Next step</th><th>Owner</th><th>Due</th><th>Added as</th></tr></thead><tbody>${o.next.map(x=>`<tr><td>${esc(x.text)}</td><td>${esc(x.who||"–")}</td><td>${x.due?esc(fmtD(x.due,true)):"–"}</td><td class="faint">${esc(lab[x.to]||"")}</td></tr>`).join("")}</tbody></table></div>`:""}
   ${o.changes?`<h4 class="dh">Changes to the SOW or GF</h4><div class="mobx">${nsFmt(o.changes,false)}</div>`:""}
   ${o.link?`<h4 class="dh">Notes or recording</h4><a href="${esc(o.link)}" target="_blank" rel="noopener">${esc(o.link)}</a>`:""}
   <div class="row" style="margin-top:16px">${canWrite?`<button class="btn" data-act="mt-done" data-id="${esc(bid)}" data-m="${esc(mid)}">Edit outcome</button>`:""}<button class="btn" data-act="mclose">Close</button></div></div>`;m.hidden=false}
function mentionsIn(text){const ps=activePeople().slice().sort((a,b)=>b.length-a.length);const out=[];const low=(text||"").toLowerCase();
  for(const p of ps)if(low.includes("@"+p.toLowerCase())&&!out.includes(p))out.push(p);return out}
function linkMentions(text){let h=esc(text);for(const p of activePeople().slice().sort((a,b)=>b.length-a.length)){const re=new RegExp("@"+p.replace(/[.*+?^${}()|[\]\\]/g,"\\$&"),"gi");h=h.replace(re,m=>`<b class="mention">${m}</b>`)}return h}
function brandActivity(bid){const ids=new Set([bid]);for(const[id,t]of Object.entries(S.tasks))if(t.brand===bid)ids.add(id);for(const[id,a]of Object.entries(S.access))if(a.brand===bid)ids.add(id);
  const out=[];for(const d of Object.values(S.log))for(const e of d.entries||[])if(ids.has(e.id))out.push(Object.assign({person:d.person},e));return out.sort((a,b)=>b.at-a.at).slice(0,15)}
function updatesTab(bid){
  const cs=withId(S.comments).filter(c=>c.brand===bid&&c.kind!=="system").sort((a,b)=>b.at-a.at);
  let h=`<div class="cols2 upd"><div><h3 class="h3">Comments</h3>${canWrite?`<form id="cform" class="card cform"><label for="c-text" class="sr">Add a comment</label><textarea id="c-text" name="text" placeholder="Write an update. Type @ and a name to mention someone, for example @Noopur" required></textarea>
    <div class="row"><span class="faint" style="font-size:12px">Mentions show in that person's My tasks. Links only, never passwords or contract text.</span><span class="grow"></span><button class="btn pri" type="submit">Post</button></div><input type="hidden" name="brand" value="${esc(bid)}"></form>`:""}`;
  h+=cs.length?cs.map(c=>`<div class="cmt"><div class="row" style="gap:8px"><b>${esc(c.by||"Someone")}</b><span class="faint" style="font-size:12px">${esc(new Date(c.at).toLocaleString("en-GB",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}))}</span><span class="grow"></span>${canWrite&&(c.by===me||canEdit)?`<button class="btn sm quiet" data-act="del-comment" data-id="${esc(c._id)}">Delete</button>`:""}</div><div class="ctext">${c.access&&S.access[c.access]?`<span class="tag">${esc(S.access[c.access].platform)}</span> `:""}${c.task&&S.tasks[c.task]?`<span class="tag">${esc(S.tasks[c.task].title)}</span> `:""}${linkMentions(c.text)}</div></div>`).join("")
    :`<div class="empty card">No comments yet. Post the first update for ${esc(bname(bid))} above.</div>`;
  const act=brandActivity(bid);
  h+=`</div><div><h3 class="h3">Recent changes</h3>${act.length?`<div class="card actlist">${act.map(e=>`<div class="act"><span class="faint">${esc(new Date(e.at).toLocaleDateString("en-GB",{day:"numeric",month:"short"}))}</span> <b>${esc(e.person||"Someone")}</b> changed ${esc(e.field)} on ${esc(e.label||e.id)}${e.new!==undefined&&e.new!==""&&e.field!=="created"?` to <i>${esc(String(e.new).slice(0,60))}</i>`:""}</div>`).join("")}</div>`:`<div class="empty card">No changes recorded in the last 30 days.</div>`}</div></div>`;
  return h}
function myMentions(person){const since=Date.now()-14*DAY;return withId(S.comments).filter(c=>c.at>since&&(c.mentions||[]).some(m=>isPerson(m,person))).sort((a,b)=>b.at-a.at)}

