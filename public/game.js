// World units are independent of the viewport. Advance with fixed 1/120 s steps.
const departments=[
  ['Électronique','#165aa7',['TV','Laptop','TV']],
  ['Bijouterie','#763a75',['Watch','Ring','Watch']],
  ['Sports','#d45019',['Ball','Bat','Ball']],
  ['Jouets','#b62257',['Bear','Train','Bear']],
  ['Jardin','#267648',['Plant','Plant','Plant']],
  ['Audio','#305075',['Stereo','Headset','Stereo']]
].map(([title,color,goods],id)=>({
  title,color,goods,id,x:id%2?390:122,y:90-Math.floor(id/2)*132,w:132,h:20,kind:'display'
}));
// Long runs of shelving leave open cross-aisles at the front,
// between departments, and along the refrigerated back wall.
const grocery=['Céréales','Biscuits','Collations','Pâtes','Conserves','Épicerie','Café',
  'Jus','Boissons','Eau','Thé','Petit déjeuner','Desserts','Boulangerie'];
const aisles=grocery.map((category,i)=>({
  x:256+(i<7?-1:1)*(84+(i%7)*84),y:-394,w:24,h:208,category,kind:'rack'
}));
for(const side of [-1,1]) {
  for(const y of [-138,58]) for(let i=0;i<3;i++) {
    aisles.push({x:256+side*(432+i*73),y,w:24,h:152,kind:'rack',
      category:(side<0?['Cuisine','Maison','Entretien']:['Santé','Hygiène','Beauté'])[i]});
  }
}
for(const f of departments.slice(0,4)) for(const offset of [-45,45]) {
  aisles.push({x:f.x+offset,y:f.y-66,w:20,h:48,kind:'rack',category:f.title,department:f.id});
}
const islands=[
  {x:-249,y:-550,goods:['Drink','Apple','Drink'],title:'Épicerie'},
  {x:256,y:-550,goods:['Apple','Apple','Apple'],title:'Fruits'},
  {x:761,y:-550,goods:['Drink','Drink','Drink'],title:'Boissons'},
  {x:-249,y:-251,goods:['Parcel','Plant','Parcel'],title:'Maison'},
  {x:761,y:-251,goods:['Watch','Headset','Watch'],title:'Accessoires'}
].map((f,i)=>({...f,id:i+6,w:132,h:20,kind:'display',color:'#125da1'}));
const STORE = {
  left:-392,right:904,top:-615,bottom:268,
  exit:{x:256,y:249,w:80,h:38},
  fixtures:[
    ...[-174,-42,90,181].flatMap(y=>[-57,569].map(x=>({x,y,w:132,h:24,kind:'rack'}))),
    ...aisles,...departments,...islands,
    {x:256,y:-174,w:84,h:20,kind:'produce'},
    ...[76,198,288,378,468,558].flatMap(offset=>[256-offset,256+offset])
      .sort((a,b)=>a-b).map((x,i)=>({x,y:250,w:44,h:30,kind:'checkout',lane:i+1}))
  ],
  spills:[{x:100,y:159},{x:461,y:23},{x:270,y:-104}],
  surface:{rack:36,produce:21,checkout:18,display:15},
  lift:{Cart:0,TV:10,Plant:14,Parcel:14,Bear:14,Stereo:15,Ball:15,Laptop:15,Ring:15,Watch:15,Headset:15,Train:15,Apple:15},
  names:{TV:'Télé',Laptop:'Portable',Watch:'Montre',Ring:'Bague',Train:'Petit train',Plant:'Plante',Parcel:'Colis',Bear:'Ourson',Stereo:'Radio',Headset:'Casque',Ball:'Ballon',Cart:'Panier',Bat:'Batte',Drink:'Énergie',Apple:'Pommes'},
  catalog:{
    Laptop: {mass:3,price:620,radius:7,drag:5,fragile:109},
    Watch: {mass:1,price:540,radius:5,drag:7,fragile:132},
    Ring: {mass:1,price:880,radius:5,drag:7,fragile:140},
    Headset: {mass:2,price:210,radius:6,drag:6,fragile:125},
    Train: {mass:4,price:95,radius:7,drag:2,fragile:145},
    Bat: {mass:1,price:0,radius:7,drag:5,tool:true},
    Drink: {mass:1,price:0,radius:4,drag:4,tool:true},
    Apple: {mass:2,price:36,radius:5,drag:6,fragile:120},
    TV:      {mass:12, price:450, radius:12, drag:4, fragile:125},
    Plant:   {mass:6,  price:85,  radius:7,  drag:6, fragile:115},
    Parcel:  {mass:4,  price:60,  radius:9,  drag:6, fragile:220},
    Bear:    {mass:2,  price:120, radius:8,  drag:7, fragile:300},
    Stereo:  {mass:7,  price:245, radius:9,  drag:4, fragile:150},
    Ball:    {mass:1,  price:35,  radius:6,  drag:1, fragile:400},
    Cart:    {mass:16, price:0, radius:12, drag:1.4, fragile:270}
  }
};
const clamp = (n,min,max) => Math.min(max,Math.max(min,n));
const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
const body = (x,y,radius,mass) => ({x,y,radius,mass,vx:0,vy:0,z:0,vz:0,cool:0});
// Joint motors run with the simulation, even when a frame is skipped.
function motor() {return {angle:0,velocity:0}}
function drive(j,target,k,damping,dt,limit) {
  j.velocity+=((target-j.angle)*k-j.velocity*damping)*dt;
  j.angle+=j.velocity*dt;
  if(Math.abs(j.angle)>limit) {
    j.angle=Math.sign(j.angle)*limit;
    j.velocity*=-.24;
  }
}
function actor(x,y) {
  return {...body(x,y,7,6),dx:0,dy:1,fall:0,immune:0,step:0,swing:0,bat:0,boost:0,block:0,counter:0,
    leanX:0,leanY:0,prevX:0,prevY:0,yaw:0,turn:0,stress:0,stumble:0,stride:0,sway:0,pace:0,flail:0,
    roll:motor(),pitch:motor(),neck:motor(),nod:motor(),bounce:motor(),
    arms:[-1,1].map(side=>({side,swing:motor(),spread:motor(),curl:motor()}))};
}
const merchandise=o=>!o.tool && !o.cargo;
const priceOf=cart=>cart.cargo.reduce((sum,o)=>sum+o.price,0);

