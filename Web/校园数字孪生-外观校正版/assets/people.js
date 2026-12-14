'use strict';
function makeCampusPeople(lanes,openGround){
  const oval=new T.SphereGeometry(1,12,9),tube=new T.CylinderGeometry(.86,1,1,12);
  const white=new T.MeshLambertMaterial({color:0xffffff});
  const outfits=[0x2d7373,0xb95c46,0x47658f,0xc69c4d,0xceaaa0,0x698669,0xece6cc];
  const skins=[0xd5a285,0xce9472,0xe6b699,0xb88468];
  function rig(index,player){
    const root=new T.Group(),parts=[],legs=[],arms=[],knees=[];
    function joint(parent,x,y,z){
      const obj=new T.Group();obj.position.set(x,y,z);parent.add(obj);return obj;
    }
    function part(parent,shape,color,x,y,z,w,h,d){
      const mesh=new T.Mesh(shape,white);
      mesh.position.set(x,y,z);mesh.scale.set(w,h,d);parent.add(mesh);
      mesh.userData.tint=color;parts.push(mesh);return mesh;
    }
    const top=outfits[index%outfits.length],skin=skins[index%skins.length],pants=[0x354358,0x474952,0x545453][index%3];
    const pelvis=joint(root,0,.88,0);
    part(pelvis,oval,pants,0,.005,0,.175,.145,.119);
    part(pelvis,tube,top,0,.26,0,.207,.44,.142);
    part(pelvis,oval,top,0,.46,0,.222,.115,.143);
    if(!player){
      part(pelvis,tube,skin,0,.571,0,.076,.14,.077);
      part(pelvis,oval,skin,0,.745,.009,.119,.16,.111);
      part(pelvis,oval,0x352f30,0,.815,-.012,.124,.109,.115);
      part(pelvis,oval,skin,0,.733,.114,.024,.027,.018);
      for(const side of [-1,1])part(pelvis,oval,0x352f30,side*.045,.755,.109,.013,.009,.007);
      if(index%3===1)part(pelvis,oval,0x352f30,0,.74,-.105,.074,.093,.08);
      part(pelvis,oval,0x344859,0,.285,-.152,.151,.217,.086);
      for(const side of [-1,1])part(pelvis,oval,0x394958,side*.128,.37,.103,.026,.142,.025);
    }
    for(const side of [-1,1]){
      const hip=joint(pelvis,side*.095,-.005,0),knee=joint(hip,0,-.405,0);
      legs.push(hip);knees.push(knee);
      part(hip,tube,pants,0,-.192,0,.082,.408,.086);
      part(knee,tube,pants,0,-.169,0,.065,.354,.064);
      part(knee,oval,0xe6ebde,0,-.353,.048,.072,.056,.134);
      part(knee,oval,0x596061,0,-.39,.052,.075,.018,.138);
      const shoulder=joint(pelvis,side*.208,.45,0);
      arms.push(shoulder);shoulder.rotation.z=side*.085;
      part(shoulder,oval,top,0,-.125,0,.074,.172,.071);
      const elbow=joint(shoulder,0,-.266,0);elbow.rotation.x=-.25;
      part(elbow,tube,top,0,-.108,0,.050,.23,.050);
      part(elbow,oval,skin,0,-.253,.004,.041,.064,.043);
    }
    return {root,pelvis,parts,legs,knees,arms};
  }
  function pose(actor,phase,amount){
    const stride=Math.sin(phase)*amount;
    for(let i=0;i<2;i++){
      const swing=i===0?stride:-stride;
      actor.legs[i].rotation.x=swing*.49;
      actor.knees[i].rotation.x=Math.max(0,-swing)*.59;
      actor.arms[i].rotation.x=-swing*.47-.09;
    }
    actor.pelvis.position.y=.862+.018*Math.abs(stride);
  }
  // Keep only contiguous, walkable stretches outside the vehicle lanes.
  const paths=[];
  for(const lane of lanes){
    const side=new T.Vector2(-lane.direction.y,lane.direction.x);
    const origin=lane.start.clone().addScaledVector(side,lane.width*.28+1.05);
    let start=null;
    for(let d=0;d<=lane.length+1;d++){
      const x=origin.x+d*lane.direction.x,z=origin.y+d*lane.direction.y;
      const valid=d<=lane.length&&openGround(x,z);
      if(valid&&start===null)start=d;
      if(!valid&&start!==null){
        if(d-start>=18)paths.push({origin:origin.clone().addScaledVector(lane.direction,start),dir:lane.direction,length:d-start-1});
        start=null;
      }
    }
  }
  function gateDistance(p){
    const d=T.MathUtils.clamp((50-p.origin.x)*p.dir.x+(330-p.origin.y)*p.dir.y,0,p.length);
    return Math.hypot(p.origin.x+d*p.dir.x-50,p.origin.y+d*p.dir.y-330);
  }
  paths.sort((a,b)=>gateDistance(a)-gateDistance(b));
  const group=new T.Group(),crowd=[],batches=new Map(),tmp=new T.Color();
  const count=paths.length?36:0;
  for(let i=0;i<count;i++){
    const path=i<3?paths[0]:paths[1+((i*17)%(Math.max(1,paths.length-1)))]||paths[0];
    const actor=rig(i,false),height=.93+(i%6)*.026;
    actor.root.scale.setScalar(height);
    const distance=i<3?Math.min(path.length*.83,[8,14,20][i]):path.length*(.15+.7*((i*.618)%1));
    crowd.push({actor,path,distance,sign:i%2?-1:1,speed:.87+(i%8)*.073,phase:i,wait:0});
    for(const mesh of actor.parts){
      if(!batches.has(mesh.geometry))batches.set(mesh.geometry,[]);
      batches.get(mesh.geometry).push(mesh);
    }
  }
  for(const [geom,parts] of batches){
    const batch=new T.InstancedMesh(geom,white,parts.length);
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage);batch.frustumCulled=false;
    parts.forEach((m,i)=>batch.setColorAt(i,tmp.setHex(m.userData.tint)));
    group.add(batch);batch.userData.parts=parts;
  }
  world.add(group);
  const player=rig(0,true);
  for(const mesh of player.parts){
    mesh.material=new T.MeshLambertMaterial({color:mesh.userData.tint});
  }
  world.add(player.root);player.root.visible=false;
  const entry=paths[0];
  function update(dt){
    for(const p of crowd){
      if(p.wait>0)p.wait-=dt;
      else{
        p.distance+=dt*p.speed*p.sign;p.phase+=dt*p.speed*5;
        if(p.distance<=0||p.distance>=p.path.length){
          p.distance=T.MathUtils.clamp(p.distance,0,p.path.length);
          p.sign*=-1;p.wait=.45+(p.speed-.8)*2;
        }
      }
      const {origin,dir}=p.path;
      p.actor.root.position.set(origin.x+dir.x*p.distance,.055,origin.y+dir.y*p.distance);
      p.actor.root.rotation.y=Math.atan2(p.sign*dir.x,p.sign*dir.y);
      pose(p.actor,p.phase,p.wait>0?0:1);p.actor.root.updateMatrixWorld(true);
    }
    for(const b of group.children){b.userData.parts.forEach((m,i)=>b.setMatrixAt(i,m.matrixWorld));b.instanceMatrix.needsUpdate=true}
  }
  let phase=0;
  function updatePlayer(x,z,yaw,travel){
    phase+=travel*4.3;
    player.root.position.set(x+.14*Math.sin(yaw),.055,z+.14*Math.cos(yaw));
    player.root.rotation.y=yaw+Math.PI;
    pose(player,phase,travel>.00001?.95:0);
  }
  update(0);
  return {group,crowd,player:player.root,entry,update,updatePlayer};
}
