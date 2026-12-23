// One mask drives all batched material variants. Store positions are in metres.
const drawStructure=(()=>{
  const {cols,rows}=STRUCTURE;
  const data=new Uint8Array(cols*rows*4);
  const mask=new T.DataTexture(data,cols,rows);
  const sampler={value:mask};
  shopFloor.material.uniforms.ruinMask=sampler;
  const variants=new Map();
  for(const root of [room,frontage,wallGoods]) root.traverse(o=>{
    if(!o.isMesh) return;
    const src=o.material;
    if(!variants.has(src)) {
      const m=src.clone();
      m.onBeforeCompile=shader=>{
        shader.uniforms.ruinMask=sampler;
        shader.vertexShader='varying vec3 storePos;\n'+shader.vertexShader.replace(
          '#include <project_vertex>',`
          vec4 pointInStore=vec4(transformed,1.);
          #ifdef USE_INSTANCING
            pointInStore=instanceMatrix*pointInStore;
          #endif
          storePos=(modelMatrix*pointInStore).xyz;
          #include <project_vertex>`);
        shader.fragmentShader='varying vec3 storePos; uniform sampler2D ruinMask;\n'+
          shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
          #include <clipping_planes_fragment>
          vec2 cell=(storePos.xz+vec2(36.,44.))/3.;
          bool destroyed=texture2D(ruinMask,(floor(cell)+.5)/vec2(24.,17.)).r>.5;
          // Keep the cash pad on the foundation and the curb at the property line.
          bool wall=abs(storePos.x)>35.82 || storePos.z< -42.85 || storePos.z>6.1;
          if(destroyed && (storePos.y>4.5 || (wall && storePos.y>.21) ||
             (storePos.y<.011 && !wall))) discard;`);
      };
      variants.set(src,m);
    }
    o.material=variants.get(src);
  });
  // A distant car park and tree line are revealed through the breaches.
  const outside=group(scene);
  box(outside,0x606773,0,-.115,-18,140,.2,114);
  for(const s of [-1,1]) {
    for(let j=0;j<19;j++) {
      const z=-47+3.2*j,x=s*42;
      box(outside,0xe8e2b6,x,.004,z,5,.008,.085);
      if((j+s)%3===0) continue;
      const paint=[0x304760,0xbb4a3c,0xe9e7d9,0x517b86][j%4];
      box(outside,paint,x,.52,z+1.5,4.4,.69,1.86);
      box(outside,0x213246,x,.99,z+1.5,2.43,.63,1.72);
      box(outside,paint,x,1.32,z+1.5,2.36,.08,1.71);
      for(const k of [-1,1]) for(const l of [-1,1])
        cyl(outside,dark,x+1.44*k,.32,z+1.5+l*.87,.32,.22).rotation.x=Math.PI/2;
    }
    for(let j=0;j<38;j++) {
      const x=j*3.2-60,z=s>0?20:-58;
      for(const [u,v] of [[x,z],[s*54,x-18]]) {
        const h=2.5+1.8*Math.sin(j*4)**2;
        cyl(outside,0x695243,u,1.5,v,.22,3);
        oval(outside,[0x47785a,0x4c7049,0x6b905c][j%3],u,h,v,2.8,h*.83,2.55);
      }
    }
  }
  batch(outside);
  const rubble=new T.InstancedMesh(cube,new T.MeshStandardMaterial(),cols*rows*7);
  scene.add(rubble);rubble.frustumCulled=false;
  const piece=new T.Object3D(),tint=new T.Color();
  let ruins=null,count=0;
  return raid=>{
    if(ruins===raid.ruins && count===ruins.size) return;
    if(ruins!==raid.ruins) {
      ruins=raid.ruins;data.fill(0);rubble.count=0;
    }
    count=ruins.size;
    outside.visible=rubble.visible=count>0;
    for(const id of ruins) {
      if(data[4*id]) continue;
      data[4*id]=255;
      const x=id%cols*3-34.5,z=Math.floor(id/cols)*3-42.5;
      for(let n=0;n<7;n++) {
        const a=id*1.33+n*2.38;
        piece.position.set(x+1.3*Math.sin(a),.025,z+1.35*Math.cos(a*2.3));
        piece.scale.set(.18+.21*Math.sin(a*3)**2,.053,.09+.19*Math.cos(a)**2);
        piece.rotation.set(.22*Math.sin(a),a,.21*Math.cos(a));piece.updateMatrix();
        rubble.setMatrixAt(rubble.count,piece.matrix);
        rubble.setColorAt(rubble.count++,tint.set([0x696665,0xbab6ac,0x333e47][n%3]));
      }
    }
    mask.needsUpdate=true;
    rubble.instanceMatrix.needsUpdate=true;
    if(rubble.instanceColor) rubble.instanceColor.needsUpdate=true;
  };
})();