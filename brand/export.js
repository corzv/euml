// Exporta el logo elegido de showcase/logo.html (variante 113: la 111 con el pliego y la entrada de la 93) como SVG autónomos en brand/
const fs=require('fs'),path=require('path');
const [,,src,outDir]=process.argv;
const html=fs.readFileSync(src,'utf8');
const script=html.match(/<script>([\s\S]*)<\/script>/)[1];
const el=()=>({innerHTML:'',addEventListener(){},dataset:{},style:{}});
const doc={getElementById:el,querySelectorAll:()=>[],documentElement:el()};
const api=new Function('matchMedia','document','localStorage','requestAnimationFrame',script+';return {V14,finalIcon};')(()=>({matches:false}),doc,{getItem(){return null},setItem(){}},()=>0);
const icon=px=>api.finalIcon(px);
// El contenedor usa la clase .inv de la página; aquí sus colores van en línea para que el SVG no dependa de ninguna hoja de estilos.
const INV='--ink:#f4f4f2;--ink-2:#c9c8c2;--ink-3:#9a9994;--sheet:#34342f;--line:#4a4a45';
// Los colores se escriben como valores fijos: el contenedor es oscuro en los dos temas, y así el favicon no depende de variables CSS.
const COLORS=Object.fromEntries(INV.split(';').map(s=>s.split(':')));
const inner=svg=>svg.replace(/^<svg[^>]*>/,'').replace(/<\/svg>$/,'').replace(/ class="inv"/g,'').replace(/var\((--[a-z0-9-]+)\)/g,(m,k)=>COLORS[k]||m);
const font=`<style>@import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Condensed:wght@700&amp;display=swap');</style>`;
const wrap=(body,w,h,title,extra='')=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w*4}" height="${h*4}" role="img" aria-label="${title}"><title>${title}</title>${extra}${body}</svg>\n`;
// Lockup: ícono y "UML"; la palabra usa la fuente por @import, así que para <img> o impresión hay que convertirla a trazos.
// Al revés que el hero del sitio: junto al ícono, la "e" va en gris y "UML" en tinta.
const lockup=(ink,gray,title)=>wrap(`<g>${inner(icon(64))}</g><text x="72" y="53" style="font:700 54px 'IBM Plex Sans Condensed','Arial Narrow',sans-serif;letter-spacing:-1px"><tspan style="fill:${gray}">e</tspan><tspan style="fill:${ink}">UML</tspan></text>`,212,64,title,font);
fs.mkdirSync(outDir,{recursive:true});
const files={
 'euml-icono.svg':wrap(inner(icon(64)),64,64,'eUML'),
 'euml-logo.svg':lockup('#262624','#8c8c87','eUML'),
 'euml-logo-oscuro.svg':lockup('#ecebe6','#76756f','eUML'),
};
for(const [n,c] of Object.entries(files)){fs.writeFileSync(path.join(outDir,n),c);console.log(n,c.length);}
