const drawGun=(()=>{
  const root=group(scene);
  const amber=glow(0xff8f0f),plasma=glow(0xffed8f),charcoal=0x172838;
  const clear=(color,opacity)=>new T.MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false});
  const tube=(g,m,z,r,length)=>cyl(g,m,0,0,z,r,length).rotation.x=Math.PI/2;
  const rim=new T.RingGeometry(.97,1,64);
  function circle(g,m,r,y) {
    const disk=mesh(g,rim,m,0,y,0,r,r,1);
    disk.rotation.x=-Math.PI/2;
    return disk;
  }
  // A shoulder mount keeps both hands available for loot or a cart.
  const cannon=group(root);
  box(cannon,charcoal,0,-.115,-.077,.146,.16,.233);
  box(cannon,0xe25209,0,0,-.083,.231,.183,.327);
  tube(cannon,charcoal,-.221,.105,.124);
  tube(cannon,amber,-.288,.071,.013);
  tube(cannon,0xd6e3e7,.17,.088,.276);
  for(const z of [.106,.153,.2]) tube(cannon,charcoal,z,.1,.021);
  tube(cannon,0xff651a,.3,.129,.118);
  tube(cannon,charcoal,.356,.102,.032);
  tube(cannon,plasma,.377,.068,.018);
  box(cannon,charcoal,0,.116,-.042,.064,.06,.16);
  for(const side of [-1,1]) for(let i=0;i<3;i++) {
    box(cannon,plasma,side*.117,0,-.165+i*.062,.008,.076,.031).rotation.x=.29;
  }
  batch(cannon);
  const label=print(256,64,(c,w,h)=>{
    c.fillStyle='#2a1c14';c.fillRect(0,0,w,h);
    c.fillStyle='#ff962d';c.fillRect(0,h-5,w,5);
    text(c,'CANON',w/2,31,43,'#ffdf8d',900);
  },true);
  const drops=[];
  function newDrop() {
    const g=group(root);
    shadow(g,0,0,1.36,1.36);
    cyl(g,charcoal,0,.047,0,.45,.078);
    cyl(g,amber,0,.092,0,.42,.032);
    cyl(g,charcoal,0,.114,0,.355,.026);
    const weapon=cannon.clone();
    g.add(weapon);weapon.scale.setScalar(1.45);
    const ring=circle(g,amber,.57,.04);
    const tag=sign(g,label,0,1.32,0,.86,.215);
    return {g,weapon,ring,tag};
  }
  const flash=oval(root,plasma,0,0,0,1,1,1);
  const aim=group(root);
  for(let i=0;i<6;i++) oval(aim,amber,0,.04,1+i*.38,.032,.02,.094);
  const trail=clear(0xff7610,.6);
  function newRound() {
    const g=group(root);
    oval(g,amber,0,0,0,.14,.14,.14);
    oval(g,plasma,0,0,-.084,.103,.103,.182);
    oval(g,trail,0,0,-.39,.09,.09,.48);
    return {g};
  }
  const red=glow(0xff3424);
  function newGrenade() {
    const g=group(root),core=group(g);
    oval(core,charcoal,0,0,0,.14,.17,.14);
    cyl(core,0xf15e29,0,0,0,.145,.096);
    cyl(core,charcoal,0,.158,0,.067,.084);
    const bulb=oval(core,red,0,.2,0,.049,.05,.049);
    const zone=circle(g,clear(0xff4324,.45),grenadeRadius*unit,.045);
    circle(g,red,.41,.051);
    // Billboard countdown arc above the bouncing grenade.
    const arc=mesh(g,new T.RingGeometry(.67,1,64),red,0,0,0,.23,.23,1);
    return {g,core,bulb,zone,arc};
  }
  function newBlast() {
    const g=group(root);
    const wave=circle(g,clear(0xff9b1c,1),1,.1);
    const fire=oval(g,clear(0xffba2c,.5),0,0,0,1,1,1);
    const glowBall=oval(g,clear(0xfff4c8,.7),0,0,0,1,1,1);
    return {g,wave,fire,glowBall};
  }
  const rounds=[],bombs=[],blasts=[];
  function drawPool(data,pool,create,show) {
    while(pool.length<data.length) pool.push(create());
    for(const [i,v] of pool.entries()) {
      const b=data[i];
      v.g.visible=!!b;
      if(!b) continue;
      v.g.position.set(wx(b.x),0,wz(b.y));
      show(b,v,i);
    }
  }
  return function drawGun(raid) {
    root.visible=raid.settings.chaos && !raid.duel;
    if(!root.visible) return;
    const p=raid.player,t=raid.chaosTime;
    drawPool(raid.gunDrops,drops,newDrop,(drop,v,i)=>{
      const d=distance(p,drop);
      v.g.visible=!drop.cool && d<328;
      if(!v.g.visible) return;
      v.weapon.position.y=.72+.074*Math.sin(t*3+i);
      v.weapon.rotation.set(0,1.31+t*1.56+i,-.08);
      v.ring.scale.setScalar(.57+.057*Math.sin(t*5));
      v.tag.quaternion.copy(camera.quaternion);
      v.tag.visible=d<130;
    });
    const kick=clamp((p.gunCool-.16)/.12,0,1);
    cannon.visible=!!(p.ammo||kick) && !p.fall;
    aim.visible=cannon.visible;
    flash.visible=!!kick && cannon.visible;
    if(cannon.visible) {
      const x=wx(p.x),z=wz(p.y);
      const y=1.51+p.z*unit+p.bounce.angle;
      const angle=Math.atan2(p.dx,p.dy);
      cannon.position.set(x+.263*p.dy-kick*.13*p.dx,y,z-.263*p.dx-kick*.13*p.dy);
      cannon.rotation.set(.13-.36*kick,angle,0,'YXZ');
      aim.position.set(x,0,z);aim.rotation.y=angle;
      flash.position.copy(cannon.position);
      flash.position.x+=p.dx*.46;flash.position.z+=p.dy*.46;
      flash.scale.setScalar(.25*kick);
    }
    drawPool(raid.shots,rounds,newRound,(b,{g})=>{
      g.position.y=b.z*unit;
      g.rotation.y=Math.atan2(b.vx,b.vy);
    });
    drawPool(raid.bombs,bombs,newGrenade,(b,v)=>{
      v.core.position.y=b.z*unit;
      v.core.rotation.x=b.time*8;
      v.zone.material.opacity=.47+Math.sin(9*Math.log(b.time+.02))*.24;
      v.bulb.material=v.zone.material.opacity>.5?plasma:red;
      v.arc.position.y=b.z*unit+.58;
      v.arc.quaternion.copy(camera.quaternion);
      v.arc.geometry.setDrawRange(0,6*Math.ceil(64*b.time/grenadeFuse));
    });
    drawPool(raid.blasts,blasts,newBlast,(b,v)=>{
      const k=b.age/.55,s=1-(1-k)**3,r=grenadeRadius*unit*s;
      v.wave.scale.setScalar(r);v.wave.material.opacity=1-k*k;
      v.fire.position.y=v.glowBall.position.y=b.z*unit+.6*s;
      v.fire.scale.set(r*.88,r*.58,r*.88);
      v.fire.material.opacity=.55*(1-k)**2;
      v.glowBall.scale.setScalar(r*.56);v.glowBall.material.opacity=Math.max(0,1-k*1.65);
    });
  };
})();
