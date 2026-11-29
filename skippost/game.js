startArcade({
  hint:'按住空白鍵、按鈕或水面蓄力，看落點對準浮台時放開。',
  controls:[['throw','按住蓄力']],
  keys:{Space:'throw'},
  create({ctx,hud,finish,sky,circle,polygon,line,label}) {
    const docks=[{x:342,w:104},{x:514,w:90},{x:637,w:72}];
    let stage=0, tries=0, charge=0, charging=false, powerClock=0, flight=null, flash=0;
    const start=108, waterline=309;
    const landing=()=>start+70+Math.round((.12+.88*charge)*502);
    function begin() {
      if(flight||flash||stage===docks.length) return;
      powerClock=0;charge=0;charging=true;
    }
    function throwStone() {
      if(!charging)return;
      charging=false;tries++;
      flight={x:landing(),t:0};
    }
    function update(dt) {
      flash=Math.max(0,flash-dt);
      if(charging) {
        powerClock=(powerClock+dt*.8)%2;
        charge=1-Math.abs(powerClock-1);
      }
      if(!flight)return;
      flight.t+=dt;
      if(flight.t>=1.18) {
        const dock=docks[stage];
        if(Math.abs(flight.x-dock.x)<=dock.w/2)stage++;
        flight=null;flash=.25;
        if(stage===docks.length)finish('三封信都送到對岸了。');
        else if(tries>=8)finish('這趟共送出 '+stage+' 封信。');
      }
    }
    function draw() {
      sky('#db886a','#f4cd91');
      circle(587,112,69,'#ffdc9d');
      polygon([[0,195],[137,151],[258,189],[402,170],[530,214],[760,188],[760,440],[0,440]],'#45777a');
      polygon([[0,224],[193,204],[367,214],[562,197],[760,213],[760,440],[0,440]],'#255359');
      for(let i=0;i<50;i++){
        const x=(i*149)%760,y=232+(i*47)%208;
        line(x,y,x+15+i%32,y,i%5?'#9bd8bf45':'#ffecaa68',2);
      }
      polygon([[0,311],[107,290],[146,317],[123,353],[0,372]],'#674f4b');
      for(let i=0;i<docks.length;i++){
        const d=docks[i],active=i===stage;
        if(i>stage)continue;
        ctx.fillStyle=active?'#f5ac72':'#6eab9b';ctx.fillRect(d.x-d.w/2,waterline,d.w,25);
        line(d.x-d.w/2,waterline,d.x+d.w/2,waterline,'#ffe1a4',4);
        if(active)label('收件浮台',d.x,waterline-16,'#ffead1',19,'center');
      }
      if(charging){
        line(landing(),waterline-42,landing(),waterline+10,'#fbf4bb',3);
        circle(landing(),waterline,6,'#fbf4bb');
      }
      if(flight){
        const p=Math.min(1,flight.t/1.18);
        const x=start+(flight.x-start)*p;
        const y=waterline-Math.abs(Math.sin(p*Math.PI*3))*(111-75*p);
        circle(x,y,10,'#ffe3a1');
        line(x-7,y-3,x+7,y+3,'#885f58',2);
      }else if(!flash&&stage<docks.length){circle(start,waterline-19,11,'#fff0ae');}
      ctx.fillStyle='#14353d';ctx.fillRect(28,390,186,15);
      ctx.fillStyle='#ffd38c';ctx.fillRect(28,390,186*charge,15);
      hud({'送達':stage+' / 3','投擲':tries+' / 8'});
    }
    return {update,draw,down:begin,up:throwStone,cancel(){charging=false;},point(x,y,type){
      if(type==='down')begin();else if(type==='up')throwStone();
    }};
  }
});