// Visibility graph around fixture corners. The guard replans as the target moves.
function clearPath(a,b,padding=7,fixtures=STORE.fixtures) {
  return !fixtures.some(f=>{
    let lo=0,hi=1;
    for(const axis of ['x','y']) {
      const half=(axis==='x'?f.w:f.h)/2+padding;
      const start=f[axis]-a[axis],speed=b[axis]-a[axis];
      if(!speed) {
        if(Math.abs(start)>=half) return false;
        continue;
      }
      const t=start/speed,r=half/Math.abs(speed);
      lo=Math.max(lo,t-r);hi=Math.min(hi,t+r);
      if(lo>=hi) return false;
    }
    return true;
  });
}
const corners=[];
for(const f of STORE.fixtures) for(const sx of [-1,1]) for(const sy of [-1,1]) {
  const v={x:f.x+sx*(f.w/2+11),y:f.y+sy*(f.h/2+11)};
  if(v.y<STORE.bottom-7 && clearPath(v,v,7)) corners.push(v);
}
const links=corners.map(a=>corners.flatMap((b,i)=>a!==b && clearPath(a,b,8)?[i]:[]));
function route(from,to,fixtures=STORE.fixtures) {
  if(clearPath(from,to,7,fixtures)) return to;
  const dist=corners.map(v=>clearPath(from,v,6,fixtures)?distance(from,v):Infinity);
  const first=corners.slice(),seen=new Set();
  while(true) {
    let i=-1,best=Infinity;
    for(let j=0;j<corners.length;j++) {
      const cost=dist[j]+distance(to,corners[j]);
      if(cost<best && !seen.has(j)) {best=cost;i=j}
    }
    if(i<0) return to;
    const v=corners[i];
    if(clearPath(v,to,6,fixtures)) return first[i];
    seen.add(i);
    for(const j of links[i]) {
      const cost=dist[i]+distance(v,corners[j]);
      if(cost<dist[j]) {dist[j]=cost;first[j]=first[i]}
    }
  }
}
class Raid {
  constructor() {
    this.settings = {wobble:1.4, gravity:460, friction:1, speed:82, push:1, chaos:true, fire:true, security:true,collisions:true, slow:false};
    this.reset();
  }
  reset() {
    this.player=actor(256,159);
    this.guards=[[256,-76,0],[-115,-237,5],[629,-237,2]].map(([x,y,patrol],id)=>({
      ...actor(x,y),id,patrol,replan:0,grip:null,alert:0,wind:0,wait:0
    }));
    this.guard=this.guards[0];
    this.duel=null;
    this.duelCooldown=0;
    this.tug=null;
    this.items = [];
    this.held = null;
    this.time = 240;
    this.running = false;
    this.cash = 0;
    this.stats = {falls:0, grabs:0, sales:0, transit:0, hits:0, wins:0, losses:0};
    this.events = [];
    this.fixtures=STORE.fixtures.slice();
    this.broken=new Map();
    this.damage=new Map();
    this.wallsHit=new Set();
    this.ruins=new Set();
    this.signFall=null;
    this.signShattered=false;
    this.debris=[];this.impacts=[];
    this.stats.wrecked=0;
    this.stats.lost=0;
    this.resetChaos();
    this.stockStore();
  }
  resetChaos() {
    for(const o of [this.player,...this.guards,...this.items]) o.trapPush=null;
    this.bots=createBots();this.traps=createTraps();
    this.chaosHits=0;this.storm=0;this.chaosTime=0;
    this.lure=null;this.lureCooldown=0;this.shake=0;
    resetGun(this);
    resetPowers(this);
    resetFire(this);
  }
  damageFixture(f,power,x,y,dx,dy) {
    return smashFixture(this,f,power,x,y,dx,dy);
  }
  chaosStep(dt) {
    this.chaosTime+=dt;
    this.shake=Math.max(0,this.shake-dt);
    this.lureCooldown=Math.max(0,this.lureCooldown-dt);
    if(this.lure && (this.lure.time-=dt)<=0) this.lure=null;
    this.storm=Math.max(0,this.storm-dt);
    tickGun(this,dt);
    tickPowers(this,dt);
    if(!this.duel) tickFire(this,dt);
    tickTraps(this,dt);
    tickBots(this,dt);
    tickDebris(this,dt);
    if(this.storm) this.chaosHits=0;
    else if(this.chaosHits>=3) {
      this.chaosHits=0;
      this.storm=12;
      if(this.signFall===null) this.signFall=0;
      this.notify('LIQUIDATION · Gains ×2 !','alarm');
      for(const b of this.bots) b.replan=0;
    }
    if(this.signFall!==null && this.signFall<3) tickSign(this,dt);
  }
  stockStore() {
    for(const f of [...departments,...islands]) f.goods.forEach((name,i)=>this.add(name,f.x+(i-1)*46,f.y,15));
    for(const x of [234,278]) this.add('Apple',x,-174,21);
    this.add('Cart',292,154);
    this.add('Cart',135,216);
    this.add('Cart',-192,166);
    this.add('Cart',704,166);
    this.add('Drink',173,247,18);
    this.add('Drink',325,247,18);
  }
  add(name,x,y,z=0) {
    const spec=STORE.catalog[name];
    const item={...body(x,y,spec.radius,spec.mass),...spec,name,z,home:{x,y,z},yaw:0,spin:0,bank:motor()};
    if(name==='Cart') {item.cargo=[];item.baseMass=item.mass}
    this.items.push(item);
    return item;
  }
  spawn(name) {
    const p = this.player, r = STORE.catalog[name].radius;
    for(let d=24;d<450;d+=12) {
      for(let i=0;i<32;i++) {
        const a=Math.atan2(p.dy,p.dx)+i*Math.PI/16;
        const x=p.x+d*Math.cos(a), y=p.y+d*Math.sin(a);
        if(x<STORE.left+r || x>STORE.right-r || y<STORE.top+r || y>STORE.bottom-r || (y>218 && Math.abs(x-256)<52)) continue;
        if(this.fixtures.some(f=>Math.abs(f.x-x)<f.w/2+r && Math.abs(f.y-y)<f.h/2+r)) continue;
        if(this.items.every(o=>distance(o,{x,y})>r+o.radius)) return this.add(name,x,y);
      }
    }
  }
  nearest(source=this.player,filter=()=>true,reach=20) {
    let best,gap=reach;
    for(const o of this.items) {
      if(this.confiscated(o) || !filter(o)) continue;
      const g=distance(source,o)-o.radius;
      if(g<=gap && o.z-source.z<=36) {best=o;gap=g}
    }
    return best;
  }
  notify(text,sound='grab') {this.events.push({text,sound})}
  confiscated(o) {return this.guards.some(g=>g.grip===o)}
  alertGuards(seconds) {
    for(const g of this.guards) {
      g.alert=Math.max(g.alert,seconds);
      g.replan=0;
    }
  }
  startItem(o) {
    o.start??=this.time;
    if(merchandise(o)) this.alertGuards(7);
    this.stats.grabs++;
  }
  power(o) {
    if(o.name==='Bat') this.player.bat=5;
    else this.player.boost=14;
    this.notify(o.name==='Bat'?'Batte équipée · 5 coups':'Sprint renforcé · 14 s');
    this.items.splice(this.items.indexOf(o),1);
  }
  unload(cart,index) {
    const o=cart.cargo.splice(index,1)[0];
    if(!o) return;
    cart.mass-=o.mass;
    Object.assign(o,{x:cart.x,y:cart.y,z:18,vz:15,vx:cart.vx,vy:cart.vy});
    this.items.push(o);
    return o;
  }
  basket() {
    const cart=this.nearest(this.player,o=>o.cargo,36);
    if(!cart) return this.notify('Approche un panier','drop');
    const o=this.held===cart?this.nearest(cart,o=>!o.cargo,29):this.held;
    if(!o) {
      if(!this.held && cart.cargo.length) {
        this.held=this.unload(cart,-1);
        this.startItem(this.held);
        return;
      }
      return this.notify('Approche le panier du butin','drop');
    }
    if(o.tool) return this.power(o);
    if(o.cargo || cart.cargo.length>=4) return this.notify('Panier plein','drop');
    if(o===this.held) this.held=null;
    else this.startItem(o);
    cart.cargo.push(o);cart.mass+=o.mass;
    this.items.splice(this.items.indexOf(o),1);
    this.notify(STORE.names[o.name]+' · '+cart.cargo.length+'/4');
  }
  action(key) {
    const p=this.player;
    if(!this.time || p.fall) return;
    this.running=true;
    if(key==='duel') return challengeGuard(this);
    if(this.duel) return duelAction(this,key);
    if(key==='foam') return sprayFoam(this);
    if(this.settings.chaos && !this.tug) {
      if(key==='shoot') return fireGun(this);
      if(key==='grenade') return throwGrenade(this);
    }
    if(key==='lure') {
      if(!this.settings.chaos || this.lureCooldown) return;
      this.lure={x:p.x,y:p.y,time:6};this.lureCooldown=14;
      for(const bot of this.bots) bot.replan=0;
      this.notify('Leurre actif · Décampe !','alarm');
      return;
    }
    if(key==='hit') return this.strike();
    if(this.tug) {
      if(key==='grab' && this.tug.cool<=0) {
        this.tug.meter+=.133;this.tug.cool=.105;
        const g=this.tug.guard;
        p.vx+=(p.x-g.x)*.85;p.vy+=(p.y-g.y)*.85;
      }
      return;
    }
    if(key==='grab' && p.gripLock>0) return;
    if(key==='basket') return this.basket();
    if(key==='jump' && !p.z) {
      p.vz=120-(this.held?.mass||0)*2;
      p.bounce.velocity=2.1;
      p.pitch.velocity+=3*this.settings.wobble;
      this.events.push({sound:'jump'});
    }
    if(key==='grab' && !this.held) {
      const o=this.nearest();
      if(!o) return;
      if(o.tool) return this.power(o);
      this.held=o;
      p.pitch.velocity+=Math.min(5,o.mass*.35)*this.settings.wobble;
      this.startItem(o);
      o.vz=0;
      this.events.push({sound:'grab'});
    } else if(key==='throw' || key==='grab') this.release(key==='throw');
  }
  release(launch) {
    const p=this.player, o=this.held;
    if(!o) return;
    this.held=null;
    const force=launch ? 265*this.settings.push/(1+o.mass*.06) : 0;
    o.vx=p.vx*.75+p.dx*force;
    o.vy=p.vy*.75+p.dy*force;
    o.vz=launch && !o.cargo ? 93 : 0;
    if(launch) {
      const kick=this.settings.wobble*Math.min(24,o.mass*1.7);
      p.vx-=kick*p.dx;p.vy-=kick*p.dy;
      p.pitch.velocity-=kick*.32;
    }
    o.spin+=launch?7/(1+o.mass*.12):0;
    this.events.push({sound:launch?'throw':'drop'});
  }

