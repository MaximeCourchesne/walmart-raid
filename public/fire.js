// Use the same 3 m bays for fire, radar and structural damage. The fire front
// advances once per bay. Burned concrete and foam barriers don't carry it.
function resetFire(raid) {
  raid.fires=new Map();
  raid.burned=new Set();
  raid.foam=null;raid.foamCool=0;raid.fireStep=0;
  if(raid.settings.fire && raid.settings.chaos) ignite(raid,167,24);
}
function ignite(raid,x,y) {
  if(!raid.settings.chaos || !raid.settings.fire || x<STORE.left || x>=STORE.right ||
      y<STORE.top || y>STORE.bottom) return;
  const id=bayIndex(x,y);
  if(raid.fires.has(id) || raid.burned.has(id)) return;
  const {left,top,size,cols}=STRUCTURE;
  const cx=left+(id%cols+.5)*size,cy=top+(Math.floor(id/cols)+.5)*size;
  if(distance({x:cx,y:cy},STORE.exit)<60) return;
  const fuel=raid.fixtures.filter(f=>Math.abs(f.x-cx)<f.w/2+26 && Math.abs(f.y-cy)<f.h/2+26);
  raid.fires.set(id,{id,x:cx,y:cy,fuel,age:0,spread:(fuel.length?5:8)+(id%7)*.27});
}
function sprayFoam(raid) {
  if(!raid.settings.chaos || !raid.settings.fire || raid.foamCool) return;
  const p=raid.player;
  raid.foam={x:p.x,y:p.y,age:0};
  raid.foamCool=5;
  let n=0;
  for(const [id,f] of raid.fires) if(distance(p,f)<108) {
    raid.fires.delete(id);raid.burned.add(id);n++;
  }
  raid.notify(n?n+' foyer'+(n>1?'s éteints':' éteint'):'Aucun feu à proximité','slide');
}
function tickFire(raid,dt) {
  if(!raid.settings.fire) return;
  if(raid.foam && (raid.foam.age+=dt)>.74) raid.foam=null;
  raid.foamCool=Math.max(0,raid.foamCool-dt);
  // At 10 Hz even a fully ablaze store only needs one lookup per body.
  raid.fireStep+=dt;
  if(raid.fireStep<.1) return;
  const delta=raid.fireStep;
  raid.fireStep=0;
  if(!raid.fires.size) return;
  for(const [id,f] of raid.fires) {
    f.age+=delta;
    if(!f.lit && f.age>=f.spread) {
      f.lit=true;
      for(const [dx,dy] of [[0,-54],[0,54],[-54,0],[54,0]]) ignite(raid,f.x+dx,f.y+dy);
      for(const rack of f.fuel) {
        const x=clamp(f.x,rack.x-rack.w/2,rack.x+rack.w/2);
        const y=clamp(f.y,rack.y-rack.h/2,rack.y+rack.h/2);
        raid.damageFixture(rack,1,x,y,0,1);
      }
      ruinAt(raid,f.x,f.y);
    }
    if(f.age>f.spread+5) {
      raid.fires.delete(id);raid.burned.add(id);
    }
  }
  const hot=o=>{
    const f=raid.fires.get(bayIndex(o.x,o.y));
    return f && f.age>.65 && distance(o,f)<25 && o.z<12;
  };
  for(const a of [raid.player,...raid.guards]) {
    if(a.immune || a.fall || a.titan || !hot(a) || (a!==raid.player && !raid.settings.security)) continue;
    const f=raid.fires.get(bayIndex(a.x,a.y)),d=distance(a,f);
    raid.knock(a,.68);
    a.vx=d?(a.x-f.x)*136/d:136;a.vy=d?(a.y-f.y)*136/d:0;
    a.vz=67;
    if(a===raid.player) raid.notify('Ça brûle ! X · Extincteur','warning');
  }
  for(const o of raid.items) {
    if(o===raid.held || raid.confiscated(o) || !hot(o)) {o.heat=0;continue}
    o.heat=(o.heat||0)+delta;
    if(o.heat>2.4) destroyItem(raid,o);
  }
}