// Estilos del diagrama, del kit (showcase/index.html). Todo va bajo svg.euml, con variables
// --euml-* y animaciones euml-*, para no chocar con los estilos de la página que lo use.
export const DIAGRAM_CSS = `
/* Valores por defecto con :where (especificidad cero): cualquier sitio los reemplaza con
   svg.euml { --euml-ink: ...; }. Tema claro, oscuro según el sistema, o fijo con data-theme. */
:where(svg.euml){--euml-paper:#f4f4f2;--euml-sheet:#ffffff;--euml-ink:#262624;--euml-ink-2:#5e5e5a;--euml-ink-3:#8c8c87;--euml-f1:#efefec;--euml-f2:#dcdcd8;--euml-f3:#bdbdb7;--euml-zone:#ebebe8;--euml-line:#d4d4cf;--euml-shadow:rgba(38,38,36,.11);--euml-soft:rgba(38,38,36,.07);--euml-grid:#e3e3df;--euml-sans:"IBM Plex Sans",system-ui,-apple-system,"Segoe UI",sans-serif;--euml-cond:"IBM Plex Sans Condensed","IBM Plex Sans","Arial Narrow",sans-serif;--euml-mono:"IBM Plex Mono",ui-monospace,"Cascadia Mono",Consolas,monospace}
@media (prefers-color-scheme:dark){:where(svg.euml:not([data-theme="light"])){--euml-paper:#151514;--euml-sheet:#1d1d1c;--euml-ink:#ecebe6;--euml-ink-2:#a8a7a1;--euml-ink-3:#76756f;--euml-f1:#292927;--euml-f2:#373734;--euml-f3:#55544f;--euml-zone:#222220;--euml-line:#393936;--euml-shadow:rgba(0,0,0,.5);--euml-soft:rgba(0,0,0,.35);--euml-grid:#232322}}
:where([data-theme="light"] svg.euml,svg.euml[data-theme="light"]){--euml-paper:#f4f4f2;--euml-sheet:#ffffff;--euml-ink:#262624;--euml-ink-2:#5e5e5a;--euml-ink-3:#8c8c87;--euml-f1:#efefec;--euml-f2:#dcdcd8;--euml-f3:#bdbdb7;--euml-zone:#ebebe8;--euml-line:#d4d4cf;--euml-shadow:rgba(38,38,36,.11);--euml-soft:rgba(38,38,36,.07);--euml-grid:#e3e3df}
:where([data-theme="dark"] svg.euml,svg.euml[data-theme="dark"]){--euml-paper:#151514;--euml-sheet:#1d1d1c;--euml-ink:#ecebe6;--euml-ink-2:#a8a7a1;--euml-ink-3:#76756f;--euml-f1:#292927;--euml-f2:#373734;--euml-f3:#55544f;--euml-zone:#222220;--euml-line:#393936;--euml-shadow:rgba(0,0,0,.5);--euml-soft:rgba(0,0,0,.35);--euml-grid:#232322}
svg.euml{font-family:var(--euml-sans)}
.euml .ic{stroke:var(--euml-ink);fill:none;stroke-width:2.4;stroke-linejoin:round;stroke-linecap:round;overflow:visible}
.euml .a{fill:var(--euml-f1)} .euml .b{fill:var(--euml-f2)} .euml .c{fill:var(--euml-f3)} .euml .i{fill:var(--euml-ink)} .euml .w{fill:var(--euml-sheet)} .euml .n{stroke:none}
.euml .tx{font:500 11px var(--euml-mono);fill:var(--euml-ink);stroke:none;text-anchor:middle}
.euml .sh-e{fill:var(--euml-shadow);stroke:none}
.euml .nm{font:600 12.5px var(--euml-sans);fill:var(--euml-ink);text-anchor:middle}
/* Interfaz como bola: los conectores que llegan por abajo cruzan el nombre; el halo del fondo los deja pasar por detrás. */
.euml [data-icon="uml-interface"] text{paint-order:stroke;stroke:var(--euml-paper);stroke-width:9px;stroke-linejoin:round}
.euml .st{font:400 10px var(--euml-mono);fill:var(--euml-ink-2);text-anchor:middle}
.euml .mt{font:400 10.5px var(--euml-mono);fill:var(--euml-ink);text-anchor:middle}
.euml .sb{font:400 10.5px var(--euml-sans);fill:var(--euml-ink-2);text-anchor:middle}
.euml .z{stroke:var(--euml-ink-3);stroke-width:1.2;fill:var(--euml-sheet)}
.euml .z-platform{fill:var(--euml-zone);stroke:var(--euml-line);stroke-width:1.5}
.euml .z-provider,.euml .z-repo{stroke-dasharray:5 4}
.euml .z-repo2{fill:none;stroke-dasharray:2 3}
.euml .z-private{fill:var(--euml-f1);stroke-dasharray:2 3}
.euml .z-trust{fill:none;stroke:var(--euml-ink);stroke-width:1.6;stroke-dasharray:12 4 2 4}
.euml .z-loop{stroke-dasharray:6 4;stroke:var(--euml-ink-2)}
.euml .zt{font:600 12.5px var(--euml-sans);fill:var(--euml-ink)}
.euml .zs{font:400 10.5px var(--euml-sans);fill:var(--euml-ink-2)}
.euml .zt-xl{font:700 26px var(--euml-cond);fill:var(--euml-ink)}
.euml .zs-m{font:400 12.5px var(--euml-mono);fill:var(--euml-ink-2)}
.euml .e{fill:none;stroke:var(--euml-ink);stroke-width:1.4;stroke-linejoin:round;stroke-linecap:butt}
.euml .e-webhook{stroke-dasharray:7 3 1.5 3}
.euml .e-data{stroke-width:3}
.euml .e-event{stroke-dasharray:.1 3.6;stroke-linecap:round;stroke-width:1.9}
.euml .e-external{stroke-dasharray:9 5}
.euml .e-publish{stroke-dasharray:3.5 3.5}
.euml .e-stream{stroke-width:4;stroke-dasharray:2.5 2}
.euml .e-dbl-out{stroke-width:5}
.euml .e-dbl-in{stroke:var(--euml-sheet);stroke-width:2}
.euml .e-delegate{stroke-width:2.2}
.euml .e-tool{stroke-width:1.6}
.euml .hd{fill:var(--euml-ink);stroke:none}
.euml .hdo{fill:none;stroke:var(--euml-ink);stroke-width:1.6;stroke-linejoin:round;stroke-linecap:round}
.euml .hdt{fill:var(--euml-sheet);stroke:var(--euml-ink);stroke-width:1.4;stroke-linejoin:round}
.euml .hdf{fill:var(--euml-ink);stroke:var(--euml-ink);stroke-width:1.4;stroke-linejoin:round}
.euml .e-dash{stroke-dasharray:6 4}
.euml .cbox{fill:var(--euml-sheet);stroke:var(--euml-ink);stroke-width:1.5}
.euml .cdiv{fill:none;stroke:var(--euml-ink);stroke-width:1.5}
.euml .cnm{font:600 12.5px var(--euml-sans);fill:var(--euml-ink);text-anchor:middle}
.euml .cnm.abs{font-style:italic}
.euml .cnm.und,.euml .cmb.und{text-decoration:underline}
.euml .cmb.abs{font-style:italic}
.euml .ckw{font:400 11px var(--euml-sans);fill:var(--euml-ink-2);text-anchor:middle}
.euml .cmb{font:400 11.5px var(--euml-sans);fill:var(--euml-ink)}
.euml .el{font:400 10.5px var(--euml-sans);fill:var(--euml-ink-2)}
.euml .cht{font:400 10.5px var(--euml-mono);fill:var(--euml-ink-2);text-anchor:middle}
.euml .nft{fill:var(--euml-f2);stroke:var(--euml-ink);stroke-width:1.5;stroke-linejoin:round}
.euml .nfs{fill:var(--euml-f3);stroke:var(--euml-ink);stroke-width:1.5;stroke-linejoin:round}
.euml .cgl{fill:var(--euml-sheet);stroke:var(--euml-ink);stroke-width:1.2;stroke-linejoin:round}
.euml .cgl-l{fill:none;stroke:var(--euml-ink);stroke-width:1.2;stroke-linejoin:round}
.euml .ball{fill:var(--euml-sheet);stroke:var(--euml-ink);stroke-width:1.4}
.euml .port{fill:var(--euml-f2);stroke:var(--euml-ink);stroke-width:1.2}
.euml .cnote{fill:var(--euml-f1);stroke:var(--euml-ink);stroke-width:1.5;stroke-linejoin:round}
.euml .cnote-f{fill:var(--euml-sheet);stroke:var(--euml-ink);stroke-width:1.5;stroke-linejoin:round}
.euml .e-anchor{stroke-dasharray:3 3;stroke:var(--euml-ink-2);stroke-width:1.2}
.euml .z-subject{fill:var(--euml-sheet);stroke:var(--euml-ink);stroke-width:1.4}
.euml .z-partition{fill:var(--euml-sheet);stroke:var(--euml-ink);stroke-width:1.4}
.euml .z-composite{fill:var(--euml-sheet);stroke:var(--euml-ink);stroke-width:1.4}
.euml .z-fragment{fill:none;stroke:var(--euml-ink-2);stroke-width:1.2}
.euml .zdiv{fill:none;stroke:var(--euml-ink);stroke-width:1.4}
.euml .ztag{fill:var(--euml-f1);stroke:var(--euml-ink-2);stroke-width:1.2;stroke-linejoin:round}
.euml .ztt{font:500 11px var(--euml-mono)}
.euml .pfill{fill:var(--euml-f3);stroke:var(--euml-ink);stroke-width:1.4}
.euml .pdia{fill:var(--euml-f1);stroke:var(--euml-ink);stroke-width:1.5;stroke-linejoin:round}
.euml .life{fill:none;stroke:var(--euml-ink-3);stroke-width:1.2;stroke-dasharray:4 4}
.euml .act{fill:var(--euml-f2);stroke:var(--euml-ink);stroke-width:1.2}
.euml .destroy{fill:none;stroke:var(--euml-ink);stroke-width:1.8;stroke-linecap:round}
.euml .lt{font:400 10.5px var(--euml-sans);fill:var(--euml-ink-2);text-anchor:middle}
.euml .hit{fill:none;stroke:transparent;stroke-width:14;pointer-events:stroke}
.euml .hit-box{fill:transparent;stroke:none}
.euml .esel{fill:none;stroke:var(--euml-ink);stroke-opacity:.16;stroke-width:10;stroke-linecap:round;stroke-linejoin:round}
.euml .sel2{fill:none;stroke:var(--euml-ink);stroke-width:1.2;vector-effect:non-scaling-stroke}
.euml .hdl{fill:var(--euml-sheet);stroke:var(--euml-ink);stroke-width:1.2;vector-effect:non-scaling-stroke}
.euml .key-box{fill:var(--euml-sheet);stroke:var(--euml-line);stroke-width:1.5}
.euml .key-title{font:600 13px var(--euml-sans);fill:var(--euml-ink)}
.euml .key-row{font:400 11.5px var(--euml-sans);fill:var(--euml-ink-2)}
.euml .pk{fill:var(--euml-ink);stroke:var(--euml-sheet);stroke-width:1.5}
.euml .pko{fill:var(--euml-sheet);stroke:var(--euml-ink);stroke-width:1.7}
.euml .pkw{fill:var(--euml-sheet);stroke:var(--euml-ink);stroke-width:1.4}
.euml .pkl{fill:none;stroke:var(--euml-ink);stroke-width:1.2}
.euml .pkc{fill:none;stroke:var(--euml-ink);stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
.euml.nolbl .lt{display:none}
.euml.nost .st{display:none}
.euml.dim [data-node],.euml.dim [data-edge],.euml.dim [data-label],.euml.dim [data-edge-loop]{opacity:.14;transition:opacity .3s}
.euml.dim .on{opacity:1}
/* gestos por símbolo (doc/decisiones.md, sección 9), solo con la opción de movimiento */
.euml.gestures [class*="m-"]{transform-box:fill-box;transform-origin:center}
.euml.gestures .m-bob{animation:euml-bob 1.4s ease-in-out infinite}
.euml.gestures .m-l1,.euml.gestures .m-l2,.euml.gestures .m-l3{stroke-dasharray:34;animation:euml-draw 1.8s ease-out infinite}
.euml.gestures .m-l2{animation-delay:.2s}.euml.gestures .m-l3{animation-delay:.4s}
.euml.gestures .m-cur{animation:euml-fade .9s steps(1) infinite}
.euml.gestures .m-d1,.euml.gestures .m-d2,.euml.gestures .m-d3{animation:euml-fade 1.2s ease-in-out infinite}
.euml.gestures .m-d2{animation-delay:.2s}.euml.gestures .m-d3{animation-delay:.4s}
.euml.gestures .m-buzz{animation:euml-buzz .6s ease-in-out infinite}
.euml.gestures .m-awn{animation:euml-lift 1.6s ease-in-out infinite}
.euml.gestures .m-tab{animation:euml-shift 1s ease-in-out infinite}
.euml.gestures .m-tab-b{animation-delay:.25s}
.euml.gestures .m-ring{stroke-dasharray:6 4;animation:euml-flow .7s linear infinite}
.euml.gestures .m-q1,.euml.gestures .m-q2,.euml.gestures .m-q3{animation:euml-shift 1.2s ease-in-out infinite}
.euml.gestures .m-q2{animation-delay:.15s}.euml.gestures .m-q3{animation-delay:.3s}
.euml.gestures .m-arr{animation:euml-shiftr .9s ease-in-out infinite}
.euml.gestures .m-lid{animation:euml-lift 1.4s ease-in-out infinite}
.euml.gestures .m-tab2{animation:euml-lift 1.2s ease-in-out infinite}
.euml.gestures .m-key{animation:euml-pop 1.2s ease-in-out infinite}
.euml.gestures .m-spin{animation:euml-spinx 1.8s linear infinite}
.euml.gestures .m-drift{animation:euml-drift 3s ease-in-out infinite}
.euml.gestures .m-pop{animation:euml-pop 1.4s ease-in-out infinite}
.euml.gestures .m-hand{animation:euml-hand 2.4s linear infinite;transform-box:view-box;transform-origin:32px 32px}
.euml.gestures .m-eye{animation:euml-blink 2.4s infinite}
.euml.gestures .m-ant{animation:euml-fade 1s ease-in-out infinite}
.euml.gestures .m-pins{stroke-dasharray:2.5 2.5;animation:euml-flow .5s linear infinite}
.euml.gestures .m-core{animation:euml-core 1.6s ease-in-out infinite}
.euml.gestures .m-rot{animation:euml-rot 1.2s ease-in-out infinite;transform-box:view-box;transform-origin:30px 32px}
.euml.gestures .m-plug{animation:euml-plug 1.2s ease-in-out infinite}
.euml.gestures .m-cable{stroke-dasharray:4 3;animation:euml-flow .6s linear infinite}
.euml.gestures .m-b1,.euml.gestures .m-b2,.euml.gestures .m-b3{animation:euml-ink 1.5s ease-in-out infinite}
.euml.gestures .m-b2{animation-delay:.25s}.euml.gestures .m-b3{animation-delay:.5s}
.euml.gestures .m-type{stroke-dasharray:20;animation:euml-type 1.6s steps(6) infinite}
.euml.gestures .m-top{animation:euml-stack 1.6s ease-in-out infinite}
.euml.gestures .m-mid{animation:euml-stack 1.6s ease-in-out .15s infinite}
.euml.gestures .m-scan{animation:euml-scan 2s ease-in-out infinite}
.euml.gestures .m-v{animation:euml-fade 1.4s ease-in-out infinite}
.euml.gestures .m-v2{animation-delay:.35s}.euml.gestures .m-v3{animation-delay:.7s}
.euml.gestures .m-c{animation:euml-fade 1.1s ease-in-out infinite}
.euml.gestures .m-c2{animation-delay:.3s}.euml.gestures .m-c3{animation-delay:.6s}
.euml.gestures .m-page{animation:euml-flip 2s ease-in-out infinite;transform-box:view-box;transform-origin:32px 32px}
.euml.gestures .m-boom{animation:euml-boom 2.2s ease-in-out infinite;transform-box:view-box;transform-origin:16px 27px}
.euml.gestures .m-k1,.euml.gestures .m-k2{stroke-dasharray:14;animation:euml-check 1.8s ease-out infinite}
.euml.gestures .m-k2{animation-delay:.4s}
.euml.gestures .m-badge{animation:euml-pop 1.6s ease-in-out infinite}
@keyframes euml-bob{50%{transform:translateY(-3px)}}
@keyframes euml-draw{0%{stroke-dashoffset:34}50%,100%{stroke-dashoffset:0}}
@keyframes euml-fade{50%{opacity:.15}}
@keyframes euml-buzz{0%,100%{transform:rotate(0)}25%{transform:rotate(-7deg)}75%{transform:rotate(7deg)}}
@keyframes euml-lift{50%{transform:translateY(-3px)}}
@keyframes euml-shift{50%{transform:translateX(-3px)}}
@keyframes euml-shiftr{50%{transform:translateX(3px)}}
@keyframes euml-flow{to{stroke-dashoffset:-10}}
@keyframes euml-pop{0%,100%{transform:scale(1)}50%{transform:scale(.8)}}
@keyframes euml-spinx{0%,100%{transform:scaleX(1)}50%{transform:scaleX(.12)}}
@keyframes euml-drift{50%{transform:translateX(4px)}}
@keyframes euml-hand{to{transform:rotate(360deg)}}
@keyframes euml-blink{0%,84%,100%{transform:scaleY(1)}90%{transform:scaleY(.1)}}
@keyframes euml-core{50%{fill:var(--euml-f3)}}
@keyframes euml-rot{0%,100%{transform:rotate(0)}50%{transform:rotate(-26deg)}}
@keyframes euml-plug{50%{transform:translateY(5px)}}
@keyframes euml-ink{0%,100%{fill:var(--euml-f2)}35%,55%{fill:var(--euml-ink)}}
@keyframes euml-type{0%{stroke-dashoffset:20}70%,100%{stroke-dashoffset:0}}
@keyframes euml-stack{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
@keyframes euml-scan{0%,100%{transform:translate(0,0)}50%{transform:translate(-9px,-12px)}}
@keyframes euml-flip{0%,30%,100%{transform:scaleX(1)}55%,75%{transform:scaleX(-1)}}
@keyframes euml-boom{0%,20%,100%{transform:rotate(0)}45%,70%{transform:rotate(-32deg)}}
@keyframes euml-check{0%{stroke-dashoffset:14}45%,100%{stroke-dashoffset:0}}
@media (prefers-reduced-motion:reduce){.euml.gestures *{animation:none!important}}
`;
