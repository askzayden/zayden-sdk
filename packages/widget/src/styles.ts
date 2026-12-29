// One stylesheet for every Zayden element. Colours are the Zayden kit's (web/kit/tokens), dark by default.
// A partner re-brands by setting --zayden-* on the element or any ancestor: custom properties pass into the shadow root.
export const CSS = `
:host{display:block;box-sizing:border-box;
  --_bg:var(--zayden-bg,#0A1418);--_bg2:var(--zayden-bg-raised,#102026);--_fg:var(--zayden-fg,#E2F5F3);--_muted:var(--zayden-muted,#A9C4C5);
  --_line:var(--zayden-line,#2A474F);--_accent:var(--zayden-accent,#2BE4D6);--_on:var(--zayden-accent-fg,#01211F);--_link:var(--zayden-link,#5BEFE3);
  --_high:var(--zayden-high,#FF7B7B);--_caution:var(--zayden-caution,#FFB547);--_none:var(--zayden-none,#A9C4C5);
  --_r:var(--zayden-radius,12px);--_font:var(--zayden-font,inherit);--_mono:var(--zayden-mono,ui-monospace,SFMono-Regular,Menlo,Consolas,monospace);
  font-family:var(--_font);color:var(--_fg);font-size:14px;line-height:1.45;color-scheme:dark;text-align:left}
:host([theme="light"]){color-scheme:light;
  --_bg:var(--zayden-bg,#F6F9F9);--_bg2:var(--zayden-bg-raised,#E7EEEE);--_fg:var(--zayden-fg,#05171A);--_muted:var(--zayden-muted,#34494C);
  --_line:var(--zayden-line,#C3D0D0);--_accent:var(--zayden-accent,#00756D);--_on:var(--zayden-accent-fg,#FFFFFF);--_link:var(--zayden-link,#005E58);
  --_high:var(--zayden-high,#A51F1F);--_caution:var(--zayden-caution,#7A4100);--_none:var(--zayden-none,#34494C)}
@media (prefers-color-scheme:light){:host([theme="auto"]){color-scheme:light;
  --_bg:var(--zayden-bg,#F6F9F9);--_bg2:var(--zayden-bg-raised,#E7EEEE);--_fg:var(--zayden-fg,#05171A);--_muted:var(--zayden-muted,#34494C);
  --_line:var(--zayden-line,#C3D0D0);--_accent:var(--zayden-accent,#00756D);--_on:var(--zayden-accent-fg,#FFFFFF);--_link:var(--zayden-link,#005E58);
  --_high:var(--zayden-high,#A51F1F);--_caution:var(--zayden-caution,#7A4100);--_none:var(--zayden-none,#34494C)}}
:host([hidden]){display:none}
:host(zayden-explain-button){display:inline-block;vertical-align:middle}
*{box-sizing:border-box}
.card{background:var(--_bg);border:1px solid var(--_line);border-radius:var(--_r);overflow:hidden;position:relative;animation:in .18s ease-out both}
.card[data-level]::before{content:"";position:absolute;inset:0 auto 0 0;width:3px;background:var(--_lv)}
[data-level="high"]{--_lv:var(--_high)}[data-level="caution"]{--_lv:var(--_caution)}[data-level="none"]{--_lv:var(--_none)}[data-level="unknown"]{--_lv:var(--_line)}
.pad{padding:14px 16px}
.row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.sp{flex:1}
.i{width:16px;height:16px;flex:none;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.i.lg{width:20px;height:20px}
.chip{display:inline-flex;align-items:center;gap:6px;height:24px;padding:0 8px;border:1px solid var(--_lv,var(--_line));color:var(--_lv,var(--_muted));border-radius:5px;font:600 11px/1 var(--_mono);letter-spacing:.04em;text-transform:uppercase;white-space:nowrap}
.chain{display:inline-flex;align-items:center;gap:6px;color:var(--_muted);font-size:12px}
.chain img{width:16px;height:16px;border-radius:50%}
h3{margin:10px 0 4px;font-size:16px;line-height:1.3;font-weight:650;letter-spacing:-.01em;overflow-wrap:anywhere}
p{margin:0 0 8px;color:var(--_muted);overflow-wrap:anywhere}
p.act{color:var(--_fg);font-weight:600}
.lbl{display:flex;align-items:center;gap:6px;margin:12px 0 6px;font:600 11px/1 var(--_mono);letter-spacing:.06em;text-transform:uppercase;color:var(--_muted)}
ul{list-style:none;margin:0;padding:0}
.find li{display:flex;gap:8px;padding:8px 10px;border:1px solid var(--_line);border-left:3px solid var(--_lv,var(--_line));border-radius:8px;margin-bottom:6px;background:var(--_bg2);animation:in .2s ease-out both}
.find li:nth-child(2){animation-delay:.04s}.find li:nth-child(3){animation-delay:.08s}.find li:nth-child(n+4){animation-delay:.12s}
.find li .i{color:var(--_lv,var(--_muted));margin-top:2px}
.find b{display:block;font-weight:600}.find small{color:var(--_muted);font-size:13px}
dl{margin:0;display:grid;grid-template-columns:minmax(96px,38%) 1fr;gap:0}
dt,dd{margin:0;padding:6px 0;border-top:1px solid var(--_line);font-size:13px;overflow-wrap:anywhere}
dt{color:var(--_muted);padding-right:10px}dd{font-family:var(--_mono);font-size:12px}
dd.na{color:var(--_muted);font-style:italic}
.moves li{font:12px/1.5 var(--_mono);padding:4px 0;border-top:1px solid var(--_line);overflow-wrap:anywhere}
.foot{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:10px 16px;border-top:1px solid var(--_line);font-size:12px;color:var(--_muted)}
.foot img{width:16px;height:16px}
.foot:empty{display:none}
a{color:var(--_link);text-decoration:none;display:inline-flex;align-items:center;gap:4px;min-height:24px}
a:hover{text-decoration:underline}
button{font:inherit;color:inherit;cursor:pointer}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:0 14px;border-radius:10px;border:1px solid var(--_line);background:var(--_bg2);color:var(--_fg);font-weight:600;font-size:14px;transition:border-color .15s,background .15s,transform .1s}
.btn:hover{border-color:var(--_accent)}.btn:active{transform:translateY(1px)}
.btn.primary{background:var(--_accent);color:var(--_on);border-color:var(--_accent)}
.btn.sm{min-height:32px;padding:0 10px;font-size:13px;border-radius:8px}
.btn img{width:18px;height:18px}
.btn .i.chev{transition:transform .18s}.btn[aria-expanded="true"] .i.chev{transform:rotate(180deg)}
:focus-visible{outline:2px solid var(--_accent);outline-offset:2px;border-radius:6px}
.more{background:none;border:0;padding:8px 0;min-height:32px;color:var(--_link);font-size:13px;display:inline-flex;align-items:center;gap:4px}
.pop{margin-top:8px;min-width:min(360px,86vw)}
.note{display:flex;gap:8px;align-items:flex-start;padding:8px 10px;border:1px dashed var(--_line);border-radius:8px;color:var(--_muted);font-size:13px;margin:8px 0 0}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(110px,1fr));gap:1px;background:var(--_line);border:1px solid var(--_line);border-radius:8px;overflow:hidden;margin:10px 0}
.stats div{background:var(--_bg);padding:8px 10px}.stats small{display:block;color:var(--_muted);font-size:11px}.stats b{font:600 14px/1.3 var(--_mono)}
.bars li{display:grid;grid-template-columns:minmax(90px,34%) 1fr 64px;gap:8px;align-items:center;padding:4px 0;font-size:12px}
.bars .n{font-family:var(--_mono);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.bars .v{font-family:var(--_mono);text-align:right}
.bar{height:8px;border-radius:4px;background:var(--_bg2);overflow:hidden}.bar i{display:block;height:100%;background:var(--_accent);border-radius:4px;transform-origin:left;animation:grow .5s cubic-bezier(.2,.7,.2,1) both}
.spark{display:block;width:100%;height:48px;margin-top:4px}
.spark polyline{fill:none;stroke:var(--_accent);stroke-width:1.5;stroke-linejoin:round;stroke-linecap:round;vector-effect:non-scaling-stroke}
.spark{clip-path:inset(0 100% 0 0);animation:draw .9s ease-out .1s forwards}
.sk{border-radius:6px;background:linear-gradient(90deg,var(--_bg2) 25%,var(--_line) 37%,var(--_bg2) 63%);background-size:400% 100%;animation:sh 1.3s ease infinite;height:12px;margin:8px 0}
.sk.w40{width:40%}.sk.w70{width:70%}.sk.h{height:18px;width:60%}
.empty{display:flex;gap:10px;align-items:center;color:var(--_muted)}
.empty svg{flex:none;color:var(--_accent)}
.empty .pulse{animation:pulse 2.4s ease-in-out infinite}
@keyframes in{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
@keyframes grow{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@keyframes draw{to{clip-path:inset(0)}}
@keyframes sh{0%{background-position:100% 50%}100%{background-position:0 50%}}
@keyframes pulse{0%,100%{opacity:.45}50%{opacity:1}}
@media (prefers-reduced-motion:reduce){*,*::before{animation:none!important;transition:none!important}.spark{clip-path:none}}
@media (max-width:420px){.pad{padding:12px}.foot{padding:10px 12px}dl{grid-template-columns:1fr}dt{border-top:1px solid var(--_line);padding-bottom:0}dd{border-top:0;padding-top:2px}.bars li{grid-template-columns:minmax(80px,30%) 1fr 56px}}
`;
