startArcade({
  hint: '按住方向鍵或下方按鈕，也可以在畫面上拖曳。',
  controls: [['left','← 左滑'],['right','右滑 →']],
  keys: { ArrowLeft:'left', ArrowRight:'right', KeyA:'left', KeyD:'right' },
  create({ctx,clamp,held,hud,finish,sky,circle,polygon,line,label}) {
    const route = [0,-.74,.74,0,.74,-.74,-.74,0,.74,0,-.74,.74];
    let flyer = 0, aim = 0, speed = 0, misses = 0, cleared = 0, elapsed = 0;
    let index = 0, next = 0;
    const gates = Array.from({length:4}, (_,i) => ({x:route[i],z:1.2+i*.57}));
    next = gates.length;
    function update(dt) {
      elapsed += dt;
      const axis = Number(held('right'))-Number(held('left'));
      aim = clamp(aim + axis*dt*2.6,-1.08,1.08);
      flyer += (aim-flyer)*(1-Math.exp(-dt*12));
      speed = axis;
      const pace = .48 + Math.min(cleared,10)*.025;
      for (const gate of gates) gate.z -= dt*pace;
      if (gates[0].z <= .16) {
        const gate = gates.shift();
        if (Math.abs(gate.x-flyer) < .33) cleared++; else misses++;
        gates.push({x:route[next++%route.length],z:gates.at(-1).z+.57});
        index++;
        if (cleared >= 10) finish('順利穿過十道風門！');
        else if (misses === 3) finish('碰到三次岩壁，這趟穿過 '+cleared+' 道風門。');
      }
    }
    function draw() {
      sky('#403e69','#ed936c');
      circle(448,144,46,'#ffcc8e');
      polygon([[0,188],[84,123],[188,158],[281,217],[388,229],[0,318]],'#725066');
      polygon([[760,115],[641,155],[572,152],[497,199],[365,235],[760,320]],'#8f5e6b');
      polygon([[0,440],[0,227],[144,217],[330,235],[172,332],[114,440]],'#925960');
      polygon([[760,440],[760,202],[670,225],[421,235],[592,339],[661,440]],'#9d5e61');
      for (let i=0;i<14;i++) {
        const z=((i/14+elapsed*.57)%1)**2;
        line(380-335*z,235+205*z,380+335*z,235+205*z,'#ffd7a037',1+z*2);
      }
      for (const gate of [...gates].reverse()) {
        const s=1/(1+gate.z*2.3);
        const x=380+gate.x*227*s, y=224+143*s, r=80*s;
        ctx.strokeStyle=gate===gates[0]?'#fce2a2':'#f2b57f';
        ctx.lineWidth=4+s*9;
        ctx.beginPath(); ctx.ellipse(x,y,r,r*.69,0,0,Math.PI*2); ctx.stroke();
        line(x-r,y,x-r,y+92*s,'#5a435d',5+s*5);
        line(x+r,y,x+r,y+92*s,'#5a435d',5+s*5);
      }
      ctx.save();
      ctx.translate(380+flyer*220,367);
      ctx.rotate(speed*.18);
      polygon([[-51,12],[0,-28],[52,12],[0,3]],'#fff1d4');
      polygon([[0,-28],[0,4],[52,12],[11,17]],'#e7ad72');
      ctx.restore();
      label('風門 '+(index+1),26,38,'#ffe6b7');
      hud({'風門':cleared+' / 10','碰撞':misses+' / 3'});
    }
    return {update,draw,down(action){aim=clamp(aim+(action==='left'?-.14:.14),-1.08,1.08);},point(x,y,type){
      if (type!=='up') aim=clamp((x-380)/220,-1.08,1.08);
    }};
  }
});
