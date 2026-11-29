startArcade({
  hint:'看軌跡點，準備好就點畫面、按下方按鈕或空白鍵放手。',
  controls:[['release','放手送種子']],
  keys:{ Space:'release',Enter:'release' },
  create({ctx,hud,finish,sky,circle,polygon,line,label}) {
    const pivot={x:222,y:48}, length=198, floor=357, gravity=448;
    const pots=[{x:515,w:92},{x:565,w:84},{x:616,w:72}];
    let time=0, round=0, attempts=0, flight=null, settle=0;
    const bob=()=>{
      const a=Math.sin(time*2.02)*1.06, va=Math.cos(time*2.02)*1.06*2.02;
      return {x:pivot.x+Math.sin(a)*length,y:pivot.y+Math.cos(a)*length,
        vx:Math.cos(a)*length*va,vy:-Math.sin(a)*length*va};
    };
    function release() {
      if (flight||settle||round>=pots.length) return;
      const {x,y,vx,vy}=bob();
      flight={x,y,vx,vy,t:0};
      attempts++;
    }
    function update(dt) {
      time+=dt;
      if (settle) {settle=Math.max(0,settle-dt);return;}
      if (!flight) return;
      flight.t+=dt;
      const x=flight.x+flight.vx*flight.t, y=flight.y+flight.vy*flight.t+.5*gravity*flight.t**2;
      if (y>=floor || x<-32 || x>792) {
        const pot=pots[round];
        if(y>=floor && Math.abs(x-pot.x)<pot.w/2) round++;
        flight=null;settle=.42;
        if(round===pots.length) finish('三顆種子都送進樹冠花盆了！');
        else if(attempts>=8) finish('已送達 '+round+' 顆種子。');
      }
    }
    function draw() {
      sky('#102e29','#67834e');
      for(let i=0;i<9;i++){
        const x=32+i*92, r=120+(i%3)*27;
        circle(x,-48+i%2*24,r,i%2?'#224e3a':'#316548');
        line(x,0,x-38,440,'#203f31a4',19+i%3*10);
      }
      polygon([[0,401],[120,370],[278,396],[432,378],[760,403],[760,440],[0,440]],'#183b27');
      for(let i=0;i<pots.length;i++){
        const {x,w}=pots[i];
        if(i<round){circle(x,324,15,'#bce875');continue;}
        if(i!==round)continue;
        polygon([[x-w/2,floor],[x+w/2,floor],[x+w*.34,400],[x-w*.34,400]],'#d88c56');
        line(x-w/2,floor,x+w/2,floor,'#ffe089',5);
      }
      const seed=bob();
      line(pivot.x,pivot.y,seed.x,seed.y,'#91b86b',7);
      circle(pivot.x,pivot.y,9,'#cdb780');
      if(flight){
        circle(flight.x+flight.vx*flight.t,flight.y+flight.vy*flight.t+.5*gravity*flight.t**2,13,'#f8d56f');
      } else if(!settle&&round<pots.length){
        circle(seed.x,seed.y,13,'#f8d56f');
        for(let j=1;j<=14;j++){
          const t=j*.07,x=seed.x+seed.vx*t,y=seed.y+seed.vy*t+.5*gravity*t*t;
          if(y<floor)circle(x,y,2.5,'#ffe9a5a0');
        }
      }
      label('樹冠花盆',735,36,'#d8f0bc',19,'right');
      hud({'已送達':round+' / 3','投擲':attempts+' / 8'});
    }
    return {update,draw,down:release,point(x,y,type){if(type==='down')release();}};
  }
});
