const $=id=>document.getElementById(id),KEY="laufcoach-v1";
const iso=()=>{let d=new Date();return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
const dt=s=>new Date(s+"T12:00:00"),add=(s,n)=>{let d=dt(s);d.setDate(d.getDate()+n);return d.toISOString().slice(0,10)},wk=(s=iso())=>{let d=dt(s);d.setDate(d.getDate()-(d.getDay()+6)%7);return d.toISOString().slice(0,10)},days=(a,b)=>Math.round((dt(b)-dt(a))/864e5),datefmt=s=>s?dt(s).toLocaleDateString("de-DE"):"—",fmt=n=>Number(n||0).toLocaleString("de-DE",{maximumFractionDigits:1})+" km",pacefmt=n=>{if(!n||!isFinite(n))return"—";let m=Math.floor(n),s=Math.round((n-m)*60);if(s===60){m++;s=0}return m+":"+String(s).padStart(2,"0")},pacenum=s=>{let m=String(s).match(/^(\d{1,2}):([0-5]?\d)$/);return m?+m[1]+(+m[2])/60:null},esc=s=>String(s||"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function fresh(){return{profile:null,goals:[],activeGoalId:null,runs:[],other:[],createdAt:iso()}}
let state;try{state={...fresh(),...JSON.parse(localStorage.getItem(KEY)||"{}")}}catch{state=fresh()}
let calendarMonth=new Date(new Date().getFullYear(),new Date().getMonth(),1);
function save(){localStorage.setItem(KEY,JSON.stringify(state))}
function goal(){return state.goals.find(g=>g.id===state.activeGoalId&&!g.archived)}
function allruns(){return [...state.runs].sort((a,b)=>a.date.localeCompare(b.date))}
function baseCapacity(){
 const p=state.profile||{},explicit=Number(p.currentCapacity)||0;
 if(explicit>0)return explicit;
 return ({returning:1.5,"5k":5,"10k":10,regular:12}[p.level]||0);
}
function readiness(){
 const p=state.profile||{},r=allruns(),recent=r.filter(x=>days(x.date,iso())<=35),capacity=baseCapacity();
 const recentLongest=recent.length?Math.max(...recent.map(x=>x.distance)):0;
 const demonstrated=Math.max(capacity,recentLongest);
 let level=1;
 if(demonstrated>=10)level=4; else if(demonstrated>=5)level=3; else if(demonstrated>=2.5)level=2;
 // Training history can move the runner down when the selected capacity is stale.
 if(capacity===0&&recentLongest<2.5)level=1;
 if(recent.length>=3&&recent.slice(-3).some(x=>x.pain==="significant"))level=Math.min(level,2);
 return {level,capacity:demonstrated,recent,recentLongest};
}
function phase(){
 const g=goal(),rd=readiness(),weeks=g?days(iso(),g.date)/7:0;
 let n=rd.level;
 if(g&&weeks<=2)n=5;
 const names=["","Wiedereinstieg","Grundlagenausdauer","Distanzaufbau","Wettkampfspezifische Vorbereitung","Tapering"];
 const descs=["","Kurze, lockere Lauf-Geh-Intervalle. Erst Regelmäßigkeit und Verträglichkeit aufbauen.","Lockere Dauerläufe und bei Bedarf kurze Gehpausen. Die zusammenhängende Laufzeit wird schrittweise verlängert.","Mehrere lockere Dauerläufe und ein längerer Lauf. Umfang und Erholung werden anhand deiner letzten Einheiten gesteuert.","Bei stabiler, beschwerdefreier Grundlage können dosierte wettkampfspezifische Abschnitte hinzukommen. Der Großteil bleibt locker.","Umfang reduzieren, kurze lockere Läufe beibehalten und erholt an den Start gehen."];
 return {n,title:names[n],desc:descs[n],weeks,level:rd.level,capacity:rd.capacity};
}
function analysis(){
 const r=allruns(),last=r.at(-1),recent=r.filter(x=>days(x.date,iso())<=35).slice(-6);
 let status="steady",headline="Belastung zunächst beibehalten",message="Noch fehlen genügend vergleichbare Einheiten für eine belastbare Trendbewertung. Der Coach steigert nicht automatisch nach einem einzelnen guten Lauf.";
 if(!last){return {status:"new",headline:"Dein Coach wartet auf deinen ersten Lauf.",message:"Der Startplan orientiert sich am angegebenen Laufniveau. Nach jeder Einheit werden Belastung, Beschwerden und Erholung neu bewertet.",last:null}}
 if(last.pain==="significant"){status="stop";headline="Laufbelastung vorerst pausieren";message="Du hast deutliche Beschwerden angegeben. Keine Laufeinheit empfehlen. Bei starken, zunehmenden, wiederkehrenden oder anhaltenden Beschwerden medizinisch abklären lassen."}
 else if(last.pain==="mild"){status="caution";headline="Beschwerden: nicht steigern";message="Leichte Beschwerden sind ein Warnsignal. Die nächste Laufeinheit wird verschoben oder deutlich reduziert. Nur schmerzfrei fortsetzen; bei Wiederauftreten pausieren."}
 else if(last.recovery==="tired"||(last.effort&&last.effort>=9)){status="reduce";headline="Regeneration hat Vorrang";message="Müdigkeit oder sehr hohe subjektive Anstrengung spricht gegen eine Steigerung. Die nächste Einheit wird reduziert oder durch Erholung ersetzt."}
 else if(recent.length>=3){
   const comparable=recent.slice(-4),prior=comparable.slice(0,-1);
   const avgEff=prior.filter(x=>x.effort).map(x=>x.effort),avgEffort=avgEff.length?avgEff.reduce((a,b)=>a+b,0)/avgEff.length:null;
   const avgHrVals=prior.filter(x=>x.avgHr).map(x=>x.avgHr),avgHr=avgHrVals.length?avgHrVals.reduce((a,b)=>a+b,0)/avgHrVals.length:null;
   const effortStable=!last.effort||!avgEffort||last.effort<=avgEffort+1;
   const hrStable=!last.avgHr||!avgHr||last.avgHr<=avgHr*1.05;
   const recentPain=comparable.some(x=>x.pain!=="none");
   if(!recentPain&&last.recovery!=="tired"&&effortStable&&hrStable&&(!last.effort||last.effort<=7)){
     status="progress";headline="Mehrere Einheiten wirken gut verträglich";message="Die letzten Einheiten zeigen keine deutlichen Warnsignale. Eine kleine, kontrollierte Anpassung kann erwogen werden – nicht automatisch und nur innerhalb der zuletzt vertragenen Belastung.";
   } else if(!effortStable||!hrStable||last.effort>=8){status="hold";headline="Belastung zunächst halten";message="Die letzte Einheit wirkte anstrengender als die vorherigen. Noch nicht steigern. Herzfrequenz und Pace nur bei ähnlichen Bedingungen vergleichen."}
 }
 return {status,headline,message,last};
}
function feasibility(){
 const g=goal(),rd=readiness();if(!g)return "";
 const weeks=days(iso(),g.date)/7,d=g.distance,c=rd.capacity;
 if(weeks<0)return "Das Zieldatum liegt in der Vergangenheit. Bitte passe dein Ziel an.";
 if(d>=42.1&&weeks<20&&c<15)return "Marathon mit diesem Ausgangsniveau und Zeitfenster möglicherweise nicht realistisch. Zieltermin und Belastbarkeit kritisch prüfen.";
 if(d>=21.1&&weeks<10&&c<10)return "Halbmarathon mit diesem Ausgangsniveau und Zeitfenster möglicherweise zu knapp. Ein späterer Termin wäre die sicherere Planung.";
 if(d>=10&&weeks<6&&c<5)return "Für dieses Ziel bleibt wenig Aufbauzeit. Der Coach kann keine sichere Zielerreichung garantieren; prüfe einen späteren Termin.";
 if(d>=5&&weeks<4&&c<2.5)return "Das Zeitfenster ist knapp. Ein späteres Ziel oder ein Run-Walk-Finish könnte sinnvoller sein.";
 return "";
}
function hrZones(){
 const p=state.profile||{},age=Number(p.age)||0,rest=Number(p.restHr)||0,max=Number(p.maxHr)||0;
 const vt1=Number(p.vt1)||0,vt2=Number(p.vt2)||0;
 if(vt1&&vt2&&vt2>vt1){
   return {method:"Schwellenbasiert berechnet",detail:"VT1/VT2 laut eingetragener Leistungsdiagnostik",easy:[Math.round(vt1*.85),vt1],steady:[vt1,Math.round((vt1+vt2)/2)],hard:[Math.round((vt1+vt2)/2),vt2],source:"diagnostic"};
 }
 let effectiveMax=max,source=p.maxHrSource||"unknown",label="";
 if(effectiveMax>0){
   if(source==="test")label="Gemessener Maximalpuls";
   else if(source==="watch")label="Höchster Uhr-Messwert – Orientierung";
   else if(source==="estimate")label="Altersbasierte Schätzung";
   else label="Maximalpuls ohne Quellenangabe";
 } else if(age>0){
   effectiveMax=Math.round(208-.7*age);source="estimate";label="Altersbasierte Schätzung (208 − 0,7 × Alter)";
 }
 if(effectiveMax>0&&rest>0&&effectiveMax>rest){
   const reserve=effectiveMax-rest,range=(lo,hi)=>[Math.round(rest+reserve*lo),Math.round(rest+reserve*hi)];
   return {method:"Berechnet – Herzfrequenzreserve",detail:label+(source==="test"?"":"; nicht als diagnostische Schwelle validiert"),easy:range(.5,.65),steady:range(.65,.75),hard:range(.75,.85),source};
 }
 if(effectiveMax>0){
   return {method:"Geschätzt – Anteil am Maximalpuls",detail:label, easy:[Math.round(effectiveMax*.6),Math.round(effectiveMax*.7)],steady:[Math.round(effectiveMax*.7),Math.round(effectiveMax*.8)],hard:[Math.round(effectiveMax*.8),Math.round(effectiveMax*.87)],source};
 }
 return null;
}
function zoneForWorkout(w,z){
 if(!z)return "Keine verlässliche Pulszielzone verfügbar. Bitte locker im Gesprächstempo laufen (Talk-Test) und Belastungsempfinden beachten.";
 const easy=z.easy,steady=z.steady,hard=z.hard;
 let range=easy,name="Locker / Grundlage";
 if(/Temp|Intervall/i.test(w.type)){range=hard;name="Intensiver Bereich – nur bei passender Trainingsphase";}
 const label=`${range[0]}–${range[1]} bpm`;
 return `${name}: ${label} · ${z.method} <small>${esc(z.detail)}</small>`;
}
function plan(){
 const ph=phase(),a=analysis(),start=wk(),g=goal(),prof=state.profile||{},rd=readiness();
 const maxDays=Number(prof.maxDays)||3,target=Math.min(maxDays,Number(g?.runsPerWeek)||3);
 let count=ph.n===1?2:Math.min(target,ph.n===5?2:3);
 count=Math.max(2,Math.min(maxDays,count));
 const slots=count===2?[1,5]:count===3?[1,4,6]:[0,2,4,6];
 const r=allruns(),recent=r.filter(x=>days(x.date,iso())>=0&&days(x.date,iso())<=30);
 const recentLongest=recent.length?Math.max(...recent.map(x=>x.distance)):0;
 const base=Math.max(rd.capacity,recentLongest);
 let short,long;
 if(ph.n===1){short=Math.max(.8,Math.min(2,base*.7));long=Math.max(1,Math.min(2.5,base*.85));}
 else if(ph.n===2){short=Math.max(2,Math.min(4,base*.6));long=Math.max(2.5,Math.min(5,Math.max(base,recentLongest)*.85));}
 else if(ph.n===3){short=Math.max(3,Math.min(6,base*.55));long=Math.max(4,Math.min(9,Math.max(base,recentLongest)*.9));}
 else if(ph.n===4){short=Math.max(4,Math.min(7,base*.5));long=Math.max(5,Math.min(g?.distance?g.distance*.7:14,Math.max(base,recentLongest)*.9));}
 else {short=Math.max(2,Math.min(4,base*.35));long=Math.max(2.5,Math.min(recentLongest*.6||3,7));}
 // Only consider progression after several recent, symptom-free sessions with acceptable recovery.
 if(a.status==="progress"&&recent.length>=3){
   short=Math.min(short+.2,short*1.04);long=Math.min(long+.3,long*1.05);
 }
 if(["reduce","caution","hold"].includes(a.status)){short*=.75;long*=.75;}
 if(a.status==="stop"){short=0;long=0;}
 // Avoid a sudden single-session jump: cap at the longest run in the last 30 days.
 // If no recent running history exists, use the self-reported capacity as a provisional starting estimate.
 if(recentLongest>0){long=Math.min(long,recentLongest);short=Math.min(short,Math.max(recentLongest*.8,1));}
 const workouts=slots.map((slot,i)=>{
  let d=i===slots.length-1?long:short;
  let desc=ph.n===1?"Sehr locker. Falls nötig abwechselnd laufen und gehen; Gehpausen sind ausdrücklich erlaubt.":ph.n===2?"Locker im Gesprächstempo (Talk-Test): ganze Sätze sollten möglich sein.":ph.n===3?"Ruhig und gleichmäßig, deutlich unter maximaler Anstrengung.":ph.n===4?"Überwiegend locker. Intensivere Abschnitte erst nach stabiler, beschwerdefreier Grundlage und nicht als Pflicht.":"Kurzer, lockerer Lauf; frisch bleiben und Ermüdung vermeiden.";
  if(a.status==="stop")desc="Kein Lauftraining empfohlen, bis deutliche Beschwerden abgeklungen und gegebenenfalls abgeklärt sind.";
  if(a.status==="caution")desc="Einheit verschieben oder deutlich reduzieren. Nur schmerzfrei fortsetzen; bei erneutem Schmerz pausieren.";
  if(a.status==="reduce"||a.status==="hold")desc+=" Keine Steigerung; Belastung bewusst niedrig halten.";
  const date=add(start,slot),other=state.other.find(o=>Math.abs(days(o.date,date))<=1&&o.load==="hard");
  if(other)desc+=" Intensive andere Sportbelastung am selben oder benachbarten Tag: verschieben oder kürzen.";
  return {date,type:i===slots.length-1?"Langer, ruhiger Lauf":(ph.n===1?"Lockerer Lauf-Geh-Wechsel":"Lockerer Grundlagenlauf"),distance:Math.round(d*10)/10,desc,done:state.runs.some(x=>x.date===date)};
 });
 return {start,workouts,phase:ph};
}
function render(){
 let g=goal(),r=allruns(),w=plan(),a=analysis(),p=phase(),f=feasibility();
 $("setupNotice").classList.toggle("hidden",!!(g&&state.profile));$("goalTitle").textContent=g?.name||"Noch kein Laufziel";$("goalDistance").textContent=g?fmt(g.distance):"—";$("daysLeft").textContent=g?Math.max(0,days(iso(),g.date)):"—";$("goalDate").textContent=g?datefmt(g.date):"Datum festlegen";
 let pct=g?Math.min(100,Math.max(0,days(state.createdAt||iso(),iso())/Math.max(1,days(state.createdAt||iso(),g.date))*100)):0;$("goalProgressBar").style.width=pct+"%";$("goalProgressText").textContent=g?"Vorbereitungszeitraum: "+Math.round(pct)+" % vergangen":"Deine Vorbereitung beginnt mit deinem Profil";
 let start=wk(),wr=r.filter(x=>x.date>=start&&x.date<=iso()),km=wr.reduce((s,x)=>s+x.distance,0),target=+(g?.runsPerWeek||2);
 $("weekKm").textContent=fmt(km);$("weekRuns").textContent=wr.length+" Laufeinheiten";$("weeklyStatus").textContent=wr.length+" / "+target;$("weeklyStatusSub").textContent=wr.length>=target?"Wochenziel erreicht":"Läufe diese Woche";
 $("longestRun").textContent=fmt(Math.max(0,...r.map(x=>x.distance)));let streak=0,d=iso();while(r.some(x=>x.date===d)){streak++;d=add(d,-1)}if(!streak){d=add(iso(),-1);while(r.some(x=>x.date===d)){streak++;d=add(d,-1)}}$("streak").textContent=streak+" Tage";$("totalKm").textContent=fmt(r.reduce((s,x)=>s+x.distance,0));$("totalRuns").textContent=r.length;$("totalTime").textContent=(r.reduce((s,x)=>s+x.duration,0)/60).toFixed(1)+" h";
 $("phaseTitle").textContent=p.title;$("phasePill").textContent="Phase "+p.n;$("phaseDescription").textContent=p.desc;$("coachHeadline").textContent=a.headline;$("coachMessage").textContent=a.message+(f?" "+f:"");
 let next=w.workouts.find(x=>!x.done&&x.date>=iso())||w.workouts.find(x=>!x.done);$("nextWorkout").innerHTML=next?`<b>${esc(next.type)} · ${next.distance} km</b><p class="muted">${datefmt(next.date)} · ${esc(next.desc)}</p>`:"Diese Woche sind alle geplanten Läufe erledigt.";
 $("motivationText").textContent=r.length?`Du hast bereits ${fmt(r.reduce((s,x)=>s+x.distance,0))} gesammelt. Bleib dran!`:"Dein Startplan berücksichtigt bereits dein Ausgangsniveau. Jeder Lauf liefert neue Informationen für die nächste Anpassung.";
 renderPlan();renderRuns();renderProgress();renderOther();
}
function renderPlan(){
 let w=plan(),p=w.phase,a=analysis();$("planPhasePill").textContent="Phase "+p.n;$("planPhaseTitle").textContent=p.title;$("planPhaseText").textContent=p.desc;$("recommendedDays").textContent=Math.min(Number(state.profile?.maxDays)||3,Number(goal()?.runsPerWeek)||3)+" / Woche";$("targetKm").textContent=fmt(w.workouts.reduce((s,x)=>s+x.distance,0));$("weekRange").textContent=datefmt(w.start)+" – "+datefmt(add(w.start,6));
 const zones=hrZones();
 $("zoneSummary").innerHTML=zones?`<b>Locker / Grundlage: ${zones.easy[0]}–${zones.easy[1]} bpm</b><br><small>${esc(zones.method)} · ${esc(zones.detail)}</small><br><br><b>Moderat: ${zones.steady[0]}–${zones.steady[1]} bpm</b><br><small>Orientierungsbereich, nicht für jede Einheit vorgesehen.</small>`:"Noch keine ausreichenden individuellen Daten für eine Pulszielzone. Der Coach nutzt Talk-Test und subjektives Belastungsempfinden. Trage Ruhepuls und möglichst einen gemessenen Maximalpuls oder fachgerecht bestimmte Schwellen ein.";
 $("workoutList").innerHTML=w.workouts.map(x=>`<div class="workout ${x.done?"done":""}"><div class="day"><b>${dt(x.date).getDate()}</b>${dt(x.date).toLocaleDateString("de-DE",{weekday:"short"})}</div><div><strong>${esc(x.type)} ${x.done?"✓":""}</strong><p>${esc(x.desc)}</p><p class="muted">${zoneForWorkout(x,zones)}</p></div><div class="km">${x.distance} km</div></div>`).join("");
 $("planRationale").textContent="Ausgangsniveau: "+["","Wiedereinstieg","Anfänger","Fortgeschritten","Regelmäßiger Läufer"][p.level]+". Der Coach nutzt dein angegebenes Können und deine letzten Laufeinheiten. Nach jedem gespeicherten Lauf wird der Plan neu bewertet. "+a.message+(goal()?" Ziel: "+goal().distance+" km bis "+datefmt(goal().date)+".":"");
}
function renderRuns(){
 let r=allruns().reverse();$("runCountLabel").textContent=state.runs.length+" Läufe";
 $("runHistory").innerHTML=r.length?r.slice(0,25).map(x=>`<div class="history"><button data-del="${x.id}">Löschen</button><strong>${datefmt(x.date)} · ${fmt(x.distance)}</strong><small>${pacefmt(x.pace)} min/km · ${x.duration} min · ${x.avgHr?"Ø "+x.avgHr+" bpm":"Puls n. a."}${x.effort?" · Anstrengung "+x.effort+"/10":""}${x.pain!=="none"?" · Beschwerden: "+esc(x.painArea||x.pain):""}</small>${x.notes?`<small>${esc(x.notes)}</small>`:""}</div>`).join(""):"<p class='muted'>Noch keine Läufe eingetragen.</p>";
 document.querySelectorAll("[data-del]").forEach(b=>b.onclick=()=>{if(confirm("Lauf löschen?")){state.runs=state.runs.filter(x=>x.id!==b.dataset.del);save();render()}});
}
function chart(id,arr,key,label,format){let el=$(id),vals=arr.map(x=>x[key]).filter(Number.isFinite);if(!vals.length){el.innerHTML='<small>Noch nicht genügend Daten.</small>';return}let min=Math.min(...vals),max=Math.max(...vals);el.innerHTML=arr.map(x=>{let v=x[key];if(!Number.isFinite(v))return"";let h=15+(v-min)/(max-min||1)*75;return `<div class="barwrap"><small>${format(v)}</small><div class="bar" style="height:${h}%"></div><small>${label(x)}</small></div>`}).join("")}
function renderCalendar(){
 const label=$("calendarMonthLabel"),grid=$("calendarGrid");
 if(!label||!grid)return;
 const year=calendarMonth.getFullYear(),month=calendarMonth.getMonth();
 label.textContent=calendarMonth.toLocaleDateString("de-DE",{month:"long",year:"numeric"});
 const weekdays=["Mo","Di","Mi","Do","Fr","Sa","So"];
 let out=weekdays.map(x=>`<div class="calendar-cell weekday">${x}</div>`).join("");
 const first=new Date(year,month,1),offset=(first.getDay()+6)%7,daysInMonth=new Date(year,month+1,0).getDate();
 for(let i=0;i<offset;i++)out+='<div class="calendar-cell empty"></div>';
 for(let day=1;day<=daysInMonth;day++){
   const date=year+"-"+String(month+1).padStart(2,"0")+"-"+String(day).padStart(2,"0");
   const runs=state.runs.filter(r=>r.date===date);
   const starred=runs.length>0;
   const better=runs.some(r=>r.betterThanPlan===true);
   const today=date===iso();
   out+=`<div class="calendar-cell ${today?"today":""}" title="${starred?runs.length+" Lauf/Läufe":""}"><span class="daynum">${day}</span>${starred?`<span class="star ${better?"bright":""}">★</span>`:""}</div>`;
 }
 grid.innerHTML=out;
}
function renderProgress(){
 renderCalendar();
 let r=allruns(),km=r.reduce((s,x)=>s+x.distance,0),pa=r.length?r.reduce((s,x)=>s+x.pace,0)/r.length:null,hrs=r.filter(x=>x.avgHr).map(x=>x.avgHr);
 $("statKm").textContent=fmt(km);$("statPace").textContent=pa?pacefmt(pa):"—";$("statHr").textContent=hrs.length?Math.round(hrs.reduce((a,b)=>a+b,0)/hrs.length)+" bpm":"—";$("statLong").textContent=fmt(Math.max(0,...r.map(x=>x.distance)));
 let weeks=[];for(let i=7;i>=0;i--){let s=add(wk(),-7*i),rr=r.filter(x=>x.date>=s&&x.date<=add(s,6));weeks.push({label:dt(s).toLocaleDateString("de-DE",{day:"2-digit",month:"2-digit"}),km:rr.reduce((a,x)=>a+x.distance,0)})}
 chart("weeklyChart",weeks,"km",x=>x.label,x=>x.toFixed(1));chart("paceChart",r.slice(-8),"pace",x=>dt(x.date).toLocaleDateString("de-DE",{day:"2-digit",month:"2-digit"}),pacefmt);chart("hrChart",r.filter(x=>x.avgHr).slice(-8),"avgHr",x=>dt(x.date).toLocaleDateString("de-DE",{day:"2-digit",month:"2-digit"}),x=>Math.round(x));
 $("goalsList").innerHTML=state.goals.map(g=>`<div class="goalrow"><b>${esc(g.name)} ${g.id===state.activeGoalId?"· Aktiv":g.archived?"· Archiviert":""}</b><p>${g.distance} km · ${datefmt(g.date)} ${g.targetPace?"· Zielpace "+pacefmt(g.targetPace):""}</p>${!g.archived&&g.id!==state.activeGoalId?`<button class="link" data-goal="${g.id}">Als aktuelles Ziel festlegen</button>`:""}</div>`).join("")||"<p class='muted'>Noch keine Ziele.</p>";
 document.querySelectorAll("[data-goal]").forEach(b=>b.onclick=()=>{state.activeGoalId=b.dataset.goal;save();render();toast("Laufziel aktiviert.")});
}
function renderOther(){
 const entries=[...state.other].sort((a,b)=>b.date.localeCompare(a.date));
 $("otherHistory").innerHTML=entries.length?entries.map(o=>`<div class="history"><button data-other-del="${o.id}">Löschen</button><strong>${datefmt(o.date)} · ${esc(o.type)}</strong><small>${o.load==="hard"?"Intensiv":"Moderat"}</small></div>`).join(""):"<p class='muted'>Noch keine zusätzlichen Aktivitäten eingetragen.</p>";
 document.querySelectorAll("[data-other-del]").forEach(b=>b.onclick=()=>{if(confirm("Diese Aktivität wirklich löschen?")){state.other=state.other.filter(o=>o.id!==b.dataset.otherDel);save();render();toast("Aktivität gelöscht.")}});
}
function toast(s){$("toast").textContent=s;$("toast").classList.add("show");setTimeout(()=>$("toast").classList.remove("show"),2200)}
function tab(id){document.querySelectorAll(".view").forEach(x=>x.classList.toggle("active",x.id===id));document.querySelectorAll(".tab").forEach(x=>x.classList.toggle("active",x.dataset.tab===id));scrollTo(0,0);if(id==="settings")fillSettings()}
document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>tab(b.dataset.tab));
$("calPrev").onclick=()=>{calendarMonth=new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()-1,1);renderCalendar()};
$("calNext").onclick=()=>{calendarMonth=new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()+1,1);renderCalendar()};document.querySelectorAll("[data-goto]").forEach(b=>b.onclick=()=>tab(b.dataset.goto));$("settingsBtn").onclick=()=>tab("settings");$("startSetup").onclick=()=>tab("settings");$("editGoalBtn").onclick=()=>tab("settings");$("newGoalBtn").onclick=()=>tab("settings");
function pacePreview(){let d=+$("distance").value,t=+$("duration").value;$("pacePreview").textContent=d&&t?pacefmt(t/d)+" min/km":"— min/km";$("speedPreview").textContent=d&&t?(d/(t/60)).toFixed(1)+" km/h":"— km/h"}
["distance","duration"].forEach(id=>$(id).oninput=pacePreview);$("runDate").value=iso();$("otherDate").value=iso();
function addSplit(){let n=$("splitsFields").children.length+1,row=document.createElement("div");row.className="split";row.innerHTML=`<span>Km ${n}</span><input placeholder="Pace 7:25"><input type="number" placeholder="Puls">`;$("splitsFields").append(row)}$("addSplit").onclick=addSplit;
$("runForm").onsubmit=e=>{e.preventDefault();let d=+$("distance").value,t=+$("duration").value;if(!d||!t)return toast("Bitte Distanz und Zeit prüfen.");
 let splits=[...$("splitsFields").children].map(x=>({pace:pacenum(x.children[1].value),hr:+x.children[2].value||null})).filter(x=>x.pace),run={id:crypto.randomUUID(),date:$("runDate").value,distance:d,duration:t,pace:t/d,avgHr:+$("avgHr").value||null,maxHr:+$("maxHr").value||null,splits,notes:$("runNotes").value.trim(),pain:document.querySelector('input[name="pain"]:checked').value,painArea:$("painArea").value.trim(),recovery:$("recovery").value,effort:+$("effort").value||null};
 const planned=plan().workouts.find(x=>x.date===run.date);
 if(planned){run.plannedDistance=planned.distance;run.betterThanPlan=run.distance>=planned.distance&&run.pain==="none"&&run.recovery!=="tired"&&(!run.effort||run.effort<=7);}
 state.runs.push(run);save();e.target.reset();$("runDate").value=iso();$("splitsFields").innerHTML="";pacePreview();render();tab("dashboard");toast("Lauf gespeichert – Trainingsplan dynamisch neu bewertet.")};
