/* NorthBank Digital — accounts, balances, cards and goals live in this browser. */
(function(){
"use strict";
const $=(s,c=document)=>c.querySelector(s), $$=(s,c=document)=>[...c.querySelectorAll(s)];
const store={get(k,d){try{const v=localStorage.getItem("nb_"+k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){localStorage.setItem("nb_"+k,JSON.stringify(v))}};
const money=n=>"$"+Number(n).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});
const esc=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

/* ---------- theme ---------- */
const theme=store.get("theme","light");
document.documentElement.dataset.theme=theme;
$$("[data-theme-toggle]").forEach(b=>{b.textContent=theme==="dark"?"☀️":"🌙";b.onclick=()=>{const t=document.documentElement.dataset.theme==="dark"?"light":"dark";document.documentElement.dataset.theme=t;store.set("theme",t);$$("[data-theme-toggle]").forEach(x=>x.textContent=t==="dark"?"☀️":"🌙");toast("Theme updated",t==="dark"?"Dark mode is on.":"Light mode is on.");};});
const burger=$("[data-burger]"); if(burger) burger.onclick=()=>$(".nav nav").classList.toggle("open");

/* ---------- toast ---------- */
function toast(title,msg,err){
  let box=$("#toasts"); if(!box){box=document.createElement("div");box.id="toasts";document.body.appendChild(box);}
  const t=document.createElement("div");t.className="toast"+(err?" err":"");
  t.innerHTML="<b>"+esc(title)+"</b><span>"+esc(msg)+"</span>";box.appendChild(t);
  setTimeout(()=>{t.style.opacity="0";t.style.transition=".4s";setTimeout(()=>t.remove(),420);},4200);
}
window.nbToast=toast;

/* ---------- accounts (browser-local, salted hash) ---------- */
async function hashPw(salt,pw){
  try{const buf=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(salt+"::"+pw));
  return [...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,"0")).join("");}
  catch(e){let h=0;const s=salt+pw;for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))>>>0;return "h"+h;}
}
const users=()=>store.get("users",{});
const session=()=>store.get("session",null);
const currentUser=()=>{const e=session();return e?users()[e]||null:null;};
function saveUser(u){const all=users();all[u.email]=u;store.set("users",all);}

const SEED_TX=[
 ["Salary — Brightline Studio","Income",4850,"💼"],["Rent — Maple Court Apartments","Housing",-1450,"🏠"],
 ["FreshMart Groceries","Groceries",-132.48,"🛒"],["Metro Transit Pass","Transport",-49,"🚇"],
 ["NorthBank Savings Transfer","Savings",-400,"🐷"],["Electricity — CityGrid Power","Utilities",-86.20,"💡"],
 ["Freelance payout — Logo project","Income",620,"🎨"],["BeanHarbor Coffee","Dining",-14.50,"☕"],
 ["StreamBox Subscription","Entertainment",-15.99,"🎬"],["Pharmacy — MediPlus Care","Health",-38.75,"💊"],
 ["Interest payout","Income",12.44,"📈"],["Gym — FitForge Monthly","Health",-39,"🏋️"]
];
function seedAccount(u){
  const now=Date.now();
  u.checking=6248.37; u.savings=12840.55; u.invest=3920.18;
  u.acctNo="•••• "+(1000+Math.floor(Math.random()*9000));
  u.tx=SEED_TX.map((t,i)=>({id:"tx"+i+"_"+now,name:t[0],cat:t[1],amt:t[2],icon:t[3],date:new Date(now-(i*2+1)*864e5).toISOString(),status:i===0?"Pending":"Completed"}));
  u.cards=[
    {id:"c1",name:"NorthBank Everyday Debit",type:"Debit",last4:String(1000+Math.floor(Math.random()*9000)),exp:"09/29",frozen:false,limit:2500,style:""},
    {id:"c2",name:"NorthBank Gold Credit",type:"Credit",last4:String(1000+Math.floor(Math.random()*9000)),exp:"03/30",frozen:false,limit:8000,style:"gold"}
  ];
  u.goals=[
    {id:"g1",name:"Emergency fund",target:10000,saved:6400,icon:"🛟"},
    {id:"g2",name:"Japan trip — spring",target:3500,saved:1875,icon:"✈️"}
  ];
  u.notifs=[
    {id:"n1",text:"Welcome to NorthBank Digital. Your Everyday Checking account is open and ready.",date:new Date(now).toISOString(),read:false},
    {id:"n2",text:"Your debit card is on its way and should arrive within 5 business days.",date:new Date(now-36e5).toISOString(),read:false}
  ];
  u.settings={alerts:true,weekly:true,roundup:false};
  return u;
}
function addTx(u,name,cat,amt,icon){
  u.tx.unshift({id:"tx"+Date.now(),name,cat,amt,icon:icon||"💳",date:new Date().toISOString(),status:"Completed"});
}
function notify(u,text){u.notifs.unshift({id:"n"+Date.now(),text,date:new Date().toISOString(),read:false});}

