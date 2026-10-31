// Escenas de patrones (320 x 560). Requiere ilus/kit.js.
/* ---------- escenas (320 x 560): cada una cuenta una historia ---------- */
const mascot=(x,y,o,s=1,flip=false)=>g(x,y,sh(-4,2,34,10)+robot(o),s,flip);

// P-01: una tarea gigante amenaza; el agente toma la herramienta justa y la tarea sale en pedazos resueltos
function sceneTools(){
  const giant=big(92,304,sh(0,3,22,5)+critter({kind:'doc',mood:'angry',armF:[150,40],armB:[-150,-20],legF:[20,10],legB:[-18,4]}),3.3);
  const B=Iso(178,150);
  let holes='';for(let u=10;u<106;u+=12)for(let v=10;v<90;v+=12)holes+=`<circle cx="${u}" cy="${-v}" r="1.2" class="d"/>`;
  const board=B.box(0,0,0,110,6,96,'w','w','m')+B.faceL(0,6,0,holes+`<g transform="translate(24,-84) scale(.8)">${hammer(0,0)}</g><g style="--bg:var(--w)" transform="translate(58,-84) scale(.8)">${wrench(0,0,'w',true)}</g><g transform="translate(90,-80) scale(.7)" style="opacity:.0">${lens(0,0)}</g><path class="dash" d="M84,-86 a8,8 0 1 0 12,0 M90,-70 v26" style="stroke-width:1.6"/>`);
  const flyLens=`<g transform="translate(206,262) rotate(-30) scale(.85)">${lens(0,0)}</g>`+speed(214,246,125,22,3,7);
  const held=W=>`<g transform="translate(${f(W[0])},${f(W[1])}) rotate(-28) scale(.6)"><g transform="translate(0,-40)" style="--bg:var(--w)">${wrench(0,0,'k')}</g></g>`;
  const bot=mascot(240,428,{armF:[150,20],held},1.2);
  const walk=(x,y,i)=>g(x,y,sh(0,2,12,4)+critter({kind:'doc',mood:'feliz',armF:[i%2?60:-30,30],armB:[i%2?-30:50,20],legF:[i%2?24:-16,10],legB:[i%2?-20:18,20]}),.95,true);
  const trail=route('M206,446 Q170,470 128,486 T40,532',36,534,170);
  return giant+board+flyLens+trail+walk(176,478,0)+walk(124,500,1)+walk(74,522,2)+bot;
}

// P-02: el agente usa un imán: solo los fragmentos relevantes salen volando del archivo y se forman hacia el contexto
function sceneRag(){
  const A=Iso(52,176);const W=150,D=36,H=136;
  let spines='';[0,46,92].forEach((z0,si)=>{let u=7,k=0;while(u<W-12){const w=9+((k*7+si*3)%3)*3,h=32+((k*5+si)%3)*4;
    if(!((si===1&&k===6)||(si===2&&k===3)||(si===0&&k===9)))spines+=`<rect class="o ${(k+si)%4===1?'m':'w'}" x="${u}" y="${-z0-h-6}" width="${w}" height="${h}" rx="1.5" style="stroke-width:2"/>`;u+=w+3;k++}});
  let frame='';[0,46,92,H-2].forEach(z=>frame+=`<rect class="o m" x="0" y="${-z-6}" width="${W}" height="6" style="stroke-width:2"/>`);
  const shelf=A.box(0,0,0,W,D,H,'w','l','m')+A.faceL(0,D,0,`<rect class="d" x="0" y="${-H}" width="${W}" height="${H}"/>`+spines+frame);
  const magnet=W=>`<g transform="translate(${f(W[0])},${f(W[1])}) rotate(-145)">${tube('M-11,0 V14 A11,11 0 0 0 11,14 V0',9,'m')}<rect class="o x" x="-16" y="-8" width="10" height="9" rx="1.5" style="stroke-width:2"/><rect class="o x" x="6" y="-8" width="10" height="9" rx="1.5" style="stroke-width:2"/></g>`;
  const bot=mascot(258,336,{armF:[146,18],held:magnet},1.15);
  const page=(x,y,a)=>`<g transform="translate(${x},${y}) rotate(${a})"><rect class="o w" x="-9" y="-12" width="18" height="24" rx="2" style="stroke-width:2.2"/><path class="t" d="M-5,-6 h10 M-5,-1 h10 M-5,4 h6" style="stroke-width:1.2"/></g>`;
  const flying=page(178,214,-18)+speed(170,206,40,16,3,6)+page(208,236,-8)+speed(200,228,30,16,3,6)+page(190,268,12)+speed(182,262,20,14,3,6);
  const crate=Iso(64,498);
  const box=crate.shadow(0,0,70,46,4)+crate.box(0,0,0,70,46,30,'w','l','m')+crate.recT(0,0,30,4,4,62,38,6,'d','m');
  const chunk=(x,y,m,o={})=>g(x,y,sh(0,2,12,4)+critter({kind:'doc',mood:m,...o}),.9,true);
  const trail=route('M232,376 Q200,410 160,420 T120,450',116,454,160);
  const jumper=chunk(100,450,'feliz',{armF:[160,10],armB:[-160,0],legF:[40,40],legB:[-40,40]})+puff(112,474,.8);
  return shelf+flying+trail+chunk(206,402,'ok',{legF:[22,8],legB:[-20,26]})+chunk(160,420,'ok',{legF:[-14,16],legB:[16,4]})+chunk(120,438,'feliz',{legF:[22,8],legB:[-20,26]})+box+jumper+bot;
}

