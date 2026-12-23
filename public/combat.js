// One officer accepts a challenge. The others give the fighters space until
// the bell. Combatants keep movement, recoil and solid obstacles.
function faceOpponent(p,g) {
  const d=distance(p,g);
  if(!d) return;
  p.dx=(g.x-p.x)/d;
  p.dy=(g.y-p.y)/d;
}
function challengeGuard(raid) {
  if(raid.duel) return endDuel(raid);
  if(!raid.settings.security) return raid.notify('Active les gardes dans le labo','drop');
  if(raid.tug) return raid.notify('Termine la lutte pour le butin','drop');
  if(raid.duelCooldown) return raid.notify('Prochain duel dans '+Math.ceil(raid.duelCooldown)+' s','drop');
  const p=raid.player;
  const guard=raid.guards.filter(g=>!g.fall && !g.grip)
    .sort((a,b)=>distance(a,p)-distance(b,p))[0];
  if(!guard) return raid.notify('Aucun garde disponible','drop');
  raid.release(false);
  for(const g of raid.guards) {
    g.replan=g.wind=g.block=0;
    g.hunting=g===guard;
  }
  guard.wait=p.swing=p.block=p.counter=0;
  p.armed=false;
  faceOpponent(p,guard);
  faceOpponent(guard,p);
  raid.duel={guard,playerHP:5,guardHP:5,time:30,blockCooldown:0};
  raid.notify('Duel · R frappe · V parade','alarm');
}
function endDuel(raid,result) {
  const p=raid.player,g=raid.duel.guard;
  raid.duel=null;
  raid.duelCooldown=6;
  g.wind=g.replan=g.block=p.block=p.counter=0;
  g.hunting=false;
  if(!result) {
    raid.notify('Fin du duel','drop');
    return;
  }
  const won=result==='win';
  const loser=won?g:p;
  const d=distance(p,g)||1;
  const kick=(won?216:-135)*raid.settings.push/d;
  loser.vx=(g.x-p.x)*kick;
  loser.vy=(g.y-p.y)*kick;
  loser.vz=70;
  raid.knock(loser,won?12:2.5,true);
  if(won) {
    raid.stats.wins++;
    p.immune=2;
    for(const other of raid.guards) if(other!==g) other.wait=Math.max(other.wait,2);
    raid.notify('Victoire · Garde K.-O. 12 s','sale');
  } else {
    raid.stats.losses++;
    raid.notify('K.-O. · Le garde gagne','hit');
  }
}
function duelAction(raid,key) {
  const duel=raid.duel,p=raid.player,g=duel.guard;
  if(key==='block' && !duel.blockCooldown && p.swing<.3) {
    p.block=.42;
    duel.blockCooldown=.82;
    p.pitch.velocity+=1.5;
    raid.events.push({sound:'grab'});
    return;
  }
  if(key!=='hit' || p.swing || p.block) return;
  p.swing=.55;
  p.turn-=4;
  p.roll.velocity+=5;
  const d=distance(p,g)||1;
  faceOpponent(p,g);
  raid.events.push({sound:'throw'});
  if(d>26 || Math.abs(p.z-g.z)>12 || !clearPath(p,g,0,raid.fixtures)) return;
  if(g.block && !p.counter) {
    p.vx-=p.dx*44;p.vy-=p.dy*44;
    raid.notify('Coup bloqué','hit');
    return;
  }
  const counter=p.counter>0;
  duel.guardHP=Math.max(0,duel.guardHP-(counter?2:1));
  p.counter=0;
  const force=(counter?108:51)*raid.settings.push;
  g.vx=p.dx*force;g.vy=p.dy*force;
  g.pitch.velocity-=6;
  raid.shake=Math.max(raid.shake,counter?.14:.065);
  raid.events.push({sound:'hit'});
  if(!duel.guardHP) endDuel(raid,'win');
}
function duelStep(raid,g,dt) {
  const duel=raid.duel,p=raid.player,d=distance(g,p)||1;
  const gain=1-Math.exp(-dt*10);
  if(g!==duel.guard) {
    const speed=d<62?-58:0;
    g.dx=(p.x-g.x)/d;g.dy=(p.y-g.y)/d;
    g.vx+=(speed*g.dx-g.vx)*gain;g.vy+=(speed*g.dy-g.vy)*gain;
    return;
  }
  duel.blockCooldown=Math.max(0,duel.blockCooldown-dt);
  // Scrubbers cannot decide a boxing match.
  p.immune=Math.max(p.immune,.05);
  g.immune=Math.max(g.immune,.05);
  duel.time=Math.max(0,duel.time-dt);
  if(!duel.time) return endDuel(raid,duel.playerHP===duel.guardHP?null:
    duel.playerHP>duel.guardHP?'win':'loss');
  // Movement input has already driven the player's feet. Keep the torso
  // turned toward the opponent while backing up or sidestepping.
  if(d<72) faceOpponent(p,g);
  if(clearPath(g,p,g.radius,raid.fixtures)) {
    g.aim=p;
    g.replan=0;
  } else if(!g.replan || !g.aim || distance(g,g.aim)<4) {
    g.aim=route(g,p,raid.fixtures);
    g.replan=.22;
  }
  faceOpponent(g,g.aim);
  const speed=g.wind||d<17?0:d>45?102:56;
  g.vx+=(speed*g.dx-g.vx)*gain;g.vy+=(speed*g.dy-g.vy)*gain;
  if(g.wait) return;
  const inReach=d<25 && Math.abs(p.z-g.z)<12 && clearPath(g,p,0,raid.fixtures);
  if(!g.wind && !inReach) return;
  if(!g.wind) raid.events.push({sound:'warning'});
  g.wind+=dt;
  if(g.wind<.68) return;
  g.swing=.55;g.wind=0;g.wait=.64;
  g.roll.velocity+=6;
  if(!inReach) return;
  if(p.block) {
    p.counter=.9;
    p.block=p.swing=0;
    g.wait=.95;
    g.pitch.velocity-=4;
    raid.notify('Parade ! R pour contrer ×2','spring');
    return;
  }
  duel.playerHP--;
  g.block=.37;
  p.pitch.velocity-=5;
  p.vx+=g.dx*86;p.vy+=g.dy*86;
  raid.shake=Math.max(raid.shake,.12);
  raid.events.push({sound:'hit'});
  if(!duel.playerHP) endDuel(raid,'loss');
}