/* ---------- header auth state ---------- */
function paintHeader(){
  const u=currentUser(), box=$("[data-auth-actions]"); if(!box)return;
  if(u){box.innerHTML='<a class="btn small" href="dashboard.html">Open dashboard</a>';}
}
paintHeader();

/* ---------- form helpers ---------- */
function fieldErr(input,msg){
  const f=input.closest(".field"); if(!f)return !msg;
  f.classList.toggle("invalid",!!msg);
  const e=f.querySelector(".err"); if(e)e.textContent=msg||"";
  return !msg;
}
const validEmail=e=>/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e);
$$("[data-pw-toggle]").forEach(b=>b.onclick=()=>{const i=b.parentElement.querySelector("input");i.type=i.type==="password"?"text":"password";b.textContent=i.type==="password"?"👁️":"🙈";});

/* ---------- signup ---------- */
const signupForm=$("#signup-form");
if(signupForm){
  const pw=$("#su-password"),meter=$("#pw-meter i");
  pw.addEventListener("input",()=>{
    let s=0;const v=pw.value;
    if(v.length>=8)s++; if(/[A-Z]/.test(v)&&/[a-z]/.test(v))s++; if(/\d/.test(v))s++; if(/[^A-Za-z0-9]/.test(v))s++;
    meter.style.width=(s*25)+"%"; meter.style.background=["#c0392b","#e67e22","#e9b44c","#0e7a5c"][Math.max(0,s-1)];
  });
  signupForm.addEventListener("submit",async e=>{
    e.preventDefault();
    const name=$("#su-name"),email=$("#su-email"),confirm=$("#su-confirm"),terms=$("#su-terms");
    let ok=fieldErr(name,name.value.trim().length>=2?"":"Please enter your full name.");
    ok=fieldErr(email,validEmail(email.value.trim())?"":"Enter a valid email address.")&&ok;
    ok=fieldErr(pw,pw.value.length>=8?"":"Use at least 8 characters.")&&ok;
    ok=fieldErr(confirm,confirm.value===pw.value?"":"Passwords do not match.")&&ok;
    if(!terms.checked){toast("One more step","Please accept the account terms to continue.",true);ok=false;}
    if(!ok)return;
    const em=email.value.trim().toLowerCase();
    if(users()[em]){fieldErr(email,"An account with this email already exists. Try signing in.");return;}
    const salt=Math.random().toString(36).slice(2,12);
    const u=seedAccount({name:name.value.trim(),email:em,salt,hash:await hashPw(salt,pw.value),joined:new Date().toISOString()});
    saveUser(u); store.set("session",em);
    toast("Account opened","Welcome to NorthBank Digital, "+u.name.split(" ")[0]+".");
    setTimeout(()=>location.href="dashboard.html",700);
  });
}

/* ---------- login ---------- */
const loginForm=$("#login-form");
if(loginForm){
  loginForm.addEventListener("submit",async e=>{
    e.preventDefault();
    const email=$("#li-email"),pw=$("#li-password");
    let ok=fieldErr(email,validEmail(email.value.trim())?"":"Enter a valid email address.");
    ok=fieldErr(pw,pw.value?"":"Enter your password.")&&ok;
    if(!ok)return;
    const em=email.value.trim().toLowerCase(),u=users()[em];
    if(!u){fieldErr(email,"No account found for this email. Open an account first.");return;}
    if(await hashPw(u.salt,pw.value)!==u.hash){fieldErr(pw,"That password is not correct for this account.");return;}
    store.set("session",em);
    toast("Welcome back","Signed in as "+u.name+".");
    setTimeout(()=>location.href="dashboard.html",600);
  });
}