// P-03: la obra: el supervisor dirige desde la torre y cada cuadrilla construye su parte
function sceneSupervisor(){
  const I=Iso(160,244);const s0=22,s1=9,H=96;
  const at=(sx,sy,t)=>{const k=s0+(s1-s0)*t;return I.P(sx*k,sy*k,H*t)};
  const leg=(sx,sy)=>{const a=at(sx,sy,0),b=at(sx,sy,1);return tube(`M${f(a[0])},${f(a[1])} L${f(b[0])},${f(b[1])}`,6,'d')};
  const brace=(ax,ay,bx,by)=>[0,.34,.67].map(t=>{const t2=t+.33;const a=at(ax,ay,t),b=at(bx,by,t2),c=at(bx,by,t),d=at(ax,ay,t2);return `<path class="t" d="M${f(a[0])},${f(a[1])} L${f(b[0])},${f(b[1])} M${f(c[0])},${f(c[1])} L${f(d[0])},${f(d[1])} M${f(a[0])},${f(a[1])} L${f(c[0])},${f(c[1])}" style="stroke-width:1.6"/>`}).join('');
  const tower=I.shadow(-22,-22,44,44,4)+leg(-1,-1)+brace(-1,-1,1,-1)+brace(-1,-1,-1,1)+leg(1,-1)+leg(-1,1)+brace(-1,1,1,1)+brace(1,-1,1,1)+leg(1,1)+I.box(-14,-14,H,28,28,6,'w','l','m');
  const [tx,ty]=I.P(0,0,H+6);
  const mega=W=>`<g transform="translate(${f(W[0])},${f(W[1])}) rotate(8)"><path class="o x" d="M0,-5 L22,-15 L22,15 L0,5Z"/><rect class="o w" x="-7" y="-5" width="9" height="10" rx="2"/></g>`+waves(W[0]+30,W[1]-2,1,2);
  const boss=mascot(tx,ty,{armF:[96,18],held:mega,dark:true},.95);
  const zone=(cx,cy)=>`<ellipse class="dash" cx="${cx}" cy="${cy}" rx="60" ry="38"/>`;
  const bricks=(x,y,n,seed)=>{const Z=Iso(x,y);let s='';const R=rng(seed);for(let r=0;r<n;r++)for(let c=0;c<3-r;c++)s+=Z.box(c*12+r*6,0,r*7,11,9,7,R()>.7?'m':'w','l','m');return s};
  const crew=(cx,cy,flip,seed)=>zone(cx,cy)+gravel(cx+(flip?-24:24),cy+16,16,6,9,seed)+bricks(cx+(flip?-40:8),cy-4,3,seed)+g(cx+(flip?22:-16),cy+18,sh(-4,2,26,8)+robot({armF:[70,40]}),.62,flip)+g(cx+(flip?-8:8),cy+22,sh(0,2,10,3)+critter({kind:'box',mood:'feliz',armF:[160,10],armB:[-160,0]}),.7,flip);
  const links=`<path class="dash" d="M132,266 L100,290 M188,266 L220,290 M160,274 L160,366"/>`;
  const R=Iso(132,488);const result=R.shadow(0,0,56,40,4)+R.box(0,0,0,56,40,30,'x','l','m')+checkMark(R,18,40,6,.9);
  const arrows=route('M70,374 Q80,450 124,474',124,474,30)+route('M250,374 Q240,450 198,474',198,474,150);
  return tower+boss+links+crew(72,334,false,3)+crew(248,334,true,5)+crew(160,412,false,9)+arrows+result;
}

