param([string]$IndexPath = (Join-Path (Get-Location) 'index.html'))
$ErrorActionPreference = 'Stop'
$path = [IO.Path]::GetFullPath($IndexPath)
$source = [IO.File]::ReadAllText($path)
if ($source.Contains('/* skills lookup v33.5 */')) { Write-Host 'Skills lookup fix already installed.'; exit 0 }
$anchor = '<p id="lookupStatus" role="status" aria-live="polite"></p>'
if (-not $source.Contains($anchor)) { throw 'Expected lookup status markup not found. No changes written.' }
$manual = @'
<details id="manualSkillsImport"><summary>Import HiScores manually</summary><p>Open the official HiScores data for this username, copy the entire response, then paste it below. Existing unranked skills stay unchanged.</p><p><a id="rawHiscoresLink" target="_blank" rel="noopener noreferrer">Open official HiScores data</a></p><textarea id="rawHiscoresData" rows="5" style="box-sizing:border-box;width:100%" placeholder="Paste HiScores CSV or JSON here"></textarea><button type="button" id="importRawSkills">Import pasted levels</button></details>
'@
$start = $source.IndexOf("const official='https://secure.runescape.com/m=hiscore_oldschool/index_lite.ws?player=';")
$end = $source.IndexOf('if(!state.setupDone)dlg.showModal();', [Math]::Max(0,$start))
if ($start -lt 0 -or $end -le $start) { throw 'Expected HiScores handler not found. No changes written.' }
$replacement = @'
/* skills lookup v33.5 */
const official='https://secure.runescape.com/m=hiscore_oldschool/index_lite.ws?player=';
const lookupName=document.querySelector('#username'),lookupButton=document.querySelector('#fetchSkills'),manualImport=document.querySelector('#manualSkillsImport');
function validLookupName(name){return /^[a-zA-Z0-9 _-]{1,12}$/.test(name)}
function updateRawLink(){const name=lookupName.value.trim();const link=document.querySelector('#rawHiscoresLink');if(validLookupName(name)){link.href=official+encodeURIComponent(name.replace(/_/g,' '));link.removeAttribute('aria-disabled')}else{link.removeAttribute('href');link.setAttribute('aria-disabled','true')}}
lookupName.addEventListener('input',updateRawLink);
dlg.addEventListener('click',updateRawLink);
function parseSkills(raw){
 let rows;const cleaned=raw.replace(/^\uFEFF/,'').trim();
 if(cleaned.startsWith('{')){
  const obj=JSON.parse(cleaned),data=obj.latestSnapshot?.data?.skills??obj.skills;
  const skills=Array.isArray(data)?data:data&&typeof data==='object'?Object.entries(data).map(([name,v])=>({...v,name:v.name??v.metric??name})):null;
  if(!skills)throw Error('No skills in response');
  rows=hsOrder.map(sk=>{const v=skills.find(x=>String(x.name??x.metric).toLowerCase().replace(/^runecraft$/,'runecrafting')===sk.toLowerCase());return v?[v.rank,v.level,v.xp??v.experience]:null});
 }else{
  const lines=cleaned.split(/\r?\n/);
  rows=lines.slice(1,25).map(x=>/^\s*-?\d+\s*,\s*-?\d+\s*,\s*-?\d+\s*$/.test(x)?x.split(',').map(Number):null);
  if(!/^\s*-?\d+\s*,\s*-?\d+\s*,\s*-?\d+\s*$/.test(lines[0])||rows.length<23||rows.slice(0,23).some(x=>!x))throw Error('Invalid HiScores CSV');
 }
 const levels={};hsOrder.forEach((sk,i)=>{const r=rows[i];if(r&&r[1]!=null&&r[2]!=null&&Number.isInteger(Number(r[1]))&&Number(r[1])>=1&&Number(r[1])<=99&&Number.isFinite(Number(r[2]))&&Number(r[2])>=0)levels[sk]=Number(r[1])});
 if(!Object.keys(levels).length)throw Error('No ranked skills found');return levels;
}
function applySkills(raw,name){const levels=parseSkills(raw);Object.assign(state.levels,levels);state.username=name;state.setupDone=true;render();statusEl.textContent='Imported '+Object.keys(levels).length+' skills. Unranked skills are unchanged.';}
document.querySelector('#importRawSkills').onclick=()=>{const name=lookupName.value.trim();if(!validLookupName(name)){statusEl.textContent='Enter a valid display name.';return}try{applySkills(document.querySelector('#rawHiscoresData').value,name);statusEl.textContent+=' Source: manual import.'}catch(err){statusEl.textContent='Manual import failed: '+err.message}};
document.querySelector('#lookupForm').onsubmit=async e=>{
 e.preventDefault();if(lookupButton.disabled)return;
 const name=lookupName.value.trim();if(!validLookupName(name)){statusEl.textContent='Enter a valid display name.';return}
 updateRawLink();lookupButton.disabled=true;lookupName.disabled=true;
 const errors=[],url=official+encodeURIComponent(name.replace(/_/g,' ')),wom='https://api.wiseoldman.net/v2/players/'+encodeURIComponent(name.replace(/_/g,' ').toLowerCase());
 const sources=[{label:'Official HiScores',url},{label:'Wise Old Man (refresh)',url:wom,method:'POST',wom:true},{label:'Wise Old Man (cached)',url:wom,wom:true},{label:'AllOrigins public proxy',url:'https://api.allorigins.win/raw?url='+encodeURIComponent(url)}];
 try{for(const source of sources){
  statusEl.textContent='Trying '+source.label+'…';const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
  try{const r=await fetch(source.url,{method:source.method||'GET',signal:controller.signal,credentials:'omit',cache:'no-store'});if(!r.ok)throw Error('HTTP '+r.status);const raw=await r.text();let stamp='';if(source.wom){const snapshot=JSON.parse(raw).latestSnapshot;if(!snapshot?.data?.skills)throw Error('No skill snapshot');if(snapshot.createdAt)stamp=' (snapshot '+snapshot.createdAt+')'}
   applySkills(raw,name);statusEl.textContent+=' Source: '+source.label+stamp+'.';return;
  }catch(err){errors.push(source.label+': '+(err.name==='AbortError'?'timed out':err.message))}finally{clearTimeout(timer)}
 }
 statusEl.textContent='Automatic lookup failed. '+errors.join('; ')+'. Use manual import below.';manualImport.open=true;
 }finally{lookupButton.disabled=false;lookupName.disabled=false}
};
updateRawLink();
'@
$updated = $source.Substring(0,$start)+$replacement+[Environment]::NewLine+$source.Substring($end)
$updated = $updated.Replace($anchor,$anchor+$manual)
[IO.File]::WriteAllText($path+'.v33.5-backup',$source, [Text.UTF8Encoding]::new($false))
[IO.File]::WriteAllText($path,$updated, [Text.UTF8Encoding]::new($false))
Write-Host 'Skills lookup repaired. Backup: index.html.v33.5-backup'
