// Floor scrubbers. The warning locks their heading, so a last-second sidestep
// or a decoy can turn a charge against another scrubber or the guard.
const docks=[[215,119],[297,34],[219,-124],[490,135],[24,119],[256,-300],
  [45,-395],[633,-400],[-212,0],[733,-46]];

function createBots() {
  return docks.map(([x,y],id)=>({
    ...body(x,y,10,18), id, dx:id%2?1:-1, dy:0, flash:0,
    mode:'patrol',timer:2+id*.17, replan:0, aim:null, home:{x,y}
  }));
}
function changeMode(bot,mode,timer) {
  bot.mode=mode;
  bot.timer=timer;
  bot.replan=0;
}
function stunBot(raid,bot,x,y,force) {
  changeMode(bot,'stunned',2.6);
  bot.vx=x*force;bot.vy=y*force;
  bot.flash=.38;
  raid.chaosHits++;
}
function hitBots(raid,bat) {
  const p=raid.player;
  for(const b of [...raid.bots]) {
    const d=distance(p,b);
    if(d>(bat?37:24) || !clearPath(p,b,0,raid.fixtures)) continue;
    const x=d?(b.x-p.x)/d:p.dx,y=d?(b.y-p.y)/d:p.dy;
    if(b.mode==='stunned') {
      scatter(raid,b.x,b.y,6,x,y,'rack',true);
      raid.bots.splice(raid.bots.indexOf(b),1);
      raid.stats.wrecked++;raid.chaosHits++;
      raid.notify('Robot en pièces !','crash');
      continue;
    }
    stunBot(raid,b,x,y,(bat?246:128)*raid.settings.push);
    p.vx-=20*x;p.vy-=20*y;
    raid.notify('Robot renvoyé !','hit');
  }
}
function chargeTarget(raid,bot) {
  if(raid.duel) return null;
  const p=raid.player;
  if(raid.lure) return raid.lure;
  if(raid.storm || distance(p,bot)<100) return p;
  return null;
}
function steerBot(raid,b,dt) {
  if(raid.duel) {
    const p=raid.player,g=raid.duel.guard;
    const dp=distance(b,p),dg=distance(b,g);
    const nearest=dp<dg?p:g,d=Math.min(dp,dg);
    if(d<68) {
      b.dx=d?(b.x-nearest.x)/d:1;b.dy=d?(b.y-nearest.y)/d:0;
      // Between fighters, exit sideways instead of bouncing between them.
      const span=distance(p,g);
      if(Math.max(dp,dg)<68 && span && (b.x-p.x)*(b.x-g.x)+(b.y-p.y)*(b.y-g.y)<0) {
        const side=Math.sign((g.x-p.x)*(b.y-p.y)-(g.y-p.y)*(b.x-p.x))||1;
        b.dx=side*(p.y-g.y)/span;b.dy=side*(g.x-p.x)/span;
      }
      b.vx=b.dx*62;b.vy=b.dy*62;
      return;
    }
  }
  const target=chargeTarget(raid,b);
  const storm=raid.storm>0;
  const d=target?distance(b,target):Infinity;
  const aligned=d<108 && clearPath(b,target,9,raid.fixtures);
  if(aligned && b.timer<=0 && (raid.lure || !raid.player.fall)) {
    if(d>0) {b.dx=(target.x-b.x)/d;b.dy=(target.y-b.y)/d}
    b.vx=b.vy=0;
    changeMode(b,'windup',storm?.58:.9);
    if(distance(raid.player,b)<154) raid.events.push({sound:'warning'});
    return;
  }
  if(target && (storm || raid.lure || aligned)) {
    if(b.replan<=0) {
      b.aim=aligned?target:route(b,target,raid.fixtures);
      b.replan=.55+.02*b.id;
    }
    const gap=distance(b,b.aim);
    if(gap>1) {b.dx=(b.aim.x-b.x)/gap;b.dy=(b.aim.y-b.y)/gap}
  } else if(distance(b,b.home)>82) {
    const gap=distance(b,b.home);
    b.dx=(b.home.x-b.x)/gap;b.dy=(b.home.y-b.y)/gap;
  }
  const speed=target?(storm?74:raid.lure?65:26):18;
  const gain=1-Math.exp(-dt*6);
  b.vx+=(b.dx*speed-b.vx)*gain;
  b.vy+=(b.dy*speed-b.vy)*gain;
}
function botContact(raid,b) {
  const dashing=b.mode==='dash';
  const flying=b.mode==='stunned' && Math.hypot(b.vx,b.vy)>62;
  if(!dashing && !flying) return;
  const speed=Math.hypot(b.vx,b.vy);
  const dx=b.vx/(speed||1),dy=b.vy/(speed||1);
  const p=raid.player;
  for(const a of [p,...raid.guards]) {
    if(raid.duel && (a===p || a===raid.duel.guard)) continue;
    if((a!==p && !raid.settings.security) || a.fall || a.immune || a.z>7 ||
       (flying && a===p) || distance(a,b)>a.radius+b.radius) continue;
    raid.knock(a,a===p?.84:2.3);
    a.vx=dx*144;a.vy=dy*144;
    raid.notify(a===p?'Percuté !':'Le garde a pris le choc !','hit');
    stunBot(raid,b,-dx,-dy,52);
    return;
  }
  for(const o of raid.items) {
    if(o.z>9 || raid.confiscated(o) || distance(b,o)>b.radius+o.radius) continue;
    if(o===raid.held) raid.release(false);
    const force=235/(1+o.mass*.036);
    o.vx=dx*force;o.vy=dy*force;o.spin+=7;
    o.vz=o.cargo?26:88;
    raid.impact(o,speed*.78);
    stunBot(raid,b,-dx,-dy,45);
    raid.events.push({sound:'hit'});
    return;
  }
  for(const other of raid.bots) {
    if(other===b || other.mode==='stunned' || distance(b,other)>20) continue;
    stunBot(raid,other,dx,dy,173);
    stunBot(raid,b,-dx,-dy,65);
    if(distance(p,b)<150) raid.notify('Carambolage !','hit');
    return;
  }
}
function tickBots(raid,dt) {
  for(const b of raid.bots) {
    b.flash=Math.max(0,b.flash-dt);
    b.cool-=dt;b.timer=Math.max(0,b.timer-dt);b.replan-=dt;
    if(raid.duel && (b.mode==='dash' || b.mode==='windup')) {
      changeMode(b,'patrol',1);
      b.aim=null;b.vx=b.vy=0;
    }
    if(b.mode==='patrol') steerBot(raid,b,dt);
    else if(b.mode==='windup') {
      if(b.timer>0) continue;
      const speed=raid.storm?237:190;
      b.vx=speed*b.dx;b.vy=speed*b.dy;
      changeMode(b,'dash',108/speed);
    } else if(b.mode==='stunned') {
      b.vx*=Math.exp(-dt*3.2);b.vy*=Math.exp(-dt*3.2);
      if(!b.timer) changeMode(b,'patrol',.9);
    } else if(!b.timer) {
      changeMode(b,'patrol',raid.storm?.6:1.9);
      b.vx*=.15;b.vy*=.15;
    }
    b.x+=b.vx*dt;b.y+=b.vy*dt;
    const vx=b.vx,vy=b.vy;
    raid.walls(b);
    if(vx!==b.vx || vy!==b.vy) {
      if(b.mode==='dash') {
        // A miss that runs into a shelf earns a short window to escape.
        changeMode(b,'stunned',1.55);b.flash=.32;
        if(distance(raid.player,b)<145) raid.events.push({sound:'hit'});
      }
      if(vx!==b.vx) b.dx=-b.dx;
      if(vy!==b.vy) b.dy=-b.dy;
    }
    botContact(raid,b);
  }
}
