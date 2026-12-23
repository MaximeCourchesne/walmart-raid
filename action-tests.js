// Exercise the same action and fixed-step entry points as the browser.
(()=>{
  const saved={...game.settings};
  function setup() {
    Object.assign(game.settings,{chaos:true,fire:false,security:false});
    game.reset();
    game.bots=[];game.traps=[];game.running=true;
    return game.player;
  }
  function collect(type) {
    const spot=game.powers.find(s=>s.type===type);
    Object.assign(game.player,{x:spot.x,y:spot.y});
    step(1/120);
    return spot;
  }
  check('Three powers stack, expire independently and leave their pickups recharging',()=>{
    const p=setup();
    game.items=[game.items[0]];
    const first=collect('magnet');
    collect('slam');collect('titan');
    if(!p.magnet || !p.slam || !p.titan) return false;
    step(14.1);
    if(p.titan || !p.slam || !p.magnet) return false;
    step(2);
    if(p.slam || !p.magnet) return false;
    step(2);
    if(p.magnet || !first.cooldown) return false;
    step(12);
    return !first.cooldown && collect('magnet').cooldown>0 && p.magnet>0;
  });
  check('A magnet pulls merchandise into a held cart up to capacity without cashing out',()=>{
    const p=setup();
    collect('magnet');
    game.items=[];
    Object.assign(p,{x:256,y:-341,dy:-1});
    const cart=game.add('Cart',256,-362);
    game.action('grab');
    for(let i=0;i<5;i++) game.add('Ring',224+i*16,-428);
    step(1.3);
    return game.held===cart && cart.cargo.length===4 && game.items.length===2 &&
      cart.mass===cart.baseMass+4*STORE.catalog.Ring.mass && !game.cash;
  });
  check('Seismic jump leaves the jewellery counter intact until landing',()=>{
    setup();collect('slam');
    game.action('jump');step(.25);
    if(!game.player.z || game.broken.size || game.ruins.size) return false;
    step(.36);
    return game.broken.has(departments[1]) && game.ruins.size>1 && game.waves.length===1;
  });
  check('Titan punch launches all three guards and a reset clears the powers',()=>{
    const p=setup();
    collect('titan');game.settings.security=true;
    game.guards.forEach((g,i)=>Object.assign(g,{x:p.x+(i-1)*17,y:p.y+24}));
    game.action('hit');step(.05);
    if(game.guards.length!==3 || !game.guards.every(g=>g.fall && g.z>0)) return false;
    game.reset();
    return !game.player.titan && !game.waves.length && game.powers.every(s=>!s.cooldown);
  });
  check('Orange pickup reloads both weapons and rapid repeat inputs spend only one round each',()=>{
    const p=setup();
    game.action('shoot');
    if(game.shots.length) return false;
    p.grenades=0;
    const drop=game.gunDrops[0];
    Object.assign(p,{x:drop.x,y:drop.y});
    step(.03);
    if(p.ammo!==8 || p.grenades!==3 || !drop.cool) return false;
    for(let i=0;i<2;i++) {game.action('shoot');game.action('grenade')}
    return p.ammo===7 && p.grenades===2 && game.shots.length===1 && game.bombs.length===1;
  });
  check('Firing alerts the entire patrol and knocks down a reinforcement',()=>{
    const p=setup(),guard=game.guards[2];
    game.settings.security=true;
    p.ammo=1;p.dy=-1;
    Object.assign(guard,{x:p.x,y:p.y-51});
    game.action('shoot');step(.16);
    return guard.fall>0 && guard.vy<0 && game.guards.every(g=>g.alert>0);
  });
  check('A projectile breaks a wall bay and ricochets back inside',()=>{
    const p=setup();
    Object.assign(p,{ammo:1,x:STORE.left+29,y:-87,dx:-1,dy:0});
    game.action('shoot');step(.11);
    return game.wallsHit.size===1 && game.shots[0]?.vx>0 && game.shots[0].x>STORE.left;
  });
  check('A grenade bounces before its fuse expires and then demolishes the display',()=>{
    const p=setup();
    Object.assign(p,{x:122,y:196,dy:-1});
    game.action('grenade');step(1.33);
    if(game.bombs.length!==1 || game.blasts.length || game.broken.size || game.bombs[0].vy<=0) return false;
    step(.1);
    return !game.bombs.length && game.blasts.length===1 && game.broken.has(departments[0]) && game.ruins.size>0;
  });
  check('Shooting an airborne grenade triggers it immediately and the blast can knock down its owner',()=>{
    const p=setup();
    p.ammo=1;
    game.action('grenade');game.action('shoot');step(.02);
    return !game.bombs.length && !game.shots.length && game.blasts.length===1 && p.fall>0;
  });
  check('A nearby detonation shortens the second fuse and restart clears the blasts',()=>{
    setup();
    game.action('grenade');step(.62);
    game.action('grenade');step(1);
    if(game.bombs.length || game.blasts.length!==2) return false;
    game.reset();
    return !game.blasts.length && game.player.grenades===3 && !game.player.ammo;
  });
  Object.assign(game.settings,saved);
  game.reset();
})();
