param([string]$IndexPath = (Join-Path (Get-Location) 'index.html'))
$ErrorActionPreference = 'Stop'
$path = [IO.Path]::GetFullPath($IndexPath)
$s = [IO.File]::ReadAllText($path)
if ($s.Contains('id="bossAtlasRoot"')) { Write-Host 'Boss Atlas already installed.'; exit 0 }
function Replace-Checked([string]$old,[string]$new) {
  if (-not $script:s.Contains($old)) { throw "Unsupported index version: missing $old" }
  $script:s = $script:s.Replace($old,$new)
}
Replace-Checked "let tabs=['Goals','Progression Route','Skills','All quests','Gear','Gear Planner']" "let tabs=['Goals','Progression Route','Skills','All quests','Gear','Gear Planner','Boss Atlas']"
$old = @'
if(tab==='Gear Planner'){html='<div id="gearPlannerRoot"></div>'}
'@
$new = @'
if(tab==='Boss Atlas'){html='<div id="bossAtlasRoot"></div>'}else if(tab==='Gear Planner'){html='<div id="gearPlannerRoot"></div>'}
'@
Replace-Checked $old.Trim() $new.Trim()
Replace-Checked "['Goals','Skills','Gear','Gear Planner'].includes(tab)" "['Goals','Skills','Gear','Gear Planner','Boss Atlas'].includes(tab)"
$old = @'
save();if(tab==='Gear Planner'){
'@
$new = @'
save();if(tab==='Boss Atlas'){const root=document.querySelector('#bossAtlasRoot');import('./boss-atlas/boss-atlas.mjs').then(m=>{if(root.isConnected)m.mount(root)}).catch(e=>root.textContent=e.message)}else if(tab==='Gear Planner'){
'@
Replace-Checked $old.Trim() $new.Trim()
$css = @'
#plannerQuickNav [data-tab="Boss Atlas"]{grid-row:4;grid-column:1/-1;width:100%;height:34px;display:flex;justify-content:center;align-items:center;gap:5px;font-size:13px;line-height:1.2}
#plannerQuickNav [data-tab="Boss Atlas"]::before{content:"◈";background:none;width:auto;height:auto;font-size:20px;line-height:1}
#bossAtlasRoot{width:100%}
'@
Replace-Checked '</style>' ($css + '</style>')
[IO.File]::WriteAllText($path,$s,[Text.UTF8Encoding]::new($false))
Write-Host 'Boss Atlas navigation installed.'
