const drawPowers=(()=>{
  const layer=group(scene);
  const ring=new T.RingGeometry(.93,1,56);
  const horseshoe=new T.TorusGeometry(.236,.095,10,24,Math.PI);
  const haloMap=texture(128,128,c=>{
    const fill=c.createRadialGradient(64,64,4,64,64,64);
    fill.addColorStop(0,'#fff');fill.addColorStop(.48,'#ffffff93');fill.addColorStop(1,'#ffffff00');
    c.fillStyle=fill;c.fillRect(0,0,128,128);
  });
  const effects={};
  for(const [type,{label,color}] of Object.entries(POWER_TYPES)) {
    const badge=new T.MeshBasicMaterial({transparent:true,depthWrite:false,
      map:texture(384,96,c=>{
        c.beginPath();c.roundRect(5,5,374,86,42);
        c.fillStyle='#0a1c2e';c.fill();c.strokeStyle=color;c.lineWidth=8;c.stroke();
        text(c,label.toUpperCase(),192,52,58,'white',900);
      })
    });
    const halo=new T.SpriteMaterial({map:haloMap,color,transparent:true,depthWrite:false,opacity:.63});
    const light=glow(color);
    const band=mesh(layer,ring,light,0,0,0);
    band.rotation.x=-Math.PI/2;
    effects[type]={badge,halo,light,band};
  }
  function token(type,light) {
    const model=group(layer);
    if(type==='magnet') {
      mesh(model,horseshoe,light,0,-.05,0).rotation.z=Math.PI;
      for(const side of [-1,1]) {
        cyl(model,light,side*.236,.06,0,.095,.22);
        cyl(model,dark,side*.236,.188,0,.096,.04);
        cyl(model,white,side*.236,.28,0,.096,.144);
      }
      model.rotation.z=.4;
    } else if(type==='slam') {
      // Inverted chevrons and an impact plate.
      for(const side of [-1,1]) for(const y of [.25,-.005]) {
        box(model,light,side*.144,y,0,.38,.13,.15).rotation.z=side*.57;
      }
      box(model,dark,0,-.245,0,.76,.12,.28);
      box(model,light,0,-.316,0,.78,.052,.29);
    } else {
      // Oversized boxing glove, with a contrasting wrist strap.
      oval(model,0xc73214,0,.122,0,.295,.274,.224);
      for(let i=0;i<4;i++) oval(model,light,(i-1.5)*.128,.252,0,.106,.16,.205);
      oval(model,light,-.235,.064,.12,.13,.175,.113).rotation.z=.48;
      cyl(model,dark,0,-.156,0,.206,.143);
      cyl(model,light,0,-.271,0,.222,.096);
      box(model,white,0,-.157,.201,.17,.096,.02);
      model.rotation.z=-.32;
    }
    batch(model);
    return model;
  }
  const markers=powerSpots.map(([type,x,y])=>{
    const {light,badge,halo}=effects[type];
    const root=group(layer,wx(x),0,wz(y));
    const model=token(type,light);
    root.add(model);
    cyl(root,dark,0,.036,0,.56,.072);
    cyl(root,light,0,.08,0,.495,.022);
    cyl(root,0x203643,0,.1,0,.419,.035);
    const pulse=mesh(root,ring,light,0,.034,0);
    pulse.rotation.x=-Math.PI/2;
    const glowSprite=new T.Sprite(halo);
    glowSprite.scale.setScalar(1.76);
    root.add(glowSprite);
    const tag=sign(root,badge,0,1.47,0,1.16,.29);
    return {root,model,pulse,glowSprite,tag};
  });
  const ripples=[],beams=[];
  function updateWaves(waves) {
    for(let i=0;i<waves.length;i++) {
      if(!ripples[i]) {
        const mat=new T.MeshBasicMaterial({transparent:true,depthWrite:false,side:T.DoubleSide});
        const ripple=group(layer);
        mesh(ripple,ring,mat,0,.1,0).rotation.x=-Math.PI/2;
        mesh(ripple,ring,mat,0,.18,0,.84,.84,1).rotation.x=-Math.PI/2;
        ripples.push({ripple,mat});
      }
      const {ripple,mat}=ripples[i],w=waves[i],k=w.age/.48;
      ripple.visible=true;
      ripple.position.set(wx(w.x),0,wz(w.y));
      const r=w.radius*unit*(1-(1-k)**3);
      ripple.scale.set(r,1,r);
      mat.color.set(POWER_TYPES[w.type].color);
      mat.opacity=(1-k)**.7;
    }
    for(let i=waves.length;i<ripples.length;i++) ripples[i].ripple.visible=false;
  }
  const beamMaterial=new T.MeshBasicMaterial({color:POWER_TYPES.magnet.color,transparent:true,opacity:.62,depthWrite:false});
  const up=new T.Vector3(0,1,0),start=new T.Vector3(),end=new T.Vector3();
  function updateBeams(raid) {
    const target=raid.held?.cargo?raid.held:raid.player;
    start.set(wx(target.x),target.z*unit+.84,wz(target.y));
    for(let i=0;i<raid.pulled.length;i++) {
      if(!beams[i]) beams.push(cyl(layer,beamMaterial,0,0,0,.014,1));
      const beam=beams[i],o=raid.pulled[i];
      beam.visible=raid.items.includes(o);
      end.set(wx(o.x),o.z*unit+.27,wz(o.y));
      beam.position.copy(start).lerp(end,.5);
      beam.scale.y=start.distanceTo(end);
      beam.quaternion.setFromUnitVectors(up,end.sub(start).normalize());
    }
    for(let i=raid.pulled.length;i<beams.length;i++) beams[i].visible=false;
  }
  return function drawPowers(raid) {
    layer.visible=raid.settings.chaos && !raid.duel;
    if(!layer.visible) return;
    const p=raid.player,t=raid.chaosTime;
    for(let i=0;i<markers.length;i++) {
      const {root,model,pulse,glowSprite,tag}=markers[i];
      const spot=raid.powers[i],d=spot?distance(p,spot):Infinity;
      root.visible=d<320 && !spot.cooldown;
      if(!root.visible) continue;
      tag.visible=d<127;
      tag.quaternion.copy(camera.quaternion);
      model.position.y=.79+.088*Math.sin(t*3+i);
      model.rotation.y=Math.atan2(camera.position.x-root.position.x,camera.position.z-root.position.z)+Math.sin(t*2+i)*.61;
      glowSprite.position.y=model.position.y;
      pulse.scale.setScalar(.685+.079*Math.sin(t*5+i));
    }
    let n=0;
    for(const type in effects) {
      const band=effects[type].band;
      band.visible=p[type]>0;
      if(!band.visible) continue;
      band.position.set(wx(p.x),.12+p.z*unit,wz(p.y));
      band.scale.setScalar(.54+n++*.13+.048*Math.cos(6*t));
    }
    updateWaves(raid.waves);
    updateBeams(raid);
  };
})();
