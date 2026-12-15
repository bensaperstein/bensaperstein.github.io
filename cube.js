// Right-handed coordinates. R, U, F point toward +x, +y, +z.
const axes = { R:[1,0,0], L:[-1,0,0], U:[0,1,0], D:[0,-1,0], F:[0,0,1], B:[0,0,-1] };
const colors = { R:'#d9513d', L:'#ff973e', U:'#fffcf0', D:'#ffcf45', F:'#329777', B:'#447dcf' };
const dot = (a,b) => a.reduce((s,x,i)=>s+x*b[i],0);
const add = (a,b,k=1) => a.map((x,i)=>x+k*b[i]);
const cross = ([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
const rotate = (v,n,t) => add(add(v.map(x=>x*Math.cos(t)),cross(n,v),Math.sin(t)),n,dot(n,v)*(1-Math.cos(t)));
const basis = n => {
  const u = n[1] ? [1,0,0] : cross([0,1,0],n);
  return [u,cross(n,u)];
};
function fresh(){
  const stickers=[];
  for(const [face,n] of Object.entries(axes)){
    const [u,v]=basis(n);
    for(let x=-1;x<=1;x++) for(let y=-1;y<=1;y++)
      stickers.push({face,n,p:add(add(n,u,x),v,y)});
  }
  return stickers;
}
const solved = state => state.every(s=>dot(s.n,axes[s.face])===1);
const inverse = m => m.length===1 ? m+"'" : m[0];
const angle = m => (m.length===1?-1:1)*Math.PI/2;
function turn(state,m){
  const axis=axes[m[0]];
  for(const s of state) if(dot(s.p,axis)===1){
    for(const key of ['p','n']) s[key]=rotate(s[key],axis,angle(m)).map(Math.round);
  }
}
function mix(){
  const moves=[];
  while(moves.length<20){
    const face='RLUDFB'[Math.floor(Math.random()*6)];
    if(moves.length && dot(axes[face],axes[moves.at(-1)[0]])) continue;
    moves.push(face+(Math.random()<.5?"'":''));
  }
  return moves;
}
if(typeof module!=='undefined') module.exports={fresh,solved,turn,inverse,mix,axes};
if(typeof document!=='undefined') setupCube();
function setupCube(){
  const root=document.querySelector('#cube');
  root.hidden=false;
  const get=id=>root.querySelector('#'+id);
  const canvas=get('board'), ctx=canvas.getContext('2d');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let stamps=[],planned=[],state=fresh(),history=[],scramble=[],queue=[],frame=0,current=null,drag=null;
  let yaw=-.58,pitch=.48,regions=[];
  const view=v=>rotate(rotate(v,axes.U,yaw),axes.R,pitch);
  function draw(t=0){
    const w=canvas.width,h=canvas.height,k=h/5.6;
    const project=v=>{const [x,y]=view(v);return [w/2+k*x,h/2-k*y]};
    ctx.clearRect(0,0,w,h);
    const surfaces=[];
    function plane(center,u,v,n,color,label,face){
      if(view(n)[2]<.001) return;
      const pts=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>project(add(add(center,u,x*.5),v,y*.5)));
      surfaces.push({pts,z:view(center)[2],color,label,face,center:project(center)});
    }
    const axis=current && axes[current[0]];
    // Dark inner planes close the two exposed sides during a twist.
    if(axis) for(const sign of [-1,1]){
      const n=axis.map(x=>x*sign);
      let [u,v]=basis(n).map(a=>a.map(x=>3*x));
      if(sign<0) [u,v]=[u,v].map(a=>rotate(a,axis,t));
      plane(axis.map(x=>x*.5),u,v,n,'#252d29');
    }
    for(const s of state){
      const [u,v]=basis(s.n);
      const spin=a=>axis && dot(s.p,axis)===1 ? rotate(a,axis,t) : a;
      plane(spin(add(s.p,s.n,.5)),spin(u),spin(v),spin(s.n),colors[s.face],dot(s.p,s.p)===1?s.face:'',Object.keys(axes).find(f=>dot(axes[f],s.n)===1));
    }
    regions=[];
    for(const {pts,color,label,center,face} of surfaces.sort((a,b)=>a.z-b.z)){
      const path=new Path2D();
      pts.forEach(([x,y],i)=>i?path.lineTo(x,y):path.moveTo(x,y));path.closePath();
      ctx.lineJoin='round';ctx.lineWidth=k*.063;ctx.strokeStyle='#232923';ctx.fillStyle=color;
      ctx.fill(path);ctx.stroke(path);
      if(label){
        ctx.fillStyle='#151b19';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold '+k*.32+'px sans-serif';ctx.fillText(label,...center);
      }
      if(face) regions.push({path,face});
    }
  }
  function status(){
    get('undo').disabled=!planned.length;
    get('cube-status').textContent=(solved(state)?'Solved':'Mixed')+' · '+history.length+(history.length===1?' move':' moves');
    get('moves').textContent=history.join(' ')||'No turns yet';
    let longest=0,at=0;
    for(let i=1;i<stamps.length;i++){
      const gap=stamps[i]-stamps[i-1];
      if(gap>longest){longest=gap;at=i}
    }
    get('gap').textContent=at ? 'Longest gap between inputs: '+(longest/1000).toFixed(2)+' s after move '+at+'. Were you tracking a piece, looking for a control or just taking a break? The timestamps look the same.' : 'Make two turns to measure the gap between them.';
    const names={R:'red',L:'orange',U:'white',D:'yellow',F:'green',B:'blue'};
    get('faces').textContent=Object.entries(axes).map(([face,n])=>{
      const [u,v]=basis(n);
      const cells=state.filter(s=>dot(s.p,n)===1).sort((a,b)=>{
        const d=add(a.p,b.p,-1);
        return dot(d,u)-3*dot(d,v);
      }).map(s=>s.face);
      return face+' ('+names[face]+')'+[0,3,6].map(i=>'\n'+cells.slice(i,i+3).join(' ')).join('');
    }).join('\n\n');
    get('sequence').textContent=scramble.join(' ')||'None';
  }
  function run(){
    if(current||!queue.length) return;
    const {m,undo,time}=queue.shift();
    current=m;
    const start=performance.now();
    function animate(now){
      const f=reduced.matches?1:Math.min(1,Math.max(0,(now-start)/(queue.length>2?85:190)));
      if(f<1){draw(angle(m)*f*f*(3-2*f));frame=requestAnimationFrame(animate);return}
      turn(state,m);
      if(undo){history.pop();stamps.pop()} else {history.push(m);stamps.push(time)}
      current=null;draw();status();run();
    }
    frame=requestAnimationFrame(animate);
  }
  function play(m){if(queue.length<30){planned.push(m);queue.push({m,time:performance.now()});run();get('undo').disabled=false}}
  function undo(){
    if(!planned.length)return;
    queue.push({m:inverse(planned.pop()),undo:true});
    run();
    get('undo').disabled=!planned.length;
  }
  function reset(random){
    cancelAnimationFrame(frame);queue=[];current=null;drag=null;history=[];planned=[];stamps=[];state=fresh();
    scramble=random?mix():[];
    scramble.forEach(m=>turn(state,m));
    yaw=-.58;pitch=.48;draw();status();
  }
  get('reset').onclick=()=>reset(false);
  get('shuffle').onclick=()=>reset(true);
  get('undo').onclick=undo;
  get('view').onclick=()=>{yaw=-.58;pitch=.48;if(!current)draw()};
  const move=f=>play(f+(get('reverse').checked?"'":''));
  root.querySelectorAll('[data-face]').forEach(b=>b.onclick=()=>move(b.dataset.face));
  canvas.onpointerdown=e=>{
    if(drag||e.button!==0)return;
    const r=canvas.getBoundingClientRect();
    const hit=regions.slice().reverse().find(s=>ctx.isPointInPath(s.path,(e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height));
    drag={x:e.clientX,y:e.clientY,yaw,pitch,id:e.pointerId,face:current?null:hit?.face};
    canvas.setPointerCapture(e.pointerId);canvas.focus({preventScroll:true});
  };
  canvas.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(Math.hypot(dx,dy)>5)drag.moved=true;
    if(!drag.moved)return;
    yaw=drag.yaw+dx*.012;pitch=Math.max(-1.54,Math.min(1.54,drag.pitch+dy*.012));
    if(!current)draw();
  };
  canvas.onpointerup=e=>{
    if(drag?.id!==e.pointerId)return;
    if(!drag.moved&&drag.face)move(drag.face);
    drag=null;
  };
  canvas.onlostpointercapture=canvas.onpointercancel=e=>{if(drag?.id===e.pointerId)drag=null};
  canvas.onkeydown=e=>{
    if(e.altKey||e.metaKey||e.ctrlKey)return;
    const f=e.key.toUpperCase();
    if(axes[f])play(f+(e.shiftKey?"'":''));
    else if(f==='Z')undo();
    else if(f==='ARROWLEFT'||f==='ARROWRIGHT')yaw+=f==='ARROWLEFT'?-.3:.3;
    else if(f==='ARROWUP'||f==='ARROWDOWN')pitch=Math.min(1.54,Math.max(-1.54,pitch+(f==='ARROWUP'?-.3:.3)));
    else return;
    e.preventDefault();if(!current)draw();
  };
  reset(false);
}
