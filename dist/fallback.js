'use strict';

// Canvas renderer for devices that have no WebGL 2 context. The camera, flower
// positions, and event timing come from the same scene as the GPU renderer.
Garden.makeFallback = (canvas, images, field) => {
  const ctx=canvas.getContext('2d',{alpha:false});
  const {mix,smooth}=Garden;
  const {sin,cos,abs,min,max}=Math;
  function surface(size){
    const layer=document.createElement('canvas');
    layer.width=layer.height=size;
    return layer.getContext('2d');
  }

  // Bake the luminous and moonlit variants once. Small versions keep the
  // hundreds of distant flowers inexpensive, even with software rendering.
  const textures=Array.from({length:22},(_,kind)=>{
    if(kind===13)return null;
    const side=kind<9||kind>=14?384:256;
    const sun=surface(side),moon=surface(side);
    const colors={8:'hue-rotate(-53deg)',14:'hue-rotate(-100deg)',15:'hue-rotate(-65deg) brightness(1.08)',16:'hue-rotate(28deg)',17:'hue-rotate(-32deg)'};
    sun.filter=colors[kind]||'none';
    sun.drawImage(images[Garden.sheet(kind)],...Garden.rect(kind),0,0,side,side);
    moon.drawImage(sun.canvas,0,0);
    if(kind<9||kind>=14){
      moon.globalCompositeOperation='lighter';
      moon.globalAlpha=.56;
      moon.drawImage(sun.canvas,0,0);
      moon.globalAlpha=1;
      moon.globalCompositeOperation='source-atop';
      moon.fillStyle=kind===3 || kind===7?'rgba(255,99,155,.32)':'rgba(224,215,252,.15)';
      moon.fillRect(0,0,side,side);
    }else{
      moon.globalCompositeOperation='source-atop';
      moon.fillStyle=kind===12?'rgba(47,64,111,.38)':'rgba(10,20,46,.69)';
      moon.fillRect(0,0,side,side);
    }
    return [sun,moon].map(tex=>{
      const small=surface(32);
      small.imageSmoothingQuality='high';
      small.drawImage(tex.canvas,0,0,32,32);
      return [small.canvas,tex.canvas];
    });
  });
  const glows=['255,87,144','255,180,95','164,203,255'].map(rgb=>{
    const p=surface(96),g=p.createRadialGradient(48,48,0,48,48,48);
    g.addColorStop(0,'rgba('+rgb+',.6)');
    g.addColorStop(.48,'rgba('+rgb+',.26)');
    g.addColorStop(1,'rgba('+rgb+',0)');
    p.fillStyle=g;p.fillRect(0,0,96,96);
    return p.canvas;
  });

  // Reuse the depth buckets and projected coordinates between frames. The
  // logarithmic scale keeps most of the precision close to the viewer.
  const buckets=Array.from({length:240},()=>[]);
  function render(c,quality=1){
    const w=canvas.width,h=canvas.height,f=h/c.fov,sky=h*c.horizon;
    const {dusk,night}=c;
    const rgb=(a,b,e,opacity=1)=>'rgba('+a.map((v,i)=>Math.round(mix(mix(v,b[i],dusk),e[i],night))).join(',')+','+opacity+')';
    const mist=opacity=>rgb([255,207,135],[255,124,81],[77,85,117],opacity);
    const horizon=mist(1);
    ctx.resetTransform();
    ctx.globalAlpha=1;
    const skyColor=ctx.createLinearGradient(0,0,0,sky);
    skyColor.addColorStop(0,rgb([219,149,123],[106,43,87],[21,26,48]));
    skyColor.addColorStop(.6,rgb([255,193,141],[209,78,88],[48,57,83]));
    skyColor.addColorStop(1,horizon);
    ctx.fillStyle=skyColor;
    ctx.fillRect(0,0,w,h);
    function halo(x,y,r,color,opacity){
      const a=ctx.createRadialGradient(x,y,0,x,y,r);
      a.addColorStop(0,'rgba('+color+','+opacity+')');
      a.addColorStop(.25,'rgba('+color+','+opacity*.46+')');
      a.addColorStop(1,'rgba('+color+',0)');
      ctx.fillStyle=a;
      ctx.fillRect(x-r,y-r,2*r,2*r);
    }
    if(night<1){
      const x=w/2-h*(.23+c.sin*.8),y=sky-f*(.109-.115*dusk)/c.cy;
      halo(x,y,h*.53,'255,232,152',.74*(1-night));
      halo(x,y,h*.17,'255,255,212',.95*(1-night)*(1-dusk));
    }
    const rise=smooth(11.2,15,c.t);
    if(rise>0){
      const x=w*(.5+min(.32,.29/c.aspect)-.06*smooth(15,17,c.t)),y=h*mix(.495,.166,rise);
      ctx.globalAlpha=rise;
      halo(x,y,h*.26,'182,198,255',.38);
      halo(x,y,h*.094,'255,239,225',.76);
      ctx.beginPath();ctx.arc(x,y,h*.035,0,Math.PI*2);
      ctx.fillStyle='#fffef9';ctx.fill();
      ctx.globalAlpha=1;
    }
    const depthUnit=f*(c.y-.67)/(c.cy*c.cy);
    const turf=ctx.createLinearGradient(0,sky,0,sky+depthUnit/16);
    turf.addColorStop(0,horizon);
    turf.addColorStop(.44,rgb([139,136,67],[127,81,53],[42,54,74]));
    turf.addColorStop(1,rgb([48,70,24],[46,49,25],[12,24,31]));
    ctx.fillStyle=turf;ctx.fillRect(0,sky,w,h-sky);

    const aerial=smooth(1.45,5,c.y);
    function project(data,far=false){
      for(let i=0;i<data.length;i+=12){
        const dx=data[i]-c.x,dz=data[i+2]-c.z;
        const d=dx*c.sin+dz*c.cos;
        if(d<.14 || d>32+38*aerial)continue;
        const x=dx*c.cos-dz*c.sin;
        if(abs(x)>c.aspect*c.fov*.5*(d+c.y*.4)+.68)continue;
        const kind=data[i+4],leaf=kind>=9 && kind<=12;
        const random=data[i+9];
        if(leaf && (d>11 || random>mix(1,.27,smooth(3,10,d))*mix(.7,1,quality)))continue;
        if(far && random>mix(1,.19+.27*aerial,smooth(8,34,d))*mix(.74,1,quality))continue;
        const y=data[i+1]-c.y;
        const depth=d*c.cy+y*c.sy;
        if(depth<.12)continue;
        const scale=f/depth;
        const size=data[i+3]*scale;
        const height=leaf?data[i+10]*f*d/(depth*max(.1,depth+c.sy*data[i+10])):size*(far ? .78 : data[i+10]);
        const py=h/2-(y*c.cy-d*c.sy)*scale;
        if(py-height>h || py+height<0)continue;
        const px=w/2+x*scale;
        if(px+size<0 || px-size>w)continue;
        const index=min(239,Math.floor(55*Math.log1p(d)));
        buckets[index].push(i,px,py,size,height,scale,d,leaf?1:far?2:0);
      }
    }
    project(field.far,true);project(field.plants);project(field.beds);
    const sources=[field.beds,field.plants,field.far];
    for(let k=buckets.length-1;k>=0;k--){
      const b=buckets[k];
      for(let j=0;j<b.length;j+=8){
        const i=b[j],x=b[j+1],y=b[j+2],width=b[j+3],height=b[j+4];
        const scale=b[j+5],d=b[j+6],type=b[j+7],data=sources[type];
        const kind=data[i+4],leaf=type===1,phase=data[i+7];
        const wave=d<9 ? .026*sin(data[i]*1.98+data[i+2]*2.1+c.wind*1.41)+.014*sin(phase+c.wind*1.75) : 0;
        const small=max(width,height)<32;
        const lamp=leaf?night:smooth(10.35+.95*data[i+11],11.65+.95*data[i+11],c.t);
        const tex=textures[kind],level=small?0:1;
        ctx.globalAlpha=min(1,data[i+8]*(leaf ? .84 : 1))*(1-.63*smooth(23,68,d));
        const left=-width/2;
        let top=-height/2;
        if(leaf){
          ctx.setTransform(1,0,-(data[i+5]*.47+wave)*scale/height,1,x,y);
          top=-height;
        }else if(d<9){
          const a=data[i+5]+wave;
          const cs=cos(a),sn=sin(a);
          const sign=data[i+6]<0?-1:1;
          ctx.setTransform(cs*sign,sn*height/width*sign,-sn,cs*height/width,x+wave*scale,y);
          top=-width/2;
        }else{
          ctx.setTransform(1,0,0,1,x,y);
        }
        const ch=(!leaf && d<9)?width:height;
        if(lamp<1)ctx.drawImage(tex[0][level],left,top,width,ch);
        if(lamp>0){
          ctx.globalAlpha*=lamp;
          ctx.drawImage(tex[1][level],left,top,width,ch);
          if(!leaf && d<6){
            ctx.globalAlpha*=.92*(1-smooth(3,6,d));
            const g=glows[kind===5||kind===6?2:kind===2||kind===3?1:0];
            ctx.drawImage(g,-width,-width,2*width,2*width);
          }
        }
      }
      b.length=0;
    }
    ctx.resetTransform();ctx.globalAlpha=1;
    const haze=ctx.createLinearGradient(0,sky,0,sky+depthUnit/12);
    haze.addColorStop(0,horizon);
    haze.addColorStop(.3,mist(.41));
    haze.addColorStop(1,mist(0));
    ctx.fillStyle=haze;ctx.fillRect(0,sky,w,depthUnit/12);
    const vignette=ctx.createRadialGradient(w*.5,h*.5,0,w*.5,h*.5,Math.hypot(w,h)*.5);
    vignette.addColorStop(.42,'rgba(20,9,24,0)');vignette.addColorStop(1,'rgba(20,9,24,.21)');
    ctx.fillStyle=vignette;ctx.fillRect(0,0,w,h);
  }
  return render;
};
