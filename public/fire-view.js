const drawFire=(()=>{
  const seed=new T.Object3D(),color=new T.Color();
  function pool(capacity,opacity) {
    const mat=new T.MeshBasicMaterial({transparent:true,opacity,depthWrite:false});
    const m=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),mat,capacity);
    scene.add(m);m.frustumCulled=false;return m;
  }
  const flames=pool(1100,.9),smoke=pool(450,.27),embers=pool(500,.94);
  const light=new T.PointLight(0xff6822,0,7);
  scene.add(light);
  function puff(m,x,y,z,w,h,c) {
    if(m.count>=m.instanceMatrix.count) return;
    seed.position.set(x,y,z);
    seed.rotation.set(.1,y+x,.17*Math.sin(z*11+y));
    seed.scale.set(w,h,w);
    seed.updateMatrix();
    m.setMatrixAt(m.count,seed.matrix);
    m.setColorAt(m.count++,color.set(c));
  }
  return raid=>{
    const pools=[flames,smoke,embers];
    for(const m of pools) m.count=0;
    let closest=180;
    light.intensity=0;
    for(const f of raid.fires.values()) {
      const d=distance(raid.player,f);
      if(d>410) continue;
      const x=wx(f.x),z=wz(f.y),t=f.age;
      const size=clamp(Math.min(t+.24,f.spread+5-t),0,1);
      if(d<closest) {
        closest=d;light.intensity=(22+5*Math.sin(t*22))*size;
        light.position.set(x,1.3,z);
      }
      const n=d<165?11:5;
      for(let i=0;i<n;i++) {
        const a=i*2.4+f.id,r=Math.sqrt(i/n)*1.15;
        const u=x+Math.sin(a)*r,v=z+Math.cos(a)*r;
        const h=size*(.45+.3*Math.sin(a*7+t*9)+.37*(1-r*.65));
        puff(flames,u,h*.75,v,.36*size,h,0xff4a09);
        puff(flames,u+.05,h*.46,v,.31*size,h*.65,i%2?0xff9b0b:0xffd21f);
        const k=(t*.85+i*.17)%1;
        puff(embers,u+k*.33,h+k*2.85,v,.032,.094,0xffde60);
        if(i%2===0) {
          const s=(t*.39+i*.11)%1,q=(.36+s*.56)*size;
          puff(smoke,u+.54*s,.82+s*4.5,v,q,q*1.25,s>.5?0x626570:0x23232b);
        }
      }
    }
    if(raid.foam) {
      const {x,y,age}=raid.foam;
      for(let i=0;i<86;i++) {
        const a=i*2.4,r=Math.min(6,age*12)*(1-.06*(i%5));
        puff(smoke,wx(x)+r*Math.cos(a),.36+i%4*.16,wz(y)+r*Math.sin(a),.51,.49,0xb7efff);
      }
    }
    for(const m of pools) {
      m.visible=m.count>0;
      if(!m.visible) continue;
      m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true;
    }
  };
})();