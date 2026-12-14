'use strict';
function studyAccess(data){
  const bytes=atob(data.mask),[ox,oz]=data.origin;
  return (x,z)=>{
    const u=Math.round((x-ox)*4),v=Math.round((z-oz)*4),i=v*data.w+u;
    return u>=0&&u<data.w&&v>=0&&v<data.h&&!!(bytes.charCodeAt(i>>3)&(1<<(i&7)));
  };
}
function studyEnclosure(group,records,data){
  const slab=records.find(([id])=>id==='01')[1];
  const rim=records.find(([id])=>id==='06')?.[1];
  const beams=records.find(([id])=>id==='02')?.[1];
  const height=T.MathUtils.clamp((beams?.boundingBox.max.y||data.base+3.1)-data.base,2.7,5.5);
  const ceiling=new T.Mesh(slab.clone(),new T.MeshBasicMaterial({color:0xe9e6d9,side:T.DoubleSide}));
  ceiling.position.y=height+.11;group.add(ceiling);
  if(!rim)return;
  const g=rim.clone(),v=g.getAttribute('position'),bottom=rim.boundingBox.min.y;
  for(let i=0;i<v.count;i++)v.setY(i,data.base+(v.getY(i)-bottom)/Math.max(.01,rim.boundingBox.max.y-bottom)*height);
  g.computeBoundingBox();g.computeBoundingSphere();
  group.add(new T.Mesh(g,new T.MeshLambertMaterial({color:0xb4d0d3,transparent:true,opacity:.42,depthWrite:false,side:T.DoubleSide})));
}
function studyFurniture(group,data){
  const boxes=[],rounds=[],pose=new T.Object3D(),hues=[0x356f72,0xbc7664,0x536b87,0xc9a775,0x687d5c];
  let index=0;
  for(const [x,seat,z,yaw,extra] of data.seats){
    const anchor=new T.Object3D();anchor.position.set(x,seat,z);anchor.rotation.y=yaw;anchor.updateMatrix();
    function part(batch,col,u,v,w,sx,sy,sz,tilt=0,turn=0){
      pose.position.set(u,v,w);pose.rotation.set(tilt,turn,0);pose.scale.set(sx,sy,sz);pose.updateMatrix();
      batch.push([new T.Matrix4().multiplyMatrices(anchor.matrix,pose.matrix),col]);
    }
    if(extra){
      part(boxes,0xb99266,0,.285,.55,1.2,.074,.55);
      for(const side of [-1,1]){
        for(const dz of [-.20,.20])part(boxes,0x556769,side*.52,-.08,.55+dz,.045,.70,.045);
        for(const dz of [-.13,.13])part(boxes,0x546565,side*.14,-.25,dz,.035,.45,.035);
      }
      part(boxes,0x507875,0,-.031,0,.38,.062,.38);part(boxes,0x507875,0,.13,-.17,.38,.34,.045);
    }
    const i=index++;if(i%3!==0)continue;
    const shirt=hues[i%hues.length],skin=[0xdcb095,0xc89b7d,0xe4b99c][Math.floor(i/3)%3];
    const pants=0x3f4b5a,writing=i%2===0;
    part(rounds,shirt,0,.31,.02,.195,.335,.126,.12);
    part(rounds,skin,0,.718,.075,.116,.15,.11,.21);
    part(rounds,0x352e2d,0,.787,.057,.12,.105,.115,.18);
    part(rounds,skin,0,.706,.18,.025,.028,.019);
    for(const s of [-1,1]){
      part(rounds,pants,s*.094,.055,.135,.081,.074,.195);
      part(rounds,pants,s*.094,-.157,.275,.062,.213,.060);
      part(rounds,0xdddcd2,s*.094,-.39,.31,.074,.057,.118);
      part(rounds,shirt,s*.177,.395,.105,.065,.166,.069,-.49);
      part(rounds,shirt,s*.18,.304,.242,.05,.052,.128);
      part(rounds,skin,s*.16,.33,.363,.043,.036,.063);
      part(boxes,0xf1ecda,s*.084,.337,.49,.167,.014,.19,writing?0:-.17,s*.04);
    }
    if(writing)part(boxes,0x345563,.135,.362,.40,.012,.012,.115,0,.27);
  }
  for(const [parts,shape] of [[boxes,new T.BoxGeometry(1,1,1)],[rounds,new T.SphereGeometry(1,10,8)]]){
    if(!parts.length){shape.dispose();continue}
    const mesh=new T.InstancedMesh(shape,new T.MeshLambertMaterial(),parts.length),color=new T.Color();
    parts.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,color.setHex(c))});mesh.computeBoundingSphere();group.add(mesh);
  }
}
