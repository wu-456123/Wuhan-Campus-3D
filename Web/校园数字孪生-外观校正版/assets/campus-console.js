'use strict';
const consoleIcons={
  cloud:'<path d="M7 18a5 5 0 0 1-.5-10A6.5 6.5 0 0 1 19 9.5a4.3 4.3 0 0 1-.5 8.5Z"/>',
  rain:'<path d="M6 14a4 4 0 0 1-.2-8 6 6 0 0 1 11.5 1A3.5 3.5 0 1 1 18 14ZM8 17l-1 3m6-3-1 3m6-3-1 3"/>',
  snow:'<path d="M12 2v20M3.4 7l17.2 10M3.4 17 20.6 7M9 4l3 3 3-3M9 20l3-3 3 3M4 10l4-1-.4-4M16 19l-.4-4 4-1M4 14l4 1-.4 4M16 5l-.4 4 4 1"/>',
  fog:'<path d="M5 11a4 4 0 0 1 1-7 6 6 0 0 1 11 1 3.7 3.7 0 0 1 2 6zM3 15h12m3 0h3M6 19h15"/>',
  walk:'<circle cx="14" cy="4" r="2"/><path d="m6 12 4-4 4 1 2 4 4 1M12 10l-2 6-5 5m5-5 4 1 2 5"/>',
  play:'<path d="m8 4 12 8-12 8z"/>',pause:'<path d="M8 5v14m8-14v14" stroke-width="3"/>',
  sliders:'<path d="M4 7h5m6 0h5M4 17h9m6 0h1"/><circle cx="12" cy="7" r="2.5"/><circle cx="16" cy="17" r="2.5"/>'
};
let cruising=false, cruiseTime=0, lastCruiseFrame=null, cameraRoute, gazeRoute;
const lakeClock={value:0};
const lakeRoughness={value:1};
function makeTerrainMaterial(base){
  const terrain=base.clone();
  terrain.onBeforeCompile=shader=>{
    shader.uniforms.lakeClock=lakeClock;
    shader.uniforms.lakeRoughness=lakeRoughness;
    shader.vertexShader='varying vec3 groundPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n groundPoint=position;');
    shader.fragmentShader='varying vec3 groundPoint; uniform float lakeClock; uniform float lakeRoughness;\n'+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      if(distance(vColor,vec3(0.069,0.407,0.418))<0.022){
        vec2 p=groundPoint.xz;
        vec2 v=normalize(cameraPosition-groundPoint).xz;
        float t=lakeClock;
        float ripple=sin(p.x*.34+p.y*1.48+t*1.6+1.8*sin(p.x*.22+t*.28));
        float crosswave=sin(p.x*.55-p.y*.63-t*.72+sin(p.y*.20));
        float filterWidth=max(fwidth(p.x),fwidth(p.y));
        float clarity=1.-smoothstep(.55,3.,filterWidth);
        float shine=smoothstep(1.30,1.93,ripple+crosswave)*clarity;
        float basin=.5+.5*sin(p.x*.048+p.y*.074+.8*sin(p.x*.095));
        diffuseColor.rgb=mix(vec3(.039,.234,.254),vec3(.097,.345,.328),basin)
          +vec3(.115,.17,.165)*shine*lakeRoughness*(.58+.42*abs(v.y))
          +.009*clarity*ripple;
      }else{
        vec2 p=groundPoint.xz;
        float grain=fract(sin(dot(floor(p*12.),vec2(12.9898,78.233)))*43758.5453);
        float detail=1.-smoothstep(.035,.20,max(fwidth(p.x),fwidth(p.y)));
        diffuseColor.rgb*=1.+detail*(grain-.5)*.11;
        if(distance(vColor,vec3(.473,.558,.418))<.015 || distance(vColor,vec3(.658,.631,.527))<.015){
          vec2 tile=p/vec2(1.05,.60);tile.x+=mod(floor(tile.y),2.)*.5;
          vec2 seam=min(fract(tile),1.-fract(tile));
          float grout=1.-smoothstep(.009,.036,min(seam.x,seam.y));
          diffuseColor.rgb*=1.-.15*grout*detail;
        }
      }`);
  };
  return terrain;
}
function endCruise(){
  if(!cruising)return;
  cruising=false;lastCruiseFrame=null;
  $('tour').setAttribute('aria-pressed','false');
  $('tour').querySelector('i').innerHTML=icon('play');
  $('tour').querySelector('span').textContent='空中巡游';
  $('viewTitle').textContent='自由浏览';$('subTitle').textContent='拖动旋转 · 滚动缩放';
  status('自由视角');
}
function advanceCruise(now){
  if(!cruising||document.hidden)return;
  if(lastCruiseFrame!==null)cruiseTime+=Math.min(.2,(now-lastCruiseFrame)/1000);
  lastCruiseFrame=now;
  const t=(cruiseTime%120)/120;
  cameraRoute.getPoint(t,camera.position);
  gazeRoute.getPoint(t,controls.target);
  dirty=true;
}
function setupConsole(){
  const lake=vec([-55,5,-8]), library=vec([104,8,0]), college=vec([-473,12,-125]), gate=vec([50,4,360]);
  const stops=[lake,library,gate,college];
  const cameras=[[138,113,161],[210,80,108],[132,82,464],[-360,88,-26]].map(vec);
  cameraRoute=new T.CatmullRomCurve3(cameras,true);
  gazeRoute=new T.CatmullRomCurve3(stops,true);
  function beginCruise(){
    if(selected||simulation.walking)home(true);
    homeView=false;transition=null;cruising=true;lastCruiseFrame=null;
    $('tour').setAttribute('aria-pressed','true');$('tour').querySelector('i').innerHTML=icon('pause');
    $('tour').querySelector('span').textContent='暂停巡游';
    $('viewTitle').textContent='校园巡游';$('subTitle').textContent='晨光湖 · 图书馆 · 主校门 · 建筑工程学院';
    status('巡游中 · 拖动地图可接管');
    advanceCruise(performance.now());
  }
  $('tour').onclick=()=>cruising?endCruise():beginCruise();
  controls.addEventListener('start',endCruise);
  for(const id of ['plus','minus','top','compass'])$(id).addEventListener('click',endCruise,true);
  for(const btn of document.querySelectorAll('[data-weather]')){
    btn.onclick=()=>{$('weatherType').value=btn.dataset.weather;$('weatherType').dispatchEvent(new Event('change'))};
  }
  for(const btn of document.querySelectorAll('[data-place]')){
    const b=D.buildings.find(row=>row.mapped&&(row.name===btn.dataset.place||row.name.startsWith(btn.dataset.place+' ·')));
    btn.disabled=!b;
    if(b)btn.onclick=()=>focusBuilding(b);
  }
  function directory(open){
    $('sidebar').classList.toggle('open',open);$('openList').setAttribute('aria-expanded',open);
    if(open){$('query').focus();$('layers').hidden=true;$('layerToggle').setAttribute('aria-expanded',false)}
    else $('openList').focus();
  }
  $('openList').onclick=()=>directory(!$('sidebar').classList.contains('open'));
  $('closeList').onclick=()=>directory(false);
  new MutationObserver(()=>$('openList').setAttribute('aria-expanded',$('sidebar').classList.contains('open'))).observe($('sidebar'),{attributes:true,attributeFilter:['class']});
  $('layerToggle').addEventListener('click',()=>{$('sidebar').classList.remove('open');$('weatherPanel').hidden=true;$('weatherButton').setAttribute('aria-expanded',false)});
  $('weatherButton').addEventListener('click',()=>{$('sidebar').classList.remove('open');$('layers').hidden=true;$('layerToggle').setAttribute('aria-expanded',false)});
  document.addEventListener('visibilitychange',()=>{lastCruiseFrame=null});
  new ResizeObserver(()=>document.querySelector('main').style.setProperty('--console-height',$('console').offsetHeight+'px')).observe($('console'));
  simulation.enter();
}
