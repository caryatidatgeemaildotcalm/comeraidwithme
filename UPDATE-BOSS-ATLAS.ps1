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
#plannerQuickNav [data-tab="Boss Atlas"]::before{content:"";background:url("data:image/webp;base64,UklGRgIEAABXRUJQVlA4WAoAAAAQAAAAxwAAxwAAQUxQSEQAAAABDzD/ERFCbRtJyvTf9MFjdBRF9H8CeBfhd6RkJ9GTNQHyGDh5j5r8TAMxk69poPSkG6RHJGAyVpgr5IEvxIwHMsE5UFZQOCCYAwAAMCYAnQEqyADIAD4xFIhCoiEhF9wlfCADBLG3cGAB/GMn22t8e6TXUHo09YtIbDF8K/if4c/xj/pf4rzAf276AOkA/gH9C/Bj91P8Jt/+z/5oD8L/m/8z/RW57hw+6/i9s4ng/x2/jv7JegJoy7/+I+z+f7uwPif+ee333+F7K/ZaahHvO+vCZQEfhCwOpVlggj9JMCs4LIR0uEC5WdDBis77zlihj2ttbVCchNonOOrZtbqoPoii/DVgHQh/CbsM/IAHqFJUoUorHCZZwoTWSiXCtKoF5pzR4mnG8r4aO7B1eSsS75D3z7mi73u2jZTn3DxuzF+wAqj0DROtjSJaseR1sDfOdCW2nwQJH4n3BhFr8J0MmTRviz+/ILOdkusSgnu7tmD7ZKvuHM+98iLBztNWBANKchzzUAAA/oYXCKF0cm7XxN3ONcQFCYIEUiE3AWCteKHyAOZxMYcf3I9hHvA+DeFBlc9S8flgxjh/WQCNNtUkCh0QV5uK0Oe8hb/GJjqQbpbFAHcZH9c0NQ+am7a0e+9HjA8I6HP+C9L+J1GRERlqM5+odqz//7WxB7+SuGO7/8yRUwmuKfqfLLQg6YewWT3ciTk/NbzIOQKKD8LwlkmxT2tppqvnu2D4kbj05/9g2z3w8BGD+4Yi6Qc5qnuBUwv9ZsxnW/5OWNPa6aXx9bRSdd4vk6Nq6vJyxXvP9kVKKTcM5WXCt29nftPagvD+j49XvSDA4ezAhY4B2Y4HTbID1RiVyLvOR2BlvYfexFjqM4g7Vo5LHiSOLlNXw8Y0tYzJv4GeNsceW4nbPhIUbmeq3YqL8agAx9e4NzngQGpCSjCUZrf5Z24Df/++tI18kJCF8fqC+WtGSEEx+Ob3xg8dkzkuD5PmAAI+4Cov6ZaIYBIJX74A/kZhwOO9HvZzGUlsZU2oNbzOuiTMOP9hsDsccYDOs/qXRL08vQeHQIrfjj1/una1yAQAtWeljclNGHfFyMsX5FcgehTTTZd/v+WpAxy2mXVJTkTnZQgbLs8V3nnwAkaDNugOHPKa0DFYjAKdkA7WJAT8uqAg2+Riyzi5ZCgXHbZrOSogE0BGe0+1kyIHszs8fu9h6Ks+XTZCRhuHplt6M61UpOEZ+aRwRXHgPSuWS+TmlAbduBRWmmqatkKZ3MVwvn47Ja9OqfkiV6fbVr6pDsUrkHLNZrQ705caCL30hB0E+PydwANnwAAxjYIAAAA=") center/contain no-repeat;width:27px;height:27px;mask:none;-webkit-mask:none;image-rendering:pixelated}
#bossAtlasRoot{width:100%}
'@
Replace-Checked '</style>' ($css + '</style>')
[IO.File]::WriteAllText($path,$s,[Text.UTF8Encoding]::new($false))
Write-Host 'Boss Atlas navigation installed.'
