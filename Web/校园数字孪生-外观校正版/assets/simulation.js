function createCampusSimulation(){
  const traffic=makeCampusTraffic(), keys=new Set(), obstacles=D.buildings.filter(b=>b.mapped&&!b.area&&b.lo[1]<3);
  const people=makeCampusPeople(traffic.lanes,openGround);
  const s={walking:false,traffic,people,type:'clear',strength:.6,update,applyWeather,enter,leave,heading:0};
  let pitch=0, saved=null, drag=null, elapsed=0,previous=0,lastPaint=0;
  const eyeHeight=1.67, forward=new T.Vector3(), aim=new T.Vector3(), particleCount=2500;
  const geo=new T.BufferGeometry(),seeds=new Float32Array(particleCount*3);
  for(let i=0;i<seeds.length;i++)seeds[i]=Math.random();
  geo.setAttribute('position',new T.BufferAttribute(seeds,3));
  const uniforms={clock:{value:0},snow:{value:0},power:{value:.6},ratio:{value:1},radius:{value:24}};
  const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
    vertexShader:`uniform float clock,snow,power,ratio,radius;varying float alpha;void main(){
      vec3 p=position;float phase=p.x*37.0+p.z*83.0;
      p.y=fract(p.y-clock*mix(.31,.066,snow)*(.65+.65*power)*(.8+.4*p.x));
      p.x=fract(p.x+.085*(1.-p.y)+snow*.027*sin(clock*.8+phase));
      p.z=fract(p.z+snow*.012*cos(clock*.74+phase));
      vec4 v=modelViewMatrix*vec4((p-.5)*radius*2.,1.);
      gl_Position=projectionMatrix*v;
      gl_PointSize=ratio*clamp(radius/max(1.,-v.z)*mix(6.8,4.6,snow),mix(4.,2.,snow),mix(17.,8.,snow));
      alpha=(.35+.5*position.z)*(.35+.65*power);
    }`,
    fragmentShader:`uniform float snow;varying float alpha;void main(){
      vec2 p=gl_PointCoord-.5;
      float rain=1.-smoothstep(.35,1.,length(vec2((p.x-.22*p.y)*11.,p.y*2.)));
      float flake=1.-smoothstep(.26,.50,length(p));
      float a=mix(rain,flake,snow)*alpha;
      if(a<.03)discard;gl_FragColor=vec4(mix(vec3(.67,.81,.89),vec3(.98,.99,1.),snow),a);
    }`});
  const weatherFx=new T.Points(geo,mat);weatherFx.frustumCulled=false;weatherFx.renderOrder=5;scene.add(weatherFx);
  const shades={cloud:0xa7b4bd,rain:0x839da9,snow:0xc7d3db,fog:0xc1c9c7};
  function applyWeather(){
    const power=s.type==='clear'?0:s.strength;
    scene.background.set(night?0x31485f:0xc9dfe3);
    if(power)scene.background.lerp(new T.Color(night?0x56626e:shades[s.type]),power*.92);
    hemi.intensity=(night?.59:1.56)*(1+power*.10);
    sun.intensity=(night?.79:2.04)*(1-power*(s.type==='cloud'?.86:.72));
    scene.fog=power||!night?new T.FogExp2(scene.background,.00046):null;
    weatherFx.visible=power>0&&(s.type==='rain'||s.type==='snow');
    uniforms.snow.value=Number(s.type==='snow');uniforms.power.value=power;
    geo.setDrawRange(0,Math.round(particleCount*power));
    $('strength').disabled=s.type==='clear';$('strengthValue').value=s.type==='clear'?'—':Math.round(power*100)+'%';
    document.querySelectorAll('[data-weather]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.weather===s.type)));
    $('weatherButton').disabled=s.type==='clear';
    if(s.type==='clear'){$('weatherPanel').hidden=true;$('weatherButton').setAttribute('aria-expanded','false')}
    dirty=true;
  }
  function overWater(x,z){
    return campusRoads.water.some(poly=>{
      let inside=false;
      for(let i=0,j=poly.length-1;i<poly.length;j=i++){
        const [ax,az]=poly[i],[bx,bz]=poly[j];
        if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)inside=!inside;
      }
      return inside;
    });
  }
  function openGround(x,z){
    return x>-560&&x<560&&z>-407&&z<410&&!overWater(x,z)&&!landscapeBlocks(x,z)&&!obstacles.some(b=>
      x>b.lo[0]-.3&&x<b.hi[0]+.3&&z>b.lo[2]-.3&&z<b.hi[2]+.3);
  }
  function spawn(){
    if(!selected&&people.entry){
      const {origin,dir}=people.entry;
      camera.position.set(origin.x+dir.x*1.6,eyeHeight,origin.y+dir.y*1.6);
      s.heading=Math.atan2(-dir.x,-dir.y);pitch=-.035;return;
    }
    const center=selected?vec(selected.lo).lerp(vec(selected.hi),.5):new T.Vector3(49,0,225);
    const dest=new T.Vector2(center.x,center.z);let best=null,look=null;
    // Start near a car on the southern campus road so traffic is visible on entry.
    if(!selected&&traffic.group.visible){
      const candidates=traffic.cars.filter(c=>!c.turn&&c.s>14&&c.s<c.lane.length-5)
        .sort((a,b)=>a.pos.distanceToSquared(dest)-b.pos.distanceToSquared(dest));
      for(const c of candidates){
        const lane=c.lane,pos=c.pos.clone().addScaledVector(lane.direction,-11)
          .addScaledVector(new T.Vector2(-lane.direction.y,lane.direction.x),lane.width*.28+.4);
        if(openGround(pos.x,pos.y)){best={pos,lane};look=c.pos.clone().addScaledVector(lane.direction,4);break}
      }
    }
    for(const lane of look?[]:traffic.lanes){
      const along=T.MathUtils.clamp(dest.clone().sub(lane.start).dot(lane.direction),4,lane.length-4);
      const foot=lane.start.clone().addScaledVector(lane.direction,along);
      const pos=foot.clone().addScaledVector(new T.Vector2(-lane.direction.y,lane.direction.x),lane.width*.28+.4);
      if(!openGround(pos.x,pos.y))continue;
      const cost=pos.distanceToSquared(dest);if(!best||cost<best.cost)best={pos,lane,cost};
    }
    const {pos,lane}=best;camera.position.set(pos.x,eyeHeight,pos.y);
    const target=look||(selected?dest:null);
    const dx=target?target.x-pos.x:lane.direction.x,dz=target?target.y-pos.y:lane.direction.y;
    s.heading=Math.atan2(-dx,-dz);pitch=selected?.035:0;
  }
  function orientation(){
    camera.rotation.set(pitch,s.heading,0,'YXZ');camera.getWorldDirection(forward);
    controls.target.copy(camera.position).addScaledVector(forward,12);
  }
  let roomAccess=null;
  function enter(study=null){
    if(!ready||detached||s.walking)return;
    if(!study&&floorGroup&&selected)focusBuilding(selected);
    endCruise();transition=null;saved={position:camera.position.clone(),target:controls.target.clone(),home:homeView};
    s.walking=true;homeView=false;controls.enabled=false;keys.clear();
    s.study=study;roomAccess=study?studyAccess(study):null;
    if(study){
      const [x,z,yaw]=study.entry;camera.position.set(x,study.base+eyeHeight,z);s.heading=yaw;pitch=-.16;
      scene.add(people.player);$('walkButton').disabled=false;
    }else spawn();
    orientation();camera.fov=68;camera.updateProjectionMatrix();
    people.player.visible=true;people.updatePlayer(camera.position.x,camera.position.z,s.heading,0);
    document.body.classList.add('walking');$('walkButton').querySelector('span').textContent='退出漫游';$('walkButton').setAttribute('aria-pressed','true');
    $('walkPad').hidden=false;$('viewTitle').textContent='步行漫游';
    $('subTitle').textContent='拖动环顾 · 方向键或 WASD 移动';
    status('我的角色 · 学生');$('weatherPanel').hidden=true;$('weatherButton').setAttribute('aria-expanded','false');
    if(study){
      $('viewTitle').textContent=selected.name.split(' · ').pop();
      $('subTitle').textContent='室内自习 · '+$('floorLevel').selectedOptions[0].text;
      status('模拟空座 '+(study.seats.length-Math.ceil(study.seats.length/3))+' / '+study.seats.length);
      $('walkButton').querySelector('span').textContent='离开教室';
    }
    renderer.domElement.focus({preventScroll:true});applyWeather();
  }
  function leave(){
    if(!s.walking)return;
    const wasInside=!!s.study;s.study=null;roomAccess=null;world.add(people.player);
    s.walking=false;people.player.visible=false;keys.clear();drag=null;controls.enabled=true;camera.fov=39;homeView=saved.home;
    camera.position.copy(saved.position);controls.target.copy(saved.target);camera.updateProjectionMatrix();controls.update();
    document.body.classList.remove('walking');$('walkPad').hidden=true;$('walkButton').querySelector('span').textContent='第一人称';$('walkButton').setAttribute('aria-pressed','false');
    $('viewTitle').textContent=selected?'建筑近景':'校园总览';$('subTitle').textContent=selected?selected.group:'全校建筑与景观';
    status(selected?(selected.area?'场地近景':'建筑近景'):mappedCount+' 处地点在图');applyWeather();
    if(wasInside&&floorGroup){$('walkButton').disabled=true;drawFloor()}
  }
  function step(dt){
    if(!keys.size)return;
    let x=Number(keys.has('KeyD')||keys.has('ArrowRight'))-Number(keys.has('KeyA')||keys.has('ArrowLeft'));
    let z=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown'));
    const len=Math.hypot(x,z);if(!len)return;
    const d=(keys.has('ShiftLeft')||keys.has('ShiftRight')?5.1:2.9)*dt/len;
    const cx=camera.position.x,cz=camera.position.z;
    x*=d;z*=d;
    const nx=cx+x*Math.cos(s.heading)-z*Math.sin(s.heading),nz=cz-x*Math.sin(s.heading)-z*Math.cos(s.heading);
    const clear=roomAccess||openGround;
    if(clear(nx,cz))camera.position.x=nx;
    if(clear(camera.position.x,nz))camera.position.z=nz;
    orientation();dirty=true;
  }
  function update(now){
    const dt=previous?Math.min(.12,(now-previous)/1000):0;previous=now;
    if(document.hidden)return;
    if(s.walking){
      const {x,z}=camera.position;step(dt);
      people.updatePlayer(camera.position.x,camera.position.z,s.heading,Math.hypot(x-camera.position.x,z-camera.position.z));
      if(s.study)people.player.position.y=s.study.base;
    }
    const animatePeople=people.group.visible&&world.visible;
    if(animatePeople)people.update(dt);
    if(traffic.group.visible&&!detached)traffic.update(dt);
    if(scene.fog){
      const depth=s.walking?1:Math.max(1,controls.getDistance()/360);
      scene.fog.density=s.type==='clear'?.00046:({fog:.009,rain:.0033,cloud:.0007,snow:.0048})[s.type]*s.strength/depth;
    }
    weatherFx.visible=!s.study&&s.strength>0&&(s.type==='rain'||s.type==='snow');
    if(weatherFx.visible){
      elapsed+=dt;uniforms.clock.value=elapsed;uniforms.ratio.value=renderer.getPixelRatio();
      const radius=s.walking?17:Math.max(20,controls.getDistance()*.23);
      camera.getWorldDirection(aim);weatherFx.position.copy(camera.position).addScaledVector(aim,radius*.95);
      uniforms.radius.value=radius;
    }
    if((animatePeople||weatherFx.visible||(traffic.group.visible&&!detached))&&now-lastPaint>=(s.walking?30:55)){dirty=true;lastPaint=now}
  }
  const canvas=renderer.domElement;canvas.tabIndex=0;canvas.setAttribute('aria-label','校园三维视图');
  canvas.addEventListener('pointerdown',e=>{
    if(!s.walking||e.button!==0||drag)return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);canvas.focus({preventScroll:true});
  });
  canvas.addEventListener('pointermove',e=>{
    if(!s.walking||!drag||e.pointerId!==drag.id)return;
    s.heading-=(e.clientX-drag.x)*.004;pitch=T.MathUtils.clamp(pitch-(e.clientY-drag.y)*.0035,-1.565,1.37);
    drag.x=e.clientX;drag.y=e.clientY;orientation();dirty=true;
  });
  canvas.addEventListener('lostpointercapture',()=>drag=null);
  const movement=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','ShiftRight']);
  document.addEventListener('keydown',e=>{
    if(!s.walking||$('helpBox').open||e.target.matches('input,select,textarea'))return;
    if(movement.has(e.code)){keys.add(e.code);e.preventDefault()}
  });
  document.addEventListener('keyup',e=>keys.delete(e.code));
  function release(){keys.clear();drag=null;previous=0}
  window.addEventListener('blur',release);document.addEventListener('visibilitychange',release);
  for(const b of $('walkPad').querySelectorAll('button')){
    b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(b.dataset.step)});
    b.addEventListener('lostpointercapture',()=>keys.delete(b.dataset.step));
  }
  $('walkButton').onclick=()=>s.walking?leave():enter();
  $('weatherButton').onclick=()=>{
    const open=$('weatherPanel').hidden;$('weatherPanel').hidden=!open;$('weatherButton').setAttribute('aria-expanded',open);
  };
  $('weatherType').onchange=()=>{s.type=$('weatherType').value;applyWeather()};
  $('strength').oninput=()=>{s.strength=Number($('strength').value)/100;applyWeather()};
  $('showTraffic').onchange=()=>{traffic.group.visible=$('showTraffic').checked;dirty=true};
  $('showPeople').onchange=()=>{people.group.visible=$('showPeople').checked;dirty=true};
  applyWeather();return s;
}
