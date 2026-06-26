import * as http from "node:http";

// ── State ──────────────────────────────────────────
interface AppState {
  color: string;
  size: number;
  matrixIdx: number;
  mode: "clock" | "cd" | "rainbow";
  cdDuration: number;
  cdEnd: number | null;
  cdPausedRemaining: number;
  rainbowHue: number;
}

const s: AppState = {
  color: "#00ff41",
  size: 2,
  matrixIdx: 0,
  mode: "clock",
  cdDuration: 30 * 60,
  cdEnd: null,
  cdPausedRemaining: 0,
  rainbowHue: 120,
};

// ── Helpers ────────────────────────────────────────
function hslHex(h: number): string {
  h = ((h % 360) + 360) % 360;
  const sector = Math.floor(h / 60);
  const f = h / 60 - sector;
  const p = 0, q = 1 - f, t = f;
  let r = 0, g = 0, b = 0;
  switch (sector) {
    case 0: r = 1; g = t; break;
    case 1: r = q; g = 1; break;
    case 2: g = 1; b = t; break;
    case 3: g = q; b = 1; break;
    case 4: r = t; b = 1; break;
    case 5: r = 1; b = q; break;
  }
  const hx = (n: number) => Math.round(255 * n).toString(16).padStart(2, "0");
  return `#${hx(r)}${hx(g)}${hx(b)}`;
}

function stateResp() {
  let rem = 0, run = false;
  if (s.cdEnd !== null) {
    rem = Math.max(0, Math.round((s.cdEnd - Date.now()) / 1000));
    run = rem > 0;
  } else if (s.cdPausedRemaining > 0) {
    rem = s.cdPausedRemaining;
  }
  return {
    color: s.color,
    size: s.size,
    matrix: s.matrixIdx,
    mode: s.mode,
    cdRemaining: rem,
    cdRunning: run,
  };
}

// ── Server-side timers ────────────────────────────
setInterval(() => {
  if (s.cdEnd !== null && Date.now() >= s.cdEnd) s.cdEnd = null;
}, 1000);

setInterval(() => {
  if (s.mode === "rainbow") {
    s.rainbowHue = (s.rainbowHue + 3) % 360;
    s.color = hslHex(s.rainbowHue);
  }
}, 80);

// ── API ────────────────────────────────────────────
function parseBody(req: http.IncomingMessage): Promise<any> {
  return new Promise((res) => {
    let b = "";
    req.on("data", (c) => { b += c; });
    req.on("end", () => {
      try { res(b ? JSON.parse(b) : {}); } catch { res({}); }
    });
  });
}

function json(res: http.ServerResponse, status: number, data: any) {
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
  });
  res.end(JSON.stringify(data));
}

async function handleAPI(
  method: string, pathname: string, req: http.IncomingMessage, res: http.ServerResponse
): Promise<boolean> {
  if (method === "GET" && pathname === "/api/state") {
    json(res, 200, stateResp());
    return true;
  }
  if (method !== "POST") return false;

  const body = await parseBody(req);

  switch (pathname) {
    case "/api/color": {
      if (body.color) { s.color = body.color; s.mode = "clock"; }
      json(res, 200, stateResp());
      return true;
    }
    case "/api/size": {
      s.size = Math.max(1, Math.min(5, body.size ?? s.size));
      json(res, 200, stateResp());
      return true;
    }
    case "/api/matrix": {
      s.matrixIdx = body.matrix ?? (s.matrixIdx + 1) % 2;
      json(res, 200, stateResp());
      return true;
    }
    case "/api/mode": {
      if (["clock", "cd", "rainbow"].includes(body.mode)) {
        s.mode = body.mode;
        if (s.mode === "cd") {
          s.cdEnd = Date.now() + s.cdDuration * 1000;
          s.cdPausedRemaining = 0;
          s.rainbowHue = 120;
        } else if (s.mode === "rainbow") {
          s.rainbowHue = 0;
          s.cdEnd = null;
        } else {
          s.cdEnd = null;
        }
      }
      json(res, 200, stateResp());
      return true;
    }
    case "/api/cd": {
      const mins = body.minutes ?? 30;
      s.cdDuration = mins * 60;
      s.cdEnd = Date.now() + s.cdDuration * 1000;
      s.cdPausedRemaining = 0;
      s.mode = "cd";
      json(res, 200, stateResp());
      return true;
    }
    case "/api/cd/toggle": {
      if (s.cdEnd !== null) {
        s.cdPausedRemaining = Math.max(0, Math.round((s.cdEnd - Date.now()) / 1000));
        s.cdEnd = null;
      } else if (s.cdPausedRemaining > 0) {
        s.cdEnd = Date.now() + s.cdPausedRemaining * 1000;
        s.cdPausedRemaining = 0;
      } else {
        s.cdEnd = Date.now() + s.cdDuration * 1000;
      }
      json(res, 200, stateResp());
      return true;
    }
    case "/api/cd/reset": {
      s.cdEnd = null;
      s.cdPausedRemaining = s.cdDuration;
      json(res, 200, stateResp());
      return true;
    }
  }
  return false;
}

