// A periodic, path-free mountain range. Elevations are baked once into the
// same triangles for drawing, collision, blade roots and camera clearance.
(function(W){
  const {sin,cos,abs,floor,hypot,max}=Math;
  // Only world generation draws from this stream. Rendering and gameplay
  // cannot change the next location by consuming unrelated random numbers.
  W.worldRoll=Math.random;
  if(typeof location!=='undefined'){
    const url=new URL(location.href);
    W.newSeed=()=>String(Math.floor(Math.random()*1000000000)).padStart(9,'0');
    W.requestedSeed=(url.searchParams.get('seed')||'').trim().slice(0,48);
    W.seed=W.requestedSeed||W.newSeed();
    let state=2166136261;
    for(const c of W.seed)state=Math.imul(state^c.codePointAt(0),16777619);
    W.worldRoll=()=>{
      state=(Math.imul(state,1664525)+1013904223)>>>0;
      return state/4294967296;
    };
  }
  const size=256,step=8,span=size*step,heights=new Float32Array(size*size);
  const wrap=x=>x-span*floor(x/span+.5);
  const hash=(x,z)=>{
    let n=Math.imul(x,16381)^Math.imul(z,19349663);
    n=Math.imul(n^(n>>>16),0x45d9f3b);
    return ((n^(n>>>15))>>>0)/4294967296;
  };
  const smooth=a=>a*a*(3-2*a);
  function noise(x,z){
    const i=floor(x),j=floor(z),a=smooth(x-i),b=smooth(z-j);
    return (1-b)*((1-a)*hash(i,j)+a*hash(i+1,j))+
      b*((1-a)*hash(i,j+1)+a*hash(i+1,j+1))-.5;
  }
  // Horizontal distances here use four-metre map units. Heights are metres.
  // Vary both sides of each ridge and rotate the spine off the radial axis.
  const heightScale=.5,summits=[];
  // Lake beds use the same triangles as walking and camera collision.
  const waterLevel=-.32;
  const passRoll=W.worldRoll(),turn=Math.floor(W.worldRoll()*4)*Math.PI/2;
  // Rotate the five basins as a group to keep the beaches separate, then
  // vary each site on the terrain grid so the lake beds and water still match.
  const lakes=[
    [16,-88,61,42,.12,'heart'],
    [-158,-74,45,69,-.51,'crescent'],
    [180,-117,52,35,-.85,'twin'],
    [-110,146,72,39,.55,'winding'],
    [130,126,48,70,-.81,'forked']
  ].map(([x,z,w,h,a,shape])=>{
    const jitter=()=>8*(floor(W.worldRoll()*3)-1);
    return [Math.round(x*cos(turn)-z*sin(turn))+jitter(),Math.round(x*sin(turn)+z*cos(turn))+jitter(),w,h,a+turn,shape];
  });
  function shoreline(u,v,shape){
    switch(shape){
      case 'heart':return hypot(u,v+.42*Math.sqrt(abs(u))-.17);
      case 'crescent':return hypot(u-.91*v*v,v);
      case 'twin':return Math.min(hypot((u+.12)/.81,v),hypot((u-.86)/.56,(v-.16)/.86));
      case 'winding':return hypot(u,v+.56*sin(3.8*u));
      case 'forked':return hypot(u,v)/(1+.28*cos(3*Math.atan2(v,u)-.38));
    }
  }
  function lakeBed(x,z){
    let h=0;
    for(const [cx,cz,rx,rz,angle,shape] of lakes){
      const a=x-cx,b=z-cz;
      const u=(a*cos(angle)+b*sin(angle))/rx,v=(b*cos(angle)-a*sin(angle))/rz;
      const d=shoreline(u,v,shape)+.14*noise(x/34,z/37)+.07*noise(x/14,z/15);
      const inset=(1-d)*Math.min(rx,rz);
      if(inset<=-8)continue;
      // Preserve the original beach and a wading shelf before the deep basin.
      const shore=waterLevel*smooth(Math.min(1,(inset+8)/8));
      const shelf=.86*smooth(Math.min(1,max(0,inset/16)));
      const basin=8.14*smooth(Math.min(1,max(0,(inset-9)/20)));
      h=Math.min(h,shore-shelf-basin);
    }
    return h;
  }
  function peak(x,z,height,width,depth,angle,power,lean,edge,crest=0){
    // Lift the largest summits most, keeping lower passes between them.
    const lift=1.5+1.55*smooth(Math.min(1,max(0,(height-225)/124)));
    summits.push({x,z,height:height*lift,width,depth,c:cos(angle),s:sin(angle),power,lean,edge,crest});
  }
  for(let k=1;k<22;k++){
    const a=k*Math.PI/11,r=154+24*sin(3*a)+10*cos(7*a);
    const h=150+170*hash(k,7),w=38+53*hash(k,11),depth=72+37*hash(k,9);
    const angle=a+.94*(hash(k,2)-.5),power=1.55+1.15*hash(k,4);
    peak(sin(a)*r,-cos(a)*r,h,w,depth,angle,power,hash(k,12)-.5,.15+.7*hash(k,8),k%3===1?12+12*hash(k,13):0);
    if(k%4===2){
      // Offset a smaller neighbour to form a saddle and a second horn.
      peak(sin(a)*r+cos(a)*21,-cos(a)*r+sin(a)*21,h*.86,w*.68,depth*.84,angle+.4,1.85,-.27,.72);
    }
  }
  // Distinct silhouettes looking north from spawn.
  peak(0,-160,316,54,91,-.09,2.35,.21,.65);
  peak(-65,-147,272,62,85,-.3,1.85,-.34,.78,17);
  peak(-88,-148,234,50,77,-.58,2.1,.16,.39);
  peak(84,-163,349,43,100,.63,2.22,.12,.53);
  peak(64,-158,304,30,74,.4,2.46,-.14,.72);
  peak(32,-143,182,47,81,.25,1.72,-.23,.28,10);
  // Overlapping, offset shoulders give the front range a long tilted crest
  // on one side of the divide and a sheer drop on the other.
  peak(-19,-164,293,63,77,-.34,1.74,-.32,.45,18);
  peak(-46,-155,276,59,66,.09,1.86,.44,.68,9);
  peak(13,-161,301,51,75,.22,2.3,-.18,.31,10);
  peak(114,-165,289,49,82,.44,1.67,.15,.49,24);
  peak(76,-166,302,53,78,-.15,1.73,-.1,.36,12);
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const x=i*2-256,z=j*2-256,r=hypot(x,z);
    if(r<=78){
      heights[j*size+i]=lakeBed(x*4,z*4);
      continue;
    }
    const u=x+6*noise(x/31,z/31)+1.8*noise(x/10,z/10);
    const v=z+6*noise(z/28,x/28)+1.7*noise(z/9,x/9);
    let base=0;
    for(const m of summits){
      const dx=u-m.x,dz=v-m.z;
      const axis=dx*m.c+dz*m.s;
      // Some summits follow a broken spine, others rise to a single point.
      const offset=Math.max(-m.crest,Math.min(m.crest,axis));
      const along=(dx*m.s-dz*m.c-.19*offset)/m.depth;
      const across=(axis-offset)/m.width+m.lean*along;
      const ridge=hypot(across,along);
      const edge=abs(across)+abs(along)*.87;
      const t=1-(ridge+(edge-ridge)*m.edge);
      // The power curve increases the grade from foothill to summit.
      if(t<=0)continue;
      const crestHeight=m.crest?1-.14*abs(sin(offset*.23))+.08*offset/m.crest:1;
      base=max(base,m.height*crestHeight*(.12*t+.88*t**m.power));
    }
    const rock=17*noise(u/19,v/19)+7*noise(u/7,v/7)+3*noise(u/4,v/4);
    const interior=smooth(Math.min(1,(r-78)/37));
    const border=smooth(Math.min(1,(256-max(abs(x),abs(z)))/35));
    const h=heightScale*max(0,base+rock*Math.min(2.5,base/30))*interior*border;
    // Tilted limestone benches alternate with steep broken walls and gullies.
    const bed=h+.32*x-.16*z+5*noise(x/16,z/16);
    const rib=11*noise(x/5+z/19,z/21)+22*noise(x/15,z/31)
      +16*noise(z/9+x/34,x/24);
    const ledge=3.2*sin(bed*.29)+1.4*sin(bed*.56);
    heights[j*size+i]=h+(rib+ledge)*Math.min(1,h/38)*Math.min(1,max(0,(400-h)/90));
  }
  // Only level the apron. The roof above the highway stays walkable.
  // Each site has headroom across all five lanes and a level approach.
  const choose=options=>options[floor(W.worldRoll()*options.length)];
  const crossings=[[-48,-464,17],[-16,-464,22],[64,-424,14],[80,-424,13],
    [112,-440,16],[120,-432,16],[144,-448,24],[224,-440,15],[240,-432,9]];
  const [px,pz,py]=crossings[floor(passRoll*crossings.length)];
  const pass={x:px,z:pz,y:py,mouth:32,inside:false,traffic:W.worldRoll()*3.2};
  const index=(x,z)=>(z/step+128)*size+x/step+128;
  // Feather the walkable landings into the original grade on every side.
  function landing(x,z,halfX,halfZ,y,margin,back=-Infinity){
    for(let dx=-halfX-margin;dx<=halfX+margin;dx+=step){
      for(let dz=-halfZ-margin;dz<=halfZ+margin;dz+=step){
        const d=hypot(max(0,abs(dx)-halfX),max(0,abs(dz)-halfZ));
        if(dz<back||d>=margin||hypot(x+dx,z+dz)<=312)continue;
        const i=index(x+dx,z+dz);
        heights[i]+=(y-heights[i])*(1-smooth(d/margin));
      }
    }
  }
  landing(pass.x,pass.z+40,8,8,pass.y,24,-16);
  for(let dx=-24;dx<=24;dx+=step){
    const i=index(pass.x+dx,pass.z+24);
    heights[i]=max(heights[i],pass.y+12-max(0,abs(dx)-8)*.35);
  }
  // Choose a different mountainside on each side of the plain each game.
  // Local +z faces downhill. The spring and the shallow basin share the mesh.
  function waterfall(sites,face,height){
    const [x,z]=choose(sites);
    const y=heights[index(x,z)];
    landing(x,z,16,16,y,40);
    // Irregular shoulders narrow toward the spring. Match the existing
    // slope at their outer edge, keeping the central curtain clear.
    for(let dx=-72;dx<=72;dx+=step)for(let dz=-112;dz<=8;dz+=step){
      const i=index(x+dx,z+dz*face);
      const edge=hypot(max(0,abs(dx)-12)/58,(dz+40)/72);
      const weight=1-smooth(Math.min(1,edge));
      const lip=dz<=-24?1:smooth(Math.min(1,max(0,(abs(dx)-14)/16)))*smooth(Math.min(1,(8-dz)/26));
      const crest=y+height+10+9*noise(dx/22,dz/17);
      heights[i]+=max(0,crest-heights[i])*weight*lip;
      if(abs(dx)<=16&&dz<=-24&&dz>=-32)heights[i]=max(heights[i],y+height);
    }
    return {x,y,z,face,height};
  }
  const falls=[
    waterfall([[-128,-368],[-96,-392],[248,-408]].filter(([x])=>abs(x-px)>140),1,56),
    waterfall([[-96,376],[104,416],[184,400]],-1,72)
  ];
  // Mirror the entire range together with its entrances and lake centers.
  if(W.worldRoll()<.5){
    for(let j=0;j<size;j++)for(let i=1;i<size/2;i++){
      const a=j*size+i,b=j*size+size-i;
      [heights[a],heights[b]]=[heights[b],heights[a]];
    }
    for(const lake of lakes)lake[0]*=-1;
    for(const site of [pass,...falls])site.x*=-1;
  }
  // Preserve clear air above the tallest ridge as the terrain changes.
  const flightCeiling=100+Math.ceil(heights.reduce((highest,h)=>max(highest,h),0));
  function at(i,j){return heights[(i&255)+((j&255)<<8)]}
  // Same diagonal as the indexed mesh below, adapted from Diesel Nights.
  function ground(x,z){
    if(pass.inside&&abs(x-pass.x)<80&&z-pass.z<pass.mouth&&z>pass.z-32)return pass.y;
    const u=x/step+128,v=z/step+128,i=floor(u),j=floor(v),a=u-i,b=v-j;
    return a+b<=1?at(i,j)*(1-a-b)+at(i+1,j)*a+at(i,j+1)*b:
      at(i+1,j+1)*(a+b-1)+at(i,j+1)*(1-a)+at(i+1,j)*(1-b);
  }
  function mountains(scene,mat){
    const T=THREE,blocks=[];
    // Bake sunlight and shelter into the shared grid, including wrap seams.
    const exposure=new Float32Array(size*size);
    for(let j=0;j<size;j++)for(let i=0;i<size;i++){
      const h=at(i,j);
      let shadow=0;
      if(h>0)for(let d=8;d<=420;d*=1.28){
        const other=ground(i*step-span/2-.91*d,j*step-span/2+.41*d);
        shadow=max(shadow,(other-h-.85*d)/(8+.13*d));
      }
      exposure[i+j*size]=Math.min(1,shadow);
    }
    // Continue the same world-space beds, tint and baked shelter over the
    // rock meshes where the tunnel and waterfalls meet the terrain.
    W.limestone=function(g,root){
      const pos=g.attributes.position,v=new T.Vector3(),shade=new Float32Array(pos.count);
      root.updateMatrixWorld(true);
      for(let i=0;i<pos.count;i++){
        v.fromBufferAttribute(pos,i).applyMatrix4(root.matrixWorld);
        shade[i]=exposure[index(Math.round(v.x/step)*step,Math.round(v.z/step)*step)];
      }
      g.setAttribute('shelter',new T.BufferAttribute(shade,1));
      return mat;
    };
    for(let j=0;j<256;j+=32)for(let i=0;i<256;i+=32){
      const vertices=[],indices=[],shade=[];
      for(let v=0;v<=32;v++)for(let u=0;u<=32;u++){
        vertices.push((u-16)*step,at(i+u,j+v),(v-16)*step);
        shade.push(exposure[((i+u)&255)+(((j+v)&255)<<8)]);
        const k=v*33+u;
        if(u<32&&v<32)indices.push(k,k+33,k+1,k+1,k+33,k+34);
      }
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      g.setAttribute('shelter',new T.Float32BufferAttribute(shade,1));
      g.setIndex(indices);
      g.computeBoundingSphere();
      const x=(i+16)*step-span/2,z=(j+16)*step-span/2;
      for(let dz=-span;dz<=span;dz+=span)for(let dx=-span;dx<=span;dx+=span){
        const mesh=new T.Mesh(g,mat);
        mesh.position.set(x+dx,0,z+dz);
        blocks.push(mesh);
        scene.add(mesh);
      }
    }
    return p=>{
      for(const m of blocks){
        const dx=p.x-m.position.x,dz=p.z-m.position.z;
        m.visible=dx*dx+dz*dz<(span*.94)**2;
      }
    };
  }
  const clearings=[];
  for(let x=-128;x<=128;x+=8)for(let z=-128;z<=128;z+=8){
    if(hypot(x,z)<42||hypot(x,z)>141)continue;
    let dry=true;
    for(let a=-24;a<=24&&dry;a+=8)for(let b=-24;b<=24;b+=8)if(ground(x+a,z+b)!==0)dry=false;
    if(dry)clearings.push({x,z});
  }
  const spawn=choose(clearings);
  const starter=choose(Array.from({length:64},(_,i)=>({
    x:spawn.x+18*Math.sin(i*Math.PI/32),z:spawn.z+18*Math.cos(i*Math.PI/32)
  })).filter(({x,z})=>[-4,0,4].every(dx=>[-4,0,4].every(dz=>ground(x+dx,z+dz)===0))));
  Object.assign(W,{spawn,starter,treeScale:1.07,treeHeight:14*1.07,pass,falls,ground,wrap,heights,mountains,step,span,flightCeiling,heightScale,lakes,waterLevel});
})(window.Enoch={});

;
(function (W) {
  const T = THREE;
  const random = seed => () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  function noiseMap() {
    const rng = random(75204), data = new Uint8Array(256 * 256 * 4);
    for (let i = 0; i < data.length; i++) data[i] = rng() * 256;
    const t = new T.DataTexture(data, 256, 256, T.RGBAFormat);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.magFilter = t.minFilter = T.LinearFilter;
    t.needsUpdate = true;
    return t;
  }
  const elevation=new T.DataTexture(W.heights,256,256,T.RedFormat,T.FloatType);
  elevation.needsUpdate=true;
  const uniforms = { daylight:{value:new T.Vector3(1,1,1)}, cellSize:{value:W.step},elevation:{value:elevation},feet:{value:new T.Vector3()},seconds: { value: 0 }, grain: { value: noiseMap() } };
  const field = `
    uniform sampler2D grain;
    uniform vec3 feet;
    uniform vec3 daylight;
    uniform sampler2D treeShade;
    float shade(vec2 point){
      vec2 d=point-feet.xz;
      float trees=texture2D(treeShade,point/${W.span.toFixed(1)}+.5).r;
      return (1.-trees)*(1.-.52*exp(-6.*dot(d,d))-.22*exp(-3.4*dot(d-vec2(.28,.31),d-vec2(.28,.31))));
    }
    uniform float seconds;
    varying vec3 tint;
    vec3 meadow(vec2 p) {
      vec2 uv = p / 512.;
      vec3 wide = texture2D(grain,uv+vec2(.67,.35)).rgb;
      vec3 fine = texture2D(grain,uv*9.).rgb;
      float warmth = smoothstep(.24,.87,wide.r*.53+fine.g*.26+wide.b*.21);
      float sun = smoothstep(.26,.76,wide.g*.56+wide.b*.32+fine.r*.12);
      vec3 shade = mix(vec3(.10,.395,.29),vec3(.41,.59,.22),warmth);
      vec3 bright = mix(vec3(.33,.66,.18),vec3(.76,.806,.245),warmth);
      return mix(shade,bright,.16+.84*sun);
    }
    float gust(vec2 p) {
      vec2 uv = p/512.;
      return texture2D(grain,vec2(uv.x*2.-seconds*.004,uv.y*4.-seconds*.002)).r;
    }
    vec3 mist(vec3 color,float d) {
      float air = 1.-exp(-d*.00135);
      return mix(color,vec3(.76,.88,.956),air*.74+air*air*.26);
    }
  `;
  const colorFragment = 'uniform vec3 daylight; varying vec3 tint; void main(){ gl_FragColor=vec4(tint*daylight,1.); }';
  function terrain(scene,appleTrees,spruces) {
    const mat = new T.ShaderMaterial({ uniforms,
      vertexShader: `
        attribute float shelter;
        varying vec3 surface;
        varying float shadow;
        void main(){
          shadow=shelter;
          surface=(modelMatrix*vec4(position,1.)).xyz;
          gl_Position=projectionMatrix*viewMatrix*vec4(surface,1.);
        }`,
      fragmentShader: field + `
        varying vec3 surface;
        varying float shadow;
        void main(){
          vec2 coords=surface.xz;
          // Cut through just the front face within the stone arch.
          vec3 mouth=surface-vec3(${W.pass.x}.0,${W.pass.y}.0,${W.pass.z+W.pass.mouth}.0);
          if(abs(mouth.x)<3.1&&mouth.z<0.&&mouth.z> -8.&&mouth.y<4.7)discard;
          float dist=distance(surface,cameraPosition);
          vec3 normal=normalize(cross(dFdx(surface),dFdy(surface)));
          float light=dot(normal,normalize(vec3(-.84,.59,.21)));
          vec3 n=texture2D(grain,coords/1536.).rgb;
          vec3 chips=texture2D(grain,(coords+surface.y*vec2(.4,.8))/280.).rgb;

          vec3 c=meadow(coords);
          vec2 p=coords/512.;
          float paint=texture2D(grain,vec2(p.x*420.,p.y*980.)+n.r*.005).r-.5;
          c+=((n.r-.5)*vec3(.104,.085,.045)+paint*vec3(.082,.067,.03))*(1.-smoothstep(25.,90.,dist));
          c*=mix(.63,1.,smoothstep(4.,24.,dist));
          c+=smoothstep(.52,.86,gust(coords))*vec3(.072,.061,.027);
          // Blend fine flecks into broader patches across the distant plain.
          vec3 pasture=texture2D(grain,coords/8192.).rgb;
          c=mix(c,mix(vec3(.19,.54,.31),vec3(.66,.77,.28),pasture.g),smoothstep(38.,190.,dist)*.9);
          float altitude=surface.y;
          vec3 grass=c*clamp(.7+.52*light,.44,1.21);
          // Dipping sedimentary beds run across the whole face. Cross joints
          // break them into pale sunlit steps and blue-grey recesses.
          float bed=altitude+.18*coords.x-.105*coords.y+11.*sin(coords.x*.018)+5.*(n.r-.5)+12.*(pasture.r-.5);
          float axis=coords.x*.82+coords.y*.61+.23*altitude;
          vec3 bands=texture2D(grain,vec2(axis/10240.,bed/1080.)).rgb;
          vec3 plates=texture2D(grain,vec2(axis/2700.,bed/6030.)).rgb;
          float crack=abs(fract(bed*.061+.24*bands.b+.16*plates.r+.21*sin(bed*.2))-.5);
          float lip=1.-smoothstep(.008,.083+fwidth(bed)*.02,crack);
          float sun=smoothstep(-.23,.94,light+.28*(plates.b-.5))*(1.-.86*shadow);
          vec3 stone=mix(vec3(.115,.17,.245),vec3(.73,.704,.62),sun);
          stone*=.78+.24*bands.r+.14*plates.g+.08*n.b-.18*lip;
          stone+=vec3(.075,.046,.016)*(bands.b-.45)+.045*(chips.r-.5)+paint*.04;
          float drift=65.*(plates.b-.5)+28.*(n.g-.5)+8.*(chips.r-.5);
          float snowline=altitude+drift+120.*normal.y+33.*shadow+20.*bands.r;
          float cover=smoothstep(253.,268.,snowline)*smoothstep(.075,.3,normal.y+.24*(plates.r-.45));
          vec3 snow=mix(vec3(.52,.67,.84),vec3(1.,.995,.96),sun);
          stone=mix(stone,snow,cover);
          vec3 land=mix(grass,stone,smoothstep(0.,.24,altitude));
          vec3 sand=mix(vec3(.84,.682,.461),vec3(1.,.91,.728),.24+.43*n.b+.26*chips.g);
          sand+=.08*paint+.026*sin(coords.x*1.6+coords.y*2.+9.*n.r);
          sand*=1.-.2*smoothstep(.19,.34,-altitude+.034*(n.b-.5));
          float depth=${W.waterLevel.toFixed(3)}-altitude;
          if(depth>0.){
            // Tint the sand under the clear surface and project rippling light onto it.
            vec3 blue=mix(vec3(.20,.80,.74),vec3(.025,.34,.46),smoothstep(.0,8.,depth));
            sand=mix(sand,blue*(.84+.26*chips.g+.12*n.b),1.-exp(-1.32*depth));
            vec2 q=coords*3.+1.6*n.rg;
            q+=.57*sin(q.yx*1.45+seconds*.75);
            float rays=abs(sin(q.x+.6*seconds)+sin(q.y-.43*seconds)+.53*sin(q.x+q.y));
            sand+=vec3(.21,.26,.22)*(1.-smoothstep(.0,.26,rays))*smoothstep(.0,.22,depth)
              *exp(-.24*depth)*(1.-smoothstep(6.,26.,dist));
          }
          land=mix(land,sand,smoothstep(.001,.045,-altitude));
          land*=shade(coords);
          vec3 sky=vec3(.855,.947,.98);
          gl_FragColor=vec4(daylight*mix(mist(land,dist*mix(1.,.54,smoothstep(0.,72.,altitude))),sky,smoothstep(1120.,1680.,dist)),1.);
        }`
    });
    const mountains=W.mountains(scene,mat),spruce=W.spruce(scene,appleTrees,spruces);
    W.water(scene);
    return p=>{mountains(p);spruce(p)};
  }
  Object.assign(W,{ random, uniforms, terrain, field, colorFragment });
})(Enoch);

;
// Spruce grow in loose stands on the level grass, away from rock.
(function(W){
  W.spruce=function(scene,appleTrees=[],spruces=[]){
    const T=THREE,rng=W.random(Math.floor(W.worldRoll()*4294967296)),vertices=[],tones=[],groups=new Map();
    // Staggered tips give the overlapping boughs an uneven silhouette.
    function crown(base,tip,radius,shade,phase){
      const sides=16;
      function rim(i){
        const a=i*Math.PI*2/sides+phase,r=radius*(i%2?.75:1);
        return [r*Math.sin(a),base+(i%2?.052:0)+.013*Math.sin(3*a),r*Math.cos(a)];
      }
      for(let i=0;i<sides;i++){
        const light=shade*(.84+.22*Math.cos(i*Math.PI/8+phase)+.055*(i%2));
        vertices.push(...rim(i),...rim(i+1),0,tip,0);
        tones.push(light*.84,light,1.42*light);
      }
    }
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4,b=a+Math.PI/4;
      const foot=t=>[.019*Math.sin(t),-.03,.019*Math.cos(t)];
      const top=t=>[.011*Math.sin(t),.55,.011*Math.cos(t)];
      vertices.push(...foot(a),...foot(b),...top(a),...top(a),...foot(b),...top(b));
      tones.push(-.7,-.7,-1,-1,-.7,-1);
    }
    crown(.135,.54,.176,.87,0);
    crown(.26,.65,.166,.91,.42);
    crown(.4,.77,.142,.95,.1);
    crown(.54,.88,.113,1,.54);
    crown(.695,1,.082,1.1,.17);
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    geometry.setAttribute('tone',new T.Float32BufferAttribute(tones,1));
    W.uniforms.hollow={value:new T.Vector2(4096,4096)};
    const material=new T.ShaderMaterial({side:T.DoubleSide,uniforms:W.uniforms,
      vertexShader:`
        attribute float tone;
        uniform vec2 hollow;
        varying vec3 tint;
        void main(){
          vec4 world=modelMatrix*instanceMatrix*vec4(position,1.);
          // The elf home uses exactly the same foliage as its neighbours.
          // Lift only the trunk out of the hollow room below the needles.
          if(tone<0. && distance(world.xz,hollow)<.55)world.y=max(world.y,2.55);
          vec3 needles=tone<0.?vec3(.34,.195,.107)*(-tone):instanceColor*tone;
          vec3 normal=normalize(mat3(instanceMatrix)*position);
          needles*=.94+.24*dot(normal,normalize(vec3(-.9,.35,.42)));
          float haze=1.-exp(-.00084*distance(cameraPosition,world.xyz));
          tint=mix(needles,vec3(.65,.795,.884),haze);
          gl_Position=projectionMatrix*viewMatrix*world;
        }`,
      fragmentShader:W.colorFragment
    });
    const matrix=new T.Matrix4(),color=new T.Color();
    const shadows=new Uint8Array(1024*1024);
    const cell=W.span/1024;
    function shadeTree(x,z,h,erase=false){
      // Bake soft, offset shade into the same map for blades and soil.
      const u=(x+W.span/2)/cell,v=(z+W.span/2)/cell;
      for(let b=Math.floor(v)-5;b<=v+4;b++)for(let a=Math.floor(u)-4;a<=u+7;a++){
        const dx=(a+.5-u)*cell/h,dz=(b+.5-v)*cell/h;
        const d=((dx-.18)*.91-dz*.41)**2/.105+((dx-.18)*.41+dz*.91)**2/.047;
        const k=(a&1023)+((b&1023)<<10);
        if(d<1)shadows[k]=erase?0:Math.max(shadows[k],Math.round(135*(1-d)));
      }
    }
    for(const {x,z} of appleTrees)shadeTree(x,z,W.treeHeight);
    for(let i=0;i<25200;i++){
      const cx=(rng()-.5)*W.span,cz=(rng()-.5)*W.span;
      const count=1+Math.floor(rng()**3*4);
      for(let j=0;j<count;j++){
        const x=W.wrap(cx+28*(rng()-.5)),z=W.wrap(cz+28*(rng()-.5));
        if(Math.hypot(x-W.spawn.x,z-W.spawn.z)<16||Math.hypot(x,z)<16||W.ground(x,z)!==0)continue;
        // Keep the entire trunk and crown off the slopes and beaches.
        if(W.ground(x-4,z-4)||W.ground(x+4,z-4)||W.ground(x-4,z+4)||W.ground(x+4,z+4))continue;
        const h=W.treeHeight,width=h*(.88+.23*rng());
        if(appleTrees.some(t=>(x-t.x)**2+(z-t.z)**2<25))continue;
        const bx=Math.floor(x/128)*128,bz=Math.floor(z/128)*128,key=bx+','+bz;
        if(!groups.has(key))groups.set(key,{bx,bz,trees:[]});
        const tree={x,z,h,width};
        groups.get(key).trees.push(tree);
        spruces.push(tree);
        shadeTree(x,z,h);
      }
    }
    const map=new T.DataTexture(shadows,1024,1024,T.RedFormat);
    map.minFilter=map.magFilter=T.LinearFilter;
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.needsUpdate=true;
    W.uniforms.treeShade={value:map};
    // Repair just the lost shadow, restoring any overlap with its neighbours.
    function clearShade(tree,nearby){
      shadeTree(tree.x,tree.z,W.treeHeight,true);
      for(const t of nearby)if(!t.felled)shadeTree(t.x,t.z,W.treeHeight);
      map.needsUpdate=true;
    }
    for(const tree of appleTrees)tree.clearShade=clearShade;
    const grove=[];
    for(const {bx,bz,trees} of groups.values()){
      const patch=new T.InstancedMesh(geometry,material,trees.length);
      trees.forEach((tree,i)=>{
        const {x,z,h,width}=tree;
        tree.mesh=patch;tree.slot=i;tree.clearShade=clearShade;
        matrix.makeRotationY(rng()*6.28).scale({x:width,y:h,z:width});
        matrix.setPosition(x-bx,0,z-bz);
        patch.setMatrixAt(i,matrix);
        patch.setColorAt(i,color.setRGB(.045+rng()*.08,.17+rng()*.13,.15+rng()*.095));
      });
      patch.position.set(bx,0,bz);
      patch.computeBoundingSphere();
      scene.add(patch);
      grove.push({patch,bx,bz});
    }
    return p=>{
      for(const {patch,bx,bz} of grove){
        patch.position.x=p.x+W.wrap(bx+64-p.x)-64;
        patch.position.z=p.z+W.wrap(bz+64-p.z)-64;
      }
    };
  };
})(Enoch);

;
// A single surface follows the lake beds. Depth is measured from their
// actual triangle vertices so even shallow water meets the sand exactly.
(function(W){
  W.water=function(scene){
    const T=THREE,positions=[],depths=[];
    const {ground,step,waterLevel}=W;
    function triangle(a,b,c){
      if(Math.min(a[2],b[2],c[2])>=waterLevel)return;
      for(const [x,z,y] of [a,b,c]){
        positions.push(x,waterLevel,z);
        depths.push(waterLevel-y);
      }
    }
    for(let z=-320;z<320;z+=step)for(let x=-320;x<320;x+=step){
      const a=[x,z,ground(x,z)],b=[x+step,z,ground(x+step,z)];
      const c=[x,z+step,ground(x,z+step)],d=[x+step,z+step,ground(x+step,z+step)];
      triangle(a,c,b);triangle(b,c,d);
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geometry.setAttribute('depth',new T.Float32BufferAttribute(depths,1));
    W.uniforms.wake={value:new T.Vector3()};
    const material=new T.ShaderMaterial({
      uniforms:W.uniforms,transparent:true,depthWrite:false,
      vertexShader:`
        attribute float depth;
        varying float waterDepth;
        varying vec3 point;
        void main(){
          point=position;
          waterDepth=depth;
          gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
        }`,
      fragmentShader:W.field+`
        uniform sampler2D elevation;
        uniform vec3 wake;
        varying float waterDepth;
        varying vec3 point;
        void main(){
          if(waterDepth<=0.)discard;
          vec2 p=point.xz;
          vec3 view=normalize(cameraPosition-point);
          float distanceToEye=distance(cameraPosition,point);
          vec2 swell=texture2D(grain,p/vec2(590.,210.)+seconds*vec2(.006,-.004)).rg-.5;
          vec2 ripple=texture2D(grain,p/vec2(195.,75.)+seconds*vec2(-.008,.009)+swell*.008).rg-.5;
          vec3 normal=normalize(vec3(.095*swell.x+.045*ripple.x,1.,.11*swell.y+.085*ripple.y));
          vec3 ray=reflect(-view,normal);
          // Trace the surrounding ridges against the precomputed terrain map.
          float horizon=-1000.;
          for(int i=0;i<16;i++){
            float t=135.+float(i)*51.;
            vec2 uv=(p+ray.xz*t)/${W.span.toFixed(1)}+.5+.5/256.;
            horizon=max(horizon,texture2D(elevation,uv).r-ray.y*t);
          }
          vec3 reflected=mix(vec3(.66,.88,1.),vec3(.23,.44,.55),smoothstep(-24.,30.,horizon));
          float d=waterDepth+.045*swell.x;
          vec3 lake=mix(vec3(.74,.835,.655),vec3(.135,.755,.727),smoothstep(.0,.25,d));
          lake=mix(lake,vec3(.032,.43,.55),smoothstep(.21,.86,d));
          lake=mix(lake,vec3(.014,.235,.365),smoothstep(1.2,8.5,d));
          // Clear overhead, reflective at the horizon. Keep the swimmer and bed visible.
          float fresnel=pow(1.-clamp(dot(normal,view),0.,1.),3.);
          lake=mix(lake,reflected,.13+.63*fresnel);
          float opacity=.13+.10*smoothstep(.0,4.,d)+.57*fresnel;
          lake+=.035*swell.x+.028*ripple.x;
          float wash=.016+.015*sin(seconds*2.+5.*swell.y+p.x*.42);
          float foam=1.-smoothstep(.0,.028,abs(d-wash));
          lake+=vec3(.21,.19,.16)*foam;
          opacity+=.24*foam;
          lake+=vec3(.42,.43,.41)*smoothstep(.38,.48,ripple.y)*smoothstep(.12,.47,swell.y);
          lake*=shade(p);
          if(wake.z>0.){
            vec2 local=p-feet.xz;
            float behind=max(0.,-dot(local,wake.xy));
            float rings=length(local+wake.xy*.32)+.12*swell.x+.034*ripple.y-.22*behind;
            float crest=pow(.5+.5*cos(19.*rings-6.*seconds),5.);
            float trail=1.-smoothstep(.33,1.28+.62*length(wake.xy),rings);
            lake=mix(lake,vec3(.79,.985,1.),crest*trail*(.64+.34*swell.y));
            opacity+=.38*crest*trail;
          }
          gl_FragColor=vec4(daylight*mist(lake,distanceToEye),min(1.,opacity));
        }`
    });
    const surface=new T.Mesh(geometry,material);
    surface.name='Lakes';
    scene.add(surface);
  };
})(Enoch);

;
(function(W){
  // Sleep advances sunlight and the watch together. Survival timers use play time.
  let skipped=0;
  W.night=now=>{const phase=(now+skipped+400)%1200;return phase>=900||phase<300};
  W.sleep=now=>{skipped+=(1550-(now+skipped+400)%1200)%1200};
  W.clockText=function(seconds){
    seconds+=skipped;
    const minutes=Math.floor(480+seconds*1.2+1e-7);
    const hour=Math.floor(minutes/60)%24;
    return 'Day '+(1+Math.floor(minutes/1440))+'  ·  '+(hour%12||12)+':'+String(minutes%60).padStart(2,'0')+(hour>=12?' PM':' AM');
  };
  // The sky follows view direction, so walking across the grass never hits a wall.
  W.sky=function(scene){
    const T=THREE;
    const fill=new T.HemisphereLight(0xfffaff,0xa7b7bc,1.66);
    const sun=new T.DirectionalLight(0xfff2d2,2.18);scene.add(fill,sun);
    const night=new T.Color(0x98bbff),day=new T.Color(0xfff2d2),amber=new T.Color(0xff995e);
    const path=new T.Vector3();
    W.uniforms.sunRay={value:path};
    const mat=new T.ShaderMaterial({
      uniforms:W.uniforms,depthWrite:false,side:T.BackSide,
      vertexShader:`
        varying vec3 ray;
        void main(){
          ray=position;
          vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
          gl_Position=clip.xyww;
        }`,
      fragmentShader:`
        varying vec3 ray;
        uniform sampler2D grain;
        uniform float seconds;
        uniform vec3 sunRay;
        float noise(vec2 p){
          vec2 f=fract(p);
          return texture2D(grain,(floor(p)+f*f*(3.-2.*f)+.5)/256.).g;
        }
        float billow(vec2 p){
          return noise(p)*.52+noise(p*2.1)*.27+noise(p*4.4)*.13+
            noise(p*9.1)*.06+noise(p*18.4)*.028;
        }
        void main(){
          vec3 dir=normalize(ray);
          float h=max(.0,dir.y);
          vec3 sky=mix(vec3(.87,.955,.979),vec3(.27,.704,.963),1.-exp(-5.*h));
          sky=mix(sky,vec3(.066,.349,.74),smoothstep(.13,1.,h));
          float daylight=smoothstep(-.16,.22,sunRay.y);
          float dusk=1.-smoothstep(0.,.3,abs(sunRay.y));
          float light=max(0.,dot(dir,sunRay));
          float moon=max(0.,dot(dir,-sunRay));
          vec3 dark=mix(vec3(.105,.162,.29),vec3(.013,.025,.09),smoothstep(0.,.55,h));
          vec2 stars=dir.xz*171./(h+.75);
          float seed=texture2D(grain,(floor(stars)+.5)/256.).r;
          float star=(1.-smoothstep(.015,.14,length(fract(stars)-.5)))*step(.985,seed);
          dark+=smoothstep(.055,.42,h)*star*(.68+.25*sin(9.*seed+seconds*1.5));
          dark+=vec3(.62,.79,1.)*(.26*pow(moon,65.)+.86*smoothstep(.9986,.9989,moon));
          sky=mix(dark,sky,daylight);
          sky=mix(sky,vec3(1.,.45,.23),dusk*exp(-3.7*h)*(.55+.45*light));
          sky+=vec3(1.,.85,.64)*smoothstep(.9983,.9987,light);
          sky+=vec3(.75,.53,.26)*(.23*pow(light,7.)+.49*pow(light,145.)+1.6*pow(light,1550.));
          if(h>.009){
            vec2 p=dir.xz*2.1/(h+.025)+vec2(.9-seconds*.013,1.8);
            float vapor=billow(p);
            float shade=billow(p+vec2(.085,-.1));
            float edge=smoothstep(.49,.665,vapor);
            float bright=clamp(.86+3.5*(vapor-shade)-.6*edge,0.,1.);
            vec3 cloud=mix(vec3(.73,.83,.94),vec3(1.,.996,.965),bright);
            cloud=mix(vec3(.09,.12,.225),cloud,daylight);
            cloud=mix(cloud,vec3(.94,.43,.38),dusk*.58);
            sky=mix(sky,cloud,smoothstep(.49,.6,vapor)*smoothstep(.009,.13,h)*.95);
          }
          gl_FragColor=vec4(sky,1.);
        }`
    });
    const sky=new T.Mesh(new T.BoxGeometry(2,2,2),mat);
    sky.frustumCulled=false;
    sky.renderOrder=2;
    scene.add(sky);
    return seconds=>{
      const a=((seconds+skipped)/1200+2/24)*2*Math.PI;
      path.set(-Math.cos(a),Math.sin(a),-.48).normalize();
      const light=T.MathUtils.smoothstep(path.y,-.16,.22);
      const dusk=1-T.MathUtils.smoothstep(Math.abs(path.y),0,.3);
      W.uniforms.daylight.value.set(.29+.71*light,.38+.62*light-.17*dusk,.62+.38*light-.22*dusk);
      fill.intensity=.58+1.08*light;fill.color.copy(night).lerp(day,light);
      sun.color.copy(night).lerp(day,light).lerp(amber,dusk*.84);
      sun.intensity=.45+1.73*light;
      sun.position.copy(path).multiplyScalar(path.y<0?-12:12);
    };
  }
})(Enoch);

;
(function(W){
  const T=THREE;
  function grass(scene) {
    // A shared patch of batched blades keeps software WebGL fast as well.
    const rng=W.random(1478), seeds=[], vertices=[], indices=[];
    const blade=[-.5,0,0,.5,0,0,-.34,.55,0,.34,.55,0,0,1,0];
    for(let i=0;i<3200;i++) {
      const seed=[rng()*8,rng()*8,rng(),rng()];
      for(let j=0;j<5;j++)seeds.push(...seed);
      vertices.push(...blade);
      for(const index of [0,1,2,2,1,3,2,3,4])indices.push(i*5+index);
    }
    const position=new T.Float32BufferAttribute(vertices,3);
    const seed=new T.Float32BufferAttribute(seeds,4);
    const shapes=[3200,1500,520].map(count=>{
      const shape=new T.BufferGeometry();
      shape.setAttribute('position',position);
      shape.setAttribute('seed',seed);
      shape.setIndex(indices.slice(0,count*9));
      shape.boundingSphere=new T.Sphere(new T.Vector3(4,.3,4),6.5);
      return shape;
    });
    // Larger patches use one camera-facing triangle per clump, sharing the
    // near geometry's seed and position buffers.
    function distantShape(count){
      const shape=new T.BufferGeometry(),faces=[];
      for(let i=0;i<count;i++)faces.push(i*5,i*5+1,i*5+4);
      shape.setAttribute('position',position);
      shape.setAttribute('seed',seed);
      shape.setIndex(faces);
      shape.boundingSphere=shapes[0].boundingSphere;
      shapes.push(shape);
      return shape;
    }
    const middle=distantShape(960),far=distantShape(520);
    W.uniforms.hollow??={value:new T.Vector2(4096,4096)};
    W.uniforms.fallen={value:0};
    const mat=new T.ShaderMaterial({side:T.DoubleSide, uniforms:W.uniforms,
      vertexShader: W.field+`
        attribute vec4 seed;
        uniform sampler2D elevation;
        uniform float cellSize,fallen;
        uniform vec2 hollow;
        float sampleHeight(vec2 cell){
          return texture2D(elevation,fract((cell+.5)/256.)).r;
        }
        float root(vec2 p){
          vec2 grid=p/cellSize+128.,cell=floor(grid),f=fract(grid);
          if(f.x+f.y>1.){
            cell+=1.;
            f=1.-f;
            return sampleHeight(cell)*(1.-f.x-f.y)+sampleHeight(cell-vec2(1,0))*f.x+sampleHeight(cell-vec2(0,1))*f.y;
          }
          return sampleHeight(cell)*(1.-f.x-f.y)+sampleHeight(cell+vec2(1,0))*f.x+sampleHeight(cell+vec2(0,1))*f.y;
        }

        void main(){
          vec3 p=(modelMatrix*vec4(seed.x,0.,seed.y,1.)).xyz;
          float d=distance(p.xz,cameraPosition.xz);
          float scale=modelMatrix[0].x;
          float nearFade=smoothstep(18.,31.,d);
          float midFade=smoothstep(58.,92.,d);
          float fade=scale<2.?1.-nearFade:scale<5.?nearFade-midFade:midFade*(1.-smoothstep(155.,248.,d));
          if(fade<=0.){
            gl_Position=vec4(2.,2.,2.,1.);
            return;
          }
          float h=position.y;
          float wave=gust(p.xz);
          float a=seed.z*50.;
          vec2 side=vec2(cos(a),sin(a));
          if(scale>1.)side=normalize(vec2(cameraPosition.z-p.z,p.x-cameraPosition.x));
          float size=(.17+seed.w*.35)*(.68+.45*wave);
          size*=smoothstep(2.45,3.1,distance(p.xz,hollow));
          if(fallen>0.)size*=mix(.12,1.,smoothstep(.9,1.45,distance(p.xz,feet.xz)));
          tint=meadow(p.xz)*(.49+.65*h+.17*seed.z);
          tint+=vec3(.26,.185,.04)*h*(.22+wave);
          tint=mist(mix(tint,meadow(p.xz),smoothstep(15.,230.,d)*.74),d);
          p.y=root(p.xz);
          // Keep the rock faces bare, starting at the foot of each slope.
          size*=(1.-smoothstep(.0,.18,p.y))*smoothstep(-.042,-.001,p.y);
          tint*=shade(p.xz);
          p.y-=.04;
          size*=fade;
          p.y+=h*size;
          float width=scale<2.?.036+seed.z*.04+d*.003:(.055+d*.007)*(.8+.45*seed.z);
          p.xz+=side*position.x*width;
          p.xz+=size*h*h*(vec2(side.y,-side.x)*.45+vec2(.65*wave+.12*sin(a+3.*seconds),.12));
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        }`,fragmentShader:W.colorFragment});
    // Move patches in whole tiles. Their outer edges stay beyond the fade,
    // so moving the camera never shifts the roots of visible grass.
    function layer(scale,shape){
      const pool=[],width=8*scale;
      for(let i=0;i<81;i++){
        const mesh=new T.Mesh(shape||shapes[0],mat);
        mesh.scale.set(scale,1,scale);
        scene.add(mesh);pool.push(mesh);
      }
      let lastX,lastZ;
      return p=>{
        const a=Math.floor(p.x/width),b=Math.floor(p.z/width);
        if(a===lastX&&b===lastZ)return;
        lastX=a;lastZ=b;
        let n=0;
        for(let j=b-4;j<=b+4;j++)for(let i=a-4;i<=a+4;i++){
          const mesh=pool[n++],dist=Math.hypot(i-a,j-b);
          if(!shape)mesh.geometry=shapes[dist<=1.5?0:dist<=2.9?1:2];
          const altitude=W.ground((i+.5)*width,(j+.5)*width);
          mesh.position.set(i*width,altitude,j*width);
          mesh.visible=altitude<width*1.1;
          mesh.frustumCulled=altitude<1;
        }
      };
    }
    const layers=[layer(1),layer(3,middle),layer(8,far)];
    let density=1;
    return (p,detail)=>{
      if(detail!==density){
        density=detail;
        for(const shape of shapes){
          const stride=shape===middle||shape===far?3:9;
          shape.setDrawRange(0,stride*Math.floor(shape.index.count/stride*density));
        }
      }
      for(const update of layers)update(p);
    };
  }
  W.grass=grass;
})(Enoch);

;
// Golden ground clusters and shaggy white mushrooms growing out of bark.
(function(W){
  const T=THREE;
  function goldenModel(single=false){
    // All three shoots share one draw call. Heights are in metres.
    const positions=[],colors=[],indices=[];
    const cluster=single?[[0,0,1.22,.05]]:[[0,0,1.025,.05],[.31,.19,.65,.17],[-.31,.21,.56,-.2]];
    for(const [x,z,h,lean] of cluster){
      // Sweep each profile from its base to its tip, with a continuous seam.
      function sweep(profile,sides,cap){
        let previous;
        for(const [radius,y,rgb] of profile){
          const start=positions.length/3,c=new T.Color(rgb);
          for(let i=0;i<sides;i++){
            const a=2*Math.PI*i/sides,dx=Math.sin(a),dz=Math.cos(a);
            const wave=Math.sin(3*a+h*5)+.55*Math.sin(5*a);
            const r=radius*(1+.025*wave);
            const bend=cap?1:Math.sin(2*y);
            const tilt=cap?r*(.05*wave-lean*dx+.045*dz):0;
            positions.push(x+h*(r*dx+lean*bend*bend),h*(y+tilt),z+h*(r*dz-.04*bend));
            // Alternating ridges under the brim give way to fine streaks on top.
            const shade=cap&&y<.76?(i%2?.5:1):1+.04*wave-.055*(i%2);
            colors.push(c.r*shade,c.g*shade,c.b*shade);
            if(previous!==undefined){
              const j=(i+1)%sides;
              indices.push(previous+i,previous+j,start+i,start+i,previous+j,start+j);
            }
          }
          previous=start;
        }
      }
      // Taper the ivory stem, then flare a delicate skirt below the cap.
      sweep([[.086,-.01,0xaa8354],[.08,.09,0xf1d699],[.052,.39,0xfff4d5],
        [.045,.55,0xfff9df],[.092,.53,0x98705b],[.094,.55,0xffedca],
        [.049,.615,0xe3c8a8],[.043,.78,0x997559]],12,false);
      // Dark gills, pale rolled edge and a honey cap with a raised amber centre.
      sweep([[0,.75,0x55362c],[.15,.71,0x865444],[.305,.714,0xbd865d],
        [.337,.743,0xe4b46f],[.343,.766,0xffe3a3],[.32,.798,0xffd17b],
        [.246,.863,0xf2af49],[.145,.916,0xdf8b25],[.078,.956,0xc96a16],
        [.039,.989,0xac5016],[0,1,0x9b4316]],32,true);
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    geometry.setIndex(indices);
    geometry.computeVertexNormals();
    return geometry;
  }
  function maneModel(){
    const positions=[],colors=[],indices=[],rand=W.random(538);
    // Overlapping lobes shade each other. Rows of fine tapered teeth grow
    // out from each lobe, then hang down in front of the trunk.
    function lobe(x,y,z,r){
      const ball=new T.SphereGeometry(r,14,9);
      const base=positions.length/3;
      for(const i of ball.index.array)indices.push(base+i);
      const points=ball.attributes.position;
      for(let i=0;i<points.count;i++){
        positions.push(x+points.getX(i),y+.94*points.getY(i),z+points.getZ(i));
        const light=.85+.15*points.getY(i)/r;
        colors.push(light,light*.96,light*.82);
      }
      for(let row=0;row<4;row++){
        const n=16+row*3;
        for(let i=0;i<n;i++){
          const angle=(i+rand()*.6)*4.8/n-2.4;
          const dx=Math.sin(angle),dz=Math.cos(angle);
          const v=.87-.32*row-.24*rand();
          const d=r*Math.sqrt(1-v*v),top=y+r*v;
          const length=r*(.46+.48*rand()+.16*row);
          const start=positions.length/3,light=1-.04*row+.04*rand();
          // Start within the tuft and bend over into a hanging point.
          positions.push(x+dx*(d-.28*r),top+.12*r,z+dz*(d-.28*r));
          colors.push(1,.98,.94);
          const width=(.095+.06*rand())*r;
          for(let k=0;k<5;k++){
            const a=k*Math.PI*.4;
            positions.push(x+dx*(d+.08*r)+width*Math.sin(a),top-.16*r,z+dz*(d+.08*r)+width*Math.cos(a));
            colors.push(light,.97*light,.9*light);
            const u=start+1+k,w=start+1+(k+1)%5;
            indices.push(start,u,w,u,start+6,w);
          }
          positions.push(x+dx*(d+.19*r),top-length,z+dz*(d+.19*r));
          colors.push(.93,.84,.64);
        }
      }
    }
    lobe(-.21,0,-.05,.19);
    lobe(.19,-.015,-.045,.2);
    lobe(-.035,-.08,.12,.19);
    lobe(.025,.143,.018,.235);
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }

  function draw(pool,random){
    const i=Math.floor(random()*pool.length),tree=pool[i];
    pool[i]=pool[pool.length-1];
    pool.pop();
    return tree;
  }
  // Both the golden mushrooms and chicken of the woods keep a starter patch.
  W.mushroomSites=function(trees,spruces,random=W.worldRoll,limit=25){
    const nearby=t=>Math.hypot(t.x,t.z)<300&&!t.elfHome&&!t.hasShelf;
    const hosts=[trees[0]],apples=trees.slice(1).filter(nearby),evergreens=spruces.filter(nearby);
    while(hosts.length<limit&&(apples.length||evergreens.length)){
      const pool=apples.length&&(hosts.length<9||!evergreens.length)?apples:evergreens;
      hosts.push(draw(pool,random));
    }
    return hosts;
  };

  W.mushroomPatches=function(scene,trees){
    const material=new T.MeshLambertMaterial({vertexColors:true}),matrix=new T.Matrix4();
    const golden=new T.InstancedMesh(goldenModel(),material,50);
    const mane=new T.InstancedMesh(maneModel(),material,20);
    golden.name='Mushrooms';
    mane.name="Lion's mane";
    for(const batch of [golden,mane]){
      batch.frustumCulled=false;
      batch.count=0;
      scene.add(batch);
    }
    const heldMushroom=new T.Mesh(goldenModel(true),material);
    heldMushroom.name='Held golden mushroom';
    heldMushroom.position.set(-.025,-.31,.025);
    heldMushroom.rotation.z=Math.PI;
    heldMushroom.scale.setScalar(.3);
    const heldMane=new T.Mesh(mane.geometry,material.clone());
    const fresh=new T.Color(0xffffff),mold=new T.Color(0x729657);
    heldMane.name="Held lion's mane";
    heldMane.position.set(-.04,-.41,.025);
    heldMane.scale.setScalar(.39);
    heldMushroom.visible=heldMane.visible=false;

    const patches=[];
    let nextGrowth=Infinity;
    function refresh(now){
      golden.count=mane.count=0;
      nextGrowth=Infinity;
      for(const patch of patches){
        if(patch.ready>now){nextGrowth=Math.min(nextGrowth,patch.ready);continue}
        const {kind,x,z,angle,host}=patch;
        const batch=kind==='mane'?mane:golden;
        const y=kind==='mane'?(host.felled?.32:1.1):0;
        patch.y=y+(kind==='mane'?.42:1.05);
        if(kind==='mane'){
          const deadline=patch.ready+15*60;
          if(now<deadline)nextGrowth=Math.min(nextGrowth,deadline);
          mane.setColorAt(mane.count,now>=deadline?mold:fresh);
        }
        batch.setMatrixAt(batch.count++,matrix.makeRotationY(angle).setPosition(x,y,z));
      }
      if(mane.instanceColor)mane.instanceColor.needsUpdate=true;
      golden.instanceMatrix.needsUpdate=mane.instanceMatrix.needsUpdate=true;
    }
    function plant(spruces,random=W.worldRoll){
      patches.length=0;
      const hosts=W.mushroomSites(trees,spruces,random,40);
      const used=new Set(hosts);
      const valley=[],outer=[];
      for(const tree of [...trees,...spruces]){
        if(tree.elfHome||tree.hasShelf||used.has(tree))continue;
        const d=Math.hypot(tree.x,tree.z);
        if(d<300)valley.push(tree);
        else if(d>700&&Math.max(Math.abs(tree.x),Math.abs(tree.z))<1010)outer.push(tree);
      }
      // Keep most patches within walking distance and reward exploring
      // the forests on the other side of the mountains.
      for(let i=0;i<10&&outer.length;i++)hosts.push(draw(outer,random));
      for(const host of hosts){
        const x=host.x+(host.h?-.52:-2.8),z=host.z+(host.h?.85:1.4);
        const angle=host===trees[0]?(random()-.5)*.5:random()*Math.PI*2;
        patches.push({kind:'golden',host,x,z,angle,ready:0});
      }
      for(let i=0;i<20;i++){
        const pool=i<16?valley:outer;
        if(!pool.length)continue;
        const host=draw(pool,random),angle=random()*Math.PI*2;
        const r=host.h?.017*(host.width||host.h)+.13:.34;
        const x=host.x+r*Math.sin(angle),z=host.z+r*Math.cos(angle);
        patches.push({kind:'mane',host,x,z,angle,ready:0});
      }
      refresh(0);
    }
    function near(p,now,reach){
      let closest,changed=now>=nextGrowth;
      for(const patch of patches){
        if(now<patch.ready)continue;
        const bark=patch.kind==='mane';
        if(bark&&patch.host.felled&&patch.y>1)changed=true;
        if(p.y<-.1||p.y>(bark?1.45:.86))continue;
        const d=(p.x-patch.x)**2+(p.z-patch.z)**2;
        if(d<reach&&d<1.4**2){closest=patch;reach=d}
      }
      if(changed)refresh(now);
      return closest;
    }
    function pick(patch,now){
      const moldy=patch.kind==='mane'&&now>=patch.ready+15*60;
      patch.ready=now+300;
      refresh(now);
      const item={kind:patch.kind,bites:1};
      if(moldy)item.moldy=true;
      return item;
    }
    return {golden,heldMushroom,heldMane,plant,near,pick};
  };
})(Enoch);

;
// Layered, stemless brackets. Each profile runs over the top, around the
// scalloped growing edge and back under the shelf to its attachment point.
(function(W){
  const T=THREE,{sin,cos}=Math;
  function brackets(){
    const pos=[],colors=[],indices=[];
    const rings=[
      [.02,.04,0x9e370b],[.2,.09,0xd74b08],[.36,.10,0xff8121],[.51,.08,0xee530b],
      [.66,.06,0xff8b17],[.78,.045,0xff7411],[.87,.04,0xffac22],[.95,.045,0xffda49],
      [1,.01,0xffed89],[.99,-.05,0xffe86b],[.92,-.075,0xffd74b],[.62,-.1,0xf8b925],[.02,-.18,0xc87b0d]
    ];
    function cap(y,turn,r,seed){
      const start=pos.length/3,n=24;
      for(let j=0;j<rings.length;j++){
        const [u,lift,hex]=rings[j],color=new T.Color(hex);
        for(let i=0;i<=n;i++){
          const a=2.98*(i/n-.5),t=seed+a;
          const wave=.073*sin(5*t)+.046*sin(9*t+seed)+.025*sin(16*t);
          const d=r*u*(1+wave+.08*cos(a*3+seed));
          const x=d*sin(a),z=.14+d*cos(a);
          const ripple=.095*sin(t*4+u)+.05*cos(8*t)+.024*cos(11*t-u);
          const h=y+r*(lift+u*(ripple-.10)+.04*sin(3*u+seed));
          pos.push(x*cos(turn)+z*sin(turn),h,z*cos(turn)-x*sin(turn));
          const tone=.91+.08*sin(7*t+u)+.04*cos(27*t+3*u);
          colors.push(color.r*tone,color.g*tone,color.b*tone);
          if(!i||!j)continue;
          const k=start+j*(n+1)+i;
          indices.push(k-n-2,k-n-1,k,k-n-2,k,k-1);
        }
      }
    }
    // Overlapping fans twist around the bark instead of forming a uniform ring.
    [[.52,-.16,.25],[.60,.64,.23],[.65,-.68,.22],[.74,.06,.37],
     [.85,-.75,.31],[.9,.77,.28],[.98,-.04,.34],[1.07,.65,.22],
     [1.12,-.35,.27],[1.19,.18,.21],[1.26,-.3,.14]].forEach((v,i)=>cap(...v,i*2.19));
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  }
  // Keep the orange edges showing through colonies of pale green mold.
  function spoiled(g){
    const worn=g.clone(),{position:p,color:c}=worn.attributes;
    const moss=new T.Color(0x638747),mint=new T.Color(0xd3e8bf);
    const bruise=new T.Color(0x293934),ochre=new T.Color(0xa3712f);
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      const n=sin(x*27+y*15)+cos(z*35-x*14)+.7*sin(y*93+z*28);
      const stain=sin(x*18+z*12)+cos(y*23-x*9)+.52*n;
      if(stain< -1.55)continue;
      const tint=stain<-.86?ochre:n>1?mint:stain>.57?bruise:moss;
      c.setXYZ(i,tint.r,tint.g,tint.b);
    }
    return worn;
  }
  const lifetime=300,moldLimit=7;
  W.woods=function(scene,trees,spruces,random=W.worldRoll,initialMoldy=5){
    const geometry=brackets(),material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    const patches=[],moldy=spoiled(geometry);
    for(const host of W.mushroomSites(trees,spruces,random)){
      host.hasShelf=true;
      const {x,z,rotation,h,width}=host;
      const a=patches.length?(rotation??x+z):.35;
      const offset=h?.017*(width||h)-.17:.17*(W.treeScale-1);
      const mesh=new T.Mesh(geometry,material);
      mesh.name='Chicken of the woods';
      mesh.position.set(x+offset*sin(a),0,z+offset*cos(a));mesh.rotation.y=a;
      scene.add(mesh);
      patches.push({mesh,host,x:mesh.position.x+.31*sin(a),z:mesh.position.z+.31*cos(a),ready:0,moldy:false});
    }
    // A shuffled queue breaks ties for clusters that mature together.
    const order=patches.slice();
    for(let i=order.length-1;i>0;i--){
      const j=Math.floor(random()*(i+1));
      [order[i],order[j]]=[order[j],order[i]];
    }
    for(const patch of order.slice(0,Math.min(moldLimit,initialMoldy)))patch.moldy=true;
    function age(now){
      let count=0;
      for(const patch of order)if(patch.moldy)count++;
      for(const patch of order){
        if(count>=moldLimit)break;
        if(!patch.moldy&&now>=patch.ready+lifetime){
          patch.moldy=true;
          count++;
        }
      }
    }
    let current;
    // All living shelves are candidates, even outside the mesh draw distance.
    function nearestMoldy(p,now,exclude){
      age(now);
      let closest=null,best=Infinity;
      for(const patch of patches){
        if(patch===exclude||!patch.moldy)continue;
        const dx=W.wrap(patch.x-p.x),dz=W.wrap(patch.z-p.z);
        const distance=dx*dx+dz*dz;
        if(distance<best){best=distance;closest=patch}
      }
      return closest;
    }
    function touch(p,now){
      age(now);
      current=null;
      // A player can reach for a shelf without brushing against it.
      let closest=1.16**2;
      for(const patch of patches){
        const d=(p.x-patch.x)**2+(p.z-patch.z)**2;
        if(patch.host.felled)patch.mesh.scale.y=.24;
        patch.mesh.visible=now>=patch.ready&&d<95**2;
        patch.mesh.geometry=patch.moldy?moldy:geometry;
        if(patch.mesh.visible&&d<closest&&p.y<1.29&&p.y+1.85>.47){
          closest=d;current=patch;
        }
      }
      return closest<.56**2;
    }
    function pick(now){
      if(!current)return null;
      const due=current.ready+lifetime;
      const rotsAt=current.moldy?now:due>now?due:now+lifetime;
      current.moldy=false;
      current.ready=now+lifetime;
      current.mesh.visible=false;
      current=null;
      return {kind:'woods',bites:2,rotsAt};
    }
    const held=new T.Mesh(geometry,material);
    held.userData.fresh=geometry;held.userData.moldy=moldy;
    held.position.set(0,-.4,.025);
    held.visible=false;
    held.name='Held fungus';
    return {touch,pick,held,nearestMoldy,get nearby(){return !!current},get target(){return current}};
  };
})(Enoch);

;
(function(W){
  const T=THREE,{sin,cos,PI}=Math;
  // Bent vanes with pale shafts, darker flights and overlapping warm coverts.
  function plumage(moldy=false){
    const pos=[],colors=[],indices=[];
    function feather(x,y,z,dx,dy,width,tint,bend){
      const base=pos.length/3,length=Math.hypot(dx,dy),c=new T.Color(tint);
      if(moldy){
        const green=new T.Color(c.g>.32?0xadcb72:c.g>.09?0x548557:0x153e37);
        c.copy(green);
      }
      const cross=[-1,-.05,0,.05,1];
      for(let i=0;i<=10;i++){
        const u=i/10,span=width*(.02+sin(PI*u)**.48);
        for(let j=0;j<5;j++){
          const v=cross[j],off=v*span+bend*sin(PI*u);
          pos.push(x+dx*u-dy/length*off,y+dy*u+dx/length*off,z+.035*sin(u*PI)-.018*v*v+.05*u);
          const shade=(j===2?1.27:v<0?.75:1)*(i===9?.76:i===10?.6:1);
          const stain=moldy?sin(18*x+10*u)+cos(33*y-5*u+2*v):0;
          if(stain>1.05)colors.push(.032,.058,.046);
          else if(stain< -1.28)colors.push(.63,.69,.42);
          else colors.push(c.r*shade,c.g*shade,c.b*shade);
          if(i&&j){
            const n=base+i*5+j;
            indices.push(n-6,n-1,n,n-6,n,n-5);
          }
        }
      }
    }
    for(let i=0;i<10;i++){
      const u=i/9;
      feather(.07+.12*(1-u),.02,0,.78-.53*u,.17-.66*u,.072,[0x552923,0x74391f,0x804126][i%3],-.06);
    }
    for(let row=0;row<3;row++)for(let i=0;i<8;i++){
      const u=i/7,k=1-.19*row;
      feather(.02,.035,.045+row*.042,k*(.72-.63*u),k*(.16-.55*u),.079*k,
        [[0xcc6930,0xae4d21],[0xffbd68,0xe9923a],[0xffe0a2,0xffce79]][row][i%2],-.035);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.setIndex(indices);g.computeVertexNormals();
    return new T.Mesh(g,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
  }
  const fan=plumage(),overgrown=plumage(true);
  W.wing=(side,scale,moldy=false)=>{
    const wing=(moldy?overgrown:fan).clone();
    wing.name=side>0?'Right wing':'Left wing';
    wing.scale.set(side*scale,scale,scale);
    return wing;
  };
  W.chicken=function(parent){
    const root=new T.Group(),body=new T.Group(),head=new T.Group();
    parent.add(root);root.add(body);body.add(head);
    root.name='Chicken';root.visible=false;
    const sphere=new T.SphereGeometry(1,14,10);
    const mat=color=>new T.MeshStandardMaterial({color,flatShading:true,roughness:.8});
    const honey=mat(0xe18431),rust=mat(0xa24821),cream=mat(0xffda95),gold=mat(0xffb32b);
    const red=mat(0xe62b23),wine=mat(0x9d1525),black=mat(0x171524),white=mat(0xfffaf1);
    const tail=[mat(0x16424b),mat(0x203137),mat(0x23605c)];
    function oval(g,m,x,y,z,w,h,d){
      const o=new T.Mesh(sphere,m);
      o.position.set(x,y,z);o.scale.set(w,h,d);g.add(o);return o;
    }
    oval(body,honey,0,0,0,.33,.34,.47);
    oval(body,rust,0,.05,.18,.29,.25,.36);
    oval(body,cream,0,.21,-.25,.25,.36,.25).rotation.x=-.32;
    head.position.set(0,.46,-.37);
    oval(head,cream,0,0,0,.208,.218,.22);
    for(let i=0;i<4;i++)
      oval(head,red,0,.204,.078*i-.123,.048,.116-i*.012,.067).rotation.x=.26;
    for(const side of [-1,1]){
      oval(head,red,side*.045,-.157,-.164,.048,.087,.048);
      oval(head,white,side*.158,.026,-.12,.061,.068,.061);
      oval(head,black,side*.187,.03,-.15,.04,.046,.04);
      oval(head,white,side*.211,.05,-.16,.014,.014,.014);
      oval(body,honey,side*.136,-.205,.035,.123,.165,.15);
    }
    const beak=new T.Mesh(new T.ConeGeometry(.105,.205,5),gold);
    beak.rotation.x=-PI/2;beak.position.set(0,-.027,-.277);head.add(beak);
    oval(head,wine,0,-.074,-.232,.071,.014,.08);
    for(let i=-3;i<=3;i++){
      const plume=oval(body,tail[(i+3)%3],i*.052,.20,.485,.078,.305-.03*Math.abs(i),.095);
      plume.rotation.set(.76,0,-.17*i);
    }
    const sides=[-1,1].map(s=>{
      const wing=W.wing(s,.75);
      body.add(wing);wing.position.set(s*.245,.1,-.12);
      const leg=new T.Group();root.add(leg);
      oval(leg,gold,0,.14,0,.036,.15,.036);
      for(let i=-1;i<=1;i++)oval(leg,gold,.043*i,.024,-.062,.022,.024,.12).rotation.y=-.46*i;
      oval(leg,gold,0,.03,.04,.02,.021,.076);
      return {s,wing,leg};
    });
    // Irregular colonies follow the head, feathers and breast in every pose.
    const colonies=new T.Group();
    colonies.name='Chicken mold';
    body.add(colonies);
    const greens=[mat(0x688443),mat(0xa1bd60),mat(0xd3e39a)];
    for(const [x,y,z,r] of [[.08,.34,.62,.079],[-.18,.09,.42,.109],[-.12,.52,-.19,.07],
      [.18,.12,.42,.108],[-.09,.26,.59,.074],[.04,.21,.39,.084],
      [0,.22,-.47,.075],[.26,.15,-.21,.095],[-.26,.14,-.19,.083],[.32,0,.05,.08],
      [-.32,0,.05,.092],[.11,.29,.12,.105],[-.12,.29,.13,.095],[.14,.16,-.42,.07],
      [-.16,.22,-.41,.075],[.24,-.12,.27,.086],[-.22,-.12,.28,.073]]){
      for(let i=0;i<4;i++){
        const a=2.4*i,size=i?r*.54:r;
        oval(colonies,greens[i%3],x+(i?r*.79*cos(a):0),y+(i?r*.77*sin(a):0),z,size,size*.88,size);
      }
    }
    function mold(infected){colonies.visible=infected}
    let phase=0;
    function update(travel,flying,airborne,pitch,swimming){
      phase+=travel*4.5;
      if(swimming){
        // Float on the breast with the beak up, wings tucked and feet under the water.
        const t=W.uniforms.seconds.value,stroke=phase*.55+t*1.8;
        const bob=.019*sin(2.6*t);
        body.position.y=.57+bob;
        body.rotation.set(-.18+.025*sin(2.6*t+.7),0,.042*sin(stroke));
        head.position.z=-.47;
        head.rotation.x=-body.rotation.x+.035*sin(stroke*2);
        for(const {s,wing,leg} of sides){
          wing.rotation.set(0,-1.27*s,s*(-.09+.04*sin(2.6*t)),'ZYX');
          const kick=-.65+s*sin(stroke)*(travel>0?.63:.12);
          leg.rotation.x=kick;
          leg.position.set(.135*s,.31+bob-.28*cos(kick),.08-.28*sin(kick));
        }
        return;
      }
      const moving=travel>0&&!airborne;
      body.position.y=.57+(moving?.035*Math.abs(sin(phase)):0);
      body.rotation.set(flying?pitch:0,0,0);
      head.position.z=-.37+(moving?.043*sin(phase*2):0);
      head.rotation.x=.05*sin(phase*2);
      for(const {s,wing,leg} of sides){
        leg.rotation.x=0;
        const step=s*sin(phase);
        leg.position.set(.135*s,airborne?.14:moving?.115*Math.max(0,step):0,airborne?.08:moving?.12*s*cos(phase):0);
        const flap=airborne?.62*sin(16*W.uniforms.seconds.value):-.12;
        wing.rotation.set(0,airborne?-.14*s:-1.29*s,s*flap,'ZYX');
      }
    }
    return {root,update,mold};
  };
})(Enoch);

;
// Simulate only while down. Start each joint at its animated position.
(function(W){
  const T=THREE,V=T.Vector3,step=1/90;
  W.ragdoll=function({root,hips,torso,head,pack,limbs,bird},velocity,spin=0){
    const particles=[],links=[],bones=[],core=[];
    const body=bird.visible?bird:hips;
    const saved=[root,body,...limbs.flatMap(l=>[l.arm,l.elbow,l.thigh,l.shin,l.foot])]
      .map(node=>({node,position:node.position.clone(),rotation:node.rotation.clone()}));
    root.visible=true;
    root.updateMatrixWorld(true);
    function point(node,radius,x=0,y=0,z=0){
      const p=node.localToWorld(new V(x,y,z));
      const impulse=new V(.32,.12,-1.8).applyQuaternion(root.quaternion);
      impulse.multiplyScalar(p.y-root.position.y-.55).add(velocity);
      // A side impact gives the upper and lower body opposite velocities.
      impulse.x-=spin*(p.y-root.position.y-(bird.visible?.57:.9));
      impulse.y+=spin*(p.x-root.position.x);
      const joint={p,prev:p.clone().addScaledVector(impulse,-step),radius};
      particles.push(joint);
      return joint;
    }
    function link(a,b,length=a.p.distanceTo(b.p),minimum=false){
      links.push({a,b,length,minimum});
    }
    // The pelvis, shoulders, head and pack stay rigid relative to one another.
    function anchor(...args){
      const a=point(...args);
      for(const b of core)link(a,b);
      core.push(a);
      return a;
    }
    const h=bird.visible?.57:0;
    const left=anchor(body,.15,-.115,h),right=anchor(body,.15,.115,h);
    const top=anchor(body,.16,0,h+.37);
    if(bird.visible){
      anchor(body,.27,0,h,.23);
      anchor(body,.22,0,1.03,-.37);
      anchor(body,.08,0,.08,0);
    }else{
      anchor(head,.2);
      if(pack.visible)anchor(pack,.15,0,.07,.105);
      for(const {s,thigh,shin,foot,arm,elbow} of limbs){
        const hip=s<0?left:right,shoulder=anchor(arm,.115);
        const knee=point(shin,.1),ankle=point(foot,.13);
        const bend=point(elbow,.09),hand=point(elbow,.085,0,-.32);
        for(const [node,a,b] of [[thigh,hip,knee],[shin,knee,ankle],[arm,shoulder,bend],[elbow,bend,hand]]){
          link(a,b);
          bones.push({node,a,b});
        }
        // Limit folding and keep wrists outside the chest.
        link(hip,ankle,.51,true);
        link(shoulder,hand,.29,true);
        link(top,hand,.32,true);
        hand.prev.addScaledVector(new V(-s,0,.25).applyQuaternion(root.quaternion),step*1.6);
        foot.rotation.set(0,0,0);
      }
    }
    const delta=new V(),x=new V(),y=new V(),z=new V(),down=new V(0,-1,0);
    const basis=new T.Matrix4(),parent=new T.Quaternion();
    function solve(){
      for(const {p,prev} of particles){
        const wet=!root.parent?.userData.floor&&p.y<W.waterLevel;
        delta.subVectors(p,prev).multiplyScalar(wet?.932:.996);
        prev.copy(p);
        p.add(delta);
        // Drag slows the descent until the joints settle on the lake bed.
        p.y+=step*step*(wet?-5.5:-16);
      }
      for(let i=0;i<6;i++){
        for(const {a,b,length,minimum} of links){
          delta.subVectors(b.p,a.p);
          const d=delta.length();
          if(!d||(minimum&&d>=length))continue;
          delta.multiplyScalar(.5*(d-length)/d);
          a.p.add(delta);b.p.sub(delta);
        }
        for(const {p,prev,radius} of particles){
          const ground=(root.parent?.userData.floor||W.ground)(p.x,p.z)+radius;
          if(p.y<ground){
            p.y=ground;
            prev.y=ground;
            prev.lerp(p,.12);
          }
        }
      }
    }
    const center=new V();
    let remainder=0;
    function update(dt){
      remainder+=dt;
      while(remainder>=step){
        solve();remainder-=step;
      }
      center.lerpVectors(left.p,right.p,.5);
      x.subVectors(right.p,left.p).normalize();
      y.subVectors(top.p,center);
      z.crossVectors(x,y).normalize();
      y.crossVectors(z,x);
      root.quaternion.setFromRotationMatrix(basis.makeBasis(x,y,z));
      root.position.copy(center);
      body.position.set(0,-h,0);
      for(const {node,a,b} of bones){
        node.parent.getWorldQuaternion(parent).invert();
        delta.subVectors(b.p,a.p).normalize().applyQuaternion(parent);
        node.quaternion.setFromUnitVectors(down,delta);
      }
    }
    function restore(){
      for(const {node,position,rotation} of saved){
        node.position.copy(position);node.rotation.copy(rotation);
      }
    }
    update(0);
    return {update,restore,center};
  };
})(Enoch);

;
// In metres relative to the hip. Each row goes from heel strike through
// support, toe-off, recovery and the next reach. The row wraps at one cycle.
(function(W){
  const T=THREE,{sin,cos,PI,atan2,hypot,acos}=Math;
  const {clamp,lerp,damp,smoothstep}=T.MathUtils;
  const walk=[
    [.32,.025,.24],[.16,0,0],[-.02,0,0],[-.20,.002,-.01],
    [-.35,.035,-.22],[-.41,.115,-.57],[-.30,.158,-.67],[-.10,.131,-.41],
    [.09,.093,-.16],[.245,.065,.04],[.348,.05,.21],[.376,.041,.29]
  ];
  const run=[
    [.32,.023,.14],[.055,0,0],[-.22,.011,-.08],[-.435,.108,-.56],
    [-.536,.246,-.95],[-.473,.409,-1.16],[-.255,.455,-1.15],[-.013,.382,-.73],
    [.224,.304,-.36],[.406,.224,-.06],[.514,.154,.14],[.473,.079,.21]
  ];
  function sample(keys,cycle,k){
    const u=cycle*12,i=Math.floor(u),t=u-i;
    const a=keys[(i+11)%12][k],b=keys[i%12][k],c=keys[(i+1)%12][k],d=keys[(i+2)%12][k];
    return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
  }
  const ease=(a,b,t)=>smoothstep(t,a,b);
  // Both feet use the actual joint lengths. A bent knee meets the chosen
  // ankle position while the foot rolls independently over the toe.
  function legPose(limb,forward,side,drop,roll){
    const {thigh,shin,foot}=limb,upper=.403,lower=.39;
    const h=hypot(drop,side),d=clamp(hypot(h,forward),.16,upper+lower-.0001);
    const tilt=atan2(side,drop);
    const flex=acos(clamp((d*d-upper*upper-lower*lower)/(2*upper*lower),-1,1));
    const hip=atan2(forward,h)+atan2(lower*sin(flex),upper+lower*cos(flex));
    thigh.rotation.set(hip,0,tilt,'ZXY');
    shin.rotation.x=-flex;
    foot.rotation.set(roll-hip+flex,0,-tilt);
  }
  W.motion=function(hips,torso,head,limbs){
    const left=limbs[0],right=limbs[1];
    let sprint=0,air=0,age=0,landing=1,impact=0,previousFall=0,brace=0;
    const target=new T.Vector3(),elbow=new T.Vector3(),pole=new T.Vector3();
    const down=new T.Vector3(0,-1,0),rotation=new T.Quaternion();
    // Reach the off hand towards the haft. Solve in chest space so turning,
    // leaning and standing on a slope all keep the grip in the same place.
    function twoHands(gear,factor){
      gear.localToWorld(target.set(0,0,.108));
      torso.worldToLocal(target).sub(left.arm.position);
      const d=clamp(target.length(),.08,.621);
      target.normalize();
      pole.set(-.82,-1,.18);pole.addScaledVector(target,-pole.dot(target)).normalize();
      const along=(d*d+.304**2-.321**2)/(2*d);
      elbow.copy(target).multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,.304**2-along**2)));
      target.multiplyScalar(d).sub(elbow).normalize();
      rotation.setFromUnitVectors(down,elbow.normalize());
      left.arm.quaternion.slerp(rotation,factor);
      target.applyQuaternion(rotation.invert());
      left.elbow.quaternion.slerp(rotation.setFromUnitVectors(down,target),factor);
    }
    function animate({dt,time,dir,heading,weight,stride,speed,airborne,vy,floor,p,item,gear,progress,guard,wings,recoil=0,braceFall=false}){
      const travel=hypot(dir.x,dir.z);
      const sideways=travel?(dir.x*cos(heading)-dir.z*sin(heading))/travel:0;
      const ahead=travel?-(dir.x*sin(heading)+dir.z*cos(heading))/travel:1;
      const moving=weight*(1-air);
      sprint=damp(sprint,ease(4.4,7,speed),11,dt);
      brace=damp(brace,guard?1:0,19,dt);
      if(airborne){
        age+=dt;landing=1;previousFall=vy;
      }else if(age){
        impact=clamp(-previousFall/4.2,.15,1.4);landing=age=0;
      }
      air=damp(air,airborne?1:0,airborne?22:27,dt);
      landing=Math.min(1,landing+dt/.33);
      const squash=impact*Math.sin(PI*landing)*(1-landing)*1.57;
      const rise=airborne?0:clamp(floor(p.x-.35*sin(heading),p.z-.35*cos(heading))-floor(p.x,p.z),-.26,.35);
      const float=1-ease(1,4.5,Math.abs(vy)),descend=ease(-.2,3.9,-vy);
      const breathing=sin(time*2.58)*(1-weight)*(1-air);
      const phase=2*stride,cycle=stride/(2*PI);
      const chopping=gear&&['axe','hoe','pickaxe','shovel'].includes(item?.type);
      const sword=item?.type==='sword',weapon=chopping||sword||item?.kind==='rock';
      const load=weapon?ease(0,.28,progress)*(1-ease(.28,.55,progress)):0;
      const hit=weapon?ease(.27,.55,progress)*(1-ease(.59,1,progress)):0;
      const strike=load+hit;
      const crouch=.13*squash+.052*brace+(chopping?.105:.056)*hit+recoil*(braceFall?.14:.065);
      hips.position.x=.024*moving*cos(stride-1.09)+.04*(load-hit);
      hips.position.y=.883-.015*moving-.004*breathing-crouch-.12*Math.abs(rise)
        -moving*lerp(.023,.046,sprint)*cos(phase-.7)-air*(.038+.066*float);
      torso.rotation.set(-.025-.014*breathing-(.074+.22*sprint)*moving-clamp(rise,-.075,.22)
        -.25*squash-air*(.09+.16*float)-.16*brace+.105*load-(chopping?.48:.185)*hit,
        -.127*moving*cos(stride+.18)-.4*load+(sword?.68:.27)*hit,
        -.037*moving*sin(stride)-.055*air+.074*load-.052*hit);
      head.rotation.set(-.73*torso.rotation.x+.016*breathing-.075*descend*air-.12*(item?.lift||0),
        -.79*torso.rotation.y,-.82*torso.rotation.z);
      for(const limb of limbs){
        const {s,arm,elbow}=limb;
        const t=(cycle+(s<0?.5:0))%1;
        const reach=lerp(sample(walk,t,0),sample(run,t,0),sprint)*weight;
        const height=lerp(sample(walk,t,1),sample(run,t,1),sprint)*weight;
        const tilt=lerp(sample(walk,t,2),sample(run,t,2),sprint)*weight;
        const kick=s>0?.29-.18*descend:-.22+.11*descend;
        const fwd=lerp(ahead*reach+.115*s*brace-.12*s*strike,kick,air);
        const side=sideways*reach*.65*(1-air)+s*(.015+.056*brace+.088*strike+.055*air+.048*squash)-hips.position.x;
        const across=s*.115+side+hips.position.x;
        const x=p.x+across*cos(heading)-fwd*sin(heading);
        const z=p.z-across*sin(heading)-fwd*cos(heading);
        const ground=airborne?0:clamp(floor(x,z)-floor(p.x,p.z),-.29,.32);
        const lift=lerp(Math.max(0,height)+ground,(s>0?.118+.18*float:.085+.095*float)*(1-.95*descend),air);
        legPose(limb,fwd,side,Math.max(.15,hips.position.y-.102-lift),
          lerp(tilt+clamp(rise*1.8,-.5,.55),-.24-.42*float+.28*descend,air));
        const pump=-s*cos(stride-.17)*moving;
        const jump=.58+1.36*float+.65*(1-descend);
        const shoulder=lerp(-.13+.023*breathing+(.39+.42*sprint)*pump-.38*sprint*moving,jump,air);
        const bend=.25+(.15+.88*sprint)*moving+.16*pump+.22*air;
        arm.rotation.set(lerp(shoulder-.43*squash,1.45,brace),0,
          s*lerp(.133+.045*moving+.037*pump+.47*air+.25*squash,.32,brace),'XYZ');
        arm.rotation.x+=recoil*(braceFall?.67:.34);
        arm.rotation.z+=s*recoil*(braceFall?.57:.22);
        elbow.rotation.set(lerp(bend,1.2,brace)+recoil*(braceFall?.18:.67),0,0);
      }
      if(guard||!item||wings)return;
      if(weapon){
        const {arm,elbow}=right;
        arm.rotation.set(.34+.19*moving+1.02*load+(chopping?1.36:1.03)*hit,
          -.23-(sword?.84:.04)*load+(sword?1.26:.56)*hit,.24+.04*load-.23*hit,'YXZ');
        elbow.rotation.x=1.12-.16*load-.86*hit;
        if(gear){
          const end=item.type==='shovel'?-.57:item.type==='hoe'?.66:.03;
          const angle=.97+.075*sin(phase)*moving+(sword?.35:1.12)*load+(end-.97)*hit;
          gear.rotation.x=angle-arm.rotation.x-elbow.rotation.x;
          if(chopping)twoHands(gear,Math.min(1,1.75*strike));
        }
      }else{
        const lift=item.lift||0;
        right.arm.rotation.set(.47+.62*lift,-.36+.81*lift,.18*(1-lift),'YXZ');
        right.elbow.rotation.x=1.47+.56*lift;
      }
    }
    function reset(){
      sprint=air=age=impact=previousFall=brace=0;landing=1;
      hips.position.x=0;
      for(const {thigh,foot,elbow} of limbs){thigh.rotation.z=foot.rotation.z=0;elbow.rotation.set(0,0,0)}
    }
    return {animate,reset};
  };
})(Enoch);

;
// Each rigid piece follows a joint, so knees and elbows can bend between plates.
(function(W){
  const T=THREE;
  const palettes=[
    [0xc78046,0x784329,0xf1bc76,0x532c20],
    [0x889bae,0x526375,0xc0ced9,0x344155],
    [0xdce6ef,0x8498ad,0xffffff,0x40546a],
    [0x30e4da,0x0c969f,0xb6fff2,0x15536b]
  ].map(row=>row.map(c=>new T.Color(c)));
  W.armour=function(head,torso,limbs,eyeTool){
    const pieces=[[],[],[],[]],current=[-1,-1,-1,-1];
    // These four batch colours mark the part of the tier palette to use.
    const base=0xff0000,shadow=0x00ff00,light=0x0000ff,edge=0xff00ff;
    const brass=0xffff00,leather=0x00ffff;
    const dyes=['Plates','Shadows','Shine','Edges','Rivets','Harness'];
    const standard=[...palettes[2],new T.Color(0xffbd52),new T.Color(0x4d2a20)];
    let custom=[];
    function mount(slot,joint,make){
      const b=W.sceneryBatch();
      const ring=(colour,y,r1,r2,h,depth=1,z=0)=>
        b.add(new T.CylinderGeometry(r1,r2,h,12).scale(1,1,depth),colour,0,y,z);
      const oval=(colour,x,y,z,w,h,d)=>
        b.add(new T.IcosahedronGeometry(1,1).scale(w,h,d),colour,x,y,z);
      make(b.box,ring,oval,b.add);
      const mesh=b.build(joint,'Armour '+slot);
      mesh.visible=false;
      const colors=mesh.geometry.attributes.color,indices=dyes.map(()=>[]);
      for(let i=0;i<colors.count;i++){
        const r=colors.getX(i),g=colors.getY(i),b=colors.getZ(i);
        if(g===1&&r===1)indices[4].push(i);
        else if(g===1&&b===1)indices[5].push(i);
        else if(r===1&&g===0)indices[b?3:0].push(i);
        else if(g===1&&!r&&!b)indices[1].push(i);
        else if(b===1&&!r&&!g)indices[2].push(i);
      }
      pieces[slot].push({mesh,indices});
    }
    mount(0,head,(box,ring,oval,add)=>{
      // Faceted cap, a swept central ridge, brass rivets and an open face.
      ring(base,.134,.167,.21,.142,1.09,.012);
      ring(light,.221,.085,.168,.045,1.09,.012);
      ring(edge,.065,.215,.221,.056,1.09,.012);
      ring(shadow,.084,.219,.22,.022,1.1,.012);
      add(new T.TorusGeometry(.204,.033,5,18,Math.PI),shadow,0,.055,.01,0,Math.PI/2,0);
      box(edge,0,.081,-.215,.285,.034,.062);
      box(light,0,.106,-.21,.31,.021,.062);
      box(brass,0,.082,-.249,.059,.059,.019,0,0,Math.PI/4);
      box(base,0,.002,.169,.32,.222,.105);
      box(shadow,0,-.099,.164,.327,.04,.123);
      for(const s of [-1,1]){
        box(base,s*.165,-.025,-.018,.077,.222,.21,.13,0,-s*.095);
        box(light,s*.15,-.064,-.125,.056,.127,.032,.13,0,-s*.12);
        oval(brass,s*.205,.005,-.036,.017,.03,.03);
        box(light,s*.115,.058,.213,.027,.033,.018);
      }
    });
    mount(1,torso,(box,ring,oval)=>{
      ring(edge,.268,.283,.227,.44,.77);
      ring(base,.39,.293,.275,.235,.8);
      ring(shadow,.506,.235,.293,.073,.8);
      ring(light,.544,.232,.242,.022,.8);
      for(let j=0;j<3;j++){
        const r=.232+j*.016,y=.104+.066*j;
        ring(base,y,r,r+.014,.065,.774);
        ring(shadow,y-.032,r+.015,r+.015,.017,.774);
      }
      ring(leather,.073,.24,.236,.061,.83);
      for(const face of [-1,1]){
        box(brass,0,.074,face*.201,.084,.059,.022);
        for(const s of [-1,1]){
          box(shadow,.109*s,.365,.212*face,.225,.091,.053,0,-face*s*.34,s*.42);
          box(light,.109*s,.401,.216*face,.217,.025,.056,0,-face*s*.34,s*.42);
          oval(brass,s*.182,.45,face*.18,.018,.018,.024);
        }
        box(edge,0,.355,.249*face,.108,.108,.023,0,0,Math.PI/4);
        box(brass,0,.355,.265*face,.072,.072,.022,0,0,Math.PI/4);
      }
    });
    function bracer(box,ring){
      ring(shadow,-.168,.1,.082,.189);
      ring(base,-.159,.094,.089,.119);
      ring(light,-.092,.103,.103,.025);
      ring(edge,-.234,.09,.09,.027);
      box(brass,0,-.143,.094,.04,.04,.015,0,0,Math.PI/4);
    }
    mount(1,eyeTool,bracer);
    for(const {s,arm,elbow,thigh,shin,foot} of limbs){
      mount(1,arm,(box,ring,oval)=>{
        oval(base,0,.026,0,.156,.134,.166);
        ring(shadow,-.055,.153,.14,.055,1.06);
        ring(light,-.033,.159,.16,.021,1.08);
        ring(base,-.108,.132,.14,.055,1.04);
        ring(edge,-.138,.141,.14,.017,1.05);
        for(const face of [-1,1])oval(brass,s*.042,.027,face*.152,.02,.02,.02);
      });
      mount(1,elbow,bracer);
      mount(2,thigh,(box,ring)=>{
        ring(edge,-.195,.114,.101,.36,1.18);
        for(let j=0;j<3;j++){
          const r=.11+.008*j,y=-.309+.112*j;
          ring(base,y,r-.006,r,.105,1.17);
          ring(shadow,y-.047,r,r,.028,1.18);
          ring(light,y+.035,r-.004,r-.004,.013,1.18);
        }
        box(brass,s*.071,-.09,.121,.032,.039,.023);
      });
      mount(2,shin,(box,ring,oval)=>{
        ring(shadow,-.032,.108,.099,.136,1.11);
        oval(base,0,.003,-.078,.112,.129,.089);
        box(light,0,0,-.162,.085,.085,.015,0,0,Math.PI/4);
        ring(base,-.14,.102,.092,.115,1.1);
        ring(edge,-.181,.099,.1,.027,1.14);
      });
      mount(3,shin,(box,ring)=>{
        ring(base,-.29,.106,.096,.227,1.1);
        ring(shadow,-.208,.117,.113,.052,1.09);
        ring(light,-.186,.116,.117,.016,1.09);
        ring(edge,-.357,.102,.1,.033,1.12);
        box(brass,0,-.23,.122,.049,.034,.014);
      });
      mount(3,foot,box=>{
        box(edge,0,-.076,-.052,.201,.047,.326);
        box(shadow,0,-.015,-.047,.195,.098,.3);
        box(base,0,-.018,-.156,.201,.105,.116,-.085);
        box(light,0,.034,-.137,.202,.018,.042);
        box(base,0,-.01,.042,.201,.111,.112);
      });
    }
    return function sync(items,outfit){
      if(outfit){
        custom=dyes.map(key=>outfit[key]?new T.Color(outfit[key]):null);
        current.fill(-2);
      }
      for(let i=0;i<pieces.length;i++){
        const tier=items?.[i]?.tier??-1;
        if(current[i]===tier)continue;
        current[i]=tier;
        for(const {mesh,indices} of pieces[i]){
          mesh.visible=tier>=0;
          if(!mesh.visible)continue;
          const colors=mesh.geometry.attributes.color;
          indices.forEach((vertices,k)=>{
            const c=custom[k]||palettes[tier][k]||standard[k];
            for(const j of vertices)colors.setXYZ(j,c.r,c.g,c.b);
          });
          colors.needsUpdate=true;
        }
      }
    };
  };
})(Enoch);

;
// Hat and hairstyle order keeps the original four saved hat choices intact.
(function(W){
  const T=THREE,{sin,cos,PI}=Math;
  W.hats=['Beanie','Cap','Ranger','None','Cowboy','Wizard','Crown','Top hat'];
  W.haircuts=['Short','Waves','Curls','Spikes','Long','Braids','Ponytail','Bald'];
  W.headwear=function(head){
    const hat=new T.Group(),hair=new T.Group();
    head.add(hat,hair);hat.name='Hat';hair.name='Hair';
    // Bake each colour into one draw call. The material tint stays editable.
    const tints={Hat:0x16636a,Band:0x409a99,Accent:0xffbd37,Hair:0x42291f,Ties:0xe65d3f};
    const paints={};
    for(const k in tints)paints[k]=new T.Color(tints[k]);
    function model(parent,name,paint,make){
      const b=W.sceneryBatch(),white=0xffffff;
      const oval=(x,y,z,w,h,d,rz=0,rx=0)=>b.add(new T.SphereGeometry(1,14,9).scale(w,h,d),white,x,y,z,rx,0,rz);
      const tube=(x,y,z,top,base,h,d=1,rz=0,rx=0)=>
        b.add(new T.CylinderGeometry(top,base,h,24).scale(1,1,d),white,x,y,z,rx,0,rz);
      const add=(g,x,y,z,rx=0,ry=0,rz=0)=>b.add(g,white,x,y,z,rx,ry,rz);
      make(oval,tube,add);
      const mesh=b.build(parent,name);
      mesh.material.color=paints[paint];
      return mesh;
    }
    function group(parent,name){
      const g=new T.Group();g.name=name;parent.add(g);return g;
    }
    const hats={};
    for(const name of W.hats){
      if(name==='None')continue;
      const g=hats[name]=group(hat,name);
      const make=(part,fn)=>model(g,name+' '+part,part,fn);
      if(name==='Beanie'){
        make('Hat',oval=>oval(0,.131,.007,.191,.151,.195));
        make('Band',(_,tube)=>{
          tube(0,.104,0,.198,.196,.068);
          for(let i=0;i<32;i++)tube(.196*sin(i*PI/16),.103,.196*cos(i*PI/16),.006,.006,.059);
        });
        make('Accent',(oval,_,add)=>{
          add(new T.IcosahedronGeometry(.057,1),0,.308,.012);
          add(new T.BoxGeometry(.05,.037,.012),.101,.105,-.172,0,-.52);
        });
      }else if(name==='Cap'){
        make('Hat',(oval,tube)=>{
          oval(0,.107,.009,.184,.142,.188);
          tube(0,.109,.008,.185,.187,.057);
        });
        make('Band',(oval,tube)=>{
          oval(0,.082,-.167,.173,.014,.17,0,.075);
          tube(0,.086,.006,.188,.189,.018);
          oval(0,.25,.007,.023,.012,.023);
        });
        make('Accent',(_,__,add)=>add(new T.BoxGeometry(.047,.047,.012),0,.157,-.174,0,0,PI/4));
      }else if(name==='Ranger'||name==='Cowboy'){
        const west=name==='Cowboy';
        make('Hat',(oval,tube,add)=>{
          const brim=new T.CylinderGeometry(.327,.322,.024,36);
          const v=brim.attributes.position;
          for(let i=0;i<v.count;i++){
            const x=v.getX(i),z=v.getZ(i);
            v.setY(i,v.getY(i)+(west?1.06*x*x-.33*z*z:-.24*(x*x+z*z)));
          }
          add(brim,0,.112,0);
          tube(0,.195,0,west?.155:.12,.193,west?.188:.162,1.04);
          if(west)for(const s of [-1,1])oval(.073*s,.282,0,.083,.049,.147);
          else tube(0,.285,0,.064,.121,.049);
        });
        make('Band',(_,tube)=>tube(0,.146,0,.187,.196,.052,1.045));
        make('Accent',(oval,_,add)=>{
          add(new T.OctahedronGeometry(.042).scale(1,1.25,.37),0,.148,-.201);
          if(!west)oval(.181,.248,.026,.027,.129,.043,-.26,-.29);
        });
      }else if(name==='Wizard'){
        make('Hat',(_,tube,add)=>{
          const brim=new T.CylinderGeometry(.346,.34,.026,36);
          const v=brim.attributes.position;
          for(let i=0;i<v.count;i++)v.setY(i,v.getY(i)+.032*sin(10*v.getX(i))+.024*cos(13*v.getZ(i)));
          add(brim,0,.126,0);
          tube(0,.226,0,.115,.212,.235);
          tube(.037,.397,0,.066,.12,.176,1,-.48);
          tube(.13,.473,0,.003,.071,.18,1,-1.43);
        });
        make('Band',(_,tube)=>tube(0,.185,0,.177,.201,.058));
        make('Accent',(oval,_,add)=>{
          oval(.212,.458,0,.028,.028,.028);
          for(const [x,y,z,r] of [[0,.189,-.194,.046],[.061,.339,-.111,.028],[-.083,.262,-.124,.021]]){
            for(let i=0;i<2;i++)add(new T.OctahedronGeometry(r).scale(.38,1,.36),x,y,z,0,0,i*PI/2);
          }
        });
      }else if(name==='Crown'){
        make('Hat',(_,tube,add)=>{
          tube(0,.138,0,.199,.191,.093);
          for(let i=0;i<8;i++){
            const a=i*PI/4;
            add(new T.ConeGeometry(.083,i%2?.119:.176,4).scale(1,1,.33),
              .19*sin(a),i%2?.231:.259,.19*cos(a),0,a);
          }
        });
        make('Band',(_,tube)=>{
          tube(0,.106,0,.198,.198,.021);tube(0,.175,0,.203,.202,.012);
        });
        make('Accent',(oval,_,add)=>{
          for(let i=0;i<8;i++){
            const a=i*PI/4;
            add(new T.OctahedronGeometry(.037).scale(.82,1.17,.56),.204*sin(a),.147,.204*cos(a),0,a);
            oval(.19*sin(a),i%2?.286:.342,.19*cos(a),.014,.014,.014);
          }
        });
      }else{
        make('Hat',(_,tube)=>{
          tube(0,.099,0,.26,.258,.029);tube(0,.255,0,.211,.18,.307);
          tube(0,.406,0,.218,.218,.023);
        });
        make('Band',(_,tube)=>tube(0,.155,0,.193,.188,.072));
        make('Accent',(_,__,add)=>add(new T.TorusGeometry(.036,.008,6,4),.069,.154,-.18,0,-.38,PI/4));
      }
    }
    const styles={};
    for(const name of W.haircuts){
      if(name==='Bald')continue;
      const g=group(hair,name);
      model(g,name+' sides','Hair',(oval,tube,add)=>{
        oval(0,.005,.062,.167,.153,.128);
        for(const s of [-1,1]){
          oval(.14*s,.039,-.055,.028,.069,.052);
          if(name==='Long'||name==='Braids'||name==='Ponytail'){
            oval(.135*s,.055,-.105,.03,.083,.038,s*.24);
          }
          if(name==='Long'){
            for(let i=0;i<4;i++)oval(s*(.158-i*.019),-.064,.012+i*.052,.057,.224,.068,s*.11,-.16);
            oval(s*.162,-.125,-.072,.038,.185,.044,s*.1,.28);
          }
          if(name==='Braids'){
            for(let i=0;i<8;i++)oval(s*(.177+.012*sin(i*2.6)),-.031-i*.034,-.018-.02*i,.042-i*.0017,.052,.042,s*.45*(i%2?1:-1));
            oval(.175*s,-.346,-.178,.033,.048,.033);
          }
          if(name==='Curls'){
            for(let i=0;i<5;i++)oval(s*(.146-.018*i),.023,.008+i*.033,.051,.061,.055);
          }
        }
        if(name==='Ponytail'){
          oval(0,.008,.222,.09,.082,.09);
          oval(0,-.116,.291,.091,.194,.076,.08,-.35);
          oval(-.03,-.255,.332,.058,.11,.056,-.3,.21);
        }
      });
      const top=model(g,name+' top','Hair',(oval,tube,add)=>{
        oval(0,.119,.006,.177,.107,.171);
        if(name==='Curls'){
          for(let j=0;j<3;j++)for(let i=0;i<12-j*3;i++){
            const a=i*2*PI/(12-j*3)+.24*j,r=.161-.046*j;
            oval(r*sin(a),.112+.059*j+.016*sin(i*3.1),r*cos(a),.068,.073,.068);
          }
        }else if(name==='Spikes'){
          for(let j=0;j<3;j++)for(let i=0;i<5;i++){
            add(new T.ConeGeometry(.072,.192+.061*sin(i*4+j),6),
              (i-2)*.061,.212-.017*Math.abs(i-2),.09*(j-1),.42+.21*(j-1),0,(2-i)*.26);
          }
        }else if(name==='Waves'){
          for(let i=0;i<5;i++)oval(-.104+.047*i,.132+.014*i,-.094+.01*i,.091,.064,.098,.66);
          oval(.094,.113,-.082,.054,.095,.089,.62);
        }else if(name!=='Short'){
          for(const s of [-1,1])oval(s*.09,.142,-.069,.102,.077,.115,-s*.41);
        }
      });
      if(name==='Braids'||name==='Ponytail')model(g,name+' ties','Ties',(oval,tube)=>{
        if(name==='Braids')for(const s of [-1,1])tube(s*.175,-.306,-.171,.036,.036,.026);
        else oval(0,.013,.194,.093,.091,.047);
      });
      styles[name]={g,top};
    }
    let style='Beanie',cut='Short',covered;
    function cover(helmet){
      if(covered===helmet)return;
      covered=helmet;
      hat.visible=!helmet&&style!=='None';
      for(const [name,m] of Object.entries(hats))m.visible=name===style;
      for(const [name,{g,top}] of Object.entries(styles)){
        g.visible=name===cut;
        top.visible=!helmet&&(style==='None'||style==='Crown');
      }
    }
    function dress(outfit,hideHat){
      style=hideHat?'None':outfit.Style;cut=outfit.Cut;
      for(const key in paints)paints[key].set(outfit[key]);
      covered=undefined;cover(false);
    }
    cover(false);
    return {dress,cover};
  };
})(Enoch);

;
// Joint pivots are in metres. Forward is local -Z.
(function(W){
  const T=THREE, {sin,cos,PI,max,min}=Math;
  W.balloonModel=function(){
    const model=new T.Group(),b=W.sceneryBatch();
    const skin=new T.SphereGeometry(1,22,16);
    const pos=skin.attributes.position;
    for(let i=0;i<pos.count;i++){
      const y=pos.getY(i),r=.32*(1+.19*y);
      pos.setXYZ(i,pos.getX(i)*r,.43*y,pos.getZ(i)*r);
    }
    const silk=new T.Mesh(skin,new T.MeshLambertMaterial({color:0xec2841,flatShading:true}));
    silk.name='Balloon silk';model.add(silk);
    b.add(new T.CylinderGeometry(.018,.055,.09,9),0xcb192e,0,-.459,0);
    b.add(new T.CylinderGeometry(.035,.035,.034,9),0xffc04a,0,-.43,0);
    b.add(new T.SphereGeometry(1,10,8).scale(.042,.083,.016),0xffd4c8,-.145,.193,.265,-.28,-.45,-.42);
    b.build(model,'Balloon knot');
    return model;
  };
  function hiker(scene,orchard,eating,vitals,heldFungus,camera){
    const {held,heldMushroom}=orchard;
    const group=(parent,x=0,y=0,z=0)=>{
      const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;
    };
    const shade=color=>new T.MeshStandardMaterial({color,roughness:.84,flatShading:true});
    const jacket=shade(0xe74722),orange=shade(0xff782b),gold=shade(0xffbd37);
    const ink=shade(0x1c2736),pants=shade(0x303e55),sole=shade(0x19202a),shoe=shade(0x673e2b);
    const canvas=shade(0x16636a),mint=shade(0x409a99),strap=shade(0x623b29),sand=shade(0xd9974c);
    const skin=shade(0xc78159),cream=shade(0xffedc7);
    const eyes=shade(0x1c2736),brows=shade(0x42291f),mouth=shade(0x42291f);
    const tips=shade(0x623b29),cuffs=shade(0xd9974c),knees=shade(0x1c2736);
    const buckles=shade(0xffbd37),lining=shade(0x1c2736),cordColor=shade(0xffedc7);
    const pins=shade(0xd9974c),zip=shade(0x1c2736);
    const cube=new T.BoxGeometry(),sphere=new T.SphereGeometry(1,14,10);
    function part(parent,geometry,material,x,y,z,w=1,h=1,d=1){
      const mesh=new T.Mesh(geometry,material);parent.add(mesh);
      mesh.position.set(x,y,z);mesh.scale.set(w,h,d);return mesh;
    }
    const box=(parent,m,...v)=>part(parent,cube,m,...v);
    const ball=(parent,m,...v)=>part(parent,sphere,m,...v);
    const tube=(parent,m,x,y,z,top,bottom,height,depth=1)=>
      part(parent,new T.CylinderGeometry(top,bottom,height,12),m,x,y,z,1,1,depth);
    const root=group(scene),hips=group(root,0,.895),flinch=group(hips),torso=group(flinch);
    flinch.name='Hit reaction';
    root.name='Hiker';
    ball(hips,pants,0,.012,0,.213,.135,.152);
    tube(torso,jacket,0,.27,0,.267,.195,.47,.645);
    ball(torso,orange,0,.46,0,.27,.114,.161);
    tube(torso,ink,0,.052,0,.201,.201,.065,.74);
    box(torso,pins,0,.058,-.153,.075,.045,.016);
    box(torso,zip,0,.284,-.155,.016,.391,.025);
    tube(torso,skin,0,.57,0,.093,.107,.15);
    const hood=ball(torso,jacket,0,.495,.111,.215,.115,.149);
    tube(torso,gold,0,.536,0,.151,.123,.11,.87);
    const head=group(torso,0,.768,-.028);
    head.name='Head';
    const straps=group(torso);
    ball(head,skin,0,0,0,.159,.187,.162);
    const headwear=W.headwear(head);
    ball(head,skin,0,-.016,-.157,.024,.031,.026);
    const gloves=shade(0x1c2736),pocket=shade(0x673e2b);
    for(let s of [-1,1]){
      ball(head,skin,.152*s,-.012,.002,.037,.053,.03);
      ball(head,eyes,.065*s,.002,-.149,.014,.021,.01);
      box(head,brows,.065*s,.043,-.148,.052,.012,.014).rotation.z=s*.11;
      box(straps,strap,.159*s,.355,-.128,.055,.36,.032).rotation.z=s*-.12;
      box(straps,sand,.15*s,.27,-.148,.058,.04,.02);
    }
    box(head,mouth,0,-.08,-.143,.055,.009,.009);
    // Two-tone canvas rucksack with bedroll, buckles, side pouches and enamel mug.
    const pack=group(torso,0,.263,.199);
    pack.name='Backpack';pack.visible=straps.visible=false;
    box(pack,lining,0,0,0,.354,.431,.129);
    box(pack,canvas,0,0,.078,.347,.408,.138);
    ball(pack,canvas,0,-.196,.069,.172,.042,.081);
    box(pack,mint,0,.123,.146,.358,.135,.054);
    box(pack,canvas,0,-.082,.174,.268,.166,.064);
    box(pack,sand,0,-.065,.209,.062,.062,.009).rotation.z=PI/4;
    tube(pack,sand,0,.253,.102,.085,.085,.498).rotation.z=PI/2;
    for(let s of [-1,1]){
      box(pack,strap,s*.11,.074,.18,.03,.197,.022);
      box(pack,buckles,s*.11,.044,.2,.044,.035,.015);
      tube(pack,strap,s*.129,.253,.102,.09,.09,.032).rotation.z=PI/2;
      tube(pack,cream,s*.25,.253,.102,.054,.054,.008).rotation.z=PI/2;
      box(pack,mint,s*.19,-.1,.059,.074,.173,.129);
    }
    tube(pack,cream,.199,.029,.065,.04,.036,.107);
    tube(pack,lining,.199,.09,.065,.031,.031,.022);
    const roll=pack.children.filter(part=>part.position.y===.253);
    const leather=group(pack);
    leather.name='Leather backpack';
    box(leather,pocket,0,-.048,.21,.346,.268,.117);
    box(leather,sand,0,.044,.258,.355,.112,.041);
    for(const side of [-1,1]){
      box(leather,strap,.109*side,-.052,.282,.041,.216,.017);
      box(leather,buckles,.109*side,-.036,.296,.059,.043,.016);
    }
    const limbs=[],wings=group(hips,0,.435,0);
    wings.name='Moldy wings';
    const normalWings=group(torso,0,.435,0);
    normalWings.name='Chicken wings';
    const spores=shade(0xdef6b6),lichenGreen=shade(0x708a37);
    for(const s of [-1,1]){
      const thigh=group(hips,s*.115,0,0),shin=group(thigh,0,-.403,0),foot=group(shin,0,-.39,0);
      tube(thigh,pants,0,-.191,0,.11,.086,.386,1.06);
      ball(shin,knees,0,0,-.018,.09,.096,.093);
      tube(shin,pants,0,-.164,0,.087,.062,.329,1.08);
      tube(shin,shoe,0,-.34,0,.085,.08,.127);
      tube(shin,cuffs,0,-.289,0,.086,.086,.022);
      box(foot,shoe,0,-.02,-.045,.165,.108,.267);
      box(foot,sole,0,-.082,-.045,.171,.041,.287);
      box(foot,tips,0,-.036,-.167,.16,.067,.061);
      const arm=group(torso,s*.26,.435,0),elbow=group(arm,0,-.304,0);
      ball(arm,orange,0,0,0,.104,.105,.113);
      tube(arm,orange,0,-.145,0,.106,.083,.29);
      tube(arm,gold,0,-.143,0,.099,.096,.038);
      ball(elbow,jacket,0,0,0,.084,.079,.088);
      tube(elbow,jacket,0,-.125,0,.085,.065,.252);
      tube(elbow,gloves,0,-.245,0,.068,.065,.057);
      const glove=group(elbow);
      ball(glove,gloves,0,-.321,0,.064,.088,.066);
      ball(glove,gloves,-s*.033,-.294,-.05,.035,.048,.04);
      arm.name=s===1?'Right arm':'Left arm';
      const wing=W.wing(s,1.18);
      wing.name=s>0?'Right feathered arm':'Left feathered arm';
      wing.position.x=.2*s;
      normalWings.add(wing);
      const feathers=W.wing(s,1.31,true);
      feathers.position.x=.2*s;
      wings.add(feathers);
      // The paired fans reach forward, with flecks on both faces.
      for(let i=0;i<15;i++){
        const x=.1+.5*(i%5)/4,y=.08-.084*Math.floor(i/5)-.07*sin(i*5);
        const r=.026+.012*cos(i*1.9);
        ball(feathers,i%3?spores:lichenGreen,x,y,.17-x*.16,r,r*.82,r*.91);
        ball(feathers,i%3?lichenGreen:spores,x,y,.025,r*.9,r,r);
      }
      limbs.push({s,thigh,shin,foot,arm,elbow,wing,feathers});
    }
    const balloonSkins=[];
    const balloons=limbs.map(({s,elbow})=>{
      const anchor=group(root),silk=W.balloonModel(),up=new T.Vector3(0,1,0);
      balloonSkins.push(silk.getObjectByName('Balloon silk').material);
      const cord=tube(anchor,cordColor,0,0,0,.008,.008,1);
      anchor.name=s<0?'Left balloon':'Right balloon';anchor.visible=false;
      anchor.add(silk);
      const end=new T.Vector3();
      return (on,time)=>{
        anchor.visible=!!on;
        if(!on)return;
        // Track the wrist after each pose. Keep the balloon upright as
        // the arm swings and leave the centre of the camera clear.
        if(vitals.small||vitals.lion)anchor.position.set(.29*s,.63,0);
        else if(vitals.winged||vitals.feathered)anchor.position.set(.48*s,1.26,0);
        else{
          anchor.position.set(0,-.28,0);
          root.worldToLocal(elbow.localToWorld(anchor.position));
        }
        const side=.83+.085*sin(2.35*time+s);
        silk.position.set(s*side,(vitals.small||vitals.lion?2:2.57)+.065*sin(3.13*time+s),.13+.085*cos(2*time));
        silk.position.sub(anchor.position);
        end.copy(silk.position);end.y-=.46;
        cord.position.copy(end).multiplyScalar(.5);
        cord.scale.y=end.length();
        cord.quaternion.setFromUnitVectors(up,end.normalize());
      };
    });
    const hand=limbs[1];
    const bird=W.chicken(root),lion=W.lion(root);
    const stone=part(hand.elbow,new T.DodecahedronGeometry(1),shade(0x8b949b),.012,-.385,.032,.118,.091,.15);
    stone.rotation.set(.25,.38,.12);
    // Reuse the same cuff, gloved hand and stone when zoomed into the eyes.
    const tool=hand.elbow.clone();
    tool.name='First person stone';
    tool.visible=false;
    tool.scale.setScalar(.74);
    if(camera){camera.add(tool);scene.add(camera)}
    const eyeStone=tool.children.at(-1);
    const armour=W.armour(head,torso,limbs,group(tool));
    let gear,eyeGear,model;
    stone.name='Held stone';stone.visible=false;
    // Keep equipped items attached to the moving feathers while the
    // original arm, sleeve and hand are completely hidden.
    const wingGrip=group(hand.wing,.6,.37,.1);
    wingGrip.scale.setScalar(1/1.18);
    const grip=group(hand.elbow);
    grip.add(stone,held,heldFungus,heldMushroom,orchard.heldMane);
    held.position.set(-.04,-.397,.025);
    held.rotation.z=PI;
    // Mold starts near the mouth and shoulders, then spreads down the clothes.
    const mildew=group(torso,0,.263,0);
    mildew.name='Mold';
    const spots=[],lichen=shade(0xafd279),moss=shade(0x607c42);
    function spot(parent,x,y,z,size){
      const m=ball(parent,spots.length%3?lichen:moss,x,y,z);
      spots.push({m,size});
    }
    spot(head,.066,-.07,-.133,.045);
    spot(mildew,.09,.107,.214,.062);
    spot(head,.09,.028,.134,.055);
    spot(hand.arm,.053,-.088,.073,.06);
    spot(mildew,.035,.061,.217,.045);
    spot(head,-.11,.113,.127,.066);
    spot(mildew,-.117,.243,.17,.073);
    spot(torso,-.093,.36,-.154,.061);
    spot(mildew,-.028,-.103,.213,.069);
    spot(limbs[0].arm,-.055,-.062,.066,.061);
    spot(head,-.139,-.017,-.076,.046);
    spot(mildew,.109,-.115,.206,.043);
    for(const {s,thigh,elbow,shin} of limbs){
      spot(elbow,s*.049,-.128,.045,.052);
      spot(thigh,s*.024,-.14,.092,.059);
      spot(thigh,-s*.035,-.25,-.078,.043);
      spot(shin,0,-.123,.07,.047);
    }
    const stained=[skin,jacket,orange,canvas,pants].map(material=>({material,clean:material.color.clone()}));
    const patina=new T.Color(0x526845);
    let lastMold=-1;
    function spread(amount){
      if(lastMold===amount)return;
      lastMold=amount;
      for(const {material,clean} of stained)material.color.copy(clean).lerp(patina,.78*amount);
      spots.forEach(({m,size},i)=>{
        const growth=T.MathUtils.clamp(amount*spots.length-i,0,1);
        m.visible=growth>0;
        if(m.visible)m.scale.setScalar(growth*size);
      });
    }
    const ward=new T.Mesh(new T.SphereGeometry(1.06,18,12,Math.PI*.19,Math.PI*.62,Math.PI*.23,Math.PI*.56),
      new T.MeshBasicMaterial({color:0x83eaff,transparent:true,opacity:.25,side:T.DoubleSide,depthWrite:false}));
    ward.name='Block';ward.rotation.y=Math.PI;ward.position.y=1.05;root.add(ward);ward.visible=false;
    const lookPitch=new T.Quaternion(),right=new T.Vector3(1,0,0);
    const motion=W.motion(hips,torso,head,limbs);
    let stride=0,weight=0,heading=0,stroke=0,wasSwimming=false;
    function update(...args){
      pose(...args);
      for(let i=0;i<balloons.length;i++)balloons[i](vitals.balloons?.[i],W.uniforms.seconds.value);
    }
    function pose(p,dir,dt,travel,airborne,firstPerson,yaw,aiming,flying,pitch,swimming,equipped,progress=1,guard=false,vy=0){
      const swing=Math.sin(PI*progress);
      const {kind,amount,side:tilt}=vitals.reaction;
      // Fatal impacts hand the pose directly to the ragdoll solver.
      const recoil=vitals.dead?0:amount;
      const braceFall=kind==='fall';
      // Isolate the hit from aiming, locomotion, and the pose held during flight.
      const lean=braceFall?-.38:kind==='hit'?.36:kind==='drowning'?.21:-.32;
      const twist=kind==='hit'||kind==='drowning'?tilt*recoil:0;
      flinch.rotation.set(lean*recoil,.2*twist,.18*twist);
      for(const animal of [bird.root,lion.root]){
        animal.rotation.set(.63*lean*recoil,.12*tilt*recoil,.14*tilt*recoil);
      }
      spread(vitals.mold);ward.visible=guard;
      armour(vitals.armour);
      hood.visible=!vitals.armour?.[1];
      root.position.copy(p);
      root.visible=!firstPerson;
      // Keep the bedroll clear of the swimmer’s face in third person.
      pack.visible=straps.visible=!!vitals.backpack;
      headwear.cover(!!vitals.armour?.[0]);
      pack.scale.setScalar(swimming?.77:1);
      mildew.position.z=pack.visible?.24:-.056;
      lion.root.visible=vitals.lion;
      if(vitals.lion)lion.update(travel,swimming,airborne);
      hips.visible=!vitals.small&&!vitals.lion;
      bird.root.visible=vitals.small;
      bird.mold(vitals.fungus);
      if(bird.root.visible)bird.update(travel,flying,airborne,pitch,swimming);
      normalWings.visible=vitals.feathered;
      const holder=normalWings.visible?wingGrip:hand.elbow;
      if(grip.parent!==holder)holder.add(grip);
      const item=eating.meal||equipped;
      stone.visible=item?.kind==='rock';
      const armed=item?.kind==='tool',swinging=armed||stone.visible;
      if(armed&&model!==item){
        if(gear){grip.remove(gear);tool.remove(eyeGear)}
        model=item;
        gear=W.toolModel(item);
        gear.position.set(.02,-.39,0);gear.rotation.x=.22;
        grip.add(gear);
        eyeGear=gear.clone();eyeGear.rotation.set(1.0,.12,0);tool.add(eyeGear);
      }
      if(gear)gear.visible=armed;
      tool.visible=!!camera&&firstPerson&&swinging&&!vitals.small&&!vitals.winged;
      if(tool.visible){
        for(const part of tool.children)part.visible=!vitals.feathered;
        eyeStone.visible=stone.visible;
        if(eyeGear)eyeGear.visible=armed;
        const side=Math.min(camera.aspect,1.08);
        const load=T.MathUtils.smoothstep(progress,0,.28)*(1-T.MathUtils.smoothstep(progress,.28,.55));
        const hit=T.MathUtils.smoothstep(progress,.27,.55)*(1-T.MathUtils.smoothstep(progress,.59,1));
        tool.position.set(.055+side*(.225-.153*hit+.013*weight*sin(stride)),
          -.345+.105*load+.017*weight*cos(2*stride)-.079*recoil,-.15-.21*hit+.047*recoil);
        tool.rotation.set(2.15+.36*load-.36*hit,.08*load+.14*hit,-.2-.18*load+.15*hit);
        if(eyeGear)eyeGear.rotation.x=1+.19*load-.47*hit;
      }
      if(!eating.meal&&item&&!stone.visible)orchard.showMeal(item);
      heldFungus.visible=item?.kind==='woods';
      const time=W.uniforms.seconds.value;
      const feeding=eating.meal?.forced;
      if(heldFungus.visible){
        if(feeding){
          if(heldFungus.parent!==head)head.add(heldFungus);
          const lift=eating.meal.lift;
          heldFungus.position.set(0,-.51+.26*lift,-.46+.26*lift);
        }else if(heldFungus.parent!==grip){
          grip.add(heldFungus);
          heldFungus.position.set(0,-.4,.025);
        }
        heldFungus.scale.setScalar(.25-.06*(item.eaten||0));
        heldFungus.geometry=time>=item.rotsAt?heldFungus.userData.moldy:heldFungus.userData.fresh;
      }
      wings.visible=vitals.winged;
      for(const {s,arm,feathers,wing} of limbs){
        arm.visible=!wings.visible&&!normalWings.visible;
        if(normalWings.visible&&!flying){
          const flap=airborne?.39+.38*sin(time*14):-.17+.075*sin(time*3.4)+.18*weight*sin(stride);
          // Fold the right wing forward to bring food to the mouth or strike wood.
          const reach=s>0&&item?(swinging?swing:item.lift||0):0;
          wing.rotation.set(0,s*(.19+1.54*reach),s*(flap*(1-reach)+.25*reach),'YXZ');
        }
        feathers.visible=wings.visible;
        if(wings.visible)feathers.rotation.set(0,s*(feeding?1.57:.91),
          s*(feeding?.13+.37*eating.meal.lift:.26+.32*sin(time*8)),'YXZ');
      }
      if(flying){
        // Keep the takeoff pose. Cancel any torso lean so the gaze follows the camera.
        heading=yaw;
        root.rotation.y=heading;
        if(wings.visible)wings.rotation.y=feeding?0:vitals.wingYaw-heading;
        head.quaternion.copy(torso.quaternion).invert().multiply(lookPitch.setFromAxisAngle(right,pitch));
        return;
      }
      hand.arm.rotation.order='XYZ';
      hand.arm.rotation.y=0;
      const moving=dir.lengthSq()>.001;
      if(moving){
        const angle=Math.atan2(-dir.x,-dir.z)-heading;
        heading+=Math.atan2(sin(angle),cos(angle))*(1-Math.exp(-16*dt));
      }
      if(guard||firstPerson||aiming||(swinging&&swing>.01))heading=yaw;
      root.rotation.y=heading;
      if(wings.visible)wings.rotation.y=feeding?0:vitals.wingYaw-heading;
      if(bird.root.visible||vitals.lion)return;
      const speed=dt>0?travel/dt:0;
      // Advance each step by the distance used for the corresponding footfall.
      if(!airborne&&!swimming)stride=(stride+PI*travel/(speed>5?1.84:1.42))%(2*PI);
      if(wasSwimming!==swimming){motion.reset();wasSwimming=swimming}
      if(gear&&swimming)gear.rotation.x=.22;
      weight=T.MathUtils.damp(weight,moving&&travel>0?1:0,10,dt);
      if(swimming){
        // Tread in place, then lean into alternating arm pulls and flutter kicks.
        stroke+=dt*(2.45+3.3*weight);
        const lean=.26+.84*weight;
        torso.rotation.set(-lean,.075*sin(stroke),.11*weight*cos(stroke));
        head.rotation.set(lean-.08,-torso.rotation.y,-torso.rotation.z);
        const depth=W.waterLevel-W.ground(p.x,p.z);
        const sink=Math.min(1.6*vitals.submersion,Math.max(0,depth-1.44));
        const headHeight=vitals.drowning?-.07-sink+.03*sin(3*stroke):.22;
        hips.position.y=W.waterLevel-p.y+headHeight-.768*cos(lean)+.03*sin(2*stroke);
        for(const {s,thigh,shin,foot,arm,elbow} of limbs){
          const phase=stroke+(s<0?PI:0);
          thigh.rotation.x=-lean+.18*s*sin(2*stroke);
          shin.rotation.x=-.34+.22*s*cos(2*stroke);
          foot.rotation.x=-.48;
          const target=lean+(moving?-phase:.76+.35*cos(phase));
          const delta=target-arm.rotation.x;
          arm.rotation.x+=Math.atan2(sin(delta),cos(delta))*(1-Math.exp(-16*dt));
          arm.rotation.z=s*(.86-.48*weight+.22*sin(phase));
          elbow.rotation.x=.52+.4*sin(phase);
        }
        return;
      }
      const floor=root.parent.userData.floor||W.ground;
      motion.animate({dt,time,dir,heading,weight,stride,speed,airborne,vy,floor,p,item,
        gear:armed?gear:null,progress,guard,wings:wings.visible||normalWings.visible,recoil,braceFall});
      head.rotation.x-=.22*recoil;
      head.rotation.z-=tilt*.13*recoil;
    }
    function fall(velocity,spin=0){
      ward.visible=false;
      for(const balloon of balloons)balloon(false);
      if(gear)gear.visible=false;
      tool.visible=stone.visible=heldFungus.visible=false;
      orchard.showMeal(null);
      return W.ragdoll({root,hips,torso,head,pack,limbs,bird:vitals.lion?lion.root:bird.root},velocity,spin);
    }
    function reset(){
      stride=weight=heading=stroke=0;motion.reset();
      root.rotation.set(0,0,0);
      for(const {arm} of limbs)arm.rotation.set(0,0,0);
    }
    const creamWhite=new T.Color(0xffedc7);
    const colours={Skin:skin,Jacket:jacket,Pants:pants,Shoes:shoe,Gloves:gloves,Pack:canvas,
      Eyes:eyes,Brows:brows,Mouth:mouth,Sleeves:orange,Collar:gold,Belt:ink,Buckle:pins,Zip:zip,
      Knees:knees,Soles:sole,Toes:tips,Cuffs:cuffs,Pockets:mint,Straps:strap,Flap:pocket,
      Bedroll:sand,Clasps:buckles,Lining:lining,Cup:cream,String:cordColor};
    const previewSet=Array(4).fill({tier:2});
    function customize(outfit,tab){
      const {Jacket,Pack,Design}=outfit;
      orange.color.set(Jacket).lerp(creamWhite,.14);
      mint.color.set(Pack).lerp(creamWhite,.34);
      pocket.color.set(Pack).multiplyScalar(.64);
      for(const [key,m] of Object.entries(colours))if(outfit[key])m.color.set(outfit[key]);
      pack.visible=straps.visible=tab==='Pack';
      leather.visible=Design!=='Canvas';
      for(const part of roll)part.visible=Design!=='Daypack';
      headwear.dress(outfit,tab==='Hair');
      const gear=tab==='Gear';
      armour(gear?previewSet:vitals.armour,outfit);
      headwear.cover(gear);
      hood.visible=!gear;
      for(let i=0;i<balloons.length;i++){
        balloonSkins[i].color.set(outfit.Balloon);
        balloons[i](gear&&i===1,0);
      }
      for(const swatch of stained)swatch.clean.copy(swatch.material.color);
      lastMold=-1;
    }
    return {root,update,fall,reset,customize,
      get leadGrip(){return vitals.small||vitals.winged?null:tool.visible?eyeGear:gear}};
  }
  W.hiker=hiker;
})(Enoch);

;
(function(W){
  W.mouse=function(canvas,look,settings,useItem,quickMove,throwApple){
    const controls=settings.controls;
    let dragging=false,clickDistance=Infinity,rightTap=null;
    const mask=button=>[1,4,2][button];
    const arrow=document.getElementById('cursor');
    const menus=document.querySelectorAll('button[aria-haspopup=dialog],#hotbar button,#buildBar button,#fly');
    const locked=()=>document.pointerLockElement===canvas;
    let mode='free',pointing=false,buttons=0,buttonChanged=false;
    let x=0,y=0,captured=null;

    // Coordinates are offsets from the center. Browser pointer lock supplies
    // movement without snapping the arrow back to the original click position.
    function position(dx,dy){
      x=Math.max(-innerWidth/2,Math.min(innerWidth/2-1,dx));
      y=Math.max(-innerHeight/2,Math.min(innerHeight/2-1,dy));
      arrow.style.transform='translate('+x+'px,'+y+'px)';
      const px=innerWidth/2+x,py=innerHeight/2+y;
      for(const button of menus){
        const rect=button.getBoundingClientRect();
        button.classList.toggle('hovered',pointing&&rect.width>0&&px>=rect.left&&px<rect.right&&py>=rect.top&&py<rect.bottom);
      }
    }
    function free(){
      dragging=false;clickDistance=Infinity;rightTap=null;
      mode='free';
      pointing=false;
      buttons=0;
      buttonChanged=false;
      if(captured!==null&&canvas.hasPointerCapture(captured))canvas.releasePointerCapture(captured);
      captured=null;
      canvas.classList.remove('tracking','showArrow');
      for(const button of menus)button.classList.remove('hovered');
      if(locked())document.exitPointerLock();
    }
    function fallback(){
      // Some embedded browsers only deliver motion inside the game window.
      if(mode==='requesting')mode='local';
    }
    canvas.addEventListener('contextmenu',e=>e.preventDefault());
    canvas.addEventListener('pointerdown',e=>{
      if(settings.paused||e.pointerType!=='mouse')return;
      if(e.button===2&&e.shiftKey&&pointing){
        const index=[...document.querySelectorAll('#hotbar button')].findIndex(b=>b.offsetWidth&&b.classList.contains('hovered'));
        if(index>=0){e.preventDefault();quickMove(index);return}
      }
      if(e.button===0&&pointing){
        for(const button of menus)if(button.classList.contains('hovered')&&button.offsetWidth){
          button.click();
          return;
        }
      }
      if(e.button===2&&controls.rightThrow&&!settings.browsing){
        const overMenu=pointing&&Array.from(menus).some(b=>b.classList.contains('hovered')&&b.offsetWidth);
        if(!overMenu)rightTap={start:e.timeStamp,travel:0};
      }
      if(e.button===0)clickDistance=0;
      if(e.button!==controls.lock&&e.button!==controls.drag)return;
      if(e.button===1)e.preventDefault();
      if(e.button===controls.drag){
        // Capture the drag only. A free cursor keeps its screen position and visibility.
        dragging=true;
        if(!locked()){
          captured=e.pointerId;
          canvas.setPointerCapture(captured);
        }
        return;
      }
      pointing=false;
      // Keep receiving the whole drag even if an embedded view denies lock
      // and the physical pointer crosses the canvas boundary.
      if(!locked()){
        captured=e.pointerId;
        canvas.setPointerCapture(captured);
      }
      canvas.classList.add('tracking','showArrow');
      position(0,0);
      if(mode!=='free')return;
      mode='requesting';
      if(!canvas.requestPointerLock)return fallback();
      try{canvas.requestPointerLock()?.catch(fallback)}catch{fallback()}
    });
    function buttonChange(e){
      // Resolve a tap on release, leaving hold-to-look and wheel zoom immediate.
      if(rightTap&&e.button!==2)rightTap=null;
      if(e.type==='mouseup'&&e.button===2&&rightTap){
        const {start,travel}=rightTap;
        rightTap=null;
        if(e.target===canvas&&travel<6&&e.timeStamp-start<280)throwApple();
      }
      // A second mouse button fires mousedown without another pointerdown.
      if(e.type==='mousedown'&&e.button===0&&(e.buttons&2)&&e.target===canvas)clickDistance=0;
      if(e.type==='mouseup'&&e.button===0){
        if(clickDistance<6&&e.target===canvas)useItem();
        clickDistance=Infinity;
      }
      if(e.type==='mouseup'&&e.button===controls.drag){
        dragging=false;
        captured=null;
      }
      if(mode==='free')return;
      buttons=e.buttons;
      buttonChanged=true;
      if(e.type==='mouseup'&&e.button===controls.lock){
        captured=null;
        pointing=true;
        position(0,0);
      }
    }
    addEventListener('wheel',()=>{rightTap=null},{passive:true});
    addEventListener('mousedown',buttonChange,true);
    addEventListener('mouseup',buttonChange,true);
    document.addEventListener('pointerlockerror',fallback);
    document.addEventListener('pointerlockchange',()=>{
      if(locked()){
        if(mode==='free'||settings.paused)free();
        else mode='locked';
      }else if(mode==='locked')free();
    });
    document.addEventListener('mousemove',e=>{
      if(settings.paused||(!e.movementX&&!e.movementY))return;
      if(e.buttons&1)clickDistance+=Math.hypot(e.movementX,e.movementY);
      if(rightTap&&(e.buttons&2))rightTap.travel+=Math.hypot(e.movementX,e.movementY);
      const loose=dragging&&(e.buttons&mask(controls.drag));
      if(mode==='free'){
        if(loose)look(e.movementX,e.movementY);
        return;
      }
      if(mode==='locked'&&locked()){
        // Chromium can send a recenter event with no buttons while one is
        // held, or a single large jump immediately after a button change.
        if(e.buttons!==buttons)return;
        const jump=buttonChanged&&Math.max(Math.abs(e.movementX),Math.abs(e.movementY))>180;
        buttonChanged=false;
        if(jump)return;
      }else if(mode!=='local'||e.target!==canvas)return;
      if(pointing)position(x+e.movementX,y+e.movementY);
      if(!pointing||loose)look(e.movementX,e.movementY);
    });
    canvas.addEventListener('pointerleave',e=>{
      if(e.pointerType==='mouse'&&mode==='local'&&!(buttons&mask(controls.lock))&&!pointing)free();
    });
    canvas.addEventListener('pointercancel',e=>{if(e.pointerType==='mouse')free()});
    addEventListener('resize',()=>{if(pointing)position(x,y)});
    addEventListener('keydown',e=>{if(e.key==='Escape')free()});
    addEventListener('blur',free);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)free()});
    return {free,get aiming(){return mode!=='free'&&!pointing}};
  };
})(Enoch);

;
(function(W){
  W.controls=function(){
    const storage='enoch-world.controls.v1';
    const hotbar=Array.from(document.getElementById('hotbar').children);
    const fields=[
      ['forward','Forward','KeyW'],['back','Backward','KeyS'],
      ['left','Move left','KeyA'],['right','Move right','KeyD'],
      ['sprint','Sprint','Shift'],['block','Block','KeyF'],['jump','Jump','Space'],
      ['build','Build structures','KeyB'],['throw','Throw apple','MouseRight'],['drop','Drop item','Backspace'],
      ['pick','Interact','KeyE'],['inventory','Inventory','Backquote'],['settings','Settings','KeyP'],
      ['closer','Zoom in','KeyI'],['farther','Zoom out','KeyO'],['reset','Reset camera distance','Digit0'],
      ['turnLeft','Turn left','ArrowLeft'],['turnRight','Turn right','ArrowRight'],
      ['up','Forward (alternate)','ArrowUp'],['down','Backward (alternate)','ArrowDown'],
      ...hotbar.map((slot,i)=>['slot'+i,'Hotbar '+(i+1),'Digit'+(i+1)])
    ];
    const defaults=Object.fromEntries(fields.map(([name,,code])=>[name,code]));
    const byId=id=>document.getElementById(id);
    const drag=byId('dragMouse'),lock=byId('lockMouse'),wheel=byId('wheel'),touch=byId('touchMove');
    for(const select of [drag,lock]){
      ['Hold left','Hold middle','Hold right'].forEach((text,i)=>select.add(new Option(text,i)));
    }
    const buttons={},mapping=new Map();
    const symbols={MouseRight:'Right-click',Minus:'−',BracketLeft:'[',BracketRight:']',Slash:'/',Period:'.',Comma:',',Backquote:'`',
      ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→'};
    const label=code=>symbols[code]||code.replace(/^(Key|Digit)/,'');
    const normalize=code=>code?.startsWith('Shift')?'Shift':code;
    let keys,pending=null,saved;
    try{saved=JSON.parse(localStorage.getItem(storage))}catch{}
    function load(data){
      keys={...defaults};
      const used=new Set(['Equal','KeyN']);
      // Preserve custom controls from older saves, excluding the reserved key.
      for(const [id] of fields){
        const code=data?.keys?.[id];
        if(typeof code==='string'&&!used.has(code)&&(id==='throw'||code!=='MouseRight')){
          keys[id]=code;
          used.add(code);
        }else keys[id]=null;
      }
      for(const [id] of fields)if(!keys[id]){
        keys[id]=[defaults[id],'KeyT',...Object.values(defaults)].find(code=>!used.has(code)&&(id==='throw'||code!=='MouseRight'));
        used.add(keys[id]);
      }
      drag.value=data?.drag??0;
      lock.value=data?.lock??2;
      wheel.value=data?.wheel??1;
      touch.value=data?.touch??'left';
    }
    // Migrate the old default without overwriting a custom binding.
    if(saved?.keys?.inventory==='KeyI'&&!saved.version&&!Object.values(saved.keys).includes('Backquote')){
      saved.keys.inventory='Backquote';
    }
    const version=saved?.version??0;
    if(saved?.keys?.throw==='KeyT'&&version<4)saved.keys.throw='MouseRight';
    if(saved?.keys&&version<3){
      const keys=saved.keys;
      if(['Equal','BracketRight'].includes(keys.closer)&&!Object.values(keys).includes('KeyI'))keys.closer='KeyI';
      if(keys.farther==='Minus'&&!Object.values(keys).includes('KeyO'))keys.farther='KeyO';
    }
    load(saved);
    function display(){
      mapping.clear();
      hotbar.forEach((slot,i)=>slot.dataset.key=label(keys['slot'+i]));
      for(const [id] of fields){
        mapping.set(keys[id],id);
        buttons[id].textContent=label(keys[id]);
        buttons[id].classList.remove('listening');
      }
      byId('inventoryButton').title='Inventory ('+label(keys.inventory)+')';
      byId('settingsButton').title='Settings ('+label(keys.settings)+')';
      byId('pick').querySelector('kbd').textContent=label(keys.pick);
    }
    function save(){
      try{localStorage.setItem(storage,JSON.stringify({version:4,keys,drag:drag.value,lock:lock.value,wheel:wheel.value,touch:touch.value}))}catch{}
      display();
    }
    let previous=[drag.value,lock.value];
    for(const select of [drag,lock,wheel,touch]){
      select.onchange=()=>{
        if(drag.value===lock.value){
          if(select===drag)lock.value=previous[0];else drag.value=previous[1];
        }
        previous=[drag.value,lock.value];
        save();
      };
    }
    function cancel(){
      if(!pending)return;
      pending=null;
      display();
    }
    for(const [id,name] of fields){
      const row=document.createElement('div'),button=document.createElement('button');
      buttons[id]=button;
      button.dataset.action=id;
      button.setAttribute('aria-label',name);
      row.append(name,button);
      byId('bindings').append(row);
      button.onclick=()=>{
        if(pending===id){cancel();return}
        cancel();
        pending=id;
        button.classList.add('listening');
        button.textContent='Press a key';
        button.focus();
      };
      if(id==='throw'){
        button.title='Press a key to change it or right-click here to restore Right-click';
        button.oncontextmenu=e=>{e.preventDefault();pending=null;keys.throw='MouseRight';save()};
      }
      button.onblur=cancel;
    }
    addEventListener('keydown',e=>{
      if(!pending)return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const code=normalize(e.code);
      if(code==='Escape'||code==='Tab'||code==='Equal'||code==='KeyN'||e.key==='!'){cancel();return}
      if(!code||e.repeat||e.ctrlKey||e.altKey||e.metaKey||code==='Unidentified')return;
      const other=mapping.get(code);
      if(other){
        // Keep mouse taps exclusive to throwing when swapping keyboard controls.
        keys[other]=keys[pending]==='MouseRight'?
          ['KeyT',...Object.values(defaults)].find(key=>!mapping.has(key)):keys[pending];
      }
      keys[pending]=code;
      pending=null;
      save();
    },true);
    display();
    return {
      action(e){
        // Check the typed character before the physical hotbar key. The
        // exclamation mark can be on a different key on other layouts.
        if(e.type==='keydown'&&W.mode==='survival'&&e.key==='!')return 'fly';
        if(W.mode==='god'&&e.code==='KeyN')return 'fly';
        return mapping.get(normalize(e.code));
      },cancel,
      reset(){cancel();load();previous=[drag.value,lock.value];save()},
      get rightThrow(){return keys.throw==='MouseRight'},
      get drag(){return Number(drag.value)},get lock(){return Number(lock.value)},
      get wheel(){return Number(wheel.value)},get walkLeft(){return touch.value==='left'}
    };
  };
})(Enoch);

;
(function(W){
  const storageKey='enoch-world.settings.v1';
  const profiles={
    low:    {scale:.68, grass:.32},
    medium: {scale:.85, grass:.64},
    high:   {scale:1,   grass:1}
  };
  W.settings=function({pause,resume,redraw,release,sound,vitals}){
    const panel=document.getElementById('settings'),start=document.getElementById('start');
    const controls=W.controls();
    const speed=panel.querySelector('#mouseSpeed');
    const volume=panel.querySelector('#volume');
    const radios=[...panel.querySelectorAll('[name=graphics]')];
    let saved;
    try{saved=JSON.parse(localStorage.getItem(storageKey))}catch{}
    let quality=radios.find(r=>r.value===saved?.quality)?.value||'high';
    if(Number.isFinite(saved?.speed))speed.value=saved.speed;
    if(Number.isFinite(saved?.volume))volume.value=saved.volume;
    function sync(){
      for(const radio of radios)radio.checked=radio.value===quality;
      for(const slider of [speed,volume]){
        const label=slider.value+'%';
        panel.querySelector('#'+(slider===speed?'speedValue':'volumeValue')).textContent=label;
        slider.setAttribute('aria-valuetext',label);
        slider.style.setProperty('--fill',100*(slider.valueAsNumber-slider.min)/(slider.max-slider.min)+'%');
      }
      sound.setVolume(volume.valueAsNumber/100);
    }
    function save(){
      try{localStorage.setItem(storageKey,JSON.stringify({quality,speed:speed.valueAsNumber,volume:volume.valueAsNumber}))}catch{}
    }
    sync();
    speed.oninput=volume.oninput=sync;
    speed.onchange=volume.onchange=save;
    for(const radio of radios)radio.onchange=()=>{
      quality=radio.value;
      save();redraw();
    };
    const godPanel=document.getElementById('godPanel'),stats=[...godPanel.querySelectorAll('input')];
    for(const slider of stats){
      slider.oninput=()=>{
        slider.parentElement.querySelector('output').textContent=slider.value;
        slider.style.setProperty('--fill',slider.value+'%');
        vitals.setStat(slider.id.slice(3).toLowerCase(),slider.valueAsNumber);
      };
      slider.style.setProperty('--fill','100%');
    }
    panel.querySelector('#defaults').onclick=()=>{
      if(!godPanel.hidden){
        for(const slider of stats){slider.value=100;slider.oninput()}
        return;
      }
      if(!document.getElementById('controls').hidden){controls.reset();return}
      quality='high';speed.value=100;volume.value=60;
      sync();save();redraw();
    };
    const tabs=[...panel.querySelectorAll('[role=tab]')];
    function select(tab){
      for(const button of tabs){
        const current=button===tab;
        button.tabIndex=current?0:-1;
        button.setAttribute('aria-selected',current);
        document.getElementById(button.getAttribute('aria-controls')).hidden=!current;
      }
      controls.cancel();
      panel.querySelector('#defaults').hidden=tab.id==='guideTab';
      panel.querySelector('#defaults').textContent=tab.id==='godTab'?'Reset stats':tab===tabs[0]?'Reset defaults':'Reset controls';
    }
    tabs.forEach((tab,i)=>{
      tab.onclick=()=>select(tab);
      tab.onkeydown=e=>{
        if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
        e.preventDefault();
        const delta=e.key==='ArrowRight'?1:-1;
        const shown=tabs.filter(button=>!button.hidden);
        const next=shown[e.key==='Home'?0:e.key==='End'?shown.length-1:(shown.indexOf(tab)+delta+shown.length)%shown.length];
        select(next);
        next.focus();
      };
    });
    const bag=document.getElementById('inventory');
    function menu(id,render){
      const dialog=document.getElementById(id),button=document.getElementById(id+'Button');
      const inventory=dialog===bag;
      function open(){
        if(!start.hidden||panel.open||dialog.open||document.getElementById('death').open)return;
        if(inventory){
          release();
          render();
          dialog.show();
          button.blur();
        }else{
          if(bag.open)bag.close();
          pause();
          render();
          dialog.showModal();
        }
      }
      function close(){
        if(!dialog.open)return;
        controls.cancel();
        dialog.close();
        button.blur();
        if(!inventory)resume();
      }
      button.onclick=()=>dialog.open?close():open();
      dialog.querySelector(inventory?'#closeInventory':'#closeSettings').onclick=close;
      dialog.oncancel=e=>{e.preventDefault();close()};
      addEventListener('keydown',e=>{
        if(!start.hidden)return;
        if(inventory&&dialog.open&&e.code==='Escape'){close();return}
        if(controls.action(e)===id&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.repeat){
          e.preventDefault();
          if(dialog.open)close();else open();
        }
      });
      return close;
    }
    panel.querySelector('#resume').onclick=menu('settings',()=>select(tabs[0]));
    return {
      menu,controls,
      get paused(){return !start.hidden||panel.open},
      get browsing(){return bag.open},
      get sensitivity(){return speed.valueAsNumber/100},
      get profile(){return profiles[quality]}
    };
  };
})(Enoch);

;
(function(W){
  W.vitals=function(woods,random=()=>Math.random()){
    const levels={health:100,stamina:100,hunger:100};
    const targets={...levels};
    // Simulation time keeps the recoil and screen edge in sync when paused.
    const reaction={kind:'',age:1,side:1,power:0,
      get amount(){
        if(this.age>=.58)return 0;
        const t=Math.max(0,(this.age-.09)/.49);
        return this.power*Math.min(1,.4+8*this.age)*(1-t*t*(3-2*t));
      }
    };
    function react(kind,loss){
      if(loss<=0||god)return;
      // Continuous drains pulse occasionally instead of restarting every frame.
      const drain=kind==='hunger'||kind==='drowning'||kind==='mold';
      if(drain&&reaction.age<.8&&levels.health>0)return;
      reaction.kind=kind;reaction.age=0;reaction.side*=-1;
      reaction.power=drain?(kind==='drowning'?.62:.44):Math.min(1,.28+.15*Math.sqrt(loss));
    }
    const meters=Object.keys(levels).map(name=>{
      const el=document.getElementById(name);
      return {name,el,number:el.querySelector('b'),last:100};
    });
    let winded=false,cooldown=0,drowning=false,rotSeconds=null,winged=false,feathered=false,chicken=false;
    const foodSeconds=10*60,visionDuration=30;
    let visionSeconds=0,recovery=0;
    let lion=false,god=false;
    let fungus=false,cycle=0,wanderYaw=0;
    // Two seconds of involuntary movement in each ten seconds of play.
    function wander(dt){
      if(!fungus)return;
      if(cycle<8&&cycle+dt>=8-1e-8)wanderYaw=random()*Math.PI*2;
      cycle+=dt;
      if(cycle>=10-1e-8)cycle=Math.max(0,cycle-10)%10;
    }
    function antidote(){
      if(!fungus)return;
      human();
      chicken=true;
    }
    function eatMane(){
      if(!lion&&!chicken&&!fungus&&rotSeconds!==null&&random()<.1){
        human();lion=true;
      }
    }
    function eatGoldenMushroom(){
      // Another bite cannot postpone the original death.
      if(levels.health&&!visionSeconds)visionSeconds=visionDuration;
    }
    const drain={sprint:7,tread:2.5,swim:5};
    const regen={walk:{seconds:1,points:1},rest:{seconds:1.5,points:3}};
    // Keep partial steps and rests separate so starting and stopping never
    // loses elapsed time or turns walking time into a larger resting bonus.
    const elapsed={walk:0,rest:0};
    function clearRegen(){elapsed.walk=elapsed.rest=0}
    function display(){
      if(god)Object.assign(levels,targets);
      for(const meter of meters){
        const n=Math.ceil(Math.max(0,levels[meter.name]-1e-8));
        if(meter.last===n)continue;
        meter.last=n;
        meter.el.style.setProperty('--level',n+'%');
        meter.el.setAttribute('aria-valuenow',n);
        meter.number.textContent=n;
      }
    }
    // The wings are a local effect. They never start the apple damage timer.
    let wingYaw=0,turnIn=0,seeking=false,lastShelf=null;
    function aimWings(p,now){
      // Roll once per course, then track the nearest living shelf as we move.
      // Skipping the last touch prevents circling the same trunk.
      if(turnIn<=0){
        turnIn=7;
        seeking=random()<.9;
        wingYaw=random()*Math.PI*2;
      }
      if(!seeking)return;
      const next=woods.nearestMoldy(p,now,lastShelf);
      if(next)wingYaw=Math.atan2(W.wrap(p.x-next.x),W.wrap(p.z-next.z));
    }
    function touchWoods(patch,p,now){
      if(chicken||fungus||lion)return false;
      // A sick human touching a fresh shelf grows normal wings. Only the
      // green wings from a spoiled shelf take over the arms and pull.
      if(!patch.moldy){
        if(rotSeconds!==null&&!winged)feathered=true;
        return false;
      }
      if(winged)return lastShelf!==patch;
      feathered=false;
      winged=true;
      lastShelf=patch;
      turnIn=0;
      aimWings(p,now);
    }
    function pull(dir,dt,p,now){
      if(!winged)return;
      turnIn-=dt;
      aimWings(p,now);
      const x=-Math.sin(wingYaw),z=-Math.cos(wingYaw);
      // Deliberate countersteering wins, even at diagonal keyboard angles.
      const input=Math.hypot(dir.x,dir.z);
      if(input>.15&&dir.x*x+dir.z*z<=-.68*input)return;
      // A sideways step deflects the wings less than their own pull.
      const strength=1.26;
      dir.x+=strength*x;dir.z+=strength*z;
      dir.clampLength(0,strength);
    }
    function eatWoods(moldy){
      if(!moldy||fungus)return;
      human();
      fungus=true;
      cycle=0;
    }
    function eatRottenApple(){
      if(rotSeconds===null)rotSeconds=0;
    }
    function human(){
      lion=fungus=chicken=winged=feathered=false;
      rotSeconds=null;
    }
    function reset(keepForm=false){
      if(!keepForm||lion)human();
      winded=drowning=winged=feathered=false;
      rotSeconds=null;
      cooldown=visionSeconds=recovery=0;clearRegen();
      reaction.age=1;reaction.kind='';reaction.power=0;reaction.side=1;
      levels.health=levels.stamina=levels.hunger=100;
      display();
    }
    function update(dt,activity='rest'){
      reaction.age=Math.min(1,reaction.age+dt);
      if(!levels.health)return;
      if(god){
        wander(dt);
        if(activity==='swim'||activity==='tread'){rotSeconds=null;winged=feathered=false}
        if(rotSeconds!==null)rotSeconds+=dt;
        visionSeconds=Math.max(0,visionSeconds-dt);
        return;
      }
      wander(dt);
      const water=activity==='swim'||activity==='tread';
      const before=levels.stamina,cost=water&&(chicken||fungus)?0:(drain[activity]||0);
      const emptyTime=cost?Math.max(0,dt-before/cost):0;
      const pulse=regen[activity];
      if(pulse&&before<100){
        const time=elapsed[activity]+Math.max(0,dt-cooldown);
        const count=Math.floor((time+1e-8)/pulse.seconds);
        elapsed[activity]=Math.max(0,time-count*pulse.seconds);
        levels.stamina=Math.min(100,before+count*pulse.points);
        if(levels.stamina===100)clearRegen();
      }else if(!pulse){
        clearRegen();
        levels.stamina=before-cost*dt;
      }
      if(levels.stamina<1e-7)levels.stamina=0;
      if(before>0&&!levels.stamina){
        winded=true;
        cooldown=Math.max(0,2-emptyTime);
      }else cooldown=Math.max(0,cooldown-dt);
      if(levels.stamina>=25)winded=false;
      drowning=water&&!chicken&&!fungus&&!levels.stamina;
      if(water){rotSeconds=null;winged=feathered=false}
      const infected=rotSeconds!==null;
      const hungerRate=(infected?2:1)*100/foodSeconds;
      const fedTime=Math.min(dt,levels.hunger/hungerRate);
      levels.hunger=Math.max(0,levels.hunger-hungerRate*dt);
      if(levels.hunger<1e-7)levels.hunger=0;
      const delay=recovery;
      recovery=Math.max(0,recovery-dt);
      if(!infected){
        const healTime=Math.max(0,Math.min(fedTime,drowning?dt-emptyTime:dt)-delay);
        levels.health=Math.min(100,levels.health+2*healTime);
      }
      const starvation=dt-fedTime,waterDamage=drowning?25*emptyTime:0;
      levels.health-=starvation+waterDamage;
      if(waterDamage>0)react('drowning',waterDamage);
      else if(starvation>0)react('hunger',starvation);
      if(infected){
        // Cross one damage threshold each second, even on uneven frames.
        const next=Math.min(14,rotSeconds+dt);
        const damage=Math.floor(next+1e-7)-Math.floor(rotSeconds+1e-7);
        rotSeconds=next;
        levels.health-=damage;
        react('mold',damage);
      }
      if(visionSeconds>0){
        visionSeconds-=dt;
        if(visionSeconds<1e-7){react('visions',levels.health);levels.health=0}
      }
      if(levels.health<1e-7)levels.health=visionSeconds=0;
      display();
    }
    function block(){
      if(god)return true;
      if(levels.stamina<10||!levels.health)return false;
      levels.stamina-=10;clearRegen();
      if(!levels.stamina){winded=true;cooldown=2}
      display();
      return true;
    }
    function hurt(damage,kind='hit'){
      if(god||damage<=0||!levels.health)return;
      react(kind,damage);
      levels.health=Math.max(0,levels.health-damage);
      recovery=5;
      display();
    }
    function land(speed,depth=0){
      if(this.balloons.some(Boolean))return;
      // Convert vertical impact energy to an equivalent drop in metres.
      // A deep landing softens a fall, but an extreme impact is still fatal.
      const drop=Math.max(0,speed)**2/(2*9.81);
      const cushion=3+Math.min(4,Math.max(0,depth))*4;
      const excess=Math.max(0,drop-cushion);
      // A 14 m drop onto land takes 25 HP. Larger impacts rise more steeply.
      hurt(Math.round(excess*25/11+.19*Math.max(0,excess-11)**2),'fall');
    }
    function bite(kind){
      if(!levels.health)return;
      if(kind==='mane'){
        for(const name of Object.keys(levels))levels[name]=Math.min(100,levels[name]+20);
        drowning=false;
        if(levels.stamina===100)clearRegen();
        if(levels.stamina>=25)winded=false;
      }else levels.hunger=Math.min(100,levels.hunger+7);
      display();
    }
    function rest(){
      levels.stamina=100;winded=false;cooldown=0;clearRegen();display();
    }
    function dine(amount){
      levels.hunger=Math.min(100,levels.hunger+amount);display();
    }
    return {reaction,rest,dine,setGod(enabled){god=enabled;display()},
      setStat(name,value){
        if(!god||!Object.hasOwn(targets,name)||!Number.isFinite(value))return;
        targets[name]=Math.min(100,Math.max(name==='health'?1:0,Math.round(value)));
        display();
      },
      balloons:[],armour:[],get protection(){return this.armour.reduce((sum,item)=>sum+(item?4*(1+item.tier):0),0)},
      hit(damage){
        if(god)return 0;
        const loss=Math.max(1,Math.round(damage*(1-this.protection/100)));
        hurt(loss);
        return loss;
      },
      update,reset,land,hurt,block,eatMane,get lion(){return lion},human,antidote,bite,touchWoods,pull,eatWoods,eatGoldenMushroom,eatRottenApple,
      get fungus(){return fungus},get small(){return chicken||fungus},
      get wandering(){return fungus&&cycle>=8-1e-8},get wanderYaw(){return wanderYaw},
      get feathered(){return feathered},get winged(){return winged},get wingYaw(){return wingYaw},get chicken(){return chicken},get canSprint(){return !winded},
      get visions(){return visionSeconds>0?1-visionSeconds/visionDuration:null},
      get dead(){return levels.health===0},get drowning(){return drowning},get submersion(){return drowning?1-levels.health/100:0},
      get mold(){return rotSeconds===null?0:Math.min(1,.12+rotSeconds/14)}
    };
  };
})(Enoch);

;
// Batch the trees, fruit and mold spots separately, independent of tree count.
(function(W){
  const T=THREE,branches=7,scale=W.treeScale;
  const fresh=15*60,rotten=5*60,cycle=fresh+rotten;
  function model(parts){
    const positions=[],colors=[];
    for(const [mesh,rgb] of parts){
      const {position}=(mesh.index?mesh.toNonIndexed():mesh).attributes;
      const c=new T.Color(rgb);
      for(let i=0;i<position.count;i++){
        positions.push(position.getX(i),position.getY(i),position.getZ(i));
        colors.push(c.r,c.g,c.b);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    g.computeVertexNormals();
    return g;
  }
  const angle=i=>i*Math.PI*2/branches;
  const height=i=>2.53+.15*Math.sin(i*4);
  function treeModel(){
    const parts=[[new T.CylinderGeometry(.115,.245,2.6,8).translate(0,1.25,0),0x834523]];
    for(let i=0;i<branches;i++){
      const a=angle(i),y=height(i);
      const limb=new T.CylinderGeometry(.063,.125,1.85,7)
        .rotateZ(-.92).translate(.77,y-.85,0).rotateY(-a);
      const leaves=new T.IcosahedronGeometry(1,1).rotateY(a).scale(1.15,.94,1.06)
        .translate(1.24,y,0).rotateY(-a);
      parts.push([limb,0x753d22],[leaves,[0x599831,0x70aa32,0x438332][i%3]]);
      if(i%2===0)parts.push([new T.IcosahedronGeometry(1,1)
        .scale(1.3,1.06,1.21).translate(.7,y+.81,0).rotateY(-a),0x80b738]);
    }
    // Keep the low fruiting boughs, with a full-height crown above them.
    const top=W.treeHeight/scale;
    parts.push([new T.CylinderGeometry(.12,.29,top-3,9).translate(0,(top-3)/2,0),0x804228]);
    for(let i=0;i<8;i++){
      const a=i*2.4,y=4.75+i*.89;
      const limb=new T.CylinderGeometry(.09,.17,2.85,7).rotateZ(-.59).translate(.69,y-.87,0).rotateY(-a);
      const leaves=new T.IcosahedronGeometry(1,1).scale(1.92,2.21,1.88).translate(1.29,y,0).rotateY(-a);
      parts.push([limb,0x753d22],[leaves,[0x549332,0x709f35,0x488033][i%3]]);
    }
    parts.push([new T.IcosahedronGeometry(1,1).scale(2.15,2.22,2.15).translate(0,top-2.22,0),0x86b539]);
    return model(parts);
  }
  function appleModel(){
    const skin=new T.SphereGeometry(.164,12,8);
    const pos=skin.attributes.position;
    for(let i=0;i<pos.count;i++){
      const y=pos.getY(i)/.164;
      pos.setXYZ(i,pos.getX(i)*(1+.13*y),.16*y-.038*y**9,pos.getZ(i)*(1+.13*y));
    }
    return model([
      [skin,0xffffff],
      [new T.CylinderGeometry(.012,.018,.205,5).rotateZ(-.12).translate(.01,.19,0),0x65381a],
      [new T.IcosahedronGeometry(1,0).scale(.106,.032,.063).rotateZ(.44).translate(.088,.242,0),0x96d83c]
    ]);
  }
  function moldModel(){
    const spots=[];
    for(let i=0;i<9;i++){
      const a=i*2.4,y=.082*Math.cos(i*4),r=Math.sqrt(.147**2-y*y);
      const patch=new T.IcosahedronGeometry(i%2?.052:.042,0);
      spots.push([patch.translate(r*Math.cos(a),y,r*Math.sin(a)),[0x25453a,0xdfeac9,0x84af74][i%3]]);
    }
    return model(spots);
  }
  // Fruit ages outside the bag. Stored fruit keeps its state at pickup.
  function spoilage(seconds){
    return seconds<0?0:Math.min(1,.61+.39*seconds/rotten);
  }
  W.rot=(apple,now)=>apple.groundFruit?1:spoilage((apple.storedAt??now)-apple.rotsAt);
  W.expired=(item,now)=>!item.kind&&item.storedAt===undefined&&now>=item.rotsAt+rotten;
  W.orchard=function(scene){
    const rng=W.random(Math.floor(W.worldRoll()*4294967296)),bloom=W.random(Math.floor(W.worldRoll()*4294967296)),trees=[],spawnDelay=5*60;
    function plant(x,z){
      const rotation=trees.length?rng()*2*Math.PI:1.89+.34*rng(),fruit=[];
      for(let i=0;i<branches;i++){
        const a=rotation+angle(i);
        // Vary starting sizes without pre-aging fruit. Stagger later blooms so
        // some branches still have fresh apples when the first harvest crumbles.
        const seed=trees.length?Math.floor(bloom()*241):[240,185,80,164,105,130,235][i];
        const born=seed<200?(200-seed)*1.5:0;
        fruit.push({x:x+1.82*scale*Math.cos(a),y:(height(i)-.85)*scale,z:z+1.82*scale*Math.sin(a),born,startSize:born?0:seed});
      }
      trees.push({x,z,rotation,fruit});
    }
    function dry(x,z){
      return Math.hypot(x-W.spawn.x,z-W.spawn.z)>=32&&x*x+z*z>=32**2&&W.ground(x,z)===0&&
        !W.ground(x-4,z-4)&&!W.ground(x+4,z-4)&&!W.ground(x-4,z+4)&&!W.ground(x+4,z+4);
    }
    plant(W.starter.x,W.starter.z);
    for(let i=-480;i<=480;i+=48)for(let j=-480;j<=480;j+=48){
      const x=i+30*(rng()-.5),z=j+30*(rng()-.5);
      if(dry(x,z))plant(x,z);
    }
    // The clearing gets one of five starting drops. Sample four other trees
    // without replacement, independently of the branch growth pattern.
    const drops=W.random(Math.floor(W.worldRoll()*4294967296));
    const available=trees.slice(1),starting=new Set([trees[0]]);
    while(starting.size<5)starting.add(available.splice(Math.floor(drops()*available.length),1)[0]);
    // Each empty ground slot has a 2% chance per five minutes. Sample the
    // waiting time once, including when the player is too far away to draw it.
    function nextDrop(now){
      return now+spawnDelay*(1+Math.floor(Math.log1p(-drops())/Math.log(.98)));
    }
    for(const tree of trees){
      tree.fruit.push({x:tree.x+2.1,z:tree.z-.55,y:.21,spawnAt:starting.has(tree)?0:nextDrop(0)});
    }
    const matrix=new T.Matrix4(),mat=new T.MeshLambertMaterial({vertexColors:true});
    const caps=W.mushroomPatches(scene,trees);
    const grove=new T.InstancedMesh(treeModel(),mat,trees.length);
    function batch(geometry,name,perFruit=1){
      const mesh=new T.InstancedMesh(geometry,mat,(trees.length+64)*(branches+1)*perFruit);
      mesh.name=name;
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      mesh.frustumCulled=false;
      scene.add(mesh);
      return mesh;
    }
    grove.name='Apple trees';
    scene.add(grove);
    const apples=batch(appleModel(),'Apples'),mold=batch(moldModel(),'Mold');
    const color=new T.Color(),red=new T.Color(0xff2c2e),brown=new T.Color(0x716038);
    trees.forEach(({x,z,rotation},i)=>{
      trees[i].mesh=grove;
      trees[i].slot=i;
      grove.setMatrixAt(i,matrix.makeRotationY(-rotation).scale({x:scale,y:scale,z:scale}).setPosition(x,0,z));
    });
    const planted=new T.InstancedMesh(grove.geometry,mat,64);
    planted.name='Planted apple trees';planted.count=0;planted.frustumCulled=false;scene.add(planted);
    function sow(x,z,now){
      if(planted.count>=planted.instanceMatrix.count)return null;
      plant(x,z);
      const t=trees.at(-1);
      t.mesh=planted;t.slot=planted.count++;
      for(const fruit of t.fruit){fruit.born=now+120;fruit.startSize=84}
      t.fruit.push({x:x+2.1,z:z-.55,y:.21,spawnAt:nextDrop(now+120)});
      return t;
    }
    // Reuse the parent's draw slot. A natural replacement cannot multiply
    // the number of trees or consume slots reserved for player plantings.
    function replaceTree(index,x,z,now){
      const old=trees[index];
      plant(x,z);
      const t=trees[index]=trees.pop();
      t.mesh=old.mesh;t.slot=old.slot;t.clearShade=old.clearShade;
      for(const f of t.fruit){f.born=now;f.startSize=84}
      // Alternate between the two known dry sites instead of drifting into a lake.
      t.fruit.push({x:old.x,z:old.z,y:.21,spawnAt:nextDrop(now)});
      t.mesh.setMatrixAt(t.slot,matrix.makeRotationY(-t.rotation).scale({x:scale,y:scale,z:scale}).setPosition(x,0,z));
      t.mesh.instanceMatrix.needsUpdate=true;
      t.mesh.boundingSphere=null;
      return t;
    }
    // Draw the last second of an apple as small pieces of skin, pulp and mold.
    const pieces=12;
    const crumbs=batch(model([[new T.IcosahedronGeometry(1,0),0xffffff]]),'Apple crumbs',pieces);
    const flecks=[0x824828,0x738a44,0xd7c799,0x532e20].map(hex=>new T.Color(hex));
    function crumble(fruit,t){
      if(t<0||t>=1)return;
      const base=fruit.spawnAt===undefined?fruit.y-.04:fruit.y;
      for(let i=0;i<pieces;i++){
        const a=i*2.4+fruit.x,r=(.05+.035*(i%3))*(1+t*5);
        const size=(.07+.008*(i%4))*(1-t);
        const y=base+.08*Math.cos(4*i)+t*(.38+.25*(i%5))-2.4*t*t;
        if(y<0)continue;
        matrix.makeRotationZ(a+t*(3+i)).scale({x:size,y:.74*size,z:size})
          .setPosition(fruit.x+r*Math.cos(a),y,fruit.z+r*Math.sin(a));
        crumbs.setMatrixAt(crumbs.count,matrix);
        crumbs.setColorAt(crumbs.count++,flecks[i%flecks.length]);
      }
    }
    // Keep the two oldest spoiled apples. A fallen apple has its own
    // ground slot and does not count against the hanging fruit limit.
    function limitRot(tree,now){
      if(now<(tree.nextRotCheck??fresh))return;
      const spoiled=[];
      let next=Infinity;
      for(const fruit of tree.fruit){
        if(fruit.spawnAt!==undefined)continue;
        const elapsed=now-fruit.born,age=elapsed<0?elapsed:elapsed%cycle;
        if(age>=fresh)spoiled.push({fruit,age});
        next=Math.min(next,now+(age>=fresh?cycle:fresh)-age);
      }
      if(spoiled.length>2){
        spoiled.sort((a,b)=>b.age-a.age);
        for(const {fruit,age} of spoiled.slice(2)){
          fruit.born=now-age+fresh;
          fruit.startSize=0;fruit.crumbled=fruit.born;
        }
      }
      tree.nextRotCheck=next;
    }
    let closest=null;
    function update(p,now){
      closest=null;
      crumbs.count=0;
      let count=0,spots=0,reach=2.4**2;
      for(const tree of trees){
        if(tree.felled)continue;
        limitRot(tree,now);
        if((p.x-tree.x)**2+(p.z-tree.z)**2>90**2)continue;
        for(const fruit of tree.fruit){
          // Use game time so fruit ages even when distant and freezes in Settings.
          const groundFruit=fruit.spawnAt!==undefined;
          if(groundFruit){
            if(now<fruit.spawnAt||now>=fruit.spawnAt+1200)continue;
          }else if(now<fruit.born)continue;
          const elapsed=groundFruit?fresh:now-fruit.born;
          const age=elapsed%cycle;
          if(elapsed>=cycle)crumble(fruit,age);
          else if(fruit.crumbled!==undefined)crumble(fruit,now-fruit.crumbled);
          const start=elapsed<cycle&&!groundFruit?fruit.startSize:0;
          const growthAge=age+start*Math.max(0,1-age/fresh);
          if(growthAge<15)continue;
          const growth=Math.min(1,Math.sqrt(growthAge/300));
          const rot=groundFruit?1:spoilage(age-fresh);
          const size=groundFruit?1.32:.22+.96*growth;
          const {x,z}=fruit;
          const ageOnGround=groundFruit?now-fruit.spawnAt:0;
          const y=groundFruit?fruit.y-.45*ageOnGround/1200+
            (fruit.spawnAt>0?Math.max(0,1.53-4.905*ageOnGround**2):0):fruit.y+.22*(1-size);
          matrix.makeRotationZ(groundFruit?.96:0).scale({x:size,y:size,z:size}).setPosition(x,y,z);
          apples.setMatrixAt(count,matrix);
          apples.setColorAt(count++,color.copy(red).lerp(brown,rot));
          if(rot>0){
            // The spots break through the skin as the apple spoils.
            const k=.97+.25*rot;
            mold.setMatrixAt(spots++,matrix.scale({x:k,y:k,z:k}));
          }
          if(growthAge<45)continue;
          const d=(p.x-x)**2+(p.z-z)**2;
          if(d<reach&&d+(p.y+(groundFruit?.2:1.38)-y)**2<2.4**2){
            reach=d;
            const bites=1+Math.max(0,Math.floor((size-.47)/.2));
            closest={fruit,x,y,z,bites,size,groundFruit,rotsAt:groundFruit?now:now-age+fresh};
          }
        }
      }
      if(crumbs.count){
        crumbs.instanceMatrix.needsUpdate=true;
        crumbs.instanceColor.needsUpdate=true;
      }
      apples.count=count;
      mold.count=spots;
      apples.instanceMatrix.needsUpdate=mold.instanceMatrix.needsUpdate=true;
      if(count)apples.instanceColor.needsUpdate=true;
      // The nearest fruit or mushroom gets both the label and the pickup.
      return closest=caps.near(p,now,reach)||closest;
    }
    function pick(now){
      if(!closest)return null;
      if(closest.kind){
        const item=caps.pick(closest,now);
        closest=null;
        return item;
      }
      const {fruit,bites,size,rotsAt,groundFruit}=closest;
      if(fruit.spawnAt===undefined){fruit.born=now;fruit.startSize=0}
      else {fruit.spawnAt=nextDrop(now);fruit.after=now}
      closest=null;
      return {bites,size,rotsAt,groundFruit};
    }
    // Use the same fruit and mold meshes in the hiker's hand.
    const held=new T.Mesh(apples.geometry,new T.MeshLambertMaterial({vertexColors:true}));
    const patches=new T.Mesh(mold.geometry,mat);
    held.name='Held apple';held.visible=false;held.add(patches);
    const {heldMushroom,heldMane}=caps;
    function showMeal(meal){
      heldMushroom.visible=meal?.kind==='golden';
      heldMane.visible=meal?.kind==='mane';
      if(heldMane.visible)heldMane.material.color.setHex(meal.moldy?0x729657:0xffffff);
      held.visible=!!meal&&!meal.kind;
      if(!held.visible)return;
      const remaining=1-.64*(meal.eaten||0)/meal.bites;
      held.scale.setScalar(.75*meal.size*remaining);
      const rot=meal.rot??W.rot(meal,W.uniforms.seconds.value);
      held.material.color.copy(red).lerp(brown,rot);
      patches.visible=rot>0;
    }
    return {trees,sow,replaceTree,mushrooms:caps.golden,plantMushrooms:caps.plant,
      update,pick,held,heldMushroom,heldMane,showMeal};
  };
})(Enoch);

;
(function(W){
  W.eating=function(orchard,vitals,sound){
    const secondsPerBite=.78;
    let meal=null,interrupted=null;
    function start(item,now){
      if(meal||!item||W.expired(item,now))return;
      meal={...item,rot:item.kind?0:W.rot(item,now),start:now,eaten:0,lift:0};
    }
    function forceFeed(item,now){
      // The wings take the cluster directly. Even a full bag can stay intact.
      interrupted=meal;
      meal={...item,forced:true,start:now,eaten:0,lift:0};
      orchard.showMeal(meal);
    }
    function update(now){
      if(meal){
        const phase=(now-meal.start)/secondsPerBite;
        if(!meal.kind)meal.rot=W.rot(meal,now);
        // Each trip from the hand to the mouth restores one bite of food.
        while(meal.eaten<meal.bites&&phase>=meal.eaten+.5){
          const biteTime=meal.start+(meal.eaten+.5)*secondsPerBite;
          if(W.expired(meal,biteTime))break;
          vitals.bite(meal.kind);
          sound?.bite(!meal.kind);
          meal.eaten++;
          if(!meal.kind&&meal.eaten===meal.bites)api.onCore?.();
          if(meal.kind==='mane')vitals.eatMane();
          if(meal.kind==='golden')vitals.eatGoldenMushroom();
          if(!meal.kind&&W.rot(meal,biteTime)>0)vitals.eatRottenApple();
        }
        meal.lift=Math.sin(Math.PI*phase)**2;
        if(phase>=meal.bites||W.expired(meal,now)){
          if(meal.kind==='woods')vitals.eatWoods(meal.rotsAt<=meal.start+meal.bites*secondsPerBite);
          if(interrupted)interrupted.start+=now-meal.start;
          meal=interrupted;
          interrupted=null;
        }
      }
      orchard.showMeal(meal);
    }
    function cancel(){
      meal=interrupted=null;
      orchard.showMeal(null);
    }
    const api={start,forceFeed,update,cancel,get meal(){return meal}};
    return api;
  };
})(Enoch);

;
(function(W){
  // Every grab makes a new object so bites, drops and item age stay independent.
  const creatures=[
    ['Villager','Wanders nearby','#dc9762','M1 13H31L23 10L21 4H11L9 10Z','#ffc254'],
    ['Zombie','Chases you','#8db973','M4 15V6L9 8L12 3L14 9L19 4L21 8L26 5L28 15L18 11L14 13Z','#364934'],
    ['AI person','Fights zombies','#d9986e','M4 15V8L9 4H22L28 8V15H20L16 11L12 15Z','#4395cc'],
    ['Chicken','Lays eggs','#ffcb63','M10 11V6Q12 1 15 7Q19 0 20 7Q25 4 23 11Z','#eb5145'],
    ['Cow','Gives milk','#fff0d3','M7 16Q0 13 1 8L8 11L14 8L12 16ZM18 8L25 10L31 8Q32 13 26 16Z','#4b3940'],
    ['Sheep','Gives wool','#775349','M4 15Q0 9 8 8Q7 1 14 5Q20 0 23 7Q32 7 28 16L23 13L17 15L10 13Z','#fff0d4'],
    ['Zombie dog','Hunts sheep','#586256','M5 17L2 2L13 8L18 8L30 2L27 17L21 12L16 14L10 11Z','#354340']
  ];
  function icon([name,,skin,shape,trim]){
    const eyes=name.startsWith('Zombie')?'#ffba44':'#1d2630';
    const nose=name==='Zombie dog'?'<ellipse cx="16" cy="24" rx="7" ry="5" fill="#d4d1aa"/><path d="M12 21H20L16 25Z" fill="#171f29"/><path d="M11 25L13 30L14 25M18 25L19 30L21 25" fill="#fff"/>':
      name==='Chicken'?'<path d="M11 21H21L16 26Z" fill="#e97423"/>':
      name==='Cow'?'<rect x="8" y="21" rx="4" width="16" height="8" fill="#f59997"/><path d="M12 24V26M20 24V26" stroke="#593531" stroke-width="2"/>':
      '<path d="M13 24H19" stroke="#553534" stroke-width="2"/>';
    return '<svg aria-hidden="true" viewBox="0 0 32 32"><rect x="5" y="7" width="22" height="21" rx="8" fill="'+skin+'"/>'+
      '<path d="'+shape+'" fill="'+trim+'"/><path d="M11 16V20M21 16V20" stroke="'+eyes+'" stroke-width="3"/>'+nose+'</svg>';
  }
  W.catalog=function(panel,work,showIcon,give,spawn){
    let tier=0;
    const status=document.createElement('output');
    status.setAttribute('aria-live','polite');
    function draw(living=false){
      const tabs=document.createElement('div');tabs.className='tierPicker catalogTabs';
      for(const name of ['Items','Creatures']){
        const button=document.createElement('button');button.textContent=name;
        button.id='show'+name;
        button.setAttribute('aria-pressed',String(living===(name==='Creatures')));
        button.onclick=()=>draw(name==='Creatures');
        tabs.append(button);
      }
      panel.replaceChildren(tabs,status);
      if(living){
        status.textContent='Choose a creature to spawn nearby';
        const grid=document.createElement('div');grid.className='creatures';panel.append(grid);
        for(const spec of creatures){
          const [name,detail]=spec,button=document.createElement('button');
          button.id='spawn-'+name.toLowerCase().replace(' ','-');
          button.setAttribute('aria-label','Spawn '+name);
          button.innerHTML=icon(spec)+'<b>'+name+'</b><small>'+detail+'</small>';
          button.onclick=()=>{
            if(W.mode==='god'&&!panel.hidden)status.textContent=spawn(name);
          };
          grid.append(button);
        }
        return;
      }
      status.textContent='Choose an item to take it';
      let grid;
      function section(label){
        const h=document.createElement('h2');
        h.textContent=label;panel.append(h);
        grid=document.createElement('div');grid.className='itemGrid';panel.append(grid);
      }
      function entry(id,name,make,material){
        const button=document.createElement('button'),icon=document.createElement('span');
        button.id='get-'+id;button.setAttribute('aria-label','Take '+name);
        showIcon(icon,make(W.uniforms.seconds.value));
        const caption=document.createElement('small');caption.textContent=name;
        button.append(icon,caption);grid.append(button);
        button.onclick=()=>{
          if(W.mode!=='god'||panel.hidden)return;
          if(material!==undefined){
            work.collect(material,10);
            status.textContent=W.materials[material]+'  ·  '+work.supplies(material)+' held';
          }else{
            const index=give(make(W.uniforms.seconds.value));
            status.textContent=index<0?'Backpack full':name+(index<5?'  ·  Hotbar '+(index+1):'  ·  Backpack '+(index-4));
          }
        };
      }
      section('Tools and armour');
      const tiers=document.createElement('div');tiers.className='tierPicker';
      grid.before(tiers);
      const gear=()=>{
        grid.replaceChildren();
        for(const button of tiers.children)button.setAttribute('aria-pressed',String(button.value===String(tier)));
        for(const type of [...W.tools,...W.armourTypes]){
          const kind=W.armourTypes.includes(type)?'armour':'tool';
          entry(type,W.toolName({type,tier}),()=>({kind,type,tier}));
        }
      };
      W.materials.slice(0,4).forEach((name,i)=>{
        const button=document.createElement('button');button.textContent=name;button.value=i;
        button.onclick=()=>{tier=i;grid=tiers.nextElementSibling;gear()};
        tiers.append(button);
      });
      gear();
      section('Essentials');
      entry('lead','Leaf lead',()=>({kind:'tool',type:'lead',tier:13}));
      entry('rock','Rock',()=>({kind:'rock'}));
      entry('watch','Pocket watch',()=>({kind:'tool',type:'watch',tier:0}));
      entry('balloon','Balloon',()=>({kind:'accessory',type:'balloon',tier:0}));
      entry('backpack','Leather backpack',()=>({kind:'accessory',type:'backpack',tier:9}));
      section('Food');
      entry('apple','Apple',t=>({size:1.18,bites:4,storedAt:t,rotsAt:t+900}));
      entry('mane',"Lion’s mane",()=>({kind:'mane',bites:1}));
      entry('golden','Golden mushroom',()=>({kind:'golden',bites:1}));
      entry('woods','Chicken of the woods',t=>({kind:'woods',bites:2,rotsAt:t+300}));
      entry('rot','Rotten apple',t=>({size:1.32,bites:5,groundFruit:true,storedAt:t,rotsAt:t}));
      entry('mold-mane','Moldy lion’s mane',()=>({kind:'mane',bites:1,moldy:true}));
      entry('mold-woods','Moldy chicken of the woods',t=>({kind:'woods',bites:2,rotsAt:t}));
      section('Materials · 10 at a time');
      W.materials.forEach((name,i)=>entry('material-'+i,name,()=>({type:name.toLowerCase(),tier:i}),i));
    }
    return draw;
  };
})(Enoch);

;
(function(W){
  W.inventory=function(settings,orchard,eating,woods,rocks,elves,vitals,sound,work,delve,garden,release,spawn){
    const byId=id=>document.getElementById(id);
    const pick=byId('pick'),badge=byId('bagCount'),slots=byId('slots');
    const hold=byId('hold'),discard=byId('discard'),capacity=byId('capacity');
    // Preserve pickup order across two disjoint sets of slots. Hold an item
    // by identity so a swap, fresh pickup or expired apple cannot equip another.
    const hotbar=Array.from(byId('hotbar').children),quick=byId('quickSlots');
    const base=hotbar.length+24;
    const items=Array(base).fill(null),buttons=[];
    let equipped=null;
    const now=()=>W.uniforms.seconds.value;
    const point=new THREE.Vector3();
    let selected=0,atCounter=false,swapping=false,dragging=null;
    const names={golden:'Golden mushroom',mane:"Lion's mane",woods:'Chicken of the woods',rock:'Rock'};
    const goldenCount=()=>items.reduce((n,item)=>n+(item?.kind==='golden'?1:0),0);
    function trade(){
      if(!vitals.fungus||goldenCount()<elves.price)return;
      // Remove exactly the price, including when the bag is completely full.
      let due=elves.price;
      for(let i=items.length-1;i>=0&&due;i--){
        if(items[i]?.kind!=='golden')continue;
        items[i]=null;due--;
      }
      close();count();pick.hidden=true;atCounter=false;
      elves.deliver(now());
      vitals.antidote();
      document.body.classList.add('homecoming');
    }
    // The label and the E action always refer to the same reachable object.
    function place(target,camera){
      camera.updateMatrixWorld();
      point.set(target.x,target.y??1,target.z).project(camera);
      const x=(point.x+1)*innerWidth*.5,y=(1-point.y)*innerHeight*.5;
      // A trunk can push the camera into first person at arm's length.
      // Keep the touch action reachable even when the object is below the lens.
      const outside=point.z>1||point.z< -1||x<0||x>innerWidth||y<0||y>innerHeight;
      pick.hidden=outside&&!navigator.maxTouchPoints;
      if(outside||(equipped&&navigator.maxTouchPoints)){
        pick.style.left=(innerWidth-84)+'px';
        pick.style.top=(innerHeight*.57)+'px';
        return;
      }
      pick.style.left=THREE.MathUtils.clamp(x,78,innerWidth-78)+'px';
      pick.style.top=THREE.MathUtils.clamp(y-(equipped?104:16),equipped?130:58,innerHeight-104)+'px';
    }
    const toggle=byId('craftToggle'),panel=byId('craft');
    const itemToggle=byId('itemToggle'),catalog=byId('catalog');
    function craft(on,stove=false,itemsOpen=false){
      if(swapping)select(selected);
      const god=W.mode==='god';
      itemToggle.hidden=!god;
      catalog.hidden=!god||!itemsOpen;
      itemToggle.textContent=catalog.hidden?'Items':'Backpack';
      panel.hidden=!on;
      byId('inventory').classList.toggle('crafting',on||!catalog.hidden);
      toggle.textContent=on?'Backpack':'Craft';
      byId('inventoryTitle').textContent=on?'Crafting':!catalog.hidden?'Items':'Backpack';
      if(!catalog.hidden)drawCatalog();
      if(on)work.render(stove);
      byId('inventory').scrollTop=0;
    }
    const worn=Array(11).fill(null);
    const parts=['Head','Torso','L arm','R arm','L leg','R leg','Pack','Helmet','Chest','Legs','Boots'];
    const body=['M12 2a5 5 0 1 0 .01 10A5 5 0 0 0 12 2ZM4 22v-3q8-9 16 0v3',
      'M8 3q4 6 8 0l6 4-3 5-2-1v10H7V11l-2 1-3-5Z',
      'M13 4q-3-3-6 1L5 15q0 4 4 4h10l1-4-10-1Z','M11 4q3-3 6 1l2 10q0 4-4 4H5l-1-4 10-1Z',
      'M9 3h7l-2 18H5v-3l5-2Z','M15 3H8l2 18h9v-3l-5-2Z'];
    const tool=type=>items.find(t=>t?.type===type)||worn.find(t=>t?.type===type);
    function slot(type){
      const item=tool(type);
      return item&&worn.includes(item)?items.length+worn.indexOf(item):items.indexOf(item||null);
    }
    function fits(item,i){
      if(item?.type==='balloon')return i===2||i===3;
      return i<6?item?.type==='watch':i===6?item?.type==='backpack':item?.type===W.armourTypes[i-7];
    }
    function wear(i,src=worn[i]?-1:selected){
      // Removing a pack must leave room for everything, including the pack.
      const removing=src<0;
      if(removing&&!worn[i])return;
      if(!removing&&!fits(items[src],i))return;
      if(i===6&&removing){
        if(items.filter(Boolean).length>=base)return;
        for(const extra of items.splice(base))if(extra)items[items.indexOf(null)]=extra;
        buttons.length=base;
      }
      if(removing)src=items.indexOf(null);
      if(src<0)return;
      [worn[i],items[src]]=[items[src],worn[i]];
      if(i===6&&worn[i]&&items.length===base)items.push(...Array(6).fill(null));
      selected=src;
      render();
    }
    function quickMove(i){
      if(settings.paused||vitals?.dead||!items[i])return;
      const matching=worn.findIndex((piece,index)=>!piece&&fits(items[i],index));
      if(matching>=0){wear(matching,i);return}
      if(items[i].type==='balloon')return;
      const bar=i<hotbar.length;
      const dest=items.findIndex((item,index)=>!item&&(index<hotbar.length)!==bar);
      if(dest<0)return;
      items[dest]=items[i];items[i]=null;
      if(bar&&equipped===items[dest])equipped=null;
      selected=dest;render();
    }
    function shortcut(button,moveItem,item=null){
      button.onpointerdown=e=>{
        if(e.pointerType==='mouse'&&e.button===0)dragging=item;
        if(e.button!==2||!e.shiftKey)return;
        e.preventDefault();moveItem?.();
      };
    }
    function gear(){
      const accessories=byId('accessories'),armour=byId('armour');
      accessories.replaceChildren();armour.replaceChildren();
      vitals.armour=worn.slice(7);
      vitals.backpack=!!worn[6];
      vitals.balloons=[worn[2]?.type==='balloon',worn[3]?.type==='balloon'];
      byId('defence').textContent=vitals.protection+'%';
      worn.forEach((item,i)=>{
        const button=document.createElement('button');
        const ghost=i<6?'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.6"><path d="'+body[i]+'"/></svg>':
          W.toolIcon({type:i===6?'backpack':W.armourTypes[i-7],tier:1});
        button.innerHTML=(item?W.toolIcon(item):ghost)+'<span>'+parts[i]+'</span>';
        button.title=item?'Remove '+W.toolName(item):'Equip on '+parts[i];
        button.setAttribute('aria-label',(i===6?'Backpack':parts[i])+(item?', '+button.title:' slot'));
        button.classList.toggle('worn',!!item);
        button.disabled=item?!items.includes(null):!fits(items[selected],i);
        if(i===6&&item&&items.filter(Boolean).length>=base){
          button.disabled=true;button.title='Free space before removing the backpack';
        }
        button.onclick=()=>wear(i);
        if(item)shortcut(button,()=>wear(i));
        (i<7?accessories:armour).append(button);
      });
    }
    let drawCatalog;
    if(work){
      for(const id of ['inventory','hotbar'])byId(id).oncontextmenu=e=>{
        if(e.shiftKey)e.preventDefault();
      };
      drawCatalog=W.catalog(catalog,work,showIcon,item=>{
        const i=items.indexOf(null);
        if(i<0||W.mode!=='god')return -1;
        items[i]=item;selected=i;render();sound.pickup(item.kind==='rock');
        return i;
      },spawn);
      itemToggle.onclick=()=>craft(false,false,catalog.hidden);
      toggle.onclick=()=>craft(panel.hidden);
      work.connect({slot,tool,refresh:render,
        countRocks:()=>items.filter(item=>item?.kind==='rock').length,
        spendRocks(n){
          for(let i=items.length-1;n>0&&i>=0;i--){
            if(items[i]?.kind==='rock'){items[i]=null;n--}
          }
        },
        give(item){
        const index=slot(item.type);
        if(index<0)return false;
        if(index>=items.length){worn[index-items.length]=item;return true}
        if(equipped&&equipped===items[index])equipped=item;
        selected=index;items[index]=item;
        return true;
      }});
    }
    let local=null;
    const close=settings.menu('inventory',()=>{if(work)craft(false);render()});

    function count(){
      const used=items.filter(Boolean).length;
      badge.hidden=!used;
      badge.textContent=used;
      const ready=items.slice(0,hotbar.length).filter(Boolean).length;
      capacity.textContent=(used-ready)+' / '+(items.length-hotbar.length);
      byId('barCount').textContent=ready+' / '+hotbar.length;
      if(!items.includes(equipped))equipped=null;
      // Standing against a trunk can put the interaction prompt directly
      // under the mouse. Leave E active and let a stone hit the tree.
      pick.style.pointerEvents=equipped&&!navigator.maxTouchPoints?'none':'';
      if(!items[selected])selected=items.findIndex(Boolean);
      hotbar.forEach((slot,i)=>paint(slot,i));
    }
    function take(){
      if(settings.paused)return;
      if(local?.lead&&equipped!==local.lead)return;
      if(local&&!local.recover){
        if(local.harvest){local.harvest()}
        else if(local.label==='Workbench'||local.stove){
          if(!settings.browsing)byId('inventoryButton').click();
          craft(true,local.stove);
        }else if(local.hole){garden.plant(local,now())}
        else{close();delve.travel(local)}
        local=null;pick.hidden=true;return;
      }
      if(!local&&delve?.inside)return;
      if(!local&&atCounter){trade();return}
      const next=items.indexOf(null);
      if(next<0)return;
      const item=local?.recover?local.recover():woods.nearby?woods.pick(now()):orchard.pick(now())||rocks?.pick(now());
      if(!item)return;
      local=null;
      if(!item.kind)item.storedAt=now();
      items[next]=item;
      sound?.pickup(item.kind==='rock');
      selected=next;
      pick.hidden=true;
      if(settings.browsing)render();else count();
    }
    pick.onclick=()=>{take();pick.blur()};
    function refreshHold(){
      hold.disabled=!items[selected];
      byId('drop').disabled=hold.disabled;
      if(items[selected]?.type==='balloon')hold.disabled=!worn.some((piece,i)=>!piece&&fits(items[selected],i));
      byId('throw').hidden=hold.disabled||!!items[selected]?.kind;
      hold.textContent=['accessory','armour'].includes(items[selected]?.kind)?'Wear':equipped&&equipped===items[selected]?'Put away':'Hold';
    }
    function drop(thrown=false){
      if(settings.paused||vitals?.dead||settings.browsing&&(!panel.hidden||!catalog.hidden))return;
      const i=settings.browsing?selected:items.indexOf(equipped);
      const item=items[i];
      if(!item||thrown&&item.kind||!release?.(item,thrown))return;
      items[i]=null;
      if(settings.browsing){
        render();
        if(thrown)close();
      }else count();
    }
    byId('drop').onclick=()=>drop(false);
    byId('throw').onclick=()=>drop(true);
    function update(p,time,camera,away=false,livestock=null,dropped=null){
      let changed=false;
      for(let i=items.length-1;i>=0;i--){
        if(!items[i]||!W.expired(items[i],time))continue;
        items[i]=null;
        changed=true;
      }
      if(changed){
        if(settings.browsing)render();else count();
      }
      // Keep rot in sync in both views without rebuilding buttons each frame.
      for(let i=0;i<(settings.browsing?items.length:hotbar.length);i++){
        const item=items[i];
        if(!item)continue;
        if(i<hotbar.length)ageIcon(hotbar[i].children[0],item,time);
        if(settings.browsing)ageIcon(buttons[i].children[0],item,time);
      }
      const indoor=delve?.inside;
      const bench=work?.update(p,time,away||indoor);
      const door=!indoor&&work?.structures?.near(p);
      // Aim at a door to let a follower through. Turn back to release the animal.
      const facingDoor=door&&camera&&(p.x-door.x)*Math.sin(camera.rotation.y)+(p.z-door.z)*Math.cos(camera.rotation.y)>.15;
      const leading=livestock?.lead&&!facingDoor?livestock:null;
      local=away?null:leading||door||(items.includes(null)&&dropped)||delve?.near(p)||(!indoor&&garden?.near(p))||bench||livestock||dropped;
      const nearby=!indoor&&orchard.update(p,time);
      const rock=!indoor&&rocks?.update(p,time);
      atCounter=!indoor&&!!vitals?.fungus&&elves.nearby(p);
      const golden=goldenCount();
      const target=local||(indoor?null:atCounter?elves.counter:woods.target||nearby||rock);
      if(!target||settings.browsing){pick.hidden=true;return}
      const full=(!local||local.recover)&&!atCounter&&!items.includes(null);
      const name=woods.nearby?'chicken of the woods':
        !nearby?'rock':nearby.kind?names[nearby.kind].toLowerCase():'apple';
      const missing=atCounter&&golden<elves.price;
      const offer=atCounter&&(missing?'Golden mushrooms · '+golden+'/'+elves.price:'Trade '+elves.price+' for antidote');
      const label=full?'Bag full':local?local.label:atCounter?offer:navigator.maxTouchPoints?'Interact':'to interact';
      const disabled=full||missing;
      if(pick.disabled!==disabled)pick.disabled=disabled;
      if(pick.lastChild.textContent!==label)pick.lastChild.textContent=label;
      const description=local||atCounter||full?label:'Interact with '+name;
      if(pick.ariaLabel!==description)pick.ariaLabel=description;
      if(camera)place(target,camera);
    }
    function select(i,arm=false){
      selected=i;swapping=arm;
      refreshHold();
      if(work)gear();
      buttons.forEach((slot,j)=>{
        slot.setAttribute('aria-pressed',j===i);
        slot.setAttribute('data-swapping',arm&&j===i);
      });
    }
    function ageIcon(icon,item,time){
      if(item.kind==='mane')icon.classList.toggle('spoiled',!!item.moldy);
      if(item.kind==='woods')icon.classList.toggle('spoiled',time>=item.rotsAt);
      if(!item.kind)icon.style.setProperty('--spots',Math.min(1,W.rot(item,time)*2));
    }
    function paint(slot,i){
      const item=items[i];
      const name=!item?'Empty slot':item.type?W.toolName(item):names[item.kind]||'Apple';
      slot.disabled=!item;
      slot.setAttribute('aria-pressed',!!item&&item===equipped);
      slot.setAttribute('aria-label',name+' '+(i+1-(i<hotbar.length?0:hotbar.length)));
      slot.title=name;
      slot.replaceChildren();
      if(!item)return;
      showIcon(slot,item);
    }
    function showIcon(slot,item){
      if(item.type){slot.innerHTML=W.toolIcon(item);return}
      const icon=document.createElement('i');
      if(item.kind)icon.className={rock:'rock',woods:'shelf',golden:'golden-cap',mane:'mane'}[item.kind];
      else icon.style.setProperty('--size',.5+.47*item.size);
      ageIcon(icon,item,now());
      slot.append(icon);
    }
    function move(i,from=selected){
      if(from<0||from===i||!items[from])return;
      [items[from],items[i]]=[items[i],items[from]];
      selected=i;
      render();
    }
    function render(){
      dragging=null;
      slots.replaceChildren();quick.replaceChildren();
      count();
      items.forEach((item,i)=>{
        const slot=document.createElement('button'),bar=i<hotbar.length;
        paint(slot,i);
        if(bar)slot.setAttribute('data-key',hotbar[i].dataset.key);
        // Clicking an empty destination moves the highlighted item, also on touch.
        if(!item&&selected>=0){
          slot.disabled=false;
          slot.setAttribute('aria-label','Move here, '+(bar?'hotbar ':'backpack ')+(bar?i+1:i+1-hotbar.length));
        }
        // Automatic highlights after a pickup never start a swap.
        slot.onclick=()=>{
          if(!item||(swapping&&selected!==i))move(i);
          else select(i,!swapping);
        };
        // Mouse drags can end on another button. Touch keeps native
        // scrolling and swaps items with two taps.
        shortcut(slot,item?()=>quickMove(i):null,item);
        slot.onpointerup=e=>{
          if(e.pointerType!=='mouse'||e.button!==0||!dragging)return;
          const from=items.indexOf(dragging);dragging=null;
          if(from!==i)move(i,from);
        };
        buttons[i]=slot;
        (bar?quick:slots).append(slot);
      });
      select(selected);
      discard.disabled=selected<0;
    }
    function equip(i){
      if(['accessory','armour'].includes(items[i]?.kind)){
        const slot=worn.findIndex((piece,j)=>!piece&&fits(items[i],j));
        if(slot>=0)wear(slot,i);
        else if(items[i].kind==='armour')wear(7+W.armourTypes.indexOf(items[i].type),i);
        return;
      }
      equipped=equipped===items[i]?null:items[i];
      selected=i;
      count();
      close();
    }
    function useHeld(chop){
      if(!equipped||settings.paused||settings.browsing||vitals?.dead||eating.meal)return;
      const i=items.indexOf(equipped);
      if(i<0||W.expired(equipped,now()))return;
      if(equipped.kind==='rock'||equipped.kind==='tool'){chop(equipped);return}
      eating.start(equipped,now());
      items[i]=null;
      count();
    }
    function useSlot(i){
      if(settings.paused||vitals?.dead||!hotbar[i])return;
      if(settings.browsing){if(!work||panel.hidden&&catalog.hidden)move(i)}
      else if(items[i])equip(i);
    }
    hotbar.forEach((slot,i)=>{
      slot.onclick=()=>{slot.blur();useSlot(i)};
      shortcut(slot,()=>quickMove(i));
    });
    count();
    discard.onclick=()=>{
      if(selected<0)return;
      items[selected]=null;
      render();
    };
    hold.onclick=()=>equip(selected);
    return {take,drop,update,close,useSlot,useHeld,quickMove,get equipped(){return equipped},get hasWatch(){return worn.some(t=>t?.type==='watch')}};
  };
})(Enoch);

;
// These floating copies are scenery only. They never enter the pickup or contact lists.
(function(W){
  W.visions=function(scene,canvas,geometry){
    const T=THREE,group=new T.Group(),rng=W.random(952);
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    group.name='Mushroom visions';
    group.visible=false;
    scene.add(group);

    const glow={value:0},phase={value:0};
    const ghosts=new T.InstancedMesh(geometry,new T.ShaderMaterial({
      transparent:true,depthWrite:false,vertexColors:true,
      uniforms:{glow,phase},
      vertexShader:`
        uniform float phase;
        varying vec3 tint;
        varying float rim;
        void main(){
          vec4 eye=modelViewMatrix*instanceMatrix*vec4(position,1.);
          vec3 n=normalize(normalMatrix*mat3(instanceMatrix)*normal);
          rim=pow(1.-abs(dot(normalize(-eye.xyz),n)),2.);
          vec3 cap=mix(vec3(.49,.12,.98),vec3(.99,.33,.56),
              .5+.5*sin(phase+instanceMatrix[3].x+position.y*4.));
          tint=mix(cap,vec3(.87,1.,.96),smoothstep(.1,.55,color.b));
          gl_Position=projectionMatrix*eye;
        }`,
      fragmentShader:`
        uniform float glow;
        varying vec3 tint;
        varying float rim;
        void main(){
          gl_FragColor=vec4(tint+.68*rim,glow*(.52+.42*rim));
        }`
    }),24);
    ghosts.frustumCulled=false;
    group.add(ghosts);

    // Soft luminous spores rising between the caps.
    const points=new T.BufferGeometry(),seeds=[];
    for(let i=0;i<310;i++){
      const a=rng()*Math.PI*2,r=2+18*rng();
      seeds.push(r*Math.cos(a),rng()*10,r*Math.sin(a));
    }
    points.setAttribute('position',new T.Float32BufferAttribute(seeds,3));
    const spores=new T.Points(points,new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{glow,phase},
      vertexShader:`
        uniform float phase;
        varying float light;
        void main(){
          vec3 p=position;
          p.y=mod(p.y+phase*.57,10.)-1.;
          p.x+=.65*sin(phase+p.z);
          light=smoothstep(-1.,.5,p.y)*(1.-smoothstep(6.,9.,p.y));
          vec4 eye=modelViewMatrix*vec4(p,1.);
          gl_Position=projectionMatrix*eye;
          gl_PointSize=clamp(124./max(1.,-eye.z),3.,34.);
        }`,
      fragmentShader:`
        uniform float glow;
        varying float light;
        void main(){
          float r=length(gl_PointCoord-.5);
          float alpha=exp(-21.*r*r)*.55+exp(-210.*r*r);
          gl_FragColor=vec4(.66,1.,.95,alpha*glow*light);
        }`
    }));
    spores.frustumCulled=false;
    group.add(spores);
    const ghost=new T.Object3D();
    return function update(p,progress){
      if(progress===null){
        if(group.visible){group.visible=false;canvas.style.filter=''}
        return;
      }
      group.visible=true;
      group.position.copy(p);
      const t=phase.value=reduced.matches?0:progress*29;
      const strength=glow.value=T.MathUtils.smoothstep(progress,0,.055);
      // Color only the world. The HUD, pointer, backpack and menus stay readable.
      const hue=strength*(121+43*Math.sin(.44*t));
      canvas.style.filter='hue-rotate('+hue+'deg) saturate('+(1+.53*strength)+')';
      for(let i=0;i<ghosts.count;i++){
        const a=i*2.4+.085*t,r=4.6+(i%5)*2.6;
        ghost.position.set(r*Math.cos(a),1.35+(i%4)*.98+Math.sin(.84*t+i*2),r*Math.sin(a));
        ghost.rotation.set(.3*Math.sin(i+t*.38),a,.46*Math.cos(i+t*.52));
        ghost.scale.setScalar((.74+(i%3)*.47+.23*Math.sin(t+i))*(1+progress*.45));
        ghost.updateMatrix();
        ghosts.setMatrixAt(i,ghost.matrix);
      }
      ghosts.instanceMatrix.needsUpdate=true;
    };
  };
})(Enoch);

;
// Original low-poly scenery. Batch the masonry and road markings once at load.
(function(W){
  const T=THREE,{sin,cos,PI}=Math;
  function batch(offsetZ=0){
    const vertices=[],colors=[];
    function add(g,hex,x,y,z,rx=0,ry=0,rz=0){
      g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z+offsetZ);
      const c=new T.Color(hex),pos=g.attributes.position;
      for(let i=0,n=g.index?.count??pos.count;i<n;i++){
        const j=g.index?g.index.getX(i):i;
        vertices.push(pos.getX(j),pos.getY(j),pos.getZ(j));
        colors.push(c.r,c.g,c.b);
      }
    }
    function box(hex,x,y,z,w,h,d,rx,ry,rz){
      add(new T.BoxGeometry(w,h,d),hex,x,y,z,rx,ry,rz);
    }
    function build(parent,name,lit=true){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      g.computeVertexNormals();
      const Material=lit?T.MeshLambertMaterial:T.MeshBasicMaterial;
      const mesh=new T.Mesh(g,lit==='limestone'?W.limestone(g,parent):new Material({vertexColors:true}));
      mesh.name=name;
      parent.add(mesh);
      return mesh;
    }
    return {add,box,build};
  }
  W.sceneryBatch=batch;
  const extrude=(shape,depth)=>new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:14});
  function arch(rise,radius){
    const shape=new T.Shape();
    shape.moveTo(-radius,0);shape.lineTo(-radius,rise);
    shape.absarc(0,rise,radius,PI,0,true);
    shape.lineTo(radius,0);shape.closePath();
    return shape;
  }
  function trim(b,colors,z,rise,r,width,depth,count){
    for(let i=0;i<count;i++){
      const a=PI*i/count+.005,h=PI*(i+1)/count-.005;
      const top=r+width*(i===(count-1)/2?1.24:1),shape=new T.Shape();
      shape.moveTo(r*cos(a),r*sin(a));
      shape.lineTo(top*cos(a),top*sin(a));shape.lineTo(top*cos(h),top*sin(h));
      shape.lineTo(r*cos(h),r*sin(h));shape.closePath();
      b.add(extrude(shape,depth),colors[i%colors.length],0,rise,z);
    }
  }
  const ink=0x182331,iron=0x455260,gold=0xe99925,highlight=0xffdb61,light=0xfff4bd;
  function tunnel(b,lamps){
    const {box,add}=b;
    const shell=new T.Shape();
    shell.moveTo(-7,0);shell.lineTo(-3,0);shell.lineTo(-3,1.55);
    shell.absarc(0,1.55,3,PI,0,true);
    shell.lineTo(3,0);shell.lineTo(7,0);shell.lineTo(7,6.48);
    shell.lineTo(-7,6.48);shell.closePath();
    add(extrude(shell,16),0x3c4654,0,0,9);
    box(0x525a64,0,-.15,17,14,.31,16.3);
    box(0x2b3642,0,.018,17,5.5,.02,16.2);
    const stone=[0x939da0,0x78858b,0xadb4b1,0x87939c];
    for(const z of [8.64,24.99]){
      trim(b,stone,z,1.55,3,.83,.37,17);
      for(const side of [-1,1]){
        for(let i=0;i<3;i++)box(stone[i],3.42*side,.26+.52*i,z+.18,.84,.49,.38);
        box(iron,side*4.68,2.5,z+.15,.74,5,.54);
        box(0x839099,side*4.68,.56,z+.15,1.03,1.12,.68);
        box(gold,side*4.68,4.68,z+.15,.9,.16,.64);
        box(iron,side*4.68,2.7,z+.28,.55,1.56,.54);
        lamps.box(light,side*4.68,2.7,z+.29,.32,1.31,.6);
      }
      box(iron,0,5.95,z+.18,13,.34,.6);
      box(gold,0,5.83,z+.18,12.86,.08,.64);
    }
    for(let i=0;i<5;i++){
      const z=10.3+i*3.35;
      trim(b,[0x253240],z,1.55,2.91,.12,.18,15);
      box(ink,0,4.38,z,1.55,.14,.48);
      lamps.box(light,0,4.28,z,1.39,.055,.38);
      for(const side of [-1,1]){
        box(iron,side*2.94,.76,z,.15,1.55,.23);
        lamps.box(0xffbd43,side*2.82,.72,z,.12,.33,.55);
        lamps.box(0xffcc5c,side*.33,.036,z+.32,.82,.012,.125,0,-side*.59);
      }
    }
    for(const s of [-1,1]){
      box(0xa9a291,s*2.62,.11,17,.69,.19,15.9);
      lamps.box(0xffbe41,s*2.26,.13,17,.055,.095,15.9);
    }
  }
  function road(b,lamps){
    const {box}=b;
    box(0x283342,0,-.054,0,126,.14,20.5);
    for(const z of [-6,-2,2,6]){
      for(let i=-15;i<=15;i++){
        if(i)box(0xffce68,i*4,.024,z,2.2,.011,.125);
      }
    }
    for(let i=-12;i<=12;i++)box(0xedead5,0,.025,i*.8,4.4,.014,.41);
    for(const s of [-1,1]){
      box(0xebe6d7,0,.025,s*9.9,126,.012,.12);
      box(0x495260,0,-.084,s*10.4,126,.2,.68);
      for(const q of [-1,1]){
        box(0xd1d7d2,q*33,.61,s*10.35,58,.32,.12);
        box(iron,q*33,.46,s*10.35,58,.06,.18);
        for(let x=4;x<=62;x+=3){
          box(iron,x*q,.43,s*10.35,.135,.89,.14);
          lamps.box(0xff9932,x*q,.85,s*10.35,.16,.15,.175);
        }
        // Amber crossing beacons on both shoulders.
        box(iron,3.3*q,1.42,11.4*s,.14,2.84,.14);
        box(ink,3.3*q,2.42,11.4*s,.72,.72,.095,0,0,PI/4);
        box(0xfac033,3.3*q,2.42,11.4*s,.63,.63,.1,0,0,PI/4);
        box(ink,3.3*q,2.49,11.4*s,.075,.3,.11);
        box(ink,3.3*q,2.24,11.4*s,.075,.075,.11);
        lamps.box(0xffac29,3.3*q,2.99,11.4*s,.24,.25,.24);
      }
    }
  }
  function portal(root,b,lamps){
    const {box,add}=b;
    const outer=arch(3.05,2.48);
    add(extrude(outer,1.1),0x5c3218,0,0,-11.65);
    trim(b,[gold,0xffc344,0xfaaa25],-10.56,3.05,1.6,.77,.26,13);
    trim(lamps,[highlight],-10.27,3.05,1.58,.08,.06,31);
    box(0x705033,0,-.075,-8.33,6.1,.2,4.57);
    for(const s of [-1,1]){
      box(gold,1.99*s,1.52,-10.45,.78,3.05,.42);
      box(0x8c4b1c,1.99*s,1.5,-10.22,.37,2.66,.09);
      box(highlight,1.99*s,1.5,-10.15,.18,2.66,.08);
      lamps.box(highlight,1.61*s,1.52,-10.19,.09,3.04,.09);
      for(const y of [.24,2.91])box(0xffb52f,2*s,y,-10.45,1,.37,.85);
      lamps.box(0xffbb39,s*1.54,.032,-8.38,.09,.019,4.25);
      box(ink,s*2.66,.72,-9.5,.39,1.44,.39);
      box(gold,s*2.66,1.47,-9.5,.53,.13,.53);
      lamps.add(new T.OctahedronGeometry(.34),light,s*2.66,1.9,-9.5);
    }
    box(gold,0,5.51,-10.38,.96,.96,.37,0,0,PI/4);
    lamps.box(light,0,5.51,-10.16,.58,.58,.09,0,0,PI/4);
    const uniforms={time:{value:0},opened:{value:0}};
    const field=new T.Mesh(new T.ShapeGeometry(arch(3.05,1.59)),new T.ShaderMaterial({
      uniforms,
      vertexShader:`
        varying vec2 p;
        void main(){
          p=position.xy;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        uniform float time,opened;
        varying vec2 p;
        void main(){
          float edge=length(vec2(p.x,max(p.y-3.05,0.)))/1.59;
          float beams=sin(p.x*13.+1.8*sin(p.y*1.64-time*1.5+p.x*1.6))*.5+.5;
          float seam=smoothstep(.0,.028,abs(p.x));
          vec3 shut=mix(vec3(.59,.27,.035),vec3(.98,.68,.14),.28+edge*.42+.19*cos(p.x*14.))*seam;
          vec3 open=mix(vec3(1.,.55,.045),vec3(1.,1.,.87),.31+.47*(1.-edge)+beams*.22);
          gl_FragColor=vec4(mix(shut,open,opened)+vec3(.27,.24,.14)*pow(edge,6.),1.);
        }`
    }));
    field.name='Golden door';
    field.position.set(0,0,-17.52);
    root.add(field);
    return (time,open)=>{uniforms.time.value=time;uniforms.opened.value=open?1:0};
  }
  function cavern(b,lamps,stone){
    const {box,add}=b,random=W.random(617);
    const shades=[0x525f70,0x6a7480,0x84898b,0x495667,0x9a9a91];
    const rock=(x,y,z,w,h,d)=>{
      const g=new T.DodecahedronGeometry(1).scale(w,h,d);
      stone.add(g,shades[Math.floor(random()*shades.length)],x,y,z,.1*random(),.24*random(),.08);
    };
    // Stone apron and a continuous enclosed hall under the mountainside.
    box(0x6a7380,0,-.22,-2,126,.44,37);
    box(0x212c3b,0,12.7,-2,126,1,38);
    box(0x344052,0,6,-20,126,13,1.4);
    box(0x344052,0,9.5,16.4,126,6.2,1);
    for(const side of [-1,1]){
      box(0x344052,side*35,3,16.4,56,7,1);
      box(0x0f1825,side*62,6,-2,1,13,38);
      for(let i=0;i<26;i++){
        const w=1.4+random()*3;
        rock(side*(5+w+random()*8),1.5,28+random()*4,w,2+random()*6,3.7);
      }
      for(let i=0;i<22;i++){
        const w=.32+random()*1.24;
        rock(side*(4+w+random()*13),-.21,32+random()*6,w,w*.91,w*1.23);
      }
      for(let i=0;i<24;i++){
        const x=side*(4.8+i*2.5);
        rock(x,5,-21.4,2.9,6+random()*4,3.4);
        if(i>1)rock(x,5,18,2.9,6+random()*4,3);
      }
      for(let i=0;i<6;i++)rock(side*(i+.2),7.2,30,2.5,1.5+random(),2.5);
      for(let i=0;i<7;i++)rock(side*(i+1),9,-20.1,2.6,2.7,2.6);
      // Lit crossbeams and sloped supports frame each receding bay.
      for(let x=6;x<=60;x+=9){
        const u=x*side;
        box(iron,u,11.55,-2,1.1,1.2,36);
        for(const s of [-1,1]){
          box(iron,u,5,14.7*s,1,11,1);
          box(iron,u,9.35,12.3*s,.96,.81,7,-s*.68);
          box(ink,u,10.85,6*s,.88,.31,6.5);
          lamps.box(0xcdf6ff,u,10.65,6*s,.53,.1,6);
          box(ink,u,3.3,14.1*s,.5,3.9,.38);
          lamps.box(0xffb542,u,3.3,13.85*s,.21,3.5,.14);
        }
      }
    }
    for(const z of [-10,10]){
      box(ink,0,9.2,z,124,.4,.4);
      lamps.box(0xffbe4f,0,9.05,z,124,.2,.45);
    }
  }
  function car(root,lane,index,paint){
    const b=batch(),{box,add}=b,glass=0x244658,trim=0x101925,rim=0xb7cddd;
    // The cabin has raked glass, body-coloured pillars and a slightly tapered roof.
    const profile=new T.Shape();
    profile.moveTo(-1.57,.82);profile.lineTo(-.86,1.45);
    profile.lineTo(.49,1.45);profile.lineTo(1.34,.82);profile.closePath();
    add(extrude(profile,1.7),glass,0,0,-.85);
    box(paint,-.18,1.45,0,1.43,.085,1.75);
    box(paint,0,.595,0,4.54,.58,1.96);
    box(trim,0,.284,0,4.64,.14,2);
    box(paint,1.71,.878,0,1.17,.1,1.96,0,0,-.058);
    box(paint,-1.95,.89,0,.77,.13,1.96);
    for(const s of [-1,1]){
      box(paint,-1.21,1.156,s*.864,.13,.93,.07,0,0,-.83);
      box(paint,.896,1.165,s*.864,.11,1.02,.07,0,0,.91);
      box(trim,-.31,1.158,s*.864,.092,.56,.07);
      box(paint,.88,1.01,s*1.012,.32,.129,.27);
      box(trim,-.07,.764,s*.988,.26,.04,.05);
      box(0xfff7b4,2.281,.714,s*.694,.04,.16,.48);
      box(0xf41b19,-2.29,.696,s*.64,.042,.19,.61);
      box(0xfff2da,1.74,.922,s*.29,1.08,.014,.17,0,0,-.058);
      box(0xfff2da,-.18,1.498,s*.29,1.42,.012,.17);
      for(const x of [-1.44,1.43]){
        const disc=(r,d,c,z)=>add(new T.CylinderGeometry(r,r,d,14),c,x,.373,s*z,PI/2);
        disc(.36,.32,0x121822,.89);disc(.227,.045,rim,1.054);
        disc(.17,.052,trim,1.063);disc(.084,.063,rim,1.066);
      }
    }
    box(trim,2.29,.5,0,.04,.26,1.12);
    box(rim,-2.3,.54,0,.03,.18,.46);
    if(index){
      for(const s of [-1,1])box(trim,-2.04,1.05,.6*s,.1,.25,.11);
      box(trim,-2.08,1.18,0,.33,.08,2.16);
    }
    box(0x202733,0,.033,0,4.55,.012,2.07);
    const mesh=b.build(root,'Express car');
    mesh.rotation.y=lane.speed<0?PI:0;
    mesh.position.z=lane.z;
    return {mesh,lane,i:index};
  }
  W.passArt=function(scene,lanes){
    const root=new T.Group();
    root.name='Mountain crossing';root.position.set(W.pass.x,W.pass.y,W.pass.z);
    scene.add(root);
    const stone=batch(),lamps=batch();
    const crags=batch();
    road(stone,lamps);cavern(stone,lamps,crags);
    crags.build(root,'Tunnel outcrop','limestone');
    const arch=batch(7),ribs=batch(7),gate=batch(-7),trim=batch(-7);
    tunnel(arch,ribs);
    arch.build(root,'Stone entrance');ribs.build(root,'Tunnel lights',false);
    const animate=portal(root,gate,trim);
    gate.build(root,'Golden arch');trim.build(root,'Portal lights',false);
    stone.build(root,'Mountain pass');
    lamps.build(root,'Pass lights',false);
    const colors=[0xea3225,0x28b5f3,0xfdb927,0x7851cc,0x29cb8f,0xe76026,0xf1e2c6,0x458bff,0xb8de3e,0xf25197];
    const cars=[];
    for(const lane of lanes)for(let i=0;i<2;i++)cars.push(car(root,lane,i,colors[cars.length]));
    return {root,cars,animate};
  };
})(Enoch);

;
// Local Z runs from the arch (+32) across five lanes to the gate (-18).
(function(W){
  const {x:cx,z:cz,y:base,mouth}=W.pass;
  // Stagger the cars to leave a recurring gap for a walking player.
  const lanes=[44,-48,52,-56,60].map((speed,i)=>({
    z:8-4*i,speed,interval:3.2,phase:W.pass.traffic+1.2+i+[0,.22,-.16,.35,-.25][i]
  }));
  function carX(lane,time,index){
    const length=Math.abs(lane.speed)*lane.interval*2;
    const d=lane.speed*(time-lane.phase)+index*length/2;
    return d-length*Math.floor(d/length+.5);
  }
  const gateZ=-18,gateDepth=.62,gateWidth=1.58,playerRadius=.24;
  function route(vitals){
    let stage=0;
    // Apple mold washes off. The wing infection requires the elves' cure.
    const eligible=()=>vitals.chicken&&!vitals.fungus&&!vitals.mold;
    const open=()=>stage===3&&eligible();
    function blocked(x,y,z,r=0){
      const worldX=x;
      x=Math.abs(x-cx);z-=cz;y-=base;
      if(!W.pass.inside){
        if(x>7+r||z<mouth-4||z>mouth+.45+r||y>6.6)return false;
        if(z<mouth&&W.ground(worldX,cz+z)>=base+6.5)return false;
      }else{
        if(x>59-r||z< -19+r||y>11.8-r)return true;
        if(z<16-r&&x>4-r&&Math.abs(Math.abs(z)-10.35)<.14+r&&y<1.02)return true;
        if(Math.abs(z-gateZ)<gateDepth+r&&x<2.72+r&&y<5.7&&(x>gateWidth-r||!open()))return true;
      }
      if(z>16-r&&z<mouth+.45+r){
        return x>2.9-r||y>1.55+Math.sqrt(Math.max(0,(2.9-r)**2-x*x));
      }
      return false;
    }
    function reset(){stage=0;W.pass.inside=false}
    function retry(){stage=2}
    function step(p,previousZ,time,flying,grounded){
      const x=p.x-cx,z=p.z-cz,side=Math.abs(x);
      if(!W.pass.inside){
        if(flying||!grounded||side>2.7||previousZ-cz<mouth||z>=mouth||Math.abs(p.y-base)>.4)return;
        W.pass.inside=true;
        p.y=base;
        stage=1;
      }
      if(z>=mouth){reset();return}
      if(z>16){stage=1;return}
      if(stage===1)stage=2;
      // Tested every 1/90 s, including while standing still.
      if(p.y-base<1.65&&Math.abs(z)<9.3){
        for(const lane of lanes){
          if(Math.abs(z-lane.z)>1.28)continue;
          for(let i=0;i<2;i++)if(Math.abs(x-carX(lane,time,i))<2.64)return lane.speed;
        }
      }
      if(!eligible()){
        // If mold closes the gate mid-stride, leave room to walk back out.
        if(stage===3){
          const front=gateZ+gateDepth+playerRadius;
          if(side<gateWidth+playerRadius&&z<front)p.z=cz+front+.01;
          stage=2;
        }
        return;
      }
      if(stage===2&&z< -10.35&&side<4&&previousZ-cz>=-10.35)stage=3;
      if(open()&&grounded&&side<1.4&&z<=gateZ&&previousZ-cz>gateZ){
        reset();
        return 'home';
      }
    }
    return {step,reset,retry,blocked,open,get stage(){return stage}};
  }
  W.passRoute=route;
  W.crossing=function(scene,vitals){
    const track=route(vitals),art=W.passArt(scene,lanes);
    function update(p,time){
      art.root.visible=Math.hypot(p.x-cx,p.z-cz)<620;
      if(art.root.visible){
        for(const car of art.cars)car.mesh.position.x=carX(car.lane,time,car.i);
        art.animate(time,track.open());
      }
    }
    return Object.assign(track,{update});
  };
})(Enoch);

;
(function(W){
  const T=THREE,{PI,cos,sin}=Math;
  // Follow the crest from the mountaintop spring over the lip, then down
  // the face. Streaks accelerate as the water falls and taper into spray.
  function curtain(root,height){
    const g=new T.PlaneGeometry(1,1,36,52),p=g.attributes.position;
    for(let i=0;i<p.count;i++){
      const u=p.getX(i)*2,t=.5-p.getY(i),a=Math.max(0,(t-.11)/.89);
      const z=t<.11?-25+t*216:-1.24+3.25*Math.sqrt(a);
      p.setXYZ(i,u*(6.3+2.6*a),height+.25-a*(height+.25),z+.28*sin(16*u)+.13*cos(31*u));
    }
    const sheet=new T.Mesh(g,new T.ShaderMaterial({
      uniforms:{seconds:W.uniforms.seconds,grain:W.uniforms.grain,opacity:{value:1}},
      side:T.DoubleSide,transparent:true,depthWrite:false,
      vertexShader:`
        varying vec2 st;
        void main(){
          st=uv;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec2 st;
        uniform sampler2D grain;
        uniform float seconds,opacity;
        void main(){
          float a=sqrt(max(.0,1.-st.y))-.29*seconds;
          vec2 q=vec2(st.x+.004*sin(st.y*22.+seconds*4.),a);
          vec3 col=texture2D(grain,q*vec2(.14,.024)).rgb;
          vec3 fine=texture2D(grain,q*vec2(.91,.111)).rgb;
          float foam=smoothstep(.3,.91,col.r*.59+fine.g*.41);
          float rim=abs(2.*st.x-1.)+.09*col.b;
          float churning=1.-smoothstep(.00,.15,st.y);
          vec3 water=mix(vec3(.055,.50,.69),vec3(.86,.995,1.),foam);
          water+=.24*churning+.12*col.g+.10*smoothstep(.79,.92,st.y);
          gl_FragColor=vec4(water,opacity*(.93+.07*foam)*(1.-smoothstep(.96,1.1,rim)));
        }`
    }));
    sheet.name='Waterfall';sheet.renderOrder=1;
    root.add(sheet);
    return sheet.material.uniforms.opacity;
  }
  function basin(root,rng){
    const g=new T.CircleGeometry(1,52);
    g.rotateX(-PI/2);g.scale(13,1,7);
    const pool=new T.Mesh(g,new T.ShaderMaterial({
      transparent:true,depthWrite:false,
      uniforms:{seconds:W.uniforms.seconds,grain:W.uniforms.grain},
      vertexShader:`
        varying vec2 v;
        void main(){
          v=position.xz;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec2 v;
        uniform float seconds;
        uniform sampler2D grain;
        void main(){
          float d=length(v*vec2(.0769,.143));
          float a=length(vec2(max(0.,abs(v.x)-6.),v.y+2.));
          float grainy=texture2D(grain,.015*v+.008*seconds).x;
          float ring=sin(8.*a-4.*seconds+grainy*6.);
          float foam=1.-smoothstep(.4,2.7,a+grainy+ring*.18);
          vec3 water=mix(vec3(.03,.4,.54),vec3(.27,.84,.77),d+.12*ring);
          float edge=d+.058*sin(v.x*1.4+v.y)+.06*texture2D(grain,.042*v).r;
          float bank=1.-smoothstep(.79,1.,edge);
          gl_FragColor=vec4(mix(water,vec3(.83,1.,1.),foam+.2*grainy),bank);
        }`
    }));
    pool.position.set(0,.065,4);root.add(pool);
    const spray=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),
      new T.MeshBasicMaterial({color:0xe1fbff,transparent:true,opacity:.54,depthWrite:false}),110);
    spray.frustumCulled=false;spray.renderOrder=2;root.add(spray);
    const jets=Array.from({length:spray.count},()=>[rng()*17-8.5,rng(),rng()*2+.5,.1+rng()*.43]);
    const m=new T.Matrix4();
    return time=>{
      jets.forEach(([x,seed,h,r],i)=>{
        const f=(seed+time*(1.65-.28*h))%1,s=r*(1-.92*f);
        m.makeScale(s*1.5,s,s).setPosition(x+.46*f*sin(i),.15+4*h*f*(1-f),1.7+f*2.5);
        spray.setMatrixAt(i,m);
      });
      spray.instanceMatrix.needsUpdate=true;
    };
  }
  function cliffs(root,site,secret,rng){
    const b=W.sceneryBatch(),lights=W.sceneryBatch(),rock=W.sceneryBatch();
    const stone=[0x5b6976,0x717e84,0x849093,0x52606e,0x747978,0x425465];
    const {height:h}=site;
    // Tilted columns of broken limestone on both banks. The central slit
    // stays open to head height on exactly one mountainside.
    const color=()=>stone[Math.floor(rng()*stone.length)];
    rock.box(0x394b5c,0,(h+4.8)/2,-14.5,25,h-4.8,19);
    rock.box(0x394b5c,0,h-1.5,-3.5,25,3,3);
    for(const s of [-1,1]){
      rock.box(0x33475b,7.65*s,2.5,-10,10.3,5,16);
      for(let j=0;j<7;j++){
        const x=s*(5+j*3.7),top=h*(1.01-.021*j*j+.05*rng());
        let y=0;
        while(y<top-.1){
          const step=Math.min(3+rng()*7,top-y);
          const w=2.65+rng()*1.58+Math.min(j,3)*1.38*(1-y/top);
          // Offset the courses and tilt broad slabs into the surrounding ridge.
          const g=new T.DodecahedronGeometry(1).scale(w*1.36,step*.95,7.8+2*rng());
          const edge=Math.min(j,2)*3;
          rock.add(g,color(),x+s*(j===0?1.5:rng()*1.6),y+.4*step,
            -13+edge+1.8*rng(),.075*rng(),.22*rng(),-.17*s+.08*rng());
          y+=step;
        }
      }
      for(let i=0;i<26;i++){
        const a=rng()*1.35,size=.27+rng()*1.31;
        rock.add(new T.DodecahedronGeometry(size),color(),s*(13+.87*rng())*cos(a),.08,4+7.6*sin(a),0,i,.23);
      }
    }
    rock.box(0x293d50,0,2.5,-14.8,5.1,5,.9);
    if(!secret)rock.box(0x495968,0,2.5,-8,5.1,5,12);
    else{
      b.box(0x405364,0,.01,-8,5,.04,12);
      for(const side of [-1,1]){
        for(let i=0;i<5;i++){
          const z=-3.2-i*2.5;
          b.box(0x253344,2.34*side,2.45,z,.34,4.9,.32);
          lights.box(0xffc44b,2.14*side,1.76,z,.08,1.2,.16);
          lights.box(0x51e6f3,2.16*side,.1,z,.09,.11,2.42);
        }
      }
      for(const [y,r,c] of [[.16,1.4,0x22364d],[.31,1.22,0xd79326],[.45,1.12,0x263947]]){
        b.add(new T.CylinderGeometry(r,r,.22,12),c,0,y,-11);
      }
      lights.add(new T.TorusGeometry(.98,.044,7,32),0xffcf55,0,.58,-11,PI/2);
      lights.add(new T.TorusGeometry(2,.08,7,32),0xffce62,0,2.4,-14.2);
      lights.build(root,'Hidden landing lights',false);
      b.build(root,'Passage floor');
    }
    rock.build(root,'Limestone cliffs','limestone');
  }
  W.waterfalls=function(scene){
    const secret=W.falls[Math.floor(W.worldRoll()*W.falls.length)];
    const sites=W.falls.map(site=>{
      const root=new T.Group(),rng=W.random(site.x*119);
      root.position.set(site.x,site.y,site.z);root.rotation.y=site.face===1?0:PI;
      scene.add(root);
      cliffs(root,site,site===secret,rng);
      if(site===secret)root.name='Waterfall passage';
      return {site,root,foam:basin(root,rng),opacity:curtain(root,site.height)};
    });
    // A landing above the waterfall uses the spring ledge as its floor.
    // A walker in the tunnel below it stays on the basin floor.
    function floor(x,y,z){
      for(const site of W.falls){
        const dz=(z-site.z)*site.face;
        if(Math.abs(x-site.x)<=12.5&&dz<=-2&&dz>=-24&&y>=site.y+site.height-1)
          return site.y+site.height;
      }
      return W.ground(x,z);
    }
    function blocked(x,y,z,r){
      for(const site of W.falls){
        const dx=Math.abs(x-site.x),dz=(z-site.z)*site.face,dy=y-site.y;
        if(dx>12.5+r||dz> -2+r||dz< -24-r||dy>site.height-.6)continue;
        if(site!==secret||dx>2.14-r||dy>4.8-r||dz< -14+r)return true;
      }
      return false;
    }
    function update(p,time){
      for(const {site,root,opacity,foam} of sites){
        const x=p.x-site.x,z=(p.z-site.z)*site.face,y=p.y-site.y;
        const d=Math.hypot(x,z);
        root.visible=d<990;
        if(d<110)foam(time);
        const inStream=Math.abs(x)<9&&y<5;
        opacity.value=inStream?T.MathUtils.clamp(.46+z*.23,.09,1):1;
      }
    }
    function underRock(p){
      return Math.abs(p.x-secret.x)<2.5&&(p.z-secret.z)*secret.face< -1.8&&
        (p.z-secret.z)*secret.face> -14.5&&p.y<secret.y+4.8;
    }
    return {update,blocked,floor,underRock};
  };
})(Enoch);

;
// One slot per loose stone. An empty slot can regrow only its own rock.
(function(W){
  const T=THREE,limit=75;
  W.rocks=function(scene,trees,spruces){
    const spots=[],mesh=new T.InstancedMesh(new T.DodecahedronGeometry(1),
      new T.MeshLambertMaterial({flatShading:true}),limit);
    mesh.name='Loose rocks';mesh.frustumCulled=false;
    scene.add(mesh);
    const rng=W.random(Math.floor(W.worldRoll()*4294967296));
    const shades=[0x687683,0xa5a496,0x8b877d,0x78858b,0x505764];
    function place(x,z){
      const scale=.215+rng()*.09,y=.52*scale;
      const pose=new T.Object3D();
      pose.position.set(x,y,z);pose.rotation.set(.08,rng()*Math.PI,.18);
      pose.scale.set(1.37*scale,.92*scale,scale);pose.updateMatrix();
      spots.push({x,y:y+.75*scale,z,pose:pose.matrix,color:new T.Color(shades[Math.floor(rng()*shades.length)]),ready:0});
    }
    const angle=rng()*Math.PI*2;
    // One stone per sector, staggered so the starting clearing stays open.
    for(let i=0;i<8;i++){
      const a=angle+i*Math.PI/4+(rng()-.5)*.16,r=i%2?11+rng()*2:6+rng()*2;
      place(W.spawn.x+r*Math.cos(a),W.spawn.z+r*Math.sin(a));
    }
    for(let i=0;i<1500&&spots.length<limit;i++){
      const a=rng()*2*Math.PI,r=18+Math.sqrt(rng())*265;
      const x=r*Math.cos(a),z=r*Math.sin(a);
      if(Math.hypot(x-W.spawn.x,z-W.spawn.z)<19||W.ground(x,z)!==0||W.ground(x+1,z+1)!==0||W.ground(x-1,z-1)!==0)continue;
      const clear=(list,radius)=>!list.some(t=>(t.x-x)**2+(t.z-z)**2<radius**2);
      if(clear(spots,6)&&clear(trees,6)&&clear(spruces,2.8))place(x,z);
    }
    let current=null,redraw=true,next=0;
    function update(p,time){
      let best=2.25**2;
      current=null;
      const dirty=redraw||time>=next;
      if(dirty){mesh.count=0;next=Infinity}
      for(const rock of spots){
        if(time<rock.ready){next=Math.min(next,rock.ready);continue}
        if(dirty){
          mesh.setMatrixAt(mesh.count,rock.pose);
          mesh.setColorAt(mesh.count++,rock.color);
        }
        const d=(p.x-rock.x)**2+(p.z-rock.z)**2+(p.y-rock.y)**2;
        if(d<best){current=rock;best=d}
      }
      if(dirty){
        mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
        redraw=false;
      }
      return current;
    }
    function pick(time){
      if(!current)return null;
      current.ready=time+300;
      current=null;redraw=true;
      return {kind:'rock'};
    }
    return {update,pick};
  };
})(Enoch);

;
// Two apothecaries live behind a chicken-sized door in a hollow spruce.
(function(W){
  const T=THREE,{sin,cos,PI}=Math;
  function artist(b){
    function round(c,x,y,z,w,h=w,d=w){
      b.add(new T.SphereGeometry(1,12,8).scale(w,h,d),c,x,y,z);
    }
    function barrel(c,x,y,z,r,h,top=r,ry=0){
      b.add(new T.CylinderGeometry(top,r,h,16),c,x,y,z,0,ry);
    }
    return {round,barrel,box:b.box};
  }
  const pine=0x165348,gold=0xfcb83a,wood=0x804329,bark=0x4b2a22;
  function elf(parent,side){
    const b=W.sceneryBatch(),{round,barrel,box}=artist(b);
    const cap=side<0?0x259578:0xb03b31,coat=side<0?0x086256:0x405887;
    const skin=side<0?0xe49557:0xffc889,hair=side<0?0x5b2b1f:0xe58929;
    for(const s of [-1,1]){
      barrel(0x282c3b,.09*s,.17,0,.065,.29);
      round(bark,.09*s,.06,.046,.09,.064,.136);
      round(coat,.21*s,.44,.024,.068,.165,.073);
      round(skin,.21*s,.332,.093,.066);
      round(hair,.169*s,.671,.015,.08,.168,.126);
      b.add(new T.ConeGeometry(.092,.26,9),skin,.238*s,.747,0,0,0,-s*1.04);
    }
    barrel(coat,0,.396,0,.21,.36,.15);
    barrel(bark,0,.327,0,.205,.067,.196);
    box(gold,0,.33,.202,.089,.064,.022);
    round(skin,0,.711,.035,.206,.204,.2);
    round(skin,0,.676,.232,.039,.035,.031);
    round(0xf8eed7,0,.565,.086,.189,.073,.153);
    for(const s of [-1,1]){
      round(0x302638,s*.082,.735,.218,.021,.034,.018);
      round(0xe3795c,s*.12,.678,.194,.038,.023,.014);
      round(hair,s*.085,.853,.152,.102,.06,.071);
    }
    b.add(new T.TorusGeometry(.047,.009,5,10,PI),bark,0,.655,.228,0,0,PI);
    barrel(cap,0,.955,0,.27,.246,.13);
    barrel(gold,0,.868,0,.26,.045,.245);
    b.add(new T.ConeGeometry(.14,.35,12),cap,side*.082,1.19,0,0,0,-side*.53);
    round(gold,side*.172,1.338,0,.05);
    const trader=b.build(parent,'Woodland elf');
    trader.position.set(side*.785,.52,1.43);
    trader.rotation.y=-side*.26;
    return trader;
  }
  function hollow(root){
    const front=new T.Group(),door=new T.Group();
    front.name='Entrance';door.name='Chicken door';
    root.add(front);front.add(door);
    const walls=W.sceneryBatch(),face=W.sceneryBatch(),leaf=W.sceneryBatch();
    const {barrel,box}=artist(walls);
    const flutes=[0x472d22,0x603f2a,0x523326,0x66442d,0x563623];
    // Hollow bark shell. Leave a real gap in the trunk for the swinging door.
    for(let i=-16;i<16;i++){
      const a=(i+.5)*PI/16,x=sin(a),z=cos(a),batch=z>0?face:walls;
      const base=Math.abs(i+.5)<2?1.58:-.12;
      const r=2.19+.044*sin(i*18);
      batch.box(flutes[(i+16)%5],r*x,(base+2.65)/2,r*z,.485,2.65-base,.32,0,a);
      batch.box(bark,(r+.168)*x,1.95,(r+.168)*z,.037,1.36,.056,0,a);
      if(i%2===0&&base<0){
        batch.add(new T.ConeGeometry(.48,2.8,7),flutes[(i+17)%5],2.59*x,.68,2.59*z,-.56,a);
      }
    }
    barrel(bark,0,2.8,0,2.32,.51,1.48);
    // Drooping tips hide the wide roots, leaving the little door clear.
    for(let i=2;i<27;i++){
      const a=i*2*PI/28,x=sin(a),z=cos(a);
      const leafage=face;
      const color=[0x164236,0x1c4935,0x163d38,0x274f37][i%4];
      leafage.add(new T.ConeGeometry(.74,2.75+.64*sin(i*5),7),color,2.1*x,2.75+.34*cos(i),2.1*z,-.33,a);
      leafage.add(new T.IcosahedronGeometry(.44,0).scale(1,.7,1),0x345931,2.39*x,.17,2.39*z);
    }
    barrel(0x98552e,0,.01,0,2.22,.06);
    barrel(0xe19e44,0,.046,0,1.51,.018);
    barrel(0x236150,0,.061,0,1.43,.015);
    barrel(0x328268,0,.073,0,.98,.012);
    for(const side of [-1,1]){
      for(let i=0;i<3;i++){
        box(wood,side*1.37,.76+i*.56,-.65,.58,.084,1.13);
        for(let j=0;j<4;j++){
          const glass=[0x9ad17a,0xf0be4d,0xc75336,0x39ccbb][(i+j)%4];
          barrel(glass,side*1.26,.91+i*.56,-.99+j*.225,.082,.21,.063);
          barrel(bark,side*1.26,1.05+i*.56,-.99+j*.225,.045,.068);
        }
      }
      face.box(0x61422d,side*.738,.49,2.238,.23,1.06,.28);
      face.box(bark,side*.738,.85,2.395,.17,.053,.07);
    }
    for(let i=0;i<13;i++){
      const a=(i+.5)*PI/13;
      face.box(i%2?0x613d2c:0x714c31,.73*cos(a),.91+.73*sin(a),2.25,.198,.23,.29,0,0,a-PI/2);
    }
    for(let i=0;i<4;i++)face.box(i%2?0x5a422a:0x58412a,0,.034,2.27+i*.26,1.37,.09,.245);
    // The chicken badge, brass handle and vertical planks move with the hinge.
    door.position.set(-.622,0,2.21);
    const plank=artist(leaf);
    for(let i=0;i<11;i++){
      const x=(i-5)*.113,h=.91+Math.sqrt(.62**2-x*x);
      leaf.box(i%2?0x66442d:0x583723,.622+x,h/2,0,.112,h,.105);
    }
    for(const y of [.31,1.06])leaf.box(bark,.26,y,.065,.51,.075,.036);
    plank.round(gold,1.082,.694,.11,.075);
    plank.round(0xb38751,.609,.768,.098,.221,.161,.055);
    plank.round(0xc39c68,.73,.975,.1,.118,.119,.045);
    plank.round(0x863c26,.725,1.088,.1,.075,.064,.045);
    plank.round(bark,.768,.994,.146,.019);
    leaf.box(0xa36c39,.856,.954,.101,.096,.052,.034,0,0,-.17);
    leaf.box(0xa36c39,.398,.846,.119,.12,.195,.038,0,0,.69);
    for(const x of [.548,.682])leaf.box(0xa36c39,x,.574,.101,.035,.131,.04);
    walls.build(root,'Hollow spruce');
    face.build(front,'Bark arch');
    leaf.build(door,'Carved chicken');
    return {front,door};
  }
  function lodge(root,mushrooms){
    const b=W.sceneryBatch(),glow=W.sceneryBatch(),{round,barrel,box}=artist(b);
    // Counter covered with a fringed cloth. A sample golden cap and the antidote.
    box(bark,0,.58,1.998,2.31,.5,.35);
    box(0xd39758,0,.851,2.002,2.46,.109,.52);
    box(pine,0,.67,2.201,.832,.495,.046);
    box(gold,0,.449,2.231,.83,.048,.036);
    box(0xffeed2,0,.599,2.235,.046,.17,.03);
    round(0xffdea1,0,.667,2.235,.134,.03,.031);
    round(gold,0,.699,2.235,.126,.059,.032);
    round(0xcf731f,0,.736,2.235,.061,.043,.031);
    const sample=new T.Mesh(mushrooms.geometry,mushrooms.material);
    sample.name='Golden mushroom sample';
    sample.scale.setScalar(.26);
    sample.position.set(-.89,.906,2);
    root.add(sample);
    for(let i=0;i<13;i++){
      const x=i*.24-1.44;
      const y=1.94+.14*x*x;
      box(bark,x,y,2.1,.25,.025,.025,0,0,.28*x);
      glow.add(new T.SphereGeometry(.042,8,6),i%3?0xffdd89:0x82ffdd,x,y-.054,2.1);
    }
    b.build(root,'Apothecary counter');
    glow.build(root,'Firefly lanterns',false);
    const flask=W.sceneryBatch(),glass=artist(flask);
    glass.round(0x33fcdc,0,0,0,.137,.16,.137);
    glass.barrel(0xc1fff6,0,.156,0,.067,.132);
    glass.barrel(gold,0,.211,0,.091,.04);
    glass.barrel(wood,0,.257,0,.052,.075);
    glass.round(0xf3ffeb,.055,.045,.12,.03);
    const potion=flask.build(root,'Antidote',false);
    potion.position.set(0,1.15,1.99);
    const a=elf(root,-1),c=elf(root,1);
    return (t,delivery,p)=>{
      a.rotation.z=.047*sin(t*1.8);
      c.rotation.z=.05*cos(t*2);
      if(delivery>=0&&delivery<1){
        const f=delivery;
        potion.position.set(f*p.x,1.14+1.02*sin(f*PI)-.26*f,1.99+f*(p.z-1.99));
        potion.scale.setScalar(1-f*f);
        potion.rotation.z=-f*1.42;
      }else{
        potion.position.set(0,1.138+.038*sin(t*3),1.99);
        potion.rotation.z=0;
        potion.scale.setScalar(1);
      }
      potion.rotation.y=.69*sin(t);
    };
  }
  W.elves=function(scene,spruces,mushrooms){
    const sites=spruces.filter(t=>Math.hypot(t.x,t.z)<220&&Math.hypot(t.x-W.spawn.x,t.z-W.spawn.z)>38&&
      !W.ground(t.x,t.z+7)&&!spruces.some(u=>u!==t&&(t.x-u.x)**2+(t.z+1.4-u.z)**2<5.4**2));
    const tree=sites[Math.floor(W.worldRoll()*sites.length)]||
      spruces.find(t=>Math.hypot(t.x,t.z)<220&&!W.ground(t.x,t.z+7));
    tree.elfHome=true;
    const root=new T.Group(),shop=new T.Group();
    root.name='Elf tree';root.position.set(tree.x,0,tree.z);
    scene.add(root);root.add(shop);
    const {door,front}=hollow(root);
    shop.position.z=-2.36;
    const animate=lodge(shop,mushrooms);
    W.uniforms.hollow.value.set(tree.x,tree.z);
    const counter={x:tree.x,y:1.55,z:tree.z-.11},entrance={x:tree.x,z:tree.z+2.6};
    const price=10;
    let traded=-Infinity,last=0,inside=false;
    function deliver(time){traded=time}
    function update(p,time,small){
      const x=p.x-tree.x,z=p.z-tree.z,d=Math.hypot(x,z);
      root.visible=d<260;
      if(!root.visible){inside=false;return}
      const open=small&&p.y<.7&&Math.abs(x)<1.45&&z>0&&z<4.45;
      door.rotation.y=T.MathUtils.damp(door.rotation.y,open?1.63:0,11,Math.max(0,time-last));
      last=time;
      // Cut away the near wall once the player has crossed the threshold.
      inside=small&&d<2.2&&p.y<2;
      front.visible=!inside;
      animate(time,(time-traded)/.75,{x,z:z-shop.position.z});
    }
    function nearby(p){
      return inside&&p.y<.65&&Math.hypot(p.x-counter.x,p.z-counter.z)<2.15;
    }
    function blocked(x,y,z,r,small,camera){
      x-=tree.x;z-=tree.z;
      const d=Math.hypot(x,z);
      if(y>3.1||d>2.41+r)return false;
      if(camera&&inside&&z>0)return false;
      if(z>1.45&&small&&Math.abs(x)<.63-r&&y<1.06)return false;
      if(d>1.98-r)return true;
      return !small||z<r-.08;
    }
    return {update,nearby,counter,entrance,blocked,price,deliver,get inside(){return inside}};
  };
})(Enoch);

;
// The forest is drawn in large batches. Look up only nearby trunks for
// movement and stone strikes, including across the wrapping map edges.
(function(W){
  const T=THREE;
  W.forest=function(scene,apples,spruces){
    const cells=new Map(),width=W.span/8;
    const cell=n=>Math.floor(n/8);
    const key=(x,z)=>(x&(width-1))+width*(z&(width-1));
    for(const list of [apples,spruces])for(const tree of list)register(tree);
    function register(tree){
      tree.radius=tree.width ? .019*tree.width : .29*W.treeScale;
      const k=key(cell(tree.x),cell(tree.z));
      if(!cells.has(k))cells.set(k,[]);
      cells.get(k).push(tree);
    }
    function visit(x,z,r,check,stumpsOnly=false){
      for(let a=cell(x-r);a<=cell(x+r);a++)for(let b=cell(z-r);b<=cell(z+r);b++){
        const group=cells.get(key(a,b));
        if(!group)continue;
        for(const tree of group){
          if(stumpsOnly?!tree.stump:tree.felled)continue;
          const dx=W.wrap(tree.x-x),dz=W.wrap(tree.z-z);
          if(Math.abs(dx)<=r&&Math.abs(dz)<=r&&check(tree,dx,dz))return true;
        }
      }
      return false;
    }
    function blocked(x,y,z,r,from){
      if(y>=W.treeHeight||y< -2)return false;
      return visit(x,z,r+.34,(t,dx,dz)=>{
        if(t.elfHome&&y<3.1)return false;
        const d=dx*dx+dz*dz;
        // A parachute landing or a respawn inside a trunk must allow escape.
        return d<(t.radius+r)**2&&(!from||d<W.wrap(t.x-from.x)**2+W.wrap(t.z-from.z)**2);
      });
    }
    function planeHit(x,y,z,yaw,bank){
      if(y>W.treeHeight+5)return false;
      const c=Math.cos(yaw),s=Math.sin(yaw);
      return visit(x,z,5.3,(t,dx,dz)=>{
        const side=dx*c-dz*s,along=dz*c+dx*s,r=t.radius;
        if(t.elfHome&&y<4&&dx*dx+dz*dz<4**2)return true;
        if(Math.abs(side)<.61+r&&along> -2.39-r&&along<3.04+r&&y-.64<W.treeHeight)return true;
        if(Math.abs(side)<1.75+r&&Math.abs(along-2.7)<.46+r&&y-.12<W.treeHeight)return true;
        const wingY=y+Math.cos(bank)+side*Math.tan(bank);
        return Math.abs(side)<4.7*Math.cos(bank)+r&&Math.abs(along+.2)<.76+r&&wingY-.15<W.treeHeight;
      });
    }

    const moving=new Map(),pose=new T.Matrix4(),base=new T.Vector3();
    const chips=new T.InstancedMesh(new T.DodecahedronGeometry(1),new T.MeshLambertMaterial({color:0xf1b66d}),13);
    chips.name='Wood chips';chips.frustumCulled=false;chips.count=0;scene.add(chips);
    const stump=new T.CylinderGeometry(.94,1.14,.19,11),cut=new T.CylinderGeometry(.83,.83,.014,11);
    const bark=new T.MeshLambertMaterial({color:0x704126}),grain=new T.MeshLambertMaterial({color:0xe4a75c});
    const impact=new T.Vector3();
    let last=-Infinity;
    // Reach under the lower boughs of either an apple tree or a spruce.
    function gather(p,yaw,time,tier){
      if(p.y<-.1||p.y>W.treeHeight)return 0;
      let target,best=3.35;
      visit(p.x,p.z,best,(t,dx,dz)=>{
        const d=Math.hypot(dx,dz);
        if(d>best||(-dx*Math.sin(yaw)-dz*Math.cos(yaw))<.32*d)return;
        best=d;target=t;
      });
      if(!target)return 0;
      const reach=Math.max(.28,best-1.45);
      impact.set(p.x-reach*Math.sin(yaw),Math.min(p.y+2.12,W.treeHeight),p.z-reach*Math.cos(yaw));
      last=time;
      chips.material.color.setHex(0x82bb42);
      return tier+1;
    }
    // A single shared mesh per log, with bark and cut rings on both ends.
    const stacks=new Set();
    let log;
    function dropWood(tree,yaw,time){
      if(!log){
        const b=W.sceneryBatch();
        b.add(new T.CylinderGeometry(.116,.123,.67,10),0x834627,0,0,0,Math.PI/2);
        for(const s of [-1,1]){
          for(const [i,r] of [.103,.076,.056,.022].entries()){
            b.add(new T.CircleGeometry(r,10),[0xffcc81,0xc17b39,0xf4ad5c,0xb46c33][i],
              0,0,s*(.336+.001*i),s<0?Math.PI:0);
          }
        }
        for(let i=0;i<5;i++){
          const a=i*Math.PI*.4;
          b.box(0x62351e,.116*Math.sin(a),.116*Math.cos(a),0,.033,.014,.5,0,0,-a);
        }
        log=b.build(new T.Group(),'Dropped wood');
      }
      const stack=new T.Group();
      stack.name='Wood pile';stack.rotation.y=yaw;
      stack.position.set(W.wrap(tree.x+.73*Math.cos(yaw)),0,W.wrap(tree.z-.73*Math.sin(yaw)));
      stack.position.y=W.ground(stack.position.x,stack.position.z);
      for(let i=0;i<5;i++){
        const piece=log.clone();
        piece.position.set((i<3?i-1:i-3.5)*.247,i<3?.126:.339,.06*Math.sin(i*4));
        piece.rotation.y=.036*Math.cos(i*5);stack.add(piece);
      }
      scene.add(stack);stacks.add({stack,time});
    }
    function collectWood(p,now){
      let count=0;
      for(const pile of stacks){
        const {stack,time}=pile,q=stack.position;
        if(now-time<.12||Math.abs(p.y-q.y)>1.2)continue;
        if(W.wrap(q.x-p.x)**2+W.wrap(q.z-p.z)**2>.82**2)continue;
        count+=stack.children.length;
        scene.remove(stack);stacks.delete(pile);
      }
      return count;
    }
    function clearStump(p,yaw,time){
      if(p.y<-.1||p.y>1.25)return false;
      let target,best=1.9;
      visit(p.x,p.z,best,(tree,dx,dz)=>{
        const d=Math.hypot(dx,dz);
        if(d>best||-dx*Math.sin(yaw)-dz*Math.cos(yaw)<.25*d)return;
        target=tree;best=d;
      },true);
      if(!target)return false;
      last=time;impact.set(target.x,.18,target.z);
      chips.material.color.setHex(0xf1b66d);
      scene.remove(target.stump);target.stump=null;
      return true;
    }
    function chop(p,yaw,time,power=1){
      if(p.y<-.1||p.y>1.25)return;
      let target,best=1.65**2;
      visit(p.x,p.z,1.65,(tree,dx,dz)=>{
        const d=dx*dx+dz*dz;
        if(tree.elfHome||d>best||-dx*Math.sin(yaw)-dz*Math.cos(yaw)<.25*Math.sqrt(d))return;
        target=tree;best=d;
      });
      if(!target)return;
      const t=target;
      const dx=W.wrap(t.x-p.x),dz=W.wrap(t.z-p.z);
      const axis=new T.Vector3(dz,0,-dx).normalize();
      const original=moving.get(t)?.original||new T.Matrix4();
      if(!moving.has(t))t.mesh.getMatrixAt(t.slot,original);
      moving.set(t,{axis,original,time});
      last=time;
      chips.material.color.setHex(0xf1b66d);
      impact.set(p.x+dx+axis.z*t.radius,1.13,p.z+dz-axis.x*t.radius);
      t.hits=Math.min(10,(t.hits||0)+power);
      if(t.hits<10)return t.hits;
      t.felled=true;
      const nearby=[];
      visit(t.x,t.z,24,other=>{nearby.push(other)});
      t.clearShade?.(t,nearby);
      const foot=new T.Mesh(stump,bark),ring=new T.Mesh(cut,grain);
      foot.name='Tree stump';foot.position.set(t.x,.085,t.z);
      foot.scale.set(t.radius,1,t.radius);
      ring.position.y=.099;foot.add(ring);scene.add(foot);t.stump=foot;
      dropWood(t,yaw,time);
      return t.hits;
    }
    function retire(t){
      t.felled=true;moving.delete(t);
      const nearby=[];
      visit(t.x,t.z,24,other=>{nearby.push(other)});
      t.clearShade?.(t,nearby);
    }
    function update(time){
      const dt=time-last;
      if(dt<.58){
        chips.count=0;
        for(let i=0;i<chips.instanceMatrix.count;i++){
          const a=i*2.4,d=dt*(.86+i%4*.64);
          const y=impact.y+dt*(.5+i%5*.41-9*dt);
          if(y<0)continue;
          pose.makeRotationZ(a+dt*11).scale({x:.052,y:.016,z:.028})
            .setPosition(impact.x+Math.cos(a)*d,y,impact.z+Math.sin(a)*d);
          chips.setMatrixAt(chips.count++,pose);
        }
        chips.instanceMatrix.needsUpdate=true;
      }else chips.count=0;
      for(const [tree,{axis,original,time:start}] of moving){
        const age=time-start,{mesh,slot,felled}=tree;
        if(age>=(felled?1.85:.42)){
          mesh.setMatrixAt(slot,felled?pose.makeScale(0,0,0):original);
          moving.delete(tree);
        }else{
          const tilt=felled?1.51*Math.min(1,(age/1.05)**2):.022*Math.sin(age*15)*(1-age/.42);
          base.setFromMatrixPosition(original);
          pose.makeRotationAxis(axis,tilt).multiply(original);
          if(felled)base.y-=6*Math.max(0,age-1.1);
          mesh.setMatrixAt(slot,pose.setPosition(base));
        }
        mesh.instanceMatrix.needsUpdate=true;
      }
    }
    return {blocked,planeHit,chop,gather,clearStump,collectWood,update,register,retire};
  };
})(Enoch);

;
// Mono 24 kHz signed 16-bit PCM. CC0 sound effects by rubberduck and Kenney. See assets/credits.csv.
Enoch.samples={
  grass0:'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DP///vT+/v7+/v7+A/8I/wf/C/8P/xf/Df8G/wz/Fv8a/xL/Ef8Z/xj/FP8T/xj/Iv8l/y7/LP8i/yP/KP8t/zv/W/9o/3L/cf9j/1b/Vv9N/0P/P/8t/yr/LP8s/yb/Iv8n/yr/Kv87/03/WP9Z/0b/N/80/zX/Lf80/0X/Sv9U/1H/SP9C/zb/Of8//z//Pv88/0D/Sf9H/0n/SP9M/1L/Uf9S/1D/Vv9Z/1b/WP9V/1f/XP9d/17/X/9g/2L/YP9f/2H/Yf9f/13/Yv9n/2f/Zf9s/27/bf9w/23/bP9w/3T/dP91/3j/ev94/3b/df91/3X/d/95/3r/e/98/37/gv+D/4L/gf+D/4X/hf+G/4j/iP+I/4n/jP+M/4r/jf+N/43/jv+P/5D/kf+T/5L/lP+V/5f/mP+a/5r/mv+c/57/nv+f/6D/oP+h/6L/o/+j/6T/pf+m/6f/p/+p/6v/rf+u/67/r/+w/7H/sf+y/7T/tP+1/7b/tv+4/7n/uv+6/7z/vv/A/8H/w//C/8L/wv/E/8b/yP/I/8j/yf/J/8r/yv/J/8r/y//M/83/zP/O/8//0f/T/9P/1P/W/9b/1v/Y/9n/2v/a/9z/3f/e/9//3//h/+L/4v/j/+T/5f/m/+f/5//o/+n/6v/r/+z/7f/u/+//8P/y//L/8//0//X/9v/3//j/+f/6//r/+//8//3//v///wAA',
  grass1:'AAABABkAVgCwADAB3gGxApgD0AT8BdoHogq8DBEPGhEPEyoVIBf1GPMbzx7xHoEfYyPSI84i2iT1JVYkhiImIVwgOB84HnscGx0PH04fKx61GA0U/w/SDNMJSwe9BP0BDQBC/gr9v/uy+xL8x/rc+eX4Yfgw+PL3X/ci+KX6tvsb/Gn8dv+pARUCxAd1CzUMQBFNEq8TDBhyFyoWYBREEj8QSg7FDIkLrQm9C6EO5gwoCxUJagoVDJIKGQmVBvIEcwMuAXv+x/yH++76bfrD+Rn4Y/Y+9Tj2nPnK/Mz+jP4A/0H/6P/G/7f/bADYAgYOERoJIHMjXCUvJQEkLCSwI0wjoiIxGgYTxg2/DMIN5gokCQoI9gihB5cKpwq6Bi8GawQtAwYCyQKiAiEClACI/ykNXA4BBZIC5f67/DYDuQdzCaUEnvoY9g7yDPGW7j3tVvhsB+MOcxE0ETkPbw0qCzgJXgiOBswEvANTAREB7f2D9ir3hvl3+qb7UvIl5lfg/tyL3W3du9wk3W7dJOHH6hzsh+gd5wbnKugb6ojsO+5e8I/yGvWE9x75+fld+lb6hvo7+6T7dft5+1n7Rvtd/Lb8HP6IAkYGewZ3CMwRnxrTHmQkMh52ES8KngSmAZ4JcQujDoQX/RWPGO0cRR4HI4kp5C0HLFAaLwny/6n6FQQnF7whQydkKxkrTSjNJlAfuxQgFWoUfxXaExQNSRFXFQASgw0tEI8NyggcEP8QDREdDw0O1w/GGAoQPvgY8G7zeAUyEdIQff7g8oDuFu8E7BPrRupm6QL0i/rM+i/1GPiL9Vvyp+0K+HIKcxWGGp4VrxZ8FM4R1hRWF1wXvB04IBYfqx4rHUAcsRMrEBsKSv3S9QXrpOOI3nfhjPvaA378hweSESIYTBq+GcsY1xTTEwQTBRJpECIQig8pDUQMxQtJDOcKGAx0BBH7XfZo9Zv88v6k/1n+L/2E/hH+jvzh/Jz6BvGd5hDfVNo+4dvjM+jW8qL38fz3/av+Kf+8/mX9NPex7JHhMerh9XADogpvCPMRhxXRFrsazxwmHQcY1RgEHuEfQhXkB/H/C/nxA0ANkw9nCYz2u+rW33HYG9Y61hjWV9QS02TRKOPF8UX6sP5o/XHzZOH93EzbU9yJ7U/o5tfU07PQzdI11Unn9u2v8LbuxeMt35zeBuXz5eTmoen84pTiHOXc6err0+qd+rgShRz9C+z90/3yBun4TASLDI0UIR3+B/fzEum330TgW/Tw7JXoIufd9soI9Qy6FnUV2hixG6YX3hE5EjoZJxd0GPkWBBkiEdoVeB+dGeEbQvmO+e0Fb/Kl87sA7gVS9o8EQxcpHQAgfx9+IPQdURx1Gd0Y7Rl0Fr4TchGzEXQTDBIbEe0OSwuJCl8KLgpKDZ4P+AzMCmUIaAdVCQAI8wNhBe0IbQegBeQGeQdgBBEETAWlBjjrjeQ28PTwO/fs8jDuJez+5zfuRQFoBLDlNt7A8qriV9HJ1rzttv77+qjvAOYS3IXaFO1jAO4IKQ5E+UTno96D5XX9sPAo3iHX7tLK1knXCNjr4ZnmuvEpGaoirx1YM2YwDycWJ/0XcAYRAq//0v5AC6oeVyFvGy0awg+8DdMSfBZ1A3X07u9f6EbqU/fJ9W7vuPa4/Wz8EvqWBlkedSWbKVQrrC9nL9wpSCfEIZ8iPigFJR4jeSP+IqkhJx8zG0QUYwno/5D35vB+6y3kLt+P65Drxujo+lz49+6155vkx+EM4IHd79tS3EPaLtvY2vzXnNkB2/nakdtE22Pert1O3nLfo94g4TfgIeBW4GLg7uAx4s7iU+Fj4q3ik+JP4/vhr+GP43HjnuLa4x7l5uVS5rjm0eUw8Rz4j/lN85bvZ+5w8Hb41fXk93r26/ZW+Un4//u+ABP7kgRTBrsFWQIw+EAC5AJc+bz+eRWOIw4oeyl6KFInlSYpJ9Uj5B8MH5MbwxdaE6MKsQBB8kbuGvyMB1MMnA7IEOQT/hPHCiMBE/kH7pnqqOhS6ArnVeqH+zAKxg7DCnsHXQAP/wMDd/76+5j62vbS9WD1kPSq89Hwh/XN/6IApQHn/FMCuxDUBMP3APVp7qD95RE0B0QHvgh8B27+M/Vv8ZntFPA87tjwDO/I9F77iwI6Ao/+cfow9yH3ZfeY+6gBSAV9/CH49PTR8Svy6fFv8gzwxvB28uLynfEO7FfyqfW28pDx0PHt8/vx++5F8Z3vRu1N8Dbyl/Ot9JD10fQY9NzyN/LS9Sb6EfoT+Tn5afqo+lUDtwXbBpEMfQz5CI4KegjzAz0G7gdECtQJegdcBHoFOAgxBLsEbQHFA8ILqgU5BvYBv/5mBoL+lAGQBFn8rv9uBcICj/7q/xYIrgvCFDgeDhyiHEcdMB3dGgEityMZJmopWB/QHI8XkBH3D4AN5AmGB1AGZQU0AmsGSAmWApEBXP+S/jr+vvsZADYMzwwiBTULWhd+Gz8dhSPVJAAlXCxBL5YuzC9rLKAsiDX/Mw0wazAjKEQgvCOPH3Yd0BYYESERAxN+E8QR8Qhm/KL9GvzH9zv1s+177S/zJ/Gd89Pxre4D7ezpJeus6b/rre8D72TvBe7f7RbsOvCX92z/zwGy/Uf5ofvQ/MwAugMP/2r8+Pcb9iTz/PYS/OT6kfuW/tUAQP+//cT9SfvY92r31vYr+Tj3QPhI+GH5mQGHAAcF4QNlAvT/TPs5/B753/qI+vr6TPiJ96QAqvoD9Pr54gT1DdYMjgfpAwL5VPSJ7kPuffEM9F71lPET89XtCO+C8uXySPKu8Pbx3e//7SvrW+vh7sDwdvGS9Qf33vcO93z0r/Yb+6f2GvIM73/xUfbi9a32g/QY9L/0NvVL9eTzoPYi+rH54/Yz9UX0+fMV9p71RPVK9XL3IgJdBrD+ovqp9iv0SfQT9Y/0rPUD+gv6R/mY+A34Pfd+9s/4AfsM+oD8XAD2+zf6mftX+kv5Evn4+Gb3uvXq9ED1hvbM92z7KPp7+jj4R/Tj81v0HfUt9tr6nPy4+k34gPd89/v1NfV7+af9UP1w/Nv5rfoL+TIECQ5+CzwQEBJ/ET0GVv9UAhUJ8gNT/eD8xfp0+s770vkU+eD2DfXr9E/2Ofr6+rz7CwAVAVL9Xv2LAf4GcwEsARYDwQEtAGT9sv6v/NL7Ef1h/lwM1BYLF4QPQQ4ACAAAC/1B+Mv5+/Zh+L//ZvyC+tP5DvoU+kn4n/ci9hX28vUg9IP8Dv6Z+jT6xvfD+Wb61flH+uP+q/q+/MQBgv1m/O347PcH+HX5GPvO+eD67fnr+H/4D/r1+0n7//ul/KD9f/wt/Rz+k/4BAGv/+AA8AFH/ov8D/sL89P7uAnkEdwNvAoICLQHzB9wK6gWgDW4X2gzbBhYMXAaAC1kPkBGbCuz/lv1/+9T61/gf+Vr6jPrT+SX6av2j/y3+L/vF+7/8Tf5U/tX99v15/LT7svzN/Or9Cv72/HX8YfzR/Uj/SP5Y/aX9UP/x/lL+WP7h/Jr7NPr1+4v+oAHBAZ4ApACsAIUAaALwATAAdwCgAmEFdQXzB1oNWQz6CAcIyATwA98BoQA3ADv/GAAh/hYAPgIxARMBpQAEAIIBBAJvAVMEnwNwAuMATgIwBDID7AKXBFgEwQT2AxkF+QTdBvINjgihAjcE6BF0EI8FeAJGAIgAgP1A+f/5gvvu+gX6GvtC+677y/2D/rj+/P2u/m/93PvZ/Jz7dvwb/Gn7vPx/+2X7V/s7+/D60voZ/ED8cvzl+lf8Gv2J+/76l/ot+zf7Hvw4/Fj9Rv75/7P+M/vT+TL5dPpt+8j7ePvF/30CAQKdBk8EHAHh/2n+YgELBB4AYv3h/DL6JPpP+ZH5QPqv+Sn6yfoL/OL9t/2a/3r+cvzm+iX7X/vW+d36h/pf+1v7M/yK/QP8w/p0+xz7JvvL/JP9FP2X/IH9bf2O/Vj6cv7eA10DPAb6B5sJqwdhA10C5giZCa4F9ARAAZb+yf2s/Af6IfpF+Qb7VQDfA/wE3AIEAJ76VfqO+X/8MPxwATwDX/1R/Lv6svsI/Gz9yv0G/u7/JAIYBP4F7gWOCdMMKA3ZC0oJLwdsBcYE0gaPDBkFoQboClINpREjETEU0wvUBX4Cn//BBEIJlwtLERMSmQ/EEbQSJhARCt7/hvhI9S7/8QL0/Jv79vcL9xsDiwskB70KyQWbAQ0DPP7R+Un4pP4U/+X/CwXVDPMH1QS1CrUGqQOXBbcFFgCu+oL/dQI6AU8HJguUBZQBAgF2BgALawnoCp8HawjdCXAKpAsICjkLJ/6f/jkAlgHMB20HqwgmCNYIUAeFB04HZgbdBZQDHAEIAgUDhvqO8aDvsOr78kf6kfKs7bvvGPUr8hzvwO5M7Tryff9i/bgDrwv/C6gMDQ3DDF8L9wqVCd4KHwstBxT/gPh/+Pv6QwCrAVf/JgInBsEHaAewB50IFghlBeIAMfz89pzz2PEI8f3vq+yY6+jsUOyk7Sbv/O+w8D3xbPHZ8brxWfFM8pnzEPmDAVgEswAa/NX9qPtB+Mv2w/fN9kT7xwiMDYoO+A1pBHP9uQX9CuwMPQ55DvYM5AzsCKIFjAewCLsIaAXUCLUJugdQCMIHFQcVBwkHGAggCNAHtAftBtIFBgUxBJQEgAUvBcQCawBwAVYC3gL0ArIDkgOCA/8DiQPCAmUBAAKpAgoEVQTIAl4D1AIVAkMCPwJ9AVoBmP8L/zcBAQL2AfwBQACX/+z/fAHhAeEBIAOLA4sCFQLvAaUBGACT/on69PgJ+mn1JvB47M3qnu7L9sz8EP3B9snxpvCG7avtvvW1+Oz3bvUo+ND76vhr+3f/zgNtBhwHfwOU/NX1T/Uz+jX9vf7k/b3/3wEl/6P7aPgF9Yb1o/xp+cLyJe/a7cHtru9t8aPxL/K48bPymvEh8dryCPSFAFIJQQ3BCUIFRgcZBe8Ckf7G/PD5z/fr/wkEZQRtBTP8CPgA9wf2+P4oBJcIBAtkCx8KmwrQByUEwwerB9YC4P56ASIEfgZSB6kIkwgRCBUFIgFv/U77UPvT+K33gPVv86bytPJQ8vXw8vKx9GHzd/NZ88HxyvED8+DyOfNP9G72+vaI9f32z/s0BFoKzg6/EPgPCQy+B3QF9QFy/UL6Pfjw9Xf1x/VC+GL74/rj+OH31PZa9ZX29vV89Uj1A/V99mj3mPok+dP6fABhAVgF3wRjCCECZ/wQAvP+Yfgf+ncCVQLCAXkDqP5++xT5NPeK9mD2JwI7A8kBEAjXBuEK5wXT/oD9yf0D+2j3TvXc9FH1C/UO+Bv+RAKFAQMHDwkcBvcG1QSvA8MB8P60/Zr77/nb+Wf4j/ca94P1kvUl9qv2Avh6+MX5ivkz+p34XvvYA3f/ef8TBmkHjgIe/Tj7oPfC9wX4r/wpAokC4AE1Ax4BNv0k++X6Lvrg+v77aPpa+y8DvwRo/uf7/P2jAwwGmAGTAn8IHQQL/2T8WfrA+VP68fk6+s/6kwDABQ8JkQtLCusF6/5B/KT5JPiT+BL6MfkV+nz6IPrH+Xv6YwIYBl0JUgvvBIMBEwNhAB7+f/5a/3P+V/qj+Z76tPrX+9T8Lfxx+i74bPg2+Uz4svmZ+kr6lflP+In4a/kr/Kr/tgJ3BA3/kP3yA+QKUA8aDWQHNAO4AjYGjgkwDFwMpQ0aDlcNdg2hDT4OzgvAClMJygMsAPEC2QZCB9YGzgQ4BB8AkfmH9Fvwf/Bg8Jnw4/Fi86j0wPR29Vv2JPcX+Cn6V/++/8L7w/nl+A35ovlB+b/5m/oo/rP+4vqN+WT5vPpM/Lr7//pP+pT6nvvn+tr6ZfoW+h/47vgt/cf84Pwn/R79U/xC+yT8p/t4+i/5Hfoj+vz6B/ys+hT6Nfp5+/P6jvs+/Hf7XPrX+mb/UP+X/l3+R/10/lX+8v19/SP9L/3q/JL7y/vd++j+/wBaAG8AQgEyAgX/Rv9Y/0z9If3D/Cf8/fp9/pUDdwXUAqQE9AnNCLYF1ARlAEX+oQGzBQsEvAGIBUgAJPy9+/38iPt4+Kf4Ffgr+Iz4NPoBAOsEIgWSAlAAJf45/K362fm/+Ub5QvqR+rz7h/zM/NL8TPsS+0f80/tR++j7Nvyz+8z7Pfx6/Aj95vwM/Nf6KPrD+YX7Af0n/lz+uf2E/d7+qf5lABgFkwEY/2r+wvz4/Zf8tv6kAN4ANwbuB/8IuAJBAML+9fwK/1YFYQqQDH8IPAMzAzz8tPmF+Kf4H/nv+Nv5zviz+Bj5qv9qALj99v1T/Fj7ofqK+TH5nflX+0j7evsz+9j7ZAATAjgH8QM9/7T9vvoO+rL6Svu6+j/65Pqb+//7Dfya/Cn9U/yA+9r7evym/B4AqwT1CtsITv9qAB4HFwu6DJYN9g1JCxcHMgH9AwcIgAhhCLcIoQqpCsEJoQkkCsIJCwk6COoHRwcJBnMGRQYeBpYGsgYzBg8FmgTFA28DsQOZA6oDSQTqBPsE5wSi/3UAgQDh/lAB0AItBGoDmAO5A0IEpwOEArv/Zvws+bv2u/Uu9aH0AfOy83H0JPS/8xTzafNZ89LzAfWv9cf2s/aB+Dn9qv+w+8f/tQLY+y/4BPaq9kP3IveQ9m72Zfej+K754/m3+QL6A/5nAYX9ffvG+sr5RPor+mL6Ovr9+L39vwTJCMEGXQWVAh8AngIO/iL7j/kS+aj5Efln/Yn+9vvV+2/7f/tH+iD/YQSPA2oCxgBYAnYGkQolBmUBkQdUBi4FswMp/1n7IgCQBPsCMAPeAPQA2wDw++75Avg091H3Gfcg93T29/ac95b4DfsP+6/7ufxa/9H/Av2L/Oz8zASQBbT/XfwS/iwBBgDm/sr8Lv2j/s77Svql+oj6JPsB+8n61vqV+uv6Bfub+nH6mPqA+lf7P/wl/U796v+TBD0HBQdSBAYHmQqFC84LUwZ7AJ3+D/7T/Ez8gfo3+o762/lf+pf7bvtA/PL6B/1dAn0E0QjwCU4L4wpmC88H+ATaA3r+Lv9q/gj+fv1R/B/88foK+Z74N/0X/ID9b//7+1n8Wf7q/q7+nfx4++v73frY+l/7i/vB+m36zfp9+7/6CfoK+mL5dPpG+/j7Dvzt+xb91vxi/UwAcgMWA3H/Xf10/aoBvwI///b9I/1o/U79JPxx+xb7PPvK++r7YfsL/An97f3m/gz+Rf3m+7P7Wv2p/Z79pf3g/L787P3r/TH9V/1f/fX9b/3y/Xj+Hf5v/yj/Uf54/hf+oQCWAUP/Lf68/Ur8MPxy/MT+9ANPBA4IiQvbCxUMuQtxCUUIQQrhCi0LzwrpCeEJUQkPCBgI+wf8BjkG2AUBBpEG/QbDBo8FtQXGBHIDQwPyAvIDBgUUBVoEdwSvBD4DLAKDAusCigPVA+QC+QLWAhoBUgGHAaoBsAIXA5gCaQFGAFj+w/zP+hn4kfYN9lP1u/QL9d70VfYw9jH12PWM9eH1M/Z/98n32PiW+ff5avyO+kf94gE3A/oDaAR9BxkHAQQ1BRkGTQWO/5v6+fh/96T3Tfc89jz3Xvox+SH5u/nD+Zf4L/6FA5r/5Pwx/R/+pf7a/K/+pgI5BM8AIvz7+g35FfkW+tv5vPmC+ab4aPia+Yj6CPpD+oX64/rT+sn7rvvF/dv/cf1D/ff7gfwgAEr+Nv4/AEIAGf89/vH9ZP5h/hv+Af4T/R38+vsA/Ln7sPuA/Kz8B/1p/GL8hQEOAb79j/wO/Pj7kPu7/FD9Tv2G/MT9lQBG/2/+hv5E/jz+DP4I/Ur8G/wA/NT7yvtv/NH8Nf2c/Q7+K/5b/Zz9E/6f/X/9qv3j/UT/tATQCLoIuwdsBnIE7QJMARD//P1q/eT9pwBj/lz8tvzn+wf8/Ptt/OT+Jf4H/Qb9PvzL/Ez9wPxH/Bj8cfwo/ZX9pvye/ggBlgHlAT4AEgTLBKEHRwf8A2IDMv9Q/owC6QFm/Yz8xft1+3v6j/sEAHUAMP76/Kf8v/yS/OYASQKA/37+zP36/N/9XP9iABgCAQSfBucHkwjdCBIJcgjWB2sHhwZMBlIGagakBacEeAT/A50DwwMXBMsDGAOcAi0DiAPXAy8DCAIpAjkDfgM1A+EBaQHC//D98P8HAfL/yv0lAIkBEAKuAeAAlwAWAGsAgf8Z/Bn53fft9lb20fX79Yr2PfeI92X3u/eN9+n6zwB7A3IEdgSABNYEvgTaA7YDOAOJAgkDGgNaA2ECY/9f/tn/PQEGAiICRwHD/6b9T/zM+jP6zPkR+UH4ePj8+Gv4wvdx+3b92vut/x4ChAM9BIcEJASNA5MDgwMeAywC0QHmAWQA+f5i/0/+HPwZ/ZD/9QDA/vz6ifld+Hz4K/gz+L/3evqA/ob+yPx5+vH6YPzK+v/5KfmO+QL8r/xO/Zj9WQCgAYEAqv+Q/AX7F/sp+2H6BPrv+WX6jfqQ+p/72fuB+zf7zfrD+qH7cf6/Ae0Aqv75/Rv9Z/0J/dL7ovx2/az9YQCBAKr+//0Z/Wf8h/yS/IL8FvxB/Lj/EANSBMgE6ARSBPkDiQOdASIAav4u/UL8lPvP+7L7qvsn+xf7Pvuj+578KPyo+2H76vu2/A39z/wx/t8AZwBeAJD/rf2O/vAB0gKbAzgCAf9p/0j+8/xT/Lz7G/wY/P37APwf/Fz8rvyM/Pn75Psv/Vz9+Pwe/Xz8ivzP/O78Pv2B/TH9ov1SALX/Wv7FAEQAwf5N/nr+oP7c/e79d/1Y/Zn8B/yG/FT93/0H/gD+kv/Q/1j+NP6Y/ab96P3b/Y39JP2w/bb9Fv4g/+D/8ABnAPr+pv5x/jX+7/1H/1ABKgGo/xP/Tf4L/kD+Bv73/Ub++f2y/eb9Av6x/nb+Sf5V/jj+Pf5u/of+3P4PANL/Qf+F/nn99v1h/kD+6v11/Rj+l/63/pj+nf6M/kz+kv57/jX+B/4z/j7+z/1N/a/9uf5s/n7+z/6A/pX+j/6u/lv+dP/h/6X+mv6x/p3+kf6s/p7+eP6k/lX+nP6J/qf+uP7H/sP+vf3x/U/+mv5S/g3+of3r/Wf+f/64/oL+rf6T/tz+rf6g/rj+sP6+/sD+sP6p/sL+BQCvAMP/b/9IANgAwADGAD//WACBACD/RQA2AFb/C/+U/nb+9/8PAFj/Ef+V/kz+jv4m/j3+ff7K/ggA7v+R/5P/0v86/xP/9/7X/tP+dv4//j7+SP4d/jf+OP94/+z+c/86//D+a/+W/5f/Z/9S/9f+9v4E/4X+FP4I/iz+EP4W/pL+zP5s/jz+Wv4+/ln+Pv4m/lj+6P4LAMP/Z/8D/5n+pf4+/qD+p/5t/k/+/P3+/T7+a/6G/oD+j/7J/iz/wP/3/4//7/64/oT+LP5C/lr+Yv5d/mH+U/5J/rX+M/9Y/zj/L/+R/+n/FQAGAMX/kf9g/wH/KP9X/+P+qv6D/lr+Wv7J/uz+5f4O/9v+YP5N/mL+bv5t/ln+eP5p/ln+af5M/m7+lf6P/oT+bf54/m3+f/6w/qv+kP52/o/+kP6O/pz+mP6u/o7+g/6i/q/+qP6b/pr+of6f/pn+o/6e/p3+n/6q/qD+qv6w/sX+1P6w/sT+xP65/r7+z/7p/u7+4/7o/tv+sP7P/tr+3/7d/qn+jP6V/pn+lP60/sH+0v6y/qP+lv6R/rH+of6i/sb+xv62/q/+mP6u/sj+vv7O/rj+r/6Z/p3+pP6k/sT+uv62/rr+tv7A/rv+yv7u/sr+xv7G/r/+xv7c/tH+1v7U/rL+xP7L/s7+v/6p/q7+of62/rT+sf6i/qX+s/6u/sX+xP6r/pP+pP7O/vv+9f7r/vP+6P7p/tL+1v7T/sP+vP6u/rP+zv7H/sz+2v7O/sb+rP6P/qb+qv6x/rT+of6k/qr+rP6j/qz+xP6y/qn+nP6e/qv+lf6n/qj+nP6o/qb+nv61/rb+pP67/qn+nP6d/p3+1/7v/tb+2P7V/sj+yf7P/tP+wf7d/tn+qP6M/pn+r/6w/rz+tP6h/qT+qf6x/pj+ov62/rT+sv6q/rH+nv6T/qP+qf6o/sL+zf7D/sf+1P4L/wb/3f7c/tb+z/7S/s/+xf7C/rH+wv7x/tb+tv64/rr+yv7d/vD+4P7b/tf+w/7H/sn+4/7N/q7+vP7j/vn+5v7m/tT+1P7Q/tL+7f7u/sf+yP7k/tv+z/7A/s3+xf6h/qn+rf6x/qz+qf7B/r7+wP7M/tP+z/68/rb+w/6+/tD+4v7K/sn+0f7E/sL+1v7j/ur+2P7W/sr+x/7T/s7+zv7F/rv+xv63/rn+yP6t/sH+0v7d/tT+1/7p/sn+yf7d/uj+4P74/hX//f7x/vP+6f7R/uH+9/70/vX+8/7k/t/+5/7y/vX+Cf8D/+D+0/69/rr+0v7U/tX+2P7S/tP+3f7t/vr+A/8B//v++P76/gD/AP/7/vr+/v4F/wX/B/8L/wH/9v4H/wb/Av8R///+8v7o/tv+2P7M/uT++/4A/wP/Cf/y/uL+8v74/g3/A/8C/wL/Cv8a/xT/D/8O/wf/B/8S/xT/IP8o/xf/Ev8W/xb/IP8V/xH/Df8a/zH/Kv8g/xz/Df8C/w//E/8b/yT/Lf87/zL/NP83/yf/Lf82/zT/NP80/zL/Mf80/zf/OP84/zj/O/89/zz/Mv8r/yv/Mf80/zj/PP88/zX/KP8p/y//M/9D/0f/Of87/zn/Nv88/0H/RP9B/z7/N/8v/zn/N/8z/zz/Rv9E/0X/Tv9N/0H/Pv9E/zn/P/9O/0v/R/9D/0v/Rv9D/0j/Rf9H/0X/Q/9F/0H/SP9R/1L/V/9U/1L/T/9Q/1T/VP9W/1z/XP9Z/1r/V/9Z/17/Wv9X/1f/Vv9d/17/YP9h/2L/Yf9f/2X/Zf9j/2b/aP9q/2j/aP9u/3D/bf9t/3L/dv95/3r/fv95/3T/dP94/3v/ef95/3n/e/97/33/gP9+/33/fP99/37/gf+D/4H/ff9+/4L/gv+C/33/ev95/3j/e/+A/4H/gf+B/4T/g/9//4D/gf+B/4H/g/+D/4T/iP+J/4n/iv+L/4z/jf+O/47/kv+W/5j/mP+Z/5n/mP+Z/5n/mf+V/5X/lf+V/5b/lv+X/5f/lv+Z/5z/nf+e/57/oP+g/6D/nv+d/57/nv+e/5//oP+j/6T/pf+m/6f/p/+n/6n/qf+q/6v/qv+p/6r/qf+s/63/rf+v/7D/sf+y/7P/s/+z/7T/tf+2/7b/t/+3/7j/uf+6/7r/u/+7/7z/vf+9/77/vv+//8D/wP/B/8L/w//D/8P/xP/F/8X/xv/H/8f/yP/I/8n/yv/K/8v/y//M/83/zf/O/8//z//Q/9D/0f/S/9L/0//U/9T/1P/V/9f/1v/X/9j/2P/Z/9r/2v/b/9v/2//a/9z/3P/c/93/3f/d/97/4P/g/+H/4v/i/+P/5P/k/+X/5v/m/+f/6P/o/+n/6f/q/+v/6//s/+3/7f/u/+7/7//v//D/8f/x//L/8v/z//T/9P/1//X/9v/3//f/+P/4//n/+v/6//v/+//8//z//f/+//7//////wAA',
  grass2:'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M/5w/tD+yP4L/7z+Y/7r/dr9pP22/eb99P0L/s39/v0a/kT+Uf5p/lP+Vv5y/mz+Yf5H/lj+Zf6J/oD+af5D/ib+Rv4o/j3+v/6C/4v/SP8O/8z+/v75/hP/bP8n/8j+tP6m/rD+zv63/nv+Zv6o/uP+0/6d/oL+bv6C/pD+kv53/m/+vf7v/jX/Zv83/zL/Uf9C/+f+zP78/g//Gv/h/vL+9f7I/sD+5/4H/8b+9/7s/ur+Hv8d/8f+a/6X/rL+2P70/uT+7P4H/8T+wP6p/qb+y/66/tn+x/7a/rf+AP83/w//Ff/s/uH+wv7I/qT+sP4h/xj/+P70/gL/Bv/+/vj+B/8c/9X+df5A/mj+Zv7G/vb+uf6M/nj+o/61/v3++v4I/97+qf7U/rH+q/68/uP+1v6m/sT+y/7B/tP+4/7S/rr+yf7V/uH+BP/B/nH+nP7T/rv+wP7c/tD+zf7U/t/+4/7b/s7+rv7x/jj/9/76/vz+Iv9i/0//Ff/j/uj+5/7b/t7++v70/uP+BP/j/vD+0f7T/vT+MP8W/wb/OP88//L+sv7e/uv+0/6X/pX+uv7U/u/+CP8a/xj/1v7Y/tf+yf7W/sH+yf6e/qr+tv7D/uv+w/61/rL+u/7e/gP/Ef8C//L+w/69/sn+sP7E/sb+2/4G//n+xf6E/pz+yP7W/gr/Hf8m/yX/Jv8j/yb/Gf8P/xX/GP8g/xz/Iv8m/yL/Hv8d/wH/2/7S/qP+qv7k/gj/Bf/n/ur+4v7f/vT+5/4C/yv/Lf8x/yT/Ev8K/xP/GP8n/y7///71/uH+6P74/gL/Ff8P/yP/Gv8n/zv/Mf8r/xn/Bf/5/uz+/f4i/yX/G/8Z/z3/Tv9B/yv/P/83/yD/GP8Y/x3/I/8u/yH/MP8r/yH/Kv8y/yj/Lf9E/1j/Vv8+/zv/Mv81/0j/Jv8d/yn/Kf8x/zP/L/8u/zD/PP8+/0b/Sv8y/yj/Qv9J/z7/P/85/zj/Pv9A/zz/Pv9E/0P/Rf9M/0X/P/83/0H/Sv9E/1P/Vv9V/0z/PP82/y7/Nf9E/1P/S/9F/0P/Qv9M/1T/Wf9S/07/S/9K/0b/RP9E/0r/T/9P/1v/X/9b/1X/Uv9U/1P/Wf9Z/1f/W/9c/1r/Vv9Q/0v/Uf9V/1f/W/9Z/1n/Wf9V/1T/Vv9V/17/Y/9j/1//Y/9j/2P/a/9v/23/av9q/2n/Zv9o/2j/Zv9k/2X/aP9n/2X/aP9t/23/bv9w/3D/cf90/3T/dP90/3j/d/94/4D/g/+D/4f/iP+F/4b/h/+E/4T/hf+E/4P/hP+H/4b/h/+H/4j/iv+J/4n/if+K/4z/if+J/4z/i/+K/4f/hP+H/4b/g/+F/4r/jP+M/4v/h/+F/4X/hv+F/4X/iP+I/4j/if+J/4n/jf+P/4//kf+T/5T/mP+c/53/nv+f/57/nv+d/53/nP+c/5z/nP+c/5z/nP+d/53/nf+g/6H/o/+m/6j/qf+q/6n/pv+k/6T/pv+n/6f/qP+o/6j/q/+u/6//sP+v/6//sP+w/63/rf+v/7L/sv+w/6//sP+x/7D/sv+0/7X/tv+3/7f/uf+4/7j/uv+6/7v/u/+8/73/vv+//7//wP+//7//v//B/8L/w//C/8L/wv/D/8P/xP/E/8X/x//I/8n/yv/K/8r/y//M/8z/zP/N/87/z//Q/9D/0f/S/9L/0//U/9T/1P/V/9b/1v/X/9n/2f/Z/9r/2//b/93/3v/d/97/3v/e/9//3//e/97/3v/f/+D/4f/h/+L/4v/j/+T/5f/l/+b/5//n/+j/6f/p/+n/6v/r/+v/7P/t/+3/7v/u/+//7//w//D/8f/x//L/8//z//T/9f/1//b/9v/3//j/+P/5//n/+v/6//v//P/8//3//f/+//7//////wAA',
  grass3:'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iv1q/Wf9dv2K/Y/9lv2Q/Yv9ev2T/Xz9bv13/XX9ev17/ZD9iP2Y/Y39kP2o/Z39nP2W/Zb9lf2d/Z/9k/2T/aH9ov2v/bP9mf2X/Yv9ff2E/Yv9mP2c/aj9lf2S/Y/9e/2U/aP9nv2b/aT9of2p/aL9jf2U/Z79j/2A/ZP9sf20/aT9mP2L/Xz9eP2U/ZP9nv2p/aX9nv2s/aL9lP2V/ZH9kf2Q/ZT9lf2b/Zb9rv2q/ZL9h/2K/X/9jP2W/Xv9gP2D/Yz9ov2y/bj9w/26/Zf9jv2F/Yj9sf2o/aL9jv1f/Xf9jP2o/b79mv2I/ZX9nf2a/aL9qP2g/Zn9ev1x/X39mv2t/az9mv2A/aX9nP2p/a79kP2W/Zr9rv2U/Yr9gf2A/Yf9kf2i/aP9o/2N/YD9iv2O/ZH9k/2Y/bD9tP2r/Z39nf2H/aL9uv25/cX9q/2X/Yb9ev12/ZX9pf2t/az9i/2H/Yn9lf2m/b/9tP2o/Z79lP2n/af9mf2f/ZX9iP2Q/Yr9mf2R/X79cP16/Yz9mP2m/ZX9mP2a/ab9uv23/bj9rP2Z/Z/9pP2u/cf9xf2z/a79u/26/bz9uv3C/cj9w/3e/dz91/3Q/cb9wP28/cX9yf3J/dn95v3u/eb95v3h/eD95f3g/ev94/3U/eH95/3k/ef97/33/fH97v34/fP98/0C/vP96/33/f39A/4A/vv9Bv4I/gP+/f3u/f39A/75/Qj+Cv4F/g7+EP4J/gb+B/4N/gb+BP4W/hf+FP4Y/hb+HP4e/iP+Kf4q/if+H/4d/hr+Ff4T/hn+Iv4m/jP+MP4l/iz+J/4n/iL+I/4h/h7+Jv4v/iv+Iv4n/iX+Kv43/jz+P/5A/jb+OP46/j7+Rf5A/j7+Nf44/kP+S/5L/kj+Sv5H/k3+Tv5N/lT+Uv5O/lX+Wf5g/mH+W/5Z/lf+WP5d/mf+Zv5l/mD+W/5f/mr+cv52/nn+df54/m/+bf5y/nT+ef56/nr+ev58/n3+ev52/nX+ef58/oH+hf6B/oP+gf6F/ob+hf6J/ob+h/6M/pL+kf6U/pP+kf6W/pP+kv6P/pH+k/6X/pz+nf6g/p/+oP6m/qn+q/6t/q3+pv6k/qL+ov6t/q/+sv6y/q/+sf6u/rD+tP60/rP+t/65/rj+uf65/rz+v/6//sD+w/7E/sX+x/7I/sj+yv7M/s3+z/7Q/tH+0v7T/tX+1/7Y/tn+2v7a/tz+3f7e/t/+4P7i/uT+5v7m/uf+5/7p/uv+6/7t/u7+7/7w/vH+8/70/vX+9f72/vj++v77/vz+/f7//gD/AP8B/wL/A/8E/wL/Av8D/wT/Bf8J/wr/C/8N/w3/C/8L/wz/DP8O/xP/Ff8W/xb/GP8W/xX/F/8X/xj/Gf8Z/x3/IP8h/yP/JP8l/yf/KP8p/yr/K/8t/zL/Mv8y/zP/NP81/zb/N/85/zj/N/84/zj/Of86/zv/Pf9A/0H/Q/9E/0b/R/9I/0n/Sv9L/0v/TP9P/1D/Uf9T/1L/VP9W/1f/Wf9a/1v/XP9e/13/Xf9h/2H/Y/9j/2P/Zv9n/2n/af9q/2z/bf9u/3D/cf9x/3P/dP91/3f/eP95/3r/e/98/37/fv9+/3//gP+C/4T/hf+G/4X/h/+H/4j/if+L/43/jv+Q/5H/kv+U/5X/lv+X/5j/mv+b/5z/nf+e/5//of+i/6P/pf+m/6f/qP+p/6r/q/+t/67/r/+w/7H/sv+z/7X/tv+3/7j/uf+7/7z/vf+9/77/v//A/8H/wv/D/8X/xv/I/8n/yv/L/83/zv/P/9D/0f/S/9P/1f/W/9f/2P/Z/9v/3P/d/97/3v/g/+H/4v/j/+T/5v/n/+j/6f/q/+z/7f/u/+//8P/x//L/9P/1//b/9//4//n/+v/8//3//v///wAA',
  grass4:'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Wf1C/VT9S/1U/Wv9U/1b/Vf9Wv1k/W79ZP1g/Vj9Rv1R/Wb9YP1Q/UH9UP1H/Tb9Wv1V/VX9W/1m/XH9cf1X/Vv9U/1c/Vf9U/14/XL9c/2A/X/9cP1e/VH9Qv07/U39U/1R/Xr9aP0y/UP9V/1v/Wf9ff19/VH9Sf1b/Xn9bP1t/WL9Rv1k/W79Y/1y/Wb9XP1a/WX9af1l/U39U/1k/Wb9Vf1e/Wj9Zv1z/W/9Zf1g/Xv9cv1X/VX9WP1j/Un9SP1K/Tn9SP1p/Xf9dv1v/Xj9cP2G/Xf9Uv1o/WT9df1x/W39W/1A/Tv9Rv1M/Vf9cf1v/WT9Z/1n/XD9dP11/XP9Y/11/WP9Yf1X/Vj9aP1U/VD9Wf1g/WD9dP1s/WH9Yv1P/Vv9XP1F/Ub9Wf1o/W79af1f/VT9XP14/Xf9ef2A/WL9Vv1d/Vv9WP1Q/Vz9aP1K/Uz9W/2F/ZD9af1n/Vz9Xf1W/UH9PP1K/Vf9XP1v/WP9ZP11/XX9eP1y/Wr9aP1i/YD9Wf1D/U79Qf1T/Vf9X/1u/WP9Yf1p/WH9c/1y/WD9Wf1b/Wr9cv12/Wz9ZP1v/Wn9X/1o/WH9XP13/XD9Zv1e/W39aP1u/WL9WP1g/Wn9aP1Z/Wj9Yv1j/W79aP1l/XL9c/1u/WL9W/1g/Wr9dv1s/Wf9aP1p/Xb9b/1h/V79Vv1V/Vn9Vv16/W/9Yf1o/Wb9dP1z/W/9ZP1a/WH9X/1R/VP9S/1M/Vz9Z/1f/WP9X/1q/Xf9Xv1T/U/9Xf1k/VX9V/1Z/Vv9Wv1b/W39c/1r/XD9Zf1a/V79ZP1o/Wr9Yv1Z/VX9W/1j/Vv9Xv1l/WX9bv1p/WX9Zv1i/WD9Z/1p/WD9ZP1j/Wv9Z/1l/Wj9Zf1r/Wf9aP1l/Wf9a/1n/WD9X/1a/Vn9Xv1m/Wb9af1m/WT9Yf1k/W/9af1q/Wv9av1t/Wv9Y/1b/V39YP1d/WL9Zv1x/XP9cv13/Wz9a/1s/Wv9bf1s/Wj9Yf1e/V39Xv1f/WH9Zv1n/WD9W/1b/V79W/1a/Vz9VP1W/WD9Yf1k/WL9Xf1c/WH9Zv1i/WP9Yv1g/Vz9X/1k/WH9X/1h/V/9Xv1f/V/9Yf1h/WL9Yf1i/WT9Y/1h/WP9Yv1i/WH9Yv1j/WT9Y/1k/Wj9Zf1k/WP9Zf1k/WH9Zv1r/Wf9Zv1s/W79af1n/Wn9ZP1e/Vn9Uv1T/Vj9Vf1V/Vb9Vf1W/VT9U/1V/Vr9Wv1a/Vv9W/1b/Vz9XP1d/V79Xv1d/V/9Xv1d/V79X/1f/WH9Yf1h/WL9Yf1i/WL9Yf1o/Wr9Y/1k/WP9Y/1k/WP9Z/1m/WL9Xv1c/V39XP1a/Vj9WP1Z/Vf9WP1f/V79Xf1d/V79Xv1e/WD9Y/1r/XH9bv1t/W/9bf1o/Wj9aP1o/Wj9Z/1o/Wn9aP1p/WT9Xf1j/V39Vf1Y/Vr9WP1Y/Vb9Vf1V/VP9U/1T/VT9VP1T/Vn9Wv1a/Vr9Wv1c/Vv9XP1d/V39Xv1e/V/9X/1f/WD9Yf1g/WD9Yf1l/WX9Y/1j/WT9ZP1j/WP9Y/1k/WD9W/1b/Vv9Wv1e/WL9YP1i/V79Wv1f/WD9Yv1h/WH9Y/1i/WP9Y/1i/WL9Yv1j/WP9Y/1o/W/9bP1n/Wf9Z/1m/Wb9Z/1k/V/9X/1d/V39XP1f/WP9ZP1i/WP9Y/1j/WP9ZP1l/Wb9aP1p/Wr9a/1t/W79cP1x/XL9dP11/Xf9d/14/Xv9e/19/X79f/2A/YL9g/2E/YT9hf2H/Yn9if2K/Yz9jv2P/ZH9kf2S/ZT9lf2X/Zf9mP2a/Zr9nP2d/Z/9of2i/aL9pP2m/af9qP2o/ar9rP2t/a39rv2v/bH9s/20/bb9t/24/bn9uv27/bv9vv3A/cH9wv3E/cT9xf3H/cj9yv3L/cv9zf3O/c790P3R/dL90/3V/dj92P3a/dz93f3e/eD94f3h/eL95P3l/eb96P3p/er96/3s/e397v3w/fL99P31/fb99/34/fn9+/37/f39/v3//QD+Av4E/gX+Bv4H/gj+Cf4L/gz+Df4O/hD+Ef4T/hX+Fv4Y/hn+Gv4b/hz+Hf4e/iD+Iv4j/iT+Jf4l/if+KP4p/iv+Lf4u/i/+MP4x/jL+M/41/jb+OP45/jr+PP49/j3+P/5A/kH+Q/5E/kX+Rv5I/kn+Sv5M/kz+Tf5O/lD+Uf5S/lT+Vf5W/lj+Wf5b/lz+Xf5e/l/+YP5h/mL+ZP5l/mb+aP5p/mr+a/5t/m7+b/5x/nL+c/50/nX+d/53/nn+ev57/n3+fv5//oH+gv6D/oT+hv6H/oj+if6L/oz+jf6O/pD+kf6S/pP+lP6W/pf+mf6a/pv+nP6d/p7+oP6h/qL+o/6k/qb+p/6o/qn+q/6s/q3+rv6v/rH+sv6z/rT+tv63/rj+uf67/rz+vf6+/sD+wf7C/sP+xf7G/sf+yf7K/sv+zP7O/s/+0P7R/tL+1P7V/tb+1/7Y/tr+2/7c/t3+3v7g/uH+4v7j/uX+5v7n/uj+6f7r/uz+7f7u/u/+8f7y/vP+9P71/vf++P75/vr++/79/v7+//4A/wL/A/8E/wX/Bv8I/wn/Cv8M/w3/Dv8P/xD/Ev8T/xT/Ff8W/xj/Gf8a/xv/HP8e/x//IP8h/yL/JP8l/yb/J/8o/yr/K/8s/y3/L/8w/zH/Mv8z/zT/Nv83/zj/Of87/zz/Pf8+/z//Qf9C/0P/RP9G/0f/SP9J/0r/TP9N/07/T/9Q/1L/U/9U/1X/V/9Y/1n/Wv9b/13/Xv9f/2D/Yf9j/2T/Zf9m/2f/af9q/2v/bP9u/2//cP9x/3P/dP91/3b/eP95/3r/e/99/37/f/+A/4H/g/+E/4X/hv+I/4n/iv+L/43/jv+P/5D/kv+T/5T/lf+X/5j/mf+a/5z/nf+e/5//of+i/6P/pP+m/6f/qP+p/6r/rP+t/67/r/+x/7L/s/+0/7b/t/+4/7j/uv+7/73/vv+//8D/wv/D/8T/xf/H/8j/yf/L/8z/zf/O/9D/0f/S/9P/1P/W/9f/2P/Z/9v/3P/d/97/4P/h/+L/4//l/+b/5//o/+r/6//s/+3/7//w//H/8v/0//X/9v/3//n/+v/7//z//v///wAA',
  concrete0:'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9/vW++v7AvwN/DD8Jfwf/A78IPwb/Pf78vve++r78fvr+/n7+Pvu+8P7sfuQ+4P7m/t7+2H7WvtI+zb7HvsK+wT7BPv6+u36+/r1+vj6FfsF+/z6/PoO+xn7FPsG+wH7+/r/+gz7DvsS+xH7F/sX+xz7Hvsj+yv7L/sz+0T7Y/tv+3f7dvt4+4X7ifuI+5X7oPuh+6T7qfuu+7P7tvu4+737u/u5+7b7rvuy+6v7nvue+5f7ofu3+637pvud+5D7hft4+3D7bPtl+1v7S/tA+zr7MPso+yH7HfsZ+wv7/vr5+vb69fry+u/66/rv+uz66vrs+u768frs+ur67Prx+vH68fr4+v36APsD+wz7Jfsw+zb7RPtJ+1D7VftX+2n7b/t5+4H7gfuI+4v7iPuK+5D7jfuM+437ivuL+4j7h/uH+4T7hPuC+377f/t++377iPuV+637w/vd++/7AvwV/B/8LPww/Dr8OPwv/Cr8IvwS/AH89fvn+9v70fvK+8D7s/up+577lPuN+4f7fPt6+3X7cfts+2H7X/ta+1P7T/tP+1D7S/tK+0b7RvtV+2P7a/tz+3b7ePt3+3H7cvtr+2b7YPta+1T7TvtL+0n7RPs9+zv7NPsz+zf7O/s4+zf7OPs1+y/7Kfsr+zD7MPsz+zf7Nvs8+z37Ovs7+0H7RPtD+0f7SftJ+0j7SvtJ+037S/tG+0z7UftR+1H7UftT+1b7V/ta+1r7Wvtc+177Xvtg+2D7Xvtg+1/7Xftf+2D7Xftc+1z7Xftg+1z7XPtc+1v7XPtd+2D7Yfte+1r7X/te+1/7Y/td+2D7X/tg+2L7XPte+177Xvtb+1z7W/tb+1r7Vftc+1v7W/tY+1T7UftO+1D7TPtL+0j7R/tJ+0j7SftI+0n7S/tM+0v7S/tO+1H7VvtU+1X7V/tU+1j7XPtc+2D7ZPth+2L7Zftq+277b/tx+3T7d/t3+3L7d/t8+337fft7+337fvuB+4L7gvuD+3/7fPt8+3v7e/t7+3f7dPtx+277b/tr+2n7Zvtl+2H7Xvtb+1f7VPtR+1L7U/tT+1L7UftQ+0z7TftO+1H7UftQ+1T7VftU+1b7WPta+1n7WvtY+1f7Wvtd+2H7X/tg+2H7Y/tk+2X7Y/ti+2b7Z/tm+2P7Yvtk+2v7a/to+2X7ZPtj+2T7Zvto+2b7Yvth+2L7Yfte+177Xvta+1z7Xvte+2D7Xftd+1n7Wftb+1j7W/tc+1v7W/tc+1z7Xfth+2H7X/tg+1/7YPtj+2b7avts+277bvtw+2v7bPtt+3D7c/tx+3L7dft0+3P7dPtz+3P7c/t2+3P7cPtx+3D7bPts+2r7bftt+2v7a/tp+2b7Yvtg+137Xftc+1z7XPta+1f7WPtW+1X7VvtV+1P7U/tT+1H7VPtU+1b7VvtV+1X7U/tV+1b7VvtY+1n7Wfta+1z7X/tg+2D7X/th+2L7Zfto+2v7afto+2r7bPtv+3D7cftx+3P7dPt1+3X7dvt2+3f7d/t1+3T7dPt2+3X7dvt1+3T7dPt0+3T7cftw+3D7bfts+2r7aftp+2j7Z/tl+2P7Yftg+2D7YPtg+1/7X/tf+1/7Xvtf+177Xvte+1/7YPtg+2H7Yfth+2L7ZPtl+2X7Zftl+2b7Zvtn+2n7avtq+2r7a/tu+277b/tv+3D7cPtw+3H7cftz+3P7cvtz+3P7cvtz+3P7cvtz+3P7cvtx+3H7cfty+3P7dPt2+3j7eft7+337f/uA+4L7hPuF+4f7ifuL+437j/uQ+5L7lfuX+5n7m/ud+6D7ovuk+6f7qvur+677sPuy+7T7tvu4+7v7vfvA+8L7xPvH+8n7y/vN+8/70fvT+9X71vvY+9r73Pve++D74vvl++f76Pvq++v77vvw+/H78/v0+/b7+Pv6+/z7/vsA/AL8BPwG/Aj8CvwM/A/8EfwT/Bb8GPwa/B38H/wi/CT8Jvwp/Cv8Lfwv/DL8NPw2/Dn8O/w9/ED8Q/xF/Ef8SfxM/E78UPxT/FX8VvxY/Fv8Xfxf/GH8Y/xl/Gf8avxs/G78cPxy/HT8dvx4/Hv8ffx//IH8g/yF/If8ivyM/I78kPyS/JT8l/yZ/Jv8nfyf/KH8o/yl/Kf8qvys/K78sPyy/LT8tvy4/Lr8vPy+/MD8wvzE/Mb8yPzK/Mz8zvzQ/NL81PzW/Nj82vzc/N784Pzi/OT85/zp/Ov87fzv/PH88/z1/Pf8+vz8/P/8Af0D/Qb9CP0K/Qz9Dv0R/RP9Ff0Y/Rr9HP0e/SH9I/0m/Sj9K/0t/S/9Mv00/Tb9Of07/T39P/1B/UP9Rf1H/Ur9TP1O/VD9U/1V/Vf9Wf1b/V39YP1i/WT9Zv1o/Wr9bP1u/XD9cv10/Xb9ef17/X39f/2B/YP9hf2H/Yn9i/2N/ZD9kv2U/Zb9mP2a/Z39n/2h/aP9pv2o/av9rf2w/bL9tP22/bn9u/29/cD9wv3E/cf9yf3L/c790P3S/dX91/3Z/dv93v3g/eL95f3n/en97P3u/fD98v31/ff9+f38/f79AP4C/gX+B/4J/gv+Dv4Q/hL+FP4X/hn+G/4d/iD+Iv4k/ib+KP4r/i3+L/4x/jP+Nf43/jr+PP4+/kD+Qv5F/kf+Sf5L/k3+UP5S/lT+Vv5Y/lr+Xf5f/mH+Y/5l/mf+av5s/m7+cP5y/nT+d/55/nv+ff5//oH+g/6F/oj+iv6M/o7+kP6S/pT+l/6Z/pv+nf6f/qH+o/6m/qj+qv6s/q7+sP6z/rX+t/65/rv+vf6//sL+xP7G/sj+yv7M/s7+0f7T/tX+1/7Z/tv+3f7g/uL+5P7m/uj+6/7t/u/+8f70/vb++P76/v3+//4B/wP/Bv8I/wr/Df8P/xH/E/8W/xj/Gv8c/x//If8j/yX/KP8q/yz/Lv8x/zP/Nf83/zr/PP8+/0D/Q/9F/0f/Sf9L/07/UP9S/1T/V/9Z/1v/Xf9f/2L/ZP9m/2j/av9s/2//cf9z/3X/d/95/3z/fv+A/4L/hP+H/4n/i/+N/4//kv+U/5b/mP+a/53/n/+h/6P/pf+n/6r/rP+u/7D/sv+0/7f/uf+7/73/v//B/8T/xv/I/8r/zP/O/9H/0//V/9f/2f/b/97/4P/i/+T/5v/o/+r/7f/v//H/8//1//f/+v/8//7/AAA=',
  concrete1:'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lfsR+9n7Tvw1/Bj9fPww/C38v/zV/DH8Fvwz/NL8Ef0U/Xn9of2E/YT8T/y++7f7gvzx+7D7ivt9+/b6mfo4+pz6K/sV+7f6o/oH+1j7Xvv/+vn6yvoZ+4P7mPtK++T6Yvpg+ur6zPqH+kf6Qvr4+fb59vkb+ir65Pmp+ab5y/mj+ev59vkT+gz62flQ+jD6Gfox+j76IPrt+eH5yfnV+dL5/fnU+aj5gvmx+YX5RfmW+VH5Z/ms+X/5r/nb+fD5Fvoj+sn5r/mF+Yz5jvmD+aL5q/l/+Sn5YPmP+br5nflj+Wf5UvlU+VD5m/nl+ZT5qfnr+eP5xflg+Vr5f/nB+dr5xfnH+eH5EPr0+SX6fPrU+vn69voH+xz7EfsF+wP7+Pon+zH7J/sa+/76FPsV+/j6A/vN+qH6ofqd+pH6cfpc+jH6JfoP+hP6T/pC+lL6kvq3+k770vuN/DP9bf2K/ab9Pf6I/nD+k/6C/l7+O/7t/ab9df0R/eT8tfyH/ID8PPzp+7n7lPtx+3T7TvsJ+wD77vrG+q76pvqG+nz6fPp6+ob6Xfpq+lX6f/rC+hr7dfuZ+7/7sfux+637t/um+4/7cvs2+yT7EfsB+/T66PrJ+rX6tvqe+pj6g/px+lf6YPpU+ln6YfpT+lb6T/pH+jP6Nvo2+iz6Mvol+hn6Nfoy+jP6Ovom+in6KPoq+if6Jfoi+iX6K/oj+iL6J/oq+i/6MPon+iT6I/oj+hX6Efof+iH6Lfo9+jv6Ofo++jv6Tfpa+mb6Yfpa+mT6Zvpr+nL6c/pt+nP6ffqH+or6hPp++nz6fPp9+pH6oPqY+pv6lfqJ+pz6m/qX+pz6nfqt+qn6o/ql+p36ofql+qL6nPqc+pP6lvqb+pj6nPqc+qL6mvqi+qr6p/qx+rL6uPq3+sr6zvrD+sr6xPrD+r/6wPrF+rv6sfqq+qv6qPqs+qj6l/qK+oT6i/qH+oP6hvqG+oT6gvqH+or6l/qf+pL6m/qh+p/6o/qq+q/6qPqb+p/6lvqc+qb6p/qp+qX6qvqi+qz6q/qm+qr6qfqp+qn6rfqz+q76ovqg+p/6nfqi+qb6o/qd+qP6qfqj+p/6nvql+qr6o/qZ+pj6nvqg+qn6rPqf+pj6l/qS+p36oPqb+qT6pvqj+qr6rvq1+rz6uPrB+sT6zPrE+rL6sPq2+rf6t/qr+pz6oPqh+qP6qvqk+pz6pfql+qz6tfqy+rX6vfrC+sX6xPrA+rr6vPrD+sb6xvrA+rj6uPq++r76t/q3+qz6rvqz+rH6vfq1+q36tPqt+qP6pfqi+p36ofqn+qr6o/qd+qX6nfqb+qL6n/qh+p36nPqY+pj6oPqo+qn6q/qo+qf6qvql+qv6qPqi+p/6qPqh+p76mPqZ+p/6qvqs+p36jvqI+pH6kfqQ+pj6mvqY+pL6j/qQ+o76mfqg+qP6qPqp+qv6pPqe+qD6ofqi+qT6p/qr+qf6pPqm+qX6qPqn+qP6ovqj+qP6rPqv+rH6rPqw+rL6rvq6+rr6tvq3+r76wvrB+sH6xPrB+r36uvq++sP6v/rC+r76xPrC+r/6xfq/+sX6wfrC+sj6vfq++sT6xPrG+sX6wfrB+sH6xPrG+sX6wPq++sD6xPq/+sP6wvq/+sH6u/q8+rf6t/q4+sD6wPq5+rr6ufrG+sb6vPq7+r76vPq3+r36t/q8+sD6vvq++sf6yfq9+r36vfrC+sT6vfq8+rz6wPrA+sT6w/rE+sb6w/rG+sD6vPq9+sD6wPq++rz6uvq5+r76wvrB+sH6vfq8+sL6v/q9+sD6vPrA+r36vfq/+rv6vfq7+r36uvq4+rr6vfq/+r36vfrB+sL6wfrD+sn6zvrL+s/60frR+tb61vrX+tX61/rZ+tz64frk+uX66Prq+u368vry+vP69fr4+vn6+/r/+gP7BPsH+wf7BfsD+wP7CfsM+w/7FPsY+xv7G/se+yH7Ifsm+y37NPs4+zj7Ovs8+0H7RftK+0v7TvtT+1b7WPtc+177Yftk+2b7aftq+2v7bvtz+3f7evt8+3/7gfuD+4f7iPuM+4/7kfuS+5T7l/ua+5z7ofuk+6X7qPut+637sPux+7P7uPu6+777wPvC+8X7yPvL+8770PvR+9P71vvZ+9z73vvg++H74/vm++f76fvs++378Pv0+/b7+Pv7+/37AfwE/Af8CfwL/A78EvwU/Bb8GPwa/Bz8Hvwg/CL8JPwm/Cn8K/wt/C/8Mfw0/Db8Ofw8/D78QPxC/ET8R/xK/E38T/xR/FP8VvxY/Fr8Xfxf/GL8ZPxm/Gn8a/xt/HD8c/x1/Hf8evx8/H/8gfyE/Ib8iPyL/I38kPyS/JX8l/ya/Jz8n/yh/KT8pvyp/Kz8r/yx/LT8tvy5/Lz8v/zB/MP8xvzI/Mv8zfzP/NL81PzX/Nn83Pzf/OL85Pzn/Or87Pzv/PH89Pz2/Pn8/Pz+/AD9A/0G/Qj9C/0N/RD9Ev0V/Rf9Gv0c/R/9If0k/Sf9Kv0s/S/9Mf00/Tb9Of07/T79QP1D/UX9SP1K/U39T/1S/VT9V/1a/Vz9X/1h/WT9Zv1p/Wv9bf1w/XL9df13/Xn9fP1+/YH9g/2G/Yj9i/2N/ZD9kv2V/Zf9mv2c/Z/9of2j/ab9qP2q/a39r/2y/bT9t/25/bz9vv3A/cP9xf3H/cr9zP3O/dH90/3W/dj92v3d/d/94f3k/eb96P3r/e398P3y/fX9+P36/fz9//0B/gT+Bv4I/gv+Df4Q/hL+Ff4Y/hr+Hf4f/iL+JP4n/in+LP4u/jH+M/42/jj+O/4+/kD+Q/5F/kj+Sv5N/k/+Uv5U/lf+Wf5c/l7+Yf5j/mb+aP5r/m3+cP5z/nX+eP57/n3+gP6D/oX+iP6K/o3+j/6S/pX+l/6a/pz+n/6i/qT+p/6q/qz+r/6y/rT+t/65/rz+vv7B/sT+xv7J/sv+zv7Q/tP+1f7Y/tr+3f7f/uL+5P7n/un+7P7u/vH+8/72/vj++/79/gD/Av8F/wf/Cv8M/w//Ef8U/xb/Gf8c/x7/If8j/yb/KP8r/y3/MP8y/zX/N/86/zz/P/9C/0T/R/9J/0z/Tv9R/1P/Vv9Y/1v/Xf9g/2P/Zf9o/2r/bf9v/3L/dP93/3n/fP9+/4H/g/+G/4j/i/+N/5D/kv+V/5f/mv+c/5//of+k/6b/qf+r/67/sP+z/7X/uP+6/73/v//C/8T/x//J/8z/zv/R/9P/1v/Y/9v/3f/g/+L/5f/n/+r/7P/v//H/9P/2//n/+//+/wAA',
  concrete2:'AAAVAFUA7gHBBAwFwgTZBbwH0gptDQ8SMhiHHH4iwyfjKvUvYDTdOqVAbEdMTEdMMFEkVYZa+Fx1W09WSVGNTmRL+UgpRlRD+T9TPJc2aTDIKuAj1R4AGOERrAu4BNUAuPxw+Yb2ZfSG8uTzdPSD9an1Nv1nERoclSEdFj4SMh8FJr0jyR/WIhokeCncIbEf9SEvHbodlhxmKeov3yOOGuYTAhaBE3wMxweNCyUSagqaAnz71/nL+UP2QvHG62DoZeYB5TzhId4R29jal9om2rvZ89u33vPhjuez7j72k/zwAboEpwg8DC8QFhS/FyIbVh51IeAkCSevKAYr4SzELnUwczIRNF01GzY8Nk82DTYtNakzrDFCL4QsaylKJvciVB8jG5sW8BF+DSMJXQRd/yf6QvVW8Ffr5ubc4vXeFNzE2PrUttHTzprMh8ouyU7IusgCywDM/stEzAzNCs6Wz9PRHdUB2EbY/tjK2kHdjN/s4Svk+Oaz6czrCe5a8bD04vYX+xr9HP31/QT/VwD2AcsDogWwBiwHIQjyCEwJZwlKCRIJNwlMCVwJugkKCooKLAsHDK4M/wzkDAkNXw3rDWwOQxC7FIcX2BfjFsQVzxRYE3wRfg+9DSUMsQpNCXUH7QXOA28EYga7BLsCGwBP/ogA8gD7/oH8vPrm+br4WfcY9kX0BPWs+Yb59PdL90L2jfV89Uz01PNf9Zj3c/qk+936Yfqw+ZL5BfqC+CH4C/fc9sP03vbK+1L7FPpa+bT/HQBTAIb/SgJeBSEDmARYA8sCuAEaAYYAuAD8/74DPQtZCtoKBgyFDNILbwugEcQTyxHxEJkPQw8mDg4NbhCMEDkO3gusCU8H3QQ+CasHnAPPAGH9AvuA91/2OfYd8+vwve6Y7BTrg+m76DDoy+el59Xngujh6IfpGetK7L7t5e6l8H3y/fPY9cT2Vfib+Xv6j/uU/Jf9UP4P/4n/iv9l/2D/sf7x/WP9ivxn++751fiM96v1zPOY8hvxze9q7tvs8OuH6oTpFenA59PqQvCC8kP0LfZn+TD6H/oC/H7+u/5RAGQDrAIIAVsAXQCqANsAFQFsAdABngLLArMCjAMrBCQEMQUaBQUE5QPIA0wD0QJBAowDawMhAe//Ov+x/jL+dP45/tb9Pv2F/EX7jvlj+D73SvaW9RT1b/Sc89TybfLy8WrxXfH58KjwxfC38ILwPfDY7xjwd/CG8BfxGPH78AXxJ/ED8cnxTvLk8mDzFfSJ9oH3RfjC+N/50/q4+238ef0I/uv+zv9zATgCKgIlAlMCxwRyBSULvApYChQKXgjfDGILYgj3BsIEhQNLB34FEwOVAcQCvf83/In9qvuB+tv4WPcI9lz1S/Sq8yfzBfMM80Pz+PM49Pj03PWO9vr2v/e6+Mj52PqS+3T8i/1t/i//oP8P/0z+d/6P/4AAawG0AuID4QTKBHgE8AOPAyUG9QUGBYIErQM4ApAABACg/fn8nPzA++36zPnz+AT4LfdR9m713/Qc9LLzkvM58wHz0PLi8nDyGfN/8630cfZu9qL2d/ai+yD/pgRhCP0J0QvECz4MMQtBC8IKIgoFCbMIkwfqCvIN8QscC3MJcAgZB5sFQgnACacHBgj0BHoGJAm+B94FGggkCikIYwc6BcUEjQN/ASIAMQOmAjL/Mf7r+s78mABVAM7/GP+v/v79jv35/I/87Ptl+7n6NvrW+af5v/nH+UT5Sfmu+Tj7sPyu/DH88Pvk+9X7C/wv/ET8Jvy7+8v7zPtI+//6OvrC+Xj5OPnD+AL4Y/ep9gz24/U09erz+PLG8hbyVPHd8FrwX/AJ8BDw7e+87+Dv7O/l77/v4e/z72nwx/Bq8dXxXfIX8iXzNfMH9jr6sPrg+/371fuA+3b7ZPuY+xf8B/yU++/6TPqF+hH6BPrn+Zn5tfkr+QT5i/ll+dT4t/jS+Eb5M/ky+XL5Z/kw+Yv5jvl++RD6AfrA+Qj6HPp2+tf7H/02/aj8ePzH/NH8+/xE/Vf9svzm/YsAcgBS/4X+vP0N/yoCRgLVAeoBcgHxAAkAAABpABsAUv+e/ir+mv0z/VH8gPvP+sH6s/oT+pv53fkf+jr6bfmV+Gz41ff093f3Qfcj96T2ava9+Bz7w/3t/cD89ftz+ib6pvlW+bD4LvjZ93D3W/fP9t323vbP9iH3g/cd+FD4F/l0+bT5//lm+mP6vPq9++X7UPyn/CD9yf3q/Sv+cf6n/mj+5v4T/wX/Bf/L/vkBSQJhAVYBXAAJAEgDwwPfAs4D/wFvAdwDrgOyATQBUwBE/yX+dv1X/Nv9T/5y/O77S/ug+r/5Svn3+OX4xfge+Fb4Y/i++AH4wPnn++b6uvrI/N4AAgJDBaAIVwgiCK8IpQhlCNMKzgzADR8MhglnB9YFFAReAugBpwAG/9f+s/4V/RH+B/+E/Qj9fvyx+6j7rPpo+yAApv+R/mP+cf3I/MD7fP20/X3/CgR3BuYGEgmWCJ8IAQ48DaYMZw31CgwKEQlmB3wGpwXXBLEEbQMaAs8Amv8vAA4BagAY/3X+Jv2B/Ln+Nf43/WL8EPuQ+kj5gPjt9473sPaa9dr0d/NU82fycvPx9zT7o/wt+wD6S/lm+LL5Yfpo+Zn4hPdE9wH2zvcS+cf5uPmO+fb7g/vJ+y37wfqD+i36s/qN/Gv88fxk/Dr9Uv+4/gsAM/8I/4T/8P5a/n/9c/3E/dD8Efw5+436VPrJ+Xv5s/hQ+CT4pPdl9/X25/Y99nD38/ih+PX3HPfW9sH2kfhb+IX3zfcB+Pf3OPdM9zb3pvcZ+N/33Pdz+Yb52Pjs+MX4gvgN+Lf3sfd19xj3svZ69t/23Pbo9lv27fUu9mj2yveX+Lb4ifgJ+OH3zvc690j3oveV91r3Pve09+L3ivfd9z34Qvgq+CX4x/hZ+l36F/oA+gT6NvoI+h36Tvqp+qT6WPoO+ub5vPmB+av5mvmA+cT5A/r8+fP5K/pL+kL6P/pH+iv61Prh+mD6bPpV+h77dvvY+oD6qvqA+pr63vr5+pr7E/sC+wn7nPpx+mL6c/oZ+sD58fkw+t35j/ka+fP4GPkN+TP58fiy+A75FPnx+D35rPl6+dT5t/qg+mf6Fvsk/LX7mvvt+9r7yPsZ/B/87/tR/KX8evyL/Gb8dPxC/DT9kP1w/Wb9Kv0C/Xr81fxu/Cn89vuI+6H7mvtV+yj70Pq7+m/6CPou+mL6b/pJ+i/6tvl++dX5a/qX+hn6kvmP+eL5N/p7+on6a/o2+iH6oPqO+oP7APzT+9z7aPtn+3f75Ps5/Nz7vfvA+637w/t5+1T73/sA/Bn8Lf3r/MX8o/zq+9L7lfyx/e39jf0E/dD81/yD/Er8I/zz+9/78vv5+9b7jvuF+7z7kvtO+377b/tZ+0v7I/ti+5r7rPuy+3P7BPw4/fT86Pzb/P38rf19/cX91v2g/Wz95/w5/Rv90/zm/Kv8ifyS/Af9z/y//Fz8Pvxt/Bv8/fu6+2P7Ofv2+vf6Bvwb/M37n/tY+3D7ZfzW/O384/wg/en9lf2V/Uj9LP3f/cH9bP1H/en8A/2i/VP9AP3C/Dv9bv0s/fT8C/3E/Ab9d/2Y/VP+Jf4E/uf9Zf5m/sP9bv0V/Xv9wv3g/Tb+DP64/T/9Cf25/Ij8Af26/EP8CfzG+5D7bvtB+0j7Vfst+/f6LvsA+1P77/uy+4z7Vfuv+/j73fug+4r7lvuc+7H7i/tq+2f7RPsk+yD7L/sX+w778fqq+sj6DvsV+wX76vrF+rr6t/qs+p76iPpx+lv6YPpp+mP6Sfoz+jz6Sfo7+jD6J/oz+kz6PfpB+jP6X/rK+sr60vrc+uH6z/rD+tL6zvrg+v36C/v8+uL65frz+tr63/rp+sb6y/rL+tb64PrN+sj6rPqp+q/6r/rI+sf62vrb+tX61PrI+uL6+fr9+vz67fru+hj7fPuV+337nvum+5/7pvuE+6D7w/vX+/L7y/u5+7n7svuz+6T7dvtX+2D7Mvsd+yD7C/sd+xH7/PoB+/D69/rr+tz6Ivtu++37fvzf/En9r/0L/k7+o/7N/uz+Cf/y/tP+w/6H/jf+9v2r/X79Zf1P/RP9zfyX/IX8XfxD/DL8Efzp+7X7vPvE+5/7kvty+237g/t4+2n7UvtC+zT7Ufuq+/n7Ofxm/Hj8ffyP/IP8efxv/FH8P/we/A/88Pvh+9j7wvu4+6z7mft/+237ZPtO+yv7E/sQ+xb7APv9+g37CfsE+xb7APvs+tz65voC+wn79Pr2+gz7C/sE+/z6+vr8+hX7A/v7+vn6EvsZ+wf7APv++vv6FfsX+xH7JfsI+xX7IPsC+/z6B/sC+//6CfsJ+/f6+foX+xT7CPsa+zD7P/tA+zX7F/sv+z/7RvtK+yb7RPtB+037V/tO+3f7g/t3+4n7lvuc+6r7nPuk+7T7vvup+6r7o/uI+477lvuG+3v7iPt1+377ePto+3L7bPtz+277aftj+2/7fPtd+2T7dPts+3/7cftU+037RvtO+2L7a/tx+4X7hPto+3z7i/ts+3X7c/ts+2/7dPtj+177a/tT+137V/to+4D7fvuL+3j7XPtm+237Xfto+3f7dPtp+237Xftm+3v7cftu+2f7Zft1+3b7efuI+4T7lPuM+4v7lfua+5n7lvuF+4b7kPt/+4L7ivuI+4f7h/t9+3L7cvto+2T7W/tq+3T7g/uQ+4f7lvuh+5j7lfuX+537k/uD+4n7gftt+2L7UvtX+1r7Yvtj+2T7a/tq+2r7a/tk+1/7bftm+2L7cft3+3j7dftv+277eftz+3X7bPts+3H7Zftm+2z7b/t4+277aft4+3b7f/uF+4D7evuF+4T7gPuT+6P7nPub+5L7hfuM+4f7kvuM+4z7l/uW+5X7mvuZ+5D7n/uc+477mvuY+4r7hvuA+3b7b/ty+3b7f/uJ+4j7ivuF+4H7jvuL+4L7hPuE+4X7g/uD+377hvuK+4T7ifuH+4n7kPuM+4X7jvuQ+477lfuT+437iPuL+4j7hfuD+3/7fPt++3b7dvt1+3D7dPts+3b7eft3+3b7bvt3+3r7fPt9+3n7d/t6+4H7fPt7+4D7gvuB+4H7g/uF+4n7j/uP+4z7lPuR+5L7lPuP+5D7kfuT+5X7l/uS+5D7kfuU+5H7j/uR+5P7k/uU+5L7kPuT+4/7i/uI+4n7i/uM+4r7ivuK+4f7hvuI+4b7hfuF+4f7iPuG+4f7iPuI+4j7h/uG+4X7hfuG+4n7i/uL+4z7i/uL+4v7ivuK+4v7jPuM+4z7i/uL+4v7jPuM+437jfuL+4v7jfuN+477jfuM+4z7jfuN+4z7jPuM+4z7jPuN+477jvuO+477jvuP+4/7j/uP+4/7i/uK+4n7h/uI+4j7h/uG+4T7hPuE+4P7g/uC+4H7gvuB+4D7gPuA+3/7gPuE+4P7g/uD+4P7hPuE+4X7hPuE+4T7hfuF+4X7hfuF+4X7hfuF+4X7hPuE+4P7g/uD+4T7g/uD+4T7hPuE+4T7hPuE+4T7hPuE+4T7hPuE+4X7hfuF+4b7hfuF+4X7hvuG+4b7h/uG+4b7h/uH+4f7h/uH+4j7iPuI+4j7iPuJ+4r7ifuJ+4r7i/uL+4v7i/uL+4v7jPuM+4v7jPuM+4z7jPuM+437jfuN+437jfuO+477jvuP+4/7jvuP+4/7ivuK+4n7iPuI+4j7h/uH+4b7hvuG+4T7h/uK+4r7ivuL+4v7i/uM+4z7jPuN+4z7jfuN+437jfuM+4/7kfuT+5X7l/ua+5z7n/ui+6T7pvuo+6r7rPuu+7D7s/u1+7b7ufu7+777wPvC+8T7xvvI+8b7x/vJ+8r7zPvN+8770PvT+9X71vvY+9r73Pve++D74vvo++r77fvw+/L79Pv2+/n7+/v9+wD8AvwE/Ab8CPwK/A38DvwR/BP8FfwX/Bn8G/wd/B/8Ifwj/CX8J/wp/Cv8Lfwv/DH8M/w1/Dj8Ovw8/D78QfxD/EX8SPxK/Ez8TfxP/FH8U/xV/Ff8Wvxb/F78YPxj/GX8Z/xp/Gz8bvxw/HL8dPx2/Hj8e/x9/H/8gfyD/IX8iPyK/Iz8jvyQ/JP8lfyX/Jr8nPye/KD8ovyk/Kb8qPyq/Kz8r/yy/LT8tvy4/Lr8vPy+/MH8w/zE/Mf8yfzM/M780fzT/NX81/zZ/Nv83fzf/OH85Pzm/Oj86vzs/O788Pzy/PX89vz4/Pv8/vwA/QL9Bf0H/Qn9C/0N/RD9Ev0U/Rb9Gf0b/R79IP0i/ST9J/0o/Sv9Lf0v/TL9NP02/Tn9O/09/T/9Qv1E/Ub9SP1K/U39T/1R/VP9Vv1Y/Vr9XP1e/WD9Y/1k/Wf9af1r/W39cP1y/XT9dv14/Xr9fP1+/YD9gv2E/Yb9iP2K/Y39j/2R/ZP9lf2X/Zn9m/2d/Z/9of2j/aX9pv2o/ar9rP2u/bD9sv20/bb9uP26/bz9vv3A/cL9xP3G/cj9yv3M/c39z/3S/dT91v3Y/dr93P3e/eD94v3l/ef96f3r/e397/3x/fT99v34/fr9/P3//QH+A/4F/gj+Cv4M/g/+Ef4T/hX+F/4a/hz+Hv4g/iL+JP4m/ij+Kv4t/i/+Mf4z/jT+Nv45/jv+Pf4//kH+Q/5F/kf+Sf5L/k3+T/5R/lP+Vf5X/ln+Wv5c/l7+YP5i/mT+Zv5o/mr+bP5u/nD+cv50/nb+eP56/nz+fv6A/oL+hP6G/oj+iv6M/o7+kP6S/pT+lv6Z/pv+nf6f/qH+o/6l/qf+qv6s/q7+sP6y/rT+tv65/rv+vf6//sH+w/7F/sf+yf7L/s7+0P7S/tT+1v7Y/tr+3P7f/uH+4/7l/uf+6v7s/u7+8P7y/vT+9v74/vv+/f7//gH/A/8F/wf/Cf8M/w7/EP8S/xT/Fv8Y/xr/HP8e/yD/Iv8k/yb/Kf8r/y3/L/8x/zP/Nf83/zn/O/89/z//Qf9D/0X/R/9J/0v/Tf9P/1H/U/9V/1f/Wv9c/17/YP9i/2T/Zv9o/2r/bP9v/3H/c/91/3f/ef97/33/gP+C/4T/hv+I/4r/jP+P/5H/k/+V/5f/mf+c/57/oP+i/6T/pv+o/6v/rf+v/7H/s/+1/7j/uv+8/77/wP/C/8T/x//J/8v/zf/P/9H/0//W/9j/2v/c/97/4P/i/+T/5//p/+v/7f/v//H/8//1//j/+v/8//7/AAA=',
  concrete3:'AAD9/xEAfgAiAR4CpAOiBTEIIwuqDuIS0hfNHAMififvLN4y8zcFPr1DjUiaTd1Qt1PjVLFYkVtmW/9aJFv7W8dcwlyKWwlaa1cLVulUZFBKSphEwj7LOFUyNSplIY4ZiRHzCSEDUf1G+HL15vd8+c734PX98wjz4/F/8YXydPPT9Hz2lflX/HH+JgPIA9sDJQVnBBAGOAiHEb0WtxSSGGMbQB01Hv0dZhwEHY8dLRt2GUIX/BU8FDURpg4FDDEJ6QWzAaf9Ifoy9lzyhe4969Ho8ub/5P3jq+SN5eflReZR5xToLuma6kDshu408evzsPbh+aL9cQE/BWAJNg3uEMkUbxggHOgfgSPSJkUqsi1SMJIyODSVNco24TfGOE05gzlLOcU46zfpNqw19jPpMYEvxCytKUkmmiLMHrcadRbSEaMMjQeGAm39NPg38z3uoukC5jLiA9762YDWS9OO0GXOiMwJyzPJsMd4xs7FtMXhxcnG+MiTyoPK+spMzRLQ2dHZ1efYTNqU3BnfxOJe5hHqc+4t8oj1evnA/SYBAwT7BoQJDgwxDucPxBF9E8cU0xX4FpIXRRjEGOcY/xjCGHQYuxjBGTEa3BkWGTYYdheKFkYVVRQpEw0SGxEYEEIPLg4YDagM4gwVDCILLgpcCaoJcQlyCEcHQQZnBbMExAO1AloBPwCmAI3/0/2A/BP7lfnm94X2EfUD9Fzza/PM8kTxDvDi7vjtPe037IfrluoO6jbp0ulx69XqnuoN61Ht8O1p7tjunfAE8gLyBPMo8//zjvQv9a71TfaC9jf4JPtN+8D7bfzx/CT9tv1HAFEBswD0AB0BGAH2AOMATALZAogCZgJdAgoCLQJtBMoEMgRRBDcEagRgBKYEjgU/BRMFMAUIBQ0FWAWOBdQF7gWABTgFAwXMBI4E/gNsA/oCWAKrAfEAIgA2/y3+Bv3c+3j6G/n597H2TvX686byRvEw8PzuDe4y7Vrs4+s0697qxepe6jbqgeoJ65jrS+wd7dHtx+7L75Hw+PE/88f1Cfl5+4z9kv/tAS0DKQSXBQgHAAgcCbYKXwp/Cd4I9QeXByYHlAZSBXQENAQVA4cBUwBX/zv+kv21+035pvc39uz04fPV8qPy7PLm8fDwLvAg7zfvPfCY8LjwDfHn8MXw0vEw8/fz0PSX9Yj2t/fZ+O/5APut+8D8H/5q/5gAlAE9As0CwwM2BJgE+wRBBXoFnwWkBRQFkQQJBKADBQNhAscBAAGqAOP/f/54/Wv8Vvt8+ov5d/hq95/28PWX9TP1j/TY83PznPM+8+v0zvRQ9Ozzs/N+9Uz1G/Vt9dr0SfUh9xf3evfZ9wX5H/n0+Bz6KPqb+rj64/ov+4D77ftt/P/8Ev1u/dz9Hv4f/nb+w/7U/uD+Ev+z/5D/mf/o/9D/oP92/7n/yv9I/2f+Af7v/ar9af2u/Q39e/zh+1H7F/ux+3z8o/tU+7L6N/oW+ov5+fhD+A74e/dO9xn3o/ax9of2X/Yd9tr1P/av9vH2Y/er99n38PcV+Jb4h/n8+aT6gfvL+0T84vzi/loAJAKCA3oEXgW/BbkFqgWxBYMFegXfBIoEIgQqBbYFbwT/AyIDIQJQAUUA9ADMAHH/5v5a/VX9pv2X/Jb7hvue+8f6/vnR+KL4KfgK93L2GPfz9hr2tvXk9I31+fY+94X30Pcb+FL4YPi4+Or4JPk++Wr5DPpY+uD6N/tg+4D7p/se/Oz8fv29/QL+9f1I/ln+Ff4//lf+Sv4s/tX9n/2L/XL9f/0T/ZT8WfwL/Or7vvtG+/n6o/pC+hf63fmE+fb4h/g5+Cj4wveD9073Dvfy9rT2qPZI9if2F/YK9iD2F/Yf9uT1IfYb9mf2WvZt90D5XfnN+fH5OPo5+in6bPq++jP7VvuL+8D75/v/+1z8hfy7/O/84Pys/KD86/zw/Pb8xvyj/Gn8/Pst/CX84PuP+0H76vqS+kj6APqc+TX5wvhg+Hn4cfhP+On3vvdz9yn3BPfd9uX2qvY89/j3K/hQ+Hb4N/ih+MD5Ffql+vP6CvtR+4D73vt8/NH88Pwp/VT9jP3j/R/+G/4c/lz+rv65/qL+sP6V/oX+kP6i/nn+Pf4v/gD+AP4Z/tv9Qf25/VL+9P6f/vf9c/29/E38sftI+6j6XvpH+v/5i/k2+QX5qfhz+Ef4PPg3+CH4//cG+CD4CvgB+P/3Bvg6+Hf4rvjh+PX4+vgj+VH5U/ly+Yv5ovmx+dX54vn7+Rn7Q/sp+1T7IfsX+/v7P/wy/Lv8b/xI/Az9JP3a/LH8f/xQ/EH8Fvzs+0r8YfwL/B78H/zl+9f7r/t/+477bvtd+4b7fvus+1L73/u8/G78Qvz6/Dn+hf5h/2gAdgA2AFoAOQAsAAwBZwGgARYBdwDn/1f/4f41/rf9Q/3r/Pj8/vx4/NT8Av2X/FH8Dvy5+5b7V/uk+wj98fyQ/C/8svtv+yT7i/t9+977P/3T/aL9Pf7G/XL9B/+b/jb+Pf5d/fr8ofwP/JD7UPv8+tP6XPrh+Zz5E/ky+a/5kvlR+QX5u/j6+MX5wfnQ+cr5svnL+eb59vkS+jz6Nfpc+on6qfrS+sz6L/ux/B3+0P6q/oP+ff4Q/i/+av4b/gH+oP1w/ff8M/2K/UH9G/0Z/YD9A/2R/CX8sPt4+yf74vou+9T6x/pv+j36qvqH+rP6U/pU+lr6H/oA+pH5Tflk+U/5MfkT+fX4xfil+ML4pfiK+Ij4iPiA+If4q/ip+Fb5wPmX+Yj5ePlq+Y/5TPpb+jH6FPoV+hv6Cvrz+Qv6M/o/+gL64fmP+qD6jfp6+lj6Svoj+vr54fnx+e755vnU+a75i/mE+Yf5jfmY+an5HPp7+pv6m/qN+qf6uPqm+qT6s/qV+p/6rfrG+tT61/ra+tv61/oH+wP7/fqX+7P7ovui+7H7p/t6+237X/tI+y77IPv9+tb6qvqC+m/6TPpH+kv6XPo9+hr6BPrc+Zf5jvmk+Yr5f/k/+SL5GfkI+UX5Ufkv+SL5Bvnu+Nz44vj/+Dv5Rvld+Yb5j/mF+ZX5yPnM+d758vny+SL6RPo8+lP6lPq/+s/69foV+wf7C/sU+xb7VPtj+4T74/vu+9r7IvxY/Dn8LfwQ/AT88fsE/Ab8BPzz++b7svuM+4P7hvtX+5r7xft/+3D7OvsV+/X65vrk+sn6rfp++nj6kvp2+lz6Tvo4+lL6SPo3+jH6L/on+jX6Mfou+jH6PvpQ+lz6UPpU+kX6KPo5+j76YvpW+iT6Kvo/+mz6mPqZ+rT6rPqh+qX6nfqz+rb6p/qW+qb6nPq4+p/6yPr3+vf6VPs++1L7VftF+yz7Xfvj+wP8Avz7+xz88vvD+8v7u/u/+7T7tfu3+5T7jvuN+4/7l/t0+2X7Tvte+1n7U/tB+0f7Qvsi+xL7KPt/+2L7Qfs7+0D7fftv+2/7cPtS+yn7//ou+zj7P/sh+xb7BfsJ+077PPsv+yP7JPsp+wH7CvsY+/v66PrL+sf6C/sm+xv7IPsF++/6Pvtg+2L7S/ti+6b7ffuA+2v7Zvue+3f7Xvto+zT7Sftp+0n7LfsZ+0z7R/s/+0v7SPsZ+z77bPuD+7b7sPu8+7D71vva+7X7wfu0+9P78/sA/B78IvwU/OD71vux+6z72vu7+5z7kft8+2X7RPsk+xr7IfsW+/r6A/v4+vj6Gfv5+t361Pri+ur60vq2+qz6lPqW+pz6mvqX+pL6m/qO+o36ifqE+or6hvp++pX6vPrL+tT6zvrL+tL6zvrA+sz62frU+tL63Prj+uX63fre+uP63frX+tD6w/rG+sH6rfqx+qz6vvrl+tz62frT+sf6xPq++rz6vfq8+rb6rfqp+q36rPqy+rr6uPq4+rb6s/q2+rf6vvrH+sr6y/rT+tn63Prd+uP66vrs+u367Prt+uv66/r1+vL67vrv+vT6D/sV+w37FPsS+wj7Avv7+gn7BfsI+wz7AfsB+/r67vrk+t360frK+sj6w/q9+rL6rPqq+qr6qfql+qD6ofqi+qb6u/rT+vj6IftN+3L7lPu4+9L76vv6+w/8FvwT/A/8D/z9++/75vvR+8b7vvu6+637o/uZ+437gvt3+2z7YPtg+1f7S/s/+zf7Nfsr+x/7F/sX+xf7CfsG+wH7AvsX+y37N/s9+0D7Qfs++zT7Lfsh+xf7D/sG+/n68frw+uz64vrY+tX60PrN+tL61vrV+tb60vrP+s36x/rG+s36z/rS+tb60frU+tr61vrV+tb61frY+t364frb+tn62frd+uX64vri+uX65/ri+tz62/rX+tT60frU+tH6y/rN+sz6y/rK+sf6x/rL+sz6y/rM+s/60vrT+s76zfrU+s/60frT+tL60frQ+tP61/rS+tX61frS+tf63frd+t/64vrj+ub65frl+uX66frk+uP63/rd+tv62fri+uT65/rl+uD63vrb+tf61vrX+tP61PrS+tT60frS+tb61vrS+s/60frU+t364/ri+uT64PrY+tz64Prd+t764vrg+t362/rg+uj66frm+un66frl+t/64frl+uT64vre+tr63frh+uX65/rk+uH63/rh+uP66frr+un66frr+uz66/rr+ur66vrz+vD67Prw+u768Prw+vP68vrx+vX68/r1+vf69vr6+vz6/fr++gH7BPsA+/76/vr/+gD7//r2+vH69Pr1+vf69vr1+vj6+Pr4+vv6+fr3+vb69fr1+vT68Pru+vH69Prz+u768Prr+u/69vr3+vT68fr2+vT68Prw+vD69Pr2+vj6+/r8+v76/fr8+vn6+/r6+v36APsA+wL7/Pr++vz6/voA+wH7APv8+v/6AfsE+wT7BfsG+wb7CfsG+wD7//oA+wL7A/sD+wP7CfsJ+wX7BfsG+wX7B/sK+wX7AfsB+//6/vr8+vv6/voC+wH7//oA+/76/vr8+vn69vr4+vv6+fr5+vf6+vr5+vz6//r9+v/6/Pr9+vz6/Pr/+gH7Afv/+v76/Pr8+vr6+fr5+vv6/vr8+vz6//r/+vz69/r5+vj6+Pr6+vj69vr0+vX69Pr0+vT68/ry+vP68fru+u767Prr+uv66vro+ub65vrs+u367frt+u367vrw+vD67vru+u/68Prv+u/68Prw+vL68/rz+vX69vr2+vb6+Pr5+vn6/fr7+vr6/Pr8+v36/fr8+vz6/fr9+vv6+vr6+vr6+/r8+vv6+vr5+vj69/r4+vn6+fr5+vj6+fr6+vr6+fr6+vr6+fr3+vf6+Pr5+vn6+Pr5+vn6+fr6+vz6/Pr8+vz6/Pr8+v36/fr++v/6//r++v/6//r/+v/6//oA+wD7APsB+wH7AfsC+wL7AfsA+wD7AfsA+wH7AfsC+wL7AvsC+wL7AvsC+wP7A/sD+wP7A/sD+wT7BPsE+wX7BfsF+wX7BvsG+wb7BvsG+wb7B/sH+wf7B/sH+wf7B/sH+wf7B/sH+wf7B/sH+wf7B/sH+wf7B/sI+wj7CPsI+wf7BvsG+wb7BvsF+wX7BfsF+wX7BfsE+wT7BPsE+wT7BPsE+wT7BPsD+wP7A/sC+wL7AvsC+wL7AvsC+wL7A/sD+wP7A/sD+wP7A/sF+wj7CvsM+w77EfsT+xX7GPsa+xz7Hvsh+yP7Jfsn+yn7LPsu+zD7Mvs0+zb7Ofs7+z37QPtC+0T7RvtJ+0v7TPtP+1H7U/tU+1b7WPta+1z7Xvtg+2P7ZPtn+2n7a/tt+2/7cftz+3b7eft7+377gPuC+4T7h/uJ+4z7jvuQ+5P7lfuX+5r7nPue+6H7o/ul+6j7qvus+6/7sfuz+7b7uPu6+737v/vB+8P7xvvI+8n7y/vN+8/70vvU+9b72Pva+9z73/vh++P75fvn++n77Pvu+/H79Pv2+/j7+/v9+wD8AvwF/Af8CvwM/A78EfwT/Bb8GPwb/B38H/wi/CT8J/wp/Cz8Lvwx/DP8Nvw4/Dv8PfxA/EL8RfxH/Er8TPxP/FH8VPxX/Fn8W/xd/F/8Yvxk/Gf8afxr/G78cPxz/HX8d/x6/Hz8fvyB/IT8h/yJ/Iz8jvyR/JP8lfyY/Jr8nfyf/KL8pPyn/Kn8rPyu/LH8s/y1/Lj8uvy9/L/8wfzE/Mb8yfzL/M780PzT/NX81/za/Nz83/zh/OT85vzo/Ov87fzw/PL89fz3/Pr8/Pz//AH9A/0G/Qj9Cv0N/Q/9Ef0U/Rb9Gf0b/R39IP0i/ST9Jv0p/Sv9Lf0v/TL9NP02/Tn9O/09/T/9Qv1E/Ub9SP1L/U39T/1S/VT9Vv1Y/Vv9Xf1f/WL9ZP1n/Wn9a/1u/XD9c/11/Xf9ev18/X79gf2D/Yb9iP2L/Y39kP2S/ZX9mP2a/Zz9n/2i/aT9p/2q/az9rv2x/bP9tv24/bv9vv3B/cP9xf3I/cv9zf3Q/dL91f3X/dr93P3e/eH94/3m/ej96v3t/e/98v30/ff9+f38/f79Af4D/gX+CP4K/gz+D/4R/hP+Ff4Y/hr+Hf4f/iH+I/4m/ij+Kv4t/i/+Mf40/jb+OP47/j3+P/5C/kT+Rv5J/kv+Tv5Q/lP+Vf5X/lr+XP5e/mH+Y/5m/mj+a/5t/nD+cv51/nf+ef58/n7+gf6D/oX+iP6K/oz+j/6R/pT+lv6Y/pv+nf6f/qL+pP6n/qn+q/6u/rD+sv61/rf+uv68/r7+wf7D/sb+yP7K/s3+z/7R/tT+1v7Z/tv+3v7g/uP+5f7o/ur+7P7v/vH+9P72/vn++/7+/gD/A/8F/wj/Cv8N/w//Ev8U/xf/Gf8c/x7/If8j/yX/KP8q/y3/L/8x/zT/Nv85/zv/Pf9A/0L/Rf9H/0n/TP9O/1D/U/9V/1f/Wv9c/17/Yf9j/2b/aP9q/23/b/9x/3T/dv94/3v/ff9//4H/hP+G/4j/i/+N/4//kv+U/5b/mf+b/53/n/+i/6T/pv+p/6v/rf+w/7L/tP+3/7n/u/++/8D/wv/F/8f/yv/M/87/0f/T/9X/2P/a/9z/3//h/+P/5v/o/+v/7f/v//L/9P/2//n/+//+/wAA',
  concrete4:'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ifx7/JT8u/y//Or85fze/NT89/z+/OD81/y//M381Pza/Or83/zH/KL8iPxo/Fj8ZPxL/DL8HfwE/Of7yPuu+6H7jvtu+1f7WftG+0T7T/s0+yT7DfsS+xz7CPvl+tH6yvrE+sr6w/q/+r76u/q6+rz6xPrJ+tH62/rc+vP6EPse+yz7Mvs++1X7Zvt4+4n7k/ul+7H7u/vG+8773vvn++/7//sF/Av8DvwM/BT8EfwR/A38Gfwv/Cr8Lfwo/Br8EPwG/P777Pvk+9r7zPvE+7b7pfui+5n7ivt++277a/tk+2D7XvtU+0v7RvtC+0P7Q/tB+z37QPtA+0L7Qvs8+0X7RvtG+0X7QvtJ+1X7aPtz+3H7dPt2+3b7ePt3+4X7jfuS+5T7i/uO+437jvuV+5L7jPuM+5H7ifuE+4T7f/uD+4n7ivuM+4v7kfuV+5X7p/u3+9H78fsL/Cj8Rvxf/G78hPyS/J78qPyk/Jn8kvyH/Hz8cfxf/FX8UPxN/EX8Ofwo/CT8HfwW/BP8CfwA/PH75fvk+9771fvN+8j7vfu3+7b7s/ux+6b7qPu7+8b70fvb+9z73Pvd+9H7yvvG+7n7tPus+6P7m/uX+5D7iPuH+4n7iPuF+4b7g/t6+3j7dvt4+337e/t8+3/7fPt++4P7gPuB+4L7hPuI+4v7h/uD+4r7kPuS+5b7mfub+6H7nfue+6H7pvut+6z7qPup+7D7ufu8+7/7yPvI+8r7yvvM+9D70vvZ+9f72fvd+9T70fva+9r73Pvf+9773fvX+9X7zvvR+9D7zvvJ+7z7vvu4+7T7sful+6X7o/ud+5v7lvuO+4j7fft6+377fft2+3H7b/ts+277avto+2r7b/tp+2/7cPtv+3r7e/t++4b7jfuO+5T7mfua+6H7qvux+777wvvH+8v7zPvQ+9b73fvg++P75Pvk++r77/vq++r75/vo++T74/vg+9773PvT+9f70/vR+9P7y/vF+8H7uvu6+7v7tvu0+7P7sPut+6r7pvum+6X7oPuj+6X7ofui+6L7ovum+6X7pvum+6n7rPuw+7L7tPu0+7X7tvu0+7z7xPvF+8b7yfvK+8n7yvvL+837zPvS+9L70PvP+8r7y/vM+8v7yvvH+8T7wPu7+737u/u5+7j7r/uu+6v7qPun+6b7pfuk+6P7o/uf+5r7nfuf+6D7pPuk+6X7pvun+6f7qvut+7L7svu1+7n7uvvA+8L7wfvG+8n7yfvN+9D70vvT+9P70/vU+9L70PvS+9P70/vV+9L7z/vO+8n7y/vJ+8f7xfvC+8H7vfu8+7n7uPu0+6/7rPuq+6f7pPuh+537nPub+5r7l/uY+5X7k/uS+5D7kvuT+5P7lfuV+5T7lvuZ+5j7m/ue+577o/ul+6f7qvuv+7H7tPu3+7r7vvvB+8H7wvvH+8r7z/vS+9H70/vU+9X71/vY+9j72fvX+9n72vvY+9f71PvT+9L70fvQ+877zPvJ+8b7wvvA+8D7vfu7+7n7tvu0+7L7sPuv+637rPuq+6j7p/ul+6T7pPul+6b7pful+6X7pvuo+6j7qfur+6v7q/us+637r/uy+7P7tPu1+7b7t/u5+7v7u/u9+777vvu++7/7v/u/+8D7wPvA+8D7wPu/+777vfu9+737vfu9+7z7vPu6+7r7uvu5+7n7uPu3+7f7t/u2+7X7tvu2+7b7tvu2+7b7tvu4+7j7ufu5+7n7ufu6+7z7vPu9+737vvu/+7/7wPvB+8H7wfvC+8L7wvvC+8L7wvvC+8L7wvvB+8H7wPvA+7/7v/u++737vPu8+7v7uvu5+7j7t/u2+7X7tPu0+7P7svuy+7H7sPuw+7D7sPuw+6/7r/uw+6/7r/uw+7D7sPuw+7H7sfux+7H7sfux+7H7svuy+7L7s/uz+7P7s/uz+7P7s/uz+7P7svuy+7L7sfux+7H7sfux+7D7sPuw+7D7sPuw+7D7sPuw+6/7r/uv+6/7r/uv+6/7r/uv+6/7r/uv+6/7r/uw+7H7sfux+7H7svux+7H7sfux+7L7svuy+7L7svuy+7L7svuy+7H7sfux+7H7sPuw+7D7r/uu+677rfuu+637rfut+637rfus+6z7rPus+6z7rPus+6z7rPut+637rfuu+677rvuv+7D7sPux+7H7sfux+7L7s/uz+7T7tfu1+7b7tvu3+7f7t/u4+7j7ufu5+7n7uvu6+7r7u/u7+7r7uvu6+7r7uvu6+7n7ufu5+7n7ufu5+7n7ufu5+7j7uvu8+777wPvC+8T7xfvH+8n7y/vN+8/70fvT+9X71/vZ+9v73fvf++H75Pvm++n76/vu+/D78vv1+/f7+fv7+/77AfwE/Ab8CfwL/A38EPwS/BT8F/wZ/Bv8Hvwg/CP8Jfwn/Cn8LPwu/DD8Mvw0/Db8Ofw7/D38P/xC/ET8RvxI/Er8TPxO/FD8UvxU/Ff8Wfxb/F38X/xh/GT8Zvxo/Gr8bPxu/HH8c/x1/Hf8efx7/H38f/yC/IT8hvyI/Ir8jPyO/JD8kvyU/Jb8mPya/Jz8nfyf/KH8o/yl/Kb8qPyp/Kv8rfyu/LD8sfyz/LX8tvy3/Ln8u/y8/L78wPzB/MP8xPzF/Mf8yPzK/Mv8zfzO/M/80PzR/NP81PzW/Nf82fza/Nv83fze/OD84fzj/OX85/zp/Ov87fzv/PH89Pz2/Pj8+vz8/P78AP0C/QT9Bv0I/Qr9DP0P/RH9E/0W/Rj9Gv0c/R79IP0j/SX9J/0p/Sv9Lf0v/TH9M/01/Tf9Of07/Tz9P/1B/UP9Rf1H/Un9TP1O/U/9Uf1T/VX9V/1Z/Vv9Xf1f/WL9ZP1m/Wj9av1s/W79cf1y/XT9dv14/Xr9ff1//YH9g/2F/Yf9if2M/Y79kP2S/ZT9lv2Y/Zv9nf2f/aH9o/2l/af9qf2r/a39r/2y/bT9tf24/br9vP2+/cD9wv3F/cf9yf3L/c39z/3R/dP91f3X/dn92/3d/d/94f3i/eT95v3o/er97P3u/fD98v30/fb9+P36/fz9/f3//QH+A/4G/gj+Cv4M/g7+D/4R/hP+Ff4X/hr+HP4e/iD+Iv4l/ib+Kf4r/i3+L/4y/jT+Nv44/jr+PP4//kD+Qv5E/kb+SP5L/k3+T/5R/lP+Vf5Y/lr+XP5e/mD+Y/5l/mf+af5r/m3+cP5y/nT+dv54/nr+fP5+/oD+gv6E/ob+iP6K/oz+jv6R/pP+lf6X/pn+m/6d/qD+ov6k/qX+p/6q/qz+rv6w/rL+tP62/rn+u/69/r/+wf7D/sX+x/7J/sv+zf7P/tH+0/7V/tf+2f7b/t3+3/7h/uP+5f7n/un+6/7t/u/+8f7y/vT+9v75/vr+/P7+/gD/Av8E/wb/CP8K/wz/Dv8Q/xL/FP8W/xj/Gv8c/x//If8j/yX/J/8p/yv/Lf8v/zH/NP82/zj/Ov88/z7/QP9C/0T/Rv9I/0r/Tf9P/1H/U/9V/1f/Wf9b/13/X/9h/2P/Zf9n/2n/a/9t/2//cf9z/3X/d/96/3z/fv+A/4L/hP+G/4j/iv+M/47/kP+S/5T/lv+Y/5r/nP+e/6D/ov+k/6b/qP+q/6z/rv+w/7L/tP+2/7j/uv+8/77/wf/D/8X/x//J/8v/zf/P/9H/0//V/9f/2f/b/93/3//h/+P/5f/o/+r/7P/u//D/8v/0//b/+P/6//z//v8AAA==',
  step1:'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AQD//wEAAgD//wIAAgAAAAEAAQABAAAAAAAAAAAAAQABAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA//8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
  step2:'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CgD6//r/BQAIAAgADAAHAAYADQALAAgADAAVAA8AAQAGAAwAAwABAPT/7v/5//L/+v8JAAwADQAAAAUACgD9//7/AwAJAAAA+//4/+7/7f/q/+//8f/t//n/BwAIABQAGQAcADYANAA0AEMAMgA3AEIAKAAZABYABgD8//r/9f/9//L/6f/0/93/4//1/97/7f/z/+H/7f/i/+3/AgDs/+r/9v/m//T/AQDk/+v/9P/V/9//6f/p//n/3//W//T/9f/h/+//AwABAA8ADgAWACgADwAOABsAGgAeAA4AAAD9//j/8P/u//H/7P/y/+n/8P8EAAQAEwAcAA0ADQANAA4ADwAGAAAA/P/0/+7/5//j/+P/4P/t//L/7P/+/wUAAAAGAAAA/f8EAAAA8f/k/+T/5f/q/+T/6v/+//X/9v/8//r/CQAVAA0AFQAiABsAFgAeABsAFwAMAP7/AAD///7/BgACAPT/8v8AAPj/4P/p//L/8P/u//P/+v8DAAUABQAfACcAIQAhACEAJwAoACAAGgAeAA0A///5/9T/0v/T/8L/zf/G/87/3f/a/+n/9f/7/woAIAAuACQALAA0ACgAKAAZAAoACwADAPr/AQAEAPT/+v8FAP7/CwARAAIAGQAWAAAAGwAUAAAAGgAJAP//IAATAAoAEwAEAAQACAD1//n/7//k//L/7//t//r/AwAAAO//5//x//7//P/3/+z/+f8BAO///v8IAPv/9P/5//H/8f/z/+7/+v/4//P/9f/1//n/AgAKAAkACwASAAMAAAALAPr/9f/y/+r/7f/m/+T/5//k/+j/9f/w/+7//P/7//3/BQABAAYAAQD5////AAACAPj/9P/z/+v/AQAGAAQAFAAUABMADQAVABQABgAHAAYA//8AAAEAEwAQAAAADgANAAkAAgD//wEA+v/v//D/8f/1/wAA/P///wkACwAPABAADQAJAAQABQADAPr/BQADAPr/BQD//wEACwAAAAMACwAAAAEADQAMAAsADQALAAgADwARABEAFQAWAAwABgANAAkAAAAAAAkABwAJAAgABQABAP//AQD1//3/BAD8/wQABwAFAA4ACQADAAAA9f/4/wAAAwAHAA0ACAAAAAQA/v/7/woA/v8DAAgA8P/+/wMA/P8OAAEABgASAPn/BwAPAAMAFAAQAAMABwAKAAkACAADAAAAAQAKAAgAAAACAAEADAAGAP3/AADt//H/9//5/wAA///+//j/+P/4//T/7P/y/+3/8//6/+v/7P/2//j/5//q//b/5//m//H/8f/v//f//////wMAAAACAP///v/8/+7/8P/v/+z/7f/0//f/+v/7/wEAAAD4/wcA+//0/wkAAgACAAEA+f/+//r/9f/1//T/+f/4//b/+P/w//T/+v/5//X/9v/4//b/+/8AAAEAAQABAAQABwAGAAYABgAAAAMAAAAHAAMA/v8OAA4ACwATAAsADQARAAAACQANAAUAFwAQAAsAFgAKAAQACAAOAAcABwAGAAYAEQAQAA4ABAAHAAEA/P8GAAMAAAADAAAAAgAFAAwACQAKABEABgAJABIABwAKABcAEgAPAAsACAAAAPb//P/4//3///8AAAgACgAMAA4ADAAAAAIABQD//wUAAwAJAAwABAAJAAMA+//5/wAA/v8AAAsA//8FAAcA/f8MAAYAAgAHAAwACgAAAAEA/f/9//v/8//9/wIA9v/9/wQA/v8DAA0ACQABAAQABQAAAAEACAANAAMABgAEAAEAyv+K/8r/xf9+/5f/cf9T/2r/Ov86/3X/gv+d/8X/wv/Q/8P/l/+g/3r/QP92/4f/kP/G/87/4f/w/8P/1P8HAAAAMAA0ABoARABEAGYAqAC4AJQATgAYAPb/of91/9//BQD9/2sAswBxAAEBHgGOABAB8gCtAP8AkQC0ADYBpwCnANwAjwCQAFgAOwBoADQANABeAD8AXgBuACIAGwAyAG8AlAB2AIcAsgCVAIEAoQBqAC4AIwAHAOj/6v+2/6b/pv+j/8b/pv+M/4r/pf+l/3//ev+E/7b/qv+b/7T/u/+b/33/hP+k/6H/aP+J/7r/x//i/x0ALwAoABIAAAATAB8AKAAyACkAPgBYAD0AOgApACAARAAlAPT/8v9EAJAAaQBOAIIAVAD+/ygAKQAhADsA6//l/9b/gv+K/4X/VP9H/0D/Q/9p/3P/b/91/1//Tf9r/2T/bf+L/1//c/+q/7T/r//D/8b/mP+T/8D/4P/B/7L/x//t/xYAAgD5/+f/t//X//v/8v/O/9n/EQAPAAkAQABLACEAAADc/8n/0//P/7H/vP+9/7n/sf/K//b/xv+u/8v/rv+G/6//wP+u/6L/iP+f/6r/ov+w/8r/wf+q/8//3/+p/7P/5v/4/93//v8FAAIAKgARAPX/AwANAOb/4v8IAEEAQAAwADIAKAA7AEQAKwAkADsASwA8ADQAUgBKAEEAaACPAE0A0v+U/6L/6//g/6r/AwAtABMA+f+x/+H/GAARAMb/y/8eACQAtv+W/9b/o/+1/5r/lf/g/+z/7//d/+3/AAADAN//1f8NAPf/3//s/0cAYwBTAHMAegB4ADYAVAAjADkANwD4/wgA6v8OAAQAEgASAP7/CAAUAGcAPwAeAGcAbQBRAFEAWwAZAAkACQD8/wgAAAAAAAMA+f/5/wYAAAD2/wAACQAHAP//+f8AAAIA/P8DAAYAFgARAPr/+//////////2//v//f/2/wYABAABAAwAAgD+/wEA/P/0//H//f8AAAkACAD2//T//v////b/AgAHAP7/BgAEAAMABAAIAAkAAAADAAEA+v/3//7/CQABAAYAEgADAAIAAgD7//z/9//8/wcAAQD8//v/+P/7//r//v8AAPb/+/8HAAsAAAD//wQA+f/x/wIA///7//3/+f/+//f//P///wIA///3/wQACAACAPz///8GAAMAAQACAAsABQAAAAIAAwAIAP7/AwAHAPb//v8FAPr//f/6//v/9f/y/wcADQAFAAAAAAADAAIA+/8HAAQA/f////X/+P/9//j/AwAFAPv/AQACAAoAFgALAAAA+v/3//f//f8KAAoADwAGAAYADQD6/wQAAAD7/wgA+P/8/w8ACQABAPv/AgD9/+7/AAABAPf/AgAAAP3/CAADAPr/BQALAP7/9v/6/woABgAAAAQABgAAAAIABwD5/wAABwAAAP3///8DAPv/+/8DAAgAAQD9/wAA/P/1/wAACwD6//7/BwAEAAUABQAAAPn/AgAGAPj/+v/9//f/AwAHAAIA/f/6/wQACQAEAPv//v8CAAMADQD//wAADQADAPj/AAD///v/BAAFAAAACAAJAPr//v8BAPv///8HAAYAAAD9//7/AwAAAAMAAwDy//r//P/9/wkABAADAAkA/P/6/wMA+//6/wgAAAD7/wgABQAAAAAA/v/9/wAAAAD6////AAAAAAUAAgAAAP////8AAP//+/8CAAQAAAAAAP3//f8AAPn/+P8HAAkABgAIAAYACwD///b//v8AAPz/AAAAAAEABAD+//3/AAD///////8AAAMAAwAAAAAA/P/+/wEA///+/wAAAAAAAAcAAAD8/wUAAQD6/wEAAAD6/wIABQAAAAYAAgD8////+P/8/wQAAAABAAAA/v8AAAIABAACAP7///8BAPz/AAAGAAEAAAADAAAA/v8AAP7//v8FAAQA/v8DAAQAAAABAP7/AAADAAMAAAD+/wAAAQADAP///f////3/AAACAP////8BAAIAAQABAAEA/f8BAAMA/f/+/wAAAAAAAAEAAgAAAP7/AAAAAP//AAAAAAEA//8AAAIAAAAAAAEAAAAAAAIAAAD+////AQACAAAAAAABAAAA//8AAAAA//8AAP7//v8AAAAAAAAAAAIAAQD//wAAAAD//wAAAAAAAAIAAAABAAEAAQAAAP///////wAAAAACAAIAAAAAAAAAAAAAAAAAAAAAAP//AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
  wet1:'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//8BAAMA9f/6/wAACAAKAPX/6v/w/wUAAgD2/xIACAABABEABQD6//T/BQACAPP/AAAIAAIAAgAKAAgABwD5/+//+//1//3/EQADAPn/BQAEAAYADAABAP7/+v/2////BQAAAAAA/v8FABIAAQABAAIA9v8BAAMA/f/4//j/AAABAAQABwD+/wAABQD+/wEAAAD6//7//f8CAAYA//8CAAAAAAACAPv///////v/AgABAAAAAgABAAEAAgAAAP7///8AAAAA/////wEAAQAAAAAAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==',
  wet2:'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KABBADQARQBPACoAHAAxAC4ALgAdABIAGAAtAEAAIwA2AD8ADQAFAAYA/v/6/+r/7v/1//7/CwAGAAQA/v/8//j/AAAEAOz/8P/4//b/9v/0//z//v8GAAIA+P/4/wQABAD1//v//P/3//3/8P/v/wUACQD///j/9/8KAAEA9v8JAP7/9f/8/wQACwD+/+///P8AAPn//P/3//z/CAAAAPj/+/8EAAEA/f/7//n/+v/6//v/8//7/wQA/f/9//7/AAACAAYABAD4//b/8f/3////AAADAAEA//8JAP3/9v8AAAEABAACAAEAAAAAAPv////6//n//f/3/////f8CAAcAAQAMAAkAAAAJAAEA/P/8/wAAAgD//wcAAgD+/wMAAwAAAAMABAAJAAsAAwAAAAAAAAD+//f//P8AAAAAAgACAAQABAAIAAwABQD7//3//v/7////BgD8//f/AgD/////BAD//wEAAwD8//3/AwADAAcABgACAAEA+f/7/wEAAQD+/wIAAgABAAAA/v8CAAAABAAFAAAAAwACAP//AgAAAPn//f/+//7/AAD//wEAAwABAAEAAQABAAAA///+/wAABQAGAAUABgACAAAA//8CAAEAAAAFAAQAAwADAAIABAAEAAIAAAAEAAQAAAABAAEAAgACAAIAAwABAAEAAQACAAMAAQAFAAQAAgACAAEAAgACAAIAAwACAAQABQAEAAQAAgACAAIAAAAAAAEABAADAAAAAQAAAAAAAAADAAMAAwAEAAIAAgABAAEAAgAAAAEAAgAAAAAAAQAAAAAAAAAAAAAA/////wAAAAAAAAEAAQABAAAA//8AAAAAAAAAAAAAAQABAAEAAAAAAAAAAAAAAAEAAgABAAIAAwABAAEAAQAAAAAAAAAAAAAAAQADAAIAAAABAAIAAAABAAEA//8BAAAAAAABAAAAAAAAAAIAAgABAAEAAAABAAIAAAAAAAEAAQAAAAAAAQAAAAEAAAAAAAIAAQABAAMAAQACAAEAAAACAAAAAAAAAAEAAQACAAMAAgACAAMAAgADAAMAAQACAAAAAAAAAAAAAAAAAAAAAwABAAEAAQABAAIAAAABAAIAAAABAAAAAAAAAP///f///////v8CAAEAAAACAAEAAAABAAAAAQAAAP//AAD//wAAAAAAAAAAAAABAAEA//8AAAAA/////wAAAAAAAAEAAQABAAAAAgACAAAAAgAAAP//AAD//wIAAQAAAAAAAAAAAAAAAQAAAAAAAAAAAAIAAQABAAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAEAAAABAAEA//8BAAAA//8AAAAAAQAAAAAAAQABAAAAAQABAAAAAAAAAAAAAQAAAAAAAAAAAAIAAQABAAIAAAAAAAIAAgABAAIAAgAAAAEAAgACAAEAAgABAAAAAQABAAAAAAABAAEAAAACAAMAAQAAAAEAAQAAAAEAAQABAAIAAQABAAAAAQACAAAAAAABAAAAAQACAAEAAgAAAAAAAAD//wAAAgAAAAAAAQABAAEAAAABAAEAAAABAAAAAAACAAIAAQAAAAEAAAAAAAAAAQAAAAAAAQABAAEAAQABAAAAAAACAAEAAQABAAAAAAABAAEAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAAAAAAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
  splash1:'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AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==',
  splash2:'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ef+a/0wAyABaANL/4f/E/+7/SgC0/yn/qf8/AF4AYwBTAIX/8v6U/1wA0gDQABUAsf8SABEA7/8XAPX/zf/6/1wAawDX/2b/sf83AFMAjgCeANH/4f+AAJX//P7F/18AcgAIAMv/2P9V/0v//v8tABUAAAAcAFYAAQB3/1n/0P98AIIACADm/+v/3f/X/63//f+GAA4AXP8H/2P/uQAsAb0AZwCz/0T/cf/c/7gAEQGJAFYAMADN/6j/lf9L/5T/BAAmAEkA8//Y/2cAlwBXABEAt//N/xEAGABOADkA4f86AHcAWf/d/msALwH2/yT/SP+c/8X/DwBUANP/n/+f/xz/Qf/z/4EAsQA5APP/MABpAIQA/P8g/4L/YAC2AJYA3/+d/5z/if/g/8f/fv+v/wMASwCMALMARwCz/6//rv/H/w8A5v/i/woAEAATAAMABgD4/93/KgCZAGkAi//p/nT/XACdAHMAMAAYABQAbP/8/pj/hgALAcsASQDI/7//SABoAP3/v//A/yUAswCgAPb/DP/Z/tH/ggDX/1L/8v92AE8AHAAmAPv/qv/+/2QAUgBfAFwA3/97/93/PwCB/8D++f5X/yAArwBHANL/7/8vAAwA+v8CAP//AgD///v//v8BAAEA/v/+/wMABwADAP///v8AAAIABAADAAAA/f8AAAMA///5//n//v8AAAAAAAD//wIAAwAAAAAAAAAAAAAAAgACAAAAAAABAP///f/9//7///8AAAAAAAAAAAAAAAAAAP3/AAACAAAA/v8AAAIAAQD+//3/AAD///z//v8AAAIAAgADAAIAAAD//wAAAwAEAP///f/+/wEAAwABAAEAAAD7//v//f///wIAAgAAAAAAAAABAAAA//8AAAIAAgABAAEAAQAAAAAAAgADAAQAAQD+//z///8BAAEAAAABAAAA/////wEAAgAAAP//AAABAAMAAgAAAAAAAgAAAP3//f8AAAAA///+/wAAAgACAAAAAQADAAIA///9//7/AAABAAAAAAABAAEA/f/9/wMABQABAP7///////7/AAACAAAAAAAAAP7//v8BAAQAAgD9//v//v8AAAIAAwAAAAAAAwABAP///v/+////AQACAAAA///+/wAAAAD//wAAAwADAAAA/f/+//////8AAAEAAQABAAAAAAABAAIAAgAAAP7/AAAAAAAAAAAAAP////8AAAAAAAAAAAEAAAD+/wAAAgACAP7//P///wAAAgACAAIAAgAAAP///v///wAAAAAAAAAA///+/wAAAAAAAAEAAAD+////AAABAAIAAgACAAEAAAD+//3/AAACAAEA/////wAAAAAAAAAAAAD/////AAAAAAAAAAAAAP////8AAAEAAQAAAAAAAAAAAAAAAAAAAAAAAAD/////AAACAAEAAAAAAAAAAAD//wAAAQABAAAA/////wAAAAABAAEAAAAAAAEAAAAAAP///v8AAAIAAQAAAP//AAAAAAAAAAABAAAA//8AAAAAAAABAAIAAAD//wAAAAAAAAAAAAAAAAAA/////wAAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==',
  hit1:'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GAAaABsAGwAaABcAFgAWABMAEwAUABQAFQAUABQAEgAPAA0ACwALAAcABQAFAAMAAgD///z/+v/6//r/+P/3//b/9f/2//j/9v/0//L/8//y//D/7//w/+z/6//t/+v/6P/p/+f/5v/m/+X/5v/m/+b/6P/q/+r/6//r/+r/7P/v//H/8//1//n/+//6//7/AgAEAAUABgAKAA4ADwAQABEAEwAXABsAGgAbABwAHAAeAB4AHgAfACIAJAAkACcAKQAqACoAKgApACkAKgArACsAKAAoACgAJQAkACQAIwAgACAAHQAbABkAEwARABAAEAAOAAwADQAMAAoACQAKAAkABwAHAAUAAwAEAAQAAgABAAAAAAAAAP7//P/7//v/+v/6//v/+f/7//v/+v/6//j/+P/3//f/9v/2//b/9f/1//b/9//4//j/+f/6//j/+P/6//r/+v/7//7//v//////AAABAAMABQAHAAcACAAKAAkACQALAAoACQAJAAoACgAKAAsADQAQABAADwARABAAEAAQABEAEgARABEAEgASABEAEgASABIAEQARABEAEAARABAADwAOAA0ADAAKAAkACQAJAAgABgAHAAcABgAGAAQAAwABAAAAAAD///7//f/8//v/+//7//r/+v/6//j/9//3//f/9//2//b/9v/1//X/9f/0//X/9P/z//P/9P/0//P/8//0//T/9f/1//b/9f/2//b/9v/3//j/+P/3//j/+P/4//r/+//7//v//P/9//3//f/9//3//v/+//7//f/+//7//v8AAAAA/////wAA//8AAAAA//8AAP/////+//////////////8AAP//////////////////////////////////AAD/////AAD/////////////AAD///////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAEAAQACAAIAAgACAAIAAgACAAIAAgACAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgABAAEAAQABAAEAAQABAAEAAQABAAEAAQAAAAAAAQABAAEAAQAAAAEAAAAAAAEAAAAAAAAAAQABAAEAAQABAAEAAQABAAEAAAAAAAAAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
  hit2:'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y/7M/sb+xP7M/sf+xf7M/s/+zv7O/tz+5f7q/vr+Av8E/w7/Fv8Y/xz/E/8R/xj/FP8U/xP/FP8a/xb/F/8U/wr/Af/7/vz+/P78/vz+/v4G/xj/KP84/03/YP9x/3//k/+o/77/zv/f//f/DAAiADcASQBeAHYAlACoALwA3QD3AAIBFAE3AVMBZgF7AYwBkAGUAZ4BoQGhAaQBqwGrAaoBsQG0AbMBtwGvAaQBpAGfAZoBmQGTAYwBiQGLAY0BigGLAY8BjgGMAY8BjwGPAY8BiQGDAYABeAFuAW4BawFeAU4BRgE7ASoBHQETAQcB9wDtAOMAygC1AKoAjwB6AGcAUwBDAC0AHgAZAAwA+v/g/8f/uP+k/5L/fv9q/2D/Wv9Y/1n/YP9k/2b/bf9s/2z/cP9w/3L/dv97/4f/i/+I/4j/jf+J/4P/hv+B/3v/ef98/3r/cP95/3z/cf9u/2T/Xf9g/2D/YP9g/2P/aP9r/2z/cf90/3H/c/9x/2r/bf9w/2r/ZP9f/1b/VP9W/1P/Vv9V/1f/XP9a/2H/YP9d/2b/ZP9Z/1X/Vv9V/1P/R/9C/0X/Qf9D/0T/RP9P/07/Sv9X/17/Wf9g/2f/Yv9m/3H/ef+E/4z/kf+X/6P/rv+1/7z/xf/N/9L/3//y//3/AwASACUALwA0AEEARQBNAFoAYwBnAGQAbABwAHQAfACFAIsAjQCSAKUArQCuALYAtgCwAKYArQCtAJoAlQCSAIsAhgCDAIAAdABwAHMAdAB5AIUAiwCTAJgAnAChAKEAnwCfAKEAmQCPAI8AhQB5AHYAagBiAGIAXwBaAFcAUwBXAFwAVABSAE8ARABCAD8AMgAkABQAEAAHAPn/9//z/+f/5//u/+7/7f/p/+j/6f/q/+f/3v/T/8f/uv+t/6T/mf+V/4f/dv91/3j/cv9n/2j/bP9t/27/bf9t/2j/Y/9q/1//VP9a/1v/Uv9Z/2D/XP9d/1j/U/9U/1L/Uf9T/0//S/9I/0b/Sv9R/1P/Vf9a/2P/bP9r/3T/gv+G/4//n/+o/6n/r/+4/7f/u//B/8b/yf/J/9T/0//N/9T/2//a/9b/2P/V/87/y//K/8P/u/++/73/s/+r/63/rf+o/6P/oP+e/53/nf+h/6D/nP+n/7H/r/+x/7r/wP/B/8X/zv/S/9b/3f/h/+P/3v/n//X/9P/0//z/CQARABMAHgAuADYAPQBLAFYAYQBrAHMAfACGAI8AlQCdAKUAqAC1AMIAwwDKANYA1wDWANcA2QDbANkA3ADkAOUA5wDqAOYA5wDqAOwA8QDxAPcAAQECAQkBEQEPAQ4BEAEEAfcA7QDbAMgAuQCuAKcAngCXAI0AfgByAGUAVgBGADoAMQAnABsAEwAVABMACAACAP7/8v/q/+b/2f/J/8T/x//H/8L/vv++/7//wv/O/+P/+P8PACgAPABHAE4AUABQAE0ARwA+AC4AGwASAA0ABgADAAIABAADAAIAAwAJAA4AFgAfACYAMwA4AC0AHwANAP3/6P/R/8D/q/+R/33/b/9n/2D/XP9f/13/W/9X/0//S/9A/zT/M/8x/yv/LP8w/zD/Kv8n/yn/KP8e/yH/Kf8o/zf/V/9s/4T/pv+7/8r/0v/T/9L/zP/G/8n/0f/P/8f/xP/H/8n/zf/T/9v/7P8AABcAMQBGAFMAZABvAGwAbwBxAGgAWwBVAF0AZQBtAHsAiQCOAJIAlgCfAKMAlwCXAJQAfgByAGQASwA4ACcAFgAJAAAA9//3//n/+P///wEABAAHAAgACAAFAAgADAAQABYAHgAhACsAMwAoAB4AEAD+//b/5//V/83/xP/H/9D/yf/M/87/uP+p/6P/lf+I/3z/eP96/3z/gP+E/4X/jv+O/4r/if+C/4z/l/+Y/6b/tP+y/6n/pv+h/4//iP+J/4H/g/+P/5T/pP+5/8T/zP/O/83/yv/F/8n/1v/d/+f/9P/4//3/AAD3//D/8P/l/+D/3P/T/9f/2P/S/9X/z//F/8j/yf/G/8X/yP/H/8f/0f/a/9//6f/2//3/AAAGAAYABQAAAPz//P/6/wAABwALABAAFAASABAAEQAOABEAEQALAAgAAgD9//v/+f/4//P/7v/0//P/8P/5//f/7v/2//7/9v/4/wkAEgAVAB0AIAAjAC4AMwAwADMANAAvADkARQBEAEcATwBOAFQAXABfAFwAWABYAFsATQBBAEoAUwBYAFIAUQBXAFsAXgBjAGEAWQBTAFQATwBOAFcAWgBbAE4AQQA9ADIAKgAiABYADgAMAAUABQAEAAAA+//y/+v/4//W/9D/zf/M/8v/xf/H/8j/yf/L/83/0v/Z/+D/5f/l/+f/6P/m/+P/4v/m/97/1v/f/+b/5P/c/93/4P/l/+7/7v/1//3//v8BAAsAEQASABsAHAAZABcADwAMAAYA//8BAAMA///9/wMADAASABgAHAAoADEALwA5AEEAQQBBAD4ANQA1AC4AJAAeABUAEAARAAwABwAIAAEA/P/8//j/8v/u/+n/6P/j/9P/zf/O/8j/wP+7/7z/v/+9/77/yf/J/8T/yf/P/87/z//S/9T/1P/Z/93/3v/m/+3/7//t//T//P/8/wMADQARABcAIAArADgAQQBGAE0ATgBPAE4ASwBQAEMANwA9ADcALAAiAB8AHgAUABMAFAAUABMACgANABEACQAEAAcABQAAAP///P/6//z//P/9//r/+v/8//n//f8AAAIAAQAAAPz//P/8//X/7f/l/97/1f/T/83/xv/F/8X/yP/I/8z/0f/P/9T/4//o/+7/+f8AAAkAEAATABoAIgAnACkAKgAuADYAOwA9AEUASABIAEwAUgBYAFgAWABgAGYAZABrAHQAeQB8AHwAewB/AIEAgwCGAIcAigCNAIwAjgCRAIkAggCDAIQAfQB2AHQAcABlAGAAXgBZAFUATgBKAEUAQAA+ADwANgA1ADcAMgAvAC0ALwAwACwAJwAmACcAIQAeACQAJAAZABQADQABAP3/8//p/+L/1P/O/8r/v/+8/7r/sv+v/7X/vP+6/7//w//E/8H/wf/H/8L/v//C/73/uv+5/7T/sP+0/7X/tP+x/6//uv/C/8H/wf/D/8P/xP/K/87/y//N/9X/1v/Z/+H/5P/m/+v/7v/x//f/+P///woACgARAB0AHgAiAC4AMAA0ADYALgAzADkAOAA6ADgANwA3ADgAOgA5ADUANAA2ADgAOQA3ADsAOwA0ADgAOgAxACYAIwAgABkAEwAMAAoACQADAAcACwALAA4AEQAVABoAGAAXABoAHQAeAB8AHAAbAB4AGwAbABwAGAAUAA8ADwAPAAwACgAFAAkADAAJAAAA+f/1/+z/5//l/9//2//T/8j/w/++/7P/rf+l/5//nP+T/4j/hf+A/3f/cP9q/2f/Zv9i/1//X/9b/1f/V/9T/1H/VP9Y/1f/Xv9j/2D/Zf9s/27/b/9y/3b/fP+A/4T/if+O/5D/lP+Y/5v/nv+j/6r/sf+5/8H/y//U/9f/3//v//T/9P8CAA4ADAAaACsALgA7AEoAUwBaAGcAeACBAIcAkACYAJ8AqACrALIAvAC4ALoAugCsAK0ArwCiAJ8AngCeAKAAoAChAKAAnACeAJsAkwCYAJgAjwCQAI4AjACNAIsAjACMAIUAhgCHAH8AfwB+AHwAeQB2AG8AcgB0AG4AbABtAGkAYwBrAG4AYQBfAGgAZwBmAGsAbwBrAGsAawBlAGMAYABfAF4AWQBYAFwAVwBRAFMAUgBOAEoARABBAD0AOwA5AC8AKgAmAB4AFwAUAAsAAgD///f/9P/v/+b/4P/g/9z/1//S/8v/x//C/7z/uv+3/7P/rP+p/6b/of+d/5v/lv+S/5H/iv+F/3//ev9+/3n/dv95/3j/c/9z/3T/cv9u/23/cf9y/27/bv9s/2r/bP9q/2b/Zv9j/17/Xf9e/2D/YP9g/17/X/9f/1z/W/9a/1b/Vf9U/1P/Vf9V/1T/WP9b/1v/Xv9g/2H/Y/9k/2v/b/9x/3n/gf+G/4z/kP+T/5f/mP+b/6T/qP+o/6//tv+6/8D/xP/I/8//2P/f/+X/6//s//j/AAAAAAoAFQAWABsAJQAsAC4AMwA7AEIARgBIAFAAUwBWAF8AZwBrAG0AdAB1AHQAdwB7AH0AewB8AH0AfgB+AHwAfAB/AH0AewB6AHUAcABwAG4AaABmAGMAYABdAFkAVQBNAEYAQgA9ADkANwA1ADIALwAsAC0AKgAnACcAJQAiACAAHwAeABsAGQAZABEACgAIAAkABAD+//7/AAD///3/+//6//z/+v/3//v/9//1//X/8f/v/+7/7P/l/+D/3//c/9r/1//R/83/zf/K/8j/xv/F/8L/vv+7/7v/u/+3/7b/tf+1/7L/rP+t/7L/rv+p/6n/rP+v/63/r/+0/7L/tP+5/7f/tf+1/7b/vv/A/77/wP/B/73/u/+9/7//v/+//7//vf+9/77/vv/A/8P/w//D/8X/yP/L/8v/x//H/8v/zf/N/83/z//N/83/0f/T/9f/2v/a/97/4P/j/+P/5f/n/+n/7f/v//D/8f/z//b/9P/3//r/+////wEA/f8BAAMABAALAAoACwAUABEAEQAYABgAFwAcAB0AHgAmACkALAAxADAAMgBAAD0AOwBJAEkASQBTAFQAVwBVAFIAWwBaAFMAWQBdAFYAWQBeAFoAVgBXAFcAWABYAFoAWQBTAFEAVABSAE8ATwBOAEgAQQBAADkAMwAvAC4AKQAgABsAGQAVAA0ACgAKAAcAAgD///7/+v/3//X/8f/x//D/7//u/+z/6P/o/+b/4P/j/+b/3v/f/+T/5P/m/+r/7P/t//D/8v/u/+r/7v/w/+3/8v/2//L/7v/w/+//8f/3//X/9//2//P/9v/y//D/9f/x/+3/7v/t/+3/6//n/+b/6P/n/+L/4P/b/9X/2f/W/9D/0f/N/8n/yP/B/7//wP+5/7b/uf+1/7H/sP+x/7H/tP+2/7L/r/+u/7D/sf+u/7H/r/+t/7H/tP+z/7T/sv+w/7f/uv+3/7T/uf/B/8H/vf/C/8b/xP/F/8T/wf/C/8L/xP/I/8j/yf/J/8r/yv/L/8//z//R/9H/zf/Q/9j/2v/X/9n/3f/e/97/3//f/+H/4f/j/+n/5//o//H/8f/v//P/9P/1//r/+//9/wAAAQAFAAkACwAOAA8ADwARABAAEwAXABgAHQAkACQAKAArAC0ALQAsADIANQA0ADkAPwBBAEYASQBLAFAAUABPAFEAVABZAFwAWABZAF0AXQBfAGAAYABjAGEAYgBnAGYAZQBnAGYAZwBoAGcAZgBpAGoAZwBkAGIAYQBfAFwAWgBWAFcAWABRAEoASABJAEgAQgBBAEIAPwA5ADYAMQArACsAKgAnACEAHAAZABYAEwARAA4ACQAJAAgABAAAAP7//P/1//P/8v/s/+T/4P/h/9//3//f/93/2v/W/9P/0P/L/8b/w/+//73/vP+1/7P/tP+x/67/qv+p/6r/p/+k/6L/ov+l/6b/pP+i/6D/nv+e/5n/l/+Z/5f/lf+Z/5f/lf+b/5//of+j/6X/pf+k/6b/qv+t/7D/tf+3/7v/wf+//8D/xv/G/8f/y//Q/9X/1v/d/+H/4//p/+//8P/0//j/+f///wEAAgAHAAoACgANABAADwAPABEAFQAWABUAFgAZABkAGgAaABkAHgAfABoAGwAcABsAGgAaABkAGAAXABcAFwASABIAFQAUABEAEAAPAA8ADwAPAA8ADwAPABAAEAARABMAEwAXABgAGAAbAB8AIgAlACcAKAAnACkALQAwADQANAA3ADkAOQA6AD0AQgBGAEcARQBIAEwATABRAFMAUgBRAFAAUQBPAEsASABFAEQAQwBDAEEAPwA8ADoAOgA3ADUANAAwAC0AKgAlACEAIAAgABwAGgAZABUADwANAAwACgAJAAoACwAIAAgACQAGAAUABAADAAIAAQD////////9//3//v/9//v/+f/7//j/9P/2//X/8//1//P/7//w//D/7f/t/+3/7P/r/+j/6f/t/+z/7P/t/+3/7f/u/+//7f/r/+r/6v/p/+f/6f/p/+f/6v/o/+b/6f/p/+f/5P/m/+b/5f/n/+f/6f/p/+v/7P/r/+n/5v/n/+v/7P/r/+r/7f/w//H/8v/w//L/9P/1//j/+f/5//3////+/////v/8//3/AAAAAAAAAgAHAAgABwAIAAsACwAJAAgACAAKAAoACwAKAAkACwAKAAoACwAMAA0ACgAIAAkACgALAAsACQAKAAwACQAEAAUACAAEAAMABQAFAAgACgAMAA8AEAAPAA8AEQAQAA0ACwALAAkABgAGAAUABAAGAAYABgAFAAIAAAAAAP/////+//7//f/7//3////8//j/9//1//T/9P/x//3/AgABAAAAAAAAAAAAAAAAAAAAAAABAAEAAAABAAEAAAABAAEAAAAAAAAAAAAAAAAAAAAAAAAAAQABAAAAAQAAAAAAAAAAAAAAAQABAAEAAQACAAEAAQABAAEAAQABAAEAAgACAAIAAgACAAEAAQABAAAAAAABAAAAAQACAAEAAQABAAEAAgACAAEAAQABAAEAAgACAAEAAAABAAAAAQABAAEAAQABAAIAAQABAAEAAAAAAAEAAQABAAEAAQABAAEAAQABAAEAAAAAAAAAAAAAAAAAAAABAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAQABAAAAAQABAAEAAAABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQAAAAAAAAAAAAAAAAABAAEAAAAAAAEAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
  snap:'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//8AAAAA//8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
  crumple:'AAAKAAsA/v///yUAGgDh/97/uv+i//X/4v92/6n/JAA/AEMAaQCbAGsAnv9T/73/8f9TAA0AUv+3//P/NgCZADUAPABb/2j+ov9lAPoAewHY/zP/4f/N/5cALAAQ/yYA4gDaAKoAQADdANMAggBTAbgACwDSAKYAVwDJAM4AagDh/xv/y/5l/3P/q/6t/pz/KQATAN7/1f8VAIj/aP7p/dv9Yf7+/hv/ov/z/+H/zf9k/sD9jP7f/jT/9f5x/k//+P+i/5X/nv8oABAAZv4n/oX/EgCu/8L/XgAAAcAAxf/m/0kAjwAoAa4AIQCWANL/AP/B/8MAhAE1ASUABQDU/4n/6/9aACIB7wEqAqsB5ABYAc4BgwAy/4r/ZAAXAKL/Q//6/pT/yP8V/+H+XP/p/4kA6gAaARMB6gBnAAX/VP5k/38ACgBv/nH9XP5C/97/QAHZASwBo/+K/hL/7/68/Wb9Y/7vALEDFQW7BDkBJ/2O+z77DP0eAOUBRQKmAGP/hf8W/z3/n/+aAJADxwRLBH0DKQHV/8r/+P+fAIf/Nf2e/Nn9UQCJAmoDWQOwAmkCxgIqA2kC2ABPALb/0/6F/oT+HQDQAb4BpwHxAFYAKAFnAawBhwJzAoQB8//f/ez7ZPtm/SQA/wFTAz8DJQEW/8/9x/zg/Lr9cP5g/y0AGABS/+r+a//E/3T/I/+7/mH+ev4c/m79eP3g/Vf+mv5J/hT+2v0N/UD98f6bAN8BVQLUAWMBkwDO/rT8Z/uk+/D8Nf6E/54AKwHLAXoB9v8y/9r+Af5Q/l7/6P9SAJ0A1gDWAE4AFwDh/2D/Sf82/3H/tf9W/33/wv+S//j/TABFADoA+/9X/x//MQAcAfcA/ABUAfgAIQDD/wYAjQC0APb/lf8ZAP3/cv+7/2cAFwGkAYEBxADz/yP/X/4c/pb+d//X/z8ABgG7AG4AiwCj/+r+x/7r/iIA/wDaALAAAQGCAR4B7v8r/37+FP5s/qf+Lf/M/5EAowGAAdcAVwB8/wn/Bf8n/wgADAETAVcA5f8tAC8Ar//j/18A6P8cADsBVAGyAQMCowHGAa0BzADx/97/kwCFATICPwIZATkAYgHwAfMBDAPEAqsBcAEHAakApwDdAHEBUwEVAAAAqwC1//D+8f+PAAwA4f8hADAAFwDZ/w8Afv9i/r3/agC7/w4AhP+o/lv+NP6K/rr+Hv+X/5j/sv9HAJgAEwC2/2b/Ev9W/2T/Cv+q/uP+pv8MAFz/vP72/tH+K//0/zcA3f+7/u/+HgAkAI//xf+qAEwBmgGiAToBawDx/9f/7v7d/sD/sP+T/wMA0gBLAdIA/f/r/tz+XgCyAOz//v+NAG0As/9Y/7X/DACZ/2f/WQABAY8A8v97/9j/FwBR/4T/cgBRATwCyAHTAMUATgBy/zT/d/+s/4z/jQBiAWQA5gCTAToABABEAAsAFgFcAccADQHEAEQA9f8dAKMARACH/6L/OQDj/8b+ff4//wcAbwDq/1P/Tf9c/+X/jQB+AAYAz/9UACMAAP9r//7/F/9T/3IAqgA9AG7/bP+c/9H+5/48AGwAr/9N/3v/IgDu/wMAKwHMAIj/HAC0AewBPwEeAXsAjv/P/j/+Vf+yAKwAXwBlAAUAoP+O/4T/FQB0AF4AMQFzARoAbP/a/3//1P5n/2X/hv4f/mb+1f7F/oH/QQDf/rf94v4WAHf/Nv5+/nb/PP9x/lH/rACoALv/Z/4u/rj+sf6a/j3/oP84AAQBnwD0/z//8v7F/1UALgAYAGoAwgABAM7/zwDjALEA7ADpAJYAAgAWAF4A8v/b/5sALwGLAHsAGQGaABoAAQB3ACACJgILAL7/pgAeAaUBjgC3/5sA0AAwAdgArv/AALMBAADd/u//VgDm/8T/+f82AWIB4v+5/uD9aP/nAKT/JADhAA//2f1z/uD+dv4s/+4AxgCP/0r/K/9F/wUAbgCY/7b9bf1L/nD/YAECAWQAPAGRAKP/gf9H/yoA9wCC//T+0P9SAD0BuP/D/qMAhP8Z/yIBoADu/l3+IQAaAkUBnACLALwAMgGt/2r+tv5t/9D/lP73/pMBkADX/noA+/8Z/0MBhwGd/8v+c/+TAFgAxP8eAKX+Fv5sARID0wAA/kj9+v0BAJ4DBgEe/UYAMwGd/5D/+P84Afz/0f+0AasBYwBe/tIA4APGAAn/vf9lANICmQBk/GT/NQOxA/AA5/1TALIBGAAVAHAAGwJNApoAUwDd/1oApgDv/6gAgQHT/9z8af2wANICaAJJAPT9nv0/Ad4CxgEfALH83/2cAUQBpv9U/sj+4ADO/9f+GP95/Br9e/8+/kf/v/9x/Wz9vP1//40A0f76/1QAwvub+o//ef9k/d//jv9OAPYBov+0/bT8HQBtAzz+/vwg/5X8EwAeBKP/pv3GAIIBe/+7/mX/ZP/j/tD93v1c/0sBuAMTAdj8xP5/Ab4AWv/1/un+kf4F/0P/BQDkAXwB+P9U/v79EgERAqz9BvxqAOYBhwAjABj/MgBaAJT8w/0mAc3/0/+uACgBswJ0ATD/OABZAlgCTgGHATEAlv16AVsEy/8kAcwD+/+HADsCpQBQ/1n+XQLaBJkBBwKgAlMBjAJYAGb9WwD1AkID6wIWAVIBdAK9/7j+HQHYAa8Aqf5u/q0BjQEJ/+gAjQJrAjcBv/4v/Qr8x/0cAK4BGAIIAAUAHgBS/p3/VQJUAWb9Tvwe/g0A+AGM/5v/3APJAED9tv+GAMEBGgPH/iD8cv/iA/ADGgAUAU4CQABC/0X/sQDsAO//0QAiAa//xv62AHgDdgJzAOv+HfyG/bgDqQVhAAn+Qv8p/Zf9NQDb/+0AoQJtAXb+xftz/qkDtAHC/DT9cP37/XsBQf2I/F4FtwAz+eP9/gCYACz+DPq4/Mj//f1+/pT//v+2/9r9Sv0E/o7/7wAlABoByP+/+of+qwHI/zEAwv0DALgBnfzn/iIB/P8wAWv9dP53BIsAAf59AIz/rwGqAsn9AP42AZMAJwBPAQIAVf09/04AFABUAc79RPwB/mT+OQBMAFcAlwE2ABEAyv+V/Sf/CAJNANz91f58AJcBvgE6/zz9BADhAUL+rPz4/bj+4wHEA78AGP+GAbgDsAKq/9n9ov5/AYMBJQEVBjgByPqgAZUCfgKsBKD+1/5cAYn9+f+3A18DMQLY/Mj8MgW7BDX+Z/9xAzsDGgGBAK3+pv4BBC8ChfsZ/zECpf4rAk8BHPwHATf+G/0JBBj+ev9rA8n70AD2BJ//wgEoAWn/vwBo/hn/IAEuAL//NP+q/+kAOAC2/y//1v+HAtD/XPxWABoE3AFD/UX/6ANC/1z7hP0SACkCPAEVARABR/3h/QoCNgG4/vr/rgFu/zL/wv7k+9kB0AbY/jL6P/+3AWQAGQDBAOMAl/5J/2UAU/2U/kwBHAJmAHP7Tv3JAG7+Hv2A/68BsP0t/FEAzwE3Ah7/nP/CAdD8BPyA/pr+UAIZBdf/RP0yAWb/Hf4mAv4B3gB//iT8iP1T/fL/DwRlAA/5Cf1ABtEBaP1ZAegAJP8W/w0AEgE8APUDIAQ+/BH7Df6Q/t3/fPpz94P+aP9j/1EDOARpA2wBWQP8Aqz9v/69AD0B8gDn/AAB5ASb/xIBh/219kj/pgCz+oP+a/9aAHcEEwE7AUIIRwelADr95f1V/Kf7iQAzBe8HXQGU/IX+Lf0KAKQAOP12Ae4Am/3uAQL/K/9KB1IG5v4b/L7/OwOM/Rf2C/86Bdj/jQOfCbILJghh/jX84P26+ckCGQrv/TP7Ff5++rL9BQP3Aob+MP3VAZj/s/aj90gC1ghtBYYB6QAp/icAJAKv/m3+KANdB18E3wAOAW0B3/8K/n8C6gStAXr+J/sV/2MFUwCZ/k4EGAKUApsDVgAcBB0Dy/4tAhEEDP+G+Cj8QQNIAkT+Iv3j/RD+QP8B/j/8af0OAFD/NPn69339BAHOAcD/iv5JAeIA6/7r/Jb9rQLh/3P6gv5UA4b/2/yW+y/7pQD5AKP/QgDo/9ICxwET/3QByQGj/Sr9oAIOBTgE2gCXAZQFBAJjAFAC1ACHAFgBCACjA4UFLv7S/ZT+u/seAJ3+BvxSAD7/5wDaAmn+Gf59/nn+RP4B+yL7Rf5eANwA2P8QAO7+i/2a/f/5z/vtAHv6ePno//X6oPhN/PD8pABc/yr60gC6BhH/p/wRAKH87Pvl+633VvzOAaT9/v6ABEEFkQLJ/3IC1ARq/x0ABAUJAsP/HACh/kz7gf4LBsIELgExAb0CaAZwA7oBBgn1Bq39sfw9+rr0FvqXAigDYf6L9375+wBo/ST4p/zk+5bv3/NNDqAS/vVY7GsRiiPNADLvQ/fs/zAMswoGA20EpACk8DnwtgbdCxgE4wJH+B/1XAP2DQgRjQcc+Nz5swBPA7UMtBXkFoQPy/+k8DjrMfKQ/R0CwAPXAmX5yfJL/k0XsTELNMsHTdu97h4UzQGP7p38XxCZDovytehs+I8BsP0q9f77pgyGAd3yDvkqEjYePu8yxDDc6RWnOKwfSPI36Hni89Pz3ngI1Rkd9yTmmAK2IcAZRO+D3Cn03xCPFkYC6eeT7mgStxxm+8neOuULANoSEhYUGLQNbv1s+vv0DvIU+sv1owC9IWAhigAu51TktvAa/6EAqfji/JYI8gKr+PEGLhnrF/0TXg0iAr0BbgDq+VjwCuN57ZYHagudBxgI/P4s+B/3Rfv5Atj+eQSgEQALaAVqA+n6sfu3+3XsZOoJBckSaf1s7yXyYfEz9wkFpATHAYEKaQbv+ob6r/e3/c4QbhARCCgC1vrQ/fb8cPs5BBD/FPzXBiEDEf9LBEcDiPx39I7yVPteBNMDs//aAaoJYQ2hAh0AVwpVBMD9aQBUAVX/tvuv/eYCcwPFBl8HCgCVAbQASvkQ/WgCQ/9j/gUARf4V/Sr7rffy9Un4xfxoACoEhwW0A48BKAHc/GX5fwQxDDcEhfkQ9Gb5HQEpAYYEqQfAAmr+Fvhs9Jj9AwUhA4j+6/km/j8FjAEiACgF4QX2BA0DFP5n+iv6mfpJ/tECUgAc/fv77fQj8gX58/oi+TT49vnd/pIAUf7a/fP+Y/xn+eL3mfq6/ov+uwEWBL0BkP63+sL+nAaEBtgBKf84/jH/YP+a/sEBwQIQAQgBCf65/Lb+kADsAkwCXP9EAnYHmwRDAZ0DUASMBGkJKwohA47+/wDKAeT5w/pwD/8Xo/xB6SgDXRb5FGYqPjFKC9PdUMxm7zkEjf4UIowqWww7A90CywtLBx31NQMS/43anOAtAfkTzhkcBWfycP8RAozwT+lx7YL1Tvil9Xz/ewzBDeMD4u1Z6Tr8uQ8bEy0GZQBQAb34Leez4a/pAfl+DygRAwduBbb/uP12+4jyv/DU97/9Pf+GABIESwhjChIJRAdvCuoMhQUR/on9DgFJC1IRyAiaATEFQAJe9R33vQDl/uv++QHvAiAJngqB/U/zmvOi+GP9TAI+B7oDdvub9wn2P/bA/j4FYQLB/eb+gAJyABAAAQDS/tgCNAEG+dX5yv58/3ABNAGg/XD+lP1f+Er2S/XB91T+KALJAfQAdAFjAE/80PqP/0sEFwTJAOf9HQKOBCkEzgbXAksBywT4A0cGvgetBB8F1gDp+1D+q/wj/5YFuwJqAmIHcwbIA8UChP6w/QQBivzn/KUCqP9cANsDEvap56Til/l3JhUu8jr5/5y3zTQgYhS/uI6w5MgnBhe7xgHeESzGISwSY/rg0r30MRBW9zToReSn7NQJ1xIX8hvylh44HZ0Ahv0D/TACjAIk8qntefjc+5z/Ew07FYIQZgovBEj2juks563x7QFm/5L6pgXNDIUVvhtmECsHJQb+ApwCUv/f+cUERBAgByv7cAAJDr0R8gzYBgcFBQQ//WT8HARNAhn4QABCD5kO2wFv/bAGLv9+9Ln3p/HP8cv7rf13ApME2/9x/1/9f/wU+u/zwPMw+Y37RfooAo8GCQT1BYQBEfzJ+Zr1rftQAsf9jPjx+67/Qft1+Hz3FfUV+Vv91fvb+1f/0AZnB6ADaQZHATL4N/zK/rP9gQQlBLj/qwN1CA0H+gAP/c3+aQBW/8v9F/35ADQBzgD4B+EIhwL4AuQE0QPmAoEAOfzs+QD8wPzUADAG1gEi/Qn/a/3G/EoDegGK+Cf3tfxcAMz/CAMPApj/9wLNADMBDgNe/hIBBAFh/Ib9sv6m/8L9u/0AA04DRAKwA9wEUwZ+A6cBfgHc/wcCZwOoA6UEiAJK/yT+eQEiA3H+1f3d/dz8Zf9kA7ED3f+W/gL+xfwD/C7/WwC4+qn3zfrvAeAECQJ9ArUC4gGiAtICkgSFAdr8Zf7X+033Qfn5++T9gP8NAnUDmQLp/5j7+/dI9eL0YfmX/SUApQL9AqMCSAAa/jsADAJl/1YB8wUkAkgBYQXFAaD/YwAt//H/2gHbA/cDLQKUAWn/V/y3/Tn/F/0W/30EwQZbBe0DWARuAoT/WwAxA2ECUAA2AmsECAKp/ncACAXMBYICjQFFAYAAvv+t/r7/RQAs/1f/7QG+Acj+PwFrBJcC//3Q+4z+4/+4+2D4P/rG+1b7BPuX/NT+EP5p/oMAeP9m/kr+Ev+G/T75KfpV/WX+x/wu/c0BmAHr/D/81QAGA+H//f5YAC3+rvzg/IT8G/1Z/4YCmgOGAB8ALQKtALQBsQJGAU4Bkf0N+zr/UALkAucArQC2BHQCKfqD9D3zafmpBX8LUQeTBfwF9vuV7MfuPQSoEJ4K7gEy+wv43/bJ9ln9+gn4DoQEWvaz7vDzrQEhCjsED/gm+UYA/fuZ/JwGsQQ8/pD/RANYA6oA6AF6BJwE5/9H+iD+BwMjA0UGgAQ4+kr2N/5+DU8TCQioAhQFxwGl/uH/sAIIApL82vyG/0D76vk1/DwEahLBD5H7HO2D8AUDfg6eBz//XPmJ9DT2Kfjs+3IA1fs0+Ev6+Pt4+wD5EfzzADUAgv4C/4MCSQvhDvEDWPwG/M/2EvLB9a0BhAvWCMUFsgYhBMcAs/1zAJsJrgviCWwFLf8HBdgKDwUZ/rD7oABAB98JGwdOAB8BAwZ7Aaj31fD5+BIIVgffAYwEdgB5+mf4mPQW9J3zqfUF+tL5pfsxA6sGxgSn/d3up+yl9Qn3i/jD/wkHQgjCAJT/XwNoAQED3QUgBEoDpAUmBgEC0ACoBhEL5AdKAqMCzwblBm0FRQP2AX8CMAAHBFAICgHbAVUFaP3g+EX4S/hx+yH+5fog9Rf4uf84AxsEHAIBANX+bwFOBMgCRAY6CcAFKwTLBJwAnvmg+In6MO8u1UrIfNz3AMUbuio5L1UZx+muyUbUi+qg8Kv8hx24NC8hy/g+5rvo4eJu1oXizgH2G7kqtClKGcj7YuwP+rz7kuhZ5HL1wQ0vGiMOqP9o+VrvLu339wcGgBb8HHgaGBTGB8wPAiBWFVUDSPuT9Qnx6vaeBI0LfAtMCo0IygTD+Yv0TftQALEBywAeAnAGMQS9+eDwDe8s9zr9pvAu6FvtIvPBAZ0JRP4a8n3v7fUt/CL5IPWF9wX2Dvgs/L36kvxf+qT0aPWv+f8DWgoyB9kF1ARfAbsCGAOK+sL3Y/ydACgClQDq/hb8Cv9VEAEfzBzLEwsOhAsDCMgI7wtqCHMG3gsbEGUP7wxlDckOBQpkBUoGEQagBlsLkBCsD9EEdviP8hrsn+vB+OUEOAvMCVkAV/i58Q/z2/dN8gr1PwK3Bcz+gfL37/nzFPdF/nj+p/LL50bjuurg+PP8hgCKA60B/AP3/z75lPq1+db7xAc9DdAI2f15+cn/Yf5SAbsJugKJ/cEAVv/F+oX1mvjzBGEFov21/an9zf+IBeYE/wK8/sz/ewQIAXH9xP24BTwKeAUDBakGxART/r/6FP7X/mv+XwIZAVT3ZPNm96v4y/X58nz2Vv46/3z78fh7/Jf/afnd+Wz/O/3+/EEEpQg9BNP72fn1AOL+XfoQAX0DWALxAacESAm8A2IAQAl6DgYKKgbMAl0BRgcuDnkOAAnLBrEFOgHEBI8HWAQzBnsFYwVHCRQG2ABVAkgFZARTAhMEQgKE+5r7UPyT+/H+AAAz/5P+KQA8Ac777/V4+Tr+e/2p+3T7Zv8UAZP+qvmJ9kj6Lvuj+uX8p/yt+t/4ePpo+5f7BgIgBZr+SPuS+9H6C/wW/A/7fvz6/20C+AH9/H75aP9IArQB5wOYBgkK2AmFBRH/0v5hAqYBTQWuCHcFMwTrAwMFKQf8A9EBLALQAooI1Aq3A6r/JAR3A0f9ofzX/fD8Xv5kARsCTwNgALD9df9LATUCJfxY+Ur/JwF//qX7Vfx3/wH7hPUJ/G4AfvZm9b3+b/6T+5T8Tf6lAK3/zv2o/rb9Nv/P/038K/vx+4AAFQKL/nr+JQEuBPcEsQWDB7kCf/7YAZgD6wChAmkGdgP//9ID9QOb/+4CkwgPByYDoQNiAnX/yv/TACsEIAcYB9cFVgBeAd8GewSJAID8fP4yAXz+bgDF/874/fukAtYAufvS+Fj8Nv46/mP8rfqS/hn8Sfja+w/2Ee2r9Ub+3fxl+Gn3uhFVMFgg8+TWv3HsnyFHE3rzoueG+oYa1RPXAwcAEev85oP/txREH78JovDG/voF5/cX9TT0sPZEBjoIK//c+qj7AAvkE9UGZgGIA3QCRAIc9fbwhv28A0cOnhW8CUD1A+8K/q8JtQH19kf6DgQhD6ASDguCARz4qfc4/BX82AIaCIn87fSA+HT8nv6XAckBDfop+oIB5wKK///42vWj/GcAHfoG+hD8S/v4ACX9FPO/9Mr3FPum/Bz8bgJMA+j/aAAWAX78oPYz+m8B7QPGAP/++gJiA3z8bvmcAC8EMgBW+vz4BwHABToCWf7o/LgBhgM4+b/x9fnmBhQEqvyTAcEFIAVCBv4FcwCE+tH4dP8XCOADvP5n/4YBdAaYBMr/uf6r+on9SgSvAmwCNAaVCJkJugW9BMkIkwanAu0BHwS1ATH7Lf+JCdgIdQObAJj/9AUDCQoCdvzJ/XYFSwwGBlECHgZsBcMGPAZOAaoDpghaB20EUADp/rkEfQMw+1z7uv0Z/s/+of1z/jP9/Pmq+av3mfjL/Xv7hvil/fcAgf3X+1j99Pso9+z2vvof/GP7M/yg/mkAEP/b/Er/5//d/Iv9wf1X+7P7If6n/zkAkf6zAAADgf9S/voBqgG3AN0EKAMZ/8cDegaAAjsBTwF2ACYBagFG/90AwQIt/qT7nf6lAkQDxf2o/lIFJQZBA2X9nfzFBikHC/x4/K8ElQR0/8f9UvvC++7+lvln+Av9i/wx/Gr9oPxb+xT6a/zs/bL7/v7//+v6CP2/AIX9I/o3+y0A6QHaARQFNgQHAA0AlgDP/V/8k/9rAi8Blf60/ksC4AL/AKYAoP8PADEBIv/cAIoFLAPlAccDLAED//8AzgFT/wn/SwAY/2MAUgcDCe8EzQNB/x/6FwB0BEMBFQFBBFkERf9O/g4CCAF+AawA0P3DAIMCPgJEAaD/iAIqB34E2Pz8+Y397wH7/z770v78A8QAhP4o/fL6I/1l+b72iP3I/qv7mPsf+gX7AP5f/8b/mvxV+woCwwQmAfcALAJfBIQDpPvE+f/+CP/j/Q//hgEWAzv+zP3RAjIDLgC3/QYAVQReATX/vAPBBAoBzP8C/w8AQgL/AfcBfQPYBBkHswfOAfz9yQAZAmIAPgCiAZICSgFBASIEAgRzALD+hf/cAAT+7PqN/y4BJwDc/b350v5HA/L9e/xqAZgAk/o//CoEIQJX+kD9Ff9V+1T/egCL+9f9QANWA7H/af0h/Uj+Iv///YL81v85ATr9T/so/kUC6QAH/igAowDR/CH/UAC9/Rz+Tf3f+2H/mANdBC8BB/+LAv8CLwDzALsAU/1F/7oDMgOV/4AA8QXCBhwCGf8y/x/8n/h3/YQFDQRFAVoEugWsBu8Gdv8o+9AAvwJ6AHwDJAXRAeL/pv5z/dH/fAIv/3f93wBBABP8Lv75AUX/pP31ANYBMv+3+sb69f+aACX+0PwK/3UBnf3S+ff7/gBTAjb+eflP/ccB3f67+pn4IvyrArkDnwFVAqcEBAOl/fv99gL2BPkASf4wAjwD0AAdAU8ClAMJBpMEvf/j/iYAXP5W+zX96P9K/kYAbATd/2v9ngQjA7n9agFABBwCHfw2+HYAHwdkA/gAawJdAgYA9f+mAGL52PTT/RsDnf0h/LIBwAMv/j//kwUKAIv3Tfn0/Hb8zP6vAAwA+f/b/sr+2vxZ/BYDcgPf/9IBUAEuAPz+DvyL//MEDQJI+0P8GgJ+AML99/8s/mL6Df4tBL8DZf9Z/pAC7wOcAUIBkf0O+z//iP8Z/eP/KQJNAKb/fP5z+hb/OQaLAIz7Qf8XAlL+BvqS/cICmgKs/Wz6e/4NAen+q/9zAYkAZQDw/tv+MP+d/Z4BzgTS/y/9wAHgA3YAQv6D/4gCLgEM/WT9Of0c/bv8+vqe/foBlgE+/9L+9/2f/20AG/7b/cP81vyN/Xf+igK5Av/9k/+oBH4ENQOiAuoC2QKW/z/+xwBuAG8AMAPAAjT/DP19/BP/ggPlAZ8DTwxkDK4FPQRBBmIIUAjFA44AXwG8/5D+RQCX/qT+Sv8Q/1wBCwFl/5cCsAVHBC4DUwN5AzsEaANrAnMDhQA2/moAaP+bACcDmf9kANcB0f19+7z7Mv9EAwACdvyr98P6yg8/IHQPhgOVC2rx08i70ZvzaPxc5TPoiC1xPOQBlwBRIScK4+Es8AopAivF9rHw2/5X2XbFwflPDqbZmcHCEVg8jPDN2f0ql0Bc6ofWhkRwaVz+g7Gq6iwNbszVw+n7ZhWP/DnxcwuQ/636JBd49//oBQu1HVEYEPvH66j1RQMvB+gFkvv38yUKUvtf1E7zYRD76xDkUSdXLAX2Re+t+oIBzvky9gEEBQk5B/sCbOlR1GXpXvUh/7cc+Rpd/oD5Dw1SDmIAgvtXACEA1QAu/n3/rQdlD7T7Au76A2YFUv05+r34GfiQ96D7ZA3PD+0XbA9O64H1IAI2Au8JKQ2q/4f3SPSm7gMMohL98N3/iBWYBT3y+vYoEBAHi/onB3YA4POwADH6ofBm/P34LPlVDM4Pjwsq/u741QazAicBdgLWAWoBPPr7+yEC8f/UAaYP8AdR8Xj7TwSKAgcD4QOABBsJvQ+Z/pn4FAu8AQbycP2ICPMBxfIf+nwKmv1S9X8MIhI6BsQHzwLvA24G2fUd+gcL6gYu88PsGf/cBSoHXg8QBT7/zwPS/QsEMAu8CowIwwAAAi7+8uv78ZgBQffF8av4NvX07WHw3vea91D40v5m/Xn/BgSBAKb9Zvyq+rP4Tvrt/2f9tfRz+vcGaAS0+4b1PfTQ+8AFWALy9Cr67QGf+VD2ZgPRBmf8jv2k+xX0AvlNAFcGYwG8+zkHGQk+A+oD0gIhBeQD9PlT/CkCOAJL/jfyJvtmCGj8/vW7AtMID/91+RcBAgEx+jb+LQdYBqgExwxLC8oBMgCDAb/9SPs3/Tf+Rv5E+vf3x/rG/8kAx/zK+fD8WwQmAvX8UwJaCkEJ6P4m/m4K4AgC/dr8ewKEA9T9Yv3fBuUIhv5V+tYAPQamBOUCewcgCWsDmwA4A+j9kfgq/eL/Nf3h+/4DlgdKAvEF7wqwBjgGiwf0Ax8GHA0eBV36Jf9DBRwDJAIDA7kB8AIPAGv8MwDNBPMDf/up+xQBl/sEAf8INvwl9Of6lwNFBJIAcQB9AEL+//0oASsBn/uI+Vv+Bv1D9mz27vtQ/yX67fbS+Nj4gP72/uj4+wCCB+f/SPog/5YE5/9x+o//JwM6/r37VvxM+4X9Af6k/g4FdwOU/WD/fwAXAa8FSwJp+0b7Wf9uAZv6Ifk7ADMAD/5x+/UAqQlaAHr6YATMBx0Dh/2P/aADvgKh/Lr2CfqM/gH77vz0/qP7fv9wBKgCVAK2AocAl/02ARoE5vxb+jMCuQNh/XP7/v0eAD7+K/6qBBAFFQE4BKoFUAA0/DAAGgnGB+36BvvdAXL/xv2QAMIDUQII/Tb7jf/8AwcDpgLBBIkJnQmt/t/7UgSFA577v/g5/+AIbAHz99EEqAqzAG0AcgFmAJUCnAG9AQkAPv0VAXMEHgHS/ggCPgU1AJ79BgLlAZv+2gBBA5UB+/zV/XD9bfcHAJoDpv1C/O76ggD5/3j58/xR/T38SABD/wL+AAC/AJv+KfyS/10Aaf0j/zgDEQNG/wUAMATHAM/7Tv3w/dr9mPxQ+zsDSQGZ+uoBcP84+l79/fsv/80CIv+TAJID7f0V+SL+cgbmAyX6cP/JDikNUf8f/usGmwyPAjvnKdhu+cwHa+AJ/Jgig/X8+yEc6PMC7mImgCFd5I/wcBKaEhsQpPsJ9JjvzcyM3oUT5xCwCOIdzCNy7cfixCgUABLcNzc8JMnYM/5qD3XlldhUAxYPFMdEz7Yk8y/gIFMHl9o22zAHKxZlEBQvnjOa8Eq4IsmCBZYfnwzpAKf/hOP82FsSiyZ+9DnysA0sHNwfR/Jw6lUQRwcRFNohu+/yzy7qcQtDC+r9Ngh1DKAMfx99Gu8QCRmBAaTfwvBsGWQWbfdP9eUAEvt69N38TO+P5dj8SAGlBdIUlgzzAXEAPvWU9fT6qfXB+Tj3FAz9GUfwPetbBAf7wvGB7qz1mwX0/0AIgQpH84frN/naBZQESf8w+Pj9fvt25A/tYBTNE470RfjjB+n9k//GCkMNygld9EP4jg6LBNj/Cwk7AAP2Ev0uBhcJLwlsBH33qfbX/Ob9vQhzEToSWwV09DD/pQVY+8ULoRFH/Uv/j/88/cEIEgCR+zYAK/Mm9LT9WwKaAyj02et39SH6GQGJA4344flp/oT7dfx/+KT3qwLDAWL9eQNACgQIg/4RADsLpghv9e7tEOhT7k8T0yFFBlHws/bD+wr3VgAgEI8OFgaX/LH3D/Rk8IIIQhzgCG7vu+8+/tcMMw0c/2z9SQHc/kQG5gxYBWT6n/mzBof/DuvA9poCIP8u/pj5HAIQD34CtvqvCSUBPvRF/akGFw7ZB/L+mfu08ikAGgit+Ib6hQSH+kn24AaKBR0CYAb7BCkMPAc++KkCvQlyBs0HsgAt+LD7d/4a+3UCtgYw/m0AGQmFBo/7tPxrCMH+xfPpANUJogLKAHADOwS3BHcAOgEiAxT7VwFSDIr/bwF2CH77Nv7BBGj6y/l/A13/tvvJBeEGRfwA+RX7S/0zAfAE7wG8+08DuQKt+t3+G/98AHEI+AcZ/rn5Rvss93v3ggSnBHL+6gIS/4j2N/Jl79j6LAlGCCQDAABJ/vT9Rf+H+mT6wwWPCMMFrwJQ+sL07PtWBFUDRgWIB5cBzvjn9MX69PmU+ygG8giCBX/7YPYu+vT29PeiA4cD5QEfBi0BuP6//6sAdATh/tX9zQIl/SX81AEV/7P8YAAGAg//5Pyp/W/9Gfm08/r60gJw/DP3kPmp//3+6vqtAX0ITAr7B6ADu/7l+48CJwXZ/0kCZQNQ/wkBaQP2A+4CzP8HAuH/Sfhy+PD6wPzmA9sGBAbHCGABYPpv/kAAQQD+/3P/UQBW//YBQwTW/1v88vyWArcCa/rZ/MEFhggXCIMH+AGb+W37GP7C/eADYwUfAlH7LffQ/SsC6AEQAhEDQv6U+Ff9+wCl/e398QOSBND+sPyw/JL+ZALc/xv6efks/f7/7QBk+wP68f/RAkkE9wOXBbgGcgIsACP/VgCUBlMHBwJcABIEbgMy/NP6uv61AQkBeP7M/3ECGQNAAy4D0wDBAGAFvwFM+yEABQJKA9IDCP2F/qEApvqz+3oAhQCZ/g4BiAZCBKkD7QhVCAwEc/88/jj/svlJ+okDCgSm/4j8sv06Arj/B/m99ef2KvZa+AcCzwZVBkkC6PyAAXIFPgO4ABz7X//QCcQHOf9Y/l4CG/0Y+RH6xfkUAvYGWAAL/LT5WPU+96gBcgdFBnYGTgZM/5X3Q/hu/YX+xgBTBlsHlwNwAkkFcgFH/ND9Q/5F/cj94ftt+rACrwc4/+z61P8zAG38yPuK/hIAZwCoAWcCbf44+Qj6Wvya/tcD+gThAcEBWAB0/64CRgXoBqUDHv+E/bH8h/73A0kFxQPYBOUD//4W/F79a//k/23/I/+M/nH9J/5TAQYF+AHi+jf8Tf8r/uD+f/+2/3oA9P/8/n0AFAKFAr4CJgK5AsMApPy6/ZYCPwM2ARP/bPuC+fb4O/nX+hT9awGuAv//ef6AAEEBlf0+AXAEtgA9AdQC/wSXBHf/B/3p/dz+jgCGAZT+e/8cCF4H5v2FANcEfQAqAG4C4AD8+hP7rwMLBecDIwOr/HH6/QBYBMr/o/v8+xv//f95AfEFnAS6/ur6q/xm/qP/TgCV/sMCJQc3BKcCZQEU/1/7zfeT+ioAEAdAB8QACgHqAnL9ef1QA/wBhf6a/ov+/f5ZAFQDLASWAcT+uffE9hD+LwNrBrYClPwZ/i0Cyv/C+C72sfxhBIYIMgq//0TzTfp6AZX5hPo3BAoCaP7kA5sCHfxe+FT6pgDH/kT3Nvfu+cv7ovw8/vgABv66/Nn97P7mBk0MZQsdCA3/uwAOCi0CMPlXAkMKBwc9A+z/SvxY/eoC7gGK/vb/QgXdCV0FCQLABMYE/wHf/g8DrgiUBMn+K//NAsoAov1G/0YA8gCWALL/Vvx1/eQCMPnc8Xv2j/vVADr/aP4f/Uf3tvpi/bD8KQH0/gkASwSbAEH6o/Yn+mb73fzyAuIA/vy1/Zr/SwOd/7f68Pt6/Nr+EQMNChcItP/PAf/45/RjCQ8OZAKN+AD1MAM6FJcUCwbC/uT/oPxh+av13fscCG8Lrwz/Ck0DYAAQAHn59/Xg9yP5UP4pBToEiwHk/d/6CP4x/ZP4i/ic/UACCQbxBZEALwE9BkgFZPtR8xb57QQxCUUEzf8a/xn9FP4EAQz7z/PB9vD96AGuAlQG2Ar6CM0GCQIB9471jv43/0b5t/ogAYwIXAuqDA0Rjwoo/RL86f43/Sf+g/xy+48AGQaaBAkBs/0r+9f+4Pxt9zP9MQOWADMBswJP/xH9q/xh/pABmQGqAa0BmALsA/b9z/vN/C/5nPeU+pgBowP1ADQDzgTQA2AAzPma+i78R/la/BD9nPtDAdoC4P8wAlsAHf31/bT8cv+8ASQBigG2/gP83foM/gkEpgJcAicIVQbO/KD3Xfq0/ucCwgOg/f79DwnqCnMC7vyL+hD+igS6A3v7SPc5/OkEMQi0BTIE3wPNBLMCOv8K/5AAZQFz/SH/HQhDBwv/LvoH+y4BZQPs/ib+5P86AacCUwOHBjQFNf9h9zbuB/KaAzAVuxSG/ibkQt0p+z8erhzTAZzttvZkEiQbtQib8B/vRAWWEWAM6//19goBQwiB/aDw6uX2493sfffhA/cCMf1OAzYESgR9A/781vs3+2r3l/sTB0YPYhFrDhH/pe9o9nAI6g/jBRf7lPri/Zr+6fjr8wP0A/We/rEBxvoJ/pIFSQ3ZCTcDlgbABlcEHP5c8wb1x/8gBmgLSgwPChwMCAtYAd76U/+p/6/5Hvte/uD8+vy3/7j/qv2D/ykBYQTlCBoENf+hAZ0AIP3B/Cf8Iv8EAND5W/rlAjoIgAYeAED9lAA4AfD/hv88+t3vQe8G/TAH2wN//SL9yfwh/Qv/5AC7AxIBO/9f/or3K/ovAuMCcAAE/UT7CvuJ+f/60P8BBVQEngDQ/rD8x/1/AKcBHwHE/Bb9iwLFAkwA3vxU/BoB8QH1BSgI3Pyl9gD8EgGABDYDF/+8A5gGqwMbAwYEwAEM/iQAKwTfB4sEUPuX/g0JnwiA/7H9BQTQA0H/Bf/4/L/56P0yAy4Ad/sO/UoDnASc/Vf93wCP/tb7X//3BbwEqwDT/O/7QAAK/yL64vnFAjUK+APg/mAC6Qf/BKv6IPtqBIAEAfsU9M35aAN8Bs8EIAAe/7oCLAQmAW4BGwiMAzP2i/hoBRsJfQJ5/CYBNQddAlb7JADQBvADqAGz/eX5H/zg93n2jP3X/Zf+WARUA+MCSgIp+3X99wC9+k76yvyv/wIE/AOA/1z8Y/8i/5cAX/6P9Zz1UP4wA4H7YvTg+TcCaQKyAAX/uP0HAlkBcP3o/+oD8QO/AUkHhQqoA2X+tPtjALIBbvuQ/XcCAADt+g39pwKtAHv7S/xg/T38HwSOB/UA3gBWA9YCoQDd/K786v1f/4EEhwP4+Rz3c/w+/1n/O/5t+vD6Mv8AAGT/Qv59/Pn7Wf//AqgBPQFIAAn8Z/78/+L5wvtDAMz68PttAm8BgAELA+AAvP8VAS4DaQSmAO39OwR0Bcv/ogDbAt0Bc/9yANoGBwqcB6EFRwMHA3oD9gN3A08AFAEAAEr/pwHdAuoJfwi6+gP2NPtj/9/6EflbBEkK9ARaAPf+zwHNAM36V/3OAhwDLgGYBjIQmwgm9zv3yQ1zGOcBWvHZBgAdovyu5lH4aPP6Br0YXwB08BXm0PgBEl7+GPJ+9iz3fQa8DbkDNfwI+GT+ywJLANAI2g76Bw8HzA12Ds8Ji/6s7hn07xYUK2P5o8sC/LcoxhLa7W7oxPg/5Tvi3SFLKvnrf9hK+wUREvsv7iL8dwFl+LT2QQMsAo/zFgKcGxsQtO9n5vv7pA5RAZzsxfaFEYwXcf9u5+XwyADn+jz9tgXjASEAsgHx/SkBIwez/tLxU+96+kAKKQ/8/UnvF/oSB54KswLm9L7/shPwEI8EQPsD/k0LiAsB/xb5b/4qAtL9b/rWAM0GZgId/Z369v7RAQD5LvmdA6AEtQECAXsAowIyA1wAbgGoAK78nANcC8ECNflg+uL9GP129Xv2DAHy/aT5gAH8Ayj/ufs1+dH8CwAy+mj8PwR6AVH9ev19/pUCPQY1BIUALQHMBWUGagbDBvf+QPuB/5MAZwEcAVL/VwCMACv/JQDIALgBXATEAJL8GgCsAvkD4ASFAlECwQLOBRIJzQcoBMH+7/u4/pgEaQNG/8ABkgGM/5kAiv0M+wYAnwL7/Yj41Pd7+hP+Tv84+kT4bv1s/if8FPyU/wMChgFL/nH6Mv6GBGED6vvg96H7OwLaCJ8KLQc6CYYJav/q+Nz+6gDP/Nn+mQCAA7YFwQAr/vf+pv7UACsC7f8G/+v/gAIBBJIBO/9//z7+p/1wAi8FWP+y+zQBQgYTBvwAXv22APcDMAII/6z7tP4gBZcB5/3D/gj9V/zr+zv5Nf3sA4L9PPg1/Gj7fvth+2z5tP0S/WL5vP7e/sn7DQAT/qv7hQNjBPn6wPUn98v9QgOrAVAGxwkA+934JwktB1L8O//rBk8JjwM//HT+MQT6AHv9H/3v+OT5gf/eAC4DNgelCpMKGgNT/wUBPgFnAXIBWwBTAeoE/wR+AZb84/w+A6sGtwJIAFcKfg/yBXL/DgL8BPsDXf3n9+/78ALdAfD8Tf+RAp4CE//g/DQCewLEAKADiwCA+Yj55P90A5v/V/9JBM0BIv+KAEUC4QJe/VL5sfrq+uH69vlc+Wb+NgNqAGX7ePg4+M73Evkf/7UCq//W+y79/Pxq+gL+7f/q+1b8vgAjAE776/taAuYH9wS1/sr+Vf3j+5kAXv4/+Cj2qfVg/IcAvQIOBIcA1/qb9xYAMQXRBJcGDwyuDyAHzwC8AdkAYgM3BRD9evnx//MBU/6h+4f/hwXmBZkDWQVcBbD+V/nX9s32VvlK+7r94QLLBuQIowRe/jIACgKw/Rb6SfxJAQgDcAB5/q/+WADIANr8p/pEAS8HygIp/4UCowNTAHD/ff6j/IoAXwN+/9H/ugAt/yYBIgYxCV0CTf1i/8gBjgSwAhv/2/7GAXoFrwbxBN4FzAnlBSX+vv0GAYABK/6l+n/9pQGxAOD+//+LAn//kPpQ+eH7AgFLAjMAlAPABtQEMgQ6AuT8tvW09nYAjwN1AYAAywJ2BfX+U/pm/qD/AgC7AnMC8QLrBegDaQBO/qv8rvyh/R8CpwMW/jz7fv95Bi4K/AV9BP0GiwHo/wYCeACEACUA/gC8Anv7k/V3++v9gPlC+kv+MPux9/b/EQbOAMP8wP1O+lv2n/p6/gj8f/h59Rrz4/Uv+h79I/9A/l7+mQHjBngFXv/H/6b/iv4L/2UByQNA/Sv2Bvhh/fkCCgGn/XMC5wBn+MX4n/2u/Wn93gI5CccEw/y5+3UCRQcHAG7/LQkaBkH7DfmMAcUJ5gVQA0oFmwKjACUDxAYCBtn/Xf0d/xP8WPrh/jX9ivg8+fn8dwI9AKj9kQFIAzwFsgfZBcL+R/c5+5EF5waTAeEBJwbXBPUANf1K/HgAJAITAcf7YPgbADEFnwJiAVMBqv4u+DL4RQNVBlr7vPhpAKIDNAAY/+wJ2hArCVb/kv65Atn/G/nr/DQGpQlWCKcFyAOf/sj24fbA/Oj8pPpl+xv+fQO8B+YATvbF99r7bvzf+CP4IQAWAZr+hwUMCUYF2QFlACEDxQH0ALoI0wTk/LcA4QLIABT6NvduAMQFzAHRBYwQ5QtEA1wNexuzDqn0EwNmCaneDNekDS1Pij6q1IzA4wQCD0j5pPl1/UQAJe8k6R4GEv2P4ELpxvl0+6Pt7+nhBQkcmAlA+SwDAQF6+2IIfBB9B0b5BfCK+oUPnQ0Y/pH2zvcdCBoV8wlA9QzmU+vj/JYAFwDyAQcADwPjB3gERwG4+AfwNPkTBGEHxQa9A8AA5AOTDm0SXAzOAkD98v3x/TH8+QO7DHIK3wUUBMMDtv6a+Rb8qP13+OXxo/S4+jP9vADdAkoJvQzqAqj9DgC0/dT3qvIA+HYCMwJ/+1f87QJvA+3/cgDxAjUAv/nF9tr7M/9G/MT+q/9Q+8T+gQVlB1gDPf8vAxgIygY/BncELf7++QP6pf32/GP65/wJ/HX9iAGI/bL8pwD/AUkAsf0T+zb5CP5wAsYApgGBBYwKKQ0OBSL8dvzm/8IAYQGoBcAC7fah9c3+CQKV/x78pfkA/Jn9QgCgA6YCpQFm/+v2Z/Ra+xv9FABIB2MLtArIAxEETgn+CvQLMgeVAiMBrvxf/R0GEAcWBBIGNwax/mT8EgxuBRDx8fVk/jMAV/Y06fzxo/2FC5kaCBhiD+n8LPDy/8UR4hOg+DvZKu8ZDiMOxA3cBLH13fHH9+MNbBZlBaz+5wH6BUoAgfAR8Qz9vQiCC3H7ZO7M7bLpxeZE8dsBIwVe+p7/4w4HCPn2ovPZ++gFUAjvBXID8Pmh9C35vf+5C70TogU2+Yj9Zv9CAY8GNguZDh4GLfwm/7n6zvRs/gAGd/py4qbrHRVIGd71Luaq7dT5exAGG0YE5+oD88cGggbjB8QS3xC7AkT79fyN/cn7afGb7voBmhL6FRIOrwHP/Af67/ZE9tL/sQ5rCMb6VAAXB0sEU/5F/UMAS/9j/0UBAP1k/mkIGAr+BuABy/sJ/Kz71/gk+qv+lgA3/1D/MAZdDnII5/01+4z2SfSQ94P2IPtgBkEEm/iY+Nz+DAICBb8DAP7T9I7tN++t+AsCMQXbAggAfgMbCXcMygqCAoL+g/8m/IL2nPfnAdMJUAx9DbUJ0QGd+6L6bP1EBBgFl/vF+Cj9CQTSB9sDwgHuAbQAvf5C/Fz6n/fD9tr/iQbzA+IE+QMw/Tz8nv81AUIEqwYlCcEKXAPi+xH8Zfw2/rgB0QDI/7T+g/3+/0D/SfvQ+wQAGAHt/Y36v/l7+qX7YP4lAVgAC/wQ+8v+Wv8r/rP/NgAAANH/2f3M/iABRwDQAPMCqQL8AOr/WgF3BcsG1AOkAlr/mvzvAFoDDAHu/Mj8NAH6AJ7/wwGkAPz9M/72/Wr/PQLvA7gCZ/+a/mv+B/1l/pMAIwB0/mb93/1V/e78iP/LAXQA+Psi+df7ifxY/BX+l/xl+/b8YAGdAqD/sQHJBZ4Cef76AMwBd/55+4H4gfp6/eL8KwEaBjIGfAOv/un9fwBHAHH+9fyl/Tv/yP21+pL82wDq/pv6zfubAMgB2wHrAygEiv4V+V7+PAYmByYC/foz/wUJ+QcJBd8DfQCJ/68ALAF7AOr9DfzTAK8GlAMz/mf+OgH+ApIC6gMrBdgBKQCXAvoDrgHQ/Fn8CgJCBRQECAZmB4YFSgJXACkADv2j/Hj9ofzN/2IBVAGeA08EVAS5ArEANgFZAKn+2P/gASIBR/8aAegDwgKE/wn+Ov92AHX/v/3Q/RX8gvlE+1P86Puc+vv6Dv62/H7+rgBj/Nn8H/8q/7kAw/92/vYB3gN//+n9MQLIA9MASv5t/1H/F/5w/x4CRwUxBd8AQ/9ZASEAXP+tAEf/jP8XAY8AEwA6AJYD+gMIAIMADATJA5X+Xfnu+qsBVATIA28DCAR2BxoHLv7e+1//NfpO89v1X/6j/1n+XgB3AAQAdwEw/8L54vu6ADr+8vsnBPgK6wRp/tj86fmb9YX2p/tu/hUAcP7G/dgA7P9v/2H9bvm1/WEDLQEn+Xv3IgCDAv79WP/IBFkFIP7j92z6N/0w/uwBegPWAcT/jvz//9MGmQVNAhEFsArkCDYBo/3ZAFwAsvwn/2MFVgd4/pr4mf4FAAj/ngFNAeIAHwLa/eH7DwCL/0kGXAx6AmoC4wjpBCgC5QBqAg8H7AbABOQGFwuKB737OgQhITUOttwQ/U423wbg0kntbhb6HTX+r+CV7EMRZw+S6xf69xYRAJnv5/JR/DgNJwb89nL2YvgjBY8Jl/iE97YDgQi8/2btEvU8CLYBMvxH9zXoueqv+0AQCBez+Szl3f0aEGUJbfsL3lLWr/hJHgssSRGP50Hg4/z3F6YMaPXm8pr+FQwhA5v15AE3DI8LXBBBBgTuJ+vD/mIG9/mg9+IHQQ4+AIX0cvFQ9nUA+P6v9z31c/k9AyoBaPvNAGQDkv4g+gv9EABf+R38awt7DX8I0QoICuIDjABZBC4NRwjK/+gArP6n/yoIiA4sDmQECfZ5+9MDevx6/eT/JPpt/agBmQAdAV0AMwUBB8cGLwg5AdgBYwceAzf5tPryDJwKJ/7NAR3/WPco/G8ENAZw/B/4BP6P+zX7xPsiAPIEDfks8V//pAd7+1n1w/fu+Mf48vsSBM8FVARDAVv8+vdf/VYDB/36/JP7eQJZDyL/Mv0BCloA2vtJ+v/50wHZ/oH7EPvZAKwLWAIX+s8BWgKgAhYLLAf+/3YA2AIlBlIF+gM6BrEFX/4P/LgA0f/Y+/j7KQCmAwQCXAFB/Tr6SAMtB1EG0QWr/jj/2AbjCn4IX/xc+Oz8tfo8+3T5JfJ++WUEBwSeB7gGZwN+BXT/F/9b/277HgTjC2cP5wsC/7D9Dv6w/AP+h/9KBGUFQADM/RUDrwdsB6j/I/eU+g0FTAFv+Vz/YwUJCTcDY/yKBIoERf/0/E/7iwKOAUX6hwKKCqEGEQNZAyYBFwEFBXT/5PVR+UoAJAAm/of9wPmZ80P3xf44+RTzBvSR9Gr4Rf6aB6sHo/pn9tPzPPEw+7MC8v/M94X1Jf6M+zj5jAEc+dDxqfkh+mj82QUFB28F5/0c9/z7mPtG/ucE5fdG7xz81QNMBIwHaQfHA3MBX/7b/FcBmAH0AIEIRgvNBJ/9EgSmDhMGZ/WC8ub5tQFUBREFNAQ1BikFDf9s/uj+WgCoCHENLwwEB/AC5gy4FY4MKQUNCKAFy//K/hgClAM/As8BoQD9/SYBZQPEAK8DVgBS94D+5gXIApAE+gd1C3UIs/vt+MoADQapBDYAsvzf/M4AKgKw/CT7OwE1BQEG3gSPBCYH+Au8D4AK2v5q/zYEBQGx/Yv6tvvQ/PX9GgKQABn+JQCUAmb9ZfTL88rywO9P9+oE3wwBBBLtFuN869P3RQSaAGLt6ujK/AMGGPn98pn1D/wZ+r/tdvEQ+mf3MvYe+r4AqAX2AYX4IPO29eQAIgtE/nvvf/txA2v9xQLwBQkBigWDART6Uv1x/QEE8wjZAtX/pP5fB84UcAn59Kf1+/xH/sgANgY3CXoH2AOXAUIGyw0rCZECGwYrCJANYBE2ClMFdPwI90YBiAFG+kQBTwuQB7H+u/11BA0HPfnO+owKPv9c8TL3v/6DAnEAsAB6Abz5mvk5/pD7MfkC/+oEygKJ/YYAuAaBBFYCZQq5DDv/2vrhAI38mvp4AP8A5AAo/y39pf48/zQBBAGu+EL0BAMIBPDymP26GHkFFsu7AY5XxRuDvzrTGRnQ7wrUOiFeUtMnLJNHvOhjrAJi6yE12eJm2lneWPWBRo4X/9xUCOUdkuGa5CYrOxDR4QH1DvtRBnPyZOXCHwErURwnDyveE99M/2z8/wJYBuz9jg4FDPrlMO7kEYQUaAo64R7ryiH8CEnoHfRDAEQGMgugCDj0+9z+7l0MBAyVCg36ru4d+GwAxAvbAVHzWvW/8pnx0PeZAOALnQ1yBvn/vu8C8kQCdP0mBBUJGwNECY0EC/0M9j33wwSp+N34JQ7sAY/5awUJ/lT+dQJIA6oK+gOL/X4DtQhD/Gf+xw1JBYj8Rv40/IT8rwLKA8L+M/0O+276BgAGCH4F/fudAfoEff4J++v4C/xXBEgF1APyCZYEkvbx83j/DgVF/WL9bP4k93j6wgBBAD8BKv8c+zb5Rvz5AhEDXf8n/74E1AKH+Fz6d/xY+h/5kvrkBPYE0fyR/e4BVwMsAx8DSQBx/N/90fuV/LoLoQ5qAooBM/3e+6QChPXp85EDPQIbBLYDpPg0/jAEIABh/3oAVgEk/ZP/GAZWBMwAzQFKCUQG/fcM9lQAswgqBD39ygL0A88AGgLOAgwAlPt8/R3/PADjAMT9lP40/Vv8R/4U+dH4df8OAOkBmAblA8X8OfwSAJ8A4gDGAEj/Af45ACkEzgFSAZ4B1v+/BdwE2P34/sL/gf+NAXgEzwdWBSwB/gHvAd7/VwE3AVUBJwAg+1X/wAL0/xYAyP+YAqAEEP+e/KEB4gXeAYz/EQKa/xz8J/4yAz8CR/5Q/cn7d//5ASD/Gv8B/lz/qQOtAYYCmAOP/dD9l/8G/Cv6fvwMBnIEf/ZP9gX8mf6DAtMIDg0jClz+KPYl+Jr7q//CAxUImwmwBUb9Y/pYAXADYQBH/xQBDAIDAScANP1w+8P8KftX+gD+YwHJAJT9Z/nV+Vz9i/zR/Z0AN/8d+6755vv1/ToBAQRmAeT/Ev8m+2r6h/wjAAUDygAX/oX8oPkP++7/eAL0ABj9Pv5X/4b95f6EA0YClvzm/a4BFQNC/6j6V/5sBNwDHv7U+h7/LALU/jYBTgbHAwgCKwRTAbz/MAQkBCECfwHvAHEEWAc/BucEwAKd/sIDMwrdArf7bvil99X/zgVeAyQBv/9K/7P/Pf+MAdwDtgJ8Ao8AyP0V//gBAwSCA+j/M//UAjwBU/zL/ZsAg/wd97H6LQBZAeH/k/7cAeoCgPxU+M/6yfuj/bX+YvnI/BACw/wE/QL+Iv1c//f6HvlHAEECtfw5/coDHQjSBSf7DP4LCsAChv9yBRoCfATBBLMAZga5AUv5U/8/A8EBJv9t/qMCTP7F+oEBQ/9A+RH5SvmE+1b7ff01AWcBjf9c/p4EsgaMAfH+AQIDCCMI6QHDAdIDpgCSAHoEWwiTB1AAmgFNBTz/h/pn+rr7RP7+AGL/vfvZ/OEAnv4n+wj9EvxM/Gz+MPzV/P/9JP52/zL8G/vt/4sBQQHqA74CLv1K+6D8sf6Z/zP/8P8zAQ4ABQIkA4n7FP1hBKsDcgXPBUQFDArOBSf8/vqo+03+wvyH9+IA4P9++g7+/+6x8GAE1fgH7wkCQAswCq8Jxv+uCLwTlgYBA6sAAgJgBuzz1+uh9AL2R/gc/UEDJQcLCY4LBQgABEgC7wDTAtQFPwfiBb4EHwDW/P4BxAHW/cj9v/9cAtYAiADfAgQCBQOMAj8BAAMRA9YC7QJrBFAF5wSOBQQFSQHA/wL/O/8cAcb6ZPZH+239fAFvBjoF2AXuB6AGyQED/k3+vfzT+N76EwDN/zH/0P6c/Of8g/1W+9j60v2S/zf/j/+vANEAgP+u/mj92vow/74DlQA8/w4BWwGvAM/+Pfyx/soAIv2F/en/SwBCAdcAUgFAAND8x/pb+6r9cfz0+qD9XP++/pv+DwBAABIAGgF+AOEAugCw/XD9lwAkAgP/a/7CALUA4/7s/GX95f1m/TkASQBY/fX92AB0AlkAFQDaArABDQAsAnYAxPvU/t0ADf6u/s7/OQEtAmQAQ/+u/xkBiAKKA2YD+wKWATb/8ADiAHn95v5ZAokD5gLAAZUBqAGS/6D+Vv6Z+9767/6SARUBkQDa/kH+T/6Q/ksA7/50/dD/+v+a/nX/DwCUAToBI/8rAJAA4ADpARkCJQLsAFAATgH2/8H/7f94/moBgwLa/2X/w/01/CX9TP2r/SX/NAB7AOn/DQBKAFcAdACx/6MAXgEtAEABKALmAHsATwC3AKYAzf/mAN4ACgBKAToAmv5WAPT/n/4q//D+jQDRAYv/4/6uAGUB7/+0/dv9O/+l/sT+1P+AALEBeAEAASUAH/7I/j0Acf4w/dX/cgGy/1/+kwAHBHoCPwDuAOQAZQBm/fb7O//j/y3/CQEmA0YCpv7D/R4AswCQ/xX/0/8KAj4CHP+g/p3/5P73AJMATf26/wMC1QHWAB7/OP9GAAD+If2wDfIJKve75/PnQiKEGYfn7Qh2BsbtOfs3+GoK9A5p/E0NiAUU8yr9sP5CAzgOCwJC/RMETvLF9hYNsQIS+lX4yvR4/5AGpAD0Ak8HsAiBBUj25ANAC1X39fMFBHUJm/jaACYIWfmZBHkIc/gq9333ugEnB1v8vQVS/6j04Ar8BnL6egRn/Pn5IQYxAq//wwCG/tUB4ABz/oP/f/4P/U77OPxO/DAAlQZdBE0CAP8K/AT/Sv8T/o4BQQU4A6D7EfnY/vn/IP/KBVgHWwAB+pb4TvyfACQFjgEo/WsBbQEI++f6FgDJAHoA9wGkAIQBtQFp/aP+cQCJ/3MA0P4M/pwAiACGAbwBQf5a/Kj+qgGOAOH+PgAr/5j9y/8QAu3/kv9pAt4AOf4C/k//agCq/6MB9gHB/Eb9eAC3//P/T/+a/wgBYv7x/UwAx//g/y4ACP/5/zP/wf4LA7sAJf1T/20AdwOeArz/ZgE2AGD/KQBU/sf/2ABL//7/Xv+2/w4Bf/8pABUBGP/V/r7/Zv/VAQADgwAKAUEACgCLARUAwf9D/1b/DQEGAEP//f/1/iT/awBzAL7/sP9XAGIAqv/G/w0APP8d/2MAHwExAPX/wf8i/7MAVQHA/+3/xgC0AZ0BAgBP/3f/Uf/i/53/uv6XAKYAPP+d/yYABQIEAfn9WP9AAEgAYwGLALv/JwAyAYwAxP65/50ARwC2/57/HAHO/yj/rf8V//oBHwI4/mz+SQBnAIH/wv4BAUMBaf9dADwAtwDgAZ8Amf+b/rf/qQBgAPwABgF/AHX+U/1c/8//Pv7G/qb/ZADIAD7/Zv+bANL/DgABAN3/hwG0ALMApgAl/3AAXACV/5b/u/7LAFcCbv+Z/ur/oACbAA7+Mf63AcgCaALsAYoAXQCfACD/T/9WAbgAeADNAFj96vqP/I0AWgL5/6D/qwI2AkD/XP8y/1cCtAVr/5b8JAKL/7v5Xv1KAWT+PP95AwT/Ovqa/2QD2v7i/LD/GQDv/wEA9/8NAPz//f8AAAEA/P/8/wAAAAD4////AgD6////AAD2//r/AwD///n///8AAPv//f/+////AAD9////AAD7//7/BQAAAPv/AAACAAAAAgADAAIAAgADAP//AAAFAAQAAQADAAQAAgACAAIAAQAAAAEAAgACAAAAAAABAAEAAAAAAAEAAAABAAEAAQADAAMAAQABAAEAAQABAAMAAwABAAEAAQABAAAAAQADAAIAAAAAAAEAAQABAAEAAQAAAP////8AAAEAAAAAAP//////////AAAAAAAA///////////////////+//7////+//7////////////+//3//v/+//7//v///////v/+////AAAAAAAA//8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD//wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
  metal:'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SgBMAE4AUQBTAFwAYQBgAGIAZQBpAGoAagBrAGgAZgBkAF0AVwBSAFEAUgBOAEgARwBDAEIAQABBAEEARwBEAEAARABGAEcAQwBDAEAAPgBCAEUARgBKAE0AUABTAFMAVABYAFkAVgBUAFgAWABSAE0ASgA/ADcANwA4ADMAKQAmACMAIQAdABgAHAAZABAADQANAAkABwAGAAMA/v/5//T/7//q/+H/2P/L/8P/vv+w/6v/p/+h/53/mf+T/43/jv+L/4j/hv+B/3z/cv9n/2D/Xf9V/0v/Rv9A/zb/N/82/zH/M/80/zX/Ov8+/0H/Qv9H/03/Tf9Q/0v/SP9E/z//Qf9A/z//Pv8+/0D/P/8//0D/R/9L/0//Vf9Z/17/Zf9q/2//df93/3j/eP93/3n/gP+C/4P/if+O/5X/mP+d/6T/rv+2/77/yv/P/9P/2v/h/+b/7P/x//T/+f/7/wAABQAJAA4AEQAVABsAIgArAC8ANAA3ADwARQBMAE8AVABYAFsAWwBaAFsAXABbAFoAWABbAF4AXwBgAGAAZABlAGoAbQBwAHQAdAB0AHMAdgB6AHcAcwBzAHMAbgBnAGcAaQBmAGQAZQBkAGQAZwBrAGwAbgByAHYAeQB+AIMAhwCIAIoAjgCQAJUAlQCVAJQAlgCYAJgAnACaAJsAnwChAKYApwClAKIAnQCbAJsAmACUAJEAjQCKAIcAiACGAH8AfwB9AHoAfAB8AHkAeAB7AHkAdwB4AHkAegB3AHQAdQB1AHQAbwBnAGQAYQBcAFYAUABJAEMAOgA1ACwAIQAaABMADAAGAAAA9f/q/+L/3P/U/9D/x//A/7v/tP+w/63/qP+m/6H/m/+Y/5b/lf+T/5D/kf+P/43/jv+N/4z/h/+D/4L/gf+A/37/fP93/3H/cP91/3P/bf9r/2z/av9l/2D/X/9h/2X/Y/9g/1//Xv9f/17/Xv9h/2P/ZP9o/27/cP9x/3P/eP98/4T/hf+H/4z/kf+V/5r/of+c/5r/mf+W/5X/k/+R/4//jv+N/47/j/+K/4j/if+M/4n/h/+J/4j/gf+B/4P/gf+D/4r/jv+P/5b/n/+n/7D/tf+8/8D/x//Q/9H/1v/c/+H/5f/o/+z/7//x//H/8//5/wAA//8EAA0AEAAUABsAJQAsAC0AMQA5AD8AQABDAEYARgBJAE0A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4//l/+b/6f/q/+3/7v/v//D/7v/u/+//8f/w//D/8f/x//L/8v/y//b/+v/5//j/+f/5//r//P/9//7//P/+//////8AAAAAAgAEAAQAAwAFAAcABgAGAAYABgAHAAYAAwACAAIAAwAAAP///P///wEAAgADAAAAAAAFAAgABgAGAAYABwAHAAgACAAIAAgACAAIAAsADQANAAwADwAUABUAFQAZABsAGwAeACQAJwArADAAMwA0ADMANgA9AD8APQA9AEIARQBDAD8AQgBHAEYARQBHAEoASQBJAEwATQBOAE0ATgBOAE8AUQBSAFIAUQBRAFEAUABTAFQAUQBTAFQAVABVAFYAVABVAFQAUQBPAE4ASwBFAEUAQQA/AD8APgA6ADgAOQA5ADQALwAwAC8AKgAlACIAIAAeABsAGQAWABQAEwAPAA8ADAAGAAMAAAAAAPz/+v/3//L/8f/x/+7/7P/r/+f/4f/f/9v/1v/W/9X/0f/M/8n/x//H/8b/wP+8/77/wf++/7n/uP+5/7n/u/++/7z/uf+1/7X/sv+y/7P/sf+w/6//s/+2/7b/tv+1/7b/uf+4/7j/uP+5/7v/uf+9/7//wP/C/8H/v//A/8P/xP/F/8b/yv/I/8T/xf/H/8b/xP/A/8P/xP/A/8P/wv/B/8D/wP+//7z/vf+9/7//xP/D/7//wf/F/8r/yv/O/9P/1v/b/97/4P/k/+f/6//v//T/+P/6//3//v8AAAEABAAGAAcACgANAA8AEQATABcAFwAaACAAIAAhACQALAAwADIANwA7AD4APwBCAEQARQBHAEsATwBRAFEAVABZAFsAXABcAF4AYwBiAGEAZABmAGUAYABgAGQAZABiAF4AXABaAFgAWABXAFMAUABQAE0ASABHAEMAQABAAD8APQA6ADkAOAA3ADcANwA1ADUANQAzADIALgAsACwAKAAnACYAIwAiAB8AGgAYABgAFgAUABIAFAARABAADwANAAwACAAIAAgABwAGAAQAAgABAAIABgAKAAoADAAOABIAFwAWABIAFQAcAB0AHQAfACEAIQAhACMAJAAkACQAJwAoACQAIAAfACIAHwAeAB0AHAAZABQAEAANAAwACgAKAAgABwAGAAEAAAD9//n/9f/z//P/8//y//D/8f/v/+v/6f/p/+j/4//h/+H/4f/i/9//2//Z/9b/0f/M/8r/x//D/8P/wf+8/7v/uf+5/7f/t/+1/7H/rv+o/6L/of+i/6H/n/+e/5//m/+Y/5f/mf+X/5X/lv+X/5f/mP+X/5f/lv+X/5z/n/+g/5//n/+e/5v/mP+Z/5v/nf+d/53/n/+e/6D/of+j/6j/q/+t/7D/s/+z/7L/tP+3/7v/wP/D/8T/yf/T/9n/2//h/+f/6P/s//H/9f/4//r//v8DAAcACwARABUAFQAWABoAHAAdACAAIgAjACUAKQAoACoAKgApACkAKQApACYAJgAqACsAKAAnACoAKgAoACsAMQA0ADUANgA5AD0APgBAAEMASABJAEsATQBMAE0ATgBSAFMAUABOAFEAVwBYAFgAWgBbAFgAWQBcAGEAXwBcAF4AYABkAGQAZABmAGYAZgBkAGUAZgBlAGYAaABrAG0AbQBtAG4AbgBuAG0AawBqAGQAXwBcAFoAVwBTAFAATABIAEQAQwBDAD0AOAA0ADMAMAArACgAJQAeABgAFQATAA8ADAAKAAgACAAHAAYABAACAAAA/v/9//v/9//2//T/8v/y//T/9P/x/+z/6f/l/+H/2//T/87/y//I/8L/vv+8/7r/uP+5/7n/t/+2/7b/t/+3/7j/uv+7/7r/u/+8/7r/uP+3/7f/tv+2/7f/uv+9/73/uv+7/7//wf/A/8D/wP/B/7//vf+//8H/v/+8/7z/uf+3/7X/sf+q/6r/rv+u/6z/rP+q/6v/q/+q/6z/qv+q/6z/rP+r/67/rv+t/6//s/+1/7X/tP+y/7D/rv+s/67/r/+y/7L/s/+2/7n/vf+//8H/xf/K/83/z//R/9P/1f/a/9//4f/l/+j/7P/x//b/+v/7//z///8CAAMABQAJAA4AEgAWABoAHwAoAC8AMwA0ADkAQABEAEcASwBOAFIAVwBaAFwAXgBhAGUAZwBmAGYAZgBjAGMAYwBiAGEAYgBiAGAAYABfAF4AWgBXAFMATwBOAE0ATABLAEoASwBMAEsASwBLAEoASgBKAEsASgBKAEsATABPAFAATwBOAE0ASgBJAEcARQBCAEAAPQA5ADUAMAAtACoAJwAjACAAHgAZABgAFwASAA4ADQAKAAYABgAGAAUAAwAAAAAAAgACAAEA/v/8//3//f/7//n/+//9//j/9v/3//X/9P/u/+v/6f/l/+L/4P/h/93/2v/a/9n/1v/T/9L/0v/S/9T/1v/Y/9r/2v/a/9v/3v/e/9z/3P/c/9z/3P/d/9//3//e/97/3//g/+H/5P/l/+b/5f/l/+f/5v/m/+X/5P/g/97/3P/b/9v/2v/b/9r/2v/Y/9j/2f/b/9v/2//d/+D/4v/j/+X/5//s/+r/6P/s/+//7P/q/+7/7f/p/+f/5//n/+f/5//o/+v/7P/t/+//8f/y//D/8P/0//X/8v/0//b/8//w//H/8v/x/+//8P/x//P/9v/5//3/AAACAAQABwAIAAoACgAKAAwADwAOAA0ADAAMAAsACgALAAwADAAMAA4ADwARABQAFgAXABgAHQAgACEAIgAmACsAKwArAC0ALwAuACwAKwArACsALAAsAC0ALwAxADIAMgAzADUANQAyADIALwAsACwAKgAqACkAKAAnACcAJwAjACIAIgAiACAAHgAfACEAIgAhAB8AIAAgABsAGQAYABgAGQAVABMAEQAQAA4ADAANAAgABAAGAAcABAAEAAUABwAGAAIAAgABAP///f/5//X/8//y/+//7v/u/+7/7P/s/+3/7P/s/+7/8f/y//X/9v/2//b/+P/6//n/9v/2//X/9v/2//b/9f/0//L/8f/w/+z/6v/o/+f/5v/l/+P/4f/e/9v/2v/Z/9j/1f/S/9H/0v/R/9D/0P/S/9P/1f/V/9T/1P/W/9f/1f/V/9X/1//Y/9f/2f/b/9v/3P/f/+D/4//l/+f/6//s/+3/7P/u//D/8P/w//D/8P/w//H/8f/w//D/8f/u/+n/5//l/+X/5f/i/+D/4//l/+X/5//o/+j/6v/r/+3/7v/v//L/9//4//r//f///wAAAQACAAUABQAFAAMABQAHAAgACwAKAAgACAAJAAoACwAKAAoACwAMAA8AEQAQABEAFQAXABgAGAAaAB4AIgAlACcAKQApACoAJwAlACcAJgAlACgAKwArACsAKgApACgAJwAnACgAKwArACoAKwAuADEAMAAxADQANQAzADEAMAAvAC8ALgAvAC8ALgAvAC8ALQAvADMANQA3ADgAOQA6ADoAOQA5ADkANgA1ADQAMgAwAC0AKgAnACQAIQAfAB8AGwAWABIADwAMAAoACgAHAAMAAAD///3/+v/3//X/8//y//D/7f/t/+7/8P/v//D/8//2//b/8//z//P/8f/v/+//7v/v//D/7v/q/+r/6f/l/+H/3f/b/9r/2f/Z/9r/2f/X/9j/1v/U/9P/0P/R/9H/zv/N/8v/yf/G/8T/w//C/8L/wP+//77/v/+//77/vv++/73/uv+4/7j/uP+2/7T/tP+0/7b/tf+1/7f/tv+2/7j/uf+7/7r/u/++/8D/wf/F/8j/y//O/8//0P/S/9L/0P/R/9P/0//U/9b/1v/Y/9z/3//g/+T/6f/r/+z/7f/z//f/+f/8//7/AAAAAAAAAQADAAQABQAIAAoADAAPABEAFQAXABgAGwAeACEAIgAhACMAJwAqACoALAAvADMAMwAxAC8AMQAyADEAMgA1ADYANQA2ADsAPQA8AD0APgA9ADsAOgA5ADgAOAA2ADUANgA1ADMAMgAyADMANAA1ADcAOgA7ADsAOAA4ADgANgA1ADIAMAAuACwAKwAoACYAJAAhAB8AHAAYABYAFAATABIAEAAOAA0ADQAKAAgACAAIAAQAAAD///7/+v/6//r/+f/5//n/+f/4//n/+v/6//r/+P/3//b/9f/z//H/8f/v/+7/7v/s/+j/5v/l/+P/4//j/+T/4//i/+L/5f/n/+X/5f/l/+X/5v/k/+L/5P/l/+T/4//j/+P/4//i/+P/4//j/+X/5//r/+3/7v/v/+//9P/4//n/+P/7//3///8AAAAAAQABAAMAAwADAAMABQAFAAUABgAHAAcABQAEAAMABAAFAAQAAQABAAEAAAAAAP///f/6//r/+f/3//f/9v/1//P/8P/w/+//7v/v/+//7//u//H/8//x//H/8f/x//P/9f/3//r//f///wAAAAACAAMABAAGAAYAAwABAAIAAgABAP////////7//f/9//v//P/9//v/+//8//z/+//8//z//P/8//z//v/9//z//P/6//j/9v/2//b/9f/2//f/9v/2//X/8v/v/+//8f/v/+3/7f/u/+7/7v/u/+//7//u//D/8P/v//D/9P/2//j/+v/7//3////+//z///8DAAQABQAEAAUABQAFAAMA///+////AAD//wAAAAABAAQABgAIAAkACgAKAAcACAAKAAsACgALAAwACgAIAAkACQAHAAgACgAJAAoACgAKAAsACgAKAAoACwAKAAoACwAJAAgACwALAAsADAALAAkACQAJAAoADAANAA8AEQATABQAFQAYABkAGwAdAB8AIQAiACIAIgAiACIAIAAdABwAHQAbABoAGwAcABoAGgAZABkAGgAdABsAGAAYABcAFQARABEAEAAPAA8ADwANAA0ADgAPAA4ADwAPAA0ADgAPAA8ADwAPAA8ADQAMAAwACQAHAAUABAAEAAMAAQAAAP////////7/+v/4//n/+f/4//j/+P/2//L/8f/x//D/7f/s/+v/6P/m/+X/5v/k/+L/4v/j/+P/4P/e/97/3//f/97/3//g/93/3P/b/9r/2f/X/9f/1v/V/9b/1v/Y/9j/2//d/97/3//h/+T/5f/m/+n/7P/t/+7/7v/u//H/8//y//T/9v/3//j/+v/8//z//v8AAAMABQAHAAgACwAMAA4AEAARABIAFAAVABYAFgAWABcAFwAZABkAGQAZABoAGgAZABcAFwAXABcAFgAVABUAFQAVABMAEgASABEAEQARABEAEQARABEAEQARABAAEgATABMAEwATABQAFAATABMAFAATABIAFAAUABUAFgAUABUAFgAXABYAFgAWABUAFQAVABIAEAAQABAADQAMAAsACgAJAAkACAAGAAUABQAEAAUAAwACAAMAAgACAAMABAAFAAMAAgABAAIAAwADAAIAAAD+//7//v/9//3//f/8//v/+v/7//v/+v/2//f/9//2//X/8v/w//L/8f/x//D/8P/w//D/8P/x//D/7//v/+//8P/w/+7/7//y//L/8f/v/+7/7v/u/+7/7P/r/+z/7f/t/+3/7f/s/+3/7f/t/+7/8P/x//L/8f/x//L/8//0//T/8//0//T/9P/1//b/9//4//r//P/9//3//f/+//3//v////7//f/9//v/+v/4//n/+f/3//j/+f/6//n/+f/8//3//f/9//7/AAAAAAAA//8AAAEAAwAEAAQABQAEAAQABQAGAAUABQAHAAYABwAIAAgACAAIAAgABwAIAAsADAALAAsADQAOAA4ADwAQAA8ADgAMAAwACwAKAAkACAAKAAsACgAJAAkACAAGAAcACQAJAAcABwAIAAcABwAHAAcABQAFAAYABgAFAAQABAADAAQABAAEAAQABAADAAMABAADAAMAAgABAAAAAAABAAEAAAAAAP7//f/9//z//f/9//7/AAAAAAEAAQABAAEAAgACAAEAAgABAAEAAQAAAAAAAAD//wAAAgAAAAAAAAACAAMABAAFAAUABAAFAAYABgAFAAQABAAEAAMAAwADAAEAAAABAAIAAAAAAAEAAgABAAIABAAEAAYABwAHAAgABwAHAAcABwAGAAYABgAGAAQABAAFAAUAAwACAAMABAAEAAMAAwAEAAQAAgACAAIAAgAAAAEAAQD///3//P/9//z/+v/7//v/+v/6//r/+v/5//r//P/8//r/+P/4//f/9//3//b/9f/z//D/8f/y//H/8P/x//P/8v/x//H/8v/y//L/8//z//P/8//z//T/9P/z//T/9P/z//P/9P/1//b/9v/2//f/9v/2//b/9//2//T/8v/y//L/8v/x//D/8P/w/+7/7f/u/+//7//w//H/8v/z//T/9f/2//j/+P/4//n/+//9//3//P/8//7//v/+//7/////////AAAAAAEAAQACAAMABAAEAAQABgAIAAgACAAIAAcACAAJAAsADQAPABAAEAAQABIAEwATABQAFgAXABcAFwAZABoAGQAZABgAGAAYABYAFgAXABcAFgAXABYAFQAVABYAFgAUABUAFQAWABYAFQAWABYAFgAVABUAFQATABIAEwATABMAEwATABUAFAAUABMAEwATABIAEgARABAADgAOAAwACwAKAAgABwAGAAQABAAEAAEAAAAAAAAAAAAAAAAA/////////v/9//3//f/8//3/+//7//r/+v/6//n/+v/5//r/+v/5//n/+f/5//n/+v/5//j/9//1//X/9v/3//X/9f/1//b/9v/3//j/+P/4//n/+f/5//r/+//7//r/+v/5//n/+P/2//X/9P/z//T/9f/0//T/8//z//P/8f/x//D/8P/w//D/8P/w//D/7//v/+//7//w//D/8P/x//L/8v/y//L/8v/x//H/8v/y//P/8v/y//P/8//z//T/9P/1//b/9//3//b/+P/4//f/9//3//f/+P/5//r/+//9//7///8AAAAAAAAAAAAAAAABAAIAAgACAAIAAgABAAEAAgAAAAEAAQAAAAAAAAABAAIAAgACAAMABAAEAAQABAAEAAQABAADAAMAAwADAAMAAwADAAQABQAFAAUABQAFAAYABgAGAAcACAAKAAoACQAJAAkACgAKAAoACQAJAAkACAAIAAgABwAHAAYABwAIAAgACAAHAAYABgAGAAUABAAEAAMAAwADAAMABAAFAAUABQAGAAcABwAHAAgACQAIAAgACQAJAAoACwALAAwADQANAAsACgAKAAsACgAKAAoACgAKAAkACQAKAAsACwALAA0ADgAOAA4ADgAOAA4ADAAMAA0ADQAMAAwADQAOAA8ADwAQAA8AEAAPAA0ADQAMAAsACgAIAAcABgAFAAQAAwADAAEAAAAAAAEAAAD//wAAAAAAAP/////+//3//f/9//z/+//8//3//f/7//v/+//7//r/+v/5//r/+v/5//n/+//7//v/+//5//j/9//3//X/9P/z//H/8v/y//H/8f/x//H/8f/x//L/8v/y//P/8//z//P/8//z//L/8v/w/+//7v/t/+3/7P/t/+3/7P/s/+v/6//s/+v/7P/s/+z/7P/s/+z/7f/u/+7/7f/t/+3/7f/t/+3/7v/u/+7/7//x//L/8v/x//L/8v/z//P/9P/0//X/9v/3//f/9//3//f/9//2//X/9f/2//b/9v/3//j/+f/6//v//P/+//7///8AAAEAAQABAAMABAAEAAUABgAHAAcACAAJAAsACwALAAsADAAMAA0ADgAOAA4ADgAOAA8ADwAPABAAEAARABIAEgATABMAEgASABMAFQAWABUAFgAXABgAGAAYABkAGAAXABcAFgAWABYAFgAWABQAFAAUABQAEwASABEAEAAQAA8ADwAPAA8ADwAOAA4ADQAMAAsACwALAAsACwALAAsACwAMAAwADAALAAsACwALAAsACgAKAAoACQAIAAgACAAHAAQAAwADAAMAAgABAAIAAQAAAAAAAAAAAP7//f/8//v/+v/6//r/+f/6//r/+f/4//j/+P/4//j/9//2//b/9//4//f/9//3//f/9//3//b/9v/2//b/9v/2//b/9v/2//b/9v/2//b/9v/2//b/9v/2//b/9v/2//f/9//2//b/9v/0//T/9f/1//X/9f/2//f/+P/4//j/+P/4//n/+v/6//n/+f/5//v/+//6//n/+v/6//r/+f/5//n/+f/5//n/+v/6//r/+v/6//r/+f/6//r/+f/6//v//P/8//z/+//7//v/+v/7//v/+//6//r//P/8//v//P/9//7/AAAAAAAAAQACAAIAAgACAAIAAgACAAIAAQABAAAAAQACAAIAAgACAAQABAAEAAQABAAEAAQABAAFAAUABAAEAAQAAwABAAIAAwACAAIAAgACAAMAAgADAAQABAAEAAUABQAFAAYABQAFAAUABQAGAAYABgAGAAUABQAGAAcABwAHAAgACQAJAAoACQAJAAoACQAIAAcABwAGAAUABQAEAAMAAgABAAAAAAAAAAAAAAAAAAAA//8AAAAAAAAAAAAAAQABAAEAAAAAAAEAAAAAAAAAAAAAAAAAAQABAAIAAwADAAMAAwADAAQABAAEAAQAAwADAAIAAQAAAAAAAAAAAAAAAAAAAAAAAAABAAEAAQABAAEAAQACAAIAAwADAAIAAwADAAMAAwADAAMAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAQAAAAAAAAAAAP///v/+//7//f/8//z/+//7//v/+//8//z//f/9//7//v/+//7//v/+//3//P/8//z//P/8//z//P/8//z//P/8//z/+//7//z//P/8//z//P/7//r/+f/5//n/+f/4//j/+P/4//j/+P/4//j/+f/4//n/+f/6//r/+v/6//v/+//7//r/+//6//r/+f/5//n/+f/6//r/+//7//v//P/9//3//f/9//3//v/+//7///////////8AAAAAAAAAAAAAAAABAAEAAQACAAIAAgACAAMAAwADAAMAAwADAAMAAwADAAMAAwADAAIAAgACAAIAAgACAAMABAAEAAQABQAGAAYABgAGAAYABgAGAAYABwAHAAcABwAHAAcABwAIAAgACAAIAAgACQAJAAkACQAJAAgABwAHAAcABgAFAAQABAAEAAQABAADAAMAAwADAAMAAwADAAMAAwADAAQAAwADAAMAAwADAAIAAgACAAIAAgACAAEAAQABAAEAAQABAAEAAQABAAEAAAAAAAAAAAAAAAAA///////////+/////v/9//3//v/+//7//v/+//7//v/+//7//v/+//7//v/+//7//v/+//7//v/+//3//f/9//3//f/8//z//P/8//z//P/7//r/+v/6//r/+v/5//n/+f/5//n/+v/6//r/+f/5//n/+f/5//n/+v/6//r/+v/7//v//P/8//z//P/8//z//f/9//3//f/9//3//f/9//3//f/9//3//f/+//7//v//////////////////////////////////////AAAAAP//AAAAAAAAAAAAAAAAAAABAAEAAQABAAEAAQACAAIAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQACAAIAAgACAAMAAwACAAMAAwADAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgACAAIAAgADAAMAAgACAAIAAgACAAIAAgACAAEAAQABAAIAAgACAAIAAgACAAIAAgACAAIAAwACAAIAAwACAAIAAgACAAIAAgACAAIAAwADAAMAAwADAAMAAwADAAMAAwACAAIAAgACAAIAAgABAAEAAQABAAEAAQABAAEAAQABAAEAAQACAAIAAgACAAIAAQABAAEAAQAAAAAAAAAAAAAAAAAAAAAAAAD//////////////////////////////////////v/+//7///////////////////8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD//wAA//////////////////////////////7//v/+//7//v/+//7//v/+/////v/+//7//v/+//7//v////////////////////////////////////////////////////////////////////////8AAP///////////////////////////////wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAAEAAQAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAEAAQABAAEAAAABAAEAAQABAAEAAQABAAEAAQABAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==',
  pop:'AAAAAAAA///+/////v/9//3//f/8//v/+v/6//v/+f/9//z/+v/8//j/+P/8//T/8v/5//f/8P/y//H/8P/v/+3/7v/o/+r/8//q/+r/7P/p//T/8f/n/+3/7P/q/+z/6P/p//P/7v/s//H/7P/u/+r/7//0/+3/7f/s/+n/6v/s/+3/9f/2//D/9f/z//b/9f/u//n/9P/r//3////y//b/9P/m//X/FwAeAMj/pP////H/vf/f//X/9//t/87/3P/z/wQA6//b//b/7//H/7T/wP+u/6D/mf+P/8X/4f/e//n/QABlADwAVQBuAEwAMAAMAAcA+f/2/y0ASwBcAH0AZAAzABEA7P/1/x8ALgAHANn/pf9l/2D/m//E/+r/AwD+/9T/iv9K/x7/B//l/sr+7P4x/6b/JwCoAFcB1gEZAlsCcgJOAhkCBgLTAYQBCAFMAL7/Vf/T/tH+Wf91/53/ZAA3ACQA2AfIHrc6UEr6SUlF7kUAQRsmvQX69kPrns07qSGUuI6+lCWSoo+kpoXTSApSM39E2VLHVmI+hR7rAUrvlehY6WrxDPi8/AQGUwzDCo4A8erM2cHPDMhf0JHgyO80AoQVOiYlK0YotyUNGUkF6/oR9Z7xm/ZZ/fQEqQlvDQ8Tyg6/BogJrQcd/gr9y/gG+kL/J/m8+vn/GP5B/Y/+DwEeBNADowSgByoGSwXZBPQCGgGv/VP8LfxM/B79+P6MAUoDwQP/A0MDVwE7AtcB9f5W/4b/Dv91AVQC2wJEBDEDOANvAzsBYQBpAV4BPgAFAO8AiQEdAewAcAHwAEYAaQCaAG0A1P/c/zMAPQCQAMcAOQFuAUoBzgGdAfgAbgCp//b+a/5w/uj+SP+E/8L/DwBfANwAhAG0AVABjQFCAYYAEQCy/6n/dv+k/nb+5f5s/oP+w/7F/s7/SQA/AL4A0AC/AOMAvQCaADgA8f/o/3P/Lf9e/+b//gBJAp0CvAIeAxMD2AJVAf/+ef2l/Aj7C/lO+LX47vnR+pr7ev3c/+0BbAPwAyMEMQT9ApABewBL/6z+cP4N/kD+Bf/d//0AUQKaA7ADLgPNAu4BKgFQAEr/rP78/fP86fzN/Kf75vsU/Jz7BP39/cb+8P8hAIYAnABuAMoAgwGZAqgD6ANmA1sCJQFFAGP/WP53/tX+xf79/o3+5P6c/9//9gB7AdgBhwJDAr4BegFAAWoBlQFlAS4BnQBNAAYAK//T/sH+0f77/sn+/P7n/q7+0/4a//3/ngAcAfMBkQKtAsECmwJPAgkCgQEGAbT/YP7R/TH9m/z8+xf8hfx6/MT8of24/hv/mv/CAHYBNQLUAkACnAHwANP/Av/Q/lX/lP+n/87/zv/y/wEABgBmAOUAzQCUAIkAtQDgABwBcgFZARwBkwDt/3H/x/4r/m7+q/5t/nH+n/4B/2T/9v8uAYQCOwMPBNUErwQXBHIDPAJvAOT+pP1x/NH7Lvxh/BP8WPzv/DH9d/1u/pb/z/8PAPwAaQHhAdoCIAPXAmQCVgF4ALT/zv6+/nn+2f0k/m/+o/5Q/5D/vf/5/z0AmgBgAHAAwQCKAKAAVwDq/08AfACCACAB2gH8Aa4BggE3AbAARQADAMD/ev+U//r/awCRAMIAtwAvAND/m/91/2T/oP/G/67/HQB8AN8AQwEZARYB7QAfALr/FAC3/z3/Z/9O/wT/WP7R/S3+PP4q/q/+Wf8MANAAcAHmAfsB5wHUAWgB9QB4ANH/ev+R/3b/if/q/xEAFQAYADQASQBBABIAqf+X//b/ZgAYAbsB0QHlAUMCWAL8AXoBOgHAAPD/Iv9g/ur9af3W/IP8mvy9/A79ef2v/RL+e/4o/zIA5wCPAUwCtgIlA2MDcQOKAzkDsQIOAjABfgDv/zH/3P6g/jb+PP56/tf+bv/t/4AAKAGsAckBngGlAYMBJAGFAMD/W/8o/+D+5v41/5P/AQC5AFsBcAGGAWYBBQFzALD/sf+M/9D+gP5R/jz+4v5t/9P/jgA2AfQBFAIEAjIClwGjAPn/V/+w/pj+g/6t/jP/aP8zABsBaAGeAaEBZQFMAekAcgBFANb/I//i/t/+uf6r/oH+bP6O/ur+OP9Q/6P/KgCkAAYBWAHPAccBNgEeAdMAYABSAAgA0v93/+z+3P68/s/+UP9//7T/EgA0AGgAiwCIAEIAzv+k/4z/kv/W/y4AYQCgAK4AmwDqAOkAfwAwAN3/mf9V/0L/gP+m/8n/9/8OAAkAJQBLAE8AOwCkAL0AyP+9/14ACgGbAKj+U/8k/7j9Yv/9/4f/CABb/6L/VAB3ADABOgBr/3YAAAAGAFQAd/+I/7T//v61//T/a/9yACMAugBMAXIAdgE4AYEAXwAN/w//2P4Q/gv/u/5t/tz/9f84AO0AwwBXAe0AqwAGAcYAHAHH/wT/0QCYAPX/LwBY/4j/s/8U/53/fP/a/uv+tf54/xcAn/8EADcAIwCwAGgAZgDQACgA/P8zABsAhQBGAB0AoQBbAPj/z/+//+P/jv9X/73/if9v//T/JABjAHMASAB7AEkAGQAeAK7/R/+1/hH+Nv4e/tj9d/74/qT/YAC4AGcBuwGUAb0BgAEvAQgBZwBJAG8AKgAOAC8AWwA4APT/1/+//7X/hv89/yD/NP9I/1v/ef/O/xUAEgAZAC0APQBiAG8AjwDTAL0AtgDGALUAgwAOALP/Uf8E/+z+3f4K/2j/xf8aAG8AswDyAOYAxgCrAG0ARwBPAD8AOgBpAE0AJwAMAPb/5P+a/4z/t/+2/+f/GAD6/wIAEgD0/9f/xv/N/9L/tv/N/+7/5f8CACEAGwAwADkAJAAwADIANwAtADUANgAfADEAKQASANf/p//N/+j/CQAbAC8AOgADAAMAyf9s/3b/T/8j/yb/Tf+g//r/UQCFAIkAqgC8AHsAVgAdABwAMQD0/wgABwAmAIQAZQBxALAAnwCkAK4AjACVAHYATQATAKr/gP8t/wz/R/9L/0b/c/+S/7D/4//d/+P/AAAJACEASABdAIYAiQBjAF4ARQAdAPr/7v/X/8P/o/98/3j/af+H/6v/rv/U//v/BwAaACcATwBvACgAIABfAEYAFQDY/7b/j/9J/2L/cv9+/8L/1//k/wkAKgA0AD8ASgA3ADQAcABsAD0AWACCAIQAbwBWACgACADi/4j/Kf8E/+f+tP61/u/+T/+y/xwAowAPAX0BuAGQAVYBEAGsAD4A0f99/1r/BP/B/tr+3f71/iL/Rf95/+j/SwB7AK8AvADcAAAB4wDZAKkAiAChAFMA+/8GAOb/s//P/63/lP+Y/0P/Jf8w/zb/f/+m/7r//f8xABQAAgARAPv/9P8BAAsALgA8AD4AQQArACEABwDY//f/GQArAGMAZgByAGgAJQAQAAAA5/////P/6v8BAPT/8v8QAAEA6P/a/8j/+P8XADEAXQBhAGIAXgAuACoASgAaAOn/8f/0/+b/3f/o//z/BADy/8X/t/+z/6r/mP+v/+j/3v/V/+3/6P/l/+D/yf/O/9z/+P8KABgATwCCAHQATwA4ACsAHwD3//D/7v/b/9//0//m/w8AOABgAFMALwATAAoACQAOABYA///g/87/xP+w/5r/pv+z/7P/tf/D//L/CQArAFwAWQBkAGkARAA/ACIA+P8LAAMAzf+6/9z/8P/p////DgABAPL/8v/S/6//2P/X/7L/w//t/9n/r//P/ywATgDd/xEArQFxAej95f0KA5AEff9Y+3X9SAFaAjUByP77/Xz/NQAqAJoAwQBgAML/vf82AEYA8P+S/wIA1QCFALP/ZQC5AK//rv+7/z3/Pf+U/5QALgAp/wQAdABnAJoA/v+m/1j/7/5o/7b/yv+1/7X/TAB1AGUAjABhAFQAhwCWANUA1wCJAFQABQDm/8f/SP///uH+zv71/hb/YP+9/93/AwBCAI8ArwBuAEsAbQB1AHoAgwBNAAEA+/8GAP3/z/+Q/3H/YP+O/7n/rv/B/+v/AgArADsAQwA8AA8AJwBIADkAJAALABwAQAA6ACsACQAIADoAFADS/8z/tP/K//T/2//U/93/6/8kACwAHQBMAHEAeQB7AHUAdwBgAEIAKwD0/7b/kf90/2//Xv87/0P/OP9K/4L/l//V/xIAMwBTAFoAagB5AGYAdQCBAEsALAAjAAYA9f/P/6z/nP94/3H/mP+l/7P/2v/3/xQAJwA6AFYAbQBeAD8AIwD6/wEAIwAeAAgA9f/s/wYAJgAtAD0ALQAXADgAMgAcABgACAADAOn/0f/a/9//+P8VAB4AJQAdABEAEgAQAOD/p/+d/4b/aP9q/4H/rv/U//v/PABrAIEAewB+AGwAZQBwAEYAMAATAO7/2f+l/47/rf+x/8v/AAAhAFAAdAB3AHEAVwBJAFkAOAD1/8r/s/+s/4L/Nf8c/zD/Qf9h/4z/rv/O/wEAPQByAIAAawBxAGYARQA5ADgAVABrAG4AfQBiADEAGgD6/8//kv9M/zn/Sv9Q/0j/T/91/7r/6//7/ysAZwCpAOUA+gAUAS0BNwEmAd4AqgB7AC8A+P/H/53/jP+B/4b/pP+o/6H/r/+5/9b/9P/f/9f/3P/V/+H/3//f//P/9P/u/+//+P8WACEAFAATAAcA///3/+r/6v/f/8z/yf/Q/93/6f/u//n/DwAnAEkAWgBXAEIANwBGADsABwDm/+D/0/+8/5T/jf+V/3n/dP+H/4T/gf+l/7n/5f8iAEMAeACfALgAyQCtAJoAjABKAPv/x/+x/67/rf+v/8v/9P8EABUAOABYAGAATQBFAFIAUQA8ABsA+f/5//v/uP99/3z/ev+Q/7P/0P/2/wkAJgBPAF0AZgBSACIACwDz/9P/xf+y/6f/uP/P/+v/AADr/9L/0P/O/+L/5P/c//H/AQAoAGAAbwB5AIAAeACBAHIAPQAcAAsA5P/A/6//lP98/2X/av+L/5r/qP+1/8T/7v8SACMANgA2ACoAKAA8AEsARAA4ADkASABHAEUAQwAqABcACwADAP//7f/q//3/9P/n/+3/6//o/+j/5//d/9z/4f/T/8v/0P/P/+T/BAASABMAEQAQAAYA/P/4/+//8v/1/+//AAAMAAsADAD0/93/4v/r//r/CwARAA8AAAD//wsA9v/Y/8j/xf/U/9f/3v/+/xMAJQApABsAFwAVABMAGQAMAO3/6v/7/wAACAAhADYAIQAMABAAFQAMAPT/2f/W/+n/6v/5/xkAJgA4AD8APABKADkAHgATABEADQDz/+n/AQAPABsALgAxACQAGQAPAPD/vP+X/5X/lv+I/33/if+m/87/8v8CABsAKgAoAD0AUQBMAEAAIAAKAAEA5P/I/7z/w//F/63/qP+4/8D/yf/Z/+z/9//u//z/GQAhAC0ARABYAGQAcAB9AIEAdgBmAFUAPAAgABQAEAAKAAAA//8CAPj/8v/v/+v/6P/i/+T/8v/z//z/EAAYABcAFQAWAPf/xf+6/8b/0//1/xIAIAA3AE0AVwBWAFQAQAANAOv/5P/N/7n/yf/W/+L/8f/i/+n//f/p/9P/uf+5/9j/4P/w/w4ALgBUAGAAagB1AFwAOgAaAN3/l/9c/zb/Lf8v/1T/l//M/wYALwAyADMAKAAXAAoA9P/x//n/+v8OACIAQQBiAFoATgA8ABgABgDo/8b/vv+2/8X/5P/1/w8ANwBPAFIASgA3AB8ACwAAAPT/4//4/xgAHQAuAD4AQQBEADYAIQAKAPX/3v+8/6P/kP94/2j/af92/4T/o//D/9r/AAAqAEUAUgBhAGoAYgBTAEYAMwAWAAUAAAD+//j///8QAAgA9f8AAPn/4f/d/97/4f/x//3/EwA0AE0AYABqAHEAWwA8ACoA/f/P/7//t/+5/7//wP/G/83/1v/t//n/+f/5/+7/4//o//P/+v8CAAkAEgAaACQAJgARAAQA9P/V/87/4P/1/wQADAAMAAAA8//5/wsADAAAAAYAIQA8AEgAUABdAFcANwAUAOj/rf+L/2//Xv91/5D/sP/X//f/FQAjABwAGgAaABYAFQASAAsABwAEAAQACwATABkAGQAcACUAJgAaAAwA/v/r/93/3f/m/+//9v8BAA4AEAAMAA4ABQD4/+j/1//V/9n/4P/t//j/BgAWACIAMQBDAEQAMgAhABkAGQAWAAUA+v/7//f/9v/3//X/9//8/wYACwAKABIAEwAIAAAA8v/l/+L/3//s//z/AAANAB4AIAAaABMACwD///T/7P/q/+3/7P/p/+L/0//H/8P/vP+n/53/tv/L/9r//P8mAEwAbQCFAIoAfwBsAFgAOwAhAAwA8v/W/8X/u/+w/7T/v//G/8P/uv++/8z/2P/c/+X/8P/0/wIAHwA6AEcAQgA8ADQAJAAaABcAEQAGAAAADAAbABoAIAAoABwADgAEAO7/1P+6/6T/n/+k/7j/0P/p/wwAJgA0AFAAZwBuAG4AYwBYAEsAMgAbAAoA+//r/8//uP+7/7j/pv+b/5r/q/+7/8z/8v8SAC8ASwBbAG8AcABZAFAAQQAiAAgA7P/N/7L/m/+a/6T/qv++/9j/7v8HABsALwA9ADMAKwAoABoADQAEAPn/8P/o/9f/y//L/9P/1//O/8v/0//b/+r/+v8BAAcABwACAAQABAADAAUAAwD//wAAAwAAAPr/+/8FAAwAFwAtAEEAUABeAGMAWgBFAC8AHAADAOf/0//F/7v/tP+3/7z/wP/M/+L//f8dAEMAZQCCAJYAnACFAF0AOAAOAN//tv+e/4v/gv+C/37/if+i/8L/2v/p//j/CAAZACEAIQAbAA0A+//u//f//v8BAA8AFAAPAA8ADQAKAP//8v/6/wEABQAPABoAMABLAE0AQQAvABEA+P/a/8H/q/+Q/4r/l/+n/8b/7f8PADQASwBgAHoAfgBwAGEAVgBIAC4AFQARAAkAAgAJAAUA+//e/7//tP+W/3n/eP+G/6H/tf/U/wgALABEAFQATQBWAF4ARwAyAB0ADQAGAPT/5v/h/9n/1v/U/9n/7P/s/+3/+v/9/wUAFAAWAA8AAgD9//r/8P/4/wIA9v/6/woACAACAPb/5f/Z/9L/z//Z//D/CgAfADQATgBVAE8ARgA1ACAAAADk/87/tv+k/5f/m/+t/73/0v/v/wcAGQAlAC8AOAA5ADcANAA1ADcAMwAqAB4AFgANAP7/6//X/83/wv+1/7T/vv/L/+H/AAAYAC8ATgBgAGIAWgBOAD8AJwAMAOn/wf+p/53/kv+U/6r/wv/W/+T/9v8NABgAHgAbABkAHAAWABIAFQAVAAgA/v/4/+z/4P/W/9D/yv/A/7n/u//C/8f/0v/p/wUAEgATACEAMAA9AD4ANwAxABoAEgAZABMAGQAZABQAEgADAAAA/v/y//f/+//2////BAAQAB8AIAAkACsAIgAZABUADwD//+j/3f/a/9b/0//X/+D/5//u//j/BgARABcAGQAaABoAFQAIAPv/8v/n/9b/zP/T/+b/+v8BAAYAEAASAA8ADAAHAAEA9f/u/+r/5f/o/+b/5//q/+j/7v/v//D/AAAMABUAGQAbACIAJAAoAC8AJwAfABoAFAAQAAsABQAFAAIA8//k/9//4P/m/+3///8NABQAFwAcACMAJgAcAA4ABQABAAYACAAFAAwADQAJAAAA9v/v/+j/3f/T/8z/yv/K/8r/0P/e/+///f8LABQAGQAcABkAFwAVABcAHgAbABQAFAAYABwADgD3//D/7f/i/97/1//d/+j/7P/w//n/BwAVAB4AIwAjAB4AHAASAAAA+//r/97/3v/V/9P/3v/u//r//v8EAAsAEQAVABAACwARAA4ACgATABQAFQAaABwAEgACAPX/7f/i/9f/zP/O/9//6f/1/wQADwAXABoAEAADAAAA/f/z//H//f8BAAcAFgAcAB0AHQAYABkAEwAAAPn/8f/f/87/x//J/8D/wf/X/+L/5//4/w8AIgArADAAOwBBAD0ANAAxACUADwD///P/9P/4//X/8f/0//b/8v/1/wAACwAPABAAEwAPAAcAAQD6/+7/1v/G/8r/zf/M/9P/3f/t/wcAHgA5AFQAYQBjAF0ASgAzABoA+//Y/7b/ov+W/4f/iP+V/6j/z//0/xAAKwBHAGYAdgB1AGoAXABIADUAIwATAAEA7P/X/8b/uf+8/8v/3f/v/wAAEQAdACsALAAkAB4AFAADAPP/5f/e/9n/zv/H/8z/1f/b/+H/8P/9/wUAEAAZAB0AHQAeAB8AGAAIAP//AQAFAAQAAwABAAEA+P/t/+7/7f/r/+3/+P8EAAsAFAAlACsAIwAhAB4AGQATAAwADQAHAPn/7f/n/+b/3//Z/9z/3f/g/+P/7f/+/wYACQALAAUABAAIAAcAAgD3//D/7v/p/+z/7f/v//f/+P/7//v/+P/6//b/8f/x/+7/7f/3////BQAPABYAGwAZABQADQD///X/8v/s/+r/6//t//f///8EAAcAAgAEAA0AEwAVABIADgASABUAFQAYABkAFAAMAAMA///z/+3/6P/T/8r/zP/T/9f/1P/h//z/CgAOABQAHwAoACEADwAHAAQA/P/z//D/8v/+/wMACgAQABEAFAATABIAEAAQABEAEgARABIAFwAYABkAGgAZABYACAD4//D/6f/f/9T/0v/Y/9n/3f/p//T/AAAKABkAKAAtADEAOQA7ADUAJQASAP3/6P/W/8n/vP+s/67/wP/S/9//8P8FABQAGgAcACIAJgAhABMADAAGAPv/7//q/+z/6f/p//P//v8FAAkADQAOAA0ABQD+//r/7v/q/+z/7f/w//r/BAAMABIAFwAZABYAEwASABIAEgAPAA4ADgANAAoABgD///X/7//v//L/9//2//X/+/8HAA4ACwAJAAsACwAEAPv/8P/s/+j/6P/n/+L/5v/u//P/+f8CAAgACQAKAA4AEQAOAAYAAwACAPv/9P/z//X/+/8AAAUACgAMABQAGQAXABkAGwAYABAACgAEAP3/9P/s/+P/5P/l/+j/8//7/wEABAAMABIADgAHAAIA/v/3//P/8P/1//z/9//+/wsADwAPABAADwAQAA4ADQAIAP7/9//q/9z/0//Q/9T/2f/k//T/AAAAAP//AgAGAAAA+v/5//j/9f/3//3///8EAAoACQAMAA4ADgASABUAFgAZABoAGwAjACQAGgAPAAgAAAD1/+7/5//g/+D/4//p/+3/9f8AAAMAAwAHAA8AFAAWABQAFAATABIAFAATABMAFQAPAAAA/P/9/wAAAwAHABAAFAAPABIAFAAQAAsAAAD0/+j/3v/d/93/2v/V/93/4//m/+//+/8MABwAKQAsACwALgAlABIABwAAAPD/4f/Z/9b/2f/b/+D/6P/t//D/9/8GAAwADgAVABoAGQAWABQACgADAAAA9//u/+j/8P/0//H/8v/4/wcAFAAZABkAFwAXABYAFAAIAP7/+f/z//D/7f/y//n/9//1//v//f/4//j/+//+//z/AAAIAAsACgAJAAUAAgAFAAQAAQD+/wAABQAGAAkACAAFAAUAAgD7//T/9//4//L/6//p/+z/6//o/+7/9f/+/wMACQATABoAHAAaABMABwD6//L/7P/p/+n/6v/t//L/+f/8///////8//f/8P/p/+f/5v/o//D/+/8HABcAJwA0ADoAPQA6ADAAHAADAPX/6v/e/9n/1//a/+D/4v/p//P/+P/3//D/6v/k/+X/5//o/+///f8IAA4AGwApAC8ALwAmABkAEQAIAP//9P/r/+7/8v/z//L/7//q/+f/6//u/+7/9/8BABAAGgAgACQAJAAhABoACwD6/+//6f/o/+j/7//3/wAACwANAAkABQADAAIAAAD8//3/AQAEAAQAAQD+//r//f8BAAQADAAVABkAGQASAAMA+f/z/+j/3v/c/9z/3v/n//f/CAAWACEAJQApACsAIgAVAAgA/v/2/+v/6P/q/+r/6v/y//r/AQAHAAwAEAANAAwACQADAP//+f/1//b/9v/5/wAABgAGAAkACwAMAAwABgD9//T/7P/k/+D/4f/l/+n/7f/4/wcAEQAUABQAFQAVABQAEwASAA0ACQAGAAUAAwACAAQAAwD9//X/9P/1//b/9v/4//z/AgAIAA0ADwAMAAkAAQD6//b/7v/h/9n/4P/n/+v/9v8HABIAGAAdACQAKQAmABwAFAANAAkABAD7//P/7//q/+j/6f/r/+//7P/u//X/9v/2//j//P/+//3///8AAAQACAAJAAwADwAPAA8ADAAMAAkAAwACAP//9//w/+z/7v/u/+r/6v/t//D/7P/t//T/9v/1//n/AQAIAAoADgASABQAEQAPAA4ACQAEAAAA+v/3//f/9f/1//r/+//7/wAABwAPABIAEgAUABQAEgANAAgABAAAAPn/8P/q/+r/8f/3/wAACAAHAAQA///+//7/+P/w/+v/7P/t//H/9f/4//7/AQABAAAAAwANABAAEQASABIAEgALAAQAAgABAAIAAAD8//n/+f8AAAAAAAABAAEA///8/wAACAAHAAEAAQAGAAcABAAEAAUABAACAAIA/P/2//D/6v/o/+n/7P/w//T//f8GAAwAEAAUABcAEgAJAAAA+v/1/+//6v/n/+v/8//6//v/AQANABAAEQASABEADwANAA0ADQALAAcAAwABAPz/9v/4//j/9//9/wgADgAZAC8AKQAVABEA/f/h/9f/z//P/+X/9/8BAA8AFAASAA4AAADw/+7/8P/u//P/AQAIAA0AFgAXABAAAgD4/+//5P/f/+H/6v/y//z/BQAJAA0AEAATABIACgAIAAoABwAEAAcAAAD+//r/7f/p/+r/7P/q/+r/7//1//X/8v/y//T/8v/v//L/9//6//7/AAAFAAoADQAPAA4ACwAGAP7/+f/9//z/+f/2//f/+f/4//f/9f/4//j/+/8AAAEABAAFAAcACQAOAA8ACQAIAAsACQAFAAMAAwADAAIAAwACAAEAAQADAAQAAwABAAIAAwAFAAgACwAMAAsADgAOAAoACQAJAAQAAgAAAAAAAAABAAIA/P/2//X/9v/0//X//P8DAAkAEAAUABYAFQASAAsA/v/z//L/8v/0//f/+f/7////BgAJAAYAAgABAAIABwAGAP7/+v/6//r/9//s/+X/4f/e/+T/5//n/+3/+P/+/wAAAwAGAAUA///+/wAAAQD//wEABQABAP///f/8//r/+P/2//b/9v/7/wIACAANABIAEgAPAAsACQAHAP//+f/9/wAA/f/5//n//P/9//v/+//6//3/AwAIAAkACQAIAAkACQAJAAUA/v/4//X/8v/1//v//f///wQABwABAPr//f8AAPj/9f/2//j/+P/4//3/AAAEAAcACQAQABQAFQAWABIADAAFAP3/9f/v/+z/6//r/+//9/8AAAQACgAKAAsADAAJAAgACQAHAPv/9P/3//j/9v/t/+f/5//o/+7/+v8HAA4AFwAfACEAHwAbABgAEwAPAAcAAAAAAAAA+//4//f/9v/7//7//P/7////AQACAAUABQAHAA4ACwAFAAUABAACAAEAAAABAAAAAAADAAYABwAEAP///f/4//P/8f/x/+//7v/w/+//9f/+/wUACAAJAAwACwAIAAMA///9//z/+//4//b/9v/z/+3/7f/u/+7/8f/5/wEABgAKAAwAEAAOAAoACAAEAAAA+//6//v/+v/5//n/+P/4//j/+P/5//7/AAAAAAMABgAJAAkADAANABEAEwAQAAwABgAGAAEA+P/u/+j/5//m/+j/7P/z//v/AQAJAA0AEAASABEADgAMAAsABgAAAP3/+v/4//L/8P/z//b/9f/6/wIABwAHAAgACwALAAoACAAGAAMAAAABAP3/+f/7//r/+v/5//n/+v/6//r/+v/7//n////9//v/AQD///n//P8BAAEABAAJAAwADwANAAkABgAFAP//+f/5//n/9//5//3//f/5//n/+//5//3/AQAAAAUACwAMAA4ADgAMAAwADgAGAP3/+//7//v/9//u/+v/9P/7//3///8BAAEAAAAEAAUAAgAAAP7/+v/3//H/7v/x//P/9v/6//3/AAAEAAkADAAKAAkACQAJAAgABgAEAAAAAQD+//z/AAABAAMAAQAAAAIABAAFAAQACQAKAAQAAgABAAAA/v/+/wAA/////wMAAwAAAAAAAAAAAAAA/v8AAAQAAwADAAMABQACAP7/AwAGAAEAAQADAAIAAAAGAAsAAgAAAAAA/v/+//X/8v/v/+z/8P/6/wAAAQAGAAkABgAIAAgACAAHAAUABgD8//j/+////wMAAQAFAAkACgAPAP//9P8AAPz/+P/4//f/AAACAAYABgAAAPz/+f/2//v/9//x//b/8f/q//j//f/4//f/9v/8//v/9f/7/wEABgAEAAEABQAIAAkAAgD4//L/9P/6//f/9/8AAAUAAwAAAAcABwAGAAkA//8CAAoA/f///wQA+//+//7//f8GAP3/+P8AAPT/8P/6//3/AQD4//P/+f/4//X/8//9/wEA+v8BAAYAAQACAAQACAAAAPj/AAABAAAAAQACAAMABgAOAAsABwAMAAYACgAIAP//AAD8//b////3//b/AQABAAoADAADAAIABwAMAAwABgD///7/AgAEAP7/+/8FAAQAAQAOABAAAQD8/wYA5//V/wUABAAEAAsA6P/v/wgAEwAeAAQA8v8IAAAAAAANAAIABQAHAAEABgABAOr/9v/0/+b//P/8/wMADgAIABIABAD8/wMA+/8FAPD/3f/5/+T/9f8PAPL/CwAOAPr/FAAMAAsAGwALABQAFwAEABEADgD5//3/7//l//z/7v/l//3/+P8DABoAEQAKAAoADQD///j/BwAGAAgADwAQAAAA8f////P/5f/w//L/9P/5/wUADgAXABIA+f8IABQA///9//P/4//k/+z/7//2////AAAEAPn/+v8FAPL/4f8BACsAKQBFAFkAEQD///X/2f/x/8X/4/8mAPj/IABLACIAEADy/9L/xP/I/+b/EgArACoALAArACAA+v/r//b/wP/U/wAA1f/7/xoAEAAkACgAOAAbANr/1//u/7L/rf////j/EwAnAO//DgADAN7/7//K/9z/FwANAAgADQAbABsAAAAJAAoAAAAHAPH/6f8IAPT/8/8YAP//8v8JAP3/6f/l//X/9v/o/wcAIQAMAAMAFQAFAPb////T/8X//P8GACMASQAUAPv/HQAFANf/9f/1/9P/DQAeAPP/9/8AABgABQDb//v/5v/B/8//0f/x/x4AQQBpAFgADQDd/8L/q/+z/8X/6f8TADoAaQBNABIAEAD//+v/3P/K/9r/DQAaAAIACgD8/+3/EwD5/9P/7//c/+j/CgD0/xkAMQAjAD8AHgADAAAA4v/w/+r/4f/7//j/CQASAPv//f/w//H/CwD6/wEAIgATABAAHwAMAPz/AAD5//n/9f/k//H//f/8/xIAFQAPABgAEwAKAPr/6//1//b/7//6/wMAAAAKAA8ABQD9//j/9v/4/wcACwD+/w4AHAATABMACQD///3/8v/l/+P/7v/2//n//P/+/wIAAAAAAAAA+P8BAAwACwASAA0AAgAIAP3/8P/4//P/9f8AAP7/AQAAAAcAEAAIAA0AEgATABIADQAUAA8ADAAKAAAAAwD+/+v/5//q/+3/6//v//L/7v/6//3//P8LAAoACAATAAkA/v8JAAcA/v8CAAMAAAD1//n/AgDz//f//P/s//z/CQAHAAEA9f8AAAoABQAGAAEABAAJAAcABgD6//r/AgAAAPj//f8EAP3//P/6/+//9P/4////AgD0//j/AwABAA0ADAD//wEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA==',
  impact:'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7//r/+b/5f/l/+T/6f/u//X/+////wUAEgAbACEAKQAwADwARgBCAD0AOwA8ADoANwA1AC8AIgAUAAMA9P/p/+P/2P/K/8T/wf++/7L/rf+4/77/vf/B/8v/3f/p/+f/5//r//T/9v/6/wIABAAHAAwACwAMAAYABQAKAA8AEAASABoAIAAiACEAHAAVABgAHQAcABoAHAAiACIAHAAZABoAFAAPAA8ACQABAPv/9//1/+X/2//d/97/1//Q/9D/0v/R/8b/wv/L/8T/x//T/9X/2v/W/9r/5f/l/+3/+f///wAAAAAAAAAABgAKAA8ADAAHAAoACwALAAsAEAARABQAFwAdAB4AHgAeACIALAAsACoAMAA4ADEAMAA4ADoANQA0ADQAMwAuACsALQApACgAKAApACkAJwAnACkALQAuAC4ALgAvACsAKwAkAB0AHwAYAAwAAQD1/+3/6f/c/9L/x/++/7z/tv+x/6z/qv+r/6v/qP+s/7L/sv+4/7r/uf+9/7//y//T/9P/0f/T/9b/3P/j/+D/2v/d/+L/3//d/9r/2v/X/9v/3P/Z/9z/5P/p/+v/7f/4/wEABAAOABcAHQAnACoALgAsACsAMQA2ADMALgAvAC8ALwAoABwAFwAYABQAEgATAA4ACQAEAAMAAQD7//n/+////wAABAAIAAgABwANABgAFQAQABUAIQAoACcAJQAnACgAKAApACkAKgAlAB4AHwAhABoAEwATABMAEQAMAAgABgD///v/9//z//X/7//r/+j/4P/f/9v/2//a/9D/0f/R/8//0P/P/9D/z//Q/9T/1P/X/+P/6P/n/+j/6P/n/+3/8f/3//3/+////wAAAAD+//z//P/7/wIAAgAAAP//+f/6//n/+f/5//j//v8CAAgACgAKABIAFQAWAB0AJgAqAC0ALAAkACMAIgAlACgAIwAjAB8AFwAWABUAEgALAAEA/f/1//T/9P/z//P/8//z//j/+f/6/wQACgAMABUAGgAbACYAMAAuAC0ANwA4AC8ALQArACMAHgAbABUACwAJAAUA///1/+7/6P/g/9v/4P/j/9//3P/X/9T/1f/V/9n/4v/t/+z/7//0//T/9P/1//j/7//r/+7/7f/q/+P/2v/a/9r/2v/X/9f/2f/a/+T/5P/a/9r/5f/p/+T/6P/s/+j/5//w//H/5f/i/+f/5v/h/9//5f/q/+f/5v/m/+v//P8AAAMACwARABkAHwAmADMAPwBKAFEAVABUAFAAUABQAE8ASwBDADkAMwAoAB4AGAAQAAgAAQD///r/9f/u/+//9P/0//P/9f/6////AQAEAAkACwAPABIAFAAYABwAFgAVABYAFAAUAA4ABwADAP7/AAAAAPr/9//x/+r/6P/n/+j/4//g/+H/3f/j/+n/4//h/+L/3//b/9n/2//a/9H/0f/X/9b/2P/b/9r/2//b/+D/5//o/+n/8/8AAAQAAwALABUAHAAZAB0AJgAmACAAHgAiABoAFAAVAA0AAwD+//3/9v/v/+7/6v/s/+//8//u/+j/6//y//T/8//u/+z/9P/4//T/8P/5/wIA//8AAAcACAAJAA8ADwARABQAEQAQABEAFAASAAsACwAKAAwAEQARAA0ADAATABYAFwAaAB8AIwAlACcAKQAtAC4AKwAnAC8AMgAqACQAIQAbABUAEgAQAAkA/v/3//P/7f/h/9v/2P/S/9D/yv/I/8v/0P/O/8v/z//X/9z/4f/i/+v/8P/1/wIABQAJAA4ADgAVABUAFQATABEADgAEAAQAAQD4//b/9f/v/+7/7v/p/+j/6v/q/+X/4f/g/+T/5P/j/97/4P/m/+D/3v/i/97/4P/g/93/3v/i/+D/3P/e/9z/3//o/+v/7v/0//7/AQAEAAoADgAUABgAHwAhAB4AJAAiACMAJAAjACcAIgAZABUAFQAVABEAEAAPAAcABQAMABEAEQARABMAFQAaABwAHgAiACQAJwAlACcAJgAmACUAIAAhABwAFQAQAA4ACgACAPr/9v/y/+7/6//k/+H/3//i/+P/4//j/+X/6//q/+r/6v/s/+z/6v/s//H/9//6//r/+f/6//f/8//z//f/+v/0//H/8v/z/+3/6//t/+z/7f/u/+//8//5/wAAAwAFAAQABgALAA4ADwAPAA8ADwAOABAAEQAOAA8ADAANAAkABAAAAPn/+//2//L/8P/r/+T/4f/d/9z/4P/h/+D/4v/i/97/2//d/97/3f/f/97/3v/f/+P/6P/p/+z/7//2//z/AAADAAoADgAPABQAHQAkACgAJwApADEAMgAwADIAMwAxAC4ALQAuACwAJgAjABgAEQAOAAYAAQD9//v/9//0//L/9P/0//b/9v/0//r//f8CAAUABQAEAAYADQAOAA8ADAAFAP7/+//4//P/8v/t/+L/3f/Z/9X/1//Z/9f/1v/d/+L/4v/h/+T/6f/v//T/+P8AAAYACwAMAAwACwALAAsABwACAAAAAgAEAAIA+v/7//v/+////wAAAwACAAIAAwACAAEAAgAFAAsABwAFAAoABgAAAAIAAQD7/////P/0//f/9P/2//f/8P/x//j///8AAPz///8DAAUADAAOABAAFAAUABUAFQAUABcAGQAUAA8ADgANAAQABQAGAAAA/v/7//X/8P/w//T/9v/1//X/8f/5/wIA/f/7//z/AAADAAgACwAEAAcACwAMAAwACAACAAAAAAD+//v/+f/0//L/8f/t/+7/7v/u/+//9f/1//L/9f///wMABAADAAkADwAPAA4AEQAWABoAHAAfACAAFwAZACEAIAAdAB0AGAAVABMADgALAAsABwABAAEAAQAAAAAAAQD7//L/8f/y//b/9f/z//P/9f/6//n//v/8//j//P8AAP7//f/4//P/8//z//P/7v/l/+H/5v/j/93/1//V/9b/1v/Y/9v/3P/c/93/4//n/+r/7//x/+//8P/z//T/+v/4//H/8v/7//v//v/+//3////7//z/+//8//n/+f/7//z/AQABAAAAAQABAP//AQD///n/+v/5//z////6//X/9f/+//v/8//2/wAAAAAAAAYACwAMAAoACwAQABIAFAAWABsAGwAaAB4AIAAeABkAFAAVABUAFQAVABUAFgAUAA8AEAAMAAoACwAFAAYACQAEAAQABAAEAAUABQAEAAUABQAFAAMAAgAFAAEAAAAAAP///P/6//r/+P/y//X/+f/6//v/9v/x//b/9P/w//j/AAD4//P/+v8AAPn/8f/s/+X/4f/f/+L/3f/W/9f/0//T/9b/1P/Q/87/0//Y/9v/4f/l/+n/7P/v//j//f8AAAQADAAUABcAGQAhACYAKwAwADMALQAsADIALQArACsAKAAhABkAFQAWABQADgAGAAEA/P/5//r/+v/6//n//v8AAAAAAgACAAIABwAKAA4AEwAVABoAGgAWABQAFAAUABUAEgAOAA0ABAD9//n/+f/1/+3/6P/i/+D/4P/c/9z/3P/c/97/3v/i/+z/8P/y//j/+f/7/wAAAAAAAAEABAABAAAAAgAFAAYAAgD+//n/9v/2//b/9f/z/+//6P/q/+r/5//l/+j/6v/p/+n/6P/q//D/8//y//L/8//y//P/+v8DAAQABAAHAAgACwANAAwADQANAA0AEgAUABQAEwAZACAAHwAgAB8AIAAgAB8AIQAeABYAFQAZABcAEAAIAAcABwAFAAgABQAEAAoADAANAA4ADQATABQADwAPABEAFgAWABQAFgASABAAFQAVABAADQAIAAAA+v/5//T/8P/t/+f/4//f/97/2f/X/9b/1P/U/9X/1//d/9z/2v/k/+r/6f/o/+n/8P/1//L/8//1//z/AAAAAAIAAwADAAMAAwADAAMAAgAHAAoACAAKAAcAAwADAAgACwAKAA0ADAAKAAsACwAMAAYAAAD//wAAAgAAAPr/9P/w//X//f/6//P/8f/0//X/9P/y/+v/7v/w//H/9v/3//X/8//z//r/+/8AAAQABQAFAAcADAAPABIAFgAXABUAHwAgABwAIwAkACIAGwAgACkAIAAZAB8AHwAZABEADwAOAAoACAALAAoAAAD+/wQAAAD1//X/+//4//T/9P/0//D/6//t//H/7//r/+b/5v/m/+X/7v/t/+f/6P/o/+X/4f/h/+X/6P/n/+f/5//l/+P/4//k/+n/7//s/+j/5v/s//D/6v/n/+n/6f/u/+7/7f/w/+7/8P/v//T/+//6//r/+v/+/wUACgAKAAsACgAMAA0ACgAKAA4ADAAKAAsACgALAAsABwAEAAcADAARAA8ADAAMAAwADAAMAAwADQANAAwADQASABgAEgAMAA0ADQAOAAoABQAHAAcAAwAEAAUAAwAAAAUACwAKAAoACAAHAAoACQAKAAkACQAJAAkACQAKAAgAAQAAAAIAAwD+//r/9//1//b/8//1//P/8v/1//X/9P/7/wQABAD8/wAACgAKAAsACgAKAAoABwAJAA0ABwD//wAAAAAAAP7/+f/5//r/+v/5//r/+P/z//P/8//y//P/7//v//P/8v/y//T///8DAAIAAwACAAgACgAJAAoACgALAAsACwAPAA8ADAAHAAsADAADAP7/AQABAPz//f/3//H/8f/0//P/7f/q/+r/5v/o/+r/6f/o/+7/7f/t//f/AQADAAAACgAPAA0AEQAVABUAFQAXABoAGgAYABgAFQAPAA8ADwAPAAwACgAFAAMABAADAAEA/P/0//X/+//1//P/9P/z//P/9/////7/+f/6//r///8BAAQABwAIAAsACwALAAsACgAMAA4ACwAOAA0ACgAMAAoACwAFAAUACwAJAAIAAAACAAMAAAACAAIA///7//z/AgAAAP////8AAAMABwAFAAIABAABAAAAAAAAAP//8//0//X/8v/t/+n/8P/p/+P/5f/m/+X/4v/i/+X/4v/g/+X/6P/p/+r/6f/q//D/8P/w//D/8P/w//D/8//0//b/+/////3/+//7/wAABwALAAgACAALAA4ADgAKAA4ADQANAAwACQAKAA0ACwAKAAgACAAKAAkACwAJAAQABAAEAAQABAAEAAMABAADAAUACwAGAAEAAwAKAAoAAwACAAUADQAKAAUABgAMAAoABQAEAAQABAAEAAkACwAKAAsABQAGAAkABQALAAoACgALAAsACQAEAAQACQAMAAcABAAHAAsADQALAAcAAQAAAAQAAwD9////BAACAPz/+//7//r/+v/6//r/9v/x/+//6v/l/+f/6P/l/+H/3//l/+L/3f/i/+j/7f/x//P/8//w//T/+v/5//b//v8AAAEAAAAAAAAA/v/6////AAACAAQABAAEAAMACQAMAA4ADQANAA4ADwAOAA4ADwARABIADwAPAA8AEAAOAAwACgAFAAUABQAEAAQA///9//z/+//+//v/+v/8//T/8P/w//P/9P/w//P/+f/7//r///8DAAMAAAAAAAUAAwAAAAEAAwABAAAABAAFAAAA+f8BAAgAAwAEAAQABQAAAPz/BAAFAAQABQAEAAkACgAEAAUABwAJAAwABQAGAAsACgALAAoACwAFAAUACwAKAAgACAAKAAoACAAIAAsACAACAP//AgAEAP//+P/5//j/+//7//j//P/5//T/8f/w/+//8P/v/+7/7v/v//D/7v/v/+//7//v/+//7v/z//P/7v/v/+//8P/2//v/9f/4//v/9v/z//H/+P/9/wIAAwAAAAIACAAFAAQACAAEAAcACQAHAAoABAAIAAgABAAKAAcABAAIAAUABAAFAAkADAALAAwACgAHAAkACwALAAkAAwD///r/+v/9//r/+v/6//n/+v/5////BQABAAAAAwAEAAIAAgAEAAMAAwADAAMAAwADAAMABAAGAAQAAgADAAcABwADAAAABAAHAAMABwAIAAcACAAHAAgACAAIAAcACAAGAAQA///5//r/+v/3//X/7//q/+v/6v/q/+7/8v/0//b/8P/y//n/+f/5//j/+/8AAAIACAAHAAcADAASABIADgAOABEAEAANAAUABwAHAAIAAQD8//r/+v/4//f/9v/3//b/9v/2//b/9v/2//b/9v/2//j/+f/5//3/BQAJAAcABwAJAAgACQAHAA0AFAAPAA4ACgAHAAgABwAHAAYAAgAAAAIABAAAAPz/9//1//b/9v/2//b/9v/2//X/9v/2//b/9v/5//v/+//5//n/+P/5/wAAAAAAAAAAAAAAAAAAAQAAAP3//P/4//n/+//7//v/+//7//v/+v/2//f/+//5//X/9v/1//X/9v/2//b/+f/6//n/+v/6//r/+f/+////+P/4//z/AAD7//n/+v/4/////v/5//r/+f/5//n/+f/5//P/8//x//H/9v/1//b/+f/7//j/+v8BAAQABgAEAAYADgAQABMAHQAdAB4AHgAfACUAHgAaAB8AHAAZABkAGgATAA4AEwARAA4ADAAIAAQABAAHAAIAAAD7//z//f/4//n/+//5//b/8f/x//L/7//u/+//7P/u//H/7f/s/+3/6f/p/+v/7v/z//P/7v/x/+7/8f/y//T/9f/v/+//8f/z//X/+f/6//f/+f/6//n/+f/3//v//v///wIAAgD7//j//P8AAAIAAwABAAMAAwADAAMAAwADAAQAAwAEAAgABgAFAAYACQAHAAQABwAJAAYAAwAEAAMABQAGAAMABAAEAAMAAwAEAAMABAADAAMAAgACAAMABgAIAAcACAAMAA8ADQAPABEAEQAQABEAEAAMAAcADAAPAA4ADAAIAAcADAANAAYAAwAEAAYABAAEAAMABAAAAPn/+v/z//L/9v/3//n/9P/w//D/8P/w//D/7f/r/+7/8P/u/+v/7P/v/+//7v/v/+//7//v/+//9P/3//r/+v/6//r/+v/6//r/+v/6//r/+//7//v/+P/5//r/+v/6//r/+f/8//z/+f/6///////8/wAAAQD///r/+//7//r/+v/7//n/+f/7//r/+v/6//r/+v/3//X/9v/7//z/9P/t//X/+v/2//j/+v/8//r/+f/6//n/+v/5/wAABQAEAAMABAAIAAgABwAKABAACgAMABMAEwATABMAGAAYABMAEwAYABkAEgARABIAEwATABEADwASABMADQAIAA0AEAAKAAgACAAIAAUABAAEAAQAAwD7//n/+v/6//n/8P/u//X/8f/u//H/9v/3/+//8P/1//b/9v/0//f/+v/4//j/+v/5//z/AAAAAAAA/P/+/wEA///6//z/AQD8//r///8DAAUABAAEAAQABAAEAAQABAAEAAMAAAADAAQABAAEAAQABAAAAAAAAwADAAAA//8AAAAA//8AAAEA/v/4////BAD///j/+/8AAP7/+f/5//3/+f/v//T/+f/4//H/8P/2//b/9P/v/+//7//v/+//9P/3//P/9P/6//f/9v/5//z/AQD8//v/AQADAAMAAQAEAAQABwAHAAgADQAQAAoACQAPAA0ACwAIAAgABAADAAQABAACAAAAAwAEAAIAAAAAAAAA/P/5//r/+v/5//r/+v/6//n/+v/6//n/+v/6//r/+/8BAAMA///9////AwAEAP7///8CAAMABAADAAgABgAEAAQABQAJAAQABAAIAAgABQADAAQABAD+//v/AwAFAP//+f/6//r///8AAAAA/P/5//v/+v/6//r/+P/6//r/+v///wIAAAAAAAAAAAD///r//P8AAAMAAQACAAMAAQD8//v/AwAEAAIAAwAEAAEAAAADAAUAAgAAAAAAAQAEAAEAAAAFAAcABAABAAAAAAAAAAAAAAD///n/+P/8/wAA///6////AAAAAPz/+v/6//r/+v///wEAAgADAAAAAwADAAAAAAAEAAQAAwADAAQABAADAAMAAwADAAMABAAFAAQAAwAEAAIAAAAAAAQAAwACAAIAAAAAAAAAAAAAAAAAAAD///r/+v/6//7//f/8/wAAAAD///r/+v/6//r//P8EAAMAAAAAAAEA///+/wMAAwAAAAEABAABAAAAAgAEAAQAAQAAAAMABAAAAPn/AAD///r/+//6//r/+v/6//r/+v/5//T/7//v//X/+//5//D/8P/5//v/9//5//r/+v/7//r/+v/6//r/+v/6//v/+//6//r///8AAPz/+v///wAAAAD///7/AAAAAAEABAACAAMABAADAAQAAwAHAAsACAAIAAgACAAIAAgABQADAAQABQAGAAUABAAGAAQABAAGAAMABwAHAAMABwAFAAMABAADAAQAAgAAAP//+v///wAAAAD8//r/+//5////AAAAAAMAAQD8//n/9//5//v/+v/6////AAAAAAAAAAD8//n/+v/6//r/+v/6//r/+v/9//3//f///wAAAAAAAAIABAAEAAQABAAEAAQABAAEAAQABgAFAAgABwADAAQABAAEAAQAAwAHAAYAAwAHAAgABQADAAIAAwACAAAAAQAFAAMAAAAAAAAAAAAAAP//+v/6//r/+v/6////AAAAAAMABAAEAAQABAAEAP//+/8BAAMAAgAAAAAAAAD8//r/+//7//v/+v/7//r/+//6//v/+f/3//v/+//7//r/AAAAAPr/+v/7//r//P8AAAEA///6//r/+//6//r/+v/6//n/+P/4//r//P/7//X/7v/v//L/7//u//P/+f/3//X/9f/2//r/+v/6//r/+v/6//r/+v/6//r/+v/6//r///8AAAAA///+/wAA///6//z/AwADAP7//v8BAAQABAADAAQABAAEAAQABgAHAAcABAAEAAQABQAIAAcABAAEAAQABwAFAAMABQAEAAQABAAEAAQABAAEAAYABAAEAAQABQAIAAQABAAEAAIAAwADAAAAAAAAAP//+v/6//j/8//0//n/+v/5//b/9v/2//j/+//0//D/+f/9//n/9f/5//v/+v/6//r/+v/6//r/+v/6//r///8AAAAA/P/5//r//v8AAP7/+f/5//r/+f/6//r/+f/+/wAA/v/6//n/AAADAAMAAgAAAP7//v8AAAAABAACAAEAAwAEAAUABgAIAAoADwANAAgACgAPAA8ACgAIAAgACgASABEADAAOAA4ACAAJAAcABgAJAAgACQAIAAUABAAEAAQAAwAAAAEABAAEAAQABAAEAAQAAwD+//7/AQACAAEAAAAAAAAAAAAAAAAA/v/6//n/+/8AAAAAAAAAAPz/+f/6//r/+v/6//r/+v/6//r/+v/6//n/+v/6//n/+f/5//r/+v/5//r/+f/5//n/+v/4//X/9f/2//P/7//v//T/9P/u//T/+P/5//v/+v/6//r/+P/6//v/+v/6//r/+v/6//r/+v/4//r/+//3//n/+v/6//v/+v/6//r/+//6//r/+f/2//n/+v///wAAAwAFAAUAAwAAAAAAAQAFAAQABQADAAAAAwAFAAMAAAADAAUABAAEAAUABAAGAAkACQAHAAQABwAJAAUABAAEAAQABAAEAAQABAAEAAQABAAEAAQABAADAAMA///6//3/+//6//v/+v/6//n///////n/+v/6//v/+v/6//r/+v////z/+f/6//z/+//6//r/+v/6//r/+v/6//r/+v/4//r/+v/6//v/+v/6//r/+v///wAAAwAFAAQABAADAAQABAAEAAUACQAHAAQABwAIAAUABAAEAAQABQABAAAAAQADAAMAAAAAAAAAAAAAAAAAAAAAAAAAAwADAAEAAwAEAAMABAADAAAAAAAAAAIAAQD///3/+v//////+v/7//r//f/6//r/+//6//r/+v/6//r/+v/6//r/+v/6//r/+v/6//r/+v/6//r/+v/6//r/+v/6//v///8BAAEA/v/8/wEABAAEAAAAAAAEAAMABAADAAQABAADAAQABAAEAAQABAAEAAQABAABAAIABQACAAAAAAAAAAAA/P/6//7/+v/6//3/+v/8/wAAAAAAAP7///8AAAIABQAEAAQABAAFAAkACAAIAAgACAAIAAUABgAJAAYABQAGAAQABwAIAAQAAwADAAUABgAFAAUAAwAEAAQAAgD9//v//P/7//z//P/8//z//P/7//z//P/7//r/+f/8//z//P/8//r//P/7//v//P/8//3//P/9//z//v8BAAIA/////wIAAgACAAIAAgACAAIAAwACAAIAAgACAAIAAgAEAAQABAAEAAMAAgADAAIAAQAAAAEAAQAAAAEAAgACAAAA/v/9//7////+//7//v/+//7//v/+//3//v/+//7//v/+//7//v/+//7////+//7/AAD/////////////AAD//////////wAAAAAAAP//AAAAAAAA/////wAAAAD//wAAAAD//////////wAA//8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',
  gravel:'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/f8AAAoAGwAHAOv/+v8bABkAIwAoAP3/+/8YAAsABQAUAB8AGQASAB4AIwAdABAAAAACABEACgD//w0AFAAQABgAHgAVAAkABQAQAA8AEgAmABsADQARAAwACgABAAYACQALABsAGgAcACMABAAHACYAEgD8/wUAGAACAOf/9f8HABoAIgD5/9v/4v/j////HAAJAPf/+P/p/9b/0v/o//v/5P/p//X/5v/6/wAA5//o//P///8PAAwA+f/1/wAA+P/q//r/CAD6//r/AAD3/wIADAADAPr/6v/m/+//4P/k/wAABgDv/+L///8TAPb/6P/1/wAACgATAAoAAgD3/9r//v8fAAkACQATABQAEQABAAEABgABAAEAAwANABQABgANACIAEwD3/wMADQD//w0AKwAtABUACAAEABMALAAnAB8AMQAmAA8ACQABABoAOQA6ACEAHQAlACMAMQAuABgAFQAdACUAGAAIAAkAEwAhABMABQAlACEAFwAVAAYAAQAKABUAGQAbABgAGgAjACUAFwAMAB8AKwAXAB0AGwADAA8AGgAZAB4AGAAUABwAKQAuACMAKAAkABYAJAAkABYAGQAfACwAGQAJACQAJQAXAB0AIAAqAC8ADwALAB4ADwARABMACQANAA4AFQAWABIAFAAMAAMADgAjABgA/P8EAAcA+P/0//z/+//o/9j/5P8EAAkA4//W/+b/7//4//r/+f/y/+P/2f/a/+L/6//m/+D/4f/d/+D/7//o/8z/y//f/9z/1v/a/8//w//F/8H/vv/O/9z/x//J/9n/zP/G/9f/zf/I/+//3P+2/9D/y/+i/7D/1//Y/8X/xf/A/83/7//p/9L/2//Y/7X/t//S/+b/4P/A/8X/6//2/+3/6//s/+j/4v/e/9j/0P/Z/+j/0f/R//X//f/q/9//+v8NAAUACQAIAPT/7P/3/wMA9P/k//H/+P8HABoAEQARABYABwAAAAoAFQAMAAwAGAASAAoAFAAfABwAGQAQAAoALABGACYAIgAyAB4ADwAxAEEAHwAqAD0ALwAtACAACgATABYAEQAUABQAGQApADAAIgAXACEALAAcABsAIgAaAB8AGwAWABYAEgAXABIACAAJAAgABwAWABkABQDt//z/CgD0//j/EAAUAAUA+P8BAP//9f8HABAADQADAOX/2P/6/wwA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7P/W/8r/+P/t/7H/vP/O/8X/t/+Y/63/4v+1/4X/pf+a/4r/sP/C/67/sv++/8v/wf+W/6//s/96/4f/kP+F/5z/p/+e/7D/vv+j/6r/3v/u/93/1//r/wEAAAAEAAAABAAfABgAAQAnACIA4f/6/wsABgARAPn/AwAsAB8ACwAAAAUAKQAkACYAQQBMAEAAQQBCADEANwA/AEQASgBVAFsATwAwACYAMwA3AFoAVQA7AFgAYAA8AEIAcwBlADQARABgAE8AQABgAHEAWQA6AAAABQBbAJYAtACdAGYAWABFAFIAbABkAGgARAAtAEwARwAtABoAJgA3ADYARAA2ACUASwBYADwASABIAC8AIgACAOH///8eAC0AQAAuABIABgAhACkAHQAmAAgA9P/o/9X/1//Q/+j/CgAMAAkAAADk/87/6/8AAPj/8v/i/9f/tv+2/+X/x/+0/+D/3f+4/6b/2//p/7b/rf/O/+L/2P/T/+T/4P/e/+f/4P/Z/+T/9//0//L/+v/r/9X/3v/u/+b/4//g/9v/5//i/+H/5//B/8P/3v/f/+f/2f/3////xv/N/+n/4f/a/83/2v/i/+n/DgAPABEA///r////BQAAAPP/9P8OAB0AEAAIABAAHQANAO7/AAATAAEABgAeAAMACwAaAAwAFgAIABoAIwAZABwAEAAUABcAAwD//wUA/f/q/+7//v8LABkACgALAB0AFgAjAC8ALwAuACUAEQADACEAIwA1AD0ADwAMAPz/BAAXAAAAGQAhAPD/8P8CAPv/AwD+//z/AAD4//H/CAAYAOT/2P/u//r/CAAAAPj/+P/x//X/+f/m/+j/8v/6/xYADADj//7/AwDc//T/6P/l/+//0//7/+z/5f8XAAcA///l/93//P/z//T/5//i//j/2P/H/+X/7v/h/87/4/8CAOT/xv/i/wsADAD1/+T/DgAUAOX/9P8BABEACgD3/xcAHQACAAQADAAmABgA+P8TACQAGwAOAB4AHgAAABAAHwALAAgAGQAqACMAFwAXAA4ADwATAC4ARAAaAP//FgA7ADwAIwAhABsAAQABAAoABAAPACIAGgAPACsANgA5AD4ALwBJAEgAIwAuACoAIQA1ADQAJwAtABoAAwAVABwAGgAZACEAKwAfAD4AKwD6/yoAOQAnADIAKABLADMAAwAvAAQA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5v/v/xcACQD6/wsADAAIACMAGAAFAAwAHwAiAO3/CQA6APH/3/8SAA0AAQADABwAJADs/73/7v8cAAoAHQBDADMAAwD8/wAA+f8KAAkA/P8TAAcA6/8cACYA/P/4//r/BAD8//n/DgADAPv/9v/1////CQAPAA0AAwD0/wUAFgD9//n/IwAPAAQAJgD2/93/BgAMAAAABAABAP//9v/4/woACQABABAAEwAAAPn/3//3/ycA6//h/yAABwD9/wsAAQALAP//+f8SAB4ADQACABQAEgD5//v/CwAGAPP/8f8XAB4A+P/v/wcAEgDg/93/HQAFANf/+/8eAAkA+P8IAAAA6v/1//3/8v/s/+//9f8DAP3/+P8CAAMA3P/G/xkAMADo/wQAEgDZ/+7/CAD/////CgAJAPj/5//3/w0A8f/k/wEACQD8/9//6v8zABoA3P/w/wcABwAHAOz/8f8aAAAA5f/9/wEAAQD//+z/9//2/+7/EQAOAPb///////r//P////b//f8TABkACgDx//j/CgD8//n/AgD6/wMACQABAAAABgALAP3/+/8YAAgA7v8CABgAGwD9/+7/CQAIAAIAGQASAAQAAwAEAAgA///2/wAADQALAPr/AAAPABIAAADv//v/AgAEAAIA/f8FAAgA8//p//z/HgARAPb/AQAEAAEAEQAKAPr/8v///w4A+f/2/wAA/v8TAB0ABwD+////9v/r//v//v/9/wUA+P/4//v/9/8CAPr/7v/7//f///8JAPj/8//3/wAABwD7//v/CAASAAAA8//2//H/+P/0//j/DwD+/+7/BAABAPT/+v/0//3/BAD///n/+/8CAAIA/P/8//f/9v/8/wQA+f/u/wUACgDu/+//CAACAOr//v8YAAMA4//8/xgA6v/T//L/BwAHAAkA9v/w/wYAAgD7//f/+f8BAPz/8v8IAAwA//8DAPr/9//w/+n/AwAQAA4ABAD9//7/BQAMAPj/5//6/woAAAD5/wAADAD//+b/9f8DAPr/BgADAPL/BwALAOj/8f8LAP///P8IAAIA/P/9/wQA/f/t//7////y/wAADAD7//n/AgD9////AgAGAAEA+v/9/wEA+//6/wYAAwAFAAsAAgD//wwABgD5/wAA7//4/xIA//8DABUACQANAAkA7//y/wIACgAQAP7/9f8DAPv/6//2/wcACwABAAQAEwASAPb/7f8BAP7/AQAOAAAACgALAPf/BgAIAPr/DgANAPP/8f/9/wgA///1/woACAD9/wgA///y/wgACQD1/wAABQACAAUA+f/u//3/BAD//wEAAAADAAcAAAAAAAQA9P/q/wQABAD7/wwACQDt//P/DQAGAPD/9f/6//T//f8CAAEA/P8DAAQA/v8BAAEA//8BAP//+P8BAAIA9////wUABAADAAgABgD0//3/CwAAAPz/DgAKAPr////9//P//v8HAPf//v8MAAEA9P/+/w0A+//2/wsAAAD0//r/AAAHAAwADAD9//X/9v/y//z/CwAAAP//FwAAAOX///8VAA0A+f/+/wkADQABAPf/BQANAAMA+v8CAAcABQAHAAMAAAABAAAA/v8EABQAEQACAPn/9v/9/wsAEAAJAAcADQAEAOn/+P8OAAAA7v/5/w0ABQD8/w0ACQD5////AgD9//j/+/8EAAcA+v8DAAkA8f/z/wAA/P8BAAAA/v/9//r/BgAHAPf/+f8CAP7//f8BAP7//f8CAPb/8//7//z/+f/2////AAD4//X/+v/4//3/CAADAPf/9P8AAAAAAQD4/+7/AAABAPH/9/8GAAYA+f/6/wUA+//6//3/+f8FAAsAAAD6/wAA+//2/wQABADz//P//v8EAAAA9v/3//z/AAD8////CwADAPH//v8KAAAA+//+/wAA+//5/////f/1//T/+v/7//z/AwAIAPz/9P8IAP3/7f///wkA///z//r/AAAAAPv/9//8/wEA+//0//n/AgD8//j/BQAIAPr//v8EAPr/9P/5/wAA/P/7//z//P/9//X/+P8BAPP/8v8AAPz/8v/7/wYAAQDu//H/BwAIAP//9v/1//v/+//z//H/AQABAPr//f8AAPv/8v/7/wAAAgABAPz///////j///8BAPf//v8HAAEA9P/9/wcA/P/5/wAA+v/5/woACAD7//v/BAAJAAQA//8AAAIA///0//r/CAAAAPb/BQAKAO3/7v8HAAcAAAACAAUAAQD8//7/AAAAAP7/AAD///n/AQADAP7/+P///wcAAwAAAAYACAABAPz///8CAAQACAD///v/AAD6//7/AAD9/wIABQD9//r//v/+/wMAAwD7//z/AwAFAA4ACgAAAPr/8v/4/wMABQACAP//8////wkA///9////AwACAAAAAgD6//7/DQAFAP7////9//3/9f/x//v/AwACAP7/AQABAPz/+f/+/wEAAAAAAP7///8IAAgAAAAAAPz/9f/9/wgACwAEAPv/AAAGAAAA+v8AAAcACAAJAAIA+v/+/w0ACQD0//T/AwAGAAEAAAAAAAIABwAIAAAABQAMAAcAAQAEAAsABgD+////CQAMAAQAAwAIAAYA/f/t//X/DQAdABUAAgD7//7/CAAMAAQAAgAGAAkACQADAP3//P8MAA8AAAD8//v/AwAPAA4ACgAAAPf///8KAAoACQAFAAcACwAGAP//8v/+/xIADAABAP3/AAAEAAYACQAFAAQAAgD+/wAAAwAGAAUAAwD9//b//P8DAAUABAD///r//v/+////+//2////AgD8/wEA/f/y//X//f/+//z/AAD8//H/7P/z//j/9//5//X/6v/y////+v/2//P/9P/x/+3/9f/2//r/9v/x//j/8v/r/+7/9v/4//H/7//1//X/9f/x//L//P/9//H/8P/7//v/9v/0//D/7//4////+v/t//r/CgD6/+//8//v//b/AgAEAPv/8P/0//7/AAAAAPz/9P/0//z/+f/+//z/9//7//f/9v/2//f/+//9//n/+/////7/+f/6/wAAAAD1//f/BQAAAPj//P/8//z/AQAEAPr/+P/+////AwD+//v/AQAMAAgA/f/9//7//P///wYACwAFAAAAAgAAAP//AgAJAAkA///+/wwADgAIAAUABQAGAAAA+f8AAAoAAwD8/wkAFAAEAPz/AgAGAAMAAgANAA0AAgAAAAMACAAIAAAABwAPAAYAAQADAAUABgALAAcAAgADAAIABwAJAAMAAwAKAA8ABwAAAAQACAABAAAAAgAGAAYABAAIAAwADAAGAAIABAAEAAoADAAAAP7/BAAHAAgABwAIAAMA/v8HABIABwD8/wYACwAHAAgADgAQAAMA//8HAAwACQACAPn/AgAYAAoA+/8CAAcABAAAAAUACAACAAkABgD5//r/AAAFAAgABQACAAAA+//+/wkAAADz/wMACQAAAPr//P8AAAMACwAKAP///v/+//f/AQAGAP7//f8EAAsABAD5//z/BQAEAAAAAAD7//3/AAAAAAAAAgADAAMA/f/5/wIABAABAAMABAADAAEAAgAFAAAA9P/7/wAA//8AAAEABQAFAPr//v8EAPr//f8LAAYA+v/4////AAD+/woADAAAAP///f/x/+7//f8NAB4ADwDd/9f/+f8EABQAGwAAAOL/6P//////BQASAAAA7f/j/8//3f8MABcAAAD//w0AGgAdAAUA5f/s//z/+f/6/////f8DAAYABAAAAP3/9v/q//f/BQAGAAkADwALAP3/9P/z//7/BwACAP//AAAGAAsABwAAAAEABQD///3//v8EAAgABQAGAAQABgAKAP7//P8HAAUAAAAAAPn/8//+/wEA//8AAAAA9//v//3/AAD1//f/+f/1/+n/7f/3//j/8v/x//7/+//x//X/9P/s/+3/9P/1//P/9v/4//z//v/6//j/+f/5//X/8f/2/wAA///8/wEABAABAAAA//8AAAAA/f/9//7/AAAAAAIACAACAPv/AgAKAAIA/f8DAAMAAAAAAAEABQAEAAQAAAD//wcABwD+/wAACQAGAAAABAAFAAQACAAFAPz//v8FAAYABQAGAAYABAAJAA4ABgD+/wQACwAGAAAAAgAIAAYABQAJAAYAAgAEAAQAAwAFAAQAAwAFAAUABAAEAAIAAAADAAIA//8AAAAAAgAAAP//BAAGAAMABQAJAAUA///+/wEA+//4/wEACAAHAAEAAAD///7/AQAAAAAAAAD9//7/AAAAAAYABwAFAAMAAAD///7/+////wQABgAAAAAAAAAAAAAABgAGAP7/9////wAA/v8FAAIA/f8FAAYA/v/8/wAAAwADAAMABwAFAPz//P8BAAQABAABAAcABwD//wAAAQADAAcAAQD5////BQABAAQABQAAAAAAAgABAAAAAAABAAcABwD///r//f8BAP7//f8CAP7/AAAGAAUABQADAAEA/P/8/wMAAwABAAIAAwACAP7/+////wEAAQD+//7/AQACAP//AQAFAAEA/v/8//3///8BAAAAAAAAAP7/AAAAAAAAAAD///v//v8CAAMAAQAAAAAAAAABAAIAAAAAAAMAAAD9/wAAAAD///z/+v/8/wAAAgADAAIAAgAFAAIA/v8BAAIA/f/7/wAAAwAAAAAAAgAAAP7///8AAP//AAACAAMAAgABAAMAAwACAAAA/P/+/wQAAgAAAAMABAAAAPv//P///wAAAgABAAAAAgD9//r/AgAKAAsAAQDy/+//+v8DAAgABgAAAPn/9f/8/wQABgACAP///v8AAP7//P8CAAIAAQACAAAA//8AAP////8AAP//AQADAAAA+//5/wAAAwABAAIAAwD///7/AQACAAMABQADAAEA//8BAAcABwAHAAcAAgABAAIABAADAAEAAwADAAUABAABAAEAAQD+//n/+/8AAP3/+v8AAAAA/f/9//3/+v/3//n//P/7//r//f/8//z//P/8//r/+P/2//f//P/9//7//P/5//v//P/9//3//v/8//r/+//+////AAD///7//v8AAAEA/f/6//3/AAAAAAAA/f/+/wAAAQAAAAEA///+/wEA///9/wMABQD9/wIAEgAEAOb/6/8GAAoABgAFAAIAAAABAAAA//8AAAEAAQAGAAQA//8CAAUAAgAEAAcAAAD+/wMABQAEAAoACwAEAAAABAAEAAMAAwAEAAkACQAEAAUABQABAAEABQAFAAMABQAGAAIA/v8AAAYACwAIAAMAAwADAAEAAwACAAAABQALAAUA/v/9/wAAAwAFAAQAAwACAAIAAQADAAYAAgAAAAEAAwADAAMAAQD/////AQAAAAAAAgACAAAAAQABAAAAAwAFAAAA/v8AAAMAAwABAAAA//8AAAAA////////AAAEAAIA//////7//v8AAAIAAAAAAAAAAAAAAAAA///9////AQAAAP3//v8AAAAAAAD+////AAD///3///////3///8AAAAA///9//7//v/9//7//v/+//7/AAAAAP///P/+/wAA/f/8/wAAAAD/////AAD///z//f////z//P8AAP///f///wAA///9//v//f/9//3//f/9//7/AAAAAPz//P/+/////v/8//3//f/9//7/AAD+//3/AAD///7//v///wAAAQAAAP///v/9//7//////wEAAQAAAP////8AAAAA/v/+/////v///wEAAQAAAP////8AAAAAAAAAAP////8BAAAAAAAAAAAAAAAAAAIAAgAAAAAAAQACAAAAAAADAAMAAQABAAIAAAD//wEAAwABAAAAAQACAAEAAAAAAAAAAAABAAEAAAAAAAAAAAAAAAEAAQABAAAAAAAAAAEAAgABAAAAAAAAAAIAAgACAAIAAAAAAAAAAQADAAEAAAAAAAEAAQAAAAAA//8AAAEAAQAAAAAAAAAAAAEAAQAAAAAAAAAAAAEAAQAAAAAAAAAAAAAAAQAAAAAAAQABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAP//AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=',
};

;
// Action effects only.
(function(W){
  W.sound=function(){
    const Audio=window.AudioContext||window.webkitAudioContext;
    const buffers={};
    let ctx,master,paused=false,away=false,volume=.6;
    let stride=0,side=1,swam=false,walkIndex=0;
    const enabled=()=>!paused&&!away&&!document.hidden&&volume>0;
    function sync(){
      if(!ctx)return;
      master.gain.setTargetAtTime(volume,ctx.currentTime,.012);
      if(enabled())ctx.resume().catch(()=>{});
      else ctx.suspend().catch(()=>{});
    }
    function unlock(){
      if(!Audio||!enabled()||ctx?.state==='running')return;
      if(!ctx){
        try{ctx=new Audio()}catch{return}
        master=ctx.createGain();
        master.gain.value=volume;
        const limiter=ctx.createDynamicsCompressor();
        limiter.threshold.value=-7;
        limiter.ratio.value=8;
        limiter.knee.value=6;
        master.connect(limiter).connect(ctx.destination);
      }
      sync();
    }
    for(const type of ['pointerdown','touchend','keydown'])addEventListener(type,unlock,true);
    addEventListener('blur',()=>{away=true;sync()});
    addEventListener('focus',()=>{away=false;sync()});
    document.addEventListener('visibilitychange',sync);
    function sample(name){
      if(!buffers[name]){
        // Embedded samples avoid network requests, even on a file:// launch.
        const bytes=atob(W.samples[name]),b=ctx.createBuffer(1,bytes.length/2,24000);
        const data=b.getChannelData(0);
        for(let i=0;i<data.length;i++){
          const v=bytes.charCodeAt(i*2)+256*bytes.charCodeAt(i*2+1);
          data[i]=(v>=32768?v-65536:v)/32768;
        }
        buffers[name]=b;
      }
      return buffers[name];
    }
    function play(name,level,rate=1,delay=0){
      if(!ctx||!enabled())return;
      const source=ctx.createBufferSource(),gain=ctx.createGain();
      source.buffer=sample(name);
      source.playbackRate.value=rate;
      gain.gain.value=level;
      source.connect(gain).connect(master);
      source.start(ctx.currentTime+delay);
    }
    function move(distance,swimming,wet,sprint,small,hardGround=false){
      if(swimming!==swam){
        if(swimming)play('splash1',.54,.86);
        swam=swimming;
        stride=0;
      }
      if(!distance){stride=0;return}
      stride-=distance;
      if(stride>0)return;
      stride+=swimming?2.1:sprint?1.84:small?1.08:1.42;
      side=3-side;
      const pitch=(side===1?.97:1.04)*(small?1.22:1);
      if(swimming)play('splash'+side,.28,pitch);
      else if(!wet&&!sprint){
        // Vary the contact sound without drawing from the world's seed.
        walkIndex=(walkIndex+1+Math.floor(Math.random()*4))%5;
        play((hardGround?'concrete':'grass')+walkIndex,small?.05:.0575,pitch*.92);
      }else play((wet?'wet':'step')+side,sprint?(small?.05:.11):(small?.05:.0575),pitch);
    }
    return {
      setVolume(value){volume=value;sync()},
      pause(value){paused=value;sync()},
      move,
      jump(){play('step1',.25,1.32)},
      land(speed,water){if(speed>2)play(water?'splash1':'step2',Math.min(.64,.18+speed*.035),.78)},
      pickup(rock){play(rock?'gravel':'pop',.32,rock?1.26:1.44)},
      bite(fruit){
        play('crumple',fruit?.35:.2,fruit?1.65:1.19);
        play('wet1',.15,1.47,.065);
      },
      chop(hits){
        if(!hits)return;
        play(hits%2===0?'hit2':'hit1',.53,hits===10?.78:.96);
        if(hits===10){
          play('snap',.43,.74,.18);
          play('hit2',.61,.44,1.03);
          play('crumple',.37,.53,1.06);
        }
      },
      mine(done){play('gravel',.42,.88);play('metal',.21,done?1.46:.86);if(done)play('pop',.28,1.3,.09)},
      craft(){play('hit1',.35,1.27);play('metal',.19,1.36,.12)},
      slash(hit){play(hit?'wet2':'crumple',.3,hit?.7:1.55)},
      crash(){play('impact',.75,.62);play('metal',.54,.82,.04);play('gravel',.45,.68,.26)}
    };
  };
})(Enoch);

;
(function(W){
  const T=THREE;
  W.campModel=function(type){
    const model=new T.Group(),b=W.sceneryBatch(),warm=W.sceneryBatch();
    model.name=type==='bed'?'Bed':'Stone stove';
    if(type==='bed'){
      for(const s of [-1,1]){
        for(const t of [-1,1])b.box(0x864225,s*1.034,s===-1?.435:.29,t*.556,.148,s===-1?.87:.58,.148);
        b.box(0xb06c39,0,.274,s*.54,2.19,.185,.115);
      }
      b.box(0x9d5926,-1.04,.611,0,.101,.385,1.062);
      b.box(0xe6c991,0,.408,0,2.01,.207,1.07);
      b.box(0x256568,.264,.507,0,1.5,.19,1.14);
      for(const x of [-.37,.812,.914])b.box(0xe8b757,x,.51,0,.046,.206,1.155);
      b.box(0x458887,-.426,.524,0,.199,.213,1.15);
      b.add(new T.SphereGeometry(1,12,7).scale(.256,.13,.49),0xffefc7,-.736,.548,0);
    }else{
      const dark=0x2d303a;
      b.box(dark,0,.5,0,1.18,.963,.93);
      for(let row=0;row<4;row++){
        for(const s of [-1,1]){
          b.box(row%2?0x798691:0x899097,s*.501,.146+.245*row,0,.253,.231,1.043);
          if(!row||row===3)b.box(row?0x9ba6a4:0x686e78,s*.19,.146+.245*row,.452,.365,.231,.164);
        }
      }
      b.box(0x1b1b22,0,.503,.493,.746,.492,.05);
      for(let i=-1;i<=1;i++){
        b.box(0x703419,0,.325,.572+i*.026,.583,.088,.081,0,0,i*.172);
        warm.add(new T.ConeGeometry(.142,i?.279:.387,7),i?0xff8b27:0xffcf56,i*.181,.52,.56,0,0,.18*i);
      }
      b.box(dark,0,.993,0,1.37,.087,1.157);
      b.add(new T.CylinderGeometry(.33,.26,.239,12),0x464556,-.095,1.15,.11);
      b.add(new T.CylinderGeometry(.299,.29,.027,12),0xc28747,-.095,1.275,.11);
      b.add(new T.CylinderGeometry(.118,.118,.92,10),dark,.433,1.453,-.328);
      b.add(new T.CylinderGeometry(.154,.152,.075,10),0x555363,.433,1.872,-.328);
      warm.build(model,'Fire',false).visible=false;
    }
    b.build(model,model.name+' frame');
    return model;
  };
})(Enoch);

;
(function(W){
  const T=THREE,{sin,cos,hypot,PI}=Math;
  const health=[12,24,6];
  const species=['Sheep','Cow','Hen'],actions=['Gather wool','Milk cow'];
  function model(kind){
    const root=new T.Group(),b=W.sceneryBatch(),face=W.sceneryBatch();
    const cow=kind===1,hen=kind===2,ivory=0xfff4d9,dark=0x30272b,pink=0xf79c89;
    root.name=species[kind];
    function oval(batch,color,x,y,z,w,h,d,tilt=0){
      batch.add(new T.IcosahedronGeometry(1,1).scale(w,h,d),color,x,y,z,tilt);
    }
    if(hen){
      oval(b,0xbb5529,0,.44,0,.28,.26,.38);
      for(let i=-1;i<=1;i++)oval(b,0x413535,.068*i,.6,.29,.076,.23,.08,.69);
      for(const s of [-1,1])oval(b,0xd17733,s*.209,.45,.046,.106,.17,.26,.28);
      oval(face,0xf2b053,0,.04,0,.151,.235,.155,.25);
      oval(face,0xf3bc68,0,.201,-.07,.148,.15,.157);
      for(let i=0;i<3;i++)oval(face,0xd52e24,0,.337,-.158+.072*i,.04,.078-i*.009,.055);
      oval(face,0xc6382a,0,.099,-.204,.04,.068,.041);
      face.add(new T.ConeGeometry(.066,.16,5),0xffba16,0,.178,-.27,-PI/2);
    }else if(cow){
      oval(b,ivory,0,1,0,.524,.52,1.023);
      oval(b,pink,0,.61,.51,.269,.247,.277);
      for(const s of [-1,1]){
        oval(b,dark,.384*s,1.15,-.28,.164,.35,.35);
        oval(b,dark,.34*s,.98,.5,.166,.265,.253);
        oval(b,dark,.337*s,1.28,.246,.145,.168,.177);
        face.add(new T.ConeGeometry(.067,.248,6),0xf0cc8b,s*.249,.291,-.061,0,0,-s*.53);
      }
      oval(b,dark,0,1.422,-.226,.368,.118,.414);
      b.box(0xc6b7a2,0,.92,.997,.063,.736,.068,-.18);
      oval(b,dark,0,.557,1.06,.079,.152,.071);
      oval(face,dark,0,0,0,.313,.359,.348);
      oval(face,ivory,0,.055,-.267,.087,.257,.098);
      oval(face,pink,0,-.167,-.326,.286,.155,.176);
      for(const s of [-1,1])oval(face,0x633335,s*.124,-.145,-.474,.048,.034,.023);
    }else{
      oval(b,ivory,0,.72,0,.407,.43,.665);
      for(let j=-1;j<=1;j++)for(let i=0;i<9;i++){
        const a=i*PI*2/9+j*.25;
        b.add(new T.DodecahedronGeometry(.219),i%2?ivory:0xf6e5c3,.259*sin(a),.722+.246*cos(a),j*.331);
      }
      oval(b,ivory,0,.82,.595,.13,.16,.142);
      oval(face,0x584443,0,-.055,-.082,.239,.263,.268);
      oval(face,0x342828,0,-.175,-.259,.156,.101,.119);
      for(let i=-1;i<=1;i++)face.add(new T.DodecahedronGeometry(.152),ivory,.125*i,.152,-.058);
    }
    for(const s of [-1,1]){
      if(!hen)oval(face,dark,s*(cow?.339:.253),.086,0,.151,.069,.089);
      const x=s*(hen?.117:cow?.19:.143),y=hen?.222:.021,z=hen?-.157:cow?-.251:-.269;
      oval(face,hen?dark:ivory,x,y,z,.053,.053,.052);
      if(!hen)oval(face,0x171518,x,y,z-.031,.037,.04,.034);
      oval(face,0xffffff,x+.011,y+.018,z-(hen?.045:.063),.012,.012,.012);
    }
    b.build(root,'Coat');
    const head=face.build(root,'Grazing');
    head.position.set(0,hen?.542:cow?1.255:.841,hen?-.238:cow?-.883:-.58);
    const upper=hen?.34:cow?.775:.522,w=hen?.039:cow?.15:.092;
    for(const sign of [-1,1]){
      const legs=W.sceneryBatch();
      for(const side of hen?[sign]:[-1,1]){
        const x=side*(hen?.103:cow?.294:.22),z=hen?0:side*sign*(cow?.582:.345);
        legs.box(hen?0xffad1b:cow?ivory:dark,x,-upper*.44,z,w,upper*.88,w);
        legs.box(hen?0xffad1b:0x29232a,x,-upper*.923,z-.023,w*1.1,upper*.154,w+.071);
      }
      const leg=legs.build(root,sign>0?'Stride A':'Stride B');
      leg.position.y=upper;
    }
    return root;
  }
  W.farm=function(scene,forest,work,caves,sound){
    const herd=[],rng=W.random(Math.floor(W.worldRoll()*4294967296));
    let follower=null,heldLead=null;
    const rope=new T.InstancedMesh(new T.CylinderGeometry(.024,.024,1,6),new T.MeshLambertMaterial({color:0xc6d377}),12);
    rope.name='Animal lead';rope.frustumCulled=false;rope.visible=false;scene.add(rope);
    const start=new T.Vector3(),end=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),direction=new T.Vector3();
    const up=new T.Vector3(0,1,0),link=new T.Object3D();
    function release(){
      if(follower){
        follower.x=follower.root.position.x;follower.z=follower.root.position.z;
        follower.next=0;
      }
      follower=heldLead=null;rope.visible=false;
    }
    function drawLead(gear,p){
      if(!follower)return;
      if(gear)gear.getWorldPosition(start);
      else {start.copy(p);start.y+=.8}
      const {root,head}=follower;
      end.copy(head.position);end.z*=.8;root.localToWorld(end);
      const slack=Math.max(.025,.37-.085*start.distanceTo(end));
      a.copy(start);
      for(let i=0;i<rope.count;i++){
        const t=(i+1)/rope.count;
        b.lerpVectors(start,end,t);b.y-=4*t*(1-t)*slack;
        direction.subVectors(b,a);
        link.position.lerpVectors(a,b,.5);link.scale.y=direction.length()+.009;
        link.quaternion.setFromUnitVectors(up,direction.normalize());link.updateMatrix();
        rope.setMatrixAt(i,link.matrix);a.copy(b);
      }
      rope.visible=true;rope.instanceMatrix.needsUpdate=true;
    }
    const eggs=[],shell=W.sceneryBatch(),template=new T.Group();
    template.name='Egg';
    const shape=new T.SphereGeometry(1,14,10),points=shape.attributes.position;
    for(let i=0;i<points.count;i++){
      const y=points.getY(i),r=.132*(1-.19*y);
      points.setXYZ(i,points.getX(i)*r,y*.176,points.getZ(i)*r);
    }
    shell.add(shape,0xfff4d5,0,0,0);
    for(let i=0;i<16;i++){
      const h=.8*sin(i*3.64),r=.132*(1-.19*h)*Math.sqrt(1-h*h);
      shell.add(new T.IcosahedronGeometry(.009+.004*(i%2),0),0xc78b55,r*sin(i*2.4),h*.176,r*cos(i*2.4));
    }
    shell.build(template,'Speckled shell');
    function lay(hen,now){
      const {position:pt,rotation}=hen.root;
      const mesh=template.clone(),x=pt.x+.48*sin(rotation.y),z=pt.z+.48*cos(rotation.y);
      const free=W.ground(x,z)===0&&!forest.blocked(x,0,z,.15)&&!work.blocked(x,.4,z,.15)&&!caves.blocked(x,.45,z,.15,false);
      mesh.position.set(free?x:pt.x,.42,free?z:pt.z);
      mesh.rotation.z=.24;scene.add(mesh);
      eggs.push({mesh,born:now});
      hen.ready=now+60;
    }
    const models=species.map((_,i)=>model(i));
    const clear=(x,z)=>W.ground(x,z)===0&&!forest.blocked(x,0,z,1.5)&&
      !work.blocked(x,.4,z,1.15)&&!caves.blocked(x,.45,z,1.3,false);
    function add(kind,x,z,placed=false){
      const root=models[kind].clone();
      root.position.set(x,0,z);root.rotation.y=PI+2*rng()-1;
      root.scale.setScalar(.93+.13*rng());scene.add(root);
      herd.push({root,x,z,kind,placed,hp:health[kind],respawn:0,ready:0,next:0,phase:rng()*6,stride:0,
        head:root.children[1],left:root.children[2],right:root.children[3]});
    }
    function occupied(x,z){
      return herd.some(a=>a.hp&&hypot(a.root.position.x-x,a.root.position.z-z)<1.9);
    }
    // Keep one of each within a short walk. The rest wander in small groups.
    const center=rng()*1.2-.6;
    for(let i=0;i<27;i++){
      const kind=i%3;
      for(let j=0;j<120;j++){
        const a=i<3&&j<10?center+(kind-1)*.63+.21*rng():2*PI*rng();
        const r=i<3?19+6*rng():35+310*rng();
        const x=W.spawn.x+r*sin(a),z=W.spawn.z-r*cos(a);
        if(!clear(x,z)||herd.some(h=>hypot(x-h.x,z-h.z)<5))continue;
        add(kind,x,z);
        break;
      }
    }
    function loseAnimal(animal,now){
      if(animal===follower)release();
      animal.root.visible=false;animal.respawn=now+180;
      animal.panic=0;animal.next=0;
      if(animal.placed){animal.root.removeFromParent();herd.splice(herd.indexOf(animal),1)}
    }
    function nearestSheep(p,range){
      let sheep=null;
      for(const a of herd){
        if(a.kind!==0||!a.hp)continue;
        const d=p.distanceTo(a.root.position);
        if(d<range){range=d;sheep=a}
      }
      return sheep;
    }
    function chase(sheep,dog,now,bite){
      const pt=sheep.root.position;
      sheep.escape=Math.atan2(dog.x-pt.x,dog.z-pt.z);
      sheep.panic=now+.6;
      if(!bite)return false;
      sheep.hp=Math.max(0,sheep.hp-4);
      sheep.recoil=now+.23;sound.slash(true);
      if(sheep.hp)return false;
      // Dogs eat the entire sheep. Only a player's kill earns materials.
      loseAnimal(sheep,now);
      return true;
    }
    function strike(p,yaw,item,now){
      const damage=item.kind==='rock'?4:item.type==='axe'?7+3*item.tier:
        item.type==='sword'?[12,20,32,48][item.tier]:0;
      if(!damage)return false;
      let target=null,best=2.65;
      for(const animal of herd){
        if(!animal.hp)continue;
        const pos=animal.root.position,dx=p.x-pos.x,dz=p.z-pos.z;
        const d=hypot(dx,dz,p.y);
        if(d<best&&dx*sin(yaw)+dz*cos(yaw)>=.56*d){best=d;target=animal}
      }
      if(!target)return false;
      target.hp=Math.max(0,target.hp-damage);
      sound.slash(true);
      if(target.hp){
        target.recoil=now+.23;
        work.message(species[target.kind]+'  ·  '+target.hp+' HP');
      }else{
        loseAnimal(target,now);
        work.harvest(target.kind);
      }
      return true;
    }
    function update(p,now,dt,held){
      const lead=held?.type==='lead'?held:null;
      if(follower&&(lead!==heldLead||follower.root.position.distanceTo(p)>10))release();
      let closest=null,best=lead?2.85:2.45;
      for(const animal of herd){
        const {root,head,left,right,x,z,kind}=animal,pt=root.position;
        if(!animal.hp){
          if(now<animal.respawn)continue;
          if(clear(x,z))pt.set(x,0,z);
          animal.hp=health[kind];animal.ready=now;
        }
        if(kind===2&&now>=animal.ready)lay(animal,now);
        root.rotation.z=animal.recoil>now?.18*sin((animal.recoil-now)*PI/.23):0;
        const d=pt.distanceTo(p);
        root.visible=d<145;
        if(!root.visible)continue;
        const led=animal===follower,flee=!led&&animal.panic>now;
        if(led)animal.turn=Math.atan2(pt.x-p.x,pt.z-p.z);
        else if(flee){animal.turn=animal.escape;animal.next=0}
        else if(now>=animal.next){
          animal.next=now+2+rng()*4;
          animal.walk=rng()>.41;
          animal.turn=hypot(pt.x-x,pt.z-z)>5?Math.atan2(pt.x-x,pt.z-z):rng()*2*PI;
        }
        let moving=led?d>1.46:flee||(animal.walk&&d>2.65&&d<78);
        if(moving){
          const diff=animal.turn-root.rotation.y;
          root.rotation.y+=Math.atan2(sin(diff),cos(diff))*Math.min(1,dt*(led||flee?10:2.6));
          const travel=led?Math.min(dt*9,Math.max(0,hypot(pt.x-p.x,pt.z-p.z)-1.46)):dt*(flee?2.45:kind===2?.59:.83);
          const angle=led||flee?animal.turn:root.rotation.y;
          // Substeps keep even sprinting animals on the correct side of a fence.
          const radius=[.41,.51,.24][kind];
          const walkable=(x,z)=>W.ground(x,z)===0&&!forest.blocked(x,0,z,radius)&&
            !work.blocked(x,.4,z,radius)&&!caves.blocked(x,.45,z,radius,false);
          let moved=0;
          for(let left=travel;left>0;left-=.12){
            const ds=Math.min(.12,left);
            const nx=pt.x-ds*sin(angle),nz=pt.z-ds*cos(angle);
            if(!walkable(nx,nz)){
              if(walkable(nx,pt.z))pt.x=nx;
              else if(walkable(pt.x,nz))pt.z=nz;
              else break;
            }else pt.set(nx,0,nz);
            moved+=ds;
          }
          moving=moved>.0001;
          animal.stride+=moved*(kind===2?13:6);
          if(!moving&&!led){animal.turn+=PI;animal.walk=false}
        }
        const beat=now*(kind===2?4:1.7)+animal.phase;
        head.rotation.x=moving?.08*sin(animal.stride):-.13-.68*Math.max(0,sin(beat));
        left.rotation.x=moving?.34*sin(animal.stride):0;right.rotation.x=-left.rotation.x;
        if(lead){
          if(d<best&&(!follower||led)){
            best=d;
            closest={x:pt.x,y:head.position.y+.33,z:pt.z,lead,
              label:(led?'Unlead ':'Lead ')+species[kind].toLowerCase(),harvest(){
                if(led)release();
                else if(!follower&&animal.hp){follower=animal;heldLead=lead}
                sound.pickup(false);
              }};
          }
        }else if(kind!==2&&d<best&&now>=animal.ready){
          best=d;
          closest={x:pt.x,y:head.position.y+.33,z:pt.z,label:actions[kind],harvest(){
            if(!animal.hp||now<animal.ready)return;
            animal.ready=now+60;work.collect(5+kind,1);sound.pickup(false);
          }};
        }
      }
      for(let i=eggs.length-1;i>=0;i--){
        const egg=eggs[i],{mesh,born}=egg,pt=mesh.position,age=now-born;
        // Keep five minutes of uncollected eggs without tying them to a living hen.
        if(age>=300){mesh.removeFromParent();eggs.splice(i,1);continue}
        pt.y=Math.max(.174,.42-4.905*age*age);
        const d=pt.distanceTo(p);
        mesh.visible=d<55;
        if(d>=best||age<.23||closest?.lead)continue;
        best=d;
        closest={x:pt.x,y:.4,z:pt.z,label:'Pick up egg',harvest(){
          const index=eggs.indexOf(egg);
          if(index<0)return;
          mesh.removeFromParent();eggs.splice(index,1);
          work.collect(7,1);sound.pickup(false);
        }};
      }
      return closest;
    }
    return {update,strike,release,drawLead,occupied,nearestSheep,chase,get leading(){return !!follower},
      get placed(){return herd.filter(a=>a.placed).length},
      spawn(kind,x,z){
        if(W.mode!=='god'||!models[kind]||!clear(x,z)||occupied(x,z))return false;
        add(kind,x,z,true);return true;
      }};
  };
})(Enoch);

;
// A lean, patchy coat, torn ears and amber eyes distinguish the night hunters.
(function(W){
  const T=THREE,{sin,cos,PI}=Math;
  const ash=0x485055,fur=0x30333d,moss=0x87a762,cream=0xd4d1aa,ink=0x161b23;
  function oval(b,c,x,y,z,w,h,d,pitch=0){
    b.add(new T.IcosahedronGeometry(1,1).scale(w,h,d),c,x,y,z,pitch);
  }
  W.hound=function(){
    const root=new T.Group(),coat=W.sceneryBatch(),head=W.sceneryBatch();
    root.name='Zombie dog';
    oval(coat,ash,0,0,0,.25,.266,.59);
    oval(coat,fur,0,.14,0,.224,.18,.514);
    oval(coat,ash,0,.044,-.331,.263,.336,.28);
    oval(coat,cream,0,.035,-.439,.19,.307,.2,-.5);
    oval(coat,fur,0,.21,-.405,.256,.344,.251,-.54);
    oval(coat,moss,.128,.134,.268,.14,.148,.137);
    oval(coat,moss,-.154,.041,-.282,.143,.161,.176);
    for(const s of [-1,1]){
      for(let k=0;k<3;k++){
        coat.box(cream,.236*s,.003,-.15+.089*k,.036,.181-k*.021,.033,-.29);
        coat.add(new T.ConeGeometry(.084,.246,4),ash,.159*s,.046+.063*k,-.422-.051*k,2.67);
      }
      oval(head,fur,s*.152,-.037,-.044,.127,.133,.172);
      const h=s===1?.334:.246;
      head.add(new T.ConeGeometry(.145,h,4),ash,.166*s,.152+h*.38,0,.18,.76,-s*.28);
      head.add(new T.ConeGeometry(.087,h*.7,4),0x807471,.175*s,.152+h*.34,-.052,.18,.76,-s*.28);
      oval(head,ink,s*.124,.043,-.182,.08,.053,.042);
      head.box(fur,s*.12,.095,-.174,.166,.052,.074,0,-.18*s,.25*s);
      head.add(new T.ConeGeometry(.028,.077,5),0xfff0c3,.091*s,-.137,-.332,PI);
    }
    oval(head,ash,0,.018,0,.238,.226,.248);
    oval(head,moss,-.059,.15,-.091,.094,.092,.086);
    oval(head,cream,0,-.046,-.253,.132,.102,.185);
    oval(head,ink,0,-.023,-.415,.089,.062,.059);
    const body=coat.build(root,'Bristled coat');
    const muzzle=head.build(body,'Muzzle');muzzle.position.set(0,.29,-.579);
    const eyes=W.sceneryBatch(),jaw=W.sceneryBatch(),tail=W.sceneryBatch();
    for(const s of [-1,1])eyes.box(0xffad27,s*.123,.039,-.221,.076,.031,.023,0,-.28*s,.19*s);
    eyes.build(muzzle,'Ember eyes',false);
    oval(jaw,fur,0,0,-.102,.109,.061,.156);
    oval(jaw,0xad5b64,0,.022,-.14,.082,.039,.125);
    jaw.build(muzzle,'Jaw').position.set(0,-.156,-.127);
    oval(tail,fur,0,0,.209,.103,.109,.296);
    oval(tail,moss,0,.017,.435,.072,.076,.144,-.18);
    tail.build(body,'Tail').position.set(0,.105,.398);
    for(const z of [-.335,.33])for(const s of [-1,1]){
      const leg=W.sceneryBatch(),front=z<0;
      oval(leg,ash,0,-.136,0,.097,.226,.115,front?.1:-.42);
      leg.box(fur,0,-.379,.018,.094,.277,.099,front?-.18:-.48);
      oval(leg,s<0?cream:ash,0,-.534,.013,.066,.067,.111);
      leg.build(root,front?'Foreleg':'Hind leg').position.set(s*.175,.6,z);
    }
    return root;
  };
  W.animateHound=function(a,moving,now){
    const {root,body}=a,[head,tail]=body.children;
    const pace=a.travel*4.24,swing=moving?.68*sin(pace):0;
    const chewing=a.feast>now,bite=Math.max(0,(a.attack-.65)/.44);
    body.position.y=.634+.017*sin(now*3+a.phase)+(moving?.069*Math.abs(sin(pace)):0);
    body.rotation.x=a.flash*1.5-(chewing?.45:bite*.22);
    head.rotation.x=chewing?-.43+.097*sin(now*13):.09*swing-.12+.25*bite;
    head.position.z=-.579-.142*bite;
    head.children[1].rotation.x=chewing?-.28-.23*cos(now*13):-.13-.4*bite;
    tail.rotation.x=moving?-.14:.44;
    tail.rotation.y=.27*sin(now*6+a.phase);
    for(let j=0;j<4;j++){
      const leg=root.children[j+1],sign=j===0||j===3?1:-1;
      leg.rotation.x=sign*swing;
      leg.position.y=.6*cos(swing)+(moving?.09*Math.max(0,sign*cos(pace)):0);
    }
  };
})(Enoch);

;
// Surface inhabitants share the player's scale and the building collision map.
(function(W){
  const T=THREE,{PI,sin,cos,hypot}=Math;
  const kinds=['Villager','Zombie','AI person','Zombie dog'];
  const hostile=a=>a.kind==='Zombie'||a.dog;
  const windup=.54,recovery=1.25;
  function model(kind,variant){
    if(kind==='Zombie dog')return W.hound();
    const undead=kind==='Zombie',villager=kind==='Villager';
    const root=new T.Group(),body=new T.Group();
    root.name=kind;root.add(body);body.name='Body';body.position.y=.82;
    const skin=undead?0x82aa67:[0x925138,0xf4bd86,0xc98759][variant];
    const shirt=undead?0x5c435c:villager?[0xa8442d,0x397768,0x77519b][variant]:[0x3d79bc,0xc37724,0x236269][variant];
    const ink=0x252235,leather=0x653822,boots=0x402624,gold=0xffbe4d;
    const b=W.sceneryBatch(),head=W.sceneryBatch();
    function oval(batch,c,x,y,z,w,h,d){
      batch.add(new T.IcosahedronGeometry(1,1).scale(w,h,d),c,x,y,z);
    }
    b.add(new T.CylinderGeometry(.264,.21,.49,10).scale(1,1,.7),shirt,0,.27,0);
    b.box(leather,0,.06,0,.415,.08,.281);
    b.box(gold,0,.06,-.148,.076,.061,.018);
    oval(b,shirt,0,.474,0,.27,.1,.172);
    oval(head,skin,0,.017,0,.175,.211,.179);
    oval(head,skin,0,-.006,-.167,.031,.032,.026);
    oval(head,undead?0x303328:leather,0,.087,.04,.184,.177,.162);
    head.box(ink,0,-.084,-.152,.093,undead?.062:.012,.019);
    for(const s of [-1,1]){
      oval(head,skin,s*.159,0,.003,.039,.053,.032);
      head.box(ink,s*.066,.016,-.157,undead?.074:.026,undead?.05:.036,.02);
      if(undead){
        head.box(0xdad199,.029*s,-.064,-.164,.025,.031,.018);
        head.box(0x37432a,.091*s,.062,-.151,.101,.019,.025,0,0,s*.33);
        b.box(0x37283f,s*.091,.24,-.164,.098,.03,.014,0,0,.33);
        b.box(skin,s*.134,.13,-.14,.038,.1,.02,0,0,-.26);
      }
    }
    if(villager){
      head.add(new T.CylinderGeometry(.322,.32,.039,20),0xe7ad52,0,.13,0);
      head.add(new T.CylinderGeometry(.127,.193,.13,18),0xedae49,0,.207,0);
      head.add(new T.CylinderGeometry(.184,.196,.031,18),leather,0,.163,0);
      b.box(0xe8d6aa,0,.136,-.182,.32,.47,.025);
      b.box(0xa57a54,0,.105,-.204,.234,.125,.021);
      for(const s of [-1,1])b.box(0xf3e7c5,s*.137,.411,-.124,.051,.225,.058,-.49);
    }else if(!undead){
      head.add(new T.CylinderGeometry(.188,.19,.064,16),shirt,0,.117,0);
      head.box(gold,0,.115,-.184,.064,.063,.018,0,0,.78);
      b.box(leather,0,.302,.195,.351,.415,.169);
      b.box(0xf1a43c,0,.53,0,.342,.088,.304);
      for(const s of [-1,1])b.box(boots,s*.153,.288,-.121,.044,.462,.049);
    }else{
      for(let i=0;i<5;i++)head.box(0x293c2d,.054*(i-2),.183,.021,.051,.118+.07*sin(i),.135,.21,0,.26);
      oval(head,0x57774c,.122,-.04,-.112,.03,.024,.018);
    }
    b.build(body,'Coat');const face=head.build(body,'Face');
    face.position.set(0,.674,-.025);
    if(undead){
      const eyes=W.sceneryBatch();
      for(const s of [-1,1])eyes.box(0xffac38,s*.066,.015,-.17,.044,.021,.018);
      eyes.build(face,'Ember eyes',false);
    }
    for(const s of [-1,1]){
      const arm=W.sceneryBatch(),leg=W.sceneryBatch();
      oval(arm,shirt,0,-.109,0,.107,.224,.099);
      const forearm=undead?W.sceneryBatch():arm,offset=undead?.263:0;
      forearm.box(skin,0,offset-.372,-.019,.122,.29,.13,.13);
      oval(forearm,undead||villager?skin:leather,0,offset-.551,-.052,.072,.09,.071);
      if(undead){
        oval(forearm,skin,0,0,0,.077,.079,.078);
        for(let j=-1;j<=1;j++)forearm.box(skin,.046*j,-.39,-.077,.033,.126,.047,.27,0,.19*j);
      }
      if(!villager&&!undead&&s===1){
        arm.box(boots,0,-.532,-.11,.044,.044,.315);
        arm.box(gold,0,-.534,-.22,.215,.045,.046);
        arm.box(0xdde9f3,0,-.538,-.49,.076,.034,.516);
      }
      const hand=arm.build(body,s<0?'Left arm':'Right arm');hand.position.set(.272*s,.447,0);
      if(undead)forearm.build(hand,s<0?'Left elbow':'Right elbow').position.y=-offset;
      leg.box(undead?0x303546:ink,0,-.339,0,.17,.69,.172);
      leg.box(boots,0,-.705,-.031,.185,.224,.271);
      if(undead)leg.box(0x68634a,0,-.44,-.091,.153,.083,.02,0,0,s*.33);
      const foot=leg.build(root,s<0?'Left leg':'Right leg');foot.position.set(.111*s,.82,0);
    }
    return root;
  }

  function zombiePose(a,swing,now){
    const {root,body,side}=a;
    // Hold the raised arm briefly before bringing the hand forward on the hit frame.
    const t=a.warn?windup-a.warn:windup+recovery-a.attack;
    const ease=T.MathUtils.smoothstep;
    const load=ease(t,0,.29)*(1-ease(t,.34,windup));
    const strike=ease(t,.34,windup)*(1-ease(t,windup,windup+.28));
    const follow=ease(t,windup,windup+.17)*(1-ease(t,windup+.17,windup+.62));
    const lunge=strike+.68*follow;
    const plant=ease(t,.19,windup)*(1-ease(t,windup+.18,windup+.68));
    body.position.set(side*(.045*load-.04*lunge),
      .82+.013*sin(now*2.67+a.phase)+.047*Math.abs(swing)-.076*plant,
      .045*load-.164*lunge);
    body.rotation.set(-.23+.37*load-.35*lunge+a.flash*1.6,
      side*(-.56*load+.47*strike+.59*follow),side*(.11*load-.14*lunge));
    const face=body.children[1];
    face.rotation.set(-.76*body.rotation.x-.17*follow,-.83*body.rotation.y,
      .17+.054*sin(now*2+a.phase)-body.rotation.z);
    for(let i=0;i<2;i++){
      const sign=i?1:-1,lead=sign===side,phase=sign*swing;
      const leg=root.children[i+1],arm=body.children[i+2];
      leg.position.z=-.134*plant;
      leg.position.y=.82-.046*plant+(lead?.08*sin(plant*PI):0);
      leg.rotation.x=phase+sign*side*.35*plant;
      const reach=1.32+.13*sin(now*4+a.phase)-phase*.24;
      if(lead){
        arm.rotation.set(reach+1.32*load+.63*strike-.26*follow,
          sign*(-.25*load+.12*strike+.66*follow),sign*(.08+.31*load-.2*follow),'YXZ');
        arm.children[0].rotation.x=.29+.74*load-.24*strike+.13*follow;
      }else{
        arm.rotation.set(reach+.26*load-.86*lunge,0,sign*(.09+.42*lunge));
        arm.children[0].rotation.x=.29+.41*lunge;
      }
    }
  }

  W.people=function(scene,vitals,sound,caves,farm,solid){
    const actors=[],models=new Map(),random=W.random(0x41239+Math.floor(W.worldRoll()*4294967296));
    let nextSpawn=0,nightfall=false;
    const animal={Sheep:0,Cow:1,Chicken:2};
    function add(kind,x,y,z,wild){
      const dog=kind==='Zombie dog',variant=dog||kind==='Zombie'?0:Math.floor(random()*3),key=kind+variant;
      if(!models.has(key))models.set(key,model(kind,variant));
      const root=models.get(key).clone(),body=root.children[0];
      root.position.set(x,y,z);root.rotation.y=random()*2*PI;
      root.userData.wild=wild;scene.add(root);
      actors.push({root,body,kind,wild,dog,feast:0,pt:root.position,home:root.position.clone(),angle:root.rotation.y,
        hp:dog?20:30,next:0,attack:0,warn:0,side:-1,flash:0,phase:random()*6,travel:0});
    }
    function free(x,y,z,r){
      return y>=0&&!solid(x,y+.55,z,r,true);
    }
    function place(type,p,yaw,wild){
      for(let i=0;i<54;i++){
        const a=wild?random()*PI*2:yaw+(i%2?1:-1)*.36*Math.ceil(i/2);
        const d=wild?18+random()*14:3.6+Math.floor(i/16)*2;
        const x=W.wrap(p.x-d*sin(a)),z=W.wrap(p.z-d*cos(a)),y=W.ground(x,z);
        if(!free(x,y,z,.62)||farm.occupied(x,z)||actors.some(o=>hypot(o.pt.x-x,o.pt.z-z)<1.45))continue;
        if(Object.hasOwn(animal,type)){
          if(farm.spawn(animal[type],x,z))return true;
        }else{
          add(type,x,y,z,wild);return true;
        }
      }
      return false;
    }
    function spawn(type,p,yaw){
      if(W.mode!=='god'||(!kinds.includes(type)&&!Object.hasOwn(animal,type)))return '';
      if(caves.inside||W.pass.inside)return 'Find open ground outdoors';
      if(actors.filter(a=>!a.wild).length+farm.placed>=40)return '40 creatures already placed';
      if(!place(type,p,yaw,false))return 'Find more open ground';
      sound.pickup(false);return type+' spawned';
    }
    function remove(i){
      actors[i].root.removeFromParent();actors.splice(i,1);
    }
    function clearPath(a,b){
      const d=a.distanceTo(b);
      for(let t=.18;t<d;t+=.18){
        const f=t/d,x=a.x+(b.x-a.x)*f,z=a.z+(b.z-a.z)*f;
        if(solid(x,a.y+(b.y-a.y)*f+.67,z,.1,true))return false;
      }
      return true;
    }
    function nearest(p,range,includeDogs=false){
      let target;
      for(const a of actors){
        if(a.hp<=0||!hostile(a)||a.dog&&!includeDogs)continue;
        const d=p.distanceTo(a.pt);
        if(d<range){range=d;target=a}
      }
      return target;
    }
    function hit(z,amount){
      z.hp-=amount;z.flash=.18;
      if(z.hp<=0){z.root.visible=false;z.warn=0}
      sound.slash(true);
    }
    function strike(p,yaw,item){
      const power=item.kind==='rock'?4:item.type==='axe'?7+3*item.tier:
        item.type==='sword'?[12,20,32,48][item.tier]:0;
      if(!power)return false;
      let target,best=item.type==='sword'?3.45:2.7;
      for(const z of actors){
        if(!hostile(z)||z.hp<=0)continue;
        const d=z.pt.distanceTo(p);
        if(d<best&&((p.x-z.pt.x)*sin(yaw)+(p.z-z.pt.z)*cos(yaw))>=.2*d&&clearPath(p,z.pt)){
          target=z;best=d;
        }
      }
      if(!target)return false;
      hit(target,power);return true;
    }
    function step(a,angle,travel){
      const q=a.pt,x=W.wrap(q.x-travel*sin(angle)),z=W.wrap(q.z-travel*cos(angle)),y=W.ground(x,z);
      if(Math.abs(q.y-y)>.4||!free(x,y,z,.29))return false;
      if(actors.some(b=>b!==a&&b.hp>0&&hypot(x-b.pt.x,z-b.pt.z)<.63&&
        hypot(x-b.pt.x,z-b.pt.z)<hypot(q.x-b.pt.x,q.z-b.pt.z)))return false;
      q.set(x,y,z);a.travel+=travel;return true;
    }
    function advance(a,p,yaw,now,dt,guard){
      const {body,pt,root,kind}=a,zombie=kind==='Zombie',villager=kind==='Villager';
      const d=p.distanceTo(pt);
      root.visible=d<130;
      if(!root.visible)return;
      const threat=!hostile(a)&&nearest(pt,villager?10:14,true);
      const target=zombie?p:threat?.pt;
      const sheep=a.dog&&a.feast<=now&&farm.nearestSheep(pt,58);
      let move=false,speed=.94;
      a.flash=Math.max(0,a.flash-dt);a.attack=Math.max(0,a.attack-dt);
      if(sheep){
        const prey=sheep.root.position,distance=pt.distanceTo(prey);
        a.angle=Math.atan2(pt.x-prey.x,pt.z-prey.z);
        speed=4.6;
        move=distance>1.18;
        if(distance<7&&clearPath(pt,prey)){
          const bite=!move&&!a.attack;
          if(farm.chase(sheep,pt,now,bite))a.feast=now+2.4;
          if(bite)a.attack=1.09;
        }
      }else if(target&&(threat||d<36)){
        const range=pt.distanceTo(target);
        a.angle=Math.atan2(pt.x-target.x,pt.z-target.z)+(villager?PI:0);
        if(villager){move=true;speed=2.65}
        else if(zombie){
          if(a.warn){
            a.warn=Math.max(0,a.warn-dt);
            if(!a.warn){
              if(range<1.95&&clearPath(pt,p)){
                const block=guard&&(p.x-pt.x)*sin(yaw)+(p.z-pt.z)*cos(yaw)>0&&vitals.block();
                vitals.hit(block?1:8);sound.chop(2);
              }
              a.attack=recovery;
            }
          }else if(range>1.23){move=true;speed=1.63}
          else if(!a.attack){a.side*=-1;a.warn=windup}
        }else if(range>1.73){move=true;speed=3.25}
        else if(!a.attack&&clearPath(pt,target)){hit(threat,10);a.attack=.76}
      }else{
        if(now>=a.next){
          const radius=villager?6:18;
          a.angle=pt.distanceTo(a.home)>radius?Math.atan2(pt.x-a.home.x,pt.z-a.home.z):random()*2*PI;
          a.next=now+2+3*random();a.walk=random()>.22;
        }
        move=a.walk&&d>1.85&&a.feast<=now;
      }
      const angle=a.angle-root.rotation.y;
      root.rotation.y+=Math.atan2(sin(angle),cos(angle))*Math.min(1,dt*7);
      if(move&&dt){
        const length=dt*speed;
        move=step(a,a.angle,length)||step(a,a.angle+1.13,length)||step(a,a.angle-1.13,length);
        if(!move)a.next=0;
      }
      if(a.dog)return W.animateHound(a,move,now);
      const swing=move?.47*sin(a.travel*5.25):0;
      if(zombie)return zombiePose(a,swing,now);
      body.position.y=.82+.013*sin(now*2.67+a.phase)+.047*Math.abs(swing);
      body.rotation.x=-.045+a.flash*1.6;
      body.children[1].rotation.z=.036*sin(now+a.phase);
      for(let i=0;i<2;i++){
        const phase=i?swing:-swing;
        root.children[i+1].rotation.x=phase;
        body.children[i+2].rotation.x=-phase;
      }
      if(!villager&&a.attack>.35)body.children[3].rotation.x=-2.1*(a.attack-.35);
    }
    function update(p,yaw,now,dt,guard){
      const night=W.night(now),outside=!caves.inside&&!W.pass.inside;
      for(let i=actors.length-1;i>=0;i--){
        const a=actors[i];
        if(a.hp<=0||a.wild&&(!night||outside&&p.distanceTo(a.pt)>75))remove(i);
      }
      if(!night)nightfall=false;
      if(!outside){document.body.classList.remove('threat');return}
      if(night&&(!nightfall||now>=nextSpawn)){
        const count=actors.filter(a=>a.wild&&!a.dog).length;
        const attempts=nightfall?1:3;
        for(let i=0;i<attempts&&count+i<6;i++)place('Zombie',p,yaw,true);
        if(actors.filter(a=>a.wild&&a.dog).length<2)place('Zombie dog',p,yaw,true);
        nextSpawn=now+18;nightfall=true;
      }
      for(const a of actors)if(a.hp>0)advance(a,p,yaw,now,dt,guard);
      document.body.classList.toggle('threat',!!nearest(p,12));
    }
    return {spawn,strike,update};
  };
})(Enoch);

;
(function(W){
  const T=THREE,materials=['Wood','Stone','Iron','Diamond','Core','Wool','Milk','Egg','Steak','Leather','Lamb','Feathers','Chicken','Leaves','Coal'];
  const tones=['#dfa264','#98abbc','#e6e8ee','#59eedd','#ffe6aa','#fff8db','#c8edff','#ffdc8f','#e46e61','#c7854b','#eb9778','#d5e8ff','#ffc29a','#94ce61','#585667'];
  W.armourTypes=['helmet','chestplate','leggings','boots'];
  W.armourColours=tones;
  const pictures={
    balloon:'M16 2C2 2 4 19 15 22L13 25H19L17 22C28 19 30 2 16 2ZM16 25Q21 28 15 31M11 11Q11 7 15 6',
    coal:'M2 21 6 9 15 4 24 7 30 20 23 27 10 28ZM6 9 13 14 24 7M13 14 10 28M13 14 23 27',
    leaves:'M5 26Q-1 8 27 4Q31 29 8 26L3 30ZM6 26 22 10M13 19V12M15 17H22',
    hoe:'M11 4 28 15 25 19 17 14 12 20 6 15Z',
    lead:'M13 3C-2 3-1 25 13 25C27 25 29 5 13 3M13 8C22 8 21 20 13 20C4 20 5 8 13 8M20 21Q26 21 26 30L30 29Q30 20 23 17Z',
    blueprint:'M4 3H27V28H4ZM8 11 15 6 23 11V23H8V11M13 23V15H18V23',
    steak:'M4 13Q9 3 20 5T28 18Q27 28 20 27L8 24Q0 22 4 13ZM10 12A4 4 0 1 0 17 13A4 4 0 1 0 10 12',
    leather:'M8 3Q15 9 24 3L29 9Q21 15 28 23L21 29 16 25 10 29 4 24Q10 15 3 9Z',
    lamb:'M7 15Q4 5 15 4T28 13Q26 21 16 19L9 25Q9 31 5 28L3 24Q4 21 7 22L11 17ZM14 12A3 3 0 1 0 20 11A3 3 0 1 0 14 12',
    feathers:'M4 28 9 22Q3 6 27 3L25 13 19 15 23 16Q20 23 10 23ZM9 23 21 9',
    chicken:'M10 16Q9 7 18 4Q29 2 29 12Q27 21 17 21L10 25Q9 31 5 28L2 24Q3 20 7 21Z',
    backpack:'M12 7V4H20V7M5 26V14Q5 6 16 6T27 14V26Q27 29 23 29H9Q5 29 5 26ZM9 17H23V25H9ZM6 13H26M13 12H19V15H13Z',
    wool:'M8 25Q0 21 5 14Q3 7 11 8Q17 0 22 8Q30 7 28 17Q32 24 23 26Q16 31 8 25ZM10 16Q14 10 18 15T14 21',
    milk:'M11 3H21V8L25 15V28H7V15L11 8ZM11 9H21M7 17H25',
    egg:'M16 3Q24 3 26 18T16 29Q4 28 6 18T16 3Z',
    bed:'M3 6H6V16H28V11H30V27H27V23H6V27H3ZM7 11H13V15H7ZM14 10H26V15H14Z',
    stove:'M5 10H27V29H5ZM3 7H29V10H3ZM19 2H25V7H19ZM10 24V18Q16 11 22 18V24Z',
    helmet:'M3 18Q3 4 16 4T29 18V27L22 25V17H10V25L3 27Z M4 14H28',
    chestplate:'M4 9 10 4Q16 13 22 4L28 9 25 15 23 14 24 26 16 29 8 26 9 14 7 15Z M10 17 16 21 22 17 M16 21V28',
    leggings:'M6 4H26L28 28H19L16 14 13 28H4Z M6 10H26 M5 22H14 M18 22H27',
    boots:'M6 5H15V27H2V20L7 18Z M26 5H17V27H30V20L25 18Z M6 10H15 M17 10H26',
    watch:'M14 3H18V7H14Z M16 6A12 12 0 1 1 15.99 6Z M16 10V18L22 20',
    core:'M7 5Q12 8 16 6L19 1 21 2 18 6Q22 8 25 5L27 10Q16 13 23 21L26 24Q22 29 16 26 10 29 6 24L10 20Q15 14 5 10Z',
    shovel:'M14 12 20 4 28 4 28 12 20 18Z',
    wood:'M5 12 19 4 27 8 27 18 13 27 5 22Z M5 12 13 17 27 8 M13 17V27 M9 9 17 14',
    stone:'M3 20 8 10 17 6 24 9 29 21 19 26 9 25Z M3 20 13 18 17 6 M13 18 19 26 M13 18 24 9',
    iron:'M3 17 17 8 25 9 29 17 15 25 5 23Z M3 17 12 18 25 9 M12 18 15 25',
    diamond:'M3 12 10 5H22L29 12 16 28Z M3 12H29 M10 5 12 12 16 28 20 12 22 5 M12 12 16 5 20 12',
    axe:'M8 10 12 5 15 8Q21 12 27 12L26 19 21 23 16 21 17 16Z',
    pickaxe:'M4 5 Q22 5 27 27L19 17 14 13Z',
    sword:'M10 19 23 4 29 3 28 9 14 22Z M5 16 17 27 19 25 7 14Z',
    bench:'M3 9H29V14H3Z M6 14H10V26H6Z M22 14H26V26H22Z M10 19H22V22H10Z'
  };
  function icon(type,tier){
    const handle=type==='hoe'||type==='axe'||type==='pickaxe'||type==='sword'||type==='shovel';
    return '<svg viewBox="0 0 32 32" width="34" height="34" fill="'+(type==='balloon'?'#ff535e':tones[tier])+'" stroke="#3b3029" stroke-width="1.2" stroke-linejoin="round" aria-hidden="true">'+
      (handle?'<path fill="#c98751" d="M3 26 18 8 22 11 7 30Z"/>':'')+
      '<path d="'+pictures[type]+'"/></svg>';
  }
  W.materials=materials;
  W.tools=['pickaxe','axe','sword','shovel','hoe'];
  W.toolName=item=>item.type==='balloon'?'Balloon':item.type==='lead'?'Leaf lead':item.type==='backpack'?'Leather backpack':item.type==='watch'?'Pocket watch':materials[item.tier]+' '+item.type;
  W.toolIcon=item=>icon(item.type,item.tier);
  W.toolModel=function(item){
    const b=W.sceneryBatch(),color=tones[item.tier],group=new T.Group();
    if(item.type==='lead'){
      for(let i=0;i<3;i++)b.add(new T.TorusGeometry(.136,.021,6,18),i===1?0x88ac47:0xb2ce6c,.035*i-.035,-.106,0,0,Math.PI/2);
      b.box(0xbc8742,0,-.008,0,.115,.068,.08);
      b.build(group,'Leaf lead');return group;
    }
    if(item.type==='watch'){
      b.add(new T.CylinderGeometry(.135,.135,.045,20),0xffb743,0,0,0);
      b.add(new T.CylinderGeometry(.112,.112,.052,20),0xffefc4,0,0,0);
      b.box(0x302232,0,.03,-.04,.01,.01,.095);
      b.box(0x302232,.03,.03,0,.07,.01,.01);
      b.build(group,'Pocket watch');return group;
    }
    const sword=item.type==='sword';
    b.box(0x93502c,0,0,sword?0:-.2,.066,.068,sword?.34:.93);
    for(let i=0;i<5;i++)b.box(i%2?0x542d20:0xc7874d,0,0,.13-.052*i,.072,.074,.044);
    if(sword){
      b.box(0xffc865,0,0,-.185,.33,.075,.07);
      b.box(color,0,0,-.57,.12,.052,.75);
      b.add(new T.ConeGeometry(.076,.2,4),color,0,0,-1.04,-Math.PI/2);
      b.box(0xffe1a2,0,0,.17,.09,.09,.09);
    }else if(item.type==='hoe'){
      b.box(color,0,-.08,-.61,.134,.247,.079,.3);
      b.box(color,0,-.205,-.651,.316,.112,.06,.3);
      b.box(0xffefc0,0,-.262,-.666,.316,.023,.063,.3);
    }else if(item.type==='shovel'){
      b.box(color,0,0,-.67,.28,.068,.29);
      b.add(new T.ConeGeometry(.157,.16,4).scale(1,.99,.22),color,0,0,-.89,-Math.PI/2);
      b.box(0xdd9758,0,0,.22,.17,.06,.05);
    }else{
      b.box(color,0,0,-.57,.135,.17,.17);
      if(item.type==='axe'){
        b.add(new T.CylinderGeometry(.085,.205,.265,6).scale(.45,1,1),color,0,-.19,-.57);
        b.box(0xffecd2,0,-.317,-.57,.04,.027,.39);
      }else for(const side of [-1,1]){
        b.add(new T.ConeGeometry(.094,.358,5),color,0,side*.216,-.52,.31*side,0,side<0?Math.PI:0);
      }
    }
    b.build(group,W.toolName(item));
    return group;
  };
  function benchModel(tier){
    const b=W.sceneryBatch(),glow=W.sceneryBatch(),trim=tones[tier],root=new T.Group();
    for(const s of [-1,1]){
      for(const z of [-.36,.36]){
        b.box(0x764321,.75*s,.49,z,.18,.98,.18);
        b.box(trim,.75*s,.19,z,.21,.16,.21);
      }
      b.box(0x985427,0,.85,s*.38,1.65,.19,.095);
      b.box(0x865034,.76*s,1.22,-.4,.115,.72,.12);
      b.box(trim,.83*s,1,0,.095,.165,1.01);
    }
    for(let j=-1;j<=1;j++)b.box(j?0xad6636:0xd58c4b,0,1,.327*j,1.96,.14,.315);
    b.box(0x8a5027,0,1.48,-.4,1.73,.17,.12);
    b.box(0x94542e,0,.29,0,1.42,.1,.73);
    for(let i=0;i<4;i++){
      b.box(0x572f1c,-.44+.23*i,1.39,-.315,.042,.37,.043);
      b.box(i<=tier?trim:0x62534c,-.44+.23*i,1.58,-.315,.145,.09,.09);
    }
    for(let i=0;i<=tier;i++)b.box(trim,-.44+i*.27,.43,.1,.22,.17,.4);
    b.box(0x523121,.61,1.13,0,.2,.09,.2);
    glow.box(0xffcb61,.61,1.29,0,.15,.24,.15);
    b.box(0x4a3028,.61,1.43,0,.2,.06,.2);
    b.build(root,'Workbench frame');glow.build(root,'Workbench lantern',false);
    root.name='Workbench';
    return root;
  }

  W.workshop=function(scene,sound,site,vitals,beginBuild){
    const stock=materials.map(()=>0),panel=document.getElementById('craft'),loot=document.getElementById('loot');
    let tier=-1,bench=null,until=0,bag=null,reach=false;
    const camp={};
    let cooking=false,stoveReach=false,dish=null;
    const amount=i=>stock[i]+(i===1?bag.countRocks():0);
    function message(text){
      loot.textContent=text;loot.hidden=false;
      until=W.uniforms.seconds.value+1.6;
    }
    function collect(type,n){
      stock[type]+=n;
      message('+'+n+' '+materials[type]+'  ·  '+stock[type]);
    }
    function harvest(kind){
      const pair=[[5,10],[8,9],[11,12]][kind];
      for(const i of pair)stock[i]++;
      message(pair.map(i=>'+1 '+(i===12?'Chicken meat':materials[i])).join('  ·  '));
    }
    function setBench(level,spot){
      if(bench){
        scene.remove(bench);
        bench.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.material.dispose()}});
      }
      tier=level;
      bench=benchModel(tier);scene.add(bench);
      bench.position.set(spot.x,spot.y,spot.z);bench.rotation.y=spot.yaw;
      reach=true;
    }
    function canPay(cost){return cost.every((n,i)=>amount(i)>=n)}
    function action(id,type,level,title,detail,cost,enabled,run){
      const free=W.mode==='god'&&cost.some(Boolean);
      if(free)cost=[];
      const btn=document.createElement('button');
      btn.id=id;btn.disabled=!enabled||!canPay(cost);
      const label=free?'Free':cost.map((n,i)=>n?n+' '+materials[i].toLowerCase():'').filter(Boolean).join(' + ');
      btn.innerHTML=icon(type,level)+'<div><b>'+title+'</b><small>'+detail+'</small></div><strong>'+label+'</strong>';
      btn.onclick=()=>{
        if(!btn.isConnected||!canPay(cost)||!run())return;
        cost.forEach((n,i)=>{
          if(i===1&&n>stock[i])bag.spendRocks(n-stock[i]);
          stock[i]=Math.max(0,stock[i]-n);
        });
        sound.craft();bag.refresh();render();
      };
      panel.append(btn);
    }
    function furnish(type,name,cost,info){
      const built=camp[type];
      const enabled=!!site();
      action('craft-'+type,type,type==='bed'?0:1,built?'Move '+name.toLowerCase():name,
        !enabled?'Needs clear grass':info,built?[]:cost,enabled,()=>{
          const point=site();
          if(!point)return false;
          if(!camp[type]){
            camp[type]=W.campModel(type);scene.add(camp[type]);
          }
          camp[type].position.set(point.x,point.y,point.z);
          camp[type].rotation.y=point.yaw;
          return true;
        });
    }
    const plans={Wall:0,Door:0,Fence:0};
    function campRecipes(){
      const heading=document.createElement('h2');heading.textContent='Camp';panel.append(heading);
      action('openBuild','wood',0,'Build structures','Walls, doors, fences and roofs',[],!document.body.classList.contains('underground'),()=>{
        beginBuild();return false;
      });
      if(W.mode!=='god'){
        for(const name of Object.keys(plans)){
          action('plan-'+name,'blueprint',6,name+' blueprint',plans[name]+' ready · one per piece',[W.buildCosts[name]],true,()=>{
            plans[name]++;return true;
          });
        }
      }
      const leaves=materials.map(name=>name==='Leaves'?3:0);
      const lead=bag.tool('lead');
      action('craft-lead','lead',13,'Leaf lead',lead?'Already crafted':'Hold to lead an animal',lead?[]:leaves,
        !lead&&bag.slot('lead')>=0,()=>bag.give({kind:'tool',type:'lead',tier:13}));
      const balloon=bag.tool('balloon'),fabric=materials.map(name=>name==='Wool'||name==='Leather'?1:0);
      action('craft-balloon','balloon',0,'Balloon',balloon?'Already crafted':'Wear to cancel fall damage',balloon?[]:fabric,
        !balloon&&bag.slot('balloon')>=0,()=>bag.give({kind:'accessory',type:'balloon',tier:0}));
      furnish('bed','Bed',[3,0,0,0,0,2],'Sleep until morning');
      furnish('stove','Stone stove',[1,8],'Cook with coal or wood');
      const pack=bag.tool('backpack'),cost=materials.map(name=>name==='Leather'?2:0);
      action('craft-backpack','backpack',9,'Leather backpack',pack?'Already crafted':'6 extra slots',pack?[]:cost,
        !pack&&bag.slot('backpack')>=0,()=>bag.give({kind:'accessory',type:'backpack',tier:9}));
    }
    function cook(title){
      title.textContent='Stone stove';
      if(dish){
        const done=W.uniforms.seconds.value>=dish.ready;
        action('meal','egg',7,dish.name,done?'Eat at the stove':'Cooking…',[],false,()=>false);
        return;
      }
      const recipe=(id,name,food,cost,ingredient=7)=>{
        // Burn coal before spending building wood. Show the actual cost.
        if(amount(14)>0){cost[0]=0;cost[14]=1}
        action(id,materials[ingredient].toLowerCase(),ingredient,name,'Restores '+food+' hunger',cost,stoveReach,()=>{
          if(!stoveReach||dish)return false;
          dish={name,food,ready:W.uniforms.seconds.value+5};
          camp.stove.getObjectByName('Fire').visible=true;
          document.getElementById('closeInventory').click();
          return true;
        });
      };
      recipe('cook-egg','Fried egg',25,[1,0,0,0,0,0,0,1]);
      recipe('cook-milk','Warm milk',15,[1,0,0,0,0,0,1],6);
      recipe('cook-omelette','Omelette',50,[1,0,0,0,0,0,1,1]);
      for(const [i,name,food] of [[8,'Grilled steak',60],[10,'Roast lamb',50],[12,'Roast chicken',40]]){
        const cost=materials.map((_,j)=>j===0||j===i?1:0);
        recipe('cook-'+materials[i].toLowerCase(),name,food,cost,i);
      }
    }
    function render(stove=cooking){
      cooking=stove;
      panel.innerHTML='<div id="materials">'+materials.map((name,i)=>i>=8&&!amount(i)?'':'<div>'+icon(name.toLowerCase(),i)+'<b>'+amount(i)+'</b><small>'+name+'</small></div>').join('')+'</div>';
      const title=document.createElement('h2');panel.append(title);
      if(cooking&&stoveReach){cook(title);return}
      title.textContent=tier<0?'Hand crafting':materials[tier]+' workbench';
      if(!reach){
        const spot=site();
        action('placeBench','bench',Math.max(tier,0),tier<0?'Build workbench':'Move bench here',
          spot?'Place on nearby ground':'Find clear, level ground outside',tier<0?[4]:[],!!spot,()=>{
            const point=site();
            if(!point){render();return false}
            setBench(Math.max(tier,0),point);return true;
          });
        campRecipes();return;
      }
      for(const type of W.tools){
        const slot=bag.slot(type),owned=bag.tool(type)?.tier>=tier;
        const item={kind:'tool',type,tier};
        const cost=[1,0,0,0];cost[tier]=2;
        const detail={hoe:'Gather leaves from trees',shovel:'Dig planting holes',pickaxe:'Mine '+['stone or coal','iron','diamond','all veins'][tier],
          axe:[5,4,2,1][tier]+' '+(tier===3?'hit':'hits')+' per tree',sword:[12,20,32,48][tier]+' damage'}[type];
        action('craft-'+type,type,tier,W.toolName(item),owned?'Already crafted':slot<0?'Free a slot first':detail,
          owned?[]:cost,!owned&&slot>=0,()=>reach&&bag.give(item));
      }
      const watch=bag.tool('watch');
      action('craft-watch','watch',0,'Pocket watch',watch?'Already crafted':'Game day and time',watch?[]:[1],
        !watch&&bag.slot('watch')>=0,()=>reach&&bag.give({kind:'tool',type:'watch',tier:0}));
      if(tier<3){
        const level=tier+1,cost=[0,0,0,0];cost[level]=4;
        action('upgradeBench','bench',level,'Upgrade to '+materials[level].toLowerCase(),'Unlock stronger tools',cost,true,()=>{
          if(!reach)return false;
          setBench(level,{...bench.position,yaw:bench.rotation.y});return true;
        });
      }
      campRecipes();
      const heading=document.createElement('h2');heading.textContent='Armour';panel.append(heading);
      for(const type of W.armourTypes){
        const item={kind:'armour',type,tier},owned=bag.tool(type)?.tier>=tier;
        const cost=[0,0,0,0];cost[tier]=2;
        action('craft-'+type,type,tier,W.toolName(item),owned?'Already crafted':4*(tier+1)+'% monster protection',
          owned?[]:cost,!owned&&bag.slot(type)>=0,()=>reach&&bag.give(item));
      }
    }
    function update(p,now,away){
      if(now>=until)loot.hidden=true;
      const distance=obj=>obj&&!away?p.distanceToSquared(obj.position):Infinity;
      const bd=distance(bench),sd=distance(camp.stove),nd=distance(camp.bed);
      const near=bd<3.1**2,byFire=sd<2.6**2;
      if(near!==reach||byFire!==stoveReach){
        reach=near;stoveReach=byFire;
        if(!panel.hidden)render();
      }
      if(dish&&now>=dish.ready)camp.stove.getObjectByName('Fire').visible=false;
      if(nd<2.6**2&&nd<bd&&nd<sd){
        const night=W.night(now);
        return {...camp.bed.position,y:.8,label:night?'Sleep':'Rest',harvest(){
          if(night)W.sleep(now);
          vitals.rest();message(night?W.clockText(now):'Rested');
        }};
      }
      if(byFire&&sd<=bd){
        const target={...camp.stove.position,y:1.2};
        if(!dish)return {...target,label:'Cook',stove:true};
        if(now<dish.ready)return {...target,label:'Cooking · '+Math.ceil(dish.ready-now)+'s',harvest(){}};
        return {...target,label:'Eat '+dish.name.toLowerCase(),harvest(){
          vitals.dine(dish.food);sound.bite(false);message(dish.name+'  ·  +'+dish.food+' hunger');dish=null;
        }};
      }
      if(near)return {...bench.position,y:1.48,label:'Workbench'};
    }
    function furniture(x,y,z,r){
      function overlaps(obj,w,d,h){
        if(!obj||y>obj.position.y+h||y<obj.position.y-.25)return false;
        const dx=x-obj.position.x,dz=z-obj.position.z,c=Math.cos(obj.rotation.y),s=Math.sin(obj.rotation.y);
        return Math.abs(dx*c-dz*s)<w+r&&Math.abs(dx*s+dz*c)<d+r;
      }
      return overlaps(bench,.98,.49,1.45)||overlaps(camp.bed,1.13,.61,.74)||overlaps(camp.stove,.67,.59,1.45);
    }
    return {collect,harvest,message,update,furniture,render,
      blocked(x,y,z,r){return furniture(x,y,z,r)||!!this.structures?.blocked(x,y,z,r)},
      get wood(){return stock[0]},
      plans,
      supplies:amount,
      payBuild(name){
        if(W.mode==='god')return true;
        if(name in plans){
          if(!plans[name])return false;
          plans[name]--;return true;
        }
        const cost=W.buildCosts[name];
        if(cost>stock[0])return false;
        stock[0]-=cost;return true;
      },
      spendCore(){if(!stock[4])return false;stock[4]--;return true},connect(api){bag=api}};
  };
})(Enoch);

;
// Eight articulated legs. Two groups of four step on opposite beats.
(function(W){
  const T=THREE,{sin,cos,PI}=Math;
  W.spider=function(room,sound,vitals,work){
    const root=new T.Group(),body=new T.Group(),legs=[];
    root.name='The Broodmother';room.add(root);root.add(body);
    const shell=new T.MeshStandardMaterial({color:0x372442,flatShading:true,roughness:.48});
    const legMat=new T.MeshStandardMaterial({color:0x241d34,flatShading:true});
    const armor=new T.MeshStandardMaterial({color:0x74405a,flatShading:true});
    const red=new T.MeshBasicMaterial({color:0xff3432});
    const ivory=new T.MeshStandardMaterial({color:0xffdfa0});
    const orb=new T.IcosahedronGeometry(1,1);
    function ball(parent,material,x,y,z,w,h=w,d=w){
      const m=new T.Mesh(orb,material);parent.add(m);
      m.position.set(x,y,z);m.scale.set(w,h,d);return m;
    }
    ball(body,shell,0,.35,-1.02,1.14,1.03,1.48);
    ball(body,legMat,0,0,.51,1.02,.82,.98);
    ball(body,armor,0,.48,.28,.92,.44,.81);
    for(let i=0;i<4;i++){
      ball(body,red,0,1.33-.06*Math.abs(i-1.5),-1.6+i*.32,.13+i*.045,.06,.16);
    }
    for(const side of [-1,1]){
      for(let i=0;i<4;i++){
        const x=[.21,.52,.39,.74][i],y=[.14,.23,.47,.32][i];
        const z=.5+Math.sqrt(1-x*x-y*y);
        const r=[.18,.11,.09,.061][i];
        ball(body,shell,x*side,y,z,r*1.4);
        ball(body,red,x*side,y,z+.06,r);
        ball(body,ivory,x*side-.025,y+.045,z+.06+r*.94,r*.23);
      }
      ball(body,armor,side*.34,-.23,1.29,.23,.25,.3);
      const fang=new T.Mesh(new T.ConeGeometry(.158,.64,7),ivory);
      fang.rotation.set(PI+.21,0,-side*.17);fang.position.set(side*.31,-.57,1.45);body.add(fang);
      for(let i=0;i<4;i++){
        const hip=new T.Group();body.add(hip);
        hip.position.set(side*.69,0,1.02-.58*i);
        hip.rotation.y=side*(.68+i*.59);
        const reach=1.62-Math.sin(i*PI/3)*.14;
        const knee=new T.Group();hip.add(knee);knee.position.set(0,.79,reach);
        const upper=new T.Mesh(new T.CylinderGeometry(.124,.197,Math.hypot(.79,reach),7),legMat);
        upper.rotation.x=Math.atan2(reach,.79);upper.position.set(0,.395,reach/2);hip.add(upper);
        ball(hip,armor,0,.14,.26,.21,.23,.28);
        ball(knee,armor,0,0,0,.184);
        const lower=new T.Mesh(new T.CylinderGeometry(.157,.034,2.17,7),shell);
        lower.position.set(0,-1.085,0);knee.add(lower);
        ball(knee,armor,0,-.23,0,.167,.095,.167);
        legs.push({hip,knee,base:hip.rotation.y,phase:(i+(side>0?1:0))%2*PI});
      }
    }
    const area=new T.Group();room.add(area);
    for(const [r,opacity] of [[0,.2],[2.37,.94]]){
      const ring=new T.Mesh(new T.RingGeometry(r,2.5,64),new T.MeshBasicMaterial({
        color:0xff372e,transparent:true,opacity,depthWrite:false,side:T.DoubleSide}));
      ring.rotation.x=-PI/2;area.add(ring);
    }
    area.visible=false;
    const shadow=new T.Mesh(new T.CircleGeometry(1.9,20),new T.MeshBasicMaterial({color:0x080613,transparent:true,opacity:.54}));
    shadow.rotation.x=-PI/2;root.add(shadow);shadow.position.y=.024;
    const bar=document.getElementById('boss'),meter=bar.querySelector('progress');
    const aim=new T.Vector3(),launch=new T.Vector3();
    let health=240,phase='stalk',timer=0,step=0,flash=0;
    function start(){
      root.position.set(0,0,-4.8);root.rotation.y=0;
      phase='stalk';timer=1.1;area.visible=false;
      bar.hidden=!health;meter.value=health;
    }
    function strike(p,yaw,item){
      if(!health)return false;
      const dx=root.position.x-p.x,dz=root.position.z-p.z,d=Math.hypot(dx,dz);
      const sword=item.type==='sword';
      if(d>(sword?3.55:2.8)||-sin(yaw)*dx-cos(yaw)*dz<.15*d)return false;
      const damage=sword?[12,20,32,48][item.tier]:item.type==='axe'?7+item.tier*3:4;
      health=Math.max(0,health-damage);flash=.16;
      meter.value=health;
      if(!health){
        bar.hidden=true;area.visible=false;timer=0;
        sound.crash();work.collect(3,8);work.message('Broodmother defeated  ·  +8 diamond');
      }
      return true;
    }
    function update(dt,p,time,guard,yaw){
      flash=Math.max(0,flash-dt);
      shell.emissive.setHex(flash?0xda3432:0);
      if(!health){
        timer+=dt;
        body.rotation.z=Math.min(PI,timer*4);
        body.position.y=Math.max(-3,1.2-1.4*timer);
        root.visible=timer<2;return;
      }
      const pos=root.position,dx=p.x-pos.x,dz=p.z-pos.z,d=Math.hypot(dx,dz);
      let lift=0;
      timer-=dt;
      if(phase==='stalk'){
        root.rotation.y=Math.atan2(dx,dz);
        if(d>2.45&&timer<=0){
          const pace=Math.min(d-2.45,dt*(health<=100?3.65:2.55));
          pos.x+=dx/d*pace;pos.z+=dz/d*pace;step+=pace*3.2;
        }
        if(d<4.7&&timer<=0){
          phase='warn';timer=1.04;aim.set(p.x,0,p.z).clampLength(0,8.7);
          area.position.copy(aim);area.position.y=.05;area.visible=true;
          launch.copy(pos);
        }
      }else if(phase==='warn'){
        lift=-.37*(1-timer);area.scale.setScalar(1+.025*sin(time*24));
        if(timer<=0){phase='pounce';timer=.38}
      }else if(phase==='pounce'){
        const t=Math.min(1,1-timer/.38);
        lift=1.65*sin(PI*t);
        const distance=launch.distanceTo(aim);
        pos.lerpVectors(launch,aim,t*Math.max(0,1-1.58/Math.max(distance,.01)));
        if(timer<=0){
          if(Math.hypot(p.x-aim.x,p.z-aim.z)<2.5){
            const facing=(p.x-pos.x)*sin(yaw)+(p.z-pos.z)*cos(yaw)>0;
            const blocked=guard&&facing&&vitals.block();
            const loss=vitals.hit(blocked?4:24);
            if(blocked)work.message('Blocked  ·  −'+loss+' HP');
          }
          sound.chop(2);area.visible=false;phase='rest';timer=1.45;
        }
      }else if(timer<=0){phase='stalk';timer=0}
      body.position.y=1.24+lift+.05*sin(4*time);
      body.rotation.x=phase==='rest'?.16:-.04;
      for(const {hip,knee,base,phase:offset} of legs){
        const walking=phase==='stalk'&&timer<=0;
        const swing=walking?Math.max(0,sin(step+offset)):0;
        hip.rotation.y=base+(walking?.16*cos(step+offset):0);
        hip.rotation.x=-swing*.17;
        knee.rotation.x=-.35-.38*swing+(phase==='pounce'?.86:phase==='warn'?-.38:0);
      }
    }
    return {start,update,strike,leave(){bar.hidden=true;area.visible=false},
      blocked(x,z){return health>0&&phase==='stalk'&&Math.hypot(x-root.position.x,z-root.position.z)<1.24}};
  };
})(Enoch);

;
// One crystal guardian in each hall. Leaving the mine ends the encounter.
(function(W){
  const T=THREE,{PI,sin,cos,hypot}=Math;
  const gems=[0x62c7e4,0x72dfb5,0xbe8eff,0xff9650];
  function guardian(mine,level,spacing,drop){
    const root=new T.Group(),body=new T.Group(),b=W.sceneryBatch(),glow=W.sceneryBatch();
    root.name='Crystal guardian';root.add(body);mine.add(root);
    const tint=gems[level],size=.9+level*.12;
    const shadow=new T.Mesh(new T.CircleGeometry(.88,20),
      new T.MeshBasicMaterial({color:0x14101b,transparent:true,opacity:.56}));
    shadow.rotation.x=-PI/2;shadow.position.y=.02;root.add(shadow);
    function rock(batch,color,x,y,z,w,h,d,a=0){
      batch.add(new T.DodecahedronGeometry(1).scale(w,h,d),color,x,y,z,.1,a,.09);
    }
    rock(b,0x474054,0,.86,0,.48,.42,.39);
    rock(b,0x716781,0,1.36,0,.78,.63,.5);
    rock(b,0x302c3d,0,1.54,.23,.55,.39,.37);
    rock(b,0x847785,0,1.98,.09,.56,.51,.51);
    b.box(0x211e29,0,1.99,.544,.76,.25,.13);
    glow.add(new T.OctahedronGeometry(1).scale(.21,.34,.15),tint,0,1.37,.56);
    const limbs=[];
    for(const side of [-1,1]){
      glow.box(tint,side*.18,1.99,.618,.24,.07,.04,0,0,side*.2);
      for(let i=0;i<3;i++){
        const h=.29+.13*((i+1)%3);
        glow.add(new T.OctahedronGeometry(1).scale(.14,h,.14),tint,side*(.46+i*.16),1.9-i*.12,-.16,-.44,0,-side*(.3+i*.31));
      }
      const arm=new T.Group(),leg=new T.Group(),a=W.sceneryBatch(),l=W.sceneryBatch();
      arm.position.set(side*.71,1.56,0);leg.position.set(side*.31,.84,0);
      body.add(arm);root.add(leg);
      rock(a,0x80778e,0,0,0,.39,.4,.42);
      rock(a,0x393547,side*.07,-.4,0,.25,.35,.27);
      rock(a,0x675e77,side*.11,-.79,.11,.38,.49,.42);
      a.box(tint,side*.11,-.61,.13,.59,.085,.63);
      a.build(arm,'Stone fist');
      rock(l,0x393547,0,-.21,0,.26,.38,.24);
      rock(l,0x655f71,0,-.56,.07,.31,.34,.43);
      l.build(leg,'Stone foot');
      limbs.push({leg,arm,side});
    }
    const shell=b.build(body,'Rock plates');glow.build(body,'Crystal heart',false);
    const ring=new T.Mesh(new T.RingGeometry(1.93,2.08,48),new T.MeshBasicMaterial({
      color:0xff4826,side:T.DoubleSide,transparent:true,opacity:.89,depthWrite:false}));
    ring.rotation.x=-PI/2;ring.position.y=.04;root.add(ring);
    const home=new T.Vector3(level%2?-2.45:2.45,-level*drop,-level*spacing-2.8);
    const stats=root.userData={level:level+1,maxHealth:[18,40,72,112][level],damage:[5,10,16,24][level]};
    return {root,body,limbs,shell,ring,stats,home,size,center:-level*spacing,speed:1.65+level*.44};
  }

  W.mineEnemies=function(mine,sound,vitals,levels,spacing,drop){
    const foes=Array.from({length:levels},(_,i)=>guardian(mine,i,spacing,drop));
    const bar=document.getElementById('boss'),title=bar.querySelector('b'),meter=bar.querySelector('progress');
    const original={name:title.textContent,label:meter.getAttribute('aria-label'),max:meter.max};
    let current=null;
    function show(foe){
      if(current===foe)return;
      current=foe;bar.hidden=!foe;
      if(!foe)return;
      title.textContent='Crystal guardian  ·  Level '+foe.stats.level;
      meter.setAttribute('aria-label','Guardian health');
      meter.max=foe.stats.maxHealth;meter.value=foe.stats.health;
    }
    function start(){
      for(const f of foes){
        f.stats.health=f.stats.maxHealth;
        f.root.position.copy(f.home);f.root.scale.setScalar(f.size);
        f.root.rotation.y=0;f.root.visible=true;f.ring.visible=false;
        f.phase='pursue';f.timer=f.flash=f.step=0;
        f.body.rotation.set(0,0,0);f.body.position.y=0;
        f.shell.material.emissive.setHex(0);
        for(const {leg,arm} of f.limbs)leg.rotation.x=arm.rotation.x=0;
      }
    }
    function leave(){
      show(null);
      title.textContent=original.name;meter.max=original.max;meter.setAttribute('aria-label',original.label);
      for(const f of foes)f.root.visible=false;
    }
    function strike(p,yaw,item){
      const f=current;
      if(!f)return false;
      const q=f.root.position,dx=q.x-p.x,dz=q.z-p.z,d=hypot(dx,dz);
      const sword=item.type==='sword';
      if(d>(sword?3.55:2.8)||-sin(yaw)*dx-cos(yaw)*dz<.15*d)return false;
      const damage=sword?[12,20,32,48][item.tier]:item.type==='axe'?7+3*item.tier:4;
      meter.value=f.stats.health=Math.max(0,f.stats.health-damage);
      f.flash=.18;
      if(!f.stats.health){
        f.ring.visible=false;f.timer=0;show(null);sound.crash();
      }
      return true;
    }
    function update(dt,p,now,guard,yaw,veins){
      let nearby=null;
      for(const f of foes){
        const {root,body,stats,ring}=f,q=root.position;
        if(!root.visible)continue;
        f.flash=Math.max(0,f.flash-dt);
        f.shell.material.emissive.setHex(f.flash?0xda3432:0);
        if(!stats.health){
          f.timer+=dt;
          body.rotation.x=-Math.min(1.45,f.timer*3);
          root.scale.y=f.size*Math.max(.01,1-f.timer*1.55);
          if(f.timer>=.65)root.visible=false;
          continue;
        }
        if(Math.abs(p.z-f.center)>13){
          f.phase='pursue';f.timer=0;ring.visible=false;continue;
        }
        const dx=p.x-q.x,dz=p.z-q.z,d=hypot(dx,dz);
        let swing=0,lift=0;
        if(d<10.8)nearby=f;
        f.timer-=dt;
        if(f.phase==='pursue'){
          root.rotation.y=Math.atan2(dx,dz);
          if(d>1.52*f.size&&d<10.8){
            const pace=Math.min(f.speed*dt,d-1.52*f.size);
            const x=q.x+pace*dx/d,z=q.z+pace*dz/d;
            if(hypot(x,z-f.center)<9.45&&!veins.some(n=>n.mesh.visible&&hypot(x-n.mesh.position.x,z-n.mesh.position.z)<1.36)){
              q.x=x;q.z=z;f.step+=pace*4;swing=.48*sin(f.step);
            }
          }else if(d<=1.52*f.size){
            f.phase='windup';f.timer=.88;ring.visible=true;
          }
        }else if(f.phase==='windup'){
          lift=2.68*Math.min(1,(.88-f.timer)*2.1,Math.max(.19,f.timer*6));
          if(f.timer<=0){
            if(d<2.08*f.size&&p.y<q.y+1.45){
              const blocked=guard&&dx*sin(yaw)+dz*cos(yaw)>0&&vitals.block();
              vitals.hit(blocked?Math.ceil(stats.damage/6):stats.damage);
            }
            ring.visible=false;sound.chop(2);f.phase='rest';f.timer=1.23;
          }
        }else if(f.timer<=0)f.phase='pursue';
        body.position.y=.034*sin(3*now)+Math.abs(swing)*.12;
        body.rotation.x=f.phase==='rest'?.31*f.timer:-lift*.06-f.flash;
        for(const {leg,arm,side} of f.limbs){
          leg.rotation.x=swing*side;
          arm.rotation.x=-swing*side-lift-(f.phase==='rest'?.53*f.timer:0);
        }
      }
      show(nearby);
    }
    return {start,leave,update,strike};
  };
})(Enoch);

;
// The surface arches lead to enclosed, walkable rooms with separate lighting.
(function(W){
  const T=THREE,{PI,sin,cos,hypot}=Math;
  function rock(b,color,x,y,z,w,h,d,a=0){
    b.add(new T.DodecahedronGeometry(1).scale(w,h,d),color,x,y,z,.08,a,.15*sin(a));
  }
  function entry(dungeon){
    const root=new T.Group(),b=W.sceneryBatch(),light=W.sceneryBatch();
    const wall=dungeon?0x474153:0x615d5a;
    for(const s of [-1,1]){
      for(let i=0;i<6;i++){
        rock(b,i%2?wall:0x77727a,s*(2.3+i*.28),.9-.33*i,-1.32,1.95,3.3-.24*i,2.5,i*1.71);
      }
      for(let i=0;i<5;i++){
        b.box(i%2?0x928994:0x746f78,s*1.91,-.9+i*.96,.28,dungeon?.92:.68,.94,1.15);
      }
      b.box(0x583324,s*1.55,1.46,.97,.29,3.8,.29);
      b.box(0x8b502d,s*1.14,2.54,1,.23,1.55,.26,0,0,-s*.75);
      b.box(0x492d25,s*1.52,1.9,1.22,.15,.22,.58);
      light.box(dungeon?0xff5423:0xffc251,s*1.52,2.26,1.44,.24,.49,.24);
      b.box(0x39292a,s*1.52,2.52,1.44,.3,.08,.3);
      if(dungeon){
        b.box(0x5d1728,s*2.68,2.6,1.17,1.19,5.8,.18);
        b.box(0xb22433,s*2.68,2.7,1.28,.85,5.4,.09);
        b.box(0xd1aa69,s*2.68,5.51,1.22,1.47,.15,.22);
        b.box(0x473c46,s*2.68,5.69,1.18,.12,3.68,.12);
        light.box(0xff592a,s*2.68,7.51,1.18,.33,.53,.33);
      }
    }
    rock(b,wall,0,2,-2.11,4.7,3.35,2.9,.52);
    b.box(0x100e1c,0,.75,.77,3.32,5,.16);
    b.box(0x995630,0,3.25,1.05,3.86,.41,.35);
    b.box(0x533024,0,3.07,1.12,3.68,.1,.29);
    if(dungeon){
      b.box(0x443047,0,4.31,.61,4.85,1.75,.94);
      rock(b,0x231726,0,4.4,1.22,.44,.64,.3);
      for(const s of [-1,1]){
        for(let i=0;i<4;i++)b.box(0xe1a06b,s*.64,4.76-i*.28,1.21,.92,.08,.08,0,0,s*(.62-i*.41));
        light.box(0xff2b21,s*.16,4.17,1.5,.17,.13,.1);
      }
    }else{
      for(const s of [-1,1]){
        b.box(0xbd9671,s*.51,.05,1.36,.082,.09,1.25);
        rock(b,0x746c63,s*2.3,0,1.38,.78,.87,.8,s);
      }
      for(let i=0;i<4;i++)b.box(0x643823,0,.015,.93+i*.34,1.37,.065,.16);
    }
    b.build(root,dungeon?'Mountain keep':'Mine timbers');
    light.build(root,'Gate lanterns',false);
    return root;
  }

  const levels=4,spacing=46,drop=12,flat=11,tunnelLength=spacing-2*flat;
  const crystal=[0x62c7e4,0x72dfb5,0xbe8eff,0xff9650];
  function chamber(room,dungeon,random,level=0){
    const up=level>0,down=!dungeon&&level<levels-1;
    const opening=a=>(cos(a)>0?up:down)&&Math.abs(sin(a))<.31;
    const radius=dungeon?14:flat+.08;
    const b=W.sceneryBatch(),light=W.sceneryBatch();
    const gray=[0x3a3849,0x48475c,0x59556a,0x49445a,0x534c60];
    const floor=new T.Mesh(new T.CylinderGeometry(radius,radius,.4,48),
      new T.MeshStandardMaterial({color:dungeon?0x50405a:0x675c56,flatShading:true}));
    floor.position.y=-.2;room.add(floor);
    for(let i=0;i<36;i++){
      const a=i*PI/18,x=sin(a),z=cos(a);
      if(opening(a))continue;
      for(let j=0;j<3;j++){
        const r=13-j*.43;
        rock(b,gray[(i+3*j)%5],x*r,j*3.2,z*r,1.89,3.24,1.8+random()*.42,i);
      }
      const r=10.9+random()*.44;
      b.add(new T.ConeGeometry(.5+random()*.39,2+random()*3,6),gray[i%5],9*x,7.7,9*z,PI);
      for(let j=0;j<5;j++){
        const u=random()*.36+.06;
        rock(b,gray[(i+j)%5],x*r+random()-.5,.05,z*r+random()-.5,u,u*.71,u,i+j);
      }
      if(i%6===0){
        const sx=x*10.57,sz=z*10.57;
        b.box(0x503023,sx,2.45,sz,.41,5.5,.41);
        b.box(0x71412a,sx,4.93,sz,2.2,.38,.49,0,a);
        for(const y of [.48,3.8,4.62])b.box(0x262133,sx,y,sz,.5,.15,.5);
        light.box(dungeon?0xff4753:0xffb653,x*10.25,2.4,z*10.25,.28,.65,.28);
      }
    }
    b.add(new T.CylinderGeometry(14,14,.8,36),0x242231,0,8,0);
    for(let i=0;i<144;i++){
      const a=random()*2*PI,r=Math.sqrt(random())*10.7;
      b.box(i%3?0x74646a:0x484153,sin(a)*r,.004,cos(a)*r,.055+random()*.32,.006,.05+random()*.18,0,a);
    }
    // Warm amber marks the return passage.
    if(!up){
      b.box(0x1c1421,0,1.8,10.42,3.7,4,.16);
      for(const s of [-1,1]){
        b.box(0x99552a,s*1.64,1.85,10.16,.31,3.86,.32);
        light.box(0xffc45e,s*1.39,1.66,9.95,.22,.54,.22);
      }
      b.box(0xbb7635,0,3.48,10.12,3.97,.41,.36);
      light.box(0xffde9d,0,1.75,10.29,2.63,3.48,.04);
      for(let i=0;i<5;i++)b.box(0x6a432e,0,.04,9.9-i*.55,3.15,.07,.36);
    }
    if(dungeon){
      // Sagging vaulted webs with radial strands and concentric threads.
      for(let j=0;j<7;j++){
        const turn=(j+1)*PI/4,points=[];
        const line=(a,b)=>points.push(a,b);
        function at(i,r){
          const a=i*2*PI/10,d=10.4-.88*(1-r);
          const u=3.45*r*sin(a);
          return new T.Vector3(sin(turn)*d+cos(turn)*u,4.3+3.35*r*cos(a),cos(turn)*d-sin(turn)*u);
        }
        for(let i=0;i<10;i++){
          line(at(i,0),at(i,1));
          for(let k=1;k<=6;k++)line(at(i,k/7),at(i+1,k/7));
        }
        room.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(points),
          new T.LineBasicMaterial({color:0xcac7f8,transparent:true,opacity:.55})));
      }
      for(let i=0;i<36;i++){
        const a=i*PI/18;
        b.box(0x886175,6*sin(a),.012,6*cos(a),.96,.018,.15,0,a);
      }
    }else{
      for(let j=0;j<10;j++){
        const a=.52+j*.58;
        if(opening(a))continue;
        for(let k=0;k<5;k++){
          const h=.44+random()*1.47;
          light.add(new T.ConeGeometry(.17,h,5),k%2?crystal[level]:0x428eaa,
            10.45*sin(a)+random()-.5,h*.38,10.45*cos(a)+random()-.5,.2,0,random()-.5);
        }
      }
    }
    b.build(room,'Cavern');light.build(room,'Cave lights',false);
  }
  function ramp(parent,level,random){
    const b=W.sceneryBatch(),light=W.sceneryBatch(),tilt=-Math.atan(drop/tunnelLength);
    const run=hypot(drop,tunnelLength),paint=crystal[level+1];
    const root=new T.Group();root.name='Mine ramp';
    root.position.set(0,-level*drop,-level*spacing-flat);parent.add(root);
    b.box(0x61544b,0,-drop/2-.18,-tunnelLength/2,5.8,.32,run+.35,tilt);
    b.box(0x292332,0,7.6-drop/2,-tunnelLength/2,7.8,1.2,run+2,tilt);
    for(const s of [-1,1]){
      b.box(0x41394d,s*3.45,3.4-drop/2,-tunnelLength/2,1.08,8.6,run+4,tilt);
      b.box(0x352e34,s*.69,.052-drop/2,-tunnelLength/2,.092,.084,run+.3,tilt);
      b.box(0xad9490,s*.69,.096-drop/2,-tunnelLength/2,.065,.021,run+.3,tilt);
    }
    for(let i=0;i<=24;i++){
      const z=-tunnelLength*i/24,y=-drop*i/24;
      b.box(i%2?0x633f30:0x7b5037,0,y+.01,z,1.93,.07,.23,tilt);
      for(const s of [-1,1]){
        const x=s*(3.72+.2*random());
        for(let j=0;j<3;j++)rock(b,j%2?0x433d50:0x534c5d,x,y+.28+j*2.46,z,1.26,2.16,1.41,random()*PI);
        if(i%6===0){
          b.box(0x804829,s*2.5,y+2.34,z,.28,5.7,.35);
          b.box(0x25202a,s*2.5,y+.56,z,.32,.45,.38);
          b.box(0x73452b,s*2.13,y+3.97,z,.24,1.72,.3,0,0,-s*.76);
          light.box(i%12?paint:0xffc36b,s*2.27,y+2.12,z,.22,.51,.29);
          for(const h of [1.82,2.42])b.box(0x30232b,s*2.27,y+h,z,.31,.1,.35);
        }else if(i%3===0){
          for(let j=0;j<3;j++)light.add(new T.OctahedronGeometry(1).scale(.115,.29+.13*j,.105),paint,s*(2.1+j*.18),y+.18,z,.12,0,s*(.43-.18*j));
        }
      }
      if(i%6===0)b.box(0x8d5935,0,y+4.68,z,5.42,.31,.45);
    }
    b.build(root,'Sloping mine tracks');light.build(root,'Shaft lanterns',false);
  }
  // Allocate veins before visiting any mine. The order of exploration never
  // consumes world randomness. Each bit selects one possible ore in the mix.
  const ores=[
    {name:'Stone',material:1,pick:0,colors:[0xb8bcca,0x9195a4]},
    {name:'Iron',material:2,pick:1,colors:[0xe0713c,0xe3915e]},
    {name:'Diamond',material:3,pick:2,colors:[0x0de8e3,0x50baff]},
    {name:'Coal',material:14,pick:0,colors:[0x12131b,0x252331]}
  ];
  function planMines(sites,random){
    const limit=(1<<ores.length)-1;
    const mixes=Array.from({length:limit},(_,i)=>i+1);
    // Shuffle the complete set so even a world full of tiny mines has
    // everything needed for tool upgrades. Remaining mines roll freely.
    for(const site of sites){
      if(site.dungeon)continue;
      const mask=mixes.length?mixes.splice(Math.floor(random()*mixes.length),1)[0]:1+Math.floor(random()*limit);
      const types=ores.filter((ore,i)=>mask&(1<<i));
      site.plan=[];
      for(let depth=0;depth<levels;depth++){
        const weights=types.map(ore=>(1+random()*3)*(ore.pick===2?.25+.35*depth:1));
        const total=weights.reduce((a,b)=>a+b,0);
        for(const sign of [-1,1]){
          const count=2+Math.floor(random()*3);
          for(let i=0;i<count;i++){
            // Keep a clear route through the middle, including both ramps.
            const a=sign*(.49+(PI-.98)*(i+.5+(random()-.5)*.22)/count);
            const r=6.65+random()*1.8;
            let choice=total*random(),k=0;
            while(k<weights.length-1&&(choice-=weights[k])>0)k++;
            site.plan.push({ore:types[k],x:r*sin(a),y:-depth*drop,z:r*cos(a)-depth*spacing,yaw:random()*2*PI});
          }
        }
      }
      // Reserve a random spot for each selected ore, even the rare ones.
      const free=site.plan.slice();
      for(const ore of types)free.splice(Math.floor(random()*free.length),1)[0].ore=ore;
    }
  }
  function deposit(ore){
    const b=W.sceneryBatch(),spark=W.sceneryBatch(),root=new T.Group();
    for(let i=0;i<7;i++){
      const a=i*2.4;
      rock(b,i%2?0x524951:0x403f50,.58*sin(a),.36+.11*i,.46*cos(a),.64,.74,.65,a);
    }
    for(let i=0;i<10;i++){
      const a=i*2.4,h=.58+.22*sin(i*11);
      const color=ore.colors[i%2];
      const x=.68*sin(a),z=.7*cos(a),y=.76+.06*i;
      if(ore.name==='Diamond'){
        b.add(new T.OctahedronGeometry(1).scale(.25,h,.25),color,x,y,z,.45*cos(a),a,-.55*sin(a));
        spark.add(new T.OctahedronGeometry(.12),0x75fff8,x,y+h*.71,z);
      }else if(ore.name==='Coal'){
        b.add(new T.IcosahedronGeometry(1).scale(.43,h*.77,.39),color,x,y,z,.4,a,.3);
        b.box(0x696779,x*1.26,y+.09,z*1.26,.21,.04,.18,.36,-a,.49);
      }else rock(b,color,x,y,z,.32,h*.61,.33,a);
    }
    b.build(root,'Seam');if(ore.name==='Diamond')spark.build(root,'Crystal highlights',false);
    root.name=ore.name+' vein';
    return root;
  }
  // The door faces downhill. The back of each mine sits against a rising
  // slope, with a clear walk out onto the lower part of the mountain.
  W.mineSites=function(random,forest){
    const sites=[];
    function place(min,max,count,dungeon=false){
      for(let i=0;i<5000&&count;i++){
        const a=random()*2*PI,r=min+random()*(max-min);
        const x=sin(a)*r,z=cos(a)*r,y=W.ground(x,z);
        if(dungeon?(y<12||y>115):(y<1.5||y>30))continue;
        if([W.pass,...W.falls].some(t=>hypot(t.x-x,t.z-z)<66)||sites.some(t=>hypot(t.x-x,t.z-z)<40))continue;
        const dx=W.ground(x-1,z)-W.ground(x+1,z),dz=W.ground(x,z-1)-W.ground(x,z+1);
        const yaw=Math.atan2(dx,dz),s=sin(yaw),c=cos(yaw);
        if(hypot(dx,dz)>2.8||Math.abs(W.ground(x+s*4,z+c*4)-y)>5)continue;
        if(!dungeon){
          if(W.ground(x-s*32,z-c*32)<y+8||W.ground(x-s*4,z-c*4)<y+.4)continue;
          if(W.ground(x+s*4,z+c*4)>y||forest.blocked(x+s*3,0,z+c*3,3))continue;
          if([-1,1].some(sign=>Math.abs(W.ground(x+sign*c*2,z-sign*s*2)-y)>1.05))continue;
        }
        sites.push({x,y,z,yaw,s,c,dungeon,label:dungeon?'Enter dungeon':'Enter cave',veins:[]});count--;
      }
      return count;
    }
    if(place(290,490,1,true))place(285,600,1,true);
    const remaining=place(312,432,25);
    if(remaining)place(312,535,remaining);
    planMines(sites,random);
    return sites;
  };
  W.caves=function(scene,forest,sound,vitals,work,change){
    const random=W.random(Math.floor(W.worldRoll()*4294967296));
    const sites=W.mineSites(random,forest),models=[entry(false),entry(true)];
    for(const site of sites){
      const {x,y,z,yaw,s,c,dungeon}=site;
      const model=site.model=models[+dungeon].clone();
      if(!dungeon)model.userData.ores=[...new Set(site.plan.map(n=>n.ore.name))];
      model.name=dungeon?'Spider dungeon':'Cave entrance';
      model.position.set(x-s,y,z-c);model.rotation.y=yaw;scene.add(model);
    }
    const room=new T.Scene(),mine=new T.Group(),lair=new T.Group();
    room.name='Underground';room.background=new T.Color(0x181628);room.fog=new T.FogExp2(0x201c33,.038);
    room.add(mine,lair,new T.HemisphereLight(0xdee9ff,0x9e7d84,1));
    for(let i=0;i<levels;i++){
      const hall=new T.Group();hall.name='Mine chamber '+(i+1);
      hall.position.set(0,-i*drop,-i*spacing);mine.add(hall);
      chamber(hall,false,random,i);
      if(i<levels-1)ramp(mine,i,random);
    }
    chamber(lair,true,random);
    const glow=new T.PointLight(0xffbe85,42,14,1.6);
    const rim=new T.PointLight(0x529fff,86,21,1.5);
    rim.position.set(0,4,-5);room.add(glow,rim);
    const boss=W.spider(lair,sound,vitals,work);
    const enemies=W.mineEnemies(mine,sound,vitals,levels,spacing,drop);
    const deposits=new Map(ores.map(ore=>[ore,deposit(ore)]));
    const exit={x:0,y:1.8,z:9.9,label:'Leave'};
    const prompt=document.createElement('div');prompt.id='vein';prompt.hidden=true;document.body.append(prompt);
    let active=null,focus=null;
    function floor(x,z){
      if(!active||active.dungeon)return 0;
      const d=Math.max(0,Math.min((levels-1)*spacing,-z));
      return -drop*(Math.floor(d/spacing)+T.MathUtils.clamp((d%spacing-flat)/tunnelLength,0,1));
    }
    room.userData.floor=floor;
    function near(p){
      if(active)return hypot(p.x,p.z-9.9)<2.35?exit:null;
      return sites.find(t=>{
        const dx=p.x-t.x,dz=p.z-t.z;
        return dx*dx+dz*dz<3.85**2&&dx*t.s+dz*t.c>-.35&&Math.abs(p.y-t.y)<5;
      });
    }
    function leave(){
      if(!active)return;
      for(const node of active.veins){
        mine.remove(node.mesh);
        node.hits=node.ready=node.harvests=0;
        node.mesh.visible=true;node.mesh.scale.y=1;
      }
      enemies.leave();
      active=null;focus=null;prompt.hidden=true;boss.leave();document.body.classList.remove('underground');
    }
    function travel(site){
      if(active){
        const {x,z,s,c,yaw}=active;
        leave();change(scene,x+s*3,z+c*3,yaw+PI);return;
      }
      active=site;document.body.classList.add('underground');
      mine.visible=!site.dungeon;lair.visible=site.dungeon;
      rim.color.setHex(site.dungeon?0xff304c:0x52abff);
      if(site.dungeon)boss.start();
      else{
        if(!site.veins.length){
          for(const {ore,x,y,z,yaw} of site.plan){
            const mesh=deposits.get(ore).clone();
            mesh.position.set(x,y,z);mesh.rotation.y=yaw;
            site.veins.push({ore,mesh,ready:0,hits:0,harvests:0});
          }
        }
        enemies.start();
        for(const n of site.veins)mine.add(n.mesh);
      }
      change(room,0,6.65,0);
    }
    function blocked(x,y,z,r,camera){
      if(active){
        const depth=active.dungeon?0:T.MathUtils.clamp(Math.round(-z/spacing),0,levels-1);
        const inShaft=!active.dungeon&&z<=0&&z>=-(levels-1)*spacing&&Math.abs(x)<2.34-r;
        if((!inShaft&&hypot(x,z+depth*spacing)>10.38-r)||y>floor(x,z)+7-r)return true;
        if(!camera&&active.dungeon&&boss.blocked(x,z))return true;
        return active.veins.some(n=>n.mesh.visible&&hypot(x-n.mesh.position.x,z-n.mesh.position.z)<.95+r);
      }
      for(const t of sites){
        const dx=x-t.x,dz=z-t.z;
        if(dx*dx+dz*dz>45||y>t.y+(t.dungeon?6:4.7)||y<t.y-4)continue;
        const u=Math.abs(dx*t.c-dz*t.s),v=dx*t.s+dz*t.c;
        if(u<4.2+r&&v> -4.5-r&&v<(u<1.25?.05:.72)+r)return true;
      }
      return false;
    }
    function update(p,yaw,now,dt,guard){
      if(!active){
        for(const t of sites)t.model.visible=(p.x-t.x)**2+(p.z-t.z)**2<(t.dungeon?700:250)**2;
        return;
      }
      const ground=floor(p.x,p.z);
      glow.position.set(p.x,ground+2.9,p.z);
      rim.position.set(0,active.dungeon?4:ground+4,active.dungeon?-5:p.z-4);
      if(active.dungeon){boss.update(dt,p,now,guard,yaw);return}
      enemies.update(dt,p,now,guard,yaw,active.veins);
      focus=null;
      let best=2.85;
      for(const n of active.veins){
        if(!n.mesh.visible&&now>=n.ready&&p.distanceTo(n.mesh.position)>1.23)n.mesh.visible=true;
        if(!n.mesh.visible)continue;
        const dx=n.mesh.position.x-p.x,dz=n.mesh.position.z-p.z,d=hypot(dx,dz);
        if(d<best&&-dx*sin(yaw)-dz*cos(yaw)>d*.32){focus=n;best=d}
      }
      prompt.hidden=!focus;
      if(focus)prompt.textContent=focus.mesh.name+'  ·  '+(3-focus.hits)+'/3';
    }
    function swing(p,yaw,item,now){
      if(active.dungeon){sound.slash(boss.strike(p,yaw,item));return}
      if(!focus||item.type!=='pickaxe'){
        if(enemies.strike(p,yaw,item)){sound.slash(true);return}
        if(!focus){sound.slash(false);return}
      }
      const n=focus;
      if(item.type!=='pickaxe'||item.tier<n.ore.pick){
        work.message(W.materials[n.ore.pick]+' pickaxe required');return;
      }
      n.hits+=1+item.tier-n.ore.pick;
      sound.mine(n.hits>=3);
      if(n.hits>=3){
        // Initial harvest plus two regrowths per vein per visit.
        n.harvests++;n.hits=0;n.ready=n.harvests<3?now+90:Infinity;
        n.mesh.visible=false;focus=null;prompt.hidden=true;
        work.collect(n.ore.material,6);
      }
      n.mesh.scale.y=1-n.hits*.16;
    }
    function directions(p){
      const home=active||p;
      function describe(t){
        if(!t)return '';
        const dx=t.x-home.x,dz=t.z-home.z;
        const point=['north','northeast','east','southeast','south','southwest','west','northwest'];
        return Math.round(hypot(dx,dz))+' m '+point[(Math.round(Math.atan2(dx,-dz)*4/PI)+8)%8]+(active?' from the entrance.':'.');
      }
      const distance=t=>hypot(t.x-home.x,t.z-home.z);
      const closest=sites.filter(t=>!t.dungeon).sort((a,b)=>distance(a)-distance(b))[0];
      document.getElementById('caveBearing').textContent='Nearest cave · '+describe(closest);
      document.getElementById('bossBearing').textContent='Mountain dungeon · '+describe(sites.find(t=>t.dungeon));
    }
    return {blocked,update,near,travel,leave,swing,directions,room,floor,get site(){return active},get inside(){return !!active}};
  };
})(Enoch);

;
(function(W){
  const T=THREE;
  W.garden=function(scene,forest,orchard,work){
    const plots=[],pose=new T.Matrix4();
    const b=W.sceneryBatch(),template=new T.Group();
    b.add(new T.CylinderGeometry(.43,.49,.06,15),0x392216,0,.045,0);
    b.add(new T.TorusGeometry(.43,.113,6,18),0x834527,0,.088,0,Math.PI/2);
    for(let i=0;i<12;i++)b.add(new T.DodecahedronGeometry(.064+i%3*.028),i%2?0xb47736:0x714121,
      .53*Math.sin(i*2.4),.068,.54*Math.cos(i*2.4));
    b.build(template,'Dug soil');
    function dig(p,yaw,bench,caves){
      const x=p.x-1.44*Math.sin(yaw),z=p.z-1.44*Math.cos(yaw);
      if(p.y!==0||W.ground(x,z)!==0||forest.blocked(x,0,z,2.7)||bench.blocked(x,0,z,2)||
         caves.blocked(x,.4,z,2,false)||plots.some(t=>Math.hypot(x-t.x,z-t.z)<3)||
         Math.hypot(x-W.spawn.x,z-W.spawn.z)<1.8||
         [0,1,2,3].some(i=>W.ground(x+(i%2?2:-2),z+(i<2?2:-2))!==0)){
        work.message('Needs clear grass');return;
      }
      if(plots.length>=64){work.message('Garden full');return}
      const mesh=template.clone();mesh.name='Planting hole';mesh.position.set(x,0,z);scene.add(mesh);
      plots.push({x,z,y:.27,hole:true,label:'Plant core',mesh});
    }
    function near(p){return plots.find(t=>t.hole&&Math.hypot(t.x-p.x,t.z-p.z,p.y)<2.25)}
    function plant(t,now){
      if(!t.hole)return;
      if(!work.spendCore()){work.message('Needs an apple core');return}
      t.hole=false;t.start=now;t.tree=orchard.sow(t.x,t.z,now);
      t.mesh.name='Apple sapling';update(now);work.message('Apple core planted');
    }
    // Each parent has one ground slot. Once a dropped apple takes root,
    // that slot stays occupied until its successor reaches full height.
    const seedlings=new T.InstancedMesh(orchard.trees[0].mesh.geometry,orchard.trees[0].mesh.material,orchard.trees.length+64);
    seedlings.name='Wild apple sprouts';seedlings.count=0;seedlings.frustumCulled=false;scene.add(seedlings);
    const dust=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),
      new T.MeshLambertMaterial({color:0xc49a64}),1536);
    dust.name='Tree dust';dust.count=0;dust.frustumCulled=false;scene.add(dust);
    const clouds=[];
    function grow(mesh,slot,tree,age){
      // Sprout, sapling, young tree and mature crown.
      const sizes=[.035,.12,.34,.69,1];
      const stage=Math.min(3,Math.floor(age/30));
      const t=Math.min(1,(age-30*stage)/30);
      const size=W.treeScale*T.MathUtils.lerp(sizes[stage],sizes[stage+1],t*t*(3-2*t));
      mesh.setMatrixAt(slot,pose.makeRotationY(-tree.rotation).scale({x:size,y:size,z:size}).setPosition(tree.x,0,tree.z));
      mesh.instanceMatrix.needsUpdate=true;
    }
    function succession(now){
      seedlings.count=0;
      for(let i=0;i<orchard.trees.length;i++){
        const tree=orchard.trees[i],drop=tree.fruit.at(-1);
        if(tree.felled&&!tree.child)continue;
        if(!tree.child&&now<drop.spawnAt&&now>=(drop.checkAt||1200)){
          let next=Infinity;
          for(const branch of tree.fruit){
            if(branch===drop)continue;
            const cycles=Math.max(1,Math.floor(((drop.after||0)-branch.born)/1200)+1);
            next=Math.min(next,branch.born+cycles*1200);
          }
          drop.checkAt=next;
          if(now>=next)drop.spawnAt=next;
        }
        if(!tree.child&&now>=drop.spawnAt+1200){
          tree.child={x:drop.x,z:drop.z,rotation:tree.rotation+1.5,start:drop.spawnAt+1200};
          drop.spawnAt=Infinity;
        }
        if(!tree.child)continue;
        const child=tree.child,age=now-child.start;
        if(age<120){grow(seedlings,seedlings.count++,child,age);continue}
        if(!tree.felled){
          forest.retire(tree);
          clouds.push({x:tree.x,z:tree.z,start:now});
        }
        forest.register(orchard.replaceTree(i,child.x,child.z,child.start+120));
      }
      dust.count=0;
      while(clouds.length&&now-clouds[0].start>2.1)clouds.shift();
      for(const cloud of clouds){
        const t=(now-cloud.start)/2.1;
        if(Math.hypot(W.uniforms.feet.value.x-cloud.x,W.uniforms.feet.value.z-cloud.z)>115)continue;
        for(let i=0;i<84&&dust.count<dust.instanceMatrix.count;i++){
          const a=i*2.4,h=i*.168,r=(h<3?.32:1.22)+2.4*t,s=(.16+(i%4)*.07)*(1-t);
          pose.makeRotationY(a+t*6).scale({x:s,y:s,z:s}).setPosition(cloud.x+r*Math.sin(a),
            Math.max(.05,h*(1-t)+t*2),cloud.z+r*Math.cos(a));
          dust.setMatrixAt(dust.count++,pose);
        }
      }
      if(dust.count)dust.instanceMatrix.needsUpdate=true;
    }
    function update(now){
      succession(now);
      for(const t of plots){
        if(t.hole||t.mature)continue;
        grow(t.tree.mesh,t.tree.slot,t.tree,now-t.start);
        if(now-t.start>=120){
          t.mature=true;scene.remove(t.mesh);forest.register(t.tree);
        }
      }
    }
    function sprout({x,z},now){
      if(plots.length>=64||W.ground(x,z)!==0||forest.blocked(x,0,z,2.7)||work.blocked(x,.4,z,2)||
         Math.hypot(x-W.spawn.x,z-W.spawn.z)<1.8||plots.some(t=>Math.hypot(t.x-x,t.z-z)<3)||
         W.ground(x+2.1,z-.55)!==0)return;
      const tree=orchard.sow(x,z,now);
      if(!tree)return;
      const mesh=template.clone();mesh.position.set(x,0,z);scene.add(mesh);
      plots.push({x,z,tree,mesh,start:now,hole:false});
      grow(tree.mesh,tree.slot,tree,0);
    }
    return {dig,near,plant,update,sprout};
  };
})(Enoch);

;
(function(W){
  const T=THREE;
  // Keep each item in the room where it landed. The mine scene is reused by many entrances.
  W.drops=function(scene,orchard,woods,delve,work,garden,solid){
    const loose=[],templates=new Map();
    const red=new T.Color(0xe42118),brown=new T.Color(0x735033);
    function model(item){
      const key=item.type||item.kind||'apple';
      const id=key+'-'+(item.tier||0)+(item.moldy?'-mold':'');
      if(!templates.has(id)){
        let mesh;
        if(!item.kind){
          mesh=new T.Mesh(orchard.held.geometry,new T.MeshLambertMaterial({vertexColors:true}));
          mesh.add(orchard.held.children[0].clone());
        }else if(item.kind==='tool'){
          mesh=W.toolModel(item);mesh.rotation.z=1.5;mesh.scale.setScalar(.7);
        }else if(item.kind==='rock'){
          mesh=new T.Mesh(new T.DodecahedronGeometry(.21),new T.MeshLambertMaterial({color:0x8b949b}));
          mesh.scale.set(1.3,.83,1.1);
        }else if(item.type==='balloon'){
          mesh=W.balloonModel();mesh.scale.setScalar(.43);
        }else if(item.kind==='armour'||item.kind==='accessory'){
          const box=W.sceneryBatch();mesh=new T.Group();
          box.box(W.armourColours[item.tier],0,0,0,.5,.34,.38);
          box.box(0x723715,0,0,0,.094,.351,.391);box.box(0xe5b759,0,0,.21,.094,.112,.04);
          box.build(mesh,'Gear');
        }else{
          const base=item.kind==='woods'?woods.held:item.kind==='mane'?orchard.heldMane:orchard.heldMushroom;
          mesh=new T.Mesh(base.geometry,base.material.clone());
          if(item.kind==='mane')mesh.material.color.setHex(item.moldy?0x729657:0xffffff);
          mesh.scale.setScalar(item.kind==='woods'?.35:.49);
        }
        templates.set(id,mesh);
      }
      const mesh=templates.get(id).clone();
      if(!item.kind){mesh.material=mesh.material.clone();mesh.scale.setScalar(item.size)}
      mesh.name='Dropped '+key;
      return mesh;
    }
    function release(item,thrown,p,yaw,pitch,now){
      if(loose.length>=160){work.message('Too many items on the ground');return false}
      if(!item.kind){
        item.rotsAt+=now-item.storedAt;delete item.storedAt;
      }
      const mesh=model(item),launch=thrown?Math.min(1.54,pitch+.36):0;
      const speed=thrown?14:2.55,forward=Math.cos(launch)*speed;
      const v=new T.Vector3(-Math.sin(yaw)*forward,thrown?Math.sin(launch)*speed:0,-Math.cos(yaw)*forward);
      mesh.position.copy(p);mesh.position.y+=thrown?1.46:1;
      if(thrown){
        mesh.position.x+=.31*Math.cos(yaw);
        mesh.position.z-=.31*Math.sin(yaw);
      }
      (delve.inside?delve.room:scene).add(mesh);
      loose.push({mesh,item,v,room:delve.site,air:true,thrown});
      return true;
    }
    function remove(t){
      t.mesh.removeFromParent();
      if(!t.item.kind)t.mesh.material.dispose();
      loose.splice(loose.indexOf(t),1);
    }
    function move(t,dt,now){
      const {mesh,v,room}=t,q=mesh.position;
      for(let left=dt;left>0;left-=1/90){
        const h=Math.min(left,1/90);
        const x=W.wrap(q.x+v.x*h),z=W.wrap(q.z+v.z*h);
        const y=q.y+v.y*h-4.905*h*h;
        v.y-=9.81*h;
        if(room&&y>delve.floor(x,z)+6.7)v.y=-Math.abs(v.y)*.3;
        if(room?delve.blocked(x,y,z,.15,false):solid(x,y,z,.15,true)){
          v.x*=-.15;v.z*=-.15;
        }else{q.x=x;q.z=z}
        if(t.thrown)mesh.rotation.x-=h*8;
        const floor=(room?delve.floor(q.x,q.z):Math.max(W.ground(q.x,q.z),W.waterLevel))+.18;
        q.y=Math.max(floor,y);
        if(y<=floor){t.air=false;t.landed=now;break}
      }
    }
    function update(p,dt,now){
      let nearest=null,best=2.3;
      for(let i=loose.length-1;i>=0;i--){
        const t=loose[i],{mesh,item}=t,q=mesh.position;
        mesh.visible=t.room===delve.site;
        if(!mesh.visible)continue;
        if(t.air)move(t,dt,now);
        if(!item.kind){
          const rot=W.rot(item,now);
          mesh.material.color.copy(red).lerp(brown,rot);mesh.children[0].visible=rot>0;
          if(rot&&!t.air){
            const age=now-Math.max(item.rotsAt,t.landed);
            if(age>=1200){
              if(!t.room)garden.sprout(q,now);
              remove(t);continue;
            }
            q.y=(t.room?delve.floor(q.x,q.z):Math.max(W.ground(q.x,q.z),W.waterLevel))+.18-.39*age/1200;
          }
        }else if(item.kind==='woods')mesh.geometry=now>=item.rotsAt?woods.held.userData.moldy:woods.held.userData.fresh;
        if(t.air)continue;
        const d=p.distanceTo(q);
        if(d<best){
          best=d;
          const name=item.type?W.toolName(item):({rock:'rock',golden:'golden mushroom',mane:"lion’s mane",woods:'chicken of the woods'})[item.kind]||'apple';
          nearest={x:q.x,y:q.y+.32,z:q.z,label:'Pick up '+name,recover(){
            if(!loose.includes(t))return null;
            remove(t);
            if(!item.kind&&W.rot(item,now)>0){item.groundFruit=true;item.rotsAt=now}
            return item;
          }};
        }
      }
      return nearest;
    }
    return {release,update};
  };
})(Enoch);

;
(function(W){
  // Separate leg pivots keep the diagonal pairs in step while walking.
  W.lion=function(parent){
    const T=THREE,root=new T.Group(),body=new T.Group(),head=new T.Group(),tail=new T.Group();
    parent.add(root);root.add(body);body.add(head,tail);
    root.name='Lion';root.visible=false;
    const fur=0xd88d37,cream=0xffdd92,brown=0x653023;
    const b=W.sceneryBatch(),face=W.sceneryBatch();
    const oval=(batch,color,x,y,z,w,h,d)=>batch.add(new T.IcosahedronGeometry(1,1).scale(w,h,d),color,x,y,z);
    oval(b,fur,0,.85,.06,.38,.41,.87);
    oval(b,0xe6a853,0,.87,.55,.39,.44,.44);
    oval(b,cream,0,.71,-.47,.33,.35,.38);
    b.build(body,'Golden coat');
    head.position.set(0,1.13,-.63);
    oval(face,brown,0,.05,0,.54,.56,.46);
    for(let i=0;i<14;i++){
      const a=i*Math.PI/7;
      face.add(new T.ConeGeometry(.2,.43,6),i%2?0x813e24:0x98451c,
        .467*Math.sin(a),.04+.445*Math.cos(a),-.008,0,0,-a);
    }
    oval(face,fur,0,.06,-.29,.37,.36,.36);
    for(const s of [-1,1]){
      oval(face,fur,s*.31,.36,-.23,.14,.155,.081);
      oval(face,brown,s*.31,.36,-.31,.09,.099,.03);
      oval(face,0x291918,s*.154,.084,-.591,.045,.058,.048);
      oval(face,cream,s*.092,-.099,-.606,.136,.115,.114);
    }
    oval(face,0x2c1c1b,0,-.032,-.704,.074,.049,.05);
    face.build(head,'Lion mane');
    tail.position.set(0,1.05,.84);
    const t=W.sceneryBatch();
    t.add(new T.CylinderGeometry(.045,.04,.68,7),fur,0,-.19,.26,-.95);
    t.add(new T.CylinderGeometry(.04,.034,.44,7),fur,0,-.35,.71,1.37);
    oval(t,brown,0,-.316,.94,.079,.09,.154);
    t.build(tail,'Tail');
    const legs=[];
    for(const s of [-1,1])for(const end of [-1,1]){
      const joint=new T.Group(),leg=W.sceneryBatch();
      body.add(joint);joint.position.set(.225*s,.8,.51*end);
      oval(leg,fur,0,-.14,0,.158,.34,.19);
      leg.add(new T.CylinderGeometry(.119,.085,.39,7),0xc97a2f,0,-.53,0);
      oval(leg,cream,0,-.709,-.055,.123,.1,.173);
      leg.build(joint,'Paw');
      legs.push({joint,phase:s*end});
    }
    let step=0;
    return {root,update(travel,swimming,airborne){
      step+=travel*3;
      const time=W.uniforms.seconds.value;
      body.position.y=swimming?.72:.018*Math.cos(step*2);
      tail.rotation.y=.44*Math.sin(time*2)+.27*Math.cos(step);
      head.rotation.x=.06*Math.sin(time*2.5);
      for(const {joint,phase} of legs)joint.rotation.x=airborne&&!swimming?.42:travel?phase*.56*Math.sin(step):0;
    }};
  };
})(Enoch);

;
(function(W){
  W.startScreen=function(hiker,preview,begin){
    const get=id=>document.getElementById(id),screen=get('start'),play=get('play');
    const seed=get('worldSeed'),active=get('activeSeed'),copy=get('copySeed');
    seed.value=W.requestedSeed;
    active.value=W.seed;
    get('shuffleSeed').onclick=()=>{seed.value=W.newSeed()};
    copy.onclick=async()=>{
      active.select();
      try{await navigator.clipboard.writeText(W.seed)}
      catch{if(!document.execCommand('copy'))return}
      copy.textContent='Copied';
      setTimeout(()=>{copy.textContent='Copy'},1600);
    };
    const styles={
      Skin:['#f6d4b8','#edb891','#c78159','#a96846','#744532','#48281f'],
      Jacket:['#e74722','#f5ae2e','#359868','#3293df','#9957d2','#202638'],
      Pants:['#303e55','#52758e','#5c7248','#8c5433','#ba944b','#242029'],
      Gloves:['#1c2736','#9c5e29','#a72b27','#2b7984','#e3b247','#faf2da'],
      Shoes:['#673e2b','#16212c','#ae3730','#257882','#cf912e','#faf2da'],
      Style:W.hats,Cut:W.haircuts,
      Hair:['#42291f','#17141d','#a74823','#efc469','#dfdbd7','#8647c2'],
      Hat:['#16636a','#b72c36','#efad2e','#405caf','#b75db6','#2f303c'],
      Design:['Trail','Canvas','Daypack'],
      Pack:['#16636a','#925229','#a82d2a','#476fab','#9558b5','#253240']
    };
    const names={
      Skin:['Fair','Light','Tan','Bronze','Brown','Deep'],
      Jacket:['Orange','Yellow','Green','Blue','Purple','Black'],
      Pants:['Navy','Blue','Green','Brown','Sand','Black'],
      Gloves:['Black','Brown','Red','Teal','Gold','White'],
      Shoes:['Brown','Black','Red','Teal','Gold','White'],
      Hair:['Brown','Black','Ginger','Blond','Silver','Purple'],
      Hat:['Teal','Red','Yellow','Blue','Purple','Black'],
      Pack:['Teal','Brown','Red','Blue','Purple','Black']
    };
    // Custom colours are stored as hex alongside the original preset indices.
    const extra={
      Band:'#409a99',Accent:'#ffbd37',Eyes:'#1c2736',Brows:'#42291f',Mouth:'#42291f',Ties:'#e65d3f',
      Sleeves:'#ff782b',Collar:'#ffbd37',Zip:'#1c2736',Belt:'#1c2736',Buckle:'#d9974c',
      Knees:'#1c2736',Cuffs:'#d9974c',Toes:'#623b29',Soles:'#19202a',
      Pockets:'#409a99',Flap:'#673e2b',Bedroll:'#d9974c',Clasps:'#ffbd37',Lining:'#1c2736',Cup:'#ffedc7',Straps:'#623b29',
      Plates:'#dce6ef',Shadows:'#8498ad',Shine:'#ffffff',Edges:'#40546a',Rivets:'#ffbd52',Harness:'#4d2a20',
      Balloon:'#ec2841',String:'#ffedc7'
    };
    const groups={
      Clothes:['Skin','Jacket','Pants','Gloves','Shoes'],
      Hats:['Style','Hat','Band','Accent'],
      Hair:['Cut','Hair','Ties','Eyes','Brows','Mouth'],
      Trim:['Sleeves','Collar','Zip','Belt','Buckle','Knees','Cuffs','Toes','Soles'],
      Gear:['Plates','Shadows','Shine','Edges','Rivets','Harness','Balloon','String'],
      Pack:['Design','Pack','Pockets','Flap','Bedroll','Clasps','Lining','Cup','Straps']
    };
    const styleKey='enoch-world.outfit',launchKey='enoch-world.launch';
    let pending,saved;
    try{
      pending=JSON.parse(sessionStorage.getItem(launchKey));sessionStorage.removeItem(launchKey);
      saved=JSON.parse(localStorage.getItem(styleKey));
    }catch{}
    const chosen={},buttons={},rows={},pickers={},tabs=[...get('styleTabs').children];
    const edit=get('customize'),wardrobe=get('wardrobe');
    const details=document.createElement('div');details.id='details';
    const custom=value=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value);
    const defaultIndex=part=>part==='Skin'?2:0;
    let front=true,tab='Clothes';
    function dress(){
      const outfit={},visible=groups[tab];
      for(const [part,options] of Object.entries(styles)){
        outfit[part]=options[chosen[part]]??chosen[part];
        rows[part].hidden=!visible.includes(part);
        buttons[part].forEach((button,i)=>button.setAttribute('aria-pressed',String(chosen[part]===i)));
        if(pickers[part]){
          pickers[part].value=outfit[part];
          pickers[part].parentNode.classList.toggle('edited',custom(chosen[part]));
        }
      }
      details.hidden=!visible.some(part=>part in extra);
      for(const [part,initial] of Object.entries(extra)){
        const input=pickers[part];
        input.parentNode.hidden=!visible.includes(part);
        // Match the linked trim to the base colour until it is edited.
        let value=chosen[part]||initial;
        if(!chosen[part]&&['Sleeves','Pockets','Flap'].includes(part)){
          const linked=new THREE.Color(part==='Sleeves'?outfit.Jacket:outfit.Pack);
          if(part==='Flap')linked.multiplyScalar(.64);
          else linked.lerp(new THREE.Color(0xffedc7),part==='Sleeves'?.14:.34);
          value='#'+linked.getHexString();
        }
        input.value=value;
        if(chosen[part])outfit[part]=chosen[part];
      }
      tabs.forEach(button=>button.setAttribute('aria-pressed',String(button.textContent===tab)));
      const active=wardrobe.hidden?'':tab;
      screen.dataset.preview=active;
      hiker.customize(outfit,active);
      hiker.root.rotation.y=front?Math.PI-.16:-.16;
      preview();
    }
    function save(){
      dress();
      try{localStorage.setItem(styleKey,JSON.stringify(chosen))}catch{}
    }
    function colorControl(parent,part,compact){
      const label=document.createElement('label'),input=pickers[part]=document.createElement('input');
      label.className=compact?'picker':'detail';
      label.title='Custom '+part.toLowerCase()+' color';
      if(!compact)label.textContent=part;
      input.type='color';input.setAttribute('aria-label','Custom '+part);
      input.oninput=()=>{chosen[part]=input.value;save()};
      label.append(input);parent.append(label);
    }
    for(const [part,options] of Object.entries(styles)){
      const index=saved?.[part];
      chosen[part]=(Number.isInteger(index)&&index>=0&&index<options.length||names[part]&&custom(index))?index:defaultIndex(part);
      const row=rows[part]=document.createElement('div');
      row.setAttribute('role','group');row.setAttribute('aria-label',part);
      if(names[part]){
        const heading=document.createElement('span');heading.textContent=part;row.append(heading);
      }else row.className='designs'+(options.length>4?' full':'');
      buttons[part]=options.map((value,i)=>{
        const button=document.createElement('button');
        button.title=names[part]?.[i]||value;
        button.setAttribute('aria-label',part+' · '+button.title);
        if(names[part])button.style.setProperty('--swatch',value);
        else button.textContent=value;
        button.onclick=()=>{chosen[part]=i;save()};
        row.append(button);return button;
      });
      if(names[part])colorControl(row,part,true);
      get('colours').append(row);
    }
    for(const part of Object.keys(extra)){
      if(custom(saved?.[part]))chosen[part]=saved[part];
      colorControl(details,part,false);
    }
    get('colours').append(details);
    get('resetColours').onclick=()=>{
      for(const part of groups[tab]){
        if(names[part])chosen[part]=defaultIndex(part);
        if(part in extra)delete chosen[part];
      }
      save();
    };
    tabs.forEach(button=>button.onclick=()=>{tab=button.textContent;front=tab!=='Pack';dress()});
    get('turnHiker').onclick=()=>{front=!front;dress()};
    edit.onclick=()=>{
      wardrobe.hidden=!wardrobe.hidden;
      screen.classList.toggle('dressing',!wardrobe.hidden);
      edit.textContent=wardrobe.hidden?'Customize':'Done';
      front=wardrobe.hidden||tab!=='Pack';dress();
    };
    dress();
    edit.disabled=play.disabled=false;
    play.querySelector('span').textContent='Play';
    play.onclick=()=>{
      if(screen.hidden||play.disabled)return;
      if(!wardrobe.hidden)edit.click();
      const mode=screen.querySelector('input:checked').value;
      const requested=seed.value.trim();
      if(requested!==W.requestedSeed&&requested!==W.seed){
        // Terrain loads before rendering. Carry this one Play gesture across
        // the rebuild. A normal reload or shared link still opens the menu.
        const url=new URL(location.href);
        if(requested)url.searchParams.set('seed',requested);else url.searchParams.delete('seed');
        try{sessionStorage.setItem(launchKey,JSON.stringify({mode,seed:requested}))}catch{}
        play.disabled=true;play.querySelector('span').textContent='Loading…';
        location.replace(url.href);return;
      }
      begin(mode);
    };
    if(pending?.seed===W.requestedSeed&&['god','survival'].includes(pending.mode))begin(pending.mode);
  };
})(Enoch);

;
(function(W){
  const T=THREE,span=3,half=span/2;
  const costs=W.buildCosts={Wall:2,Door:2,Fence:1,Roof:3,Remove:0};
  // Walls share cell edges. Roof panels cover a single cell.
  function panel(type){
    const b=W.sceneryBatch(),wood=0x91522d;
    if(type==='Roof'){
      for(let i=0;i<10;i++)b.box(i%2?0x633e2e:0x754833,0,2.92,i*.3-1.35,3,.16,.299);
      for(const s of [-1,1])b.box(wood,s*1.14,2.78,0,.12,.14,3);
    }else{
      const fence=type==='Fence',door=type==='Door',h=fence?.74:2.86;
      for(const s of [-1,1]){
        b.box(wood,s*1.433,h/2,0,.143,h,.205);
        if(door)b.box(0x744329,s*.764,1.13,0,.135,2.26,.23);
        if(fence)b.box(0xc29758,s*1.433,h,0,.17,.071,.23);
      }
      const rows=fence?2:10;
      for(let i=0;i<rows;i++){
        const y=fence?.27+i*.36:.142+.284*i,color=i%2?0xc58a50:0xd09960;
        if(door&&y<2.26){
          for(const s of [-1,1])b.box(color,s*1.082,y,0,.58,.276,.133);
        }else b.box(color,0,y,0,2.85,fence?.17:.276,.133);
      }
      if(!fence)b.box(0x78432b,0,2.78,0,3,.16,.2);
      if(door)b.box(wood,0,2.25,0,1.62,.15,.23);
    }
    const frame=b.build(new T.Group(),'Built '+type.toLowerCase());
    if(type==='Door'){
      // Two half-width doors slide behind their jambs to keep the opening clear.
      for(const side of [-1,1]){
        const leaf=W.sceneryBatch();
        for(let i=0;i<4;i++)leaf.box(i%2?0x804925:0x92542b,(i-1.5)*.174,1.08,0,.169,2.16,.063);
        for(const y of [.21,1.93])leaf.box(0x613a28,0,y,0,.69,.123,.083);
        for(const face of [-1,1]){
          leaf.box(0x443331,-side*.227,1.07,.05*face,.106,.246,.037);
          leaf.add(new T.DodecahedronGeometry(.068),0xffbf53,-side*.227,1.07,.1*face);
        }
        const piece=leaf.build(frame,'Sliding door');
        piece.position.set(side*.35,0,.163);
      }
    }
    return frame;
  }
  W.building=function(scene,forest,delve,garden,work,sound){
    const bar=document.getElementById('buildBar'),readout=document.getElementById('buildInfo');
    const parts=new Map(),models={},buttons=[],sliding=new Set();
    let type='Wall',active=false,plan=null;
    const tint=new T.MeshBasicMaterial({color:0x42ffbc,transparent:true,opacity:.55,depthWrite:false});
    const preview=new T.Mesh(new T.BufferGeometry(),tint);
    preview.name='Build preview';preview.visible=false;scene.add(preview);
    for(const key of Object.keys(costs)){
      if(key!=='Remove')models[key]=panel(key);
      const btn=document.createElement('button');
      btn.textContent=key;btn.dataset.part=key;
      btn.onclick=()=>{type=key;btn.blur();select()};
      buttons.push(btn);bar.insertBefore(btn,bar.lastElementChild);
    }
    function select(){
      for(const btn of buttons)btn.setAttribute('aria-pressed',String(btn.dataset.part===type));
    }
    function toggle(on=!active){
      if(on&&delve.inside)return;
      active=on;bar.hidden=!on;preview.visible=false;plan=null;select();
      document.body.classList.toggle('building',on);
    }
    document.getElementById('endBuild').onclick=e=>{toggle(false);e.currentTarget.blur()};
    const snap=(value,origin,edge)=>origin+span*(Math.round((value-origin)/span-edge)+edge);
    function update(p,yaw,dt=0){
      for(const part of sliding){
        part.slide=T.MathUtils.clamp(part.slide+dt*(part.open?4:-4),0,1);
        const offset=.35+.7*part.slide;
        part.mesh.children[0].position.x=-offset;
        part.mesh.children[1].position.x=offset;
        if(part.slide===Number(part.open))sliding.delete(part);
      }
      if(!active)return;
      if(delve.inside){toggle(false);return}
      const s=Math.sin(yaw),c=Math.cos(yaw),side=Math.abs(s)>Math.abs(c);
      const x=p.x-s*2.64,z=p.z-c*2.64;
      const edgeX=snap(x,W.spawn.x,side?.5:0),edgeZ=snap(z,W.spawn.z,side?0:.5);
      const tileX=snap(x,W.spawn.x,0),tileZ=snap(z,W.spawn.z,0);
      const edgeKey=edgeX+','+edgeZ,tileKey=tileX+','+tileZ;
      const removing=type==='Remove',roof=type==='Roof'||(removing&&!parts.has(edgeKey));
      const key=roof?tileKey:edgeKey,old=parts.get(key);
      const px=roof?tileX:edgeX,pz=roof?tileZ:edgeZ;
      const bill=W.mode==='god'?0:costs[type];
      const planned=bill&&type in work.plans;
      const enough=planned?work.plans[type]>0:work.wood>=bill;
      const nearPlayer=Math.abs((side?p.x-px:p.z-pz))<.47&&Math.abs(side?p.z-pz:p.x-px)<1.85;
      let valid=removing?!!old:!old&&parts.size<300&&(roof||!nearPlayer);
      if(!removing&&valid){
        for(const u of [-1.42,0,1.42])for(const v of roof?[-1.42,0,1.42]:[0]){
          const a=px+(side?v:u),b=pz+(side?u:v);
          if(W.ground(a,b)!==0||forest.blocked(a,0,b,.83)||delve.blocked(a,.4,b,.84,false)||
             (!roof&&(work.furniture(a,.43,b,.72)||garden.near({x:a,y:0,z:b}))))valid=false;
        }
        if(roof&&p.y>1&&p.y<3&&Math.abs(p.x-px)<1.78&&Math.abs(p.z-pz)<1.78)valid=false;
      }
      plan={key,px,pz,side,old,bill,valid};
      const text=!valid?(removing?'Aim at a piece':old?'Already built':parts.size>=300?'Build limit reached':'Choose a clear spot'):removing?'Remove piece':
        planned?(enough?type+' blueprints  ·  '+work.plans[type]:'Craft a '+type.toLowerCase()+' blueprint'):
        (bill?bill+' wood  ·  '+work.wood+' held':'Free build');
      if(readout.textContent!==text)readout.textContent=text;
      preview.visible=!old&&!removing||!!old&&removing;
      preview.geometry=old?old.mesh.geometry:models[removing?'Wall':type].geometry;
      preview.rotation.y=side?Math.PI/2:0;
      preview.position.set(px,.012,pz);
      tint.color.setHex(removing||!valid||!enough?0xff5950:0x60ffcb);
    }
    function place(p,yaw){
      update(p,yaw);
      if(!plan?.valid)return;
      const {key,old,bill,px,pz,side}=plan;
      if(old){
        old.mesh.removeFromParent();parts.delete(key);sliding.delete(old);
        if(old.bill)work.collect(0,old.bill);
      }else{
        if(!work.payBuild(type)){work.message(type in work.plans?'Needs a '+type.toLowerCase()+' blueprint':'Needs wood');return}
        const mesh=models[type].clone();
        mesh.position.set(px,0,pz);
        mesh.rotation.y=side?Math.PI/2:0;
        scene.add(mesh);parts.set(key,{mesh,type,bill,x:px,z:pz,side,slide:0,open:false});
      }
      sound.craft();update(p,yaw);
    }
    function blocked(x,y,z,r){
      if(y>3+r||y<-.3)return false;
      for(const part of parts.values()){
        const dx=Math.abs(x-part.x),dz=Math.abs(z-part.z);
        if(dx>half+r||dz>half+r)continue;
        if(part.type==='Roof'){if(y>2.72-r)return true;continue}
        if((part.side?dx:dz)>.109+r)continue;
        if(part.type==='Door'&&part.slide>.9&&(part.side?dz:dx)<.69-r&&y<2.14-r)continue;
        if(y<(part.type==='Fence'?.8:2.87)+r)return true;
      }
      return false;
    }
    function near(p){
      if(active||p.y>1.6)return;
      let door,best=2.4;
      for(const part of parts.values()){
        if(part.type!=='Door')continue;
        const d=Math.hypot(p.x-part.x,p.z-part.z);
        if(d<best){door=part;best=d}
      }
      if(!door)return;
      return {x:door.x,y:1.25,z:door.z,label:door.open?'Close door':'Open door',harvest(){
        if(!door.mesh.parent)return;
        const dx=Math.abs(door.x-p.x),dz=Math.abs(door.z-p.z);
        if(door.open&&(door.side?dx:dz)<.45&&(door.side?dz:dx)<.96)return;
        door.open=!door.open;sliding.add(door);sound.craft();
      }};
    }
    function roof(x,z){
      if(!parts.size)return false;
      return parts.has(snap(x,W.spawn.x,0)+','+snap(z,W.spawn.z,0));
    }
    return {toggle,update,place,blocked,roof,near,get active(){return active}};
  };
})(Enoch);

;
(function(W){
  const T=THREE,canvas=document.querySelector('#world');
  const renderer=new T.WebGLRenderer({canvas,antialias:true});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(68,1,.04,2200);
  const sky=W.sky(scene);
  const orchard=W.orchard(scene);
  const spruces=[],land=W.terrain(scene,orchard.trees,spruces);
  const elves=W.elves(scene,spruces,orchard.mushrooms);
  const woods=W.woods(scene,orchard.trees,spruces);
  orchard.plantMushrooms(spruces);
  const sound=W.sound();
  const vitals=W.vitals(woods),eating=W.eating(orchard,vitals,sound);
  const grass=W.grass(scene),hiker=W.hiker(scene,orchard,eating,vitals,woods.held,camera);
  const crossing=W.crossing(scene,vitals),rocks=W.rocks(scene,orchard.trees,spruces);
  const falls=W.waterfalls(scene);
  const forest=W.forest(scene,orchard.trees,spruces);
  function solid(x,y,z,r,cameraRay=false){
    if(delve.blocked(x,y,z,r,cameraRay))return true;
    if(delve.inside)return false;
    if(work.blocked(x,y,z,r))return true;
    if(crossing.blocked(x,y,z,r)||falls.blocked(x,y,z,r)||elves.blocked(x,y,z,r,vitals.small,cameraRay))return true;
    const feet=y-(cameraRay?r:.44);
    return forest.blocked(x,feet,z,r,cameraRay?null:p);
  }
  const work=W.workshop(scene,sound,buildSite,vitals,beginBuild);
  const delve=W.caves(scene,forest,sound,vitals,work,changeRoom);
  const farm=W.farm(scene,forest,work,delve,sound);
  const garden=W.garden(scene,forest,orchard,work);
  const builder=W.building(scene,forest,delve,garden,work,sound);
  work.structures=builder;
  const people=W.people(scene,vitals,sound,delve,farm,solid);
  const drops=W.drops(scene,orchard,woods,delve,work,garden,solid);
  eating.onCore=()=>work.collect(4,1);
  function beginBuild(){
    if(settings.paused||fallen||delve.inside)return;
    inventory.close();mouse.free();builder.toggle(true);builder.update(p,yaw);
  }
  function buildSite(){
    if(delve.inside||swimming||(!grounded&&!flying)||(p.y!==0&&!flying))return null;
    for(const turn of [0,1,-1,2,-2,Math.PI]){
      const angle=yaw+turn,x=p.x-2.1*Math.sin(angle),z=p.z-2.1*Math.cos(angle);
      if(forest.blocked(x,0,z,1.3)||delve.blocked(x,.5,z,1.5,false)||garden.near({x,y:0,z})||work.blocked(x,.4,z,1.3))continue;
      if([0,1,2,3].every(i=>W.ground(x+(i%2?1:-1),z+(i<2?1:-1))===0))return {x,y:0,z,yaw:angle};
    }
    return null;
  }
  function changeRoom(destination,x,z,angle){
    builder.toggle(false);farm.release();
    destination.add(hiker.root,camera,scene.getObjectByName('Mushroom visions')||delve.room.getObjectByName('Mushroom visions'));
    stop();mouse.free();inventory.close();swim(false);
    p.set(x,delve.inside?0:W.ground(x,z),z);
    grounded=true;vy=shoulder=0;yaw=angle;pitch=-.14;arm=wanted=defaultArm;
    hiker.reset();
  }
  const watch=document.getElementById('watch');
  function draw(){
    const now=W.uniforms.seconds.value;
    sky(now);
    watch.hidden=(!inventory.hasWatch&&inventory.equipped?.type!=='watch')||!!fallen;
    if(!watch.hidden){
      const value=W.clockText(now);
      if(watch.textContent!==value)watch.textContent=value;
    }
    renderer.render(delve.inside?delve.room:scene,camera);
  }
  const visions=W.visions(scene,canvas,orchard.heldMushroom.geometry);
  const p=W.uniforms.feet.value,keys=new Set(),stick=new T.Vector2();
  p.set(W.spawn.x,0,W.spawn.z);
  const up=new T.Vector3(0,1,0),dir=new T.Vector3(),back=new T.Vector3();
  const clamp=T.MathUtils.clamp,defaultArm=3.9,defaultPitch=-.09;
  let yaw=0,pitch=defaultPitch,shoulder=0,vy=0,grounded=true,arm=defaultArm,wanted=defaultArm;

  const start=document.getElementById('start');
  let last=performance.now(),frameId,ready=false;
  const settings=W.settings({
    sound,vitals,
    pause(){
      delve.directions(p,yaw);sound.pause(true);
      cancelAnimationFrame(frameId);
      stop();mouse.free();
    },
    resume(){
      sound.pause(false);
      last=performance.now();
      frameId=requestAnimationFrame(frame);
    },
    release:()=>mouse.free(),
    redraw:resize
  });
  function resize(){
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.5)*settings.profile.scale);
    renderer.setSize(innerWidth,innerHeight,false);
    camera.aspect=innerWidth/innerHeight;
    camera.updateProjectionMatrix();
    if(!start.hidden){
      if(ready)preview();
      return;
    }
    if(settings.paused){
      // Only repaint the frozen scene. Never step simulation from the menu.
      grass(camera.position,settings.profile.grass);
      draw();
    }
  }
  addEventListener('resize',resize);resize();
  const humanDepth={enter:1.52,float:1.36},chickenDepth={enter:.49,float:.42};
  let flying=false,swimming=false,liftTo=0;
  function swim(active){
    if(active===swimming)return;
    swimming=active;
    grounded=!active;
    vy=0;
    document.body.classList.toggle('swimming',active);
  }
  const flightButton=document.getElementById('fly');
  flightButton.onclick=()=>{if(W.mode==='god')toggleFlight();flightButton.blur()};
  function toggleFlight(){
    if(settings.paused||settings.browsing||fallen)return;
    if(delve.inside||vitals.wandering||eating.meal?.forced||(!flying&&(W.pass.inside||elves.inside||falls.underRock(p))))return;
    swim(false);
    flying=!flying;
    if(flying&&pitch===defaultPitch)pitch=0;
    grounded=false;
    vy=0;
    liftTo=flying?Math.max(p.y,Math.max(falls.floor(p.x,p.y,p.z),W.waterLevel)+3):0;
    showFlight();
  }
  function showFlight(){
    document.body.classList.toggle('flying',flying);
    flightButton.setAttribute('aria-pressed',String(flying));
    flightButton.querySelector('span').textContent=flying?'Land':'Fly';
  }
  function jump(){if(!elves.inside&&grounded&&!vitals.wandering&&!eating.meal?.forced){grounded=false;vy=4.2;sound.jump()}}
  const hotbar=document.getElementById('hotbar'),jumpButton=document.querySelector('#jump');
  jumpButton.onclick=()=>{jump();jumpButton.blur()};
  const shield=document.getElementById('block');
  let guarding=false;
  shield.onpointerdown=e=>{
    if(settings.paused||fallen)return;
    e.preventDefault();shield.setPointerCapture(e.pointerId);keys.add('block');
  };
  shield.onlostpointercapture=shield.onpointercancel=shield.onpointerup=()=>keys.delete('block');
  const controls=settings.controls,inventory=W.inventory(settings,orchard,eating,woods,rocks,elves,vitals,sound,work,delve,garden,
    (item,thrown)=>!fallen&&drops.release(item,thrown,p,yaw,pitch,W.uniforms.seconds.value),
    type=>people.spawn(type,p,yaw));
  // A swipe on the canvas can suppress the next synthetic click on mobile.
  // Handle releases inside the button once, even with the stick still held.
  for(const button of [flightButton,...document.querySelectorAll('#buildBar button'),document.getElementById('pick'),
    document.getElementById('settingsButton'),document.getElementById('inventoryButton'),...hotbar.children]){
    button.addEventListener('touchend',e=>{
      e.preventDefault();
      const t=e.changedTouches[0];
      if(button.contains(document.elementFromPoint(t.clientX,t.clientY)))button.click();
    },{passive:false});
  }
  function zoom(by){wanted=clamp(wanted+by,0,15)}
  addEventListener('keydown',e=>{
    if(settings.paused||fallen||e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.target.tagName==='BUTTON'&&(!settings.browsing||e.code==='Space'))return;
    const action=controls.action(e);
    if(!action||action==='inventory'||action==='settings')return;
    e.preventDefault();
    if(action==='build'){
      if(!e.repeat){if(builder.active)builder.toggle(false);else beginBuild()}
      return;
    }
    if(builder.active&&!settings.browsing&&(action==='pick'||action==='throw'||action==='drop'||action.startsWith('slot')))return;
    if(action==='throw'||action==='drop'){
      if(!e.repeat)inventory.drop(action==='throw');
      return;
    }
    if(action.startsWith('slot')){
      if(!e.repeat)inventory.useSlot(Number(action.slice(4)));
      return;
    }
    if(action==='fly'){
      if(!e.repeat)toggleFlight();
      return;
    }
    keys.add(action);
    if(action==='pick'&&!e.repeat)inventory.take();
    if(action==='jump'&&!e.repeat)jump();
    if(action==='farther')zoom(.75);
    if(action==='closer')zoom(-.75);
    if(action==='reset')wanted=defaultArm;
  });
  addEventListener('keyup',e=>keys.delete(controls.action(e)));
  function look(dx,dy,sensitivity=1){
    const speed=.004*sensitivity;
    yaw-=clamp(dx,-180,180)*speed;
    pitch=clamp(pitch-clamp(dy,-180,180)*speed,-1.48,1.48);
  }
  let swingAt=-Infinity,cooldown=.55;
  function useItem(){
    if(builder.active){
      if(!fallen&&!settings.paused&&!settings.browsing)builder.place(p,yaw);
      return;
    }
    const now=W.uniforms.seconds.value;
    if(fallen||keys.has('block')||inventory.equipped?.type==='watch'||now-swingAt<cooldown-1e-7)return;
    inventory.useHeld(item=>{
      if(item.type==='lead')return;
      swingAt=now;
      cooldown=item.kind==='rock'?.55:[.5,.44,.39,.34][item.tier];
      if(delve.inside){delve.swing(p,yaw,item,now);return}
      if(people.strike(p,yaw,item)||farm.strike(p,yaw,item,now))return;
      if(item.type==='pickaxe'){
        sound.chop(forest.clearStump(p,yaw,now)?2:0);return;
      }
      if(item.type==='hoe'){
        const leaves=forest.gather(p,yaw,now,item.tier);
        if(leaves)work.collect(13,leaves);
        sound.chop(leaves?1:0);return;
      }
      if(item.type==='shovel'){
        if(grounded&&!swimming)garden.dig(p,yaw,work,delve);
        return;
      }
      if(item.kind!=='rock'&&item.type!=='axe'){sound.slash(false);return}
      const hits=forest.chop(p,yaw,now,item.kind==='rock'?1:[2,3,5,10][item.tier]);
      sound.chop(hits);
      if(hits&&hits<10)work.message('Tree  ·  '+hits+' / 10');
    });
  }
  const mouse=W.mouse(canvas,(dx,dy)=>look(dx,dy,settings.sensitivity),settings,useItem,inventory.quickMove,()=>{
    if(!builder.active&&!fallen&&!settings.browsing)inventory.drop(true);
  });
  // Listen on the window so the scroll wheel still works during pointer lock.
  addEventListener('wheel',e=>{
    if(settings.paused||fallen||e.target.closest?.("#inventory"))return;
    e.preventDefault();
    zoom(clamp(e.deltaY*(e.deltaMode===1?18:e.deltaMode===2?300:1),-800,800)*.008*controls.wheel);
  },{passive:false});

  let turn,walk,pinch,tap;
  function stop(){
    keys.clear();stick.set(0,0);
    turn=walk=pinch=tap=null;
  }
  addEventListener('blur',stop);
  if(navigator.maxTouchPoints)document.body.classList.add('touch');
  function distance(a,b){return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)}
  canvas.onpointerdown=e=>{
    if(settings.paused||fallen||e.pointerType==='mouse')return;
    tap=turn||walk?null:e;
    canvas.setPointerCapture(e.pointerId);
    if((e.clientX<innerWidth*.5)===controls.walkLeft&&!walk)walk=e;
    else if(turn)pinch=e;
    else turn=e;
  };
  canvas.onpointermove=e=>{
    if(settings.paused||fallen||e.pointerType==='mouse')return;
    if(tap&&distance(tap,e)>8)tap=null;
    if(pinch&&turn&&(e.pointerId===pinch.pointerId||e.pointerId===turn.pointerId)){
      const before=distance(pinch,turn);
      if(e.pointerId===pinch.pointerId)pinch=e;else turn=e;
      zoom((before-distance(pinch,turn))*.024);
    }else if(turn?.pointerId===e.pointerId){
      look(e.clientX-turn.clientX,e.clientY-turn.clientY,settings.sensitivity);turn=e;
    }else if(walk?.pointerId===e.pointerId){
      stick.set((e.clientX-walk.clientX)/50,(e.clientY-walk.clientY)/50).clampLength(0,1);
    }
  };
  canvas.onpointerup=e=>{
    if(tap?.pointerId===e.pointerId)useItem();
    tap=null;
  };
  canvas.onlostpointercapture=e=>{
    if(tap?.pointerId===e.pointerId)tap=null;
    if(walk?.pointerId===e.pointerId){walk=null;stick.set(0,0)}
    if(turn?.pointerId===e.pointerId){turn=pinch;pinch=null}
    if(pinch?.pointerId===e.pointerId)pinch=null;
  };
  // Pull the camera along the view ray, stopping in front of any hillside.
  // At zero distance the camera is exactly at eye height, with the same lens.
  let leadView=0;
  function follow(dt){
    arm=T.MathUtils.damp(arm,wanted,14,dt);
    if(Math.abs(arm-wanted)<.003)arm=wanted;
    // Look over the follower in third person without changing flight or mouse aim.
    leadView=T.MathUtils.damp(leadView,farm.leading&&!flying?.36:0,9,dt);
    if(!flying&&leadView>.0001)camera.rotation.x-=leadView*clamp((arm-.6)/1.6,0,1)*clamp(1-Math.abs(pitch),0,1);
    back.set(0,0,1).applyQuaternion(camera.quaternion);
    // Ease over the right shoulder. Sweep this same camera ray against
    // the mountains and bring it back to the eyes in first person.
    shoulder=T.MathUtils.damp(shoulder,mouse.aiming?1:0,16,dt);
    if(shoulder>.001){
      const offset=shoulder*.7/Math.max(arm,2.8);
      back.x+=Math.cos(yaw)*offset;
      back.z-=Math.sin(yaw)*offset;
      back.normalize();
    }
    const water=delve.inside?-Infinity:W.waterLevel;
    const eye=Math.max(p.y+(vitals.small?1.06:1.65),water+.24);
    const base=Math.max(water+.32,eye-(vitals.small?.2:.45)*clamp(arm/2.5,0,1));
    const distance=arm;
    let length=distance;
    for(let t=.08;t<distance+.08;t+=.08){
      const d=Math.min(distance,t);
      const h=delve.inside?delve.floor(p.x+back.x*d,p.z+back.z*d):Math.max(W.waterLevel,W.ground(p.x+back.x*d,p.z+back.z*d));
      if(base+back.y*d<h+.23||solid(p.x+back.x*d,base+back.y*d,p.z+back.z*d,.1,true)){length=Math.max(0,d-.1);break}
    }
    const firstPerson=length<.52;
    camera.position.copy(p);
    camera.position.y=firstPerson?eye:base;
    if(!firstPerson)camera.position.addScaledVector(back,length);
    return firstPerson;
  }
  const death=document.getElementById('death'),respawn=document.getElementById('respawn');
  const damageEdge=document.getElementById('damageEdge');
  let previousHit=0;
  function showHit(strength){
    if(previousHit===strength)return;
    damageEdge.style.opacity=strength;previousHit=strength;
  }
  let fallen=null,tumble=0;
  const target=new T.Vector3(),offset=new T.Vector3();
  death.oncancel=e=>e.preventDefault();
  addEventListener('keydown',e=>{
    if(!fallen)return;
    if(e.repeat)e.preventDefault();
    e.stopImmediatePropagation();
  },true);
  function die(velocity){
    builder.toggle(false);farm.release();
    inventory.close();stop();mouse.free();eating.cancel();
    document.body.classList.remove('drowning');
    W.uniforms.wake.value.set(0,0,0);
    W.uniforms.fallen.value=1;
    hiker.root.visible=true;
    if(!fallen)fallen=hiker.fall(velocity);
    tumble=0;
    death.showModal();
  }
  function showFall(dt){
    showHit(Math.max(0,previousHit-dt*2));
    if(!hotbar.hidden)hotbar.hidden=true;
    fallen.update(dt);
    p.copy(fallen.center);
    // Use a raised view even after a first-person death. Keep the body below the title.
    const scale=Math.max(1,.76/camera.aspect);
    target.copy(p);
    target.y+=.55*scale;
    if(tumble)offset.set(0,1.75,3.35).multiplyScalar(scale);
    else offset.set(0,2.55,1.96).applyAxisAngle(up,yaw+1.02).multiplyScalar(scale);
    camera.position.copy(target).add(offset);
    const c=camera.position;
    c.y=delve.inside?Math.max(c.y,delve.floor(c.x,c.z)+.5):Math.max(c.y,W.ground(c.x,c.z)+.5,W.waterLevel+1);
    if(tumble){
      c.z=Math.min(c.z,W.pass.z+10.3);
      c.y=Math.min(c.y,W.pass.y+10.3);
    }
    camera.lookAt(target);
    if(delve.inside)return;
    crossing.update(p,W.uniforms.seconds.value);
    land(c);grass(c,settings.profile.grass);
  }
  respawn.onclick=()=>{
    if(!fallen)return;
    fallen.restore();fallen=null;
    death.close();
    if(delve.inside){delve.leave();changeRoom(scene,W.spawn.x,W.spawn.z,0)}
    stop();swim(false);flying=false;grounded=true;
    showFlight();
    vy=liftTo=yaw=shoulder=0;
    pitch=defaultPitch;arm=wanted=defaultArm;
    W.uniforms.fallen.value=0;
    p.set(W.spawn.x,0,W.spawn.z);
    crossing.reset();vitals.reset(true);hiker.reset();
    last=performance.now();
    update(0);
    draw();
  };
  function arrive(x,z){
    stop();inventory.close();mouse.free();
    p.set(x,W.ground(x,z),z);
    hiker.reset();grounded=true;vy=yaw=shoulder=0;
    pitch=defaultPitch;arm=wanted=defaultArm;
  }
  function crash(speed){
    builder.toggle(false);farm.release();
    sound.crash();
    stop();inventory.close();mouse.free();
    W.uniforms.wake.value.set(0,0,0);
    const side=Math.sign(speed);
    fallen=hiker.fall(new T.Vector3(side*18,16,1.6),-side*11);
    tumble=2.65;
    showFall(0);
  }
  function updateFall(dt){
    if(tumble){
      // Traffic and survival timers continue during the flight.
      W.uniforms.seconds.value+=dt;
      eating.update(W.uniforms.seconds.value);
      vitals.update(dt);
      visions(p,vitals.visions);
      if(vitals.dead)die();
      else if((tumble-=dt)<=0){
        tumble=0;fallen.restore();fallen=null;
        crossing.retry();
        arrive(W.pass.x,W.pass.z+12.8);
        update(0);
        return;
      }
    }
    showFall(dt);
  }
  document.body.addEventListener('animationend',e=>{
    if(e.animationName==='homecoming')document.body.classList.remove('homecoming');
  });
  const k=name=>Number(keys.has(name));
  function update(dt){
    if(fallen){updateFall(dt);return}
    if(hotbar.hidden)hotbar.hidden=false;
    W.uniforms.seconds.value+=dt;
    forest.update(W.uniforms.seconds.value);
    const indoor=delve.inside;
    garden.update(W.uniforms.seconds.value);
    yaw+=dt*2*(k('turnLeft')-k('turnRight'));
    dir.set(k('right')-k('left')+stick.x,0,k('back')-k('forward')+k('down')-k('up')+stick.y)
      .clampLength(0,1);
    const guard=!!(k('block')&&!swimming&&!flying&&!settings.browsing&&!eating.meal&&!vitals.small);
    if(guard!==guarding){
      guarding=guard;
      shield.setAttribute('aria-pressed',String(guard));
      document.body.classList.toggle('blocking',guard);
    }
    const sprint=!guard&&!vitals.wandering&&!flying&&!swimming&&!vitals.winged&&vitals.canSprint&&k('sprint');
    const speed=flying?22:swimming?(vitals.small?3.2:2.5):guard?1.95:sprint?8:4;
    camera.rotation.set(pitch,yaw,0,'YXZ');
    // In flight, W/S follow the view and A/D stay on the screen's horizontal axis.
    if(eating.meal?.forced)dir.set(0,0,0);
    else if(vitals.wandering)dir.set(-Math.sin(vitals.wanderYaw),0,-Math.cos(vitals.wanderYaw));
    else if(flying)dir.applyQuaternion(camera.quaternion);
    else{
      dir.applyAxisAngle(up,yaw);
      if(!indoor)vitals.pull(dir,dt,p,W.uniforms.seconds.value);
    }
    // The bird starts floating as the water reaches its belly.
    const {enter:swimDepth,float:floatDepth}=vitals.small?chickenDepth:humanDepth;
    let travel=0,hit=0;
    // Small steps prevent tunneling across a sharp ridge during a jump.
    for(let remaining=dt;remaining>0;remaining-=1/90){
      const step=Math.min(remaining,1/90);
      const dx=dir.x*speed*step,dz=dir.z*speed*step;
      const terrain=indoor?delve.floor(p.x,p.z):falls.floor(p.x,p.y,p.z);
      const rise=grounded?(indoor?delve.floor(p.x+dx,p.z+dz):falls.floor(p.x+dx,p.y,p.z+dz))-terrain:0;
      const horizontal=Math.hypot(dx,dz);
      const scale=horizontal?horizontal/Math.hypot(horizontal,rise):1;
      const previousX=p.x,previousZ=p.z;
      const x=W.wrap(p.x+dx*scale),z=W.wrap(p.z+dz*scale);
      if(!solid(x,p.y+.44,p.z,.24))p.x=x;
      if(!solid(p.x,p.y+.44,z,.24))p.z=z;
      const surface=indoor?delve.floor(p.x,p.z):falls.floor(p.x,p.y,p.z);
      const crown=p.y>=W.treeHeight&&forest.blocked(p.x,W.treeHeight-.01,p.z,.24)?W.treeHeight:-Infinity;
      const roof=!indoor&&builder.roof(p.x,p.z);
      const floor=Math.max(surface,crown,roof&&p.y>=3?3:-Infinity);
      const ceiling=(indoor?surface+7:roof&&p.y<3?2.71:Infinity)-(vitals.small?1.24:1.82);
      if(grounded&&p.y>terrain+.1&&floor<p.y-.1&&surface>=W.waterLevel)grounded=false;
      if(flying){
        if(liftTo>p.y){
          p.y=Math.min(liftTo,p.y+6*step);
        }else{
          liftTo=0;
          p.y+=dir.y*speed*step;
        }
        p.y=clamp(p.y,Math.max(floor,Math.max(surface,W.waterLevel)+.65),Math.min(ceiling,W.flightCeiling));
      }else{
        const depth=indoor?-Infinity:W.waterLevel-floor;
        if(!grounded&&!swimming){
          const before=p.y,previousVy=vy;
          p.y+=vy*step-.5*9.81*step*step;
          vy=Math.max(-55,vy-9.81*step);
          if(depth>0&&before>W.waterLevel&&p.y<=W.waterLevel){
            sound.land(-vy,true);
            vitals.land(Math.sqrt(previousVy**2+2*9.81*(before-W.waterLevel)),depth);
          }
          if(p.y>=ceiling){p.y=ceiling;vy=Math.min(0,vy)}
          if(p.y<=floor){
            if(depth<=0){sound.land(-vy,false);vitals.land(Math.sqrt(Math.max(0,previousVy**2+2*9.81*(before-floor))))}
            grounded=true;vy=0;
          }
        }
        // Test both the bottom and the player so jumping over water works.
        // Exit a little shallower to avoid flickering on the boundary.
        if(swimming)swim(depth>floatDepth);
        else if(depth>=swimDepth&&(grounded||p.y<=W.waterLevel-swimDepth))swim(true);
        if(swimming){
          const surface=W.waterLevel-floatDepth;
          p.y=T.MathUtils.damp(clamp(p.y,W.waterLevel-swimDepth,surface),surface,10,step);
        }else if(grounded)p.y=floor;
      }
      if(p.x!==previousX||p.z!==previousZ)travel+=horizontal;
      const event=!indoor&&crossing.step(p,previousZ,W.uniforms.seconds.value-remaining+step,flying,grounded);
      if(event==='home'){
        vitals.human();arrive(W.spawn.x,W.spawn.z);
        document.body.classList.add('homecoming');
        dir.set(0,0,0);travel=0;
        break;
      }
      if(event){hit=event;break}
    }
    eating.update(W.uniforms.seconds.value);
    const now=W.uniforms.seconds.value;
    if(!indoor&&grounded&&!flying){
      const wood=forest.collectWood(p,now);
      if(wood){work.collect(0,wood);sound.pickup(false)}
    }
    if(!indoor&&woods.touch(p,now)&&!eating.meal?.forced&&vitals.touchWoods(woods.target,p,now)){
      eating.forceFeed(woods.pick(now),now);
    }
    let activity='rest';
    if(swimming)activity=travel>0?'swim':'tread';
    else if(!flying&&travel>0)activity=sprint?'sprint':'walk';
    const hardGround=indoor||W.pass.inside||p.y>.12;
    sound.move(grounded||swimming?travel:0,swimming,!indoor&&p.y<W.waterLevel,sprint,vitals.small,hardGround);
    vitals.update(dt,activity);
    visions(p,vitals.visions);
    document.body.classList.toggle('drowning',vitals.drowning);
    if(!indoor){
      elves.update(p,now,vitals.small);
      falls.update(p,now);
    }
    delve.update(p,yaw,now,dt,guard);
    people.update(p,yaw,now,dt,guard);
    showHit(vitals.dead?1:vitals.reaction.amount);
    const first=follow(dt);
    const livestock=!indoor&&farm.update(p,now,dt,inventory.equipped);
    const dropped=drops.update(p,dt,now);
    inventory.update(p,now,camera,flying||swimming||!grounded,livestock,dropped);
    builder.update(p,yaw,dt);
    const cooling=now-swingAt<cooldown;
    if(cooling||hotbar.classList.contains('cooling')){
      hotbar.classList.toggle('cooling',cooling);
      hotbar.style.setProperty('--ready',clamp((now-swingAt)/cooldown,0,1));
    }
    const progress=clamp((now-swingAt)/Math.min(.36,cooldown),0,1);
    hiker.update(p,dir,dt,travel,!grounded,first,yaw,mouse.aiming,flying,pitch,swimming,inventory.equipped,progress,guard,vy);
    farm.drawLead(hiker.leadGrip,p);
    if(vitals.dead){
      const velocity=dir.clone().multiplyScalar(speed);
      velocity.y+=vy;
      die(velocity);
      showFall(0);
      return;
    }
    if(indoor)return;
    if(hit){crash(hit);return}
    crossing.update(p,now);
    W.uniforms.wake.value.set(dir.x,dir.z,swimming?1:0);
    land(camera.position);grass(camera.position,settings.profile.grass);
  }
  function frame(now){
    if(settings.paused)return;
    update(clamp((now-last)/1000,0,.1));last=now;
    draw();
    frameId=requestAnimationFrame(frame);
  }
  Object.assign(W,{camera,player:p,hikerRoot:hiker.root,scene});
  const portraitLight=new T.PointLight(0xfff1da,7.5,4);
  portraitLight.position.copy(p).add(new T.Vector3(.7,2.24,1.86));
  scene.add(portraitLight);
  // Show a single view of the clearing until Play starts the simulation.
  function preview(){
    const portrait=innerWidth<660&&innerHeight>innerWidth;
    const dressing=start.classList.contains('dressing');
    // Fit the entire outfit in the free space above the mobile picker.
    const top=document.getElementById('wardrobe').getBoundingClientRect().top;
    let offset=portrait?.20*innerHeight:0;
    camera.zoom=portrait?.89:1;
    if(dressing){
      const face=['Hats','Hair'].includes(start.dataset.preview);
      const size=face?1.25:start.dataset.preview==='Gear'?3.45:2.68;
      const height=portrait?Math.max(80,top-26):innerHeight*.89;
      camera.zoom=clamp(height/innerHeight*5.2/size,.28,4.25);
      // Centre the face for hair and hats, then return to full length for clothes.
      camera.clearViewOffset();camera.updateMatrixWorld();
      const center=p.clone();center.y+=face?1.746:start.dataset.preview==='Gear'?1.41:1.04;
      offset=(.5-.5*center.project(camera).y)*innerHeight-(portrait?top/2:innerHeight/2);

    }
    camera.setViewOffset(innerWidth,innerHeight,portrait?0:-.215*innerWidth,offset,innerWidth,innerHeight);
    draw();
  }
  update(0);ready=true;
  W.startScreen(hiker,preview,mode=>{
    W.mode=mode;
    const god=W.mode==='god';
    vitals.setGod(god);
    document.getElementById('modeBadge').hidden=!god;
    flightButton.hidden=!god;
    document.getElementById('godTab').hidden=!god;
    play.blur();start.hidden=true;document.body.classList.remove('starting');
    scene.remove(portraitLight);hiker.reset();camera.zoom=1;camera.clearViewOffset();
    stop();last=performance.now();frame(last);
  });
})(Enoch);