// P-04: la aduana: las acciones esperan en fila, una persona sella; lo aprobado sale, lo rechazado cae al bote
function sceneApproval(){
  const Bt=Iso(40,214);const L=210,Wd=36;
  const belt=conveyorAt(Bt,L,Wd,26);
  const rider=(u,m,o={})=>{const[x,y]=Bt.P(u,Wd/2,38);return g(x,y,critter({kind:'box',mood:m,...o}),.95)};
  const loader=mascot(...Bt.P(6,-22,0),{armF:[84,12],armB:[72,22]},.85);
  const K=Iso(186,330);
  const booth=K.shadow(-26,-58,40,40,4)+K.box(-26,-58,0,40,40,62,'w','l','m')+K.recL(-26,-18,0,8,30,24,22,3,'d','m')+K.box(-30,-62,62,48,48,7,'m','l','m');
  const stamp=W=>`<g transform="translate(${f(W[0])},${f(W[1]+17)})"><rect class="o x" x="-8" y="0" width="16" height="9" rx="2"/><rect class="o w" x="-3" y="-14" width="6" height="14" rx="2"/><circle class="o w" cx="0" cy="-17" r="5"/></g>`;
  const human=g(204,396,sh(0,0,22,7)+person({armF:[150,28],held:stamp}),1);
  const G=Iso(262,380);const[gx,gy]=G.P(8,8,40);
  let stripes='';for(let i=0;i<5;i++)stripes+=`<rect class="${i%2?'w':'x'}" x="${i*16}" y="-4" width="16" height="8"/>`;
  const gate=G.box(0,0,0,16,16,44,'w','l','m')+`<g transform="translate(${f(gx)},${f(gy)}) rotate(-70)">${stripes}<rect class="o n" x="0" y="-4" width="80" height="8" rx="2" style="stroke-width:2.4"/></g>`;
  const out=g(276,470,sh(0,2,12,4)+critter({kind:'box',mood:'feliz',armF:[160,10],armB:[-150,10],legF:[30,40],legB:[-30,30],held:W=>checkMark(Iso(W[0]-4,W[1]+6),0,0,0,.7)}),.95)+speed(262,450,50,16,3,6);
  const trail=route('M286,494 Q300,520 268,540',262,544,150);
  const chute=`<path class="o l" d="M90,262 L112,272 L84,446 L62,438 Z"/><path class="o2 n" d="M96,265 L68,440 M106,269 L78,443"/>`;
  const fall=g(92,360,critter({kind:'box',mood:'angry',armF:[160,30],armB:[-160,-10],legF:[40,30],legB:[-40,30]}),.9)+speed(100,340,100,14,3,6);
  const Bn=Iso(48,468);const bin=Bn.shadow(0,0,62,44,4)+Bn.box(0,0,0,62,44,32,'m','l','d')+Bn.recT(0,0,32,4,4,54,36,6,'x','d')+crossMark(Bn,20,44,8,.8)+puff(86,440,.9);
  return belt+loader+chute+rider(30,'worry',{legF:[4,2],legB:[-4,2]})+rider(78,'worry',{legF:[4,2],legB:[-4,2]})+rider(126,'ok',{legF:[4,2],legB:[-4,2]})+booth+human+fall+bin+gate+out+trail;
}

