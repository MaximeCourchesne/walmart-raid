// Each 3 m bay links the tiles underfoot to the roof and any perimeter wall.
// The foundation and low perimeter curb always keep bodies in the play area.
const STRUCTURE={left:-392,top:-633,size:54,cols:24,rows:17};
function bayIndex(x,y) {
  const {left,top,size,cols,rows}=STRUCTURE;
  return clamp(Math.floor((x-left)/size),0,cols-1)+
    cols*clamp(Math.floor((y-top)/size),0,rows-1);
}
function damagedFloor(raid,o) {
  return raid.ruins.has(bayIndex(o.x,o.y));
}
function ruinAt(raid,x,y,radius=0) {
  if(!raid.settings.chaos) return 0;
  const {left,top,size,cols}=STRUCTURE;
  const lo=bayIndex(x-radius,y-radius),hi=bayIndex(x+radius,y+radius);
  let count=0;
  for(let j=Math.floor(lo/cols);j<=Math.floor(hi/cols);j++) {
    for(let i=lo%cols;i<=hi%cols;i++) {
      const id=j*cols+i;
      if(raid.ruins.has(id)) continue;
      const cx=left+(i+.5)*size,cy=top+(j+.5)*size;
      const dx=Math.max(0,Math.abs(cx-x)-size/2),dy=Math.max(0,Math.abs(cy-y)-size/2);
      if(dx*dx+dy*dy>radius*radius) continue;
      raid.ruins.add(id);
      count++;
      // Broken lights and steel plates rain down into the existing debris solver.
      for(let n=0;n<5;n++) {
        const a=n*2.4+id,r=7+n*3;
        raid.debris.push({x:cx+Math.cos(a)*r,y:cy+Math.sin(a)*r,z:90+n*4,
          vx:Math.sin(a)*26,vy:Math.cos(a)*26,vz:-12,spin:n-2.5,pitch:0,yaw:a,
          life:3+n*.43,age:0,kind:'slab',color:[0xa1aaaf,0xf3f5ef,0x596570][n%3],radius:4+n*.4});
      }
    }
  }
  if(count) {
    raid.shake=Math.max(raid.shake,distance(raid.player,{x,y})<130?.14:0);
    if(raid.debris.length>150) raid.debris.splice(0,raid.debris.length-150);
    if(raid.signFall===null && damagedFloor(raid,signZone)) raid.signFall=0;
    if(raid.signFall>=3 && distance(signZone,{x,y})<=radius+36) raid.signShattered=true;
  }
  return count;
}