$("profileForm").onsubmit=e=>{e.preventDefault();state.profile={name:$("profileName").value,age:+$("age").value||null,heightCm:+$("heightCm").value||null,weightKg:+$("weightKg").value||null,sex:$("sex").value,level:$("level").value,currentCapacity:+$("currentCapacity").value||0,maxDays:+$("maxDays").value,restHr:+$("restHr").value||null,maxHr:+$("maxHrProfile").value||null,maxHrSource:$("maxHrSource").value,restHrSource:$("restHrSource").value,vt1:+$("vt1").value||null,vt2:+$("vt2").value||null,testDate:$("testDate").value||null,note:$("profileNote").value};save();render();toast("Profil gespeichert – Startniveau berücksichtigt.")};
$("goalForm").onsubmit=e=>{e.preventDefault();let old=goal();if(old)old.archived=true;let g={id:crypto.randomUUID(),name:$("goalNameInput").value||"Mein Laufziel",distance:+$("goalKmInput").value,date:$("goalDateInput").value,targetPace:+$("targetPaceMin").value||null,runsPerWeek:+$("targetRuns").value,intent:$("goalIntent").value,archived:false};if(!g.distance||!g.date)return toast("Zieldistanz und Datum angeben.");state.goals.push(g);state.activeGoalId=g.id;state.createdAt=iso();save();render();toast("Ziel gespeichert und Plan berechnet.")};
$("otherForm").onsubmit=e=>{e.preventDefault();state.other.push({id:crypto.randomUUID(),date:$("otherDate").value,type:$("otherType").value,load:$("otherLoad").value});save();$("otherDate").value=iso();renderOther();toast("Zusätzliche Belastung gespeichert.")};
$("exportBtn").onclick=()=>{let u=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:"application/json"})),a=document.createElement("a");a.href=u;a.download="mein-laufcoach-backup.json";a.click();URL.revokeObjectURL(u)};
$("importFile").onchange=async e=>{try{let x=JSON.parse(await e.target.files[0].text());if(!Array.isArray(x.runs)||!Array.isArray(x.goals))throw 0;state={...fresh(),...x};save();render();toast("Backup importiert.")}catch{toast("Import nicht möglich.")}};
$("resetBtn").onclick=()=>{if(confirm("Wirklich ALLES zurücksetzen? Profil, Laufziele, Trainingshistorie und Zusatzsportarten werden unwiderruflich aus diesem Browser gelöscht. Exportiere vorher ein Backup.")){localStorage.removeItem(KEY);state=fresh();render();toast("Daten gelöscht.")}};
function fillSettings(){let p=state.profile,g=goal();if(p){$("profileName").value=p.name||"";$("age").value=p.age||"";$("heightCm").value=p.heightCm||"";$("weightKg").value=p.weightKg||"";$("sex").value=p.sex||"unspecified";$("level").value=p.level||"returning";$("currentCapacity").value=p.currentCapacity||"";$("maxDays").value=p.maxDays||3;$("restHr").value=p.restHr||"";$("maxHrProfile").value=p.maxHr||"";$("maxHrSource").value=p.maxHrSource||"unknown";$("restHrSource").value=p.restHrSource||"unknown";$("vt1").value=p.vt1||"";$("vt2").value=p.vt2||"";$("testDate").value=p.testDate||"";$("profileNote").value=p.note||""}if(g){$("goalNameInput").value=g.name;$("goalKmInput").value=g.distance;$("goalDateInput").value=g.date;$("targetPaceMin").value=g.targetPace||"";$("targetRuns").value=g.runsPerWeek;$("goalIntent").value=g.intent||"finish"}}
fillSettings();render();if("serviceWorker"in navigator)addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
