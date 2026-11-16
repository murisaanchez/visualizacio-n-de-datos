const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const COL={E1:'#2EB8F2',E3:'#FF4FA0',E4:'#1FC27C'},TAU=Math.PI*2,rnd=Math.random;
const F={on:{E1:1,E3:1,E4:1},L:{b:1,e:1,d:1},sal:new Set(),high:0,hl:null,min:-1,play:0};
const gs=(x,c,s)=>Math.exp(-((x-c)**2)/(2*s*s)),ecg=x=>.12*gs(x,.15,.035)-.18*gs(x,.33,.012)+gs(x,.38,.013)-.42*gs(x,.435,.015)+.22*gs(x,.7,.05);
// ===== diapositivas
const sl=$$('.s'),dots=$('#dots');let cur=0;sl.forEach(()=>dots.append(document.createElement('i')));
function go(n){cur=Math.max(0,Math.min(sl.length-1,n));sl.forEach((s,i)=>s.classList.toggle('on',i==cur));[...dots.children].forEach((d,i)=>d.classList.toggle('on',i==cur));$('.nv').hidden=$('#skip').hidden=cur==sl.length-1;dispatchEvent(new Event('resize'))}
$('#prev').onclick=()=>go(cur-1);$('#next').onclick=()=>go(cur+1);$('#skip').onclick=$('#gov').onclick=()=>go(sl.length-1);
addEventListener('keydown',e=>{if(e.key=='ArrowRight')go(cur+1);if(e.key=='ArrowLeft')go(cur-1)});
$('#beat').onclick=e=>{e.currentTarget.classList.add('go');setTimeout(()=>go(1),700)};
let n1=0;$$('.pt').forEach(b=>b.onclick=()=>{if(b.classList.contains('on'))return;b.classList.add('on');$('#c1').textContent=++n1+' / 3';if(n1==3)setTimeout(()=>go(2),900)});
$$('.st').forEach(c=>$('.btn',c).onclick=()=>{const k=c.dataset.k;if(k=='p')$$('.d:not(.on)',c).slice(0,1).forEach(d=>d.classList.add('on'));
  if(k=='l'){c.classList.remove('beat');void c.offsetWidth;c.classList.add('beat')}if(k=='b')$$('.bb',c).forEach(b=>b.classList.add('pop'));
  c.classList.add('done');const n=$$('.st.done').length;$('#c2').textContent='Probaste '+n+' de 3';if(n==3)setTimeout(()=>go(3),1100)});
