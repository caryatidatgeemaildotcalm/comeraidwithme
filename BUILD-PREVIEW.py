from pathlib import Path
import base64,json,re
p=Path(__file__).resolve().parent/'boss-atlas'
assets={}
for f in (p/'icons').iterdir():
 if f.is_file(): assets[f.name]='data:'+('image/png' if f.suffix=='.png' else 'image/svg+xml' if f.suffix=='.svg' else 'image/gif' if f.suffix=='.gif' else 'image/webp')+';base64,'+base64.b64encode(f.read_bytes()).decode()
data=(p/'data.mjs').read_text().replace('export const ','const ')
mapcode=(p/'map.mjs').read_text().replace('export const ','const ').replace('export function ','function ')
calc=(p/'raid-calculators.mjs').read_text().replace('export const ','const ').replace('export function ','function ')
effectcode=(p/'effects.mjs').read_text().replace('export function ','function ')
catalog=(p/'model-catalog.mjs').read_text().replace('export const ','const ')
modelcode=(p/'models.mjs').read_text();modelcode=re.sub(r'^import .*?;\n','',modelcode,flags=re.M).replace('export function ','function ');modelcode=re.sub(r'^export \{.*?\};','',modelcode,flags=re.M)
loot=(p/'loot.mjs').read_text().replace('export const ','const ').replace('export function ','function ')
mechanics=(p/'mechanics.mjs').read_text().replace('export const ','const ')
extra='\n'.join((p/f).read_text().replace('export const ','const ').replace('export function ','function ') for f in ['inferno.mjs','leaderboards.mjs','mole-show.mjs','requirements.mjs','drop-assets.mjs','music-assets.mjs'])
code=(p/'boss-atlas.mjs').read_text()
code=re.sub(r'^import .*?;\n','',code,flags=re.M).replace('export function ','function ').replace('export async function ','async function ')
code=code.replace("const asset=f=>new URL('./icons/'+f,import.meta.url).href;",'const asset=f=>ASSETS[f];')
code=re.sub(r" if\(!document.querySelector\('link\[data-boss-atlas\]'\)\)\{[^\n]*\}\n",'',code)
code=code.replace("await fetch(new URL('./difficulty-ranks.json',import.meta.url),{cache:'no-cache'}).then(r=>{if(!r.ok)throw new Error('HTTP '+r.status);return r.json()})",'PUBLISHED')
assert 'import.meta' not in code
html='''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Boss Atlas Preview</title><style>body{background:#11151b;color:#e7eaf0;font:15px system-ui;margin:0;padding:24px}*{box-sizing:border-box}'''+(p/'styles.css').read_text()+'''</style></head><body><main id="atlas"><p>Loading Boss Atlas…</p></main><script>window.addEventListener('error',e=>{document.getElementById('atlas').textContent='Boss Atlas error: '+e.message});</script><script>const ASSETS='''+json.dumps(assets)+';\nconst PUBLISHED='+json.dumps(json.loads((p/'difficulty-ranks.json').read_text()))+';\n'+data+'\n'+mapcode+'\n'+effectcode+'\n'+calc+'\n'+catalog+'\n'+modelcode+'\n'+loot+'\n'+mechanics+'\n'+extra+'\n'+code+'''\nmount(document.querySelector('#atlas'),{publishedRanks:PUBLISHED,preview:true}).catch(e=>{document.querySelector('#atlas').textContent='Boss Atlas start-up error: '+e.message;console.error(e)});</script></body></html>'''
Path(__file__).resolve().parent.joinpath('preview.html').write_text(html)
