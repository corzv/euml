// Kit de ilustración isométrica de la landing (apps/web/public/landing/landing.js), el mismo trazo y los mismos tonos.
// Copiado tal cual para que el hub hable el mismo idioma visual; si cambia allá, conviene actualizarlo aquí.
// @ts-nocheck
/* eslint-disable */
export const KIT = (() => {
// Kit de ilustración eUML: isométrico, contorno grueso limpio y rellenos planos.
// Regla: el detalle tiene volumen. Lo hundido se dibuja como hueco con paredes, lo que sobresale como caja
// y las figuras planas se extruyen; nada se pega encima de una cara como calcomanía.
const C=0.8660254,S=0.5;
const f=v=>(+v).toFixed(1);
const pts=a=>a.map(p=>f(p[0])+','+f(p[1])).join(' ');
// Todo grosor de trazo se multiplica por --sk: en oscuro baja, porque la línea clara sobre fondo oscuro se ve más gruesa
const sk=svg=>svg.replace(/stroke-width:\s*([\d.]+)/g,'stroke-width:calc($1px*var(--sk,1)*var(--sl,1))');
let _uid=0;const uid=()=>'k'+(++_uid);
// Grosor según la medida intermedia de la pieza: 3 en objetos, hasta 1.4 en teclas, pines y cajones
const swFor=(...m)=>{const v=m.slice().sort((a,b)=>a-b)[1];return v>=18?0:Math.max(1.4,Math.min(3,v/6)).toFixed(2)};
// Silueta unida: trazo doble debajo y relleno encima, así solo queda el contorno exterior
const union=(shapes,fill='w',sw=3,dash=false)=>`<g style="fill:none;stroke:var(--ink);stroke-width:${sw*2};stroke-linejoin:round${dash?';stroke-dasharray:6 6':''}">${shapes}</g><g class="${fill}" style="stroke:none">${shapes}</g>`;

// Proyección isométrica con origen en pantalla
function Iso(ox,oy){
  const P=(x,y,z=0)=>[ox+(x-y)*C, oy+(x+y)*S-z];
  const poly=(a,c,sw)=>`<polygon class="o ${c}" points="${pts(a)}"${sw?` style="stroke-width:${sw}"`:''}/>`;
  const box=(x,y,z,w,d,h,t='w',l='l',r='m')=>{const sw=swFor(w,d,h);return poly([P(x,y,z+h),P(x+w,y,z+h),P(x+w,y+d,z+h),P(x,y+d,z+h)],t,sw)+
    poly([P(x,y+d,z),P(x+w,y+d,z),P(x+w,y+d,z+h),P(x,y+d,z+h)],l,sw)+
    poly([P(x+w,y,z),P(x+w,y+d,z),P(x+w,y+d,z+h),P(x+w,y,z+h)],r,sw)};
  // caras: coordenadas locales u (a lo ancho) y -v (hacia arriba); el trazo no se deforma
  const FX=(x,y,z,m,inner)=>{const[X,Y]=P(x,y,z);return `<g class="fx" transform="matrix(${m},${f(X)},${f(Y)})">${inner}</g>`};
  const faceL=(x,y,z,inner)=>FX(x,y,z,`${C},${S},0,1`,inner);   // plano y constante, u a lo largo de x
  const faceR=(x,y,z,inner)=>FX(x,y,z,`${C},${-S},0,1`,inner);  // plano x constante, u hacia y menor
  const faceT=(x,y,z,inner)=>FX(x,y,z,`${C},${S},${-C},${S}`,inner); // plano z constante
  // Extrusión de una figura plana (en coordenadas de la cara) con grosor dep
  const ext=(face,step)=>(x,y,z,shape,dep,front='w',side='m')=>{let c='';for(let t=dep;t>=1;t-=1){const[a,b,cc]=step(x,y,z,t);c+=face(a,b,cc,shape)}return union(c,side)+face(x,y,z,union(shape,front))};
  const extL=ext(faceL,(x,y,z,t)=>[x,y-t,z]);
  const extR=ext(faceR,(x,y,z,t)=>[x-t,y,z]);
  const extT=ext(faceT,(x,y,z,t)=>[x,y,z-t]);
  // Huecos rectangulares: paredes visibles y fondo desplazado según la vista
  const recL=(x,y,z,u,v,w,h,dep,floor='k',wall='d',inner='')=>faceL(x,y,z,`<rect class="o2 ${wall}" x="${u}" y="${-v-h}" width="${w}" height="${h}"/><rect class="${floor}" x="${u+dep}" y="${-v-h}" width="${w-dep}" height="${h-dep}"/>${inner}<path class="t" d="M${u+dep},${-v-h} V${-v-dep} H${u+w}"/><rect class="o2 n" x="${u}" y="${-v-h}" width="${w}" height="${h}"/>`);
  const recR=(x,y,z,u,v,w,h,dep,floor='k',wall='d',inner='')=>faceR(x,y,z,`<rect class="o2 ${wall}" x="${u}" y="${-v-h}" width="${w}" height="${h}"/><rect class="${floor}" x="${u}" y="${-v-h}" width="${w-dep}" height="${h-dep}"/>${inner}<path class="t" d="M${u+w-dep},${-v-h} V${-v-dep} H${u}"/><rect class="o2 n" x="${u}" y="${-v-h}" width="${w}" height="${h}"/>`);
  const recT=(x,y,z,u,v,w,h,dep,floor='d',wall='m',inner='')=>faceT(x,y,z,`<rect class="o2 ${wall}" x="${u}" y="${v}" width="${w}" height="${h}"/><rect class="${floor}" x="${u+dep}" y="${v+dep}" width="${w-dep}" height="${h-dep}"/>${inner}<path class="t" d="M${u+dep},${v+h} V${v+dep} H${u+w}"/><rect class="o2 n" x="${u}" y="${v}" width="${w}" height="${h}"/>`);
  // Hueco circular: fondo recortado por la boca del hueco
  const recCirc=(face,off)=>(x,y,z,cu,cv,r,dep,floor='k',wall='d',inner='')=>{const id=uid();const[du,dv]=off(dep);
    return face(x,y,z,`<clipPath id="${id}"><circle cx="${cu}" cy="${cv}" r="${r}"/></clipPath><circle class="${wall}" cx="${cu}" cy="${cv}" r="${r}"/><g clip-path="url(#${id})"><circle class="${floor}" cx="${cu+du}" cy="${cv+dv}" r="${r}"/>${inner}</g><circle class="o2 n" cx="${cu}" cy="${cv}" r="${r}"/>`)};
  const recCircL=recCirc(faceL,d=>[d,-d]);
  const recCircT=recCirc(faceT,d=>[d,d]);
  const recCircR=recCirc(faceR,d=>[-d,-d]);
  const cyl=(x,y,z,r,h,body='m',top='w')=>{const[cx,cy]=P(x,y,z),rx=r*1.2247,ry=r*.7071;
    return `<path class="o ${body}" d="M${f(cx-rx)},${f(cy-h)}V${f(cy)}A${f(rx)},${f(ry)} 0 0 0 ${f(cx+rx)},${f(cy)}V${f(cy-h)}Z"/><ellipse class="o ${top}" cx="${f(cx)}" cy="${f(cy-h)}" rx="${f(rx)}" ry="${f(ry)}"/>`};
  const shadow=(x,y,w,d,pad=8)=>{const[cx,cy]=P(x+w/2,y+d/2,0);return `<ellipse class="sh" cx="${f(cx)}" cy="${f(cy)}" rx="${f((w+d)*C/2+pad)}" ry="${f((w+d)*S/2+pad*.55)}"/>`};
  return {P,poly,box,faceL,faceR,faceT,extL,extR,extT,recL,recR,recT,recCircL,recCircT,recCircR,cyl,shadow};
}
// Tubo con contorno: trazo de tinta ancho y relleno encima (inner: w, l, m, d, k)
// El ancho del tubo no cambia con el tema; solo su contorno se adelgaza con --sk y --sl
const tube=(d,w=7,inner='w')=>`<path class="tbo" d="${d}" style="stroke-width:calc(${w}px)"/><path class="tbi" d="${d}" style="stroke-width:calc(${w}px - 5px*var(--sk,1)*var(--sl,1));stroke:var(--${inner})"/>`;
const sh=(cx,cy,rx,ry)=>`<ellipse class="sh" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/>`;
const g=(x,y,inner,s=1,flip=false)=>`<g transform="translate(${x},${y}) scale(${flip?-s:s},${s})">${inner}</g>`;
const sphere=(cx,cy,r,fill='w')=>`<circle class="o ${fill}" cx="${f(cx)}" cy="${f(cy)}" r="${r}"/>`+(fill==='w'||fill==='l'?'':`<path d="M${f(cx-r*.5)},${f(cy-r*.1)} A${f(r*.55)},${f(r*.55)} 0 0 1 ${f(cx-r*.05)},${f(cy-r*.55)}" style="fill:none;stroke:var(--w);stroke-width:${f(Math.max(1.4,r*.22))};stroke-linecap:round"/>`);

/* ---------- articulaciones ---------- */
// Ángulos en grados: 0 cuelga hacia abajo, 90 apunta al frente, 180 hacia arriba.
// Brazo: el codo solo dobla hacia el frente. Pierna: la rodilla solo dobla hacia atrás.
const rad=a=>a*Math.PI/180;
const seg=(p,a,L)=>[p[0]+L*Math.sin(rad(a)),p[1]+L*Math.cos(rad(a))];
function chain(S0,a1,a2,L1,L2,knee){const E=seg(S0,a1,L1);const a=knee?a1-a2:a1+a2;return [E,seg(E,a,L2),a]}
const pth=(...p)=>'M'+p.map(q=>f(q[0])+','+f(q[1])).join(' L');

/* ---------- personajes ---------- */
// Línea simple: cabeza redonda con cara, torso sencillo y extremidades de un solo trazo.
// Las articulaciones siguen ahí para que doblen bien, pero no se dibujan.
const line=(d,w=3.4)=>`<path d="${d}" style="fill:none;stroke:var(--ink);stroke-width:${w};stroke-linecap:round;stroke-linejoin:round"/>`;
// Persona: origen en los pies, mira a la derecha (para la izquierda usar g(...,flip)).
// Poses: armF/armB = [hombro, codo], legF/legB = [cadera, rodilla]. held: svg o función (manoFrente, manoAtrás) => svg.
function person(o={}){
  const {armF=[12,14],armB=[-10,10],legF=[6,4],legB=[-6,4],held='',lean=0,mood='ok'}=o;
  const SH=[1,-49],HP=[0,-29];
  const arm=p=>{const[E,W]=chain(SH,p[0],p[1],12.5,11.5);return {W,svg:line(pth(SH,E,W))}};
  const leg=p=>{const[K,A,a]=chain(HP,p[0],p[1],14.5,14.5,true);const T=seg(A,a+90,5);return line(pth(HP,K,A,T))};
  const aB=arm(armB),aF=arm(armF);
  const h=typeof held==='function'?held(aF.W,aB.W):held;
  const mouth=mood==='ok'?'<path class="t" d="M5,-58.5 q2.6,2.2 5.2,0" style="stroke-width:1.8"/>':'<path class="t" d="M5.5,-57 h4.5" style="stroke-width:1.8"/>';
  return `<g transform="rotate(${lean} 0 -8)">`+aB.svg+leg(legB)+leg(legF)+
    `<path class="o w" d="M-5,-50 Q0,-53 6,-50 L5,-29 Q0,-27 -4.5,-29 Z"/>`+
    `<circle class="o w" cx="2" cy="-63" r="10.5"/>`+
    `<circle class="kk" cx="5.5" cy="-64.5" r="1.6"/><circle class="kk" cx="10" cy="-64.5" r="1.6"/>`+mouth+
    h+aF.svg+`</g>`;
}
// Prisma de esquinas redondeadas (base de la lámina): laterales extruidos, cara plana derecha más oscura
// y aristas verticales finas donde empiezan las curvas. Huella w x d centrada en (cx,cy) del plano.
function rprism(I,cx,cy,z,w,d,h,r,top='w',left='l',right='m'){
  const x=cx-w/2,y=cy-d/2;const rr=`<rect x="0" y="0" width="${w}" height="${d}" rx="${r}"/>`;
  let c='';for(let t=0;t<h;t+=1)c+=I.faceT(x,y,z+t,rr);
  const [a,b]=[I.P(x+w,y+r,z),I.P(x+w,y+d-r,z)];
  const rightFace=I.faceR(x+w,y+d-r,z,`<rect class="${right}" x="0" y="${-h}" width="${d-2*r}" height="${h}"/>`);
  const edges=I.faceL(x,y+d,z,`<path class="o2 n" d="M${r},0 V${-h} M${w-r},0 V${-h}"/>`)+I.faceR(x+w,y+d,z,`<path class="o2 n" d="M${r},0 V${-h}"/>`);
  return union(c,left)+rightFace+edges+I.faceT(x,y,z+h,union(rr,top));
}
// Robot de la lámina técnica (descartado como personaje, se conserva como referencia): pedestal, eje, torso con bocina, cuello, cabeza con visor en relieve,
// oreja de anillos y antena. Origen en el centro del pedestal, sobre el suelo.
function robotLamina(o={}){
  const {armF=[30,60],armB=[-10,10],held='',dark=false}=o;
  const I=Iso(0,0);
  const ped=I.cyl(0,0,0,20,8,'m','l')+I.cyl(0,0,8,5,5,'d','m');
  const torso=rprism(I,0,0,13,28,24,30,7,'w','l','m');
  let slots='';for(let i=0;i<4;i++)slots+=`<path class="t" d="M${7+i*4},-23 V-11" style="stroke-width:1.4"/>`;
  const grill=I.extL(-14,12,13,'<rect x="5" y="-26" width="17" height="18" rx="3"/>',2,dark?'x':'l','d')+I.faceL(-14,14,13,slots)+I.faceL(-14,12,13,'<circle class="kk" cx="22" cy="-4.5" r="1.3"/>');
  const neck=I.cyl(0,0,43,6,5,'m','m');
  const head=rprism(I,0,0,48,30,26,26,8,'w','l','m');
  const visor=I.extL(-15,13,48,'<rect x="5" y="-21" width="21" height="13" rx="5"/>',2.5,'w','m')+I.faceL(-15,15.5,48,'<circle class="kk" cx="11.5" cy="-14.5" r="2.4"/><circle class="kk" cx="19.5" cy="-14.5" r="2.4"/><path class="t" d="M13,-4.5 q2.5,2 5,0" style="stroke-width:1.6"/>');
  const ear=I.extR(15,0,48,'<circle cx="0" cy="-13" r="5"/>',2,'l','m')+I.faceR(17,0,48,'<circle class="o2 n" cx="0" cy="-13" r="2.2"/>');
  const [ax,ay]=I.P(0,0,74);
  const ant=`<path class="t" d="M${f(ax)},${f(ay)} V${f(ay-12)}" style="stroke-width:2.2"/>`+sphere(ax,ay-15,3.6,dark?'x':'w');
  const SF=I.P(14,4,34),SB=I.P(-6,-12,34);
  const arm=(S0,p)=>{const[E,W]=chain(S0,p[0],p[1],11,10);return {W,svg:tube(pth(S0,E,W),7.5,'l')+`<circle class="o2 w" cx="${f(E[0])}" cy="${f(E[1])}" r="2.4"/><circle class="o2 w" cx="${f(W[0])}" cy="${f(W[1])}" r="3.4"/>`}};
  const aB=arm(SB,armB),aF=arm(SF,armF);
  const h=typeof held==='function'?held(aF.W,aB.W):held;
  return `<g style="--sl:.72">`+aB.svg+ped+torso+grill+neck+head+visor+ear+ant+`<circle class="o2 m" cx="${f(SF[0])}" cy="${f(SF[1])}" r="3.6"/>`+h+aF.svg+`</g>`;
}

// Robot agente: el primero. Caja sencilla, brazos y piernas de tubo sin articulaciones visibles.
// Los brazos siguen el mismo esqueleto (armF/armB = [hombro, codo]) para poder posarlos.
function robot(o={}){
  const {armF=[14,16],armB=[-12,12],held='',dark=false}=o;
  const I=Iso(-3,-48);
  const SB=[-16,-60],SF=[10,-54];
  const arm=(S0,p)=>{const[E,W]=chain(S0,p[0],p[1],13,12);return {W,svg:tube(pth(S0,E,W),6.5)}};
  const aB=arm(SB,armB),aF=arm(SF,armF);
  const h=typeof held==='function'?held(aF.W,aB.W):held;
  const body=I.box(0,0,0,24,18,28,'w','l','m');
  const chest=I.box(6,18,8,12,2,9,dark?'x':'w',dark?'x':'w','m');
  const head=I.box(-4,-3,36,30,24,25,'w','l','m');
  const visor=I.recL(-4,21,36,4,6,22,13,2.5,'x','d','<circle class="kk" cx="12" cy="-12.5" r="2.4"/><circle class="kk" cx="19.5" cy="-12.5" r="2.4"/>');
  const [ax,ay]=I.P(11,9,61);
  const ant=`<path class="t" d="M${f(ax)},${f(ay)} V${f(ay-11)}" style="stroke-width:3"/><circle class="o ${dark?'x':'w'}" cx="${f(ax)}" cy="${f(ay-14)}" r="4"/>`;
  return aB.svg+tube('M-11,-38 L-11,-2 L-16,0',7)+tube('M-1,-32 L0,0 L-5,2',7)+body+chest+head+visor+ant+h+aF.svg;
}

/* ---------- herramientas ---------- */
const hammer=(x,y,k='m')=>`<g transform="translate(${x},${y})">${union(`<rect x="-4" y="0" width="8" height="66" rx="3"/>`,'l')}${union(`<rect x="-19" y="-12" width="38" height="15" rx="3"/>`,k)}</g>`;
const wrenchShape=`<circle cx="0" cy="0" r="12"/><rect x="-5" y="4" width="10" height="56" rx="3"/><circle cx="0" cy="64" r="9"/>`;
const wrenchCut=`<rect x="-4" y="-14" width="8" height="12" class="cut"/>`;
const wrench=(x,y,k='k',dash=false)=>`<g transform="translate(${x},${y})">${union(wrenchShape,k,dash?1.6:3,dash)}${dash?'':`<rect x="-4" y="-14" width="8" height="11" rx="1" style="fill:var(--bg,var(--w))"/>`}</g>`;
const lens=(x,y,k='m')=>`<g transform="translate(${x},${y})">${union(`<rect x="-4" y="10" width="8" height="40" rx="3"/>`,k)}<circle class="o w" cx="0" cy="0" r="14"/><path class="t" d="M-6,-5 Q-4,-8 0,-9"/></g>`;


/* ---------- piezas generales ---------- */
// Iso centrado: la huella w x d queda centrada en (cx,cy) del suelo
const isoC=(w,d,cx=100,cy=150)=>Iso(cx-(w-d)/2*C, cy-(w+d)/2*S);
// Engrane plano
function gear(cx,cy,r,teeth=10,depth=5,fill='m',hole=true){
  let d='';const n=teeth*4;
  for(let i=0;i<n;i++){const a=(i/n)*Math.PI*2;const rr=(i%4<2)?r:r-depth;d+=(i?'L':'M')+f(cx+rr*Math.cos(a))+','+f(cy+rr*Math.sin(a));}
  return `<path class="o ${fill}" d="${d}Z"/>`+(hole?`<circle class="o w" cx="${cx}" cy="${cy}" r="${f(r*.32)}"/>`:'');
}
const cloud=(x,y,s=1,fill='w')=>`<g transform="translate(${x},${y}) scale(${s})">${union('<circle cx="-20" cy="0" r="15"/><circle cx="1" cy="-10" r="21"/><circle cx="23" cy="-1" r="15"/><rect x="-35" y="-2" width="73" height="16" rx="8"/>',fill)}</g>`;
const bubble=(x,y,w,h,fill='w',tail='left')=>{const tx=tail==='left'?12:w-12,dir=tail==='left'?-1:1;
  return `<g transform="translate(${x},${y})">${union(`<rect x="0" y="0" width="${w}" height="${h}" rx="10"/><path d="M${tx-6},${h-4} L${tx+dir*10},${h+12} L${tx+6},${h-4}Z"/>`,fill)}</g>`};
function tree(x,y,s=1){return `<g transform="translate(${x},${y}) scale(${s})">`+sh(0,0,26,7)+tube('M0,0 V-30 M0,-18 L9,-27',9,'d')+
  union('<circle cx="-12" cy="-44" r="15"/><circle cx="10" cy="-48" r="17"/><circle cx="0" cy="-64" r="16"/><circle cx="16" cy="-32" r="10"/><circle cx="-16" cy="-30" r="9"/>','m')+
  `<path class="t" d="M-8,-58 q6,-6 12,-2 M6,-40 q6,4 10,0 M-14,-38 q4,4 8,2"/></g>`}
function pine(x,y,s=1){return `<g transform="translate(${x},${y}) scale(${s})">`+sh(0,0,20,6)+tube('M0,0 V-16',9,'d')+
  union('<path d="M0,-86 L16,-60 L8,-60 L22,-38 L12,-38 L26,-16 L-26,-16 L-12,-38 L-22,-38 L-8,-60 L-16,-60Z" stroke-linejoin="round"/>','m')+`</g>`}
const bush=(x,y,s=1)=>`<g transform="translate(${x},${y}) scale(${s})">${sh(0,0,30,7)}${union('<circle cx="-16" cy="-10" r="12"/><circle cx="2" cy="-16" r="15"/><circle cx="18" cy="-9" r="11"/><rect x="-26" y="-12" width="54" height="12" rx="4"/>','m')}<path class="t" d="M-4,-20 q5,-4 10,0"/></g>`;
// Banda transportadora: L de largo sobre el eje x
function conveyorAt(I,L,Wd=34,hgt=26){
  let rollers='';for(let u=9;u<L;u+=16)rollers+=`<circle class="o w" cx="${u}" cy="-6" r="3.5"/>`;
  let belt='';for(let u=12;u<L;u+=20)belt+=`<path class="t" d="M${u},2 V${Wd-2}" style="stroke:var(--d)"/>`;
  return [14,L-14].map(u=>{const[sx,sy]=I.P(u,Wd-4,0);return sh(f(sx),f(sy),14,4)+tube('M'+f(sx)+','+f(sy)+' V'+f(sy-hgt),7)}).join('')+
    I.box(0,0,hgt,L,Wd,12,'l','w','m')+I.faceL(0,Wd,hgt,rollers)+I.faceT(0,0,hgt+12,belt);
}

/* ---------- identidad: símbolos personificados ---------- */
// Los conceptos de eUML cobran vida: documento, acción (caja) y mensaje (sobre) con cara, brazos y piernas de línea.
// Origen en los pies, mira a la derecha. mood: ok, feliz, preocupado, enojado.
function critter(o={}){
  const {kind='doc',mood='ok',armF=[40,20],armB=[-30,10],legF=[10,6],legB=[-10,6],held='',fill='w'}=o;
  const D={doc:[24,4,34],box:[22,20,20],msg:[28,4,20]}[kind];
  const [w,d,h]=D;const I=Iso(-(w-d)/2*C,-11-(w+d)/2*S);
  const HB=[-4,-12],HF=[4,-12];
  const leg=(H,p)=>{const[K,A,a]=chain(H,p[0],p[1],6.5,6.5,true);return line(pth(H,K,A,seg(A,a+90,3.5)),2.8)};
  const SB=I.P(1,d,h*.55),SF=I.P(w,d*.5,h*.55);
  const arm=(S0,p)=>{const[E,W]=chain(S0,p[0],p[1],8,7);return {W,svg:line(pth(S0,E,W),2.8)}};
  const aB=arm(SB,armB),aF=arm(SF,armF);
  const hh=typeof held==='function'?held(aF.W,aB.W):held;
  const ex=w*.36,ex2=w*.66,ey=-h*.74,my=-h*.56;
  const brows={worry:`<path class="t" d="M${ex-3},${ey-5} l5,-2 M${ex2+3},${ey-5} l-5,-2" style="stroke-width:1.6"/>`,angry:`<path class="t" d="M${ex-3},${ey-6} l5,2.5 M${ex2+3},${ey-6} l-5,2.5" style="stroke-width:1.8"/>`}[mood]||'';
  const mouth={ok:`<path class="t" d="M${ex+1},${my} q${(ex2-ex)/2-1},3 ${ex2-ex-2},0" style="stroke-width:1.6"/>`,
    feliz:`<path class="o2 kk" d="M${ex},${my-1} h${ex2-ex} q0,5 ${-(ex2-ex)/2},5 q${-(ex2-ex)/2},0 ${-(ex2-ex)/2},-5Z" style="stroke-width:1.2"/>`,
    worry:`<path class="t" d="M${ex},${my+1} q2,-2.5 4,0 t4,0 t4,0" style="stroke-width:1.6"/>`,
    angry:`<path class="t" d="M${ex+1},${my+1} h${ex2-ex-2}" style="stroke-width:1.8"/>`}[mood];
  const face=I.faceL(0,d,0,`<circle class="kk" cx="${ex}" cy="${ey}" r="1.9"/><circle class="kk" cx="${ex2}" cy="${ey}" r="1.9"/>${brows}${mouth}`);
  const print=kind==='doc'?I.faceL(0,d,0,`<path class="t" d="M5,${-h*.36} h${w-10} M5,${-h*.24} h${w-14} M5,${-h*.12} h${w-12}" style="stroke-width:1.3"/>`)
    :kind==='msg'?I.faceL(0,d,0,`<path class="t" d="M1,${-h+1} L${w/2},${-h*.55} L${w-1},${-h+1}" style="stroke-width:1.4"/>`):'';
  const sweat=mood==='worry'?`<path class="o2 w" d="M${f(SF[0]+4)},${f(SF[1]-h*.9)} q3,4 0,6 q-3,-2 0,-6Z" style="stroke-width:1.2"/>`:'';
  return aB.svg+leg(HB,legB)+leg(HF,legF)+I.box(0,0,0,w,d,h,fill,fill==='w'?'w':fill,'m')+print+face+sweat+hh+aF.svg;
}

/* ---------- movimiento y textura ---------- */
// Generador con semilla: la misma escena siempre dibuja igual
const rng=seed=>()=>((seed=Math.imul(seed^seed>>>15,seed|1)^(seed+Math.imul(seed^seed>>>7,seed|61)))>>>0)/4294967296;
// Líneas de velocidad detrás de algo que se mueve en el ángulo dado (grados, 0 a la derecha)
function speed(x,y,ang,len=18,n=3,gap=6){const a=rad(ang),dx=Math.cos(a),dy=Math.sin(a),px=-dy,py=dx;let s='';
  for(let i=0;i<n;i++){const o=(i-(n-1)/2)*gap,l=len*(i===(n-1)/2?1:.7),sx=x+px*o-dx*6,sy=y+py*o-dy*6;s+=`M${f(sx)},${f(sy)} l${f(-dx*l)},${f(-dy*l)} `}
  return `<path class="t" d="${s}" style="stroke-width:2"/>`}
// Bocanada: nubecitas que salen de un golpe o una caída
const puff=(x,y,s=1,fill='l')=>`<g transform="translate(${x},${y}) scale(${s})">${union('<circle cx="-9" cy="0" r="6"/><circle cx="0" cy="-5" r="8"/><circle cx="10" cy="-1" r="6"/><circle cx="3" cy="4" r="5"/>',fill,2.2)}</g>`;
// Ondas de señal hacia un lado
const waves=(x,y,dir=1,n=2)=>{let d='';for(let i=1;i<=n;i++){const r=6+i*6;d+=`M${x+dir*r*.5},${y-r} q${dir*r*.6},${r} 0,${r*2} `}return `<path class="t" d="${d}" style="stroke-width:2"/>`};
// Ruta punteada con punta de flecha al final
function route(d,ex,ey,ang){const a=rad(ang),h=7;return `<path class="dash" d="${d}"/><path class="t" d="M${f(ex-Math.cos(a-0.5)*h)},${f(ey-Math.sin(a-0.5)*h)} L${ex},${ey} L${f(ex-Math.cos(a+0.5)*h)},${f(ey-Math.sin(a+0.5)*h)}" style="stroke-width:2.2"/>`}
// Grava o escombro: piedritas al azar dentro de un óvalo
function gravel(cx,cy,rx,ry,n=14,seed=7){const R=rng(seed);let s='';for(let i=0;i<n;i++){const a=R()*Math.PI*2,r=Math.sqrt(R());const x=cx+Math.cos(a)*rx*r,y=cy+Math.sin(a)*ry*r,z=2+R()*2.6;
  s+=`<polygon class="o2 ${R()>.5?'m':'l'}" points="${f(x-z)},${f(y)} ${f(x-z*.3)},${f(y-z*.8)} ${f(x+z)},${f(y-z*.3)} ${f(x+z*.5)},${f(y+z*.5)}" style="stroke-width:1.3"/>`}return s}
// Palomita y tache en relieve, para aprobar o rechazar
const checkMark=(I,x,y,z,s=1)=>I.extL(x,y,z,`<path transform="scale(${s})" d="M-2,-7 L4,-1 L18,-15 L22,-11 L4,7 L-6,-3Z"/>`,2,'w','m');
const crossMark=(I,x,y,z,s=1)=>I.extL(x,y,z,`<path transform="scale(${s})" d="M0,-14 L4,-18 L9,-13 L14,-18 L18,-14 L13,-9 L18,-4 L14,0 L9,-5 L4,0 L0,-4 L5,-9Z"/>`,2,'w','m');

// Grupo escalado que conserva el grosor de trazo del resto de la escena
const big=(x,y,inner,s,flip=false)=>`<g transform="translate(${x},${y}) scale(${flip?-s:s},${s})" style="--sl:${f(1/s)}">${inner}</g>`;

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


return { Iso, tube, sh, g, cloud, robot, person, rprism, conveyorAt, sk, sceneTools, sceneRag, sceneSupervisor, sceneApproval };
})();
