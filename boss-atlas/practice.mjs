// Original abstract visual demonstrations and cue drills; not in-game footage.
export function makeMechanicAnimation(card){
 const el=(t,c='',v='')=>Object.assign(document.createElement(t),{className:c,textContent:v});
 const demo=el('div','ba-animated-demo');demo.dataset.kind=card.kind;
 demo.append(el('span','ba-demo-threat',card.kind==='adds'?'● ● ●':card.kind==='pray'?'◆':card.kind==='switch'?'⚔':'!'),el('span','ba-demo-player','●'),el('span','ba-demo-safe',card.kind==='pray'?'⛨':card.kind==='switch'?'↔':card.kind==='adds'?'◎':'✓'),el('span','ba-demo-caption',({pray:'Attack cue → protection',switch:'Cue → change style',adds:'Spawn → prioritize target',move:'Hazard → reposition',unknown:'Review source'})[card.kind]||'Cue and response'));
 demo.setAttribute('role','img');demo.setAttribute('aria-label','Animated schematic: '+card.title);return demo;
}
