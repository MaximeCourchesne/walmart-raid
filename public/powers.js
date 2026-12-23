const POWER_TYPES={
  magnet:{label:'Aimant',color:'#19e8ff',duration:18,hint:'Attire le butin · pousse un panier'},
  slam:{label:'Séisme',color:'#bf82ff',duration:16,hint:'Saute pour tout pulvériser'},
  titan:{label:'Titan',color:'#ff7a26',duration:14,hint:'Fonce ou frappe avec R'}
};
const powerSpots=[
  ['magnet',226,137],['slam',281,106],['titan',256,1],
  ['titan',-71,126],['magnet',542,-108],['slam',-213,-95],
  ['magnet',138,-234],['titan',421,-252],['slam',637,-323],
  ['magnet',777,-510],['titan',255,-579],['slam',-240,-510]
];
function resetPowers(raid) {
  raid.powers=powerSpots.map(([type,x,y])=>({type,x,y,cooldown:0}));
  raid.waves=[];
  raid.pulled=[];
  for(const type in POWER_TYPES) raid.player[type]=0;
}

// The magnet applies a damped pull, so mass and the current velocity still
// affect the flight. Low counters are clearable, full-height shelves are not.
function pullGoods(raid,dt) {
  const cart=raid.held?.cargo?raid.held:null;
  const target=cart||raid.player;
  const shelves=raid.fixtures.filter(f=>f.kind==='rack');
  for(let i=raid.items.length-1;i>=0;i--) {
    const o=raid.items[i];
    if(!merchandise(o) || o.destroyed || o===raid.held || raid.confiscated(o)) continue;
    const d=distance(o,target);
    if(d>104 || !clearPath(o,target,1,shelves)) continue;
    if(cart && d<21 && cart.cargo.length<4 && o.z<32) {
      raid.startItem(o);
      cart.cargo.push(o);cart.mass+=o.mass;
      raid.items.splice(i,1);
      raid.notify('Aimant · '+STORE.names[o.name]+' · '+cart.cargo.length+'/4');
      continue;
    }
    const gain=1-Math.exp(-dt*15/(1+.055*o.mass));
    const speed=clamp((d-(cart?11:target.radius+o.radius+1))*5,0,157)/(d||1);
    o.vx+=(target.vx+speed*(target.x-o.x)-o.vx)*gain;
    o.vy+=(target.vy+speed*(target.y-o.y)-o.vy)*gain;
    const height=clamp(d-14,6,25);
    o.vz+=(raid.settings.gravity+(height-o.z)*91-o.vz*16)*dt;
    raid.pulled.push(o);
  }
}
function smashNearby(raid,center,radius) {
  const p=raid.player;
  for(const f of raid.fixtures) {
    const x=clamp(center.x,f.x-f.w/2,f.x+f.w/2);
    const y=clamp(center.y,f.y-f.h/2,f.y+f.h/2);
    if(Math.hypot(x-center.x,y-center.y)>radius) continue;
    const d=Math.hypot(x-p.x,y-p.y);
    raid.damageFixture(f,1,x,y,d?(x-p.x)/d:p.dx,d?(y-p.y)/d:p.dy);
  }
}
function repel(raid,center,radius,contact=false) {
  const p=raid.player;
  function launch(o,kind) {
    const d=distance(center,o);
    if(d>radius || (contact && (o.immune || o.mode==='stunned'))) return;
    const dist=distance(p,o);
    const x=dist?(o.x-p.x)/dist:p.dx, y=dist?(o.y-p.y)/dist:p.dy;
    const force=(277-107*d/radius)*raid.settings.push;
    if(kind==='bot') {
      stunBot(raid,o,x,y,force);
      return;
    }
    if(kind==='guard') {
      raid.alertGuards(9);
      raid.knock(o,1.85);
      o.vx=x*force;o.vy=y*force;o.vz=78;
      raid.chaosHits++;
      if(contact) raid.events.push({sound:'hit'});
    } else {
      const kick=force/(1+o.mass*.035);
      o.vx=x*kick;o.vy=y*kick;o.vz=kick*.4;o.spin=kick*.055;
    }
  }
  if(!contact) for(const o of raid.items) {
    if(o!==raid.held && !raid.confiscated(o) && !o.destroyed) launch(o,'item');
  }
  if(raid.settings.security) for(const g of raid.guards) launch(g,'guard');
  for(const b of raid.bots) launch(b,'bot');
}
function powerWave(raid,center,radius,type) {
  const {x,y}=center;
  smashNearby(raid,center,radius);
  repel(raid,center,radius);
  ruinAt(raid,x,y,radius);
  for(const [bx,by,dx,dy] of [[STORE.left,y,1,0],[STORE.right,y,-1,0],
    [x,STORE.top,0,1],[x,STORE.bottom,0,-1]]) {
    if(Math.hypot(bx-x,by-y)<=radius) breakBay(raid,bx,by,dx,dy);
  }
  scatter(raid,x,y,1,0,0,'wall',true);
  raid.waves.push({x,y,radius,type,age:0});
}
function landPowers(raid) {
  const p=raid.player;
  if(!p.slam || p.fall || raid.duel || !raid.settings.chaos) return;
  powerWave(raid,p,p.titan?99:72,'slam');
}
function powerStrike(raid) {
  const p=raid.player;
  if(!p.titan || raid.duel || !raid.settings.chaos) return false;
  p.armed=false;
  p.roll.velocity+=7*raid.settings.wobble;
  p.turn-=5*raid.settings.wobble;
  powerWave(raid,{
    x:clamp(p.x+p.dx*24,STORE.left,STORE.right),
    y:clamp(p.y+p.dy*24,STORE.top,STORE.bottom)
  },37,'titan');
  return true;
}
function tickPowers(raid,dt) {
  const p=raid.player;
  raid.pulled.length=0;
  for(let i=raid.waves.length-1;i>=0;i--) {
    if((raid.waves[i].age+=dt)>.48) raid.waves.splice(i,1);
  }
  if(raid.duel || !raid.settings.chaos) return;
  for(const type in POWER_TYPES) p[type]=Math.max(0,p[type]-dt);
  for(const spot of raid.powers) {
    spot.cooldown=Math.max(0,spot.cooldown-dt);
    if(spot.cooldown || p.fall || raid.tug || distance(p,spot)>13 || p.z>17) continue;
    const {label,duration,hint}=POWER_TYPES[spot.type];
    p[spot.type]=duration;
    spot.cooldown=30;
    raid.notify(label+' · '+hint,'spring');
  }
  if(p.fall) return;
  if(p.titan) {
    p.immune=Math.max(p.immune,.06);
    smashNearby(raid,p,p.radius+3);
    repel(raid,p,19,true);
  }
  if(p.magnet && !raid.tug) pullGoods(raid,dt);
}
