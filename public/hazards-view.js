// The simulation owns all timings. Keep geometry and textures across resets.
const drawHazards=(()=>{
  const layer=group(scene), traps=[], robots=[];
  const rubber=0x222935, amber=0xff9514, chrome=0xbdcbd1;
  const disc=new T.CircleGeometry(1,48);
  const decal=(width,height,draw)=>new T.MeshBasicMaterial({
    map:texture(width,height,draw),transparent:true,depthWrite:false
  });
  function ground(g,m,y,w,d,z=0) {
    const o=sign(g,m,0,y,z,w,d);
    o.rotation.x=-Math.PI/2;
    return o;
  }
  function arrow(c,x,y,w,h) {
    c.beginPath();
    c.moveTo(x-w,y);c.lineTo(x,y+h);c.lineTo(x+w,y);c.stroke();
  }
  // In the ground plane, increasing canvas Y points along the launch direction.
  const pad=decal(512,512,c=>{
    c.translate(256,256);
    c.fillStyle='#122434';c.beginPath();c.arc(0,0,254,0,7);c.fill();
    c.lineWidth=35;c.strokeStyle='#ffbc19';
    for(let i=0;i<24;i++) {
      c.beginPath();c.arc(0,0,228,i*Math.PI/12,(i+.58)*Math.PI/12);c.stroke();
    }
    c.beginPath();c.arc(0,0,190,0,7);c.lineWidth=6;c.strokeStyle='#fff0bc';c.stroke();
    c.lineJoin='round';c.lineCap='round';c.lineWidth=35;
    for(let j=-1;j<=1;j++) {
      c.strokeStyle=j===1?'#ffc02c':'#fff9e1';
      arrow(c,0,j*76-34,100,58);
    }
  });
  const puddle=decal(512,512,c=>{
    const fill=c.createRadialGradient(221,221,10,256,256,243);
    fill.addColorStop(0,'#58f7ff77');fill.addColorStop(.89,'#109cd6ce');fill.addColorStop(1,'#156da4da');
    c.fillStyle=fill;c.lineWidth=6;c.strokeStyle='#cefffe';
    c.beginPath();
    for(let i=0;i<180;i++) {
      const a=i*Math.PI/90,r=216+11*Math.sin(9*a)+16*Math.sin(4*a);
      c.lineTo(256+r*Math.cos(a),256+r*Math.sin(a));
    }
    c.closePath();c.fill();c.stroke();
    c.strokeStyle='white';c.lineCap='round';
    for(let i=0;i<30;i++) {
      const a=i*2.4,r=150+40*Math.sin(i*5),size=3+(i*13%18);
      const x=256+r*Math.cos(a),y=256+r*Math.sin(a);
      c.beginPath();c.arc(x,y,size,0,7);c.fillStyle='#e7fcff9e';c.fill();
      c.lineWidth=3;c.stroke();
    }
    c.lineWidth=13;
    for(let j=-1;j<=1;j++) {
      c.beginPath();c.moveTo(173,255+43*j);
      c.bezierCurveTo(218,308+43*j,294,202+43*j,339,255+43*j);c.stroke();
    }
  });
  const warning=decal(128,768,(c,w,h)=>{
    const grad=c.createLinearGradient(0,0,0,h);
    grad.addColorStop(0,'#ff32038f');grad.addColorStop(1,'#ff350d32');
    c.fillStyle=grad;c.fillRect(0,0,w,h);
    c.lineWidth=8;c.strokeStyle='#ff3210';c.strokeRect(2,0,w-4,h);
    c.strokeStyle='#ffeca6';c.lineWidth=8;
    for(let i=0;i<7;i++) arrow(c,64,i*100+44,44,35);
  });
  const wake=decal(128,256,(c,w,h)=>{
    const gradient=c.createLinearGradient(0,0,0,h);
    gradient.addColorStop(0,'#94e9ff00');gradient.addColorStop(1,'#b5efffb0');
    c.fillStyle=gradient;c.fillRect(0,0,w,h);
    for(const x of [12,106]) {
      c.fillStyle='#faffff99';
      for(let i=1;i<12;i++) c.fillRect(x,i*22,4,i);
    }
  });
  const pulseGeo=new T.RingGeometry(.93,1,40);
  const pulseMat=glow(0xffefac);
  function pulse(g) {
    const ring=mesh(g,pulseGeo,pulseMat,0,.06,0);
    ring.rotation.x=-Math.PI/2;
    return ring;
  }
  function trapModel(kind) {
    const g=group(layer);
    const spring=kind==='spring';
    const face=ground(g,(spring?pad:puddle).clone(),spring?.077:.018,spring?2:2.26,spring?2:2.26);
    if(spring) cyl(g,rubber,0,.036,0,1,.072);
    return {g,face,ring:pulse(g),kind};
  }
  // Rounded housing with moulded shoulders and a rubber bumper. Profile rows
  // run from the brushes to the lidar on top of the scrubber.
  const shellGeo=new T.LatheGeometry([
    [.001,.089],[.51,.09],[.55,.12],[.55,.19],[.51,.23],
    [.475,.24],[.464,.4],[.433,.52],[.383,.554],
    [.345,.563],[.341,.65],[.3,.704],[.16,.72],[.001,.72]
  ].map(([r,y])=>new T.Vector2(r,y)),32);
  const colors=[];
  for(let i=0;i<shellGeo.attributes.position.count;i++){
    const y=shellGeo.attributes.position.getY(i);
    const col=new T.Color(y<.235?rubber:y<.56?amber:chrome);
    colors.push(col.r,col.g,col.b);
  }
  shellGeo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  const shellMat=new T.MeshStandardMaterial({vertexColors:true,roughness:.42});
  const brushMat=print(256,256,c=>{
    c.fillStyle='#143042';c.fillRect(0,0,256,256);c.translate(128,128);
    for(let i=0;i<36;i++) {
      c.rotate(Math.PI/18);c.fillStyle=i%6?'#44819d':'#b1eaff';c.fillRect(40,0,92,6);
    }
  });
  function robotModel() {
    const root=group(layer), chassis=group(root), frame=group(chassis);
    shadow(root,0,0,1.7,1.55);
    const tank=mesh(frame,shellGeo,shellMat,0,0,0);
    tank.castShadow=true;
    const lamps=glow(0x52faff);
    cyl(frame,rubber,0,.735,0,.16,.087);
    cyl(frame,lamps,0,.8,0,.123,.062);
    cyl(frame,rubber,0,.847,0,.125,.033);
    box(frame,rubber,0,.389,.433,.51,.164,.088);
    const brushes=[];
    for(const s of [-1,1]) {
      box(frame,lamps,s*.145,.39,.48,.119,.052,.015);
      box(frame,rubber,s*.42,.31,0,.1,.26,.233);
      box(frame,chrome,s*.32,.283,-.414,.07,.135,.12);
      const brush=mesh(chassis,disc,brushMat,s*.305,.079,.307,.288,.288,1);
      brush.rotation.x=-Math.PI/2;
      brushes.push(brush);
    }
    box(frame,rubber,0,.139,-.53,.87,.088,.092);
    box(frame,chrome,0,.203,-.53,.84,.049,.079);
    batch(frame);
    const beam=ground(root,warning.clone(),.035,1.12,6,3);
    const trail=ground(root,wake,.016,.82,2,-1.33);
    return {root,chassis,lamps,brushes,beam,trail,ring:pulse(root)};
  }
  function updatePulse(ring,flash,radius) {
    ring.visible=flash>0;
    if(ring.visible) ring.scale.setScalar(radius*(1+Math.exp(-flash*12)));
  }
  function updateRobot(m,b,time,storm,dt) {
    const dash=b.mode==='dash', charging=b.mode==='windup', stunned=b.mode==='stunned';
    const phase=time*24+b.id;
    const speed=Math.hypot(b.vx,b.vy);
    m.root.position.set(wx(b.x),0,wz(b.y));
    m.root.rotation.y=Math.atan2(b.dx,b.dy);
    m.chassis.rotation.z=stunned?.18*Math.sin(time*10):charging?.045*Math.sin(phase):0;
    m.chassis.rotation.x=dash?.081:charging?-.076:0;
    m.chassis.position.y=stunned?.046:0;
    m.lamps.color.setHex(stunned?0x465060:charging || dash?0xff360d:storm?0xffba22:0x34e3ff);
    if(charging || dash) m.lamps.color.multiplyScalar(1.6+.8*Math.sin(phase));
    m.beam.visible=charging;
    m.beam.material.opacity=.72+.26*Math.sin(time*16);
    m.trail.visible=!stunned && speed>12;
    const len=dash?2.7:.83;
    m.trail.scale.y=len;
    m.trail.position.z=-.34-len*.5;
    if(!stunned) {
      const spin=(charging?14:3+speed*.055)*dt;
      m.brushes[0].rotateZ(spin);
      m.brushes[1].rotateZ(-spin);
    }
    updatePulse(m.ring,b.flash,.59);
  }
  return function drawHazards(raid,dt) {
    layer.visible=!!raid.settings.chaos;
    if(!layer.visible) return;
    const time=raid.chaosTime;
    for(let i=0;i<raid.traps.length;i++) {
      const trap=raid.traps[i];
      if(!traps[i]) traps[i]=trapModel(trap.kind);
      const {g,face,ring,kind}=traps[i];
      g.visible=distance(trap,raid.player)<420 && !damagedFloor(raid,trap);
      if(!g.visible) continue;
      g.position.set(wx(trap.x),0,wz(trap.y));
      g.rotation.y=Math.atan2(trap.dx,trap.dy);
      g.scale.set(trap.radius*unit,1,trap.radius*unit);
      const dim=trap.cool>0;
      face.material.color.setScalar(dim?.31:1);
      face.material.opacity=dim?.64:.9+.1*Math.sin(time*5+i);
      if(kind==='spring') face.position.y=.077+Math.min(.25,trap.flash)*.62;
      updatePulse(ring,trap.flash,1);
    }
    for(let i=raid.traps.length;i<traps.length;i++) traps[i].g.visible=false;
    for(let i=0;i<raid.bots.length;i++) {
      if(!robots[i]) robots[i]=robotModel();
      const m=robots[i],bot=raid.bots[i];
      m.root.visible=distance(bot,raid.player)<470;
      if(m.root.visible) updateRobot(m,bot,time,raid.storm,dt);
    }
    for(let i=raid.bots.length;i<robots.length;i++) robots[i].root.visible=false;
  };
})();