/* ---------- forgot ---------- */
const forgotForm=$("#forgot-form");
if(forgotForm){
  forgotForm.addEventListener("submit",async e=>{
    e.preventDefault();
    const email=$("#fp-email"),pw=$("#fp-password"),confirm=$("#fp-confirm");
    let ok=fieldErr(email,validEmail(email.value.trim())?"":"Enter a valid email address.");
    ok=fieldErr(pw,pw.value.length>=8?"":"Use at least 8 characters for the new password.")&&ok;
    ok=fieldErr(confirm,confirm.value===pw.value?"":"Passwords do not match.")&&ok;
    if(!ok)return;
    const em=email.value.trim().toLowerCase(),u=users()[em];
    if(!u){fieldErr(email,"No account found for this email.");return;}
    u.salt=Math.random().toString(36).slice(2,12);
    u.hash=await hashPw(u.salt,pw.value);
    saveUser(u);
    toast("Password updated","You can now sign in with your new password.");
    setTimeout(()=>location.href="login.html",800);
  });
}

/* ---------- contact ---------- */
const contactForm=$("#contact-form");
if(contactForm){
  contactForm.addEventListener("submit",e=>{
    e.preventDefault();
    const name=$("#ct-name"),email=$("#ct-email"),msg=$("#ct-msg");
    let ok=fieldErr(name,name.value.trim().length>=2?"":"Please enter your name.");
    ok=fieldErr(email,validEmail(email.value.trim())?"":"Enter a valid email address.")&&ok;
    ok=fieldErr(msg,msg.value.trim().length>=10?"":"Tell us a little more (at least 10 characters).")&&ok;
    if(!ok)return;
    const ref="NB-"+Math.floor(100000+Math.random()*900000);
    contactForm.reset();
    toast("Message received","Reference "+ref+" — our team replies within one business day.");
  });
}

/* ---------- FAQ ---------- */
$$(".faq-item").forEach(item=>{
  item.querySelector(".faq-q").onclick=()=>{
    const open=item.classList.contains("open");
    $$(".faq-item").forEach(i=>{i.classList.remove("open");i.querySelector(".faq-q span").textContent="+";});
    if(!open){item.classList.add("open");item.querySelector(".faq-q span").textContent="−";}
  };
});

/* ---------- product search / filter (accounts & cards pages) ---------- */
const prodSearch=$("#prod-search");
if(prodSearch){
  const cards=$$("[data-product]"),catSel=$("#prod-cat"),sortSel=$("#prod-sort"),empty=$("#prod-empty");
  function apply(){
    const q=prodSearch.value.toLowerCase(),cat=catSel?catSel.value:"all";
    let visible=cards.filter(c=>(cat==="all"||c.dataset.cat===cat)&&c.textContent.toLowerCase().includes(q));
    if(sortSel&&sortSel.value!=="featured"){
      visible.sort((a,b)=>sortSel.value==="rate-desc"?b.dataset.rate-a.dataset.rate:a.dataset.rate-b.dataset.rate);
      visible.forEach(c=>c.parentElement.appendChild(c));
    }
    cards.forEach(c=>c.style.display=visible.includes(c)?"":"none");
    if(empty)empty.style.display=visible.length?"none":"block";
  }
  prodSearch.addEventListener("input",apply);
  if(catSel)catSel.addEventListener("change",apply);
  if(sortSel)sortSel.addEventListener("change",apply);
}

/* ---------- loan calculator ---------- */
const calc=$("#loan-calc");
if(calc){
  const amt=$("#lc-amount"),yrs=$("#lc-years"),rate=$("#lc-rate");
  function run(){
    const P=+amt.value,r=+rate.value/100/12,n=+yrs.value*12;
    const m=r>0?P*r/(1-Math.pow(1+r,-n)):P/n;
    $("#lc-amount-out").textContent=money(P);
    $("#lc-years-out").textContent=yrs.value+" years";
    $("#lc-rate-out").textContent=(+rate.value).toFixed(2)+"% APR";
    $("#lc-monthly").textContent=money(m);
    $("#lc-total").textContent=money(m*n);
    $("#lc-interest").textContent=money(m*n-P);
  }
  [amt,yrs,rate].forEach(i=>i.addEventListener("input",run)); run();
  const applyBtn=$("#lc-apply");
  if(applyBtn)applyBtn.onclick=()=>{
    const u=currentUser();
    if(!u){toast("Sign in to apply","Open a free NorthBank account, then finish your loan application in minutes.");setTimeout(()=>location.href="signup.html",900);return;}
    notify(u,"Loan application received for "+money(+amt.value)+" over "+yrs.value+" years. A lending specialist will review it within 2 business days.");
    saveUser(u);
    toast("Application received","We have added the details to your dashboard notifications.");
  };
}

