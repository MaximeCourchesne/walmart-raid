// World space is in metres, with Y up. Game coordinates identify the floor contact.
const T=THREE, unit=1/18, wx=x=>(x-256)*unit, wz=y=>(y-159)*unit;
const scene=new T.Scene(), camera=new T.PerspectiveCamera(54,1,.05,65);
const renderer=new T.WebGLRenderer({canvas:document.querySelector('#game'),antialias:true});
renderer.setPixelRatio(Math.min(1.5,devicePixelRatio));
scene.background=new T.Color(0xe0e8ee);
scene.fog=new T.FogExp2(0xd2deea,.018);
const materials=new Map();
function mat(value) {
  if(value.isMaterial) return value;
  if(!materials.has(value)) materials.set(value,new T.MeshStandardMaterial({color:value}));
  return materials.get(value);
}
const glow=color=>new T.MeshBasicMaterial({color});
function group(parent,x=0,y=0,z=0) {
  const g=new T.Group();
  parent.add(g);g.position.set(x,y,z);
  return g;
}
const cube=new T.BoxGeometry(),orb=new T.SphereGeometry(1,20,14),rod=new T.CylinderGeometry(1,1,1,16);
const plane=new T.PlaneGeometry();
function mesh(parent,geo,m,x,y,z,w=1,h=1,d=1) {
  const o=new T.Mesh(geo,mat(m));
  o.position.set(x,y,z);o.scale.set(w,h,d);
  parent.add(o);
  return o;
}
const box=(g,m,x,y,z,w,h,d)=>mesh(g,cube,m,x,y,z,w,h,d);
const oval=(g,m,x,y,z,w,h,d)=>mesh(g,orb,m,x,y,z,w,h,d);
const cyl=(g,m,x,y,z,r,h)=>mesh(g,rod,m,x,y,z,r,h,r);
function line(g,m,a,b,r) {
  const p=new T.Vector3(...a), q=new T.Vector3(...b);
  const mid=p.clone().lerp(q,.5);
  const o=cyl(g,m,mid.x,mid.y,mid.z,r,p.distanceTo(q));
  o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),q.sub(p).normalize());
  return o;
}
function texture(w,h,draw) {
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  draw(canvas.getContext('2d'),w,h);
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}
function print(w,h,draw,lit=false) {
  const Material=lit?T.MeshBasicMaterial:T.MeshStandardMaterial;
  return new Material({map:texture(w,h,draw)});
}
function text(c,str,x,y,size,color='white',weight=700,align='center') {
  c.fillStyle=color;c.font=weight+' '+size+'px Arial';
  c.textAlign=align;c.textBaseline='middle';c.fillText(str,x,y);
}
const sign=(g,m,x,y,z,w,h,angle=0)=>{
  const o=mesh(g,plane,m,x,y,z,w,h);o.rotation.y=angle;return o;
};
const shadeMap=texture(128,128,(c)=>{
  const grad=c.createRadialGradient(64,64,0,64,64,64);
  grad.addColorStop(0,'#000d');grad.addColorStop(.5,'#0007');grad.addColorStop(1,'#0000');
  c.fillStyle=grad;c.fillRect(0,0,128,128);
});
const shade=new T.MeshBasicMaterial({map:shadeMap,transparent:true,depthWrite:false,opacity:.75});
function shadow(g,x,z,w,d) {
  const o=sign(g,shade,x,.009,z,w,d);o.rotation.x=-Math.PI/2;return o;
}
// Batch repeated fixtures and stock by material to keep draw calls independent of shelf length.
function batch(root) {
  root.updateWorldMatrix(true,true);
  const inv=root.matrixWorld.clone().invert(), sets=new Map();
  root.traverse(o=>{
    if(!o.isMesh || o.isInstancedMesh) return;
    const key=o.geometry.uuid+o.material.uuid;
    if(!sets.has(key)) sets.set(key,[]);
    sets.get(key).push(o);
  });
  for(const parts of sets.values()) {
    if(parts.length<2) continue;
    const first=parts[0], inst=new T.InstancedMesh(first.geometry,first.material,parts.length);
    parts.forEach((o,i)=>{
      inst.setMatrixAt(i,new T.Matrix4().multiplyMatrices(inv,o.matrixWorld));
      o.removeFromParent();
    });
    root.add(inst);
  }
}
const blue=0x005aa5, steel=0xb1bcc2, white=0xe5e5df, dark=0x222933;
const led=glow(0xfffefa);
scene.add(new T.HemisphereLight(0xfffcf5,0xbac2d3,1.87));
const keyLight=new T.DirectionalLight(0xfffaf1,2.05);
keyLight.position.set(-5,9,4);
scene.add(keyLight);
const rim=new T.DirectionalLight(0xcce5ff,1.75);
rim.position.set(2,5,-6);scene.add(rim);
function makeFloor() {
  const noise=texture(1024,1024,(c,w,h)=>{
    c.fillStyle='#cbc9c3';c.fillRect(0,0,w,h);
    for(let i=0;i<160000;i++) {
      c.fillStyle=Math.random()<.5?'#55463827':'#ffffff58';
      c.fillRect(Math.random()*w,Math.random()*h,1+Math.random()*2,1+Math.random()*2);
    }
    for(let x=0;x<w;x+=256) for(let y=0;y<h;y+=256) {
      c.strokeStyle='#877f7159';c.lineWidth=1.8;c.strokeRect(x,y,256,256);
      c.fillStyle='rgba(255,255,255,'+Math.random()*.09+')';c.fillRect(x,y,256,256);
    }
  });
  noise.wrapS=noise.wrapT=T.RepeatWrapping;
  const shader={
    uniforms:{...Reflector.ReflectorShader.uniforms,tiles:{value:noise}},
    vertexShader:`uniform mat4 textureMatrix;
      varying vec4 refl; varying vec2 ground;
      void main(){
        ground=position.xy;
        refl=textureMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`uniform sampler2D tDiffuse,tiles;
      varying vec4 refl; varying vec2 ground;
      void main(){
        vec3 floorColor=texture2D(tiles,ground/3.6).rgb;
        vec2 uv=refl.xy/refl.w;
        vec2 offset=vec2(.002,.007);
        vec3 reflection=texture2D(tDiffuse,uv).rgb*.2;
        reflection+=texture2D(tDiffuse,uv+offset).rgb*.2;
        reflection+=texture2D(tDiffuse,uv-offset).rgb*.2;
        reflection+=texture2D(tDiffuse,uv+vec2(0.,.014)).rgb*.2;
        reflection+=texture2D(tDiffuse,uv-vec2(0.,.014)).rgb*.2;
        float light=.89+.045*cos(ground.x*2.09)+.045*cos(ground.y*1.5);
        gl_FragColor=vec4(mix(floorColor*light,reflection,.235),1.);
        #include <colorspace_fragment>
      }`
  };
  const floor=new Reflector(new T.PlaneGeometry(54,53),{shader,textureWidth:512,textureHeight:288,multisample:0});
  floor.rotation.x=-Math.PI/2;scene.add(floor);
}
makeFloor();
const room=group(scene);
function architecture() {
  box(room,0x969e9e,0,5.55,-9,48,.18,33);
  for(let i=-23;i<=23;i+=.5) box(room,0xb3b7b3,i,5.4,-9,.065,.11,33);
  for(let z=-24;z<8;z+=3) {
    for(const y of [4.83,5.33]) box(room,0xd6dcda,0,y,z,47,.07,.12);
    for(let x=-23;x<23;x++) line(room,steel,[x,4.83,z],[x+(x%2?.5:-.5),5.33,z],.036);
  }
  for(let x=-21;x<=21;x+=3) {
    cyl(room,steel,x+.49,5.12,-9,.04,32).rotation.x=Math.PI/2;
    for(let z=-23;z<8;z+=3) {
      box(room,white,x,4.68,z,.32,.1,2.65);
      box(room,led,x,4.61,z,.28,.055,2.6);
    }
  }
  box(room,white,0,2.8,-23.8,47,5.6,.3);
  box(room,blue,0,3.36,-23.61,47,1.64,.1);
  box(room,0xffb91f,0,2.54,-23.55,47,.075,.1);
  const logo=print(1536,384,(c,w,h)=>{
    c.fillStyle='#0055a2';c.fillRect(0,0,w,h);
    text(c,'Walmart',633,210,277,'white',700);
    c.translate(1308,181);
    for(let i=0;i<6;i++) {
      c.rotate(Math.PI/3);c.fillStyle='#ffbf28';
      c.beginPath();c.roundRect(-16,48,32,86,15);c.fill();
    }
  },true);
  sign(room,logo,0,3.36,-23.54,8.5,1.64);
  for(const s of [-1,1]) {
    const wall=group(room,s*23.45,0,-8.55);
    wall.rotation.y=-s*Math.PI/2;
    box(wall,white,0,2.7,0,31,5.4,.18);
    box(wall,blue,0,3.35,.1,31,1.6,.08);
    for(let x=-15;x<15;x+=2) {
      box(wall,steel,x,1.2,.21,.15,2.4,.2);
      for(let j=0;j<6;j++) box(wall,white,x+1,j*.35+.15,.22,2,.065,.36);
    }
    for(let j=0;j<4;j++) {
      const x=s*(3.9+j*2.8);
      box(room,white,x,2.25,-23.18,.14,4.5,.16);
    }
  }
  const cold=print(512,1024,(c,w,h)=>{
    c.fillStyle='#314359';c.fillRect(0,0,w,h);
    for(let j=0;j<6;j++) {
      for(let i=0;i<7;i++) {
        const x=i*69+14,y=j*154+71;
        c.fillStyle=['#d5dacf','#e4792e','#d9dcd8','#4f9455','#af3e31','#a0c6d3'][(j+Math.floor(i/4))%6];
        c.fillRect(x,y,62,107);c.fillStyle='#dceafa';c.fillRect(x+8,y+12,44,28);
        c.fillStyle='#477094';c.fillRect(x+10,y+50,40,23);
      }
      c.fillStyle='#b1bfc2';c.fillRect(0,j*154+178,w,11);
    }
    const gradient=c.createLinearGradient(0,0,w,h);
    gradient.addColorStop(0,'#defaff88');gradient.addColorStop(.4,'#d4f2ff22');gradient.addColorStop(1,'#132337aa');
    c.fillStyle=gradient;c.fillRect(0,0,w,h);
  });
  box(room,dark,0,1.19,-23.4,47,2.38,.74);
  for(let i=-23;i<23;i++) {
    sign(room,cold,i+.5,1.2,-23.01,.945,2.02);
    box(room,led,i+.04,1.2,-22.99,.017,2.03,.02);
    box(room,dark,i+.91,1.12,-22.97,.036,.66,.05);
    box(room,steel,i+.5,2.31,-22.98,1,.12,.08);
  }
}
architecture();
const packaging=[
  ['Corn Flakes','#d63523'],['Honey Oats','#e39917'],['Harvest','#08629a'],['Crunch','#a92347'],
  ['Spring','#09816a'],['Granola','#e3b366'],['Crisps','#1c4480'],['Tropics','#e46621']
].map(([name,color],index)=>print(256,384,(c,w,h)=>{
  c.fillStyle=color;c.fillRect(0,0,w,h);
  c.fillStyle='#ffffff20';c.fillRect(0,0,w,25);
  text(c,'ORIGINAL',128,35,14);
  c.save();c.translate(127,100);c.rotate(-.1);
  c.shadowColor='#0007';c.shadowBlur=3;c.shadowOffsetY=4;
  text(c,name,0,0,name.length>8?42:51);c.restore();
  c.fillStyle='#f0e9d7';c.beginPath();c.arc(130,245,92,0,Math.PI*2);c.fill();
  for(let i=0;i<110;i++) {
    const a=Math.random()*Math.PI*2,r=Math.sqrt(Math.random())*77;
    c.fillStyle=['#b56821','#eda634','#edcc82','#935129'][i%4];c.beginPath();
    c.ellipse(130+r*Math.sin(a),245+r*Math.cos(a),8,12,a,0,Math.PI*2);c.fill();
  }
  text(c,'WHOLE GRAIN    |    450 g',128,360,14);
  const grad=c.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#15132782');grad.addColorStop(.56,'#1110');grad.addColorStop(1,'#18152745');
  c.fillStyle=grad;c.fillRect(0,0,w,h);
}));
const shelfTicket=print(192,72,(c,w,h)=>{
  c.fillStyle='#f9f4ee';c.fillRect(0,0,w,h);
  c.fillStyle='#fdc43b';c.fillRect(90,0,102,h);
  text(c,'$3.98',141,38,36,'#111');text(c,'STORE',43,20,18,'#222');
  for(let i=10;i<80;i+=4) c.fillRect(i,35,Math.random()*4,25);
});
const drinks=[0x5f211d,0x609037,0xe38f1d,0x57273b];
const bottleGlass=new T.CylinderGeometry(.063,.07,.197,12);
const neck=new T.CylinderGeometry(.026,.063,.051,12);
function bottle(g,x,y,z,kind) {
  const color=drinks[kind];
  mesh(g,bottleGlass,color,x,y+.098,z);
  mesh(g,neck,color,x,y+.222,z);
  cyl(g,white,x,y+.263,z,.026,.034);
  cyl(g,[0xc71923,0xc3cc36,0xfec328,0x3a508a][kind],x,y+.112,z,.071,.102);
  cyl(g,white,x,y+.146,z,.072,.012);
}
const racks=[];
function rack(f,i) {
  const g=group(scene,wx(f.x),0,wz(f.y));
  g.scale.x=f.w*unit/8;
  racks.push({g,f});
  box(g,dark,0,.09,0,8,.18,1.32);
  box(g,0x85868a,0,1.03,0,8,1.83,.11);
  for(const s of [-1,1]) {
    const face=group(g);face.rotation.y=s<0?Math.PI:0;
    shadow(face,0,.64,11,.86);
    for(let x=-4;x<=4;x+=1.33) box(face,steel,x,1,.08,.045,2,.12);
    for(let row=0;row<5;row++) {
      const y=.2+row*.365;
      box(face,0xd0d0c9,0,y,.36,8,.05,.64);
      box(face,0x404449,0,y,.686,8,.055,.02);
      for(let j=0;j<40;j++) {
        const x=-3.9+j*.2;
        if(j%2===0) sign(face,shelfTicket,x,y,.7,.135,.05);
        const kind=(i+Math.floor(j/6)+row*3)%8;
        if((row*7+j*13+i)%43===0) continue;
        const h=.288+.02*(kind%3);
        const z=.535-Math.random()*.06;
        if((i+row)%3===1) {
          bottle(face,x,y+.025,z,kind%4);
          continue;
        }
        box(face,0x8c8070,x,y+.025+h/2,z-.19,.192,h,.37);
        sign(face,packaging[kind],x,y+.025+h/2,z,.193,h);
      }
    }
    const end=group(g,s*4,0,0);end.rotation.y=s*Math.PI/2;
    box(end,steel,0,1,0,1.36,2,.045);
    const poster=print(384,512,(c,w,h)=>{
      c.fillStyle='#09549a';c.fillRect(0,0,w,h);c.fillStyle='#bf2526';c.fillRect(0,40,w,102);
      text(c,'Rollback',192,93,67);text(c,'$'+(i+2)+'.98',192,245,108);
      text(c,'Everyday low price',192,372,32,'#ffcf38');
    });
    sign(end,poster,0,1.22,.03,1,1.36);
    box(end,blue,0,.26,.03,1.34,.35,.05);
  }
  const x=f.x<256?3.33:-3.33;
  const marker=print(512,384,(c,w,h)=>{
    c.fillStyle='#00539d';c.fillRect(0,0,w,h);c.fillStyle='#ffbf21';c.fillRect(0,361,w,23);
    text(c,'A'+(i+1),256,146,219);text(c,['Céréales','Collations','Boissons','Épicerie','Café','Biscuits','Jus','Pâtes'][i],256,303,54);
  },true);
  box(g,blue,x,2.84,0,1.12,.84,.055);
  for(const s of [-1,1]) {
    sign(g,marker,x,2.84,.031*s,1.12,.84,s<0?Math.PI:0);
    cyl(g,dark,x+s*.4,4,0,.008,1.54);
  }
  batch(g);
}
function display(f) {
  const g=group(scene,wx(f.x),0,wz(f.y)),w=f.w*unit,d=f.h*unit;
  racks.push({g,f});
  shadow(g,0,0,w*1.4,2.2);
  box(g,dark,0,.33,0,w-.1,.66,d-.1);
  box(g,white,0,.747,0,w,.164,d);
  box(g,f.color,0,.421,0,w,.46,d);
  const banner=print(1536,256,(c,width,h)=>{
    c.fillStyle=f.color;c.fillRect(0,0,width,h);
    c.fillStyle='#00000035';c.fillRect(0,0,231,h);
    text(c,'0'+(f.id+1),116,131,125);
    text(c,f.title,876,131,152);
    c.fillStyle='#ffd244';c.fillRect(0,h-9,width,9);
  },true);
  const offset=f.x<256?1.34:-1.34;
  box(g,dark,offset,2.97,0,4.48,.78,.09);
  for(const s of [-1,1]) {
    cyl(g,steel,offset+s*1.94,4.06,0,.016,1.44);
    sign(g,banner,offset,2.97,s*.051,4.44,.74,s<0?Math.PI:0);
    sign(g,banner,0,.42,s*(d/2+.006),2.48,.417,s<0?Math.PI:0);
    for(const x of [-46,0,46]) sign(g,shelfTicket,x*unit,.75,s*(d/2+.006),.32,.12,s<0?Math.PI:0);
    const end=group(g,s*(w/2+.008),0,0);
    end.rotation.y=s*Math.PI/2;
    box(end,f.color,0,.35,0,d,.62,.02);
  }
  for(const x of [-23,23]) box(g,steel,x*unit,.833,0,.008,.005,d);
  batch(g);
}
function produce(f) {
  const g=group(room,wx(f.x),0,wz(f.y));
  shadow(g,0,0,6.7,2.2);
  box(g,0x332421,0,.38,0,4.63,.76,1.1);
  for(let j=0;j<5;j++) box(g,0x895637,0,.1+j*.14,.552,4.61,.128,.026);
  box(g,0x2e383c,0,.8,0,4.7,.12,1.13);
  for(let j=0;j<5;j++) {
    const x=(j-2)*.928;
    box(g,0x14241c,x,.93,0,.904,.19,1.06);
    sign(g,shelfTicket,x,.82,.57,.24,.09);
    for(let a=-3;a<=3;a++) for(let b=-3;b<=3;b++) {
      const y=1.155-.01*(a*a+b*b)+Math.random()*.042;
      oval(g,[0xab291a,0x85ae24,0xe98515,0xaf1414,0x4f8b21][j],x+a*.119,y,b*.133,.074,.075,.074);
    }
  }
}
function checkout(f) {
  const g=group(room,wx(f.x),0,wz(f.y));
  shadow(g,0,0,4,2.7);
  box(g,blue,0,.46,0,2.4,.92,1.55);box(g,dark,0,.95,0,2.44,.09,1.6);
  for(const s of [-1,1]) box(g,steel,0,1,s*.78,2.45,.065,.06);
  cyl(g,dark,0,1.18,0,.06,.47);box(g,dark,0,1.46,0,.64,.39,.09);
  box(g,blue,0,1.46,-.05,.57,.31,.02);
  box(g,0x484749,.65,1.08,0,.35,.2,.42);
}
STORE.fixtures.forEach((f,i)=>({rack,produce,checkout,display}[f.kind])(f,i));
for(const s of STORE.spills) {
  const wet=new T.MeshStandardMaterial({color:0x96b6cb,transparent:true,opacity:.6,roughness:.09});
  oval(room,wet,wx(s.x),.004,wz(s.y),.74,.006,.62);
}
const pad=print(1024,512,(c,w,h)=>{
  c.fillStyle='#10744e';c.fillRect(0,0,w,h);c.strokeStyle='#99f5bd';c.lineWidth=9;
  c.strokeRect(17,17,990,478);
  text(c,'CAISSE',512,272,140);
  for(let i=0;i<3;i++) {
    c.beginPath();c.moveTo(245+i*225,90);c.lineTo(290+i*225,132);c.lineTo(335+i*225,90);c.stroke();
  }
});
const cashPad=sign(room,pad,0,.012,wz(249),80*unit,38*unit,Math.PI);
cashPad.rotation.order='YXZ';
cashPad.rotation.x=-Math.PI/2;
batch(room);

// Front glazing and automatic doors. The camera can move past the facade when following a delivery.
const frontage=group(scene,0,0,6.36);
const glass=print(256,512,(c,w,h)=>{
  const g=c.createLinearGradient(0,0,0,h);
  g.addColorStop(0,'#9ac5e8');g.addColorStop(.52,'#f1fafb');g.addColorStop(.54,'#a4b5b1');g.addColorStop(1,'#7b919c');
  c.fillStyle=g;c.fillRect(0,0,w,h);
  c.transform(1,0,-.62,1,0,0);c.fillStyle='#ffffff2b';c.fillRect(290,0,49,h);c.fillRect(351,0,12,h);
},true);
const thanks=print(1024,192,(c,w,h)=>{
  c.fillStyle='#00549d';c.fillRect(0,0,w,h);text(c,'Merci de votre visite',512,103,56);
},true);
box(frontage,white,0,4,0,47,3,.15);
box(frontage,blue,0,3.4,-.1,47,1.45,.15);
sign(frontage,thanks,0,3.4,-.19,6.9,1.294,Math.PI);
for(let j=-17;j<17;j++) {
  const x=(j+.5)*1.35;
  box(frontage,dark,x,1.34,0,1.35,2.68,.09);
  sign(frontage,glass,x,1.36,-.05,1.27,2.46,Math.PI);
  box(frontage,steel,x,.83,-.08,1.33,.075,.075);
  if(j>=-2 && j<2) {
    box(frontage,blue,x,1.39,-.07,1.26,.18,.03);
    box(frontage,steel,x,.13,-.08,1.33,.2,.06);
  } else {
    cyl(frontage,0xffbd12,x,.45,-.21,.072,.9);
  }
}
batch(frontage);
const wallGoods=group(scene);
for(const side of [-1,1]) {
  const wall=group(wallGoods,side*23.02,0,-8.55);
  wall.rotation.y=-side*Math.PI/2;
  for(let row=0;row<6;row++) for(let j=0;j<149;j++) {
    const x=-14.9+j*.2;
    sign(wall,packaging[(row*3+Math.floor(j/6))%8],x,.32+row*.35,0,.195,.278);
  }
}
batch(wallGoods);
// Soft directional shadows complement the contact shading and polished floor.
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
keyLight.castShadow=true;
keyLight.shadow.mapSize.set(2048,2048);
Object.assign(keyLight.shadow.camera,{left:-32,right:32,bottom:-32,top:32,near:.1,far:80});
keyLight.position.multiplyScalar(3.7);
keyLight.shadow.normalBias=.024;
keyLight.shadow.bias=-.00015;
const receiver=sign(scene,new T.ShadowMaterial({opacity:.18,depthWrite:false}),0,.002,-8,47,32);
receiver.receiveShadow=true;
receiver.rotation.x=-Math.PI/2;
for(const {g} of racks) {
  g.traverse(o=>{if(o.geometry===cube && o.material===mat(dark)) o.castShadow=true});
}
