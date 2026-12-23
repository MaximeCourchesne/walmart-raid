// Heavy rubber rounds ricochet off walls and carry through up to three targets.
const grenadeFuse=1.4, grenadeRadius=85;
function resetGun(raid) {
  raid.gunDrops=[[244,111],[122,-7],[475,-230],[256,-435]].map(([x,y])=>({x,y,cool:0}));
  raid.shots=[];raid.bombs=[];raid.blasts=[];
  Object.assign(raid.player,{ammo:0,grenades:3,gunCool:0,throwCool:0});
}
function fireGun(raid) {
  const p=raid.player;
  if(!raid.settings.chaos || p.gunCool || p.fall || raid.duel) return;
  if(!p.ammo) return raid.notify('Ramasse un canon orange','drop');
  p.ammo--;p.gunCool=.28;
  raid.shots.push({x:p.x,y:p.y,z:p.z+19,vx:p.dx*415,vy:p.dy*415,vz:-12,
    time:1.65,hits:new Set()});
  p.vx-=p.dx*35;p.vy-=p.dy*35;
  p.pitch.velocity-=4*raid.settings.wobble;
  raid.shake=Math.max(raid.shake,.105);
  raid.events.push({sound:'throw'});
  raid.alertGuards(6);
}
function throwGrenade(raid) {
  const p=raid.player;
  if(!raid.settings.chaos || p.throwCool || p.fall || raid.duel) return;
  if(!p.grenades) return raid.notify('Recharge au canon orange','drop');
  p.grenades--;p.throwCool=.52;
  raid.bombs.push({x:p.x,y:p.y,z:p.z+16,vx:p.dx*112+p.vx*.25,
    vy:p.dy*112+p.vy*.25,vz:115,time:grenadeFuse});
  p.roll.velocity-=3*raid.settings.wobble;
  raid.events.push({sound:'throw'});
  raid.alertGuards(8);
}
function launchTarget(raid,o,dx,dy,speed) {
  const force=speed*raid.settings.push;
  if(o.mode) {
    stunBot(raid,o,dx,dy,force);
  } else if(o.name) {
    const impulse=force/(1+o.mass*.045);
    o.vx=dx*impulse;o.vy=dy*impulse;
    o.vz=o.cargo?25:90;o.spin+=10;
    raid.impact(o,speed*.66);
  } else {
    if(!o.immune) raid.knock(o,o===raid.player?.85:1.9);
    o.vx=dx*force;o.vy=dy*force;o.vz=63;
    raid.chaosHits++;
  }
}
function moveShot(raid,b,dt,targets) {
  b.time-=dt;
  b.x+=b.vx*dt;b.y+=b.vy*dt;
  b.vz-=raid.settings.gravity*.08*dt;
  b.z+=b.vz*dt;
  if(b.z<3) {b.z=3;b.vz=-b.vz*.72}
  for(const [axis,min,max] of [['x',STORE.left,STORE.right],['y',STORE.top,STORE.bottom]]) {
    if(b[axis]>=min && b[axis]<=max) continue;
    b[axis]=clamp(b[axis],min,max);
    b['v'+axis]*=-.84;
    const normal=b[axis]===min?1:-1;
    breakBay(raid,b.x,b.y,axis==='x'?normal:0,axis==='y'?normal:0);
    b.hits.add(wallBay(b.x,b.y));
  }
  const speed=Math.hypot(b.vx,b.vy),dx=b.vx/speed,dy=b.vy/speed;
  for(const f of raid.fixtures) {
    if(b.z>STORE.surface[f.kind]+4 || Math.abs(b.x-f.x)>f.w/2+3 ||
      Math.abs(b.y-f.y)>f.h/2+3) continue;
    raid.damageFixture(f,1,b.x,b.y,dx,dy);
    b.hits.add(f);
    if(b.hits.size>=3) return false;
  }
  for(const grenade of raid.bombs) {
    if(Math.abs(grenade.z-b.z)<12 && distance(grenade,b)<9) {
      grenade.time=0;
      return false;
    }
  }
  for(const o of targets) {
    if(b.hits.has(o) || o.destroyed || o===raid.held || raid.confiscated(o) ||
      b.z<o.z-4 || b.z>o.z+(o.name||o.mode?19:33) || distance(o,b)>o.radius+4) continue;
    b.hits.add(o);
    launchTarget(raid,o,dx,dy,228);
    scatter(raid,b.x,b.y,b.z,dx,dy,'window',false);
    if(b.hits.size>=3) return false;
  }
  return b.time>0 && b.hits.size<3;
}
// A grenade has its own bounce response. It mustn't smash a wall before
// detonation, and landing on a display shouldn't send it through the wood.
function bounceGrenade(raid,b,dt) {
  b.time-=dt;
  b.x+=b.vx*dt;b.y+=b.vy*dt;
  if(b.x<STORE.left || b.x>STORE.right) {b.x=clamp(b.x,STORE.left,STORE.right);b.vx*=-.55}
  if(b.y<STORE.top || b.y>STORE.bottom) {b.y=clamp(b.y,STORE.top,STORE.bottom);b.vy*=-.55}
  let floor=2;
  for(const f of raid.fixtures) {
    const dx=b.x-f.x,dy=b.y-f.y;
    const xDepth=f.w/2+2-Math.abs(dx),yDepth=f.h/2+2-Math.abs(dy);
    if(xDepth<=0 || yDepth<=0) continue;
    const top=STORE.surface[f.kind]+2;
    if(b.z>=top) {floor=Math.max(floor,top);continue}
    if(xDepth<yDepth) {b.x+=Math.sign(dx)*xDepth;b.vx*=-.52}
    else {b.y+=Math.sign(dy)*yDepth;b.vy*=-.52}
  }
  b.vz-=raid.settings.gravity*dt;
  b.z+=b.vz*dt;
  if(b.z<floor) {
    b.z=floor;
    b.vz=b.vz<-22?-b.vz*.37:0;
    const drag=b.vz?.61:Math.exp(-dt*6*raid.settings.friction);
    b.vx*=drag;b.vy*=drag;
  }
}
function detonate(raid,b,targets) {
  const {x,y,z}=b,r=grenadeRadius;
  raid.blasts.push({x,y,z,age:0});
  raid.chaosHits++;
  scatter(raid,x,y,z,0,0,'rack',true);
  ruinAt(raid,x,y,r);
  ignite(raid,x,y);
  for(const f of raid.fixtures) {
    const fx=clamp(x,f.x-f.w/2,f.x+f.w/2),fy=clamp(y,f.y-f.h/2,f.y+f.h/2);
    const d=Math.hypot(fx-x,fy-y);
    if(d<=r) raid.damageFixture(f,1,fx,fy,(fx-x)/(d||1),(fy-y)/(d||1));
  }
  for(const [sx,sy,dx,dy] of [[STORE.left,y,1,0],[STORE.right,y,-1,0],
    [x,STORE.top,0,1],[x,STORE.bottom,0,-1]]) {
    const gap=distance(b,{x:sx,y:sy});
    if(gap>r) continue;
    for(let n=0;n*n<=r*r-gap*gap;n+=16) {
      for(const side of [-1,1]) breakBay(raid,clamp(sx+n*dy*side,STORE.left,STORE.right),
        clamp(sy+n*dx*side,STORE.top,STORE.bottom),dx,dy);
    }
  }
  for(const o of [raid.player,...targets]) {
    const d=distance(b,o);
    if(d>r || o.destroyed || o===raid.held || raid.confiscated(o)) continue;
    launchTarget(raid,o,d?(o.x-x)/d:1,d?(o.y-y)/d:0,300-185*d/r);
  }
  for(const other of raid.bombs) {
    if(distance(other,b)<r) other.time=Math.min(other.time,.12);
  }
  if(distance(raid.player,b)<160) raid.shake=Math.max(raid.shake,.31);
}
function tickGun(raid,dt) {
  const p=raid.player;
  p.gunCool=Math.max(0,p.gunCool-dt);
  p.throwCool=Math.max(0,p.throwCool-dt);
  for(const drop of raid.gunDrops) {
    drop.cool=Math.max(0,drop.cool-dt);
    if(!drop.cool && !p.fall && !raid.duel && p.z<12 && distance(p,drop)<14 &&
      (p.ammo<8 || p.grenades<3)) {
      p.ammo=8;p.grenades=3;drop.cool=25;
      raid.notify('Canon G · Grenade H');
    }
  }
  if(raid.blasts.length) raid.blasts=raid.blasts.filter(e=>(e.age+=dt)<.55);
  if(raid.duel) {raid.shots.length=raid.bombs.length=0;return}
  if(!raid.shots.length && !raid.bombs.length) return;
  const targets=[...(raid.settings.security?raid.guards:[]),...raid.bots,...raid.items];
  raid.shots=raid.shots.filter(b=>moveShot(raid,b,dt,targets));
  for(const b of raid.bombs) {
    bounceGrenade(raid,b,dt);
    if(b.time<=0) detonate(raid,b,targets);
  }
  raid.bombs=raid.bombs.filter(b=>b.time>0);
}
