startArcade({
  hint:'按住推進並調整船頭，接近停泊區時煞船。',
  controls:[['left','左舵'],['thrust','推進'],['right','右舵'],['brake','煞船']],
  keys:{ ArrowLeft:'left',ArrowRight:'right',ArrowUp:'thrust',ArrowDown:'brake',KeyA:'left',KeyD:'right',KeyW:'thrust',KeyS:'brake' },
  create({ctx,clamp,held,hud,finish,sky,circle,polygon,line,label}) {
    let x=118,y=326,angle=-.55,vx=0,vy=0,time=0,docked=0,bumps=0,cooldown=0;
    const harbor={x:623,y:110,r:37};
    const buoys=[[277,189,23],[431,281,24],[515,135,21]];
    function update(dt) {
      time+=dt;
      cooldown=Math.max(0,cooldown-dt);
      angle+=(Number(held('right'))-Number(held('left')))*2.25*dt;
      const thrust=held('thrust')?119:0;
      const drag=Math.exp(-dt*(held('brake')?4.9:.65));
      vx=(vx+(Math.cos(angle)*thrust+7*Math.sin(time*.7))*dt)*drag;
      vy=(vy+(Math.sin(angle)*thrust+5)*dt)*drag;
      const oldX=x,oldY=y;
      x=clamp(x+vx*dt,30,730); y=clamp(y+vy*dt,45,405);
      if (buoys.some(([bx,by,r])=>Math.hypot(x-bx,y-by)<r+13)) {
        x=oldX; y=oldY; vx*=-.45; vy*=-.45;
        if (!cooldown) { bumps++; cooldown=.5; }
      }
      const speed=Math.hypot(vx,vy);
      docked=Math.hypot(x-harbor.x,y-harbor.y)<harbor.r-12&&speed<25?docked+dt:0;
      if (docked>.75) finish('安全靠岸，港口燈亮了。');
      else if (bumps>=4||time>=65) finish('本次靠岸未完成，再試一次。');
    }
    function draw() {
      sky('#101b2d','#245368');
      for (let i=0;i<64;i++) {
        const rx=(i*67+Math.sin(time*1.3+i)*20+760)%760, ry=(i*53)%440;
        line(rx,ry,rx+12+i%16,ry,'#8edcd33c',1);
      }
      ctx.fillStyle='#3e343d'; ctx.fillRect(520,0,240,58);
      for (let i=0;i<13;i++) line(520+i*18,0,520+i*18,58,'#f2c69436',2);
      line(580,62,580,155,'#f3b879',5); line(668,62,668,155,'#f3b879',5);
      circle(harbor.x,harbor.y,harbor.r,'#7ee0c64a');
      label('泊位',harbor.x,harbor.y+8,'#b8ffe6',22,'center');
      for (const [bx,by,r] of buoys) {
        circle(bx,by,r+5,'#fb8d7845'); circle(bx,by,r*.65,'#fa806b');
        line(bx-9,by,bx+9,by,'#ffe3b6',4);
      }
      ctx.save(); ctx.translate(x,y); ctx.rotate(angle);
      polygon([[-21,-13],[8,-13],[25,0],[8,13],[-21,13]],cooldown?'#ff8e7b':'#f7e3b4');
      polygon([[-8,-7],[7,-7],[13,0],[7,7],[-8,7]],'#2c6170');
      ctx.restore();
      if (docked) line(583,169,583+83*clamp(docked/.75,0,1),169,'#b8ffe6',4);
      hud({'速度':Math.round(Math.hypot(vx,vy)),'擦撞':bumps+' / 4','時間':Math.max(0,Math.ceil(65-time))});
    }
    return {update,draw,down(action){
      if(action==='left'||action==='right') angle+=(action==='left'?-1:1)*.16;
      if(action==='brake') { vx*=.7; vy*=.7; }
    }};
  }
});
