// Cross sections describe the silhouette of each piece of clothing from bottom to top.
const weave=texture(256,256,(c,w,h)=>{
  const pixels=c.createImageData(w,h);
  for(let i=0;i<pixels.data.length;i+=4) {
    const v=170+Math.random()*85;
    pixels.data.set([v,v,v,255],i);
  }
  c.putImageData(pixels,0,0);
});
weave.wrapS=weave.wrapT=T.RepeatWrapping;weave.repeat.set(3,3);
const cloth=color=>new T.MeshStandardMaterial({color,map:weave,roughness:1});
const denim=cloth(0x435166),rib=cloth(0x292f39),black=cloth(0x15171b);
const knit=cloth(0x29282d),stitch=cloth(0x626878),leather=cloth(0x242327);
function form(g,m,rows) {
  // Add finer cloth rings along long sections of sleeves and trousers.
  const length=rows.at(-1)[0]-rows[0][0];
  const rings=[];
  rows.forEach((row,i)=>{
    const next=rows[i+1];
    rings.push(row);
    if(!next || length<.16) return;
    const steps=Math.ceil((next[0]-row[0])/.014);
    for(let j=1;j<steps;j++) rings.push([0,1,2,3].map(k=>
      (row[k]||0)+((next[k]||0)-(row[k]||0))*j/steps));
  });
  const geo=new T.LatheGeometry(rings.map(([y,r])=>new T.Vector2(r,y)),32);
  const attr=geo.attributes.position;
  for(let i=0;i<attr.count;i++) {
    const [y,r,d,z=0]=rings[i%rings.length];
    const angle=Math.floor(i/rings.length)*Math.PI/16;
    const crease=.32+.68*Math.sin(y*18+angle)**2;
    const fold=length>.21 ? crease*(.0035*Math.sin(86*y+3*Math.sin(angle*2+y*6))+
      .0023*Math.sin(161*y+5*Math.sin(angle+y*7))) : 0;
    attr.setX(i,attr.getX(i)+fold*Math.sin(angle));
    attr.setZ(i,attr.getZ(i)*d/r+z+fold*Math.cos(angle));
  }
  geo.computeVertexNormals();
  return mesh(g,geo,m,0,0,0);
}
// A knockdown releases the motor targets. Integrate the joints with Verlet
// and project each segment back to its rest length before posing the meshes.
function looseJoints(root,body,arms,legs) {
  const joints=[],segments=[];
  function point(parent,x,y,z) {
    const v=parent.localToWorld(new T.Vector3(x,y,z));
    const j={v,prev:v.clone()};joints.push(j);return j;
  }
  const hip=point(body,0,0,0);
  const neck=point(body,0,.72,0);
  segments.push([hip,neck,.72,body,1]);
  for(const {arm,elbow} of arms) {
    const a=point(arm,0,0,0),b=point(elbow,0,0,0),c=point(elbow,0,-.38,0);
    segments.push([neck,a,.38],[hip,a,.48],[a,b,.296,arm,-1],[b,c,.38,elbow,-1]);
  }
  for(const {thigh,shin} of legs) {
    const a=point(thigh,0,0,0),b=point(shin,0,0,0),c=point(shin,0,-.4,0);
    segments.push([hip,a,.11],[a,b,.433,thigh,-1],[b,c,.4,shin,-1]);
  }
  const delta=new T.Vector3(),q=new T.Quaternion();
  let age=0;
  return (p,dt)=>{
    const weight=clamp(p.fall*3.6,0,1);
    for(let t=0;t<dt;t+=1/120) {
      const step=Math.min(1/120,dt-t);
      for(const j of joints) {
        delta.subVectors(j.v,j.prev).multiplyScalar(.975);
        j.prev.copy(j.v);
        if(age===0) {
          delta.x=(p.vx*unit-p.dx*2)*step;
          delta.z=(p.vy*unit-p.dy*2)*step;
          delta.y=(j===neck?-2:1)*step;
        }
        j.v.add(delta);j.v.y-=19*step*step;
      }
      age+=step;
      for(let k=0;k<6;k++) {
        hip.v.set(wx(p.x),Math.max(.18,.9-age*2.85),wz(p.y));
        for(const [a,b,len] of segments) {
          delta.subVectors(b.v,a.v);
          delta.multiplyScalar(.5*(1-len/Math.max(.0001,delta.length())));
          a.v.add(delta);b.v.sub(delta);
        }
        for(const j of joints) j.v.y=Math.max(j===neck?.21:.105,j.v.y);
      }
    }
    root.position.y+=(hip.v.y-.91)*weight;
    for(const [a,b,,bone,sign] of segments) {
      if(!bone) continue;
      bone.parent.getWorldQuaternion(q).invert();
      delta.subVectors(b.v,a.v).normalize().applyQuaternion(q);
      q.setFromUnitVectors(new T.Vector3(0,sign,0),delta);
      bone.quaternion.slerp(q,weight);
    }
  };
}
function makeBat(parent) {
  const g=group(parent);
  cyl(g,0x382d31,0,.14,0,.022,.28);
  cyl(g,0xf0be82,0,0,0,.033,.023);
  mesh(g,new T.CylinderGeometry(.05,.022,.34,16),0xdb9853,0,.45,0);
  cyl(g,0xf1b96c,0,.754,0,.05,.27);
  cyl(g,0xb42527,0,.79,0,.051,.065);
  oval(g,0xe5a85e,0,.889,0,.05,.018,.05);
  return g;
}
// Each ankle travels backwards at ground speed during stance. The return
// curve lifts the heel, folds the knee, then extends for the next contact.
function stridePose(phase,speed) {
  const turn=Math.PI*2;
  const angle=((phase+Math.PI)%turn+turn)%turn-Math.PI;
  const rate=Math.min(12.75,6.1+speed*18*.044)*Math.min(1,speed*18/28);
  const travel=speed/Math.max(.001,rate);
  const stance=Math.min(1.61,.39/Math.max(.01,travel));
  const reach=stance*travel;
  if(Math.abs(angle)<=stance) return {z:-angle*travel,lift:0,toe:0};
  const u=((angle+turn)%turn-stance)/(turn-2*stance);
  const arc=Math.sin(u*Math.PI);
  const running=clamp((speed-1.6)/3,0,1);
  const foot=-reach*Math.cos(u*Math.PI)-Math.sin(turn*u)*(.045+.12*running);
  return {
    z:foot,
    lift:arc*arc*(.11+.34*running)*(1+.63*Math.cos(u*Math.PI)),
    toe:arc*(.34+.67*running)*(.72+Math.cos(u*Math.PI))
  };
}
function character(security=false) {
  const jacket=cloth(security?0x1b4f88:0x45494f);
  const root=group(scene),body=group(root,0,.91,0),arms=[],legs=[];
  oval(root,denim,0,.891,0,.209,.142,.132);
  form(body,jacket,[[-.06,.17,.126],[-.02,.187,.13],[.025,.19,.13],[.05,.215,.157],[.094,.211,.151],[.13,.196,.15],[.25,.203,.149],[.4,.237,.151],[.48,.222,.133],[.525,.155,.105],[.55,.09,.08]]);
  form(body,rib,[[-.07,.17,.127],[-.04,.194,.134],[.016,.194,.138]]);
  // Front pocket, zipper, cords, hood and backpack straps.
  form(body,jacket,[[.067,.21,.16],[.11,.204,.161],[.21,.165,.157]]);
  for(const s of [-1,1]) {
    line(body,rib,[s*.166,.08,.106],[s*.084,.201,.14],.008);
    line(body,black,[s*.156,.47,.109],[s*.18,.17,.088],.026);
    line(body,black,[s*.156,.47,.109],[s*.149,.504,-.113],.027);
    box(body,0x565960,s*.167,.353,.118,.048,.055,.023);
    line(body,0xb3afa0,[s*.043,.44,.162],[s*.05,.30+s*.025,.155],.004);
  }
  const pack=group(body,0,0,-.192);
  form(pack,leather,[[.016,.116,.061],[.037,.17,.105],[.088,.192,.139],[.36,.185,.12],[.448,.15,.096],[.49,.068,.043],[.492,.001,.001]]);
  form(pack,rib,[[.055,.12,.05,-.09],[.077,.147,.07,-.09],[.221,.15,.067,-.09],[.245,.13,.059,-.084]]);
  for(const side of [-1,1]) {
    line(pack,black,[side*.159,.092,-.07],[side*.15,.385,-.068],.012);
    line(pack,black,[side*.09,.435,-.031],[side*.078,.53,0],.012);
    box(pack,0x686768,side*.151,.266,-.075,.027,.052,.014);
  }
  box(pack,0xbb7940,0,.17,-.16,.063,.047,.009);
  line(pack,black,[-.078,.53,0],[.078,.53,0],.012);
  // Center zip, pulls and the stitched edges of the hood.
  line(body,black,[0,-.025,.137],[0,.13,.163],.005);
  line(body,black,[0,.13,.163],[0,.465,.139],.005);
  box(body,0x93959a,0,.42,.151,.011,.038,.007);
  for(const side of [-1,1]) {
    line(body,black,[side*.186,.078,.094],[side*.098,.21,.136],.006);
    line(body,rib,[side*.132,.498,-.076],[side*.065,.46,.139],.046);
    cyl(body,0x999489,side*.05,.301+side*.025,.155,.006,.021);
  }
  oval(body,jacket,0,.518,-.06,.192,.168,.158);
  const head=group(body,0,.507,.025);
  form(head,rib,[[0,.08,.075],[.06,.097,.09],[.095,.088,.115,.026],[.135,.102,.126,.02],[.21,.109,.122,.01],[.258,.103,.114],[.303,.078,.081],[.32,.025,.025]]);
  oval(head,black,0,.187,.109,.099,.041,.037);
  oval(head,0x9d6a50,0,.186,.116,.088,.03,.035);
  for(const s of [-1,1]) {
    oval(head,0x41302b,s*.04,.187,.144,.03,.013,.009);
    oval(head,0xc1ada2,s*.04,.186,.149,.022,.007,.006);
    oval(head,0x19171b,s*.039,.186,.155,.009,.008,.003);
    oval(head,white,s*.036,.188,.158,.002,.002,.002);
    line(head,0x281c17,[s*.016,.2,.15],[s*.066,.211,.138],.005);
  }
  oval(head,rib,0,.143,.119,.086,.041,.049);
  form(head,black,[[.22,.115,.135],[.264,.119,.134],[.316,.108,.117],[.352,.066,.078],[.359,.001,.001]]);
  form(head,black,[[.214,.117,.137],[.217,.124,.142],[.273,.122,.139],[.279,.117,.136]]);
  if(!security) {
    form(head,knit,[[.214,.12,.14],[.219,.126,.144],[.275,.125,.142],[.285,.121,.138],
      [.325,.116,.132],[.359,.088,.11,-.009],[.378,.02,.04,-.022],[.38,.001,.001,-.022]]);
    const cuff=new T.TorusGeometry(.126,.003,6,32);
    for(const y of [.218,.271]) mesh(head,cuff,black,0,y,0,1,1.14,1).rotation.x=Math.PI/2;
    box(head,0xb89b69,.055,.243,.131,.035,.028,.006).rotation.y=.4;
    for(const y of [.122,.14,.158]) line(head,black,[-.04,y,.157],[.04,y,.157],.0016);
  }
  for(const s of [-1,1]) {
    const thigh=group(root,s*.105,.916,0);
    form(thigh,denim,[[-.457,.081,.079],[-.431,.089,.098],[-.409,.088,.1],[-.38,.083,.088],[-.348,.096,.095],[-.25,.098,.113],[-.119,.112,.129],[.055,.106,.123]]);
    const pocket=group(thigh,s*.101,-.215,0);
    box(pocket,denim,0,0,0,.038,.15,.165);
    box(pocket,cloth(0x364257),s*.023,.056,0,.012,.046,.171);
    line(thigh,stitch,[s*.086,-.34,-.014],[s*.108,-.062,-.014],.003);
    const shin=group(thigh,0,-.433,0);
    form(shin,denim,[[-.414,.067,.064],[-.365,.074,.075],[-.353,.087,.087],[-.325,.075,.071],[-.31,.079,.079],[-.23,.079,.077,-.013],[-.126,.089,.087,-.018],[-.045,.081,.084],[.012,.086,.088]]);
    oval(shin,denim,0,0,0,.085,.092,.09);
    const foot=group(shin,0,-.393,.002);
    oval(foot,0x373537,0,-.071,.052,.087,.022,.164);
    oval(foot,0xdad8ce,0,-.052,.052,.087,.029,.167);
    oval(foot,leather,0,-.025,.055,.085,.052,.159);
    oval(foot,rib,0,.006,.005,.08,.076,.105);
    oval(foot,black,0,.019,.084,.068,.032,.084).rotation.x=.36;
    for(let j=0;j<4;j++) {
      for(const dir of [-1,1]) line(foot,0xbeb9ab,[-dir*.038,.064-j*.009,.065+j*.019],
        [dir*.038,.055-j*.009,.084+j*.019],.003);
    }
    line(foot,0xaeb1af,[s*.077,.008,-.025],[s*.074,-.022,.116],.008);
    line(shin,stitch,[s*.081,-.082,-.019],[s*.074,-.35,-.019],.0025);
    legs.push({s,thigh,shin,foot});
    const arm=group(body,s*.226,.417,0);
    oval(arm,jacket,0,-.019,0,.098,.104,.109);
    form(arm,jacket,[[-.31,.076,.075],[-.28,.087,.087],[-.24,.082,.086],[-.23,.091,.094],[-.13,.095,.098],[0,.098,.106],[.045,.083,.084]]);
    const elbow=group(arm,0,-.296,0);
    oval(elbow,jacket,0,0,0,.081,.081,.08);
    form(elbow,jacket,[[-.25,.065,.056],[-.233,.071,.069],[-.216,.075,.074],[-.202,.069,.065],[-.099,.083,.083],[0,.078,.08]]);
    cyl(elbow,rib,0,-.26,0,.061,.065);
    oval(elbow,leather,0,-.336,0,.046,.069,.058);
    for(let finger=0;finger<4;finger++) {
      oval(elbow,black,-s*.006,-.386,.039-finger*.025,.031,.037+.005*(finger%3),.015);
    }
    cyl(elbow,black,0,-.289,0,.059,.023);
    oval(elbow,black,-s*.028,-.326,.047,.026,.05,.023);
    arms.push({s,arm,elbow});
  }
  if(security) {
    const patch=print(384,128,(c,w,h)=>{
      c.fillStyle='#ffe435';c.fillRect(0,0,w,h);text(c,'SÉCURITÉ',192,67,68,'#0c1b2c');
    });
    sign(body,patch,0,.306,.164,.31,.102);
    sign(body,patch,0,.30,-.338,.36,.12,Math.PI);
    cyl(head,0x0a3462,0,.28,0,.15,.12);
    oval(head,0x122959,0,.229,.11,.132,.012,.113);
    box(head,0xffce42,0,.288,.151,.057,.059,.01);
    for(const {arm} of arms) cyl(arm,0xffdb32,0,-.119,0,.104,.067);
    oval(head,0xae7859,0,.122,.063,.099,.094,.099);
  }
  for(const {foot} of legs) batch(foot);
  batch(head);
  batch(pack);
  const bat=makeBat(arms[1].elbow);
  bat.position.set(0,-.354,-.074);bat.rotation.x=1.57;
  let rag=null;
  const contact=shadow(scene,0,0,1.28,.91);
  root.traverse(o=>{if(o.isMesh) {o.castShadow=true;o.receiveShadow=true}});
  const feet=legs.map(()=>shadow(scene,0,0,.38,.48));
  const pos=new T.Vector3(),grip=new T.Vector3(),bend=new T.Vector3();
  const gripAngles=new T.Euler(0,0,0,'YXZ');
  const down=new T.Vector3(0,-1,0),elbowTarget=new T.Vector3();
  // Aim the two arm segments at the actual prop, keeping the elbow on
  // the outside of the torso even as the shoulders roll past the grip.
  function reachFor(arm,elbow,s,item) {
    const cart=!!item.cargo;
    const width=cart ? .225:item.name==='TV' ? .39:Math.min(.235,item.radius*unit*.63);
    const height=cart ? .99:item.name==='TV' ? .61:.2;
    const facing=Math.cos(root.rotation.y-item.yaw)<0?-1:1;
    grip.set(s*width*facing,height,cart?-.55:-.075*facing);
    grip.applyEuler(gripAngles.set(0,item.yaw,item.bank.angle));
    grip.x+=wx(item.x);grip.z+=wz(item.y);grip.y+=item.z*unit;
    body.worldToLocal(grip).sub(arm.position);
    const d=clamp(grip.length(),.09,.635);
    grip.normalize();
    bend.set(s*.7,-1,-.3);
    bend.addScaledVector(grip,-bend.dot(grip)).normalize();
    const along=(.296**2-.343**2+d*d)/(2*d);
    elbowTarget.copy(grip).multiplyScalar(along).addScaledVector(bend,Math.sqrt(Math.max(0,.296**2-along**2)));
    grip.multiplyScalar(d).sub(elbowTarget);
    arm.quaternion.setFromUnitVectors(down,elbowTarget.normalize());
    grip.applyQuaternion(elbow.quaternion.copy(arm.quaternion).invert());
    elbow.quaternion.setFromUnitVectors(down,grip.normalize());
  }
  return (p,held,t,dt,enabled=true,boxing=false)=>{
    root.visible=contact.visible=enabled;
    for(const foot of feet) foot.visible=enabled;
    if(!enabled) return;
    const phase=p.step,walk=p.stride,roll=p.roll.angle;
    const attack=p.swing?Math.sin((.55-p.swing)*Math.PI/.55):0;
    const air=clamp(p.z/9,0,1);
    const recovery=clamp(p.stumble/.38,0,1);
    const idle=(1-walk)*(1-air);
    const sway=p.fall?0:p.sway+idle*(.027+.008*Math.sin(t*1.65));
    const right=Math.cos(p.yaw),front=Math.sin(p.yaw);
    const run=clamp((p.pace-1.6)/3,0,1);
    const bob=p.bounce.angle-walk*(.075+.031*run-.038*run*Math.cos(phase*2))-.075*air-.023*idle;
    bat.visible=!boxing && (p.bat>0 || !!(p.armed && p.swing));
    root.rotation.y=p.yaw;
    root.position.set(wx(p.x)+right*sway,p.z*unit+(p.fall?0:bob),wz(p.y)-front*sway);
    contact.position.set(wx(p.x),.009,wz(p.y));
    const brace=held?.name || p.wind;
    const twist=clamp(p.turn*.042,-.52,.52);
    const angle=brace ? .74:1;
    body.rotation.set(p.pitch.angle*angle,
      Math.cos(phase)*walk*.17-attack*.94-twist+.1*idle,
      -roll*angle+Math.sin(t*2.5)*.022);
    head.rotation.set(p.nod.angle,.2*attack+twist*.63-Math.cos(phase)*walk*.15,p.neck.angle);
    body.position.y=.91+.014*Math.sin(t*2.3);

    // The planted foot stays under the moving pelvis. Solve the knee
    // angle from the requested ankle position, with a high, wide return step.
    for(const [i,{s,thigh,shin,foot}] of legs.entries()) {
      const stride=stridePose(phase-s*Math.PI/2,p.pace);
      const lift=walk*stride.lift;
      const spread=s*(.044-.062*walk+.16*lift+.19*air+.13*recovery)-sway;
      const reach=walk*stride.z+air*(s*.24+.06)+idle*s*.093;
      const height=Math.max(.19,.824+bob-lift-air*(.16+.12*s));
      const drop=Math.hypot(height,spread);
      const knee=Math.acos(clamp((drop**2+reach**2-.433**2-.393**2)/(2*.433*.393),-1,.999));
      const pitch=-Math.atan2(reach,drop)-Math.atan2(.393*Math.sin(knee),.433+.393*Math.cos(knee));
      thigh.rotation.set(pitch,0,Math.atan2(spread,height),'ZXY');
      shin.rotation.set(knee,0,0);
      foot.rotation.set(-pitch-knee+walk*stride.toe,s*.065,-thigh.rotation.z);
      foot.getWorldPosition(pos);
      feet[i].position.set(pos.x,.01,pos.z);
      feet[i].visible=!p.fall && air<.12 && lift<.14;
    }
    for(const {s,arm,elbow} of arms) {
      const hit=s===1?attack:0;
      if(boxing && !p.fall) {
        // Tuck both gloves in to parry and extend the rear arm for a straight.
        const guard=p.block?1:0, wind=s===1?(p.wind||0):0;
        arm.rotation.set(-.78-.46*guard-.77*hit+.52*wind,
          s*(.15+guard*.26)-hit*.21,s*(.23+.41*wind),'ZXY');
        elbow.rotation.set(-1.92+hit*1.86-.16*guard,-s*.19,-s*.17);
        continue;
      }
      if(held?.name && !p.fall && hit<.05) {
        reachFor(arm,elbow,s,held);
        continue;
      }
      const joint=p.arms[s===1?1:0];
      const raised=held || p.wind || (s===1 && bat.visible);
      const free=clamp(p.flail+Math.abs(roll)*.43,0,1);
      const swing=walk*(.24+.28*run+s*Math.cos(phase)*(.39+.42*run));
      const pendulum=joint.swing.angle+p.roll.velocity*s*.048;
      const lift=swing+(pendulum-swing)*free+idle*(.112-.077*s+.025*Math.sin(t*2.5));
      const spread=.155+.03*walk+free*(joint.spread.angle-.155);
      const bend=-.24-walk*(.39+.86*run);
      arm.rotation.set((raised?-1.16:lift)-hit*.82,
        -hit*1.18,s*((raised ? .26:spread)+hit*.61),'ZXY');
      elbow.rotation.set(raised?-.7+hit*.7:bend+(joint.curl.angle-bend)*free-.17*idle,-s*.19,0);
    }
    if(p.fall) {
      rag??=looseJoints(root,body,arms,legs);
      rag(p,dt);
    } else rag=null;
  };
}
const animatePlayer=character(),animateGuards=Array.from({length:3},()=>character(true));
const screen=print(1024,576,(c,w,h)=>{
  const grad=c.createLinearGradient(0,0,w,h);
  grad.addColorStop(0,'#111624');grad.addColorStop(.48,'#273842');grad.addColorStop(1,'#0f1418');
  c.fillStyle=grad;c.fillRect(0,0,w,h);
  c.fillStyle='#ffffff13';c.transform(1,0,-.7,1,0,0);
  c.fillRect(500,0,60,h);c.fillRect(575,0,140,h);
});
const labelBox=print(256,160,(c,w,h)=>{
  c.fillStyle='#f9f4e9';c.fillRect(0,0,w,h);
  text(c,'EXPRESS',88,33,32,'#23282c');
  text(c,'STORE   0142     /     ON',122,69,17,'#23282c');
  for(let i=15;i<240;i+=5) c.fillRect(i,90,1+Math.random()*4,51);
});
function makeItem(name) {
  const g=new T.Group();
  switch(name) {
    case 'Bat': {
      const bat=makeBat(g);
      bat.rotation.z=-1.55;bat.position.set(-.45,.06,0);
      break;
    }
    case 'Drink':
      cyl(g,0xe32337,0,.155,0,.091,.31);
      cyl(g,steel,0,.317,0,.09,.019);
      cyl(g,0xfedd35,0,.16,0,.093,.093);break;
    case 'Laptop':
      box(g,steel,0,.018,0,.64,.036,.43);
      box(g,dark,0,.038,0,.56,.011,.24);
      box(g,dark,0,.235,-.189,.64,.42,.033);
      sign(g,screen,0,.236,-.17,.609,.387);break;
    case 'Watch':
    case 'Ring': {
      const gold=0xffb624;
      box(g,0x2c193d,0,.042,0,.44,.084,.36);
      box(g,0xf0ab33,0,.083,0,.438,.012,.36);
      box(g,0x33203d,0,.098,0,.411,.022,.33);
      if(name==='Ring') {
        mesh(g,new T.TorusGeometry(.12,.025,10,32),gold,0,.23,0);
        mesh(g,new T.OctahedronGeometry(.093),0x8cdbff,0,.396,0);
      } else {
        mesh(g,new T.TorusGeometry(.12,.046,7,26),gold,0,.23,0).rotation.y=1.57;
        cyl(g,gold,0,.243,.136,.119,.056).rotation.x=1.57;
        cyl(g,dark,0,.243,.169,.099,.018).rotation.x=1.57;
        line(g,white,[0,.243,.183],[.06,.284,.183],.008);
        line(g,white,[0,.243,.183],[-.045,.29,.183],.008);
      }
      break;
    }
    case 'Headset':
      mesh(g,new T.TorusGeometry(.183,.027,10,32,Math.PI),0x202631,0,.143,0);
      for(const x of [-.169,.169]) {
        oval(g,dark,x,.122,0,.066,.12,.104);
        oval(g,0xe43645,x*1.26,.122,0,.041,.105,.08);
      }
      break;
    case 'Train':
      box(g,0xb71a25,0,.11,0,.65,.113,.25);
      box(g,blue,-.19,.25,0,.224,.26,.23);
      box(g,0xffad17,-.19,.405,0,.26,.042,.29);
      cyl(g,0x078655,.112,.247,0,.108,.357).rotation.z=Math.PI/2;
      cyl(g,dark,.203,.36,0,.056,.117);
      for(const x of [-.2,0,.2]) cyl(g,dark,x,.085,0,.086,.28).rotation.x=1.57;
      break;
    case 'Apple':
      box(g,0xbb7c41,0,.073,0,.43,.146,.36);
      for(const x of [-.128,0,.128]) for(const z of [-.08,.08]) oval(g,0xdf3030,x,.193,z,.07,.075,.07);
      break;
    case 'TV':
      box(g,0x121516,0,.505,0,1.47,.855,.055);
      box(g,dark,0,.45,-.05,1.16,.59,.063);
      sign(g,screen,0,.51,.029,1.445,.815);
      box(g,0xd0d2d3,0,.092,.029,.05,.009,.003);
      for(const s of [-1,1]) for(const dir of [-1,1])
        line(g,dark,[s*.53,.099,0],[s*.62,.012,dir*.156],.016);
      break;
    case 'Plant':
      mesh(g,new T.CylinderGeometry(.21,.15,.34,32),0xa15129,0,.17,0);
      cyl(g,0xcb6943,0,.32,0,.225,.06);cyl(g,0x392819,0,.353,0,.205,.014);
      for(let i=0;i<18;i++) {
        const a=i*2.4,r=.08+i*.011;
        const leaf=group(g,0,.36,0);leaf.rotation.y=a;
        line(leaf,0x345228,[0,0,0],[0,.54-r,r],.007);
        oval(leaf,i%2?0x376831:0x579044,0,.57-r,r,.084,.033,.18).rotation.x=-1.33+r*4;
      }
      break;
    case 'Parcel':
      box(g,0xb78551,0,.25,0,.68,.5,.53);
      box(g,0xd3b17b,0,.253,0,.086,.505,.534);
      sign(g,labelBox,.17,.24,.269,.223,.146);break;
    case 'Bear':
      for(const s of [-1,1]) {
        oval(g,0x925326,s*.21,.675,0,.094,.1,.075);
        oval(g,0xf2b276,s*.21,.675,.044,.056,.061,.04);
        oval(g,0xa86536,s*.17,.115,.17,.115,.113,.16);
        oval(g,0x935128,s*.211,.313,0,.099,.159,.09).rotation.z=s*.5;
      }
      oval(g,0xb37341,0,.281,0,.22,.252,.169);
      oval(g,0xd19455,0,.547,0,.269,.237,.215);
      oval(g,0xf0c494,0,.497,.187,.127,.09,.065);
      oval(g,0x261d17,0,.531,.249,.04,.031,.019);
      for(const s of [-1,1]) oval(g,0x18191c,s*.105,.583,.199,.021,.021,.022);
      break;
    case 'Stereo':
      box(g,0x242628,0,.167,0,.64,.334,.22);
      box(g,0x161719,0,.391,0,.37,.039,.034);
      for(const s of [-1,1]) {
        box(g,dark,s*.168,.351,0,.034,.079,.034);
        for(let i=0;i<3;i++) cyl(g,[steel,dark,0x101112][i],s*.169,.153,.114+.009*i,.129-i*.039,.011).rotation.x=Math.PI/2;
      }
      break;
    case 'Ball':
      oval(g,0xcf5519,0,.18,0,.18,.18,.18);
      for(let i=0;i<3;i++) mesh(g,new T.TorusGeometry(.18,.003,6,40),dark,0,.18,0).rotation.set(i===1?1.57:0,i===2?1.57:0,0);
      break;
    case 'Cart':
      for(const s of [-1,1]) {
        for(const z of [-.365,.36]) cyl(g,dark,s*.27,.074,z,.074,.043).rotation.z=Math.PI/2;
        line(g,steel,[s*.27,.15,-.42],[s*.27,.15,.42],.022);
        line(g,steel,[s*.27,.15,-.36],[s*.27,.99,-.55],.02);
        line(g,steel,[s*.27,.15,.34],[s*.27,.48,-.28],.019);
        for(let j=0;j<14;j++) {
          const z=-.385+j*.06;
          line(g,steel,[s*.27,.442,z],[s*.31,.89,z],.006);
          line(g,steel,[s*.27,.442,z],[-s*.27,.442,z],.006);
        }
        for(let j=0;j<10;j++) {
          const x=-.27+j*.06;
          line(g,steel,[x,.442,s*.39],[x,.89,s*.39],.006);
        }
        for(let j=0;j<5;j++) {
          const y=.44+j*.112,x=.27+j*.01;
          line(g,steel,[s*x,y,-.4],[s*x,y,.4],.01);
          line(g,steel,[-x,y,s*.39],[x,y,s*.39],.01);
        }
      }
      line(g,blue,[-.33,.99,-.55],[.33,.99,-.55],.026);
      break;
  }
  batch(g);
  return g;
}
const stock=Object.fromEntries(Object.keys(STORE.catalog).map(name=>[name,makeItem(name)]));