/* ---------- newsletter ---------- */
$$("[data-newsletter]").forEach(f=>f.addEventListener("submit",e=>{
  e.preventDefault();const i=f.querySelector("input");
  if(!validEmail(i.value.trim())){toast("Check your email","Enter a valid email address to subscribe.",true);return;}
  i.value="";toast("You are subscribed","Money tips and rate updates, once a month. No spam.");
}));

/* ================= DASHBOARD ================= */
const dash=$("#dashboard");
if(dash){
  let u=currentUser();
  if(!u){location.href="login.html";return;}
  const views=$$("[data-view]"),links=$$("[data-nav]");
  function show(name){
    views.forEach(v=>v.style.display=v.dataset.view===name?"":"none");
    links.forEach(l=>l.classList.toggle("active",l.dataset.nav===name));
    window.scrollTo({top:0,behavior:"smooth"});
  }
  links.forEach(l=>l.onclick=()=>show(l.dataset.nav));
  $$("[data-goto]").forEach(b=>b.onclick=()=>show(b.dataset.goto));
  $("#logout-btn").onclick=()=>{store.set("session",null);toast("Signed out","See you soon, "+u.name.split(" ")[0]+".");setTimeout(()=>location.href="index.html",600);};

  $("#dash-name").textContent=u.name;
  $("#dash-email").textContent=u.email;
  $("#dash-avatar").textContent=u.name.split(/\s+/).map(w=>w[0]).slice(0,2).join("").toUpperCase();
  $("#greet-name").textContent=u.name.split(" ")[0];

  function txRow(t){
    const d=new Date(t.date).toLocaleDateString("en-US",{month:"short",day:"numeric",year:"numeric"});
    return "<tr><td><span class='tx-ic'>"+t.icon+"</span><b>"+esc(t.name)+"</b><br><small style='color:var(--muted)'>"+d+"</small></td>"+
      "<td class='hide-m'><span class='pill gray'>"+esc(t.cat)+"</span></td>"+
      "<td class='hide-m'>"+(t.status==="Pending"?"<span class='pill'>Pending</span>":"<span style='color:var(--muted)'>Completed</span>")+"</td>"+
      "<td style='text-align:right' class='"+(t.amt>=0?"amt-in":"amt-out")+"'>"+(t.amt>=0?"+":"−")+money(Math.abs(t.amt))+"</td></tr>";
  }
  function renderBalances(){
    $("#bal-checking").textContent=money(u.checking);
    $("#bal-savings").textContent=money(u.savings);
    $("#bal-invest").textContent=money(u.invest);
    $("#bal-total").textContent=money(u.checking+u.savings+u.invest);
    $("#acct-no").textContent="Everyday Checking "+u.acctNo;
  }
  function renderTx(){
    $("#recent-tx").innerHTML=u.tx.slice(0,6).map(txRow).join("")||"<tr><td>No transactions yet.</td></tr>";
    applyTxFilter();
  }
  function applyTxFilter(){
    const q=($("#tx-search").value||"").toLowerCase(),cat=$("#tx-cat").value,sort=$("#tx-sort").value;
    let list=u.tx.filter(t=>(cat==="all"||t.cat===cat)&&(t.name.toLowerCase().includes(q)||t.cat.toLowerCase().includes(q)));
    if(sort==="amount-desc")list=[...list].sort((a,b)=>Math.abs(b.amt)-Math.abs(a.amt));
    if(sort==="amount-asc")list=[...list].sort((a,b)=>Math.abs(a.amt)-Math.abs(b.amt));
    if(sort==="oldest")list=[...list].reverse();
    $("#all-tx").innerHTML=list.map(txRow).join("");
    $("#tx-empty").style.display=list.length?"none":"block";
    const spent=list.filter(t=>t.amt<0).reduce((s,t)=>s-t.amt,0),got=list.filter(t=>t.amt>0).reduce((s,t)=>s+t.amt,0);
    $("#tx-summary").textContent=list.length+" transactions · "+money(got)+" in · "+money(spent)+" out";
  }
  ["tx-search","tx-cat","tx-sort"].forEach(id=>$("#"+id).addEventListener("input",applyTxFilter));
  $("#tx-export").onclick=()=>{
    const rows=[["Date","Description","Category","Status","Amount"]].concat(u.tx.map(t=>[new Date(t.date).toISOString().slice(0,10),t.name,t.cat,t.status,t.amt]));
    const csv=rows.map(r=>r.map(c=>'"'+String(c).replace(/"/g,'""')+'"').join(",")).join("\n");
    const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));a.download="northbank-statement.csv";a.click();
    toast("Statement downloaded","Your transaction history was saved as a CSV file.");
  };

  function renderCards(){
    $("#cards-grid").innerHTML=u.cards.map(c=>
      "<div><div class='bank-card "+c.style+(c.frozen?" frozen":"")+"'>"+
      "<div class='row'><div><b>NorthBank</b><div style='opacity:.75;font-size:13px'>"+esc(c.name)+"</div></div><div class='chip'></div></div>"+
      "<div class='num'>•••• •••• •••• "+c.last4+"</div>"+
      "<div class='row' style='font-size:13.5px'><span>"+esc(u.name.toUpperCase())+"</span><span>Expires "+c.exp+"</span><span>"+(c.frozen?"❄️ Frozen":"Active")+"</span></div></div>"+
      "<div style='display:flex;gap:10px;margin-top:14px;flex-wrap:wrap'>"+
      "<button class='btn small "+(c.frozen?"":"ghost")+"' data-freeze='"+c.id+"'>"+(c.frozen?"Unfreeze card":"Freeze card")+"</button>"+
      "<button class='btn small ghost' data-limit='"+c.id+"'>Limit: "+money(c.limit)+"</button></div></div>"
    ).join("");
    $$("[data-freeze]").forEach(b=>b.onclick=()=>{
      const c=u.cards.find(x=>x.id===b.dataset.freeze);c.frozen=!c.frozen;saveUser(u);renderCards();
      toast(c.frozen?"Card frozen":"Card active",c.name+" ending "+c.last4+(c.frozen?" is now frozen. Payments will be declined.":" can be used again."));
    });
    $$("[data-limit]").forEach(b=>b.onclick=()=>{
      const c=u.cards.find(x=>x.id===b.dataset.limit);
      c.limit=c.limit>=8000?1000:c.limit+1000;saveUser(u);renderCards();
      toast("Limit updated",c.name+" daily limit is now "+money(c.limit)+".");
    });
  }
  $("#new-card-btn").onclick=()=>{
    if(u.cards.length>=4){toast("Card limit reached","You can hold up to four NorthBank cards.",true);return;}
    u.cards.push({id:"c"+Date.now(),name:"NorthBank Virtual Card",type:"Virtual",last4:String(1000+Math.floor(Math.random()*9000)),exp:"12/30",frozen:false,limit:1500,style:""});
    saveUser(u);renderCards();toast("Virtual card created","It is ready for online payments right away.");
  };

  function renderGoals(){
    $("#goals-list").innerHTML=u.goals.map(g=>{
      const pct=Math.min(100,Math.round(g.saved/g.target*100));
      return "<div style='padding:16px 0;border-bottom:1px solid var(--line)'><div style='display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap'>"+
      "<b>"+g.icon+" "+esc(g.name)+"</b><span style='color:var(--muted)'>"+money(g.saved)+" of "+money(g.target)+" · "+pct+"%</span></div>"+
      "<div class='progress' style='margin:10px 0'><i style='width:"+pct+"%'></i></div>"+
      "<button class='btn small ghost' data-goal-add='"+g.id+"'>Add $50</button> "+
      "<button class='btn small ghost' data-goal-del='"+g.id+"'>Remove goal</button></div>";
    }).join("")||"<div class='empty'><div class='ic'>🎯</div>No savings goals yet. Create your first one below.</div>";
    $$("[data-goal-add]").forEach(b=>b.onclick=()=>{
      const g=u.goals.find(x=>x.id===b.dataset.goalAdd);
      if(u.checking<50){toast("Not enough balance","Your checking balance is below $50.",true);return;}
      u.checking-=50;u.savings+=50;g.saved=Math.min(g.target,g.saved+50);
      addTx(u,"Savings goal — "+g.name,"Savings",-50,"🎯");saveUser(u);
      renderBalances();renderTx();renderGoals();
      toast("Goal topped up","$50 moved to "+g.name+".");
    });
    $$("[data-goal-del]").forEach(b=>b.onclick=()=>{
      u.goals=u.goals.filter(x=>x.id!==b.dataset.goalDel);saveUser(u);renderGoals();
      toast("Goal removed","The money stays in your savings account.");
    });
  }
  $("#goal-form").addEventListener("submit",e=>{
    e.preventDefault();
    const name=$("#goal-name"),target=$("#goal-target");
    let ok=fieldErr(name,name.value.trim().length>=2?"":"Give your goal a name.");
    ok=fieldErr(target,+target.value>=50?"":"Target must be at least $50.")&&ok;
    if(!ok)return;
    u.goals.push({id:"g"+Date.now(),name:name.value.trim(),target:+target.value,saved:0,icon:"🎯"});
    saveUser(u);renderGoals();e.target.reset();
    toast("Goal created","Start adding money whenever you are ready.");
  });

  function renderNotifs(){
    const unread=u.notifs.filter(n=>!n.read).length;
    $("#notif-count").textContent=unread?unread+" unread":"All caught up";
    $("#notif-list").innerHTML=u.notifs.map(n=>
      "<div class='notif'>"+(n.read?"<span style='width:10px;flex:none'></span>":"<span class='dot'></span>")+
      "<div><div>"+esc(n.text)+"</div><small>"+new Date(n.date).toLocaleString("en-US",{month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})+"</small></div></div>"
    ).join("")||"<div class='empty'><div class='ic'>🔔</div>No notifications yet.</div>";
  }
  $("#notif-read").onclick=()=>{u.notifs.forEach(n=>n.read=true);saveUser(u);renderNotifs();toast("All caught up","Every notification is marked as read.");};

  /* money movement modal */
  const modal=$("#money-modal");let mode="transfer";
  const MODES={
    transfer:{title:"Send money",hint:"Instant and free to any NorthBank customer.",label:"Recipient name or email",btn:"Send money"},
    bill:{title:"Pay a bill",hint:"Utilities, internet, rent and more — paid from checking.",label:"Biller name",btn:"Pay bill"},
    topup:{title:"Add money",hint:"Top up your checking account from a linked debit card.",label:"Card nickname",btn:"Add money"},
    move:{title:"Move to savings",hint:"Earn 4.60% APY in NorthBank High-Yield Savings.",label:"Note (optional)",btn:"Move money"}
  };
  function openModal(m){
    mode=m;const c=MODES[m];
    $("#mm-title").textContent=c.title;$("#mm-hint").textContent=c.hint;
    $("#mm-to-label").textContent=c.label;$("#mm-submit").textContent=c.btn;
    $("#mm-balance").textContent="Checking balance: "+money(u.checking);
    modal.classList.add("open");
  }
  $$("[data-money]").forEach(b=>b.onclick=()=>openModal(b.dataset.money));
  $("#mm-close").onclick=()=>modal.classList.remove("open");
  modal.addEventListener("click",e=>{if(e.target===modal)modal.classList.remove("open");});
  $("#money-form").addEventListener("submit",e=>{
    e.preventDefault();
    const to=$("#mm-to"),amt=$("#mm-amount"),amount=+amt.value;
    let ok=fieldErr(to,mode==="move"||to.value.trim().length>=2?"":"Enter who this payment is for.");
    ok=fieldErr(amt,amount>0?"":"Enter an amount above $0.")&&ok;
    if(ok&&mode!=="topup"&&amount>u.checking){fieldErr(amt,"That is more than your checking balance of "+money(u.checking)+".");ok=false;}
    if(!ok)return;
    if(mode==="transfer"){u.checking-=amount;addTx(u,"Transfer to "+to.value.trim(),"Transfer",-amount,"↗️");notify(u,"You sent "+money(amount)+" to "+to.value.trim()+".");}
    if(mode==="bill"){u.checking-=amount;addTx(u,"Bill payment — "+to.value.trim(),"Utilities",-amount,"🧾");notify(u,"Bill paid: "+money(amount)+" to "+to.value.trim()+".");}
    if(mode==="topup"){u.checking+=amount;addTx(u,"Top-up from "+to.value.trim(),"Income",amount,"⬇️");notify(u,money(amount)+" was added to your checking account.");}
    if(mode==="move"){u.checking-=amount;u.savings+=amount;addTx(u,"Moved to High-Yield Savings","Savings",-amount,"🐷");notify(u,money(amount)+" moved to High-Yield Savings at 4.60% APY.");}
    saveUser(u);modal.classList.remove("open");e.target.reset();
    renderBalances();renderTx();renderNotifs();drawChart();
    toast("Done",MODES[mode].title+" completed — new checking balance "+money(u.checking)+".");
  });

  /* settings */
  const setMap={alerts:"#set-alerts",weekly:"#set-weekly",roundup:"#set-roundup"};
  Object.entries(setMap).forEach(([k,sel])=>{
    const el=$(sel);el.checked=!!u.settings[k];
    el.onchange=()=>{u.settings[k]=el.checked;saveUser(u);toast("Preference saved",el.closest(".set-row").querySelector("b").textContent+" turned "+(el.checked?"on":"off")+".");};
  });
  $("#profile-form").addEventListener("submit",e=>{
    e.preventDefault();
    const name=$("#pf-name");
    if(!fieldErr(name,name.value.trim().length>=2?"":"Please enter your full name."))return;
    u.name=name.value.trim();saveUser(u);
    $("#dash-name").textContent=u.name;$("#greet-name").textContent=u.name.split(" ")[0];
    $("#dash-avatar").textContent=u.name.split(/\s+/).map(w=>w[0]).slice(0,2).join("").toUpperCase();
    renderCards();toast("Profile updated","Your name now shows as "+u.name+".");
  });
  $("#pf-name").value=u.name;$("#pf-email").value=u.email;

  /* cash-flow chart */
  function drawChart(){
    const cv=$("#cashflow");if(!cv)return;
    const dpr=window.devicePixelRatio||1,W=cv.clientWidth,H=240;
    cv.width=W*dpr;cv.height=H*dpr;cv.style.height=H+"px";
    const ctx=cv.getContext("2d");ctx.scale(dpr,dpr);
    const months=[],now=new Date();
    for(let i=5;i>=0;i--){const d=new Date(now.getFullYear(),now.getMonth()-i,1);months.push({label:d.toLocaleDateString("en-US",{month:"short"}),inn:0,out:0});}
    const seedIn=[4200,4850,3900,5100,4600,4850],seedOut=[3100,2950,3400,3050,3250,2980];
    months.forEach((m,i)=>{m.inn=seedIn[i];m.out=seedOut[i];});
    u.tx.forEach(t=>{const d=new Date(t.date);const idx=months.findIndex((m,i)=>{const md=new Date(now.getFullYear(),now.getMonth()-(5-i),1);return md.getMonth()===d.getMonth()&&md.getFullYear()===d.getFullYear();});
      if(idx===5){if(t.amt>0&&t.cat!=="Income")months[idx].inn+=0;}});
    const max=Math.max(...months.map(m=>Math.max(m.inn,m.out)))*1.15;
    const dark=document.documentElement.dataset.theme==="dark";
    const bw=Math.min(34,(W-60)/months.length/2.6),gap=(W-60)/months.length;
    ctx.font="12px system-ui";ctx.textAlign="center";
    months.forEach((m,i)=>{
      const x=40+i*gap+gap/2;
      const hi=(m.inn/max)*(H-56),ho=(m.out/max)*(H-56);
      ctx.fillStyle="#0e7a5c";ctx.beginPath();ctx.roundRect(x-bw-3,H-34-hi,bw,hi,5);ctx.fill();
      ctx.fillStyle=dark?"#3d5a4f":"#cfe0d7";ctx.beginPath();ctx.roundRect(x+3,H-34-ho,bw,ho,5);ctx.fill();
      ctx.fillStyle=dark?"#9db8ad":"#5b6f68";ctx.fillText(m.label,x,H-12);
    });
    ctx.textAlign="left";ctx.fillStyle="#0e7a5c";ctx.fillRect(40,6,12,12);
    ctx.fillStyle=dark?"#eaf4ef":"#0c1f1a";ctx.fillText("Money in",58,16);
    ctx.fillStyle=dark?"#3d5a4f":"#cfe0d7";ctx.fillRect(140,6,12,12);
    ctx.fillStyle=dark?"#eaf4ef":"#0c1f1a";ctx.fillText("Money out",158,16);
  }
  window.addEventListener("resize",drawChart);

  renderBalances();renderTx();renderCards();renderGoals();renderNotifs();
  show("overview");drawChart();
}
})();