let n3=0;$$('.fl .bb').forEach(b=>b.onclick=()=>{if(b.classList.contains('pop'))return;b.classList.add('pop');$('#c3').textContent=++n3+' / 3';if(n3==3)setTimeout(()=>go(4),900)});
// ===== figuras
function fig(cv){
  const e=cv.dataset.e,col=COL[e],S=DATA[e],ctx=cv.getContext('2d'),lab=!!cv.dataset.lab,box=cv.parentNode,tip=$('.tip',box),sec=cv.closest('.s');
  let W,H,dpr,cx,cy,R0,rw,mouse=null,sw=0,bob=0;const ph=rnd()*9,B=[],D=[],E=[],P=[];
  const size=()=>{dpr=Math.min(devicePixelRatio||1,2);const b=cv.getBoundingClientRect();W=b.width;H=b.height;cv.width=W*dpr;cv.height=H*dpr;cx=W/2;cy=H/2;const s=Math.min(W,H);R0=s*.09;rw=(s*.41-R0)/10};
  const cell=(k,m)=>{const a1=-Math.PI/2+m*TAU/10+.012;return{r:R0+(k+.5)*rw,a1,sp:TAU/10-.024}};
  S.forEach((d,k)=>{for(let m=0;m<10;m++){for(let i=0;i<(d.w?d.w[m]:0);i++)B.push({k,m,f:rnd(),u:rnd(),p:rnd()*TAU,v:.35+rnd()*.5,h:0});for(let i=0;i<(d.p?d.p[m]:0);i++)D.push({k,m,f:rnd(),u:rnd(),v:(.03+rnd()*.05)*(rnd()<.5?-1:1)});const n=d.m?d.m[m]:0;for(let i=0;i<n;i++)E.push({k,m,i,n})}});
  const vis=(k,m)=>(!F.sal.size||F.sal.has(k))&&(!F.high||(S[k].w&&S[k].w[m]>=5))&&(F.min<0||m<=F.min);
  const la=l=>!F.hl?1:(F.hl===l?1:.14);
  const pB=(b,t)=>{const c=cell(b.k,b.m),a=c.a1+(.1+.8*b.f+.05*Math.sin(t*b.v+b.p))*c.sp,r=c.r+(b.u-.5)*.8*rw+Math.cos(t*b.v*.8+b.p)*rw*.06;return[r*Math.cos(a),r*Math.sin(a)]};
  const pD=(d,t)=>{const c=cell(d.k,d.m),a=c.a1+(((d.f+d.v*t)%1+1)%1)*c.sp,r=c.r+(d.u-.5)*.84*rw;return[r*Math.cos(a),r*Math.sin(a)]};
  const pop=(b,ms)=>{b.h=ms+2800;const[x,y]=pB(b,ms/1000);for(let i=0;i<9;i++){const a=rnd()*TAU,s=22+rnd()*40;P.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,l:1})}};
  function frame(ms){if(!sec.classList.contains('on'))return requestAnimationFrame(frame);const t=ms/1000;sw=.04*Math.sin(t*.12+ph);bob=5*Math.sin(t*.5+ph);
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);ctx.translate(cx,cy+bob);ctx.rotate(sw);ctx.globalCompositeOperation='source-over';
    const out=R0+10*rw,rg=F.hl==='r';ctx.font='500 '+(lab?15:13)+'px "IBM Plex Mono",monospace';ctx.lineWidth=1;
    ctx.strokeStyle=`rgba(255,255,255,${rg?.7:.16})`;ctx.beginPath();for(let m=0;m<10;m++){const a=-Math.PI/2+m*TAU/10;ctx.moveTo(R0*.5*Math.cos(a),R0*.5*Math.sin(a));ctx.lineTo(out*Math.cos(a),out*Math.sin(a))}ctx.stroke();
    for(let k=0;k<10;k++){const r=R0+(k+.5)*rw,on=!F.sal.size||F.sal.has(k);ctx.strokeStyle=`rgba(255,255,255,${rg?.9:on?.4:.12})`;ctx.lineWidth=rg?1.8:1;ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.stroke()}
    ctx.fillStyle='rgba(255,255,255,.7)';ctx.textAlign='center';if(lab||rg){for(let m=0;m<10;m++){const a=-Math.PI/2+(m+.5)*TAU/10;ctx.fillText((m+1)+' min',(out+34)*Math.cos(a),(out+34)*Math.sin(a)+5)}ctx.textAlign='right';for(let k=0;k<10;k++)ctx.fillText('S'+(k+1),-4,-(R0+(k+.5)*rw)+5)}
    ctx.fillStyle=col;ctx.font='800 '+Math.max(18,R0*.55)+'px "Bricolage Grotesque",sans-serif';ctx.textAlign='center';ctx.fillText(e,0,R0*.2);
    ctx.globalCompositeOperation='lighter';
    if(F.L.e){ctx.strokeStyle=col;E.forEach(p=>{if(!vis(p.k,p.m))return;const c=cell(p.k,p.m),fw=Math.min(.34,.9/p.n),fs=(p.i+.5)/p.n-fw/2,rel=(p.m+(p.i+.5)/p.n)*TAU/10,dl=((t*.35+p.k*1.7+ph)%TAU-rel+TAU)%TAU,gl=dl<1.4?1-dl/1.4:0;
      ctx.beginPath();for(let s=0;s<=22;s++){const x=s/22,a=c.a1+(fs+x*fw)*c.sp,r=c.r+rw*.42*ecg(x);s?ctx.lineTo(r*Math.cos(a),r*Math.sin(a)):ctx.moveTo(r*Math.cos(a),r*Math.sin(a))}
      ctx.lineWidth=4;ctx.globalAlpha=(.1+.25*gl)*la('e');ctx.stroke();ctx.lineWidth=1.8;ctx.globalAlpha=(.45+.55*gl)*la('e');ctx.stroke()})}
    if(F.L.d){ctx.fillStyle='#fff';ctx.globalAlpha=.8*la('d');const z=Math.max(1.8,rw*.12);D.forEach(d=>{if(!vis(d.k,d.m))return;const[x,y]=pD(d,t);ctx.fillRect(x-z/2,y-z/2,z,z)})}
    if(F.L.b){ctx.lineWidth=1.4;const rb=Math.max(2.6,rw*.17);B.forEach(b=>{if(!vis(b.k,b.m)||ms<b.h)return;const s=Math.min(1,(ms-b.h)/900),[x,y]=pB(b,t);ctx.globalAlpha=.9*la('b');ctx.fillStyle=col+'44';ctx.strokeStyle=col;ctx.beginPath();ctx.arc(x,y,rb*s,0,TAU);ctx.fill();ctx.stroke()})}
    ctx.fillStyle=col;for(let i=P.length-1;i>=0;i--){const q=P[i];q.x+=q.vx*.016;q.y+=q.vy*.016;q.l-=.025;if(q.l<=0){P.splice(i,1);continue}ctx.globalAlpha=q.l;ctx.beginPath();ctx.arc(q.x,q.y,2,0,TAU);ctx.fill()}
    ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
    if(mouse&&F.L.b)B.forEach(b=>{if(!vis(b.k,b.m)||ms<b.h)return;const[x,y]=pB(b,t);if(Math.hypot(x-mouse.x,y-mouse.y)<14)pop(b,ms)});
    requestAnimationFrame(frame)}
  const loc=ev=>{const b=cv.getBoundingClientRect(),x=ev.clientX-b.left-cx,y=ev.clientY-b.top-cy-bob,c=Math.cos(-sw),s=Math.sin(-sw);return{x:x*c-y*s,y:x*s+y*c,px:ev.clientX-b.left,py:ev.clientY-b.top}};
  const hit=p=>{const r=Math.hypot(p.x,p.y);if(r<R0||r>=R0+10*rw)return null;return{k:Math.floor((r-R0)/rw),m:Math.floor((((Math.atan2(p.y,p.x)+Math.PI/2)%TAU)+TAU)%TAU/(TAU/10))}};
  const show=(h,p)=>{const d=S[h.k];let s=`<b style="color:${col}">${e}</b> · salida ${h.k+1} · minuto ${h.m+1}<br>peatones: ${d.p?d.p[h.m]:'sin registro'}${d.p?` <small>${d.dp}, ${d.hp}</small>`:''}<br>`;
    s+=d.w?`esperando: ${d.w[h.m]}<br>micros que pasan: ${d.m[h.m]}<br>suben: ${d.s[h.m]} <small>${d.dt}, ${d.ht}</small>`:'espera y micros: sin registro';s+=`<br><small>doble clic: aislar S${h.k+1}</small>`;
    tip.innerHTML=s;tip.hidden=false;tip.style.left=Math.min(p.px+16,W-300)+'px';tip.style.top=Math.max(p.py-10,4)+'px'};
  cv.addEventListener('pointermove',ev=>{const p=loc(ev);mouse={x:p.x,y:p.y};const h=hit(p);h?show(h,p):tip.hidden=true});
  cv.addEventListener('pointerleave',()=>{mouse=null;tip.hidden=true});
  cv.addEventListener('pointerdown',ev=>{const p=loc(ev);mouse={x:p.x,y:p.y};const h=hit(p);if(h){B.forEach(b=>{if(b.k==h.k&&b.m==h.m&&performance.now()>=b.h)pop(b,performance.now())});show(h,p)}});
  cv.addEventListener('dblclick',ev=>{const h=hit(loc(ev));if(!h)return;if(F.sal.size==1&&F.sal.has(h.k))F.sal.clear();else{F.sal.clear();F.sal.add(h.k)}sync()});
  addEventListener('resize',size);size();requestAnimationFrame(frame)}
