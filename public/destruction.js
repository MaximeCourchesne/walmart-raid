// The first liquidation drops the overhead sign across the centre aisle.
// The red rectangle on the floor uses these same bounds.
const signZone={x:256,y:-75,w:126,h:31};
function tickSign(raid,dt) {
  raid.signFall+=dt;
  if(raid.signFall<3) return;
  const {x,y,w,h}=signZone;
  const inside=o=>Math.abs(o.x-x)<=w/2+o.radius && Math.abs(o.y-y)<=h/2+o.radius;
  for(const a of [raid.player,...raid.guards]) {
    if(!inside(a) || a.fall || (a!==raid.player && !raid.settings.security)) continue;
    raid.knock(a,1.4);a.vy=a.y>y?125:-125;
  }
  for(const o of raid.items) if(inside(o)) {
    o.vy=o.y>y?163:-163;o.vz=70;o.spin=12;
  }
  for(const b of raid.bots) if(inside(b)) stunBot(raid,b,0,b.y>y?1:-1,142);
  raid.stats.wrecked++;
  for(const i of [-1,0,1]) scatter(raid,x+i*41,y,4,i,0,'rack',true);
  if(distance(raid.player,signZone)<165) raid.notify('Chute de prix !','crash');
}
// Track individual glass and product bays on the perimeter.
function wallBay(x,y) {
  const s=STORE;
  if(x<=s.left+1 || x>=s.right-1) {
    const side=x<256?-1:1;
    // Local X of each side-wall group points along its run.
    return 'side'+side+':'+clamp(Math.floor((y-159)/18+18.55+25),0,49);
  }
  if(y>=s.bottom-1) return 'door:'+clamp(Math.floor((x-256)/24.3),-27,26);
  return 'cold:'+clamp(Math.floor((x-256)/18),-36,35);
}
function scatter(raid,x,y,z,dx,dy,kind,big) {
  const palette=[0xde4420,0xfab32c,0x0867ac,0xe6e7cc,0x449351,0x8b3a61];
  const height=kind==='rack'?35:18;
  const close=distance(raid.player,{x,y})<155;
  raid.impacts.push({x,y,z,age:0,big});
  if(raid.impacts.length>20) raid.impacts.shift();
  if(close) {
    raid.shake=Math.max(raid.shake,big?.23:.08);
    raid.events.push({sound:big?'crash':'hit'});
  }
  for(let i=0;i<(big?24:6);i++) {
    const a=i*2.4, velocity=40+Math.random()*90;
    const type=kind==='window'?'glass':kind==='produce'?'fruit':
      i%7===0?'panel':i%4===0?'metal':'box';
    const color=type==='metal'?0x9ba8ae:type==='glass'?0x9bd5ec:
      type==='panel'?0x165497:palette[i%palette.length];
    const radius=type==='panel'?5:type==='glass'?1.5:2.3;
    raid.debris.push({x:x+Math.sin(a)*5,y:y+Math.cos(a)*5,z:z+Math.random()*height*.5,
      vx:(dx*.75+Math.sin(a))*velocity,vy:(dy*.75+Math.cos(a))*velocity,
      vz:38+Math.random()*99,spin:Math.sin(i*6.7)*16,yaw:a,pitch:0,
      life:4+Math.random()*3,age:0,kind:type,color,radius});
  }
  if(raid.debris.length>150) raid.debris.splice(0,raid.debris.length-150);
}
function smashFixture(raid,f,power,x,y,dx,dy) {
  if(!raid.settings.chaos || raid.broken.has(f)) return false;
  const damage=(raid.damage.get(f)||0)+power;
  raid.damage.set(f,damage);
  const broken=damage>=1;
  scatter(raid,x,y,Math.min(STORE.surface[f.kind],14),dx,dy,f.kind,broken);
  if(!broken) return false;
  // Filter rather than splice: this can happen inside the collision solver.
  raid.fixtures=raid.fixtures.filter(other=>other!==f);
  raid.broken.set(f,{time:raid.chaosTime,dx,dy});
  ruinAt(raid,x,y);
  for(const g of raid.guards) g.replan=0;
  raid.stats.wrecked++;raid.chaosHits++;
  for(const o of raid.items) {
    if(o===raid.held || raid.confiscated(o) || Math.abs(o.x-f.x)>f.w/2+1 ||
       Math.abs(o.y-f.y)>f.h/2+1 || o.z<STORE.surface[f.kind]-.5) continue;
    o.vz=43+Math.random()*30;o.spin=12;
    o.vx=dx*66+(o.x-f.x)*.8;o.vy=dy*66+(o.y-f.y)*.8;
  }
  return true;
}
function breakBay(raid,x,y,dx,dy) {
  const key=wallBay(x,y);
  if(raid.wallsHit.has(key)) return;
  raid.wallsHit.add(key);
  ruinAt(raid,x,y);
  raid.stats.wrecked++;raid.chaosHits++;
  scatter(raid,x,y,16,dx,dy,key.startsWith('side')?'wall':'window',true);
}
function destroyItem(raid,o) {
  if(o.destroyed) return;
  if(raid.held===o) {raid.tug=null;raid.held=null}
  for(const g of raid.guards) if(g.grip===o) g.grip=null;
  while(o.cargo?.length) {
    const loose=raid.unload(o,-1);
    loose.vx+=Math.cos(o.cargo.length*1.7)*86;
    loose.vy+=Math.sin(o.cargo.length*1.7)*86;
    loose.vz=64;
  }
  o.destroyed=true;
  raid.chaosHits++;raid.stats.wrecked++;
  if(merchandise(o)) raid.stats.lost++;
  const d=Math.hypot(o.vx,o.vy)||1;
  scatter(raid,o.x,o.y,o.z,o.vx/d,o.vy/d,o.name==='TV'?'window':'rack',true);
  if(distance(raid.player,o)<130) raid.notify(STORE.names[o.name]+' en miettes !','hit');
}
function strikeScenery(raid,p,reach,bat) {
  let best=null,score=reach+1;
  for(const f of raid.fixtures) {
    const x=clamp(p.x,f.x-f.w/2,f.x+f.w/2),y=clamp(p.y,f.y-f.h/2,f.y+f.h/2);
    const d=Math.hypot(x-p.x,y-p.y);
    const facing=((x-p.x)*p.dx+(y-p.y)*p.dy)/(d||1);
    const rank=d+Math.max(0,-facing)*9;
    if(d<=reach && rank<score) {best={x,y,f};score=rank}
  }
  if(best) {
    const {x,y,f}=best,d=Math.hypot(x-p.x,y-p.y)||1;
    raid.damageFixture(f,bat?1:.51,x,y,(x-p.x)/d,(y-p.y)/d);
    return true;
  }
  for(const [x,y,dx,dy] of [[STORE.left,p.y,1,0],[STORE.right,p.y,-1,0],
    [p.x,STORE.top,0,1],[p.x,STORE.bottom,0,-1]]) {
    if(distance(p,{x,y})<=reach) {breakBay(raid,x,y,dx,dy);return true}
  }
}
function breakContact(raid,o,f,nx,ny,speed) {
  const hero=o===raid.player;
  const threshold=hero?102:raid.guards.includes(o)?96:o.cargo?72:o.mode?128:Math.max(78,159-o.mass*6);
  if(speed<threshold) return false;
  const x=o.x-o.radius*nx,y=o.y-o.radius*ny;
  if(!f) {
    breakBay(raid,clamp(x,STORE.left,STORE.right),clamp(y,STORE.top,STORE.bottom),nx,ny);
    return false;
  }
  if(!raid.damageFixture(f,1,x,y,-nx,-ny)) return false;
  o.vx*=.68;o.vy*=.68;
  if(hero) {o.stumble=.22;o.pitch.velocity+=6}
  else if(o.cargo || o.name) raid.impact(o,speed);
  return true;
}
function tickDebris(raid,dt) {
  for(const hit of raid.impacts) hit.age+=dt;
  raid.impacts=raid.impacts.filter(hit=>hit.age<.48);
  const s=STORE;
  // New fragments from secondary impacts enter the simulation next tick.
  const fragments=raid.debris;
  raid.debris=[];
  for(const b of fragments) {
    b.life-=dt;b.age+=dt;
    if(b.life<=0) continue;
    b.vz-=raid.settings.gravity*dt;b.z+=b.vz*dt;
    if(b.z<0) {
      b.z=0;
      b.vz=b.vz<-22?-b.vz*.36:0;
      const friction=Math.exp(-dt*6);
      b.vx*=friction;b.vy*=friction;b.spin*=friction;
    }
    b.yaw+=b.spin*dt;
    if(b.z) b.pitch+=b.spin*dt*.8;
    b.x+=b.vx*dt;b.y+=b.vy*dt;
    if(b.x<s.left || b.x>s.right) {b.x=clamp(b.x,s.left,s.right);b.vx*=-.42}
    if(b.y<s.top || b.y>s.bottom) {b.y=clamp(b.y,s.top,s.bottom);b.vy*=-.42}
    if(b.age<2) {
      for(const f of raid.fixtures) {
        if(b.z>STORE.surface[f.kind] || Math.abs(f.x-b.x)>f.w/2 || Math.abs(f.y-b.y)>f.h/2) continue;
        const speed=Math.hypot(b.vx,b.vy);
        if(speed>98 && b.kind==='panel' && b.age>.12) {
          raid.damageFixture(f,.58,b.x,b.y,b.vx/speed,b.vy/speed);
        }
        b.vx*=-.43;b.vy*=-.43;
        b.x+=b.vx*dt*3;b.y+=b.vy*dt*3;
        break;
      }
      if(b.age>.15 && b.z<23 && b.kind==='panel' && Math.hypot(b.vx,b.vy)>90) {
        for(const a of [raid.player,...raid.guards]) {
          if(a!==raid.player && !raid.settings.security) continue;
          if(a.immune || a.z>7 || distance(a,b)>11) continue;
          a.vx+=b.vx*.6;a.vy+=b.vy*.6;a.stumble=.36;
          b.vx*=-.2;b.vy*=-.2;
        }
      }
    }
    raid.debris.push(b);
  }
  if(raid.debris.length>150) raid.debris.splice(0,raid.debris.length-150);
}
