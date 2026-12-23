// Run with the same classic scripts and check() helper as tests.html.
{
  const previous={...game.settings};
  function securityCase() {
    Object.assign(game.settings,{security:true,chaos:false,fire:false});
    game.reset();
  }
  check('All three officers independently pursue stolen merchandise',()=>{
    securityCase();
    const starts=game.guards.map(g=>distance(g,game.player));
    game.held=game.add('Watch',256,172);
    game.startItem(game.held);
    game.running=true;
    step(.85);
    return game.guards.length===3 && game.guards.every((g,i)=>
      g.hunting && distance(g,game.player)<starts[i]-10);
  });
  check('Only the officer in the tug can confiscate the held object',()=>{
    securityCase();
    const g=game.guards[2];
    Object.assign(g,{x:256,y:179});
    const watch=game.add('Watch',256,171);
    game.action('grab');
    step(.2);
    if(game.tug?.guard!==g) return false;
    game.knock(game.guard,1);
    step(2);
    if(game.held || g.grip!==watch || !game.confiscated(watch) || game.tug) return false;
    game.knock(g,1);
    return !game.confiscated(watch);
  });
  check('Duel isolates the closest guard and prevents guns and bat use',()=>{
    securityCase();
    game.settings.chaos=true;
    game.bots=[];game.traps=[];
    const g=game.guards[1],backup=game.guards[2];
    Object.assign(g,{x:256,y:142});
    Object.assign(backup,{x:236,y:159});
    Object.assign(game.player,{ammo:5,bat:3,titan:6});
    game.action('duel');
    game.action('shoot');game.action('grenade');game.action('hit');
    step(.25);
    return game.duel?.guard===g && game.player.bat===3 && game.player.ammo===5 &&
      !game.shots.length && !game.bombs.length && game.duel.guardHP===4 &&
      !backup.wind && distance(backup,game.player)>25;
  });
  check('Three timed parries and counters win the fight without taking damage',()=>{
    securityCase();
    game.guard.y=140;
    game.action('duel');
    const round=game.duel;
    for(let i=0;game.duel && i<110;i++) {
      if(game.guard.wind>.4) game.action('block');
      if(game.player.counter) game.action('hit');
      step(.05);
    }
    return game.stats.wins===1 && game.guard.fall>11 && round.playerHP===5 &&
      round.guardHP===0 && !game.duel;
  });
  check('An undefended challenge ends in a player knockout, reset clears combat',()=>{
    securityCase();
    game.guard.y=140;
    game.action('duel');
    step(6.3);
    if(game.duel || !game.player.fall || game.stats.losses!==1) return false;
    game.reset();
    return !game.duel && !game.duelCooldown && !game.player.fall && !game.stats.losses;
  });
  check('Turning security off aborts a challenge and frees confiscated loot',()=>{
    securityCase();
    const item=game.add('TV',145,122);
    game.guards[1].grip=item;
    game.action('duel');
    game.settings.security=false;
    step(.1);
    return !game.duel && !game.confiscated(item) && game.items.includes(item);
  });
  check('Duel faces the opponent while scrubbers back off and floor traps pause',()=>{
    Object.assign(game.settings,{security:true,chaos:true,fire:false});
    game.reset();
    const p=game.player,b=game.bots[0];
    Object.assign(p,{x:218,y:51});
    Object.assign(game.guard,{x:218,y:32});
    Object.assign(b,{x:245,y:51,mode:'dash',timer:.5,vx:-190});
    game.action('duel');
    step(.25);
    return p.dy<-.95 && b.mode==='patrol' && b.x>245 && p.z===0 && !p.trapPush;
  });
  Object.assign(game.settings,previous);
  game.reset();
}
