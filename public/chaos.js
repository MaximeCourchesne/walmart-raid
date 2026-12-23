// Traps share the gameplay coordinates used by STORE. Springs and soap are
// laid out in runs so a well-aimed throw can set off a whole aisle.
function createTraps() {
  const traps=[];
  function place(kind,x,y,dx,dy) {
    traps.push({kind,x,y,dx,dy,radius:kind==='spring'?12:16,cool:0,flash:0});
  }
  function run(x,y,dx,dy,turnX,turnY) {
    place('spring',x,y,dx,dy);
    place('soap',x+80*dx,y+80*dy,dx,dy);
    place('spring',x+141*dx,y+141*dy,turnX,turnY);
  }
  run(218,51,0,-1,1,0);
  run(363,143,1,0,0,-1);
  run(36,-141,0,1,0,1);
  run(479,-198,0,1,-1,0);
  // The two outer wings and the rear grocery aisles have clear runways.
  for(const x of [-286,798]) run(x,105,0,-1,0,-1);
  for(const x of [-206,130,382,718]) run(x,-472,0,1,0,1);
  return traps;
}

function tickTraps(raid,dt) {
  if(!raid.settings.chaos) return;
  const {player,guards,traps}=raid;
  const frenzy=raid.storm>0;
  for(const trap of traps) {
    trap.cool=Math.max(0,trap.cool-dt);
    trap.flash=Math.max(0,trap.flash-dt);
  }

  function touch(o,person) {
    if(raid.duel && (o===raid.player || o===raid.duel.guard)) {
      o.trapPush=null;
      return;
    }
    // Feed a short directional push into the ordinary collision solver.
    // Never teleport or restore velocity after a wall reverses the motion.
    const push=o.trapPush;
    if(push) {
      push.left-=dt;
      const parallel=o.vx*push.dx+o.vy*push.dy;
      if(push.left<=0 || parallel<0 || o===raid.held || raid.confiscated(o)) {
        o.trapPush=null;
      } else {
        const gain=1-Math.exp(-dt*30);
        o.vx+=(push.dx*push.speed-o.vx)*gain;
        o.vy+=(push.dy*push.speed-o.vy)*gain;
      }
    }
    // A jumping character clears a plate. A held cart still touches the
    // floor on its wheels but a carried prize doesn't trigger another hit.
    if(o.z>.5 || o.vz>0 || raid.confiscated(o) || (o===raid.held && !o.cargo)) return;
    const speed=Math.hypot(o.vx,o.vy);
    if(!person && speed<5 && o.vz>=-5) return;
    for(const trap of traps) {
      if(damagedFloor(raid,trap)) continue;
      const radius=trap.radius+o.radius*.4;
      if(trap.cool>0 || Math.abs(o.x-trap.x)>radius ||
        (o.x-trap.x)**2+(o.y-trap.y)**2>radius**2) continue;

      const spring=trap.kind==='spring';
      trap.flash=.4;
      trap.cool=frenzy?1.25:2.6;
      raid.chaosHits++;
      if(raid.tug && (o===player || o===raid.tug.guard)) raid.tug=null;
      if(o.cargo && o===raid.held) raid.release(false);
      if(o.cargo?.length) raid.impact(o,108);
      // Soap preserves incoming momentum. Slow entrants follow the slope.
      const glide=!spring && speed>35;
      const dx=glide?o.vx/speed:trap.dx,dy=glide?o.vy/speed:trap.dy;
      const power=(frenzy?1.16:1)*(spring?144:180);
      o.vx=dx*power;o.vy=dy*power;
      o.trapPush={dx,dy,speed:power,left:spring?.57:.43};
      if(spring) o.vz=148;
      if(person) {
        o.stumble=.38;
        o.turn+=(dx||dy)*(spring?6:12);
        o.roll.velocity+=(dx||dy)*7;
        if(o!==player) {o.replan=0;o.wind=0}
      } else {
        o.spin+=(dx||dy)*(spring?9:16);
      }
      if(o===player) raid.notify(spring?'Décollage !':'Ça glisse !',spring?'spring':'slide');
      else if(distance(player,trap)<160) raid.events.push({sound:spring?'spring':'slide'});
      return;
    }
  }
  touch(player,true);
  if(raid.settings.security) for(const g of guards) touch(g,true);
  for(const o of raid.items) touch(o,false);
}
