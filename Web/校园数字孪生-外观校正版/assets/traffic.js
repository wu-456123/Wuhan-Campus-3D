// Directed lanes follow the centre lines extracted from the Blender road surfaces.
function makeCampusTraffic(){
  const graph=window.campusRoads, nodes=graph.nodes.map(([x,z])=>new T.Vector2(x,z));
  const choices=nodes.map(()=>[]), lanes=[], group=new T.Group(),cars=[], reservations=new Map();
  const random=(a,b)=>a+(b-a)*Math.random(), count=24;
  for(const [i,j,width] of graph.edges){
    for(const [a,b] of [[i,j],[j,i]]){
      const direction=nodes[b].clone().sub(nodes[a]).normalize();
      const side=new T.Vector2(-direction.y,direction.x).multiplyScalar(width*.24);
      const start=nodes[a].clone().add(side).addScaledVector(direction,4.2);
      const end=nodes[b].clone().add(side).addScaledVector(direction,-4.2);
      const lane={a,b,width,start,end,direction,length:start.distanceTo(end)};
      choices[a].push(lane);lanes.push(lane);
    }
  }
  // Vehicles share body, glass, lamps and wheel geometry across the entire network.
  const cube=new T.BoxGeometry(1,1,1), tyre=new T.CylinderGeometry(1,1,1,12);tyre.rotateZ(Math.PI/2);
  const paint=[0x547f90,0xb46046,0xece8d8,0x546c68,0x9bafaf,0x365673,0xa3936d,0x793e42];
  const parts=[],makePart=(geometry,color,offset,scale,emissive=false)=>{
    const mat=emissive?new T.MeshBasicMaterial({color}):new T.MeshStandardMaterial({color,roughness:.54});
    const m=new T.InstancedMesh(geometry,mat,count);m.instanceMatrix.setUsage(T.DynamicDrawUsage);m.frustumCulled=false;
    group.add(m);parts.push({m,offset,scale});return m;
  };
  const body=makePart(cube,0xffffff,[0,.66,0],[1.73,.58,3.98]);
  const glass=makePart(cube,0x365763,[0,1.13,-.16],[1.49,.56,2.05]);
  const roof=makePart(cube,0xffffff,[0,1.43,-.18],[1.52,.10,1.91]);
  for(const x of [-.83,.83])for(const z of [-1.28,1.25])makePart(tyre,0x292d2e,[x,.35,z],[.22,.34,.34]);
  for(const x of [-.57,.57]){
    makePart(cube,0xffe5b2,[x,.74,2.0],[.42,.18,.04],true);
    makePart(cube,0xc34534,[x,.75,-2.0],[.42,.15,.04],true);
  }
  world.add(group);
  const shuffled=lanes.slice();
  for(let i=shuffled.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[shuffled[i],shuffled[j]]=[shuffled[j],shuffled[i]]}
  for(let i=0;i<count;i++){
    const lane=shuffled[i],fraction=random(.16,.83);
    const car={lane,s:fraction*lane.length,speed:random(2,4),goal:random(3.2,6.5),timer:random(2,8),wait:0,
      pos:lane.start.clone().lerp(lane.end,fraction),dir:lane.direction.clone(),turn:null,length:random(.93,1.10)};
    const color=new T.Color(paint[i%paint.length]);body.setColorAt(i,color);roof.setColorAt(i,color);
    cars.push(car);
  }
  const pose=new T.Object3D(),local=new T.Matrix4(),composed=new T.Matrix4(),identity=new T.Quaternion();
  const offsets=parts.map(p=>local.compose(new T.Vector3(...p.offset),identity,new T.Vector3(...p.scale)).clone());
  function draw(){
    for(const [i,car] of cars.entries()){
      pose.position.set(car.pos.x,-.035,car.pos.y);pose.rotation.y=Math.atan2(car.dir.x,car.dir.y);pose.scale.z=car.length;pose.updateMatrix();
      parts.forEach(({m},j)=>m.setMatrixAt(i,composed.multiplyMatrices(pose.matrix,offsets[j])));
    }
    parts.forEach(({m})=>m.instanceMatrix.needsUpdate=true);
  }
  function startTurn(car){
    const lane=car.lane,options=choices[lane.b].filter(option=>option.b!==lane.a);
    const next=options[Math.floor(Math.random()*options.length)];
    const curve=new T.CubicBezierCurve(lane.end,lane.end.clone().addScaledVector(lane.direction,3.2),
      next.start.clone().addScaledVector(next.direction,-3.2),next.start);
    car.turn={curve,next,d:0,length:curve.getLength()};
  }
  function update(dt){
    if(!group.visible||detached)return;
    for(const car of cars){
      if(car.turn){
        const t=car.turn;t.d+=Math.min(car.goal,3.5)*dt;
        const f=Math.min(1,t.d/t.length);t.curve.getPointAt(f,car.pos);t.curve.getTangentAt(f,car.dir);
        if(f>=1){reservations.delete(car.lane.b);car.lane=t.next;car.s=0;car.turn=null;car.speed=2.3}
        continue;
      }
      const lane=car.lane,remaining=lane.length-car.s;
      car.timer-=dt;
      if(car.timer<=0){car.goal=random(3.2,6.6);car.timer=random(4,11)}
      let cap=car.goal;
      for(const other of cars){
        if(other!==car&&other.lane===lane&&other.s>car.s)cap=Math.min(cap,Math.max(0,(other.s-car.s-5.1)*.75));
      }
      const owner=reservations.get(lane.b);
      if(remaining<11){
        if(!owner){reservations.set(lane.b,car);car.wait=Math.random()<.35?random(.45,2.2):0}
        if(reservations.get(lane.b)!==car)cap=Math.min(cap,Math.max(0,(remaining-2)*.9));
        else if(car.wait>0&&remaining<1.6){car.wait=Math.max(0,car.wait-dt);cap=0}
      }
      car.speed=T.MathUtils.damp(car.speed,cap,cap<car.speed?5:1.4,dt);
      car.s=Math.min(lane.length,car.s+car.speed*dt);
      car.pos.copy(lane.start).addScaledVector(lane.direction,car.s);car.dir.copy(lane.direction);
      if(car.s>=lane.length-.025&&reservations.get(lane.b)===car&&car.wait<=0)startTurn(car);
    }
    draw();
  }
  draw();return {group,cars,lanes,update};
}
