startArcade({
  hint:'拖動提燈或按方向鍵。靠近水母就能引牠們前進，最後游進亮藍潮池。',
  controls:[['left','← 左'],['up','↑ 上'],['down','↓ 下'],['right','右 →']],
  keys:{ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',KeyA:'left',KeyD:'right',KeyW:'up',KeyS:'down'},
  create({ctx,clamp,held,hud,finish,sky,circle,polygon,line,label}) {
    let x=132,y=218,aimX=x,aimY=y,time=0,saved=0;
    const pool={x:637,y:234,r:56};
    const reefs=[[387,142,44],[440,340,46],[549,94,35]];
    const fish=Array.from({length:5},(_,i)=>({x:207+(i%3)*56,y:123+i*47,vx:0,vy:0,saved:false}));
    function update(dt) {
      time+=dt;
      aimX=clamp(aimX+(Number(held('right'))-Number(held('left')))*dt*205,22,738);
      aimY=clamp(aimY+(Number(held('down'))-Number(held('up')))*dt*205,22,418);
      const blend=1-Math.exp(-dt*5);
      x+=(aimX-x)*blend;y+=(aimY-y)*blend;
      for(let i=0;i<fish.length;i++){
        const f=fish[i];
        if(f.saved)continue;
        const dx=x-f.x,dy=y-f.y,d=Math.hypot(dx,dy);
        let ax=d<153?clamp(dx*.82,-98,98):9*Math.sin(time*.8+i),ay=d<153?clamp(dy*.82,-98,98):9*Math.cos(time*.55+i);
        for(const [rx,ry,r] of reefs){
          const cx=f.x-rx,cy=f.y-ry,dist=Math.max(1,Math.hypot(cx,cy));
          if(dist<r+26){const force=(r+26-dist)*6;ax+=cx/dist*force;ay+=cy/dist*force;}
        }
        f.vx+=(ax-f.vx)*Math.min(1,dt*2);f.vy+=(ay-f.vy)*Math.min(1,dt*2);
        f.x=clamp(f.x+f.vx*dt,18,742);f.y=clamp(f.y+f.vy*dt,18,422);
        if(Math.hypot(f.x-pool.x,f.y-pool.y)<pool.r-9){f.saved=true;saved++;}
      }
      if(saved===fish.length)finish('五隻月潮水母都安全抵達。');
      else if(time>=55)finish('潮水退了，帶進潮池 '+saved+' 隻水母。');
    }
    function draw(){
      sky('#111f38','#20526a');
      for(let i=0;i<71;i++){
        const xx=(i*133)%760,yy=(i*83+time*(2+i%8))%440;
        circle(xx,yy,1+i%3*.5,'#a6f3f249');
      }
      for(const [rx,ry,r] of reefs){
        circle(rx,ry,r+7,'#101b3180');circle(rx,ry,r,'#141b35');
        for(let i=0;i<5;i++)line(rx-17+i*9,ry+15,rx-22+i*11,ry-12-i%2*6,'#554c70',3);
      }
      circle(pool.x,pool.y,pool.r+13,'#83eff540');
      circle(pool.x,pool.y,pool.r,'#499dbb');
      label('潮池',pool.x,pool.y+8,'#e3fff6',20,'center');
      circle(x,y,153,'#e4e39c13');circle(x,y,23,'#e7e6a137');circle(x,y,9,'#ffee9e');
      polygon([[x-13,y+4],[x+13,y+4],[x+9,y+15],[x-9,y+15]],'#d58862');
      for(let i=0;i<fish.length;i++){
        const f=fish[i];
        const fx=f.saved?pool.x-23+i*11:f.x,fy=f.saved?pool.y-24:f.y;
        const colors=['#efb8e6','#a8f5e9','#ffe5a9','#c4c0ff','#aef4ff'];
        const wave=Math.sin(time*4+i)*2;
        circle(fx,fy,13+wave,colors[i]);
        for(let j=0;j<3;j++)line(fx-7+j*7,fy+9,fx-5+j*6+wave,fy+19,colors[i],2);
      }
      hud({'已引導':saved+' / 5','退潮倒數':Math.max(0,Math.ceil(55-time))});
    }
    return {update,draw,down(action){
      if(action==='left'||action==='right')aimX=clamp(aimX+(action==='left'?-18:18),22,738);
      else aimY=clamp(aimY+(action==='up'?-18:18),22,418);
    },point(px,py,type){
      if(type!=='up'){aimX=px;aimY=py;}
    }};
  }
});
