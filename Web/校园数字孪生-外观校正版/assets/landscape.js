'use strict';
// Outdoor furnishings follow the existing Three.js road network and mapped plot boundaries.
function buildCampusLandscape(){
  let seed=19075;
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const geometry={box:new T.BoxGeometry(1,1,1),foliage:new T.IcosahedronGeometry(1,1),trunk:new T.CylinderGeometry(.42,.53,1,8),ring:new T.TorusGeometry(1,.034,6,24)};
  const batches=new Map(),pose=new T.Object3D(),color=new T.Color();
  const obstacles=[],plots=new Map(D.buildings.filter(b=>b.mapped).map(b=>[b.name,b]));
  const solids=D.buildings.filter(b=>b.mapped&&!b.area&&b.lo[1]<3);
  const occupied=D.instances.flatMap(def=>def.matrices.map(m=>[m[12],m[14],def.layer==='lamp'?.48:1.05]));
  const roads=campusRoads.edges.map(([a,b,width])=>{
    const [x,z]=campusRoads.nodes[a],[xx,zz]=campusRoads.nodes[b],len=Math.hypot(xx-x,zz-z);
    return {x,z,len,dx:(xx-x)/len,dz:(zz-z)/len,width};
  });
  const wet=(x,z)=>campusRoads.water.some(poly=>{
    let inside=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){
      const [a,b]=poly[i],[c,d]=poly[j];if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)inside=!inside;
    }return inside;
  });
  const venues=D.buildings.filter(b=>b.area&&/球场|体育场|运动场|停车场|轮滑/.test(b.name));
  function overlaps(b,x,z,r){return x+r>b.lo[0]&&x-r<b.hi[0]&&z+r>b.lo[2]&&z-r<b.hi[2]}
  function room(x,z,r){
    if(solids.some(b=>overlaps(b,x,z,r))||venues.some(b=>overlaps(b,x,z,r))||wet(x,z))return false;
    if(occupied.some(([a,b,s])=>Math.abs(a-x)<r+s&&Math.abs(b-z)<r+s))return false;
    return !roads.some(e=>{
      const t=Math.max(0,Math.min(e.len,(x-e.x)*e.dx+(z-e.z)*e.dz));
      return Math.hypot(x-e.x-t*e.dx,z-e.z-t*e.dz)<e.width*.5+r;
    });
  }
  function part(shape,x,y,z,w,h,d,paint,yaw=0,rx=0,plant=false){
    const key=(plant?'plant':'built')+shape;
    if(!batches.has(key))batches.set(key,{items:[],shape,plant});
    pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.rotation.set(rx,yaw,0,'YXZ');pose.updateMatrix();
    batches.get(key).items.push([pose.matrix.clone(),paint]);
  }
  function solid(x,z,w,d,plant=false){obstacles.push([x,z,w*.5+.16,d*.5+.16,plant])}
  const greens=[0x487b58,0x618553,0x7b995e,0x839e62];
  function tree(x,z,k){
    part('trunk',x,1.7*k,z,.45*k,3.4*k,.45*k,0x78644f,0,0,true);
    const tint=greens[Math.floor(random()*greens.length)];
    for(let i=0;i<4;i++){
      const a=i*2.25+random()*.35,r=i===3?0:k*.8;
      part('foliage',x+Math.cos(a)*r,(i===3?4.95:3.8+random()*.46)*k,z+Math.sin(a)*r,1.55*k,1.58*k,1.48*k,tint,a,0,true);
    }
    solid(x,z,.4*k,.4*k,true);occupied.push([x,z,1.4*k]);
  }
  function bed(x,z,alongX,flower=false){
    const w=alongX?5.8:1.05,d=alongX?1.05:5.8;
    part('box',x,.18,z,w,.32,d,0xb4ada0,0,0,true);
    for(let n=-2;n<=2;n++){
      const xx=x+(alongX?n*1.06:0),zz=z+(alongX?0:n*1.06);
      part('foliage',xx,.48,zz,alongX?.76:.53,.42,alongX?.54:.74,greens[(n+2)%4],0,0,true);
      if(flower)for(let j=0;j<5;j++)part('foliage',xx+(random()-.5)*.72,.78+random()*.1,zz+(random()-.5)*.66,.12,.095,.12,j%2?0xe7b45c:0xe4a3a0,0,0,true);
    }
    occupied.push([x,z,2.6]);solid(x,z,w,d,true);
  }
  function bench(x,z,alongX){
    const yaw=alongX?0:Math.PI/2;
    for(const s of [-.68,.68])part('box',x+(alongX?s:0),.27,z+(alongX?0:s),.11,.50,.45,0x425b5b,yaw);
    for(let i=-1;i<=1;i++)part('box',x+(alongX?0:i*.15),.53,z+(alongX?i*.15:0),1.86,.09,.13,0xb58858,yaw);
    part('box',x+(alongX?0:-.22),.87,z+(alongX?-.22:0),1.86,.28,.08,0xa67c54,yaw);
    occupied.push([x,z,1.05]);solid(x,z,alongX?1.86:.5,alongX?.5:1.86);
  }
  function clearStrip(x,z,alongX,r){return [-r,0,r].every(t=>room(x+(alongX?t:0),z+(alongX?0:t),.68))}
  // The sidewalk remains clear between the kerb and the planting/furniture strip.
  for(const e of roads){
    const alongX=Math.abs(e.dx)>.5;
    for(let t=10;t<e.len-9;t+=15.5){
      for(const side of [-1,1]){
        const offset=e.width*.5+4.25+random()*.6;
        const x=e.x+e.dx*t-e.dz*offset*side,z=e.z+e.dz*t+e.dx*offset*side;
        const n=Math.floor(t/15.5);
        if(n%5===2&&clearStrip(x,z,alongX,1.05))bench(x,z,alongX);
        else if(n%3===1&&clearStrip(x,z,alongX,2.85))bed(x,z,alongX,n%2===1);
        else if(room(x,z,1.85))tree(x,z,.85+random()*.33);
      }
    }
    if(e.width>=5.2&&e.len>23){
      for(const t of [3.9,e.len-3.9])for(let j=-2;j<=2;j++){
        const shift=j*e.width*.158;
        part('box',e.x+e.dx*t-e.dz*shift,.004,e.z+e.dz*t+e.dx*shift,alongX?1.8:e.width*.084,.012,alongX?e.width*.084:1.8,0xe6e5cd);
      }
      for(let t=11;t<e.len-9;t+=8)part('box',e.x+e.dx*t,.001,e.z+e.dz*t,alongX?2.7:.095,.011,alongX?.095:2.7,0xd7cd9c);
    }
  }
  for(const name of ['晨光湖广场','桃园广场','学府广场','金色广场','红烛园','静思园军事文化展区','植物园','楚风园','健源体育文化广场','琴湖天地','长河港湾']){
    const b=plots.get(name);if(!b)continue;
    const w=b.hi[0]-b.lo[0],d=b.hi[2]-b.lo[2],cx=(b.lo[0]+b.hi[0])/2,cz=(b.lo[2]+b.hi[2])/2;
    const alongX=w>d;const length=Math.max(w,d)*.82,offset=Math.min(w,d)*.31;
    for(let t=-length/2+2;t<=length/2-2;t+=7.6)for(const side of [-1,1]){
      const x=cx+(alongX?t:side*offset),z=cz+(alongX?side*offset:t);
      if(name==='桃园广场'&&Math.hypot((x-cx)/(w*.5),(z-cz)/(d*.5))>.9)continue;
      const row=Math.floor((t+length/2)/7.6)%4;
      if(row===1&&clearStrip(x,z,alongX,1.1))bench(x,z,alongX);
      else if(row===2&&room(x,z,1.9))tree(x,z,1.1);
      else if(clearStrip(x,z,alongX,2.9))bed(x,z,alongX,true);
    }
  }
  const farm=plots.get('智汇农场');
  if(farm)for(let x=farm.lo[0]+12;x<farm.hi[0]-12;x+=22)for(let z=farm.lo[2]+5;z<farm.hi[2]-3;z+=3.4){
    if(![-8,0,8].every(t=>room(x+t,z,1.0)))continue;
    part('box',x,.10,z,17,.22,1.86,0x886e51,0,0,true);
    for(let j=-7;j<=7;j+=1.65)part('foliage',x+j,.38,z,.88,.43,.65,greens[Math.floor(random()*4)],0,0,true);
  }
  for(const name of ['晨光体育场','健源体育场']){
    const b=plots.get(name),w=b.hi[0]-b.lo[0],d=b.hi[2]-b.lo[2],x=b.lo[0]+w*.5,z=b.lo[2]+d*.5;
    const half=d*.33;
    for(let i=0;i<12;i++){
      part('box',x,.105,z-half+(i+.5)*half/6,w*.596,.014,half/6-.01,i%2?0x83ac76:0x739c68);
    }
    part('ring',x,.143,z,6.5,6.5,.23,0xf3edce,0,Math.PI/2);
    for(const sign of [-1,1]){
      const end=z+sign*half;
      for(const side of [-1,1]){
        part('box',x+side*3.5,1.28,end,.11,2.35,.12,0xf2efe0);
        part('box',x+side*3.5,.99,end+sign*.75,.09,1.7,.09,0xe7e8d8);
      }
      part('box',x,2.43,end,7.11,.12,.13,0xf4f2df);
      for(let j=-7;j<=7;j++)part('box',x+j*.50,.98,end+sign*.78,.025,1.67,.026,0xd4d8cc);
      for(let j=0;j<5;j++)part('box',x,.19+j*.39,end+sign*.78,7.03,.025,.026,0xd4d8cc);
    }
  }
  for(const name of ['东区篮球场','健源篮球场','筑美篮球场','江汉篮球场','问天篮球场']){
    const b=plots.get(name),w=b.hi[0]-b.lo[0],d=b.hi[2]-b.lo[2];
    for(const frac of [.28,.72])for(const end of [.10,.90]){
      const x=b.lo[0]+w*frac,z=b.lo[2]+d*end,s=end<.5?1:-1;
      part('trunk',x,1.65,z-s*.85,.15,3.15,.15,0x496e71);
      part('box',x,3.28,z-s*.46,.10,.11,.86,0x496e71);
      part('box',x,3.49,z,1.72,.99,.075,0xd7e5dc);
      part('ring',x,3.03,z+s*.29,.235,.235,.42,0xbf6c41,0,Math.PI/2);
      solid(x,z-s*.85,.19,.19);
    }
  }
  for(const {items,shape,plant} of batches.values()){
    const mesh=new T.InstancedMesh(geometry[shape],new T.MeshLambertMaterial(),items.length);
    items.forEach(([matrix,col],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color.setHex(col))});
    mesh.castShadow=true;mesh.receiveShadow=true;mesh.computeBoundingSphere();(plant?green:world).add(mesh);
  }
  return (x,z)=>obstacles.some(([a,b,r,s,plant])=>(!plant||green.visible)&&Math.abs(x-a)<r&&Math.abs(z-b)<s);
}
