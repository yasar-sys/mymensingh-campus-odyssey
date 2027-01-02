import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
/* Native Three.js enhancements; no second renderer or animation loop. */
export function createGroundIK(T, root) {
  const chains = ['Left', 'Right'].map(side => [['Thigh','UpLeg'], ['Shin','Leg'], ['Foot','Foot']].map(([n, m]) => { let hit = root.getObjectByName(side + n); if (!hit) root.traverse(o => { if (!hit && o.isBone && new RegExp(side + m + '(_?\\d+)?$').test(o.name)) hit = o; }); return hit; })).filter(c => c.every(b => b?.isBone));
  const p = new T.Vector3(), end = new T.Vector3(), target = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), q = new T.Quaternion(), world = new T.Quaternion(), inverse = new T.Quaternion();
  return floor => {
    root.updateMatrixWorld(true);
    for (const chain of chains) {
      const foot = chain[2]; foot.getWorldPosition(end);
      if (end.y > floor + .2) continue; // leave the swing phase untouched
      target.copy(end); target.y = floor + .075;
      for (let pass = 0; pass < 3; pass++) for (const joint of [chain[1], chain[0]]) {
        joint.getWorldPosition(p); foot.getWorldPosition(end); a.copy(end).sub(p).normalize(); b.copy(target).sub(p).normalize();
        q.setFromUnitVectors(a, b); joint.getWorldQuaternion(world); world.premultiply(q);
        joint.parent.getWorldQuaternion(inverse).invert(); joint.quaternion.copy(inverse.multiply(world)); joint.updateWorldMatrix(false, true);
      }
    }
  };
}
export function installPresentation(T, {out, cam, ctl, R, go, getMode, getScene, getPlayer, getQuality, getTime, setTime, buildings}) {
  const style = document.createElement('style'); style.textContent = `
  #visual-controls{display:flex;gap:6px;margin-top:8px}#visual-controls button{flex:1}
  #campus-hud{position:fixed;left:calc(12px + env(safe-area-inset-left,0px));top:calc(126px + env(safe-area-inset-top,0px));z-index:4;background:#112a32e8;border:1px solid #ffffff35;border-radius:14px;padding:12px 16px;color:#eaf2e9;pointer-events:none;font:12px/1.7 system-ui;max-width:220px;box-sizing:border-box}
  #campus-hud strong{font-size:11px;letter-spacing:.16em;color:#ebc995}#campus-hud [data-hud-state]{display:block}#campus-hud[hidden]{display:none}
  @media(max-width:699px){#campus-hud{top:calc(114px + env(safe-area-inset-top,0px));font-size:10px;max-width:190px;padding:8px 10px}}
  @media(max-height:500px){#campus-hud{top:calc(90px + env(safe-area-inset-top,0px));font-size:10px;padding:6px 10px}}
  `; document.head.append(style);
  const hud = document.createElement('aside'); hud.id = 'campus-hud'; hud.setAttribute('aria-label', 'Campus HUD');
  hud.innerHTML = '<strong>MEC / CAMPUS EXPLORER</strong><span data-hud-state></span><span data-hud-location></span><span data-hud-detail></span>'; document.body.append(hud);
  const controls = document.createElement('div'); controls.id = 'visual-controls'; document.getElementById('menu').prepend(controls);
  const viewButton = document.createElement('button'); viewButton.textContent = 'Diorama'; viewButton.setAttribute('aria-pressed', 'true'); controls.append(viewButton);
  const hudButton = document.createElement('button'); hudButton.textContent = 'HUD'; hudButton.setAttribute('aria-pressed', 'true'); controls.append(hudButton);
  hudButton.onclick = () => {hud.hidden = !hud.hidden; hudButton.setAttribute('aria-pressed', String(!hud.hidden));};
  let diorama = false, saved = null, elapsed = 0;
  const namesButton=document.getElementById('names');
  const setNames=value=>{namesButton.classList.toggle('on',value);out.traverse(o=>{if(o.isSprite)o.visible=value;});};
  const pmrem=new T.PMREMGenerator(R), room=new RoomEnvironment(), lighting=pmrem.fromScene(room,.04);out.environment=lighting.texture;room.dispose();pmrem.dispose();
  const fit=()=>{const scale=Math.max(1,1.05/cam.aspect);cam.position.set(235*scale,265*scale,255*scale);ctl.target.set(0,0,-15);ctl.update();};
  addEventListener('resize',()=>{if(diorama)fit();});
  function enter() {
    if (getScene() !== out || getMode() !== 'orbit') go('Aerial', true);
    if (!diorama) saved = {position:cam.position.clone(), target:ctl.target.clone(), fov:cam.fov, near:cam.near, time:getTime(), names:namesButton.classList.contains('on')};
    diorama = true; setTime(17.5); cam.fov = 32;cam.near=1; fit();cam.updateProjectionMatrix();ctl.autoRotate=false;setNames(false);
    viewButton.classList.add('on'); viewButton.setAttribute('aria-pressed','true');
  }
  function leave(restore = true) {
    diorama = false;cam.near=saved?.near||.3;cam.updateProjectionMatrix();if(saved)setNames(saved.names); if (restore && saved) {cam.position.copy(saved.position);ctl.target.copy(saved.target);cam.fov=saved.fov;setTime(saved.time);cam.updateProjectionMatrix();ctl.update();}
    viewButton.classList.remove('on'); viewButton.setAttribute('aria-pressed','false');
  }
  viewButton.onclick = () => diorama ? leave() : enter();
  // Beveled concrete roof caps plus brushed metal tank ribs, batched across buildings.
  const caps = [], ribs = [], object = new T.Object3D();
  for (const building of buildings) {
    building.geometry.computeBoundingBox(); const bounds = building.geometry.boundingBox, w=bounds.max.x-bounds.min.x,d=bounds.max.z-bounds.min.z,h=bounds.max.y-bounds.min.y;
    building.updateMatrixWorld(true);
    for (const z of [-d/2,d/2]) {object.position.set(0,h/2+.8,z);object.rotation.set(0,0,0);object.scale.set(w+.7,.22,.32);object.updateMatrix();caps.push(building.matrixWorld.clone().multiply(object.matrix));}
    for (let i=0;i<3;i++) for (let band=0;band<3;band++) {object.position.set(-w/4+i*2.1,h/2+1.25+band*.6,-d/4);object.rotation.set(0,0,0);object.scale.set(1.72,.045,1.72);object.updateMatrix();ribs.push(building.matrixWorld.clone().multiply(object.matrix));}
  }
  // Bevels use an extruded eight-sided profile.
  const shape=new T.Shape(); [[-.5,-.36],[-.36,-.5],[.36,-.5],[.5,-.36],[.5,.36],[.36,.5],[-.36,.5],[-.5,.36]].forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));shape.closePath();
  const bevelGeo=new T.ExtrudeGeometry(shape,{depth:1,bevelEnabled:true,bevelSegments:1,steps:1,bevelSize:.025,bevelThickness:.025});bevelGeo.translate(0,0,-.5);
  const metalGeo=new T.CylinderGeometry(.5,.5,1,16);metalGeo.computeTangents();
  const metal=new T.MeshPhysicalMaterial({color:'#87969a',metalness:.85,roughness:.34,anisotropy:.75,anisotropyRotation:Math.PI/2});
  const concrete=new T.MeshStandardMaterial({color:'#d5cebe',roughness:.85});
  const capsMesh = new T.InstancedMesh(bevelGeo, concrete, caps.length), ribsMesh = new T.InstancedMesh(metalGeo, metal, ribs.length);
  caps.forEach((m,i)=>capsMesh.setMatrixAt(i,m));ribs.forEach((m,i)=>ribsMesh.setMatrixAt(i,m));capsMesh.computeBoundingSphere();ribsMesh.computeBoundingSphere();out.add(capsMesh,ribsMesh);
  out.traverse(o=>{if(o.isMesh&&(/Plane|Shape|Circle/.test(o.geometry.type))&&o.rotation.x< -1){for(const m of Array.isArray(o.material)?o.material:[o.material]){m.polygonOffset=true;m.polygonOffsetFactor=-1;m.polygonOffsetUnits=-1;}}});
  enter();
  const state=hud.querySelector('[data-hud-state]'), location=hud.querySelector('[data-hud-location]'), detail=hud.querySelector('[data-hud-detail]');
  let compass=0;
  return { update(dt) {
    if (diorama && (getMode() !== 'orbit' || getScene() !== out || cam.fov !== 32)) leave(false);
    elapsed += dt; if (elapsed < .25) return; elapsed=0;
    const player=getPlayer(), direction=new T.Vector3();cam.getWorldDirection(direction);compass=(Math.atan2(direction.x,-direction.z)*180/Math.PI+360)%360;
    state.textContent=(diorama?'ARCHITECTURAL DIORAMA':getMode().toUpperCase())+' · '+['LOW','MEDIUM','HIGH'][getQuality()];
    location.textContent=`${getScene() === out ? 'Campus' : getScene().name || 'Interior'} · ${Math.round(compass)}°`;
    detail.textContent=getMode()==='walk'?`X ${player.x.toFixed(1)} · Z ${player.z.toFixed(1)}`:`Altitude ${Math.round(cam.position.y)} m · ${Number(getTime()).toFixed(1)} h`;
  }};
}
