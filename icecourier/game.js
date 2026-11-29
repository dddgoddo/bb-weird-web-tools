startArcade({
  hint:'滑行後要碰到雪堆才會停。沿途收信，最後停進綠色郵局。',
  controls:[['left','← 左'],['up','↑ 上'],['down','↓ 下'],['right','右 →'],['undo','上一步']],
  keys:{ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',KeyA:'left',KeyD:'right',KeyW:'up',KeyS:'down',KeyZ:'undo'},
  create({ctx,hud,finish,sky,circle,polygon,line,label}) {
    const board=['#########','#S..#..P#','#.#...#.#','#..P#...#','##......#','#P....E##','#########'];
    const moves={left:[-1,0],right:[1,0],up:[0,-1],down:[0,1]};
    const size=54,left=137,top=32;
    let x=1,y=1,dx=1,dy=1,slide=null,mail=new Set(),history=[];
    function move(action) {
      if(slide)return;
      if(action==='undo'){
        const last=history.pop();
        if(last){x=dx=last.x;y=dy=last.y;mail=last.mail;}
        return;
      }
      const [ax,ay]=moves[action];
      let endX=x,endY=y;
      const trail=[];
      while(board[endY+ay][endX+ax]!=='#'){
        endX+=ax;endY+=ay;trail.push([endX,endY]);
      }
      if(!trail.length)return;
      history.push({x,y,mail:new Set(mail)});
      slide={endX,endY,trail,t:0};
    }
    function update(dt) {
      if(!slide)return;
      slide.t=Math.min(1,slide.t+dt*5);
      dx=x+(slide.endX-x)*slide.t;dy=y+(slide.endY-y)*slide.t;
      for(const [cx,cy] of slide.trail) {
        if(board[cy][cx]==='P'&&Math.hypot(dx-cx,dy-cy)<.67)mail.add(cx+','+cy);
      }
      if(slide.t===1){
        x=slide.endX;y=slide.endY;
        for(const [cx,cy] of slide.trail)if(board[cy][cx]==='P')mail.add(cx+','+cy);
        slide=null;
        if(board[y][x]==='E'&&mail.size===3)finish('三封信已送到郵局，走了 '+history.length+' 步。');
      }
    }
    function draw() {
      sky('#234353','#577f8e');
      for(let row=0;row<board.length;row++)for(let col=0;col<9;col++){
        const tile=board[row][col],a=left+col*size,b=top+row*size;
        ctx.fillStyle=tile==='#'?'#6f9aaa':tile==='E'?'#7cdbbd':(row+col)%2?'#8ec0ce':'#a3d0d8';
        ctx.fillRect(a+1,b+1,size-2,size-2);
        if(tile==='#') {
          polygon([[a+5,b+38],[a+13,b+17],[a+21,b+26],[a+34,b+12],[a+49,b+38]],'#c6e2de');
        }
        if(tile==='P'&&!mail.has(col+','+row)){
          ctx.fillStyle='#f8cc85';ctx.fillRect(a+10,b+16,35,22);
          line(a+10,b+17,a+27,b+29,'#78566b',2);line(a+27,b+29,a+45,b+17,'#78566b',2);
        }
        if(tile==='E')label('郵',a+size/2,b+35,'#214b55',22,'center');
      }
      const px=left+(dx+.5)*size,py=top+(dy+.5)*size;
      circle(px,py,18,'#39466c');circle(px,py-5,11,'#ffe1b5');line(px-12,py+7,px+13,py+7,'#f1917e',5);
      hud({'收信':mail.size+' / 3','步數':history.length});
    }
    return {update,draw,down:move,point(px,py,type){
      if(type!=='down')return;
      const ax=(px-left)/size-.5-x,ay=(py-top)/size-.5-y;
      if(Math.hypot(ax,ay)<.6)return;
      move(Math.abs(ax)>Math.abs(ay)?(ax<0?'left':'right'):(ay<0?'up':'down'));
    }};
  }
});
