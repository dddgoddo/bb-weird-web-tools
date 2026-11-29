startArcade({
  hint:'左右選落點，再按空白鍵或放石。也可以點平台上的刻線放石。',
  controls:[['left','← 左移'],['drop','放石'],['right','右移 →']],
  keys:{ArrowLeft:'left',ArrowRight:'right',Space:'drop',KeyA:'left',KeyD:'right'},
  create({ctx,clamp,hud,finish,sky,circle,polygon,line,label}) {
    const supplies=[[2,2,2],[-3,3,3],[1,4,2],[3,1,1],[-2,3,2],[2,3,3],[-1,4,4],[3,2,3]];
    let round=0,aim=0,placed=[],torque=0,hits=0,spills=0,tilt=0,settle=0,show='';
    function stock(){return supplies[round];}
    function load(){
      const [side,weight]=stock();
      placed.push({x:side,weight,color:'#d99a73'});torque+=side*weight;
    }
    load();
    function drop() {
      if(settle||round>=supplies.length)return;
      const weight=stock()[2];
      placed.push({x:aim,weight,color:'#b3de85'});
      torque+=aim*weight;
      const balanced=Math.abs(torque)<=2;
      hits+=Number(balanced);spills+=Number(!balanced);
      show=balanced?'穩住了':'石頭滑落';
      settle=.8;
    }
    function update(dt) {
      const target=clamp(torque*.035,-.38,.38);
      tilt+=(target-tilt)*(1-Math.exp(-dt*7));
      if(!settle)return;
      settle=Math.max(0,settle-dt);
      if(settle)return;
      if(spills===3){finish('小島已失衡三次，這輪穩住 '+hits+' 批。');return;}
      round++;
      if(round===supplies.length){finish('搬運完成，穩住 '+hits+' 批配重。');return;}
      if(show==='石頭滑落'){torque=0;placed=[];}
      aim=0;show='';load();
    }
    function draw(){
      sky('#23384c','#8ea88b');
      for(let i=0;i<8;i++)circle((i*153)%760,120+i%2*37,59+(i%3)*18,'#d1d7a936');
      polygon([[335,389],[371,297],[388,297],[433,389]],'#605b56');
      ctx.save();ctx.translate(380,273);ctx.rotate(tilt);
      polygon([[-287,0],[287,0],[245,63],[77,94],[-114,77],[-248,66]],'#524c4c');
      polygon([[-292,0],[292,0],[268,18],[-273,18]],'#84a66a');
      for(let i=-3;i<=3;i++)line(i*77,2,i*77,17,'#d2e5a9',2);
      const stack={};
      for(const stone of placed){
        const x=stone.x*77, height=stack[stone.x]||0, r=8+stone.weight*3;
        polygon([[x-r,-height],[x-r*.75,-height-r],[x+r*.22,-height-r*1.3],[x+r,-height-r*.4],[x+r*.73,-height]],stone.color);
        stack[stone.x]=height+r*1.1;
      }
      ctx.restore();
      if(!settle&&stock()){
        const x=380+aim*77,r=8+stock()[2]*3;
        circle(x,97,r+7,'#f5e4a44a');circle(x,97,r,'#b3de85');
        line(x,120,x,219,'#f6f1b266',2);
      }
      label(show||'配重石 '+(stock()?.[2]??'—'),380,48,'#f9f1c6',22,'center');
      hud({'穩住':hits+' / 8','失衡':spills+' / 3','目前力矩':torque});
    }
    return {update,draw,down(action){
      if(action==='drop')drop();else if(!settle)aim=clamp(aim+(action==='left'?-1:1),-3,3);
    },point(x,y,type){
      if(type==='down'&&y>166){aim=clamp(Math.round((x-380)/77),-3,3);drop();}
    }};
  }
});