  strike() {
    const p=this.player;
    if(p.swing>0) return;
    if(this.duel) return duelAction(this,'hit');
    const bat=p.bat>0;
    p.swing=.55;p.armed=bat;
    if(this.settings.chaos && powerStrike(this)) return;
    p.roll.velocity+=(bat?6:4)*this.settings.wobble;
    p.turn-=(bat?6:3)*this.settings.wobble;
    if(bat) p.bat--;
    this.events.push({sound:'throw'});
    const reach=bat?33:21;
    let contact=false;
    if(this.settings.chaos) {
      hitBots(this,bat);
      contact=strikeScenery(this,p,reach,bat);
    }
    if(this.settings.security) for(const g of this.guards) {
      if(g.fall || distance(p,g)>=reach || !clearPath(p,g,0,this.fixtures)) continue;
      contact=true;
      this.alertGuards(9);
      const d=Math.max(1,distance(p,g)),force=(bat?234:104)*this.settings.push;
      const x=(g.x-p.x)/d,y=(g.y-p.y)/d;
      g.vx=x*force;g.vy=y*force;p.vx-=x*20;p.vy-=y*20;
      if(bat || !g.immune) {
        this.knock(g,bat?2.55:.8);
        this.notify(bat?'Garde K.-O.':'Garde repoussé','hit');
      }
    }
    for(const o of this.items) {
      const dx=o.x-p.x,dy=o.y-p.y;
      if(o===this.held || this.confiscated(o) || o.z>26 || distance(p,o)>reach+o.radius ||
        dx*p.dx+dy*p.dy<0 || !clearPath(p,o,0,this.fixtures)) continue;
      contact=true;
      const speed=(bat?340:133)*this.settings.push/(1+o.mass*.11);
      o.vx+=speed*p.dx;o.vy+=speed*p.dy;o.vz=speed*.33;o.spin=speed*.06;
    }
    if(this.settings.chaos && !contact) ruinAt(this,p.x,p.y);
  }
  knock(a,duration,knockout=false) {
    if(a.fall>duration) return;
    if(this.duel && (a===this.player || a===this.duel.guard)) return;
    if(a!==this.player) {
      const g=a;
      if(g.grip) {g.grip.vx=g.vx*.5;g.grip.vy=g.vy*.5;g.grip=null}
      g.wind=0;g.wait=duration+.55;
      if(this.tug?.guard===g) this.tug=null;
    } else {
      if(this.settings.chaos && a.titan && !knockout) return;
      if(this.tug) {this.tug.guard.grip=this.held;this.held=null;this.tug=null}
      this.release(false);this.stats.falls++;
    }
    a.fall=duration;a.downTime=duration;a.immune=duration+1.35;
  }
  fall() {
    const p=this.player;
    if(p.immune>0 || p.z>0 || this.duel) return;
    this.knock(p,.82);
    this.notify('Chute !','hit');
  }
  security(dt,input) {
    this.duelCooldown=Math.max(0,this.duelCooldown-dt);
    if(!this.settings.security) {
      this.tug=null;
      if(this.duel) endDuel(this);
      for(const g of this.guards) {g.grip=null;g.wind=0;g.hunting=false}
      return;
    }
    for(const g of this.guards) this.stepGuard(g,dt,input);
  }
  stepGuard(g,dt,input) {
    const p=this.player;
    for(const k of ['alert','replan','wait']) g[k]=Math.max(0,g[k]-dt);
    if(g.fall) {g.vx*=Math.exp(-dt*3.4);g.vy*=Math.exp(-dt*3.4);return}
    if(this.duel) return duelStep(this,g,dt);
    if(this.tug?.guard===g) {
      const tug=this.tug;
      const d=Math.max(distance(p,g),1),nx=(p.x-g.x)/d,ny=(p.y-g.y)/d;
      const pull=clamp(nx*input.x+ny*input.y,0,1);
      tug.cool-=dt;
      tug.meter+=dt*(pull*.29-.245-.005*this.held.mass);
      g.dx=nx;g.dy=ny;p.dx=-nx;p.dy=-ny;
      const tension=(d-26)*48;
      g.vx+=(nx*(tension-210)-g.vx*9)*dt;
      g.vy+=(ny*(tension-210)-g.vy*9)*dt;
      p.vx-=nx*tension*dt;p.vy-=ny*tension*dt;
      if(tug.meter>=1) {
        p.gripLock=.5;
        // A second officer on the scene must give the winner a chance to escape.
        p.immune=Math.max(p.immune,1.2);
        this.knock(g,1.35);
        g.vx=-nx*104;g.vy=-ny*104;
        this.notify('Prise gagnée !');
      } else if(tug.meter<=0) {
        this.knock(p,1.05);g.replan=0;
        this.notify('Objet confisqué !','hit');
      }
      return;
    }
    const patrol=[{x:256,y:40},{x:492,y:30},{x:492,y:-247},{x:256,y:-357},{x:256,y:-237},{x:22,y:-237},{x:22,y:27}];
    const cart=this.held?.cargo?.length?this.held:this.items.find(o=>o.cargo?.length && distance(o,g)<200);
    const loot=this.held && (merchandise(this.held)||this.held.cargo?.length);
    const hunting=!g.grip && (loot || cart || g.alert>0);
    g.hunting=!!hunting;
    const target=g.grip?{x:256,y:-224}:hunting?(cart && !loot?cart:p):patrol[g.patrol];
    if(distance(g,target)<14) {
      if(g.grip) {
        const o=g.grip;
        Object.assign(o,o.home,{vx:0,vy:0,vz:0,spin:0,yaw:0});
        g.grip=null;g.alert=0;g.replan=0;
        this.notify('Butin remis en rayon','drop');
      } else if(!hunting) {g.patrol=(g.patrol+1)%patrol.length;g.replan=0}
    }
    if(!g.replan || !g.aim || distance(g,g.aim)<4) {
      g.aim=route(g,target,this.fixtures);g.replan=.24;
    }
    const d=Math.max(1,distance(g,g.aim));
    g.dx=(g.aim.x-g.x)/d;g.dy=(g.aim.y-g.y)/d;
    // Support officers move in but leave the contested grip to its owner.
    const backup=this.tug && !g.grip && distance(p,g)<48;
    const speed=g.wind||g.wait||backup?0:g.grip?53:hunting?[77,83,74][g.id]:32;
    const gain=1-Math.exp(-dt*9);
    g.vx+=(g.dx*speed-g.vx)*gain;g.vy+=(g.dy*speed-g.vy)*gain;

    if(!hunting || g.wait || this.tug) {g.wind=0;return}
    if(cart && distance(g,cart)<26 && cart!==this.held && clearPath(g,cart,0,this.fixtures)) {
      g.grip=this.unload(cart,-1);g.replan=0;g.wind=0;
      this.notify('Vol dans le panier !','hit');return;
    }
    if(distance(p,g)>26 || p.fall || p.immune || p.z>7 || !clearPath(g,p,0,this.fixtures)) {g.wind=0;return}
    if(this.held && merchandise(this.held)) {
      this.tug={guard:g,meter:.5,cool:0};g.wind=0;
      return;
    }
    g.wind+=dt;
    if(g.wind>.45) {
      g.swing=.55;
      const stolen=this.held?.cargo?.length?this.unload(this.held,-1):null;
      this.knock(p,1.25);
      p.vx=g.dx*95;p.vy=g.dy*95;
      g.grip=stolen;g.wind=0;g.wait=.8;g.replan=0;
      this.notify(stolen?'Étourdi · butin volé !':'Étourdi !','hit');
    }
  }
  balance(a,dt) {
    const player=a===this.player, held=player?this.held:a.grip;
    const wobble=this.settings.wobble*(player?1:.7);
    const weight=Math.min(1.4,(held?.mass||0)/14);
    const speed=Math.hypot(a.vx,a.vy);
    const walking=a.fall||a.z?0:clamp(speed/41,0,1);
    a.pace+=(speed/18-a.pace)*(1-Math.exp(-dt*15));
    a.stride+=(walking-a.stride)*(1-Math.exp(-dt*12));
    // Each planted foot shifts support across the body. At speed the legs
    // reach their maximum cadence and start skidding instead of cycling faster.
    const cadence=Math.min(12.75,6.1+speed*.044);
    a.step+=dt*cadence*clamp(speed/28,0,1)*(a.z||a.fall ? .22 : 1);
    const support=Math.sin(a.step)*a.stride;
    const heading=Math.atan2(a.dx,a.dy);
    const error=Math.atan2(Math.sin(heading-a.yaw),Math.cos(heading-a.yaw));
    const stiffness=270/(1+wobble*.54+weight*.35);
    a.turn+=dt*(stiffness*error-(25-6*wobble)*a.turn);
    a.turn=clamp(a.turn,-14,14);
    a.yaw+=a.turn*dt;

    // Project impulses into the moving torso frame. The shoulders keep going
    // when the feet brake. The support reaction below transfers sway back to the feet.
    const x=Math.sin(a.yaw),y=Math.cos(a.yaw);
    const dvx=a.vx-a.prevX,dvy=a.vy-a.prevY;
    a.prevX=a.vx;a.prevY=a.vy;
    const inertia=wobble*(.068+.021*weight);
    a.roll.velocity-=clamp((dvx*y-dvy*x)*inertia,-10,10);
    a.pitch.velocity-=clamp((dvx*x+dvy*y)*inertia,-10,10);
    const lateral=(a.vx*y-a.vy*x)/120;
    const twist=clamp(a.turn/10,-1,1);
    const stumble=a.stumble/.38;
    const effort=clamp(speed/125,0,1);
    const air=clamp(a.z/9,0,1);
    const k=118-20*weight;
    // Counter-rotate naturally on straight runs. Let the spring motors
    // take over on sharp turns, heavy landings and high instability settings.
    const wild=clamp((wobble-1.4)/.6,0,1);
    const flail=clamp(wild+stumble+air+Math.abs(twist)*.8+Math.abs(lateral),0,1);
    a.flail+=(flail-a.flail)*(1-Math.exp(-dt*(flail>a.flail?17:5)));
    const rollTarget=wobble*(support*(.05+.29*a.flail)+lateral*.21-twist*.24);
    const pitchTarget=.045+effort*.24+weight*.11+wobble*((.045+.06*a.flail)*Math.cos(2*a.step)*a.stride+air*.16+stumble*.32);
    drive(a.roll,rollTarget,k,5.1,dt,1.03);
    drive(a.pitch,pitchTarget,k,5.3,dt,1.1);
    const roll=a.roll.angle,forward=a.pitch.angle;
    a.leanX=x*forward+y*roll;
    a.leanY=y*forward-x*roll;
    a.sway=wobble*(.018+.067*a.flail)*support+roll*.055;
    drive(a.neck,-roll*.65-a.roll.velocity*.055,140,6,dt,.68);
    drive(a.nod,-forward*.64-a.pitch.velocity*.05,138,6,dt,.62);
    drive(a.bounce,-.12*stumble-.055*Math.abs(roll)-.055*weight,145,8,dt,.18);

    // Loose shoulders and elbows lag by different amounts. An arm on the
    // falling side spreads wide to counterbalance a turn or a missed step.
    for(const {side,swing,spread,curl} of a.arms) {
      const lift=side*roll;
      const swingTarget=-side*Math.cos(a.step)*a.stride*(.56+.31*wobble)-forward*.64;
      const flare=Math.abs(roll)*.93+Math.max(0,lift)*.55+Math.abs(twist)*.48+air*.8+stumble*.83;
      drive(swing,swingTarget-a.pitch.velocity*.043,128,6.6,dt,1.64);
      drive(spread,.14+wobble*(.12*a.stride+flare*.73),100,6.4,dt,2.32);
      drive(curl,-.28-.45*effort+.09*swing.velocity-.32*air,110,6.8,dt,1.65);
    }
    a.fall=Math.max(0,a.fall-dt);
    a.immune=Math.max(0,a.immune-dt);
    a.swing=Math.max(0,a.swing-dt);
    a.block=Math.max(0,a.block-dt);
    a.counter=Math.max(0,a.counter-dt);
    a.boost=Math.max(0,a.boost-dt);
    a.stumble=Math.max(0,a.stumble-dt);
    a.gripLock=Math.max(0,(a.gripLock||0)-dt);
  }
  move(dt,input) {
    const p=this.player,cfg=this.settings;
    const len=Math.hypot(input.x,input.y),load=this.held?.mass||0;
    if(len && !p.fall) {p.dx=input.x/len;p.dy=input.y/len}
    const speed=len&&!p.fall ? cfg.speed*(p.boost?1.45:1)*(input.run?1.65:1)/(1+(this.held?.cargo ? .024 : .062)*load) : 0;
    const w=cfg.wobble, moving=Math.hypot(p.vx,p.vy);
    const opposition=clamp((moving-p.vx*p.dx-p.vy*p.dy)/150,0,1);
    const grounded=!p.fall && !p.z;
    // A hard cut at speed loads the supporting leg. Give it time to recover
    // before the next cut or the player will go down.
    if(grounded && len && !p.immune && !this.tug) {
      p.stress+=dt*w*opposition*clamp((moving-42)/64,0,1)*5.8;
      if(p.stress>.32 && !p.stumble) {
        p.stumble=.38;
        p.bounce.velocity=-1.8;
      }
      if(p.stress>1.04) this.fall();
    }
    p.stress=p.fall?0:Math.max(0,p.stress-dt*.45);
    const slip=1+w*(len ? .22+.93*opposition : .97)+p.stumble*2.6;
    const grip=cfg.friction*(p.fall?2:p.z?2.3:14/slip)/(1+load*.04);
    const gain=1-Math.exp(-dt*grip);
    const traction=grounded && !this.tug ? w*clamp(moving/72,0,1) : 0;
    const sway=traction*(15*p.roll.angle+(3+6*p.flail)*Math.sin(p.step));
    const pace=speed*(1+(.03+.057*p.flail)*traction*Math.cos(2*p.step));
    p.vx+=(pace*p.dx+sway*p.dy-p.vx)*gain;
    p.vy+=(pace*p.dy-sway*p.dx-p.vy)*gain;
    if(moving>95 && STORE.spills.some(s=>distance(s,p)<13 && !damagedFloor(this,s))) this.fall();
  }
  carry(o,a,dt) {
    const reach=o.cargo?21:12, spring=340/(1+o.mass*.06);
    const sway=o.cargo?1.5:4.5;
    const dx=a.x+a.dx*reach+a.leanX*sway-o.x;
    const dy=a.y+a.dy*reach+a.leanY*sway-o.y;
    const tension=this.tug && a===this.player;
    const fx=dx*spring+(a.vx-o.vx)*21,fy=dy*spring+(a.vy-o.vy)*21;
    o.vx+=fx*dt;o.vy+=fy*dt;
    const recoil=dt*Math.min(.16,o.mass*.009);
    a.vx-=fx*recoil;a.vy-=fy*recoil;
    if(tension) {
      const g=this.tug.guard;
      o.vx+=((g.x+g.dx*12-o.x)*spring+(g.vx-o.vx)*21)*dt;
      o.vy+=((g.y+g.dy*12-o.y)*spring+(g.vy-o.vy)*21)*dt;
    }
    const target=a.z+STORE.lift[o.name]+(o.cargo?0:a.bounce.angle*13);
    o.vz+=((target-o.z)*360-25*o.vz)*dt;
    o.z=Math.max(0,o.z+o.vz*dt);
    const turn=Math.atan2(a.dx,a.dy)-o.yaw;
    o.spin+=(Math.atan2(Math.sin(turn),Math.cos(turn))*spring-18*o.spin)*dt;
    if(!o.cargo) {
      const tilt=-.56*a.roll.angle-.013*o.spin;
      drive(o.bank,tilt,spring*.55,8,dt,.55);
    }
  }
  sell() {
    const e=STORE.exit;
    this.items=this.items.filter(o=>{
      if(o.destroyed) return false;
      if(o.tool || this.confiscated(o) || (this.tug && o===this.held) ||
         Math.abs(o.x-e.x)>e.w/2 || Math.abs(o.y-e.y)>e.h/2 || o.z>15.5) return true;
      if(o.cargo && !o.cargo.length) return true;
      const sold=o.cargo||[o];
      const value=sold.reduce((sum,item)=>sum+item.price,0);
      const reward=this.storm?value*2:value;
      this.cash+=reward;
      for(const g of this.guards) {g.alert=0;g.wind=0}
      for(const item of sold) {
        this.stats.sales++;
        this.stats.transit+=(item.start??this.time)-this.time;
        if(o.cargo) o.mass-=item.mass;
      }
      this.notify('+'+reward+' $','sale');
      if(o.cargo) {o.cargo=[];return true}
      if(o===this.held) this.held=null;
      return false;
    });
    if(!this.items.some(o=>merchandise(o)||o.cargo?.length)) this.time=0;
  }

