require 'webrick'

HTML = <<~HTML
  <!DOCTYPE html>
  <html lang="ja">
  <head>
  <meta charset="utf-8">
  <title>LED Clock</title>
  <style>
    *{margin:0;padding:0;box-sizing:border-box}
    body{
      background:#0a0a0a;
      display:flex;
      justify-content:center;
      align-items:center;
      min-height:100vh;
      flex-direction:column;
      gap:24px;
    }
    .board{
      background:#111;
      border:18px solid #2a2a2a;
      border-radius:14px;
      box-shadow:
        0 0 0 5px #3a3a3a,
        0 0 0 9px #1a1a1a,
        0 0 100px rgba(0,255,0,.04),
        inset 0 0 60px rgba(0,0,0,.7);
      padding:30px;
      position:relative;
    }
    .board .s{
      position:absolute;
      width:14px;height:14px;
      background:radial-gradient(circle at 35% 30%,#777,#222);
      border-radius:50%;border:1px solid #555;
      box-shadow:inset 0 1px 3px rgba(255,255,255,.15);
    }
    .board .s1{top:12px;left:12px}
    .board .s2{top:12px;right:12px}
    .board .s3{bottom:12px;left:12px}
    .board .s4{bottom:12px;right:12px}
    canvas{display:block;background:#000;border-radius:4px}
    .ctrl{
      display:flex;gap:10px;align-items:center;
      flex-wrap:wrap;justify-content:center;
    }
    .ctrl button,.ctrl input{
      background:#222;color:#0f0;border:1px solid #333;
      padding:6px 14px;border-radius:6px;font:13px monospace;
      cursor:pointer;
    }
    .ctrl button:hover{background:#333}
    .ctrl label{color:#888;font:13px monospace}
  </style>
  </head>
  <body>
  <div class="board">
    <div class="s s1"></div><div class="s s2"></div>
    <div class="s s3"></div><div class="s s4"></div>
    <div id="modelbl" style="color:#0a0;font:11px monospace;text-align:center;letter-spacing:3px;margin-bottom:6px;opacity:.5">CLOCK</div>
    <canvas id="led"></canvas>
  </div>
  <div class="ctrl">
    <button onclick="decSize()">−</button>
    <span id="szlbl" style="color:#0f0;font:bold 14px monospace;min-width:3em;text-align:center">×2</span>
    <button onclick="incSize()">+</button>
    <span style="color:#444">|</span>
    <button onclick="toggleMat()" id="matbtn">3×5</button>
    <span style="color:#444">|</span>
    <button onclick="toClock()" id="ckbtn" style="color:#0f0">CLOCK</button>
    <button onclick="cdSet(30)">30min</button>
    <button onclick="cdSet(40)">40min</button>
    <button onclick="cdToggle()" id="cdbtn">▶‖</button>
    <button onclick="cdReset()">↺</button>
    <span style="color:#444">|</span>
    <label>color</label>
    <input type="color" id="color" value="#00ff41">
    <button onclick="setColor()">set</button>
    <button onclick="setRand()">rand</button>
    <button onclick="setNorm()">green</button>
  </div>
  <script>
  const MATS=[
    {dw:3,dh:5,cw:1, d:[
      ["AAA","A A","A A","A A","AAA"],
      ["  A","  A","  A","  A","  A"],
      ["AAA","  A","AAA","A  ","AAA"],
      ["AAA","  A","AAA","  A","AAA"],
      ["A A","A A","AAA","  A","  A"],
      ["AAA","A  ","AAA","  A","AAA"],
      ["AAA","A  ","AAA","A A","AAA"],
      ["AAA","  A","  A","  A","  A"],
      ["AAA","A A","AAA","A A","AAA"],
      ["AAA","A A","AAA","  A","AAA"],
    ], c:[" ",":"," ",":"," "]},
    {dw:5,dh:7,cw:1, d:[
      [" AAA ","A   A","A   A","A   A","A   A","A   A"," AAA "],
      ["  A  ","  A  ","  A  ","  A  ","  A  ","  A  ","  A  "],
      [" AAA ","    A","    A"," AAA ","A    ","A    "," AAA "],
      [" AAA ","    A","    A"," AAA ","    A","    A"," AAA "],
      ["A   A","A   A","A   A"," AAA ","    A","    A","    A"],
      [" AAA ","A    ","A    "," AAA ","    A","    A"," AAA "],
      [" AAA ","A    ","A    "," AAA ","A   A","A   A"," AAA "],
      [" AAA ","    A","    A","    A","    A","    A","    A"],
      [" AAA ","A   A","A   A"," AAA ","A   A","A   A"," AAA "],
      [" AAA ","A   A","A   A"," AAA ","    A","    A"," AAA "],
    ], c:[" "," ","A"," ","A"," "," "]},
  ];
  const PALETTES=[
    "#00ff41","#ff0041","#0041ff","#ffff41",
    "#ff41ff","#41ffff","#ff8800","#ff0088"
  ];

  let mi=0, size=2, colX=[], rowY=[], W=0, H=0;
  let ledColor="#00ff41",mode="normal",lastMin=-1,clrIdx=0;
  let R=0, cf=0, colP=[], digP=[];
  let appMode="clock", cdRem=0, cdTotal=0, cdRunning=false;

  function scalePat(p,f){
    const r=[];
    for(let i=0;i<p.length;i++){
      const e=[...p[i]].map(c=>c===' '?' '.repeat(f):'A'.repeat(f)).join('');
      for(let k=0;k<f;k++)r.push(e);
    }
    return r;
  }

  function rebuild(f){
    const p=MATS[mi];
    R=5+(f-1)*3; const STEP=14+(f-1)*6, GAP=8+(f-1)*6, PAD=16+(f-1)*8;
    const nr=p.dh*f;
    colX=[]; let cx=PAD;
    for(let g=0;g<8;g++){
      const n=g===2||g===5?p.cw*f:p.dw*f;
      for(let c=0;c<n;c++){colX.push(cx);cx+=STEP}
      if(g<7)cx+=GAP;
    }
    W=cx+PAD; H=nr*STEP+PAD*2;
    rowY=[];for(let r=0;r<nr;r++)rowY.push(PAD+r*STEP);
    const ca=document.getElementById("led");
    ca.width=W;ca.height=H;
    cf=f; colP=scalePat(p.c,f); digP=p.d.map(d=>scalePat(d,f));
  }

  rebuild(size);
  const ca=document.getElementById("led");
  const ctx=ca.getContext("2d");

  function dot(x,y,on){
    ctx.beginPath();
    ctx.arc(x,y,R,0,Math.PI*2);
    if(on){
      ctx.shadowColor=ledColor;ctx.shadowBlur=8+4*cf;
      ctx.fillStyle=ledColor;ctx.fill();
      ctx.shadowBlur=0;
      ctx.beginPath();
      ctx.arc(x-2,y-2,R*.35,0,Math.PI*2);
      ctx.fillStyle="rgba(255,255,255,.35)";
      ctx.fill();
    }else{
      ctx.fillStyle="rgba(40,40,40,.85)";
      ctx.fill();
    }
  }

  function render(){
    const n=new Date();
    if(mode==="random"){
      const m=n.getMinutes();
      if(m!==lastMin){
        ledColor=PALETTES[clrIdx%PALETTES.length];
        clrIdx++;lastMin=m;
        document.getElementById("color").value=ledColor;
      }
    }
    let t;
    if(appMode==="clock"){
      t=String(n.getHours()).padStart(2,"0")
       +String(n.getMinutes()).padStart(2,"0")
       +String(n.getSeconds()).padStart(2,"0");
    }else{
      if(cdRem<=0 && !cdRunning && Math.floor(Date.now()/500)%2===0){
        ctx.fillStyle="#000";ctx.fillRect(0,0,W,H); return;
      }
      const h=Math.floor(cdRem/3600);
      const m=Math.floor((cdRem%3600)/60);
      const s=cdRem%60;
      t=String(h).padStart(2,"0")
       +String(m).padStart(2,"0")
       +String(s).padStart(2,"0");
    }
    const idx=[+t[0],+t[1],-1,+t[2],+t[3],-1,+t[4],+t[5]];
    const p=MATS[mi];

    ctx.fillStyle="#000";ctx.fillRect(0,0,W,H);

    let ci=0;
    for(let si=0;si<idx.length;si++){
      if(idx[si]===-1){
        for(let c=0;c<p.cw*cf;c++){
          for(let r=0;r<colP.length;r++)
            dot(colX[ci],rowY[r],colP[r][c]!==" ");
          ci++;
        }
      }else{
        const d=digP[idx[si]];
        for(let c=0;c<p.dw*cf;c++){
          for(let r=0;r<d.length;r++)
            dot(colX[ci],rowY[r],d[r][c]!==" ");
          ci++;
        }
      }
    }
  }

  function resize(f){
    size=Math.max(1,Math.min(5,f));
    rebuild(size);
    document.getElementById("szlbl").textContent="×"+size;
    render();
  }

  function toggleMat(){
    mi=(mi+1)%MATS.length;
    rebuild(size);
    document.getElementById("matbtn").textContent=MATS[mi].dw+"×"+MATS[mi].dh;
    render();
  }

  function toClock(){
    appMode="clock"; cdRunning=false;
    document.getElementById("modelbl").textContent="CLOCK";
    document.getElementById("cdbtn").textContent="▶‖";
  }

  function cdSet(mins){
    appMode="cd"; cdTotal=mins*60; cdRem=cdTotal; cdRunning=true;
    document.getElementById("modelbl").textContent="COUNTDOWN";
    document.getElementById("cdbtn").textContent="⏸";
  }

  function cdToggle(){
    if(appMode!=="cd")return;
    cdRunning=!cdRunning;
    document.getElementById("cdbtn").textContent=cdRunning?"⏸":"▶";
  }

  function cdReset(){
    cdRem=cdTotal; cdRunning=false;
    document.getElementById("cdbtn").textContent="▶";
  }

  function incSize(){resize(size+1)}
  function decSize(){resize(size-1)}
  function setColor(){ledColor=document.getElementById("color").value;mode="normal"}
  function setRand(){mode="random";lastMin=-1}
  function setNorm(){mode="normal";ledColor="#00ff41";document.getElementById("color").value="#00ff41"}

  setInterval(()=>{
    if(appMode==="cd"&&cdRunning&&cdRem>0)cdRem--;
  },1000);

  render();
  setInterval(render,500);
  </script>
  </body>
  </html>
HTML

server = WEBrick::HTTPServer.new(Port: 8080, Logger: WEBrick::Log.new($stdout, WEBrick::Log::INFO))
server.mount_proc('/') { |_, res| res.body = HTML }

%w[INT TERM].each { |s| trap(s) { server.shutdown } }

$stdout.sync = true
puts " LED Clock @ http://localhost:8080"
puts " modes: green, rand(color/min), color picker"
server.start
