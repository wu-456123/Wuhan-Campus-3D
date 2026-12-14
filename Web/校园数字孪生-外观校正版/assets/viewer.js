'use strict';
const D=window.campusData, $=id=>document.getElementById(id), T=window.THREE;
window.campusChunks={};
const icons={help:'<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 0 1 5 .4c0 1.7-2.5 2-2.5 4M12 16.7h.01"/>',search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',home:'<path d="m3 11 9-8 9 8M5 10v10h14V10M9 20v-6h6v6"/>',top:'<path d="M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4"/><rect x="8" y="8" width="8" height="8" rx="1"/>',plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',layers:'<path d="m3 8 9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',moon:'<path d="M20 15a8.7 8.7 0 0 1-11-11 9 9 0 1 0 11 11Z"/>',sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',list:'<path d="M4 6h16M4 12h16M4 18h16"/>',school:'<path d="m3 8 9-5 9 5M4 9h16M6 10v8m4-8v8m4-8v8m4-8v8M3 20h18"/>',land:'<path d="M3 20h18M5 19v-8l7-7 7 7v8M8 19v-5h8v5M6 10h12"/>',dorm:'<path d="M5 21V5h9v16m0-12h5v12M3 21h18M8 8h3M8 12h3M8 16h3"/>',gate:'<path d="M3 20h18M5 19V8h14v11M3 8l9-4 9 4M9 19v-5a3 3 0 0 1 6 0v5"/>',arrow:'<path d="m9 5 7 7-7 7"/>'};
Object.assign(icons,consoleIcons);
function icon(k){return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">'+icons[k]+'</svg>'}
document.querySelectorAll('[data-ic]').forEach(el=>el.innerHTML=icon(el.dataset.ic));
const catalog=new Map(D.buildings.map(b=>[b.id,b]));
const mappedCount=D.buildings.filter(b=>b.mapped).length;
document.querySelector('.heading .number').textContent=D.buildings.length;
document.querySelector('#mapped b').textContent=mappedCount;
document.querySelector('#unmapped b').textContent=D.buildings.length-mappedCount;
const featured=['15号楼','图书馆','主校门','2号楼','中南学生公寓','钱学森纪念馆'];
const rank=b=>{const i=featured.findIndex(s=>b.name===s||b.name.startsWith(s+' ·'));return i<0?999:i};
const ordered=D.buildings.slice().sort((a,b)=>rank(a)-rank(b));
let mapped=true,selected=null,night=false,ready=false;
function kind(b){return /生活区/.test(b.group)?2:/公共|待核/.test(b.group)?1:/书院/.test(b.group)?3:0}
function showList(){
  const text=$('query').value.trim().toLowerCase().replace(/号楼|号教学楼/g,'');
  const rows=ordered.filter(b=>b.mapped===mapped&&(!$('category').value||b.group===$('category').value)&&b.name.toLowerCase().replace(/号楼|号教学楼/g,'').includes(text));
  $('list').replaceChildren();$('count').textContent=rows.length+' 处';
  for(const b of rows){
    const row=document.createElement('button');row.className='row';row.dataset.id=b.id;
    row.setAttribute('aria-current',String(selected===b));
    const type=kind(b), parts=b.name.split(' · ');
    row.innerHTML='<span class="glyph" data-type="'+type+'">'+icon(['school','land','dorm','gate'][type])+'</span><span class="words"><strong></strong><small></small></span><span class="arrow">'+icon('arrow')+'</span>';
    row.querySelector('strong').textContent=parts.length>1?parts.slice(1).join(' · '):b.name;
    row.querySelector('small').textContent=(parts.length>1?parts[0]+' · ':'')+b.group;
    row.onclick=()=>focusBuilding(b);$('list').append(row);
  }
  if(!rows.length){const p=document.createElement('p');p.className='empty';p.textContent='没有匹配的建筑';$('list').append(p)}
}
function scope(isMapped){
  mapped=isMapped;$('mapped').setAttribute('aria-pressed',mapped);$('unmapped').setAttribute('aria-pressed',!mapped);
  $('category').replaceChildren(new Option('全部分类',''));
  for(const g of new Set(ordered.filter(b=>b.mapped===mapped).map(b=>b.group)))$('category').add(new Option(g,g));
  $('query').value='';$('list').scrollTop=0;showList();
}
$('mapped').onclick=()=>scope(true);$('unmapped').onclick=()=>scope(false);$('category').onchange=showList;$('query').oninput=showList;
$('openList').onclick=()=>$('sidebar').classList.add('open');$('closeList').onclick=()=>$('sidebar').classList.remove('open');
$('help').onclick=()=>$('helpBox').showModal();$('helpClose').onclick=()=>$('helpBox').close();
scope(true);
const chunkPromises=new Map();
function script(key){
  return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='assets/'+key+'.js';s.onload=()=>{s.remove();resolve()};s.onerror=()=>{s.remove();reject(Error('无法读取模型文件 '+key))};document.head.append(s)});
}
const palette=D.palette.map(c=>new T.Color().setRGB(c[0]/255,c[1]/255,c[2]/255,T.SRGBColorSpace));
const terrainSwatches={'96bbc1':'4aabad','bcc2bd':'9eaba8','ddd9cc':'b7c5ad','c4ce9d':'a5be86','a6be92':'80a774','b4c797':'96b479'};
const terrainPalette=palette.map(c=>terrainSwatches[c.getHexString()]?new T.Color('#'+terrainSwatches[c.getHexString()]):c);
async function unpack(key){
  await script(key);
  const str=atob(window.campusChunks[key]);delete window.campusChunks[key];
  const bytes=Uint8Array.from(str,c=>c.charCodeAt(0));
  const buffer=await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const data=new DataView(buffer),hlen=data.getUint32(0,true),start=4+hlen;
  const entries=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,hlen)));
  return entries.map(([id,off,n,count,bits,lo,span])=>{
    const swatches=id==='terrain'?terrainPalette:palette; let p=start+off;const xyz=new Float32Array(n*3),rgb=new Uint8Array(n*3), surface=new Uint8Array(n);
    for(let i=0;i<n;i++)for(let j=0;j<3;j++,p+=2)xyz[i*3+j]=lo[j]+span[j]*data.getUint16(p,true)/65535;
    for(let i=0;i<n;i++){const colorId=data.getUint8(p++);const c=swatches[colorId];surface[i]=catalog.has(id)&&!catalog.get(id).area?(D.facadeSurface[colorId]||0):0;rgb[i*3]=Math.round(c.r*255);rgb[i*3+1]=Math.round(c.g*255);rgb[i*3+2]=Math.round(c.b*255)}
    const ix=bits===2?new Uint16Array(count):new Uint32Array(count);
    for(let i=0;i<count;i++,p+=bits)ix[i]=bits===2?data.getUint16(p,true):data.getUint32(p,true);
    const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(xyz,3));g.setAttribute('color',new T.BufferAttribute(rgb,3,true));g.setIndex(new T.BufferAttribute(ix,1));g.setAttribute('facadeKind',new T.BufferAttribute(surface,1));g.computeBoundingBox();g.computeBoundingSphere();
    return [id,g];
  });
}
let scene,renderer,camera,controls,world,solo,green,lamps,hemi,sun,glows,pools,grid,plinth,material,selectedMaterial;
let dirty=true,transition=null,homeView=true,detached=false,homeTarget=new T.Vector3(),homeDistance=1500;
let simulation=null;
let landscapeBlocks=()=>false;
const shadowFocus=new T.Vector3(Infinity,Infinity,Infinity);
let shadowExtent=0;
const low=new Map(),high=new Map(),tags=[],up=new T.Vector3(0,1,0),direction=new T.Vector3(.34,.98,1.28).normalize();
const stage=$('canvasHost'),vec=(v)=>new T.Vector3().fromArray(v);
const status=msg=>{$('viewStatus').lastChild.textContent=' '+msg};
function loadHigh(b){
  if(high.has(b.id))return Promise.resolve(high.get(b.id));
  if(chunkPromises.has(b.id))return chunkPromises.get(b.id);
  const promise=unpack(b.id).then(([[id,g]])=>{
    const m=new T.Mesh(g,material);m.userData.id=id;m.visible=false;m.castShadow=m.receiveShadow=true;(b.mapped?world:solo).add(m);
    high.set(id,m);chunkPromises.delete(id);return m;
  }).catch(e=>{chunkPromises.delete(b.id);throw e});
  chunkPromises.set(b.id,promise);return promise;
}
function resetDetailed(){
  leaveFloor();
  for(const [id,m] of high){m.visible=false;if(low.has(id))low.get(id).visible=true;}
  // Keep a limited cache on mobile as detailed buildings include small facade components.
  while(high.size>7){const [id,m]=high.entries().next().value;m.removeFromParent();m.geometry.dispose();high.delete(id)}
}
function move(target,position,instant=false){
  if(instant){transition=null;controls.target.copy(target);camera.position.copy(position);controls.update()}
  else transition={at:performance.now(),from:camera.position.clone(),to:position,origin:controls.target.clone(),target};
  dirty=true;
}
function fittedDistance(bbox,dir,pad=1.14){
  const mid=bbox.getCenter(new T.Vector3()),right=new T.Vector3().crossVectors(up,dir).normalize(),vertical=new T.Vector3().crossVectors(dir,right).normalize(),tan=Math.tan(T.MathUtils.degToRad(camera.fov*.5));let d=1;
  for(const x of [bbox.min.x,bbox.max.x])for(const y of [bbox.min.y,bbox.max.y])for(const z of [bbox.min.z,bbox.max.z]){
    const v=new T.Vector3(x,y,z).sub(mid),depth=v.dot(dir);
    d=Math.max(d,depth+pad*Math.abs(v.dot(right))/(tan*camera.aspect),depth+pad*Math.abs(v.dot(vertical))/tan);
  }return d;
}
const bounds=new T.Box3(new T.Vector3(-568,-4,-394),new T.Vector3(568,31,421));
function home(instant=false){
  if(!ready)return;
  endCruise();simulation?.leave();$('walkButton').disabled=false;
  selected=null;detached=false;homeView=true;world.visible=true;solo.visible=false;plinth.visible=false;resetDetailed();
  $('detail').hidden=true;$('viewTitle').textContent='校园总览';$('subTitle').textContent='全校建筑与景观';if(!mapped)scope(true);else showList();
  homeTarget=bounds.getCenter(new T.Vector3());homeTarget.y=0;
  homeDistance=fittedDistance(bounds,direction,1.10);
  move(homeTarget.clone(),homeTarget.clone().addScaledVector(direction,homeDistance),instant);
  status(mappedCount+' 处地点在图');layers();dirty=true;
}
async function focusBuilding(b){
  if(!ready)return;
  endCruise();simulation?.leave();$('walkButton').disabled=!b.mapped;
  resetDetailed();selected=b;homeView=false;detached=!b.mapped;world.visible=!detached;solo.visible=detached;
  floorControls(b);
  $('sidebar').classList.remove('open');$('detail').hidden=false;$('detailType').textContent=b.group+(detached?' · 独立单体':'');
  $('detailName').textContent=b.name;$('source').textContent=b.source;$('note').textContent=[b.note,b.facadeReview,b.vrReview].filter(Boolean).join(' · ');
  $('locInfo').textContent=b.location||'沿用校园模型中的校图定位。';
  $('basis').textContent=[b.basis,b.hardware].filter(Boolean).join(' ');$('more').open=false;
  $('viewTitle').textContent=detached?'单体视图':b.area?'场地近景':'建筑近景';$('subTitle').textContent=detached?'校图位置待核':b.group;
  if(mapped!==b.mapped)scope(b.mapped);else showList();layers();
  const bbox=new T.Box3(vec(b.lo),vec(b.hi)),mid=bbox.getCenter(new T.Vector3()),size=bbox.getSize(new T.Vector3());
  const dir=new T.Vector3(.37,.49,1).normalize(),d=fittedDistance(bbox,dir,1.65);
  plinth.visible=detached;
  if(detached){plinth.position.set(mid.x,b.lo[1]-.2,mid.z);plinth.scale.set(Math.max(30,size.x*1.45),.35,Math.max(24,size.z*1.6))}
  move(mid,mid.clone().addScaledVector(dir,d),false);
  status('正在载入详细外立面');
  try{const m=await loadHigh(b);if(selected!==b||$('floorMode').value!=='outside')return;m.visible=true;if(low.has(b.id))low.get(b.id).visible=false;
    if(!simulation?.walking)status(detached?'独立展示 · 位置待核':'详细外立面已载入');renderer.shadowMap.needsUpdate=true;dirty=true;
  }catch(e){if(selected===b)status('详细模型加载失败，点击该条目重试')}
}
function setTime(toNight){
  if(!renderer)return;night=toNight;document.body.classList.toggle('night',night);
  $('day').setAttribute('aria-pressed',!night);$('dusk').setAttribute('aria-pressed',night);
  scene.background.set(night?0x384b55:0xe9eee6);
  hemi.intensity=night?.59:1.56;hemi.color.set(night?0xaec3e9:0xf1f9ff);
  sun.intensity=night?.79:2.04;sun.color.set(night?0xffc597:0xffebc9);
  grid.material.opacity=night?.055:.085;
  simulation?.applyWeather();
  if(glows)layers();dirty=true;
}
function layers(){
  if(!ready)return;
  green.visible=$('showGreen').checked;lamps.visible=$('showLights').checked;
  glows.visible=pools.visible=night&&lamps.visible;grid.visible=!detached&&!floorGroup;
  renderer.shadowMap.needsUpdate=true;
  $('labels').hidden=!$('showLabels').checked||detached;dirty=true;
}
function makeLights(){
  const positions=new Float32Array(D.emit.flat());
  const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.BufferAttribute(positions,3));
  const shader=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{px:{value:renderer.getPixelRatio()}},
    vertexShader:'uniform float px; void main(){vec4 v=modelViewMatrix*vec4(position,1.0);gl_Position=projectionMatrix*v;gl_PointSize=clamp(190.0/-v.z,2.2,14.0)*px;}',
    fragmentShader:'void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;gl_FragColor=vec4(1.,.70,.29,(1.-r*r)*.95);}'});
  glows=new T.Points(geometry,shader);world.add(glows);
  const disk=new T.PlaneGeometry(1,1);disk.rotateX(-Math.PI/2);
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:'varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 p;void main(){float r=length(p-.5)*2.;if(r>=1.)discard;gl_FragColor=vec4(.90,.57,.18,.40*pow(1.-r*r,2.));}'});
  pools=new T.InstancedMesh(disk,mat,D.emit.length);const dummy=new T.Object3D();
  D.emit.forEach(([x,y,z],i)=>{dummy.position.set(x,.11,z);dummy.scale.setScalar(y*1.75);dummy.updateMatrix();pools.setMatrixAt(i,dummy.matrix)});world.add(pools);
}
const labelNames=['15号楼','图书馆','主校门','中南学生公寓','11号楼','9号楼','雄关','1号楼'];
function makeLabels(){
  for(const prefix of labelNames){
    const b=D.buildings.find(b=>b.mapped&&(b.name===prefix||b.name.startsWith(prefix+' ·')));if(!b)continue;
    const el=document.createElement('button');el.className='pin';
    el.textContent=({'15号楼':'建筑工程学院','11号楼':'生活艺术楼','9号楼':'九号教学楼','1号楼':'一号教学楼'})[prefix]||prefix;
    el.onclick=()=>focusBuilding(b);$('labels').append(el);
    const p=vec(b.lo).lerp(vec(b.hi),.5);p.y=b.hi[1]+5;tags.push({el,p,b});
  }
}
function updateOverlays(){
  const w=stage.clientWidth,h=stage.clientHeight,occupied=[];
  for(const {el,p,b} of tags){
    const screen=p.clone().project(camera),x=(screen.x+1)*w/2,y=(1-screen.y)*h/2,half=el.textContent.length*6+9;
    const hide=screen.z<0||screen.z>1||x<half||x>w-half||y<75||y>h-25||occupied.some(q=>Math.abs(q.x-x)<half+q.w&&Math.abs(q.y-y)<25)||(selected&&selected!==b);
    el.hidden=!!hide;if(!hide){el.style.left=x+'px';el.style.top=y+'px';occupied.push({x,y,w:half})}
  }
  $('needle').style.transform='rotate('+(-(simulation?.walking?simulation.heading:controls.getAzimuthalAngle())*180/Math.PI)+'deg)';
  const units=2*controls.getDistance()*Math.tan(camera.fov*Math.PI/360)/h;
  const scale=[.5,1,2,5,10,20,50,100,200,500,1000].reduce((a,b)=>Math.abs(Math.log(b/(units*65)))<Math.abs(Math.log(a/(units*65)))?b:a,1);
  $('scale').firstElementChild.style.width=scale/units+'px';$('scale').lastElementChild.textContent=scale+' m';
}
function resize(){
  if(!renderer)return;
  renderer.setSize(stage.clientWidth,stage.clientHeight);camera.aspect=stage.clientWidth/stage.clientHeight;camera.updateProjectionMatrix();
  if(ready&&homeView)home(true);dirty=true;
}
function tick(now){
  requestAnimationFrame(tick);
  advanceCruise(now);
  if(transition){const s=transition,t=Math.min(1,(now-s.at)/570),e=1-Math.pow(1-t,3);
    camera.position.lerpVectors(s.from,s.to,e);controls.target.lerpVectors(s.origin,s.target,e);if(t===1)transition=null;dirty=true}
  if(!simulation?.walking)controls.update();
  simulation?.update(now);if(!dirty)return;
  lakeClock.value=now*.001;
  lakeRoughness.value=simulation?.type==='rain'?1+simulation.strength:1;
  const distance=controls.getDistance(), extent=simulation?.walking?65:Math.max(30,Math.min(740,distance*.59));
  camera.near=simulation?.walking?.07:Math.max(.09,distance*.12);camera.far=distance+3500;camera.updateProjectionMatrix();
  if(renderer.shadowMap.needsUpdate||shadowFocus.distanceTo(controls.target)>extent*.035||Math.abs(shadowExtent-extent)>extent*.025){
    shadowFocus.copy(controls.target);shadowExtent=extent;
    sun.position.copy(shadowFocus).add(night?new T.Vector3(-410,200,430):new T.Vector3(-520,940,430));
    sun.target.position.copy(shadowFocus);
    Object.assign(sun.shadow.camera,{left:-extent,right:extent,top:extent,bottom:-extent});
    sun.shadow.camera.updateProjectionMatrix();renderer.shadowMap.needsUpdate=true;
  }
  camera.updateMatrixWorld();renderer.render(scene,camera);updateOverlays();dirty=false;
}
function events(){
  controls.addEventListener('change',()=>{dirty=true});
  controls.addEventListener('start',()=>{transition=null;homeView=false});
  $('home').onclick=()=>home();$('dismiss').onclick=()=>home();$('day').onclick=()=>setTime(false);$('dusk').onclick=()=>setTime(true);
  function zoom(f){homeView=false;const t=controls.target.clone(),v=camera.position.clone().sub(t);v.setLength(T.MathUtils.clamp(v.length()*f,controls.minDistance,controls.maxDistance));move(t,t.clone().add(v))}
  $('plus').onclick=()=>zoom(.73);$('minus').onclick=()=>zoom(1.37);
  function align(top){const t=controls.target.clone(),s=new T.Spherical().setFromVector3(camera.position.clone().sub(t));homeView=false;
    const v=new T.Vector3().setFromSphericalCoords(s.radius,top?.005:s.phi,0);move(t,t.clone().add(v))}
  $('top').onclick=()=>align(true);$('compass').onclick=()=>align(false);
  $('layerToggle').onclick=()=>{const open=$('layers').hidden;$('layers').hidden=!open;$('layerToggle').setAttribute('aria-expanded',open)};
  for(const name of ['showLabels','showGreen','showLights'])$(name).onchange=layers;
  const ray=new T.Raycaster();let down=null,multiple=false;
  renderer.domElement.addEventListener('pointerdown',e=>{if(!e.isPrimary){multiple=true;return}multiple=false;down=[e.clientX,e.clientY]});
  renderer.domElement.addEventListener('pointerup',e=>{
    if(!down||multiple||e.button!==0||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5||detached||floorGroup||simulation?.walking)return;
    const rect=stage.getBoundingClientRect(),ndc=new T.Vector2((e.clientX-rect.left)/rect.width*2-1,1-(e.clientY-rect.top)/rect.height*2);
    ray.setFromCamera(ndc,camera);
    const meshes=[...low.values(),...high.values()].filter(m=>m.visible&&m.parent===world);
    const hit=ray.intersectObjects(meshes,false)[0];if(hit)focusBuilding(catalog.get(hit.object.userData.id));down=null;
  });
  new ResizeObserver(resize).observe(stage);
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('helpBox').open){if(!$('weatherPanel').hidden)$('weatherButton').click();else if(!$('layers').hidden)$('layerToggle').click();else if($('sidebar').classList.contains('open'))$('closeList').click();else if(simulation?.walking)simulation.leave();else if(selected)home()}});
}
async function init(){
  scene=new T.Scene();scene.background=new T.Color(0xe9eee6);
  renderer=new T.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});stage.appendChild(renderer.domElement);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false;
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
  camera=new T.PerspectiveCamera(39,1,.65,10000);controls=new OrbitControls(camera,renderer.domElement);
  controls.enableDamping=true;controls.dampingFactor=.14;controls.maxPolarAngle=Math.PI*.485;controls.minDistance=5;controls.maxDistance=4200;controls.screenSpacePanning=false;
  world=new T.Group();solo=new T.Group();green=new T.Group();lamps=new T.Group();world.add(green,lamps);scene.add(world,solo);solo.visible=false;
  hemi=new T.HemisphereLight(0xffffff,0x8b9d9c,1.5);sun=new T.DirectionalLight(0xfff5e1,2);scene.add(hemi,sun,sun.target);
  sun.castShadow=true;sun.shadow.mapSize.setScalar(stage.clientWidth<700?1024:2048);sun.shadow.camera.near=1;sun.shadow.camera.far=2400;sun.shadow.bias=-.00012;sun.shadow.normalBias=.035;
  material=new T.MeshPhongMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide,shininess:12,specular:0x0c110e});
  material.onBeforeCompile=applyFacadeSurface;
  plinth=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshLambertMaterial({color:0xbfcbb9}));scene.add(plinth);plinth.visible=false;plinth.receiveShadow=true;
  grid=new T.GridHelper(5000,200,0xa1b5a4,0xb4c6b4);grid.position.y=-4.23;grid.material.transparent=true;grid.material.depthWrite=false;scene.add(grid);
  resize();setTime(false);events();
  const chunks=await Promise.all(['overview','sc01','sc02'].map(unpack));const records=chunks.flat();const inst=new Map(D.instances.map(x=>[x.id,x]));
  for(const [id,g] of records){
    if(inst.has(id)){const def=inst.get(id),m=new T.InstancedMesh(g,material,def.matrices.length),tmp=new T.Matrix4();
      def.matrices.forEach((a,i)=>m.setMatrixAt(i,tmp.fromArray(a)));m.computeBoundingSphere();m.castShadow=true;(def.layer==='green'?green:lamps).add(m);
    }else{const m=new T.Mesh(g,id==='terrain'?makeTerrainMaterial(material):material);m.receiveShadow=true;if(catalog.has(id)){m.castShadow=true;m.userData.id=id;low.set(id,m)}
      (id==='green'?green:world).add(m);}
  }
  landscapeBlocks=buildCampusLandscape();
  makeLights();makeLabels();simulation=createCampusSimulation();ready=true;home(true);setupConsole();$('loading').hidden=true;requestAnimationFrame(tick);
}
init().catch(err=>{console.error(err);$('loading').textContent='无法载入三维场景。请用支持 WebGL 的新版浏览器打开，并将 assets 文件夹与网页放在一起。';status('加载失败')});
