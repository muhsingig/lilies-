'use strict';
Garden.makeRenderer = (canvas, images, field) => {
  const gl=canvas.getContext('webgl2',{alpha:false,depth:false,antialias:false,powerPreference:'high-performance'});
  if(!gl)throw Error('WebGL 2 unavailable');
  function link(vs,fs){
    const p=gl.createProgram();
    function shader(kind,src){
      const s=gl.createShader(kind);
      gl.shaderSource(s,'#version 300 es\nprecision highp float;\n'+src);
      gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(p,s);gl.deleteShader(s);
    }
    shader(gl.VERTEX_SHADER,vs);shader(gl.FRAGMENT_SHADER,fs);gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
    const loc={};
    for(const n of ['eye','angles','lens','hour','variant','atlas','frame'])loc[n]=gl.getUniformLocation(p,n);
    return {p,loc};
  }
  const common=`
    uniform vec3 eye;
    uniform vec4 angles; // sin and cos of yaw, then pitch
    uniform vec4 lens;   // aspect, vertical span, horizon, wind
    uniform vec4 hour;   // seconds, sunset, night, time of day
    const vec3 gold=vec3(1.,.803,.525);
    const vec3 evening=vec3(1.,.486,.317);
    const vec3 blue=vec3(.30,.335,.46);
    vec3 mist(){return mix(mix(gold,evening,hour.y),blue,hour.z);}
    vec3 haze(vec3 rgb,float d){
      float fog=1.-exp(-.000266*d*d);
      return mix(rgb,mist(),fog);
    }
    float hash(vec2 p){
      vec3 a=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
      a+=dot(a,a.yzx+33.33);
      return fract((a.x+a.y)*a.z);
    }
    float noise(vec2 p){
      vec2 v=floor(p),u=fract(p);u=u*u*(3.-2.*u);
      return mix(mix(hash(v),hash(v+vec2(1,0)),u.x),
        mix(hash(v+vec2(0,1)),hash(v+1.),u.x),u.y);
    }
  `;
  const screen=`
    out vec2 uv;
    void main(){
      uv=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
      gl_Position=vec4(uv*2.-1.,0.,1.);
    }
  `;
  const background=link(screen,common+`
    in vec2 uv;
    out vec4 outColor;
    void main(){
      vec2 pix=vec2(uv.x,1.-uv.y);
      vec2 plane=vec2((pix.x-.5)*lens.x,.5-pix.y)*lens.y;
      float h=plane.y*angles.w+angles.z;
      float front=angles.w-plane.y*angles.z;
      vec2 ray=mat2(angles.y,-angles.x,angles.x,angles.y)*vec2(plane.x,front);
      vec3 col=mist();
      if(h<0.){
        float dist=(eye.y-.42)/(-h);
        vec2 turf=eye.xz+dist*ray;
        float ns=noise(turf*.38)+noise(turf*1.7)*.4+noise(turf*7.)*.28;
        vec3 green=mix(vec3(.045,.105,.038),vec3(.294,.375,.121),ns*.64);
        green+=.076*(hash(floor(turf*14.))-.5);
        green*=mix(vec3(1.),vec3(.25,.4,.62),hour.z);
        col=haze(green,dist*length(ray));
      } else {
        float high=smoothstep(-.12,.67,h);
        vec3 noon=mix(vec3(1.,.81,.53),vec3(.75,.49,.45),high);
        noon+=vec3(.067,.055,.075)*exp(-37.*(h-.17)*(h-.17));
        vec3 dusk=mix(evening,vec3(.32,.134,.345),smoothstep(-.065,.54,h));
        vec3 twilight=mix(blue,vec3(.067,.082,.161),smoothstep(-.15,.64,h));
        col=mix(mix(noon,dusk,hour.y),twilight,hour.z);
        vec2 wisps=vec2(atan(ray.x,ray.y)*4.+lens.w*.012,h*21.);
        float cloud=noise(wisps)+.53*noise(wisps*2.)+.26*noise(wisps*4.);
        col+=smoothstep(.8,1.68,cloud)*mix(vec3(.066,.057,.05),vec3(.024,.022,.035),hour.z);
        vec2 offset=vec2((pix.x-.5)*lens.x+.23+angles.x*.8,h-.109+.115*hour.y);
        float sun=length(offset);
        col+=(vec3(.34,.39,.28)*exp(-6.8*sun)+vec3(.33,.3,.15)*exp(-42.*sun))*(1.-.5*hour.y)*(1.-hour.z);
        float moonRise=smoothstep(10.55,12.38,hour.x);
        vec2 moon=vec2(.5+min(.54,.446/lens.x)-.26*smoothstep(12.2,15.7,hour.x)*min(1.,.65/lens.x),mix(.35,.164,moonRise)-.078*sin(2.25*(hour.x-12.7))*smoothstep(12.8,13.5,hour.x)*(1.-smoothstep(14.3,15.6,hour.x)));
        float r=length((pix-moon)*vec2(lens.x,1.))/min(1.,.62+lens.x*.47);
        col+=vec3(.91,.877,.88)*(1.-smoothstep(.034,.037,r)+.48*exp(-r*24.)+.13*exp(-r*6.))*moonRise;
      }
      outColor=vec4(col,0.);
    }
  `);
  const garden=link(common+`
    layout(location=0) in vec2 vertex;
    layout(location=1) in vec4 base; // x y z width
    layout(location=2) in vec4 traits; // species angle lean phase
    layout(location=3) in vec4 tint; // light hue height emission
    uniform int variant;
    out vec3 coord;
    out vec4 color;
    out vec3 pose;
    out float depth;
    flat out int kind;
    void main(){
      kind=int(traits.x+.5);
      vec3 root=base.xyz;
      vec3 right=vec3(angles.y,0.,-angles.x);
      vec3 ahead=vec3(angles.x,0.,angles.y);
      float d=dot(root-eye,ahead);
      float edge=abs(dot(root-eye,right));
      float radius=base.w+.22;
      if(d<.10 || edge>lens.x*lens.y*.5*(d+eye.y*.42)+radius ||
        (d>29. && eye.y<1.6) || (d<.65 && (kind==13||kind==22?tint.z:base.y+radius)<eye.y-d*.99 && eye.y<2.)){
        gl_Position=vec4(-3.,-3.,2.,1.);return;
      }
      float phase=traits.w;
      vec2 q=vertex-.5;
      vec3 p=root;
      float wave=sin(root.x*1.98+root.z*2.1+lens.w*1.41)*.026+
        sin(phase+lens.w*1.75)*.014;
      if(kind<9 || (kind>=14 && kind<22)){
        float ang=traits.y+wave*.98;
        q*=1.115;
        if(variant==0){
          // Each corolla has a rounded centre, curved rim and an individual upward lean.
          float tilt=kind>=18?.105+tint.y*.18:.236+tint.x*.086+traits.z*.23;
          float bend=dot(q,q)*(kind>=18?.145:.29);
          vec3 horizontal=normalize(right+ahead*traits.z*.61);
          vec3 axis=normalize(cross(horizontal,vec3(0.,1.,0.)));
          vec3 up=vec3(0.,cos(tilt),0.)+axis*sin(tilt);
          p+=base.w*(q.x*horizontal+q.y*up*tint.z+axis*(bend-.072));
          p.x+=wave;
        }else{
          p+=base.w*(right*q.x+vec3(0.,q.y*.81,0.)+ahead*(q.y*.5));
        }
        coord=vec3(.5+vec2(1.,-1.)*(mat2(cos(ang),sin(ang),-sin(ang),cos(ang))*q),float(kind));
        if(traits.z<0.)coord.x=1.-coord.x;
      }else{
        float height=vertex.y;
        p.y+=height*tint.z;
        if(kind==22){
          float signX=traits.z<0.?-1.:1.;
          float k=tint.y;
          float baseShift=k==4.?-.165:k==5.?-.20:k==7.?-.15:0.;
          float reach=tint.w*(signX*baseShift-.19*sin(traits.y));
          p+=right*(q.x*base.w*(1.-.36*height)+reach*sin(height*1.92));
          p.x+=wave*height;
          p.z+=.082+traits.z*.031*sin(height*3.14);
        }else if(kind==13){
          p+=right*q.x*base.w*(1.-height*height);
          p.xz+=vec2(traits.y+wave*1.56,traits.z)*height*height;
        }else{
          p+=normalize(right+ahead*traits.z)*q.x*base.w;
          p.x+=(traits.y*.47+wave)*height*height;
          p.z+=height*.06;
        }
        coord=vec3(vertex.x,1.-height,float(kind));
      }
      vec3 rel=p-eye;
      float fw=dot(rel,ahead);
      depth=fw*angles.w+rel.y*angles.z;
      vec2 screen=vec2(dot(rel,right)/lens.x,rel.y*angles.w-fw*angles.z)*2./lens.y;
      gl_Position=vec4(screen,depth*1.0006-.12004,depth);
      color=tint;
      pose=vec3(vertex,p.y);
    }
  `,common+`
    precision highp sampler2DArray;
    uniform sampler2DArray atlas;
    in vec3 coord;
    in vec4 color;
    in vec3 pose;
    in float depth;
    flat in int kind;
    out vec4 outColor;
    void main(){
      float night=hour.z;
      vec3 rgb;
      float luminous=0.;
      if(kind==13 || kind==22){
        float blade=kind==13?pose.y*(.46+.64*color.y):.12+.36*sin(pose.x*3.14);
        rgb=mix(vec3(.106,.208,.069),vec3(.72,.79,.358),blade);
        rgb*=mix(vec3(1.08,1.,.91),vec3(.32,.37,.53),night);
      }else{
        vec4 texel=texture(atlas,coord);
        if(texel.a<.41 || any(lessThan(coord.xy,vec2(.004))) || any(greaterThan(coord.xy,vec2(.996))))discard;
        rgb=texel.rgb/max(texel.a,.01);
        if(kind<9||kind>=14){
          float h=color.y-.5;
          float petal=kind<18?1.:1.-smoothstep(.015,.08,rgb.g-max(rgb.r,rgb.b));
          // Change petal pigment but retain copper pollen, shadows and dew highlights.
          if(kind==8 || kind==14){
            float mask=smoothstep(.025,.195,rgb.b-rgb.g);
            float lit=max(rgb.r,rgb.b);
            vec3 cool=kind==8?vec3(rgb.g*.87,.38*lit+.62*rgb.g,lit*1.31):
              vec3(rgb.g*.72,lit*1.2,.95*lit+.25*rgb.g);
            rgb=mix(rgb,cool,mask);
          }else if(kind==15){
            rgb=mix(rgb,vec3(.73*rgb.r,.46*rgb.r+.54*rgb.g,1.12*rgb.r),smoothstep(.04,.265,rgb.b-rgb.g));
          }else if(kind==16){
            rgb=mix(rgb,vec3(1.04*rgb.r,.88*rgb.r+.12*rgb.g,rgb.b*.73),smoothstep(.14,.54,rgb.b));
          }else if(kind==17){
            rgb.b+=.42*max(0.,rgb.r-rgb.g);
          }
          rgb+=h*vec3(.085,.14,.19)*max(rgb.r,max(rgb.g,rgb.b));
          rgb*=.78+.31*pose.y;
          vec3 shadow=mix(vec3(1.05,.995,.965),vec3(.94,.776,.726),hour.y);
          float switched=smoothstep(10.16+color.w*.81,11.54+color.w*.75,hour.x);
          float glow=(.49+.51*smoothstep(.13,.65,color.w))*switched;
          float light=max(rgb.r,max(rgb.g,rgb.b));
          float vein=dot(rgb,vec3(.36,.42,.22));
          vec3 emit=rgb*vec3(.92,.748,1.02)+vec3(.018,.021,.105)*light*light;
          float edge=0.;
          if(depth<6.){
            vec4 low=textureLod(atlas,coord,3.8);
            float contrast=vein-dot(low.rgb,vec3(.36,.42,.22));
            edge=smoothstep(.025,.215,contrast+.04*light);
            edge*=1.-smoothstep(3.,6.,depth);
          }
          bool red=kind==3 || kind==7 || kind==17;
          bool white=kind==1 || kind==18;
          if(red)emit+=vec3(.51,.197,.284)*light*light;
          else if(white)emit+=vec3(-.092,.044,.062)*light*light;
          else if(kind==6 || kind==8 || kind==14 || kind==21)emit+=vec3(.057,.137,.203)*light*light;
          else emit+=vec3(.115,.073,.132)*light*light;
          emit+=edge*vec3(.57,.49,.49)*(white?.68:1.);
          if(kind<18)emit+=vec3(.52,.302,.118)*exp(-49.*dot(coord.xy-vec2(.47,.575),coord.xy-vec2(.47,.575)));
          vec3 ambient=rgb*shadow*mix(1.,.4,night);
          rgb=mix(ambient,emit,glow*petal);
          rgb+=edge*vec3(.11,.083,.04)*(1.-night);
          luminous=glow*petal*(.57*light+.96*edge);
          float deep=smoothstep(1.1,7.4,depth);
          rgb=mix(rgb,rgb*vec3(.31,.38,.52)+vec3(.047,.052,.099),night*deep);
          luminous*=1.-deep*.78;
          rgb=mix(rgb,vec3(.81,.74,.62),.19*(1.-night)*smoothstep(3.,18.,depth));
          if(vein>.5)rgb*=1.-.165*night*smoothstep(.5,.92,vein);
        } else {
          rgb*=mix(vec3(1.03,.98,.89),vec3(.36,.42,.6),night);
          rgb*=.55+.49*pose.y;
          if(kind==12)rgb+=night*.65*vec3(.88,.22,.38)*smoothstep(.115,.26,rgb.r-rgb.g);
        }
      }
      rgb*=color.x;
      rgb*=mix(.68,1.,smoothstep(.22,.87,pose.z));
      rgb=haze(rgb,depth);
      outColor=vec4(rgb,luminous);
    }
  `);
  const film=link(screen,common+`
    in vec2 uv;
    out vec4 outColor;
    uniform sampler2D frame;
    void main(){
      vec3 c=textureLod(frame,uv,0.).rgb;
      vec4 glow=textureLod(frame,uv,3.3)*.58+textureLod(frame,uv,5.5)*.42;
      float bright=smoothstep(.44,.92,max(glow.r,max(glow.b,glow.g)));
      vec4 veil=textureLod(frame,uv,2.1);
      c+=glow.rgb*(.037*bright+.32*hour.z*glow.a);
      c+=vec3(.057,.076,.103)*glow.a*hour.z;
      c+=veil.a*veil.rgb*hour.z*.175;
      c=mix(c,veil.rgb,.21*hour.z*veil.a);
      c=(c-.46)*1.056+.46;
      vec2 pt=uv-.5;
      c*=1.-.31*dot(pt,pt);
      c+=.013*(hash(gl_FragCoord.xy)-.5);
      outColor=vec4(c,1.);
    }
  `);

  const atlas=gl.createTexture();
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D_ARRAY,atlas);
  const size=448;
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY,9,gl.RGBA8,size,size,22);
  const source=document.createElement('canvas');source.width=source.height=size;
  const pen=source.getContext('2d');
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  for(let i=0;i<22;i++){
    if(i===13)continue;
    pen.clearRect(0,0,size,size);
    pen.drawImage(images[Garden.sheet(i)],...Garden.rect(i),3,3,size-6,size-6);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,i,size,size,1,gl.RGBA,gl.UNSIGNED_BYTE,source);
  }
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);

  function buffer(target,data){
    gl.bindBuffer(target,gl.createBuffer());gl.bufferData(target,data,gl.STATIC_DRAW);
  }
  function build(src,nx,ny,variant) {
    const vao=gl.createVertexArray();gl.bindVertexArray(vao);
    const grid=[],indices=[];
    for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++){
      grid.push(x/nx,y/ny);
      const k=x+(nx+1)*y;
      if(x<nx&&y<ny)indices.push(k,k+1,k+nx+1,k+1,k+nx+2,k+nx+1);
    }
    buffer(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices));
    buffer(gl.ARRAY_BUFFER,new Float32Array(grid));
    gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    const objects=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,objects);
    gl.bufferData(gl.ARRAY_BUFFER,src.byteLength,gl.DYNAMIC_DRAW);
    const visible=new Float32Array(src.length);
    for(let i=1;i<4;i++){
      gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,48,(i-1)*16);
      gl.vertexAttribDivisor(i,1);
    }
    gl.bindVertexArray(null);
    return (c,ratio=1)=>{
      // Discard whole patches outside the view before any vertex work.
      let count=0;
      const maxD=variant===3?7:variant===1?14:c.y<1.62?29:80;
      const v=c.fov*c.aspect*.5;
      for(let i=0,end=src.length*ratio;i<end;i+=12){
        const x=src[i]-c.x,z=src[i+2]-c.z;
        const d=x*c.sin+z*c.cos;
        if(d<.1 || d>maxD || Math.abs(x*c.cos-z*c.sin)>v*(d+c.y*.42)+.8)continue;
        if(variant===1 && (d>8 || d>4&&src[i+9]<.49))continue;
        if(variant===2 && c.y<1.62 && d>15 && src[i+9]<.64)continue;
        for(let j=0;j<12;j++)visible[count++]=src[i+j];
      }
      if(!count)return;
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER,objects);
      gl.bufferSubData(gl.ARRAY_BUFFER,0,visible,0,count);
      gl.uniform1i(garden.loc.variant,variant);
      gl.drawElementsInstanced(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0,count/12);
      gl.bindVertexArray(null);
    };
  }
  const flowers=build(field.beds,4,4,0), foliage=build(field.plants,1,2,1);
  const distant=build(field.far,1,1,2), grass=build(field.blades,1,4,3);
  const stems=build(field.stems,1,3,3);
  const fbo=gl.createFramebuffer(),zBuffer=gl.createRenderbuffer(),frame=gl.createTexture();
  gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,frame);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  let w,h;
  function resize(){
    w=canvas.width;h=canvas.height;
    gl.viewport(0,0,w,h);
    gl.bindRenderbuffer(gl.RENDERBUFFER,zBuffer);
    gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,frame,0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,zBuffer);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Scene buffer unavailable');
  }
  gl.useProgram(garden.p);gl.uniform1i(garden.loc.atlas,0);
  gl.useProgram(film.p);gl.uniform1i(film.loc.frame,1);
  function draw(c,quality){
    if(w!==canvas.width||h!==canvas.height)resize();
    function use(program){
      const u=program.loc;
      gl.useProgram(program.p);
      gl.uniform3f(u.eye,c.x,c.y,c.z);
      gl.uniform4f(u.angles,c.sin,c.cos,c.sy,c.cy);
      gl.uniform4f(u.lens,c.aspect,c.fov,c.horizon,c.wind);
      gl.uniform4f(u.hour,c.t,c.dusk,c.night,0);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
    gl.disable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);
    use(background);gl.drawArrays(gl.TRIANGLES,0,3);
    use(garden);gl.enable(gl.DEPTH_TEST);
    flowers(c);
    if(c.y<4.7){grass(c,quality);stems(c)}
    foliage(c);
    distant(c);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.disable(gl.DEPTH_TEST);gl.generateMipmap(gl.TEXTURE_2D);
    use(film);gl.drawArrays(gl.TRIANGLES,0,3);
  }
  return draw;
};
