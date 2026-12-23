'use strict';
Garden.fireflies = (canvas) => {
  const {min,max,sin,cos,PI} = Math;
  const {random,smooth,mix}=Garden, rand=random(9373);
  const ctx=canvas.getContext('2d');
  function pad(w,h){
    const p=document.createElement('canvas');
    p.width=w;p.height=h;return p;
  }
  function glow(rgb,shape){
    const sprite=pad(72,72),g=sprite.getContext('2d');
    const grad=g.createRadialGradient(36,36,0,36,36,36);
    grad.addColorStop(0,'white');
    grad.addColorStop(.095,'rgba('+rgb+',.98)');
    grad.addColorStop(.17,'rgba('+rgb+',.39)');
    grad.addColorStop(.37,'rgba('+rgb+',.115)');
    grad.addColorStop(1,'rgba('+rgb+',0)');
    g.fillStyle=grad;g.fillRect(0,0,72,72);
    if(shape){
      g.fillStyle='#fffffada';g.beginPath();g.moveTo(36,0);
      for(let n=0;n<8;n++){
        const a=n*PI/4,r=n%2?2.6:33;
        g.lineTo(36+sin(a)*r,36-cos(a)*r);
      }
      g.fill();
    }
    return sprite;
  }
  const pollen=glow('255,229,167'),ivory=glow('255,249,219'),rose=glow('255,163,203'),star=glow('255,251,237',true);

  // The actual type contours determine the destination of every firefly.
  const letters=pad(1024,480),ink=letters.getContext('2d',{willReadFrequently:true});
  ink.font='220px Letter, cursive';ink.textBaseline='alphabetic';
  ink.fillStyle='#fffbe3';ink.fillText('for you',70,290);
  const pixels=ink.getImageData(0,0,letters.width,letters.height).data;
  let left=1024,right=0,top=480,bottom=0;
  const points=[];
  for(let i=0;i<pixels.length;i+=4)if(pixels[i+3]>105){
    const x=i/4%1024,y=Math.floor(i/4096);
    left=min(x,left);right=max(x,right);top=min(y,top);bottom=max(y,bottom);
    points.push([x,y]);
  }
  const bugs=Array.from({length:2350},(_,i)=>{
    const [x,y]=points[Math.floor(rand()*points.length)] || [0,0];
    const u=(x-left)/(right-left),v=(y-(top+bottom)/2)/(right-left);
    return {u:u-.5,v,x:rand(),y:rand(),delay:16.18+u*1.88+rand()*.38,
      speed:rand(),phase:rand()*PI*2,b:.39+rand()*.71,swirl:rand()-.5,index:i};
  });
  const floating=Array.from({length:670},()=>[rand(),rand(),rand(),rand()*2*PI,rand()]);
  const hearts=[[-.28,.111,.11,14.45],[.118,.105,.107,14.8],[.032,.14,.076,15.15],
    [-.358,.31,.066,16.15],[-.344,.413,.094,15.65],[.35,.392,.105,15.4],
    [-.161,.497,.087,16.95],[.237,.498,.078,17.2]];
  const touches=[];
  function tap(x,y,wind){
    touches.push({x,y,at:wind,seed:rand()});
    if(touches.length>9)touches.shift();
  }
  function render(c,still){
    const w=canvas.width,h=canvas.height,t=c.t,W=c.wind;
    const unit=min(w,h*1.06),scale=min(2.2,max(w/1160,h/1050));
    const textWidth=min(w*.60,h*.615);
    const mid=h*.351;
    const sparkle=(image,x,y,size,a)=>{
      if(a<=.007 || x< -size || x>w+size || y< -size || y>h+size)return;
      ctx.globalAlpha=min(1,a);
      ctx.drawImage(image,x-size*.5,y-size*.5,size,size);
    };
    ctx.clearRect(0,0,w,h);
    ctx.globalCompositeOperation='lighter';
    const dark=smooth(9.3,13.5,t);
    const flicker=W;
    for(let i=0;i<floating.length;i++){
      const [x,y,r,p,s]=floating[i];
      const pulse=.56+.436*sin(1.66*flicker+p+sin(p+flicker*.9));
      if(i<235){
        const yy=(y+.21+c.horizon*.67)%1;
        if(yy<c.horizon-.018 && dark>.01)
          sparkle(ivory,(x-c.sin*.12+.06)*w,yy*h,scale*(4+10*r**3),dark*pulse*.79);
      }else{
        const drift=(y+3.-(W*(.009+.017*s))%1)%1;
        const alpha=(i<289?.72:dark*.84)*pulse*(1.-smooth(.38,.92,drift));
        const pointX=w*x+unit*.04*sin(W*.63+p);
        sparkle(i%22===0?star:(i%6?ivory:pollen),pointX,drift*h,(7+26*r**3)*scale,alpha);
      }
    }

    function heart(cx,cy,width,f,seed,a=1){
      if(f<.004)return;
      const n=64;
      for(let j=0;j<n;j++){
        const th=2*PI*j/n;
        const x=sin(th)**3,y=(-13*cos(th)+5*cos(2*th)+2*cos(3*th)+cos(4*th))/16;
        const pulse=sin(j*74.38+seed+flicker*2.62);
        const drift=width*(1-f)*1.21;
        sparkle(rose,cx+x*width*.5+cos(j*78.13+seed)*drift,
          cy+y*width*.5+sin(j*71.2)*drift,scale*(10+4*pulse),a*f*(.84+.154*pulse));
      }
    }
    for(const [x,y,span,start] of hearts){
      const f=smooth(start,start+1.05,t);
      heart(w*.5+x*unit,(y+.035*(1-f))*h+unit*.006*sin(W*.67+start*5),
        unit*span*(1+.027*sin(W*2.+start)),f,start);
    }
    const arrival=smooth(10.25,15.6,t);
    if(arrival>0){
      const settled=smooth(17.95,19.5,t);
      if(settled>0){
        ctx.globalAlpha=settled*.29;
        ctx.drawImage(letters,left,top,right-left,bottom-top,
          w*.5-textWidth*.5,mid-(bottom-top)*.5*textWidth/(right-left),textWidth,(bottom-top)*textWidth/(right-left));
      }
      for(const b of bugs){
        const f=smooth(b.delay,b.delay+1.04,t);
        if(b.index>arrival*bugs.length)continue;
        const pulse=.62+.36*sin(flicker*(2.3+2.1*b.speed)+b.phase);
        const freeX=w*(.5+(b.x-.5)*.97)+unit*.062*sin(b.phase+W*.95);
        const freeY=h*(c.horizon-.016-(.044+.29*arrival)*b.y**1.47)+unit*.08*cos(W*.85+b.phase);
        const swirl=sin(f*PI)*b.swirl;
        const x=mix(freeX,w*.5+b.u*textWidth,f)+swirl*unit*.25+scale*sin(W*2.03+b.phase)*.9;
        const y=mix(freeY,mid+b.v*textWidth,f)-swirl*unit*.32+scale*cos(W*2.25+b.phase)*1.2;
        const a=(.31+.155*f)*arrival*(.39+.91*pulse);
        sparkle(b.index%53===0?star:ivory,x,y,scale*(7.2+7.5*b.b*pulse+.35*f),a);
      }
    }
    for(let j=touches.length-1;j>=0;j--){
      const b=touches[j],age=W-b.at;
      if(age>2.2){touches.splice(j,1);continue}
      heart(b.x*w,(b.y-.14*age)*h,unit*(.047+.074*smooth(0,.95,age)),
        smooth(-.03,.39,age),b.seed,1-smooth(.82,2.2,age));
    }
    ctx.globalAlpha=1;
  }
  return {render,tap,clear:()=>touches.splice(0)};
};
