const $=id=>document.getElementById(id);
const raid=new Raid(), canvas=$('game'), menu=$('menu'), lab=$('settings');
const keys=new Set(), particles=[];
const touch=matchMedia('(pointer:coarse)').matches;
let muted=false, audio, target, elapsed=0, axis={x:0,y:0,run:false};
function resize() {
  camera.aspect=innerWidth/innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth,innerHeight,false);
  draw();
}
addEventListener('resize',resize);
function sound(type) {
  if(muted || !audio) return;
  const notes={jump:[280,590],grab:[440,680],drop:[230,130],throw:[370,125],hit:[105,35],sale:[660,880,1320]};
  const fx={warning:[240,460,240],alarm:[420,670,420,920],spring:[170,370,700],slide:[900,550,280],crash:[107,55,39]};
  if(type==='crash') {
    const data=audio.createBuffer(1,Math.floor(audio.sampleRate*.29),audio.sampleRate);
    const channel=data.getChannelData(0);
    for(let i=0;i<channel.length;i++) channel[i]=(Math.random()-.5)*.26*(1-i/channel.length)**3;
    const src=audio.createBufferSource();src.buffer=data;src.connect(audio.destination);src.start();
  }
  (notes[type]||fx[type]||[]).forEach((freq,i)=>{
    const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+i*.065;
    o.type='square';o.frequency.value=freq;
    g.gain.setValueAtTime(.035,t);g.gain.exponentialRampToValueAtTime(.0001,t+.14);
    o.connect(g).connect(audio.destination);o.start(t);o.stop(t+.15);
  });
}
function enableAudio() {
  if(!muted && window.AudioContext) {
    audio??=new AudioContext();
    if(audio.state==='suspended') audio.resume();
  }
}
function draw(delta=0) {
  drawWorld(raid,elapsed,delta);
  const {duel,settings}=raid;
  $('chaosHud').hidden=!settings.chaos || !!duel;
  $('duel').hidden=!duel;
  $('abilities').hidden=!settings.security && !settings.chaos;
  for(const button of $('abilities').children) {
    const action=button.dataset.do;
    button.hidden=action==='duel'?!settings.security:action==='block'?!duel:
      !!duel || !settings.chaos || (action==='foam' && !settings.fire);
  }
  $('challenge').textContent=duel?'Abandonner':raid.duelCooldown?'Duel · '+Math.ceil(raid.duelCooldown)+' s':'Duel 1v1';
  $('ammo').textContent=raid.player.ammo;
  $('grenades').textContent=raid.player.grenades;
  $('foam').textContent=raid.foamCool?Math.ceil(raid.foamCool)+' s':'✓';
  if(duel) {
    $('hp').value=duel.playerHP;$('opponentHp').value=duel.guardHP;
    $('roundTime').textContent='1V1  ·  '+Math.ceil(duel.time)+' s';
    $('fightHint').textContent=raid.player.counter?'R · Riposte ×2':raid.player.block?'Parade !':
      duel.guard.wind>.26?'V · Pare maintenant !':duel.guard.block?'Garde en défense':'R · Frapper    V · Parer';
  }
  const storm=raid.storm>0;
  $('chaosHud').classList.toggle('storm',storm);
  $('chaosTitle').textContent=storm?'CAISSE ×2 · '+Math.ceil(raid.storm)+' s':'CHAOS';
  $('wrecks').textContent=raid.stats.wrecked+' bris';
  for(const [i,bar] of [...$('charge').children].entries()) bar.classList.toggle('lit',storm||i<raid.chaosHits);
  $('lureLabel').textContent=raid.lure?'Leurre actif · '+Math.ceil(raid.lure.time)+' s':
    raid.lureCooldown?'Recharge · '+Math.ceil(raid.lureCooldown)+' s':'Leurre sonore';
  $('lure').disabled=raid.lureCooldown>0;
  const threat=raid.settings.chaos && raid.bots.some(b=>b.mode==='windup' && distance(b,raid.player)<117);
  const falling=raid.signFall!==null && raid.signFall<3 && distance(raid.player,signZone)<125;
  const fire=[...raid.fires.values()].some(f=>distance(f,raid.player)<61);
  $('danger').hidden=!!duel || !threat && !falling && !fire;
  if(falling) $('danger').textContent='Chute du panneau · Sors du rouge !';
  else if(threat) $('danger').textContent=touch?'Robot · Saute !':'Robot · Espace pour sauter !';
  else if(fire) $('danger').textContent=raid.foamCool?'Éloigne-toi du feu !':'Incendie · X pour éteindre';
  const time=Math.ceil(raid.time);
  $('clock').textContent=Math.floor(time/60)+':'+String(time%60).padStart(2,'0');
  $('cash').textContent='$'+raid.cash;
  const p=raid.player,tug=raid.tug;
  $('verb').textContent=tug?'Tirer':raid.held?'Lâcher':'Prendre';
  $('tug').hidden=!tug;
  if(tug) $('tug').querySelector('progress').value=tug.meter;
  const gear=[];
  for(const [key,type] of Object.entries(POWER_TYPES)) {
    if(p[key]) gear.push(type.label+' '+Math.ceil(p[key])+' s');
  }
  if(p.bat) gear.push('Batte × '+p.bat);
  if(p.boost) gear.push('Énergie '+Math.ceil(p.boost)+' s');
  if(p.fall) gear.push('Étourdi');
  if(raid.held?.cargo) gear.push('B · Charger');
  $('gear').textContent=duel?'':gear.join('   |   ');
  if(touch) $('grab').textContent=$('verb').textContent;
  const e=particles.at(-1);
  $('event').textContent=e?.text||'';
  if(e) {
    $('event').style.color=e.sound==='sale'?'#83ffbb':'#ffa97b';
    $('event').style.opacity=1-e.age**3;
  }
}
function stop() {
  keys.clear();axis={x:0,y:0,run:false};
  $('stick').firstElementChild.style.transform='';
}
function pause() {
  stop();
  menu.querySelector('h1').textContent=raid.time?'Pause':raid.items.some(o=>merchandise(o)||o.cargo?.length)?'Temps écoulé !':'Magasin vidé !';
  $('result').textContent=raid.cash+' $ · '+raid.stats.sales+' objets encaissés · '+raid.stats.wrecked+' bris · '+raid.stats.lost+' articles perdus';
  $('result').textContent+=' · Duels gagnés '+raid.stats.wins+'/'+(raid.stats.wins+raid.stats.losses);
  $('resume').hidden=!raid.time;
  menu.showModal();
  if(raid.time) $('resume').focus();
}
function restart() {
  resetCamera();raid.reset();particles.length=0;stop();lab.close();menu.close();draw();
}
$('restart').onclick=$('reset').onclick=restart;
$('pause').onclick=pause;
$('resume').onclick=()=>menu.close();
$('sound').onclick=()=>{
  muted=!muted;
  $('waves').style.display=muted?'none':'';
  $('sound').setAttribute('aria-pressed',String(muted));
  enableAudio();sound('grab');$('sound').blur();
};
for(const name in STORE.catalog) $('catalog').add(new Option(STORE.names[name],name));
function edit(o) {
  target=o;
  $('target').textContent=(o===raid.held?'En main':o.spawned?'Ajout':'Sélection')+' · '+STORE.names[o.name];
  $('mass').value=o.baseMass??o.mass;
  $('price').value=o.price;
  $('price').disabled=!merchandise(o);
}
for(const key of ['mass','price']) $(key).onchange=()=>{
  target[key]=clamp(Math.round(+$(key).value),1,+$(key).max);
  if(key==='mass' && target.cargo) {
    target.baseMass=target[key];target.mass+=target.cargo.reduce((n,i)=>n+i.mass,0);
  }
  $(key).value=target[key];draw();
};
$('spawn').onclick=()=>{
  const o=raid.spawn($('catalog').value);
  if(o) {o.spawned=true;edit(o);draw()}
  else $('target').textContent='Store full';
};
for(const [key,title,min,max,step] of [
  ['wobble','Instabilité',0,2,.1],
  ['gravity','Gravité',160,920,10],['friction','Friction',.2,2,.1],
  ['speed','Vitesse',40,160,1],['push','Poussée',.25,2,.05]
]) {
  const row=document.createElement('label');
  row.innerHTML=title+'<input type="range" min="'+min+'" max="'+max+'" step="'+step+'"><output></output>';
  const slider=row.querySelector('input');
  slider.value=raid.settings[key];
  slider.oninput=()=>row.lastChild.value=raid.settings[key]=+slider.value;
  slider.oninput();
  $('sliders').append(row);
}
for(const key of ['collisions','slow','security']) {
  $(key).checked=raid.settings[key];
  $(key).onchange=()=>raid.settings[key]=$(key).checked;
}
$('debug').onchange=()=>draw();
$('fire').checked=raid.settings.fire;
$('fire').onchange=()=>{
  raid.settings.fire=$('fire').checked;
  resetFire(raid);draw();
};
$('chaos').checked=raid.settings.chaos;
$('chaos').onchange=()=>{
  raid.settings.chaos=$('chaos').checked;
  if(raid.signFall<3) raid.signFall=null;
  raid.resetChaos();
  raid.debris.length=raid.impacts.length=0;
  for(const [f] of raid.broken) raid.broken.set(f,{time:-1});
  draw();
};
$('radar').onclick=()=>$('radar').classList.toggle('big');
$('done').onclick=()=>lab.close();
function openLab() {
  stop();
  const s=raid.stats;
  $('stats').textContent=s.falls+' chutes · '+s.hits+' chocs · '+s.grabs+' prises · '+s.sales+' ventes · '+(s.transit/(s.sales||1)).toFixed(1)+' s par trajet';
  if(raid.items.length) edit(raid.held||raid.items.reduce((a,b)=>distance(a,raid.player)<distance(b,raid.player)?a:b));
  lab.showModal();
}
$('lab').onclick=openLab;
for(const dialog of [lab,menu]) {
  dialog.oncancel=e=>{if(!raid.time)e.preventDefault()};
  dialog.onclose=()=>document.activeElement.blur();
}
addEventListener('keydown',e=>{
  if(menu.open || lab.open || e.ctrlKey || e.metaKey || e.altKey) return;
  const k=e.code;
  if(e.repeat) return;
  if(k==='Escape' || k==='KeyP') {e.preventDefault();pause();return}
  if(k==='Tab') {e.preventDefault();$('radar').click();return}
  if(k==='KeyC') return resetCamera();if(k==='KeyL') return openLab();
  if(k==='KeyM') return $('sound').click();
  if(k==='Space' && document.activeElement.tagName==='BUTTON') return;
  enableAudio();
  keys.add(k);
  const action={KeyE:'grab',KeyF:'throw',KeyB:'basket',KeyR:'hit',KeyQ:'lure',Space:'jump',
    KeyT:'duel',KeyV:'block',KeyG:'shoot',KeyH:'grenade',KeyX:'foam'}[k];
  if(action) {e.preventDefault();raid.action(action)}
});
addEventListener('keyup',e=>keys.delete(e.code));
addEventListener('blur',()=>{stop();if(raid.running && !menu.open && !lab.open) pause()});
for(const b of document.querySelectorAll('[data-do]')) b.onpointerdown=()=>{
  enableAudio();raid.action(b.dataset.do);
};
const stick=$('stick');
stick.onpointerdown=e=>{enableAudio();stick.setPointerCapture(e.pointerId);stick.onpointermove(e)};
stick.onpointermove=e=>{
  if(!stick.hasPointerCapture(e.pointerId)) return;
  const r=stick.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
  const len=Math.hypot(x,y),scale=Math.max(1,len/32);
  stick.firstElementChild.style.transform='translate('+x/scale+'px,'+y/scale+'px)';
  axis={x:len>6?x:0,y:len>6?y:0,run:len>38};
};
stick.onlostpointercapture=stop;
const pressed=(...codes)=>codes.some(k=>keys.has(k));
let last=performance.now(),acc=0;
function frame(now) {
  const dt=clamp((now-last)/1000,0,.1);
  last=now;
  if(!menu.open && !lab.open) {
    const input=rotateInput({
      x:axis.x||pressed('KeyD','ArrowRight')-pressed('KeyA','ArrowLeft'),
      y:axis.y||pressed('KeyS','ArrowDown')-pressed('KeyW','ArrowUp'),
      run:axis.run||pressed('ShiftLeft','ShiftRight')
    });
    const delta=dt*(raid.settings.slow?.35:1);
    elapsed+=delta;acc+=delta;
    while(acc>=1/120) {raid.tick(1/120,input);acc-=1/120}
    for(const e of raid.events) {
      sound(e.sound);
      if(e.text) particles.push({...e,age:0});
    }
    raid.events.length=0;
    for(let i=particles.length-1;i>=0;i--) if((particles[i].age+=delta)>1) particles.splice(i,1);
    draw(delta);
    if(!raid.time) pause();
  }
  requestAnimationFrame(frame);
}
resize();
requestAnimationFrame(frame);
