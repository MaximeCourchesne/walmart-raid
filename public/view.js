const view={yaw:0,pitch:.52,zoom:6.5,offset:0};
function resetCamera() {
  Object.assign(view,{yaw:0,pitch:.52,zoom:6.5,offset:0});
}
const surface=renderer.domElement;
surface.onpointerdown=e=>surface.setPointerCapture(e.pointerId);
surface.onpointermove=e=>{
  if(!surface.hasPointerCapture(e.pointerId)) return;
  view.yaw-=e.movementX*.006;
  view.pitch=clamp(view.pitch+e.movementY*.005,.36,1.1);
};
surface.onwheel=e=>view.zoom=clamp(view.zoom+e.deltaY*.005,3.6,7.3);
function rotateInput(v) {
  const a=Math.cos(view.yaw+view.offset),b=Math.sin(view.yaw+view.offset);
  return {x:v.x*a+v.y*b,y:v.y*a-v.x*b,run:v.run};
}
const playerTarget=new T.Vector3();
function follow(p,raid,dt) {
  // Swing to the nearer side of the fight as the opponents close in.
  const foe=raid.duel?.guard;
  const weight=foe?clamp((84-distance(p,foe))/52,0,1):0;
  let desired=0;
  if(weight) {
    const axis=Math.atan2(foe.x-p.x,foe.y-p.y)+Math.PI/2-view.yaw;
    const diff=axis-view.offset;
    desired=weight*(view.offset+.5*Math.atan2(Math.sin(diff*2),Math.cos(diff*2)));
  }
  view.offset+=(desired-view.offset)*(1-Math.exp(-dt*6));
  const x=wx(p.x)+(foe?weight*(foe.x-p.x)*unit*.5:0);
  const z=wz(p.y)+(foe?weight*(foe.y-p.y)*unit*.5:0);
  const a=Math.sin(view.yaw+view.offset),b=Math.cos(view.yaw+view.offset);
  const approach=clamp((z-1)/2.8,0,1)*Math.max(0,b);
  const pitch=view.pitch+approach*.34;
  const zoom=view.zoom+(4.25-view.zoom)*weight;
  const range=zoom*Math.cos(pitch);
  let limit=range;
  if(a) limit=Math.min(limit,((a>0?36.1:-36.1)-x)/a);
  if(b<0) limit=Math.min(limit,(-42.82-z)/b);
  const height=Math.min(4.4,zoom*Math.sin(pitch)+(range-limit)*.55);
  camera.position.set(x+a*limit,height,z+b*limit);
  const kick=raid.shake*raid.shake;
  camera.position.x+=kick*Math.sin(raid.chaosTime*105)*2;
  camera.position.y+=kick*Math.cos(raid.chaosTime*85)*1.4;
  frontage.visible=camera.position.z<6.15;
  keyLight.position.set(x-18.5,33.3,z+14.8);
  keyLight.target.position.set(x,0,z);
  playerTarget.set(x,1.32-approach*.65-.21*weight,z);
  camera.lookAt(playerTarget);
  camera.updateMatrixWorld();
  // Hide only a shelf between the camera and the character.
  for(const {g,f,far,originalScale} of racks) {
    const collapse=raid.broken.get(f);
    const damage=raid.damage.get(f)||0;
    if(collapse) {
      const k=clamp((raid.chaosTime-collapse.time)*1.85,0,1);
      if(far) far.visible=false;
      g.visible=k<1;
      if(g.visible) {
        g.rotation.set(collapse.dy*k*.62,0,-collapse.dx*k*.62);
        g.scale.y=1-k*k;
        g.position.y=-k*k*2;
      }
      continue;
    }
    g.rotation.set(0,0,damage*.085);
    g.position.y=0;
    g.scale.copy(originalScale);
    const edge=Math.hypot(Math.max(0,Math.abs(x-g.position.x)-f.w*unit/2),
      Math.max(0,Math.abs(z-g.position.z)-f.h*unit/2));
    if(far) far.visible=edge>15;
    g.visible=!far?.visible;
    if(!g.visible) continue;
    for(let i=1;i<=16;i++) {
      const t=i/16;
      if(f.kind==='rack' && .7+t*(height-.7)>2.3) break;
      if(Math.abs(x+a*t*limit-g.position.x)<f.w*unit/2+.25 &&
         Math.abs(z+b*t*limit-g.position.z)<f.h*unit/2+.23) {g.visible=false;break}
    }
  }
}
const objects=new Map(),indicator=new T.Vector3();
const ray=new T.Ray(),hitPoint=new T.Vector3();
const blockers=STORE.fixtures.map(f=>({
  rack:racks.find(r=>r.f===f),
  bounds:new T.Box3(
    new T.Vector3(wx(f.x-f.w/2),0,wz(f.y-f.h/2)),
    new T.Vector3(wx(f.x+f.w/2),STORE.surface[f.kind]*unit,wz(f.y+f.h/2)))
}));
function blocked(x,y,z) {
  ray.origin.copy(camera.position);
  ray.direction.set(x,y,z).sub(ray.origin);
  const length=ray.direction.lengthSq();
  ray.direction.normalize();
  return blockers.some(({rack,bounds})=>(!rack || rack.g.visible || rack.far?.visible) &&
    ray.intersectBox(bounds,hitPoint) && ray.origin.distanceToSquared(hitPoint)<length);
}
const heights={Bat:.28,Drink:.51,Ring:.64,Watch:.59,Headset:.52,Train:.62,Laptop:.62,Apple:.49,TV:1.12,Cart:1.2,Ball:.56,Plant:1.17,Bear:1,Parcel:.71,Stereo:.63};
const debugGroup=group(scene), wire=new T.MeshBasicMaterial({color:0xff3737,wireframe:true});
const debugFixtures=[...STORE.fixtures,STORE.exit].map(f=>[f,box(debugGroup,wire,wx(f.x),.1,wz(f.y),f.w*unit,.2,f.h*unit)]);
const ringGeo=new T.RingGeometry(.94,1,40);
const ringMat=new T.MeshBasicMaterial({color:0x00eaff});
function ring() {
  const m=mesh(debugGroup,ringGeo,ringMat,0,0,0);
  m.rotation.x=-Math.PI/2;return m;
}
const playerRing=ring(),reachRing=ring();
function placeRing(r,o,size) {
  r.position.set(wx(o.x),.04,wz(o.y));r.scale.setScalar(size*unit);
}
function addObject(o) {
  const model=stock[o.name].clone();
  model.traverse(o=>{if(o.isMesh) {o.castShadow=true;o.receiveShadow=true}});
  scene.add(model);
  const tag=document.createElement('div');
  document.querySelector('#markers').append(tag);
  const w=o.radius*unit;
  const contact=shadow(scene,wx(o.x),wz(o.y),w*3.3,w*1.8);
  objects.set(o,{model,tag,contact,hit:ring()});
}
function positionTag(el,x,y) {
  el.style.left=x+'px';el.style.top=y+'px';
}
const guardTags=document.querySelectorAll('.guard');
function drawWorld(raid,elapsed,dt) {
  const p=raid.player,held=raid.held;
  follow(p,raid,dt);
  drawHazards(raid,dt);
  drawDebris(raid);
  drawPowers(raid);drawGun(raid);drawFire(raid);
  animatePlayer(p,held,elapsed,dt,true,!!raid.duel);
  for(const [i,g] of raid.guards.entries()) {
    const opponent=raid.duel?.guard===g;
    animateGuards[i](g,g.grip||(raid.tug?.guard===g && held),elapsed,dt,
      raid.settings.security && distance(p,g)<475,opponent);
    const guard=guardTags[i];
    indicator.set(wx(g.x),2.04,wz(g.y)).project(camera);
    guard.hidden=!raid.settings.security || indicator.z>1 || indicator.z<0 ||
      distance(p,g)>260 || blocked(wx(g.x),1.63,wz(g.y));
    if(!guard.hidden) {
      positionTag(guard,(indicator.x+1)*innerWidth/2,(1-indicator.y)*innerHeight/2);
      guard.textContent=g.fall?'K.-O.':g.grip?'Confiscation':g.wind?'Attention !':
        opponent?(g.block?'Parade':'Duel'):g.hunting?'En poursuite':'Sécurité '+(i+1);
    }
  }
  drawRadar(raid);
  debugGroup.visible=$('debug').checked;
  if(debugGroup.visible) for(const [f,m] of debugFixtures) m.visible=!raid.broken.has(f);
  placeRing(playerRing,p,p.radius);placeRing(reachRing,p,19);
  const nearest=raid.nearest();
  for(const [o,entry] of objects) if(!raid.items.includes(o)) {
    entry.model.removeFromParent();entry.contact.removeFromParent();entry.hit.removeFromParent();
    entry.tag.remove();objects.delete(o);
  }
  for(const o of raid.items) {
    if(!objects.has(o)) addObject(o);
    const {model,tag,contact,hit}=objects.get(o);
    const active=held===o, near=!held && o===nearest;
    model.visible=contact.visible=distance(o,p)<380;
    if(!model.visible && !debugGroup.visible) {tag.hidden=true;continue}

    const x=wx(o.x), z=wz(o.y);
    model.position.set(x,o.z*unit,z);
    model.rotation.set(0,o.yaw,o.bank.angle,'YXZ');
    if(o.cargo) {
      const entry=objects.get(o);
      if(entry.contents!==o.cargo.map(i=>i.name).join(',')) {
        entry.basket?.removeFromParent();
        entry.basket=group(model);
        entry.contents=o.cargo.map(i=>i.name).join(',');
        o.cargo.forEach((item,i)=>{
          const m=stock[item.name].clone();
          m.position.set((i%2-.5)*.267,.6+.094*i,(Math.floor(i/2)-.5)*.366);
          m.scale.setScalar(item.name==='TV'?.62:.76);
          m.rotation.y=i*.4;
          entry.basket.add(m);
        });
      }
    }
    if(o.name==='Ball' && !active) {
      o.yaw+=dt*Math.hypot(o.vx,o.vy)*unit*4;
    }
    contact.position.set(x,.009,z);
    contact.visible=o.z<1;
    placeRing(hit,o,o.radius);
    indicator.set(x,o.z*unit+heights[o.name],z).project(camera);
    const hide=indicator.z>1 || indicator.z<0 || Math.abs(indicator.x)>.93 || indicator.y<-.7 || distance(o,p)>190 ||
      (!active && !near && (blocked(x,o.z*unit+heights[o.name]*.5,z) ||
        (held && distance(o,p)>32 && Math.abs(indicator.x)<.28))) ||
      (Math.abs(indicator.x)<.088 && indicator.y<.35 && !near && !active && distance(p,o)>35);
    tag.hidden=hide || !!raid.duel;
    if(tag.hidden) continue;
    tag.className='tag loot'+(active || near?' active':'');
    const prefix=active?'':near?(touch?'Prendre':'E · '):'';
    const label=prefix+(o.cargo?'Panier '+o.cargo.length+'/4 · '+priceOf(o)+' $':
      o.tool?STORE.names[o.name]:((active||near)?STORE.names[o.name]+' · ':'')+o.price+' $');
    if(tag.textContent!==label) tag.textContent=label;
    positionTag(tag,(indicator.x+1)*innerWidth/2,(1-indicator.y)*innerHeight/2);
  }
  const e=STORE.exit,exit=$('exit');
  const meters=distance(p,e)*unit;
  indicator.set(0,.32,wz(e.y)).project(camera);
  const outside=indicator.z>1 || indicator.z<0 || Math.abs(indicator.x)>.83 || Math.abs(indicator.y)>.69;
  const bearing=Math.atan2(e.x-p.x,e.y-p.y)-view.yaw;
  const arrow=Math.PI-Math.atan2(Math.sin(bearing),Math.cos(bearing));
  const dx=Math.sin(bearing),dy=Math.cos(bearing);
  const stretch=1/Math.max(.001,Math.abs(dx),Math.abs(dy));
  const tx=outside?innerWidth/2+dx*stretch*(innerWidth/2-87):(indicator.x+1)*innerWidth/2;
  let ty=outside?innerHeight/2+dy*stretch*(innerHeight/2-85):(1-indicator.y)*innerHeight/2;
  if(!outside && Math.abs(tx-innerWidth/2)<90 && ty>innerHeight*.31 && ty<innerHeight*.74) ty=innerHeight*.29;
  positionTag(exit,tx,ty);
  const direction=exit.firstElementChild;
  direction.style.display=outside?'inline-block':'none';
  direction.style.transform='rotate('+arrow+'rad)';
  const label='Caisse · '+Math.round(meters)+' m';
  if(exit.lastElementChild.textContent!==label) exit.lastElementChild.textContent=label;
  exit.style.display=meters<1.25 || raid.duel?'none':'flex';
  renderer.render(scene,camera);
}
function drawRadar(raid) {
  const map=$('radar'),ctx=map.getContext('2d'),p=raid.player;
  const big=map.classList.contains('big');
  const sx=(map.width-16)/(STORE.right-STORE.left),sy=(map.height-16)/(STORE.bottom-STORE.top);
  const x=v=>(v-STORE.left)*sx+8,y=v=>(v-STORE.top)*sy+8;
  ctx.clearRect(0,0,map.width,map.height);
  for(const f of [...raid.fixtures,STORE.exit]) {
    ctx.fillStyle=f===STORE.exit?'#4ee59c':f.color||'#526478';
    ctx.fillRect(x(f.x)-f.w*sx/2,y(f.y)-f.h*sy/2,f.w*sx,f.h*sy);
    if(f.title && big) text(ctx,f.title,x(f.x),y(f.y)-15,14);
    if(big && f.category && f.h>100) {
      ctx.save();ctx.translate(x(f.x),y(f.y));ctx.rotate(-Math.PI/2);
      text(ctx,f.category,0,0,11);ctx.restore();
    }
  }
  if(raid.settings.chaos) {
    for(const f of raid.fires.values()) {
      ctx.fillStyle=f.lit?'#ff3a16bb':'#ff9305bb';
      ctx.fillRect(x(f.x)-16,y(f.y)-16,32,32);
    }
    for(const drop of [...raid.powers,...raid.gunDrops]) {
      if(drop.cooldown || drop.cool) continue;
      ctx.fillStyle=drop.type?POWER_TYPES[drop.type].color:'#ffbd39';
      ctx.beginPath();ctx.arc(x(drop.x),y(drop.y),6,0,Math.PI*2);ctx.fill();
      if(big) text(ctx,drop.type?POWER_TYPES[drop.type].label:'Canon',x(drop.x),y(drop.y)+14,11);
    }
    if(big) for(const trap of raid.traps) {
      if(damagedFloor(raid,trap)) continue;
      ctx.fillStyle=trap.kind==='soap'?'#3eeeff':'#ffbe2f';
      ctx.fillRect(x(trap.x)-3,y(trap.y)-3,6,6);
    }
    for(const bot of raid.bots) {
      ctx.fillStyle=bot.mode==='stunned'?'#737983':bot.mode==='patrol'?'#ff9224':'#ff473a';
      ctx.fillRect(x(bot.x)-5,y(bot.y)-5,10,10);
    }
    if(raid.lure) {
      ctx.strokeStyle='#48ffeb';ctx.lineWidth=4;
      ctx.beginPath();ctx.arc(x(raid.lure.x),y(raid.lure.y),16,0,Math.PI*2);ctx.stroke();
    }
  }
  if(big) {
    for(const o of raid.items) {
      ctx.fillStyle=o.tool?'#ffd44c':o.cargo?'#6ae0ff':'white';
      ctx.fillRect(x(o.x)-4,y(o.y)-4,8,8);
    }
    text(ctx,'CAISSE',x(256),y(248),11,'#122533');
  }
  for(const a of [...raid.guards,p]) {
    if(a!==p && !raid.settings.security) continue;
    ctx.fillStyle=a!==p?'#ff5252':'#ffda4d';
    ctx.beginPath();ctx.arc(x(a.x),y(a.y),big?6:13,0,Math.PI*2);ctx.fill();
  }
  ctx.save();ctx.translate(x(p.x),y(p.y));ctx.rotate(view.yaw+view.offset);
  ctx.fillStyle='#ffdb50';ctx.beginPath();ctx.moveTo(-12,-18);ctx.lineTo(12,-18);ctx.lineTo(0,-35);ctx.fill();ctx.restore();
}
