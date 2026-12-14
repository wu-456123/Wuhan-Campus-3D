'use strict';
let floorGroup=null,floorRevision=0;
const floorLoads=new Map();
function removeFloor(){
  if(!floorGroup)return;
  if(simulation?.study)simulation.leave();
  floorGroup.removeFromParent();
  for(const mesh of floorGroup.children){
    mesh.geometry.dispose();
    if(mesh.material!==material)mesh.material.dispose();
  }
  floorGroup=null;
}

function leaveFloor(){
  floorRevision++;
  removeFloor();
  document.body.classList.remove('floor-view');
  $('floorMode').value='outside';
  $('levelLabel').hidden=true;
}

function floorControls(b){
  const available=!!b.floors?.length;
  $('floorPanel').hidden=!available;
  $('floorLevel').replaceChildren();
  $('enterStudy').hidden=!b.floors?.some(f=>studyIndex[f.key]);
  $('enterStudy').onclick=async()=>{
    if(!studyIndex[$('floorLevel').value])$('floorLevel').value=b.floors.find(f=>studyIndex[f.key]).key;
    $('floorMode').value='rooms';await drawFloor(true);
  };
  if(!available)return;
  for(const f of b.floors)$('floorLevel').add(new Option(f.level+' 层',f.key));
  $('floorBasis').textContent=b.interiorSource+' · '+b.interiorNote;
  const ref=b.name.match(/^(1|16)号楼/);
  $('floorRef').hidden=!ref;
  if(ref)$('floorRef').href='assets/plan-'+ref[1]+'.jpg';
  $('floorMode').onchange=drawFloor;
  $('floorLevel').onchange=drawFloor;
}

async function drawFloor(enterStudy=false){
  const b=selected,mode=$('floorMode').value;
  if(!b)return;
  if(mode==='outside'){focusBuilding(b);return}
  const floor=b.floors.find(row=>row.key===$('floorLevel').value);
  if(!floor)return;
  simulation?.leave();
  const version=++floorRevision;
  $('levelLabel').hidden=false;
  $('walkButton').disabled=true;
  $('layers').hidden=true;
  $('layerToggle').setAttribute('aria-expanded','false');
  status('正在载入第 '+floor.level+' 层');
  if(!floorLoads.has(floor.key)){
    floorLoads.set(floor.key,unpack(floor.key).finally(()=>floorLoads.delete(floor.key)));
  }
  try{
    const hasSeats=mode==='rooms'&&!!studyIndex[floor.key];
    const [records]=await Promise.all([floorLoads.get(floor.key),hasSeats&&!studyFloors[floor.key]?script('study-'+floor.key):null]);
    // Requests for one floor share their decode. Each displayed mesh owns its copy.
    if(version!==floorRevision||selected!==b)return;
    removeFloor();
    const group=new T.Group();
    const base=records.find(([id])=>id==='01')[1].boundingBox.max.y;
    for(const [id,geometry] of records){
      if(mode==='frame'&&!['01','02','04','06'].includes(id))continue;
      const g=geometry.clone();
      if(enterStudy!==true&&mode==='rooms'&&(id==='03'||id==='02')){
        // Show low walls in plan and omit overhead beams above the cut.
        const pos=g.getAttribute('position'),index=g.getIndex(),indices=[];
        const cap=base+1.22;
        for(let i=0;i<index.count;i+=3){
          const a=index.getX(i),c=index.getX(i+1),d=index.getX(i+2);
          if(Math.min(pos.getY(a),pos.getY(c),pos.getY(d))<cap)indices.push(a,c,d);
        }
        g.setIndex(indices);
        for(let i=0;i<pos.count;i++)pos.setY(i,Math.min(pos.getY(i),cap));
        g.computeBoundingBox();g.computeBoundingSphere();
      }
      const m=new T.Mesh(g,material);m.castShadow=m.receiveShadow=true;
      group.add(m);
    }
    const study=hasSeats?studyFloors[floor.key]:null;
    if(study){
      studyFurniture(group,study);
      if(enterStudy===true)studyEnclosure(group,records,study);
    }
    floorGroup=group;scene.add(group);
      world.visible=false;solo.visible=false;grid.visible=false;plinth.visible=false;
    document.body.classList.add('floor-view');
    const bbox=new T.Box3().setFromObject(group),mid=bbox.getCenter(new T.Vector3());
    const dir=new T.Vector3(.20,1.40,.96).normalize();
    const d=fittedDistance(bbox,dir,1.22);
    move(mid,mid.clone().addScaledVector(dir,d));
    $('viewTitle').textContent=mode==='frame'?'梁柱结构':'楼层剖视';
    $('subTitle').textContent=b.name+' · 第 '+floor.level+' 层';
    status('第 '+floor.level+' 层 · '+b.interiorSource);
    if(study){
      const empty=study.seats.length-Math.ceil(study.seats.length/3);
      status('模拟自习 · '+empty+' 个空座 / '+study.seats.length+' 席');
      if(enterStudy===true)simulation.enter(study);
    }
    renderer.shadowMap.needsUpdate=true;dirty=true;
  }catch(err){
    if(version===floorRevision&&selected===b){
      await focusBuilding(b);
      if(selected===b)status('楼层载入失败，可重新选择剖视');
    }
  }
}
