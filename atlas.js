/* Orthographic polished-metal viewer. The data is baked from the original Blender meshes.
   Keep the Cycles plate visible as a fallback, including while a new file is loading. */
window.mountAtlas = function(stage, media) {
  const canvas=stage.querySelector('canvas');
  if (!window.DecompressionStream || !window.WebGL2RenderingContext) return ()=>{};
  const gl=canvas.getContext('webgl2',{antialias:true,alpha:true,premultipliedAlpha:true});
  if (!gl) return ()=>{};
  const vertex=`#version 300 es
  layout(location=0) in vec3 P;
  layout(location=1) in vec3 N;
  uniform vec2 fit;
  uniform vec2 angle;
  out vec3 normal;
  out vec3 pt;
  vec3 swivel(vec3 v) {
    vec2 c=cos(angle), s=sin(angle);
    v.xz=mat2(c.x,-s.x,s.x,c.x)*v.xz;
    v.yz=mat2(c.y,s.y,-s.y,c.y)*v.yz;
    return v;
  }
  void main(){
    normal=swivel(N);pt=swivel(P);
    gl_Position=vec4(pt.xy*fit,-pt.z*.52,1.);
  }`;
  const fragment=`#version 300 es
  precision highp float;
  in vec3 normal;
  in vec3 pt;
  uniform float drift;
  out vec4 clr;
  float card(float p,float a,float b,float blur){
    return smoothstep(a-blur,a+blur,p)*(1.-smoothstep(b-blur,b+blur,p));
  }
  void main(){
    vec3 n=normalize(normal);
    vec3 r=reflect(vec3(0.,0.,-1.),n);
    vec3 s=normalize(r+pt*vec3(.11,.17,.1));
    float y=s.y+.24*s.x+.12*sin(2.9*s.x+drift);
    float x=s.x-.23*s.y;
    float edge=pow(1.-max(0.,n.z),3.);
    vec3 col=vec3(.047,.059,.099)+vec3(.15,.16,.21)*(.55+.45*y);
    col+=vec3(.78,.80,.87)*card(y,.18,.76,.12);
    col+=vec3(.89,.89,.94)*card(y,-.68,-.47,.065);
    col+=vec3(.29,.33,.56)*card(y,-.91,-.83,.028);
    col*=1.-.91*card(y,.43,.52,.048)*smoothstep(-.3,.95,x);
    col*=.36+.64*smoothstep(-.74,.15,s.z);
    col+=vec3(.9,.94,1.)*card(x,-.87,-.62,.055);
    col+=vec3(.46,.53,1.)*card(x,.56,.67,.06);
    col+=vec3(1.)*card(x,.71,.81,.03);
    col+=vec3(.33,.36,.48)*card(y,-.09,.06,.13);
    col+=vec3(.95,1.,1.)*pow(max(0.,dot(s,normalize(vec3(-.04,.06,1.)))),19.);
    col+=vec3(.91,.93,.98)*edge;
    clr=vec4(col,1.);
  }`;
  function shader(kind,source){
    const sh=gl.createShader(kind);gl.shaderSource(sh,source);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
    return sh;
  }
  const program=gl.createProgram();
  try{
    gl.attachShader(program,shader(gl.VERTEX_SHADER,vertex));
    gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fragment));
    gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))return ()=>{};
  }catch{return ()=>{}}
  gl.useProgram(program);gl.enable(gl.DEPTH_TEST);
  const vertices=gl.createBuffer(),elements=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,vertices);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,elements);
  for(let j=0;j<2;j++){gl.enableVertexAttribArray(j);gl.vertexAttribPointer(j,3,gl.SHORT,true,12,j*6)}
  const fit=gl.getUniformLocation(program,'fit'),angle=gl.getUniformLocation(program,'angle'),drift=gl.getUniformLocation(program,'drift');
  const pending=new Map(),cache=new Map();
  window.chromaMesh=async (key,str)=>{
    const cb=pending.get(key);
    if(!cb)return;
    try{
      const arr=Uint8Array.from(atob(str),ch=>ch.charCodeAt(0));
      const data=await new Response(new Blob([arr]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();
      const [v,faces]=new Uint32Array(data,0,2);
      if(data.byteLength!==8+v*12+faces*4)throw Error('Mesh length');
      const model={pts:new Int16Array(data,8,6*v),faces:new Uint32Array(data,8+12*v,faces)};
      cache.set(key,model);cb.ok(model);
    }catch(e){cb.fail(e)}
    pending.delete(key);
  };
  function loadModel(id){
    if(cache.has(id))return Promise.resolve(cache.get(id));
    if(pending.has(id))return pending.get(id).promise;
    const script=document.createElement('script');
    const ticket={};ticket.promise=new Promise((ok,fail)=>{ticket.ok=ok;ticket.fail=fail});
    pending.set(id,ticket);
    script.src='assets/models/'+id+'.js';
    script.onload=()=>script.remove();
    script.onerror=()=>{script.remove();pending.delete(id);ticket.fail()};
    document.head.append(script);return ticket.promise;
  }
  let lost=false;
  let active=false,key='',show=true,frame=0,indexCount=0,tx=0,ty=0,rx=0,ry=0,t0=0,drag=null,openTime=0;
  function invalidate(){if(!frame&&active&&show&&!document.hidden&&indexCount)frame=requestAnimationFrame(paint)}
  function paint(now){
    frame=0;
    if(!active||!show||!indexCount||document.hidden)return;
    const dt=Math.min(68,now-t0);if(dt<29&&!drag&&!media.matches){invalidate();return}
    t0=now;
    const dpr=Math.min(canvas.clientWidth<550?2.3:1.8,window.devicePixelRatio||1);
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
      canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);gl.viewport(0,0,canvas.width,canvas.height);
    }
    const phase=media.matches?0:(now-openTime)*.001;
    const strength=drag||media.matches?1:1-Math.exp(-.011*dt);
    rx+=(tx-rx)*strength;ry+=(ty-ry)*strength;
    const swing=drag?0:Math.sin(phase*.86)*.30;
    const intro=media.matches?0:Math.exp(-phase*3.4);
    const z=Math.min(w,h)*(.87-.09*intro);
    gl.uniform2f(fit,z/w,z/h);
    gl.uniform2f(angle,rx+swing+intro*1.26,ry+(drag?0:.14*Math.sin(phase*1.1)));
    gl.uniform1f(drift,phase*.3);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES,indexCount,gl.UNSIGNED_INT,0);
    if(!gl.isContextLost())stage.classList.add('live');
    if(!media.matches&&!drag)invalidate();
  }
  async function swap(){
    if(lost||!active||!show||!key)return;
    const id=key;
    try{
      const m=await loadModel(id);if(id!==key||!show)return;
      gl.bufferData(gl.ARRAY_BUFFER,m.pts,gl.STATIC_DRAW);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,m.faces,gl.STATIC_DRAW);
      indexCount=m.faces.length;openTime=performance.now();
      invalidate();
    }catch{stage.classList.remove('live')}
  }
  canvas.onpointerdown=e=>{
    if(!show||!indexCount)return;
    canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,a:rx,b:ry};invalidate()
  };
  canvas.onpointermove=e=>{
    if(!drag)return;
    tx=drag.a+6*(e.clientX-drag.x)/canvas.clientWidth;
    ty=drag.b+4*(e.clientY-drag.y)/canvas.clientHeight;invalidate();
  };
  canvas.onlostpointercapture=()=>{drag=null;invalidate()};
  canvas.ondblclick=()=>{tx=0;ty=0;invalidate()};
  canvas.addEventListener('webglcontextlost',()=>{lost=true;active=false;stage.classList.remove('live')});
  new IntersectionObserver(([entry])=>{
    active=entry.isIntersecting&&!lost;
    if(active){if(!indexCount)swap();else invalidate()}
  },{rootMargin:'80px'}).observe(canvas);
  new ResizeObserver(invalidate).observe(canvas);
  document.addEventListener('visibilitychange',invalidate);media.addEventListener('change',invalidate);
  return (id,enabled)=>{
    show=enabled;key=id;indexCount=0;tx=ty=rx=ry=0;drag=null;
    stage.classList.remove('live');swap();
  }
};
