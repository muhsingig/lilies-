'use strict';
const Garden = (() => {
  const clamp = x => Math.max(0,Math.min(1,x));
  const mix = (a,b,f) => a+(b-a)*f;
  function smooth(a,b,x) {
    const u=clamp((x-a)/(b-a));
    return u*u*(3-2*u);
  }
  function random(seed) {
    return () => ((seed = Math.imul(seed,1664525) + 1013904223 >>> 0) / 4294967296);
  }
  const {sin,cos,abs} = Math;
  function trail(z) { return .22*sin(1.13*z)*smooth(0,1,z)*(1-smooth(7,9.5,z)); }
  function camera(t,wind,aspect,mouseX=0,mouseY=0){
    const k=1-smooth(.1,4.8,t), orbit=1.55*k, r=27*k;
    const walk=smooth(4.25,15.7,t);
    const z=9.5*(walk*.75 + .25*(1-(1-clamp((t-4.3)/11.4))**2));
    const lift=smooth(13.7,16.9,t);
    const yaw=orbit+.21*sin(1.75*(t-4.75))*smooth(4.1,5.4,t)*(1-lift)+mouseX*.064;
    const y=1.36+13.2*k**1.16-.15*smooth(5.2,8.9,t)+.033*sin(2.45*t)*(1-lift);
    const horizon=.164+.116*smooth(1.35,4.85,t)+.135*smooth(7,10.3,t)-.085*smooth(10.4,12.2,t)+.228*lift-mouseY*.035;
    const fov=1.03+.1*smooth(1.4,2.3,aspect)+.21*smooth(.93,.41,aspect);
    const pitch=Math.atan((horizon-.5)*fov);
    return {x:-sin(orbit)*r + trail(z)+mouseX*.03,y,z:z-cos(orbit)*r,
      sin:sin(yaw),cos:cos(yaw),sy:sin(pitch),cy:cos(pitch),aspect,horizon,fov,wind,t,
      dusk:smooth(5.6,9.5,t),night:smooth(10.0,13.8,t)};
  }

  // Each plant is rooted at a world coordinate. Rotation, lean and hue vary within every clump.
  function field(){
    const rand=random(74);
    const beds=[], plants=[], far=[], blades=[], stems=[];
    const variation=random(136);
    const families=[[0,0,17,19],[1,1,1,18],[2,2,16,19],[3,3,7,17],
      [4,4,4,20],[5,5,16,20],[6,6,15,21],[7,3,7,0],[8,8,14,15]];
    const between=(a,b)=>mix(a,b,rand());
    const sizes=[.334,.306,.328,.308,.279,.295,.315,.316,.288];
    const palette=[0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,8,8];
    const species=()=>palette[Math.floor(rand()*palette.length)];
    function zone(x,z){
      const ix=Math.floor((x+sin(.73*z)+.54*sin(z*1.52)+rand()*1.4)/4.6);
      const iz=Math.floor((z+1.5*cos(.51*x)+rand()*1.4)/4.1);
      return palette[Math.abs(13*ix+7*iz+5*ix*iz+1)%palette.length];
    }
    function leaf(x,z,h,w,kind,brightness=1) {
      plants.push(x,0,z,w,kind,between(-.24,.24),between(-.57,.57),rand()*6.28,between(.68,1.05)*brightness,rand(),h,0);
    }
    function bloom(x,y,z,w,kind,hero=false,turn=0,flip=false) {
      const detailed=abs(x)<7.2 && z>-4 && z<19;
      if(detailed && !hero){
        const family=families[kind];
        kind=family[Math.floor(variation()*family.length)];
        flip=variation()<.5;
        if(kind>=18)w*=1.52;
      }
      const angle=hero?turn:kind>=18?between(-.23,.23):between(-.66,.66);
      if(kind>=18)y-=.094*w;
      const data=[x,y,z,w,kind,angle,between(-.72,.72),rand()*6.28,between(.84,1.08),rand(),between(.68,.98),hero?1:rand()];
      data[10]=.91+variation()*.125;
      data[6]=(flip?-1:1)*(.06+variation()*(hero?.24:.48));
      if(detailed || hero) {
        beds.push(...data);
        stems.push(x,0,z,.012+.024*w,22,angle,data[6],data[7],.97,kind,y,w);
        leaf(x,z+.052,y*.947,between(.28,.52),variation()<.53?10:11,.97);
      } else far.push(...data);
    }
    // Near the path the flowers grow in families of three to six.
    for(let z=-4.7;z<22;z+=.64)for(let x=-11;x<11;x+=.64){
      const cx=x+between(-.28,.28),cz=z+between(-.28,.28);
      const s=rand()<.55?species():zone(cx,cz),h=between(.64,1.08);
      const n=2+Math.floor(rand()*4);
      for(let j=0;j<n;j++) {
        const px=cx+between(-.31,.31),pz=cz+between(-.31,.31);
        const dist=abs(px-trail(pz));
        if(pz>-.6 && pz<10.8 && dist<.258+.082*cos(pz*1.9)) continue;
        if(pz>9.5 && pz<10.96 && abs(px)<1.45)continue;
        const type=rand()<.16?species():s;
        const height=Math.min(h+between(-.15,.15),dist<.52?.92:1.15);
        bloom(px,height,pz,sizes[type]*between(.66,1.2),type);
        if(pz>.6 && pz<1.22 && abs(px)<.25){
          beds.length-=12;stems.length-=12;plants.length-=12;
        }
      }
    }
    // A group facing the last bend, beneath the moon.
    [
      [-.19,1.015,10.56,.348,0,.075],[-.446,.947,10.52,.305,8,-.16],
      [-.044,.876,10.445,.221,4,.08],[.14,1.003,10.64,.34,1,.11],
      [.095,.955,10.22,.278,6,-.16,true],[.39,.932,10.52,.403,19,.054],
      [-.574,1.013,10.9,.345,20],[.581,1.023,10.754,.327,14],[-.73,.8,10.64,.383,18],
      [.918,.875,10.66,.35,7],[-.617,.921,10.28,.328,3],[.82,.77,10.27,.31,0],
      [-.417,.856,10.23,.312,2,.235],[-.89,1.05,10.73,.328,6],[.56,.97,10.06,.3,4],
      [-.001,1.023,10.97,.21,8],[.18,1.063,11.04,.2,3],[.368,1.07,10.95,.27,5],
      [-.023,.871,1.112,.37,0,.071],[.224,.895,1.47,.32,20,.11],[-.32,.973,1.73,.3,6],
      [.22,.945,2.85,.35,4,-.058],[.03,.93,2.951,.227,1],[.57,.825,2.6,.36,8,.22],
      [.35,.742,2.283,.35,19],[.64,.94,2.935,.38,21],[.09,.799,3.47,.34,5],
      [-.18,.9,4.59,.305,1,.16],[-.34,.825,4.404,.32,2,-.11],[-.018,.889,4.395,.328,6,-.27,true],
      [-.389,.821,5.793,.36,16,-.21],[-.235,.91,6.787,.423,18,-.19],
      [.303,.77,6.9,.345,21],[.177,.91,7.75,.339,17,.14],[.034,.915,8.249,.32,15,.106],
      [.38,.814,8.67,.34,16,.21,true],[.032,.854,9.441,.346,17,.06],[.224,.919,9.694,.281,14,-.11,true],
      [-.245,.877,9.65,.268,5,-.14]
    ].forEach(([x,y,z,w,type,a,flip])=>bloom(x,y,z,w,type,true,a,flip));

    for(let i=0;i<3900;i++){
      const x=between(-6,6),z=between(-3.2,17);
      const k=rand(),h=between(.33,.736);
      if(k<.74)leaf(x,z,h,between(.38,.91),9);
      else if(k<.92)leaf(x,z,h,between(.39,.68),10);
      else if(abs(x-trail(z))>.34 && (abs(x)>1.1 || z<9.5 || z>10.9))leaf(x,z,h+.285,.385,12);
    }
    // Groups of tapered blades along the camera path.
    for(let i=0;i<1900;i++){
      const x=between(-1.8,1.8),z=between(-1,12),h=between(.35,.807);
      for(let j=0;j<9;j++){
        blades.push(x+between(-.065,.065),0,z+between(-.07,.07),between(.002,.006),
          13,between(-.25,.25),between(-.16,.16),rand()*6.28,between(.7,1.22),rand(),h*between(.62,1.22),0);
      }
    }
    // Distant patches are lower-detail instances, backed by a continuous meadow.
    for(let i=0;i<66000;i++){
      const x=between(-53,59),z=between(-43,65);
      if(abs(x)<10.8 && z>-4.5 && z<21.8)continue;
      if(Math.hypot(x,z)>60 || (z < -26 && x<0)) continue;
      if(abs(x)>8 && sin(x*.75+cos(z*.46)*3)+cos(z*.82+sin(.92*x))>1.33)continue;
      const s=rand()<.09?species():zone(x,z);
      far.push(x,between(.61,1.07),z,between(.295,.485),s,between(-.68,.68),rand()-.5,rand()*6,between(.8,1.1),rand(),between(.76,1),rand());
    }
    return {beds:new Float32Array(beds),plants:new Float32Array(plants),far:new Float32Array(far),blades:new Float32Array(blades),stems:new Float32Array(stems)};
  }
  // The blue, teal, lavender, cream and fuchsia variants share their parent lilies' contours.
  const split=[[626,616],[624,620],[627,627],[623,620]];
  const cell=[0,1,2,3,4,5,6,7,6,8,9,10,11,null,6,0,2,3,12,13,14,15];
  const sheet=i=>Math.floor(cell[i]/4);
  function rect(i){
    const [sx,sy]=split[sheet(i)],q=cell[i]%4;
    return [q%2?sx:0,q>=2?sy:0,q%2?1254-sx:sx,q>=2?1254-sy:sy];
  }
  return {clamp,mix,smooth,random,camera,field,rect,sheet};
})();