  impact(o,speed) {
    if(speed<46 || o.cool>0) return;
    o.cool=.25;
    this.stats.hits++;
    if(o===this.player && speed>117) this.fall();
    if(this.guards.includes(o) && speed>75 && !o.immune) this.knock(o,1.3);
    if(o.cargo?.length && speed>93) {
      const loose=this.unload(o,-1);
      loose.vx*=-.6;loose.vy*=-.6;loose.vz=55;
      this.notify('Le panier perd un objet','hit');
    }
    if(this.settings.chaos && o.name && speed>(o.cargo?138:Math.min(167,o.fragile??140))) {
      o.cracks=(o.cracks||0)+1;
      if(o.cracks>=2) {
        destroyItem(this,o);
        return;
      }
    }
    if(speed>o.fragile && o.price>1) {
      const loss=Math.ceil(o.price*.25);
      o.price-=loss;
      this.events.push({sound:'hit',x:o.x,y:o.y,text:'-$'+loss});
    }
  }
  walls(o) {
    const r=o.radius, s=STORE;
    const resolve=(nx,ny,depth,f=null)=>{
      const speed=-(o.vx*nx+o.vy*ny);
      if(this.settings.chaos && speed>58 && breakContact(this,o,f,nx,ny,speed)) return;
      o.x+=nx*depth; o.y+=ny*depth;
      if(speed<=0) return;
      this.impact(o,speed);
      const force=speed*(o===this.player?1.08:1.48);
      o.vx+=nx*force; o.vy+=ny*force;
    };
    if(o.x<s.left+r) resolve(1,0,s.left+r-o.x);
    if(o.x>s.right-r) resolve(-1,0,o.x-s.right+r);
    if(o.y<s.top+r) resolve(0,1,s.top+r-o.y);
    if(o.y>s.bottom-r) resolve(0,-1,o.y-s.bottom+r);
    for(const f of this.fixtures) {
      if(o.z>=s.surface[f.kind] || Math.abs(o.x-f.x)>f.w/2+r || Math.abs(o.y-f.y)>f.h/2+r) continue;
      const dx=o.x-f.x, dy=o.y-f.y;
      const x=dx-clamp(dx,-f.w/2,f.w/2), y=dy-clamp(dy,-f.h/2,f.h/2);
      const d=Math.hypot(x,y);
      if(d<r && d>0) resolve(x/d,y/d,r-d,f);
      if(d===0) {
        const xDepth=f.w/2-Math.abs(dx), yDepth=f.h/2-Math.abs(dy);
        if(xDepth<yDepth) resolve(Math.sign(dx)||1,0,r+xDepth,f);
        else resolve(0,Math.sign(dy)||1,r+yDepth,f);
      }
    }
  }
  bump(a,b) {
    // A pushed cart still collides with the guard, other carts and loose props.
    if(Math.abs(a.x-b.x)>a.radius+b.radius || Math.abs(a.y-b.y)>a.radius+b.radius) return;
    if(this.confiscated(a) || this.confiscated(b)) return;
    if((a===this.held || b===this.held) && (!this.held.cargo || a===this.player)) return;
    if(b.z-a.z>(a.name?14:28) || a.z-b.z>14) return;
    const d=distance(a,b), overlap=a.radius+b.radius-d;
    if(overlap<=0) return;
    const x=d?(a.x-b.x)/d:1, y=d?(a.y-b.y)/d:0;
    const w=b.mass/(a.mass+b.mass);
    const speed=Math.max(0,(b.vx-a.vx)*x+(b.vy-a.vy)*y);
    if(this.settings.chaos && !this.duel && a===this.player && !a.fall && speed>105) {
      if(this.guards.includes(b) && !b.immune) {
        this.knock(b,1.25);
        this.alertGuards(8);
        this.notify('Charge !','hit');
        this.chaosHits++;
      }
      if(b.name || this.guards.includes(b)) {
        const kick=speed*1.34*this.settings.push;
        b.vx-=x*kick;b.vy-=y*kick;
        if(b.name && !b.cargo) b.vz=54;
        a.stumble=.22;
      }
    }
    const impulse=speed*(1+.45*this.settings.push);
    a.x+=x*overlap*w; a.y+=y*overlap*w;
    b.x-=x*overlap*(1-w); b.y-=y*overlap*(1-w);
    a.vx+=x*impulse*w; a.vy+=y*impulse*w;
    b.vx-=x*impulse*(1-w); b.vy-=y*impulse*(1-w);
    this.impact(a,speed*w); this.impact(b,speed*(1-w));
    const twist=clamp((b.vy-a.vy)*x-(b.vx-a.vx)*y,-speed,speed);
    if(a.name) a.spin+=twist*.04*w;
    if(b.name) b.spin+=twist*.04*(1-w);
  }
  tick(dt,input) {
    const p=this.player, cfg=this.settings;
    if(input.x || input.y) this.running=true;
    if(!this.running || !this.time) return;
    this.time=Math.max(0,this.time-dt);
    this.balance(p,dt);
    for(const g of this.guards) this.balance(g,dt);
    this.move(dt,input);
    this.security(dt,input);
    if(cfg.chaos) this.chaosStep(dt);
    const bodies=this.settings.security?[p,...this.guards,...this.items]:[p,...this.items];
    for(const o of bodies) {
      o.cool-=dt;
      const carrier=o===this.held?p:this.guards.find(g=>g.grip===o);
      if(carrier) {
        this.carry(o,carrier,dt);
      } else {
        let floor=0;
        for(const f of this.fixtures) {
          const height=STORE.surface[f.kind];
          if(o.z<height || Math.abs(o.x-f.x)>f.w/2+o.radius || Math.abs(o.y-f.y)>f.h/2+o.radius) continue;
          const dx=Math.max(0,Math.abs(o.x-f.x)-f.w/2);
          const dy=Math.max(0,Math.abs(o.y-f.y)-f.h/2);
          if(dx*dx+dy*dy<o.radius**2) floor=height;
        }
        if(o.name) {
          if(o.bank.angle || o.bank.velocity) drive(o.bank,0,190,18,dt,.55);
          o.spin*=Math.exp(-dt*(o.z>floor?.5:5));
          const drag=Math.exp(-dt*(o.z>floor?.45:o.drag*cfg.friction));
          o.vx*=drag; o.vy*=drag;
        }
        o.vz-=cfg.gravity*dt;
        o.z+=o.vz*dt;
        if(o.z<=floor) {
          if(o===p && o.vz < -45) {
            if(cfg.chaos && !this.duel) landPowers(this);
            p.bounce.velocity=-Math.min(3.6,-o.vz*.033);
            p.pitch.velocity+=4.2*cfg.wobble;
            p.roll.velocity+=Math.cos(p.step)*3.2*cfg.wobble;
          }
          o.z=floor;
          o.vz=o.name && o.vz<-25 ? -o.vz*(o.name==='Ball'?.76:.25) : 0;
        }
      }
      if(o.name) o.yaw+=o.spin*dt;
      o.x+=o.vx*dt; o.y+=o.vy*dt;
      this.walls(o);
    }
    if(cfg.collisions) {
      for(let i=0;i<bodies.length;i++) {
        for(let j=i+1;j<bodies.length;j++) this.bump(bodies[i],bodies[j]);
        this.walls(bodies[i]);
      }
    }
    if(this.held && !this.tug && distance(this.held,p)>40) this.release(false);
    this.sell();
  }
}