$$('canvas[data-e]').forEach(fig);
// ===== filtros
const salBox=$('#sal');for(let k=0;k<10;k++){const b=document.createElement('button');b.className='chip';b.dataset.s=k;b.textContent='S'+(k+1);salBox.append(b)}
function sync(){$$('#bar [data-e]').forEach(b=>b.classList.toggle('on',!!F.on[b.dataset.e]));$$('#bar [data-l]').forEach(b=>b.classList.toggle('on',!!F.L[b.dataset.l]));
  $$('#sal .chip').forEach(b=>b.classList.toggle('on',F.sal.has(+b.dataset.s)));$('#hi').classList.toggle('on',!!F.high);
  $$('#row .fig').forEach(f=>f.classList.toggle('off',!F.on[f.querySelector('canvas').dataset.e]))}
$('#bar').onclick=e=>{const b=e.target.closest('.chip');if(!b)return;if(b.dataset.e)F.on[b.dataset.e]=F.on[b.dataset.e]?0:1;if(b.dataset.l)F.L[b.dataset.l]=F.L[b.dataset.l]?0:1;sync()};
salBox.onclick=e=>{const b=e.target.closest('.chip');if(!b)return;const k=+b.dataset.s;F.sal.has(k)?F.sal.delete(k):F.sal.add(k);sync()};
$('#hi').onclick=()=>{F.high=F.high?0:1;sync()};$('#more').onclick=()=>$('#dr').classList.toggle('open');
const clr=()=>{F.on={E1:1,E3:1,E4:1};F.L={b:1,e:1,d:1};F.sal.clear();F.high=0;sync()};$('#clr').onclick=$('#clr2').onclick=clr;
$$('#leg [data-l],#kl [data-l]').forEach(el=>{el.onmouseenter=()=>{F.hl=el.dataset.l;el.classList.add('hl')};el.onmouseleave=()=>{F.hl=null;el.classList.remove('hl')}});
$('#pais').onclick=e=>{const b=e.target.closest('.chip');if(!b)return;$$('#pais .chip').forEach(c=>c.classList.toggle('on',c==b));const ar=b.dataset.p=='ar';$('#row').hidden=ar;$('#ar').hidden=!ar;$('#bar').style.opacity=ar?.35:1};
// ===== reproducir los 10 minutos
let t0=0;const pl=$('#play');pl.onclick=()=>{if(F.play){F.play=0;F.min=-1;pl.textContent='Reproducir los 10 minutos';$('#clk').textContent='Reproduce para ver el barrido de minutos'}else{F.play=1;t0=performance.now();pl.textContent='Detener'}};
(function tick(ms){if(F.play){const m=Math.floor((ms-t0)/1500);if(m>9){F.play=0;F.min=-1;pl.textContent='Reproducir los 10 minutos';$('#clk').textContent='Listo: se vieron los 10 minutos'}else{F.min=m;$('#clk').textContent='Minuto '+(m+1)+' de 10'}}requestAnimationFrame(tick)})(0);
sync();go(0);