// ── HTML ────────────────────────────────────────────
const HTML = `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<title>AAC LCK</title>
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><rect width='24' height='24' rx='4' fill='%23000'/><circle cx='12' cy='12' r='7' fill='%2300ff41'/><circle cx='9' cy='9' r='2' fill='%23fff' opacity='.4'/></svg>">
<style>
*{margin:0;padding:0;box-sizing:border-box}
body{
  background:#080808;
  display:flex;
  justify-content:center;
  align-items:center;
  min-height:100vh;
  flex-direction:column;
  gap:18px;
  font-family:monospace;
}
.board{
  background:linear-gradient(160deg,#1a1a1a,#0d0d0d);
  border:20px solid;
  border-color:#3a3a3a #2a2a2a #222 #2a2a2a;
  border-radius:16px;
  box-shadow:
    0 0 0 3px #555,
    0 0 0 6px #111,
    0 20px 60px rgba(0,0,0,.8),
    inset 0 0 80px rgba(0,0,0,.6);
  padding:28px;
  position:relative;
}
.board::after{
  content:"";position:absolute;
  top:8px;left:10%;right:10%;height:3px;
  background:repeating-linear-gradient(90deg,#222 0 4px,transparent 4px 8px);
  opacity:.4;
}
.screw{
  position:absolute;
  width:16px;height:16px;
  background:radial-gradient(circle at 35% 30%,#888,#333);
  border-radius:50%;
  border:1px solid #666;
  box-shadow:inset 0 1px 3px rgba(255,255,255,.15),0 1px 2px rgba(0,0,0,.5);
}
.screw::after{
  content:"";position:absolute;
  top:50%;left:50%;width:8px;height:2px;
  background:#555;transform:translate(-50%,-50%) rotate(-45deg);
  border-radius:1px;
}
.s1{top:14px;left:14px}.s2{top:14px;right:14px}
.s3{bottom:14px;left:14px}.s4{bottom:14px;right:14px}
.brand{
  position:absolute;bottom:16px;right:22px;
  font:10px monospace;color:#555;letter-spacing:2px;
  text-shadow:0 0 4px rgba(0,0,0,.8);
}
.pwr{
  position:absolute;top:18px;right:50%;
  margin-right:-60px;
  width:6px;height:6px;
  border-radius:50%;
  background:#0f0;
  box-shadow:0 0 6px #0f0;
  transition:background .3s,box-shadow .3s;
}
.pwr.off{background:#300;box-shadow:none}
.pwr.rainbow{background:#fff;box-shadow:0 0 8px #fff}

.vent-group{
  position:absolute;left:50%;transform:translateX(-50%);
  display:flex;gap:4px;
}
.vents-top{bottom:-10px}.vents-bot{top:-10px}
.vent{
  width:18px;height:4px;
  background:#222;border-radius:2px;
}

#modelbl{
  color:#0a0;font:11px monospace;
  text-align:center;letter-spacing:4px;
  margin-bottom:8px;opacity:.5;
  transition:color .3s;
}

.canvas-wrap{
  background:#000;
  border-radius:6px;
  padding:4px;
  box-shadow:inset 0 0 30px rgba(0,0,0,.8);
}
canvas{display:block;background:#000;border-radius:3px}

.ctrl{
  display:flex;gap:8px;align-items:center;
  flex-wrap:wrap;justify-content:center;
  background:linear-gradient(180deg,#1a1a1a,#111);
  border:1px solid #2a2a2a;
  border-radius:10px;
  padding:12px 16px;
  box-shadow:0 4px 20px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,255,255,.03);
  max-width:820px;
}
.ctrl-group{
  display:flex;gap:6px;align-items:center;
  padding:0 6px;
  border-right:1px solid #2a2a2a;
}
.ctrl-group:last-child{border-right:none}

.btn{
  background:linear-gradient(180deg,#3a3a3a,#222);
  border:none;border-bottom:3px solid #111;
  color:#0f0;padding:7px 12px;
  border-radius:4px;
  font:12px monospace;cursor:pointer;
  box-shadow:0 2px 4px rgba(0,0,0,.4);
  transition:transform .04s,border-bottom .04s,opacity .15s;
  user-select:none;
}
.btn:active{
  transform:translateY(2px);
  border-bottom-width:1px;
}
.btn:hover{opacity:.85}
.btn.green{color:#0f0;border-bottom-color:#0a0}
.btn.red{color:#f44;border-bottom-color:#a00}
.btn.yellow{color:#fd0;border-bottom-color:#a80}
.btn.blue{color:#4af;border-bottom-color:#08a}
.btn.cyan{color:#4ff;border-bottom-color:#0aa}
.btn.magenta{color:#f4f;border-bottom-color:#a0a}
.btn.white{color:#ccc}
.btn.active{background:linear-gradient(180deg,#2a5a2a,#1a3a1a)}

.cp-wrap{position:relative;width:32px;height:32px}
.cp-wrap input[type=color]{
  width:32px;height:32px;
  border:2px solid #444;border-radius:4px;
  cursor:pointer;padding:0;
  background:none;
}
.cp-wrap input[type=color]::-webkit-color-swatch-wrapper{padding:0}
.cp-wrap input[type=color]::-webkit-color-swatch{border:none;border-radius:2px}

.clr-preset{
  width:22px;height:22px;border-radius:50%;
  border:2px solid #444;cursor:pointer;
  transition:transform .1s,border-color .15s;
  padding:0;
}
.clr-preset:active{transform:scale(.88)}
.clr-preset:hover{border-color:#888}

#szlbl{
  color:#0f0;font:bold 13px monospace;
  min-width:2.8em;text-align:center;
}
#info{color:#555;font:11px monospace;min-width:4em;text-align:center}
</style>
</head>
<body>
<div class="board">
  <div class="screw s1"></div><div class="screw s2"></div>
  <div class="screw s3"></div><div class="screw s4"></div>
  <div class="vent-group vents-top">
    ${Array.from({length:12},(_,i)=>`<div class="vent"></div>`).join("")}
  </div>
  <div class="vent-group vents-bot">
    ${Array.from({length:12},(_,i)=>`<div class="vent"></div>`).join("")}
  </div>
  <div class="pwr" id="pwr"></div>
  <div class="brand">AAC·LCK</div>
  <div id="modelbl">CLOCK</div>
  <div class="canvas-wrap"><canvas id="led"></canvas></div>
</div>

<div class="ctrl">
  <div class="ctrl-group">
    <button class="btn white" onclick="api('size',{size:s.size-1})">−</button>
    <span id="szlbl">×2</span>
    <button class="btn white" onclick="api('size',{size:s.size+1})">+</button>
  </div>
  <div class="ctrl-group">
    <button class="btn white" onclick="api('matrix',{})" id="matbtn">3×5</button>
  </div>
  <div class="ctrl-group">
    <button class="btn green" onclick="api('mode',{mode:'clock'})">CLOCK</button>
    <button class="btn yellow" onclick="api('mode',{mode:'rainbow'})">RAINBOW</button>
  </div>
  <div class="ctrl-group">
    <button class="btn cyan" onclick="api('cd',{minutes:30})">30</button>
    <button class="btn cyan" onclick="api('cd',{minutes:40})">40</button>
    <button class="btn white" onclick="api('cd/toggle',{})" id="cdbtn">▶‖</button>
    <button class="btn white" onclick="api('cd/reset',{})">↺</button>
  </div>
  <div class="ctrl-group">
    ${["#ff0041","#00ff41","#0041ff","#ffff41","#41ffff","#ff41ff","#ff8800","#ffffff"].map(c=>
      `<button class="clr-preset" style="background:${c}" onclick="api('color',{color:'${c}'})"></button>`
    ).join("")}
    <div class="cp-wrap">
      <input type="color" id="color" value="#00ff41" onchange="api('color',{color:this.value})">
    </div>
  </div>
  <div class="ctrl-group">
    <button class="btn white" onclick="api('color',{color:'#00ff41'})">G</button>
    <span id="info"></span>
  </div>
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

let colX=[], rowY=[], W=0, H=0;
let R=0, cf=0, colP=[], digP=[];
let st={color:"#00ff41",size:2,matrix:0,mode:"clock",cdRemaining:0,cdRunning:false};

const ca=document.getElementById("led");
const ctx=ca.getContext("2d");

function scalePat(p,f){
  const r=[];
  for(let i=0;i<p.length;i++){
    const e=[...p[i]].map(c=>c===' '?' '.repeat(f):'A'.repeat(f)).join('');
    for(let k=0;k<f;k++)r.push(e);
  }
  return r;
}

function rebuild(f,mi){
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
  ca.width=W;ca.height=H;
  cf=f; colP=scalePat(p.c,f); digP=p.d.map(d=>scalePat(d,f));
}

function dot(x,y,on){
  ctx.beginPath();
  ctx.arc(x,y,R,0,Math.PI*2);
  if(on){
    ctx.shadowColor=st.color;ctx.shadowBlur=8+4*cf;
    ctx.fillStyle=st.color;ctx.fill();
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
  let t;
  if(st.mode==="clock"||st.mode==="rainbow"){
    t=String(n.getHours()).padStart(2,"0")
     +String(n.getMinutes()).padStart(2,"0")
     +String(n.getSeconds()).padStart(2,"0");
  }else{
    const rem=st.cdRemaining;
    if(rem<=0 && !st.cdRunning && Math.floor(Date.now()/500)%2===0){
      ctx.fillStyle="#000";ctx.fillRect(0,0,W,H); return;
    }
    const h=Math.floor(rem/3600);
    const m=Math.floor((rem%3600)/60);
    const s=rem%60;
    t=String(h).padStart(2,"0")
     +String(m).padStart(2,"0")
     +String(s).padStart(2,"0");
  }
  const idx=[+t[0],+t[1],-1,+t[2],+t[3],-1,+t[4],+t[5]];
  const p=MATS[st.matrix];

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

async function api(endpoint,body){
  try{
    const r=await fetch("/api/"+endpoint,{
      method:"POST",
      headers:{"Content-Type":"application/json"},
      body:JSON.stringify(body),
    });
    st=await r.json();
    applyState();
  }catch(e){console.error(e)}
}

async function pollState(){
  try{
    const r=await fetch("/api/state");
    st=await r.json();
    applyState();
  }catch(e){/* server may be starting */}
}

function applyState(){
  const mi=st.matrix;
  rebuild(st.size,mi);
  document.getElementById("szlbl").textContent="×"+st.size;
  document.getElementById("matbtn").textContent=MATS[mi].dw+"×"+MATS[mi].dh;
  document.getElementById("color").value=st.color;

  const lbl=document.getElementById("modelbl");
  const pwr=document.getElementById("pwr");
  const cdbtn=document.getElementById("cdbtn");
  if(st.mode==="clock"){
    lbl.textContent="CLOCK";lbl.style.color="#0a0";
    pwr.className="pwr";pwr.style.background="#0f0";pwr.style.boxShadow="0 0 6px #0f0";
    cdbtn.textContent="▶‖";
  }else if(st.mode==="rainbow"){
    lbl.textContent="RAINBOW";lbl.style.color="#f0f";
    pwr.className="pwr rainbow";
    cdbtn.textContent="▶‖";
  }else{
    lbl.textContent="COUNTDOWN";lbl.style.color="#fd0";
    pwr.className="pwr";pwr.style.background="#fd0";pwr.style.boxShadow="0 0 6px #fd0";
    cdbtn.textContent=st.cdRunning?"⏸":"▶";
  }
  document.getElementById("info").textContent=st.color.toUpperCase();
}

// Initial rebuild
rebuild(2,0);
ca.width=W;ca.height=H;

pollState();
setInterval(pollState,500);
setInterval(render,500);
</script>
</body>
</html>`;

// ── HTTP Server ────────────────────────────────────
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "localhost"}`);
  const handled = await handleAPI(req.method ?? "GET", url.pathname, req, res);
  if (handled) return;

  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  res.end(HTML);
});

const PORT = parseInt(process.env.PORT ?? "8080", 10);
server.listen(PORT, () => {
  console.log(` AAC LCK @ http://localhost:${PORT}`);
  console.log(` API: /api/state GET, /api/{color,size,matrix,mode,cd,cd/toggle,cd/reset} POST`);
});
