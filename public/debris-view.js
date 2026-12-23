// Reuse mesh slots for flying products and persistent, walkable wreckage.
const drawDebris=(()=>{
  function pool(geometry,capacity,material=new T.MeshStandardMaterial({roughness:.72})) {
    const mesh=new T.InstancedMesh(geometry,material,capacity);
    mesh.frustumCulled=false;
    mesh.count=0;
    scene.add(mesh);
    return mesh;
  }
  const shards=pool(new T.OctahedronGeometry(),170);
  const boxes=pool(cube,180);
  const tins=pool(new T.SphereGeometry(1,9,6),160);
  const scars=pool(cube,1500);
  const smoke=pool(new T.IcosahedronGeometry(1),190,
    new T.MeshBasicMaterial({transparent:true,opacity:.19,depthWrite:false}));
  const sparks=pool(cube,210,new T.MeshBasicMaterial());
  const dummy=new T.Object3D(),color=new T.Color();
  function put(target,x,y,z,w,h,d,rx,ry,rz,col) {
    if(target.count>=target.instanceMatrix.count) return;
    dummy.position.set(x,y,z);dummy.scale.set(w,h,d);
    dummy.rotation.set(rx,ry,rz);dummy.updateMatrix();
    target.setMatrixAt(target.count,dummy.matrix);
    target.setColorAt(target.count++,color.set(col));
  }
  const lure=group(scene);
  cyl(lure,dark,0,.085,0,.184,.17);
  cyl(lure,glow(0x48ffeb),0,.187,0,.144,.045);
  const waves=[0,1,2].map(()=>{
    const wave=mesh(lure,new T.RingGeometry(.961,1,48),
      new T.MeshBasicMaterial({color:0x29ffe6,transparent:true,depthWrite:false}),0,.04,0);
    wave.rotation.x=-Math.PI/2;
    return wave;
  });
  const zero=new T.Matrix4().makeScale(0,0,0);
  const hazard=new T.MeshBasicMaterial({color:0xff3311,transparent:true,opacity:.6,depthWrite:false});
  const target=sign(scene,hazard,wx(signZone.x),.053,wz(signZone.y),signZone.w*unit,signZone.h*unit);
  target.rotation.x=-Math.PI/2;
  const hidden=new Set();
  function showBay(key,visible) {
    for(const {inst,i,matrix} of bayParts.get(key)||[]) {
      inst.setMatrixAt(i,visible?matrix:zero);
      inst.instanceMatrix.needsUpdate=true;
    }
    if(visible) hidden.delete(key);else hidden.add(key);
  }
  return function drawDebris(raid) {
    drawStructure(raid);
    feature.visible=!raid.signShattered;
    const age=raid.signFall||0;
    const drop=clamp((age-2.28)/.72,0,1)**2;
    target.visible=age>0 && age<3;
    hazard.opacity=.42+.17*Math.sin(age*12);
    feature.rotation.x=drop*1.57;
    feature.rotation.z=age && age<3?Math.sin(age*7)*.08:0;
    feature.position.y=4.02-3.95*drop;
    // Leave the broken face flat and remove its suspension rods.
    for(const child of feature.children) if(child.geometry===rod) child.visible=age<2.28;
    for(const key of hidden) if(!raid.wallsHit.has(key)) showBay(key,true);
    for(const key of raid.wallsHit) if(!hidden.has(key)) showBay(key,false);
    lure.visible=!!raid.lure;
    if(raid.lure) {
      lure.position.set(wx(raid.lure.x),0,wz(raid.lure.y));
      waves.forEach((wave,i)=>{
        const k=(raid.chaosTime*1.25+i/3)%1;
        wave.scale.setScalar(.28+k*2.6);
        wave.material.opacity=1-k;
      });
    }
    const pools=[boxes,tins,shards,scars,smoke,sparks];
    for(const target of pools) target.count=0;
    for(const b of raid.debris) {
      const r=b.radius*unit*Math.min(1,b.life),x=wx(b.x),z=wz(b.y),y=b.z*unit+r*.68;
      if(b.kind==='fruit') put(tins,x,y,z,r,r,r,0,0,0,b.color);
      else if(b.kind==='glass') put(shards,x,y,z,r*1.7,r,.024,b.pitch,b.yaw,b.pitch,b.color);
      else if(b.kind==='box') {
        put(boxes,x,y,z,1.6*r,2.1*r,r,b.pitch,b.yaw,0,b.color);
        put(boxes,x,y,z,1.64*r,.51*r,1.04*r,b.pitch,b.yaw,0,0xffecb8);
      } else put(boxes,x,y,z,r*3,r*.2,r*1.5,b.pitch,b.yaw,0,b.color);
    }
    for(const [f] of raid.broken) {
      if(distance(f,raid.player)>410) continue;
      const x=wx(f.x),z=wz(f.y),w=f.w*unit,d=f.h*unit;
      put(scars,x,.009,z,w,.016,d,0,0,0,0x48494a);
      for(let i=0;i<16;i++) {
        const a=i*7.17+f.x;
        put(scars,x+Math.cos(a)*w*.47,.04,z+Math.sin(a*2)*d*.49,
          i%3===0?.64:.24,.046,.12,.12,a,0,[steel,0x344456,blue,0xba8347][i%4]);
      }
    }
    for(const e of raid.impacts) {
      const k=e.age/.48,r=e.big?1.45:.65;
      for(let i=0;i<9;i++) {
        const a=i*2.4,sz=r*(.1+.22*k)*(1-k*k);
        const x=wx(e.x)+r*k*Math.cos(a),z=wz(e.y)+r*k*Math.sin(a);
        const y=e.z*unit+k*(i%4)*.41;
        put(smoke,x,y,z,sz,sz,sz,0,a,0,0xeae3d1);
        if(k<.68) put(sparks,x,y,z,.29*(1-k),.031,.032,0,-a,i%3-.5,i%2?0xffb832:0xfff4ce);
      }
    }
    for(const target of pools) {
      target.visible=target.count>0;
      if(!target.visible) continue;
      target.instanceMatrix.needsUpdate=true;
      target.instanceColor.needsUpdate=true;
    }
  };
})();
