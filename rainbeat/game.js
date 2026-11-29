startArcade({
  hint:'雨滴落到白線時，敲對應雨棚。用 A、S、D、下方按鈕，或直接點雨道。',
  controls:[['0','左棚 A'],['1','中棚 S'],['2','右棚 D']],
  keys:{KeyA:'0',KeyS:'1',KeyD:'2',ArrowLeft:'0',ArrowDown:'1',ArrowRight:'2'},
  create({ctx,hud,finish,sky,circle,line,label}) {
    const lanes=[164,380,596], colors=['#96e4fc','#c8f6b5','#eeb3ee'];
    const order=[0,2,1,0,1,2,2,0,1,2,0,2,1,1,0,2];
    const drops=Array.from({length:32},(_,i)=>({lane:order[i%order.length],time:1.5+i*.55,state:'waiting'}));
    let time=0,hits=0,streak=0,best=0,pop='',popAge=0;
    function update(dt){
      time+=dt;popAge=Math.max(0,popAge-dt);
      for(const d of drops)if(d.state==='waiting'&&time>d.time+.22){d.state='miss';streak=0;}
      if(time>drops.at(-1).time+.7)finish(hits>=23?'雨棚完成合奏，接住 '+hits+' 滴。':'接住 '+hits+' 滴，再試一次湊齊合奏。');
    }
    function hit(lane) {
      const d=drops.find(d=>d.state==='waiting'&&d.lane===lane&&Math.abs(d.time-time)<=.22);
      if(!d){
        if(time>1){streak=0;pop='還沒到落點';popAge=.45;}
        return;
      }
      d.state='hit';hits++;streak++;best=Math.max(best,streak);
      pop=Math.abs(d.time-time)<.09?'正中節拍':'接住了';popAge=.43;
    }
    function draw() {
      sky('#182340','#394d74');
      for(let i=0;i<52;i++){
        const x=(i*113)%760,y=(i*41+time*81)%440;
        line(x,y,x-8,y+28,'#9ad8fb2a',1);
      }
      for(let l=0;l<lanes.length;l++){
        const x=lanes[l];
        ctx.fillStyle='#151e35a0';ctx.fillRect(x-80,36,160,332);
        line(x-76,345,x+76,345,'#ffffff',4);
        line(x-67,363,x+67,363,colors[l],9);
        label('ASD'[l],x,410,colors[l],23,'center');
      }
      for(const d of drops){
        const y=345+(time-d.time)*251;
        if(y<15||y>389||d.state!=='waiting')continue;
        const x=lanes[d.lane];
        line(x,y-29,x,y,colors[d.lane],7);circle(x,y,10,colors[d.lane]);
      }
      if(popAge)label(pop,380,29,'#fffff2',21,'center');
      hud({'接住':hits+' / 32','連擊':streak,'最高連擊':best});
    }
    return {update,draw,down(action){hit(Number(action));},point(x,y,type){
      if(type==='down')hit(x<272?0:x<488?1:2);
    }};
  }
});
