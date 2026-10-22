// Exporta los logos elegidos de showcase/logo.html como SVG autónomos en brand/
const fs=require('fs'),path=require('path');
const [,,src,outDir]=process.argv;
const html=fs.readFileSync(src,'utf8');
const script=html.match(/<script>([\s\S]*)<\/script>/)[1];
const el=()=>({innerHTML:'',addEventListener(){},dataset:{},style:{}});
const doc={getElementById:el,querySelectorAll:()=>[],documentElement:el()};
const api=new Function('matchMedia','document','localStorage','requestAnimationFrame',script+';return {V,sqStatic,sqBuild,BRK,swOf};')(()=>({matches:false}),doc,{getItem(){return null},setItem(){}},()=>0);
const V=id=>api.V.find(v=>v.id===id);
const inner=svg=>svg.replace(/^<svg[^>]*>/,'').replace(/<\/svg>$/,'');
const style=`<style>@import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Condensed:wght@700&amp;display=swap');
svg{--ink:#262624;--ink-2:#5e5e5a;--ink-3:#8c8c87;--f1:#efefec;--f2:#dcdcd8;--f3:#bdbdb7;--sheet:#ffffff;--paper:#f4f4f2;--line:#d4d4cf;--cond:"IBM Plex Sans Condensed","Arial Narrow",sans-serif}
svg.dark{--ink:#ecebe6;--ink-2:#a8a7a1;--ink-3:#76756f;--f1:#292927;--f2:#373734;--f3:#55544f;--sheet:#1d1d1c;--paper:#151514;--line:#393936}</style>`;
const wrap=(body,w,h,cls,title)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w*4}" height="${h*4}"${cls?` class="${cls}"`:''} role="img" aria-label="${title}"><title>${title}</title>${style}${body}</svg>\n`;
const lockup=(iconSvg,title,cls)=>wrap(`<g>${inner(iconSvg)}</g><text x="74" y="53" style="font:700 54px var(--cond);letter-spacing:-1px;fill:var(--ink)">UML</text>`,190,64,cls,title);
fs.mkdirSync(outDir,{recursive:true});
const files={
 'euml-icono-capas.svg':wrap(inner(V('29').icon(64)),64,64,'','eUML, ícono de capas (favicon)'),
 'euml-icono-capas-foco.svg':wrap(inner(V('32').icon(64)),64,64,'','eUML, capas con marcas de foco'),
 'euml-icono-capas-foco-animado.svg':wrap(inner(V('31').icon(64)),64,64,'','eUML, capas con marcas de foco, animado'),
 'euml-icono-capas-animado.svg':wrap(inner(V('30').icon(64)),64,64,'','eUML, capas con saltos acumulados, animado'),
 'euml-logo-capas-foco.svg':lockup(V('32').icon(64),'eUML'),
 'euml-logo-capas-foco-animado.svg':lockup(V('31').icon(64),'eUML'),
 'euml-logo-capas-foco-oscuro.svg':lockup(V('32').icon(64),'eUML','dark'),
};
for(const [n,c] of Object.entries(files)){fs.writeFileSync(path.join(outDir,n),c);console.log(n,c.length);}
