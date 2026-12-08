class Elem{
 constructor(tag,text=''){this.tagName=tag;this.children=[];this.style={};this._text=text;this._value='';this.disabled=false;this.checked=false;this.selected=false;this.isConnected=true;this.progressHistory=[];}
 setAttribute(k,v){this[k]=v;}
 focus(){}
 get textContent(){return this._text+this.children.map(x=>x.textContent).join(' ')}
 set textContent(v){this._text=String(v);this.children=[]}
 get value(){return this._value}
 set value(v){if(this.tagName==='progress'){this.progressHistory.push(Number(v));globalThis.postMessage({progress:Number(v)});}this._value=String(v);if(this.tagName==='select')for(const o of this.children)o.selected=o.value===this._value}
 get options(){return this.children.filter(x=>x.tagName==='option')}
 get selectedOptions(){return this.options.filter(x=>x.selected)}
 append(...xs){for(const x of xs)this.children.push(typeof x==='string'?new Elem('#text',x):x)}
 prepend(...xs){this.children.unshift(...xs)}
 replaceChildren(...xs){this.children=[];this._text='';this.append(...xs)}
 insertBefore(x,b){let i=this.children.indexOf(b);if(i<0)i=this.children.length;this.children.splice(i,0,x)}
 find(fn){if(fn(this))return this;for(const x of this.children){const r=x.find(fn);if(r)return r}}
 all(fn){return [ ...(fn(this)?[this]:[]), ...this.children.flatMap(x=>x.all(fn))]}
}

globalThis.onmessage=async ({data})=>{
 try{
 const initial=JSON.parse(data.state);if(initial.raidSettings?.[data.raid])delete initial.raidSettings[data.raid].upgradeResult;const store=new Map([['osrs-gear-planner-v1',JSON.stringify(initial)]]);
 globalThis.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
 globalThis.document={createElement:t=>new Elem(t),createTextNode:t=>new Elem('#text',t)};
 const {mount}=await import('./gear-planner.mjs');
 const root=new Elem('div');await mount(root,{...data.context,gpWorker:true});
 const run=root.find(x=>x.tagName==='button'&&x.textContent===(data.independent?'Raid-wide Best Setup':'Generate raid-wide upgrade path'));
 if(!run)throw Error('Worker initialization failed');
 await run.onclick();
 const state=JSON.parse(store.get('osrs-gear-planner-v1'));
 const result=state.raidSettings?.[data.raid]?.upgradeResult;
 if(!result)throw Error(root.find(x=>x.className==='gp-report')?.textContent||'No result');
 globalThis.postMessage({result});
 }catch(error){globalThis.postMessage({error:error.message})}
};
