import { drawIgunPlate, IGUN_BUS_RED, IGUN_PLATE_ASPECT, IGUN_PLATE_SCREWS } from './igun-vehicle-style.js?v=bolted-plates-v1';
import { architectureScale } from './architecture-scale.js?v=expanded-spaces-v1';
import { placeRearParking } from './rear-parking.js';
import { createCupidTraffic } from './cupid-traffic.js?v=traffic-brain-v1';
import { createTrafficBrain, OKADA, SCRAPE } from './traffic-brain.js?v=traffic-brain-v1';
import { backingAt } from './route-planner.js?v=traffic-brain-v1';
import { createStreetPlayer } from './street-player.js?v=dance-panel-v6';
import { createVehicleMotion } from './vehicle-motion.js?v=okada-v1';
import { createHeightProfile } from './surface-contact.js?v=home-leopard-v1';
import { createStreetNavigation } from './street-navigation.js?v=veranda-routing-v1';
import { selectRandomizedBronzeDisplays, toPickupTuple } from './bronze-display-randomizer.js?v=cardinal-bronzes-v1';
import { LED_ATLAS_ROWS, LED_ROWS, layoutLedText, ledPanelShader } from './led-signs.js?v=red-home-v1';
import { borderOf, createSignLight, letterTotals, PATCHES, ROWS as SIGN_ROWS, signLight, signUniforms } from './sign-light.js?v=red-home-v1';
import { CURTAIN_SPANS, CURTAIN_STYLES, curtainQuads, curtainWear, swingCurtain } from './keke-curtains.js?v=straight-curtains-v1';
import { createLivingLamps, lampRuns, shadeColor } from './living-lamps.js?v=street-power-v1';
import { arcLight, createPowerGrid, createSparks, gridUniforms, pickTransformer } from './power-grid.js?v=street-power-v1';
import { buildCathedral, churchRelief, churchWeather, homeLight, SERPENT_PLACE } from './cathedral.js?v=clean-clay-v1';
import { buildSerpent, serpentLight, serpentShader } from './neon-serpent.js?v=red-home-v1';
import { buildRoofBird } from './roof-bird.js?v=red-home-v1';
import { BULB_BINS, bulbLight, bulbShader, bulbSwing, bulbTable, hangBulb, roomShader, swing, wallGlobe, wallLampLight } from './room-light.js?v=home-leopard-v1';
import { createGlare, GLARE_SIZE, paintGlare, roadStreaks } from './glare.js?v=okada-v1';
import { HEADLAMP, TAIL_LAMP, TAILPIPE } from './okada.js?v=home-leopard-v1';
import { ARCH_END, ARCH_START, CANOPY_BACK, CANOPY_FRONT, canopyArc, canopyHem, canopySection, canopySide } from './keke-canopy.js?v=keke-canopy-v1';
import {
  HEEL_IMPRINT_ATLAS_SIZE,
  buildVehicleDamageGeometry,
  getRoofBounds,
  paintHeelImprintAtlas,
  recordVehicleImprint,
  worldDirectionToVehicleLocal,
} from './vehicle-heel-imprints.js?v=keke-canopy-v1';


// Environment pass adapted from Igun Street Two Salon Posters.
// The street faces +Z. Three's default camera faces -Z, so reflect Z on entry.
export function createIgunStreet(renderer, groundLevel, scale = 16.0, options = {}) {
  const { transparentSky = false, async: runAsync = false, sliceBudgetMs = 8 } = options ?? {};
  if (runAsync) {
    return (async () => {
      const slice = { start: typeof performance !== 'undefined' ? performance.now() : 0 };
      const gen = buildIgunStreet(renderer, groundLevel, scale, { transparentSky, sliceBudgetMs, yieldEnabled: true, slice });
      let step = gen.next();
      while (!step.done) {
        await new Promise((resolve) => {
          if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => resolve());
          else setTimeout(resolve, 0);
        });
        slice.start = typeof performance !== 'undefined' ? performance.now() : 0;
        step = gen.next();
      }
      return step.value;
    })();
  }
  const gen = buildIgunStreet(renderer, groundLevel, scale, { transparentSky, sliceBudgetMs: Infinity, yieldEnabled: false });
  let step = gen.next();
  while (!step.done) step = gen.next();
  return step.value;
}

function* buildIgunStreet(renderer, groundLevel, scale = 16.0, { transparentSky = false, sliceBudgetMs = 8, yieldEnabled = false, slice = null } = {}) {
  const architecture = architectureScale(scale);
  const timer = slice ?? { start: typeof performance !== 'undefined' ? performance.now() : 0 };
  function shouldYield() {
    if (!yieldEnabled) return false;
    const now = performance.now();
    if (now - timer.start >= sliceBudgetMs) {
      timer.start = now;
      return true;
    }
    return false;
  }
  const gl = renderer.getContext();
  const buffers = [],
    textures = [];
  function buffer() {
    const b = gl.createBuffer();
    buffers.push(b);
    return b;
  }
  function newTexture() {
    const t = gl.createTexture();
    textures.push(t);
    return t;
  }
  renderer.resetState();
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  const VEHICLE_SCALE = 1.18;
  const PI = Math.PI,
    C = (v, a, b) => Math.max(a, Math.min(b, v)),
    rand = (a, b) => a + Math.random() * (b - a),
    angle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const N = Math.max(
    2,
    Math.min(
      gl.drawingBufferWidth < 900 ? 8 : 16,
      Math.floor((gl.getParameter(gl.MAX_FRAGMENT_UNIFORM_VECTORS) - 28) / 2),
    ),
  );
  const prec = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT).precision ? 'highp' : 'mediump';
  const header = `precision ${prec} float;\nprecision mediump int;\n`;
  const vary = `varying ${prec} vec3 p,n;varying ${prec} vec4 c;varying ${prec} vec2 uv;varying ${prec} float depth;varying ${prec} vec3 localPos;uniform ${prec} vec3 eye;uniform ${prec} vec2 shift,clipDepth;`;
  const vs =
    header +
    vary +
    `attribute vec3 pos,norm;attribute vec4 col;attribute vec2 tex;uniform vec3 origin,pivot;uniform vec3 sway;uniform vec2 yaw,view,pitch,focal,spin;uniform float scale,windTime,windEnabled;uniform vec3 curtainMotion;uniform vec4 curtainSwing;uniform vec4 canopyPressure;uniform int mode;
// Each object has its own gust interval, phase, duration and amplitude.
vec2 gust(float seed){
 float period=14.+19.*fract(seed*7.31+.17);
 float dur=2.8+2.6*fract(seed*11.87+.31);
 float t=mod(windTime+period*fract(seed*13.97+.13),period);
 float envelope=sin(3.14159265*clamp(t/dur,0.,1.));
 return vec2(envelope*envelope*windEnabled,t);
}
void main(){
// Infinite checkerboard: full-screen camera rays, independent of world mesh bounds.
if(mode==6){p=vec3(0.);n=vec3(0.,1.,0.);c=vec4(1.,1.,1.,0.);uv=tex;depth=0.;localPos=vec3(0.);gl_Position=vec4(pos.xy,0.,1.);return;}
localPos=pos;vec3 deformed=pos;
if(mode==3){
 // The frame is static. Taut canvas moves in separate gusts, while ripped edges
 // respond to a small, continuous breeze with larger intermittent fluctuations.
 vec2 g=gust(col.r);float u=tex.x,t=tex.y;
 float loose=col.b,flex=col.g;
 float phase=windTime*(3.4+1.5*col.r)-u*21.+col.r*9.;
 float ripple=sin(phase)+.35*sin(phase*1.71+t*7.);
 float torn=loose*windEnabled*(.040+.075*g.x);
 if(col.a>15.5){
  deformed.x-=sign(pos.x)*(g.x*flex*(.045+.065*sin(g.y*5.7-u*15.+col.r*5.))+torn*ripple);
  deformed.y+=g.x*flex*(.020+.032*sin(g.y*5.7-u*15.))+torn*.48*sin(phase+.9);
  deformed.z+=torn*.35*sin(phase+1.8);
 }else{
  deformed.y+=g.x*flex*(.055+.055*sin(g.y*4.2-u*13.+t*4.+col.r*5.))+torn*.48*sin(phase+.9);
  float contact=1.-smoothstep(0.,canopyPressure.z,distance(pos.xz,canopyPressure.xy));
  deformed.y-=canopyPressure.w*contact*clamp(flex*3.5,0.,1.);
  deformed.x-=sign(pos.x)*torn*ripple;
  deformed.z+=torn*.35*sin(phase+1.8);
 }
}else if(mode==14 && curtainMotion.z>0.){
 // V is how freely the cloth moves: none at the rail. Local +Z points aft.
 float loose=tex.y*curtainMotion.z,out1=sign(pos.x);
 float air=curtainMotion.y,gusting=curtainSwing.z,wind=max(air,gusting*.75);
 float beat=windTime*5.4+curtainMotion.x+out1;
 // Folds chase each other down the cloth, faster and tighter as the wind picks up.
 float ripple=sin(beat-tex.y*5.2+tex.x*4.1)*.62+sin(beat*1.73-tex.y*8.5-tex.x*6.3)*.38;
 // Ragged cloth has lost its weight at the hem, so it flutters more.
 ripple*=1.+.6*curtainSwing.w*tex.y;
 float swing=(curtainSwing.x+(.05+.13*wind)*sin(beat*.61-tex.y*2.4+tex.x*2.))*loose;
 deformed.z+=sin(swing)*.86;
 deformed.y+=(1.-cos(swing))*.86+loose*wind*.03*(1.+ripple);
 // It bellies out through the doorway, but never through the hood behind it.
 float aft=max(deformed.z-.6,0.);
 deformed.z-=aft*.8;
 float open=1.-smoothstep(.12,.36,deformed.z);
 float belly=loose*((.03+.10*wind)*(1.+.35*ripple)+(.012+.045*wind)*ripple)+curtainSwing.y*out1*loose;
 deformed.x+=out1*(max(belly,-.05)*open-aft*.12-.012*loose*(1.-open));
}else if(mode==10){
 float u=tex.x,t=tex.y;vec2 g=gust(fract(abs(pos.z)*.173+abs(pos.x)*.39));
 float flap=t*t*windEnabled*(.018+.065*g.x);
 deformed.x+=flap*sin(windTime*3.1+u*7.+pos.z*.23);
 deformed.z+=flap*.24*sin(windTime*2.7+u*4.);
}else if(mode==0 && tex.y < -.5){
 vec2 g=gust(.62);float flex=tex.x*tex.x;
 float sway=windEnabled*flex*(.022+.15*g.x);
 deformed.x+=sway*sin(windTime*3.2-tex.x*2.);
 deformed.z+=sway*.55*sin(windTime*2.7-tex.x*2.);
}else if(mode==8){
 // A cable flexes sideways and vertically, tapering to zero at both poles.
 vec2 g=gust(tex.y);float t=clamp(tex.x,0.,1.);
 float taper=4.*t*(1.-t),phase=g.y*3.4-t*5.+tex.y*6.;
 float side=.12*g.x*taper*sin(phase);
 deformed.x+=col.a>14.5?0.:side;
 deformed.z+=col.a>14.5?side:0.;
 deformed.y+=.045*g.x*taper*sin(phase+.85);
}
${bulbSwing}vec3 v=deformed-pivot,N=norm;v=vec3(v.x,v.y*spin.x-v.z*spin.y,v.y*spin.y+v.z*spin.x)+pivot;N=vec3(N.x,N.y*spin.x-N.z*spin.y,N.y*spin.y+N.z*spin.x);v*=scale;v.y+=sway.x+sway.y*v.z+sway.z*v.x;p=vec3(v.x*yaw.x+v.z*yaw.y,v.y,-v.x*yaw.y+v.z*yaw.x)+origin;n=vec3(N.x*yaw.x+N.z*yaw.y,N.y,-N.x*yaw.y+N.z*yaw.x);c=col;uv=tex;v=p-eye;float x=v.x*view.x-v.z*view.y,z=v.x*view.y+v.z*view.x,y=v.y*pitch.x-z*pitch.y;z=z*pitch.x+v.y*pitch.y;depth=z;gl_Position=vec4(x*focal.x,y*focal.y,clipDepth.x*z+clipDepth.y,z);gl_Position.xy-=shift*z;}`;
  const fs =
    header +
    vary +
    `uniform vec4 curtainWear;${gridUniforms}uniform float lampMood,car,gloss,refl,fog,brake,tiles,windTime,beamClip;uniform vec3 tint,floorLight,floorDark;uniform vec2 yaw,view,pitch,focal;uniform float aerialGround,floorFinish;uniform vec2 renderSize;uniform vec4 lamps[${N}],directions[${N}];uniform vec4 tickerInfo;uniform vec2 tickerBorder;uniform vec4 wallLamp,homeDoor;uniform sampler2D image,environment,weatherMap,plaidMap;uniform int mode;uniform vec4 bodyWear,wheelArches,wounds[5];uniform vec3 paintTint,vanity;uniform sampler2D vanityMap,bulbMap;${signUniforms}// Rotate the checker grid 15 degrees relative to the street, including reflected tiles.
vec2 tileAxes(vec2 q){return vec2(0.965925826*q.x+0.258819045*q.y,-0.258819045*q.x+0.965925826*q.y);}
// Night away from the lamps: deep blue, a little brighter from above, with moonlight from one
// side so opposite faces never match. With the power out, eyes adjust and it lifts slightly.
vec3 nightFill(vec3 N){return (vec3(.100,.114,.172)+vec3(.265,.275,.375)*(amb+.30*blackout))*(.70+.30*N.y)+vec3(.060,.085,.145)*max(dot(N,vec3(-.52,.60,-.61)),0.);}
vec3 reflectWorld(vec3 R){float side=R.x>0.?1.:-1.,t=1000.,g=1000.;if(abs(R.x)>.001)t=(side*7.26-p.x)/R.x;if(R.y<-.001)g=(-.015-p.y)/R.y;if(t<0.)t=1000.;if(g<0.)g=1000.;vec3 e=vec3(.012,.018,.028);if(g<t&&g<100.){vec3 q=p+R*g;e=mix(floorLight*vec3(.51,.4851769912,.4423469388),floorDark*vec3(.8925,.8925,.95625),mod(dot(floor(tileAxes(q.xz)/max(tiles,.001)),vec2(1.)),2.));}else if(t<100.){vec3 q=p+R*t;float b=side>0.?.5:0.;if(q.y>0.&&q.y<8.)e=texture2D(environment,vec2(clamp((q.z+28.)/176.,0.,1.),clamp(b+(1.-q.y/8.)*.5,b+.003,b+.497))).rgb;}return e*(.20+.68*amb+.16*street)*exp(-min(t,g)*.009);}void main(){
if(mode==7){gl_FragColor=vec4(0.);return;}
feed(p);vec3 surface=p;float surfaceDepth=depth;vec3 base=c.rgb;float groundHorizon=1.;
if(mode==14){
 vec3 cloth=texture2D(image,uv).rgb;
 float worn=curtainWear.x,seed=curtainWear.y+(localPos.x>0.?.37:0.),span=curtainWear.w;
 if(worn>0.){
  // Up from the hem, 0 to 1. The frill and the gathers stay whole.
  float up=1.-uv.y/curtainWear.z,lower=step(.34,uv.y);
  vec2 at=vec2(uv.x*.5,up*.92);
  vec3 coarse=texture2D(weatherMap,vec2(at.x*.9+seed*7.,seed*3.+up*.12)).rgb;
  vec3 thread=texture2D(weatherMap,vec2(at.x*7.+seed*5.,at.y*.9+seed)).rgb;
  float jag=(thread.g-.5)*.05+(thread.r-.5)*.03;
  // Distance from the nearest edge, negative where the cloth has gone.
  float edge=at.y-worn*(.015+.30*smoothstep(.42,.78,coarse.r))-worn*.05*thread.r;
  for(int i=0;i<3;i++){
   float k=float(i),a=fract(seed*(5.13+k*3.7)+k*.31),b=fract(seed*(9.71+k*2.3)+k*.57);
   // Rips run up from the hem and gape at the bottom.
   if(worn>.22+.2*k){
    float reach=worn*(.22+.46*b),x=at.x-(a*.84+.08)*span*.5+jag*.6+.02*sin(at.y*17.+k*2.);
    edge=min(edge,max(abs(x)-.036*worn*(1.-at.y/reach),at.y-reach));
   }
   if(worn>.5+.16*k){
    vec2 h=at-vec2((b*.8+.1)*span*.5,.24+.34*a);
    edge=min(edge,length(h*vec2(1.,.75+.5*b))-(.018+.034*worn*a)+jag*.7);
   }
  }
  if(edge*lower<0.)discard;
  // Someone has sewn a patch of other cloth over the worst of it.
  if(curtainWear.x>.3&&fract(seed*11.3)<.55){
   vec2 q=abs((at-vec2((fract(seed*17.9)*.6+.2)*span*.5,.36+.16*fract(seed*23.1)))*mat2(.995,.1,-.1,.995))-vec2(.055,.07);
   float d=max(q.x,q.y);
   if(d<0.){
    cloth=mix(vec3(.62,.55,.42),texture2D(image,uv.yx*1.7+.3).gbr*.8,step(.5,fract(seed*31.)));
    cloth*=.92+.16*thread.b;
    cloth=mix(cloth,vec3(.86,.82,.70),step(-.013,d)*step(d,-.007)*step(.45,fract((at.x+at.y)*42.)));
   }
  }
  // Sun-bleached, grubby toward the hem, pale threads along every torn edge.
  float grey=dot(cloth,vec3(.3,.59,.11));
  cloth=mix(cloth,vec3(grey*.8+.12),worn*(.12+.22*coarse.g));
  cloth*=1.-worn*(.42*smoothstep(.34,0.,at.y)*(.4+.9*coarse.b)+.18*smoothstep(.55,.8,thread.b));
  cloth=mix(cloth,cloth*.55+vec3(.30,.27,.21),lower*(1.-smoothstep(.0,.014,edge))*.6);
 }
 base*=cloth;
}
if(mode==6){
 vec2 rayXY=(uv*2.-1.+shift)/focal;
 float rz=pitch.x-rayXY.y*pitch.y;
 vec3 ray=vec3(rayXY.x*view.x+rz*view.y,rayXY.y*pitch.x+pitch.y,-rayXY.x*view.y+rz*view.x);
 if(ray.y>=-.00001||eye.y<=-.015)discard;
 float t=(-.015-eye.y)/ray.y;
 surfaceDepth=t;
 surface=eye+ray*t;surface.y=-.015;
 // Analytically integrate the two square waves over a screen pixel's ground footprint.
 // This smooths tile boundaries at every distance, not just at the horizon.
 float checker=.5;
 if(ray.y<-.002){
  float tileSize=max(tiles,.001);
  vec2 cell=mod(tileAxes(surface.xz)/tileSize,2.);
  vec3 rayDx=vec3(view.x,0.,-view.y)*(2./(renderSize.x*focal.x));
  vec3 rayDy=vec3(-pitch.y*view.y,pitch.x,-pitch.y*view.x)*(2./(renderSize.y*focal.y));
  vec2 dx=tileAxes(rayDx.xz-ray.xz*(rayDx.y/ray.y))*(t/tileSize);
  vec2 dy=tileAxes(rayDy.xz-ray.xz*(rayDy.y/ray.y))*(t/tileSize);
  vec2 width=max(abs(dx)+abs(dy),vec2(.0001));
  // The antiderivative of a +/-1 square wave is a periodic triangle.
  // The product of its two box-filtered axes is the filtered checkerboard.
  vec2 lo=cell-.5*min(width,vec2(64.));
  vec2 hi=cell+.5*min(width,vec2(64.));
  vec2 integral=(abs(mod(lo,2.)-1.)-abs(mod(hi,2.)-1.))/width;
  checker=clamp(.5-.5*integral.x*integral.y,0.,1.);
 }
 base=mix(floorLight,floorDark,checker);
 groundHorizon=smoothstep(.001,.12,-ray.y);
}
float vis=exp(-pow(max(0.,surfaceDepth-23.)*fog*.035,1.65));
// Interior panes are individually switched by the scene scheduler, not global lighting.
if(mode==9){gl_FragColor=vec4(c.rgb*vis,1.);return;}
${serpentShader}
${roomShader}
${bulbShader}

// Keep high-angle ground visible all the way across the aerial view; preserve street fog.
if(mode==6){
 vis=mix(vis,max(vis,.58*groundHorizon),aerialGround);
 // The infinite floor has no geometric edge. Its distant perimeter dissolves into night.
 float edge=max(abs(surface.x)/92.,max((surface.z-151.)/64.,(-30.-surface.z)/64.));
 vis*=1.-smoothstep(.76,1.36,edge);
}else if(mode==0||mode==1||mode==3||mode==8||mode==11){
 // In the development aerial view, make the surrounding roofs legible against the floor.
 float aerialFade=exp(-max(0.,surfaceDepth-18.)*.012);
 vis=mix(vis,max(vis,.68*aerialFade),aerialGround);
}
if(mode==5){vec2 q=uv*2.-1.;float a=c.r>.5?pow(max(0.,1.-dot(q,q)),1.65):(1.-smoothstep(.30,1.,abs(q.x)))*(1.-smoothstep(.40,1.,abs(q.y)));gl_FragColor=vec4(0.,0.,0.,a*c.a*.62*mix(1.,.78,blackout)*vis);return;}if(mode==15){
 if(car<=.001)discard;
 float occ=smoothstep(beamClip-.65,beamClip+.55,localPos.z);
 if(occ<=.002)discard;
 float t=uv.x,layer=uv.y;
 vec3 Nn=normalize(n),Vv=normalize(eye-surface);
 float ndv=dot(Nn,Vv);
 if(ndv<=.001)discard;
 float radial=pow(ndv,mix(2.05,2.85,layer));
 float entry=smoothstep(0.,.042,t);
 float along=pow(max(0.,1.-t),mix(2.2,1.9,layer));
 float floorFade=smoothstep(-.01,.16,surface.y);
 float camFade=smoothstep(.45,2.15,surfaceDepth);
 float mist=.90+.10*texture2D(weatherMap,surface.xz*.22+vec2(windTime*.014,surface.y*.35)).g;
 float a=c.a*car*mix(1.,1.24,blackout)*radial*entry*along*floorFade*camFade*mist*occ*vis;
 if(a<.0002)discard;
 vec3 beamCol=min(mix(c.rgb,vec3(.74,.85,1.),t*.55),vec3(1.));
 gl_FragColor=vec4(beamCol,clamp(a,0.,.38));return;
}if(mode==16){
 if(car<=.001)discard;
 float kind=c.a;
 float edgeFade=smoothstep(0.,.14,uv.x)*smoothstep(1.,.86,uv.x)*smoothstep(1.,.80,uv.y);
 float edge=max(abs(surface.x)/92.,max((surface.z-151.)/64.,(-30.-surface.z)/64.));
 float perim=1.-smoothstep(.76,1.36,edge);
 vec2 gCell=floor(tileAxes(surface.xz)/max(tiles,.001));
 float gCheck=mod(gCell.x+gCell.y,2.);
 vec3 roadAlbedo=mix(mix(floorLight,floorDark,gCheck),(floorLight+floorDark)*.5,smoothstep(10.,34.,surfaceDepth));
 float roadGrain=.84+.30*texture2D(weatherMap,surface.xz*.42).g;
 vec3 Vg=normalize(eye-surface);
 float inten=0.,glint=0.;
 vec3 tintCol=c.rgb;
 if(kind<2.5){
  float occ=smoothstep(beamClip-.75,beamClip+.55,localPos.z);
  if(occ<=.002)discard;
  bool isBus=kind<1.5;
  float f=max(0.,(isBus?-2.02:-1.20)-localPos.z);
  float fwdIn=smoothstep(.04,1.35,f);
  float wCore=(isBus?.34:.30)+f*(isBus?.145:.13);
  float wSpill=(isBus?.76:.64)+f*(isBus?.26:.23);
  float alongCore=smoothstep(.12,1.9,f)*exp(-max(f-2.4,0.)*(isBus?.205:.255));
  float alongSpill=fwdIn*exp(-max(f-1.8,0.)*(isBus?.155:.195));
  float core=0.,spill=0.;
  if(isBus){
   float sL=localPos.x+.64,sR=localPos.x-.64;
   float curbReach=1.+.16*smoothstep(-.2,1.2,localPos.x);
   core=(exp(-sL*sL/(wCore*wCore))+exp(-sR*sR/(wCore*wCore*curbReach)))*alongCore*.58;
   spill=(exp(-sL*sL/(wSpill*wSpill))+exp(-sR*sR/(wSpill*wSpill)))*alongSpill*.34;
  }else{
   float s0=localPos.x;
   core=exp(-s0*s0/(wCore*wCore))*alongCore*.88;
   spill=exp(-s0*s0/(wSpill*wSpill))*alongSpill*.48;
  }
  inten=(core+spill)*edgeFade*occ*car*mix(1.,1.22,blackout);
  tintCol=mix(vec3(.80,.89,1.),vec3(.97,.99,1.),clamp(core*1.15,0.,1.));
  vec3 toLamp=normalize(vec3(yaw.y,.17,yaw.x));
  vec3 H=normalize(toLamp+Vg);
  glint=pow(max(H.y,0.),18.)*(core*.75+spill*.35)*edgeFade*occ*car;
 }else{
  float f=max(0.,localPos.z-c.r);
  float wRear=.55+f*.30;
  float alongRear=smoothstep(.02,.48,f)*exp(-f*.55);
  float spread=exp(-localPos.x*localPos.x/(wRear*wRear));
  float brk=.45+.65*brake;
  inten=spread*alongRear*edgeFade*car*brk*mix(1.,1.18,blackout)*.46;
  tintCol=mix(vec3(.96,.07,.025),vec3(1.,.18,.05),brake);
  vec3 toTail=normalize(vec3(-yaw.y,.18,-yaw.x));
  vec3 H=normalize(toTail+Vg);
  glint=pow(max(H.y,0.),12.)*inten*.45;
 }
 float outA=clamp((inten+glint)*vis*perim,0.,1.);
 if(outA<.002)discard;
 vec3 litRoad=tintCol*(roadAlbedo*roadGrain*.62+vec3(.075))*inten+tintCol*glint*.22;
 gl_FragColor=vec4(litRoad*vis*perim,0.);return;
}if(mode==22){
 // Damp in drifts: a streak brightens through the wet patches and frays between them.
 if(uv.y<.03||uv.y>.97||c.a*vis<.02)discard;
 vec3 drift=texture2D(weatherMap,surface.xz*.085).rgb,fine=texture2D(weatherMap,surface.xz*.95).rgb;
 float wet=.34+.66*smoothstep(.36,.64,drift.r*.6+drift.b*.4);
 float across=(uv.x*2.-1.)+(fine.g-.5)*.62+(drift.g-.5)*.35;
 float core=exp(-across*across*11.),veil=exp(-across*across*3.2)*(1.-smoothstep(.75,1.,abs(uv.x*2.-1.)));
 // Dimmer underfoot, brightest just this side of where still water would show the lamp.
 float run=smoothstep(0.,.62,uv.y)*(1.-smoothstep(.74,1.,uv.y));
 float graze=pow(1.-clamp(eye.y/max(length(surface-eye),.01),0.,1.),1.5);
 float shine=c.a*(core*.58+veil*.34)*run*wet*(.80+.4*fine.r)*(.25+.75*graze)*vis;
 gl_FragColor=vec4(min(c.rgb+vec3(.25)*core*c.a,vec3(1.))*shine,0.);return;
}if(mode==17){
 if(street<=.001)discard;
 vec2 q=uv*2.-1.;
 float r2=dot(q,q);
 if(r2>=1.)discard;
 float env=smoothstep(1.,.14,sqrt(r2));
 vec3 d=n-surface;
 float dd=dot(d,d);
 vec3 toLamp=d*inversesqrt(max(dd,.001));
 float downCos=max(toLamp.y,0.);
 bool isNeon=c.a<.55;
 bool isStall=!isNeon&&c.a<.80;
 float core=pow(downCos,isNeon?2.2:isStall?3.4:4.4);
 float spill=pow(downCos,isNeon?1.15:isStall?1.65:2.0);
 float falloff=(isNeon?17.5/(dd+3.0):isStall?11.5/(dd+2.0):48./(dd+5.8))*env;
 float pool=(core*(isNeon?1.75:isStall?1.35:1.75)+spill*(isNeon?.95:isStall?.52:.62))*falloff*c.a*street;
 float edge=max(abs(surface.x)/92.,max((surface.z-151.)/64.,(-30.-surface.z)/64.));
 float perim=1.-smoothstep(.76,1.36,edge);
 vec2 gCell=floor(tileAxes(surface.xz)/max(tiles,.001));
 float gCheck=mod(gCell.x+gCell.y,2.);
 vec3 roadAlbedo=mix(mix(floorLight,floorDark,gCheck),(floorLight+floorDark)*.5,smoothstep(10.,34.,surfaceDepth));
 vec3 grainTex=texture2D(weatherMap,surface.xz*.38).rgb;
 float roadGrain=.80+.36*grainTex.g;
 vec3 Vg=normalize(eye-surface);
 vec3 H=normalize(toLamp+Vg);
 float specMicro=.62+.58*grainTex.r;
 float sheen=pow(max(H.y,0.),isNeon?14.:isStall?12.:16.)*(core*.90+spill*.46)*falloff*c.a*street*specMicro;
 vec3 neon=isNeon?signTint(vec3(n.xy,surface.z)):c.rgb;
 vec3 poolCol=isNeon?mix(neon,mix(neon,vec3(1.),.20),clamp(core*.85,0.,1.)):mix(c.rgb,vec3(1.,.92,.68),clamp(core*1.05,0.,1.));
 vec3 lit=poolCol*(roadAlbedo*roadGrain*.82+vec3(isNeon?.075:.06))*pool+poolCol*sheen*(isNeon?.38:.34);
 if(max(lit.r,max(lit.g,lit.b))*vis*perim<.002)discard;
 gl_FragColor=vec4(lit*vis*perim,0.);return;
}if(mode==18){
 if(street<=.001)discard;
 float t=uv.x,layer=uv.y;
 vec3 Vv=normalize(eye-surface);
 // Use horizontal radial normal for vertical cones so low cameras looking upward never crush silhouette brightness.
 vec2 hN=n.xz;
 float hNLen=length(hN);
 vec2 hV=Vv.xz;
 float hVLen=length(hV);
 float horizNdv=hNLen>.001&&hVLen>.001?dot(hN/hNLen,hV/hVLen):1.;
 if(horizNdv<=.001)discard;
 float underOverhead=1.-smoothstep(.05,.38,hVLen);
 float ndv=mix(horizNdv,1.,underOverhead*.65);
 float radial=pow(clamp(ndv,0.,1.),mix(2.15,3.15,layer));
 float entry=smoothstep(0.,.055,t);
 float along=pow(max(0.,1.-t),mix(1.65,2.25,layer));
 float floorFade=smoothstep(.05,.72,surface.y);
 float camFade=smoothstep(.45,1.9,surfaceDepth);
 float farSoft=mix(1.,.64,smoothstep(18.,56.,surfaceDepth));
 float mist=.92+.08*texture2D(weatherMap,surface.xz*.20+vec2(windTime*.012,surface.y*.28)).g;
 float a=c.a*street*radial*entry*along*floorFade*camFade*farSoft*mist*vis*.34;
 // Clean night air barely shows a beam: this is only the dust in it.
 if(a<.0002)discard;
 vec3 coneCol=min(mix(vec3(1.,.95,.78),c.rgb,smoothstep(0.,.55,t)),vec3(1.));
 gl_FragColor=vec4(coneCol,clamp(a,0.,.32));return;
}if(mode==2){gl_FragColor=vec4(min(c.rgb*vis,vec3(1.)),clamp(texture2D(image,uv).a*c.a*vis,0.,1.));return;}if(mode==13){
${ledPanelShader}}if(mode==12){vec3 normal=normalize(n);vec3 illumination=vec3(.30+.55*amb);for(int i=0;i<${N};i++){vec4 l=lamps[i];if(l.w<=0.||directions[i].z>1.5)continue;vec3 d=l.xyz-surface;float dd=dot(d,d);float facing=max(dot(normal,d)*inversesqrt(max(dd,.001)),0.);illumination+=vec3(1.,.86,.68)*l.w*(.14+.86*facing)*3.2/(dd+3.);}
 vec3 photo=texture2D(image,uv).rgb;gl_FragColor=vec4(photo*min(illumination,vec3(1.0))*vis,1.);return;}if(mode==1||mode==11){vec4 t=texture2D(image,uv);if(t.a<.05)discard;if(mode==11)t.rgb/=t.a;float decalLight=mode==11?mix(.90+.10*amb,.48,blackout):mix(1.,.28,blackout);gl_FragColor=vec4(t.rgb*decalLight*vis,t.a);return;}if(mode==20||mode==21){vec4 t=texture2D(image,uv);float a=t.a*c.a*vis;if(a<.004)discard;vec3 Vd=normalize(eye-surface),Nd=normalize(n);if(mode==21&&dot(Nd,Vd)<=0.)discard;if(dot(Nd,Vd)<0.)Nd=-Nd;vec3 illum=nightFill(Nd);vec3 metalSpec=vec3(0.);for(int i=0;i<${N};i++){vec4 l=lamps[i];if(l.w<=0.||directions[i].z>3.5)continue;vec3 dl=l.xyz-surface;float dd=dot(dl,dl);if(dd>225.)continue;vec3 Ld=dl*inversesqrt(max(dd,.001));float nd=max(dot(Nd,Ld),0.);vec3 tc=directions[i].z<1.5?vec3(1.,.76,.42):vec3(1.,.88,.66);float k=l.w*10.5/(dd+3.6)*max(0.,1.-dd/196.);illum+=tc*k*(.22+.78*nd);vec3 Bd=normalize(Ld+Vd);metalSpec+=tc*k*pow(max(dot(Nd,Bd),0.),26.)*nd;}illum=illum/(vec3(1.)+.20*illum);float luma=dot(t.rgb,vec3(.299,.587,.114));float bareMetal=mode==20?smoothstep(.48,.82,luma):0.;float fresnel=.12+.42*pow(1.-clamp(dot(Nd,Vd),0.,1.),3.);vec3 col=t.rgb*c.rgb*illum+bareMetal*(metalSpec/(vec3(1.)+metalSpec)*.55+vec3(.22,.23,.25)*fresnel*(.45+.55*amb));gl_FragColor=vec4(clamp(col,0.,1.),clamp(a,0.,1.));return;}vec3 V=normalize(eye-surface),nn=normalize(n);if(dot(nn,V)<0.)nn=-nn;
// Knocks picked up in traffic. Each wound is a body-local centre and radius: positive radii are
// dents that tilt the panel, negative ones are patches someone has filled and repainted.
float scrape=0.,touchUp=0.,dentLight=0.;
// Grey paint is the cabin lining, which stays out of the weather.
bool weathered=bodyWear.x>0.&&c.a>3.5&&c.a<4.5&&max(base.r,max(base.g,base.b))-min(base.r,min(base.g,base.b))>.13;
if(weathered){
 for(int i=0;i<5;i++){
  vec3 q=localPos-wounds[i].xyz;float reach=wounds[i].w;
  if(reach<0.){vec3 b=abs(q);touchUp=max(touchUp,1.-smoothstep(.93,1.,max(max(b.x,b.z)*.62,b.y)/-reach));continue;}
  // Uneven falloff keeps a dent from reading as a neat bowl.
  q.y*=1.35;float d=length(q)/max(reach,.01);
  if(d>=1.)continue;
  float slope=d*d*(1.-d)*4.6;
  vec3 tilt=normalize(q+vec3(.0001))*slope;
  // Pushed in: the top of a dent falls into shade and the bottom catches the sky.
  dentLight-=tilt.y;
  nn=normalize(nn-vec3(tilt.x*yaw.x+tilt.z*yaw.y,tilt.y,-tilt.x*yaw.y+tilt.z*yaw.x)*.6);
  scrape=max(scrape,1.-smoothstep(.0,.62,d));
 }
}
// Keke hood: waxed cloth pulled over hoops, creased where it is stretched and stitched at each hoop.
bool canvas=mode==0&&c.a>21.5&&c.a<22.5;
bool clearPane=canvas&&base.r>.69;
vec2 weave=vec2(0.);float hoop=1.,crease=0.;vec3 clothWear=vec3(0.);
if(canvas){
 vec3 ln=vec3(nn.x*yaw.x-nn.z*yaw.y,nn.y,nn.x*yaw.y+nn.z*yaw.x);
 weave=vec2(localPos.z-smoothstep(.80,1.02,localPos.z)*abs(localPos.x),localPos.y-abs(localPos.x)*.9)+bodyWear.yz;
 clothWear=texture2D(weatherMap,weave*.2).rgb;
 for(int i=0;i<4;i++){float at=i==0?-.2:i==1?.18:i==2?.58:.93;hoop=min(hoop,abs(localPos.z-at));}
 // Long folds hang down the sides and fan out from the hoops.
 vec2 fold=vec2(weave.x*.46+weave.y*.12,weave.y*.2);
 float e=.045,h0=texture2D(weatherMap,fold).g;
 float hu=texture2D(weatherMap,fold+vec2(e,0.)).g-h0,hv=texture2D(weatherMap,fold+vec2(0.,e)).g-h0;
 crease=h0-.5;
 float pull=(clearPane?.35:1.)*(.75+.9*(1.-smoothstep(.0,.16,hoop)));
 vec3 up=normalize(vec3(-sign(localPos.x)*max(ln.y,0.),1.001-abs(ln.y),0.));
 vec3 along=normalize(vec3(-sign(localPos.x)*abs(ln.z),0.,1.001-abs(ln.z)));
 ln=normalize(ln-(along*hu*1.7+up*hv*1.3)*pull);
 // Each seam is a raised, folded ridge.
 ln=normalize(ln+vec3(0.,0.,clearPane?0.:sign(localPos.z-(localPos.z<0.?-.2:localPos.z<.38?.18:localPos.z<.75?.58:.93))*.5*(1.-smoothstep(.006,.022,hoop))*(1.-abs(ln.z))));
 nn=vec3(ln.x*yaw.x+ln.z*yaw.y,ln.y,-ln.x*yaw.y+ln.z*yaw.x);
}
${churchRelief}
vec3 R=reflect(-V,nn),light=nightFill(nn),spec=vec3(0.),extra=vec3(0.);bool headLens=c.a>.5&&c.a<1.5;bool tailLens=c.a>=1.5&&c.a<2.5;bool paint=c.a>3.5&&c.a<4.5;bool mirrorGlass=mode==0&&c.a>18.5&&c.a<19.5;bool sideMirror=mode==0&&c.a>20.5&&c.a<21.5;bool glass=(c.a>4.5&&c.a<5.5)||mirrorGlass||sideMirror;bool metal=c.a>5.5&&c.a<6.5;bool rubber=c.a>6.5&&c.a<7.5;bool cloth=c.a>7.5&&c.a<8.5;bool masonry=mode==0&&c.a>8.5&&c.a<9.5;bool agedRoof=mode==0&&c.a>9.5&&c.a<10.5;bool paintedWood=mode==0&&c.a>11.5&&c.a<12.5;bool oldMetal=mode==0&&c.a>12.5&&c.a<13.5;bool raisedLetter=mode==0&&c.a>13.5&&c.a<14.5;bool ghanaBag=mode==0&&c.a>17.5&&c.a<18.5;bool cargo=mode==0&&((c.a>14.5&&c.a<15.5)||ghanaBag);bool architecture=church>0||masonry||agedRoof||paintedWood||oldMetal||raisedLetter||mode==3;bool porch=masonry&&uv.y>.5;bool plain=mode==0&&c.a<.5&&abs(surface.x)>6.;float lensPower=street*lampMood;float edgeOn=pow(1.-clamp(abs(dot(nn,V)),0.,1.),3.);vec3 archDirect=vec3(0.),archSpec=vec3(0.),paintDirect=vec3(0.),enamelSpec=vec3(0.),carGround=vec3(0.),carRoadSpec=vec3(0.);float ground=1.-smoothstep(.015,.07,surface.y);for(int i=0;i<${N};i++){vec4 l=lamps[i],a=directions[i];if(l.w<=0.||((architecture||plain)&&a.z>.5&&a.z<1.5&&abs(a.x)<.5))continue;vec3 d=surface-l.xyz;float dd=dot(d,d);bool isHead=a.z>=1.5&&a.z<2.5;if(dd>(isHead?576.:225.))continue;vec3 tc;float k,pool=0.;if(a.z<.5){float downCos=-d.y*inversesqrt(max(dd,.001));float hood=smoothstep(-.04,.34,downCos);float own=fract(l.z*.2137+l.x*.11)-.5;tc=vec3(1.,.74+own*.13,.38+own*.22);if(dd<.4)lensPower=street*a.w;k=l.w*16.5/(dd+4.4)*max(0.,1.-dd/160.)*mix(.24,1.,hood);if(porch){float head=(surface.y<uv.x?uv.x:uv.y)-.15,cross=mix(surface.y,l.y,(abs(surface.x)-8.1)/max(abs(surface.x)-abs(l.x),.01));k*=1.-.94*smoothstep(-.06,.10,cross-head);}if((church>0||oldMetal)&&uv.y>3.){float cross=mix(surface.y,l.y,clamp((abs(surface.x)-uv.y)/max(abs(surface.x)-abs(l.x),.01),0.,1.));k*=1.-.92*smoothstep(-.10,.14,cross-uv.x);}}else if(a.z<1.5){bool pane=abs(a.x)>.5;tc=!pane?vec3(1.,.76,.42):a.w>1.5?vec3(.42,.62,1.):vec3(1.,.72,.40);k=l.w*(pane?7.8:10.5)/(dd+(pane?1.2:.55))*max(0.,1.-dd/32.);if(pane)k*=smoothstep(.05,.75,dot(d,vec3(a.x,-.12,0.))*inversesqrt(max(dd,.001)));else k*=.42*(1.-smoothstep(.45,.85,d.y));}
else{float f=dot(d.xz,a.xy),s=dot(d.xz,vec2(-a.y,a.x)),fwd=smoothstep(-.06,.48,f);bool head=isHead;if(head){float latAng=abs(s)/max(f+.55,.55);float vOff=(d.y+.085*max(f,0.))/max(f+.70,.70);float coreCone=smoothstep(.34,.06,latAng)*smoothstep(.24,.02,abs(vOff))*smoothstep(.17,-.03,vOff);float spillCone=smoothstep(.74,.16,latAng)*smoothstep(.46,.04,abs(vOff))*smoothstep(.30,.02,vOff);float distFade=max(0.,1.-dd/576.);float beam=fwd*distFade*(coreCone*1.20+spillCone*.48);tc=mix(vec3(.84,.91,1.),vec3(.97,.99,1.),clamp(coreCone,0.,1.));k=l.w*16.5/(dd+3.0)*beam;float w=.62+max(f,0.)*.20,q=(f-3.6)/4.2;pool=exp(-s*s/(w*w)-q*q)*fwd*distFade*l.w*ground*.45;}else{float latAng=abs(s)/max(f+.65,.65);float rearCone=fwd*smoothstep(1.15,.22,latAng)*max(0.,1.-dd/64.);tc=vec3(1.,.10,.035);k=l.w*2.6/(dd+1.1)*rearCone;float w=.58+max(f,0.)*.26,q=(f-1.05)/1.55;pool=exp(-s*s/(w*w)-q*q)*rearCone*l.w*ground*.28;}carGround+=tc*(pool+k*ground*.22);}light+=tc*(k+pool);extra+=tc*pool*.1;vec3 L=-d*inversesqrt(max(dd,.001)),B=L+V;B*=inversesqrt(max(dot(B,B),.001));if(a.z>=1.5&&a.z<=3.5&&ground>.01){carRoadSpec+=tc*(pool*.6+k*.18)*pow(max(dot(nn,B),0.),isHead?15.:10.)*ground;}if(isHead&&architecture){
 // The loose edge of a headlamp's beam slides along the walls as the vehicle goes by.
 float ahead=dot(d.xz,a.xy),off=abs(dot(d.xz,vec2(-a.y,a.x)))/max(ahead+.6,.6),rise=d.y/max(ahead+.8,.8);
 float sweep=smoothstep(.1,1.4,ahead)*smoothstep(1.45,.45,off)*smoothstep(.62,.04,rise)*(1.-dd/576.);
 archDirect+=vec3(.86,.93,1.)*l.w*sweep*78./(dd+20.)*(.3+.7*max(dot(nn,L),0.));
}
if(architecture||cargo){float nd=max(dot(nn,L),0.);if(mode==3)nd=max(nd,.42*max(-dot(nn,L),0.));archDirect+=tc*k*1.45*(.12+.88*nd+.55*edgeOn*max(-dot(L,V),0.));if(agedRoof||oldMetal||raisedLetter)archSpec+=tc*k*pow(max(dot(nn,B),0.),agedRoof?15.:25.)*nd;}if(paint||canvas){float nd=max(dot(nn,L),0.);float nh=max(dot(nn,B),0.);paintDirect+=tc*k*1.7*(.14+.86*nd+1.3*edgeOn*max(-dot(L,V),0.));enamelSpec+=tc*k*nd*(.64*pow(nh,mix(9.,32.,gloss))+.36*pow(nh,mix(22.,88.,gloss)));}
if(glass||metal||tailLens||headLens||mode==4)spec+=tc*k*2.7*pow(max(dot(nn,B),0.),mix(9.,68.,gloss))*max(dot(nn,L),0.);}
${bulbLight.replace('BULB_X', '7.08')}
${wallLampLight}
${homeLight}
${serpentLight(SERPENT_PLACE)}
${arcLight}
${signLight}
vec3 colr=base*light+extra;if(architecture){
 // A world-anchored, mipmapped material map supplies plaster pores, patches and streaks.
 vec3 an=abs(nn);vec2 st=an.y>max(an.x,an.z)?surface.xz:(an.x>an.z?surface.zy:surface.xy);
 vec3 grain=texture2D(weatherMap,st*.35).rgb;
 vec3 directionalAmbient=nightFill(nn);
 float baseAO=mode==3?1.:(.68+.32*smoothstep(.02,.68,surface.y));
 vec3 illum=(directionalAmbient+archDirect)*baseAO;
 // A bounded response prevents lamp hotspots from bleaching architectural pigments.
 illum=illum/(1.+.22*illum);
 ${churchWeather}else if(masonry){float patch=(grain.r-.5)*.24+(grain.g-.5)*.16+(grain.b-.5)*.095;
  float damp=(1.-smoothstep(.10,.85,surface.y))*(.16+.20*grain.r);
  float streak=smoothstep(.57,.84,texture2D(weatherMap,vec2(st.x*.68,st.y*.11)).g)*.13*(1.-abs(nn.y));
  vec3 pigment=mix(base*(1.+patch),base*vec3(.58,.61,.52),damp+streak);
  colr=pigment*illum;
 }else if(agedRoof||oldMetal){float patina=smoothstep(.45,.78,grain.r*.62+grain.g*.38);
  vec3 pigment=mix(base*(.90+.20*grain.g),base*vec3(.65,.72,.69),patina*.58);
  colr=pigment*illum+archSpec/(vec3(1.)+archSpec)*(agedRoof?.12:.23);
 }else if(raisedLetter){
 // Cast brass, with quiet mottling, tarnished patches and a restrained metal highlight.
 vec3 g=texture2D(weatherMap,st*2.7).rgb;
 float tarnish=smoothstep(.48,.82,g.r*.65+g.g*.35);
 vec3 alloy=mix(base*(.91+.14*g.b),base*vec3(.69,.66,.57),tarnish*.55);
 float shape=.82+.18*max(dot(nn,normalize(vec3(-.5,.7,-.55))),0.);
 colr=alloy*(illum+vec3(.12,.10,.065)*amb)*shape+archSpec/(vec3(1.)+archSpec)*.14;
 }else if(paintedWood){colr=base*(.87+.22*grain.g+.08*grain.b)*illum;}
 else {vec3 fabricColor=texture2D(image,uv).rgb;float folds=.91+.09*cos(uv.x*75.398)*sin(uv.y*3.14159);colr=fabricColor*illum*folds*(.95+.10*grain.b);}
}if(cargo){
 // Local-space textile grain remains attached to luggage during bus motion.
 vec3 q=abs(nn);vec2 st=q.y>max(q.x,q.z)?localPos.xz:(q.x>q.z?localPos.zy:localPos.xy);
 vec3 wear=texture2D(weatherMap,st*.83).rgb;
 vec3 fibers=texture2D(weatherMap,st*3.1).rgb;
 // Preserve textile grain, but avoid the muddy low-light response on colorful cargo.
 float mottling=.92+.13*wear.r+.07*(fibers.b-.5);
 vec3 illum=nightFill(nn)*1.2+archDirect;
 colr=base*mottling*illum/(1.+.20*illum);
}if(mode==4){float diffuse=.38+.62*max(dot(nn,normalize(vec3(-.4,.85,-.35))),0.);colr=tint*light*diffuse+spec*.18+vec3(.04)*amb;}if(paint){
 // Satin transport enamel: object-anchored fine grain, retained road dust,
 // directional diffuse response and restrained two-lobe clearcoat highlights.
 vec3 wear=texture2D(weatherMap,localPos.xz*.31+localPos.yy*vec2(.17,.43)).rgb;
 float streak=texture2D(weatherMap,vec2((localPos.x+localPos.z)*.67,localPos.y*.13)).g;
 float dust=(1.-smoothstep(.38,1.08,localPos.y))*(.12+.14*streak+.10*wear.g);
 float fade=smoothstep(1.48,2.18,localPos.y)*(.035+.045*wear.b);
 float uneven=(wear.r-.5)*.09+(wear.g-.5)*.045+(wear.b-.5)*.035;
 vec3 pigment=base*(.95+.08*wear.g+uneven);
 float corroded=0.;
 if(weathered){
  // Unwrap the body around its corners so patches never smear where a panel turns.
  vec2 skin=vec2(localPos.z-clamp(localPos.z*.55,-1.,1.)*abs(localPos.x)*.8,localPos.y+localPos.x*.35)+bodyWear.yz;
  vec3 broad=texture2D(weatherMap,skin*.42).rgb,fine=texture2D(weatherMap,skin*1.7).rgb,grit=texture2D(weatherMap,skin.yx*6.3).rgb;
  float speck=fine.r*.45+fine.g*.25+grit.b*.30;
  pigment*=paintTint*(1.+(broad.g-.5)*.16);
  // Touch-ups never quite match: duller, a shade off, with brushed edges.
  float brushed=smoothstep(.35,.65,touchUp*(.6+.8*speck));
  float grey=dot(pigment,vec3(.3,.59,.11));
  pigment=mix(pigment,mix(pigment,vec3(grey*1.2,grey,grey*.92),.38)*(.98+.12*fine.b)+vec3(.022,.016,.013),brushed);
  // Rust starts where water sits: sills, wheel arches, the gutter and broken paint.
  float sill=1.-smoothstep(.40,.60,localPos.y);
  float arch=min(length(vec2(localPos.z-wheelArches.x,localPos.y-wheelArches.z)),length(vec2(localPos.z-wheelArches.y,localPos.y-wheelArches.z)));
  float wet=max(max(sill*.85,1.-smoothstep(wheelArches.w,wheelArches.w+.11,arch)),(1.-smoothstep(.0,.05,abs(localPos.y-bodyWear.w)))*.6);
  float growth=speck*.62+broad.r*.38+wet*.20+scrape*.13+(bodyWear.x-1.)*.05;
  corroded=smoothstep(.73,.79,growth);
  float bubbled=smoothstep(.67,.74,growth)*(1.-corroded);
  // Rusty water runs down from the worst of it.
  float run=smoothstep(.60,.78,texture2D(weatherMap,vec2(skin.x*2.3,localPos.y*.10+bodyWear.y)).r)*(1.-smoothstep(.35,1.0,localPos.y))*.22;
  vec3 oxide=mix(vec3(.29,.125,.05),vec3(.60,.27,.105),grit.r*.6+fine.b*.4);
  pigment=mix(pigment,pigment*vec3(.80,.55,.40),max(bubbled*.7,run));
  // Scraped paint shows primer before it shows rust.
  float bare=smoothstep(.56,.66,scrape*.42+speck*.62)*step(.02,scrape)*(1.-corroded);
  pigment=mix(pigment,vec3(.34,.315,.29),bare*.72);
  pigment=mix(pigment,oxide,corroded);
 }
 pigment=mix(pigment,pigment*vec3(.69,.64,.56),dust*.62);
 pigment=mix(pigment,pigment*vec3(.95,.92,.86),fade);
 vec3 ambientPaint=nightFill(nn)*(1.+clamp(dentLight,-.8,.8)*.5);
 vec3 illumination=ambientPaint+paintDirect;
 illumination=illumination/(1.+.18*illumination);
 colr=pigment*illumination;
 float F=.035+.21*pow(1.-clamp(dot(nn,V),0.,1.),4.);
 vec3 env=reflectWorld(R);
 float coat=gloss*(.90-.45*dust+.10*wear.b)*(1.-.88*corroded)*(1.-.35*touchUp);
 colr+=coat*(enamelSpec/(vec3(1.)+enamelSpec)*.54+env*F*.60+vec3(.062,.066,.071)*amb*pow(max(R.y,0.),2.));
}
if(metal){vec3 wear=texture2D(weatherMap,localPos.xz*.42+localPos.yy*.05).rgb;float F=.19+.36*pow(1.-clamp(dot(nn,V),0.,1.),3.);vec3 metalBase=base*(.82+.14*wear.g)-(vec3(.07,.06,.05)*smoothstep(.0,.8,.45-localPos.y));colr=metalBase*(light*.74+vec3(.05,.06,.07)*amb)+reflectWorld(R)*F*.38+spec/(vec3(1.)+spec)*.42;}
if(rubber){float dust=(1.-smoothstep(.18,.82,localPos.y))*.18;colr*=.66+.24*abs(nn.y);colr=mix(colr,colr*vec3(.70,.66,.58),dust);}
if(canvas){
 // Every hood has faded its own way: taupe, brown, charcoal or olive.
 float dye=fract(bodyWear.y*3.17+.55);
 vec3 stain=clearPane||bodyWear.x<=0.?vec3(1.):dye<.5?vec3(1.):dye<.72?vec3(1.02,.86,.72):dye<.88?vec3(.78,.80,.84):vec3(.86,.93,.77);
 vec3 grit=texture2D(weatherMap,weave*5.7).rgb;
 float sunned=smoothstep(1.45,1.95,localPos.y);
 vec3 dyed=base*stain*(.95+.10*clothWear.g+.06*(grit.b-.5)+.12*crease);
 dyed=mix(dyed,vec3(dot(dyed,vec3(.33)))*vec3(1.22,1.16,1.08),sunned*(.26+.12*clothWear.r));
 // Dust gathers low down and rain leaves pale tide marks.
 dyed=mix(dyed,vec3(.42,.34,.25),(1.-smoothstep(.84,1.12,localPos.y))*(.14+.26*clothWear.b));
 dyed*=1.-.09*smoothstep(.52,.80,texture2D(weatherMap,vec2(weave.x*.7,weave.y*.12)).r);
 if(!clearPane){
  float px=max(surfaceDepth*.0014,.0012);
  float fold=1.-smoothstep(.002,.002+px*1.5,abs(hoop-.012)),near=1.-smoothstep(6.,14.,surfaceDepth);
  dyed*=1.-.42*fold;
  float run=fract((abs(localPos.x)>.55?localPos.y:localPos.x)*46.);
  dyed+=vec3(.20,.18,.15)*(1.-smoothstep(.0014,.0014+px,abs(hoop-.019)))*step(.35,run)*near;
 }
 vec3 lit=nightFill(nn)*1.08+paintDirect;
 colr=dyed*lit/(1.+.18*lit);
 float graze=pow(1.-clamp(dot(nn,V),0.,1.),3.);
 colr+=(enamelSpec/(vec3(1.)+enamelSpec)*(clearPane?.5:.13)+reflectWorld(R)*graze*(clearPane?.42:.10))*(.7+.5*clothWear.b);
}
if(cloth){vec3 wear=texture2D(weatherMap,localPos.xz*.31+localPos.yy*.05).rgb;colr*=((.74+.18*max(dot(nn,normalize(vec3(-.3,.85,.25))),0.))*(.95+.08*wear.b));}
if(mirrorGlass||sideMirror){
 // Silver mirror film: opaque, neutral, highly reflective. Bus window panes use an optically
 // smooth pane normal; side mirrors use their true convex dish normals for crisp reflections.
 vec3 gn;
 if(sideMirror){
  gn=nn;
 }else{
  vec3 ln=vec3(nn.x*yaw.x-nn.z*yaw.y,nn.y,nn.x*yaw.y+nn.z*yaw.x);
  vec3 pn;
  if(abs(ln.x)>.70){pn=normalize(vec3(sign(localPos.x),.035+(localPos.y-1.63)*.12,0.));}
  else if(localPos.z<0.){pn=normalize(vec3(localPos.x*.055,.60,-.80));}
  else{pn=normalize(vec3(localPos.x*.055,.025,1.));}
  gn=vec3(pn.x*yaw.x+pn.z*yaw.y,pn.y,-pn.x*yaw.y+pn.z*yaw.x);
 }
 if(dot(gn,V)<0.)gn=-gn;
 vec3 rr=reflect(-V,gn);
 // Sample the projected street facade atlas and actual checkerboard coordinates.
 // Filter the atlas in world units so masonry and awnings remain recognizable,
 // without reflecting individual holes and tiny triangles as speckles.
 float side=rr.x>=0.?1.:-1.;
 float t=(side*7.26-surface.x)/(side*max(abs(rr.x),.0001));
 float d=(-.015-surface.y)/min(rr.y,-.0001);
 float az=atan(rr.x,rr.z);
 float skyBand=smoothstep(-.09,.04,rr.y)*(1.-smoothstep(.48,.86,rr.y));
 vec3 sky=vec3(.11,.12,.135)+vec3(.26,.27,.28)*skyBand;
 sky+=vec3(.17)*exp(-pow((rr.y-.17-.07*cos(az*2.))/ .115,2.));
 vec3 scene=sky;
 if(t>0.&&t<145.){
  vec3 hit=surface+rr*t;
  float halfMap=side>0.?.5:0.;
  vec2 st=vec2((hit.z+28.)/176.,halfMap+(1.-hit.y/8.)*.5);
  vec2 spread=vec2(.65/176.,.24/16.)*(1.+min(t,35.)*.035);
  vec3 sum=vec3(0.);
  for(int j=-1;j<=1;j++){for(int k=-1;k<=1;k++){
   vec2 st2=st+vec2(float(j),float(k))*spread;
   st2=clamp(st2,vec2(.001,halfMap+.002),vec2(.999,halfMap+.498));
   sum+=texture2D(environment,st2).rgb;
  }}
  float wall= smoothstep(-.4,.15,hit.y)*(1.-smoothstep(6.6,8.0,hit.y));
  wall*=smoothstep(-30.,-25.,hit.z)*(1.-smoothstep(141.,150.,hit.z));
  scene=mix(sky,sum/9.*(.78+.46*street),wall);
 }
 if(rr.y<-.001&&d>0.&&d<160.){
  vec2 cell=tileAxes((surface+rr*d).xz)/max(tiles,.001);
  float blur=clamp(.15+d*.017,.15,.85);
  vec2 lo=cell-vec2(blur*.5),hi=cell+vec2(blur*.5);
  vec2 integ=(abs(mod(lo,2.)-1.)-abs(mod(hi,2.)-1.))/blur;
  float check=clamp(.5-.5*integ.x*integ.y,0.,1.);
  vec3 pavement=mix(floorLight,floorDark,check)*(.50+.35*street);
  float blend=t>0.?1.-smoothstep(-1.0,1.0,d-t):1.;
  scene=mix(scene,pavement,blend*(1.-smoothstep(70.,160.,d)));
 }
 // Mostly neutral silver with readable reflected silhouettes and soft light streaks.
 float luma=dot(scene,vec3(.2126,.7152,.0722));
 vec3 silver=mix(vec3(luma),scene,sideMirror?.42:.18);
 float reflectance=sideMirror?clamp(.82+refl*.35,0.,1.):clamp(refl*1.50,0.,1.);
 float facing=clamp(dot(gn,V),0.,1.);
 float sweep=exp(-pow((rr.y-.10-.075*cos(az*2.))/ .095,2.));
 float fresnel=pow(1.-facing,3.);
 vec3 finish=sideMirror
  ?(vec3(.20,.22,.24)+silver*1.48+vec3(.28)*sweep+vec3(.22,.24,.27)*fresnel+spec/(vec3(1.)+spec)*.65)
  :(vec3(.12,.13,.145)+silver*1.24+vec3(.19)*sweep+spec/(vec3(1.)+spec)*.36);
 finish*=sideMirror?(.92+.18*(1.-facing)):(.86+.14*(1.-facing));
 finish*=sideMirror?(.40+.30*amb+.32*street):(.13+.16*amb+.21*street);
 colr=mix(vec3(.023,.026,.030),finish,reflectance);
 // The sign cases are brushed steel: the same reflections, taken down by the metal's own tone.
 if(c.a>21.1)colr*=base*(.90+.20*texture2D(weatherMap,vec2(surface.y*6.,(surface.x+surface.z)*.12)).g);
}else if(glass){vec3 wear=texture2D(weatherMap,localPos.xz*.28+localPos.yy*.03).rgb;float F=.16+.54*pow(1.-clamp(dot(nn,V),0.,1.),4.);vec3 env=reflectWorld(R);colr=vec3(.016,.021,.025)+refl*(env*vec3(.78,.84,.90)*F*.92+spec/(vec3(1.)+spec)*.34);colr*=.92+.08*wear.b;}
if(headLens){vec2 lp=uv*2.-1.;float r=length(lp),r2=r*r;float onAxis=clamp(dot(nn,V),0.,1.);float filament=exp(-dot(lp-vec2(0.,.05),lp-vec2(0.,.05))*7.2);float reflector=exp(-r2*1.65)*smoothstep(1.02,.52,r);float flutes=.86+.14*(.58*cos(lp.x*26.)+.42*cos(lp.y*19.));float bezel=smoothstep(.76,.98,r);float lensF=.08+.36*pow(1.-onAxis,3.0);vec3 offGlass=mix(base*(.36+.58*light*.72),vec3(.18,.19,.18),bezel)+reflectWorld(R)*lensF*.55+spec/(vec3(1.)+spec)*.55;vec3 warmDish=mix(vec3(.36,.43,.52),vec3(.80,.90,1.),clamp(reflector*1.18,0.,1.));vec3 coreHot=mix(vec3(.84,.93,1.),vec3(1.),clamp(filament*(.62+.38*onAxis),0.,1.));vec3 litLens=mix(warmDish,coreHot,clamp(filament*1.15+reflector*.38*onAxis,0.,1.))*flutes;litLens=mix(litLens,vec3(.42,.47,.52),bezel*.6)+reflectWorld(R)*lensF*.20+spec/(vec3(1.)+spec)*.35;colr=mix(offGlass,litLens,min(1.,car*.96));}if(tailLens){vec2 lp=uv*2.-1.;float r2=dot(lp*vec2(1.05,1.2),lp*vec2(1.05,1.2));float filament=exp(-r2*3.1);float chamber=exp(-r2*1.15)*smoothstep(1.06,.48,max(abs(lp.x),abs(lp.y)));float ribs=.88+.12*(.65*cos(uv.x*25.1327)+.35*cos(uv.y*18.8495));float power=min(1.,car*(.58+.42*brake));float lensF=.06+.32*pow(1.-clamp(dot(nn,V),0.,1.),3.2);vec3 acrylic=base*(.45+.55*light*.75)+reflectWorld(R)*lensF*.48+spec/(vec3(1.)+spec)*.52;vec3 glow=mix(vec3(.48,.018,.012),vec3(.96,.055,.022),clamp(chamber*1.25,0.,1.));glow=mix(glow,mix(vec3(1.,.20,.09),vec3(1.,.40,.28),brake),filament*(.48+.42*brake))*ribs*(.78+.48*brake);colr=mix(acrylic,glow+reflectWorld(R)*lensF*.22+spec/(vec3(1.)+spec)*.35,power);}if(c.a>=2.5&&c.a<3.5){float under=clamp(-nn.y,0.,1.);float topMask=smoothstep(.25,.75,nn.y);float prism=.94+.06*cos((surface.x+surface.z)*36.);vec3 hotLens=mix(vec3(1.,.60,.22),vec3(1.,.98,.88),smoothstep(.12,.92,abs(dot(nn,V))*(.45+.55*under)))*prism;vec3 litDiffuser=mix(hotLens,vec3(.24,.23,.20),topMask);colr=mix(colr,litDiffuser,min(1.,lensPower));colr+=vec3(.95,.30,.06)*ember*(1.-topMask);}// Ground only: deepen unlit night pavement so golden streetlight pools, neon washes, and vehicle beams read cinematically.
if(mode==6 && floorFinish<.5){
 vec3 ambientLight=nightFill(vec3(0.,1.,0.));
 vec3 streetDirect=max(light-ambientLight-carGround,vec3(0.));
 vec3 diffuse=ambientLight+.18*streetDirect/(vec3(1.)+streetDirect)+.72*carGround/(vec3(.65)+carGround);
 colr=base*min(diffuse,vec3(1.14))+carRoadSpec/(vec3(1.)+carRoadSpec)*.20;
}else if(mode==6 && floorFinish>1.5){
 colr=base*nightFill(vec3(0.,1.,0.));
}
// Venus in the glass: only the mirror she stands at, whose glass is the only part with uvs above one.
if(sideMirror&&vanity.y>0.&&uv.x>.9&&localPos.x*vanity.x>0.&&localPos.y>.9){
 vec2 q=(uv-1.)*2.-1.;
 q*=.93+.09*dot(q,q);
 vec4 her=texture2D(vanityMap,vec2(q.x*vanity.z,q.y)*.5+.5);
 float inside=smoothstep(1.,.93,max(abs(q.x),abs(q.y)));
 colr=mix(colr,her.rgb/max(her.a,.001)*vec3(1.,1.02,1.05)+.02,clamp(her.a,0.,1.)*vanity.y*inside*.95);
}
gl_FragColor=vec4(clamp(colr,0.,1.)*vis,1.);}`;
  function compileShaderAsync(t, s) {
    let a = gl.createShader(t);
    gl.shaderSource(a, s);
    gl.compileShader(a);
    return a;
  }
  const program = gl.createProgram();
  const vsShader = compileShaderAsync(gl.VERTEX_SHADER, vs);
  const fsShader = compileShaderAsync(gl.FRAGMENT_SHADER, fs);
  gl.attachShader(program, vsShader);
  gl.attachShader(program, fsShader);
  // Kick off GPU shader compilation and linking in parallel without blocking the main thread.
  gl.linkProgram(program);
  const UNIFORM_NAMES = [
    'shift',
    'clipDepth',
    'eye',
    'origin',
    'sway',
    'pivot',
    'yaw',
    'view',
    'pitch',
    'focal',
    'spin',
    'scale',
    'windTime',
    'windEnabled',
    'canopyPressure',
    'curtainMotion',
    'curtainSwing',
    'curtainWear',
    'tint',
    'aerialGround',
    'floorFinish',
    'floorLight',
    'floorDark',
    'renderSize',
    'tickerInfo',
    'tickerBorder',
    'lampMood',
    'ambSet',
    'streetSet',
    'grid',
    'gridPace',
    'arc',
    'car',
    'gloss',
    'refl',
    'fog',
    'brake',
    'tiles',
    'beamClip',
    'bodyWear',
    'wheelArches',
    'wounds[0]',
    'paintTint',
    'vanity',
    'vanityMap',
    'bulbMap',
    'signEnds[0]',
    'wallLamp',
    'homeDoor',
    'signMap',
    'lamps[0]',
    'directions[0]',
    'mode',
    'image',
    'environment',
    'weatherMap',
    'plaidMap',
  ];
  const U = {};
  let A = [];
  let programReady = false;
  let shadersDeleted = false;
  function ensureProgramReady() {
    if (programReady) return;
    programReady = true;
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const vsLog = gl.getShaderParameter(vsShader, gl.COMPILE_STATUS) ? '' : gl.getShaderInfoLog(vsShader);
      const fsLog = gl.getShaderParameter(fsShader, gl.COMPILE_STATUS) ? '' : gl.getShaderInfoLog(fsShader);
      throw Error(vsLog || fsLog || gl.getProgramInfoLog(program));
    }
    if (!shadersDeleted) {
      shadersDeleted = true;
      gl.deleteShader(vsShader);
      gl.deleteShader(fsShader);
    }
    gl.useProgram(program);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.clearColor(0, 0, 0, transparentSky ? 0 : 1);
    for (const k of UNIFORM_NAMES) U[k] = gl.getUniformLocation(program, k);
    A = ['pos', 'col', 'tex', 'norm'].map((k) => gl.getAttribLocation(program, k));
    gl.uniform1i(U.image, 0);
    gl.uniform1i(U.environment, 1);
    gl.uniform1i(U.weatherMap, 2);
    gl.uniform1i(U.plaidMap, 3);
    gl.uniform1i(U.vanityMap, 4);
    gl.uniform1i(U.bulbMap, 5);
    gl.uniform1i(U.signMap, 6);
  }
  let data = [];
  const rgb = (c) =>
      Array.isArray(c)
        ? c
        : [parseInt(c.slice(1, 3), 16) / 255, parseInt(c.slice(3, 5), 16) / 255, parseInt(c.slice(5, 7), 16) / 255],
    shade = (c, k) => rgb(c).map((n) => C(n * k, 0, 1)),
    RED = IGUN_BUS_RED,
    ARCH = '#692D40',
    PINK = '#C58E88',
    CREAM = '#F0E2C4',
    GREEN = '#326557',
    BRASS = '#C29B56',
    DARK = '#08090B',
    UV = [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ];
  function face(p, c, m = 0, uv = null, out = data) {
    const k = rgb(c);
    const kr = k[0], kg = k[1], kb = k[2];
    const a = p[0];
    const ax = a[0], ay = a[1], az = a[2];
    const u0 = uv ? uv[0][0] : 0;
    const v0 = uv ? uv[0][1] : 0;
    for (let i = 1, last = p.length - 1; i < last; i++) {
      const b = p[i];
      const d = p[i + 1];
      const bx = b[0], by = b[1], bz = b[2];
      const dx = d[0], dy = d[1], dz = d[2];
      const ux = bx - ax, uy = by - ay, uz = bz - az;
      const vx = dx - ax, vy = dy - ay, vz = dz - az;
      let nx = uy * vz - uz * vy;
      let ny = uz * vx - ux * vz;
      let nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz);
      if (l < 1e-8) continue;
      const inv = 1 / l;
      nx *= inv;
      ny *= inv;
      nz *= inv;
      const ui = uv ? uv[i][0] : 0;
      const vi = uv ? uv[i][1] : 0;
      const uj = uv ? uv[i + 1][0] : 0;
      const vj = uv ? uv[i + 1][1] : 0;
      out.push(
        ax, ay, az, kr, kg, kb, m, u0, v0, nx, ny, nz,
        bx, by, bz, kr, kg, kb, m, ui, vi, nx, ny, nz,
        dx, dy, dz, kr, kg, kb, m, uj, vj, nx, ny, nz,
      );
    }
  }
  function mesh(d = []) {
    let m = { b: buffer(), n: 0 };
    upload(m, d);
    return m;
  }
  function upload(m, d) {
    gl.bindBuffer(gl.ARRAY_BUFFER, m.b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(d), gl.STATIC_DRAW);
    m.n = d.length / 12;
  }
  function* uploadAsync(m, d) {
    const len = d.length;
    const f32 = new Float32Array(len);
    for (let i = 0; i < len; ) {
      const end = Math.min(len, i + 131072);
      for (; i < end; i++) f32[i] = d[i];
      if (i < len && shouldYield()) yield;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, m.b);
    gl.bufferData(gl.ARRAY_BUFFER, f32, gl.STATIC_DRAW);
    m.n = len / 12;
  }
  function* meshAsync(d = []) {
    let m = { b: buffer(), n: 0 };
    yield* uploadAsync(m, d);
    return m;
  }
  function draw(m, mode = 0, tex = null, first = 0, count = m?.n) {
    if (!m || !m.n) return;
    gl.uniform1i(U.mode, mode);
    if (tex) {
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, m.b);
    for (let i = 0; i < 4; i++) {
      gl.enableVertexAttribArray(A[i]);
      gl.vertexAttribPointer(A[i], [3, 4, 2, 3][i], gl.FLOAT, false, 48, [0, 12, 28, 36][i]);
    }
    if (count) gl.drawArrays(gl.TRIANGLES, first, count);
  }
  function pose(x = 0, z = 0, a = 0, w = 0, p = [0, 0, 0], br = 0, s = 1, y = 0) {
    gl.uniform3f(U.origin, x, y, z);
    gl.uniform3f(U.sway, 0, 0, 0);
    gl.uniform3fv(U.pivot, p);
    gl.uniform2f(U.yaw, Math.cos(a), Math.sin(a));
    gl.uniform2f(U.spin, Math.cos(w), Math.sin(w));
    gl.uniform1f(U.brake, br);
    gl.uniform1f(U.scale, s);
  }
  // Everything bolted to a vehicle's body, as opposed to its wheels, tilts on the springs.
  const vehicleMotion = createVehicleMotion();
  function poseBody(v, brake = 0) {
    pose(v.x, v.z, v.a, 0, [0, 0, 0], brake, VEHICLE_SCALE, humpVehicleHeight(v));
    gl.uniform3f(U.sway, ...vehicleMotion.sway(v));
  }
  function box(x, y, z, w, h, d, c, m = 0) {
    let a = x - w / 2,
      b = x + w / 2,
      f = z - d / 2,
      g = z + d / 2,
      t = y + h,
      p = [
        [a, y, f],
        [b, y, f],
        [b, t, f],
        [a, t, f],
        [a, y, g],
        [b, y, g],
        [b, t, g],
        [a, t, g],
      ];
    [
      [0, 1, 2, 3],
      [5, 4, 7, 6],
      [4, 0, 3, 7],
      [1, 5, 6, 2],
      [3, 2, 6, 7],
      [4, 5, 1, 0],
    ].forEach((q, i) =>
      face(
        q.map((j) => p[j]),
        shade(c, [0.94, 0.82, 0.86, 0.75, 1.08, 0.65][i]),
        m,
      ),
    );
  }
  function rod(a, b, r, c, out = data, sides = 8) {
    let d = b.map((v, i) => v - a[i]),
      l = Math.hypot(...d);
    if (!l) return;
    d = d.map((v) => v / l);
    let u = Math.abs(d[1]) < 0.9 ? [-d[2], 0, d[0]] : [1, 0, 0];
    l = Math.hypot(...u);
    u = u.map((v) => v / l);
    let v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]],
      p = (q, t) => q.map((n, i) => n + r * (u[i] * Math.cos(t) + v[i] * Math.sin(t)));
    for (let i = 0; i < sides; i++) {
      let t = (i * 2 * PI) / sides,
        s = ((i + 1) * 2 * PI) / sides;
      face([p(a, t), p(a, s), p(b, s), p(b, t)], shade(c, 0.84 + 0.16 * Math.cos(t)), 0, null, out);
    }
    face(
      Array.from({ length: sides }, (_, i) => p(a, (i * 2 * PI) / sides)),
      c,
      0,
      null,
      out,
    );
    face(
      Array.from({ length: sides }, (_, i) => p(b, (i * 2 * PI) / sides)),
      c,
      0,
      null,
      out,
    );
  }
  function canvas(w, h) {
    let c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  function texture(c, t = null) {
    t = t || newTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    for (let n of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, n, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return t;
  }
  // Cut-out lettering keeps its colours when seen small: the ink is stored multiplied by its
  // cover, so averaging in the empty glass around it never darkens it.
  function letteringTexture(c, t = null) {
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    t = texture(c, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    return t;
  }
  const settings = {
      ambient: 0.55,
      street: 0.9,
      vehicle: 1,
      gloss: 0.75,
      reflection: 0.56,
      fog: 1,
      speed: 1,
      frequency: 0,
      tile: 1.22,
      sag: 1.7,
    },
    paused = false;
  let nepa = false, activity = true, audio = null, glareLevel = 1, dampRoad = true;
  function configureStreet(options) {
    activity = options.streetActivity;
    dampRoad = options.quality !== 'Low';
    glareLevel = (options.glare ?? 70) / 70;
  }
  // A staged change plays out along the street; anything else, such as a restart, is immediate.
  function setBlackout(value, { staged = false, calm = false } = {}) {
    if (!staged) powerGrid.set(!value);
    if (nepa !== value) {
      nepa = value;
      if (staged) {
        blown = nepa ? pickTransformer(transformers, cam) ?? blown : blown;
        powerGrid.set(!nepa, blown?.[2] ?? cam.z, calm);
        if (nepa && blown && !calm) {
          sparks.burst(blown);
          const x = blown[0] - cam.x, z = blown[2] - cam.z, distance = Math.hypot(x, z);
          powerSounds.push({ kind: 'bang', distance, pan: (x * Math.cos(cam.yaw) - z * Math.sin(cam.yaw)) / (distance || 1) * .7 });
        }
      }
      if (!nepa) livingLamps.powerBack(staged && !calm ? lamp => powerGrid.waits([lamp[0], lamp[2]]) : null);
      for (const v of traffic) if (v.extra) v.retire = !nepa;
    }
  }
  const powerWarning = calm => powerGrid.warn(calm);
  // How much of the supply reaches a point in the world, and how bright the transformer's flash is there.
  function powerAt(point) {
    if (away) return { level: 1, flash: 0 };
    const x = point.x / scale, z = entranceZ - point.z / scale;
    const near = sparks.place && sparks.flash > 0 ? sparks.flash * Math.max(0, 1 - Math.hypot(x - sparks.place[0], z - sparks.place[2]) / 32) : 0;
    return { level: powerGrid.supply(x, z), flash: near };
  }
  const toWorld = (x, y, z) => ({ x: x * scale, y: groundLevel + y * scale, z: (entranceZ - z) * scale });
  // For the people on the street: where the transformer just blew, and the lamp nearest them.
  const powerBlast = () => nepa && blown ? toWorld(...blown) : null;
  function lampNear(point) {
    const x = point.x / scale, z = entranceZ - point.z / scale;
    const lamp = lamps.reduce((best, l) => !best || Math.hypot(l[0] - x, l[2] - z) < Math.hypot(best[0] - x, best[2] - z) ? l : best, null);
    return lamp && toWorld(...lamp);
  }
  const takePowerSounds = () => [...powerSounds.splice(0), ...powerGrid.takeEvents()];
  function updateAudio(engine, options, level = 1) {
    audio = engine;
    audio?.update({traffic: traffic.filter(vehicle => !vehicle.extractionBike).concat(rearParking.filter(vehicle => vehicle.v > 0)), cam, nepa, street: settings.street, lamps, stallLights, clock,
      volume: level * options.horns / 100, ambience: level * options.ambience / 100, activity});
  }
  const ground = mesh(),
    wire = mesh(),
    awning = mesh(),
    halos = mesh(),
    exhaust = mesh(),
    glare = mesh(),
    wetStreaks = mesh(),
    lamps = [],
    stallLights = [],
    bulbVerts = [],
    houses = [],
    stalls = [],
    cables = [];
  const transformers = [], powerSounds = [], sparks = createSparks();
  let powerGrid = createPowerGrid(), blown = null;
  let seed = 2666;
  function random() {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function floor() {
    let out = [];
    face(
      [
        [-512, -0.015, -512],
        [512, -0.015, -512],
        [512, -0.015, 512],
        [-512, -0.015, 512],
      ],
      CREAM,
      0,
      null,
      out,
    );
    upload(ground, out);
  }
  // Six vertices for the unlimited visual ground; a separate plane supplies depth for objects and shadows.
  const infiniteGround = (() => {
    let out = [];
    face(
      [
        [-1, -1, 0],
        [1, -1, 0],
        [1, 1, 0],
        [-1, 1, 0],
      ],
      [1, 1, 1],
      0,
      UV,
      out,
    );
    return mesh(out);
  })();
  // Seamless, deterministic multiscale noise with mipmaps: no large image download.
  const weatherTex = (() => {
    let c = canvas(256, 256),
      g = c.getContext('2d'),
      im = g.createImageData(256, 256),
      state = 812943;
    const rand = () => {
      state = (1664525 * state + 1013904223) >>> 0;
      return state / 4294967296;
    };
    const field = (n) => ({ n, a: Array.from({ length: n * n }, rand) }),
      fields = [field(5), field(23), field(113)];
    function sample(f, x, y) {
      let u = (x * f.n) / 256,
        v = (y * f.n) / 256,
        i = Math.floor(u),
        j = Math.floor(v),
        a = u - i,
        b = v - j;
      a = a * a * (3 - 2 * a);
      b = b * b * (3 - 2 * b);
      let q = (i, j) => f.a[(j % f.n) * f.n + (i % f.n)];
      return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b;
    }
    for (let y = 0; y < 256; y++)
      for (let x = 0; x < 256; x++) {
        let k = (y * 256 + x) * 4;
        for (let i = 0; i < 3; i++) im.data[k + i] = Math.round(255 * sample(fields[i], x, y));
        im.data[k + 3] = 255;
      }
    g.putImageData(im, 0, 0);
    gl.activeTexture(gl.TEXTURE2);
    let t = texture(c);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.activeTexture(gl.TEXTURE0);
    return t;
  })();
  if (shouldYield()) yield;
  // Integrated raised threshold inside the arch, joining the masonry jambs.
  // The two abutments begin at x=+/-5.25 and extend to z=+/-0.68 at ground level.
  const humpZ = 0,
    humpHalf = 0.68,
    humpWidth = 5.27,
    humpRise = 0.18;
  function humpHeight(x, z) {
    let d = Math.abs(z - humpZ) / humpHalf;
    if (d >= 1 || Math.abs(x) > humpWidth) return 0;
    return humpRise * (0.5 + 0.5 * Math.cos(PI * d));
  }
  // How far a ridden body has tilted under a point on its roof.
  function bodyLiftAt(v, x, z) {
    const c = Math.cos(v.a), s = Math.sin(v.a), dx = x - v.x, dz = z - v.z;
    return vehicleMotion.lift(v, dx * c - dz * s, dx * s + dz * c);
  }
  function humpVehicleHeight(v) {
    // Extraction bikes use the separate Three.js motorcycle, not a bus/keke
    // street model. Camera collision and traffic height queries still reach here.
    if (v.extractionBike) {
      const axle = Math.min(0.72, v.length * 0.35);
      const dx = Math.sin(v.a) * axle;
      const dz = Math.cos(v.a) * axle;
      return (humpHeight(v.x + dx, v.z + dz) + humpHeight(v.x - dx, v.z - dz)) * 0.5;
    }
    let ws = model(v).wheels;
    return (
      ws.reduce(
        (a, w) =>
          a +
          humpHeight(
            v.x + w.p[0] * Math.cos(v.a) + w.p[2] * Math.sin(v.a),
            v.z - w.p[0] * Math.sin(v.a) + w.p[2] * Math.cos(v.a),
          ),
        0,
      ) / ws.length
    );
  }
  function humpSpeed(v, target) {
    if (Math.abs(v.x) > humpWidth + 0.35) return target;
    let gap = Math.abs(v.z - humpZ) - humpHalf - v.length * 0.5;
    return Math.min(target, Math.sqrt((v.type === 'bus' ? 1.35 : 1.75) ** 2 + 4 * Math.max(0, gap)));
  }
  const humpMesh = mesh();
  const humpPalettes = { rose: ['#C58E88', '#322D2A'] };
  function makeHump() {
    let out = [],
      pal = humpPalettes.rose,
      nx = 14,
      nz = 3;
    const P = (x, z) => [x, -0.015 + humpHeight(x, z) + 0.004, z];
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++) {
        let a = -humpWidth + (2 * humpWidth * i) / nx,
          b = -humpWidth + (2 * humpWidth * (i + 1)) / nx,
          d = humpZ - humpHalf + (2 * humpHalf * j) / nz,
          e = humpZ - humpHalf + (2 * humpHalf * (j + 1)) / nz,
          k = pal[(i + j) % 2];
        for (let m = 0; m < 3; m++)
          for (let n = 0; n < 6; n++) {
            let x = a + ((b - a) * m) / 3,
              X = a + ((b - a) * (m + 1)) / 3,
              z = d + ((e - d) * n) / 6,
              Z = d + ((e - d) * (n + 1)) / 6;
            face([P(x, z), P(x, Z), P(X, Z), P(X, z)], k, 9, null, out);
          }
      }
    upload(humpMesh, out);
  }
  makeHump();
  floor();
  const gateInscription = ['IGÚN STREET, 6.3366° N, 5.6293° E BY MINNE', 'WORLD HERITAGE SITE'];
  const arch = (r, t, z) => [r * Math.cos(t), 3.25 + r * 0.76 * Math.sin(t), z]; // Reference-inspired masonry abutments: a straight inner jamb and a broad,
  // outward-flared buttress, with a modest shoulder at the spring of the arch.
  // Preserve the original clear roadway and the existing curved lettering surface.
  const archBaseProfile = [
    // height, outer radius, half-depth
    [0, 8.05, 0.68],
    [0.2, 8.0, 0.68],
    [0.7, 7.85, 0.66],
    [1.35, 7.54, 0.63],
    [1.95, 7.27, 0.6],
    [2.43, 7.09, 0.57],
    [2.85, 6.99, 0.54],
    [3.1, 6.94, 0.53],
    [3.25, 6.75, 0.53],
  ];
  const archInner = 5.25,
    archOuter = archBaseProfile[0][1],
    archDepth = archBaseProfile[0][2];
  function archAbutment(side) {
    const R = ([y, x, d]) => [
      [side * archInner, y, -d],
      [side * x, y, -d],
      [side * x, y, d],
      [side * archInner, y, d],
    ];
    for (let i = 0; i < archBaseProfile.length - 1; i++) {
      let a = R(archBaseProfile[i]),
        b = R(archBaseProfile[i + 1]);
      for (let j = 0; j < 4; j++) {
        let k = (j + 1) % 4,
          q = [a[j], a[k], b[k], b[j]];
        if (side > 0) q.reverse();
        face(q, shade(ARCH, [1, 0.94, 0.85, 0.82][j]), 9);
      }
    }
    let bottom = R(archBaseProfile[0]);
    face(side > 0 ? bottom : bottom.slice().reverse(), ARCH, 9);
    // No top cap: the original curved arch begins at the exact same cross-section.
  }
  for (const side of [-1, 1]) archAbutment(side);
  function archBaseOverlap(x, z, rx, rz) {
    return Math.abs(z) < archDepth + rz && Math.abs(x) + rx > archInner && Math.abs(x) - rx < archOuter;
  }
  for (let i = 0; i < 84; i++) {
    let a = (i * PI) / 84,
      b = ((i + 1) * PI) / 84,
      p = arch(6.75, a, -0.53),
      q = arch(6.75, b, -0.53),
      r = arch(5.25, b, -0.53),
      s = arch(5.25, a, -0.53),
      t = arch(6.75, a, 0.53),
      u = arch(6.75, b, 0.53),
      v = arch(5.25, b, 0.53),
      w = arch(5.25, a, 0.53);
    face([p, q, r, s], ARCH, 9);
    face([t, w, v, u], shade(ARCH, 0.85), 9);
    face([p, t, u, q], shade(ARCH, 1.16), 9);
    face([s, r, v, w], shade(ARCH, 0.68), 9);
  }

  // Cables clipped to the street entrance face, with slack between fasteners.
  function archWiring() {
    const darkCable = '#302724';
    const fadedCable = '#827568';
    const greenCable = '#4d8076';
    const front = -0.556;
    function trace(point, segments, radius, color) {
      let previous = point(0);
      for (let i = 1; i <= segments; i++) {
        const next = point(i / segments);
        rod(previous, next, radius, color, data, 6);
        previous = next;
      }
    }
    function run(anchors, radius, color, sag) {
      for (let i = 1; i < anchors.length; i++) {
        const [startAngle, startRadius] = anchors[i - 1];
        const [endAngle, endRadius] = anchors[i];
        trace((t) => {
          const point = arch(startRadius + (endRadius - startRadius) * t,
            startAngle + (endAngle - startAngle) * t, front);
          point[1] -= 4 * sag * t * (1 - t);
          return point;
        }, 9, radius, color);
      }
      for (const [angle, radius] of anchors) {
        const [x, y] = arch(radius, angle, front);
        rod([x, y - 0.023, front - 0.013], [x, y + 0.023, front - 0.013],
          0.011, fadedCable, data, 6);
      }
    }
    function drape(a, b, c, d, radius, color) {
      trace((t) => {
        const u = 1 - t;
        return a.map((v, i) =>
          u ** 3 * v + 3 * u ** 2 * t * b[i] + 3 * u * t ** 2 * c[i] + t ** 3 * d[i]);
      }, 22, radius, color);
    }

    run([[0.36, 5.62], [0.64, 6.45], [1.08, 6.53], [1.53, 6.56],
      [1.98, 6.5], [2.41, 6.46], [2.76, 5.84]], 0.015, darkCable, 0.033);
    run([[0.31, 5.58], [0.64, 5.83], [1.08, 5.88], [1.48, 5.87],
      [1.94, 5.86], [2.35, 5.8], [2.91, 5.69]], 0.012, darkCable, 0.044);
    run([[1.52, 5.91], [1.81, 5.49], [2.16, 5.48], [2.47, 5.51], [2.82, 5.8]],
      0.015, greenCable, 0.065);
    run([[0.35, 5.54], [0.65, 5.46], [0.97, 5.43], [1.27, 5.38]],
      0.009, fadedCable, 0.028);

    const [anchorX, anchorY] = arch(5.37, 1.53, front);
    const strandLength = 0.46;
    const strandStart = data.length;
    trace(t => [anchorX + 0.09 * t * t, anchorY - strandLength * t, front - 0.045 * t],
      12, 0.012, greenCable);
    for (let i = strandStart; i < data.length; i += 12) {
      data[i + 7] = C((anchorY - data[i + 1]) / strandLength, 0, 1);
      data[i + 8] = -1; // Marks the one-ended strand for wind deformation.
    }
    drape(arch(5.8, 2.82, front), [-5.75, 4.35, -0.61], [-5.61, 3.6, -0.66],
      [-5.79, 3.32, -0.61], 0.012, greenCable);
  }
  archWiring();

  // Street-facing concrete verandas, with genuine through-openings in cast screen blocks.
  const breezeBlockProfiles = new Map();
  function breezeBlockProfile(pattern) {
    const key = pattern || 'diamond';
    if (breezeBlockProfiles.has(key)) return breezeBlockProfiles.get(key);
    let inner;
    if (key === 'cross') {
      let a = 0.16,
        b = 0.36;
      inner = [
        [-a, -b],
        [a, -b],
        [a, -a],
        [b, -a],
        [b, a],
        [a, a],
        [a, b],
        [-a, b],
        [-a, a],
        [-b, a],
        [-b, -a],
        [-a, -a],
      ];
    } else {
      let n = key === 'circle' ? 12 : 8;
      inner = Array.from({ length: n }, (_, i) => {
        let t = (2 * PI * i) / n,
          cs = Math.cos(t),
          sn = Math.sin(t),
          r = key === 'circle' ? 0.33 : 0.38 / (Math.abs(cs) + Math.abs(sn));
        return [r * cs, r * sn];
      });
    }
    // Split the opening edges at diagonal rays so the outer perimeter is exactly square.
    let pts = [];
    for (let i = 0; i < inner.length; i++) {
      let a = inner[i],
        b = inner[(i + 1) % inner.length];
      pts.push(a);
      let hits = [];
      for (let sign of [-1, 1]) {
        let den = b[0] - a[0] - sign * (b[1] - a[1]);
        if (Math.abs(den) < 1e-8) continue;
        let t = (sign * a[1] - a[0]) / den;
        if (t > 1e-6 && t < 1 - 1e-6) hits.push(t);
      }
      for (let t of hits.sort((a, b) => a - b)) pts.push(a.map((v, k) => v + (b[k] - v) * t));
    }
    let outer = pts.map((p) => {
      let k = 0.5 / Math.max(Math.abs(p[0]), Math.abs(p[1]));
      return p.map((v) => v * k);
    });
    const profile = { pts, outer };
    breezeBlockProfiles.set(key, profile);
    return profile;
  }

  function breezeBlock(x, y, z, cellW, cellH, depth, pattern, col) {
    // Use simpler screens farther down the street.
    if (z > 24) {
      box(x, y, z, depth, cellH, cellW, shade(col, 0.72), 9);
      return;
    }
    const { pts, outer } = breezeBlockProfile(pattern);
    const P = (p, side) => [x + (side * depth) / 2, y + cellH * (p[1] + 0.5), z + cellW * p[0]];
    let tone = 0.96 + 0.045 * Math.sin(z * 12.7 + y * 9.3 + x * 2.7),
      stone = shade(col, tone);
    for (let i = 0; i < pts.length; i++) {
      let j = (i + 1) % pts.length;
      let a = outer[i],
        b = outer[j],
        u = pts[i],
        v = pts[j];
      const side = -Math.sign(x);
      face([P(a, side), P(b, side), P(v, side), P(u, side)], stone, 9);
      face([P(u, -1), P(v, -1), P(v, 1), P(u, 1)], shade(stone, 0.62), 9);
    }
  }

  // Continuous curved open brickwork adapting the street's cast breeze-block profiles around a cylinder.
  function* curvedBreezeBlockBand(cx, cz, outerR, depth, yBottom, yTop, aStart, aEnd, cols, rows, pattern, col) {
    const { pts, outer } = breezeBlockProfile(pattern);
    const innerR = outerR - depth;
    const cellH = (yTop - yBottom) / rows;
    const dAng = Math.abs(aStart - aEnd) / cols;
    const aMin = Math.min(aStart, aEnd);
    for (let row = 0; row < rows; row++) {
      if (shouldYield()) yield;
      const y0 = yBottom + row * cellH;
      for (let colIdx = 0; colIdx < cols; colIdx++) {
        const aCenter = aMin + (colIdx + 0.5) * dAng;
        const P = (p, r) => {
          const ang = aCenter + p[0] * dAng;
          return [cx - r * Math.cos(ang), y0 + cellH * (p[1] + 0.5), cz + r * Math.sin(ang)];
        };
        const curveLight = 0.88 + 0.14 * Math.cos(aCenter - 0.35);
        const blockVar = 0.96 + 0.045 * Math.sin(colIdx * 4.7 + row * 9.3 + cz * 0.7);
        const stone = shade(col, curveLight * blockVar);
        const jamb = shade(stone, 0.58);
        for (let i = 0; i < pts.length; i++) {
          const j = (i + 1) % pts.length;
          const a = outer[i],
            b = outer[j],
            u = pts[i],
            v = pts[j];
          face([P(a, outerR), P(b, outerR), P(v, outerR), P(u, outerR)], stone, 9);
          face([P(u, outerR), P(v, outerR), P(v, innerR), P(u, innerR)], jamb, 9);
        }
      }
    }
  }
  function detailedHouse(H, index) {
    let startMaterial = data.length;
    let { x, z, w, d, h, c, r, side } = H,
      front = x - (side * w) / 2,
      back = x + (side * w) / 2,
      depth = architecture.verandaDepth(w),
      recess = front + side * depth,
      mid = (recess + back) / 2,
      trim = shade(c, 0.82),
      rail = shade(c, 0.98),
      panel = shade(c, 0.72),
      joinery = index % 3 === 0 ? '#532B37' : GREEN,
      two = h > 5.85,
      split = two ? Math.max(architecture.verandaSplitMin, h * 0.52) : h,
      base = 0.19,
      top = h - 0.15;
    H.veranda = {
      front,
      recess,
      two,
      split,
      base,
      windows: [],
      doors: [],
      pattern: ['diamond', 'cross', 'diamond', 'circle', 'diamond'][index % 5],
      screens: [],
    };
    // Independent architectural choices, stable across reloads; no mirrored left/right cycle.
    function screenStyle(level) {
      let n =
        (Math.imul(index + 1, 0x9e3779b1) ^
          Math.imul(Math.round(z * 100), 0x85ebca6b) ^
          Math.imul(level + 1, 0xc2b2ae35) ^
          (side === 1 ? 0x165667b1 : 0x27d4eb2f)) >>>
        0;
      n = Math.imul(n ^ (n >>> 16), 0x7feb352d) >>> 0;
      n = Math.imul(n ^ (n >>> 15), 0x846ca68b) >>> 0;
      n = (n ^ (n >>> 16)) >>> 0;
      let t = n / 4294967296;
      return t < 0.4 ? 'two' : t < 0.77 ? 'three' : 'full';
    }
    const bays = architecture.verandaBays(d),
      start = z - d / 2 + 0.18,
      end = z + d / 2 - 0.18,
      spacing = (end - start) / bays,
      colX = front + side * 0.2;
    const clinicDoor = H === clinic ? {
      z: start + (index % bays + 0.5) * spacing,
      width: Math.min(2.65, spacing - 0.32),
      height: Math.min(3.38, (two ? split : top) - 0.12),
      depth: Math.min(2.65, w - depth - 0.12),
    } : null;

    let rearStart = data.length;
    if (clinicDoor) {
      const { z: doorZ, width, height, depth: roomDepth } = clinicDoor;
      const left = doorZ - width / 2, right = doorZ + width / 2;
      const inside = recess + side * roomDepth;
      const cut = (a, b, from, to, low, high, color = c, mat = 9) =>
        box((a + b) / 2, low, (from + to) / 2, Math.abs(b - a), high - low, to - from, color, mat);
      cut(recess, back, z - d / 2, left, 0, h);
      cut(recess, back, right, z + d / 2, 0, h);
      cut(recess, back, left, right, height, h);
      // Warm softly lit Quadrupedal Clinic reception vestibule (visible through frosted glazing & when doors swing open).
      cut(inside, back, left, right, 0, height, '#59454E', 9);
      cut(recess, inside, left - 0.05, left + 0.02, 0.27, height, '#4C3A42', 9);
      cut(recess, inside, right - 0.02, right + 0.05, 0.27, height, '#4C3A42', 9);
      cut(recess, inside, left, right, height - 0.06, height, '#68545C', 9);
      // Warm glowing interior clinic reception ceiling light panel.
      cut(recess + side * 0.35, inside - side * 0.25, left + width * 0.22, right - width * 0.22, height - 0.09, height - 0.05, '#F3DFCE', 3);
      // Cream terrazzo vestibule floor & molded concrete entrance threshold step.
      cut(recess, inside, left, right, 0.264, 0.27, '#7F6C6E', 9);
      box(recess - side * 0.08, 0.215, doorZ, 0.22, 0.055, width + 0.28, shade(c, 1.06), 9);
      // Subtle exterior masonry architrave reveal framing the storefront door casing.
      box(recess - side * 0.03, 0.27, left - 0.055, 0.07, height - 0.27 + 0.09, 0.11, trim, 9);
      box(recess - side * 0.03, 0.27, right + 0.055, 0.07, height - 0.27 + 0.09, 0.11, trim, 9);
      box(recess - side * 0.03, height, doorZ, 0.09, 0.12, width + 0.24, trim, 9);
      H.cinematicEntrance = { recess, front, z: doorZ, y: 0.27, inside, width, height };
    } else {
      box(mid, 0, z, w - depth, h, d, c, 9);
    }
    // Recessed walls receive less ambient light beneath the veranda slab.
    for (let i = rearStart; i < data.length; i += 12)
      if (Math.abs(data[i] - recess) < 0.001 && Math.abs(data[i + 9]) > 0.9)
        {
          for (let k = 3; k < 6; k++) data[i + k] *= 0.72;
          // The heads of its veranda openings, for the shadow the roof throws on it.
          data[i + 7] = two ? split : 0;
          data[i + 8] = top;
        }
    box(x, 0, z, w, 0.19, d, shade(c, 0.72));
    box(x, 0.19, z, w, 0.075, d, shade(c, 1.08));
    // Side return walls shelter the veranda; open street elevation remains recessed.
    // Ground-level side passages join the veranda to the space between shops.
    // Keep masonry piers and the original upper return wall above the opening.
    const passageTop = Math.min(two ? split - 0.14 : h - 0.3, architecture.passageHeight);
    for (let end of [-1, 1]) {
      const endZ = z + end * (d / 2 - .095);
      box(front + side * .11, .265, endZ, .22, passageTop - .265, .19, c);
      box(recess - side * .11, .265, endZ, .22, passageTop - .265, .19, c);
      box((front + recess) / 2, passageTop, endZ, depth, h - passageTop, .19, c);
    }
    let stories = two
      ? [
          [0.265, split - 0.1],
          [split + 0.12, top],
        ]
      : [[0.265, top]];
    if (two) {
      box((front + recess) / 2, split - 0.1, z, depth, 0.22, d, c);
      box(front + side * 0.1, split - 0.13, z, 0.22, 0.11, d, shade(c, 1.06));
    }
    box((front + recess) / 2, top, z, depth, 0.15, d, c);
    box(front + side * 0.1, top - 0.1, z, 0.25, 0.16, d, trim);
    for (let j = 0; j <= bays; j++) {
      let zz = start + j * spacing;
      box(colX, 0.265, zz, 0.24, top - 0.265, 0.24, c);
      for (let [low, high] of stories) {
        box(colX, low, zz, 0.35, 0.13, 0.35, trim);
        box(colX, high - 0.13, zz, 0.35, 0.13, 0.35, shade(c, 1.05));
      }
    }
    for (let [level, [low, high]] of stories.entries()) {
      let openingH = high - low,
        style = screenStyle(level),
        y0 = low + 0.11;
      // Full-height screens terminate below the upper beam. Every block retains a real opening.
      let usable = high - 0.13 - y0 - 0.085,
        rows = style === 'full' ? Math.max(4, Math.round(usable / 0.35)) : style === 'three' ? 3 : 2;
      let ch = style === 'full' ? usable / rows : Math.min(0.35, usable / rows);
      if (level === 0 && style !== 'full') ch = Math.min(ch, architecture.height * .33);
      let screen = { level, style, rows, ch, y0, low, high, panels: [] };
      H.veranda.screens.push(screen);
      for (let j = 0; j < bays; j++) {
        let zz = start + (j + 0.5) * spacing,
          wallX = recess - side * 0.024,
          door = level === 0 && j === index % bays,
          ww = Math.min(spacing * 0.68, door ? 1.0 : 1.24),
          wh = Math.min(openingH - (door ? 0.22 : 0.36), door ? 2.18 : 1.08),
          wy = door ? low : low + Math.min(0.92, openingH - wh - 0.18);
        if (clinicDoor && door) continue;
        box(wallX, wy - 0.055, zz, 0.075, wh + 0.11, ww + 0.12, trim);
        box(wallX - side * 0.047, wy, zz, 0.04, wh, ww, door ? joinery : '#222c2d', 12);
        if (!door) H.veranda.windows.push({ x: wallX - side * 0.07, z: zz, y: wy, w: ww, h: wh, level });
        else H.veranda.doors.push({ x: wallX - side * 0.07, z: zz, y: wy, w: ww, h: wh });
        if (door) {
          box(wallX - side * 0.075, wy + 0.13, zz, 0.025, wh - 0.26, ww * 0.72, shade(joinery, 0.86), 12);
          box(wallX - side * 0.095, wy + 0.82, zz + ww * 0.34, 0.035, 0.032, 0.09, BRASS, 13);
        } else {
          for (let n of [-1, 1]) box(wallX - side * 0.073, wy, zz + n * ww * 0.47, 0.055, wh, 0.06, joinery);
          box(wallX - side * 0.073, wy + wh * 0.48, zz, 0.055, 0.05, ww, joinery);
          box(wallX - side * 0.073, wy, zz, 0.055, wh, 0.043, joinery);
          box(wallX - side * 0.095, wy - 0.07, zz, 0.18, 0.07, ww + 0.2, shade(c, 1.05));
        }
        // Open entrance bay at ground level, uninterrupted parapet upstairs.
        if (level === 0 && door) continue;
        let left = start + j * spacing + 0.15,
          right = left + spacing - 0.3,
          panelW = right - left,
          cols = Math.max(3, Math.round(panelW / 0.35)),
          cw = panelW / cols;
        screen.panels.push({ left, right, cols, cw });
        box(colX, low, (left + right) / 2, 0.23, 0.11, panelW, trim);
        for (let row = 0; row < rows; row++)
          for (let k = 0; k < cols; k++)
            breezeBlock(colX, y0 + row * ch, left + (k + 0.5) * cw, cw, ch, 0.115, H.veranda.pattern, rail);
        box(colX, y0 + rows * ch, (left + right) / 2, 0.24, 0.085, panelW, shade(c, 1.04));
      }
    }
    // Eaves, sill ledges and modest end-wall ventilation details.
    for (let e of [-1, 1]) {
      let zz = z + e * (d / 2 + 0.014);
      box(x, h - 0.16, zz, w + 0.14, 0.12, 0.08, trim);
      for (let j = 0; j < 3; j++) box(x + (j - 1) * 0.19, h - 0.46, zz, 0.1, 0.12, 0.045, panel);
    }
    let roofStart = data.length;
    let l = x - w / 2 - 0.2,
      u = x + w / 2 + 0.2,
      a = z - d / 2 - 0.2,
      b = z + d / 2 + 0.2;
    face(
      [
        [l, h, a],
        [u, h, a],
        [x, h + 0.85, a],
      ],
      r,
    );
    face(
      [
        [l, h, b],
        [u, h, b],
        [x, h + 0.85, b],
      ],
      shade(r, 0.85),
    );
    face(
      [
        [l, h, a],
        [x, h + 0.85, a],
        [x, h + 0.85, b],
        [l, h, b],
      ],
      r,
    );
    face(
      [
        [u, h, a],
        [x, h + 0.85, a],
        [x, h + 0.85, b],
        [u, h, b],
      ],
      shade(r, 0.8),
    );
    for (let i = 0; i <= Math.ceil(d / 0.42); i++) {
      let zz = a + ((b - a) * i) / Math.ceil(d / 0.42);
      for (let edge of [l, u]) rod([edge, h + 0.018, zz], [x, h + 0.868, zz], 0.018, shade(r, 0.78), data, 4);
    }
    for (let i = startMaterial; i < roofStart; i += 12) if (data[i + 6] === 0) data[i + 6] = 9;
    for (let i = roofStart; i < data.length; i += 12) data[i + 6] = 10;
  }
  const walls = ['#B3935E', '#A97772', '#B6A38B', '#728D80', '#864958', '#B89B62', '#557D70'],
    roofs = ['#394E47', '#68544C', '#633D48', '#4B6860', '#6E6450'];
  for (let i = 0; i < 669; i++) random(); // Distinct local seeds: the two sides never share a repeating damage sequence.
  const STALL_OUTER_X = 6.02;
  const STALL_DEPTH = 2.12;
  const STALL_CENTER_X = STALL_OUTER_X + STALL_DEPTH * 0.5;
  const plannedStalls = [];
  // Counted from the gate, on the left (-1) and the right (1). The third and fourth on the left
  // leave the door home in plain sight.
  const OPEN_FRONTS = { [-1]: [2, 3, 7], 1: [3, 6, 10] };
  function canopyShape(s, index) {
    let state =
      (Math.imul(Math.round(s.z * 1000), 2654435761) ^
        Math.imul(index + 1, 2246822519) ^
        (s.side === 1 ? 0x9e3779b9 : 0x85ebca6b)) >>>
      0;
    function rand() {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 4294967296;
    }
    const range = (a, b) => a + (b - a) * rand();
    const opposite = plannedStalls.filter((q) => q.side !== s.side && Math.abs(q.z - s.z) < (q.w + s.w) * 0.55 + 0.6);
    const previous = plannedStalls.filter((q) => q.side === s.side).slice(-1)[0];
    // Healthy canopies may face each other; conspicuous damage should not repeat across the road.
    const weights = [
      ['intact', 0.49],
      ['sagging', 0.23],
      ['torn', 0.19],
      ['collapsed', 0.09],
    ];
    let choices = weights.filter(([kind]) => kind === 'intact' || !opposite.some((q) => q.kind === kind));
    choices = choices.map(([kind, w]) => [kind, w * (kind !== 'intact' && previous?.kind === kind ? 0.3 : 1)]);
    let pick = rand() * choices.reduce((a, q) => a + q[1], 0);
    s.kind = choices[choices.length - 1][0];
    for (const [kind, w] of choices) {
      pick -= w;
      if (pick <= 0) {
        s.kind = kind;
        break;
      }
    }
    const collapsed = s.kind === 'collapsed',
      sagging = s.kind === 'sagging',
      torn = s.kind === 'torn';
    s.mirror = rand() < 0.5;
    s.damage = collapsed ? range(0.85, 1.12) : 0;
    s.sag = sagging ? range(0.22, 0.38) : collapsed ? range(0.14, 0.28) : torn ? range(0.025, 0.065) : 0;
    s.front = range(3.15, 3.40);
    s.pitch = range(0.24, 0.55);
    s.twist = collapsed ? range(-0.17, 0.17) : 0;
    s.sagBias = range(-0.42, 0.42);
    s.leanX = collapsed ? range(0.19, 0.42) : 0;
    s.leanZ = collapsed ? range(-0.32, 0.32) : 0;
    s.rearLean = collapsed ? range(-0.075, 0.075) : 0;
    s.tear = torn || collapsed;
    s.tearCenter = range(0.18, 0.82);
    s.tearWidth = range(0.19, 0.35);
    s.tearDepth = collapsed ? range(0.62, 0.83) : range(0.48, 0.77);
    s.tearSkew = range(-0.34, 0.34);
    s.tearPhase = range(0, 6.283);
    s.tearFreq = range(60, 125);
    s.hemScale = range(0.75, 1.35);
    s.windId = range(0.001, 0.999);
    s.posts = [];

    for (const t of [0.14 / STALL_DEPTH, (STALL_DEPTH - 0.10) / STALL_DEPTH])
      for (const u of [0.5 - 0.48 / 1.1, 0.5 + 0.48 / 1.1]) {
        let top = canopyPoint(s, t, u),
          foot = [s.side * (STALL_OUTER_X + STALL_DEPTH * t), 0, s.z + s.w * 1.1 * (u - 0.5)];
        // Sagging fabric never makes its supporting posts lean. Only collapsed frames do.
        if (!collapsed) foot = [top[0], 0, top[2]];
        s.posts.push([foot, top]);
      }
    return s;
  }
  function canopyBounds(points, pad = 0.09) {
    return [0, 1, 2]
      .map((k) => Math.min(...points.map((p) => p[k])) - pad)
      .concat([0, 1, 2].map((k) => Math.max(...points.map((p) => p[k])) + pad));
  }
  function canopyPoint(s, t, u) {
    let v = s.mirror ? u : 1 - u,
      corner = (1 - t) * Math.pow(v, 1.55),
      drop = s.damage * corner;
    let dx = s.leanX * corner + s.rearLean * t * Math.sin(Math.PI * u),
      dz = s.leanZ * corner;
    let sag = s.sag * Math.sin(Math.PI * t) * Math.sin(Math.PI * u) * (1 + s.sagBias * (2 * u - 1));
    // Intact roofs are straight pitched planes; only sagging or collapsed fabric dips.
    let y =
      s.front +
      s.pitch * t -
      drop -
      sag +
      s.twist * (u - 0.5) * t -
      (s.kind === 'intact' ? 0 : 0.023) * Math.sin(Math.PI * t) * Math.sin(9 * Math.PI * u + s.tearPhase) ** 2;
    return [s.side * Math.max(STALL_OUTER_X, STALL_OUTER_X + STALL_DEPTH * t + dx), y, s.z + s.w * 1.1 * (u - 0.5) + dz];
  }
  function canopyCut(s, u) {
    if (!s.tear) return 0;
    let delta = u - s.tearCenter,
      w = s.tearWidth * (1 + (delta < 0 ? -1 : 1) * s.tearSkew),
      d = Math.abs(delta) / w;
    if (d >= 1) return 0;
    let envelope = Math.pow(1 - d, 0.78);
    return Math.min(
      0.93,
      s.tearDepth *
        envelope *
        (0.86 + 0.14 * Math.cos(u * s.tearFreq + s.tearPhase) + 0.075 * Math.sin(u * 173 + s.tearPhase * 2)),
    );
  }

  let rightSideHouseCount = 0, leftSideHouseCount = 0;
  for (const side of [-1, 1])
    for (let z = 6; z < 119;) {
      if (shouldYield()) yield;
      let d = 5 + random() * 5,
        w = 5.3 + random() * 1.9,
        h = 3.85 + random() * 3.25,
        special = side === 1 && z === 6,
        x = side * (8.1 + w / 2),
        c = special ? BRASS : walls[Math.floor(random() * walls.length)],
        r = special ? GREEN : roofs[Math.floor(random() * roofs.length)];
      if (side === -1 && z === 6) c = PINK;
      // Reserve right-side slots 2 & 3 (~2 houses past the entrance gate) for the Restitution FM broadcast station.
      const isRestitutionFmSlot = side === 1 && (rightSideHouseCount === 2 || rightSideHouseCount === 3);
      if (side === 1) rightSideHouseCount++;
      // The third and fourth plots on the left are the cathedral's, whose open gate leads home.
      const isCathedralSlot = side === -1 && (leftSideHouseCount === 2 || leftSideHouseCount === 3);
      if (side === -1) leftSideHouseCount++;
      houses.push({ x, z, w, d, h, c, r, side, isRestitutionFmSlot, isCathedralSlot, isLandmark: isRestitutionFmSlot || isCathedralSlot });
      if (!isRestitutionFmSlot) {
        let sw = Math.min(4.5, d * 0.73),
          sz = z;
        for (let p = -5; p < 130; p += 14)
          if (Math.abs(p - sz) < sw / 2 + 0.3) {
            sw = Math.max(2.5, sw - 0.6);
            sz += sz < p ? -0.55 : 0.55;
          }
        let stall = canopyShape({ side, z: sz, w: sw, x: side * STALL_CENTER_X }, plannedStalls.length);
        plannedStalls.push(stall);
      }
      z += d + 1.3;
    }
  const clinic = houses.filter(house => !house.isRestitutionFmSlot && (house.c === PINK || house.c === '#A97772'))
    .reduce((last, house) => !last || house.z > last.z ? house : last, null);
  // Keep the clinic's ground floor high and deep enough for a spacious veranda platform and full-height entrance.
  if (clinic) {
    clinic.h = Math.max(clinic.h, 6.95);
    clinic.w = Math.max(clinic.w, 6.8);
    clinic.x = clinic.side * (8.1 + clinic.w / 2);
  }
  // Some buildings keep an open front: always the clinic, and here and there along each side. The
  // plan is made for every house first, so the canopies that stay are just as they would have been.
  const openFronts = new Set(clinic && plannedStalls.filter(s => s.side === clinic.side && Math.abs(s.z - clinic.z) < clinic.d / 2));
  for (const side of [-1, 1])
    plannedStalls.filter(s => s.side === side).sort((a, b) => a.z - b.z)
      .forEach((s, i) => { if (OPEN_FRONTS[side].includes(i)) openFronts.add(s); });
  for (const stall of plannedStalls) {
    if (openFronts.has(stall)) continue;
    if (shouldYield()) yield;
    stalls.push(stall);
    let postStart = data.length;
    for (const [foot, top] of stall.posts) rod(foot, top, 0.065, GREEN, data, 10);
    // Exposed edge bars remain visible where the cloth has ripped away.
    for (const t of [0, 1]) {
      for (let j = 0; j < 12; j++) {
        let a = canopyPoint(stall, t, j / 12),
          b = canopyPoint(stall, t, (j + 1) / 12);
        a[1] -= 0.028;
        b[1] -= 0.028;
        rod(a, b, 0.025, '#56665b', data, 6);
      }
    }
    for (const u of [0, 1]) {
      for (let j = 0; j < 9; j++) {
        let a = canopyPoint(stall, j / 9, u),
          b = canopyPoint(stall, (j + 1) / 9, u);
        a[1] -= 0.028;
        b[1] -= 0.028;
        rod(a, b, 0.022, '#56665b', data, 6);
      }
    }
    for (let i = postStart; i < data.length; i += 12) data[i + 6] = 13;
    // Damaged canopies keep the lamp on the higher side of the frame.
    const seed = (stallLights.length * .618 + .13) % 1;
    const lampPos = hangBulb(face, [stall.side * STALL_CENTER_X, Math.min(3.7, canopyPoint(stall, 0.52, 0.5)[1] - 0.03), stall.z], seed, bulbVerts);
    Object.assign(lampPos, { seed, sway: [0, 0] });
    stallLights.push(lampPos);
  }
  for (let index = 0; index < houses.length; index++) {
    if (shouldYield()) yield;
    const house = houses[index];
    if (house.isLandmark) {
      house.veranda = { front: house.x - house.w / 2, windows: [], doors: [], screens: [] };
      continue;
    }
    detailedHouse(house, index);
  }
  // It fills the gap between the houses on either side of its plots.
  const plots = houses.filter(house => house.isCathedralSlot), west = houses.filter(house => house.side === -1);
  const before = west[west.indexOf(plots[0]) - 1], after = west[west.indexOf(plots.at(-1)) + 1];
  const cathedral = buildCathedral({
    z: (before.z + before.d / 2 + after.z - after.d / 2) / 2, face,
    bulb(anchor, seed) {
      const lamp = Object.assign(hangBulb(face, anchor, seed, bulbVerts), { seed, sway: [0, 0] });
      stallLights.push(lamp);
      return lamp;
    },
  });
  // With no canopy the clinic has no bulb of its own, so a small lamp hangs on the wall by its door.
  let clinicLamp = null;
  if (clinic?.cinematicEntrance) {
    const { recess, z, width } = clinic.cinematicEntrance, out = -clinic.side, SILVER = '#aeb6ba';
    // On whichever side of the door has more wall.
    const at = z + (clinic.z >= z ? 1 : -1) * (width / 2 + .4), y = 2.3;
    rod([recess, y - .12, at], [recess + out * .03, y - .12, at], .075, SILVER, data, 16);
    rod([recess + out * .02, y - .12, at], [recess + out * .15, y - .12, at], .014, SILVER, data, 8);
    rod([recess + out * .15, y - .127, at], [recess + out * .15, y - .07, at], .014, SILVER, data, 8);
    rod([recess + out * .15, y - .085, at], [recess + out * .15, y - .06, at], .05, SILVER, data, 14);
    clinicLamp = Object.assign([recess + out * .15, y + .02, at], { sway: [0, 0], dim: .5 });
    wallGlobe(face, clinicLamp, .095, bulbVerts);
  }

  // Exterior architectural landmark: Restitution FM broadcast station on the right side of Igùn Street,
  // positioned ~2 houses past the entrance gate. Reuses the street's procedural material & NEPA systems.
  function* buildRestitutionFm(slots) {
    if (!slots.length) return null;
    const zMin = Math.min(...slots.map(s => s.z - s.d / 2));
    const zMax = Math.max(...slots.map(s => s.z + s.d / 2));
    const cz = (zMin + zMax) * 0.5;
    const totalD = Math.min(13.2, zMax - zMin - 0.24);
    const halfD = totalD * 0.5;
    const cx = 11.45;
    const side = 1;
    const wingFrontX = 9.05;
    const rearX = 15.65;
    const wingH = 7.82;
    const rotundaH = 7.48;
    const rotundaR = 3.08;
    const porticoWallR = architecture.porticoWallRadius;
    const porticoCeiling = architecture.porticoCeiling;
    const fasciaTop = porticoCeiling + 0.96;

    const PISTACHIO_WALL = '#B9C6A1';
    const PISTACHIO_SHADOW = '#A3B28C';
    const TERRACOTTA = '#B76747';
    const WARM_CREAM = '#DAD4B8';
    const MUTED_GREEN_GLASS = '#76998D';
    const TIMBER = '#3C231A';
    const IRON = '#2D2A28';
    const TOWER_RED = '#BA2D25';
    const TOWER_WHITE = '#EAE8E0';
    const DISH_STEEL = '#7D8481';

    const metalRod = (a, b, r, color, sides = 4) => {
      const start = data.length;
      rod(a, b, r, color, data, sides);
      for (let i = start; i < data.length; i += 12) data[i + 6] = 13;
    };
    const arcPt = (ox, oz, r, y, a) => [ox - r * Math.cos(a), y, oz + r * Math.sin(a)];
    // Curved cylindrical shell band facing outward from (ox, oz), angle 0 points toward -x (street).
    const cylBand = (ox, oz, rBot, rTop, yBot, yTop, segs, aStart, aEnd, color, mat = 9, capTop = false, capBot = false) => {
      for (let i = 0; i < segs; i++) {
        const a0 = aStart + ((aEnd - aStart) * i) / segs;
        const a1 = aStart + ((aEnd - aStart) * (i + 1)) / segs;
        const mid = (a0 + a1) * 0.5;
        const tone = 0.88 + 0.14 * Math.cos(mid - 0.35);
        face(
          [
            arcPt(ox, oz, rTop, yTop, a0),
            arcPt(ox, oz, rTop, yTop, a1),
            arcPt(ox, oz, rBot, yBot, a1),
            arcPt(ox, oz, rBot, yBot, a0),
          ],
          shade(color, tone),
          mat,
        );
      }
      if (capTop) {
        const ring = [];
        for (let i = 0; i <= segs; i++) {
          const a = aStart + ((aEnd - aStart) * i) / segs;
          ring.push(arcPt(ox, oz, rTop, yTop, a));
        }
        ring.push([ox, yTop, oz]);
        face(ring, shade(color, 1.04), mat);
      }
      if (capBot) {
        const ring = [];
        for (let i = segs; i >= 0; i--) {
          const a = aStart + ((aEnd - aStart) * i) / segs;
          ring.push(arcPt(ox, oz, rBot, yBot, a));
        }
        ring.push([ox, yBot, oz]);
        face(ring, shade(color, 0.72), mat);
      }
    };
    // Annular ring cap (used for step treads, fascia soffits, and roof parapet lips).
    const cylRing = (ox, oz, rIn, rOut, y, segs, aStart, aEnd, color, mat = 9, flip = false) => {
      for (let i = 0; i < segs; i++) {
        const a0 = aStart + ((aEnd - aStart) * i) / segs;
        const a1 = aStart + ((aEnd - aStart) * (i + 1)) / segs;
        const q = [
          arcPt(ox, oz, rOut, y, a0),
          arcPt(ox, oz, rOut, y, a1),
          arcPt(ox, oz, rIn, y, a1),
          arcPt(ox, oz, rIn, y, a0),
        ];
        if (flip) q.reverse();
        face(q, color, mat);
      }
    };

    const litWindowVerts = [];
    const addLitQuad = (p0, p1, p2, p3, tint) => {
      face([p0, p1, p2, p3], tint, 0, null, litWindowVerts);
    };

    // Helper for warm-cream-framed muted-green studio windows on flat street-facing (-x) wing walls.
    function flatGreenWindow(wallX, yBot, zCenter, width, height, { panes = 2, verticalSplit = false, lit = false, litTint = '#9ECBB9' } = {}) {
      const fx = wallX - 0.032;
      const gx = wallX - 0.018;
      const mx = wallX - 0.044;
      const frameT = 0.065;
      // Outer warm cream frame
      box(fx, yBot, zCenter, 0.065, frameT, width + frameT * 2, WARM_CREAM, 9);
      box(fx, yBot + height - frameT, zCenter, 0.065, frameT, width + frameT * 2, WARM_CREAM, 9);
      box(fx, yBot, zCenter - width / 2 - frameT * 0.5, 0.065, height, frameT, WARM_CREAM, 9);
      box(fx, yBot, zCenter + width / 2 + frameT * 0.5, 0.065, height, frameT, WARM_CREAM, 9);
      // Muted-green reflective glass pane
      box(gx, yBot + frameT * 0.7, zCenter, 0.025, height - frameT * 1.4, width, MUTED_GREEN_GLASS, 5);
      // Mullion divider
      if (panes > 1) {
        if (verticalSplit) {
          box(mx, yBot + height * 0.5 - 0.026, zCenter, 0.045, 0.052, width, WARM_CREAM, 9);
        } else {
          box(mx, yBot + frameT * 0.6, zCenter, 0.045, height - frameT * 1.2, 0.052, WARM_CREAM, 9);
        }
      }
      // Subtle interior illumination quad (mode 9, switched off during NEPA blackout)
      if (lit) {
        const lx = wallX - 0.034;
        const pad = frameT * 0.85;
        if (verticalSplit) {
          const midY = yBot + height * 0.5;
          addLitQuad([lx, yBot + height - pad, zCenter + width / 2 - 0.03], [lx, yBot + height - pad, zCenter - width / 2 + 0.03], [lx, midY + 0.03, zCenter - width / 2 + 0.03], [lx, midY + 0.03, zCenter + width / 2 - 0.03], shade(litTint, 0.94));
          addLitQuad([lx, midY - 0.03, zCenter + width / 2 - 0.03], [lx, midY - 0.03, zCenter - width / 2 + 0.03], [lx, yBot + pad, zCenter - width / 2 + 0.03], [lx, yBot + pad, zCenter + width / 2 - 0.03], shade(litTint, 0.82));
        } else {
          addLitQuad([lx, yBot + height - pad, zCenter + width / 2 - 0.03], [lx, yBot + height - pad, zCenter + 0.032], [lx, yBot + pad, zCenter + 0.032], [lx, yBot + pad, zCenter + width / 2 - 0.03], shade(litTint, 0.96));
          addLitQuad([lx, yBot + height - pad, zCenter - 0.032], [lx, yBot + height - pad, zCenter - width / 2 + 0.03], [lx, yBot + pad, zCenter - width / 2 + 0.03], [lx, yBot + pad, zCenter - 0.032], shade(litTint, 0.86));
        }
      }
    }

    // 1. Deep semicircular landing with four wide, deep curved steps meeting the street at y = 0.
    const porticoDeckOuterR = architecture.landingRadius;
    const porticoStepOuterR = porticoDeckOuterR + 3 * architecture.tread;
    const porticoCanopyR = architecture.canopyRadius;
    for (let s = 0; s < 4; s++) {
      const rStep = porticoStepOuterR - s * architecture.tread;
      const y0 = s * 0.155;
      const y1 = (s + 1) * 0.155;
      cylBand(cx, cz, rStep, rStep, y0, y1, 16, architecture.stairAngle, -architecture.stairAngle, WARM_CREAM, 9);
      cylRing(cx, cz, Math.max(porticoWallR - 0.06, rStep - architecture.tread - .04), rStep, y1, 16, architecture.stairAngle, -architecture.stairAngle, shade(WARM_CREAM, 1.05), 9, true);
    }
    // Portico deck inside the top step
    cylRing(cx, cz, porticoWallR - 0.08, porticoDeckOuterR, 0.62, 16, 1.38, -1.38, shade(WARM_CREAM, 0.94), 9, true);
    // Flanking pistachio stucco cheek walls beside the steps, extending continuously to the ground (y = 0)
    const cheekCenterX = 8.50;
    const cheekWidthX = 1.30;
    const cheekOffsetZ = 4.18;
    for (const dir of [-1, 1]) {
      box(cheekCenterX, 0, cz + dir * cheekOffsetZ, cheekWidthX, 0.72, 0.72, PISTACHIO_WALL, 9);
    }

    // 2. Central Cylindrical Forest Green Rotunda (ground recessed portico + 5 warm cream columns + upper open-brickwork drum)
    // Recessed ground-floor curved portico wall (shaded interior radius porticoWallR)
    cylBand(cx, cz, porticoWallR, porticoWallR, 0.62, porticoCeiling + 0.03, 14, 1.48, -1.48, shade(TERRACOTTA, 0.90), 9);
    // Solid structural rear drum & core connecting to wings
    box((cx + rearX) * 0.5, 0, cz, rearX - cx, rotundaH, 6.0, shade(TERRACOTTA, 0.82), 9);
    // Portico soffit ceiling underneath the overhanging fascia (>= 3.0 m clear headroom above portico deck)
    cylRing(cx, cz, porticoWallR - 0.02, porticoCanopyR, porticoCeiling, 16, 1.44, -1.44, '#713D2D', 9, false);

    // 5 slender cylindrical warm cream supporting columns
    const colRingLow = 1.92;
    const colRingHigh = 2.04;
    for (const ang of [-1.02, -0.51, 0, 0.51, 1.02]) {
      const [colX, , colZ] = arcPt(cx, cz, architecture.columnRadius, 0, ang);
      cylBand(colX, colZ, 0.142, 0.142, 0.62, colRingLow, 8, Math.PI, -Math.PI, shade(WARM_CREAM, 0.95), 9);
      cylBand(colX, colZ, 0.145, 0.145, colRingLow, colRingHigh, 8, Math.PI, -Math.PI, shade(WARM_CREAM, 1.03), 9);
      cylBand(colX, colZ, 0.140, 0.136, colRingHigh, porticoCeiling + 0.01, 8, Math.PI, -Math.PI, WARM_CREAM, 9);
    }

    // Recessed ground-floor double entrance doors, flanking grilled windows, and portico bench
    const doorX = cx - (porticoWallR - 0.02);
    box(doorX, 0.62, cz, 0.14, 2.48, 1.56, '#261712', 12);
    box(doorX - 0.06, 0.64, cz - 0.36, 0.05, 2.38, 0.68, TIMBER, 12);
    box(doorX - 0.06, 0.64, cz + 0.36, 0.05, 2.38, 0.68, TIMBER, 12);
    box(doorX - 0.09, 1.56, cz - 0.06, 0.03, 0.16, 0.035, BRASS, 13);
    box(doorX - 0.09, 1.56, cz + 0.06, 0.03, 0.16, 0.035, BRASS, 13);
    for (const dir of [-1, 1]) {
      const [wx, , wz] = arcPt(cx, cz, porticoWallR - 0.03, 1.52, dir * 0.68);
      box(wx, 1.52, wz, 0.14, 1.06, 0.88, '#1B1F1D', 12);
      for (let g = 0; g < 3; g++) {
        metalRod([wx - 0.08, 1.70 + g * 0.30, wz - 0.38], [wx - 0.08, 1.70 + g * 0.30, wz + 0.38], 0.012, IRON, 4);
      }
    }
    // Small portico waiting bench left of doors
    box(doorX - 0.24, 0.62, cz + 1.24, 0.34, 0.42, 0.92, TIMBER, 12);

    // Overhanging curved fascia structural shell & top lip matching the terra-cotta central façade
    cylBand(cx, cz, porticoCanopyR - 0.02, porticoCanopyR - 0.02, porticoCeiling, fasciaTop, 16, 1.44, -1.44, TERRACOTTA, 9);
    cylRing(cx, cz, porticoCanopyR - 0.16, porticoCanopyR, fasciaTop, 16, 1.44, -1.44, shade(TERRACOTTA, 0.92), 9, true);

    // Curved front signage mesh ("89.7 / RESTITUTION FM / THE VOICE OF UNCONDITIONAL RESTITUTION")
    const fasciaVerts = [];
    const fasciaSegs = 16;
    const fasciaArc = 1.34;
    const fasciaR = porticoCanopyR + 0.008;
    const fasciaSignBot = porticoCeiling + 0.04;
    const fasciaSignTop = fasciaTop - 0.04;
    for (let i = 0; i < fasciaSegs; i++) {
      const u0 = i / fasciaSegs;
      const u1 = (i + 1) / fasciaSegs;
      const a0 = fasciaArc * (1 - 2 * u0);
      const a1 = fasciaArc * (1 - 2 * u1);
      face(
        [
          arcPt(cx, cz, fasciaR, fasciaSignTop, a0),
          arcPt(cx, cz, fasciaR, fasciaSignTop, a1),
          arcPt(cx, cz, fasciaR, fasciaSignBot, a1),
          arcPt(cx, cz, fasciaR, fasciaSignBot, a0),
        ],
        '#ffffff',
        0,
        [[u0, 0], [u1, 0], [u1, 1], [u0, 1]],
        fasciaVerts,
      );
    }

    // Upper semicylindrical rotunda drum (y = fasciaTop..rotundaH): continuous decorative curved open brickwork
    // reusing Igùn Street's cast breeze-block screen pattern around the entire curved façade without windows.
    // Dark recessed interior studio drum behind the perforated blocks creates crisp architectural shadow depth.
    cylBand(cx, cz, rotundaR - 0.28, rotundaR - 0.28, fasciaTop, rotundaH, 18, 1.54, -1.54, '#1B2B23', 9, true);
    // Crisp lower sill band & upper roof coping ring framing the continuous curved open brickwork.
    cylBand(cx, cz, rotundaR + 0.01, rotundaR + 0.01, fasciaTop, fasciaTop + 0.09, 18, 1.54, -1.54, shade(TERRACOTTA, 0.94), 9, true);
    cylBand(cx, cz, rotundaR + 0.01, rotundaR + 0.01, rotundaH - 0.11, rotundaH, 18, 1.54, -1.54, shade(TERRACOTTA, 1.02), 9, true, true);
    yield* curvedBreezeBlockBand(cx, cz, rotundaR, 0.16, fasciaTop + 0.09, rotundaH - 0.11, 1.54, -1.54, 24, 7, 'diamond', TERRACOTTA);
    // Subtle weathered masonry roof terrace deck inside the rotunda rim
    cylRing(cx, cz, 0.2, rotundaR - 0.08, rotundaH + 0.02, 16, 1.54, -1.54, '#6B7369', 9, true);

    // Curved rooftop dark-iron balustrade crowning the rotunda rim + 4 parapet piers
    const railR = rotundaR - 0.11;
    for (const pierAng of [-1.22, -0.42, 0.42, 1.22]) {
      const [px, , pz] = arcPt(cx, cz, railR, rotundaH, pierAng);
      box(px, rotundaH, pz, 0.24, 0.66, 0.24, TERRACOTTA, 9);
    }
    const railSegs = 14;
    for (let i = 0; i < railSegs; i++) {
      const a0 = 1.42 - (2.84 * i) / railSegs;
      const a1 = 1.42 - (2.84 * (i + 1)) / railSegs;
      metalRod(arcPt(cx, cz, railR, rotundaH + 0.64, a0), arcPt(cx, cz, railR, rotundaH + 0.64, a1), 0.024, IRON, 4);
      metalRod(arcPt(cx, cz, railR, rotundaH + 0.14, a0), arcPt(cx, cz, railR, rotundaH + 0.14, a1), 0.018, IRON, 4);
      const midA = (a0 + a1) * 0.5;
      metalRod(arcPt(cx, cz, railR, rotundaH + 0.02, a0), arcPt(cx, cz, railR, rotundaH + 0.64, a0), 0.015, IRON, 4);
      metalRod(arcPt(cx, cz, railR, rotundaH + 0.02, midA), arcPt(cx, cz, railR, rotundaH + 0.64, midA), 0.013, IRON, 4);
    }

    if (shouldYield()) yield;
    // 3. Two Symmetrical Flanking 3-Story Pistachio Green Painted Masonry Wings
    const connFrontX = 10.25;
    const connOffsetZ = 3.55;
    const connDepthZ = 1.65;
    const wingInnerOffsetZ = 4.25;
    for (const dir of [-1, 1]) {
      if (shouldYield()) yield;
      // Inner recessed connector linking rotunda to outer wing block (continuous painted masonry to y = 0)
      const connZ = cz + dir * connOffsetZ;
      const connX = (connFrontX + rearX) * 0.5;
      box(connX, 0, connZ, rearX - connFrontX, 7.36, connDepthZ, PISTACHIO_SHADOW, 9);
      // Recessed connector ground doorway & upper small studio window
      box(connFrontX - 0.03, 0, connZ + dir * 0.15, 0.10, 2.35, 0.88, '#1B1615', 12);
      flatGreenWindow(connFrontX + 0.01, 4.45, connZ + dir * 0.18, 0.56, 0.92, { panes: 1, lit: false });
      // Exterior AC condenser box on the right-hand (-z) connector wall (matching reference detail)
      if (dir === -1) {
        box(connFrontX - 0.13, 2.08, connZ - 0.12, 0.28, 0.48, 0.64, '#D6D2C8', 13);
        box(connFrontX - 0.28, 2.16, connZ - 0.20, 0.04, 0.30, 0.30, '#2C302E', 13);
      }

      // Main 3-story outer pistachio green wing block
      const wingW = rearX - wingFrontX;
      const wingCenterX = (wingFrontX + rearX) * 0.5;
      const wingInnerZ = cz + dir * wingInnerOffsetZ;
      const wingOuterZ = cz + dir * halfD;
      const wingD = Math.abs(wingOuterZ - wingInnerZ);
      const wingCenterZ = (wingInnerZ + wingOuterZ) * 0.5;

      // Continuous pistachio green masonry body from foundation (y = 0) up to 3rd-floor parapet,
      // matching the wall-to-ground masonry transition of the other Igùn Street buildings.
      box(wingCenterX, 0, wingCenterZ, wingW, wingH, wingD, PISTACHIO_WALL, 9);
      // Dark weathered roof cap recessed inside parapet
      box(wingCenterX, wingH - 0.02, wingCenterZ, wingW - 0.28, 0.08, wingD - 0.28, '#6E7469', 9);
      // Roof parapet rim around outer wing top
      box(wingFrontX + 0.12, wingH, wingCenterZ, 0.24, 0.22, wingD, PISTACHIO_WALL, 9);
      box(wingCenterX, wingH, wingOuterZ - dir * 0.12, wingW, 0.22, 0.24, PISTACHIO_WALL, 9);

      // Tall outer wing-wall fin & rooftop corner pilaster (iconic reference silhouette!)
      const finZ = wingOuterZ - dir * 0.11;
      box(wingFrontX - 0.18, 3.55, finZ, 0.86, 2.75, 0.22, PISTACHIO_WALL, 9);
      box(wingFrontX - 0.48, 6.30, finZ, 0.24, 1.28, 0.24, shade(PISTACHIO_WALL, 0.94), 9);

      // Second-floor cantilevered balcony parapet + horizontal warm cream metal pipe railing (high ground clearance)
      const balFrontX = wingFrontX - 0.54;
      box((balFrontX + wingFrontX) * 0.5, 3.54, wingCenterZ, 0.62, 0.18, wingD + 0.06, shade(PISTACHIO_WALL, 0.92), 9);
      box(balFrontX + 0.08, 3.72, wingCenterZ, 0.16, 0.72, wingD + 0.04, PISTACHIO_WALL, 9);
      // Horizontal warm cream balcony pipe rail + corner posts
      metalRod([balFrontX + 0.08, 4.64, wingInnerZ], [balFrontX + 0.08, 4.64, wingOuterZ - dir * 0.12], 0.026, WARM_CREAM, 6);
      for (const pz of [wingInnerZ + dir * 0.08, wingCenterZ, wingOuterZ - dir * 0.18]) {
        metalRod([balFrontX + 0.08, 4.42, pz], [balFrontX + 0.08, 4.66, pz], 0.022, WARM_CREAM, 4);
      }

      // Ground-floor wide warm-cream-framed studio window
      flatGreenWindow(wingFrontX, 1.56, wingCenterZ, 1.22, 0.90, {
        panes: 2,
        lit: dir === 1,
        litTint: '#A9D3C0',
      });
      // Second-floor balcony windows
      flatGreenWindow(wingFrontX, 4.46, wingInnerZ + dir * 0.62, 0.58, 0.82, {
        panes: 1,
        lit: false,
      });
      flatGreenWindow(wingFrontX, 4.46, wingOuterZ - dir * 0.72, 0.82, 0.74, {
        panes: 2,
        lit: dir === -1,
        litTint: '#9ECBB9',
      });
      // Third-floor asymmetric muted-green-tinted window pair (tall vertical inner + wide horizontal outer)
      flatGreenWindow(wingFrontX, 5.76, wingInnerZ + dir * 0.52, 0.58, 1.62, {
        panes: 2,
        verticalSplit: true,
        lit: dir === 1,
        litTint: '#94C4B0',
      });
      flatGreenWindow(wingFrontX, 6.46, wingOuterZ - dir * 0.84, 1.24, 0.88, {
        panes: 2,
        verticalSplit: false,
        lit: dir === -1,
        litTint: '#A2CEBC',
      });
      // Subtle rooftop corner vertical aerial/rebar stubs (authentic reference detail)
      metalRod([wingFrontX + 0.12, wingH + 0.20, wingInnerZ + dir * 0.12], [wingFrontX + 0.12, wingH + 0.62, wingInnerZ + dir * 0.12], 0.012, IRON, 4);
      metalRod([wingFrontX + 0.12, wingH + 0.20, wingOuterZ - dir * 0.12], [wingFrontX + 0.12, wingH + 0.68, wingOuterZ - dir * 0.12], 0.012, IRON, 4);
    }

    // 4. Prominent Illuminated "ON AIR" Ticking Neon Marquee centered right above the curved RESTITUTION FM fascia
    const onAirFrontX = cx - rotundaR - 0.08;
    const onAirFrontY0 = fasciaTop + 0.12, onAirFrontY1 = fasciaTop + 0.56;
    const onAirHeight = onAirFrontY1 - onAirFrontY0;
    const onAirHalfW = 0.82;
    const onAirWidth = onAirHalfW * 2;
    const onAirVerts = [];
    const onAirCase = ledCase([[onAirFrontX - .008, cz + onAirHalfW], [onAirFrontX - .008, cz - onAirHalfW]], [onAirFrontY1, onAirFrontY1], onAirHeight, .17, onAirVerts);
    const onAirSignBounds = {
      front: onAirFrontX - 0.008,
      bottom: onAirFrontY0,
      top: onAirFrontY1,
      width: onAirWidth,
      height: onAirHeight,
      z: cz,
      cols: onAirCase.cols,
    };

    // 3 small architectural gooseneck downlights mounted above the curved RESTITUTION FM signage
    const fasciaLampBeacons = [];
    for (const lang of [-0.74, 0, 0.74]) {
      const [lx0, , lz0] = arcPt(cx, cz, rotundaR + 0.02, fasciaTop + 0.07, lang);
      const [lx1, , lz1] = arcPt(cx, cz, rotundaR + 0.36, fasciaTop + 0.13, lang);
      metalRod([lx0, fasciaTop + 0.07, lz0], [lx1, fasciaTop + 0.13, lz1], 0.016, IRON, 4);
      box(lx1, fasciaTop + 0.05, lz1, 0.14, 0.08, 0.14, '#2E2B2A', 13);
      fasciaLampBeacons.push({ p: [lx1, fasciaTop + 0.01, lz1], r: 0.32, c: [1.0, 0.86, 0.62], min: 0.35, max: 0.35, blink: false, nightOnly: true });
    }

    if (shouldYield()) yield;
    // 4b. Two Outdoor Flared Public-Address Horn Loudspeakers at either end of the curved façade
    // Mounted slightly above the main Restitution FM signage on short metal brackets, angled slightly
    // downward and outward in opposite directions along Igùn Street without obstructing signage,
    // ON AIR marquee, windows, or open brickwork. One lightweight speaker model is reused twice.
    const HORN_BLUE = '#3B6FB6';
    const HORN_BLUE_TRIM = '#2C5694';
    const HORN_INNER = '#244778';
    const HORN_THROAT = '#16263D';
    const HORN_PLUG = '#6893CC';
    const BRACKET_IRON = '#363937';

    function buildHornLoudspeakerMesh() {
      const verts = [];
      const hornY = 0.12; // Centerline height above the U-yoke swivel pivot at local (0, 0, 0)
      const segs = 12;
      const ringPt = (r, z, idx) => {
        const t = (idx * 2 * PI) / segs;
        return [r * Math.cos(t), hornY + r * Math.sin(t), z];
      };
      const addLatheSection = (profile, colorFn, inward = false) => {
        for (let s = 0; s < profile.length - 1; s++) {
          const [z0, r0] = profile[s];
          const [z1, r1] = profile[s + 1];
          for (let i = 0; i < segs; i++) {
            const next = (i + 1) % segs;
            const tMid = ((i + 0.5) * 2 * PI) / segs;
            const c = colorFn(s, tMid);
            if (r0 < 1e-4) {
              const pTip = [0, hornY, z0];
              const p10 = ringPt(r1, z1, i);
              const p11 = ringPt(r1, z1, next);
              face(inward ? [pTip, p11, p10] : [pTip, p10, p11], c, 13, null, verts);
            } else if (r1 < 1e-4) {
              const pTip = [0, hornY, z1];
              const p00 = ringPt(r0, z0, i);
              const p01 = ringPt(r0, z0, next);
              face(inward ? [p00, p01, pTip] : [p00, pTip, p01], c, 13, null, verts);
            } else {
              const p00 = ringPt(r0, z0, i);
              const p01 = ringPt(r0, z0, next);
              const p11 = ringPt(r1, z1, next);
              const p10 = ringPt(r1, z1, i);
              face(inward ? [p00, p01, p11, p10] : [p00, p10, p11, p01], c, 13, null, verts);
            }
          }
        }
      };

      // Rear cylindrical compression driver unit (weathered cobalt blue + dark rear weather cap)
      addLatheSection(
        [
          [-0.31, 0.0],
          [-0.295, 0.068],
          [-0.275, 0.086],
          [-0.175, 0.086],
          [-0.145, 0.060],
        ],
        (s, t) => {
          const base = s <= 1 ? '#223856' : HORN_BLUE_TRIM;
          const weather = 0.86 + 0.14 * Math.sin(t) - (s === 2 ? 0.04 : 0);
          return shade(base, weather);
        },
        false,
      );

      // Exponentially flared circular PA horn outer bell + rolled mouth lip (weathered blue)
      addLatheSection(
        [
          [-0.145, 0.058],
          [-0.075, 0.076],
          [0.02, 0.112],
          [0.13, 0.168],
          [0.245, 0.232],
          [0.295, 0.248],
          [0.312, 0.244],
          [0.315, 0.228],
        ],
        (s, t) => {
          // Subtle sun-faded blue crown & slightly duskier weathered underside
          const base = s >= 5 ? HORN_BLUE_TRIM : HORN_BLUE;
          const exposure = 0.90 + 0.12 * Math.sin(t) + (s === 4 ? 0.03 : 0);
          return shade(base, exposure);
        },
        false,
      );

      // Hollow flared interior acoustic bell stepping back into dark shaded throat
      addLatheSection(
        [
          [0.315, 0.228],
          [0.24, 0.205],
          [0.13, 0.148],
          [0.02, 0.095],
          [-0.055, 0.052],
          [-0.065, 0.0],
        ],
        (s, t) => {
          const depthDarken = 1 - s * 0.14;
          const base = s >= 3 ? HORN_THROAT : HORN_INNER;
          return shade(base, depthDarken * (0.88 - 0.10 * Math.sin(t)));
        },
        true,
      );

      // Central bullet-shaped acoustic phase plug / reflex diffuser inside the horn mouth
      addLatheSection(
        [
          [-0.04, 0.036],
          [0.06, 0.064],
          [0.145, 0.054],
          [0.195, 0.026],
          [0.215, 0.0],
        ],
        (s, t) => shade(HORN_PLUG, 0.86 + 0.14 * Math.sin(t) + (s >= 2 ? 0.05 : 0)),
        false,
      );

      // U-shaped metal swivel yoke & clamping bolts attached to the driver collar
      const yokeRod = (a, b, r) => {
        const start = verts.length;
        rod(a, b, r, BRACKET_IRON, verts, 5);
        for (let i = start; i < verts.length; i += 12) verts[i + 6] = 13;
      };
      yokeRod([0, -0.012, 0], [0, 0.018, 0], 0.022);
      yokeRod([-0.098, 0.012, 0], [0.098, 0.012, 0], 0.015);
      yokeRod([-0.098, 0.012, 0], [-0.098, hornY, -0.14], 0.014);
      yokeRod([0.098, 0.012, 0], [0.098, hornY, -0.14], 0.014);
      yokeRod([-0.106, hornY, -0.14], [-0.072, hornY, -0.14], 0.018);
      yokeRod([0.072, hornY, -0.14], [0.106, hornY, -0.14], 0.018);

      return mesh(verts);
    }

    const speakerMesh = buildHornLoudspeakerMesh();
    const speakerScale = 1.55; // Larger, street-legible PA horn silhouette
    const speakerPitch = 0.24; // ~13.8° downward tilt toward street level
    const speakerAzimuthOffset = 0.58; // ~33° outward toward Igùn Street (-x) while facing ±z
    const speakerArcAngle = 0.96; // Outer ends of the curved rotunda façade, clear of lamps & wings
    const speakers = [];

    for (const dir of [-1, 1]) {
      const ang = dir * speakerArcAngle;
      const [wallX, , wallZ] = arcPt(cx, cz, rotundaR + 0.03, fasciaTop + 0.07, ang);
      const [lowerWallX, , lowerWallZ] = arcPt(cx, cz, rotundaR + 0.10, fasciaTop - 0.04, ang);
      const [pivX, , pivZ] = arcPt(cx, cz, rotundaR + 0.54, fasciaTop + 0.37, ang);
      const pivY = fasciaTop + 0.37;

      // Short metal wall mounting plate & bracket arms anchored onto the solid curved sill/fascia rim
      box(wallX, fasciaTop - 0.03, wallZ, 0.13, 0.18, 0.13, BRACKET_IRON, 13);
      metalRod([wallX, fasciaTop + 0.07, wallZ], [pivX, pivY, pivZ], 0.032, BRACKET_IRON, 6);
      metalRod(
        [lowerWallX, fasciaTop - 0.04, lowerWallZ],
        [pivX + (wallX - pivX) * 0.24, pivY - 0.05, pivZ + (wallZ - pivZ) * 0.24],
        0.022,
        BRACKET_IRON,
        4,
      );
      box(pivX, pivY - 0.025, pivZ, 0.09, 0.05, 0.09, BRACKET_IRON, 13);

      // Opposite directions along Igùn Street (+z for dir=+1, -z for dir=-1), angled outward (-x) and downward (-y)
      const yaw = dir > 0 ? -speakerAzimuthOffset : -(PI - speakerAzimuthOffset);
      const aimX = Math.cos(speakerPitch) * Math.sin(yaw);
      const aimY = -Math.sin(speakerPitch);
      const aimZ = Math.cos(speakerPitch) * Math.cos(yaw);

      speakers.push({
        id: dir > 0 ? 'north' : 'south',
        dirSign: dir,
        x: pivX,
        y: pivY,
        z: pivZ,
        yaw,
        pitch: speakerPitch,
        scale: speakerScale,
        aim: [aimX, aimY, aimZ],
      });
    }

    // 5. Radio Transmission Infrastructure (Lightweight Geometry)
    // 5a. Large angled parabolic satellite dish on central rotunda rooftop
    const dishBaseX = cx - 0.12, dishBaseZ = cz + 0.42, dishRoofY = rotundaH + 0.04;
    const dishCenter = [dishBaseX - 0.14, dishRoofY + 1.38, dishBaseZ];
    // Galvanized steel tripod pedestal & elevation mast
    metalRod([dishBaseX, dishRoofY, dishBaseZ], [dishCenter[0] + 0.12, dishCenter[1] - 0.12, dishCenter[2]], 0.068, '#5E6462', 6);
    for (let leg = 0; leg < 3; leg++) {
      const la = (leg * 2 * PI) / 3 + 0.35;
      metalRod(
        [dishBaseX + 0.56 * Math.cos(la), dishRoofY, dishBaseZ + 0.56 * Math.sin(la)],
        [dishBaseX, dishRoofY + 0.78, dishBaseZ],
        0.026,
        '#5E6462',
        4,
      );
    }
    // Lightweight 12x3 angled parabolic dish reflector + 3 tripod feed struts + LNB feed horn
    const aimLen = Math.hypot(-0.56, 0.76, -0.32);
    const dN = [-0.56 / aimLen, 0.76 / aimLen, -0.32 / aimLen];
    const dU0 = [-dN[2], 0, dN[0]];
    const dULen = Math.hypot(...dU0) || 1;
    const dU = dU0.map(v => v / dULen);
    const dV = [dN[1] * dU[2] - dN[2] * dU[1], dN[2] * dU[0] - dN[0] * dU[2], dN[0] * dU[1] - dN[1] * dU[0]];
    const dishR = 1.24, dishDepth = 0.31;
    const dishPt = (rad, theta, offset = 0) => {
      const zCurve = dishDepth * (rad / dishR) * (rad / dishR) + offset;
      const cu = rad * Math.cos(theta), cv = rad * Math.sin(theta);
      return [
        dishCenter[0] + dU[0] * cu + dV[0] * cv + dN[0] * zCurve,
        dishCenter[1] + dU[1] * cu + dV[1] * cv + dN[1] * zCurve,
        dishCenter[2] + dU[2] * cu + dV[2] * cv + dN[2] * zCurve,
      ];
    };
    const dishSegs = 12, dishRings = 3;
    for (let ring = 0; ring < dishRings; ring++) {
      const r0 = (dishR * ring) / dishRings;
      const r1 = (dishR * (ring + 1)) / dishRings;
      for (let i = 0; i < dishSegs; i++) {
        const t0 = (i * 2 * PI) / dishSegs;
        const t1 = ((i + 1) * 2 * PI) / dishSegs;
        const p00 = dishPt(r0, t0), p01 = dishPt(r0, t1), p11 = dishPt(r1, t1), p10 = dishPt(r1, t0);
        const b00 = dishPt(r0, t0, -0.045), b01 = dishPt(r0, t1, -0.045), b11 = dishPt(r1, t1, -0.045), b10 = dishPt(r1, t0, -0.045);
        const shadeTone = 0.86 + 0.16 * Math.cos(t0);
        if (ring === 0) {
          face([p00, p10, p11], shade(DISH_STEEL, shadeTone), 13);
          face([b00, b11, b10], shade('#5A605E', shadeTone), 13);
        } else {
          face([p00, p10, p11, p01], shade(DISH_STEEL, shadeTone), 13);
          face([b00, b01, b11, b10], shade('#5A605E', shadeTone), 13);
        }
      }
    }
    const hornPos = dishPt(0, 0, 0.94);
    for (let s = 0; s < 3; s++) {
      const st = (s * 2 * PI) / 3 + 0.5;
      metalRod(dishPt(dishR * 0.88, st, 0.01), hornPos, 0.016, '#484D4B', 4);
    }
    metalRod(dishPt(0, 0, 0.82), dishPt(0, 0, 1.04), 0.068, '#464C4A', 6);

    if (shouldYield()) yield;
    // 5b. Tall Red-and-White Metal Lattice Transmission Tower (6 alternating tapered tiers + FM antennas)
    const tx = cx + 1.55, tz = cz - 0.55;
    const towerBaseY = rotundaH + 0.02;
    const tiers = 6;
    const tierH = 2.72;
    const towerTopY = towerBaseY + tiers * tierH;
    const cornerSigns = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let t = 0; t < tiers; t++) {
      if (shouldYield()) yield;
      const y0 = towerBaseY + t * tierH;
      const y1 = y0 + tierH;
      const hw0 = 0.96 - (t / tiers) * 0.68;
      const hw1 = 0.96 - ((t + 1) / tiers) * 0.68;
      const col = t % 2 === 0 ? TOWER_RED : TOWER_WHITE;
      const botPts = cornerSigns.map(([sx, sz]) => [tx + sx * hw0, y0, tz + sz * hw0]);
      const topPts = cornerSigns.map(([sx, sz]) => [tx + sx * hw1, y1, tz + sz * hw1]);
      for (let cIdx = 0; cIdx < 4; cIdx++) {
        const next = (cIdx + 1) % 4;
        // Corner legs
        metalRod(botPts[cIdx], topPts[cIdx], 0.042, col, 4);
        // Upper horizontal collar
        metalRod(topPts[cIdx], topPts[next], 0.026, col, 4);
        // Lightweight X-bracing diagonals on each lattice face
        metalRod(botPts[cIdx], topPts[next], 0.018, col, 4);
        metalRod(botPts[next], topPts[cIdx], 0.018, col, 4);
      }
    }
    // Top steel broadcast mast needle
    const apexY = towerTopY + 2.25;
    metalRod([tx, towerTopY - 0.25, tz], [tx, apexY, tz], 0.032, TOWER_RED, 6);
    // FM broadcast Yagi & dipole directional antenna attachments
    const fmArrays = [
      { y: towerTopY - 5.4, dirZ: 1, len: 1.55 },
      { y: towerTopY - 2.8, dirZ: -1, len: 1.42 },
      { y: towerTopY - 0.7, dirZ: 1, len: 1.25 },
    ];
    for (const fm of fmArrays) {
      const boomEnd = [tx - 0.35, fm.y, tz + fm.dirZ * fm.len];
      metalRod([tx, fm.y, tz], boomEnd, 0.022, '#C8CCC8', 4);
      for (const fFrac of [0.45, 0.72, 0.96]) {
        const ex = tx - 0.35 * fFrac;
        const ez = tz + fm.dirZ * fm.len * fFrac;
        const halfElem = 0.48 - fFrac * 0.14;
        metalRod([ex, fm.y - halfElem, ez], [ex, fm.y + halfElem, ez], 0.014, '#D6DAD6', 4);
      }
    }
    // Mid-tower microwave relay drum facing the street
    metalRod([tx - 0.62, towerBaseY + 7.5, tz], [tx - 0.94, towerBaseY + 7.5, tz], 0.28, '#DFDDD5', 8);

    // 5c. Smaller Rooftop Antennas (slender secondary red-and-white mast on south wing + north whip/Yagi aerials)
    const smX = 12.85, smZ = cz + 5.15, smBaseY = wingH + 0.04;
    const smTiers = 4, smTierH = 1.95;
    const smTopY = smBaseY + smTiers * smTierH;
    for (let t = 0; t < smTiers; t++) {
      const y0 = smBaseY + t * smTierH;
      const y1 = y0 + smTierH;
      const hw0 = 0.27 - (t / smTiers) * 0.15;
      const hw1 = 0.27 - ((t + 1) / smTiers) * 0.15;
      const col = t % 2 === 0 ? TOWER_RED : TOWER_WHITE;
      const bPts = cornerSigns.map(([sx, sz]) => [smX + sx * hw0, y0, smZ + sz * hw0]);
      const tPts = cornerSigns.map(([sx, sz]) => [smX + sx * hw1, y1, smZ + sz * hw1]);
      for (let cIdx = 0; cIdx < 4; cIdx++) {
        const next = (cIdx + 1) % 4;
        metalRod(bPts[cIdx], tPts[cIdx], 0.020, col, 4);
        metalRod(tPts[cIdx], tPts[next], 0.014, col, 4);
        metalRod(bPts[cIdx], tPts[next], 0.011, col, 4);
      }
    }
    // Compact rooftop Yagi & whip antennas on the north wing roof & rotunda parapet
    const nwAntX = 10.75, nwAntZ = cz - 5.25;
    metalRod([nwAntX, wingH + 0.04, nwAntZ], [nwAntX, wingH + 2.45, nwAntZ], 0.022, '#9CA09C', 4);
    metalRod([nwAntX - 0.55, wingH + 2.20, nwAntZ], [nwAntX + 0.55, wingH + 2.20, nwAntZ], 0.014, '#C4C8C4', 4);
    for (const ox of [-0.42, -0.10, 0.22, 0.48]) {
      metalRod([nwAntX + ox, wingH + 2.20, nwAntZ - 0.34], [nwAntX + ox, wingH + 2.20, nwAntZ + 0.34], 0.011, '#CFD3CF', 4);
    }
    // Slim whip aerial on the rotunda parapet edge
    const [whipX, , whipZ] = arcPt(cx, cz, railR, rotundaH, -0.78);
    metalRod([whipX, rotundaH + 0.15, whipZ], [whipX, rotundaH + 2.35, whipZ], 0.014, '#B5B8B4', 4);
    // Subtle guy wires stabilizing the transmission towers (lightweight single rods)
    metalRod([tx - 0.45, towerBaseY + 11.5, tz - 0.45], [wingFrontX + 0.15, wingH + 0.22, cz - halfD + 0.2], 0.009, '#3A3D3B', 4);
    metalRod([tx - 0.45, towerBaseY + 11.5, tz + 0.45], [wingFrontX + 0.15, wingH + 0.22, cz + halfD - 0.2], 0.009, '#3A3D3B', 4);
    metalRod([smX - 0.15, smTopY - 1.2, smZ], [wingFrontX + 0.15, wingH + 0.22, cz + halfD - 0.2], 0.009, '#3A3D3B', 4);

    // Physical red aviation obstruction light domes + subtle blinking red beacon list (billboard halos only)
    const towerBeaconPoints = [
      { p: [tx, apexY + 0.06, tz], r: 0.72, freq: 2.7, phase: 0 },
      { p: [tx - 0.42, towerBaseY + 12.2, tz + 0.42], r: 0.46, freq: 2.7, phase: 0.35 },
      { p: [tx + 0.42, towerBaseY + 12.2, tz - 0.42], r: 0.46, freq: 2.7, phase: 0.35 },
      { p: [smX, smTopY + 0.08, smZ], r: 0.44, freq: 2.3, phase: 1.55 },
    ];
    for (const tb of towerBeaconPoints) {
      box(tb.p[0], tb.p[1] - 0.07, tb.p[2], 0.12, 0.14, 0.12, '#D8261E', 5);
    }
    const beacons = [
      ...towerBeaconPoints.map(tb => ({
        p: tb.p,
        r: tb.r,
        c: [1.0, 0.14, 0.10],
        min: 0.08,
        max: 0.92,
        blink: true,
        freq: tb.freq,
        phase: tb.phase,
        nightOnly: false,
      })),
      ...fasciaLampBeacons,
    ];

    // 6. Lightweight matte painted texture for the curved main signage
    // Match the physical arc aspect ratio so lettering renders unstretched.
    const fasciaCanvas = canvas(2048, 256);
    const fasciaAspect = (fasciaR * 2 * fasciaArc) / (fasciaSignTop - fasciaSignBot);
    const fgCtx = fasciaCanvas.getContext('2d');
    let fasciaTexture = null;

    function drawSpacedLine(g, text, centerX, centerY, spacing, maxWidth) {
      const chars = Array.from(text);
      const widths = chars.map(ch => g.measureText(ch).width);
      const rawTotal = widths.reduce((sum, w) => sum + w, 0) + Math.max(0, chars.length - 1) * spacing;
      const scaleX = rawTotal > maxWidth ? maxWidth / rawTotal : 1;
      g.save();
      g.translate(centerX, centerY);
      g.scale(scaleX, 1);
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      let cursor = -rawTotal * 0.5;
      for (let i = 0; i < chars.length; i++) {
        g.fillText(chars[i], cursor, 0);
        cursor += widths[i] + spacing;
      }
      g.restore();
    }

    function renderLettering() {
      // Sun-faded enamel with dirt gathered at the fascia edges.
      fgCtx.fillStyle = '#E9E2CF';
      fgCtx.fillRect(0, 0, 2048, 192);
      const grime = fgCtx.createLinearGradient(0, 0, 0, 192);
      grime.addColorStop(0, 'rgba(91, 71, 52, .23)');
      grime.addColorStop(.22, 'rgba(91, 71, 52, .035)');
      grime.addColorStop(.78, 'rgba(91, 71, 52, .025)');
      grime.addColorStop(1, 'rgba(91, 71, 52, .18)');
      fgCtx.fillStyle = grime;
      fgCtx.fillRect(0, 0, 2048, 192);

      // Faded cobalt slogan band, still legible from the street.
      fgCtx.fillStyle = '#294D91';
      fgCtx.fillRect(0, 192, 2048, 64);

      fgCtx.save();
      fgCtx.translate(1024, 0);
      fgCtx.scale((2048 / 256) / fasciaAspect, 1);
      fgCtx.textAlign = 'center';
      fgCtx.textBaseline = 'middle';

      // Frequency centered above the station name (cobalt blue)
      fgCtx.fillStyle = '#294D91';
      fgCtx.font = '700 44px "Stick No Bills", "Arial Narrow", sans-serif';
      drawSpacedLine(fgCtx, '89.7', 0, 42, 3, 520);

      // Primary headline: RESTITUTION FM (largest & most prominent, cobalt blue)
      fgCtx.fillStyle = '#294D91';
      fgCtx.font = '800 108px "Stick No Bills", "Arial Narrow", sans-serif';
      fgCtx.fillText('RESTITUTION FM', 0, 126, 1680);

      // Lower horizontal slogan band lettering (warm ivory, smaller uppercase with subtle letter spacing)
      fgCtx.fillStyle = '#F5EDDF';
      fgCtx.font = '700 30px "Stick No Bills", "Arial Narrow", sans-serif';
      drawSpacedLine(fgCtx, 'THE VOICE OF UNCONDITIONAL RESTITUTION', 0, 224, 2.6, 1780);
      fgCtx.restore();

      // Stable paint wear on the existing canvas texture; no extra geometry or random street-seed use.
      let wearSeed = 897;
      const wearRandom = () => ((wearSeed = (wearSeed * 1664525 + 1013904223) >>> 0) / 4294967296);
      for (let i = 0; i < 600; i++) {
        const x = wearRandom() * 2048;
        const y = wearRandom() * 256;
        const edge = Math.min(y, 256 - y) / 128;
        fgCtx.fillStyle = wearRandom() < .65
          ? `rgba(73, 58, 43, ${(.025 + (1 - edge) * .085).toFixed(3)})`
          : `rgba(250, 244, 222, ${(.035 + (1 - edge) * .07).toFixed(3)})`;
        fgCtx.fillRect(x, y, 1.5 + wearRandom() * 8, .6 + wearRandom() * 2.4);
      }
      fgCtx.strokeStyle = 'rgba(86, 68, 51, .16)';
      fgCtx.lineWidth = 2;
      for (const x of [44, 413, 1217, 1882, 2010]) {
        fgCtx.beginPath();
        fgCtx.moveTo(x, 2);
        fgCtx.lineTo(x + 10, 26);
        fgCtx.stroke();
      }

      fasciaTexture = texture(fasciaCanvas, fasciaTexture);
    }
    renderLettering();

    // Solid cores and portico supports leave the public deck open.
    const cheekWallBoxes = [-1, 1].map(dir => [
      cheekCenterX - cheekWidthX * 0.5,
      0,
      cz + dir * cheekOffsetZ - 0.36,
      cheekCenterX + cheekWidthX * 0.5,
      0.72,
      cz + dir * cheekOffsetZ + 0.36,
    ]);
    const porticoBenchBox = [doorX - 0.41, 0.62, cz + 0.78, doorX - 0.07, 1.04, cz + 1.70];
    const heightAwareCollisionBoxes = [...cheekWallBoxes, porticoBenchBox];
    const collisionBoxes = [
      // Flanking pistachio wings & recessed connectors (leave the central semicircular portico deck fully walkable!)
      [wingFrontX - 0.08, 0, cz - halfD - 0.08, rearX + 0.08, wingH + 0.35, cz - wingInnerOffsetZ + 0.08],
      [wingFrontX - 0.08, 0, cz + wingInnerOffsetZ - 0.08, rearX + 0.08, wingH + 0.35, cz + halfD + 0.08],
      ...[-1, 1].map(dir => [connFrontX - 0.08, 0, cz + dir * connOffsetZ - connDepthZ * 0.5 - 0.08, rearX + 0.08, 7.36, cz + dir * connOffsetZ + connDepthZ * 0.5 + 0.08]),
      [cx - .08, 0, cz - 3.0, rearX, rotundaH, cz + 3.0],
      ...cheekWallBoxes,
      ...[-1.02, -.51, 0, .51, 1.02].map(ang => {
        const [x, , z] = arcPt(cx, cz, architecture.columnRadius, 0, ang);
        return [x - .145, .62, z - .145, x + .145, porticoCeiling + 0.01, z + .145];
      }),
      ...Array.from({ length: 14 }, (_, i) => {
        const [x, , z] = arcPt(cx, cz, porticoWallR, 0, 1.48 - i * 2.96 / 14);
        const [X, , Z] = arcPt(cx, cz, porticoWallR, 0, 1.48 - (i + 1) * 2.96 / 14);
        return [Math.min(x, X) - .08, .62, Math.min(z, Z) - .08, Math.max(x, X) + .08, porticoCeiling + 0.03, Math.max(z, Z) + .08];
      }),
      porticoBenchBox,
    ];

    const upperSolidBoxes = [
      // Flanking pistachio wings up to walkable roof deck (wingH)
      { box: [wingFrontX - 0.08, 0, cz - halfD - 0.08, rearX + 0.08, wingH, cz - wingInnerOffsetZ + 0.08], walkableTop: true, material: 'tin_roof' },
      { box: [wingFrontX - 0.08, 0, cz + wingInnerOffsetZ - 0.08, rearX + 0.08, wingH, cz + halfD + 0.08], walkableTop: true, material: 'tin_roof' },
      // Wing roof parapet rims
      ...[-1, 1].flatMap(dir => {
        const wingInnerZ = cz + dir * wingInnerOffsetZ;
        const wingOuterZ = cz + dir * halfD;
        const minZ = Math.min(wingInnerZ, wingOuterZ);
        const maxZ = Math.max(wingInnerZ, wingOuterZ);
        const balFrontX = wingFrontX - 0.54;
        const finZ = wingOuterZ - dir * 0.11;
        return [
          { box: [wingFrontX, wingH, minZ, wingFrontX + 0.24, wingH + 0.22, maxZ], walkableTop: true, material: 'step' },
          { box: [wingFrontX, wingH, Math.min(wingOuterZ, wingOuterZ - dir * 0.24), rearX, wingH + 0.22, Math.max(wingOuterZ, wingOuterZ - dir * 0.24)], walkableTop: true, material: 'step' },
          // Second-floor cantilevered wing balcony slab & parapet wall
          { box: [balFrontX, 3.54, minZ - 0.03, wingFrontX, 3.72, maxZ + 0.03], walkableTop: true, material: 'step' },
          { box: [balFrontX, 3.72, minZ - 0.02, balFrontX + 0.16, 4.44, maxZ + 0.02], walkableTop: true, material: 'step' },
          // Outer wing-wall fin
          { box: [wingFrontX - 0.61, 3.55, finZ - 0.11, wingFrontX + 0.25, 6.30, finZ + 0.11], walkableTop: true, material: 'step' },
          { box: [wingFrontX - 0.60, 6.30, finZ - 0.12, wingFrontX - 0.36, 7.58, finZ + 0.12], walkableTop: true, material: 'step' },
        ];
      }),
      // Recessed connectors
      ...[-1, 1].map(dir => ({
        box: [connFrontX - 0.08, 0, cz + dir * connOffsetZ - connDepthZ * 0.5 - 0.08, rearX + 0.08, 7.36, cz + dir * connOffsetZ + connDepthZ * 0.5 + 0.08],
        walkableTop: true,
        material: 'tin_roof',
      })),
      // Rear rotunda core
      { box: [cx - .08, 0, cz - 3.0, rearX, rotundaH + 0.02, cz + 3.0], walkableTop: true, material: 'tin_roof' },
      // Curved overhanging portico fascia slab (gives soffit ceiling at porticoCeiling + walkable fascia deck at fasciaTop)
      ...Array.from({ length: 12 }, (_, i) => {
        const a0 = 1.44 - (2.88 * i) / 12;
        const a1 = 1.44 - (2.88 * (i + 1)) / 12;
        const pts = [
          arcPt(cx, cz, porticoWallR - 0.04, porticoCeiling, a0),
          arcPt(cx, cz, porticoWallR - 0.04, porticoCeiling, a1),
          arcPt(cx, cz, porticoCanopyR, fasciaTop, a0),
          arcPt(cx, cz, porticoCanopyR, fasciaTop, a1),
        ];
        return {
          box: [
            Math.min(...pts.map(p => p[0])),
            porticoCeiling,
            Math.min(...pts.map(p => p[2])),
            Math.max(...pts.map(p => p[0])),
            fasciaTop,
            Math.max(...pts.map(p => p[2])),
          ],
          walkableTop: true,
          material: 'step',
        };
      }),
      // Upper curved rotunda drum (fasciaTop..rotundaH)
      ...Array.from({ length: 12 }, (_, i) => {
        const a0 = 1.54 - (3.08 * i) / 12;
        const a1 = 1.54 - (3.08 * (i + 1)) / 12;
        const pts = [
          arcPt(cx, cz, rotundaR + 0.02, fasciaTop, a0),
          arcPt(cx, cz, rotundaR + 0.02, fasciaTop, a1),
          [cx, fasciaTop, cz],
        ];
        return {
          box: [
            Math.min(...pts.map(p => p[0])),
            fasciaTop,
            Math.min(...pts.map(p => p[2])),
            Math.max(...pts.map(p => p[0])),
            rotundaH + 0.02,
            Math.max(...pts.map(p => p[2])),
          ],
          walkableTop: true,
          material: 'tin_roof',
        };
      }),
      ...cheekWallBoxes.map(b => ({ box: b, walkableTop: true, material: 'step' })),
      ...[-1.02, -.51, 0, .51, 1.02].map(ang => {
        const [x, , z] = arcPt(cx, cz, architecture.columnRadius, 0, ang);
        return { box: [x - .145, .62, z - .145, x + .145, porticoCeiling + 0.01, z + .145], walkableTop: false, material: 'step' };
      }),
      ...Array.from({ length: 14 }, (_, i) => {
        const [x, , z] = arcPt(cx, cz, porticoWallR, 0, 1.48 - i * 2.96 / 14);
        const [X, , Z] = arcPt(cx, cz, porticoWallR, 0, 1.48 - (i + 1) * 2.96 / 14);
        return { box: [Math.min(x, X) - .08, .62, Math.min(z, Z) - .08, Math.max(x, X) + .08, porticoCeiling + 0.03, Math.max(z, Z) + .08], walkableTop: false, material: 'step' };
      }),
      { box: porticoBenchBox, walkableTop: true, material: 'step' },
    ];

    const upperPlatforms = [
      // Curved portico fascia terrace deck above the RESTITUTION FM sign
      {
        kind: 'roof',
        material: 'step',
        minX: cx - porticoCanopyR - 0.1,
        maxX: cx,
        minZ: cz - porticoCanopyR - 0.1,
        maxZ: cz + porticoCanopyR + 0.1,
        topY: fasciaTop,
        blockBelow: false,
        contains(x, z) {
          const dx = cx - x, dz = z - cz;
          const r = Math.hypot(dx, dz);
          const ang = Math.abs(Math.atan2(dz, dx));
          return ang <= 1.44 && r >= rotundaR - 0.16 && r <= porticoCanopyR + 0.06;
        },
        heightAt() {
          return fasciaTop;
        },
      },
      // Curved central rotunda roof terrace
      {
        kind: 'roof',
        material: 'tin_roof',
        minX: cx - rotundaR - 0.08,
        maxX: rearX + 0.08,
        minZ: cz - rotundaR - 0.08,
        maxZ: cz + rotundaR + 0.08,
        topY: rotundaH + 0.02,
        blockBelow: false,
        contains(x, z) {
          if (x >= cx - 0.08 && x <= rearX + 0.08 && Math.abs(z - cz) <= 3.0) return true;
          const dx = cx - x, dz = z - cz;
          const r = Math.hypot(dx, dz);
          const ang = Math.abs(Math.atan2(dz, dx));
          return ang <= 1.54 && r <= rotundaR + 0.04;
        },
        heightAt() {
          return rotundaH + 0.02;
        },
      },
    ];

    return {
      name: 'Restitution FM',
      side,
      x: (wingFrontX + rearX) * 0.5,
      z: cz,
      w: rearX - wingFrontX,
      d: totalD,
      h: wingH,
      rotundaX: cx,
      rotundaZ: cz,
      rotundaR,
      rotundaH,
      fasciaTop,
      porticoWallR,
      porticoCeiling,
      porticoCanopyR,
      porticoStepOuterR,
      porticoDeckOuterR,
      doorX,
      wingFrontX,
      frontX: cx - rotundaR,
      towerX: tx,
      towerZ: tz,
      towerTopY: apexY,
      fasciaMesh: mesh(fasciaVerts),
      onAirMesh: mesh(onAirVerts),
      onAirSignBounds,
      onAirTicker: null,
      litWindowsMesh: mesh(litWindowVerts),
      speakerMesh,
      speakers,
      get fasciaTexture() { return fasciaTexture; },
      renderLettering,
      beacons,
      collisionBoxes,
      upperSolidBoxes,
      upperPlatforms,
      cheekWallBoxes,
      porticoBenchBox,
      heightAwareCollisionBoxes,
    };
  }
  const restitutionFm = yield* buildRestitutionFm(houses.filter(house => house.isRestitutionFmSlot));
  if (shouldYield()) yield;
  // Cast concrete utility poles, galvanized crossarms and ribbed porcelain insulators.
  // Pole and hardware geometry is static; only the suspended wire spans flex in the wind.
  function poleProfile(x, z, profile, color, mat = 9, sides = 12) {
    const P = (r, y, i) => [
      x + r * Math.cos(((i + 0.5) * 2 * PI) / sides),
      y,
      z + r * Math.sin(((i + 0.5) * 2 * PI) / sides),
    ];
    for (let j = 0; j < profile.length - 1; j++) {
      let [y, r] = profile[j],
        [h, R] = profile[j + 1];
      for (let i = 0; i < sides; i++) face([P(r, y, i), P(r, y, i + 1), P(R, h, i + 1), P(R, h, i)], color, mat);
    }
    let [y, r] = profile[profile.length - 1];
    face(
      Array.from({ length: sides }, (_, i) => P(r, y, i)),
      color,
      mat,
    );
  }
  function hardwareRod(a, b, r, color) {
    let start = data.length;
    rod(a, b, r, color, data, 10);
    for (let i = start; i < data.length; i += 12) data[i + 6] = 13;
  }
  function insulator(x, z, base, top) {
    let h = top - base;
    hardwareRod([x, base - 0.035, z], [x, top + 0.018, z], 0.022, '#777972');
    poleProfile(
      x,
      z,
      [
        [base, 0.035],
        [base + h * 0.15, 0.055],
        [base + h * 0.22, 0.084],
        [base + h * 0.32, 0.078],
        [base + h * 0.4, 0.038],
        [base + h * 0.47, 0.038],
        [base + h * 0.54, 0.078],
        [base + h * 0.64, 0.075],
        [base + h * 0.72, 0.034],
        [base + h * 0.82, 0.061],
        [base + h * 0.91, 0.05],
        [top, 0.029],
      ],
      '#B7A58B',
      6,
      16,
    );
    // Galvanized tie wire and cap meet the moving conductor at its fixed endpoint.
    hardwareRod([x - 0.035, top - 0.004, z], [x + 0.035, top - 0.004, z], 0.015, '#5E655F');
  }
  const POLE_RISE = 1.3;
  // A cobra head: a domed shell with a lip, and a shallow glass bowl hanging below it.
  function lampHead(x, y, z) {
    const turn = (rings, color, material) => {
      for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < 14; i++) {
        const at = ([wide, deep, high], k) => {
          const angle = k / 14 * Math.PI * 2;
          return [x + Math.cos(angle) * wide, y + high, z + Math.sin(angle) * deep];
        };
        face([at(rings[r], i), at(rings[r], i + 1), at(rings[r + 1], i + 1), at(rings[r + 1], i)], color, material);
      }
    };
    turn([[.17, .10, -.004], [.25, .145, -.022], [.255, .15, .012], [.225, .13, .06], [.13, .075, .096], [.001, .001, .105]], '#565D58', 13);
    turn([[.001, .001, -.085], [.075, .044, -.078], [.135, .08, -.052], [.17, .10, -.004]], '#D6C9A9', 3);
  }
  function lamp(x, z, a, utility = false) {
    let side = Math.sign(a),
      steel = '#686D67',
      darkSteel = '#444D48',
      concrete = '#9B9990';
    // A tapered, octagonal reinforced-concrete shaft; no shiny plastic cylinder.
    let h = (utility ? 6.4 : 6.6) + POLE_RISE;
    poleProfile(
      x,
      z,
      [
        [0, 0.165],
        [0.16, 0.155],
        [1.3, 0.139],
        [3.3, 0.112],
        [5.3 + POLE_RISE * 0.5, 0.092],
        [h - 0.07, 0.076],
        [h, 0.071],
      ],
      concrete,
      9,
      8,
    );
    poleProfile(
      x,
      z,
      [
        [0, 0.225],
        [0.12, 0.225],
        [0.2, 0.174],
      ],
      '#827E72',
      9,
      8,
    );
    // Subtle cast recesses and service markings along the lower shaft.
    for (let y of [1.12, 1.58, 2.04, 2.5, 2.96, 3.42]) {
      box(x + side * 0.126, y, z, 0.009, 0.12, 0.038, '#696B61', 9);
    }
    box(x + side * 0.133, 1.72, z + 0.05, 0.014, 0.2, 0.1, '#B3A98F', 11);
    for (let y of [1.76, 1.82, 1.88]) box(x + side * 0.144, y, z + 0.05, 0.008, 0.013, 0.067, '#4A4D46');
    // Steel support straps, gussets and a rising lamp arm.
    poleProfile(
      x,
      z,
      [
        [4.94 + POLE_RISE, 0.104],
        [5.0 + POLE_RISE, 0.104],
      ],
      darkSteel,
      13,
      12,
    );
    poleProfile(
      x,
      z,
      [
        [5.19 + POLE_RISE, 0.102],
        [5.25 + POLE_RISE, 0.102],
      ],
      steel,
      13,
      12,
    );
    let root = [x + side * 0.08, 5.04 + POLE_RISE, z],
      bend = [x + a * 0.28, 5.2 + POLE_RISE, z],
      mid = [x + a * 0.72, 5.23 + POLE_RISE, z],
      end = [x + a, 5.18 + POLE_RISE, z];
    hardwareRod(root, bend, 0.039, steel);
    hardwareRod(bend, mid, 0.035, steel);
    hardwareRod(mid, end, 0.032, steel);
    hardwareRod([x + side * 0.085, 4.9 + POLE_RISE, z], [x + a * 0.35, 5.19 + POLE_RISE, z], 0.02, darkSteel);
    // A dark cast-aluminum luminaire housing, with the original warm light source beneath it.
    lampHead(x + a, 5.15 + POLE_RISE, z);
    lamps.push([x + a, 5.07 + POLE_RISE, z]);
    if (utility) {
      box(x, 6.12 + POLE_RISE, z, 1.2, 0.1, 0.12, steel, 13);
      box(x, 6.08 + POLE_RISE, z, 0.19, 0.19, 0.22, darkSteel, 13);
      for (const s of [-1, 1]) {
        hardwareRod([x, 5.88 + POLE_RISE, z], [x + s * 0.49, 6.13 + POLE_RISE, z], 0.022, darkSteel);
        box(x + s * 0.5, 6.1 + POLE_RISE, z, 0.07, 0.15, 0.19, '#777C73', 13);
      }
      for (let i = 0; i < 3; i++) insulator(x + (i - 1) * 0.39, z, 6.22 + POLE_RISE, 6.5 + POLE_RISE);
      // Cross-street service line has its own bracket and insulator, not a floating endpoint.
      let sx = x + side * 0.22;
      hardwareRod([x + side * 0.065, 5.48 + POLE_RISE, z], [sx, 5.48 + POLE_RISE, z], 0.026, steel);
      insulator(sx, z, 5.48 + POLE_RISE, 5.6 + POLE_RISE);
      // Separate upper service conductor, with its own fixed support and insulator.
      // This is distinct from the three primary conductors and the lower cross-street feed.
      let ax = x - side * 0.43;
      hardwareRod([x - side * 0.065, 5.75 + POLE_RISE, z], [ax, 5.75 + POLE_RISE, z], 0.024, steel);
      hardwareRod([x - side * 0.08, 5.53 + POLE_RISE, z], [ax, 5.75 + POLE_RISE, z], 0.017, darkSteel);
      insulator(ax, z, 5.75 + POLE_RISE, 5.96 + POLE_RISE);
      // Narrow weathered conduit feeds the street lamp; secured with bands.
      hardwareRod([x - side * 0.118, 0.28, z + 0.04], [x - side * 0.09, 4.96 + POLE_RISE, z + 0.04], 0.015, '#515950');
      for (let y of [0.65, 2.3, 3.9, 5.4])
        poleProfile(
          x,
          z,
          [
            [y, 0.154 - y * 0.009],
            [y + 0.028, 0.154 - y * 0.009],
          ],
          '#70746B',
          13,
          12,
        );
      if (Math.round((z + 5) / 14) % 4 === 1) {
        box(x - side * 0.15, 2.06, z, 0.15, 0.34, 0.23, '#646E65', 13);
        box(x - side * 0.236, 2.1, z, 0.023, 0.24, 0.18, '#889087', 13);
        box(x - side * 0.252, 2.19, z + 0.05, 0.012, 0.07, 0.015, '#363B35');
      }
    }
  }
  // All five entrance conductors belong to the same street distribution network.
  // The three primary lines and two distinct service lines use separate insulators.
  const poleStations = Array.from({ length: 10 }, (_, i) => -5 + i * 14);
  function streetAnchors(side, z) {
    let x = side * 7;
    return [
      [x - 0.39, 6.5 + POLE_RISE, z],
      [x, 6.5 + POLE_RISE, z],
      [x + 0.39, 6.5 + POLE_RISE, z],
      [x + side * 0.43, 5.96 + POLE_RISE, z],
      [x - side * 0.22, 5.6 + POLE_RISE, z],
    ];
  }
  for (const side of [-1, 1]) {
    for (const z of poleStations) {
      if (shouldYield()) yield;
      lamp(side * 7, z, -side * 2.2, true);
    }
    for (let z = 8; z < 122; z += 24) {
      if (shouldYield()) yield;
      lamp(side * 24, z, -side * 3);
    }
  }
  // Pole transformers: a finned oil tank strapped to every third pole, on the street side, with
  // ceramic bushings on its lid and a lead up to the line.
  function transformer(side, z) {
    const x = side * 7 - side * .40, foot = 4.75, tank = '#5B625D', dark = '#3F4642';
    poleProfile(x, z, [[foot, .02], [foot + .02, .215], [foot + .08, .235], [foot + .72, .235], [foot + .74, .255], [foot + .79, .255], [foot + .83, .12]], tank, 13, 18);
    for (let i = 0; i < 9; i++) {
      const turn = (i / 9 - .5) * Math.PI * 1.25 + (side > 0 ? Math.PI : 0);
      const cx = Math.cos(turn), cz = Math.sin(turn);
      hardwareRod([x + cx * .275, foot + .14, z + cz * .275], [x + cx * .275, foot + .64, z + cz * .275], .019, dark);
    }
    for (const y of [foot + .16, foot + .58]) hardwareRod([side * 7 - side * .08, y, z], [x + side * .2, y, z], .032, dark);
    for (const along of [-.1, .1]) {
      insulator(x, z + along, foot + .8, foot + 1.02);
      hardwareRod([x, foot + 1.02, z + along], [side * 7 - side * .22, 5.6 + POLE_RISE, z + along * .1], .008, '#242826');
    }
    transformers.push([x - side * .05, foot + .95, z]);
  }
  poleStations.forEach((z, i) => { for (const side of [-1, 1]) if ((i + (side > 0 ? 1 : 0)) % 3 === 1) transformer(side, z); });
  const entrancePoles = [
    { x: -7.85, z: 1.55, h: 9.55 + POLE_RISE },
    { x: 7.85, z: 2.1, h: 9.72 + POLE_RISE },
  ];
  const entranceHeights = [
    [9.25 + POLE_RISE, 9.4 + POLE_RISE, 0.1],
    [8.72 + POLE_RISE, 8.83 + POLE_RISE, 0.16],
    [8.12 + POLE_RISE, 8.23 + POLE_RISE, 0.22],
    [7.54 + POLE_RISE, 7.67 + POLE_RISE, 0.31],
    [6.91 + POLE_RISE, 7.09 + POLE_RISE, 0.57],
  ];
  const entranceAnchors = entrancePoles.map((p, i) => {
    const { x, z, h } = p,
      side = Math.sign(x),
      steel = '#666B64';
    poleProfile(
      x,
      z,
      [
        [0, 0.2],
        [0.18, 0.19],
        [2.5, 0.155],
        [5.3, 0.12],
        [h - 0.08, 0.085],
        [h, 0.08],
      ],
      '#95938A',
      9,
      8,
    );
    poleProfile(
      x,
      z,
      [
        [0, 0.25],
        [0.16, 0.25],
        [0.23, 0.2],
      ],
      '#817D73',
      9,
      8,
    );
    return entranceHeights.map((row, j) => {
      const y = row[i],
        X = x - side * (0.25 + 0.045 * (j % 2)),
        Z = z + 0.035 * (j % 3);
      poleProfile(
        x,
        z,
        [
          [y - 0.32, 0.139 - y * 0.004],
          [y - 0.265, 0.139 - y * 0.004],
        ],
        steel,
        13,
        12,
      );
      hardwareRod([x, y - 0.27, z], [X, y - 0.27, Z], 0.029, steel);
      hardwareRod([x, y - 0.44, z], [X, y - 0.28, Z], 0.018, '#414943');
      insulator(X, Z, y - 0.25, y);
      return [X, y, Z];
    });
  });
  // Ordinary spans remain at their original positions. At the entrance, their
  // previous -5 to 9 shortcut is replaced by two spans meeting the tall pole.
  const cableNetwork = [];
  const conductorRadius = [0.013, 0.013, 0.013, 0.011, 0.011];
  const conductorColor = ['#666963', '#666963', '#666963', '#55554f', '#55554f'];
  function networkSpan(a, b, k, i, kind) {
    let index = cables.length;
    cables.push([a, b, k, conductorRadius[i], conductorColor[i]]);
    cableNetwork.push({ index, circuit: i, kind });
  }
  for (const side of [-1, 1]) {
    const tall = entranceAnchors[side === -1 ? 0 : 1];
    for (let j = 0; j < poleStations.length - 1; j++) {
      const z = poleStations[j],
        next = poleStations[j + 1],
        A = streetAnchors(side, z),
        B = streetAnchors(side, next);
      for (let i = 0; i < 5; i++) {
        if (j === 0) {
          // Same physical anchor used by incoming, outgoing and cross-street spans.
          networkSpan(A[i], tall[i], 0.29 + 0.045 * i, i, 'entrance approach');
          networkSpan(tall[i], B[i], 0.34 + 0.055 * i, i, 'entrance continuation');
        } else networkSpan(A[i], B[i], i < 3 ? 1 + i * 0.12 : 0.44 + (i - 3) * 0.1, i, 'longitudinal');
      }
    }
  }
  // Lower existing cross-street service cables share the same side-line anchors.
  for (const z of poleStations)
    networkSpan(streetAnchors(-1, z)[4], streetAnchors(1, z)[4], 1.05, 4, 'service cross-span');

  for (let i = 0; i < entranceHeights.length; i++)
    networkSpan(entranceAnchors[0][i], entranceAnchors[1][i], entranceHeights[i][2], i, 'entrance cross-span');
  // No isolated decorative spans or diagonal wires ending on unrelated fittings.
  // Super Weaving Salon: one physical, post-mounted painted sign, no new shop furniture.
  const salonSign = (() => {
    const s =
      stalls.filter((q) => q.side === 1 && q.kind === 'intact').sort((a, b) => a.z - b.z)[0] ||
      stalls.find((q) => q.side === 1 && q.kind !== 'collapsed');
    const post = s.posts.slice(0, 2).sort((a, b) => a[0][2] - b[0][2])[0],
      foot = post[0];
    const h = 1.48,
      w = (h * 896) / 1119,
      top = Math.min(3.15, post[1][1] - 0.14),
      bottom = top - h;
    const z = foot[2] + w / 2 - 0.09,
      x = foot[0] - s.side * 0.127,
      front = x - s.side * 0.033;
    // A thin dark backing with two steel support straps fixed to the existing post.
    box(x, bottom, z, 0.062, h, w, '#59483B', 9);
    for (const y of [bottom + 0.2, top - 0.2]) {
      const back = x + s.side * 0.041;
      rod([back, y, foot[2] - 0.07], [back, y, z + w * 0.33], 0.023, '#4A4D41', data, 6);
      rod([foot[0], y, foot[2]], [back, y, foot[2]], 0.025, '#55584D', data, 8);
    }
    const left = z + (s.side * w) / 2,
      right = z - (s.side * w) / 2,
      vertices = [];
    face(
      [
        [front, top, left],
        [front, top, right],
        [front, bottom, right],
        [front, bottom, left],
      ],
      [1, 1, 1],
      0,
      UV,
      vertices,
    );
    return {
      stall: s,
      x,
      z,
      front,
      top,
      bottom,
      w,
      h,
      mesh: mesh(vertices),
      bounds: [x - 0.036, bottom, z - w / 2, x + 0.036, top, z + w / 2],
    };
  })();
  let salonTexture = null;
  const salonImage = new Image();
  salonImage.onload = () => {
    prepareTexture();
    const c = canvas(1024, 1024);
    c.getContext('2d').drawImage(salonImage, 0, 0, 1024, 1024);
    salonTexture = texture(c);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
  };
  salonImage.src = '/episode-one/salon.webp';
  // Additional landscape Super Weaving Salon poster: mount on a separate left-side stall.
  const salonWideSign = (() => {
    const leftStalls = stalls
      .filter((q) => q.side === -1 && q.kind === 'intact' && q.w >= 3.2)
      .sort((a, b) => a.z - b.z);
    const s =
      leftStalls.find((q) => q.z > salonSign.stall.z + 9) ||
      leftStalls[0] ||
      stalls.find((q) => q.side === -1 && q.kind !== 'collapsed');
    const post = s.posts.slice(0, 2).sort((a, b) => a[0][2] - b[0][2])[0],
      foot = post[0];
    const w = 2.08,
      h = (w * 756) / 1344,
      top = Math.min(3.15, post[1][1] - 0.14),
      bottom = top - h;
    const z = foot[2] + w / 2 - 0.09,
      x = foot[0] - s.side * 0.127,
      front = x - s.side * 0.033;
    // Painted metal board; rigid brackets fix its cantilevered edge to the existing post.
    box(x, bottom, z, 0.062, h, w, '#59483B', 9);
    const back = x + s.side * 0.041;
    for (const y of [bottom + 0.15, top - 0.15]) {
      rod([back, y, foot[2] - 0.07], [back, y, z + w * 0.43], 0.026, '#4A4D41', data, 8);
      rod([foot[0], y, foot[2]], [back, y, foot[2]], 0.025, '#55584D', data, 8);
    }
    rod([back, bottom + 0.15, foot[2]], [back, top - 0.15, z + w * 0.43], 0.018, '#4A4D41', data, 8);
    const left = z + (s.side * w) / 2,
      right = z - (s.side * w) / 2,
      vertices = [];
    face(
      [
        [front, top, left],
        [front, top, right],
        [front, bottom, right],
        [front, bottom, left],
      ],
      [1, 1, 1],
      0,
      UV,
      vertices,
    );
    return {
      stall: s,
      x,
      z,
      front,
      top,
      bottom,
      w,
      h,
      mesh: mesh(vertices),
      bounds: [x - 0.036, bottom, z - w / 2, x + 0.036, top, z + w / 2],
    };
  })();
  let salonWideTexture = null;
  const salonWideImage = new Image();
  salonWideImage.onload = () => {
    prepareTexture();
    const c = canvas(2048, 1024);
    c.getContext('2d').drawImage(salonWideImage, 0, 0, c.width, c.height);
    salonWideTexture = texture(c);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
  };
  salonWideImage.src = '/episode-one/salon-wide.webp';
  // Three individual elevated neon shop signs. Keep bronze display stalls open and salon artwork separate.
  // Electric blue and green down the street; only the clinic is pink.
  const neonSpecs = [
    { message: '100% Repatriated. 100% Authentic.', side: -1, target: 11, h: .47, wrap: true, color: '#2BFF86', palette: ['#14FF6A'], speed: 20.5, phase: 0, light: 4 },
    { message: 'Restitution Sale', side: 1, target: 26, h: .44, color: '#3A93FF', palette: ['#1F7DFF'], speed: 17.5, phase: 2, light: 5 },
    { message: 'Buy Back Your Heritage', side: -1, target: 46, h: .46, color: '#2FC8E8', palette: [...Array(11).fill('#1F7DFF'), ...Array(8).fill('#14FF6A')], speed: 18.5, phase: 4, light: 6 }
  ];
  // Store the coloured lettering once; the GPU advances whole columns of bulbs.
  function makeNeonFace(spec) {
    const { runs, period } = layoutLedText(spec.message);
    // Power-of-two width permits any WebGL implementation to cache the small mask.
    const atlasWidth = 2 ** Math.ceil(Math.log2(period)), c = canvas(atlasWidth, LED_ATLAS_ROWS), g = c.getContext('2d');
    g.fillStyle = '#000000';
    g.fillRect(0, 0, c.width, c.height);
    for (const [x, y, length, letter] of runs) {
      g.fillStyle = spec.palette[letter % spec.palette.length];
      g.fillRect(x, y, length, 1);
    }
    const tex = texture(c);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return { tex, period, atlasWidth, totals: letterTotals(runs, period, letter => rgb(spec.palette[letter % spec.palette.length])) };
  }
  // A stainless case round a run of LED faces. `points` go left to right as you read it, as [x, z];
  // `tops` are their heights. The steel stays a thin edge behind the lights, never over them.
  function ledCase(points, tops, h, depth, vertices) {
    const STEEL = '#646c71', margin = .013, lip = .003;
    const lengths = points.slice(1).map((p, i) => Math.hypot(p[0] - points[i][0], p[1] - points[i][1]));
    const normals = lengths.map((len, i) => [(points[i + 1][1] - points[i][1]) / len, -(points[i + 1][0] - points[i][0]) / len]);
    const ends = points.length - 1;
    // Shift a corner out from the panel, and past its ends by the width of the surround.
    const at = (i, out, up, along) => {
      const l = normals[i - 1] || [0, 0], n = normals[i] || [0, 0], end = i === 0 ? n : i === ends ? l : null;
      const way = i === 0 ? -along : along;
      return [points[i][0] + out * (l[0] + n[0]) - (end ? end[1] * way : 0), tops[i] + up, points[i][1] + out * (l[1] + n[1]) + (end ? end[0] * way : 0)];
    };
    const segmentCols = lengths.map(len => Math.max(2, Math.round(len / h * LED_ROWS)));
    const cols = segmentCols.reduce((a, b) => a + b, 0), faces = [], collisionBoxes = [];
    let cellOffset = 0;
    for (let i = 0; i < lengths.length; i++) {
      const j = i + 1, plate = (a, b, c, d, color = STEEL, material = 21.25) => face([a, b, c, d], color, material);
      const outer = (k, up) => at(k, lip, up, margin), inner = (k, up) => at(k, lip, up, 0), back = (k, up) => at(k, -depth, up, margin);
      const top = margin, bottom = -h - margin;
      plate(back(j, top), back(i, top), back(i, bottom), back(j, bottom), '#282F2A', 13);
      plate(outer(i, top), back(i, top), back(j, top), outer(j, top));
      plate(outer(j, bottom), back(j, bottom), back(i, bottom), outer(i, bottom));
      // The edge showing round the lights.
      plate(outer(i, top), outer(j, top), outer(j, 0), outer(i, 0));
      plate(outer(i, -h), outer(j, -h), outer(j, bottom), outer(i, bottom));
      for (const k of [i, j]) if (k === 0 || k === ends) {
        plate(outer(k, 0), inner(k, 0), inner(k, -h), outer(k, -h));
        plate(outer(k, top), back(k, top), back(k, bottom), outer(k, bottom));
      }
      const [X, Z] = points[i], [XX, ZZ] = points[j], Y = tops[i], YY = tops[j];
      faces.push({
        point: [(X + XX) / 2, (Y + YY - h) / 2, (Z + ZZ) / 2],
        normal: normals[i], width: lengths[i], height: h, slope: (Y - YY) / lengths[i],
      });
      const u0 = cellOffset / cols, u1 = (cellOffset + segmentCols[i]) / cols;
      cellOffset += segmentCols[i];
      face([[X, Y, Z], [XX, YY, ZZ], [XX, YY - h, ZZ], [X, Y - h, Z]], [1, 1, 1], 0, [[u0, 0], [u1, 0], [u1, 1], [u0, 1]], vertices);
      collisionBoxes.push(canopyBounds([i, j].flatMap(k => [outer(k, top), outer(k, bottom), back(k, top), back(k, bottom)]), .008));
    }
    return { cols, faces, collisionBoxes };
  }
  function tickerOffset(sign, seconds) { return (Math.floor(seconds * sign.spec.speed * 1.45) + sign.spec.phase) % sign.period; }
  const neonSigns = yield* (function* () {
    const used = new Set([salonSign.stall, salonWideSign.stall]);
    // Use varied positions, healthy frames, and distinct stalls, so none is mirrored.
    const built = [];
    for (const spec of neonSpecs) {
      if (shouldYield()) yield;
      let eligible = stalls.filter(q => !used.has(q) && q.side === spec.side && q.kind === 'intact' && q.w >= 2.9);
      if (!eligible.length)
        eligible = stalls.filter(q => !used.has(q) && q.side === spec.side && q.kind !== 'collapsed' && q.w >= 2.5);
      if (!eligible.length)
        eligible = stalls.filter(q => !used.has(q) && q.side === spec.side && q.kind !== 'collapsed');
      const s = eligible.sort((a, b) => Math.abs(a.z - spec.target) - Math.abs(b.z - spec.target))[0];
      if (!s)
        continue;
      used.add(s);
      const posts = s.posts.slice(0, 2).sort((a, b) => a[0][2] - b[0][2]);
      const a = posts[0][1], b = posts[1][1], side = s.side;
      const leftEdge = canopyPoint(s, 0, side < 0 ? 0 : 1);
      const rightEdge = canopyPoint(s, 0, side < 0 ? 1 : 0);
      const postCenter = (a[2] + b[2]) / 2;
      const wrapHalfWidth = (s.w * 1.1 + 0.14) / 2;
      const left = spec.wrap ? postCenter + side * wrapHalfWidth : leftEdge[2];
      const right = spec.wrap ? postCenter - side * wrapHalfWidth : rightEdge[2];
      const z = (left + right) / 2;
      // In front of the posts and the canopy hem, even when the wind blows the hem outward.
      const front = side * (STALL_OUTER_X - .19), depth = 0.13, h = spec.h;
      const top = Math.max(leftEdge[1], rightEdge[1]) + 0.065, bottom = top - h;
      const vertices = [];
      // One continuous case, just in front of the hem and sloped roof sides.
      let points = [[front, left], [front, right]], pointTops = [top, top];
      if (spec.wrap) {
        const rear = side * 8.055, lu = side < 0 ? 0 : 1, ru = 1 - lu;
        points = [[rear, left], [front, left], [front, right], [rear, right]];
        pointTops = [canopyPoint(s, .955, lu)[1] + .065, top, top, canopyPoint(s, .955, ru)[1] + .065];
      }
      const { cols, faces, collisionBoxes } = ledCase(points, pointTops, h, depth, vertices);
      const behind = front + side * (depth + .035);
      // Small brackets attached to the actual canopy posts, above the opening.
      for (const p of [a, b])
        rod(p, [behind, top - .12, p[2]], .026, '#4A5249', data, 8);
      rod([behind, top - .12, a[2]], [behind, top - .12, b[2]], .024, '#4A5249', data, 8);
      {
        const p = [behind, bottom + .05, b[2] - Math.sign(b[2] - a[2]) * .22], q = [b[0], bottom - .34, b[2]];
        let last = p;
        for (let i = 1; i <= 6; i++) {
          const t = i / 6, next = p.map((v, k) => v + (q[k] - v) * t - (k === 1 ? .12 * Math.sin(Math.PI * t) : 0));
          rod(last, next, .008, '#1c1f1e', data, 5);
          last = next;
        }
      }
      if (spec.wrap)
        for (const [edge, outer] of [[left, side], [right, -side]]) {
          const edgePosts = s.posts.map(p => p[1]).sort((p, q) => Math.abs(p[2] - edge) - Math.abs(q[2] - edge)).slice(0, 2);
          for (const p of edgePosts)
            rod(p, [p[0], p[1] - .09, edge - outer * (depth + .02)], .024, '#4A5249', data, 8);
        }
      const image = makeNeonFace(spec);
      built.push({ stall: s, spec, side, front, z, bottom, top, mesh: mesh(vertices), texture: image.tex, cols, period: image.period, atlasWidth: image.atlasWidth, totals: image.totals, ends: [left, right], collisionBoxes, faces, points });
    }
    return built;
  })();
  let clinicSignPoint;
  if (clinic) {
    const { side, z, d, h, veranda } = clinic;
    const x = veranda.front - side * .06;
    const centerY = Math.max(h - .43, 3.18);
    // The street-facing wall runs along the building's Z dimension.
    const width = d, height = .6;
    const spec = { message: 'Quadrupedal Clinic', color: '#FF78BC', palette: ['#FF4FA6'], pink: true, speed: 19, phase: 0, light: 7 };
    const front = x - side * .006;
    clinicSignPoint = [front - side * .04, centerY, z];
    const vertices = [];
    const { cols, faces, collisionBoxes } = ledCase([[front, z + side * (width / 2 - .05)], [front, z - side * (width / 2 - .05)]], Array(2).fill(centerY + height / 2), height, .06, vertices);
    const image = makeNeonFace(spec);
    neonSigns.push({
      spec, side, front, z, bottom: centerY - height / 2, top: centerY + height / 2,
      mesh: mesh(vertices), texture: image.tex, cols,
      period: image.period, atlasWidth: image.atlasWidth, totals: image.totals, faces, collisionBoxes,
      ends: [z + side * width / 2, z - side * width / 2],
    });
  }
  {
    const spec = { message: 'Welcome Home Leopards!', color: '#FF2A1C', palette: ['#FF1A12'], home: true, speed: 18, phase: 3, light: 6 };
    const { side, z } = cathedral, { front, ends, top, height } = cathedral.sign, vertices = [];
    const { cols, faces, collisionBoxes } = ledCase(ends.map(end => [front, end]), [top, top], height, .07, vertices);
    const image = makeNeonFace(spec);
    neonSigns.push({
      spec, side, front, z, bottom: top - height, top, mesh: mesh(vertices), texture: image.tex, cols,
      period: image.period, atlasWidth: image.atlasWidth, totals: image.totals, faces, collisionBoxes, ends,
    });
  }
  const serpent = mesh([...buildSerpent(cathedral.serpent), ...buildRoofBird(cathedral.bird)]);
  if (restitutionFm?.onAirMesh && restitutionFm.onAirSignBounds) {
    const onAirSpec = {
      message: 'ON AIR',
      color: '#3A93FF',
      palette: ['#1F7DFF'],
      speed: 17,
      phase: 1,
      light: 5,
    };
    const onAirImage = makeNeonFace(onAirSpec);
    restitutionFm.onAirTicker = {
      spec: onAirSpec,
      mesh: restitutionFm.onAirMesh,
      texture: onAirImage.tex,
      cols: restitutionFm.onAirSignBounds.cols,
      period: onAirImage.period,
      atlasWidth: onAirImage.atlasWidth,
      totals: onAirImage.totals,
      front: restitutionFm.onAirSignBounds.front,
      bottom: restitutionFm.onAirSignBounds.bottom,
      top: restitutionFm.onAirSignBounds.top,
      ends: [1, -1].map(way => restitutionFm.onAirSignBounds.z + way * restitutionFm.onAirSignBounds.width / 2),
    };
  }
  // Entrance activity: small roadside parasols outside the arch, separate from stalls.
  const entranceUmbrellaSpecs = [
    { x: -10.87, z: -1.55, r: 1.69, h: 3.58, angle: .17, tilt: [-.16, .10],
      palette: ['#00805B', '#DECCA2'], damaged: true },
    { x: -13.27, z: -.59, r: 1.58, h: 3.66, angle: .53, tilt: [.08, -.12],
      palette: ['#009CA9', '#EEECE2'] },
    { x: 10.02, z: -1.13, r: 1.80, h: 3.74, angle: .29, tilt: [.12, .08],
      palette: ['#B62E29', '#E1812F'] },
  ];
  const streetPropBoxes = [], entranceRoofBoxes = [];
  function umbrella(spec, index) {
    const { x, z, r, h, angle, tilt, palette, damaged } = spec;
    const ribs = 8, strips = 12, rings = 6;
    const pole = [x - tilt[0] * 1.3, h, z - tilt[1] * 1.3];
    rod([x, 0, z], [pole[0], h - .13, pole[2]], .031, '#68675D', data, 10);
    // Weathered concrete ballast anchors the leaning pole.
    rod([x, .01, z], [x, .20, z], .20, '#77766D', data, 12);
    rod([x, .19, z], [x, .26, z], .09, '#484943', data, 10);
    streetPropBoxes.push([x - .21, 0, z - .21, x + .21, .26, z + .21],
      [Math.min(x, pole[0]) - .065, .2, Math.min(z, pole[2]) - .065,
        Math.max(x, pole[0]) + .065, h, Math.max(z, pole[2]) + .065]);

    function point(panel, across, depth) {
      const a = angle + (panel + across) * 2 * PI / ribs;
      const scallop = Math.sin(PI * across);
      // One quadrant folds inward around a bent rib, with a lower, uneven rim.
      const fold = damaged ? Math.max(0, Math.cos(a - 3.85)) ** 4 : 0;
      const reach = r * depth * (1 - .045 * scallop * depth ** 3 - .39 * fold * depth);
      const dx = reach * Math.cos(a), dz = reach * Math.sin(a);
      const y = h - .56 * depth ** 1.82 - .095 * scallop * depth ** 2.1
        - .36 * fold * depth ** 1.4 + dx * tilt[0] + dz * tilt[1];
      return [pole[0] + dx, y, pole[2] + dz];
    }

    function fabricEdge(panel, across) {
      if (!damaged || (panel !== 3 && panel !== 5 && panel !== 6)) return 1;
      const center = panel === 5 ? .65 : .40;
      const split = Math.max(0, 1 - Math.abs(across - center) / .34);
      return 1 - split * (.65 + .12 * Math.sin(across * 57 + panel));
    }

    function lower(p, amount) {
      return [p[0], p[1] - amount, p[2]];
    }
    let low = h, high = h;
    for (let j = 0; j < ribs; j++) {
      const color = palette[j % palette.length];
      for (let q = 0; q < strips; q++) {
        const u = q / strips, v = (q + 1) / strips;
        const edge = fabricEdge(j, u), nextEdge = fabricEdge(j, v);
        for (let k = 0; k < rings; k++) {
          const t = k / rings, end = (k + 1) / rings;
          const grime = .86 + .065 * Math.sin(j * 2.4 + q * .8 + k * .72 + index)
            + .075 * Math.sin(q * 1.33 - k * 1.07 + j) - .095 * end;
          const corners = [point(j, u, t * edge), point(j, v, t * nextEdge),
            point(j, v, end * nextEdge), point(j, u, end * edge)];
          for (const p of corners) {
            low = Math.min(low, p[1]);
            high = Math.max(high, p[1]);
          }
          face(corners, shade(color, grime), 8);
        }
        const a = point(j, u, edge), b = point(j, v, nextEdge);
        // The intact rim has a hem. The tears expose the uneven cut edge.
        if (edge === 1 && nextEdge === 1)
          face([a, b, lower(b, .11), lower(a, .11)], shade(color, .73), 8);
      }
      const hub = lower(point(j, 0, 0), .028);
      const middle = lower(point(j, 0, .56), .027);
      const tip = lower(point(j, 0, 1), .025);
      rod(hub, middle, .013, '#62594B', data, 6);
      rod(middle, tip, .013, '#62594B', data, 6);
    }
    rod(lower(pole, .07), [pole[0], h + .08, pole[2]], .042, '#59574B', data, 10);
    entranceRoofBoxes.push([pole[0] - r, low - .11, pole[2] - r,
      pole[0] + r, Math.max(high, h + .08), pole[2] + r]);
    const poleSegments = [];
    for (let sIdx = 0; sIdx < 4; sIdx++) {
      const f0 = sIdx / 4, f1 = (sIdx + 1) / 4;
      const ax = x + (pole[0] - x) * f0, ay = 0.20 + (h - 0.33) * f0, az = z + (pole[2] - z) * f0;
      const bx = x + (pole[0] - x) * f1, by = 0.20 + (h - 0.33) * f1, bz = z + (pole[2] - z) * f1;
      poleSegments.push({
        box: [Math.min(ax, bx) - 0.055, Math.min(ay, by), Math.min(az, bz) - 0.055, Math.max(ax, bx) + 0.055, Math.max(ay, by), Math.max(az, bz) + 0.055],
        walkableTop: false,
        material: 'step',
      });
    }
    spec.solidBoxes = [
      { box: [x - 0.21, 0, z - 0.21, x + 0.21, 0.26, z + 0.21], walkableTop: true, material: 'step' },
      ...poleSegments,
    ];
    spec.surface = {
      kind: 'canopy',
      material: 'canopy',
      minX: pole[0] - r - 0.06,
      maxX: pole[0] + r + 0.06,
      minZ: pole[2] - r - 0.06,
      maxZ: pole[2] + r + 0.06,
      blockBelow: false,
      contains(px, pz) {
        const dx = px - pole[0], dz = pz - pole[2];
        const dist = Math.hypot(dx, dz);
        if (dist > r + 0.02) return false;
        let a = Math.atan2(dz, dx) - angle;
        a = ((a % (2 * PI)) + 2 * PI) % (2 * PI);
        const sector = (a / (2 * PI)) * ribs;
        const panel = Math.floor(sector) % ribs;
        const across = sector - Math.floor(sector);
        const scallop = Math.sin(PI * across);
        const fold = damaged ? Math.max(0, Math.cos(angle + a - 3.85)) ** 4 : 0;
        const edge = fabricEdge(panel, across);
        const maxReach = r * edge * (1 - .045 * scallop * edge ** 3 - .39 * fold * edge);
        return dist <= maxReach + 0.03;
      },
      heightAt(px, pz) {
        const dx = px - pole[0], dz = pz - pole[2];
        const dist = Math.hypot(dx, dz);
        let a = Math.atan2(dz, dx) - angle;
        a = ((a % (2 * PI)) + 2 * PI) % (2 * PI);
        const sector = (a / (2 * PI)) * ribs;
        const across = sector - Math.floor(sector);
        const scallop = Math.sin(PI * across);
        const fold = damaged ? Math.max(0, Math.cos(angle + a - 3.85)) ** 4 : 0;
        const depth = C(dist / Math.max(0.15, r * (1 - 0.39 * fold)), 0, 1);
        return h - .56 * depth ** 1.82 - .095 * scallop * depth ** 2.1
          - .36 * fold * depth ** 1.4 + dx * tilt[0] + dz * tilt[1];
      },
    };
  }
  for (let i = 0; i < entranceUmbrellaSpecs.length; i++) {
    if (shouldYield()) yield;
    umbrella(entranceUmbrellaSpecs[i], i);
  }
  const chairScale = 1.29, chairHeightScale = .95, chairLegLift = .14;
  const chairSeats = [], chairPropBoxes = [];
  function moldedPlasticChair(x, z, yaw, color, lift, condition) {
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    const firstVertex = data.length;
    function transform([u, y, v]) {
      if (condition === 'sideways') [u, y] = [y, -u];
      if (condition === 'overturned') [y, v] = [-y, -v];
      if (condition === 'buckled') {
        const leg = Math.max(0, .43 - y), back = Math.max(0, y - .46);
        u += (u < 0 ? -.52 : .18) * leg + .38 * back;
        v -= .65 * back;
        y *= .56;
      }
      const raisedY = chairHeightScale * y + chairLegLift * Math.min(1, Math.max(0, y / .395));
      return [chairScale * (u * cos + v * sin), raisedY, chairScale * (v * cos - u * sin)];
    }
    const panel = (points, tone = 1) => face(points.map(transform), shade(color, tone));
    function shell(rows) {
      panel(rows[0].slice().reverse(), .83);
      for (let i = 1; i < rows.length; i++) {
        const previous = rows[i - 1], current = rows[i];
        for (let j = 0; j < current.length; j++) {
          const next = (j + 1) % current.length;
          panel([previous[j], previous[next], current[next], current[j]], [.97, .91, .86, .95][j % 4]);
        }
      }
      panel(rows.at(-1), 1.03);
    }
    function horizontal(u, y, v, width, depth) {
      return [[u - width / 2, y, v - depth / 2], [u - width / 2, y, v + depth / 2],
        [u + width / 2, y, v + depth / 2], [u + width / 2, y, v - depth / 2]];
    }
    // Rounded seat pan with a molded lip that joins the four splayed legs.
    const rim = [[-.21, -.27], [-.27, -.22], [-.29, .15], [-.27, .22], [-.21, .26],
      [.21, .26], [.27, .22], [.29, .15], [.27, -.22], [.21, -.27]];
    shell([
      rim.map(([u, v]) => [u * .95, .395, v * .96]),
      rim.map(([u, v]) => [u, .444, v]),
      rim.map(([u, v]) => [u * .95, .46, v * .95]),
    ]);
    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) {
        shell([
          horizontal(side * .265, .006, end * .245, .05, .055),
          horizontal(side * .246, .34, end * .21, .074, .069),
          horizontal(side * .228, .425, end * .194, .089, .082),
        ]);
      }
      // Front supports flow into the armrests, leaving the side panels open.
      shell([
        horizontal(side * .253, .43, .19, .062, .065),
        horizontal(side * .278, .60, .19, .072, .063),
        horizontal(side * .276, .65, .18, .079, .076),
      ]);
      const arm = [[.18, .646, .277], [.085, .661, .285], [-.09, .674, .281], [-.22, .708, .256]];
      shell(arm.map(([v, y, u]) => [
        [side * u - .038, y - .021, v], [side * u + .038, y - .021, v],
        [side * u + .035, y + .018, v], [side * u - .035, y + .018, v],
      ]));
      shell([
        horizontal(side * .173, .438, -.217, .078, .055),
        horizontal(side * .184, .61, -.253, .062, .046),
        horizontal(side * .224, .756, -.285, .062, .047),
      ]);
    }

    // The open back fans into a curved solid crown, with real gaps between its slats.
    const crown = u => .708 + .208 * Math.sqrt(Math.max(0, 1 - u * u));
    const crownPoints = Array.from({ length: 17 }, (_, i) => {
      const t = i / 8 - 1;
      const y = crown(t), v = -.27 - (y - .708) * .22;
      return [[t * .258, y - .048, v + .018], [t * .275, y, v + .018],
        [t * .275, y, v - .021], [t * .258, y - .048, v - .021]];
    });
    shell(crownPoints);
    shell([horizontal(0, .449, -.223, .35, .056), horizontal(0, .54, -.246, .34, .042)]);
    for (const fan of [-.75, -.50, -.25, 0, .25, .50, .75]) {
      const top = crown(fan) - .028;
      shell([
        horizontal(fan * .164, .53, -.247, .026, .031),
        horizontal(fan * .188, .69, -.271, .028, .031),
        horizontal(fan * .254, top, -.27 - (top - .708) * .22, .035, .038),
      ]);
    }
    if (condition === 'dirty' || condition === 'buckled') {
      // Irregular scuffs molded onto the flat seat surface.
      for (const [u, v, width, depth] of [[-.12, .08, .09, .05], [.11, -.04, .07, .035], [.17, .15, .043, .025]]) {
        panel([[u - width, .461, v], [u - width * .3, .461, v + depth],
          [u + width * .7, .461, v + depth * .7], [u + width, .461, v - depth * .3],
          [u - width * .25, .461, v - depth]], .74);
      }
    }

    // Ground and center the actual silhouette after tipping or buckling the chair.
    const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
    for (let i = firstVertex; i < data.length; i += 12) {
      for (let axis = 0; axis < 3; axis++) {
        min[axis] = Math.min(min[axis], data[i + axis]);
        max[axis] = Math.max(max[axis], data[i + axis]);
      }
    }
    const dx = x - (min[0] + max[0]) / 2, dy = lift - min[1], dz = z - (min[2] + max[2]) / 2;
    for (let i = firstVertex; i < data.length; i += 12) {
      data[i] += dx;
      data[i + 1] += dy;
      data[i + 2] += dz;
    }
    const point = (u, y, v) => {
      const [px, py, pz] = transform([u, y, v]);
      return { x: px + dx, y: py + dy, z: pz + dz };
    };
    return {
      bounds: [[min[0] + dx, lift, min[2] + dz], [max[0] + dx, max[1] + dy, max[2] + dz]],
      seat: { ...point(0, .46, -.055), yaw, chair: true,
        approach: point(0, 0, .85),
        lip: point(0, .46, .26),
        feet: [point(-.14, 0, .47), point(.14, 0, .47)],
        // Along the top of each armrest, a little outside its middle to clear her thighs.
        handSupports: [point(-.292, .679, .081), point(.292, .679, .081)],
        handFronts: [point(-.288, .664, .18), point(.288, .664, .18)],
      },
    };
  }

  function placePlasticChairs(x, z, yaw, count = 1, shadeIndex = 0, condition = 'upright') {
    const cream = ['#EADBB9', '#E7D6B2', '#F0E3C6'];
    const corners = [];
    const floor = pedestrianElevation(x, z);
    for (let i = 0; i < count; i++) {
      // The chairs nest, with the seats a little higher and farther forward at each level.
      const stackRatio = chairHeightScale / 1.1;
      const crooked = i === 0 ? 0 : Math.sin(i * 2.1 + shadeIndex) * .045 * stackRatio;
      const forward = i * .027 * stackRatio;
      const color = condition === 'dirty' || condition === 'buckled' ? '#C8B697' : cream[(shadeIndex + i) % cream.length];
      const chair = moldedPlasticChair(
        x + crooked * Math.cos(yaw) + forward * Math.sin(yaw),
        z - crooked * Math.sin(yaw) + forward * Math.cos(yaw),
        yaw + crooked * 2.4, color, floor + i * .132 * stackRatio, condition,
      );
      corners.push(...chair.bounds);
      if (i === count - 1 && (condition === 'upright' || condition === 'dirty')) chairSeats.push(chair.seat);
    }
    const chairBounds = canopyBounds(corners, .015);
    streetPropBoxes.push(chairBounds);
    chairPropBoxes.push(chairBounds);
  }

  const greenUmbrella = entranceUmbrellaSpecs[0];
  placePlasticChairs(greenUmbrella.x + .42, greenUmbrella.z + .68, .37, 1, 1, 'overturned');
  const redUmbrella = entranceUmbrellaSpecs[2];
  placePlasticChairs(redUmbrella.x - .68, redUmbrella.z + .20, -1.05);
  placePlasticChairs(redUmbrella.x + .62, redUmbrella.z - .36, .70, 1, 2, 'dirty');
  const singleChairConditions = ['sideways', 'dirty', 'overturned', 'buckled', 'upright'];
  // Sample each lane independently, spacing the occupied stalls along its length.
  for (const side of [-1, 1]) {
    const lane = stalls.filter(stall => stall.side === side && stall.kind !== 'collapsed' && stall.w >= 2.7)
      .sort((a, b) => a.z - b.z);
    for (let start = 0; start < lane.length; start += 3) {
      if (shouldYield()) yield;
      const group = lane.slice(start, start + 3);
      const section = start / 3;
      const seed = (Math.imul(section + 1, 2654435761) ^ (side < 0 ? 0x69b9 : 0x9451)) >>> 0;
      const stall = group[seed % group.length];
      const offset = stall.w * ((seed & 8) === 0 ? -.20 : .20);
      const yaw = -side * PI / 2 + ((seed >>> 5) % 9 - 4) * .12;
      const count = section % 2 === 0 ? 3 + (seed >>> 9) % 3 : 1;
      const setback = 7.40 + ((seed >>> 12) % 4) * .09;
      const condition = count === 1
        ? singleChairConditions[(Math.floor(section / 2) + (side < 0 ? 0 : 2)) % singleChairConditions.length]
        : 'upright';
      placePlasticChairs(side * setback, stall.z + offset, yaw, count, (seed >>> 16) % 3, condition);
    }
  }
  if (shouldYield()) yield;
  const world = yield* meshAsync(data);
  data = [];
  if (shouldYield()) yield;
  // Residential backdrop: separate static meshes and a separate random stream.
  // The traffic circuit remains within |x| < 25 and the original end junctions.
  const neighborhoodBoxes = [],
    neighborhoodTrees = [],
    neighborhoodStats = { near: 0, middle: 0, far: 0, walls: 0, gates: 0, trees: 0 };
  const neighborhood = yield* (function* () {
    let seed = 762901;
    const rng = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
      },
      range = (a, b) => a + (b - a) * rng(),
      pick = (a) => a[Math.floor(rng() * a.length)];
    const plaster = ['#786B60', '#90786A', '#858273', '#6F7A6F', '#A09379', '#795954', '#6E665C'];
    const roofColors = ['#4E5751', '#69574D', '#62484C', '#635F52', '#4A554E'];
    const masonry = '#756E61',
      gateColor = '#414E46';

    const addBounds = (x, z, w, d, h) => neighborhoodBoxes.push([x - w / 2, 0, z - d / 2, x + w / 2, h, z + d / 2]);
    function roof(x, z, w, d, h, r, c, turn) {
      const p = (u, v, y) => (turn ? [x + v, y, z + u] : [x + u, y, z + v]);
      let a = (turn ? d : w) / 2 + 0.24,
        b = (turn ? w : d) / 2 + 0.2;
      let A = p(-a, -b, h),
        B = p(a, -b, h),
        C = p(a, b, h),
        D = p(-a, b, h),
        E = p(0, -b, h + r),
        F = p(0, b, h + r);
      face([A, E, F, D], shade(c, 0.92), 10);
      face([E, B, C, F], shade(c, 0.78), 10);
      face([A, B, E], shade(c, 0.85), 9);
      face([D, F, C], shade(c, 0.83), 9);
      if (rng() < 0.36) rod(E, F, 0.045, shade(c, 0.84), data, 5);
    }
    function home(x, z, w, d, h, level, side) {
      let c = pick(plaster),
        r = pick(roofColors),
        rise = range(0.55, 1.35),
        turn = rng() < 0.38,
        flat = rng() < 0.16;
      if (level > 1) {
        c = shade(c, 0.8);
        r = shade(r, 0.8);
      }
      box(x, 0, z, w, h, d, c, level === 3 ? 0 : 9);
      if (flat) {
        box(x, h, z, w + 0.24, 0.16, d + 0.24, r, level === 3 ? 0 : 10);
        box(x, h + 0.16, z + d / 2, w + 0.2, 0.32, 0.13, shade(c, 0.8), level === 3 ? 0 : 9);
        rise = 0.48;
      } else roof(x, z, w, d, h, rise, r, turn);
      if (level === 1) {
        let fx = x - side * (w / 2 + 0.011),
          n = Math.max(2, Math.floor(d / 2.5));
        for (let j = 0; j < n; j++) {
          let zz = z - d / 2 + ((j + 0.5) * d) / n,
            ww = Math.min(1.05, (d / n) * 0.57);
          for (let y of h > 4.5 ? [1.02, 3.38] : [1.02]) {
            box(fx, y - 0.08, zz, 0.07, 0.87, ww + 0.16, shade(c, 0.7), 9);
            let lit = rng() < 0.14;
            box(fx - side * 0.045, y, zz, 0.025, 0.66, ww, lit ? '#A18B57' : '#30342F', 0);
            box(fx - side * 0.067, y + 0.28, zz, 0.02, 0.034, ww, '#51534A');
            box(fx - side * 0.069, y, zz, 0.02, 0.66, 0.035, '#51534A');
          }
        }
        box(fx, 0.1, z, 0.1, 0.26, d, shade(c, 0.72), 9);
        if (rng() < 0.6) {
          box(fx, 0.24, z + d * 0.28, 0.08, 2.04, 0.92, '#554F44', 12);
        }
        if (rng() < 0.28) {
          box(x, h + 0.08, z, 0.5, 0.75, 0.5, '#5C6259', 13);
        }
        addBounds(x, z, w + 0.48, d + 0.4, h + rise);
      }
      neighborhoodStats[level === 1 ? 'near' : level === 2 ? 'middle' : 'far']++;
    }
    // Segmented boundary walls with access gates. These coincide with existing playable limits.
    function fence(x, z, len, axis) {
      const height = range(1.85, 2.45),
        t = 0.24,
        gap = range(2.4, 3.5),
        pos = (q) => (axis === 'z' ? [x, z + q] : [x + q, z]);
      const piece = (a, b, h, col, mat = 9) => {
        if (b - a < 0.02) return;
        let [X, Z] = pos((a + b) / 2);
        box(X, 0, Z, axis === 'z' ? t : b - a, h, axis === 'z' ? b - a : t, col, mat);
      };
      let gate = rng() < 0.72 && len > 6,
        mid = range(-0.16, 0.16) * len;
      if (gate) {
        piece(-len / 2, mid - gap / 2, height, masonry);
        piece(mid + gap / 2, len / 2, height, masonry);
        piece(mid - gap / 2, mid + gap / 2, height - 0.1, gateColor, 13);
        for (let k = 1; k < 7; k++) {
          let [X, Z] = pos(mid - gap / 2 + (k * gap) / 7);
          box(X, 0.12, Z, axis === 'z' ? 0.29 : 0.035, height - 0.23, axis === 'z' ? 0.035 : 0.29, '#536057', 13);
        }
        let [X, Z] = pos(mid);
        box(X, 0, Z, axis === 'z' ? 0.32 : 0.06, height, axis === 'z' ? 0.06 : 0.32, '#333D36', 13);
        neighborhoodStats.gates++;
      } else piece(-len / 2, len / 2, height, masonry);
      for (let q of [-len / 2, len / 2, ...(gate ? [mid - gap / 2, mid + gap / 2] : [])]) {
        let [X, Z] = pos(q);
        box(X, 0, Z, 0.43, height + 0.2, 0.43, shade(masonry, 0.84), 9);
        box(X, height + 0.2, Z, 0.54, 0.09, 0.54, shade(masonry, 1.12), 9);
      }
      // One conservative continuous collision slab, including closed gates.
      addBounds(x, z, axis === 'z' ? 0.54 : len + 0.54, axis === 'z' ? len + 0.54 : 0.54, height + 0.29);
      neighborhoodStats.walls++;
    }
    // Side boundaries are beyond the outer edge of all existing traffic routes and poles.
    for (let side of [-1, 1]) {
      let z = -30;
      while (z < 151) {
        let len = Math.min(range(9, 17), 151 - z);
        fence(side * 26.27, z + len / 2, len, 'z');
        z += len;
      }
    }
    // End boundaries close off the non-playable extension, outside the turning routes.
    for (let z of [-30.27, 151.27]) {
      let x = -26;
      while (x < 26) {
        let len = Math.min(range(9, 15), 26 - x);
        fence(x + len / 2, z, len, 'x');
        x += len;
      }
    }
    // Nearest row: homes, compound yards, intervening alleys. Do not cover the traffic loop.
    for (let side of [-1, 1])
      for (let level = 1; level <= 3; level++) {
        let base = [0, 34, 51, 74][level],
          z = -54 + range(0, 7),
          end = 180;
        while (z < end) {
          if (shouldYield()) yield;
          let d = range(6.6, 12.5) * (level === 3 ? 1.18 : 1),
            w = range(6, 10.5),
            x = side * (base + range(-1.6, 1.9)),
            h = range(3.35, 6.1) + (rng() < 0.28 ? range(1.5, 3.4) : 0);
          if (level === 1 || rng() < 0.91) home(x, z + d / 2, w, d, h, level, side);
          z += d + range(2.5, 6.4);
        }
      }
    // Extend beyond both ends so looking out of the arch still reveals a neighborhood.
    for (let end of [-1, 1])
      for (let level = 1; level <= 3; level++) {
        let z = (end < 0 ? -30 : 151) + end * [0, 9, 25, 48][level],
          x = -23 + range(0, 3);
        while (x < 24) {
          if (shouldYield()) yield;
          let w = range(6, 10),
            d = range(6, 11),
            h = range(3.45, 7.1);
          home(x + w / 2, z + range(-1.2, 1.2), w, d, h, level, x < 0 ? -1 : 1);
          x += w + range(2.4, 5.8);
        }
      }
    // A few restrained tree silhouettes in the yards, not a row of identical props.
    function tree(x, z, h) {
      rod([x, 0, z], [x + 0.12, h * 0.72, z], 0.13, '#50463A', data, 6);
      let c = '#3A4B3D';
      for (let j = 0; j < 4; j++) {
        let cx = x + range(-0.75, 0.75),
          cz = z + range(-0.75, 0.75),
          cy = h + range(-0.55, 0.55),
          r = range(0.9, 1.6),
          top = [cx, cy + r * 0.75, cz],
          bottom = [cx, cy - r * 0.7, cz];
        for (let i = 0; i < 7; i++) {
          let a = (i * 2 * PI) / 7,
            b = ((i + 1) * 2 * PI) / 7,
            p = [cx + r * Math.cos(a), cy, cz + r * Math.sin(a)],
            q = [cx + r * Math.cos(b), cy, cz + r * Math.sin(b)];
          face([p, q, top], shade(c, 0.9 + range(0, 0.14)));
          face([q, p, bottom], shade(c, 0.78));
        }
      }
      neighborhoodTrees.push({ x, z });
      neighborhoodStats.trees++;
    }
    for (let side of [-1, 1])
      for (let z = -20; z < 148; z += range(14, 26)) {
        if (shouldYield()) yield;
        tree(side * range(27.5, 28.6), z, range(3.7, 5.8));
      }
    let m = yield* meshAsync(data);
    data = [];
    return m;
  })();
  if (shouldYield()) yield;

  const occupiedWindows = [];

  // Preserve the previously generated window locations, colors, and independent light schedules.
  const windowSpecs = [
    [
      0,
      1,
      '#D3A867',
      [0.9301584544824436, 0.8415789448679425, 0.9033378673437983, 0.8337719912151805],
      1.5684133628383279,
      53.717308699153364,
      0.7077809605561197,
      false,
      false,
    ],
    [
      1,
      0,
      '#A8A99D',
      [0.9298337350296788, 0.937931831474416, 0.9519165076059289, 0.8649543142318725],
      16.48226713994518,
      74.11969307623804,
      0.8376404313766398,
      false,
      false,
    ],
    [
      1,
      2,
      '#C6A273',
      [0.9076044305204414, 0.8848435930768027, 0.9318977205478586, 0.96342647976242],
      4.676863730419427,
      36.96468454040587,
      0.788872783437837,
      true,
      false,
    ],
    [
      3,
      0,
      '#D3A867',
      [0.9828039733320475, 0.8938420816860162, 0.9511499714525417, 0.9663635972724296],
      23.421772001311183,
      73.6981512317434,
      0.8436705027287826,
      false,
      false,
    ],
    [
      3,
      1,
      '#A8A99D',
      [0.8427062832587399, 0.9262728093471377, 0.9081100999447517, 0.9142420932231471],
      57.79274706495926,
      71.98078019917011,
      0.7583409911184572,
      false,
      false,
    ],
    [
      3,
      2,
      '#A8A99D',
      [0.9098055668687448, 0.8913237528060562, 0.9897710562311113, 0.8875046459003352],
      57.996569140814245,
      57.48643378447741,
      0.8153528299462051,
      false,
      false,
    ],
    [
      4,
      1,
      '#A8A99D',
      [0.8805072996439411, 0.9230713866488076, 0.8799931619782001, 0.9080733188684098],
      25.20864511374384,
      70.5348478993401,
      0.8125377265550197,
      false,
      false,
    ],
    [
      5,
      2,
      '#A8A99D',
      [0.8305790251609869, 0.9419876471534371, 0.9185096303350292, 0.9425649698870256],
      19.20172337209806,
      63.36158261820674,
      0.7023554623755627,
      true,
      true,
    ],
    [
      7,
      0,
      '#A8A99D',
      [0.8356088374694809, 0.8603204431314952, 0.9157350075431168, 0.9035622618882917],
      9.924008748494089,
      58.37458842527121,
      0.8130998032446951,
      true,
      false,
    ],
    [
      7,
      4,
      '#E2BD83',
      [0.9632023326400667, 0.89286926247878, 0.9192590466653928, 0.9047822683607227],
      43.389577213674784,
      74.30856293160468,
      0.8296631823340431,
      false,
      false,
    ],
    [
      7,
      5,
      '#A8A99D',
      [0.8742315356177277, 0.9169556537270546, 0.8596515809348784, 0.907887183916755],
      59.6814202493988,
      55.46967285498977,
      0.7415678559499793,
      true,
      false,
    ],
    [
      7,
      6,
      '#A8A99D',
      [0.8330824513593689, 0.9174805088364519, 0.8641025505121797, 0.8880228413525038],
      45.34922481048852,
      44.398674375377595,
      0.7089299215748907,
      false,
      false,
    ],
    [
      8,
      1,
      '#C6A273',
      [0.9485403871838934, 0.9181088256649673, 0.8731715350761078, 0.9495541137689725],
      17.02764587244019,
      53.08436558023095,
      0.8802524132351391,
      false,
      false,
    ],
    [
      9,
      0,
      '#D3A867',
      [0.9112880600895732, 0.988352152321022, 0.8964737045345827, 0.9631719818082638],
      13.650393523275852,
      77.61971298325807,
      0.8753434570552782,
      false,
      false,
    ],
    [
      10,
      0,
      '#A8A99D',
      [0.9309921777597628, 0.8848171246470883, 0.9045347501174547, 0.8450708116311579],
      30.001962382812053,
      68.28914809413254,
      0.7928316862252541,
      false,
      false,
    ],
    [
      11,
      2,
      '#D3A867',
      [0.9633613393036649, 0.8734359881398268, 0.8382900005951524, 0.8833722013956867],
      50.91870445292443,
      55.776964771561325,
      0.7135987154487521,
      false,
      true,
    ],
    [
      11,
      3,
      '#E2BD83',
      [0.954369552822318, 0.9600431241327897, 0.9213286871113814, 0.9930456275772304],
      50.80128311412409,
      49.017328599467874,
      0.762466023110319,
      false,
      false,
    ],
    [
      12,
      0,
      '#E2BD83',
      [0.9376098612137138, 0.864368312486913, 0.9154738343367352, 0.8642309097223915],
      10.350619638338685,
      73.7691943878308,
      0.7363374707801268,
      false,
      false,
    ],
    [
      12,
      4,
      '#D3A867',
      [0.927794569185935, 0.915405773774255, 0.9657231472991407, 0.9118896575435065],
      25.67524255719036,
      78.77513823937625,
      0.8425277758669109,
      false,
      false,
    ],
    [
      12,
      5,
      '#D3A867',
      [0.911906787340995, 0.8453303249599412, 0.899285501523409, 0.9995548078138381],
      15.073834706563503,
      73.49352616257966,
      0.8462656744685956,
      false,
      false,
    ],
    [
      14,
      1,
      '#D3A867',
      [0.8812987597682513, 0.9982348039280623, 0.9371399133163504, 0.9643444535834714],
      17.184004865121096,
      55.25437781214714,
      0.8325838353647851,
      false,
      false,
    ],
    [
      15,
      1,
      '#C6A273',
      [0.9537738115270622, 0.9437636386044324, 0.9706795981316827, 0.948211694569327],
      12.778938242699951,
      65.61343260481954,
      0.8875768638844602,
      false,
      false,
    ],
    [
      16,
      0,
      '#E2BD83',
      [0.8637436954723671, 0.9448376972437836, 0.8781362643186003, 0.9954964735428803],
      52.60521335992962,
      72.26969396974891,
      0.9185340177081526,
      false,
      true,
    ],
    [
      16,
      1,
      '#C6A273',
      [0.9590561049687676, 0.8832546932948753, 0.8584882077318616, 0.9141064323484898],
      36.826763360295445,
      44.3072910066694,
      0.6981242454075255,
      false,
      false,
    ],
    [
      18,
      0,
      '#C6A273',
      [0.9506414669845253, 0.977963972396683, 0.8912851440673694, 0.9845602934365161],
      5.1734003610908985,
      41.763933268375695,
      0.8200598514685408,
      false,
      false,
    ],
    [
      19,
      4,
      '#E2BD83',
      [0.9252080487296916, 0.8374433453846722, 0.9046079770172946, 0.8430762677034362],
      14.259666118305176,
      70.99849315732718,
      0.7507368796668016,
      false,
      false,
    ],
    [
      20,
      0,
      '#A8A99D',
      [0.8398905157600529, 0.91087705751881, 0.9442980526550673, 0.9062272312724963],
      50.34457945963368,
      52.37987733259797,
      0.9126365536521189,
      false,
      false,
    ],
    [
      20,
      1,
      '#E2BD83',
      [0.8957393168332055, 0.8564833468035794, 0.8729697835166007, 0.8790395252103917],
      6.519216396845877,
      44.552851303480566,
      0.8416074817813933,
      true,
      false,
    ],
    [
      21,
      0,
      '#A8A99D',
      [0.8956960482778958, 0.9148913200525567, 0.9346420373138972, 0.8772914700582624],
      22.37129362532869,
      62.68634524010122,
      0.875669149348978,
      false,
      false,
    ],
    [
      22,
      3,
      '#D3A867',
      [0.9833693528315053, 0.8621534166415221, 0.9559667851217091, 0.96313626823714],
      35.83134507294744,
      45.171735162846744,
      0.7032893652375788,
      true,
      true,
    ],
    [
      24,
      0,
      '#A8A99D',
      [0.9809367273235694, 0.9261798196681775, 0.9944647285621613, 0.9324414869653992],
      68.44461504835635,
      72.32967760320753,
      0.7154515330493451,
      true,
      false,
    ],
    [
      24,
      1,
      '#E2BD83',
      [0.9121197217400185, 0.9999608598044142, 0.8302974979509599, 0.8529083769954741],
      39.67350755119696,
      67.48546036891639,
      0.8933384168357589,
      false,
      false,
    ],
    [
      25,
      1,
      '#E2BD83',
      [0.9566510420339182, 0.9258730630786158, 0.9004524883721023, 0.8883391290972941],
      36.643858910538256,
      76.34605941083282,
      0.7604989051632584,
      false,
      false,
    ],
    [
      26,
      1,
      '#D3A867',
      [0.9219067514780909, 0.9956356246094219, 0.8681845534360035, 0.9239396193181164],
      30.872900132089853,
      66.81647854764014,
      0.7287585313478485,
      false,
      false,
    ],
    [
      26,
      3,
      '#D3A867',
      [0.8511576092243194, 0.8696256657293997, 0.991379784536548, 0.9859872528747655],
      62.680027736350894,
      41.09249618742615,
      0.6847918540751562,
      false,
      false,
    ],
    [
      26,
      4,
      '#A8A99D',
      [0.8952039103233256, 0.9689624888356775, 0.9868607614818029, 0.9491370533732697],
      46.899051785003394,
      54.29537712037563,
      0.8062970685004257,
      false,
      false,
    ],
  ];

  for (const [i, j, base, tones, phase, period, duty, backup, tv] of windowSpecs) {
    if (shouldYield()) yield;
    const h = houses[i],
      w = h?.veranda?.windows?.[j];
    if (!w) continue;
    const side = h.side;
    let out = [],
      x = w.x - side * 0.006,
      z = w.z,
      y = w.y,
      ww = w.w * 0.89,
      hh = w.h * 0.89,
      k = 0;
    for (const a of [-1, 1])
      for (let b of [0, 1]) {
        let l = z + (a < 0 ? -ww / 2 : 0.035),
          r = z + (a < 0 ? -0.035 : ww / 2),
          lo = y + (b * hh) / 2 + 0.025,
          hi = y + ((b + 1) * hh) / 2 - 0.027;
        face(
          [
            [x, lo, l],
            [x, hi, l],
            [x, hi, r],
            [x, lo, r],
          ],
          [0, 0, 0],
          (occupiedWindows.length + 1) * .37 % 9 + (tv ? 10 : 0),
          [[l - z, lo], [l - z, hi], [r - z, hi], [r - z, lo]].map(([u, v]) => [u, v - y - hh / 2]),
          out,
        );
      }
    occupiedWindows.push({ m: mesh(out), side, p: [x - side * 0.13, y + hh * 0.58, z], phase, period, duty, backup, tv });
  }
  function windowActive(w, t, blackout) {
    return activity && (!blackout || w.backup) && (t + w.phase) % w.period < w.period * w.duty;
  }
  let habitationTime = 0;

  function windSeed(i) {
    return (((i * 137 + 59) % 997) + 0.5) / 997;
  }
  let windTime = 0;
  const canopyPressure = [0, 0, 0.75, 0];
  let canopyPressureSpeed = 0;
  function* makeWires() {
    let out = [];
    for (let i = 0; i < cables.length; i++) {
      if (shouldYield()) yield;
      const [a, b, k, radius = 0.011, color = '#55554f'] = cables[i],
        start = out.length,
        id = windSeed(i + 71),
        cross = Math.abs(b[0] - a[0]) > Math.abs(b[2] - a[2]),
        axis = cross ? 0 : 2;
      let p = (t) => a.map((v, i) => v + (b[i] - v) * t - (i === 1 ? 4 * settings.sag * k * t * (1 - t) : 0));
      for (let j = 0; j < 20; j++) rod(p(j / 20), p((j + 1) / 20), radius, color, out, 5);
      for (let j = start; j < out.length; j += 12) {
        out[j + 6] = cross ? 15 : 14;
        out[j + 7] = C(Math.round(((out[j + axis] - a[axis]) / (b[axis] - a[axis])) * 20) / 20, 0, 1);
        out[j + 8] = id;
      }
    }
    yield* uploadAsync(wire, out);
  }
  yield* makeWires();
  if (shouldYield()) yield;
  const fc = canvas(1024, 512),
    fg = fc.getContext('2d');
  let fabricTex, envTex;
  function fabric() {
    let stars = false;
    fg.fillStyle = stars ? '#1641CF' : PINK;
    fg.fillRect(0, 0, 1024, 512);
    if (!stars) {
      for (let i = 0; i < 12; i++) {
        fg.fillStyle = i % 2 ? CREAM : PINK;
        fg.fillRect((i * 1024) / 12, 0, 1024 / 12, 512);
      }
    } else {
      fg.strokeStyle = '#102354';
      fg.lineWidth = 3;
      for (let j = -2; j < 17; j++) {
        fg.beginPath();
        for (let x = 0; x <= 1024; x += 8) {
          let y = j * 35 + 15 * Math.sin(x * 0.021 + j * 0.7);
          x === 0 ? fg.moveTo(x, y) : fg.lineTo(x, y);
        }
        fg.stroke();
      }
      let old = seed;
      seed = 792;
      for (let i = 0; i < 110; i++) {
        let x = random() * 1024,
          y = random() * 512,
          r = 9 + random() * 22;
        fg.beginPath();
        for (let j = 0; j < 10; j++) {
          let a = -PI / 2 + (j * PI) / 5,
            b = j % 2 ? r * 0.43 : r;
          j ? fg.lineTo(x + b * Math.cos(a), y + b * Math.sin(a)) : fg.moveTo(x + b * Math.cos(a), y + b * Math.sin(a));
        }
        fg.closePath();
        fg.fillStyle = i % 3 ? '#E3A323' : '#111D48';
        fg.fill();
      }
      seed = old;
    } // Quiet woven detail and stitched seams, not shiny plastic.
    fg.save();
    fg.globalAlpha = 0.075;
    for (let y = 0; y < 512; y += 3) {
      fg.fillStyle = y % 6 ? '#382829' : '#fff0dd';
      fg.fillRect(0, y, 1024, 1);
    }
    fg.globalAlpha = 0.12;
    if (!stars)
      for (let i = 1; i < 12; i++) {
        let x = (i * 1024) / 12;
        fg.fillStyle = '#452e30';
        fg.fillRect(x - 1, 0, 2, 512);
        fg.fillStyle = '#fff0db';
        for (let y = 2; y < 512; y += 8) fg.fillRect(x + 2, y, 1, 4);
      }
    fg.fillStyle = '#5e4144';
    fg.fillRect(0, 8, 1024, 3);
    fg.fillRect(0, 500, 1024, 3);
    fg.restore();
    fabricTex = texture(fc, fabricTex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    let c = canvas(2048, 256),
      g = c.getContext('2d');
    g.fillStyle = '#101319';
    g.fillRect(0, 0, 2048, 256);
    function rect(s, z, y, w, h, col) {
      g.fillStyle = col;
      g.fillRect(((z - w / 2 + 28) / 176) * 2048, (s > 0 ? 128 : 0) + 128 - (y + h) * 16, (w / 176) * 2048, h * 16);
    }
    for (const h of houses) {
      if (h.isLandmark) continue;
      rect(h.side, h.z, 0, h.d, h.h, h.c);
      let V = h.veranda,
        bays = architecture.verandaBays(h.d),
        step = (h.d - 0.36) / bays;
      for (let [lo, hi] of V.two
        ? [
            [0.265, V.split - 0.1],
            [V.split + 0.12, h.h - 0.15],
          ]
        : [[0.265, h.h - 0.15]]) {
        rect(h.side, h.z, lo, h.d - 0.36, hi - lo, '#302b2a');
        let screen = V.screens.find((q) => q.low === lo);
        if (screen)
          for (const panel of screen.panels) {
            let center = (panel.left + panel.right) / 2;
            rect(h.side, center, lo, panel.right - panel.left, 0.11, h.c);
            rect(h.side, center, screen.y0, panel.right - panel.left, screen.rows * screen.ch, h.c);
            for (let row = 0; row < screen.rows; row++)
              for (let k = 0; k < panel.cols; k++)
                rect(
                  h.side,
                  panel.left + (k + 0.5) * panel.cw,
                  screen.y0 + (row + 0.29) * screen.ch,
                  panel.cw * 0.44,
                  screen.ch * 0.42,
                  '#302b2a',
                );
            rect(h.side, center, screen.y0 + screen.rows * screen.ch, panel.right - panel.left, 0.085, h.c);
          }
        for (let j = 0; j <= bays; j++) rect(h.side, h.z - h.d / 2 + 0.18 + j * step, lo, 0.24, hi - lo, h.c);
      }
      rect(h.side, h.z, h.h, h.d, 0.85, h.r);
    }
    {
      const { side, z, d, color } = cathedral;
      rect(side, z, 0, d, 3.25, '#B9B5AA');
      rect(side, z, 3.25, d, 1.05, color);
      for (let y = 4.3; y < 8.2; y += .25) rect(side, z, y, 13.2 * Math.min(1, (8.35 - y) / 3.8), .27, color);
    }
    if (restitutionFm) {
      // Paint Restitution FM's pistachio wings, open-brickwork rotunda, warm ivory & cobalt fascia, and warm cream portico into the street reflection map.
      const rCeil = restitutionFm.porticoCeiling ?? 3.62;
      rect(1, restitutionFm.z, 0, restitutionFm.d, restitutionFm.h, '#B9C6A1');
      rect(1, restitutionFm.z, rCeil + 0.96, 6.2, 2.9, '#B76747');
      for (let row = 0; row < 7; row++)
        for (let k = 0; k < 14; k++)
          rect(1, restitutionFm.z - 2.65 + (k + 0.5) * 0.38, rCeil + 1.08 + (row + 0.3) * 0.39, 0.16, 0.17, '#593326');
      rect(1, restitutionFm.z, rCeil + 0.24, 6.4, 0.72, '#E9E2CF');
      rect(1, restitutionFm.z, rCeil, 6.4, 0.24, '#294D91');
      rect(1, restitutionFm.z, 0.62, 6.0, rCeil - 0.62, '#DAD4B8');
    }
    for (const s of stalls) {
      g.drawImage(
        fc,
        ((s.z - s.w * 0.55 + 28) / 176) * 2048,
        (s.side > 0 ? 128 : 0) + 128 - (3.75 - s.damage * 0.4) * 16,
        ((s.w * 1.1) / 176) * 2048,
        14 + s.damage * 7,
      );
    }
    gl.activeTexture(gl.TEXTURE1);
    envTex = texture(c, envTex);
    gl.activeTexture(gl.TEXTURE0);
  }
  fabric();
  if (shouldYield()) yield;
  let aw = [];
  // Per-vertex stiffness and loose-edge weights. A tear is a physical opening in the mesh,
  // not an opaque dark patch; continuous flutter is limited to the unsupported cloth.
  function clothFace(vertices, id, material) {
    let start = aw.length;
    face(
      vertices.map((v) => v.p),
      [id, 0, 0],
      material,
      vertices.map((v) => v.uv),
      aw,
    );
    for (let i = start; i < aw.length; i += 12) {
      let v = vertices.find((v) => v.p.every((p, k) => p === aw[i + k]));
      if (v) {
        aw[i + 4] = v.flex;
        aw[i + 5] = v.loose;
      }
    }
  }
  for (const s of stalls) {
    if (shouldYield()) yield;
    let id = s.windId,
      N = 8,
      M = 32;
    const roof = (a, u) => {
      let cut = canopyCut(s, u),
        t = cut + (1 - cut) * a;
      let loose = cut > 0 ? Math.min(1, cut * 7) * Math.pow(1 - a, 9) : 0;
      let flex = Math.sin(Math.PI * a) * Math.sin(Math.PI * u);
      return { p: canopyPoint(s, t, u), uv: [u, t], flex, loose };
    };
    for (let j = 0; j < N; j++)
      for (let k = 0; k < M; k++) {
        let a = j / N,
          b = (j + 1) / N,
          u = k / M,
          v = (k + 1) / M;
        clothFace([roof(a, u), roof(a, v), roof(b, v), roof(b, u)], id, 15);
      }
    const hem = (u, depth) => {
      let cut = canopyCut(s, u),
        p = canopyPoint(s, cut, u),
        isTorn = cut > 0.002,
        fray = 0.5 + 0.5 * Math.sin(u * 177 + id * 9);
      let length = isTorn
        ? 0.085 + 0.25 * fray * fray
        : s.kind === 'intact'
          ? 0.14
          : 0.105 + 0.075 * Math.abs(Math.sin(u * 12 * Math.PI));
      length *= s.hemScale;
      if (s.kind === 'collapsed') length *= 1.24;
      p[1] -= depth * length;
      p[0] += s.side * depth * (isTorn ? 0.035 * Math.sin(u * 110) : 0);
      return {
        p,
        uv: [u, cut + depth * 0.1],
        flex: depth * Math.sin(Math.PI * u),
        loose: isTorn ? Math.min(1, cut * 7) : 0,
      };
    };
    for (let j = 0; j < 48; j++) {
      let u = j / 48,
        v = (j + 1) / 48;
      clothFace([hem(u, 0), hem(v, 0), hem(v, 0.5), hem(u, 0.5)], id, 16);
      clothFace([hem(u, 0.5), hem(v, 0.5), hem(v, 1), hem(u, 1)], id, 16);
    }
    s.roofBoxes = [];
    for (let j = 0; j < 5; j++)
      for (let k = 0; k < 12; k++) {
        let a = j / 5,
          b = (j + 1) / 5,
          u = k / 12,
          v = (k + 1) / 12;
        let pts = [roof(a, u).p, roof(a, v).p, roof(b, u).p, roof(b, v).p, roof((a + b) / 2, (u + v) / 2).p];
        s.roofBoxes.push(canopyBounds(pts, s.tear ? 0.16 : 0.09));
      }
  }
  yield* uploadAsync(awning, aw);
  if (shouldYield()) yield;
  // Rounded surface mesh tools: geometry, not painted silhouettes.
  const CANVAS = 22;
  function* smoothVehicle(d, smoothGlass = false) {
    const groups = new Map();
    const len = d.length;
    for (let i = 0; i < len; i += 12) {
      if ((i & 49151) === 0 && shouldYield()) yield;
      const m = d[i + 6];
      if (m !== 4 && m !== 6 && m !== 7 && m !== 8 && m !== 15 && m !== 18 && m !== 21 && m !== CANVAS && !(smoothGlass && m === 5)) continue;
      const key = `${Math.round(d[i] * 100000)},${Math.round(d[i + 1] * 100000)},${Math.round(d[i + 2] * 100000)}:${m}`;
      let a = groups.get(key);
      if (!a) {
        a = [];
        groups.set(key, a);
      }
      a.push(i);
    }
    if (shouldYield()) yield;
    const old = new Float64Array(len);
    for (let i = 0; i < len; i++) old[i] = d[i];
    let processed = 0;
    for (const a of groups.values()) {
      if ((++processed & 511) === 0 && shouldYield()) yield;
      const count = a.length;
      for (let ai = 0; ai < count; ai++) {
        const i = a[ai];
        const nx = old[i + 9], ny = old[i + 10], nz = old[i + 11];
        let sx = 0, sy = 0, sz = 0;
        for (let aj = 0; aj < count; aj++) {
          const j = a[aj];
          const qx = old[j + 9], qy = old[j + 10], qz = old[j + 11];
          if (nx * qx + ny * qy + nz * qz > 0.65) {
            sx += qx;
            sy += qy;
            sz += qz;
          }
        }
        const l = Math.hypot(sx, sy, sz) || 1;
        d[i + 9] = sx / l;
        d[i + 10] = sy / l;
        d[i + 11] = sz / l;
      }
    }
    return d;
  }
  function roundedBox(x, y, z, w, h, d, r, c, m = 0) {
    let center = [x, y + h / 2, z],
      half = [w / 2, h / 2, d / 2];
    r = Math.min(r, ...half);
    let inner = half.map((v) => v - r);
    const map = (p) => {
      let b = p.map((v, i) => C(v, -inner[i], inner[i])),
        q = p.map((v, i) => v - b[i]),
        l = Math.hypot(...q) || 1;
      return b.map((v, i) => v + (r * q[i]) / l + center[i]);
    };
    for (let k = 0; k < 3; k++)
      for (let side of [-1, 1]) {
        let a = (k + 1) % 3,
          b = (k + 2) % 3;
        let cuts = (i) => [-half[i], -inner[i] - r * 0.707, -inner[i], inner[i], inner[i] + r * 0.707, half[i]];
        let u = cuts(a),
          v = cuts(b);
        const P = (i, j) => {
          let p = [0, 0, 0];
          p[k] = side * half[k];
          p[a] = u[i];
          p[b] = v[j];
          return map(p);
        };
        for (let i = 0; i < 5; i++)
          for (let j = 0; j < 5; j++) face([P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], c, m);
      }
  }
  function trimPath(points, r, c) {
    for (let i = 1; i < points.length; i++) rod(points[i - 1], points[i], r, c, data, 8);
  }
  function windowTrim(points, r = 0.016) {
    trimPath([...points, points[0]], r, '#171b1c');
  }
  // Small round side mirrors: a domed shell in the vehicle's own paint, a chrome rim and slightly convex glass.
  // Built apart from the bodywork so its curves never bend them and its roof outline never
  // includes them.
  const MIRROR_YAW = 0.16;
  const SIDE_MIRRORS = {
    bus: { x: 1.03, y: 1.5, z: -1.57, radius: 0.135, depth: 0.078, neck: [[0.885, 1.485, -1.635], [0.95, 1.49, -1.652], [1.03, 1.5, -1.635]] },
    keke: { x: 0.66, y: 1.56, z: -0.88, radius: 0.105, depth: 0.064, neck: [[0.495, 1.5, -0.8], [0.57, 1.525, -0.885], [0.66, 1.56, -0.93]] },
  };
  // A short polished stub from body to mirror, with a small flared foot.
  function chromeNeck(points, out) {
    const spans = points.length - 1, steps = spans * 5, sides = 12, plain = Array(4).fill([0.5, 0.5]);
    const along = t => {
      const i = Math.min(spans - 1, Math.floor(t * spans)), f = t * spans - i;
      const [a, b, c, d] = [-1, 0, 1, 2].map(n => points[C(i + n, 0, spans)]);
      return b.map((v, n) => v + 0.5 * f * (c[n] - a[n] + f * (2 * a[n] - 5 * v + 4 * c[n] - d[n] + f * (3 * (v - c[n]) + d[n] - a[n]))));
    };
    const thickness = t => 0.0095 + 0.0125 * Math.exp(-Math.max(0, t - 0.2) * 14);
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const unit = v => { const l = Math.hypot(...v) || 1; return v.map(n => n / l); };
    let side = [0, 0, 1], last = null;
    for (let k = 0; k <= steps; k++) {
      const t = k / steps, p = along(t), before = along(Math.max(0, t - 0.01)), after = along(Math.min(1, t + 0.01));
      const way = unit(after.map((v, n) => v - before[n]));
      const up = unit(cross(way, side));
      side = unit(cross(up, way));
      const r = thickness(t), ring = Array.from({ length: sides }, (_, i) => {
        const a = i * 2 * PI / sides;
        return p.map((v, n) => v + r * (side[n] * Math.cos(a) + up[n] * Math.sin(a)));
      });
      if (last) for (let i = 0; i < sides; i++) {
        const j = (i + 1) % sides;
        face([last[i], last[j], ring[j], ring[i]], CHROME, 21, plain, out);
      }
      last = ring;
    }
  }
  function* sideMirrors(type, paint) {
    const out = [], count = 24, { x, y, z, radius, depth, neck } = SIDE_MIRRORS[type];
    for (const s of [-1, 1]) {
      const yaw = -s * MIRROR_YAW;
      const at = (a, b, c) => [s * x + a * Math.cos(yaw) + c * Math.sin(yaw), y + b, z - a * Math.sin(yaw) + c * Math.cos(yaw)];
      const spot = (r, i) => [r * radius * Math.cos(i * 2 * PI / count), r * radius * Math.sin(i * 2 * PI / count)];
      // Each profile runs outward or inward as [radius, depth] fractions.
      const turn = (profile, color, material, uv = null) => {
        for (let k = 1; k < profile.length; k++) for (let i = 0; i < count; i++) {
          const [[r0, c0], [r1, c1]] = [profile[k - 1], profile[k]];
          const cells = r0 ? [[r0, c0, i], [r0, c0, i + 1], [r1, c1, i + 1], [r1, c1, i]] : [[0, c0, 0], [r1, c1, i + 1], [r1, c1, i]];
          if (r0 < r1 && c1 > 0) cells.reverse();
          face(cells.map(([r, c, n]) => at(...spot(r, n), c * depth)), color, material, uv && cells.map(([r, , n]) => uv(...spot(r, n))), out);
        }
      };
      const plain = () => [0.5, 0.5];
      turn([[0, -1], [0.42, -0.92], [0.78, -0.66], [0.98, -0.24], [1, 0]], paint, 4);
      turn([[1, 0], [0.97, 0.16], [0.89, 0.16]], CHROME, 21, plain);
      turn([[0.89, 0.16], [0.89, 0.09]], '#9ea8ab', 6);
      // Texture coordinates above one mark the glass as the part that can show Venus.
      turn([[0, 0.145], [0.46, 0.128], [0.886, 0.09]], '#e2e8ec', 21,
        (a, b) => [1.5 + a / radius / 1.8, 1.5 + b / radius / 1.8]);
      chromeNeck(neck.map(([a, b, c]) => [s * a, b, c]), out);
    }
    return yield* smoothVehicle(out);
  }
  function* wheel(x, y, z, r) {
    let save = data;
    data = [];
    const width = r * 0.63, segments = 32;
    // Bead, bulging sidewall, rounded shoulder, then a tread with two grooves cut into it.
    const half = [[0.46, 0.69], [0.5, 0.77], [0.5, 0.86], [0.465, 0.935], [0.4, 0.98]];
    const tread = [[-0.27, 0.995], [-0.245, 0.965], [-0.205, 0.965], [-0.18, 1], [0.18, 1], [0.205, 0.965], [0.245, 0.965], [0.27, 0.995]];
    const sections = [...half.map(([a, b]) => [-a, b]), ...tread, ...half.reverse()];
    const P = (a, b, t) => [x + a * width, y + Math.cos(t) * b * r, z + Math.sin(t) * b * r];
    for (let j = 0; j < sections.length - 1; j++) {
      const a = sections[j], b = sections[j + 1], groove = a[1] < 0.98 && b[1] < 0.98 && Math.abs(a[0]) < 0.3;
      const shoulder = Math.abs(a[0] + b[0]) > 0.6 && Math.abs(a[0] + b[0]) < 0.9;
      for (let i = 0; i < segments; i++) {
        const t = (i * 2 * PI) / segments, u = ((i + 1) * 2 * PI) / segments;
        const color = groove ? '#0b0c0c' : shoulder && i % 2 ? '#121313' : Math.abs(a[0]) < 0.3 ? '#262728' : '#1c1e1e';
        face([P(...a, t), P(...a, u), P(...b, u), P(...b, t)], color, 7);
      }
    }
    for (const side of [-1, 1]) {
      function ring(ra, rb, a, b, k, m) {
        for (let i = 0; i < segments; i++) {
          let t = (i * 2 * PI) / segments,
            u = ((i + 1) * 2 * PI) / segments,
            Q = (rr, xx, t) => [x + side * xx * width, y + rr * r * Math.cos(t), z + rr * r * Math.sin(t)];
          face([Q(ra, a, t), Q(ra, a, u), Q(rb, b, u), Q(rb, b, t)], k, m);
        }
      }
      ring(0.8, 0.785, 0.503, 0.503, '#2f3231', 7);
      ring(0.69, 0.61, 0.465, 0.5, '#101416', 7);
      ring(0.61, 0.55, 0.5, 0.515, '#7c807c', 6);
      ring(0.55, 0.45, 0.515, 0.43, '#555b59', 6);
      ring(0.45, 0.16, 0.43, 0.48, '#676b67', 6);
      rod([x + side * 0.49 * width, y, z], [x + side * 0.57 * width, y, z], r * 0.15, '#343a39', data, 20);
      for (let i = 0; i < 8; i++) {
        let a = (i * 2 * PI) / 8,
          yy = y + Math.cos(a) * r * 0.35,
          zz = z + Math.sin(a) * r * 0.35;
        rod([x + side * 0.432 * width, yy, zz], [x + side * 0.445 * width, yy, zz], r * 0.075, '#141819', data, 10);
      }
      for (let i = 0; i < 5; i++) {
        let a = (i * 2 * PI) / 5,
          yy = y + Math.cos(a) * r * 0.2,
          zz = z + Math.sin(a) * r * 0.2;
        rod([x + side * 0.485 * width, yy, zz], [x + side * 0.55 * width, yy, zz], r * 0.033, '#b3b4ad', data, 6);
      }
    }
    let m = mesh(yield* smoothVehicle(data));
    data = save;
    if (shouldYield()) yield;
    return { m, p: [x, y, z], r };
  }
  // Baked from the finished models, so seats and contacts follow the bodywork that is drawn.
  const vehicleProfiles = {};
  const bw = [],
    kw = [
      yield* wheel(0, 0.31, -0.84, 0.3),
      yield* wheel(-0.61, 0.32, 0.55, 0.31),
      yield* wheel(0.61, 0.32, 0.55, 0.31),
    ];
  for (const s of [-1, 1]) for (const z of [-1.22, 1.23]) bw.push(yield* wheel(s * 0.8, 0.39, z, 0.38));
  // Subdivide curved body panels and gently round vehicle ends. All attached trim follows the same deformation.
  // Each body's plan corners: half width, corner radius and how far the ends reach at a given height.
  const bodyCorners = {
    bus: { half: 0.93, radius: 0.15, front: y => y < 0.94 ? 1.92 + (y - 0.4) * 0.185 : y < 1.24 ? 2.02 - (y - 0.94) / 3 : 1.92 - (Math.min(y, 2.03) - 1.24) * 0.7595, rear: 1.91 },
    keke: { half: 0.6, radius: 0.11, front: null, rear: 1.01 },
  };
  const cornerDepth = (corner, y, z) => z < 0
    ? (corner.front ? -z - corner.front(y) + corner.radius : -1) : z - corner.rear + corner.radius;
  // Bend a square corner into a quarter circle, carrying lamps, bumpers and trim round with it.
  function roundCorner(corner, x, y, z, out) {
    const across = Math.abs(x) - corner.half + corner.radius, along = cornerDepth(corner, y, z);
    if (across > 0 && along > 0) {
      const pull = Math.max(across, along) / Math.hypot(across, along) - 1;
      x += Math.sign(x) * across * pull;
      z += Math.sign(z) * along * pull;
    }
    out[0] = x;
    out[1] = z;
    return out;
  }
  const append = (list, extra) => { for (const value of extra) list.push(value); };
  const cornerScratch = [0, 0];
  function vehicleWarp([x, y, z], type) {
    [x, z] = roundCorner(bodyCorners[type], x, y, z, cornerScratch);
    if (type === 'bus') {
      let end = C((Math.abs(z) - 1.32) / 0.7, 0, 1),
        edge = C((Math.abs(x) - 0.73) / 0.23, 0, 1),
        mid = C((y - 0.42) / 1.45, 0, 1);
      let skin = 0.01 * Math.sin(z * 3.9 + y * 5.1) * (1 - 0.45 * edge) * mid * (1 - 0.32 * end),
        shoulder = 0.006 * Math.sin((z + 1.4) * 7.2) * C((y - 1.05) / 0.8, 0, 1) * (1 - end);
      return [
        x * (1 - 0.055 * end * end - 0.065 * C((y - 1.3) / 0.88, 0, 1) ** 1.6) +
          Math.sign(x) * (0.025 * Math.sin(C((y - 0.4) / 1.7, 0, 1) * PI) * (1 - end) + skin + shoulder),
        y + 0.004 * Math.sin(x * 4.6 + z * 3.2) * edge * mid * (1 - end),
        z -
          Math.sign(z) * 0.095 * end * edge * edge +
          0.007 * Math.sin(x * 6.1 + y * 2.7) * (1 - end) * (0.35 + 0.65 * edge),
      ];
    }
    let end = C((-z - 0.42) / 0.76, 0, 1),
      edge = C(Math.abs(x) / 0.64, 0, 1),
      mid = C((y - 0.36) / 1.35, 0, 1);
    let skin = 0.008 * Math.sin(z * 6.3 + y * 4.8) * (1 - 0.35 * edge) * mid;
    return [
      x * (1 - 0.04 * end) + Math.sign(x) * skin,
      y + 0.004 * Math.sin(x * 5.4 + z * 2.9) * mid * (1 - end),
      z + 0.1 * end * edge * edge + 0.006 * Math.sin(x * 5.5 + y * 2.4) * (1 - end) * (0.4 + 0.6 * edge),
    ];
  }
  function* curvedBody(d, type) {
    const out = [];
    const isBus = type === 'bus';
    const isKeke = type === 'keke';
    const triPts = [
      [0, 0, 0],
      [0, 0, 0],
      [0, 0, 0],
    ];
    const triUvs = [
      [0, 0],
      [0, 0],
      [0, 0],
    ];
    const col = [0, 0, 0];
    const corner = bodyCorners[type];
    // Extra cuts where a panel turns a corner, so the curve is smooth without subdividing whole panels.
    const cornerCuts = [0, 0.36, 0.7].flatMap(step => {
      const at = step * corner.radius;
      return [1, -1].flatMap(side => [
        (p) => side * p[0] - corner.half + corner.radius - at,
        ...(side < 0 && !corner.front ? [] : [(p) => side * p[2] - (side < 0 ? corner.front(p[1]) : corner.rear) + corner.radius - at]),
      ]);
    });
    const turnsCorner = (points) => {
      let across = -1, front = -1, rear = -1;
      for (const [x, y, z] of points) {
        across = Math.max(across, Math.abs(x) - corner.half + corner.radius);
        if (z < 0) front = Math.max(front, cornerDepth(corner, y, z));
        else rear = Math.max(rear, cornerDepth(corner, y, z));
      }
      if (across <= 0 || (front <= 0 && rear <= 0)) return false;
      return [0, 1, 2].some(k => Math.max(...points.map(p => p[k])) - Math.min(...points.map(p => p[k])) > 0.09);
    };
    const splitAtCorners = (triangle) => {
      let pieces = [triangle];
      for (const cut of cornerCuts) {
        const next = [];
        for (const piece of pieces) {
          const d = piece.map(cut);
          if (d.every(v => v > -1e-5) || d.every(v => v < 1e-5)) { next.push(piece); continue; }
          const inside = [], outside = [];
          piece.forEach((p, i) => {
            const j = (i + 1) % piece.length, q = piece[j];
            if (d[i] > -1e-5) inside.push(p);
            if (d[i] < 1e-5) outside.push(p);
            if (Math.min(d[i], d[j]) < -1e-5 && Math.max(d[i], d[j]) > 1e-5) {
              const t = d[i] / (d[i] - d[j]), m = p.map((v, k) => v + (q[k] - v) * t);
              inside.push(m);
              outside.push(m);
            }
          });
          if (inside.length > 2) next.push(inside);
          if (outside.length > 2) next.push(outside);
        }
        pieces = next;
      }
      return pieces;
    };
    const writeWarped = (target, x, y, z) => {
      [x, z] = roundCorner(corner, x, y, z, cornerScratch);
      if (isBus) {
        const end = C((Math.abs(z) - 1.32) / 0.7, 0, 1);
        const edge = C((Math.abs(x) - 0.73) / 0.23, 0, 1);
        const mid = C((y - 0.42) / 1.45, 0, 1);
        const skin = 0.01 * Math.sin(z * 3.9 + y * 5.1) * (1 - 0.45 * edge) * mid * (1 - 0.32 * end);
        const shoulder = 0.006 * Math.sin((z + 1.4) * 7.2) * C((y - 1.05) / 0.8, 0, 1) * (1 - end);
        target[0] =
          x * (1 - 0.055 * end * end - 0.065 * C((y - 1.3) / 0.88, 0, 1) ** 1.6) +
          Math.sign(x) * (0.025 * Math.sin(C((y - 0.4) / 1.7, 0, 1) * PI) * (1 - end) + skin + shoulder);
        target[1] = y + 0.004 * Math.sin(x * 4.6 + z * 3.2) * edge * mid * (1 - end);
        target[2] =
          z -
          Math.sign(z) * 0.095 * end * edge * edge +
          0.007 * Math.sin(x * 6.1 + y * 2.7) * (1 - end) * (0.35 + 0.65 * edge);
      } else {
        const end = C((-z - 0.42) / 0.76, 0, 1);
        const edge = C(Math.abs(x) / 0.64, 0, 1);
        const mid = C((y - 0.36) / 1.35, 0, 1);
        const skin = 0.008 * Math.sin(z * 6.3 + y * 4.8) * (1 - 0.35 * edge) * mid;
        target[0] = x * (1 - 0.04 * end) + Math.sign(x) * skin;
        target[1] = y + 0.004 * Math.sin(x * 5.4 + z * 2.9) * mid * (1 - end);
        target[2] =
          z + 0.1 * end * edge * edge + 0.006 * Math.sin(x * 5.5 + y * 2.4) * (1 - end) * (0.4 + 0.6 * edge);
      }
    };
    const pushSubTri = (...args) => {
      const m = args[15], points = [args.slice(0, 5), args.slice(5, 10), args.slice(10, 15)];
      if (!turnsCorner(points)) { pushWarped(...args); return; }
      for (const piece of splitAtCorners(points))
        for (let i = 1; i < piece.length - 1; i++) pushWarped(...piece[0], ...piece[i], ...piece[i + 1], m);
    };
    const pushWarped = (ax, ay, az, au, av, bx, by, bz, bu, bv, cx, cy, cz, cu, cv, m) => {
      writeWarped(triPts[0], ax, ay, az);
      writeWarped(triPts[1], bx, by, bz);
      writeWarped(triPts[2], cx, cy, cz);
      triUvs[0][0] = au; triUvs[0][1] = av;
      triUvs[1][0] = bu; triUvs[1][1] = bv;
      triUvs[2][0] = cu; triUvs[2][1] = cv;
      face(triPts, col, m, triUvs, out);
    };
    for (let i = 0, len = d.length; i < len; i += 36) {
      if ((i % 576) === 0 && shouldYield()) yield;
      const m = d[i + 6];
      // Window seals are already finely cut; only their long runs need to follow the body's curve.
      // Paint and lamp pieces that are already small need no further cutting either.
      const reach = m === 20 || m === 4 ? Math.max(...[12, 24].map(k => Math.hypot(d[i + k] - d[i], d[i + k + 1] - d[i + 1], d[i + k + 2] - d[i + 2]))) : 0;
      const n = m === 5 || (m === 19 && isKeke) || reach > (m === 4 ? 0.16 : 0.3) ? 4 : 1;
      const invN = 1 / n;
      const ax = d[i], ay = d[i + 1], az = d[i + 2];
      const bax = (d[i + 12] - ax) * invN, bay = (d[i + 13] - ay) * invN, baz = (d[i + 14] - az) * invN;
      const cax = (d[i + 24] - ax) * invN, cay = (d[i + 25] - ay) * invN, caz = (d[i + 26] - az) * invN;
      const au = d[i + 7], av = d[i + 8];
      const bau = (d[i + 19] - au) * invN, bav = (d[i + 20] - av) * invN;
      const cau = (d[i + 31] - au) * invN, cav = (d[i + 32] - av) * invN;
      col[0] = d[i + 3];
      col[1] = d[i + 4];
      col[2] = d[i + 5];
      for (let u = 0; u < n; u++) {
        for (let v = 0; v < n - u; v++) {
          const p0x = ax + bax * u + cax * v, p0y = ay + bay * u + cay * v, p0z = az + baz * u + caz * v;
          const t0u = au + bau * u + cau * v, t0v = av + bav * u + cav * v;
          const p1x = p0x + bax, p1y = p0y + bay, p1z = p0z + baz;
          const t1u = t0u + bau, t1v = t0v + bav;
          const p2x = p0x + cax, p2y = p0y + cay, p2z = p0z + caz;
          const t2u = t0u + cau, t2v = t0v + cav;
          pushSubTri(p0x, p0y, p0z, t0u, t0v, p1x, p1y, p1z, t1u, t1v, p2x, p2y, p2z, t2u, t2v, m);
          if (u + v < n - 1) {
            const p3x = p1x + cax, p3y = p1y + cay, p3z = p1z + caz;
            const t3u = t1u + cau, t3v = t1v + cav;
            pushSubTri(p1x, p1y, p1z, t1u, t1v, p3x, p3y, p3z, t3u, t3v, p2x, p2y, p2z, t2u, t2v, m);
          }
        }
      }
    }
    for (let i = 6, len = out.length; i < len; i += 12) if (out[i] === 20) out[i] = 7;
    return yield* smoothVehicle(out, isBus);
  }
  // Sculpted lamps. A raised chrome bezel rolls into a silver bowl that holds a glowing outline
  // and whatever sits inside it. `at(x, y, off)` places a point on the bodywork, `off` in front of it.
  const CHROME = '#dfe5e8', SATIN = '#b4bdc2';
  function lampShell({ at, front, cx, cy, w, h, slant = 0, taper = 0, round = 3, glow, glowMaterial, rim = .02, rise = .05, bed = SATIN, bedMaterial = 6 }) {
    const count = 30, turn = front ? -1 : 1;
    const outline = (inset, off) => Array.from({ length: count }, (_, i) => {
      const a = turn * i * 2 * PI / count, c = Math.cos(a), n = Math.sin(a);
      const u = Math.sign(c) * Math.abs(c) ** (2 / round), v = Math.sign(n) * Math.abs(n) ** (2 / round);
      const x = u * (w / 2 - inset);
      return at(cx + x, cy + v * (h / 2 - inset) * (1 + taper * u) + slant * x, off);
    });
    const loft = (rings, color, material, uvs = null) => {
      for (let k = 1; k < rings.length; k++) for (let i = 0; i < count; i++) {
        const j = (i + 1) % count;
        face([rings[k - 1][i], rings[k - 1][j], rings[k][j], rings[k][i]], color, material, uvs);
      }
    };
    loft([outline(-.004, 0), outline(0, rise * .72), outline(rim * .45, rise), outline(rim, rise * .62)], CHROME, 21);
    const inner = rim + .012, tube = .011, floor = rise * .22;
    loft([outline(rim, rise * .62), outline(inner, floor)], SATIN, 6);
    // The light guide: evenly lit all the way round, so it reads as a drawn line of light.
    const lit = Array(4).fill([.5, .525]);
    loft([outline(inner, floor), outline(inner + tube * .3, rise * .55), outline(inner + tube, rise * .55), outline(inner + tube * 1.3, floor)], glow, glowMaterial, lit);
    const edge = outline(inner + tube * 1.3, floor), middle = at(cx, cy, floor);
    for (let i = 0; i < count; i++) face([middle, edge[i], edge[(i + 1) % count]], bed, bedMaterial);
  }
  // A projector lens: a chrome collar around a domed glass eye.
  function lampEye(at, front, x, y, radius, base, color, material) {
    const count = 16, turn = front ? -1 : 1;
    const ring = (r, off) => Array.from({ length: count }, (_, i) => {
      const a = turn * i * 2 * PI / count;
      return at(x + r * Math.cos(a), y + r * Math.sin(a), off);
    });
    const collar = [ring(radius * 1.26, base), ring(radius * 1.14, base + .024), ring(radius, base + .014)];
    const dome = [[1, .014], [.8, .023], [.45, .031]].map(([k, off]) => [k, ring(radius * k, base + off)]);
    const uv = (k, i) => [.5 + .5 * k * Math.cos(i * 2 * PI / count), .5 + .5 * k * Math.sin(i * 2 * PI / count)];
    for (let i = 0; i < count; i++) {
      const j = (i + 1) % count;
      for (let k = 1; k < collar.length; k++) face([collar[k - 1][i], collar[k - 1][j], collar[k][j], collar[k][i]], CHROME, 21);
      for (let k = 1; k < dome.length; k++) {
        const [a, outer] = dome[k - 1], [b, inner] = dome[k];
        face([outer[i], outer[j], inner[j], inner[i]], color, material, [uv(a, i), uv(a, j), uv(b, j), uv(b, i)]);
      }
      const [k, last] = dome.at(-1);
      face([at(x, y, base + .034), last[i], last[j]], color, material, [[.5, .5], uv(k, i), uv(k, j)]);
    }
  }
  // UV-mapped acrylic lens block so the rear lens face gets optical Fresnel ribs & filament falloff.
  function rearLensBox(x, y, z, w, h, d, c, m = 2) {
    const a = x - w / 2,
      b = x + w / 2,
      f = z - d / 2,
      g = z + d / 2,
      t = y + h,
      p = [
        [a, y, f],
        [b, y, f],
        [b, t, f],
        [a, t, f],
        [a, y, g],
        [b, y, g],
        [b, t, g],
        [a, t, g],
      ],
      rimX = [
        [0.14, 0.5],
        [0.14, 0.5],
        [0.14, 0.5],
        [0.14, 0.5],
      ],
      rimY = [
        [0.5, 0.14],
        [0.5, 0.14],
        [0.5, 0.14],
        [0.5, 0.14],
      ];
    [
      [[0, 1, 2, 3], 0.72, rimY],
      [[5, 4, 7, 6], 1.0, UV],
      [[4, 0, 3, 7], 0.88, rimX],
      [[1, 5, 6, 2], 0.88, rimX],
      [[3, 2, 6, 7], 0.96, rimY],
      [[4, 5, 1, 0], 0.72, rimY],
    ].forEach(([q, k, uv]) => face(q.map((j) => p[j]), shade(c, k), m, uv));
  }
  // Glass sits within a continuous molded rubber gasket, not on top of the paint.
  // A small overlapping flange covers tessellation seams at the original opening.
  // How far a bus pane sits behind the bodywork. The rear lettering is laid just outside it.
  const BUS_GLASS_RECESS = 0.01;
  function fittedBusWindow(p, outward) {
    const norm = (v) => {
        let l = Math.hypot(...v) || 1;
        return v.map((x) => x / l);
      },
      sub = (a, b) => a.map((x, k) => x - b[k]);
    const e = sub(p[1], p[0]),
      f = sub(p[3], p[0]);
    let n = norm([e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]);
    if (n.reduce((a, x, k) => a + x * outward[k], 0) < 0) n = n.map((x) => -x);
    const w = (Math.hypot(...e) + Math.hypot(...sub(p[2], p[3]))) / 2,
      h = (Math.hypot(...f) + Math.hypot(...sub(p[2], p[1]))) / 2;
    const uv = [];
    let cuts = [0, 0.035, 0.075, 0.14, 0.25, 0.5, 0.75, 0.86, 0.925, 0.965];
    for (let edge = 0; edge < 4; edge++)
      for (const t of cuts)
        uv.push(
          [
            [t, 0],
            [1, t],
            [1 - t, 1],
            [0, 1 - t],
          ][edge],
        );
    function point(u, v, depth) {
      return p[0].map(
        (x, k) =>
          x * (1 - u) * (1 - v) + p[1][k] * u * (1 - v) + p[2][k] * u * v + p[3][k] * (1 - u) * v + n[k] * depth,
      );
    }
    function rim(inset, radius, depth) {
      const W = w / 2 - inset,
        H = h / 2 - inset,
        R = Math.min(radius, W * 0.4, H * 0.4);
      return uv.map(([u, v]) => {
        let x = (u * 2 - 1) * W,
          y = (v * 2 - 1) * H;
        if (R > 0) {
          let a = C(x, -W + R, W - R),
            b = C(y, -H + R, H - R),
            dx = x - a,
            dy = y - b,
            l = Math.hypot(dx, dy);
          if (l > R) {
            x = a + (dx * R) / l;
            y = b + (dy * R) / l;
          }
        }
        return point(0.5 + x / w, 0.5 + y / h, depth);
      });
    }
    // Outer lip wraps the painted opening; inside lip tapers down to the recessed pane.
    const rings = [rim(-0.002, 0, 0.0015), rim(0.002, 0.016, 0.004), rim(0.006, 0.02, 0.001), rim(0.011, 0.024, -BUS_GLASS_RECESS)];
    const colors = ['#2a2e2e', '#212525', '#171b1b'];
    for (let r = 0; r < 3; r++)
      for (let i = 0; i < uv.length; i++) {
        let j = (i + 1) % uv.length;
        face([rings[r][i], rings[r][j], rings[r + 1][j], rings[r + 1][i]], colors[r], 20);
      }
    const inner = rings[3],
      mid = point(0.5, 0.5, -BUS_GLASS_RECESS);
    for (let i = 0; i < inner.length; i++) face([mid, inner[i], inner[(i + 1) % inner.length]], DARK, 5);
  }
  // The number plates: a steel holder on the bodywork, the plate on that, and a slotted screw
  // through each corner. Only the plate itself differs between vehicles.
  const REAR_PLATES = {
    bus: { width: 0.43, y: 0.66, z: 1.926, body: 1.908 },
    keke: { width: 0.36, y: 0.63, z: 1.032, body: 1.006 },
  };
  function plateHolder(type) {
    const { width, y, z, body } = REAR_PLATES[type], height = width / IGUN_PLATE_ASPECT;
    box(0, y - height / 2 - 0.002, (body + z - 0.002) / 2, width + 0.004, height + 0.004, z - 0.002 - body, '#8b9090', 6);
    const r = width * 0.021, dome = r * 0.55;
    IGUN_PLATE_SCREWS.forEach(([u, v], n) => {
      const cx = (0.5 - u) * width, cy = y + (0.5 - v) * height;
      const ring = (size, lift) => Array.from({ length: 8 }, (_, i) =>
        [cx + Math.cos(i * PI / 4) * size, cy + Math.sin(i * PI / 4) * size, z + lift]);
      const foot = ring(r, 0.0005), top = ring(r * 0.66, dome);
      for (let i = 0; i < 8; i++) face([foot[i], foot[(i + 1) % 8], top[(i + 1) % 8], top[i]], '#7d8181', 6);
      face(top, '#a3a7a6', 6);
      const turn = 0.5 + n * 1.3, c = Math.cos(turn), s = Math.sin(turn), slot = (a, b) =>
        [cx + r * (a * c - b * s), cy + r * (a * s + b * c), z + dome + 0.0006];
      face([slot(-0.6, -0.13), slot(0.6, -0.13), slot(0.6, 0.13), slot(-0.6, 0.13)], '#1d1f1f', 7);
    });
  }
  // Bake exterior fittings into the shared body meshes, including their existing warp.
  const wornSteel = '#666a60', darkSteel = '#343b37', treadRubber = '#282b28';
  function hardwarePath(points, radius, color = wornSteel) {
    for (let i = 1; i < points.length; i++) rod(points[i - 1], points[i], radius, color, data, 6);
  }
  function sideGrip(x, y, z, rise, run, offset) {
    const a = [x, y, z], b = [x, y + rise, z + run];
    hardwarePath([a, [x + offset, y + rise * .12, z + run * .12],
      [x + offset, y + rise * .88, z + run * .88], b], .0125);
    for (const [px, py, pz] of [a, b]) box(px, py - .014, pz, .018, .028, .028, wornSteel, 7);
  }
  function entryTread(x, y, z, width, length) {
    box(x, y + .026, z, width, .032, length, darkSteel, 7);
    box(x, y + .058, z, width * .9, .01, length * .94, treadRubber, 7);
    for (let row = -1; row <= 1; row++) {
      box(x, y + .068, z + row * length * .25, width * .84, .009, .017, wornSteel, 6);
    }
  }
  // A whole exhaust: engine pipe, silencer, and a tailpipe strapped up under the body.
  // The last point is the open end, tucked in under the bumper.
  function exhaustSystem(front, silencer, tail, radius, straps) {
    const pipe = '#4b463c', can = '#565044';
    const { from, to, size } = silencer, along = t => from.map((n, i) => n + (to[i] - n) * t);
    hardwarePath([...front, from], radius, pipe);
    rod(along(.06), along(.94), size, can, data, 10);
    for (const [a, b] of [[.03, .07], [.93, .97]]) rod(along(a), along(b), size * 1.08, shade(can, .72), data, 10);
    // Stop short of the end, which stays open.
    const [endX, endY, endZ] = tail.at(-1);
    hardwarePath([to, ...tail.slice(0, -1), [endX, endY, endZ - .09]], radius * .98, pipe);
    // Cover the joints so the bends read as one tube.
    for (const p of tail.slice(0, -1)) rod([p[0], p[1], p[2] - radius * .5], [p[0], p[1], p[2] + radius * .5], radius * 1.06, pipe, data, 8);
    for (const [x, y, z, r, top] of straps) {
      rod([x, y, z - .014], [x, y, z + .014], r * 1.2, darkSteel, data, 8);
      for (const s of [-1, 1]) box(x + s * r * 1.1, y, z, .01, top - y, .028, darkSteel, 7);
    }
    tailpipe(...tail.at(-1), radius);
  }
  function tailpipe(x, y, z, radius) {
    const ring = (r, depth, i) => [
      x + Math.cos(i * PI / 4) * r, y + Math.sin(i * PI / 4) * r, z + depth,
    ];
    for (let i = 0; i < 8; i++) {
      const j = i + 1, outer = radius, inner = radius * .72;
      face([ring(outer, -.29, i), ring(outer, -.29, j), ring(outer, 0, j), ring(outer, 0, i)], '#47443b', 7);
      face([ring(outer, 0, i), ring(outer, 0, j), ring(inner, 0, j), ring(inner, 0, i)], '#726b59', 7);
      face([ring(inner, 0, i), ring(inner, 0, j), ring(inner, -.065, j), ring(inner, -.065, i)], '#292523');
    }
    face(Array.from({ length: 8 }, (_, i) => ring(radius * .72, -.065, i)), '#171715');
  }
  function wheelLip(side, x, y, z, radius, width, paint) {
    const point = (i, inset, r) => {
      const angle = PI * i / 20;
      return [side * (x - inset), y + r * Math.sin(angle), z + r * Math.cos(angle)];
    };
    for (let i = 0; i < 20; i++) {
      const j = i + 1;
      face([point(i, 0, radius), point(j, 0, radius), point(j, 0, radius + .034), point(i, 0, radius + .034)], paint, 7);
      face([point(i, 0, radius), point(i, width, radius), point(j, width, radius), point(j, 0, radius)], treadRubber, 7);
    }
  }
  // Cabin furniture. Everything stands on, or is bolted to, the bodywork.
  const cabinTrim = '#6d6656', cabinFloor = '#33332f', seatVinyl = '#5a3027', seatPiping = '#a58d62', cabinBlack = '#1f2221';
  function ringTube([x, y, z], radius, tube, tilt, color, m = 7) {
    const P = (i, j) => {
      const a = i * PI / 12, b = j * PI / 3, r = radius + tube * Math.cos(b), v = r * Math.sin(a), n = tube * Math.sin(b);
      return [x + r * Math.cos(a), y + v * Math.cos(tilt) + n * Math.sin(tilt), z + v * Math.sin(tilt) - n * Math.cos(tilt)];
    };
    for (let i = 0; i < 24; i++) for (let j = 0; j < 6; j++) face([P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], color, m);
  }
  // A vinyl seat with piped panels, a raked back and, unless it sits on a box, a steel frame down to the floor.
  function cabinSeat({ x, z, width, depth, top, back, floor = null, legs = [x - width / 2 + .05, x + width / 2 - .05], vinyl = seatVinyl, panels = 3 }) {
    const pad = .095, rear = z + depth / 2;
    roundedBox(x, top - pad, z, width, pad, depth, .034, vinyl, 7);
    const start = data.length;
    roundedBox(x, top + .01, rear + .01, width, back, .085, .034, vinyl, 7);
    for (let i = 1; i < panels; i++) {
      const px = x + (i / panels - .5) * width;
      box(px, top + .045, rear - .034, .009, back - .07, .006, seatPiping);
      box(px, top - .001, z, .009, .004, depth * .86, seatPiping);
    }
    box(x, top + back * .8, rear - .034, width * .94, .009, .006, seatPiping);
    for (let i = start; i < data.length; i += 12) data[i + 2] += (data[i + 1] - top) * .16;
    if (floor === null) return;
    const y = top - pad - .012;
    for (const leg of legs) {
      const front = z - depth / 2 + .045;
      hardwarePath([[leg, floor, front], [leg, y, front], [leg, y, rear - .03], [leg, floor, rear - .03]], .014);
      hardwarePath([[leg, y, rear], [leg, top + back * .75, rear + .07 + back * .12]], .013);
      for (const foot of [front, rear - .03]) box(leg, floor, foot, .055, .008, .055, darkSteel, 7);
    }
    hardwarePath([[x - width / 2 + .05, y, z - depth / 2 + .045], [x + width / 2 - .05, y, z - depth / 2 + .045]], .013);
  }
  // The housing over a wheel, seen from inside the cabin.
  function wheelHousing(side, outer, inner, y, z, radius, floor, color) {
    const steps = 14, P = (i, x) => {
      const a = PI * i / steps;
      return [side * x, y + radius * Math.sin(a), z + radius * Math.cos(a)];
    };
    for (let i = 0; i < steps; i++) {
      face([P(i, outer), P(i + 1, outer), P(i + 1, inner), P(i, inner)], shade(color, .8), 7);
      const a = P(i, inner), b = P(i + 1, inner), low = Math.min(y, floor) - .06;
      face([a, b, [b[0], low, b[2]], [a[0], low, a[2]]], shade(color, .9), 7);
    }
  }
  // Someone at the wheel. Built in shadowed tones, since only a glimpse of him ever shows.
  function driverFigure({ x, seat, z, hands, feet, shirt }) {
    const skin = '#3a251b', trousers = '#25272b', start = data.length;
    const limb = (points, radii, color) => {
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1], b = points[i], d = b.map((n, k) => n - a[k]), l = Math.hypot(...d) || 1;
        const w = d.map(n => n / l), u0 = Math.abs(w[1]) < .9 ? [-w[2], 0, w[0]] : [1, 0, 0], ul = Math.hypot(...u0);
        const u = u0.map(n => n / ul), v = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
        const P = (p, r, j) => p.map((n, k) => n + r * (u[k] * Math.cos(j * PI / 4) + v[k] * Math.sin(j * PI / 4)));
        for (let j = 0; j < 8; j++) face([P(a, radii[i - 1], j), P(a, radii[i - 1], j + 1), P(b, radii[i], j + 1), P(b, radii[i], j)], color, 7);
      }
    };
    const ball = (c, r, color, from = 0) => {
      const P = (i, j) => {
        const a = PI * (from + (1 - from) * i / 6), b = j * PI / 5;
        return [c[0] + r[0] * Math.sin(a) * Math.cos(b), c[1] + r[1] * Math.cos(a), c[2] + r[2] * Math.sin(a) * Math.sin(b)];
      };
      for (let i = 0; i < 6; i++) for (let j = 0; j < 10; j++) face([P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], color, 7);
    };
    // Torso as stacked ovals: hips, waist, chest, shoulders, neck.
    const rings = [[0, .125, .1, 0], [.1, .12, .095, .01], [.24, .15, .105, 0], [.35, .165, .095, -.01], [.4, .11, .075, -.015], [.425, .042, .045, -.02]];
    const R = ([h, w, d, o], j) => [x + w * Math.cos(j * PI / 6), seat + h, z + o + d * Math.sin(j * PI / 6)];
    for (let i = 1; i < rings.length; i++) for (let j = 0; j < 12; j++) face([R(rings[i - 1], j), R(rings[i - 1], j + 1), R(rings[i], j + 1), R(rings[i], j)], shirt, 7);
    limb([[x, seat + .4, z - .02], [x, seat + .49, z - .03]], [.04, .038], skin);
    ball([x, seat + .56, z - .04], [.066, .088, .08], skin);
    ball([x, seat + .583, z - .035], [.073, .075, .087], '#15161a');
    for (const s of [-1, 1]) {
      const [hx, hy, hz] = hands(s), shoulder = [x + s * .15, seat + .355, z - .01];
      const elbow = [(shoulder[0] + hx) / 2 + s * .06, (shoulder[1] + hy) / 2 - .09, (shoulder[2] + hz) / 2 + .03];
      limb([shoulder, [shoulder[0] + (elbow[0] - shoulder[0]) * .7, shoulder[1] + (elbow[1] - shoulder[1]) * .7, shoulder[2] + (elbow[2] - shoulder[2]) * .7]], [.05, .046], shirt);
      limb([shoulder, elbow, [hx, hy, hz]], [.036, .032, .023], skin);
      ball([hx, hy, hz], [.03, .028, .034], skin);
      const [fx, fy, fz] = feet(s), hip = [x + s * .065, seat + .05, z], knee = [x + s * .1, seat + .075, (z + fz) / 2 - .06];
      limb([hip, knee, [fx, fy + .05, fz + .02]], [.07, .055, .038], trousers);
      roundedBox(fx, fy, fz - .03, .07, .05, .17, .02, cabinBlack, 7);
    }
    return start;
  }
  // A roof cross-section that rolls over from the gutter instead of folding.
  function roofSection(half, gutter, height, z) {
    const rise = height - gutter;
    const edge = [[1, 0], [0.985, 0.42], [0.945, 0.72], [0.86, 0.92], [0.7, 1]].map(([x, y]) => [x * half, gutter + y * rise, z]);
    return [...edge.map(([x, y]) => [-x, y, z]), ...edge.reverse()];
  }
  const BUS_ROOF_HEIGHT = 2.2;
  const BUS_FLOOR_HEIGHT = 0.465;
  // The passenger door, slid all the way back: it hangs outside the rear quarter on its track and
  // half covers the wheel. Most buses ride with it only half open, drawn forward by HALF_SHUT. Kept apart from the bodywork so nobody can stand on its top edge.
  const SLID_DOOR = { x: -1.004, inner: -.974, front: .6, back: 1.8, low: .425, waist: 1.24, sill: 1.35, head: 1.9, top: 1.985 };
  const HALF_SHUT = .6;
  // The buses' windows take the clearer of the two glass finishes.
  function busGlass(body) {
    for (let i = 6; i < body.length; i += 12) if (body[i] === 5) body[i] = 19;
    return body;
  }
  function* slidDoor(c, forward = 0) {
    data = [];
    const { x, inner, low, waist, sill, head, top } = SLID_DOOR, front = SLID_DOOR.front - forward, back = SLID_DOOR.back - forward;
    const panel = (z0, z1, y0, y1, k) => face([[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]], k, 4);
    // Pressed steel below: a shallow swage line catches the light, as on the bodywork behind.
    for (const [y0, y1, k] of [[low, .7, shade(RED, .94)], [.7, .73, shade(RED, .7)], [.73, waist, RED]]) panel(front, back, y0, y1, k);
    const glass = [front + .085, back - .085];
    panel(front, back, waist, sill, c);
    panel(front, back, head, top, c);
    panel(front, glass[0], sill, head, c);
    panel(glass[1], back, sill, head, c);
    fittedBusWindow([[x, sill, glass[0]], [x, sill, glass[1]], [x, head, glass[1]], [x, head, glass[0]]], [-1, 0, 0]);
    // The rear pane slides behind the front one, so a bar divides them.
    const bar = glass[0] + (glass[1] - glass[0]) * .3;
    box(x - .002, sill + .012, bar, .014, head - sill - .024, .02, treadRubber, 7);
    // The door's own thickness, with a rubber seal down the edge that meets the frame.
    for (const z of [front, back]) for (const [y0, y1, k] of [[low, waist, RED], [waist, top, c]])
      face([[x, y0, z], [inner, y0, z], [inner, y1, z], [x, y1, z]], shade(k, .72), 4);
    for (const [y, k] of [[low, RED], [top, c]]) face([[x, y, front], [x, y, back], [inner, y, back], [inner, y, front]], shade(k, .6), 4);
    trimPath([[inner - .004, low + .02, front - .003], [inner - .004, waist, front - .003], [inner - .004, top - .02, front - .003]], .007, treadRubber);
    hardwarePath([[x - .004, 1.235, front + .02], [x - .004, 1.235, back - .02]], .0065, '#aeb4b4');
    // A recessed pull by the leading edge.
    roundedBox(x, 1.0, front + .105, .012, .19, .085, .006, '#1d1f1f', 7);
    roundedBox(x - .012, 1.03, front + .105, .02, .13, .026, .009, wornSteel, 7);
    // Hung from a rail under the gutter and steadied by an arm at the sill.
    box(-.956, 1.992, .62, .034, .014, 2.42, shade(c, .5), 7);
    for (const z of [front + .12, back - .12]) box(-.976, 1.955, z, .02, .045, .05, wornSteel, 7);
    rod([-.9, .425, front - .07], [inner - .006, .45, front + .05], .013, darkSteel, data, 6);
    return busGlass(yield* curvedBody(data, 'bus'));
  }
  function* bus(c, lit, doorsClosed = false, doorForward = HALF_SHUT) {
    data = [];
    let lights = [],
      half = 0.93,
      rear = 1.91,
      top = 2.03,
      base = 0.4,
      split = 1.24,
      da = -0.59,
      db = 0.61,
      profile = [
        [base, -1.92],
        [0.94, -2.02],
        [split, -1.92],
        [top, -1.32],
      ];
    function nose(y) {
      for (let i = 0; i < 3; i++) {
        let [a, b] = profile[i],
          [d, e] = profile[i + 1];
        if (y <= d) return b + (e - b) * C((y - a) / (d - a), 0, 1);
      }
      return -1.32;
    }
    let paint = (p, k) => face(p, k, 4),
      win = (p, n) => fittedBusWindow(p, n);
    function side(s, a, b, d, e, k) {
      if (b > a && e > d)
        paint(
          [
            [s * half, d, a],
            [s * half, d, b],
            [s * half, e, b],
            [s * half, e, a],
          ],
          k,
        );
    }
    // The floor meets the bodywork all the way round and steps in at the wheels.
    const floor = BUS_FLOOR_HEIGHT, floorBase = floor - 0.065;
    const plate = (x0, x1, z0, z1) => box((x0 + x1) / 2, floorBase, (z0 + z1) / 2, x1 - x0, 0.065, z1 - z0, cabinFloor);
    plate(-0.63, 0.63, -1.9, rear);
    for (const s of [-1, 1])
      for (const [a, b] of [[-1.9, -1.655], [-0.785, da], [da, db], [db, 0.795], [1.665, rear]])
        plate(Math.min(s * 0.63, s * 0.925), Math.max(s * 0.63, s * 0.925), a, b);
    // Chassis rails, axles, sump and tank fill the view from below.
    for (const s of [-1, 1]) box(s * 0.42, 0.3, 0, 0.09, 0.1, 3.6, cabinBlack);
    for (const z of [-1.22, 1.23]) rod([-0.7, 0.36, z], [0.7, 0.36, z], 0.045, cabinBlack, data, 8);
    box(0, 0.25, -1.3, 0.5, 0.15, 0.7, cabinBlack);
    box(0.2, 0.24, 0.55, 0.36, 0.16, 0.6, cabinBlack);
    for (const z of [-0.26, 0.26]) hardwarePath([[-0.44, 0.33, z], [-0.62, 0.32, z], [-0.86, 0.325, z]], 0.018, darkSteel);
    function bottom(z) {
      let y = base;
      for (const a of [-1.22, 1.23]) {
        let d = Math.abs(z - a);
        if (d < 0.445) y = Math.max(y, 0.39 + Math.sqrt(0.445 * 0.445 - d * d));
      }
      return y;
    }
    function lower(s, a, b) {
      let zz = [a, b];
      for (const k of [-1.22, 1.23])
        for (let i = 0; i <= 24; i++) {
          let z = k + 0.445 * Math.cos((PI * i) / 24);
          if (z > a && z < b) zz.push(z);
        }
      zz.sort((a, b) => a - b);
      for (let i = 0; i < zz.length - 1; i++) {
        let u = zz[i],
          v = zz[i + 1];
        paint(
          [
            [s * half, bottom(u), u],
            [s * half, bottom(v), v],
            [s * half, split, v],
            [s * half, split, u],
          ],
          RED,
        );
      }
    }
    function band(s, a, b) {
      side(s, a, b, split, 1.34, c);
      side(s, a, b, 1.91, top, c);
      side(s, a, a + 0.075, 1.34, 1.91, c);
      side(s, b - 0.075, b, 1.34, 1.91, c);
      win(
        [
          [s * half, 1.34, a + 0.075],
          [s * half, 1.34, b - 0.075],
          [s * half, 1.91, b - 0.075],
          [s * half, 1.91, a + 0.075],
        ],
        [s, 0, 0],
      );
    }
    for (const s of [-1, 1]) {
      lower(s, -1.83, da);
      lower(s, db, rear);
      if (s === 1 || doorsClosed) lower(s, da, db);
      for (const [a, b] of [
        [base, 0.94],
        [0.94, split],
      ])
        paint(
          [
            [s * half, a, nose(a)],
            [s * half, a, -1.83],
            [s * half, b, -1.83],
            [s * half, b, nose(b)],
          ],
          RED,
        );
      const Q = (u, v) => {
          let y = split + v * (top - split);
          return [s * half, y, nose(y) + (da - nose(y)) * u];
        },
        p = (a, b, d, e, k) => paint([Q(a, d), Q(b, d), Q(b, e), Q(a, e)], k);
      p(0, 1, 0, 0.12, c);
      p(0, 1, 0.9, 1, c);
      p(0, 0.1, 0.12, 0.9, c);
      p(0.9, 1, 0.12, 0.9, c);
      win([Q(0.1, 0.12), Q(0.9, 0.12), Q(0.9, 0.9), Q(0.1, 0.9)], [s, 0, 0]);
      band(s, db, rear);
      if (s === 1) band(s, da, db);
      // Trim panels line the cabin, so the backs of the painted panels never show.
      const liner = (a, b) => {
        const cuts = [a, b];
        for (const wheelZ of [-1.22, 1.23]) for (let i = 0; i <= 14; i++) {
          const z = wheelZ + 0.45 * Math.cos(PI * i / 14);
          if (z > a && z < b) cuts.push(z);
        }
        cuts.sort((p, q) => p - q);
        for (let i = 1; i < cuts.length; i++) {
          const u = cuts[i - 1], v = cuts[i];
          face([[s * 0.905, bottom(u), u], [s * 0.905, bottom(v), v], [s * 0.905, 1.325, v], [s * 0.905, 1.325, u]], cabinTrim, 0);
        }
        box(s * 0.893, 0.93, (a + b) / 2, 0.012, 0.035, b - a - 0.04, shade(cabinTrim, 0.62));
      };
      liner(-1.66, da);
      liner(db, rear - 0.02);
      if (s === 1 || doorsClosed) liner(da, db);
      for (const z of [-1.22, 1.23]) wheelHousing(s, 0.932, 0.64, 0.39, z, 0.455, floor, '#35342f');
    }
    face([[-0.9, floorBase, rear - 0.03], [0.9, floorBase, rear - 0.03], [0.9, 1.33, rear - 0.03], [-0.9, 1.33, rear - 0.03]], cabinTrim, 0);
    face([[-0.9, floorBase, -1.72], [0.9, floorBase, -1.72], [0.9, 1.2, -1.72], [-0.9, 1.2, -1.72]], shade(cabinTrim, 0.55), 0);
    if (doorsClosed) {
      const middle = (da + db) / 2;
      band(-1, da, middle);
      band(-1, middle, db);
      box(-half, base, middle, 0.016, top - base, 0.012, '#282725');
    }
    for (const z of [da, db])
      for (const [a, b, k] of [
        [0.455, split, RED],
        [split, top, c],
      ])
        paint(
          [
            [-half, a, z],
            [-half + 0.06, a, z],
            [-half + 0.06, b, z],
            [-half, b, z],
          ],
          shade(k, 0.76),
        );
    for (const [a, b] of [
      [base, 0.94],
      [0.94, split],
    ])
      paint(
        [
          [-half, a, nose(a)],
          [half, a, nose(a)],
          [half, b, nose(b)],
          [-half, b, nose(b)],
        ],
        RED,
      );
    const Q = (u, v) => {
        let y = split + v * (top - split);
        return [(u - 0.5) * half * 2, y, nose(y)];
      },
      fp = (a, b, d, e, k) => paint([Q(a, d), Q(b, d), Q(b, e), Q(a, e)], k);
    fp(0, 1, 0, 0.1, c);
    fp(0, 1, 0.91, 1, c);
    fp(0, 0.075, 0.1, 0.91, c);
    fp(0.925, 1, 0.1, 0.91, c);
    win([Q(0.075, 0.1), Q(0.925, 0.1), Q(0.925, 0.91), Q(0.075, 0.91)], [0, 0, -1]);
    let sections = [-1.32, -1.16, 1.7, rear],
      hs = [2.09, BUS_ROOF_HEIGHT, BUS_ROOF_HEIGHT, 2.09],
      ring = (i) => roofSection(half, top, hs[i], sections[i]);
    for (let i = 0; i < 3; i++) {
      let a = ring(i),
        b = ring(i + 1);
      for (let j = 0; j < a.length - 1; j++) paint([a[j], a[j + 1], b[j + 1], b[j]], shade(c, [0.9, 0.95, 1, 1.05, 1.09, 1.05, 1, 0.95, 0.9][j]));
    }
    paint(ring(0), c);
    paint(ring(3), c);
    paint(
      [
        [-half, top - 0.014, -1.32],
        [half, top - 0.014, -1.32],
        [half, top - 0.014, rear],
        [-half, top - 0.014, rear],
      ],
      '#817b6a',
    );
    const rp = (a, b, d, e, k) =>
      paint(
        [
          [a, d, rear],
          [b, d, rear],
          [b, e, rear],
          [a, e, rear],
        ],
        k,
      );
    rp(-half, half, base, split, RED);
    rp(-half, half, split, 1.34, c);
    rp(-half, half, 1.93, top, c);
    rp(-half, -0.77, 1.34, 1.93, c);
    rp(0.77, half, 1.34, 1.93, c);
    win(
      [
        [-0.77, 1.34, rear],
        [0.77, 1.34, rear],
        [0.77, 1.93, rear],
        [-0.77, 1.93, rear],
      ],
      [0, 0, 1],
    );
    function rect(x, y, w, h, off, k, m = 0) {
      let a = x - w / 2,
        b = x + w / 2,
        d = y - h / 2,
        e = y + h / 2;
      face(
        [
          [a, d, nose(d) - off],
          [b, d, nose(d) - off],
          [b, e, nose(e) - off],
          [a, e, nose(e) - off],
        ],
        k,
        m,
      );
    }
    function disk(x, y, r, off, k, m = 0, dome = 0) {
      if (m === 1 || dome > 0) {
        const cx = x, cy = y, cz = nose(y) - off - dome;
        for (let i = 0; i < 28; i++) {
          const a0 = (i * 2 * PI) / 28,
            a1 = ((i + 1) * 2 * PI) / 28,
            y0 = y + r * Math.sin(a0),
            y1 = y + r * Math.sin(a1);
          face(
            [
              [cx, cy, cz],
              [x + r * Math.cos(a1), y1, nose(y1) - off],
              [x + r * Math.cos(a0), y0, nose(y0) - off],
            ],
            k,
            m,
            [
              [0.5, 0.5],
              [0.5 + 0.5 * Math.cos(a1), 0.5 + 0.5 * Math.sin(a1)],
              [0.5 + 0.5 * Math.cos(a0), 0.5 + 0.5 * Math.sin(a0)],
            ],
          );
        }
        return;
      }
      let p = [];
      for (let i = 0; i < 28; i++) {
        let a = (i * 2 * PI) / 28,
          yy = y + r * Math.sin(a);
        p.push([x + r * Math.cos(a), yy, nose(yy) - off]);
      }
      face(p, k, m);
    }
    for (const s of [-1, 1]) {
      // Headlamps: a swept silver eye with twin projectors inside a line of light.
      const ahead = (x, y, off) => [x, y, nose(y) - .004 - off], behind = (x, y, off) => [x, y, rear + .004 + off];
      const white = lit ? 1 : 6, red = lit ? 2 : 4;
      lampShell({ at: ahead, front: true, cx: s * .655, cy: .775, w: .47, h: .185, slant: s * .1, taper: s * .16, glow: '#e6edf2', glowMaterial: white });
      for (const x of [.585, .735]) lampEye(ahead, true, s * x, .775 + (x - .655) * .1, .047, .012, '#dbe3ea', white);
      // Tail lamps: slim upright blades of light in the same silver shell.
      lampShell({ at: behind, front: false, cx: s * .745, cy: .79, w: .17, h: .36, slant: 0, glow: '#8c1512', glowMaterial: red, bed: '#4d1013', bedMaterial: 4 });
      for (const [y, color, material] of [[.665, '#dfe4e6', 6], [.715, '#d98a22', 4], [.765, '#8c1512', red], [.815, '#8c1512', red], [.865, '#8c1512', red]])
        rearLensBox(s * .745, y - .001, rear + .026, .076, .026, .022, color, material);
      if (lit) {
        lights.push({ p: [s * 0.66, 0.775, nose(0.775) - 0.1], kind: 2 });
        lights.push({ p: [s * 0.745, 0.82, rear + 0.06], kind: 3 });
      }
    }
    roundedBox(0, 0.365, -1.975, 1.82, 0.135, 0.16, 0.04, darkSteel, 7);
    roundedBox(0, 0.365, rear + 0.02, 1.82, 0.135, 0.124, 0.038, darkSteel, 7);
    for (const z of [-2.054, rear + .081]) box(0, .43, z, 1.6, .009, .006, '#aeb4b4', 6);
    exhaustSystem([[.22, .32, -1.05], [.5, .32, -.86]], { from: [.555, .325, -.7], to: [.555, .325, .5], size: .062 },
      [[.555, .28, .92], [.555, .28, 1.4], [.555, .327, 1.64], [.555, .327, rear + .06]], .031,
      [[.555, .325, -.3, .062, .41], [.555, .327, 1.72, .031, .41]]);
    entryTread(-.88, .31, .02, .29, .77);
    if (!doorsClosed) {
      // The ribbed sill under the open doorway, worn pale by feet.
      box(-.916, base + .005, (da + db) / 2, .02, floor - base - .012, db - da - .02, '#a59a80', 7);
      for (let i = 0; i < 22; i++) box(-.928, base + .02, da + .05 + i * (db - da - .1) / 21, .008, floor - base - .045, .02, i % 5 === 2 ? '#7d7059' : '#c0b598', 7);
    }
    sideGrip(-.932, .98, da - .047, .43, 0, -.059);
    if (doorsClosed) sideGrip(-.932, 1.22, db + .055, .32, 0, -.054);
    // Sliding-door track, front-door hinges, tailgate hinges and the filler cap.
    box(-.942, 1.146, 1.21, .02, .006, 1.16, shade(RED, .45), 7);
    box(-.946, 1.16, 1.21, .026, .01, 1.16, wornSteel, 7);
    for (const z of [.65, 1.78]) box(-.948, 1.148, z, .024, .028, .014, wornSteel, 7);
    for (const s of [-1, 1]) {
      for (const y of [.62, 1.04]) roundedBox(s * .94, y, -1.7, .026, .075, .05, .01, shade(RED, .7), 7);
      roundedBox(s * .42, 1.945, rear + .008, .1, .05, .03, .01, shade(c, .72), 7);
    }
    rod([.93, 1.02, 1.62], [.956, 1.02, 1.62], .062, shade(RED, .5), data, 18);
    rod([.956, 1.02, 1.62], [.962, 1.02, 1.62], .02, darkSteel, data, 10);
    if (doorsClosed) sideGrip(-.942, 1.105, .075, 0, .19, -.052);
    // Recessed grille, louvers, glass wipers, door seals and rubber side mouldings.
    rect(0, 0.77, 0.71, 0.22, 0.043, '#171c1d');
    for (let i = 0; i < 5; i++) rect(0, 0.69 + i * 0.042, 0.66, 0.012, 0.057, '#656b68', 6);
    rect(0, 1.03, 0.76, 0.1, 0.045, '#202526');
    for (let i = 0; i < 6; i++) rect(0, 0.995 + i * 0.014, 0.7, 0.004, 0.06, '#777c77', 6);
    for (const sideSign of [-1, 1]) {
      let xx = sideSign * 0.936;
      for (const [a, b] of [[-1.77, -0.62], [0.64, 1.85], ...(sideSign === 1 ? [[-0.55, 0.57]] : [])]) {
        const waist = Array.from({ length: 13 }, (_, i) => [xx + sideSign * .004, 1.235, a + (b - a) * i / 12]);
        hardwarePath(waist, .0065, '#aeb4b4');
      }
      for (const z of [-1.75, da, db, 1.85]) {
        if (sideSign === -1 && z === db) continue;
        trimPath(
          [
            [xx, 1.23, z],
            [xx, 0.92, z],
            [xx, 0.5, z],
          ],
          0.005,
          '#633326',
        );
      }
      for (const z of [-1.22, 1.23]) wheelLip(sideSign, .956, .39, z, .456, .085, shade(RED, .72));
      sideGrip(sideSign * .946, 1.115, -.83, 0, .19, sideSign * .051);
      const wiper = (x, y, offset) => [sideSign * x, y, nose(y) - offset];
      const pivot = wiper(.19, 1.35, .026);
      rod(pivot, wiper(.49, 1.49, .034), .008, darkSteel, data, 6);
      rod(wiper(.37, 1.45, .029), wiper(.68, 1.55, .029), .009, treadRubber, data, 6);
      rod(wiper(.37, 1.45, .041), wiper(.68, 1.55, .037), .005, wornSteel, data, 6);
      trimPath(
        [
          [sideSign * 0.79, 0.58, rear + 0.009],
          [sideSign * 0.79, 1.3, rear + 0.009],
        ],
        0.006,
        '#65372b',
      );
    }
    roundedBox(0, 1.185, rear + 0.014, 0.2, 0.028, 0.03, 0.01, '#aeb4b4', 6);
    roundedBox(0, 0.83, rear + 0.018, 0.2, 0.055, 0.022, 0.01, '#696b61', 6);
    plateHolder('bus');
    let curved = busGlass(yield* curvedBody(data, 'bus'));
    vehicleProfiles.bus ??= createHeightProfile([curved]);
    if (!doorsClosed) append(curved, yield* slidDoor(c, doorForward));
    append(curved, yield* sideMirrors('bus', c));
    let m = yield* meshAsync(curved);
    data = [];
    if (shouldYield()) yield;
    return { m, wheels: bw, lights };
  }
  const furnish = function* (type, build) {
    data = [];
    build();
    const furniture = yield* meshAsync(yield* curvedBody(data, type));
    data = [];
    if (shouldYield()) yield;
    return furniture;
  };
  const busCabin = yield* furnish('bus', () => {
    const floor = BUS_FLOOR_HEIGHT;
    // Dashboard with a hooded cluster, steering column and wheel.
    roundedBox(0, 0.98, -1.585, 1.74, 0.23, 0.34, 0.05, cabinBlack, 7);
    roundedBox(0.43, 1.185, -1.56, 0.42, 0.085, 0.2, 0.035, cabinBlack, 7);
    for (const x of [0.34, 0.52]) box(x, 1.2, -1.456, 0.075, 0.045, 0.006, '#b9b49c');
    box(-0.35, 1.06, -1.412, 0.5, 0.1, 0.008, shade(cabinTrim, 0.55));
    rod([0.43, 0.72, -1.5], [0.43, 1.19, -1.32], 0.022, cabinBlack);
    ringTube([0.43, 1.2, -1.315], 0.17, 0.013, 1.15, cabinBlack);
    for (const a of [0.5, 2.64, 4.71]) rod([0.43, 1.19, -1.32],
      [0.43 + 0.165 * Math.cos(a), 1.2 + 0.165 * Math.sin(a) * Math.cos(1.15), -1.315 + 0.165 * Math.sin(a) * Math.sin(1.15)], 0.009, wornSteel, data, 6);
    // Engine cover and gear lever between the front seats, then two rows of benches.
    roundedBox(0, floor, -1.12, 0.3, 0.33, 0.75, 0.05, cabinBlack, 7);
    rod([0.02, 0.78, -1.3], [0.04, 1.06, -1.24], 0.01, wornSteel);
    roundedBox(0.04, 1.05, -1.24, 0.04, 0.045, 0.04, 0.018, cabinBlack, 7);
    cabinSeat({ x: 0.45, z: -0.93, width: 0.5, depth: 0.42, top: 0.93, back: 0.46, floor, legs: [0.25, 0.59], panels: 2 });
    cabinSeat({ x: -0.45, z: -0.93, width: 0.5, depth: 0.42, top: 0.93, back: 0.46, floor, legs: [-0.59, -0.25], panels: 2 });
    for (const z of [0.86, 1.5]) cabinSeat({ x: 0, z, width: 1.7, depth: 0.36, top: 0.96, back: 0.44, floor, legs: [-0.58, 0.58], panels: 5 });
    // A grab rail runs along the ceiling to the door.
    hardwarePath([[-0.5, 2.02, -0.55], [-0.5, 1.93, -0.52], [-0.5, 1.93, 1.55], [-0.5, 2.02, 1.58]], 0.013);
  });
  const busDriver = yield* furnish('bus', () => driverFigure({
    x: 0.45, seat: 0.93, z: -0.9, shirt: '#59685f',
    hands: s => [0.43 + s * 0.15, 1.23, -1.25], feet: s => [0.43 + s * 0.1, BUS_FLOOR_HEIGHT, -1.36],
  }));
  const busColors = ['#B88E1F', '#C69A26', '#AA8118'];
  const buses = [];
  for (let index = 0; index < busColors.length; index++) {
    const c = busColors[index];
    buses.push([yield* bus(c, true, index === 1), yield* bus(c, false, index === 1)]);
  }
  // A bus that carries a CUPID in its doorway keeps the door right back, clear of them.
  const loadedBus = [yield* bus(busColors[0], true, false, 0), yield* bus(busColors[0], false, false, 0)];
  // Woven check fabric, still sampled by the street shader.
  // Repeatable woven polypropylene tartan, filtered with mipmaps at distant views.
  const ghanaPlaidTex = (() => {
    let c = canvas(256, 256),
      g = c.getContext('2d'),
      im = g.createImageData(256, 256);
    const cream = [247, 234, 203],
      red = [196, 39, 39],
      blue = [29, 64, 140],
      navy = [21, 36, 82];
    const yarn = (t) =>
      t < 67
        ? cream
        : t < 102
          ? red
          : t < 112
            ? navy
            : t < 126
              ? red
              : t < 175
                ? cream
                : t < 215
                  ? blue
                  : t < 224
                    ? navy
                    : t < 239
                      ? blue
                      : cream;
    for (let y = 0; y < 256; y++)
      for (let x = 0; x < 256; x++) {
        let a = yarn(x),
          b = yarn(y),
          warp = ((x >> 1) + (y >> 1)) % 2 === 0,
          k = (y * 256 + x) * 4;
        let grain = 1 + 0.035 * Math.sin((x * 3.14159) / 2) + 0.025 * Math.cos((y * 3.14159) / 2);
        for (let i = 0; i < 3; i++)
          im.data[k + i] = Math.round(
            C((warp ? 0.72 * a[i] + 0.28 * b[i] : 0.28 * a[i] + 0.72 * b[i]) * grain, 0, 255),
          );
        im.data[k + 3] = 255;
      }
    g.putImageData(im, 0, 0);
    gl.activeTexture(gl.TEXTURE3);
    let t = texture(c);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.activeTexture(gl.TEXTURE0);
    return t;
  })();
  if (shouldYield()) yield;
  const KEKE_FLOOR_HEIGHT = 0.5;
  const KEKE_SEAT_HEIGHT = 0.98;
  // Fabric hood: valance, doorway arch, side walls, roof and back are one continuous skin.
  function kekeHood(paint, cloth) {
    const hem = '#3B3632', stitch = '#A89C8C';
    const visorEnd = -0.55, tile = (a, b, c, d) => face([a, b, c, d], cloth, CANVAS);
    // The painted visor over the windscreen, which the cloth is laced onto.
    const visor = [CANOPY_FRONT, -0.6, visorEnd + 0.02].map(z => canopyArc(z, 22, -0.004));
    face(visor[0], paint, 4);
    for (let i = 1; i < visor.length; i++) for (let j = 0; j < 22; j++)
      face([visor[i - 1][j], visor[i - 1][j + 1], visor[i][j + 1], visor[i][j]], paint, 4);
    const stations = [visorEnd, -0.45, -0.36, -0.28, -0.2, -0.1, -0.01, ARCH_START];
    for (let i = 1; i <= 10; i++) stations.push(ARCH_START + (ARCH_END - ARCH_START) * Math.sin(PI * i / 20) ** (2 / 3.1));
    stations.push(0.64, 0.74, 0.8, 0.86, 0.9, 0.94, 0.965, 0.985, CANOPY_BACK);
    const rows = 7;
    const side = (s, z, k) => {
      const low = canopyHem(z), y = low + (canopySection(z).gutter - low) * k / rows;
      return [s * canopySide(y, z), y, z];
    };
    for (let i = 1; i < stations.length; i++) {
      const a = stations[i - 1], b = stations[i], over = canopyArc(a), next = canopyArc(b);
      for (let j = 0; j < over.length - 1; j++) tile(over[j], over[j + 1], next[j + 1], next[j]);
      for (const s of [-1, 1]) {
        for (let k = 0; k < rows; k++) tile(side(s, a, k), side(s, b, k), side(s, b, k + 1), side(s, a, k + 1));
        // Bound edge along the valance, down the arch and over the bodywork.
        rod(side(s, a, 0), side(s, b, 0), 0.0065, hem, data, 6);
      }
    }
    // Headlining, so the hoops and underside stay out of sight.
    for (const [a, b] of [[-0.6, -0.15], [-0.15, 0.58]]) {
      const [p, q] = [a, b].map(z => canopySection(z).half * 0.97);
      face([[-p, 1.785, a], [p, 1.785, a], [q, 1.785, b], [-q, 1.785, b]], '#3F3935', 8);
    }
    // The back drops from the rolled edge to the bodywork around a clear rear window.
    // Its columns share the roof's own edge points, so no light shows between them.
    const arc = canopyArc(CANOPY_BACK), across = [...arc.map(p => p[0]), -0.408, 0.408].sort((a, b) => a - b).filter((x, i, all) => !i || x - all[i - 1] > 1e-5);
    const lid = x => {
      const k = arc.findIndex(p => p[0] >= x - 1e-6), q = arc[k], p = arc[Math.max(0, k - 1)];
      return q[0] - p[0] < 1e-6 ? q[1] : p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0]);
    };
    const [glassLow, glassHigh] = [0.36, 0.82].map(v => 0.87 + 0.92 * v);
    for (let i = 1; i < across.length; i++) {
      const a = across[i - 1], b = across[i], [ta, tb] = [lid(a), lid(b)];
      const strip = (from, to, count) => {
        for (let k = 0; k < count; k++) {
          const at = (x, top, t) => {
            const y = from + (Math.min(top, to) - from) * t;
            return [Math.abs(x) > 0.599 ? Math.sign(x) * canopySide(y, CANOPY_BACK) : x, y, CANOPY_BACK];
          };
          tile(at(a, ta, k / count), at(b, tb, k / count), at(b, tb, (k + 1) / count), at(a, ta, (k + 1) / count));
        }
      };
      if (Math.abs(a + b) / 2 > 0.408) strip(0.85, 9, 6);
      else {
        strip(0.85, glassLow, 3);
        strip(glassHigh, 9, 1);
      }
    }
    const corner = (x, y) => [x, y, CANOPY_BACK];
    const pane = [corner(-0.408, glassLow), corner(0.408, glassLow), corner(0.408, glassHigh), corner(-0.408, glassHigh)];
    face(pane, DARK, 19);
    windowTrim(pane, 0.007);
    rod(corner(-0.6, 0.862), corner(0.6, 0.862), 0.0065, hem, data, 6);
    // Clouded plastic side windows, upright rectangles like the rear one.
    for (const s of [-1, 1]) {
      const at = (u, v, lift) => {
        const z = 0.755 + u * 0.115, y = 1.43 + v * 0.185;
        return [s * (canopySide(y, z) + lift), y, z];
      };
      // Small round corners, with extra points along the edges so the pane follows the cloth.
      const outline = [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([cu, cv], corner) => {
        const ru = 0.026 / 0.115, rv = 0.026 / 0.185;
        const bend = Array.from({ length: 5 }, (_, k) => {
          const a = (corner + k / 4) * PI / 2;
          return [cu * (1 - ru) + ru * Math.cos(a), cv * (1 - rv) + rv * Math.sin(a)];
        });
        const run = [-0.5, 0, 0.5].map(t => corner % 2 ? [cu, -cu * t * cv * cu] : [-cv * t, cv]);
        return [...bend, ...run];
      });
      outline.forEach(([u, v], i) => {
        const [p, q] = outline[(i + 1) % outline.length];
        face([at(u * 0.5, v * 0.5, 0.007), at(u, v, 0.007), at(p, q, 0.007), at(p * 0.5, q * 0.5, 0.007)], '#BCC0BA', CANVAS);
        face([at(0, 0, 0.007), at(u * 0.5, v * 0.5, 0.007), at(p * 0.5, q * 0.5, 0.007)], '#BCC0BA', CANVAS);
        rod(at(u, v, 0.006), at(p, q, 0.006), 0.0055, stitch, data, 5);
      });
    }
  }
  function* keke(lit) {
    data = [];
    let c = '#B58A1D',
      cloth = '#AC9D90',
      lights = [],
      shape = [
        [-1.17, 0.23, 0.58, 0.35, 0.93],
        [-1.135, 0.29, 0.54, 0.39, 0.95],
        [-1.04, 0.36, 0.48, 0.44, 0.98],
        [-0.93, 0.405, 0.43, 0.47, 1.003],
        [-0.8, 0.44, 0.39, 0.49, 1.02],
        [-0.42, 0.59, 0.35, 0.6, 1],
        [0.16, 0.69, 0.34, 0.69, 0.84],
        [0.84, 0.69, 0.34, 0.69, 0.84],
        [1.01, 0.6, 0.38, 0.6, 0.87],
      ];
    for (let i = 0; i < shape.length - 1; i++) {
      let [a, w, y, t, h] = shape[i],
        [b, W, Y, T, H] = shape[i + 1];
      if (a >= 0.16 && b <= 0.84) continue;
      if (a >= -0.8 && b <= 0.16) {
        // The doorway: the leg shield sweeps down to a low sill, then up to the rear body.
        const span = (z) => (z + 0.8) / 0.96, along = (z, k) => {
          const mid = shape[5], [p, r] = z < mid[0] ? [shape[4], mid] : [mid, shape[6]];
          return p[k] + (r[k] - p[k]) * (z - p[0]) / (r[0] - p[0]);
        };
        const sill = (z) => {
          const u = span(z), down = C(u / 0.36, 0, 1), up = C((u - 0.8) / 0.2, 0, 1);
          return 1.02 + (0.53 - 1.02) * down * down * (3 - 2 * down) + (0.84 - 0.53) * up * up;
        };
        for (const s of [-1, 1]) for (let k = 0; k < 8; k++) {
          const u = a + (b - a) * k / 8, v = a + (b - a) * (k + 1) / 8;
          face([[s * along(u, 1), along(u, 2), u], [s * along(v, 1), along(v, 2), v],
            [s * along(v, 3), sill(v), v], [s * along(u, 3), sill(u), u]], c, 4);
          rod([s * along(u, 3), sill(u), u], [s * along(v, 3), sill(v), v], 0.008, cabinBlack, data, 6);
          // Bring the floor out to the inside of the panel, which narrows toward the bottom.
          const inside = (z) => along(z, 1) + (along(z, 3) - along(z, 1)) * (KEKE_FLOOR_HEIGHT - along(z, 2)) / (sill(z) - along(z, 2)) - 0.012;
          face([[s * inside(u), KEKE_FLOOR_HEIGHT, u], [s * inside(v), KEKE_FLOOR_HEIGHT, v],
            [0, KEKE_FLOOR_HEIGHT, v], [0, KEKE_FLOOR_HEIGHT, u]], cabinFloor);
        }
        continue;
      }
      for (const s of [-1, 1])
        face(
          [
            [s * w, y, a],
            [s * W, Y, b],
            [s * T, H, b],
            [s * t, h, a],
          ],
          c,
          4,
        );
      face(
        [
          [-t, h, a],
          [t, h, a],
          [T, H, b],
          [-T, H, b],
        ],
        c,
        4,
      );
    }
    for (const s of [-1, 1]) {
      let zs = [0.16, 0.84];
      for (let i = 0; i <= 20; i++) {
        let z = 0.55 + 0.365 * Math.cos((PI * i) / 20);
        if (z > 0.16 && z < 0.84) zs.push(z);
      }
      zs.sort((a, b) => a - b);
      let low = (z) => Math.max(0.34, 0.32 + Math.sqrt(Math.max(0, 0.365 ** 2 - (z - 0.55) ** 2)));
      for (let i = 0; i < zs.length - 1; i++) {
        let a = zs[i],
          b = zs[i + 1];
        face(
          [
            [s * 0.69, low(a), a],
            [s * 0.69, low(b), b],
            [s * 0.69, 0.84, b],
            [s * 0.69, 0.84, a],
          ],
          c,
          4,
        );
      }
    }
    // Passengers get a footwell; the bench sits on the engine box behind it.
    face([[-0.69, 0.84, 0.46], [0.69, 0.84, 0.46], [0.69, 0.84, 0.84], [-0.69, 0.84, 0.84]], c, 4);
    face([[-0.69, KEKE_FLOOR_HEIGHT, 0.46], [0.69, KEKE_FLOOR_HEIGHT, 0.46], [0.69, 0.84, 0.46], [-0.69, 0.84, 0.46]], shade(c, 0.7), 4);
    face([[-0.5, KEKE_FLOOR_HEIGHT, 0.16], [0.5, KEKE_FLOOR_HEIGHT, 0.16], [0.5, KEKE_FLOOR_HEIGHT, 0.46], [-0.5, KEKE_FLOOR_HEIGHT, 0.46]], cabinFloor);
    for (const s of [-1, 1]) {
      box(s * 0.583, 0.69, 0.31, 0.166, 0.03, 0.3, cabinBlack, 7);
      face([[s * 0.5, 0.33, 0.16], [s * 0.5, 0.33, 0.92], [s * 0.5, 0.84, 0.92], [s * 0.5, 0.84, 0.46], [s * 0.5, 0.71, 0.46], [s * 0.5, 0.71, 0.16]], cabinBlack);
      face([[s * 0.5, KEKE_FLOOR_HEIGHT, 0.16], [s * 0.67, KEKE_FLOOR_HEIGHT, 0.16], [s * 0.67, 0.72, 0.16], [s * 0.5, 0.72, 0.16]], cabinBlack);
      // Close the front mudguard and the housing over the front wheel.
      const guard = [];
      for (let i = 0; i <= 12; i++) { const t = PI * i / 12; guard.push([s * 0.155, 0.31 + 0.345 * Math.sin(t), -0.84 + 0.345 * Math.cos(t)]); }
      const above = guard.filter(p => p[1] > KEKE_FLOOR_HEIGHT - 0.04 && p[2] > -0.86);
      face([[s * 0.155, KEKE_FLOOR_HEIGHT - 0.04, -0.86], ...above], cabinBlack);
    }
    // Leg shield behind the front panel, axle and engine below.
    face([[-0.42, 0.42, -0.785], [0.42, 0.42, -0.785], [0.465, 1, -0.785], [-0.465, 1, -0.785]], shade(c, 0.62), 4);
    rod([-0.55, 0.32, 0.55], [0.55, 0.32, 0.55], 0.035, cabinBlack);
    box(0.02, 0.24, 0.72, 0.52, 0.2, 0.42, cabinBlack);
    box(0, 0.36, -0.1, 0.12, 0.1, 1.2, cabinBlack);
    face(
      [
        [-0.23, 0.58, -1.17],
        [0.23, 0.58, -1.17],
        [0.35, 0.93, -1.17],
        [-0.35, 0.93, -1.17],
      ],
      c,
      4,
    );
    face(
      [
        [-0.6, 0.38, 1.01],
        [0.6, 0.38, 1.01],
        [0.6, 0.87, 1.01],
        [-0.6, 0.87, 1.01],
      ],
      c,
      4,
    );
    let Q = (u, v) => [(2 * u - 1) * (0.44 + 0.09 * v), 1 + 0.79 * v, -1.035 + 0.39 * v],
      q = (a, b, d, e, k, m = 4) => face([Q(a, d), Q(b, d), Q(b, e), Q(a, e)], k, m);
    q(0, 1, 0, 0.09, c);
    q(0, 1, 0.94, 1, c);
    q(0, 0.065, 0.09, 0.94, c);
    q(0.935, 1, 0.09, 0.94, c);
    q(0.065, 0.935, 0.09, 0.94, DARK, 19);
    windowTrim([Q(0.065, 0.09), Q(0.935, 0.09), Q(0.935, 0.94), Q(0.065, 0.94)], 0.008);
    for (const s of [-1, 1]) rod([s * 0.44, 1, -1.035], [s * 0.53, 1.79, -0.645], 0.045, c);
    kekeHood(c, cloth);
    for (let i = 0; i < 20; i++) {
      let a = (i * PI) / 20,
        b = ((i + 1) * PI) / 20,
        p = (t, x) => [x, 0.31 + 0.345 * Math.sin(t), -0.84 + 0.345 * Math.cos(t)];
      face([p(a, -0.155), p(b, -0.155), p(b, 0.155), p(a, 0.155)], c, 4);
    }
    function disk(r, z, c, m = 0, dome = 0) {
      if (m === 1 || dome > 0) {
        for (let i = 0; i < 28; i++) {
          const a0 = (i * 2 * PI) / 28,
            a1 = ((i + 1) * 2 * PI) / 28;
          face(
            [
              [0, 0.785, z - dome],
              [r * Math.cos(a1), 0.785 + r * Math.sin(a1), z],
              [r * Math.cos(a0), 0.785 + r * Math.sin(a0), z],
            ],
            c,
            m,
            [
              [0.5, 0.5],
              [0.5 + 0.5 * Math.cos(a1), 0.5 + 0.5 * Math.sin(a1)],
              [0.5 + 0.5 * Math.cos(a0), 0.5 + 0.5 * Math.sin(a0)],
            ],
          );
        }
        return;
      }
      face(
        Array.from({ length: 28 }, (_, i) => [
          r * Math.cos((i * 2 * PI) / 28),
          0.785 + r * Math.sin((i * 2 * PI) / 28),
          z,
        ]),
        c,
        m,
      );
    }
    const ahead = (x, y, off) => [x, y, -1.176 - off], behind = (x, y, off) => [x, y, 1.014 + off];
    lampShell({ at: ahead, front: true, cx: 0, cy: .785, w: .25, h: .25, round: 2, glow: '#e6edf2', glowMaterial: lit ? 1 : 6 });
    lampEye(ahead, true, 0, .785, .056, .012, '#dbe3ea', lit ? 1 : 6);
    if (lit) lights.push({ p: [0, 0.785, -1.2], kind: 2 });
    for (const s of [-1, 1]) {
      const red = lit ? 2 : 4;
      lampShell({ at: behind, front: false, cx: s * .395, cy: .695, w: .24, h: .125, rim: .016, rise: .04, glow: '#8c1512', glowMaterial: red, bed: '#4d1013', bedMaterial: 4 });
      for (const [x, color, material] of [[.335, '#dfe4e6', 6], [.375, '#8c1512', red], [.415, '#8c1512', red], [.455, '#d98a22', 4]])
        rearLensBox(s * x, .675, 1.034, .022, .04, .018, color, material);
      if (lit) lights.push({ p: [s * 0.395, 0.695, 1.07], kind: 3 });
    } // Bumpers, mirrors and canopy stitching.
    roundedBox(0, 0.57, -1.172, 0.5, 0.05, 0.07, 0.02, '#272c2a', 7);
    roundedBox(0, 0.385, 1.035, 1.12, 0.07, 0.085, 0.025, darkSteel, 7);
    hardwarePath([[-.59, .42, .91], [-.55, .42, 1.087], [.55, .42, 1.087], [.59, .42, .91]], .012);
    exhaustSystem([[.2, .34, .5]], { from: [.38, .34, .56], to: [.38, .34, .86], size: .046 },
      [[.38, .345, .93], [.38, .345, 1.065]], .025,
      [[.38, .345, .97, .025, .44]]);
    for (const s of [-1, 1]) {
      // Open side stays clear between the two load-bearing canopy uprights.
      hardwarePath([[s * .6, .5, -.31], [s * .59, 1.03, -.30], [s * .6, 1.79, -.25]], .016, darkSteel);
      hardwarePath([[s * .655, .84, .58], [s * .655, 1.785, .58]], .016, darkSteel);
      sideGrip(s * .599, 1.10, -.30, .30, .028, s * .054);
      entryTread(s * .66, .385, -.12, .2, .39);
      for (const z of [-.24, 0]) hardwarePath([[s * .05, .41, z], [s * .6, .4, z]], .014, darkSteel);
      // Curtain rail and its end brackets.
      hardwarePath([[s * .52, 1.79, -.56], [s * .515, 1.735, -.55], [s * .645, 1.735, .57], [s * .65, 1.79, .575]], .009);
      wheelLip(s, .711, .32, .55, .36, .14, shade(c, .74));
      trimPath([[s * 0.693, 0.85, 0.16], [s * 0.7, 0.845, 0.56]], 0.008, cabinBlack);
      for (let i = 0; i < 3; i++) {
        let a = 0.67 + i * 0.038;
        face(
          [
            [s * 0.695, a, 0.3],
            [s * 0.695, a, 0.42],
            [s * 0.695, a + 0.01, 0.42],
            [s * 0.695, a + 0.01, 0.3],
          ],
          '#4e532a',
        );
      }
    }
    for (const side of [-1, 1]) wheelLip(side, .16, .31, -.84, .336, .044, shade(c, .8));
    rod([-0.02, 1.05, -1.045], [0.29, 1.53, -0.805], 0.008, '#202623');
    roundedBox(0, 0.975, -1.04, 0.12, 0.03, 0.045, 0.012, '#353e36', 7);
    plateHolder('keke');
    const curved = yield* curvedBody(data, 'keke');
    vehicleProfiles.keke ??= createHeightProfile([curved]);
    append(curved, yield* sideMirrors('keke', c));
    let m = yield* meshAsync(curved);
    data = [];
    if (shouldYield()) yield;
    return { m, wheels: kw, lights };
  }
  const kekes = [yield* keke(true), yield* keke(false)];
  const kekeCabin = yield* furnish('keke', () => {
    const floor = KEKE_FLOOR_HEIGHT;
    // Driver's saddle on its box, handlebars on a column, then the passenger bench.
    roundedBox(0, floor, -0.11, 0.4, 0.37, 0.32, 0.03, cabinBlack, 7);
    cabinSeat({ x: 0, z: -0.13, width: 0.54, depth: 0.36, top: 0.96, back: 0.2, panels: 2 });
    cabinSeat({ x: 0, z: 0.66, width: 1.16, depth: 0.4, top: 0.965, back: 0.42, panels: 4 });
    rod([0, 0.6, -0.76], [0, 1.1, -0.64], 0.026, cabinBlack);
    roundedBox(0, 1.06, -0.68, 0.24, 0.11, 0.13, 0.035, cabinBlack, 7);
    box(0, 1.172, -0.66, 0.1, 0.004, 0.07, '#b9b49c');
    hardwarePath([[-0.27, 1.15, -0.56], [-0.12, 1.12, -0.64], [0.12, 1.12, -0.64], [0.27, 1.15, -0.56]], 0.013);
    for (const s of [-1, 1]) rod([s * 0.19, 1.137, -0.6], [s * 0.3, 1.157, -0.545], 0.02, treadRubber);
    box(0, floor, -0.36, 0.7, 0.006, 0.3, treadRubber, 7);
    box(0, floor, 0.31, 0.92, 0.006, 0.26, treadRubber, 7);
  });
  const kekeDriver = yield* furnish('keke', () => driverFigure({
    x: 0, seat: 0.96, z: -0.12, shirt: '#6b5a49',
    hands: s => [s * 0.245, 1.16, -0.565], feet: s => [s * 0.22, KEKE_FLOOR_HEIGHT, -0.47],
  }));
  function* curtainMesh(style) {
    const vertices = [], quads = curtainQuads(style);
    for (const side of [-1, 1]) for (const { points, uvs, shade: tone } of quads)
      face(points.map(([x, y, z]) => vehicleWarp([side * x, y, z], 'keke')), [tone, tone * .985, tone * .97], 8, uvs, vertices);
    const m = mesh(yield* smoothVehicle(vertices));
    if (shouldYield()) yield;
    return m;
  }

  function curtainTexture(base, stripe) {
    const size = 64;
    const cloth = canvas(size, size), ctx = cloth.getContext('2d');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = stripe;
    for (let x = 8; x < size; x += 16) ctx.fillRect(x, 0, 8, size);
    ctx.fillStyle = 'rgba(32,22,16,0.09)';
    for (let y = 0; y < size; y += 3) ctx.fillRect(0, y, size, 1);
    const tex = texture(cloth);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    return tex;
  }

  const curtainMeshes = [];
  for (const style of CURTAIN_STYLES) curtainMeshes.push(yield* curtainMesh(style));
  const curtainTextures = [
    curtainTexture('#00B8BA', '#FFF0CF'),
    curtainTexture('#00A86B', '#FFF0CF'),
    curtainTexture('#D92332', '#FF832B'),
    curtainTexture('#D92332', '#FF88B3'),
  ];
  const curtainLooks = new WeakMap();
  // Use a separate random stream so cosmetic variation never changes traffic rolls.
  let curtainSeed = (performance.timeOrigin + performance.now() * 1000) >>> 0;
  function curtainRandom() {
    curtainSeed = (Math.imul(curtainSeed, 1664525) + 1013904223) >>> 0;
    return curtainSeed / 4294967296;
  }
  function drawCurtains(vehicle, dt) {
    let look = curtainLooks.get(vehicle);
    if (!look) {
      look = {
        mesh: curtainMeshes[vehicle.scenery ? vehicle.index % 2 : Math.floor(curtainRandom() * 2)],
        texture: curtainTextures[vehicle.scenery ? vehicle.index % curtainTextures.length : Math.floor(curtainRandom() * curtainTextures.length)],
        phase: curtainRandom() * Math.PI * 2,
        wear: curtainWear(curtainRandom()),
        seed: curtainRandom(),
      };
      curtainLooks.set(vehicle, look);
    }
    swingCurtain(look, vehicle, dt, windTime);
    const distance = Math.hypot(vehicle.x - cam.x, vehicle.z - cam.z);
    gl.uniform3f(U.curtainMotion, look.phase, look.air, C((45 - distance) / 14, 0, 1));
    gl.uniform4f(U.curtainSwing, look.lean, look.turn, look.gust, look.wear);
    const mesh = (vehicle === activeCashVehicle || vehicle.cashDelivery || vehicle.cinematicCash)
      ? curtainMeshes[2] : look.mesh;
    gl.uniform4f(U.curtainWear, look.wear, look.seed, 1, CURTAIN_SPANS[curtainMeshes.indexOf(mesh)]);
    draw(mesh, 14, look.texture);
  }
  const sayings = [
      ['NO FOOD FOR LAZY MAN,', 'BUT LAZY WOMAN DEY CHOP', '✦ EVERY DAY ✦'],
      ['NO CONDITION', 'IS PERMANENT'],
      ['NA GOD', 'GET POWER'],
      ['GOD DEY'],
      ['WHO GOD BLESS', 'NO MAN FIT CURSE'],
      ['SLOW AND STEADY'],
    ],
    shortSayings = [['GOD DEY'], ['NO SHAKING'], ['NA GRACE'], ['E GO BETTER'], ['NO WAHALA']];
  function decal(w, h, y, z) {
    let out = [];
    face(
      [
        [w / 2, y + h / 2, z],
        [-w / 2, y + h / 2, z],
        [-w / 2, y - h / 2, z],
        [w / 2, y - h / 2, z],
      ],
      [1, 1, 1],
      0,
      UV,
      out,
    );
    return mesh(out);
  }
  const rearLettering = {
    bus: { width: 1.4, height: 0.5, y: 1.635, z: 1.91 - BUS_GLASS_RECESS + 0.0045, lower: 0.4, upper: 2.03 },
    keke: { width: 0.76, height: 0.38, y: 1.413, z: 1.025, lower: 0.38, upper: 1.98 },
  };
  function fittedBusDecal() {
    let out = [],
      N = 24;
    const { width, height, y, z } = rearLettering.bus;
    const P = (u, v) => vehicleWarp([(0.5 - u) * width, y + (0.5 - v) * height, z], 'bus');
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        let u = i / N,
          v = j / N,
          a = (i + 1) / N,
          b = (j + 1) / N;
        face(
          [P(u, v), P(a, v), P(a, b), P(u, b)],
          [1, 1, 1],
          0,
          [
            [u, v],
            [a, v],
            [a, b],
            [u, b],
          ],
          out,
        );
      }
    return mesh(out);
  }
  const kekeRear = rearLettering.keke;
  const bd = fittedBusDecal(),
    kd = decal(kekeRear.width, kekeRear.height, kekeRear.y, kekeRear.z),
    titleMesh = mesh();
  let decals = [],
    kdecals = []; // Rear window graphics: six individual vinyl designs, with vehicle-local placement.
  function busSticker(lines, index, previousTexture) {
    // Transparent glass outside the individual cut-vinyl glyphs. No label backings.
    const w = 1152,
      h = 440,
      c = canvas(w, h),
      g = c.getContext('2d');
    const palettes = [
      { ink: '#E9A43A', depth: '#9B422D', edge: '#6D3026', relief: 13, shadow: 'rgba(22,14,9,.34)' },
      { ink: '#D85C45', depth: '#E7B94D', edge: '#953C2C', relief: 10, shadow: 'rgba(12,18,15,.30)' },
      { ink: '#159C72', base: '#E8CB3C', depth: '#A08B25', edge: '#137051', relief: 14, shadow: 'rgba(18,16,10,.30)' },
      { ink: '#95C744', depth: '#386D46', edge: '#46742F', relief: 12, shadow: 'rgba(21,14,10,.33)' },
      { ink: '#61B9C9', depth: '#2D6283', edge: '#315E76', relief: 11, shadow: 'rgba(16,18,22,.28)' },
      { ink: '#D98783', depth: '#853D46', edge: '#823E43', relief: 8, shadow: 'rgba(10,16,14,.26)' },
    ];
    const p = palettes[index % palettes.length];
    const font = (n) => {
      g.font = `800 ${n}px "Stick No Bills", "Arial Narrow", sans-serif`;
    };
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    function glyph(t, x, y, size, tilt = 0, slant = 0, stretch = 1) {
      g.save();
      g.translate(x, y);
      g.rotate(tilt);
      g.transform(stretch, 0, slant, 1, 0, 0);
      font(size);
      // Stronger offset shadow + relief so the cut-vinyl reads dimensional on the glass.
      g.fillStyle = p.shadow || 'rgba(18,12,8,.28)';
      for (let j = 3; j >= 1; j--) g.fillText(t, p.relief * 0.52 + j * 1.4, p.relief * 0.72 + j * 1.2);
      g.fillStyle = p.depth;
      for (let j = p.relief; j >= 1; j--) g.fillText(t, j * 0.68, j * 1.02);
      g.strokeStyle = p.edge;
      g.lineWidth = Math.max(1.2, size * 0.012);
      g.strokeText(t, 0, 0);
      if (p.base) {
        const metrics = g.measureText(t),
          top = -(metrics.actualBoundingBoxAscent || size * 0.45),
          bottom = metrics.actualBoundingBoxDescent || size * 0.35;
        let ink = g.createLinearGradient(0, top, 0, bottom);
        ink.addColorStop(0, p.ink);
        ink.addColorStop(0.79, p.ink);
        ink.addColorStop(0.79, p.base);
        ink.addColorStop(1, p.base);
        g.fillStyle = ink;
      } else g.fillStyle = p.ink;
      g.fillText(t, 0, 0);
      g.restore();
    }
    function line(t, x, y, maxW, size, tilt = 0, slant = 0) {
      font(size);
      size *= Math.min(1, maxW / Math.max(1, g.measureText(t).width));
      glyph(t, x, y, size, tilt, slant);
    }
    function arc(t, x, y, r, span, size, slant = 0) {
      let chars = [...t];
      font(size);
      let widths = chars.map((ch) => g.measureText(ch).width + size * 0.025),
        total = widths.reduce((a, b) => a + b, 0);
      if (total > r * span) {
        size *= (r * span) / total;
        font(size);
        widths = chars.map((ch) => g.measureText(ch).width + size * 0.025);
        total = widths.reduce((a, b) => a + b, 0);
      }
      let pos = -total / 2;
      for (let j = 0; j < chars.length; j++) {
        let a = (pos + widths[j] / 2) / r;
        pos += widths[j];
        glyph(chars[j], x + r * Math.sin(a), y + r * (1 - Math.cos(a)), size, a + 0.016 * Math.sin(j * 3.1), slant);
      }
    }
    switch (index) {
      case 0: // Long saying, staggered diagonals like hand-applied lettering.
        line(lines[0], 485, 115, 850, 113, -0.13, -0.11);
        line(lines[1], 637, 221, 930, 108, -0.13, -0.11);
        line(lines[2], 764, 328, 570, 100, -0.13, -0.11);
        break;
      case 1: // Slightly rising, stacked lines, vermilion face and yellow offset.
        line(lines[0], 545, 142, 930, 150, -0.12, -0.06);
        line(lines[1], 603, 276, 975, 148, -0.12, -0.06);
        break;
      case 2: // Green and ochre two-tone curved lettering.
        arc(lines[0], 576, 106, 505, 1.58, 177, -0.06);
        line(lines[1], 580, 290, 710, 150, 0, -0.045);
        break;
      case 3: // Three repetitions, slightly staggered, as individually applied cut vinyl.
        for (let row = 0; row < 3; row++) {
          let size = 140;
          font(size);
          let stretch = Math.min(1.75, 760 / Math.max(1, g.measureText(lines[0]).width));
          glyph(lines[0], 576 + [-30, 0, 30][row], 86 + row * 130, size, -0.045, -0.06, stretch);
        }
        break;
      case 4: // Two-line turquoise arch and blue relief, echoing the peace-makers reference.
        arc(lines[0], 576, 107, 630, 1.6, 141);
        line(lines[1], 576, 286, 925, 135);
        break;
      case 5: // One simple rising line, in the spirit of JUST DEY PLAY.
        line(lines[0], 576, 220, 960, 173, -0.17, -0.07);
        break;
    }
    // Scuffs confined to the actual lettering, leaving the rear glass transparent.
    let state = 90531 + index * 7919;
    const rand = () => {
      state = (1664525 * state + 1013904223) >>> 0;
      return state / 4294967296;
    };
    g.save();
    g.globalCompositeOperation = 'source-atop';
    for (let j = 0; j < 1050; j++) {
      let x = rand() * w,
        y = rand() * h;
      g.fillStyle = j % 3 === 0 ? 'rgba(234,221,196,.11)' : 'rgba(37,34,29,.11)';
      g.fillRect(x, y, 1 + rand() * 2.2, 1 + rand() * 1.7);
    }
    g.restore();
    g.save();
    g.globalCompositeOperation = 'destination-out';
    g.globalAlpha = 0.18;
    for (let j = 0; j < 70; j++) {
      let x = rand() * w,
        y = rand() * h;
      g.fillRect(x, y, 1 + rand() * 3, 1 + rand() * 2);
    }
    g.restore();
    let texCanvas = canvas(1024, 512),
      tg = texCanvas.getContext('2d');
    tg.drawImage(c, 0, 0, 1024, 512);
    const t = letteringTexture(texCanvas, previousTexture);
    return { texture: t, artwork: texCanvas };
  }
  // Compact cut-vinyl lettering for the smaller keke rear panes.
  function kekeSticker(lines, index, previousTexture) {
    const w = 1024,
      h = 512,
      c = canvas(w, h),
      g = c.getContext('2d', { willReadFrequently: true });
    const designs = [
      {
        ink: '#E5BA40',
        depth: '#287B65',
        edge: '#8C792D',
        rise: 12,
        curve: 1,
        tilt: 0,
        slant: -0.06,
        shadow: 'rgba(22,14,9,.34)',
      },
      {
        ink: '#60B9BC',
        depth: '#365D99',
        edge: '#306C78',
        rise: 8,
        curve: 0,
        tilt: -0.14,
        slant: 0,
        shadow: 'rgba(12,18,14,.28)',
      },
      {
        ink: '#28A47B',
        base: '#E6C743',
        depth: '#907C23',
        edge: '#146A50',
        rise: 13,
        curve: 1,
        tilt: 0,
        slant: -0.05,
        shadow: 'rgba(20,16,10,.30)',
      },
      {
        ink: '#DB7752',
        depth: '#AF4F35',
        edge: '#8C4732',
        rise: 10,
        curve: 0,
        tilt: -0.13,
        slant: -0.12,
        shadow: 'rgba(14,18,22,.27)',
      },
      {
        ink: '#9BC65B',
        depth: '#407C64',
        edge: '#557C39',
        rise: 7,
        curve: 0,
        tilt: 0.035,
        slant: 0,
        shadow: 'rgba(20,14,12,.28)',
      },
    ];
    const p = designs[index % designs.length],
      text = lines.join(' ');
    const font = (n) => {
      g.font = `800 ${n}px "Stick No Bills", "Arial Narrow", sans-serif`;
    };
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    function letter(t, x, y, size, tilt) {
      g.save();
      g.translate(x, y);
      g.rotate(tilt);
      g.transform(1, 0, p.slant, 1, 0, 0);
      font(size);
      g.fillStyle = p.shadow || 'rgba(18,12,8,.28)';
      for (let j = 3; j >= 1; j--) g.fillText(t, p.rise * 0.56 + j * 1.1, p.rise * 0.78 + j);
      g.fillStyle = p.depth;
      for (let j = p.rise; j > 0; j--) g.fillText(t, 0.72 * j, j * 1.03);
      g.strokeStyle = p.edge;
      g.lineWidth = Math.max(1.2, size * 0.012);
      g.strokeText(t, 0, 0);
      if (p.base) {
        const metrics = g.measureText(t),
          top = -(metrics.actualBoundingBoxAscent || size * 0.45),
          bottom = metrics.actualBoundingBoxDescent || size * 0.35;
        let ink = g.createLinearGradient(0, top, 0, bottom);
        ink.addColorStop(0, p.ink);
        ink.addColorStop(0.79, p.ink);
        ink.addColorStop(0.79, p.base);
        ink.addColorStop(1, p.base);
        g.fillStyle = ink;
      } else g.fillStyle = p.ink;
      g.fillText(t, 0, 0);
      g.restore();
    }
    let size = 178;
    font(size);
    size *= Math.min(1, 820 / Math.max(1, g.measureText(text).width));
    font(size);
    if (p.curve) {
      let chars = [...text],
        widths = chars.map((ch) => g.measureText(ch).width + size * 0.018),
        total = widths.reduce((a, b) => a + b, 0),
        r = Math.max(425, total / 1.58),
        pos = -total / 2;
      for (let j = 0; j < chars.length; j++) {
        let a = (pos + widths[j] / 2) / r;
        pos += widths[j];
        letter(chars[j], w / 2 + r * Math.sin(a), h * 0.4 + r * (1 - Math.cos(a)), size, a + 0.012 * Math.sin(j * 3.1));
      }
    } else letter(text, w / 2, h / 2, size, p.tilt);
    // Fit the painted bounds to the window; keep all transparent space outside the letters.
    const pixels = g.getImageData(0, 0, w, h).data;
    let x0 = w,
      y0 = h,
      x1 = -1,
      y1 = -1;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (pixels[(y * w + x) * 4 + 3] > 12) {
          x0 = Math.min(x0, x);
          y0 = Math.min(y0, y);
          x1 = Math.max(x1, x);
          y1 = Math.max(y1, y);
        }
      }
    let out = canvas(w, h),
      og = out.getContext('2d');
    if (x1 >= x0 && y1 >= y0) {
      let bw = x1 - x0 + 1,
        bh = y1 - y0 + 1,
        sc = Math.min((w * 0.86) / bw, (h * 0.66) / bh);
      let dw = bw * sc,
        dh = bh * sc;
      og.drawImage(c, x0, y0, bw, bh, (w - dw) / 2 + (index === 4 ? -12 : 0), (h - dh) / 2, dw, dh);
    }
    let state = 18321 + index * 7919;
    const rnd = () => {
      state = (1664525 * state + 1013904223) >>> 0;
      return state / 4294967296;
    };
    og.globalCompositeOperation = 'source-atop';
    for (let j = 0; j < 620; j++) {
      og.fillStyle = j % 3 === 0 ? 'rgba(234,221,196,.10)' : 'rgba(37,34,29,.10)';
      og.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 1.5);
    }
    og.globalCompositeOperation = 'source-over';
    const t = letteringTexture(out, previousTexture);
    return { texture: t, artwork: out };
  }
  // Paper labels share one atlas, and each vehicle's set is
  // one small mesh shaped to the bodywork, so a set costs a single draw.
  const STICKER_ATLAS = 1024, STICKER_HEIGHT = 256;
  const paperStickers = ['permit', 'seats', 'checked', 'radio'];
  const stickerCell = {
    paper: kind => [paperStickers.indexOf(kind) * 256, 0, 256, 256],
  };
  let stickerAtlas = null;
  function renderStickers() {
    const c = canvas(STICKER_ATLAS, STICKER_HEIGHT), g = c.getContext('2d');
    let state = 90173;
    const rnd = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const write = (text, x, y, width, size, fill, shadow = null) => {
      const font = px => { g.font = `800 ${px}px "Stick No Bills", "Arial Narrow", sans-serif`; };
      font(size);
      size *= Math.min(1, width / Math.max(1, g.measureText(text).width));
      font(size);
      if (shadow) { g.fillStyle = shadow; g.fillText(text, x + size * 0.05, y + size * 0.06); }
      g.fillStyle = fill;
      g.fillText(text, x, y);
    };
    const cream = '#E9DDBD', ink = '#2B2925';
    for (const kind of paperStickers) {
      const [x, y, w, h] = stickerCell.paper(kind), cx = x + w / 2;
      const [paper, band, top, main] = {
        permit: ['#E6DFC8', '#2F6B4A', 'IGÙN STREET', 'PAID'],
        seats: [cream, '#8E2A22', 'CARRIES', '14'],
        checked: ['#DCC36A', '#2C4F73', 'ROUTE UNION', 'OK'],
        radio: ['#E8E2D2', '#B5372C', 'WE LISTEN TO', 'FM 89.7'],
      }[kind];
      g.fillStyle = paper; g.fillRect(x + 16, y + 36, w - 32, h - 72);
      g.fillStyle = band; g.fillRect(x + 16, y + 36, w - 32, 52);
      write(top, cx, y + 64, w - 56, 44, cream);
      write(main, cx, y + 156, w - 60, 116, ink);
    }
    // Sun, sand and jet-washing: chips and scratches take small bites out of everything.
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 900; i++) {
      g.globalAlpha = 0.35 + rnd() * 0.65;
      const long = i % 9 === 0;
      g.fillRect(rnd() * STICKER_ATLAS, rnd() * STICKER_HEIGHT, long ? 6 + rnd() * 26 : 1 + rnd() * 4, long ? 1.2 : 1 + rnd() * 3.5);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    stickerAtlas = texture(c, stickerAtlas);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
  }
  // at(u, v) gives the flat panel point; the shared warp then bends it onto the body.
  function applySticker(out, type, cell, at, tilt = 0) {
    const [cx, cy, cw, ch] = cell, columns = 10, rows = 3;
    const point = (i, j) => {
      const u = i / columns, v = j / rows, a = u - 0.5, b = v - 0.5;
      return vehicleWarp(at(0.5 + a - b * tilt, 0.5 + b + a * tilt), type);
    };
    const tex = (i, j) => [(cx + cw * i / columns) / STICKER_ATLAS, (cy + ch * j / rows) / STICKER_HEIGHT];
    for (let j = 0; j < rows; j++) for (let i = 0; i < columns; i++)
      face([point(i, j), point(i + 1, j), point(i + 1, j + 1), point(i, j + 1)], [1, 1, 1], 1,
        [tex(i, j), tex(i + 1, j), tex(i + 1, j + 1), tex(i, j + 1)], out);
  }
  function stickerSet(type, index) {
    const out = [], lift = 0.007;
    const side = (cell, s, x, y, z, w, h, tilt) =>
      applySticker(out, type, cell, (u, v) => [s * (x + lift), y + (0.5 - v) * h, z + s * (u - 0.5) * w], tilt);
    const rear = (cell, x, y, z, w, h, tilt) =>
      applySticker(out, type, cell, (u, v) => [x - (u - 0.5) * w, y + (0.5 - v) * h, z + lift], tilt);
    // Most spots stay bare; a few vehicles carry a paper label or two.
    const slots = [null, 'permit', null, null, type === 'bus' ? 'seats' : 'radio', null, 'checked', 'radio'];
    const label = (k, place) => {
      const kind = slots[(index * 3 + k) % 8];
      if (kind) place(stickerCell.paper(kind));
    };
    if (type === 'bus') {
      label(0, cell => side(cell, 1, 0.93, 1.02, -1.0 + 0.04 * (index % 3), 0.17, 0.17, 0.06));
      label(2, cell => side(cell, -1, 0.93, 0.99, -1.0, 0.16, 0.16, -0.09));
      if (index % 2) label(5, cell => side(cell, 1, 0.93, 1.05, 1.37, 0.13, 0.13, -0.12));
      label(1, cell => rear(cell, 0.56, 1.02, 1.91, 0.16, 0.16, 0.1));
      if (index % 3 !== 1) label(4, cell => rear(cell, -0.7, 1.03, 1.91, 0.15, 0.15, -0.07));
    } else {
      // The canvas narrows toward the back, so its lettering follows the slope.
      const canvasSide = (cell, s, along, y, w, h, tilt) => applySticker(out, type, cell, (u, v) => {
        const high = y + (0.5 - v) * h, z = 0.51 + along + s * (u - 0.5) * w;
        return [s * (canopySide(high, z) + 2 * lift), high, z];
      }, tilt);
      label(0, cell => canvasSide(cell, 1, 0.25, 0.995, 0.13, 0.13, 0.07));
      label(3, cell => canvasSide(cell, -1, 0.22, 0.99, 0.125, 0.125, -0.08));
      if (index % 2) label(1, cell => rear(cell, 0.2, 0.795, 1.01, 0.12, 0.12, 0.09));
    }
    return mesh(out);
  }
  const stickerSets = {
    bus: Array.from({ length: 10 }, (_, i) => stickerSet('bus', i)),
    keke: Array.from({ length: 10 }, (_, i) => stickerSet('keke', i)),
  };
  function renderVehicleLettering() {
    renderStickers();
    decals = sayings.map((lines, i) => busSticker(lines, i, decals[i]?.texture));
    kdecals = shortSayings.map((lines, i) => kekeSticker(lines, i, kdecals[i]?.texture));
  }
  function* renderVehicleLetteringAsync() {
    renderStickers();
    if (shouldYield()) yield;
    for (let i = 0; i < sayings.length; i++) {
      decals[i] = busSticker(sayings[i], i, decals[i]?.texture);
      if (shouldYield()) yield;
    }
    for (let i = 0; i < shortSayings.length; i++) {
      kdecals[i] = kekeSticker(shortSayings[i], i, kdecals[i]?.texture);
      if (shouldYield()) yield;
    }
  }
  function* typography() {
    // Marching triangles preserve the counters in A, O, R, etc. and interpolate smooth outlines.
    let out = [],
      res = 48,
      px = (res * 168) / 256,
      glyphs = new Map(),
      lines = [
        [gateInscription[0], 6.14, 0.48, 2.65],
        [gateInscription[1], 5.63, 0.36, 1.05],
      ];
    function makeGlyph(ch) {
      let c = canvas(res, res),
        g = c.getContext('2d', { willReadFrequently: true });
      g.font = `800 ${px}px "Stick No Bills", "Arial Narrow", sans-serif`;
      g.fillStyle = 'white';
      g.textAlign = 'center';
      g.textBaseline = 'alphabetic';
      let cap = g.measureText('H').actualBoundingBoxAscent || px * 0.72,
        w = g.measureText(ch).width / px;
      g.fillText(ch, res / 2, res / 2 + cap / 2);
      let a = g.getImageData(0, 0, res, res).data,
        front = [],
        edge = [],
        xmin = res,
        xmax = 0,
        ymin = res,
        ymax = 0;
      let at = (x, y) => a[(y * res + x) * 4 + 3] / 255;
      const full = (x, y) => at(x, y) >= 0.5 && at(x + 1, y) >= 0.5 && at(x, y + 1) >= 0.5 && at(x + 1, y + 1) >= 0.5;
      function triangle(p) {
        let q = [],
          cuts = [];
        for (let i = 0; i < 3; i++) {
          let u = p[i],
            v = p[(i + 1) % 3],
            inside = u[2] >= 0.5,
            next = v[2] >= 0.5;
          if (inside) q.push(u.slice(0, 2));
          if (inside !== next) {
            let t = (0.5 - u[2]) / (v[2] - u[2]),
              h = [u[0] + t * (v[0] - u[0]), u[1] + t * (v[1] - u[1])];
            q.push(h);
            cuts.push(h);
          }
        }
        if (q.length >= 3) front.push(q);
        if (cuts.length === 2) edge.push(cuts);
      }
      for (let y = 0; y < res - 1; y++)
        for (let x = 0; x < res - 1;) {
          let a = at(x, y),
            b = at(x + 1, y),
            c = at(x + 1, y + 1),
            d = at(x, y + 1);
          if (full(x, y)) {
            let start = x;
            while (x < res - 1 && full(x, y)) x++;
            front.push([
              [start, y],
              [x, y],
              [x, y + 1],
              [start, y + 1],
            ]);
            continue;
          }
          if (Math.max(a, b, c, d) >= 0.5) {
            let A = [x, y, a],
              B = [x + 1, y, b],
              C = [x + 1, y + 1, c],
              D = [x, y + 1, d];
            triangle([A, B, C]);
            triangle([A, C, D]);
          }
          x++;
        }
      for (const q of front)
        for (const [x, y] of q) {
          xmin = Math.min(xmin, x);
          xmax = Math.max(xmax, x);
          ymin = Math.min(ymin, y);
          ymax = Math.max(ymax, y);
        }
      return { w, front, edge, xmin, xmax, ymin, ymax };
    }
    for (const ch of new Set(lines.map((l) => l[0]).join(''))) {
      if (shouldYield()) yield;
      glyphs.set(ch, makeGlyph(ch));
    }
    const slips = [
      { line: 0, index: 2, angle: -9, drop: 0.025, yaw: 7 },
      { line: 0, index: 8, angle: 7, drop: 0.035, yaw: -10 },
      { line: 0, index: 19, angle: -6, drop: 0.025, yaw: 5 },
      { line: 0, index: 29, angle: 11, drop: 0.048, yaw: 10 },
      { line: 0, index: 37, angle: -8, drop: 0.035, yaw: -8 },
      { line: 1, index: 4, angle: -8, drop: 0.023, yaw: 8 },
      { line: 1, index: 12, angle: 10, drop: 0.035, yaw: -9 },
      { line: 1, index: 17, angle: -5, drop: 0.018, yaw: 6 },
    ];
    for (let line = 0; line < lines.length; line++) {
      let [s, r, em, span] = lines[line],
        points = [],
        total = 0,
        last = null;
      for (let i = 0; i <= 600; i++) {
        let t = PI / 2 + span / 2 - (span * i) / 600,
          p = arch(r, t, -0.53);
        if (last) total += Math.hypot(p[0] - last[0], p[1] - last[1]);
        points.push({ t, d: total });
        last = p;
      }
      let chars = [...s],
        track = 0.037,
        advances = chars.map(ch => glyphs.get(ch).w * em * (ch === " " ? 3.5 : 1)),
        width = advances.reduce((sum, advance) => sum + advance, 0) + (chars.length - 1) * track,
        sc = Math.min(1, (total * 0.96) / width);
      em *= sc;
      track *= sc;
      let cursor = (total - width * sc) / 2;
      for (let j = 0; j < chars.length; j++) {
        if (shouldYield()) yield;
        let ch = chars[j],
          m = glyphs.get(ch),
          a = advances[j] * sc,
          target = cursor + a / 2;
        cursor += a + track;
        if (!m.front.length) continue;
        let i = 1;
        while (i < points.length - 1 && points[i].d < target) i++;
        let p = points[i - 1],
          q = points[i],
          t = p.t + (q.t - p.t) * C((target - p.d) / Math.max(0.001, q.d - p.d), 0, 1),
          center = arch(r, t, -0.53),
          tx = Math.sin(t),
          ty = -0.76 * Math.cos(t),
          l = Math.hypot(tx, ty);
        tx /= l;
        ty /= l;
        let slip = slips.find((k) => k.line === line && k.index === j),
          angle = ((slip ? slip.angle : 1.6 * Math.sin(j * 7.31 + line)) * PI) / 180,
          tilt = ((slip ? slip.yaw : 1.1 * Math.sin(j * 4.3)) * PI) / 180,
          drop = slip ? slip.drop : 0.005 * Math.sin(j * 2.7),
          scale = em / px,
          thick = em * (0.105 + 0.022 * Math.sin(j * 1.7)),
          co = Math.cos(angle),
          si = Math.sin(angle),
          ct = Math.cos(tilt),
          st = Math.sin(tilt);
        // The back edge of a loose character still touches the masonry; the other edge lifts away.
        let extent = Math.max(Math.abs(m.xmin - res / 2), Math.abs(m.xmax - res / 2)) * scale,
          back = -0.534 - Math.abs(st) * extent;
        function P([x, y], z) {
          let X = (x + 0.5 - res / 2) * scale,
            Y = (res / 2 - y - 0.5) * scale,
            XX = X * ct - z * st,
            Z = X * st + z * ct,
            u = XX * co - Y * si,
            v = XX * si + Y * co;
          return [center[0] + u * tx - v * ty, center[1] + u * ty + v * tx - drop, back + Z];
        }
        let gold = shade('#D3B56C', 0.96 + 0.07 * Math.sin(j * 1.91 + line)),
          side = shade('#9E793D', 0.94 + 0.08 * Math.sin(j * 3.4));
        for (const q of m.front) {
          face(
            q.map((v) => P(v, -thick)),
            gold,
            14,
            null,
            out,
          );
          face(
            q
              .slice()
              .reverse()
              .map((v) => P(v, 0)),
            side,
            14,
            null,
            out,
          );
        }
        for (const [a, b] of m.edge) face([P(a, 0), P(b, 0), P(b, -thick), P(a, -thick)], side, 14, null, out);
      }
    }
    upload(titleMesh, out);
  }
  yield* typography();
  if (shouldYield()) yield;
  yield* renderVehicleLetteringAsync();
  if (shouldYield()) yield;
  let disposed = false;
  let refreshPlateTextures = null;
  const letteringSample = [
    ...sayings,
    ...shortSayings,
    'IGÙN STREET, 89.7 RESTITUTION FM THE VOICE OF UNCONDITIONAL RESTITUTION ON AIR 0123456789',
  ].flat().join(' ');
  const waitNextFrame = () => new Promise(resolve => {
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => resolve());
    else setTimeout(resolve, 0);
  });
  Promise.all([
    document.fonts?.load('700 48px "Stick No Bills"', letteringSample),
    document.fonts?.load('800 160px "Stick No Bills"', letteringSample),
  ]).then(async results => {
    const loaded = results.some(fonts => Array.isArray(fonts) && fonts.length > 0);
    if (!loaded || disposed) return;
    if (!yieldEnabled) {
      prepareTexture();
      renderVehicleLettering();
      restitutionFm?.renderLettering();
      refreshPlateTextures?.();
      renderer.resetState();
      return;
    }
    const tasks = [
      renderStickers,
      ...sayings.map((lines, i) => () => { decals[i] = busSticker(lines, i, decals[i]?.texture); }),
      ...shortSayings.map((lines, i) => () => { kdecals[i] = kekeSticker(lines, i, kdecals[i]?.texture); }),
      () => { restitutionFm?.renderLettering(); },
      () => { refreshPlateTextures?.(); },
    ];
    for (const runTask of tasks) {
      await waitNextFrame();
      if (disposed) return;
      prepareTexture();
      runTask();
      renderer.resetState();
    }
  }).catch(() => { /* Retain the fallback decals if the font cannot load. */ });
  const hc = canvas(128, 128),
    hg = hc.getContext('2d'),
    grad = hg.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [a, b] of [
    [0, 0.82],
    [0.08, 0.64],
    [0.23, 0.33],
    [0.46, 0.12],
    [0.70, 0.032],
    [0.88, 0.007],
    [1, 0],
  ])
    grad.addColorStop(a, `rgba(255,255,255,${b})`);
  hg.fillStyle = grad;
  hg.fillRect(0, 0, 128, 128);
  const haloTex = texture(hc);
  // A lumpy, soft-edged puff: flat in the middle, so smoke never looks like a light.
  const smokeCanvas = canvas(128, 128), smokeContext = smokeCanvas.getContext('2d');
  for (const [x, y, r] of [[64, 66, 40], [44, 56, 27], [84, 52, 29], [52, 84, 26], [82, 82, 24], [66, 38, 23]]) {
    const puff = smokeContext.createRadialGradient(x, y, 0, x, y, r);
    puff.addColorStop(0, 'rgba(255,255,255,.34)');
    puff.addColorStop(.5, 'rgba(255,255,255,.2)');
    puff.addColorStop(1, 'rgba(255,255,255,0)');
    smokeContext.fillStyle = puff;
    smokeContext.fillRect(0, 0, 128, 128);
  }
  const smokeTex = texture(smokeCanvas);
  function contactShadow(w, l, alpha) {
    let a = [];
    face(
      [
        [-w / 2, -0.009, -l / 2],
        [w / 2, -0.009, -l / 2],
        [w / 2, -0.009, l / 2],
        [-w / 2, -0.009, l / 2],
      ],
      [0, 0, 0],
      alpha,
      UV,
      a,
    );
    return mesh(a);
  }
  const busShadow = contactShadow(2.4, 4.65, 0.7),
    kekeShadow = contactShadow(1.8, 2.88, 0.65);

  // Lightweight cinematic vehicle lighting geometry (zero shadow maps, static GPU buffers):
  // 1) Volumetric soft-edge atmospheric headlight cones (mode 15) with smooth outward normals.
  // 2) Ground-projected asymmetric low-beam carpets + rear brake/taillight road wash (mode 16).
  function vehicleVolumetricBeams(lampsList, type) {
    const out = [];
    const segs = 18;
    const rings = [0, 0.22, 0.58, 1];
    const isBus = type === 'bus';
    const shells = isBus
      ? [
          { len: 8.2, r0: 0.095, rx1: 1.18, ry1: 0.72, drop: 0.072, splay: 0.042, col: [0.94, 0.98, 1], alpha: 0.145, layer: 0 },
          { len: 6.8, r0: 0.135, rx1: 2.05, ry1: 1.12, drop: 0.064, splay: 0.06, col: [0.76, 0.87, 1], alpha: 0.068, layer: 1 },
        ]
      : [
          { len: 6.6, r0: 0.075, rx1: 0.95, ry1: 0.60, drop: 0.084, splay: 0, col: [0.94, 0.98, 1], alpha: 0.15, layer: 0 },
          { len: 5.4, r0: 0.11, rx1: 1.65, ry1: 0.94, drop: 0.075, splay: 0, col: [0.76, 0.87, 1], alpha: 0.072, layer: 1 },
        ];
    const pushTri = (a, b, c, col, alpha) => {
      out.push(
        a[0], a[1], a[2], col[0], col[1], col[2], alpha, a[3], a[4], a[5], a[6], a[7],
        b[0], b[1], b[2], col[0], col[1], col[2], alpha, b[3], b[4], b[5], b[6], b[7],
        c[0], c[1], c[2], col[0], col[1], col[2], alpha, c[3], c[4], c[5], c[6], c[7],
      );
    };
    for (const lamp of lampsList) {
      if (lamp.kind !== 2) continue;
      const [lx, ly, lz] = vehicleWarp(lamp.p, type);
      const sideSign = Math.sign(lx);
      for (const sh of shells) {
        const ringPts = rings.map(t => {
          const dist = t * sh.len;
          const zc = lz - 0.015 - dist;
          const yc = ly - sh.drop * dist;
          const xc = lx + sideSign * sh.splay * dist;
          const rx = sh.r0 + (sh.rx1 - sh.r0) * Math.pow(t, 0.88);
          const ry = sh.r0 + (sh.ry1 - sh.r0) * Math.pow(t, 0.92);
          const pts = [];
          for (let i = 0; i <= segs; i++) {
            const ang = (i / segs) * 2 * PI;
            const cx = Math.cos(ang), cy = Math.sin(ang);
            const vx = xc + cx * rx;
            const vy = Math.max(0.03, yc + cy * ry);
            const vz = zc;
            let nx = cx / rx, ny = cy / ry, nz = 0.06;
            const nl = Math.hypot(nx, ny, nz) || 1;
            pts.push([vx, vy, vz, t, sh.layer, nx / nl, ny / nl, nz / nl]);
          }
          return pts;
        });
        for (let r = 0; r < rings.length - 1; r++) {
          for (let i = 0; i < segs; i++) {
            const a = ringPts[r][i], b = ringPts[r + 1][i], c = ringPts[r + 1][i + 1], d = ringPts[r][i + 1];
            pushTri(a, b, c, sh.col, sh.alpha);
            pushTri(a, c, d, sh.col, sh.alpha);
          }
        }
      }
    }
    return mesh(out);
  }
  function vehicleGroundBeams(isBus) {
    const out = [];
    const y = -0.0065;
    const zNear = isBus ? -1.94 : -1.16;
    const zFar = isBus ? -16.4 : -12.6;
    const wBeam = isBus ? 4.85 : 3.35;
    // Forward projected low-beam carpet (rectangular quad avoids trapezoid UV skew)
    face(
      [
        [-wBeam, y, zNear],
        [wBeam, y, zNear],
        [wBeam, y, zFar],
        [-wBeam, y, zFar],
      ],
      [1, 0.94, 0.76],
      isBus ? 1 : 2,
      UV,
      out,
    );
    // Rear taillight / brake road wash (col.r stores rear bumper local Z offset)
    const rearZ = isBus ? 1.91 : 1.02;
    const rearFar = rearZ + (isBus ? 4.6 : 3.5);
    const rwBeam = isBus ? 2.55 : 1.85;
    face(
      [
        [-rwBeam, y, rearZ],
        [rwBeam, y, rearZ],
        [rwBeam, y, rearFar],
        [-rwBeam, y, rearFar],
      ],
      [rearZ, 0.08, 0.03],
      3,
      UV,
      out,
    );
    return mesh(out);
  }
  const busVolBeam = vehicleVolumetricBeams(buses[0][0].lights, 'bus'),
    kekeVolBeam = vehicleVolumetricBeams(kekes[0].lights, 'keke'),
    busGroundBeam = vehicleGroundBeams(true),
    kekeGroundBeam = vehicleGroundBeams(false);

  // Baked static ground contact & canopy shadows across Igùn Street (drawn in one pass).
  const streetShadows = (() => {
    const out = [];
    const yGround = -0.0115;
    const addRect = (cx, cz, w, d, alpha, y = yGround) => {
      if (w <= 0.02 || d <= 0.02 || alpha <= 0.01) return;
      face(
        [
          [cx - w / 2, y, cz - d / 2],
          [cx + w / 2, y, cz - d / 2],
          [cx + w / 2, y, cz + d / 2],
          [cx - w / 2, y, cz + d / 2],
        ],
        [0, 0, 0],
        alpha,
        UV,
        out,
      );
    };
    const addDisc = (cx, cz, rx, rz, alpha, y = yGround) => {
      if (rx <= 0.02 || rz <= 0.02 || alpha <= 0.01) return;
      face(
        [
          [cx - rx, y, cz - rz],
          [cx + rx, y, cz - rz],
          [cx + rx, y, cz + rz],
          [cx - rx, y, cz + rz],
        ],
        [1, 0, 0],
        alpha,
        UV,
        out,
      );
    };
    // Market stalls: soft overhead canopy shade + tight post contact bases.
    for (const stall of stalls) {
      const corners = [
        canopyPoint(stall, 0, 0),
        canopyPoint(stall, 0, 1),
        canopyPoint(stall, 1, 0),
        canopyPoint(stall, 1, 1),
      ];
      const xs = corners.map(p => p[0]);
      const zs = corners.map(p => p[2]);
      const left = Math.min(...xs), right = Math.max(...xs);
      const near = Math.min(...zs), far = Math.max(...zs);
      addRect((left + right) * 0.5 + stall.side * 0.16, (near + far) * 0.5, (right - left) + 0.65, (far - near) + 0.65, 0.46);
      for (const [foot] of stall.posts) {
        addDisc(foot[0], foot[2], 0.28, 0.28, 0.52);
      }
    }
    // Buildings & verandas: grounded sidewalk apron + recessed veranda shade.
    for (const h of houses) {
      if (h.isLandmark || !h.veranda) continue;
      const front = h.veranda.front;
      const recess = h.veranda.recess;
      addRect(front - h.side * 0.48, h.z, 1.35, h.d + 0.5, 0.44);
      addRect((front + recess) * 0.5, h.z, Math.abs(recess - front) + 0.4, h.d + 0.25, 0.52);
    }
    addRect(cathedral.front + .1, cathedral.z, 2.2, cathedral.d + .5, .46);
    addRect(-7.9, cathedral.z, 2.6, 7.3, .5);
    if (restitutionFm) {
      addDisc(restitutionFm.rotundaX, restitutionFm.rotundaZ, restitutionFm.rotundaR + 1.45, restitutionFm.rotundaR + 1.45, 0.48);
      addRect(restitutionFm.frontX - restitutionFm.side * 0.55, restitutionFm.z, 1.6, restitutionFm.d + 0.6, 0.44);
    }
    // Entrance arch pillars + soft overhead gate shadow band across roadway.
    for (const side of [-1, 1]) {
      const cx = side * (archInner + archOuter) * 0.5;
      addRect(cx, 0, (archOuter - archInner) + 1.2, archDepth * 2 + 1.35, 0.62);
    }
    addRect(0, 0.1, archInner * 2 + 1.1, archDepth * 2 + 2.2, 0.34);
    // Entrance parasols: wide tilted canopy shade + ballast foot anchor.
    for (const u of entranceUmbrellaSpecs) {
      addDisc(u.x - u.tilt[0] * 0.8, u.z - u.tilt[1] * 0.8, u.r * 1.15, u.r * 1.15, 0.52);
      addDisc(u.x, u.z, 0.42, 0.42, 0.62);
    }
    // Streetlight & entrance poles.
    for (const side of [-1, 1]) {
      for (const z of poleStations) addDisc(side * 7, z, 0.45, 0.45, 0.50);
      for (let z = 8; z < 122; z += 24) addDisc(side * 24, z, 0.45, 0.45, 0.45);
    }
    for (const p of entrancePoles) addDisc(p.x, p.z, 0.45, 0.45, 0.50);
    // Ground-level street props (chairs, tables, stands).
    for (const [x0, y0, z0, x1, , z1] of streetPropBoxes) {
      if (y0 > 0.18) continue;
      addRect((x0 + x1) * 0.5, (z0 + z1) * 0.5, (x1 - x0) + 0.32, (z1 - z0) + 0.32, 0.44);
    }
    // Surrounding neighborhood trees.
    for (const t of neighborhoodTrees) addDisc(t.x, t.z, 2.75, 2.75, 0.46);
    return mesh(out);
  })();

  // Baked universal streetlight, stall, and neon ground pools (mode 17, 1 static draw call),
  // downward humid-air streetlight mist cones (mode 18, 1 static draw call),
  // and 9-slice rectangular optical neon bloom auras (mode 19, 1 static draw call).
  function buildStreetLightPools(lampsList, stallList, neonList = [], radioStation = null) {
    const out = [];
    const yGround = -0.0125;
    const pushPool = (cx, cz, rx, rz, col, alpha, lampPos) => {
      const [lx, ly, lz] = lampPos;
      const pts = [
        [cx - rx, yGround, cz - rz, 0, 0],
        [cx + rx, yGround, cz - rz, 1, 0],
        [cx + rx, yGround, cz + rz, 1, 1],
        [cx - rx, yGround, cz + rz, 0, 1],
      ];
      const tri = (a, b, d) => {
        out.push(
          a[0], a[1], a[2], col[0], col[1], col[2], alpha, a[3], a[4], lx, ly, lz,
          b[0], b[1], b[2], col[0], col[1], col[2], alpha, b[3], b[4], lx, ly, lz,
          d[0], d[1], d[2], col[0], col[1], col[2], alpha, d[3], d[4], lx, ly, lz,
        );
      };
      tri(pts[0], pts[1], pts[2]);
      tri(pts[0], pts[2], pts[3]);
    };
    for (const p of lampsList) {
      const [lx, ly, lz] = p;
      // Asymmetric Type-III cobra-head roadway optics throw slightly toward the lane center.
      const roadShift = -Math.sign(lx) * (Math.abs(lx) < 12 ? 0.72 : 0.55);
      pushPool(lx + roadShift, lz, 7.2, 7.8, shadeColor(p, [1.0, 0.74, 0.36]), 1.0, [lx, ly, lz]);
    }
    for (const p of stallList) {
      pushPool(p[0], p[2], 3.2, 3.6, [1.0, 0.81, 0.46], 0.68, p);
    }
    for (const sign of neonList) {
      const col = rgb(sign.spec.color);
      const y = (sign.bottom + sign.top) * 0.5;
      const signW = sign.faces?.reduce((m, f) => Math.max(m, f.width || 0), 3.2) || 3.2;
      pushPool(sign.front - sign.side * 1.45, sign.z, 4.4, Math.max(4.4, signW * 0.75 + 2.4), col, 0.44, [sign.front - sign.side * 0.25, y, sign.z]);
    }
    if (radioStation?.onAirTicker && radioStation.onAirSignBounds) {
      const b = radioStation.onAirSignBounds;
      const col = rgb(radioStation.onAirTicker.spec.color);
      const y = (b.bottom + b.top) * 0.5;
      pushPool(b.front - 1.35, b.z, 3.6, 3.8, col, 0.42, [b.front - 0.2, y, b.z]);
    }
    return mesh(out);
  }
  function buildStreetLightCones(lampsList, stallList = []) {
    const out = [];
    const segs = 20;
    const rings = [0, 0.16, 0.44, 0.74, 1];
    const pushTri = (a, b, c, col, alpha) => {
      out.push(
        a[0], a[1], a[2], col[0], col[1], col[2], alpha, a[3], a[4], a[5], a[6], a[7],
        b[0], b[1], b[2], col[0], col[1], col[2], alpha, b[3], b[4], b[5], b[6], b[7],
        c[0], c[1], c[2], col[0], col[1], col[2], alpha, c[3], c[4], c[5], c[6], c[7],
      );
    };
    const addCone = (lx, ly, lz, yBottom, r0, r1, zStretch, tiltX, col, alpha, layer) => {
      const yTop = ly - 0.035;
      const height = Math.max(0.8, yTop - yBottom);
      const slope = (r1 - r0) / height;
      const ringPts = rings.map(t => {
        const y = yTop - t * height;
        const xc = lx + tiltX * t;
        const r = r0 + (r1 - r0) * t;
        const rx = r, rz = r * zStretch;
        const pts = [];
        for (let i = 0; i <= segs; i++) {
          const ang = (i / segs) * 2 * PI;
          const cx = Math.cos(ang), cz = Math.sin(ang);
          let nx = cx, ny = slope, nz = cz / zStretch;
          const nl = Math.hypot(nx, ny, nz) || 1;
          pts.push([xc + cx * rx, y, lz + cz * rz, t, layer, nx / nl, ny / nl, nz / nl]);
        }
        return pts;
      });
      for (let r = 0; r < rings.length - 1; r++) {
        for (let i = 0; i < segs; i++) {
          const a = ringPts[r][i], b = ringPts[r + 1][i], c = ringPts[r + 1][i + 1], d = ringPts[r][i + 1];
          pushTri(a, b, c, col, alpha);
          pushTri(a, c, d, col, alpha);
        }
      }
    };
    for (const lamp of lampsList) {
      const [lx, ly, lz] = lamp;
      const tiltX = -Math.sign(lx) * (Math.abs(lx) < 12 ? 0.62 : 0.42);
      // Straight-sided inner light shaft + soft outer humid-air scatter cone visually connect fixture to ground pool.
      addCone(lx, ly, lz, 0.14, 0.18, 2.15, 1.10, tiltX, shadeColor(lamp, [1.0, 0.88, 0.56]), 0.22, 0);
      addCone(lx, ly, lz, 0.20, 0.28, 3.15, 1.14, tiltX * 1.08, shadeColor(lamp, [1.0, 0.74, 0.34]), 0.11, 1);
    }
    for (const [sx, sy, sz] of stallList) {
      addCone(sx, sy, sz, 0.18, 0.14, 1.75, 1.08, -Math.sign(sx) * 0.18, [1.0, 0.84, 0.50], 0.18, 0);
      addCone(sx, sy, sz, 0.28, 0.20, 2.50, 1.10, -Math.sign(sx) * 0.22, [1.0, 0.72, 0.34], 0.08, 1);
    }
    return mesh(out);
  }
  const streetLightPools = buildStreetLightPools(lamps, stallLights, neonSigns, restitutionFm),
    // A bare bulb shines every way, so only the hooded street lamps throw a cone.
    streetLightCones = buildStreetLightCones(lamps),
    bulbs = mesh(bulbVerts),
    bulbMap = gl.createTexture(),
    signMap = gl.createTexture();
  // The building that always gets its light back last.
  const lateHouse = houses.filter(house => !house.isRestitutionFmSlot && house !== clinic)[Math.floor(houses.length * .4)];
  if (lateHouse) powerGrid = createPowerGrid([Math.sign(lateHouse.x), lateHouse.z]);
  const livingLamps = createLivingLamps(lamps);
  const signLights = createSignLight([...neonSigns, restitutionFm?.onAirTicker].filter(Boolean), tickerOffset);
  // Bare bulbs burn low under the canopies that carry a sign, so its colour can be seen.
  for (const bulb of stallLights) {
    bulb.dim = neonSigns.some(({ stall }) => stall && stall.side === Math.sign(bulb[0]) && Math.abs(stall.z - bulb[2]) < .1) ? .4 : 1;
  }
  // Everything small and warm that falls on people and jewellery.
  const warmLights = clinicLamp ? [...stallLights, clinicLamp] : stallLights;
  textures.push(bulbMap, signMap);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  for (const [unit, map, wide, high, pixels, filter] of [
    [gl.TEXTURE5, bulbMap, BULB_BINS, 2, bulbTable(stallLights), 'NEAREST'], [gl.TEXTURE6, signMap, PATCHES, SIGN_ROWS, signLights.map, 'LINEAR'],
  ]) {
    gl.activeTexture(unit);
    gl.bindTexture(gl.TEXTURE_2D, map);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, wide, high, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    for (const [name, value] of [['MIN_FILTER', filter], ['MAG_FILTER', filter], ['WRAP_S', 'CLAMP_TO_EDGE'], ['WRAP_T', 'CLAMP_TO_EDGE']]) {
      gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${name}`], gl[value]);
    }
  }
  gl.activeTexture(gl.TEXTURE0);
  // Every lamp's own pool or cone comes first in its mesh, so one that dims can be drawn by itself.
  function drawLampLight(m, mode, each) {
    draw(m, mode, null, 0, 0);
    const runs = lampRuns(lamps), rest = lamps.length * each;
    // The stalls and signs that follow run on with a last lamp at full strength.
    if (runs.at(-1)?.[2] === 1) runs.at(-1)[1] += (m.n - rest) / each;
    else runs.push([lamps.length, (m.n - rest) / each, 1]);
    for (const [first, count, power] of runs) {
      if (power <= 0.001 || !count) continue;
      gl.uniform1f(U.streetSet, settings.street * power);
      gl.drawArrays(gl.TRIANGLES, first * each, count * each);
    }
    gl.uniform1f(U.streetSet, settings.street);
  }

  let turns = 0, horns = 0, detours = 0;
  const firstJamDelay = 14;
  let clock = 0,
    nextJam = firstJamDelay,
    blocker = null,
    jamTime = 0,
    spawnTimer = 0,
    traffic = [],
    cam = { x: 0, y: 2, z: -17, yaw: 0, pitch: -0.025, f: 572 },
    projection = null; // Route vehicles around the entrance, clear of the cast.
  const near = -0.9,
    far = 128;
  // Clear of the angled bays and parked collectors, with room for an okada between the two lanes.
  const laneOffset = 1.6;
  function makeV(plateId, type, z, dir, rate, index, extra = false) {
    return Object.defineProperty({
      type,
      start: z,
      z,
      dir,
      lane: dir * laneOffset,
      x: dir * laneOffset,
      a: dir === 1 ? PI : 0,
      index,
      rate,
      v: rate,
      travel: 0,
      turn: 0,
      state: 'cruise',
      bay: null,
      path: null,
      route: null,
      wait: 0,
      patience: rand(1, 4.2),
      cooldown: 0,
      dwell: 0,
      nextPark: rand(0, 12),
      lightsOff: false,
      brake: false,
      length: type === 'bus' ? 4.90 : 2.89,
      width: type === 'bus' ? 2.19 : 1.63,
      extra,
      retire: false,
      remove: false,
      cornering: false,
      pitch: type === 'bus' ? rand(225, 280) : rand(390, 490),
    }, "plateNumber", { value: `${String(plateId).padStart(5, "0")}`, enumerable: true });
  }
  const collectionCurbOffset = 4.8; // Right against the roadside, so an okada can filter past.
  const collectionVehicleType = Math.random() < 0.5 ? 'bus' : 'keke';
  const collectionVehicle = makeV(14, collectionVehicleType, 9.5, 1, 2.2, 7);
  collectionVehicle.collector = true;
  collectionVehicle.lane = collectionCurbOffset;
  const cashVehicle = makeV(15, collectionVehicleType === 'bus' ? 'keke' : 'bus', 14.5, 1, 2.2, 8);
  cashVehicle.collector = true;
  let activeCashVehicle = cashVehicle;
  let cashFollowDirection;
  cashVehicle.lane = -collectionCurbOffset;
  const umbrellaKeke = makeV(5, 'keke', -2.45, 1, 6.9, 1);
  const fleet = [
      makeV(1, 'bus', 34, -1, 3.1, 0),
      makeV(2, 'bus', 55, -1, 4.6, 1),
      makeV(3, 'bus', 6, 1, 3.5, 2),
      makeV(4, 'keke', 68, -1, 6.7, 0),
      umbrellaKeke,
      makeV(6, 'keke', 147, -1, 5.7, 2, true),
      makeV(7, 'keke', -27, 1, 6.2, 3, true),
      makeV(8, 'keke', -27, 1, 5.9, 4, true),
      makeV(9, 'bus', 4, 1, 3.8, 3),
      makeV(10, 'bus', 22, -1, 4.1, 4),
      makeV(11, 'bus', 26, 1, 3.5, 5),
      makeV(12, 'keke', 36, -1, 6.4, 3),
      makeV(13, 'keke', 14, 1, 6, 4),
      collectionVehicle,
      cashVehicle,
    ],
    extras = [
      makeV(16, 'keke', -27, 1, 6.8, 2, true),
      makeV(17, 'bus', 147, -1, 4.6, 1, true),
      makeV(18, 'keke', 147, -1, 6.1, 3, true),
      makeV(19, 'keke', -27, 1, 7.2, 4, true),
      makeV(20, 'bus', -27, 1, 4.4, 2, true),
      makeV(21, 'keke', 147, -1, 5.9, 1, true),
    ];
  // The powered fleet contains 12 vehicles, including both collection vehicles.
  const poweredFleet = fleet.filter(vehicle => !vehicle.extra);
  const outageFleet = [...extras, ...fleet.filter(vehicle => vehicle.extra)];
  // Angled, but never with a corner out in the lane: one parked bus there holds up the whole street.
  const bays = [
    ['bus', 4.65, 4, 1, 0.2],
    ['bus', -4.65, 22, -1, -0.22],
    ['bus', 4.65, 26, 1, -0.22],
    ['keke', -4.65, 36, -1, 0.38],
    ['keke', 4.65, 14, 1, -0.31],
  ].map((a) => ({ type: a[0], x: a[1], z: a[2], dir: a[3], a: a[4], owner: null }));
  const plateFace = ({ width, y, z }) => decal(width, width / IGUN_PLATE_ASPECT, y, z);
  const rearPlateMeshes = {
    bus: plateFace(REAR_PLATES.bus),
    keke: plateFace(REAR_PLATES.keke),
  };

  function plateTexture(number, existingTexture = null) {
    const artwork = drawIgunPlate(number);
    return letteringTexture(artwork, existingTexture);
  }
  const plateTextures = new Map([...fleet, ...extras].map(vehicle =>
    [vehicle.plateNumber, plateTexture(vehicle.plateNumber)]));
  refreshPlateTextures = () => {
    for (const [plateNumber, existing] of plateTextures) {
      plateTexture(plateNumber, existing);
    }
  };

  const baseYaw = (v) => (v.dir === 1 ? PI : 0);
  const brain = createTrafficBrain({ sample, baseYaw, pathOf: v => departureSignals.get(v)?.path || v.route || v.path });
  let extractionBike = null;
  let extractionTarget = null;
  const departingExtractionBikes = [];
  function cancelExtractionMotorcycle() {
    if (!extractionBike) return;
    traffic = traffic.filter(v => v !== extractionBike);
    extractionBike = null;
    extractionTarget = null;
  }
  function departExtractionMotorcycle() {
    const v = extractionBike;
    if (!v || v.departing) return;
    v.departing = true;
    v.exitZ = v.dir > 0 ? 125 : 8;
    v.exitX = v.x;
    v.exitDir = v.exitZ > 60 ? 1 : -1;
    v.exitReached = Math.abs(v.z - v.exitZ) < 1.2;
    v.path = null;
    v.planDelay = 0;
    departingExtractionBikes.push(v);
    extractionBike = null;
    extractionTarget = null;
    return v;
  }
  function removeDepartingExtractionMotorcycle(vehicle) {
    const index = departingExtractionBikes.indexOf(vehicle);
    if (index < 0) return false;
    departingExtractionBikes.splice(index, 1);
    traffic = traffic.filter(v => v !== vehicle);
    return true;
  }
  function dispatchExtractionMotorcycle(actor) {
    if (extractionBike || !actor) return Boolean(extractionBike);
    const venus = { x: actor.x / scale, z: entranceZ - actor.z / scale };
    const candidates = [];
    for (const distance of [25, 32, 40, 18]) {
      for (const dir of [-1, 1]) {
        const z = C(venus.z + dir * distance, 14, 118);
        for (const x of [-3.8, 3.8, -2.5, 2.5]) {
          const view = (x - cam.x) * Math.sin(cam.yaw) + (z - cam.z) * Math.cos(cam.yaw);
          candidates.push({ x, z, dir: -dir, view, distance: Math.hypot(x - venus.x, z - venus.z) });
        }
      }
    }
    candidates.sort((a, b) => (a.view < -8 ? 0 : 1) - (b.view < -8 ? 0 : 1) ||
      Math.abs(a.distance - 30) - Math.abs(b.distance - 30));
    const bike = {
      type: 'extraction-bike', extractionBike: true, width: 0.82, length: 2.15, roofHeight: 1.35, pitch: 560, cooldown: 0,
      x: 0, z: 0, a: 0, dir: 1, v: 0, rate: 7.6, travel: 0,
      state: 'extraction', path: null, route: null, remove: false,
      planDelay: 0, blockedFor: 0, bank: 0, detourIndex: 0,
    };
    const spawn = candidates.find(point => {
      bike.x = point.x; bike.z = point.z; bike.dir = point.dir; bike.a = baseYaw(bike);
      return point.distance >= 16 && !occupied(bike, bike.x, bike.z, bike.a, 0.5);
    });
    if (!spawn) return false;
    bike.x = spawn.x; bike.z = spawn.z; bike.dir = spawn.dir; bike.a = baseYaw(bike);
    extractionBike = bike;
    extractionTarget = venus;
    traffic.push(bike);
    return true;
  }
  function setExtractionMotorcycleTarget(actor, onRoof = false, recovering = false) {
    if (!extractionBike || extractionBike.departing || !actor) return;
    const point = navigation.local(actor);
    extractionBike.recovering = recovering;
    extractionTarget = { x: point.x, z: C(point.z, 14, 118), onRoof };
  }
  function extractionMotorcyclePose(vehicle = extractionBike) {
    if (!vehicle) return null;
    const v = vehicle;
    return { x: v.x * scale, y: groundLevel + elevation({ x: v.x * scale, z: (entranceZ - v.z) * scale }),
      z: (entranceZ - v.z) * scale, yaw: -v.a, travel: v.travel * scale, bank: v.bank,
      speed: v.v * scale, vehicle: v, departing: Boolean(v.departing), exitReached: Boolean(v.exitReached) };
  }
  // Where the okada can physically be: on the road or its verges, clear of walls, stalls and people.
  function okadaFits(v, x, z, a, t, margin) {
    const inStreet = z > 5.5 && z < 128;
    if (Math.abs(x) > OKADA.verge || (!inStreet && !v.exitReached)) return false;
    return (inStreet ? navigation.clear(x, z, v.width / 2 + margin) : !occupied(v, x, z, a, margin, [])) &&
      !pedOverlap(v, x, z, a, margin, t);
  }
  // Beside Venus rather than on top of her, on the roadside if there is room, so traffic can still pass.
  function okadaStop(v, goal) {
    if (v.departing || v.recovering || goal.onRoof) return goal;
    const hits = brain.outlook(v, traffic.filter(o => o.v < 1), { horizon: 0, range: 40 });
    const out = goal.x < 0 ? -1 : 1, a = goal.z > v.z ? PI : 0, back = goal.z > v.z ? -1 : 1;
    for (const [side, along] of [[1.35, 0], [1.2, 1.2], [-1.35, 0], [-1.2, 1.2], [0, 1.9], [1.3, -1.2], [-1.3, -1.2], [2.2, 0], [-2.2, 0]]) {
      const x = goal.x + out * side, z = goal.z + back * along;
      if (okadaFits(v, x, z, a, 0, .1) && !hits(x, z, a, 0, .15)) return { ...goal, x, z };
    }
    return goal;
  }
  function planOkada(v, goal) {
    const near = v.departing ? 1.1 : v.recovering ? 1 : goal.onRoof ? 2.7 : Math.hypot(goal.x - v.x, goal.z - v.z) > 5 ? 2 : .8;
    const route = brain.okadaRoute(v, goal, traffic, (x, z, a, t, margin) => okadaFits(v, x, z, a, t, margin), near);
    v.planDelay = route ? .22 : .4;
    if (!route) return false;
    v.path = route;
    v.pathAge = 0;
    v.routeGoal = { x: goal.x, z: goal.z };
    return true;
  }
  function advanceExtractionMotorcycle(dt, v = extractionBike, goal = extractionTarget) {
    if (!v || !goal) return;
    v.cooldown = Math.max(0, (v.cooldown ?? 0) - dt);
    if (v.exitReached) {
      // Through the gate the rider still weaves like everyone else; beyond it the road is empty.
      if (v.z > -13 && v.z < 133) goal = { x: C(v.x, -2.4, 2.4), z: v.exitDir > 0 ? 138 : -18 };
      else {
        v.path = null;
        v.dir = v.exitDir;
        v.v += C(8.2 - v.v, -5 * dt, 2.7 * dt);
        v.z += v.dir * v.v * dt;
        v.travel += v.v * dt;
        v.a += angle(baseYaw(v) - v.a) * (1 - Math.exp(-3 * v.v * dt));
        v.bank *= Math.exp(-4 * dt);
        return;
      }
    }
    if (v.departing && !v.exitReached && Math.abs(v.z - v.exitZ) < 1.2) { v.exitDir = v.exitZ > 60 ? 1 : -1; v.exitReached = true; return; }
    // Pull up next to her and wait, and set off again once she has walked on.
    const gap = Math.hypot(v.x - goal.x, v.z - goal.z);
    const stop = goal.onRoof ? 2.9 : v.recovering ? 1.1 : 2.3;
    if (!v.departing) {
      v.holding = gap < (v.holding ? stop + .8 : stop);
      if (v.holding) {
        v.path = null;
        v.blockedFor = 0;
        v.v = Math.max(0, v.v - 6 * dt);
        v.bank *= Math.exp(-5 * dt);
        return;
      }
    }
    goal = okadaStop(v, goal);
    v.planDelay -= dt;
    v.pathAge = (v.pathAge ?? 0) + dt;
    const movedTarget = v.routeGoal && Math.hypot(goal.x - v.routeGoal.x, goal.z - v.routeGoal.z) > 1.4;
    // A rider keeps re-reading the road: gaps open and close long before one plan is ridden out.
    const stale = !v.path || v.path.total - v.path.s < 2.5 || movedTarget || v.blockedFor > .3 || v.pathAge > .9;
    if (stale && v.planDelay <= 0 && !planOkada(v, goal) && v.blockedFor > .3) v.path = null;
    if (!v.path || v.path.s >= v.path.total - .01) {
      v.v = Math.max(0, v.v - 5 * dt);
      v.blockedFor += dt;
      if (v.blockedFor > 1 && v.cooldown <= 0) honk(v);
      return;
    }
    const route = v.path, backing = backingAt(route, route.s);
    const hits = brain.outlook(v, traffic, { horizon: 2 });
    const look = sample(route, Math.min(route.total, route.s + 2.2));
    const bend = Math.abs(angle(look.a - v.a));
    let targetSpeed = backing ? 1.2 : C(OKADA.speed - bend * 5, 1.9, OKADA.speed);
    if (hits(look.x, look.z, look.a, 2.2 / Math.max(2, v.v), .2)) targetSpeed = Math.min(targetSpeed, 4.4); // Threading a gap.
    const left = route.total - route.s;
    if (Math.hypot(route.p.at(-1)[0] - goal.x, route.p.at(-1)[1] - goal.z) < 2) targetSpeed = Math.min(targetSpeed, Math.sqrt(left * 7) + .5);
    let blockedAhead = false;
    const slim = route.margin ?? SCRAPE;
    for (let d = .3; d < Math.max(2.4, v.v * v.v / 9 + 1.6) && d <= left + .3; d += .3) {
      const at = sample(route, route.s + d), t = d / Math.max(1.5, v.v);
      if (hits(at.x, at.z, at.a, t, slim) || pedOverlap(v, at.x, at.z, at.a, 0, t)) {
        blockedAhead = true;
        targetSpeed = Math.min(targetSpeed, Math.sqrt(Math.max(0, d - .45) * 8));
        break;
      }
    }
    v.v += C(targetSpeed - v.v, -7 * dt, 4.2 * dt);
    const nextS = Math.min(route.total, route.s + v.v * dt), next = sample(route, nextS);
    const stuck = hemmedIn(v, next.x, next.z, next.a, SCRAPE, -.12);
    v.blockedFor = stuck || (blockedAhead && v.v < .6) ? v.blockedFor + dt : Math.max(0, v.blockedFor - 2 * dt);
    if (v.blockedFor > .8 && v.cooldown <= 0) honk(v);
    if (stuck) { v.v = Math.max(0, v.v - 9 * dt); return; }
    const turn = angle(next.a - v.a);
    v.bank += (C(-turn / Math.max(dt, .01) * .065, -.3, .3) - v.bank) * (1 - Math.exp(-5 * dt));
    v.x = next.x; v.z = next.z; v.a = next.a;
    v.dir = Math.cos(v.a) < 0 ? 1 : -1;
    v.travel += (nextS - route.s) * (backing ? -1 : 1);
    route.s = nextS;
  }
  function local(p, v) {
    let a = v.a,
      c = Math.cos(a),
      s = Math.sin(a);
    return [v.x + (p[0] * c + p[2] * s) * VEHICLE_SCALE, p[1] * VEHICLE_SCALE + humpVehicleHeight(v) + vehicleMotion.lift(v, p[0] * VEHICLE_SCALE, p[2] * VEHICLE_SCALE), v.z + (-p[0] * s + p[2] * c) * VEHICLE_SCALE];
  }
  // Side mirrors in scene coordinates, for Venus to see herself in.
  let mirrorImage = null;
  const MIRROR_RANGE = 2.7;
  function sideMirrorAt({ vehicle, side }, point = null) {
    const type = vehicle.type;
    if (!SIDE_MIRRORS[type]) return null;
    const mirror = SIDE_MIRRORS[type];
    const [x, y, z] = local([side * mirror.x, mirror.y, mirror.z], vehicle);
    const angle = vehicle.a - side * MIRROR_YAW;
    const nx = Math.sin(angle), nz = Math.cos(angle);
    const dx = point ? point.x / scale - x : 0, dz = point ? entranceZ - point.z / scale - z : 0;
    const distance = Math.hypot(dx, dz), front = distance ? (dx * nx + dz * nz) / distance : 1;
    return {
      vehicle, side, distance, front, aspect: 1,
      far: C(distance / MIRROR_RANGE, 0, 1),
      clarity: C((MIRROR_RANGE - distance) / 0.6, 0, 1) * C((front - 0.2) / 0.2, 0, 1),
      x: x * scale, y: groundLevel + y * scale, z: (entranceZ - z) * scale,
      // Street depth runs opposite to scene depth.
      nx, nz: -nz, ax: nz, az: nx,
    };
  }
  function sideMirrorNear(point, viewer, previous = null) {
    let best = null, score = Infinity;
    const x = point.x / scale, z = entranceZ - point.z / scale;
    for (const vehicle of [...traffic, ...rearParking]) {
      if (vehicle.remove || vehicle.extractionBike || Math.hypot(vehicle.x - x, vehicle.z - z) > MIRROR_RANGE + 2.2) continue;
      for (const side of [-1, 1]) {
        const mirror = sideMirrorAt({ vehicle, side }, point);
        if (!mirror || mirror.clarity <= 0) continue;
        // No use drawing a mirror whose back is all the player can see.
        if ((viewer.x - mirror.x) * mirror.nx + (viewer.z - mirror.z) * mirror.nz <= 0) continue;
        const rank = mirror.distance - (previous?.vehicle === vehicle && previous.side === side ? 0.4 : 0);
        if (rank < score) { best = mirror; score = rank; }
      }
    }
    return best;
  }
  // Parked vehicles are empty, and the cash runs seat a CUPID instead.
  // Every vehicle keeps its own history: how rusty it is, how the sun has shifted its paint,
  // where it has been hit, and which labels it carries. The number plate decides, so a vehicle
  // looks the same whenever it comes back.
  const bodyLooks = new WeakMap();
  function bodyLook(v) {
    let look = bodyLooks.get(v);
    if (look) return look;
    const id = Number(String(v.plateNumber ?? '').replace(/\D/g, '')) || 1;
    let state = (id * 2654435761) >>> 0;
    const next = (low, high) => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return low + (high - low) * state / 4294967296;
    };
    next(0, 1);
    const bus = v.type === 'bus', wounds = [];
    for (let i = 0; i < 5; i++) {
      const side = next(0, 1) < 0.5 ? -1 : 1, patch = i > 2;
      if (i === 0) // A rear corner, where reversing goes wrong.
        wounds.push(side * (bus ? 0.82 : 0.56), next(0.6, 0.95), bus ? 1.86 : 0.98, next(0.24, 0.34));
      else if (bus)
        wounds.push(side * 0.93, next(0.62, 1.08), next(-1.55, 1.6), (patch ? -1 : 1) * next(0.16, 0.3));
      else
        wounds.push(side * 0.6, next(0.5, 0.78), i % 2 ? next(-0.95, -0.5) : next(0.2, 0.9), (patch ? -1 : 1) * next(0.11, 0.18));
    }
    const sun = next(0.88, 1.1), warm = next(-0.05, 0.05);
    look = {
      wear: [next(0.45, 1.75), next(0, 7), next(0, 7), bus ? 2.03 : 1.78],
      arches: bus ? [-1.22, 1.23, 0.39, 0.45] : [0.55, 0.55, 0.32, 0.37],
      wounds: new Float32Array(wounds),
      tint: [sun * (1 + warm), sun, sun * (1 - warm)],
      stickers: id,
    };
    bodyLooks.set(v, look);
    return look;
  }
  const hasDriver = (v) => !v.scenery && !v.lightsOff && !v.collector && !v.cashDelivery && !v.cinematicCash && v !== activeCashVehicle && v !== umbrellaKeke;
  const model = (v) => {
    const lightVariant = v.lightsOff ? 1 : 0;
    if (v.type === 'keke') return kekes[lightVariant];
    if (v.collector || v.cashDelivery || v.cinematicCash || v === activeCashVehicle || v === cashVehicle) return loadedBus[lightVariant];
    return buses[v.index % buses.length][lightVariant];
  };
  // Damage belongs to the vehicle instance, not its current position on the road.
  // Each stiletto heel strike renders as a single lightweight curved-surface decal quad (2 triangles)
  // sampling a shared 256x256 procedural imprint atlas.
  const heelDamageTex = (() => {
    const atlas = paintHeelImprintAtlas(canvas(HEEL_IMPRINT_ATLAS_SIZE, HEEL_IMPRINT_ATLAS_SIZE));
    const t = texture(atlas);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    return t;
  })();
  const vehicleDamage = new WeakMap();
  let damageCargoHeight = () => 0;
  function damageVehicleAtContact({
    x,
    z,
    action,
    impactVelocity = 0,
    vehicle = null,
    footHeight = 0,
    dirX = NaN,
    dirZ = NaN,
    side = null,
  }) {
    const v = vehicle || motion?.player?.ride;
    if (!v || v.extractionBike || !Number.isFinite(x) || !Number.isFinite(z)) return;
    const c = Math.cos(v.a), s = Math.sin(v.a);
    const u = ((x - v.x) * c - (z - v.z) * s) / VEHICLE_SCALE;
    const w = ((x - v.x) * s + (z - v.z) * c) / VEHICLE_SCALE;
    const bounds = getRoofBounds(v.type);
    const isCollision = action === 'collision';
    if (
      !isCollision &&
      (Math.abs(u) > bounds.halfWidth ||
        w < bounds.front ||
        w > bounds.back ||
        damageCargoHeight(v, u * VEHICLE_SCALE, w * VEHICLE_SCALE) > 0.05)
    ) {
      return;
    }
    // Walking heel strikes occasionally dimple the roof; landings always leave a stiletto imprint.
    if (action === 'walk' && Math.random() > 0.24) return;
    const localForward = worldDirectionToVehicleLocal(dirX, dirZ, v.a);
    const fallbackAngle = (Math.random() - 0.5) * 0.45;
    const fwdU = localForward ? localForward.fwdU : Math.sin(fallbackAngle);
    const fwdW = localForward ? localForward.fwdW : -Math.cos(fallbackAngle);
    const marks = vehicleDamage.get(v) || [];
    recordVehicleImprint(marks, {
      type: v.type,
      u,
      w,
      action,
      impactVelocity,
      footHeight,
      vehicleScale: VEHICLE_SCALE,
      vehicleLength: v.length,
      fwdU,
      fwdW,
      side,
    });
    vehicleDamage.set(v, marks);
    const geometry = buildVehicleDamageGeometry(v.type, marks);
    if (!v.damageMesh) v.damageMesh = mesh();
    upload(v.damageMesh, geometry);
  }
  function vehicleCount() {
    return traffic.filter(v => !v.extractionBike).length;
  }
  function reset() {
    turns = horns = detours = 0;
    clock = 0;
    blocker = null;
    nextJam = firstJamDelay;
    spawnTimer = 0;

    traffic = poweredFleet.slice();
    for (const b of bays) b.owner = null;
    for (const v of [...fleet, ...extras]) {
      vehicleDamage.delete(v);
      if (v.damageMesh) v.damageMesh.n = 0;
      Object.assign(v, {
        x: v.lane,
        z: v.start,
        a: baseYaw(v),
        v: v.collector ? 0 : v.rate,
        travel: 0,
        state: 'cruise',
        bay: null,
        path: null,
        heldForPickup: false,
        route: null,
        wait: 0,
        cooldown: 0,
        hornUntil: 0,
        nextPark: rand(10, 28),
        lightsOff: false,
        remove: false,
        retire: false,
        cornering: false,
        brake: false,
        pedWait: 0,
        parkPedWait: 0,
        pedYield: false,
        pedRetry: 0,
        pass: false,
      });
    }
    // One of the powered fleet's vehicles stays parked beside the entrance umbrellas.
    Object.assign(umbrellaKeke, {
      x: -9.10,
      a: .15,
      state: 'parked',
      v: 0,
      lightsOff: true,
    });
    for (let i = 0; i < 5; i++) {
      let v = fleet[8 + i],
        b = bays[i];
      Object.assign(v, {
        x: b.x,
        z: b.z,
        a: baseYaw(v) + b.a,
        state: 'parked',
        v: 0,
        bay: b,
        dwell: 5 + i * 4,
        lightsOff: i % 2 === 0,
      });
      b.owner = v;
    }
  }
  reset();
  function ext(v, a = v.a) {
    return {
      w: (Math.abs(Math.cos(a)) * v.width) / 2 + (Math.abs(Math.sin(a)) * v.length) / 2,
      l: (Math.abs(Math.cos(a)) * v.length) / 2 + (Math.abs(Math.sin(a)) * v.width) / 2,
    };
  }

  const pedestrians = [];
  const player = { x: 0, z: 0, vx: 0, vz: 0 };
  function pedActive() {
    return pedestrians.length > 0;
  }
  function pedRadius() {
    return Math.max(0.24, 0.6 * (6.5 / scale));
  }
  function pedClearance(v, x, z, a, px = player.x, pz = player.z) {
    let dx = px - x,
      dz = pz - z,
      c = Math.cos(a),
      s = Math.sin(a),
      u = Math.abs(dx * c - dz * s) - v.width / 2,
      w = Math.abs(dx * s + dz * c) - v.length / 2;
    return Math.hypot(Math.max(0, u), Math.max(0, w)) + Math.min(0, Math.max(u, w)) - pedRadius();
  }
  function pedOverlap(v, x, z, a, margin = 0.13, t = 0) {
    return pedestrians.some(
      (p) => !ignoresVehicle(p, v) && pedClearance(v, x, z, a, p.x + p.vx * t, p.z + p.vz * t) < margin,
    );
  }
  function pedAhead(v, predict = true) {
    if (!pedActive()) return Infinity;
    let gap = Infinity;
    let horizon = predict ? 1.35 : 0;
    for (const pedestrian of pedestrians) {
      if (ignoresVehicle(pedestrian, v)) continue;
      for (let t = 0; t <= horizon + 0.0001; t += 0.27) {
        let dx = pedestrian.x + pedestrian.vx * t - v.x,
          dz = (pedestrian.z + pedestrian.vz * t - v.z) * v.dir;
        let r = pedRadius();
        if (Math.abs(dx) > v.width / 2 + r + (v.type === 'bus' ? 0.3 : 0.18) || dz < 0) continue;
        let d = dz - v.length / 2 - r;
        if (d < Math.max(10, v.v * 1.35 + (v.v * v.v) / 8 + 3)) gap = Math.min(gap, d);
      }
    }
    return gap;
  }
  function pedStop(v, gap) {
    // Far enough back to steer around someone who stays where they are.
    let buffer = v.type === 'bus' ? 4.3 : 3,
      room = Math.max(0, gap - buffer);
    return Math.min(Math.sqrt(2 * (v.type === 'bus' ? 3.2 : 4.7) * room), room * 1.6);
  }
  function yieldToPed(v, dt, waiting) {
    v.pedYield = true;
    if (waiting) {
      v.pedWait = (v.pedWait || 0) + dt;
      if (v.pedWait > (v.type === 'bus' ? 2.0 : 1.15) && v.cooldown <= 0) honk(v);
    } else v.pedWait = 0;
  }
  function clearPed(v) {
    v.pedYield = false;
    v.pedWait = 0;
  }
  let cinematicCorridor = null;
  function pointToSegmentDist(px, pz, ax, az, bx, bz) {
    const dx = bx - ax;
    const dz = bz - az;
    const lenSq = dx * dx + dz * dz;
    if (lenSq < 1e-6) return Math.hypot(px - ax, pz - az);
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / lenSq));
    return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
  }
  function vehicleInCinematicCorridor(v, x, z, a = v.a, extraPad = 0.55) {
    if (!cinematicCorridor) return false;
    const { ax, az, bx, bz, halfWidth } = cinematicCorridor;
    const reach = v.width * 0.5 + halfWidth + extraPad;
    const halfLen = v.length * 0.45;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    for (const offset of [-halfLen, 0, halfLen]) {
      const sx = x + sa * offset;
      const sz = z + ca * offset;
      if (pointToSegmentDist(sx, sz, ax, az, bx, bz) < reach) return true;
    }
    return false;
  }
  function setCinematicSightline(fromWorld, toWorld, halfWidth = 1.2) {
    if (!fromWorld || !toWorld) {
      cinematicCorridor = null;
      return;
    }
    const wasActive = cinematicCorridor !== null;
    const ax = fromWorld.x / scale;
    const az = entranceZ - fromWorld.z / scale;
    const rawBx = toWorld.x / scale;
    const rawBz = entranceZ - toWorld.z / scale;
    // Trim slightly short of Venus so only the foreground corridor between camera and Venus is guarded,
    // keeping background traffic further down Igùn Street moving naturally.
    const bx = ax + (rawBx - ax) * 0.92;
    const bz = az + (rawBz - az) * 0.92;
    cinematicCorridor = { ax, az, bx, bz, halfWidth };
    if (!wasActive) {
      for (const v of traffic) {
        if (v.collector || v.cinematicCash || v === umbrellaKeke || v.state === 'parked' || v.state === 'clinic-parked') continue;
        if (!vehicleInCinematicCorridor(v, v.x, v.z, v.a, 0.5)) continue;
        // Move any moving vehicle already caught directly in front of the lens into active street traffic.
        const yaw = baseYaw(v);
        for (let z = 12; z <= 52; z += 5) {
          if (!occupied(v, v.lane, z, yaw, 0.4) && !vehicleInCinematicCorridor(v, v.lane, z, yaw, 0.6)) {
            v.x = v.lane;
            v.z = z;
            v.a = yaw;
            v.route = null;
            v.path = null;
            v.state = 'cruise';
            v.v = v.rate;
            v.brake = false;
            v.cornering = false;
            break;
          }
        }
      }
    }
  }
  // Check the complete bypass corridor, including vehicle body sweep and other traffic.
  function safePedPath(v, r) {
    if (!freePath(v, r)) return false;
    for (let d = 0; d <= r.total + 0.21; d += 0.22) {
      let q = sample(r, d),
        e = ext(v, q.a);
      if (Math.abs(q.z) < 0.52 + e.l + 0.1 && Math.abs(q.x) + e.w > 5.15) return false;
      if (pedOverlap(v, q.x, q.z, q.a, 0.3, Math.min(1.35, d / 2.5 / Math.max(0.5, settings.speed)))) return false;
      let t = d / 2.5;
      for (const o of traffic) {
        if (o === v || o.remove || o.state === 'parked') continue;
        if (o.dir === v.dir && !o.route && !o.path) continue;
        let p = o.route || o.path,
          ox = o.x,
          oz = o.z,
          oa = o.a;
        if (p) {
          let k = sample(p, p.s + o.v * t);
          ox = k.x;
          oz = k.z;
          oa = k.a;
        } else oz += o.v * o.dir * t;
        let O = ext(o, oa);
        if (Math.abs(ox - q.x) < O.w + e.w + 0.35 && Math.abs(oz - q.z) < O.l + e.l + 1) return false;
      }
    }
    return true;
  }
  function dodgePed(v) {
    if (
      v.state !== 'cruise' ||
      v.retire ||
      clock < (v.pedRetry || 0) ||
      v.z < 1 ||
      v.z > 120 ||
      traffic.filter((o) => o !== v && o.state === 'ped-pass').length >= 2
    )
      return false;
    v.pedRetry = clock + 0.75;
    if (!pedestrians.includes(player) || ignoresVehicle(player, v) || Math.hypot(player.vx, player.vz) > 0.45)
      return false;
    let ahead = (player.z - v.z) * v.dir,
      clear = v.length / 2 + pedRadius() + 0.45;
    if (ahead < clear + 1.3 || ahead > 14) return false;
    let shift = Math.min(v.type === 'bus' ? 5.8 : 4.5, Math.max(2.1, ahead - clear + 0.1)),
      past = Math.max(shift + 1, ahead + clear + 1.8);
    if ((v.z + v.dir * (past + 5) - v.z) * v.dir > (v.dir === 1 ? far - v.z : v.z - near) - 1) return false;
    let xs = [v.dir * 3.65, v.dir * 4.65, -v.lane, -v.dir * 3.65];
    for (let x of xs) {
      if (Math.abs(x - player.x) < pedRadius() + v.width / 2 + 0.5) continue;
      let r = swervePath(v, x, shift, past, 5);
      if (r && safePedPath(v, r)) {
        v.path = r;
        v.state = 'ped-pass';
        v.pass = true;
        v.pedWait = 0;
        v.pedYield = false;
        detours++;
        return true;
      }
    }
    return false;
  }

  function occupied(v, x, z, a, margin = 0.13, others = Math.abs(x) > 10 ? traffic.concat(rearParking) : traffic) {
    if (pedOverlap(v, x, z, a, margin)) return true;
    let E = ext(v, a);
    if (archBaseOverlap(x, z, E.w + margin, E.l + margin)) return true;
    if (entrancePoles.some((p) => Math.abs(x - p.x) < E.w + margin + 0.25 && Math.abs(z - p.z) < E.l + margin + 0.25))
      return true;
    if (Math.abs(x) + E.w > 25) return true;
    if ((v.scenery || v === umbrellaKeke) && staticObstacles.some(([left, near, right, far]) =>
      x + E.w + margin > left && x - E.w - margin < right &&
      z + E.l + margin > near && z - E.l - margin < far)) return true;
    if (
      Math.abs(x) > 6 &&
      (houses.some((h) => !h.isLandmark && Math.abs(x - h.x) < h.w / 2 + E.w + 0.1 && Math.abs(z - h.z) < h.d / 2 + E.l + 0.1) ||
        (Math.abs(x - cathedral.x) < cathedral.w / 2 + E.w + .2 && Math.abs(z - cathedral.z) < cathedral.d / 2 + E.l + .15) ||
        (restitutionFm && Math.abs(x - restitutionFm.x) < restitutionFm.w / 2 + E.w + 0.2 && Math.abs(z - restitutionFm.z) < restitutionFm.d / 2 + E.l + 0.15))
    )
      return true;
    let axes = (a) => [
        [Math.cos(a), -Math.sin(a)],
        [Math.sin(a), Math.cos(a)],
      ],
      A = axes(a),
      dot = (a, b) => a[0] * b[0] + a[1] * b[1];
    for (const o of others) {
      if (o === v || o.remove) continue;
      let dx = o.x - x,
        dz = o.z - z;
      if (Math.abs(dx) > 7 || Math.abs(dz) > 7) continue;
      let B = axes(o.a),
        overlap = true;
      for (const n of [...A, ...B]) {
        let ar = (Math.abs(dot(n, A[0])) * v.width) / 2 + (Math.abs(dot(n, A[1])) * v.length) / 2,
          br = (Math.abs(dot(n, B[0])) * o.width) / 2 + (Math.abs(dot(n, B[1])) * o.length) / 2;
        if (Math.abs(dx * n[0] + dz * n[1]) >= ar + br + margin) {
          overlap = false;
          break;
        }
      }
      if (overlap) return true;
    }
    return false;
  }
  // Already brushing against something, a vehicle may still pull away from it: if the next half metre
  // gets it clear, or this step is no tighter than a graze.
  function hemmedIn(v, x, z, a, margin, graze = margin > .02 ? .02 : -.06) {
    if (!occupied(v, x, z, a, margin)) return false;
    if (!occupied(v, v.x, v.z, v.a, margin)) return true;
    if (!occupied(v, x, z, a, graze)) return false;
    const dx = x - v.x, dz = z - v.z, moved = Math.hypot(dx, dz);
    return !moved || occupied(v, x + dx / moved * .5, z + dz / moved * .5, a, .02);
  }
  function makePath(p) {
    let lengths = [0];
    for (let i = 1; i < p.length; i++)
      lengths.push(lengths[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
    return { p, lengths, total: lengths.at(-1), s: 0 };
  }
  function path(points, radius = 3) {
    let p = [points[0]],
      dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    for (let i = 1; i < points.length - 1; i++) {
      let a = points[i - 1],
        b = points[i],
        c = points[i + 1],
        r = Math.min(radius, dist(a, b) * 0.42, dist(b, c) * 0.42),
        u = b.map((x, j) => x + ((a[j] - x) * r) / dist(a, b)),
        v = b.map((x, j) => x + ((c[j] - x) * r) / dist(b, c));
      p.push(u);
      for (let j = 1; j <= 20; j++) {
        let t = j / 20;
        p.push(u.map((x, k) => (1 - t) ** 2 * x + 2 * t * (1 - t) * b[k] + t * t * v[k]));
      }
    }
    p.push(points.at(-1));
    return makePath(p);
  }
  function sample(r, s) {
    s = C(s, 0, r.total);
    let i = 1;
    while (i < r.lengths.length - 1 && r.lengths[i] < s) i++;
    let a = r.p[i - 1],
      b = r.p[i],
      t = (s - r.lengths[i - 1]) / Math.max(0.00001, r.lengths[i] - r.lengths[i - 1]);
    return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t,
      a: r.planned ? a[2] + angle(b[2] - a[2]) * t : Math.atan2(a[0] - b[0], a[1] - b[1]) + (r.reverseGear ? PI : 0) };
  }
  // Pull out to x, drive past and come back in, always along the vehicle's own heading. Null if it is too sharp to steer.
  function swervePath(v, x, out, past, back) {
    const start = v.z, sides = [[v.x, 0], [x, out], [x, past], [v.lane, past + back]];
    const points = [[v.x, start]];
    for (let i = 1; i < sides.length; i++) {
      const [x0, d0] = sides[i - 1], [x1, d1] = sides[i];
      if (Math.abs(x1 - x0) * 1.5 > (d1 - d0) * 1.15) return null;
      const steps = x0 === x1 ? 1 : 16;
      if (d1 - d0 < .01) continue;
      for (let j = 1; j <= steps; j++) {
        const t = j / steps;
        points.push([x0 + (x1 - x0) * t * t * (3 - 2 * t), start + v.dir * (d0 + (d1 - d0) * t)]);
      }
    }
    return makePath(points);
  }
  function startRoute(v) {
    const direction = v.dir;
    const gate = direction > 0 ? far : near;
    const nextDirection = -direction;
    const nextLane = nextDirection * laneOffset;
    // Turn beyond the through lanes and come back at the same end. Sending
    // every vehicle down the rear service lanes made the fleet leave in waves.
    const turnWidth = 3.5;
    const turnDepth = direction > 0 ? 10 : 7.6;
    v.route = path([
      [v.x, v.z],
      [v.x, gate + direction * 3],
      [direction * turnWidth, gate + direction * 6],
      [direction * turnWidth, gate + direction * turnDepth],
      [-direction * turnWidth, gate + direction * turnDepth],
      [-direction * turnWidth, gate + direction * 6],
      [nextLane, gate + direction * 3],
      [nextLane, gate],
    ], 2.6);
    v.route.turnaroundGate = gate;
    v.route.nextDirection = nextDirection;
    v.state = 'route';
  }

  // Someone standing where a vehicle turns must not hold up the street: the driver turns round them instead.
  function turnAround(v) {
    if (v.retire || clock < (v.nextRecovery ?? 0)) return false;
    v.nextRecovery = clock + 1.5;
    const gate = v.route?.turnaroundGate ?? (v.dir > 0 ? far : near), direction = v.route?.nextDirection ?? -v.dir;
    const berth = pedOverlap(v, v.x, v.z, v.a, .25) ? .12 : .25;
    const route = brain.turnRoute(v, direction, gate, direction * laneOffset, traffic, (x, z, a) =>
      Math.abs(x) + ext(v, a).w < 7 && (z - gate) * -direction < 12 && (z - gate) * -direction > -12 && !occupied(v, x, z, a, berth, []));
    if (!route) return false;
    v.route = Object.assign(route, { turnaroundGate: gate, nextDirection: direction });
    v.state = 'route';
    v.stalled = 0;
    clearPed(v);
    return true;
  }
  function finishTurnaround(v) {
    v.dir = v.route.nextDirection;
    v.lane = v.dir * laneOffset;
    v.route = null;
    v.state = 'cruise';
    v.a = baseYaw(v);
    v.cornering = false;
    v.nextPark = Math.max(v.nextPark, clock + 10);
    if (v.retire && player.ride !== v) v.remove = true;
  }
  function parkPath(v, x, z, a) {
    let p = [],
      dz = z - v.z,
      dx = x - v.x,
      m0 = Math.tan(angle(v.a - baseYaw(v))) * dz,
      m1 = Math.tan(angle(a - baseYaw(v))) * dz;
    for (let i = 0; i <= 50; i++) {
      let t = i / 50,
        t2 = t * t,
        t3 = t2 * t;
      p.push([v.x + (-2 * t3 + 3 * t2) * dx + (t3 - 2 * t2 + t) * m0 + (t3 - t2) * m1, v.z + dz * t]);
    }
    return makePath(p);
  }
  function freePath(v, r, streetEdge = 6.35) {
    let steps = Math.max(24, Math.ceil(r.total / 0.25));
    for (let i = 1; i <= steps; i++) {
      let q = sample(r, (r.total * i) / steps);
      if (occupied(v, q.x, q.z, q.a, 0.16) || Math.abs(q.x) + ext(v, q.a).w > streetEdge) return false;
    }
    return true;
  }
  function tryPark(v) {
    if (v.retire || clock < v.nextPark) return false;
    const cruising = traffic.filter(other => other.state === 'cruise' && !other.remove &&
      !other.collector && !other.cashDelivery && !other.cinematicCash &&
      other !== umbrellaKeke && !departureSignals.get(other)?.path).length;
    if (cruising <= 2) return false;
    for (const b of bays) {
      let d = (b.z - v.z) * v.dir;
      if (b.owner || b.type !== v.type || b.dir !== v.dir || d < 8 || d > 10) continue;
      let r = parkPath(v, b.x, b.z, baseYaw(v) + b.a);
      if (!freePath(v, r)) continue;
      b.owner = v;
      v.bay = b;
      v.path = r;
      v.state = 'entering';
      return true;
    }
    return false;
  }
  function tryClinicPark(v) {
    if (!clinic || clock < (v.nextClinicPark ?? 0)) return false;
    v.nextClinicPark = clock + 0.5;
    const x = clinic.side * 4.55;
    // Fill the frontage first, then extend the line down the same curb.
    for (let i = 0; i < poweredFleet.length; i++) {
      const z = clinic.z - 6.5 - i * 5.3;
      if (z < 6 || z > far - 3) continue;
      if (traffic.some(other => other !== v && other.clinicBay === z)) continue;
      const distance = (z - v.z) * v.dir;
      if (distance < 7 || distance > 12) return false;
      const route = parkPath(v, x, z, baseYaw(v));
      if (!freePath(v, route)) return false;
      v.clinicBay = z;
      v.path = route;
      v.state = 'clinic-parking';
      return true;
    }
    return false;
  }
  function leave(v) {
    v.lightsOff = false;
    if (
      traffic.some(
        (o) =>
          o !== v &&
          !o.route &&
          o.dir === v.dir &&
          o.state !== 'parked' &&
          o.v > 0.7 &&
          Math.abs(o.x - v.lane) < 2 &&
          (v.z - o.z) * v.dir >= 0 &&
          (v.z - o.z) * v.dir < Math.max(9, o.v * 2 + 5),
      )
    )
      return;
    let r = parkPath(v, v.lane, v.z + v.dir * 11, baseYaw(v));
    if (!freePath(v, r)) return false;
    v.path = r;
    v.state = 'leaving';
    return true;
  }
  function honk(v) {
    v.wait = 0;
    v.cooldown = rand(3.2, 7.8);
    horns++;
    v.hornUntil = clock + 3;
    audio?.horn(v);
  }
  function stepPath(v, r, dt, target, acceleration = 2.2) {
    target = humpSpeed(v, target);
    if (backingAt(r, r.s)) target = Math.min(target, 1.2);
    let q = sample(r, r.s),
      look = sample(r, r.s + 2.6);
    v.cornering = Math.abs(angle(look.a - q.a)) > 0.12;
    if (v.cornering && v.route) {
      target = Math.min(target, v.type === 'bus' ? 2.2 : 3);
      if (!r.turning) turns++;
    }
    r.turning = v.cornering;

    let gap = Infinity,
      pedGap = Infinity;
    let lookahead = Math.max(7, v.v * 1.4 + 3);
    // Edging around someone at walking pace, a driver may pass closer than at speed.
    const edging = v.state === 'recover' || Boolean(v.route?.planned), berth = edging ? .1 : .3;
    for (let d = 0.25; d <= (edging ? 2.5 : lookahead); d += 0.25) {
      let p = sample(r, r.s + d);
      if (
        pedOverlap(v, p.x, p.z, p.a, berth, Math.min(1.35, d / Math.max(v.v, 1.8) / Math.max(settings.speed, 0.5))) ||
        pedOverlap(v, p.x, p.z, p.a, berth)
      ) {
        pedGap = d - 0.25;
        break;
      }
    }
    for (let d = 0.35; d < lookahead; d += 0.35) {
      let p = sample(r, r.s + d);
      if (occupied(v, p.x, p.z, p.a, edging ? SCRAPE : .13)) {
        gap = d - 0.35;
        break;
      }
    }
    let corridorGap = Infinity;
    if (cinematicCorridor && !v.collector && !v.cinematicCash && v !== umbrellaKeke) {
      for (let d = 0.35; d <= lookahead; d += 0.35) {
        let p = sample(r, r.s + d);
        if (vehicleInCinematicCorridor(v, p.x, p.z, p.a, 0.55)) {
          corridorGap = d - 0.35;
          break;
        }
      }
    }
    if (gap !== Infinity) target = Math.min(target, Math.sqrt(4 * Math.max(0, gap - (edging ? 0 : 0.35))));
    if (corridorGap !== Infinity) target = Math.min(target, Math.sqrt(3.5 * Math.max(0, corridorGap - 0.5)));
    if (pedGap !== Infinity) {
      target = Math.min(target, edging ? Math.sqrt(6 * Math.max(0, pedGap - .3)) : pedStop(v, pedGap));
      yieldToPed(v, dt, target < 0.35 && v.v < 0.7);
    } else clearPed(v);
    v.v += C(target - v.v, -(pedGap !== Infinity ? 9 : 5.7) * dt, acceleration * dt);
    let ns = Math.min(r.total, r.s + Math.max(0, v.v) * dt),
      p = sample(r, ns);
    if (cinematicCorridor && !v.collector && !v.cinematicCash && v !== umbrellaKeke &&
        vehicleInCinematicCorridor(v, p.x, p.z, p.a, 0.35)) {
      v.v = 0;
      v.brake = true;
      return false;
    }
    if (hemmedIn(v, p.x, p.z, p.a, edging ? SCRAPE : 0.1)) {
      v.v = 0;
      v.brake = true;
      v.wait += dt;
      if (v.wait > v.patience && v.cooldown <= 0) honk(v);
      return false;
    }
    v.travel += ns - r.s;
    r.s = ns;
    v.x = p.x;
    v.z = p.z;
    v.a = p.a;
    v.brake = target < 0.5;
    return ns >= r.total - 0.00001;
  }
  function clearJam() {
    if (blocker && ['approach', 'blocked'].includes(blocker.state)) {
      blocker.state = 'cruise';
      blocker.nextPark = Math.max(blocker.nextPark, clock + 10);
      blocker.wait = 0;
    }
    blocker = null;
    nextJam = clock + rand(20, 34);
  }
  function stepOvertake(v, dt) {
    const route = v.path;
    if (route.reversing) {
      const distance = Math.max(0, route.s - dt * 1.35);
      const pose = sample(route, distance);
      if (occupied(v, pose.x, pose.z, pose.a, 0.1)) return false;
      Object.assign(v, { x: pose.x, z: pose.z, a: pose.a, v: 0, brake: true });
      v.travel += route.s - distance;
      route.s = distance;
      if (distance > 0) return false;
      v.nextPass = clock + 2;
      // The cancelled pass ends at its actual starting lane and heading.
      v.path = null;
      v.state = 'cruise';
      v.pass = false;
      return false;
    }

    const before = route.s;
    if (stepPath(v, route, dt, 3)) return true;
    route.stalled = route.s - before < dt * 0.1 && !Number.isFinite(pedAhead(v))
      ? (route.stalled ?? 0) + dt : 0;
    if (route.stalled >= 3) route.reversing = true;
    return false;
  }
  function steerToLane(v, lane, d) {
    const off = lane - v.x, yaw = baseYaw(v), skew = angle(v.a - yaw);
    if (Math.abs(off) < .005 && Math.abs(skew) < .005) return { x: lane, z: v.z + v.dir * d, a: yaw };
    const wanted = v.dir * Math.asin(C(off * .5, -.45, .45));
    const a = yaw + skew + C(angle(wanted - skew), -.34 * d, .34 * d);
    return { x: v.x - Math.sin(a) * d, z: v.z - Math.cos(a) * d, a };
  }
  // Traffic that has locked up works itself loose: one driver backs up, squeezes past or gives way.
  function recover(v) {
    if (cinematicCorridor || (v.retire && v.route)) return false;
    if (!brain.shouldGiveWay(v, traffic, clock)) return false;
    v.nextRecovery = clock + 1.2;
    v.triedRecovery = true;
    const berth = pedOverlap(v, v.x, v.z, v.a, .25) ? .12 : .25;
    const route = brain.recoveryRoute(v, traffic, (x, z, a) =>
      Math.abs(x) + ext(v, a).w < 6.35 && z > near - 1 && z < far + 1 && !occupied(v, x, z, a, berth, []));
    if (!route) return false;
    v.path = route;
    v.state = 'recover';
    v.stalled = 0;
    clearPed(v);
    return true;
  }
  function jam() {
    if (blocker) return;
    let choices = traffic.filter((v) => v.type === 'bus' && !v.collector && !v.cashDelivery && !v.retire && !v.path && !v.route && v.state === 'cruise' && v.z > 16 && v.z < 96);
    let v = choices[0];
    if (v) {
      blocker = v;
      v.stopZ = v.z + v.dir * 6;
      v.state = 'approach';
      jamTime = rand(10, 18);
      v.jamDeadline = clock + 28;
    }
  }
  function update(dt) {
    clock += dt;
    if (blocker && blocker.state === 'blocked') {
      jamTime -= dt;
      if (jamTime <= 0) clearJam();
    } else if (blocker && clock > blocker.jamDeadline) clearJam();
    if (settings.frequency > 0 && !blocker && clock >= nextJam) {
      if (Math.random() < settings.frequency) jam();
      nextJam = clock + rand(18, 30) / (nepa ? 1.6 : 1);
    }
    if (nepa) {
      spawnTimer -= dt;
      if (spawnTimer <= 0) {
        const entryZ = vehicle => vehicle.dir > 0 ? near + 9 : far - 5;
        let v = outageFleet.find(vehicle => !traffic.includes(vehicle) &&
          !occupied(vehicle, vehicle.lane, entryZ(vehicle), baseYaw(vehicle), 1));
        if (v) {
          Object.assign(v, {
            x: v.lane,
            z: entryZ(v),
            a: baseYaw(v),
            state: 'cruise',
            v: v.rate,
            remove: false,
            retire: false,
            route: null,
            path: null,
            lightsOff: false,
          });
          curtainLooks.delete(v);
          traffic.push(v);
        }
        spawnTimer = 2.8;
      }
    }
    brain.watch(traffic, dt);
    const okadas = traffic.filter(v => v.extractionBike);
    for (const v of traffic) {
      if (v.extractionBike || v.collector || v.cinematicCash || v === umbrellaKeke || departureSignals.get(v)?.path) continue;
      v.cooldown = Math.max(0, v.cooldown - dt);
      if (v.state === 'clinic-parked') continue;
      if (v.state === 'parked') {
        v.dwell -= dt;
        v.v = 0;
        clearPed(v);
        if (v.dwell <= 0) {
          let r = parkPath(v, v.lane, v.z + v.dir * 11, baseYaw(v)),
            blockedByPed = false;
          if (pedActive())
            for (let d = 0.25; d < r.total; d += 0.25) {
              let p = sample(r, d);
              if (pedOverlap(v, p.x, p.z, p.a, 0.25)) {
                blockedByPed = true;
                break;
              }
            }
          if (blockedByPed) {
            v.pedWait = v.parkPedWait || 0;
            yieldToPed(v, dt, true);
            v.parkPedWait = v.pedWait;
          } else {
            v.parkPedWait = 0;
            leave(v);
          }
        }
        continue;
      }
      if (v.path) {
        const clinicParking = v.state === 'clinic-parking';
        let entering = v.state === 'entering',
          // A manoeuvre that cannot go on is dropped, and planned again from here.
          target = v.state === 'recover' ? 2.4 : entering || clinicParking ? Math.min(2.5, Math.max(0.25, Math.sqrt(4 * (v.path.total - v.path.s)))) : 3;
        const finished = v.state === 'pass' ? stepOvertake(v, dt) : stepPath(v, v.path, dt, target);
        if (!finished && !v.path?.reversing && v.stalled > (v.state === 'recover' ? 1.5 : 4) && v.state !== 'clinic-parking') {
          if (v.bay) v.bay.owner = null;
          v.bay = null;
          v.path = null;
          v.pass = false;
          v.nextRecovery = clock + (v.state === 'recover' ? .6 : 0);
          v.state = 'cruise';
          continue;
        }
        if (finished) {
          v.path = null;
          v.pass = false;
          clearPed(v);
          if (clinicParking) {
            v.state = 'clinic-parked';
            v.v = 0;
            v.brake = false;
            v.lightsOff = true;
          } else if (entering) {
            v.state = 'parked';
            v.dwell = rand(10, 25);
            v.v = 0;
            v.lightsOff = Math.random() < 0.65;
          } else if (v.state === 'recover') {
            v.state = 'cruise';
            v.stalled = 0;
            v.nextRecovery = clock + 1.5;
            v.triedRecovery = false;
          } else {
            if (v.bay) v.bay.owner = null;
            v.bay = null;
            v.state = 'cruise';
            v.a = baseYaw(v);
            v.x = v.lane;
            v.nextPark = clock + rand(18, 38);
          }
        }
        continue;
      }
      if (v.route) {
        if (stepPath(v, v.route, dt, 3.6)) finishTurnaround(v);
        else if (v.stalled > 2.5) turnAround(v);
        continue;
      }
      if (v.state === 'blocked') {
        v.v = 0;
        v.brake = true;
        clearPed(v);
        continue;
      }
      if (v.state === 'cruise' && v.pedYield && v.stalled > 1.4) {
        // At the end of the street there is nothing to drive on to: turn back before whoever is in the way.
        const end = v.dir > 0 ? far : near;
        if ((end - v.z) * v.dir < 9 && !traffic.some(o => o !== v && o.route?.turnaroundGate === end) && turnAround(v)) continue;
      }
      if (v.state === 'cruise' && recover(v)) continue;
      if (v.state === 'cruise' &&
          (v.cashDelivery ? tryClinicPark(v) : !Number.isFinite(pedAhead(v)) && tryPark(v))) continue;
      let target = v.rate * (0.92 + 0.1 * Math.sin(clock * 0.6 + v.index)),
        gap = Infinity,
        lead = null,
        E = ext(v);
      for (const o of traffic) {
        if (o === v || o.remove) continue;
        let O = ext(o);
        if (Math.abs(o.x - v.x) > E.w + O.w + 0.15) continue;
        let d = (o.z - v.z) * v.dir;
        if (d < 0) continue;
        d -= E.l + O.l;
        if (d < gap) {
          gap = d;
          lead = o;
        }
      }
      // Leave room for whoever is about to cut across, rather than stopping only once they have.
      for (const o of traffic) {
        if (o === v || o.remove || o.extractionBike || !o.path || o.v < .15 || (o.z - v.z) * v.dir < 0 || Math.abs(o.z - v.z) > 14) continue;
        for (let t = .5; t <= 2; t += .5) {
          const at = brain.forecast(o, t), O = ext(o, at.a);
          const d = (at.z - v.z) * v.dir - E.l - O.l;
          if (Math.abs(at.x - v.x) > E.w + O.w + .1 || d >= gap) continue;
          gap = Math.max(0, d);
          lead = o;
        }
      }
      if (lead?.path?.reversing) {
        const backingSpace = 3.5;
        target = Math.min(target, Math.max(0, (gap - backingSpace) * 0.9));
      }
      if (lead)
        target = Math.min(
          target,
          Math.sqrt(5 * Math.max(0, gap - 1)),
          Math.max(0, (lead.dir === v.dir && !lead.route ? lead.v : 0) + (gap - 1.2) * 0.9),
        );
      const leadGap = gap;
      let pg = pedAhead(v),
        actual = pedAhead(v, false);
      if (Number.isFinite(pg)) {
        target = Math.min(target, pedStop(v, pg));
        yieldToPed(v, dt, target < 0.4 && v.v < 0.8);
        if (Number.isFinite(actual) && v.pedWait > (v.type === 'bus' ? 1.5 : 0.85) && dodgePed(v)) continue;
        gap = Math.min(gap, pg);
      } else clearPed(v);
      if (v.state === 'approach') {
        let d = (v.stopZ - v.z) * v.dir;
        if (d < 0.07) {
          v.state = 'blocked';
          v.v = 0;
          continue;
        }
        target = Math.min(target, Math.sqrt(4 * d));
        gap = Math.min(gap, d + 0.8);
      }
      const gate = v.dir === 1 ? far : near;
      if (v.state === 'cruise' && lead && lead.v < .7 && leadGap < 8 && !v.retire &&
          clock >= (v.nextPass ?? 0) && brain.isObstruction(lead, traffic)) {
        const end = v.z + v.dir * Math.max(5, leadGap + lead.length + v.length + 2);
        const rejoin = end + v.dir * 4.5;
        // A pass is allowed near the entrance if it finishes before the
        // turnaround. Only pedestrians on the proposed route can veto it.
        if ((gate - rejoin) * v.dir > 1.5) {
          const approach = Math.min(5, Math.max(1.4, leadGap - .2));
          for (const x of [v.dir * 3.65, v.dir * 4.5, -v.lane, -v.dir * 3.4]) {
            const overtake = swervePath(v, x, approach, (end - v.z) * v.dir, 4.5);
            if (!overtake || !safePedPath(v, overtake) || !brain.roadClear(v, overtake, traffic, 3, .15)) continue;
            v.path = overtake;
            v.state = 'pass';
            break;
          }
        }
        if (v.path) continue;
        v.nextPass = clock + .5;
      }
      const distanceToGate = (gate - v.z) * v.dir;
      const turnaroundBusy = distanceToGate < 16 &&
        traffic.some(other => other !== v && !other.remove && other.route?.turnaroundGate === gate);
      if (v.queueing && !turnaroundBusy) v.stalled = 0; // Its turn: it was waiting, not stuck.
      v.queueing = turnaroundBusy;
      const remaining = turnaroundBusy ? Math.max(0, distanceToGate - 5) : Math.max(0, distanceToGate);
      if (distanceToGate < 10) target = Math.min(target, 2.6 + remaining * .12);
      if (turnaroundBusy) target = Math.min(target, Math.sqrt(3 * remaining));
      let corridorHold = false;
      if (cinematicCorridor) {
        const corridorLook = Math.max(8, v.v * 1.4 + 3.5);
        for (let stepD = 0.4; stepD <= corridorLook; stepD += 0.4) {
          if (vehicleInCinematicCorridor(v, v.x, v.z + v.dir * stepD, v.a, 0.55)) {
            corridorHold = true;
            const room = Math.max(0, stepD - 0.9);
            target = Math.min(target, Math.sqrt(3.5 * room));
            gap = Math.min(gap, stepD);
            break;
          }
        }
      }
      target = humpSpeed(v, target);
      let old = v.v;
      v.v += C(target - v.v, -(Number.isFinite(pg) ? 9 : 5.7) * dt, (v.type === 'bus' ? 1.5 : 3.2) * dt);
      let d = Math.min(Math.max(0, v.v) * dt, Math.max(0, gap - 0.8));
      d = Math.min(d, remaining);
      // Steer for the middle of the lane, or a little aside of it to let an okada through.
      const room = brain.courtesy(v, okadas);
      v.aside = (v.aside ?? 0) + C(room - (v.aside ?? 0), -.5 * dt, .5 * dt);
      let { x, z, a } = steerToLane(v, v.lane + v.aside, d);
      if (room && hemmedIn(v, x, z, a, 0.1)) { v.aside = v.x - v.lane; ({ x, z, a } = steerToLane(v, v.x, d)); }
      if (hemmedIn(v, x, z, a, 0.1) || (cinematicCorridor && vehicleInCinematicCorridor(v, x, z, a, 0.35))) {
        d = 0;
        v.v = 0;
        if (cinematicCorridor && vehicleInCinematicCorridor(v, x, z, a, 0.35)) corridorHold = true;
      } else {
        v.x = x;
        v.z = z;
        v.a = a;
        v.travel += d;
      }
      v.brake = corridorHold || v.v < 0.65 || target < old - 0.18 || (Number.isFinite(pg) && target < v.rate - 0.3);
      if (!turnaroundBusy && remaining - d < 0.001) {
        startRoute(v);
        continue;
      }
      if (v.z < -30 || v.z > 150) {
        v.remove = true;
        continue;
      }
      if (lead && gap < 3.6 && v.v < 0.95) {
        v.wait += dt;
        if (v.wait > v.patience && v.cooldown <= 0) honk(v);
      } else v.wait = 0;
    }
    traffic = traffic.filter((v) => !v.remove);
  }
  function lights() {
    let a = [];
    const feed = ([x, , z]) => settings.street * powerGrid.supply(x, z), vehicleLight = settings.vehicle;
    for (const w of occupiedWindows) {
      const out = powerGrid.at(w.p[0], w.p[2]) < .5;
      if (windowActive(w, habitationTime, out))
        a.push({
          p: w.p,
          k: 1,
          w: (out ? 0.4 : 0.55) * (w.tv ? 0.75 + 0.15 * Math.sin(habitationTime * 5 + w.phase) : 1),
          power: w.tv ? 2 : 1,
          d: [-w.side, 0],
          c: w.tv ? [0.55, 0.74, 1] : [1, 0.79, 0.51],
          r: 0.1,
        });
    }
    if (!powerGrid.dark) {
      for (const p of warmLights) a.push({ id: `stall${p[0]},${p[2]}`, p: [p[0] + p.sway[0], p[1], p[2] + p.sway[1]], k: 1, w: feed(p) * p.dim, d: [0, 0], c: [1, 0.84, 0.50], r: 0.44 });
      for (const p of lamps) a.push({ id: `lamp${p[0]},${p[2]}`, p, k: 0, w: feed(p) * p.power, power: p.power, d: [-Math.sign(p[0]), 0], c: shadeColor(p, [1, 0.80, 0.44]), r: 0.68 });
      for (const sign of neonSigns) {
        const { spec, side, front, z, bottom, top, points } = sign;
        const y = (bottom + top) / 2;
        const light = { k: spec.light, w: Math.min(feed([side * 8, 0, z]), 1) * 0.78, d: [-side, 0], c: [...sign.glow], r: 0 };
        a.push({ ...light, id: `sign${z}`, p: [front - side * 0.25, y, z] });
        if (spec.wrap) {
          for (const point of [points[0], points.at(-1)]) {
            a.push({ ...light, w: light.w * 0.55, p: [(point[0] + front) / 2, y, point[1] + Math.sign(point[1] - z) * 0.15] });
          }
        }
      }
      if (restitutionFm?.onAirTicker && restitutionFm.onAirSignBounds) {
        const b = restitutionFm.onAirSignBounds;
        a.push({
          id: 'onair',
          p: [b.front - 0.25, (b.bottom + b.top) * 0.5, b.z],
          k: restitutionFm.onAirTicker.spec.light,
          w: Math.min(feed([b.front, 0, b.z]), 1) * 0.65,
          d: [-1, 0],
          c: [...restitutionFm.onAirTicker.glow],
          r: 0,
        });
      }
    }
    motorcyclesInView().forEach(({ bike, at, ahead, vehicle }) => {
      bike.lights.level = glareLevel;
      const common = { vehicle, ownGlare: true, brake: 0 };
      bike.key ??= `okada${++motorcycleCount}`;
      a.push({ ...common, id: `${bike.key}:0`, p: at(HEADLAMP), k: 2, w: vehicleLight, d: ahead, c: [.92, .96, 1], r: 0 });
      a.push({ ...common, id: `${bike.key}:1`, p: at(TAIL_LAMP), k: 3, w: vehicleLight * .6, d: ahead.map(n => -n), c: [.98, .06, .02], r: 0 });
    });
    for (const v of traffic.filter(vehicle => !vehicle.extractionBike))
      for (const [n, l] of model(v).lights.entries()) {
        let s = l.kind === 2 ? -1 : 1;
        let brakeBoost = v.brake ? 1 : 0;
        let lp = l.kind === 2 ? vehicleWarp(l.p, v.type) : l.p;
        a.push({
          id: `${v.plateNumber}:${n}`, vehicle: v,
          p: local(lp, v),
          k: l.kind,
          w: vehicleLight * (l.kind === 2 ? 1 : 0.48 + 0.52 * brakeBoost),
          d: [Math.sin(v.a) * s, Math.cos(v.a) * s],
          c: l.kind === 2 ? [0.90, 0.96, 1] : brakeBoost ? [1, 0.14, 0.04] : [0.98, 0.06, 0.02],
          r: l.kind === 2 ? (v.type === 'bus' ? 0.25 : 0.20) : v.type === 'bus' ? (brakeBoost ? 0.26 : 0.19) : brakeBoost ? 0.20 : 0.14,
          brake: brakeBoost,
        });
      }
    return a;
  }
  const glareCanvas = canvas(GLARE_SIZE, GLARE_SIZE);
  paintGlare(glareCanvas.getContext('2d'));
  const glareTex = texture(glareCanvas);
  // A light glares only while it can be seen past the buildings, signs and traffic.
  const updateGlare = createGlare({
    face,
    inView(eye, p, light) {
      const d = Math.hypot(p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]), t = Math.max(0, 1 - .4 / d);
      const end = p.map((n, i) => eye[i] + (n - eye[i]) * t);
      return motion.cameraCast(eye, end, cameraObstacles, 0) >= 1 &&
        !traffic.some(v => v !== light.vehicle && !v.remove && Math.abs(v.z - (eye[2] + end[2]) / 2) < Math.abs(eye[2] - end[2]) / 2 + 3 &&
          motion.vehicleCameraCast(eye, end, v, 0) < 1);
    },
  });
  // The society's motorcycles are models of their own; this is where each stands on the street.
  let motorcycles = null, motorcycleCount = 0;
  function motorcyclesInView() {
    const out = [];
    for (const bike of motorcycles ?? []) {
      const { root, unit, lights: { on } } = bike;
      if (!on || !root.visible || !root.parent) continue;
      const x = root.position.x / scale, y = (root.position.y - groundLevel) / scale, z = entranceZ - root.position.z / scale;
      if (Math.hypot(x - cam.x, z - cam.z) > 78) continue;
      const size = unit / scale, ahead = [Math.sin(root.rotation.y), -Math.cos(root.rotation.y)];
      out.push({ bike, x, z, size, ahead, a: -root.rotation.y,
        vehicle: traffic.find(v => v.extractionBike && Math.hypot(v.x - x, v.z - z) < .5),
        at: ([side, height, along]) => [x + (ahead[0] * along - ahead[1] * side) * size, y + height * size, z + (ahead[0] * side + ahead[1] * along) * size] });
    }
    return out;
  }
  const TAILPIPES = { bus: [.555, .327, 1.99], keke: [.38, .345, 1.09] };
  function drawExhaust(visible, dt) {
    const near = visible.filter(v => Math.hypot(v.x - cam.x, v.z - cam.z) < 28);
    if (dt > 0) for (const { bike, x, z, at, ahead } of motorcyclesInView())
      if (Math.hypot(x - cam.x, z - cam.z) < 28) vehicleMotion.wisp(bike, Math.min(dt, .1), at(TAILPIPE), ahead.map(n => -n));
    const puffs = [...vehicleMotion.smoke(near, Math.min(dt, .1), v => local(TAILPIPES[v.type], v)), ...sparks.smoke.filter(p => p.age > 0)];
    if (!puffs.length) return;
    const out = [];
    const right = [Math.cos(cam.yaw), 0, -Math.sin(cam.yaw)];
    const glow = .45 + .55 * powerGrid.at(cam.x, cam.z);
    for (const p of puffs) {
      const t = p.age / p.life, r = p.size * (1.6 + t * 5);
      const shade = (.27 - .19 * p.soot) * glow;
      // Each puff turns slowly its own way.
      const turn = p.turn + p.age * p.spin, tc = Math.cos(turn), ts = Math.sin(turn);
      const q = (a, b) => {
        const h = (a * tc - b * ts) * r;
        return [p.x + right[0] * h, p.y + (a * ts + b * tc) * r, p.z + right[2] * h];
      };
      face([q(-1, 1), q(1, 1), q(1, -1), q(-1, -1)], [shade, shade * .97, shade * .92],
        Math.min(1, t * 8) * (1 - t) ** 1.5 * (.62 + .3 * p.soot), UV, out);
    }
    upload(exhaust, out);
    pose();
    draw(exhaust, 2, smokeTex);
  }
  function render(curtainDelta) {
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.uniform2f(U.renderSize, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.uniform3fv(U.floorLight, rgb('#9c907c'));
    gl.uniform3fv(U.floorDark, rgb('#35312e'));
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform3f(U.eye, cam.x, cam.y, cam.z);
    gl.uniform2f(U.view, Math.cos(cam.yaw), Math.sin(cam.yaw));
    gl.uniform2f(U.pitch, Math.cos(cam.pitch), Math.sin(cam.pitch));
    gl.uniform2f(U.shift, projection[8], projection[9]);
    gl.uniform2f(U.clipDepth, -projection[10], projection[14] / scale);
    gl.uniform2f(U.focal, projection[0], projection[5]);
    gl.uniform4f(U.canopyPressure, canopyPressure[0], canopyPressure[1], canopyPressure[2], canopyPressure[3]);
    for (const [k, v] of Object.entries({
      // Lamps too far off to be lit one by one follow the rest.
      lampMood: lamps.reduce((sum, lamp) => sum + lamp.power, 0) / Math.max(1, lamps.length),
      ambSet: settings.ambient,
      streetSet: settings.street,
      car: settings.vehicle,
      gloss: settings.gloss,
      refl: settings.reflection,
      fog: settings.fog,
      tiles: settings.tile,
      aerialGround: 0,
      floorFinish: 0,
      windTime,
      windEnabled: 1,
    }))
      gl.uniform1f(U[k], v);
    const supply = powerGrid.uniforms;
    gl.uniform4fv(U.grid, supply.grid);
    gl.uniform4fv(U.gridPace, supply.gridPace);
    gl.uniform4f(U.arc, ...(sparks.place || [0, 0, 0]), sparks.flash > .004 ? sparks.flash : 0);
    signLights.update(habitationTime, Math.min(curtainDelta, .1));
    gl.uniform4fv(U['signEnds[0]'], signLights.ends);
    gl.uniform4f(U.homeDoor, homeDoor ? homeDoor.x + .5 : 0, homeDoor ? homeDoor.y + 1.5 : 0, homeDoor ? homeDoor.z : 0, homeDoor ? 1 : 0);
    gl.uniform4f(U.wallLamp, ...(clinicLamp || [0, 0, 0]), clinicLamp ? clinicLamp.dim : 0);
    gl.activeTexture(gl.TEXTURE6);
    gl.bindTexture(gl.TEXTURE_2D, signMap);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, PATCHES, SIGN_ROWS, gl.RGBA, gl.UNSIGNED_BYTE, signLights.map);
    let all = lights(),
      a = new Float32Array(N * 4),
      b = new Float32Array(N * 4),
      rank = (l) => {
        const dist = Math.hypot(l.p[0] - cam.x, l.p[2] - cam.z);
        if (l.k === 2) {
          const beamDist = Math.hypot(l.p[0] + l.d[0] * 5 - cam.x, l.p[2] + l.d[1] * 5 - cam.z);
          return Math.min(dist, beamDist) * 0.72;
        }
        if (l.k === 3) return dist * (l.brake ? 0.95 : 1.18);
        if (l.k === 1 && l.d[0]) return dist * 1.45;
        return dist;
      };
    // The signs carry their own light, so they never take a lamp's place here.
    const rankedLights = all
      .filter(l => l.k < 4)
      .map(l => ({ l, r: rank(l) }))
      .sort((x, y) => x.r - y.r);
    const rankCutoff = rankedLights.length > N ? rankedLights[N].r : Infinity;
    const fadeBand = Number.isFinite(rankCutoff) ? Math.max(2.5, rankCutoff * 0.24) : 1;
    rankedLights
      .slice(0, N)
      .forEach(({ l, r }, i) => {
        const edgeWeight = Number.isFinite(rankCutoff) ? C((rankCutoff - r) / fadeBand, 0, 1) : 1;
        const smoothEdge = edgeWeight * edgeWeight * (3 - 2 * edgeWeight);
        a.set([l.p[0], l.p[1], l.p[2], l.w * smoothEdge], i * 4);
        b.set([...l.d, l.k, l.power ?? 1], i * 4);
      });
    gl.uniform4fv(U['lamps[0]'], a);
    gl.uniform4fv(U['directions[0]'], b);
    gl.activeTexture(gl.TEXTURE3);
    gl.bindTexture(gl.TEXTURE_2D, ghanaPlaidTex);
    gl.activeTexture(gl.TEXTURE5);
    gl.bindTexture(gl.TEXTURE_2D, bulbMap);
    gl.activeTexture(gl.TEXTURE4);
    gl.bindTexture(gl.TEXTURE_2D, mirrorImage?.texture ?? envTex);
    gl.uniform3f(U.vanity, 0, 0, 1);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, envTex);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, weatherTex);
    gl.activeTexture(gl.TEXTURE0);
    pose();
    gl.disable(gl.BLEND);
    // Ray-plane ground color fills every downward-looking pixel, even beyond the scene's far plane.
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(false);
    draw(infiniteGround, 6);
    const nearby = v => Math.hypot(v.x - cam.x, v.z - cam.z) < 78;
    const visible = traffic.filter(v => !v.extractionBike && nearby(v)).concat(rearParking.filter(nearby));
    // Analytical headlight beam occlusion: clip a vehicle's beam when another vehicle blocks its path ahead.
    const maxBeamLocal = 17;
    for (const v of visible) {
      if (v.lightsOff) continue;
      const noseLocal = v.type === 'bus' ? 2.02 : 1.20;
      const fx = -Math.sin(v.a), fz = -Math.cos(v.a);
      const rx = -fz, rz = fx;
      let reachLocal = maxBeamLocal;
      for (const other of visible) {
        if (other === v) continue;
        const dx = other.x - v.x, dz = other.z - v.z;
        const along = (dx * fx + dz * fz) / VEHICLE_SCALE;
        if (along <= noseLocal) continue;
        const otherHalfLen = other.length * 0.5;
        if (along - otherHalfLen >= noseLocal + reachLocal) continue;
        const across = Math.abs(dx * rx + dz * rz) / VEHICLE_SCALE;
        if (across < other.width * 0.5 + 0.58) {
          reachLocal = Math.min(reachLocal, Math.max(0.25, along - noseLocal - otherHalfLen + 0.45));
        }
      }
      v._beamClipZ = -(noseLocal + reachLocal);
    }
    // Draw all flat floor light pools, static shadows, vehicle shadows, and projected ground beams
    // with depth testing off before writing the depth-only ground plane so grazing-angle Z-fighting
    // against the ground plane is mathematically impossible during camera movement.
    const right = [Math.cos(cam.yaw), 0, -Math.sin(cam.yaw)],
      up = [-Math.sin(cam.yaw) * Math.sin(cam.pitch), Math.cos(cam.pitch), -Math.cos(cam.yaw) * Math.sin(cam.pitch)];
    const glareFaces = updateGlare(all, { cam, right, up, delta: Math.min(curtainDelta, .1), level: glareLevel, dark: 1 - powerGrid.at(cam.x, cam.z) });
    const streakFaces = dampRoad ? roadStreaks(updateGlare.lit, { cam, face }) : [];
    gl.enable(gl.BLEND);
    pose();
    if (streakFaces.length) {
      upload(wetStreaks, streakFaces);
      gl.blendFunc(gl.ONE, gl.ONE);
      draw(wetStreaks, 22);
    }
    if (!powerGrid.dark && settings.street > 0.01) {
      gl.blendFunc(gl.ONE, gl.ONE);
      drawLampLight(streetLightPools, 17, 6);
    }
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    draw(streetShadows, 5);
    for (const v of visible) {
      pose(v.x, v.z, v.a, 0, [0, 0, 0], 0, VEHICLE_SCALE);
      draw(v.type === 'bus' ? busShadow : kekeShadow, 5);
    }
    if (settings.vehicle > 0.01) {
      gl.blendFunc(gl.ONE, gl.ONE);
      for (const v of visible) {
        if (v.lightsOff) continue;
        gl.uniform1f(U.beamClip, v._beamClipZ ?? -30);
        pose(v.x, v.z, v.a, 0, [0, 0, 0], v.brake ? 1 : 0, VEHICLE_SCALE);
        draw(v.type === 'bus' ? busGroundBeam : kekeGroundBeam, 16);
      }
      gl.uniform1f(U.beamClip, -30);
      for (const { x, z, a, size } of motorcyclesInView()) {
        pose(x, z, a, 0, [0, 0, 0], 0, size);
        draw(kekeGroundBeam, 16);
      }
    }
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    pose();
    // Depth-only plane supplies ground occlusion for buildings, vehicles, and Three.js characters/shadows.
    gl.colorMask(false, false, false, false);
    draw(ground, 7);
    gl.colorMask(true, true, true, true);
    draw(neighborhood);
    draw(world);
    draw(rearParkingLines);
    if (restitutionFm) {
      const stationPowered = powerGrid.at(restitutionFm.x, restitutionFm.z) > .5;
      const signIlluminated = stationPowered && settings.street > 0.05;
      draw(restitutionFm.fasciaMesh, signIlluminated ? 1 : 12, restitutionFm.fasciaTexture);
      if (restitutionFm.onAirTicker) {
        const sign = restitutionFm.onAirTicker;
        gl.uniform4f(U.tickerInfo, sign.cols, sign.atlasWidth, tickerOffset(sign, habitationTime), sign.period);
        gl.uniform2f(U.tickerBorder, Math.floor(habitationTime * 12) + sign.spec.phase, borderOf(sign.spec));
        draw(sign.mesh, 13, sign.texture);
      }
      if (stationPowered && activity) draw(restitutionFm.litWindowsMesh, 9);
      if (restitutionFm.speakerMesh && restitutionFm.speakers) {
        for (const sp of restitutionFm.speakers) {
          pose(sp.x, sp.z, sp.yaw, sp.pitch, [0, 0, 0], 0, sp.scale ?? 1, sp.y);
          draw(restitutionFm.speakerMesh, 0);
        }
        pose();
      }
    }
    if (salonTexture) draw(salonSign.mesh, 12, salonTexture);
    if (salonWideTexture) draw(salonWideSign.mesh, 12, salonWideTexture);
    for (const sign of neonSigns) {
      gl.uniform4f(U.tickerInfo, sign.cols, sign.atlasWidth, tickerOffset(sign, habitationTime), sign.period);
      gl.uniform2f(U.tickerBorder, Math.floor(habitationTime * 12) + sign.spec.phase, borderOf(sign.spec));
      draw(sign.mesh, 13, sign.texture);
    }
    {
      for (const w of occupiedWindows)
        if (windowActive(w, habitationTime, powerGrid.at(w.p[0], w.p[2]) < .5) && Math.abs(w.p[2] - cam.z) < 100) draw(w.m, 23);
    }
    if (Math.abs(cathedral.z - cam.z) < 70) draw(serpent, 26);
    draw(humpMesh);
    draw(titleMesh);
    draw(wire, 8);
    draw(awning, 3, fabricTex);
    draw(bulbs, 24);
    for (const v of visible) {
      let m = model(v);
      poseBody(v, v.brake ? 1 : 0);
      const look = bodyLook(v);
      const reflected = mirrorImage?.vehicle === v;
      if (reflected) gl.uniform3f(U.vanity, mirrorImage.side, mirrorImage.strength, mirrorImage.flip);
      gl.uniform4fv(U.bodyWear, look.wear);
      gl.uniform4fv(U.wheelArches, look.arches);
      gl.uniform4fv(U['wounds[0]'], look.wounds);
      gl.uniform3fv(U.paintTint, look.tint);
      draw(m.m);
      gl.uniform4f(U.bodyWear, 0, 0, 0, 0);
      if (reflected) gl.uniform3f(U.vanity, 0, 0, 1);
      // Furniture only matters up close; distant vehicles skip it.
      if (Math.hypot(v.x - cam.x, v.z - cam.z) < 26) {
        draw(v.type === 'keke' ? kekeCabin : busCabin);
        if (hasDriver(v)) draw(v.type === 'keke' ? kekeDriver : busDriver);
      }
      if (v.type === 'keke') drawCurtains(v, curtainDelta);
      for (const w of m.wheels) {
        let x = v.x + (w.p[0] * Math.cos(v.a) + w.p[2] * Math.sin(v.a)) * VEHICLE_SCALE,
          z = v.z + (-w.p[0] * Math.sin(v.a) + w.p[2] * Math.cos(v.a)) * VEHICLE_SCALE;
        pose(v.x, v.z, v.a, -v.travel / (w.r * VEHICLE_SCALE), w.p, 0, VEHICLE_SCALE, humpHeight(x, z));
        draw(w.m);
      }
    }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    pose();
    // Far off, depth is too coarse to tell lettering from the glass under it, so lean it forward.
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(-2, -8);
    for (const v of visible) {
      let p = local([0, 1.5, v.type === 'bus' ? 1.92 : 1.023], v);
      if ((cam.x - p[0]) * Math.sin(v.a) + (cam.z - p[2]) * Math.cos(v.a) <= 0) continue;
      poseBody(v);
      const graphics = v.type === 'bus' ? decals : kdecals;
      draw(v.type === 'bus' ? bd : kd, 11, graphics[v.index % graphics.length]?.texture);
      draw(rearPlateMeshes[v.type], 11, plateTextures.get(v.plateNumber));
    }
    gl.polygonOffset(-2, -2);
    for (const v of visible) {
      if (Math.hypot(v.x - cam.x, v.z - cam.z) > 45) continue;
      const sets = stickerSets[v.type];
      poseBody(v);
      draw(sets[bodyLook(v).stickers % sets.length], 21, stickerAtlas);
    }
    for (const v of visible) {
      if (!v.damageMesh || !v.damageMesh.n) continue;
      poseBody(v);
      draw(v.damageMesh, 20, heelDamageTex);
    }
    gl.disable(gl.POLYGON_OFFSET_FILL);
    drawExhaust(visible, curtainDelta);
    if (!powerGrid.dark && settings.street > 0.01) {
      // Preserve valid premultiplied alpha (outRGB <= outA) over transparentSky so additive cones/auras never band on Display-P3 compositors.
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE);
      pose();
      drawLampLight(streetLightCones, 18, 960);
    }
    if (settings.vehicle > 0.01) {
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE);
      for (const v of visible) {
        if (v.lightsOff) continue;
        gl.uniform1f(U.beamClip, v._beamClipZ ?? -30);
        poseBody(v, v.brake ? 1 : 0);
        draw(v.type === 'bus' ? busVolBeam : kekeVolBeam, 15);
      }
      gl.uniform1f(U.beamClip, -30);
    }
    let out = [];
    for (const l of all) {
      if (l.r <= 0.001 || l.w <= 0) continue;
      let p = l.p.slice(),
        d = Math.hypot(cam.x - p[0], cam.y - p[1], cam.z - p[2]) || 1;
      if (d > 100) continue;
      let gain = l.w,
        rx = l.r,
        ry = l.r;
      if (l.k >= 2) {
        let facing = ((cam.x - p[0]) * l.d[0] + (cam.z - p[2]) * l.d[1]) / d;
        if (facing <= 0.05) continue;
        if (l.k === 2) {
          // Restrained, strongly directional warm-halogen flare with subtle horizontal anamorphic stretch
          // instead of an oversized circular white disc hiding the physical fluted lens.
          let onAxis = C(facing, 0, 1);
          let angleFade = Math.pow(onAxis, 2.15);
          gain *= 0.42 * angleFade;
          rx *= 1.55 + 0.65 * onAxis;
          ry *= 0.64;
        } else {
          let angleFade = Math.pow(C(facing, 0, 1), 1.55);
          gain *= 0.46 * angleFade;
          rx *= 1.24;
          ry *= 0.80;
        }
        p[0] += l.d[0] * (l.k === 3 ? 0.022 : 0.036);
        p[2] += l.d[1] * (l.k === 3 ? 0.022 : 0.036);
      } else if (l.k === 0) {
        // Shielded cobra-head sodium luminaire: radiant compact bloom hugging the underside of the diffuser.
        let below = (p[1] - cam.y) / d;
        let underFade = C((below + 0.32) / 0.55, 0.45, 1.0);
        gain *= 0.72 * underFade;
        rx *= 1.18;
        ry *= 0.68;
        p[1] -= 0.12;
        p = p.map((n, i) => n + (([cam.x, cam.y, cam.z][i] - n) / d) * 0.12);
      } else {
        gain *= l.r > 0.15 ? 0.68 : 0.48;
        rx *= 1.15;
        ry *= 0.85;
        if (l.r > 0.15) p[1] -= 0.05;
        p = p.map((n, i) => n + (([cam.x, cam.y, cam.z][i] - n) / d) * 0.12);
      }
      let q = (a, b) => p.map((n, i) => n + a * rx * right[i] + b * ry * up[i]);
      face([q(-1, 1), q(1, 1), q(1, -1), q(-1, -1)], l.c, gain, UV, out);
    }
    if (restitutionFm && powerGrid.at(restitutionFm.x, restitutionFm.z) > .5) {
      for (const b of restitutionFm.beacons) {
        if (b.nightOnly && settings.street <= 0.05) continue;
        const pulse = b.blink ? Math.pow(0.5 + 0.5 * Math.sin(habitationTime * b.freq + b.phase), 3) : 1;
        const gain = b.min + (b.max - b.min) * pulse;
        if (gain <= 0.01) continue;
        const p = b.p;
        const d = Math.hypot(cam.x - p[0], cam.y - p[1], cam.z - p[2]) || 1;
        if (d > 140) continue;
        const pos = p.map((n, i) => n + (([cam.x, cam.y, cam.z][i] - n) / d) * 0.14);
        const q = (ax, ay) => pos.map((n, i) => n + ax * b.r * right[i] + ay * b.r * up[i]);
        face([q(-1, 1), q(1, 1), q(1, -1), q(-1, -1)], b.c, gain, UV, out);
      }
    }
    sparks.streaks(cam, (corners, color, gain) => face(corners, color, gain, UV, out));
    if (sparks.flash > .01) {
      const at = sparks.place, r = .5 + .7 * sparks.flash;
      const q = (a, b) => at.map((n, i) => n + a * r * right[i] + b * r * up[i]);
      face([q(-1, 1), q(1, 1), q(1, -1), q(-1, -1)], [.74, .87, 1], Math.min(1, sparks.flash * 1.3), UV, out);
    }
    upload(halos, out);
    pose();
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE);
    draw(halos, 2, haloTex);
    if (glareFaces.length) {
      upload(glare, glareFaces);
      gl.disable(gl.DEPTH_TEST);
      draw(glare, 2, glareTex);
      gl.enable(gl.DEPTH_TEST);
    }
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }

  function prepareTexture() {
    renderer.resetState();
    gl.activeTexture(gl.TEXTURE0);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  }
  renderer.resetState();
  let lastTime;
  const entranceZ = -11;
  const obstacles = neighborhoodBoxes.map(([x, , z, right, , end]) => [x, z, right, end]);
  function block(x, z, w, d) {
    obstacles.push([x - w / 2, z - d / 2, x + w / 2, z + d / 2]);
  }
  const buildingColliders = [];
  const heightAwareBuildingBoxes = new Set();
  const verandaCeilings = [];
  const playerSolidBoxes = neighborhoodBoxes.map(b => ({ box: b, walkableTop: true, material: 'tin_roof' }));
  const addPlayerSolid = (x0, y0, z0, x1, y1, z1, walkableTop = true, material = 'step') => {
    playerSolidBoxes.push({
      box: [Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1), Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)],
      walkableTop,
      material,
    });
  };
  const solid = (x0, y0, z0, x1, y1, z1, heightAware = false) => {
    const collider = [Math.min(x0, x1), y0, z0, Math.max(x0, x1), y1, z1];
    buildingColliders.push(collider);
    if (heightAware) heightAwareBuildingBoxes.add(collider);
    return collider;
  };
  const lowParapetPlatforms = [];
  for (const h of houses) {
    if (h.isLandmark) continue;
    const { front, recess, screens, base, split } = h.veranda;
    const back = h.x + h.side * h.w / 2;
    const left = h.z - h.d / 2, right = h.z + h.d / 2;
    const ceiling = h.veranda.two ? split - .10 : h.h - .15;
    verandaCeilings.push([Math.min(front, recess), ceiling, left, Math.max(front, recess), ceiling + .22, right]);
    // 3D veranda slabs: ground-to-2nd-floor balcony floor & top roof slab
    if (h.veranda.two) {
      addPlayerSolid(front, split - 0.10, left, recess, split + 0.12, right, true, 'step');
    }
    addPlayerSolid(front, h.h - 0.15, left, recess, h.h, right, true, 'tin_roof');
    const entry = h.cinematicEntrance;
    if (entry) {
      const doorLeft = entry.z - entry.width / 2, doorRight = entry.z + entry.width / 2;
      solid(recess, 0, left, back, h.h, doorLeft);
      solid(recess, 0, doorRight, back, h.h, right);
      solid(entry.inside, 0, doorLeft, back, h.h, doorRight);
      // The cinematic controls the glazed door. Keep its closed plane solid in gameplay.
      solid(recess - .08, 0, doorLeft, recess + .08, entry.height, doorRight);
      addPlayerSolid(recess, 0, left, back, h.h, doorLeft, true, 'tin_roof');
      addPlayerSolid(recess, 0, doorRight, back, h.h, right, true, 'tin_roof');
      addPlayerSolid(entry.inside, 0, doorLeft, back, h.h, doorRight, true, 'tin_roof');
      addPlayerSolid(recess, entry.height, doorLeft, back, h.h, doorRight, true, 'tin_roof');
      addPlayerSolid(recess - .08, 0, doorLeft, recess + .08, entry.height, doorRight, false, 'step');
    } else {
      solid(recess, 0, left, back, h.h, right);
      addPlayerSolid(recess, 0, left, back, h.h, right, true, 'tin_roof');
    }
    const passageTop = Math.min(h.veranda.two ? split - 0.14 : h.h - 0.3, architecture.passageHeight);
    for (const edgeZ of [left, right - .19]) {
      solid(front, .265, edgeZ, front + h.side * .22, passageTop, edgeZ + .19);
      solid(recess - h.side * .22, .265, edgeZ, recess, passageTop, edgeZ + .19);
      verandaCeilings.push([Math.min(front, recess), passageTop, edgeZ, Math.max(front, recess), h.h, edgeZ + .19]);
      addPlayerSolid(front, .265, edgeZ, front + h.side * .22, passageTop, edgeZ + .19, false, 'step');
      addPlayerSolid(recess - h.side * .22, .265, edgeZ, recess, passageTop, edgeZ + .19, false, 'step');
      addPlayerSolid(front, passageTop, edgeZ, recess, h.h, edgeZ + .19, true, 'tin_roof');
    }
    const bays = architecture.verandaBays(h.d);
    const columnX = front + h.side * .2;
    for (let j = 0; j <= bays; j++) {
      const z = left + .18 + j * (h.d - .36) / bays;
      solid(columnX - .13, .265, z - .13, columnX + .13, split, z + .13);
      addPlayerSolid(columnX - .13, .265, z - .13, columnX + .13, h.h - .15, z + .13, false, 'step');
    }
    for (const screen of screens ?? []) {
      const screenLow = screen.level === 0 ? base : screen.low;
      const topY = screen.y0 + screen.rows * screen.ch + .085;
      const isGroundLowLedge = screen.level === 0 && screen.style === 'two';
      const isWalkableScreenTop = screen.style !== 'full';
      for (const panel of screen.panels ?? []) {
        if (screen.level === 0) {
          solid(columnX - .12, base, panel.left, columnX + .12, topY, panel.right, isGroundLowLedge);
          if (isGroundLowLedge) {
            lowParapetPlatforms.push({
              kind: 'ledge',
              material: 'step',
              minX: columnX - .14,
              maxX: columnX + .14,
              minZ: panel.left,
              maxZ: panel.right,
              topY,
              blockBelow: true,
            });
          }
        }
        addPlayerSolid(columnX - .12, screenLow, panel.left, columnX + .12, topY, panel.right, isWalkableScreenTop, 'step');
      }
    }
  }
  if (restitutionFm) {
    for (const collider of restitutionFm.collisionBoxes) {
      buildingColliders.push(collider);
      if (restitutionFm.heightAwareCollisionBoxes?.includes(collider)) {
        heightAwareBuildingBoxes.add(collider);
      }
    }
    playerSolidBoxes.push(...restitutionFm.upperSolidBoxes);
  }
  buildingColliders.push(...cathedral.solids);
  verandaCeilings.push(...cathedral.ceilings, ...cathedral.upper.slice(cathedral.ceilings.length).map(one => one.box));
  playerSolidBoxes.push(...cathedral.solids.map(box => ({ box, walkableTop: false, material: 'step' })), ...cathedral.upper);
  const heightAwareNavBoxes = new Set();
  for (const collider of buildingColliders) {
    const [x, , z, right, , end] = collider;
    const navBox = [x, z, right, end];
    obstacles.push(navBox);
    if (heightAwareBuildingBoxes.has(collider)) heightAwareNavBoxes.add(navBox);
  }

  function restitutionStairHeight(x, z) {
    if (!restitutionFm) return null;
    const dx = restitutionFm.rotundaX - x, dz = z - restitutionFm.rotundaZ;
    const radius = Math.hypot(dx, dz);
    const ang = Math.abs(Math.atan2(dz, dx));
    const deckR = restitutionFm.porticoDeckOuterR ?? (restitutionFm.porticoStepOuterR - 3 * architecture.tread);
    const innerR = (restitutionFm.porticoWallR ?? architecture.porticoWallRadius) - 0.08;
    // Semicircular portico deck (y = 0.62) inside the top step rim
    if (ang <= 1.38 && radius <= deckR && radius >= innerR) return 0.62;
    // Four curved stair treads descending outward from the portico deck to y = 0
    if (ang <= architecture.stairAngle && radius <= restitutionFm.porticoStepOuterR && radius > deckR) {
      const stepIdx = Math.min(3, Math.floor((restitutionFm.porticoStepOuterR - radius) / architecture.tread));
      return 0.155 * (stepIdx + 1);
    }
    return null;
  }

  function pedestrianElevation(x, z) {
    for (const h of houses) {
      if (h.isLandmark || Math.abs(z - h.z) > h.d / 2) continue;
      const inset = (x - h.veranda.front) * h.side;
      if (inset >= -.14 && inset <= h.w) {
        const baseY = h.cinematicEntrance &&
          inset >= (h.cinematicEntrance.recess - h.veranda.front) * h.side - 0.19 &&
          Math.abs(z - h.cinematicEntrance.z) <= h.cinematicEntrance.width / 2 + 0.14
          ? 0.27
          : 0.265;
        return baseY * Math.min(1, (inset + .14) / .14);
      }
    }
    const stairY = restitutionStairHeight(x, z);
    if (stairY !== null) return stairY;
    return humpHeight(x, z);
  }
  for (const side of [-1, 1]) {
    block((side * (archInner + archOuter)) / 2, 0, archOuter - archInner, 2 * archDepth);
    for (let i = 0; i < archBaseProfile.length - 1; i++) {
      const [y, x, d] = archBaseProfile[i], [Y, X, D] = archBaseProfile[i + 1];
      const edge = Math.max(x, X), dep = Math.max(d, D);
      addPlayerSolid(side * archInner, y, -dep, side * edge, Y, dep, true, 'step');
    }
    for (const z of poleStations) {
      block(side * 7, z, 0.5, 0.5);
      addPlayerSolid(side * 7 - 0.20, 0, z - 0.20, side * 7 + 0.20, 6.65, z + 0.20, false, 'step');
      addPlayerSolid(side * 7, 4.98, z - 0.14, side * 4.8, 5.26, z + 0.14, true, 'step');
    }
    for (let z = 8; z < 122; z += 24) {
      block(side * 24, z, 0.5, 0.5);
      addPlayerSolid(side * 24 - 0.20, 0, z - 0.20, side * 24 + 0.20, 6.65, z + 0.20, false, 'step');
      addPlayerSolid(side * 24, 4.98, z - 0.14, side * 21, 5.26, z + 0.14, true, 'step');
    }
  }
  for (let i = 0; i < 24; i++) {
    const a = (i * PI) / 24, b = ((i + 1) * PI) / 24;
    const pts = [arch(5.25, a, 0), arch(5.25, b, 0), arch(6.75, a, 0), arch(6.75, b, 0)];
    addPlayerSolid(
      Math.min(...pts.map(p => p[0])),
      Math.min(...pts.map(p => p[1])),
      -0.74,
      Math.max(...pts.map(p => p[0])),
      Math.max(...pts.map(p => p[1])),
      0.57,
      true,
      'step',
    );
  }
  for (const p of entrancePoles) {
    block(p.x, p.z, 0.5, 0.5);
    addPlayerSolid(p.x - 0.22, 0, p.z - 0.22, p.x + 0.22, p.h, p.z + 0.22, false, 'step');
  }
  for (const u of entranceUmbrellaSpecs) {
    if (u.solidBoxes) playerSolidBoxes.push(...u.solidBoxes);
  }
  const chairNavigationBoxes = new Set();
  for (const propBox of streetPropBoxes) {
    const [x, , z, right, , end] = propBox;
    const navigationBox = [x, z, right, end];
    obstacles.push(navigationBox);
    if (chairPropBoxes.includes(propBox)) chairNavigationBoxes.add(navigationBox);
  }
  const collapsedNavBoxes = new Set();
  for (const s of stalls) {
    for (const [foot, top] of s.posts) {
      block(
        (foot[0] + top[0]) / 2,
        (foot[2] + top[2]) / 2,
        Math.abs(foot[0] - top[0]) + 0.11,
        Math.abs(foot[2] - top[2]) + 0.11,
      );
      for (let j = 0; j < 4; j++) {
        const p = foot.map((v, k) => v + ((top[k] - v) * j) / 4);
        const q = foot.map((v, k) => v + ((top[k] - v) * (j + 1)) / 4);
        playerSolidBoxes.push({ box: canopyBounds([p, q], 0.065), walkableTop: false, material: 'step' });
      }
    }
    if (s.kind === 'collapsed') {
      const box2d = [s.x - STALL_DEPTH / 2, s.z - s.w / 2, s.x + STALL_DEPTH / 2, s.z + s.w / 2];
      obstacles.push(box2d);
      collapsedNavBoxes.add(box2d);
    }
  }
  for (const {
    bounds: [x, y0, z, right, y1, end],
  } of [salonSign, salonWideSign]) {
    obstacles.push([x, z, right, end]);
    addPlayerSolid(x, y0, z, right, y1, end, true, 'step');
  }
  for (const sign of neonSigns) {
    for (const b of sign.collisionBoxes) {
      addPlayerSolid(b[0], b[1], b[2], b[3], b[4], b[5], true, 'step');
    }
  }

  // Full chair silhouettes and collapsed stalls block NPC routes, while Venus uses full 3D solids
  // and physically honest canopy surfaces so she can jump onto damaged stalls, balconies, and roofs.
  const staticObstacles = obstacles.filter(
    box => !chairNavigationBoxes.has(box) && !heightAwareNavBoxes.has(box) && !collapsedNavBoxes.has(box),
  );
  // Rear parking vehicles stay separate from the through-traffic fleet.
  const rearParking = placeRearParking(houses, obstacles).map((spot, index) => ({
    ...spot,
    width: spot.type === 'bus' ? 1.86 : 1.38,
    length: spot.type === 'bus' ? 4.15 : 2.45,
    scenery: true, lightsOff: true, travel: 0, v: 0, wait: 0, cooldown: 0,
    serviceLane: spot.x < 0 ? -17.4 : 20, pitch: 250,
    plateNumber: `${String(100 + index).padStart(5, '0')}`,
  }));
  for (const vehicle of rearParking) {
    if (shouldYield()) yield;
    plateTextures.set(vehicle.plateNumber, plateTexture(vehicle.plateNumber));
  }

  const parkingPaint = [];
  function paintBayLine(left, near, right, far) {
    const y = 0.025;
    face([[left, y, near], [left, y, far], [right, y, far], [right, y, near]],
      '#D6C6A2', 0, null, parkingPaint);
  }
  for (const { bay: [left, near, right, far] } of rearParking) {
    paintBayLine(left, near, right, near + 0.07);
    paintBayLine(left, far - 0.07, right, far);
    paintBayLine(left, near, left + 0.07, far);
    paintBayLine(right - 0.07, near, right, far);
  }
  const rearParkingLines = mesh(parkingPaint);

  function buildCameraObstacles(includeThin = true, includeCanopies = true) {
    let boxes = neighborhoodBoxes.concat(
      buildingColliders, verandaCeilings,
      includeThin ? entrancePoles.map((p) => [p.x - 0.25, 0, p.z - 0.25, p.x + 0.25, p.h, p.z + 0.25]) : [],
      includeThin ? [salonSign.bounds, salonWideSign.bounds, ...neonSigns.flatMap(sign => sign.collisionBoxes)] : [],
      includeThin ? streetPropBoxes : [],
      includeCanopies ? entranceRoofBoxes : [],
      includeCanopies
        ? rearParking.map(({ bounds: [left, start, right, end], height }) =>
            [left, 0, start, right, height, end])
        : [],
    );
    const add = (x0, y0, z0, x1, y1, z1) =>
      boxes.push([
        Math.min(x0, x1),
        Math.min(y0, y1),
        Math.min(z0, z1),
        Math.max(x0, x1),
        Math.max(y0, y1),
        Math.max(z0, z1),
      ]);
    for (const h of houses) {
      if (h.isLandmark) continue;
      add(
        h.x - h.w / 2 - 0.23,
        h.h - 0.04,
        h.z - h.d / 2 - 0.23,
        h.x + h.w / 2 + 0.23,
        h.h + 0.88,
        h.z + h.d / 2 + 0.23,
      );
    }
    for (const side of [-1, 1]) {
      for (let i = 0; i < archBaseProfile.length - 1; i++) {
        let [y, x, d] = archBaseProfile[i],
          [Y, X, D] = archBaseProfile[i + 1];
        let edge = Math.max(x, X),
          dep = Math.max(d, D);
        add(side * archInner, y, -dep, side * edge, Y, dep);
      }
      if (includeThin) {
        for (let z = -5; z < 130; z += 14) {
          add(side * 7 - 0.24, 0, z - 0.24, side * 7 + 0.24, 6.65, z + 0.24);
          add(side * 7, 4.98, z - 0.16, side * 4.8, 5.3, z + 0.16);
        }
        for (let z = 8; z < 122; z += 24) {
          add(side * 24 - 0.24, 0, z - 0.24, side * 24 + 0.24, 6.65, z + 0.24);
          add(side * 24, 4.98, z - 0.16, side * 21, 5.3, z + 0.16);
        }
      }
    }
    for (let i = 0; i < 42; i++) {
      let a = (i * PI) / 42,
        b = ((i + 1) * PI) / 42,
        pts = [arch(5.25, a, 0), arch(5.25, b, 0), arch(6.75, a, 0), arch(6.75, b, 0)];
      add(
        Math.min(...pts.map((p) => p[0])),
        Math.min(...pts.map((p) => p[1])),
        -0.74,
        Math.max(...pts.map((p) => p[0])),
        Math.max(...pts.map((p) => p[1])),
        0.57,
      );
    }
    for (const s of stalls) {
      if (includeThin) {
        for (const [a, b] of s.posts) {
          for (let j = 0; j < 4; j++) {
            let p = a.map((v, k) => v + ((b[k] - v) * j) / 4),
              q = a.map((v, k) => v + ((b[k] - v) * (j + 1)) / 4);
            boxes.push(canopyBounds([p, q], 0.07));
          }
        }
      }
      if (includeCanopies) boxes.push(...s.roofBoxes);
    }
    return boxes;
  }

  const cameraObstacles = buildCameraObstacles(true);
  const cinematicCameraObstacles = buildCameraObstacles(false);
  const gameplayCameraObstacles = buildCameraObstacles(false, false);
  const readableSigns = [
    {
      title: 'Igùn Street Gate',
      transcript: gateInscription.join('\n'),
      point: [0, 7.65, -0.78],
      axis: 2,
      side: -1,
      range: 22,
    },
  ];

  function inspectionViewClear(from, point, subject) {
    const localPoint = p => [p.x / scale, (p.y - groundLevel) / scale, entranceZ - p.z / scale];
    const start = localPoint(from), end = localPoint(point);
    return motion.cameraCast(start, end, cameraObstacles, 0) >= 1 &&
      !traffic.some(v => v !== subject && !v.remove && motion.vehicleCameraCast(start, end, v, 0) < 1);
  }

  const inspectionFaces = [
    ...[salonSign, salonWideSign].map(sign => ({
      point: [sign.front, (sign.top + sign.bottom) / 2, sign.z],
      normal: [-sign.stall.side, 0], width: sign.w, height: sign.h, slope: 0,
    })),
    ...neonSigns.flatMap(sign => sign.faces),
  ];
  function inspectableSignAtRay(position, ray) {
    if (!motion) return null;
    const origin = navigation.local(ray.origin);
    const from = [origin.x, (ray.origin.y - groundLevel) / scale, origin.z];
    const [dx, dy, dz] = [ray.direction.x, ray.direction.y, -ray.direction.z];
    let result = null;
    for (const face of inspectionFaces) {
      const [x, y, z] = face.point;
      const [nx, nz] = face.normal;
      const approach = dx * nx + dz * nz;
      if (approach >= -1e-6) continue;
      const hit = ((x - from[0]) * nx + (z - from[2]) * nz) / approach;
      if (hit <= 0 || (result && hit >= result.hit)) continue;
      const across = (from[0] + dx * hit - x) * nz - (from[2] + dz * hit - z) * nx;
      if (Math.abs(across) > face.width / 2 ||
          Math.abs(from[1] + dy * hit - y - across * face.slope) > face.height / 2) continue;
      // End slightly in front of the surface so its own housing cannot occlude it.
      const end = [from[0] + dx * hit + .04 * nx, from[1] + dy * hit, from[2] + dz * hit + .04 * nz];
      if (motion.cameraCast(from, end, cameraObstacles, 0) < 1 ||
          traffic.some(v => !v.remove && motion.vehicleCameraCast(from, end, v, 0) < 1)) continue;
      result = { ...face, id: face, hit };
    }
    if (!result) return null;
    const [x, y, z] = result.point;
    const [nx, nz] = result.normal;
    return { ...result, point: [x * scale, groundLevel + y * scale, (entranceZ - z) * scale],
      normal: [nx, 0, -nz], width: result.width * scale, height: result.height * scale, hit: result.hit * scale };
  }

  function signViewClear(from, sign) {
    const { point, axis, side } = sign;
    if ((from[axis] - point[axis]) * side <= 0) return false;
    if (motion.cameraCast(from, point, cameraObstacles, 0) < 1) return false;
    return !traffic.some(other => !other.remove && motion.vehicleCameraCast(from, point, other, 0) < 1);
  }

  function readableSignCandidates(position, cameraPosition, screenDistance) {
    if (!motion) return [];
    const { x, z } = navigation.local(position);
    const camera = navigation.local(cameraPosition);
    const view = [camera.x, (cameraPosition.y - groundLevel) / scale, camera.z];
    const visible = [];
    for (const sign of readableSigns) {
      const [sx, sy, sz] = sign.point;
      const distance = Math.hypot(sx - x, sz - z);
      if (distance > sign.range) continue;
      const aim = screenDistance(sx * scale, groundLevel + sy * scale, (entranceZ - sz) * scale);
      if (aim === null || !signViewClear(view, sign)) continue;
      visible.push({ sign, distance, aim });
    }
    return visible;
  }

  function readableSign(position, cameraPosition, screenDistance) {
    if (!motion) return null;
    const { x, z } = navigation.local(position);
    const camera = navigation.local(cameraPosition);
    const view = [camera.x, (cameraPosition.y - groundLevel) / scale, camera.z];
    let nearest = null, bestScore = Infinity;
    for (const sign of readableSigns) {
      const [sx, sy, sz] = sign.point;
      const distance = Math.hypot(sx - x, sz - z);
      if (distance > sign.range) continue;
      const aim = screenDistance(sx * scale, groundLevel + sy * scale, (entranceZ - sz) * scale);
      if (aim === null) continue;
      const score = aim + distance * 0.018;
      if (score >= bestScore || !signViewClear(view, sign)) continue;
      nearest = sign;
      bestScore = score;
    }
    return nearest;
  }

  let motion;

  const stallRoofs = stalls.map(s => {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let ti = 0; ti <= 4; ti++) {
      for (let ui = 0; ui <= 4; ui++) {
        const pt = canopyPoint(s, ti / 4, ui / 4);
        if (pt[0] < minX) minX = pt[0];
        if (pt[0] > maxX) maxX = pt[0];
        if (pt[2] < minZ) minZ = pt[2];
        if (pt[2] > maxZ) maxZ = pt[2];
      }
    }
    const localUV = (x, z) => {
      const absX = x * s.side;
      let t = (absX - STALL_OUTER_X) / STALL_DEPTH;
      let u = (z - s.z) / (s.w * 1.1) + 0.5;
      if (s.kind === 'collapsed') {
        for (let iter = 0; iter < 3; iter++) {
          const ct = C(t, 0, 1);
          const cu = C(u, 0, 1);
          const v = s.mirror ? cu : 1 - cu;
          const corner = (1 - ct) * Math.pow(v, 1.55);
          const dx = s.leanX * corner + s.rearLean * ct * Math.sin(PI * cu);
          const dz = s.leanZ * corner;
          t = (absX - STALL_OUTER_X - dx) / STALL_DEPTH;
          u = (z - s.z - dz) / (s.w * 1.1) + 0.5;
        }
      }
      return [t, u];
    };
    const frontCenter = canopyPoint(s, 0.02, 0.5);
    return {
      stall: s,
      side: s.side,
      x: s.x,
      z: s.z,
      w: s.w,
      minX,
      maxX,
      minZ,
      maxZ,
      frontEdgeX: frontCenter[0],
      localUV,
      contains(x, z) {
        const [t, u] = localUV(x, z);
        if (t < -0.02 || t > 1.02 || u < -0.02 || u > 1.02) return false;
        if (s.tear) {
          const cut = canopyCut(s, C(u, 0, 1));
          if (cut > 0.02 && t < cut - 0.025) return false;
        }
        return true;
      },
      heightAt(x, z) {
        const [t, u] = localUV(x, z);
        return canopyPoint(s, C(t, 0, 1), C(u, 0, 1))[1];
      },
      roofBoxes: s.roofBoxes,
    };
  });

  const climbablePoles = [
    ...[-1, 1].flatMap(side =>
      poleStations
        .filter(z => z >= -6 && z <= 122)
        .map(z => ({
          kind: 'utility',
          x: side * 7,
          z,
          side,
          radius: 0.145,
          minY: 0,
          maxY: 6.35,
          topY: 6.4 + POLE_RISE,
        })),
    ),
    ...entrancePoles.map(p => ({
      kind: 'utility',
      x: p.x,
      z: p.z,
      side: Math.sign(p.x) || 1,
      radius: 0.17,
      minY: 0,
      maxY: Math.min(p.h - 0.3, 6.2),
      topY: p.h,
    })),
    ...stallRoofs.flatMap(sr =>
      sr.stall.posts
        .slice(0, 2)
        .filter(([, top]) => top[1] >= 1.45)
        .map(([foot, top]) => ({
          kind: 'stall_post',
          x: foot[0],
          z: foot[2],
          side: sr.side,
          radius: 0.08,
          minY: 0,
          maxY: top[1],
          topY: top[1],
          stallRoof: sr,
        })),
    ),
  ];

  const walkablePlatforms = [
    ...(restitutionFm
      ? [
          {
            kind: 'stair',
            material: 'step',
            minX: restitutionFm.rotundaX - restitutionFm.porticoStepOuterR - 0.1,
            maxX: restitutionFm.rotundaX,
            minZ: restitutionFm.rotundaZ - restitutionFm.porticoStepOuterR - 0.1,
            maxZ: restitutionFm.rotundaZ + restitutionFm.porticoStepOuterR + 0.1,
            blockBelow: true,
            contains(x, z) {
              return restitutionStairHeight(x, z) !== null;
            },
            heightAt(x, z) {
              return restitutionStairHeight(x, z) ?? 0;
            },
          },
          ...restitutionFm.upperPlatforms,
          ...restitutionFm.cheekWallBoxes.map(([minX, , minZ, maxX, topY, maxZ]) => ({
            kind: 'platform',
            material: 'step',
            minX,
            maxX,
            minZ,
            maxZ,
            topY,
            blockBelow: true,
          })),
          (() => {
            const [minX, , minZ, maxX, topY, maxZ] = restitutionFm.porticoBenchBox;
            return {
              kind: 'bench',
              material: 'step',
              minX,
              maxX,
              minZ,
              maxZ,
              topY,
              blockBelow: true,
            };
          })(),
        ]
      : []),
    ...houses
      .filter(h => !h.isLandmark && h.veranda)
      .map(h => {
        const minX = Math.min(h.veranda.front, h.veranda.recess);
        const maxX = Math.max(h.veranda.front, h.veranda.recess);
        return {
          kind: 'veranda',
          material: 'step',
          minX,
          maxX,
          minZ: h.z - h.d / 2,
          maxZ: h.z + h.d / 2,
          topY: h.cinematicEntrance ? 0.27 : 0.265,
          blockBelow: true,
        };
      }),
    ...cathedral.platforms,
    ...lowParapetPlatforms,
    ...entranceUmbrellaSpecs.map(u => ({
      kind: 'plinth',
      material: 'step',
      minX: u.x - 0.21,
      maxX: u.x + 0.21,
      minZ: u.z - 0.21,
      maxZ: u.z + 0.21,
      topY: 0.26,
      blockBelow: false,
    })),
    ...entranceUmbrellaSpecs.filter(u => u.surface).map(u => u.surface),
    ...chairSeats.map(seat => ({
      kind: 'chair',
      material: 'step',
      minX: seat.x - 0.34,
      maxX: seat.x + 0.34,
      minZ: seat.z - 0.34,
      maxZ: seat.z + 0.34,
      topY: seat.y,
      blockBelow: false,
      jumpOnly: true,
    })),
  ];

  // The society's door home: the cathedral's left gate, a short walk up the street.
  const homeDoor = cathedral.door;
  // While Venus is at home, far beyond the compound, her limits and light are home's.
  const streetBounds = { west: -26, east: 26, south: -30, north: 151 }, playerBounds = { ...streetBounds };
  let away = null;
  function setAway(place) {
    away = place;
    Object.assign(playerBounds, place ? {
      west: place.x - place.reach, east: place.x + place.reach, south: place.z - place.reach, north: place.z + place.reach,
    } : streetBounds);
  }
  const playerOverlap = (x, z, r = playerNavigation.defaultRadius) => away
    ? Math.max(0, playerBounds.west + r - x, x - (playerBounds.east - r), playerBounds.south + r - z, z - (playerBounds.north - r))
    : playerNavigation.overlapDepth(x, z, r);

  function createPlayer(roofCargoHeight, jumpBoost) {
    damageCargoHeight = roofCargoHeight;
    motion = createStreetPlayer({
      player,
      vehicles: () => away ? [] : [...traffic, ...rearParking],
      cargoIndex: () => -1,
      roofCargoHeight,
      vehicleVisualScale: VEHICLE_SCALE,
      vehicleSurface(v, u, w) {
        const profile = v.extractionBike ? null : vehicleProfiles[v.type];
        if (!profile) return null;
        return profile(u / VEHICLE_SCALE, w / VEHICLE_SCALE) * VEHICLE_SCALE;
      },
      humpHeight: (x, z) => away ? 0 : pedestrianElevation(x, z),
      humpVehicleHeight,
      pedClearance,
      pedRadius,
      clear: (x, z, r) => playerOverlap(x, z, r) === 0,
      overlapDepth: playerOverlap,
      solidBoxes: playerSolidBoxes,
      worldBounds: playerBounds,
      actorRadius: playerNavigation.defaultRadius,
      roofBoxes: [],
      stallRoofs,
      climbablePoles,
      platforms: walkablePlatforms,
      houseRoofs: houses
        .filter(h => !h.isLandmark)
        .map(h => ({ x: h.x, z: h.z, w: h.w, d: h.d, h: h.h, eaveX: 0.2, eaveZ: 0.2, rise: 0.85 })),
      cameraObstacles: gameplayCameraObstacles,
      jumpBoost,
      onVehicleCollision(x, z, footHeight, speed) {
        if (speed < 3.2) return;
        for (const vehicle of [...traffic, ...rearParking]) {
          if (vehicle.remove || vehicle.extractionBike || footHeight >= (vehicle.type === 'bus' ? 2.2 : 1.98) * VEHICLE_SCALE - .1) continue;
          if (pedClearance(vehicle, vehicle.x, vehicle.z, vehicle.a, x, z) > .12) continue;
          const now = performance.now();
          if (now - (vehicle.lastDamageContact || 0) < 420) return;
          vehicle.lastDamageContact = now;
          damageVehicleAtContact({ x, z, action: 'collision', impactVelocity: speed, vehicle, footHeight });
          return;
        }
      },
      worldScale: scale,
    });
    motion.reset(0, entranceZ);
    return motion;
  }
  function ignoresVehicle(p, v) {
    return p === player && motion?.elevatedAbove(v);
  }
  function vehicleGap(x, z) {
    let gap = Infinity;
    for (const v of Math.abs(x) > 10 ? traffic.concat(rearParking) : traffic) {
      if (Math.abs(v.z - z) > 4 || Math.abs(v.x - x) > 4) continue;
      gap = Math.min(gap, pedClearance(v, v.x, v.z, v.a, x, z));
    }
    return gap;
  }
  if (shouldYield()) yield;
  const navigation = createStreetNavigation(scale, entranceZ, obstacles, vehicleGap);
  if (shouldYield()) yield;
  const playerNavigation = createStreetNavigation(scale, entranceZ, staticObstacles, vehicleGap);
  if (shouldYield()) yield;
  function nearbyChair(x, z) {
    if (away) return null;
    let best = null, distance = 1.1;
    for (const seat of chairSeats) {
      const approach = seat.approach;
      const gap = Math.hypot(x - approach.x, z - approach.z);
      if (gap >= distance || !playerNavigation.clear(approach.x, approach.z) ||
          vehicleGap(approach.x, approach.z) < 0) continue;
      const from = { x: x * scale, z: (entranceZ - z) * scale };
      const to = { x: approach.x * scale, z: (entranceZ - approach.z) * scale };
      if (!playerNavigation.lineClear(from, to, playerNavigation.defaultRadius)) continue;
      best = { ...seat, feet: seat.feet.map(point => ({ ...point, y: pedestrianElevation(point.x, point.z) })) };
      distance = gap;
    }
    return best;
  }
  const cupidTraffic = createCupidTraffic(navigation, scale, sample, parkPath, baseYaw, pedClearance, { lane: laneOffset + 1.15 });
  function cupidSpawns(count) {
    const chosen = [];
    const worldPoint = (lx, lz) => ({ x: lx * scale, z: (entranceZ - lz) * scale });
    const allVehicleGap = (lx, lz) => {
      let gap = vehicleGap(lx, lz);
      for (const v of rearParking) {
        if (v.remove || Math.abs(v.z - lz) > 5 || Math.abs(v.x - lx) > 5) continue;
        gap = Math.min(gap, pedClearance(v, v.x, v.z, v.a, lx, lz));
      }
      return gap;
    };
    const isClearSpawn = (lx, lz, minGap = 0.85) =>
      lz >= 9 && lz <= 120 &&
      navigation.clear(lx, lz, 0.72) &&
      allVehicleGap(lx, lz) >= minGap &&
      chosen.every(c => Math.hypot(c.lx - lx, c.lz - lz) >= 2.4);

    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      // Distribute inside the gate along the golden-ball market stretch on the clear pedestrian walkways.
      const baseZ = 12 + i * 8.5;
      let picked = null;
      outer: for (const dz of [0, 2, -2, 4, -4, 7, -7, 11]) {
        for (const xMag of [5.2, 4.6, 5.8, 4.1, 6.3, 3.6]) {
          for (const s of [side, -side]) {
            const lx = s * xMag;
            const lz = baseZ + dz;
            if (isClearSpawn(lx, lz, 0.85)) {
              picked = { lx, lz, side: s };
              break outer;
            }
          }
        }
      }
      if (!picked) {
        // Fallback: relax vehicle margin slightly while staying strictly inside the gate on static-clear ground.
        outerFallback: for (let dz = 0; dz <= 40; dz += 2) {
          for (const xMag of [5.2, 4.5, 5.9, 3.8]) {
            for (const s of [side, -side]) {
              const lx = s * xMag;
              const lz = 12 + ((i * 7 + dz) % 60);
              if (isClearSpawn(lx, lz, 0.2)) {
                picked = { lx, lz, side: s };
                break outerFallback;
              }
            }
          }
        }
      }
      picked ??= { lx: side * 5.0, lz: 12 + i * 7, side };
      // Short step-in strictly inside the gate so Cupids start visible inside the street, never in front of the gate.
      let entryLx = picked.lx;
      let entryLz = picked.lz;
      for (const [ox, oz] of [[picked.side * 0.9, 1.2], [0, 1.4], [picked.side * 0.7, -1.0]]) {
        const ex = picked.lx + ox;
        const ez = picked.lz + oz;
        if (ez >= 9 && navigation.clear(ex, ez, 0.65) && allVehicleGap(ex, ez) >= 0.5) {
          entryLx = ex;
          entryLz = ez;
          break;
        }
      }
      const target = worldPoint(picked.lx, picked.lz);
      const entry = worldPoint(entryLx, entryLz);
      // Face toward the center road / incoming gate where Venus walks in.
      const yaw = Math.atan2(-target.x, 0 - target.z);
      chosen.push({ lx: picked.lx, lz: picked.lz, x: target.x, z: target.z, entryX: entry.x, entryZ: entry.z, yaw });
    }
    return chosen;
  }
  function patrolInsideGate(position, mode, focusPosition = null) {
    const focusLocal = focusPosition ? navigation.local(focusPosition) : null;
    // Keep patrolling Cupids observing along the curbs/sidewalks of Venus's stretch of Igùn Street
    // while maintaining a respectful buffer so they never crowd or obstruct her walking lane.
    if (focusLocal && focusLocal.z >= 4 && Math.random() < 0.65) {
      for (let attempt = 0; attempt < 16; attempt++) {
        const side = Math.random() < 0.5 ? -1 : 1;
        const lx = side * (2.8 + Math.random() * 2.8);
        const lz = C(focusLocal.z + (Math.random() - 0.5) * 20, 8, 126);
        if (Math.hypot(lx - focusLocal.x, lz - focusLocal.z) < 3.5) continue;
        if (navigation.clear(lx, lz, 0.65)) {
          return { x: lx * scale, z: (entranceZ - lz) * scale };
        }
      }
    }
    for (let attempt = 0; attempt < 16; attempt++) {
      const candidate = navigation.patrol(position, mode);
      const loc = navigation.local(candidate);
      if (focusLocal && Math.hypot(loc.x - focusLocal.x, loc.z - focusLocal.z) < 3.2) continue;
      if (loc.z >= 6 && loc.z <= 135) return candidate;
    }
    const lx = (Math.random() < 0.5 ? -1 : 1) * 5.0;
    const lz = 14 + Math.random() * 70;
    return { x: lx * scale, z: (entranceZ - lz) * scale };
  }
  function spawn(location) {
    const gate = location === 'gate';
    const atClinic = location === 'clinic';
    const radioStation = typeof restitutionFm !== 'undefined' ? restitutionFm : null;
    const atRadio = location === 'radio';
    if (atClinic && !clinic) return null;
    if (atRadio && !radioStation) return null;
    const [x, z] = atClinic ? [clinic.side * 4.25, clinic.z]
      : atRadio ? [radioStation.side * 4.25, radioStation.z]
      : location === 'stall' ? [5.25, 8.7] : [3.7, -4.7];
    const landmark = gate || atClinic || atRadio;
    // Traffic may be parked on the requested spot. Use the closest clear approach.
    for (let r = 0; r < 6; r += 0.25) {
      for (let i = 0; i < 16; i++) {
        const a = (i * PI) / 8,
          px = x + r * Math.cos(a),
          pz = z + r * Math.sin(a);
        if (gate && pz > -2) continue;
        if (atClinic && (px * clinic.side < 1.5 || px * clinic.side > 4.65 ||
            Math.abs(pz - clinic.z) > clinic.d / 2)) continue;
        if (atRadio && (px * radioStation.side < 1.5 || px * radioStation.side > 4.65 ||
            Math.abs(pz - radioStation.z) > radioStation.d / 2)) continue;
        if (landmark && pedestrians.some(p => p !== player && Math.hypot(p.x - px, p.z - pz) < 1.2)) continue;
        if (navigation.clear(px, pz, landmark ? 0.7 : undefined) && vehicleGap(px, pz) > (landmark ? 0.3 : 0.1)) {
          if (atRadio) {
            return { x: px, z: pz, heading: Math.atan2(radioStation.frontX - px, radioStation.z - pz) };
          }
          if (!atClinic) return { x: px, z: pz };
          const eye = [px, 1.6 + humpHeight(px, pz), pz];
          if (!motion || motion.cameraCast(eye, clinicSignPoint, cameraObstacles, 0) < 1 ||
              traffic.some(v => !v.remove && motion.vehicleCameraCast(eye, clinicSignPoint, v, 0) < 1)) continue;
          return { x: px, z: pz, heading: Math.atan2(clinicSignPoint[0] - px, clinicSignPoint[2] - pz) };
        }
      }
    }
    return landmark ? null : { x: 0, z: entranceZ };
  }
  function elevation(position) {
    const { x, z } = navigation.local(position);
    return scale * pedestrianElevation(x, z);
  }
  function nearSalonPoster(position, distance) {
    const { x, z } = navigation.local(position);
    return [salonSign, salonWideSign].some(({ bounds: [left, , start, right, , end] }) =>
      Math.hypot(Math.max(left - x, 0, x - right), Math.max(start - z, 0, z - end)) <= distance);
  }
  const bronzeDisplayCandidates = (() => {
    const spots = [];
    const occupiedSignStalls = new Set([
      salonSign?.stall,
      salonWideSign?.stall,
      ...neonSigns.map(sign => sign.stall),
    ].filter(Boolean));
    const nearCollapsedStall = (side, lz, pad = 0.45) =>
      stalls.some(s => s.side === side && s.kind === 'collapsed' && Math.abs(s.z - lz) < s.w * 0.55 + pad);
    const addSpot = ({ id, lx, ly, lz, yaw, surface, side, reach = 0, landmark = null, tutorialSafe = true, span = null }) => {
      if (!Number.isFinite(lx) || !Number.isFinite(ly) || !Number.isFinite(lz)) return;
      if (lz < 4 || lz > 118.5) return;
      spots.push({
        id,
        lx,
        ly,
        lz,
        x: lx * scale,
        y: ly * scale,
        z: (entranceZ - lz) * scale,
        yaw,
        surface,
        side,
        reach: reach * scale,
        landmark,
        tutorialSafe,
        ...(span ? { span } : {}),
      });
    };

    // 1. House open entrance stoops & Quadrupedal Clinic threshold stoop.
    for (let i = 0; i < houses.length; i++) {
      const h = houses[i];
      if (h.isLandmark || !h.veranda) continue;
      const baseYaw = h.side > 0 ? -PI / 2 : PI / 2;
      const verandaXA = h.veranda.front + h.side * 0.38;
      const verandaXB = h.veranda.recess - h.side * 0.34;
      const verandaMinX = Math.min(verandaXA, verandaXB);
      const verandaMaxX = Math.max(verandaXA, verandaXB);
      const verandaDepthX = verandaMaxX - verandaMinX;
      if (h.cinematicEntrance) {
        const lx = h.veranda.front + h.side * 0.42;
        const lz = h.cinematicEntrance.z;
        const halfW = Math.max(0.25, (h.cinematicEntrance.width ?? 2.2) * 0.44);
        const minZ = Math.max(4.4, lz - halfW);
        const maxZ = Math.min(118, lz + halfW);
        const spanZ = maxZ - minZ;
        const clinicMaxGroup = spanZ >= 1.55 && verandaDepthX >= 0.55 ? 4 : spanZ >= 0.85 ? 2 : 1;
        addSpot({
          id: `stoop-clinic-${i}`,
          lx,
          ly: h.cinematicEntrance.y,
          lz,
          yaw: baseYaw,
          surface: 'stoop',
          side: h.side,
          reach: 0.4,
          landmark: 'clinic',
          tutorialSafe: true,
          span: clinicMaxGroup >= 2 ? {
            minX: verandaMinX,
            maxX: verandaMaxX,
            minZ,
            maxZ,
            maxGroup: clinicMaxGroup,
            contains: (px, pz) => !chairSeats.some(seat => Math.hypot(seat.x - px, seat.z - pz) < 0.60),
          } : null,
        });
      } else {
        const bays = architecture.verandaBays(h.d);
        const baySpacing = (h.d - 0.36) / bays;
        const halfBay = Math.max(0.22, baySpacing * 0.5 - 0.36);
        for (let dIdx = 0; dIdx < (h.veranda.doors?.length ?? 0); dIdx++) {
          const door = h.veranda.doors[dIdx];
          if (nearCollapsedStall(h.side, door.z, 0.5) || door.z === homeDoor?.z) continue;
          const lx = h.veranda.front + h.side * 0.44;
          if (chairSeats.some(seat => Math.hypot(seat.x - lx, seat.z - door.z) < 0.72)) continue;
          const minZ = Math.max(4.4, door.z - halfBay);
          const maxZ = Math.min(118, door.z + halfBay);
          const usableZ = maxZ - minZ;
          const stoopMaxGroup = usableZ >= 1.48 && verandaDepthX >= 0.58
            ? 4
            : usableZ >= 1.10 && verandaDepthX >= 0.52
              ? 3
              : usableZ >= 0.72
                ? 2
                : 1;
          addSpot({
            id: `stoop-h${i}-d${dIdx}`,
            lx,
            ly: 0.265,
            lz: door.z,
            yaw: baseYaw + (((i * 37 + dIdx * 13) % 7) - 3) * 0.08,
            surface: 'stoop',
            side: h.side,
            reach: 0.4,
            tutorialSafe: true,
            span: stoopMaxGroup >= 2 ? {
              minX: verandaMinX,
              maxX: verandaMaxX,
              minZ,
              maxZ,
              maxGroup: stoopMaxGroup,
              contains: (px, pz) =>
                !nearCollapsedStall(h.side, pz, 0.45) &&
                !chairSeats.some(seat => Math.hypot(seat.x - px, seat.z - pz) < 0.60),
            } : null,
          });
        }
      }

      // 2. Low street-facing ground-floor veranda parapet ledges (style === 'two' only — waist-high & open).
      const groundScreen = h.veranda.screens?.[0];
      if (groundScreen && groundScreen.level === 0 && groundScreen.style === 'two') {
        const capTopY = groundScreen.y0 + groundScreen.rows * groundScreen.ch + 0.085;
        const colX = h.veranda.front + h.side * 0.2;
        for (let pIdx = 0; pIdx < groundScreen.panels.length; pIdx++) {
          const panel = groundScreen.panels[pIdx];
          if (panel.right - panel.left < 0.85) continue;
          const lz = (panel.left + panel.right) * 0.5;
          if (nearCollapsedStall(h.side, lz, 0.4)) continue;
          if (chairSeats.some(seat => Math.hypot(seat.x - colX, seat.z - lz) < 0.8)) continue;
          const ledgeMinZ = Math.max(4.4, panel.left + 0.30);
          const ledgeMaxZ = Math.min(118, panel.right - 0.30);
          const usableZ = ledgeMaxZ - ledgeMinZ;
          const ledgeMaxGroup = Math.min(4, Math.max(1, Math.floor(usableZ / 0.68) + 1));
          addSpot({
            id: `ledge-h${i}-p${pIdx}`,
            lx: colX,
            ly: capTopY,
            lz,
            yaw: baseYaw + (((i * 19 + pIdx * 23) % 7) - 3) * 0.07,
            surface: 'ledge',
            side: h.side,
            reach: 0.58,
            tutorialSafe: true,
            span: ledgeMaxGroup >= 2 ? {
              minX: colX - 0.03,
              maxX: colX + 0.03,
              minZ: ledgeMinZ,
              maxZ: ledgeMaxZ,
              maxGroup: ledgeMaxGroup,
              contains: (px, pz) =>
                !nearCollapsedStall(h.side, pz, 0.38) &&
                !chairSeats.some(seat => Math.hypot(seat.x - px, seat.z - pz) < 0.65),
            } : null,
          });
        }
      }
    }

    // 3. Molded plastic chair seats along the street (upright & dirty seats within easy reach; single Bronze only).
    for (let i = 0; i < chairSeats.length; i++) {
      const seat = chairSeats[i];
      if (seat.z < 4 || seat.z > 118 || seat.y > 1.2) continue;
      const side = seat.x >= 0 ? 1 : -1;
      if (nearCollapsedStall(side, seat.z, 0.35)) continue;
      const worldYaw = Math.atan2(Math.sin(seat.yaw), -Math.cos(seat.yaw));
      addSpot({
        id: `chair-${i}`,
        lx: seat.x,
        ly: seat.y + 0.015,
        lz: seat.z,
        yaw: worldYaw,
        surface: 'chair',
        side,
        reach: 0.48,
        tutorialSafe: true,
      });
    }

    // 4. Restitution FM broadcast station: curved staircase treads, portico landing,
    //    flanking pistachio cheek-wall pedestals, and portico waiting bench.
    if (restitutionFm) {
      const { rotundaX: cx, rotundaZ: cz, porticoStepOuterR, porticoDeckOuterR, doorX, side } = restitutionFm;
      const deckR = porticoDeckOuterR ?? (porticoStepOuterR - 3 * architecture.tread);
      const stairAngles = [-0.68, -0.24, 0.24, 0.68];
      const radioStairSpan = {
        minX: cx - porticoStepOuterR + 0.06,
        maxX: cx - deckR * Math.cos(architecture.stairAngle),
        minZ: cz - 3.72,
        maxZ: cz + 3.72,
        maxGroup: 4,
        contains: (px, pz) => {
          const r = Math.hypot(cx - px, pz - cz);
          const a = Math.abs(Math.atan2(pz - cz, cx - px));
          return a <= architecture.stairAngle - 0.04 && r >= deckR + 0.06 && r <= porticoStepOuterR - 0.06;
        },
        heightAt: (px, pz) => restitutionStairHeight(px, pz) ?? 0.31,
      };
      for (const s of [0, 1, 2]) {
        const rMid = porticoStepOuterR - s * architecture.tread - architecture.tread / 2;
        const stepY = (s + 1) * 0.155;
        for (let aIdx = 0; aIdx < stairAngles.length; aIdx++) {
          const ang = stairAngles[aIdx];
          const lx = cx - rMid * Math.cos(ang);
          const lz = cz + rMid * Math.sin(ang);
          const yaw = Math.atan2(-Math.cos(ang), -Math.sin(ang));
          addSpot({
            id: `radio-stair-s${s}-a${aIdx}`,
            lx,
            ly: stepY,
            lz,
            yaw,
            surface: 'radio_stair',
            side,
            reach: 0.42,
            landmark: 'restitution-fm',
            tutorialSafe: true,
            span: radioStairSpan,
          });
        }
      }
      // Open semicircular portico landing bays between the five warm cream columns.
      const porticoCols = [-1.02, -0.51, 0, 0.51, 1.02].map(a => [cx - architecture.columnRadius * Math.cos(a), cz + architecture.columnRadius * Math.sin(a)]);
      const [benchMinX, , benchMinZ, benchMaxX, , benchMaxZ] = restitutionFm.porticoBenchBox ?? [99, 0, 99, 99, 0, 99];
      const innerWalkR = (restitutionFm.porticoWallR ?? architecture.porticoWallRadius) + 0.34;
      const outerWalkR = architecture.columnRadius - 0.48;
      const radioPorticoSpan = {
        minX: cx - outerWalkR,
        maxX: cx - innerWalkR * Math.cos(0.98),
        minZ: cz - 3.30,
        maxZ: cz + 3.30,
        maxGroup: 4,
        contains: (px, pz) => {
          const r = Math.hypot(cx - px, pz - cz);
          const a = Math.abs(Math.atan2(pz - cz, cx - px));
          if (a > 0.96 || r < innerWalkR || r > outerWalkR) return false;
          if (px >= benchMinX - 0.34 && px <= benchMaxX + 0.34 && pz >= benchMinZ - 0.34 && pz <= benchMaxZ + 0.34) return false;
          return porticoCols.every(([colPx, colPz]) => Math.hypot(px - colPx, pz - colPz) >= 0.48);
        },
        heightAt: () => 0.62,
      };
      const midDeckR = (innerWalkR + outerWalkR) * 0.5;
      for (const [bIdx, ang] of [-0.76, -0.25, 0.25, 0.76].entries()) {
        const lx = cx - midDeckR * Math.cos(ang);
        const lz = cz + midDeckR * Math.sin(ang);
        const yaw = Math.atan2(-Math.cos(ang), -Math.sin(ang));
        addSpot({
          id: `radio-portico-${bIdx}`,
          lx,
          ly: 0.62,
          lz,
          yaw,
          surface: 'radio_stair',
          side,
          reach: 0.42,
          landmark: 'restitution-fm',
          tutorialSafe: true,
          span: radioPorticoSpan,
        });
      }
      // Flanking pistachio stucco cheek-wall pedestals beside the curved steps.
      for (const dir of [-1, 1]) {
        const cheekBox = restitutionFm.cheekWallBoxes[dir < 0 ? 0 : 1];
        const [cMinX, , cMinZ, cMaxX, cTopY, cMaxZ] = cheekBox;
        addSpot({
          id: `ledge-radio-cheek-${dir > 0 ? 'north' : 'south'}`,
          lx: (cMinX + cMaxX) * 0.5 - 0.22,
          ly: cTopY,
          lz: (cMinZ + cMaxZ) * 0.5,
          yaw: -PI / 2 + dir * 0.18,
          surface: 'ledge',
          side,
          reach: 0.65,
          landmark: 'restitution-fm',
          tutorialSafe: true,
          span: {
            minX: cMinX + 0.18,
            maxX: cMaxX - 0.18,
            minZ: cMinZ + 0.20,
            maxZ: cMaxZ - 0.20,
            maxGroup: 2,
          },
        });
      }
      // Portico waiting bench left of the station entrance doors (single Bronze only).
      if (Number.isFinite(doorX)) {
        addSpot({
          id: 'chair-radio-bench',
          lx: doorX - 0.24,
          ly: 1.04,
          lz: cz + 1.24,
          yaw: -PI / 2,
          surface: 'chair',
          side,
          reach: 0.56,
          landmark: 'restitution-fm',
          tutorialSafe: true,
        });
      }
    }

    // 5. Intact, untorn stall roofs (front street-facing edge, clear of neon/salon signage,
    //    clearly visible from the street and reachable via pole climb or jump).
    for (let i = 0; i < stalls.length; i++) {
      const s = stalls[i];
      if (s.kind !== 'intact' || s.tear || occupiedSignStalls.has(s)) continue;
      const u = 0.34 + ((i * 29) % 5) * 0.08;
      const t = 0.13;
      const [lx, ly, lz] = canopyPoint(s, t, u);
      const baseYaw = s.side > 0 ? -PI / 2 : PI / 2;
      const cA = canopyPoint(s, 0.12, 0.14);
      const cB = canopyPoint(s, 0.54, 0.86);
      const roofMinX = Math.min(cA[0], cB[0]);
      const roofMaxX = Math.max(cA[0], cB[0]);
      const roofMinZ = Math.max(4.4, Math.min(cA[2], cB[2]));
      const roofMaxZ = Math.min(118, Math.max(cA[2], cB[2]));
      const usableRoofZ = roofMaxZ - roofMinZ;
      const roofMaxGroup = Math.min(4, Math.max(1, Math.floor((usableRoofZ + 0.18) / 0.72) + 1));
      addSpot({
        id: `stall-roof-${i}`,
        lx,
        ly,
        lz,
        yaw: baseYaw + (((i * 17) % 7) - 3) * 0.08,
        surface: 'stall_roof',
        side: s.side,
        reach: 0.78,
        tutorialSafe: false,
        span: roofMaxGroup >= 2 ? {
          minX: roofMinX,
          maxX: roofMaxX,
          minZ: roofMinZ,
          maxZ: roofMaxZ,
          maxGroup: roofMaxGroup,
          heightAt: (px, pz) => {
            const tVal = C((Math.abs(px) - STALL_OUTER_X) / STALL_DEPTH, 0.08, 0.85);
            const uVal = C((pz - s.z) / (s.w * 1.1) + 0.5, 0.08, 0.92);
            return canopyPoint(s, tVal, uVal)[1];
          },
        } : null,
      });
    }

    return spots;
  })();

  function createPickupPositions(count = Math.max(24, stalls.length), rng = Math.random) {
    const selected = selectRandomizedBronzeDisplays(bronzeDisplayCandidates, count, { rng, scale, entranceZ });
    if (selected.length) return selected.map(toPickupTuple);
    return [...stalls].sort((a, b) => a.z - b.z).map(stall => [
      (stall.kind === 'collapsed' ? stall.side * 5.8 : stall.x) * scale,
      (entranceZ - stall.z) * scale,
      0,
      stall.side > 0 ? -PI / 2 : PI / 2,
      'stoop',
      0,
    ]);
  }
  const pickupPositions = createPickupPositions();
  function collectionVehiclePath(vehicle, x, z, heading) {
    const reach = C(Math.hypot(x - vehicle.x, z - vehicle.z) * 0.45, 1.5, 5);
    const start = [vehicle.x, vehicle.z];
    const end = [x, z];
    const out = [vehicle.x - reach * Math.sin(vehicle.a), vehicle.z - reach * Math.cos(vehicle.a)];
    const into = [x + reach * Math.sin(heading), z + reach * Math.cos(heading)];
    return makePath(Array.from({ length: 49 }, (_, i) => {
      const t = i / 48, u = 1 - t;
      return start.map((v, k) => u ** 3 * v + 3 * u ** 2 * t * out[k] + 3 * u * t ** 2 * into[k] + t ** 3 * end[k]);
    }));
  }
  function departureAroundBlockage(vehicle, direction, curb, streetEdge, start = vehicle) {
    const heading = direction > 0 ? PI : 0;
    const lanes = vehicle.scenery ? [vehicle.serviceLane]
      : [direction * laneOffset, direction * collectionCurbOffset, -direction * laneOffset];
    for (const merge of lanes) {
      if (Math.abs(merge - curb) < vehicle.width) continue;
      for (const distance of [12, 16]) {
        const endZ = start.z + direction * distance;
        if (endZ < (vehicle.scenery ? 2 : 6) || endZ > (vehicle.scenery ? 123 : 147)) continue;
        const midZ = start.z + direction * 5;
        const outbound = collectionVehiclePath(start, merge, midZ, heading);
        const inbound = collectionVehiclePath({ x: merge, z: midZ, a: heading }, curb, endZ, heading);
        const route = makePath(outbound.p.concat(inbound.p.slice(1)));
        if (freePath(vehicle, route, streetEdge)) return route;
      }
    }
    return null;
  }
  function reverseDeparture(vehicle, direction, curb, streetEdge) {
    // Validate the backing space and the exit together before leaving the bay.
    for (const distance of [2, 3.5, 5]) {
      const x = vehicle.x + Math.sin(vehicle.a) * distance;
      const z = vehicle.z + Math.cos(vehicle.a) * distance;
      if (z < -26 || z > 147) continue;
      const reverse = makePath([[vehicle.x, vehicle.z], [x, z]]);
      reverse.reverseGear = true;
      if (!freePath(vehicle, reverse, streetEdge)) continue;
      const exit = departureAroundBlockage(vehicle, direction, curb, streetEdge, { x, z, a: vehicle.a });
      if (exit) return { reverse, exit };
    }
    return null;
  }
  function followWithCollectionVehicle(dt, vehicle = collectionVehicle) {
    if (vehicle.heldForPickup || departureSignals.has(vehicle) || player.ride === vehicle) return;
    const playerStep = player.z - (vehicle.lastPlayerZ ?? player.z);
    vehicle.lastPlayerZ = player.z;
    const waitingInsideStreet = player.z < 6;
    const direction = waitingInsideStreet ? 1
      : Math.abs(playerStep) > 0.01 ? Math.sign(playerStep) : vehicle.leadDirection ?? 1;
    if (vehicle.leadDirection && direction !== vehicle.leadDirection) vehicle.path = null;
    vehicle.leadDirection = direction;

    if (vehicle.path) {
      const finished = stepPath(vehicle, vehicle.path, dt, Math.min(vehicle.rate, 2.2, Math.sqrt(3 * (vehicle.path.total - vehicle.path.s))));
      vehicle.blockedFor = vehicle.v < 0.05 ? (vehicle.blockedFor ?? 0) + dt : 0;
      // Never give up halfway over the road: wait for the gap, then look for another way off it.
      if (finished || vehicle.blockedFor > (Math.abs(vehicle.x) < 3.4 ? 2 : 0.6)) vehicle.path = null;
      return;
    }

    vehicle.v = 0;
    vehicle.brake = true;
    vehicle.planDelay = (vehicle.planDelay ?? 0) - dt;
    if (vehicle.planDelay > 0) return;
    vehicle.planDelay = 0.3;
    vehicle.blockedFor = 0;
    if (Math.abs(vehicle.x) < 3.4) {
      vehicle.planDelay = 0.6;
      vehicle.path = brain.curbRoute(vehicle, collectionCurbOffset, traffic, (x, z, a) =>
        Math.abs(x) + ext(vehicle, a).w < 6.35 && z > 6 && z < 147 && !occupied(vehicle, x, z, a, .08, []));
      if (vehicle.path) return;
    }
    const heading = direction > 0 ? PI : 0;
    const turning = Math.abs(angle(heading - vehicle.a)) > PI / 2;
    const side = Math.sign(vehicle.x) || 1;
    const carriesCash = vehicle !== collectionVehicle;
    const preferredSide = !waitingInsideStreet && Math.abs(player.x) > 2
      ? Math.sign(player.x) * (carriesCash ? -1 : 1)
      : Math.sign(vehicle.lane) || side;
    const minInsideStreetZ = carriesCash ? 14.5 : 9.5;
    const rawTargetZ = C(player.z + direction * (carriesCash ? 12 : 7), -26, 147);
    const targetZ = waitingInsideStreet ? minInsideStreetZ : Math.max(rawTargetZ, 6);
    if (!turning && Math.abs(targetZ - vehicle.z) < 1.25 && preferredSide === side) return;
    const nextZ = C(targetZ, vehicle.z - 9, vehicle.z + 9);
    const lanes = turning ? [-side, side] : [preferredSide, -preferredSide];
    const candidates = turning ? [vehicle.z, vehicle.z + direction * 3, nextZ]
      : [nextZ, nextZ - direction * 3, nextZ - direction * 6, vehicle.z + direction * 3];

    for (const z of candidates) {
      if (z < -26 || z > 147 || (!turning && (z - vehicle.z) * direction < 1)) continue;
      for (const lane of lanes) {
        const x = lane * collectionCurbOffset;
        if (Math.hypot(x - vehicle.x, z - vehicle.z) < 1.25) continue;
        const route = collectionVehiclePath(vehicle, x, z, heading);
        if (!freePath(vehicle, route) || !brain.roadClear(vehicle, route, traffic)) continue;
        vehicle.path = route;
        return;
      }
    }
  }
  function spotInFrontOfVehicle(vehicle, allowSide = false) {
    const bumper = vehicle.length / 2;
    function safeSpot(side, forward) {
      const [x, , z] = local([side, 0, forward], vehicle);
      if (!navigation.clear(x, z, 0.7) || vehicleGap(x, z) < 0.3 ||
          pedestrians.some(p => p !== player && Math.hypot(p.x - x, p.z - z) < 1.2)) return null;
      return { x, z, heading: Math.atan2(vehicle.x - x, vehicle.z - z) };
    }
    for (const forward of [1.15, 1.75, 2.35, 3]) {
      for (const side of [0, -0.85, 0.85, -1.6, 1.6]) {
        const destination = safeSpot(side, -bumper - forward);
        if (destination) return destination;
      }
    }
    if (allowSide) {
      const edge = vehicle.width / 2 + 1.15;
      for (const forward of [-bumper, 0, bumper]) {
        for (const side of [-edge, edge]) {
          const destination = safeSpot(side, forward);
          if (destination) return destination;
        }
      }
    }
    return null;
  }
  function toggleCashVehicleStop(loadedVehicles = []) {
    const active = activeCashVehicle;
    if (active?.heldForPickup) {
      active.heldForPickup = false;
      active.lastPlayerZ = null;
      active.planDelay = 0;
      return null;
    }
    const candidates = loadedVehicles.filter(vehicle => vehicle !== active).reverse();
    if (active && (!loadedVehicles.length || loadedVehicles.includes(active))) candidates.unshift(active);
    for (const vehicle of candidates) {
      if (vehicle.remove) continue;
      const destination = spotInFrontOfVehicle(vehicle, true);
      if (!destination) continue;
      if (vehicle === active) {
        vehicle.heldForPickup = true;
        vehicle.path = null;
        vehicle.v = 0;
        vehicle.brake = true;
      }
      return destination;
    }
    return null;
  }
  function sendCashVehicleToClinic() {
    const loaded = activeCashVehicle;
    loaded.collector = false;
    loaded.cashDelivery = true;
    loaded.heldForPickup = false;
    loaded.dir = Math.cos(loaded.a) < 0 ? 1 : -1;
    // Finish the current manoeuvre before joining the traffic loop toward the clinic.
    if (loaded.path) {
      const end = loaded.path.p.at(-1);
      loaded.dir = end[1] >= loaded.path.p.at(-2)[1] ? 1 : -1;
      loaded.lane = end[0];
    } else {
      loaded.lane = loaded.x;
      loaded.a = baseYaw(loaded);
    }
    activeCashVehicle = null;
    cashFollowDirection = loaded.leadDirection;
  }

  function handOffCashVehicle() {
    // Recruit a moving vehicle already in the powered fleet, keeping the street's
    // capacity and number plates stable through outages and restorations.
    let replacement;
    let closest = Infinity;
    for (const v of poweredFleet) {
      if (v.collector || v.cashDelivery || v === umbrellaKeke || v.remove ||
          v.state !== 'cruise' || v.path || v.route || player.ride === v) continue;
      const distance = Math.hypot(v.x - player.x, v.z - player.z);
      if (distance >= closest) continue;
      replacement = v;
      closest = distance;
    }
    if (!replacement) return false;

    Object.assign(replacement, {
      collector: true,
      heldForPickup: false,
      lastPlayerZ: player.z,
      leadDirection: cashFollowDirection,
      planDelay: 0,
      blockedFor: 0,
    });
    activeCashVehicle = replacement;
    return true;
  }

  function collectionVehicleRoof(vehicle = collectionVehicle) {
    const roofHeight = vehicle.type === 'keke' ? 1.98 : BUS_ROOF_HEIGHT;
    const [x, y, z] = local([0, roofHeight, 0], vehicle);
    return { x: x * scale, y: groundLevel + y * scale, z: (entranceZ - z) * scale, yaw: -vehicle.a };
  }
  function collectionBusPassengerPose(forGoldBalls = false) {
    const vehicle = forGoldBalls ? collectionVehicle
      : traffic.find(v => v.cinematicCash && !v.remove)
      ?? (activeCashVehicle && (activeCashVehicle.type === 'bus' || activeCashVehicle.type === 'keke') && !activeCashVehicle.remove ? activeCashVehicle : null)
      ?? traffic.find(v => (v.type === 'bus' || v.type === 'keke') && v.cashDelivery && !v.remove);
    if (!vehicle) return null;
    if (vehicle.type === 'bus') {
      // Start inside the left edge of the main cabin floor (local x=-0.70).
      const [x, y, z] = local([-0.65, BUS_FLOOR_HEIGHT, 0.01], vehicle);
      return { x: x * scale, y: groundLevel + y * scale, z: (entranceZ - z) * scale, yaw: -vehicle.a - PI / 2, bus: vehicle, vehicleType: 'bus' };
    }
    if (!forGoldBalls && vehicle.type === 'keke') {
      // Seat on top of the keke bench/deck so the full CUPID sits clearly above the body shell.
      const [x, y, z] = local([0, KEKE_SEAT_HEIGHT, -0.13], vehicle);
      return { x: x * scale, y: groundLevel + y * scale, z: (entranceZ - z) * scale, yaw: -vehicle.a, bus: vehicle, vehicleType: 'keke' };
    }
    return null;
  }
  // Drive the loaded vehicle independently of the time-lapse traffic clock.
  function clinicCashSequence(vehicle, sound) {
    if (!clinic || !vehicle || vehicle.remove) return null;
    const clinicX = clinic.side * 4.55;
    const bay = [clinic.z + 10.1, clinic.z - 10.1, clinic.z + 15.4, clinic.z - 15.4].find(z =>
      z > near + 3 && z < far - 3 && !occupied(vehicle, clinicX, z, 0, 0.35));
    if (bay === undefined) return null;

    const dir = bay >= vehicle.z ? 1 : -1;
    const lane = dir * 2.4;
    const waypoints = [
      [vehicle.x, vehicle.z],
      [lane, vehicle.z + dir * Math.min(5, Math.abs(bay - vehicle.z) * 0.25)],
      [lane, bay - dir * Math.min(7, Math.abs(bay - vehicle.z) * 0.4)],
      [clinicX, bay],
    ];
    const approach = path(waypoints.filter((point, i) => !i ||
      Math.hypot(point[0] - waypoints[i - 1][0], point[1] - waypoints[i - 1][1]) > 0.01), 3);
    const previousLights = vehicle.lightsOff;
    const toWorld = (x, y, z) => ({ x: x * scale, y: groundLevel + y * scale, z: (entranceZ - z) * scale });
    let route = approach;
    let leaving = false;
    let parked = false;
    let finished = false;
    if (player.ride === vehicle) player.ride = null;
    vehicle.cinematicCash = true;
    vehicle.heldForPickup = false;
    vehicle.lightsOff = false;

    function stop() {
      if (finished) return;
      finished = true;
      delete vehicle.cinematicCash;
      vehicle.lightsOff = previousLights;
      vehicle.v = 0;
      vehicle.brake = false;
    }

    return {
      get parked() { return parked; },
      get position() { return finished || vehicle.remove ? null : toWorld(vehicle.x, 1.0, vehicle.z); },
      get bay() { return toWorld(clinicX, 1.0, bay); },
      get dir() { return dir; },
      update(dt) {
        if (finished || parked) return;
        const remaining = route.total - route.s;
        const target = leaving ? Math.min(10, Math.max(1, Math.sqrt(16 * remaining)))
          : Math.min(6.5, Math.max(0.8, Math.sqrt(9 * remaining)));
        if (!stepPath(vehicle, route, dt, target, 9)) return;
        vehicle.v = 0;
        if (leaving) stop();
        else parked = true;
      },
      depart() {
        if (finished) return;
        const exitZ = vehicle.z + dir * 20 < far - 2 && vehicle.z + dir * 20 > near + 2
          ? vehicle.z + dir * 20 : vehicle.z - dir * 20;
        route = path([[vehicle.x, vehicle.z], [lane, (vehicle.z + exitZ) / 2], [lane, exitZ]], 3);
        parked = false;
        leaving = true;
        sound('screech');
      },
      stop,
    };
  }

  const departureSignals = new Map();
  function canSignalDriver(vehicle) {
    return vehicle && (vehicle.type === 'bus' || vehicle.type === 'keke') &&
      !vehicle.remove && !vehicle.cinematicCash &&
      (traffic.includes(vehicle) || rearParking.includes(vehicle));
  }
  function signalVehicleDeparture(vehicle, delay = .18) {
    if (canSignalDriver(vehicle) && vehicle.v < .12 && !departureSignals.has(vehicle)) {
      departureSignals.set(vehicle, { delay, path: null });
    }
  }
  function updateDepartureSignals(dt, reduced) {
    for (const [vehicle, signal] of departureSignals) {
      if (!canSignalDriver(vehicle)) { departureSignals.delete(vehicle); continue; }
      if (signal.delay > 0) { signal.delay -= dt; continue; }
      const separateDriver = vehicle.scenery || vehicle.collector || vehicle === umbrellaKeke;
      const stoppedInTraffic = vehicle.v < .12 && !vehicle.path && !vehicle.route &&
        ['cruise', 'parked'].includes(vehicle.state);
      if (separateDriver || stoppedInTraffic || signal.path) {
        if (!signal.path) {
          const direction = Math.cos(vehicle.a) > 0 ? -1 : 1;
          const curb = vehicle.collector ? Math.sign(vehicle.x || vehicle.lane || direction) * collectionCurbOffset
            : separateDriver ? vehicle.x : vehicle.lane;
          const streetEdge = vehicle.scenery || vehicle === umbrellaKeke ? 25 : 6.35;
          if (separateDriver) {
            for (const distance of [9, 6, 12, 3]) {
              const z = vehicle.z + direction * distance;
              const minZ = vehicle.scenery ? 2 : vehicle.collector ? 6 : -26;
              if (z < minZ || z > (vehicle.scenery ? 123 : 147)) continue;
              const path = collectionVehiclePath(vehicle, curb, z, vehicle.a);
              if (freePath(vehicle, path, streetEdge)) { signal.path = path; break; }
            }
          }
          signal.path ??= departureAroundBlockage(vehicle, direction, curb, streetEdge);
          if (!signal.path) {
            const maneuver = reverseDeparture(vehicle, direction, curb, streetEdge);
            if (maneuver) {
              signal.path = maneuver.reverse;
              signal.exit = maneuver.exit;
            }
          }
          if (!signal.path && (separateDriver || vehicle.state === 'cruise')) {
            const z = vehicle.z + direction * 1.5;
            const shortPath = collectionVehiclePath(vehicle, vehicle.x, z, vehicle.a);
            if (freePath(vehicle, shortPath, streetEdge)) signal.path = shortPath;
          }
          if (signal.path) {
            vehicle.heldForPickup = false;
            vehicle.path = null;
            vehicle.lightsOff = false;
            if (!separateDriver) {
              if (vehicle.bay) vehicle.bay.owner = null;
              vehicle.bay = null;
              vehicle.state = 'cruise';
              vehicle.nextPark = clock + 15;
            }
          } else if (separateDriver) {
            signal.delay = .25;
            continue;
          }
        }
        if (signal.path) {
          const remaining = signal.path.total - signal.path.s;
          const speed = Math.min(signal.path.reverseGear ? 1.2 : 2.2, Math.sqrt(4 * remaining));
          if (stepPath(vehicle, signal.path, dt, speed)) {
            vehicle.v = 0;
            vehicle.brake = true;
            if (signal.exit) {
              signal.path = signal.exit;
              signal.exit = null;
            } else departureSignals.delete(vehicle);
          }
          continue;
        }
      }
      if (vehicle.state === 'clinic-parked') {
        vehicle.clinicBay = null;
        vehicle.state = 'parked';
      }
      if (vehicle.state === 'parked') vehicle.dwell = 0;
      if (stoppedInTraffic) signal.delay = .25;
      if (vehicle.heldForPickup) {
        vehicle.heldForPickup = false;
        vehicle.lastPlayerZ = null;
        vehicle.planDelay = 0;
      }
      if (vehicle === blocker && ['blocked', 'approach'].includes(vehicle.state)) {
        clearJam();
      }
      // The traffic loop retains control of acceleration and gap checks.
      if (vehicle.v >= .12 && (!reduced || player.ride !== vehicle)) departureSignals.delete(vehicle);
    }
  }
  const guardTracks = new WeakMap();
  function advanceTraffic(dt, actor, guards = [], allowJams = false, reduced = false, cinematic = false) {
    // Let normal traffic move during the entrance without consuming the initial grace period.
    if (!allowJams || reduced) nextJam = clock + dt + firstJamDelay;
    pedestrians.length = 0;
    for (const guard of guards) {
      if (!guard.model?.visible) continue;
      const at = navigation.local(guard.model.position), was = guardTracks.get(guard);
      // Drivers see which way a CUPID is walking, so they slow for one stepping out and not for one leaving.
      const vx = was && dt > 0 ? C((at.x - was.x) / dt, -2, 2) : 0, vz = was && dt > 0 ? C((at.z - was.z) / dt, -2, 2) : 0;
      const ease = 1 - Math.exp(-6 * dt);
      const track = { ...at, vx: (was?.vx ?? 0) + (vx - (was?.vx ?? 0)) * ease, vz: (was?.vz ?? 0) + (vz - (was?.vz ?? 0)) * ease };
      guardTracks.set(guard, track);
      pedestrians.push({ ...track });
    }
    if (actor) {
      pedestrians.push(player);
      const nextX = actor.x / scale;
      const nextZ = entranceZ - actor.z / scale;
      if (cinematic && dt > 0.0001 && Number.isFinite(player.x) && Number.isFinite(player.z)) {
        const maxSpeed = 6;
        player.vx = C((nextX - player.x) / dt, -maxSpeed, maxSpeed);
        player.vz = C((nextZ - player.z) / dt, -maxSpeed, maxSpeed);
      } else if (cinematic) {
        player.vx = 0;
        player.vz = 0;
      }
      player.x = nextX;
      player.z = nextZ;
    }
    const steps = Math.max(1, Math.ceil(dt / 0.025));
    for (let i = 0; i < steps; i++) {
      updateDepartureSignals(dt / steps, reduced);
      if (!reduced || nepa || departureSignals.size || traffic.some(vehicle => vehicle.retire)) update(dt / steps);
      advanceExtractionMotorcycle(dt / steps);
      for (const bike of departingExtractionBikes) {
        advanceExtractionMotorcycle(dt / steps, bike, { x: bike.exitX, z: bike.exitZ, onRoof: false, anyX: true });
      }
      if (actor && dt > 0 && !cinematic) {
        followWithCollectionVehicle(dt / steps);
        if (activeCashVehicle) followWithCollectionVehicle(dt / steps, activeCashVehicle);
      }
    }
    vehicleMotion.update(traffic, dt, reduced);
    if (guards.length) cupidTraffic.predict(traffic, clock, v => departureSignals.get(v)?.path);
  }
  function frame(scene, camera, actor, reduced = false, guards = [], animateTicker = false, environmentalSpeed = 1) {
    const now = performance.now();
    const dt = Math.min(0.1, (now - (lastTime ?? now)) / 1000);
    lastTime = now;
    let pressureTarget = 0;
    const contactStall = player.stallRoof?.stall;
    if (actor && contactStall && !reduced) {
      const x = actor.x / scale;
      const z = entranceZ - actor.z / scale;
      const [t, u] = player.stallRoof.localUV
        ? player.stallRoof.localUV(x, z)
        : [(Math.abs(x) - STALL_OUTER_X) / STALL_DEPTH, (z - contactStall.z) / (contactStall.w * 1.1) + 0.5];
      if (t > 0.08 && t < 0.92 && u > 0.08 && u < 0.92) {
        canopyPressure[0] = x;
        canopyPressure[1] = z;
        pressureTarget = 0.14;
      }
    }
    const pressureStep = Math.min(dt, 0.05);
    canopyPressureSpeed += ((pressureTarget - canopyPressure[3]) * 100 - canopyPressureSpeed * 18) * pressureStep;
    canopyPressure[3] = Math.max(0, canopyPressure[3] + canopyPressureSpeed * pressureStep);
    camera.updateMatrixWorld();
    const m = camera.matrixWorld.elements;
    projection = camera.projectionMatrix.elements;
    cam.x = m[12] / scale;
    cam.y = (m[13] - groundLevel) / scale;
    cam.z = entranceZ - m[14] / scale;
    cam.yaw = Math.atan2(-m[8], m[10]);
    cam.pitch = Math.asin(C(-m[9], -1, 1));
    const autoClear = renderer.autoClear;
    renderer.resetState();
    try {
      ensureProgramReady();
      gl.useProgram(program);
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.clearColor(0, 0, 0, transparentSky ? 0 : 1);
      powerGrid.update(dt * environmentalSpeed);
      sparks.update(dt * environmentalSpeed);
      livingLamps.update(dt * environmentalSpeed, reduced);
      if (!reduced || animateTicker) habitationTime += dt * environmentalSpeed;
      if (!reduced) {
        windTime += dt * environmentalSpeed;
        for (const bulb of stallLights) bulb.sway = swing(windTime, bulb.seed);
        if (!motion) advanceTraffic(dt, actor, guards);
      }
      render(reduced ? 0 : dt);
    } finally {
      for (const index of A) gl.disableVertexAttribArray(index);
      renderer.resetState();
    }
    // Keep street color and depth while drawing the app's models and shadows.
    try {
      renderer.autoClear = false;
      renderer.render(scene, camera);
    } finally {
      renderer.autoClear = autoClear;
    }
  }
  function cinematicClinic() {
    if (!clinic?.cinematicEntrance) return null;
    const { front, recess, z, y, inside } = clinic.cinematicEntrance;
    const { side } = clinic;
    const point = (x, height, atZ = z) => ({
      x: x * scale, y: groundLevel + height * scale, z: (entranceZ - atZ) * scale,
    });
    // Use a clear drop-off in front of the closest gap between the stall posts.
    const candidates = [z];
    for (let offset = 0.2; offset <= 5; offset += 0.2) candidates.push(z - offset, z + offset);
    const streetZ = candidates.find(atZ =>
      Array.from({ length: 14 }, (_, i) => 4.9 + i * 0.2).every(x => navigation.clear(side * x, atZ, 0.5))) ?? z;
    return {
      side,
      arrival: point(side * 4.9, 0, streetZ),
      reveal: point(side * 4.9, 0, streetZ),
      approach: point(front - side * 0.6, 0, streetZ),
      threshold: point(front - side * 0.15, y, z),
      inside: point(inside - side * 0.5, y, z),
      porch: point((front + clinic.cinematicEntrance.recess) / 2, y, z),
      lookout: point(side * 3.2, 1.55, streetZ - 2),
      sign: clinicSignPoint && point(clinicSignPoint[0], clinicSignPoint[1], clinicSignPoint[2]),
      signBoard: point(side * 5.7, 0, clinic.z),
      signBoardFront: point(side * 5.05, 0, clinic.z),
      facade: point(front, clinic.h / 2, clinic.z),
      facadeWidth: clinic.d * scale,
      facadeHeight: clinic.h * scale,
      door: point(recess, y, z),
      doorWidth: clinic.cinematicEntrance.width * scale,
      doorHeight: clinic.cinematicEntrance.height * scale,
      doorOpeningHeight: (clinic.cinematicEntrance.height - clinic.cinematicEntrance.y) * scale,
    };
  }

  function cinematicTrafficHeight(point, clearance = 0.2) {
    const { x, z } = navigation.local(point);
    let height = 0;
    for (const vehicle of traffic) {
      if (vehicle.remove || Math.abs(x - vehicle.x) > 4 || Math.abs(z - vehicle.z) > 4 ||
          pedClearance(vehicle, vehicle.x, vehicle.z, vehicle.a, x, z) > clearance) continue;
      const roof = vehicle.type === 'bus' ? BUS_ROOF_HEIGHT : 1.98;
      height = Math.max(height, roof * VEHICLE_SCALE + humpVehicleHeight(vehicle));
    }
    return height * scale;
  }

  function cinematicVehicleClearance(px, pz, horizon = 0) {
    let gap = Infinity;
    for (const v of traffic) {
      if (v.remove) continue;
      if (Math.hypot(v.x - px, v.z - pz) > 14) continue;
      gap = Math.min(gap, pedClearance(v, v.x, v.z, v.a, px, pz));
      if (horizon > 0 && v.v > 0.25) {
        const vx = -Math.sin(v.a) * v.v;
        const vz = -Math.cos(v.a) * v.v;
        for (const t of [horizon * 0.5, horizon]) {
          gap = Math.min(gap, pedClearance(v, v.x + vx * t, v.z + vz * t, v.a, px, pz));
        }
      }
    }
    return gap;
  }

  function cinematicAvoidVehicle(target, heading, current = target, hard = false) {
    const tx = target.x / scale;
    const tz = entranceZ - target.z / scale;
    const cx = (current?.x ?? target.x) / scale;
    const cz = entranceZ - (current?.z ?? target.z) / scale;
    const fx = Math.sin(heading);
    const fz = -Math.cos(heading);
    const rx = -fz;
    const rz = fx;
    const requiredGap = hard ? 0.24 : 0.45;
    if (hard) {
      if (cinematicVehicleClearance(tx, tz, 0) >= requiredGap) return target;
    } else {
      let clearAhead = true;
      for (const d of [0, 1.1, 2.2, 3.4]) {
        const gap = cinematicVehicleClearance(tx + fx * d, tz + fz * d, d === 0 ? 0.5 : 0.75);
        if (gap < requiredGap) {
          clearAhead = false;
          break;
        }
      }
      if (clearAhead) return target;
    }

    const currentSide = (cx - tx) * rx + (cz - tz) * rz;
    const sideSteps = [0];
    for (let s = 0.4; s <= 7.21; s += 0.4) sideSteps.push(s, -s);
    const forwardSteps = hard ? [0, -0.8, 0.8, -1.6, 1.6, -2.6] : [0, -0.9, 0.9, -1.8, -2.8];

    let best = null;
    let bestCost = Infinity;
    let fallback = null;
    let fallbackGap = -Infinity;

    for (const f of forwardSteps) {
      for (const s of sideSteps) {
        const px = tx + rx * s + fx * f;
        const pz = tz + rz * s + fz * f;
        if (!navigation.clear(px, pz, 0.52)) continue;
        const immediateGap = cinematicVehicleClearance(px, pz, 0);
        if (immediateGap > fallbackGap) {
          fallbackGap = immediateGap;
          fallback = [px, pz];
        }
        const gap = hard ? immediateGap : cinematicVehicleClearance(px, pz, 0.6);
        if (gap < requiredGap) continue;
        const forwardGap = hard ? gap : cinematicVehicleClearance(px + fx * 1.4, pz + fz * 1.4, 0.5);
        const cost = Math.abs(s) + Math.abs(f) * 1.6 + Math.abs(s - currentSide) * 0.8 + (forwardGap < 0.35 ? 2.5 : 0);
        if (cost < bestCost) {
          bestCost = cost;
          best = [px, pz];
        }
      }
      if (best && f === 0) break;
    }

    const chosen = best || fallback;
    if (!chosen) return target;
    return { x: chosen[0] * scale, y: target.y, z: (entranceZ - chosen[1]) * scale };
  }

  function cinematicCamera(from, to) {
    const localPoint = p => [p.x / scale, (p.y - groundLevel) / scale, entranceZ - p.z / scale];
    const start = localPoint(from), end = localPoint(to);
    let reach = motion.cameraCast(start, end, cinematicCameraObstacles, 0.23);
    for (const vehicle of traffic) {
      if (!vehicle.remove) reach = Math.min(reach, motion.vehicleCameraCast(start, end, vehicle, 0.23));
    }
    return reach;
  }

  const lightSample = {
    intensity: 0,
    direct: 0,
    darkness: 0,
    contrastBoost: 1,
    multiply: 1,
    blackout: false,
    r: 1,
    g: 1,
    b: 1,
  };
  function lightAt(point) {
    const px = point.x / scale, py = (point.y - groundLevel) / scale, pz = entranceZ - point.z / scale;
    let total = 0, r = 0, g = 0, b = 0;
    const nepa = powerGrid.at(px, pz) < .5, streetLight = settings.street * powerGrid.supply(px, pz), vehicleLight = settings.vehicle;
    const bulbLevel = nepa ? 0 : streetLight;
    if (!nepa && streetLight > 0) {
      for (const p of lamps) {
        const dx = px - p[0], dy = py - p[1], dz = pz - p[2];
        const dd = dx * dx + dy * dy + dz * dz;
        if (dd >= 110) continue;
        const w = streetLight * (p.power ?? 1) * 18 / (dd + 4) * (1 - dd / 110);
        total += w; r += w; g += w * 0.73; b += w * 0.32;
      }
    }
    if (bulbLevel > 0) {
      for (const p of warmLights) {
        const dx = px - p[0], dy = py - p[1], dz = pz - p[2];
        const dd = dx * dx + dy * dy + dz * dz;
        if (dd >= 36) continue;
        const w = bulbLevel * (p.dim ?? 1) * 6.5 / (dd + 1.5) * (1 - dd / 36);
        total += w; r += w; g += w * 0.83; b += w * 0.48;
      }
      const neonPower = Math.min(streetLight, 1);
      for (let i = 0; i < neonSigns.length; i++) {
        const sign = neonSigns[i];
        const lx = sign.front - sign.side * 0.2;
        const dx = px - lx;
        if (dx * (-sign.side) < -0.5) continue;
        const dy = py - (sign.bottom + sign.top) * 0.5, dz = pz - sign.z;
        const dd = dx * dx + dy * dy + dz * dz;
        if (dd >= 55) continue;
        const w = neonPower * 4.5 / (dd + 2) * (1 - dd / 55);
        const c = sign.glow;
        total += w; r += w * c[0]; g += w * c[1]; b += w * c[2];
      }
    }
    const flash = sparks.flash;
    if (flash > .01) {
      const [ax, ay, az] = sparks.place, dd = (px - ax) ** 2 + (py - ay) ** 2 + (pz - az) ** 2;
      const w = flash * 60 / (dd + 12);
      total += w; r += w * .7; g += w * .85; b += w;
    }
    // Lit building & TV windows remain active during NEPA blackouts and cast real catch-light onto silver jewelry.
    if (typeof occupiedWindows !== 'undefined' && typeof windowActive === 'function') {
      const timeNow = typeof habitationTime === 'number' ? habitationTime : 0;
      for (const win of occupiedWindows) {
        if (!windowActive(win, timeNow, nepa)) continue;
        const wp = win.p;
        const dx = px - wp[0], dy = py - wp[1], dz = pz - wp[2];
        const dd = dx * dx + dy * dy + dz * dz;
        if (dd >= 90) continue;
        const flicker = win.tv ? 0.78 + 0.22 * Math.sin(timeNow * 5 + win.phase) : 1;
        const power = (nepa ? 4.4 : 2.2) * flicker;
        const w = power / (dd + 2.4) * (1 - dd / 90);
        total += w;
        if (win.tv) {
          r += w * 0.78; g += w * 0.89; b += w;
        } else {
          r += w; g += w * 0.80; b += w * 0.52;
        }
      }
    }
    if (vehicleLight > 0) {
      for (const v of traffic) {
        if (v.remove || v.extractionBike) continue;
        const vdx = px - v.x, vdz = pz - v.z;
        if (vdx * vdx + vdz * vdz > 324) continue;
        const ca = Math.cos(v.a), sa = Math.sin(v.a), humpY = humpVehicleHeight(v);
        for (const l of model(v).lights) {
          const lp = l.p;
          const lx = v.x + lp[0] * ca + lp[2] * sa;
          const ly = lp[1] + humpY;
          const lz = v.z - lp[0] * sa + lp[2] * ca;
          const dx = px - lx, dy = py - ly, dz = pz - lz;
          const dir = l.kind === 2 ? -1 : 1;
          const fx = sa * dir, fz = ca * dir;
          const forward = dx * fx + dz * fz;
          const sideDist = Math.abs(dx * (-fz) + dz * fx);
          if (l.kind === 2) {
            const halfWidth = 1.5 + forward * 0.25;
            if (forward <= 0.2 || forward >= 15 || sideDist >= halfWidth) continue;
            const dd = dx * dx + dy * dy + dz * dz;
            const cone = (1 - sideDist / halfWidth) * (1 - forward / 15);
            const w = vehicleLight * 11 / (dd + 2.5) * cone;
            total += w; r += w * 0.94; g += w * 0.98; b += w;
          } else {
            if (forward <= 0.1 || forward >= 5.5 || sideDist >= 1.5) continue;
            const dd = dx * dx + dy * dy + dz * dz;
            const cone = (1 - sideDist / 1.5) * (1 - forward / 5.5);
            const w = vehicleLight * (v.brake ? 3.2 : 1.6) / (dd + 1.8) * cone;
            total += w; r += w; g += w * 0.12; b += w * 0.055;
          }
        }
      }
    }
    // Real optics: star flares intensify with contrast against ambient darkness.
    // During NEPA blackouts or unlit shadow pockets, dark-adaptation amplifies point lights
    // (headlights, taillights, glowing windows) and cool moonlight catch-lights while multiplying facets.
    const ambientLevel = nepa ? 0.08 : C(0.32 + 0.58 * streetLight, 0.12, 1);
    const localDarkness = C((1 - ambientLevel) + (1 - C(total / 0.85, 0, 1)) * (nepa ? 0.12 : 0.38), 0, 1);
    const contrastBoost = 1 + localDarkness * (nepa ? 0.74 : 0.34);
    const directFlare = C((total - 0.04) / 0.52, 0, 1.25);
    const moonCatch = nepa ? 0.66 : (0.18 + 0.26 * localDarkness);
    const intensity = C(Math.max(moonCatch, directFlare * contrastBoost), 0, 1.55);
    const multiply = C(
      1 + localDarkness * (nepa ? 0.98 : 0.42) + (directFlare > 0.12 ? localDarkness * directFlare * 0.68 : 0),
      1,
      2.35,
    );

    lightSample.intensity = intensity;
    lightSample.direct = directFlare;
    lightSample.darkness = localDarkness;
    lightSample.contrastBoost = contrastBoost;
    lightSample.multiply = multiply;
    lightSample.blackout = Boolean(nepa);
    if (total > 0.04) {
      const inv = 1 / total;
      lightSample.r = C(0.55 + 0.45 * r * inv, 0, 1);
      lightSample.g = C(0.55 + 0.45 * g * inv, 0, 1);
      lightSample.b = C(0.55 + 0.45 * b * inv, 0, 1);
    } else {
      // Cool moonlit silver sheen when no direct lamp or vehicle beam is hitting the jewelry.
      lightSample.r = 0.86;
      lightSample.g = 0.93;
      lightSample.b = 1.0;
    }
    return lightSample;
  }

  function dispose() {
    disposed = true;
    cancelExtractionMotorcycle();
    for (const vehicle of [...departingExtractionBikes]) removeDepartingExtractionMotorcycle(vehicle);
    salonImage.onload = salonWideImage.onload = null;
    for (const b of buffers) gl.deleteBuffer(b);
    for (const t of textures) gl.deleteTexture(t);
    if (!shadersDeleted) {
      shadersDeleted = true;
      gl.deleteShader(vsShader);
      gl.deleteShader(fsShader);
    }
    gl.deleteProgram(program);
  }
  const shadowLightSample = { dx: 24, dy: 38, dz: 20, opacity: 0.45, kind: 'moon' };
  function shadowLightAt(point) {
    if (!point) return shadowLightSample;
    const px = point.x / scale, py = (point.y - groundLevel) / scale, pz = entranceZ - point.z / scale;
    const nepa = powerGrid.at(px, pz) < .5;
    let bestWeight = 0;
    let bestDx = 0, bestDy = 5.5, bestDz = 0, bestKind = 'moon';
    // 1) Check oncoming vehicle headlights first: standing in a beam casts a crisp long night shadow.
    if (settings.vehicle > 0.05) {
      for (const v of traffic) {
        if (v.remove || v.extractionBike || v.lightsOff) continue;
        const vdx = px - v.x, vdz = pz - v.z;
        if (vdx * vdx + vdz * vdz > 440) continue;
        const fx = -Math.sin(v.a), fz = -Math.cos(v.a);
        const nose = (v.type === 'bus' ? 2.02 : 1.20) * VEHICLE_SCALE;
        const lx = v.x + fx * nose, lz = v.z + fz * nose;
        const dx = px - lx, dz = pz - lz;
        const forward = dx * fx + dz * fz;
        const sideDist = Math.abs(dx * (-fz) + dz * fx);
        const halfWidth = 1.65 + forward * 0.28;
        if (forward <= 0.35 || forward >= 19 || sideDist >= halfWidth) continue;
        const cone = (1 - sideDist / halfWidth) * (1 - forward / 19);
        const w = settings.vehicle * 24 / (dx * dx + dz * dz + 3.5) * cone;
        if (w > bestWeight) {
          bestWeight = w;
          bestDx = lx - px;
          // Elevate slightly above true headlight height so cast shadows stay legible & bounded.
          bestDy = Math.max(2.3, 1.85 + forward * 0.16);
          bestDz = lz - pz;
          bestKind = 'headlight';
        }
      }
    }
    // 2) Blend dominant streetlamp / stall lamp when street power is on.
    if (!nepa && settings.street > 0.05) {
      let wx = 0, wy = 0, wz = 0, wSum = 0;
      for (const p of lamps) {
        const dx = p[0] - px, dz = p[2] - pz;
        const dd = dx * dx + dz * dz;
        if (dd >= 225) continue;
        const w = settings.street * (p.power ?? 1) * 20 / (dd + 6) * (1 - dd / 225);
        wx += dx * w; wy += Math.max(3.6, p[1] - py) * w; wz += dz * w; wSum += w;
      }
      for (const p of warmLights) {
        const dx = p[0] - px, dz = p[2] - pz;
        const dd = dx * dx + dz * dz;
        if (dd >= 49) continue;
        const w = settings.street * 7.5 / (dd + 2.2) * (1 - dd / 49);
        wx += dx * w; wy += Math.max(2.8, p[1] - py) * w; wz += dz * w; wSum += w;
      }
      if (wSum > bestWeight * 0.85 && wSum > 0.08) {
        bestWeight = wSum;
        bestDx = wx / wSum;
        bestDy = Math.max(3.4, wy / wSum);
        bestDz = wz / wSum;
        bestKind = 'street';
      }
    }
    if (bestWeight > 0.08) {
      // Street +Z maps to Three.js -Z; keep shadow camera nicely framed around the character.
      const sx = bestDx * scale, sy = bestDy * scale, sz = -bestDz * scale;
      const len = Math.hypot(sx, sy, sz) || 1;
      const dist = 52;
      shadowLightSample.dx = (sx / len) * dist;
      shadowLightSample.dy = Math.max(22, (sy / len) * dist);
      shadowLightSample.dz = (sz / len) * dist;
      shadowLightSample.opacity = bestKind === 'headlight'
        ? C(0.46 + bestWeight * 0.24, 0.46, 0.68)
        : C(0.38 + bestWeight * 0.22, 0.38, 0.60);
      shadowLightSample.kind = bestKind;
    } else {
      shadowLightSample.dx = 22;
      shadowLightSample.dy = 44;
      shadowLightSample.dz = 18;
      shadowLightSample.opacity = nepa ? 0.24 : 0.36;
      shadowLightSample.kind = 'moon';
    }
    return shadowLightSample;
  }
  const mapGeometry = {
    bounds: { west: -19.4, east: 22.0, south: -30, north: 151 },
    mainRoadSouth: -10,
    mainRoadNorth: 138,
    roads: [
      // Main Igùn Street roadway running north-south through the entrance arch.
      { left: -5.25, near: -30, right: 5.25, far: 151, kind: 'main' },
      // South cross-junction connecting Igùn Street to both rear service lanes.
      { left: -19.4, near: -11.8, right: 22.0, far: -3.6, kind: 'junction' },
      // North cross-junction connecting Igùn Street to both rear service lanes.
      { left: -19.4, near: 131.8, right: 22.0, far: 141.4, kind: 'junction' },
      // West rear service lane (x = -17.4).
      { left: -19.4, near: -11.8, right: -15.4, far: 141.4, kind: 'service' },
      // East rear service lane (x = +20.0).
      { left: 18.0, near: -11.8, right: 22.0, far: 141.4, kind: 'service' },
    ],
    sidewalks: [
      // West & east pedestrian promenades flanking the main roadway in front of shops/stalls.
      { left: -8.1, near: -3.6, right: -5.25, far: 131.8 },
      { left: 5.25, near: -3.6, right: 8.1, far: 131.8 },
      // Pedestrian shoulders outside the arch where the entrance parasols sit.
      { left: -15.4, near: -3.6, right: -8.1, far: 5.2 },
      { left: 8.1, near: -3.6, right: 14.5, far: 5.2 },
    ],
    houses: [
      ...houses.filter(house => !house.isLandmark).map(house => ({
        x: house.x,
        z: house.z,
        w: house.w,
        d: house.d,
        side: house.side,
        color: house.c,
        roof: house.r,
        verandaDepth: architecture.verandaDepth(house.w),
        isClinic: house === clinic,
        isHeritageCorner: house.side === 1 && house.z === 6,
      })),
      {
        x: cathedral.x, z: cathedral.z, w: cathedral.w, d: cathedral.d, side: cathedral.side, color: cathedral.color, roof: cathedral.roof,
        verandaDepth: 0, isClinic: false, isHeritageCorner: false, isCathedral: true,
      },
      ...(restitutionFm ? [{
        x: restitutionFm.x,
        z: restitutionFm.z,
        w: restitutionFm.w,
        d: restitutionFm.d,
        side: restitutionFm.side,
        color: '#365D49',
        roof: '#6E7469',
        verandaDepth: 0,
        isClinic: false,
        isHeritageCorner: false,
        isRestitutionFm: true,
        rotundaX: restitutionFm.rotundaX,
        rotundaZ: restitutionFm.rotundaZ,
        rotundaR: restitutionFm.rotundaR,
      }] : []),
    ],
    stalls: stalls.map((stall, index) => {
      const corners = [
        canopyPoint(stall, 0, 0),
        canopyPoint(stall, 0, 1),
        canopyPoint(stall, 1, 0),
        canopyPoint(stall, 1, 1),
      ];
      const xs = corners.map(p => p[0]);
      const zs = corners.map(p => p[2]);
      const left = Math.min(...xs);
      const right = Math.max(...xs);
      const near = Math.min(...zs);
      const far = Math.max(...zs);
      const isSalon = stall === salonSign?.stall || stall === salonWideSign?.stall;
      const neonSign = neonSigns.find(n => n.stall === stall) || null;
      const name = isSalon
        ? 'Super Weaving Salon'
        : (neonSign?.spec?.message ?? null);
      const signType = isSalon ? 'salon' : (neonSign ? 'neon' : null);
      return {
        id: `stall-${index}`,
        left,
        right,
        near,
        far,
        x: (left + right) * 0.5,
        z: (near + far) * 0.5,
        side: stall.side,
        kind: stall.kind,
        isSalon,
        name,
        signType,
      };
    }),
    umbrellas: entranceUmbrellaSpecs.map(u => ({
      x: u.x,
      z: u.z,
      r: u.r,
      colors: u.palette,
    })),
    arch: {
      inner: archInner,
      outer: archOuter,
      depth: archDepth,
      humpWidth,
      humpHalf,
    },
    clinic: clinic ? {
      x: clinic.x,
      z: clinic.z,
      w: clinic.w,
      d: clinic.d,
      side: clinic.side,
      doorZ: clinic.cinematicEntrance?.z ?? clinic.z,
    } : null,
    restitutionFm: restitutionFm ? {
      name: restitutionFm.name,
      x: restitutionFm.x,
      z: restitutionFm.z,
      w: restitutionFm.w,
      d: restitutionFm.d,
      side: restitutionFm.side,
      rotundaX: restitutionFm.rotundaX,
      rotundaZ: restitutionFm.rotundaZ,
      rotundaR: restitutionFm.rotundaR,
      speakers: restitutionFm.speakers.map(sp => ({
        id: sp.id,
        x: sp.x,
        y: sp.y,
        z: sp.z,
        aim: sp.aim,
      })),
    } : null,
    parkingBays: rearParking.map(spot => spot.bay),
    trees: neighborhoodTrees,
  };

  return {
    frame,
    dispose, configureStreet, setBlackout, powerWarning, powerAt, powerBlast, lampNear, takePowerSounds, updateAudio,
    elevation, humpVehicleHeight, bodyLiftAt, vehicleSway: vehicleMotion.sway, lightAt, shadowLightAt,
    nearSalonPoster,
    readableSign,
    readableSignCandidates,
    inspectableSignAtRay,
    inspectionViewClear,
    cinematicClinic, cinematicCamera, cinematicTrafficHeight, cinematicAvoidVehicle, setCinematicSightline,
    ...navigation,
    homeDoor, setAway,
    collisionDebugGeometry: { buildingColliders, obstacles, entranceZ, playerRadius: playerNavigation.defaultRadius },
    mapGeometry,
    clinicMapPosition: clinic ? navigation.mapPosition({
      x: clinic.x * scale,
      z: (entranceZ - clinic.z) * scale,
    }) : null,
    createPlayer,
    damageVehicleAtContact,
    advanceTraffic,
    dispatchExtractionMotorcycle,
    setExtractionMotorcycleTarget,
    extractionMotorcyclePose,
    lightMotorcycles(bikes) { motorcycles = bikes; },
    departExtractionMotorcycle,
    cancelExtractionMotorcycle,
    removeDepartingExtractionMotorcycle,
    sideMirrorNear,
    sideMirrorAt,
    setMirrorImage: image => { mirrorImage = image; },
    collectionVehicleRoof,
    collectionBusPassengerPose,
    cashCarrier: () => activeCashVehicle,
    clinicCashSequence,
    cashVehicleRoof: collectionVehicleRoof,
    handOffCashVehicle,
    sendCashVehicleToClinic,
    toggleCashVehicleStop,
    canSignalDriver, signalVehicleDeparture,
    hasPendingDeparture: vehicle => departureSignals.has(vehicle),
    collectionVehicleType,
    carriesGoldenBalls: vehicle => vehicle === collectionVehicle,
    steerCupid: cupidTraffic.steer,
    cupidPace: cupidTraffic.pace,
    cupidSpawns,
    patrolInsideGate,
    vehicleCount,
    pickupPositions,
    createPickupPositions,
    bronzeDisplayCandidates,
    nearbyChair,
    spawn,
    scale,
    // Keep the reported crown height aligned with the longer molded legs.
    chairHeight: (chairHeightScale * 0.916 + chairLegLift) * scale,
    entranceZ,
    get vehicles() {
      return traffic;
    },
  };
}
