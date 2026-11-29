startArcade({
  hint:'旋轉鏡面，讓光線照進光窗。按 Q 切換鏡面，也能點鏡面後拖曳。',
  controls:[['ccw','← 逆轉'],['next','切換鏡面'],['cw','順轉 →']],
  keys:{ArrowLeft:'ccw',ArrowRight:'cw',KeyQ:'next',KeyA:'ccw',KeyD:'cw'},
  create({ctx,held,hud,finish,sky,circle,line,label}) {
    const stages=[
      {mirrors:[[253,235]],target:[622,111]},
      {mirrors:[[222,271],[456,144]],target:[636,321]},
      {mirrors:[[227,167],[435,305]],target:[642,96]}
    ];
    let level=0,selected=0,angles=[.22,-.35],lightTime=0,result=null;
    function hitFrom(x,y,angle,point,r){
      const dx=point[0]-x,dy=point[1]-y,c=Math.cos(angle),s=Math.sin(angle);
      return dx*c+dy*s>0&&Math.abs(dx*s-dy*c)<=r;
    }
    function trace(){
      const levelData=stages[level];
      const [first,second]=levelData.mirrors,target=levelData.target;
      const segments=[[0,first[1],...first]];
      let from=first,a=angles[0]*2;
      if(second&&hitFrom(...first,a,second,25)){
        segments.push([...first,...second]);from=second;a=angles[1]*2-a;
      }
      const hit=(!second||from===second)&&hitFrom(...from,a,target,28);
      segments.push(hit?[...from,...target]:[...from,from[0]+Math.cos(a)*1200,from[1]+Math.sin(a)*1200]);
      return {segments,hit};
    }
    function update(dt){
      angles[selected]+=(Number(held('cw'))-Number(held('ccw')))*dt*.7;
      result=trace();
      lightTime=result.hit?lightTime+dt:0;
      if(lightTime<.72)return;
      if(level===stages.length-1){finish('三扇光窗都點亮了。');return;}
      level++;selected=0;angles=[.22,-.35];lightTime=0;result=trace();
    }
    function draw(){
      const {mirrors,target}=stages[level];
      const beams=result||trace();
      sky('#432e4a','#94716c');
      for(let i=20;i<760;i+=28)line(i,0,i,440,'#ffd9a522',1);
      for(let j=20;j<440;j+=28)line(0,j,760,j,'#ffd9a522',1);
      for(const segment of beams.segments) {
        line(...segment,'#ffc07243',20);
        line(...segment,'#fff4a4',4);
      }
      circle(target[0],target[1],34,beams.hit?'#f7cc7b':'#7a555d');
      circle(target[0],target[1],24,beams.hit?'#fff2b0':'#c49a71');
      for(let i=0;i<mirrors.length;i++){
        const [x,y]=mirrors[i],a=angles[i],vx=Math.cos(a)*38,vy=Math.sin(a)*38;
        circle(x,y,30,i===selected?'#413443':'#674d57');
        line(x-vx,y-vy,x+vx,y+vy,i===selected?'#b9ffdd':'#e1d0d7',8);
        label(String(i+1),x,y+53,'#fff0ce',18,'center');
      }
      hud({'光窗':level+1+' / 3','目前鏡面':selected+1,'照亮':Math.min(100,Math.floor(lightTime/.72*100))+'%'});
    }
    return {update,draw,down(action){
      if(action==='next')selected=(selected+1)%stages[level].mirrors.length;
      else angles[selected]+=(action==='cw'?1:-1)*.05;
      result=trace();
    },point(x,y,type){
      if(type==='up')return;
      const mirrors=stages[level].mirrors;
      const near=mirrors.findIndex(([mx,my])=>Math.hypot(x-mx,y-my)<31);
      if(type==='down'&&near>=0){selected=near;return;}
      const [mx,my]=mirrors[selected];
      if(Math.hypot(x-mx,y-my)>9){angles[selected]=Math.atan2(y-my,x-mx);result=trace();}
    }};
  }
});
