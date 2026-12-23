// World space is in metres, with Y up. Game coordinates identify the floor contact.
const T=THREE, unit=1/18, wx=x=>(x-256)*unit, wz=y=>(y-159)*unit;
const scene=new T.Scene(), camera=new T.PerspectiveCamera(54,1,.05,105);
const renderer=new T.WebGLRenderer({canvas:document.querySelector('#game'),antialias:true});
renderer.setPixelRatio(Math.min(1.5,devicePixelRatio));
scene.background=new T.Color(0xe0e8ee);
scene.fog=new T.FogExp2(0xd2deea,.012);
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
const bayParts=new Map();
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
      const matrix=new T.Matrix4().multiplyMatrices(inv,o.matrixWorld);
      inst.setMatrixAt(i,matrix);
      if(o.userData.bay) {
        const key=o.userData.bay;
        if(!bayParts.has(key)) bayParts.set(key,[]);
        bayParts.get(key).push({inst,i,matrix});
      }
      o.removeFromParent();
    });
    root.add(inst);
  }
}
const blue=0x005aa5, steel=0xb1bcc2, white=0xe5e5df, dark=0x222933;
const led=glow(0xfffefa);
scene.add(new T.HemisphereLight(0xfffcf5,0x91a1b7,1.72));
const keyLight=new T.DirectionalLight(0xfffaf1,1.86);
keyLight.position.set(-5,9,4);
scene.add(keyLight);
const rim=new T.DirectionalLight(0xddeaff,1.55);
rim.position.set(2,5,-6);scene.add(rim);
function makeFloor() {
  const noise=texture(1024,1024,(c,w,h)=>{
    c.fillStyle='#c6c6c1';c.fillRect(0,0,w,h);
    for(let i=0;i<160000;i++) {
      c.fillStyle=Math.random()<.5?'#55463816':'#ffffff2b';
      c.fillRect(Math.random()*w,Math.random()*h,1+Math.random()*2,1+Math.random()*2);
    }
    for(let x=0;x<w;x+=256) for(let y=0;y<h;y+=256) {
      c.strokeStyle='#877f7138';c.lineWidth=1.8;c.strokeRect(x,y,256,256);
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
    fragmentShader:`uniform sampler2D tDiffuse,tiles,ruinMask;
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
        float light=.80+.04*cos(ground.x*2.09)+.04*cos(ground.y*1.5);
        gl_FragColor=vec4(mix(floorColor*light,reflection,.175),1.);
        vec2 world=ground*vec2(1.,-1.);
        vec2 cell=(world+vec2(36.,44.))/3.;
        float damage=texture2D(ruinMask,(floor(cell)+.5)/vec2(24.,17.)).r;
        if(damage>.5){
          // Rough exposed concrete, chipped around the perimeter of each bay.
          vec2 edge=abs(fract(cell)-.5);
          float grain=fract(sin(dot(floor(world*86.),vec2(14.79,87.17)))*43251.);
          vec2 block=world*2.4;
          vec2 crack=abs(fract(block+.05*grain)-.5);
          float seam=smoothstep(.44,.5,max(crack.x,crack.y));
          float lip=smoothstep(.435,.51,max(edge.x,edge.y)+.033*grain);
          gl_FragColor.rgb=mix(vec3(.105,.117,.132)*(.72+.5*grain-.53*seam),floorColor,.38*lip);
        }
        if(abs(world.x)>36.4 || world.y< -43.45 || world.y>6.42)
          gl_FragColor.rgb=vec3(.13,.155,.19);
        #include <colorspace_fragment>
      }`
  };
  const floor=new Reflector(new T.PlaneGeometry(80,92),{shader,textureWidth:512,textureHeight:288,multisample:0});
  floor.rotation.x=-Math.PI/2;scene.add(floor);
  return floor;
}
const shopFloor=makeFloor();
const room=group(scene);
function architecture() {
  box(room,0x92979b,0,6.45,-18,75,.18,53);
  for(let i=-36;i<=36;i+=.5) box(room,0xb3b7b3,i,6.3,-18,.065,.11,53);
  for(let z=-43;z<8;z+=3) {
    for(const y of [5.58,6.24]) box(room,0xd6dcda,0,y,z,74,.07,.12);
    for(let x=-36;x<36;x++) line(room,steel,[x,5.58,z],[x+(x%2?.5:-.5),6.24,z],.036);
  }
  for(let x=-35;x<=35;x+=3) {
    cyl(room,steel,x+.49,5.22,-18,.04,52).rotation.x=Math.PI/2;
    for(let z=-43;z<8;z+=3) {
      box(room,white,x,5.11,z,.32,.1,2.65);
      box(room,led,x,5.04,z,.28,.055,2.6);
    }
  }
  box(room,white,0,3.25,-43.8,74,6.5,.3);
  box(room,blue,0,3.36,-43.61,74,1.64,.1);
  box(room,0xffb91f,0,2.54,-43.55,74,.075,.1);
  const logo=print(1536,384,(c,w,h)=>{
    c.fillStyle='#0055a2';c.fillRect(0,0,w,h);
    text(c,'Walmart',633,210,277,'white',700);
    c.translate(1308,181);
    for(let i=0;i<6;i++) {
      c.rotate(Math.PI/3);c.fillStyle='#ffbf28';
      c.beginPath();c.roundRect(-16,48,32,86,15);c.fill();
    }
  },true);
  sign(room,logo,0,3.36,-43.54,8.5,1.64);
  for(const s of [-1,1]) {
    const wall=group(room,s*36.45,0,-18.55);
    wall.rotation.y=-s*Math.PI/2;
    box(wall,white,0,3.25,0,51,6.5,.18);
    box(wall,blue,0,3.35,.1,51,1.6,.08);
    for(let x=-25;x<25;x+=2) {
      box(wall,steel,x,1.2,.21,.15,2.4,.2);
      for(let j=0;j<6;j++) box(wall,white,x+1,j*.35+.15,.22,2,.065,.36);
    }
    for(let j=0;j<4;j++) {
      const x=s*(3.9+j*2.8);
      box(room,white,x,1.24,-43.18,.14,2.48,.16);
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
  box(room,dark,0,1.19,-43.4,74,2.38,.74);
  for(let i=-36;i<36;i++) {
    sign(room,cold,i+.5,1.2,-43.01,.945,2.02).userData.bay='cold:'+i;
    box(room,led,i+.04,1.2,-42.99,.017,2.03,.02).userData.bay='cold:'+i;
    box(room,dark,i+.91,1.12,-42.97,.036,.66,.05).userData.bay='cold:'+i;
    box(room,steel,i+.5,2.31,-42.98,1,.12,.08);
  }
}
architecture();
scene.add(keyLight.target);

for(const [x,name] of [[-28,'Boulangerie'],[-14,'Produits laitiers'],[14,'Surgelés'],[28,'Boissons']]) {
  const board=print(1024,192,(c,w,h)=>{
    c.fillStyle='#0856a6';c.fillRect(0,0,w,h);
    text(c,name,w/2,h/2,94);
  },true);
  sign(room,board,x,3.37,-43.53,8.2,1.52);
}
// Suspended central wayfinding and exposed warehouse services.
const header=print(1536,320,(c,w,h)=>{
  c.fillStyle='#064f9e';c.fillRect(0,0,w,h);
  text(c,'Walmart',619,173,251);
  c.translate(1270,158);
  for(let j=0;j<6;j++) {
    c.rotate(Math.PI/3);c.fillStyle='#ffbe27';
    c.beginPath();c.roundRect(-13,40,26,76,12);c.fill();
  }
},true);
const feature=group(scene,wx(signZone.x),4.02,wz(signZone.y));
box(feature,0x19314b,0,0,0,6.83,1.45,.11);
for(const side of [-1,1]) {
  sign(feature,header,0,0,side*.061,6.79,1.41,side<0?Math.PI:0);
  cyl(feature,dark,side*2.7,1.39,0,.015,1.56);
}
for(let x=-32;x<=32;x+=8) {
  cyl(room,0x9ca3a8,x,5.82,-18,.22,51).rotation.x=Math.PI/2;
  for(let z=-41;z<6;z+=3) cyl(room,0x5c6467,x,5.82,z,.229,.055).rotation.x=Math.PI/2;
}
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
// One repeating shelf texture per product family. The uprights, shelves,
// kick plates, end caps and price strips are separate solids.
const bays=new Map();
function stockBay(f) {
  const key=f.category;
  if(bays.has(key)) return bays.get(key);
  const colors=['#c9351e','#f1c026','#1977ba','#f2e9d0','#58a56e','#def3f1','#ee7226','#234283'];
  const material=print(1024,1024,(c,w,h)=>{
    c.fillStyle='#2e3336';c.fillRect(0,0,w,h);
    const beverage=['Boissons','Jus','Eau','Entretien','Hygiène','Beauté'].includes(key);
    const electronics=f.department===0;
    const rows=electronics?3:5;
    for(let row=0;row<rows;row++) {
      const n=electronics?3:beverage?12:9;
      const height=h/rows;
      for(let j=0;j<n;j++) {
        const x=j*w/n+3,y=(row+1)*height-5,b=w/n-7;
        const a=Math.floor(j/3)+row*3+key.length;
        const color=colors[a%8];
        const ph=height*(.77+.038*(a%4));
        c.fillStyle=electronics?'#141a21':color;
        if(beverage) {
          c.beginPath();c.roundRect(x,y-ph*.82,b,ph*.82,15);c.fill();
          c.fillRect(x+b*.3,y-ph,b*.4,ph*.25);
          c.fillStyle='#eceded';c.fillRect(x+b*.29,y-ph,b*.42,10);
          c.fillRect(x,y-ph*.58,b,ph*.31);
        } else c.fillRect(x,y-ph,b,ph);
        if(electronics) {
          const screen=c.createLinearGradient(x,y-ph,x+b,y);
          screen.addColorStop(0,'#085487');screen.addColorStop(.45,'#68b7be');screen.addColorStop(.48,'#ea8534');screen.addColorStop(1,'#323153');
          c.fillStyle=screen;c.fillRect(x+12,y-ph+28,b-24,ph-95);
          text(c,'4K  UHD',x+b*.5,y-36,32);
        } else {
        const label=beverage?'Fresh':['Original','Pure','Classic','Daily'][a%4];
          text(c,label,x+b*.5,y-ph*(beverage ? .43:.69),beverage?19:22,beverage||a%8===3||a%8===5?'#1b3960':'white');
          if(!beverage) {
            c.fillStyle='#f9e8ba';c.beginPath();c.arc(x+b/2,y-ph*.36,b*.34,0,7);c.fill();
            for(let q=0;q<28;q++) {
              const theta=q*2.4,r=Math.sqrt(q)*b*.049;
              c.fillStyle=['#ecb742','#814325','#d78c25','#ecba70'][q%4];
              c.beginPath();c.ellipse(x+b/2+r*Math.cos(theta),y-ph*.36+r*Math.sin(theta),5,8,theta,0,7);c.fill();
            }
            c.fillStyle='#fff9';c.fillRect(x+12,y-ph*.92,b-24,5);
            c.fillStyle='#ffffffe0';c.fillRect(x+9,y-19,b-18,5);
          }
        }
        const grad=c.createLinearGradient(x,0,x+b,0);
        grad.addColorStop(0,'#0006');grad.addColorStop(.22,'#fff2');grad.addColorStop(.82,'#0000');grad.addColorStop(1,'#0008');
        c.fillStyle=grad;c.fillRect(x,y-ph,b,ph);
      }
      const shade=c.createLinearGradient(0,row*height,0,(row+1)*height);
      shade.addColorStop(0,'#0b1221aa');shade.addColorStop(.52,'#1a191700');shade.addColorStop(1,'#10162438');
      c.fillStyle=shade;c.fillRect(0,row*height,w,height);
    }
  });
  bays.set(key,material);
  return material;
}
function longRack(g,f,i) {
  const length=f.h*unit,width=f.w*unit,half=width/2;
  racks.push({g,f});
  const rows=f.department===0?3:5;
  const count=Math.max(2,Math.round(length/1.85));
  const section=length/count;
  const stock=stockBay(f);
  const code='A'+String(i+1).padStart(2,'0');
  const marker=print(768,384,(c,w,h)=>{
    c.fillStyle='#004892';c.fillRect(0,0,w,h);
    text(c,code,384,135,218);
    text(c,f.category,384,302,66);
    c.fillStyle='#ffc328';c.fillRect(0,h-17,w,17);
  },true);
  box(g,dark,0,.11,0,width,.22,length);
  box(g,0x63666a,0,1.11,0,width-.18,1.86,length);
  for(const side of [-1,1]) {
    const face=group(g);
    face.rotation.y=side*Math.PI/2;
    shadow(face,0,half,length*1.23,1.35);
    for(let j=0;j<count;j++) {
      const x=(j+.5)*section-length*.5;
      sign(face,stock,x,1.105,half-.075,section,1.83);
      box(face,steel,x-section/2,1.1,half-.058,.04,1.88,.12);
      for(let k=0;k<rows;k++) {
        const y=.19+k*1.83/rows;
        for(const dir of [-1,1]) sign(face,shelfTicket,x+dir*section*.26,y,half+.018,.149,.055);
        if(f.department!==undefined || rows!==5) continue;
        const variant=(j*7+k*3+i+side+1)%8;
        if(variant<3) continue;
        const count=2+variant%3, offset=((k+j)%3-1)*section*.25;
        for(let n=0;n<count;n++) {
          const px=x+offset+(n-(count-1)/2)*.178;
          const depth=half+.008+.018*Math.sin(13*n+j);
          const h=.295+.014*Math.cos(k+n);
          box(face,0xbaa68b,px,y+.027+h/2,depth-.055,.172,h,.104);
          sign(face,packaging[variant],px,y+.027+h/2,depth,.172,h);
        }
      }
    }
    for(let k=0;k<=rows;k++) {
      const y=.19+k*1.83/rows;
      box(face,0xcaccca,0,y,half-.067,length,.048,.144);
      box(face,dark,0,y,half+.008,length,.037,.009);
    }
    const end=group(g,0,0,side*length/2);
    if(side<0) end.rotation.y=Math.PI;
    box(end,steel,0,1.03,0,width,2.05,.06);
    sign(end,stock,0,1.105,.035,width-.04,1.83);
    for(let j=0;j<=rows;j++) {
      box(end,0xc6c3b9,0,.19+j*1.83/rows,.085,width,.05,.16);
      sign(end,shelfTicket,0,.19+j*1.83/rows,.17,.18,.06);
    }
    if(f.department===undefined) {
      for(let row=0;row<5;row++) {
        const y=.219+row*.366;
        const kind=(row*3+i)%8;
        for(let j=0;j<7;j++) {
          if((j+row*13+i)%19===0) continue;
          const x=(j-3)*.177;
          box(end,0xaf9975,x,y+.15,.093,.17,.299,.11);
          sign(end,packaging[kind],x,y+.15,.149,.17,.299);
        }
      }
    }
    if(f.department===undefined) {
      box(end,blue,0,2.51,0,1.38,.7,.073);
      sign(end,marker,0,2.51,.04,1.37,.685);
      sign(end,marker,0,2.51,-.04,1.37,.685,Math.PI);
      for(const x of [-.48,.48]) cyl(end,steel,x,2.1,0,.018,.31);
    }
  }
  batch(g);
  // Preserve the shelf silhouette and aisle signs at a distance. Individual
  // price strips and boxes are too small to read across the store.
  const far=group(scene,g.position.x,0,g.position.z);
  box(far,0x515a64,0,1,0,width-.02,2,length);
  for(const side of [-1,1]) {
    const face=group(far);
    face.rotation.y=side*Math.PI/2;
    for(let j=0;j<count;j++) sign(face,stock,(j+.5)*section-length/2,1.105,half,section,1.83);
    sign(far,stock,0,1.105,side*(length/2+.02),width,1.83,side<0?Math.PI:0);
    if(f.department===undefined) {
      sign(far,marker,0,2.51,side*length/2,1.37,.685,side<0?Math.PI:0);
      sign(far,marker,0,2.51,side*length/2,1.37,.685,side<0?0:Math.PI);
    }
  }
  batch(far);
  racks.at(-1).far=far;
}
function rack(f,i) {
  const g=group(scene,wx(f.x),0,wz(f.y));
  if(f.h>f.w) {longRack(g,f,i);return}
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
  const far=group(scene,g.position.x,0,g.position.z);
  const stock=stockBay({category:'Alimentation'});
  box(far,0x515a64,0,1,0,f.w*unit,2,1.3);
  for(const side of [-1,1]) {
    for(let n=0;n<4;n++) sign(far,stock,(n-1.5)*f.w*unit/4,1.1,side*.66,f.w*unit/4,1.8,side<0?Math.PI:0);
    sign(far,stock,side*(f.w*unit/2+.01),1.1,0,1.3,1.8,side*Math.PI/2);
    sign(far,marker,x*g.scale.x,2.84,side*.03,1.12*g.scale.x,.84,side<0?Math.PI:0);
  }
  batch(far);
  racks.at(-1).far=far;
}
function display(f) {
  const g=group(scene,wx(f.x),0,wz(f.y)),w=f.w*unit,d=f.h*unit;
  racks.push({g,f});
  shadow(g,0,0,w*1.4,2.2);
  box(g,dark,0,.33,0,w-.1,.66,d-.1);
  box(g,white,0,.747,0,w,.164,d);
  box(g,0x454a4f,0,.421,0,w,.46,d);
  const front=print(1024,256,(c,width,height)=>{
    c.fillStyle='#454a4f';c.fillRect(0,0,width,height);
    const jewelry=f.id===1;
    for(let j=0;j<12;j++) {
      const x=j*85;
      c.fillStyle=jewelry?'#23262a':'#a39780';c.fillRect(x+1,12,82,232);
      c.fillStyle=jewelry?'#1b222a':'#233246';c.fillRect(x+6,76,72,109);
      if(jewelry) {
        c.strokeStyle='#efbd62';c.lineWidth=7;
        c.beginPath();c.ellipse(x+41,125,22,33,0,0,Math.PI*2);c.stroke();
        c.fillStyle='#c7e8fe30';c.fillRect(x+3,12,78,226);
      } else {
        c.fillStyle='#ebddbb';c.fillRect(x+32,13,20,44);
        c.fillStyle='#e4c28d';c.fillRect(x+9,84,66,14);
        text(c,'UHD',x+41,144,26);
      }
    }
  });
  if(f.id<2) for(const s of [-1,1]) for(const x of [-2.19,2.19]) {
    sign(g,front,x,.42,s*(d/2+.01),2.83,.46,s<0?Math.PI:0);
  }
  box(g,f.color,0,.704,0,w+.018,.106,d+.03);
  box(g,steel,0,.795,0,w+.026,.046,d+.03);
  const banner=print(1536,256,(c,width,h)=>{
    c.fillStyle=f.color;c.fillRect(0,0,width,h);
    c.fillStyle='#00000035';c.fillRect(0,0,231,h);
    text(c,'0'+(f.id+1),116,131,125);
    text(c,f.title,876,131,152);
    c.fillStyle='#ffd244';c.fillRect(0,h-9,width,9);
  },true);
  const offset=f.x<256?1.56:-1.56;
  box(g,dark,offset,3.14,0,4.02,.702,.09);
  for(const s of [-1,1]) {
    cyl(g,steel,offset+s*1.75,4.46,0,.012,2.01);
    sign(g,banner,offset,3.14,s*.051,3.98,.663,s<0?Math.PI:0);
    sign(g,banner,0,.42,s*(d/2+.006),2.48,.417,s<0?Math.PI:0);
    f.goods.forEach((name,j)=>{
      const price=print(320,110,(c,w,h)=>{
        c.fillStyle='#ffcd35';c.fillRect(0,0,w,h);
        text(c,STORE.catalog[name].price?STORE.catalog[name].price+' $':'BONUS',160,58,73,'#101721');
      });
      sign(g,price,(j-1)*46*unit,.703,s*(d/2+.019),.31,.105,s<0?Math.PI:0);
    });
    const end=group(g,s*(w/2+.008),0,0);
    end.rotation.y=s*Math.PI/2;
    box(end,f.color,0,.35,0,d,.62,.02);
  }
  for(const x of [-23,23]) box(g,steel,x*unit,.833,0,.008,.005,d);
  batch(g);
}
function produce(f) {
  const g=group(scene,wx(f.x),0,wz(f.y));
  racks.push({g,f});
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
  const g=group(scene,wx(f.x),0,wz(f.y));
  racks.push({g,f});
  shadow(g,0,0,4,2.7);
  cyl(g,steel,.94,1.88,.56,.034,3.76);
  const marker=print(256,320,(c,w,h)=>{
    c.fillStyle='#0053a2';c.fillRect(0,0,w,h);
    text(c,'CAISSE',128,51,43);text(c,String(f.lane),128,182,164);
    c.fillStyle='#80f392';c.fillRect(0,298,256,22);
  },true);
  box(g,blue,.94,3.29,.56,.66,.83,.13);
  for(const side of [-1,1]) sign(g,marker,.94,3.29,.56+side*.07,.65,.82,side<0?Math.PI:0);
  for(let j=0;j<14;j++) box(g,0x45474a,-1.08+j*.067,.999,0,.061,.01,1.42);
  box(g,steel,.53,1.004,0,.59,.013,1.16);
  box(g,0x141c24,.53,1.014,0,.4,.019,.47);
  box(g,glow(0xe43724),.53,1.025,0,.33,.003,.012);
  box(g,blue,0,.46,0,2.4,.92,1.55);box(g,dark,0,.95,0,2.44,.09,1.6);
  for(const s of [-1,1]) box(g,steel,0,1,s*.78,2.45,.065,.06);
  cyl(g,dark,0,1.18,0,.06,.47);box(g,dark,0,1.46,0,.64,.39,.09);
  box(g,blue,0,1.46,-.05,.57,.31,.02);
  box(g,0x484749,.85,1.08,.1,.22,.2,.22);
}
STORE.fixtures.forEach((f,i)=>{
  ({rack,produce,checkout,display}[f.kind])(f,i);
  const entry=racks.at(-1);
  if(f.kind==='produce' || f.kind==='checkout') batch(entry.g);
  entry.originalScale=entry.g.scale.clone();
});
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
// A single panorama keeps the parking lot continuous across the door panes.
const parking=print(4096,256,(c,w,h)=>{
  const sky=c.createLinearGradient(0,0,0,128);
  sky.addColorStop(0,'#8fbde3');sky.addColorStop(1,'#eff8fd');
  c.fillStyle=sky;c.fillRect(0,0,w,h);
  c.fillStyle='#88969e';c.fillRect(0,124,w,h);
  for(let j=0;j<420;j++) {
    c.fillStyle=['#667d60','#64796a','#879568'][j%3];
    c.beginPath();c.arc(j*10,118,9+Math.random()*23,0,7);c.fill();
  }
  for(let j=0;j<17;j++) {
    c.fillStyle='#424e57';c.fillRect(60+j*256,33,3,103);c.fillRect(48+j*256,31,26,4);
  }
  for(let x=24;x<w;x+=90) {
    c.strokeStyle='#f8edbe';c.lineWidth=2;
    c.beginPath();c.moveTo(x-6,143);c.lineTo(x-15,179);c.stroke();
    if(Math.random()<.22) continue;
    const y=111+Math.random()*18;
    c.fillStyle='#30363f';c.fillRect(x+6,y+24,12,12);c.fillRect(x+57,y+24,12,12);
    c.fillStyle=['#414d5d','#bbc4c9','#ededdf','#813737','#344965'][Math.floor(Math.random()*5)];
    c.beginPath();c.roundRect(x,y+11,75,20,5);c.roundRect(x+8,y-6,59,26,10);c.fill();
    c.fillStyle='#445263';c.fillRect(x+14,y-2,47,12);
    c.fillStyle='#bd4741';c.fillRect(x+2,y+15,15,5);c.fillRect(x+58,y+15,15,5);
  }
  c.fillStyle='#ebc737';c.fillRect(0,201,w,5);c.fillStyle='#d6d4ca';c.fillRect(0,206,w,50);
},true);
sign(frontage,parking,0,1.34,.055,73,2.64,Math.PI);
const glass=print(256,512,(c,w,h)=>{
  const g=c.createLinearGradient(0,0,0,h);
  g.addColorStop(0,'#9ac5e8');g.addColorStop(.52,'#f1fafb');g.addColorStop(.54,'#a4b5b1');g.addColorStop(1,'#7b919c');
  c.fillStyle=g;c.fillRect(0,0,w,h);
  c.transform(1,0,-.62,1,0,0);c.fillStyle='#ffffff2b';c.fillRect(290,0,49,h);c.fillRect(351,0,12,h);
},true);
glass.opacity=.32;glass.transparent=true;glass.depthWrite=false;
const thanks=print(1024,192,(c,w,h)=>{
  c.fillStyle='#00549d';c.fillRect(0,0,w,h);text(c,'Merci de votre visite',512,103,56);
},true);
box(frontage,white,0,4.5,0,74,4,.15);
box(frontage,blue,0,3.4,-.1,74,1.45,.15);
sign(frontage,thanks,0,3.4,-.19,6.9,1.294,Math.PI);
for(let j=-27;j<27;j++) {
  const x=(j+.5)*1.35;
  box(frontage,dark,x-.65,1.34,0,.066,2.68,.09);
  box(frontage,dark,x,2.64,0,1.35,.09,.09);
  box(frontage,dark,x,.06,0,1.35,.12,.09);
  sign(frontage,glass,x,1.36,-.05,1.27,2.46,Math.PI).userData.bay='door:'+j;
  box(frontage,steel,x,.83,-.08,1.33,.075,.075).userData.bay='door:'+j;
  if(j>=-2 && j<2) {
    box(frontage,blue,x,1.39,-.07,1.26,.18,.03).userData.bay='door:'+j;
    box(frontage,steel,x,.13,-.08,1.33,.2,.06);
  } else {
    cyl(frontage,0xffbd12,x,.45,-.21,.072,.9);
  }
}
batch(frontage);
const wallGoods=group(scene);
for(const side of [-1,1]) {
  const wall=group(wallGoods,side*36.02,0,-18.55);
  wall.rotation.y=-side*Math.PI/2;
  for(let row=0;row<6;row++) for(let j=0;j<249;j++) {
    const x=-24.9+j*.2;
    sign(wall,packaging[(row*3+Math.floor(j/6))%8],x,.32+row*.35,0,.195,.278).userData.bay='side'+side+':'+Math.floor(x*side+25);
  }
}
batch(wallGoods);
// Soft directional shadows complement the contact shading and polished floor.
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
keyLight.castShadow=true;
keyLight.shadow.mapSize.set(2048,2048);
Object.assign(keyLight.shadow.camera,{left:-24,right:24,bottom:-24,top:24,near:.1,far:94});
keyLight.position.multiplyScalar(3.7);
keyLight.shadow.normalBias=.024;
keyLight.shadow.bias=-.00015;
const receiver=sign(scene,new T.ShadowMaterial({opacity:.18,depthWrite:false}),0,.002,-18,74,52);
receiver.receiveShadow=true;
receiver.rotation.x=-Math.PI/2;
for(const {g} of racks) {
  g.traverse(o=>{if(o.geometry===cube && o.material===mat(dark)) o.castShadow=true});
}
