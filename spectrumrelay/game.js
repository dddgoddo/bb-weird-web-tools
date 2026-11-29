startArcade({
  hint:'先觀察燈站亮起的順序，再按燈站或鍵盤 1–6 複誦。',
  controls:[['1','燈站 1'],['2','燈站 2'],['3','燈站 3'],['4','燈站 4'],['5','燈站 5'],['6','燈站 6']],
  keys:{Digit1:'1',Digit2:'2',Digit3:'3',Digit4:'4',Digit5:'5',Digit6:'6'},
  create({ctx,hud,finish,sky,circle,line,label}) {
    const palette=['#ffc183','#ed8890','#a292ff','#70d5f0','#a5ed91','#f3dd6f'];
    const sequence=[1,5,3,6,2,4,1];
    const pads=palette.map((_,i)=>[180+i%3*200,155+Math.floor(i/3)*148]);
    let round=3, phase='show', time=0, step=0, activated=0, pulse=0, lives=2, result='';
    function update(dt) {
      time+=dt;pulse=Math.max(0,pulse-dt);
      if(phase==='show' && time>round*.73+.3) {phase='input';time=0;}
      if(phase==='input'&&time>9){
        lives--;result='時間到，注意下一次亮燈';phase='again';time=0;step=0;
        if(!lives)finish('接力結束，最長記住 '+(round-1)+' 站。');
      }
      if(phase==='again'&&time>1.08){phase='show';time=0;}
    }
    function press(value) {
      if(phase!=='input')return;
      activated=value;pulse=.23;
      if(value!==sequence[step]){
        lives--;step=0;phase='again';time=0;result='順序錯了，重新看一輪';
        if(!lives)finish('接力結束，最長記住 '+(round-1)+' 站。');
        return;
      }
      step++;
      if(step!==round)return;
      if(round===sequence.length){finish('記住七步亮燈順序，接力成功！');return;}
      round++;step=0;phase='again';time=0;result='接力成功，下一輪多一站';
    }
    function draw() {
      sky('#1a1833','#43365d');
      for(let i=0;i<pads.length;i++) {
        const [x,y]=pads[i];
        const next=pads[i+1];
        if(next)line(x,y,next[0],next[1],'#ffffff2d',3);
        const shown=Math.floor(time/.73);
        const lit=phase==='show'&&shown<round&&(time%.73)<.41?sequence[shown]:pulse?activated:0;
        circle(x,y,58,lit===i+1?palette[i]:'#2b2647');
        ctx.strokeStyle=palette[i];ctx.lineWidth=3;
        ctx.beginPath();ctx.arc(x,y,58,0,Math.PI*2);ctx.stroke();
        label(String(i+1),x,y+10,lit===i+1?'#211b35':palette[i],30,'center');
      }
      const prompt=phase==='show'?'觀察亮燈':phase==='input'?'換你接力':result;
      label(prompt,380,54,'#ffe7f5',25,'center');
      if(phase==='input') line(124,401,124+512*Math.max(0,1-time/9),401,'#d2b6f1',5);
      hud({'順序長度':round,'進度':step+' / '+round,'剩餘機會':lives});
    }
    return {update,draw,down(value){press(Number(value));},point(x,y,type){
      if(type!=='down')return;
      const index=pads.findIndex(([px,py])=>Math.hypot(x-px,y-py)<58);
      if(index>=0)press(index+1);
    }};
  }
});
