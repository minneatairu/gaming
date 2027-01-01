// The small lights people live by: a bare bulb on a flex under each awning, and rooms behind the
// lit windows. Both are cheap: a few dozen triangles, and a room worked out inside its window pane.

const DROP = .42;
// Where a bulb hangs this moment, as an offset from rest. The flex is stiff, so it moves only a
// little. bulbSwing, below, is the same sum for the picture of the bulb: keep the two in step.
export function swing(time, seed) {
  const gust = .5 + .5 * Math.sin(time * .23 + seed * 5.1);
  return [(Math.sin(time * 2.1 + seed * 9) * .05 + .03) * gust, Math.sin(time * 1.7 + seed * 4) * .035 * gust];
}
export const bulbSwing = `if(mode==24){
 float gust=.5+.5*sin(windTime*.23+col.r*5.1);
 deformed.xz+=vec2((sin(windTime*2.1+col.r*9.)*.05+.03)*gust,sin(windTime*1.7+col.r*4.)*.035*gust)*windEnabled*tex.y;
}
`;

const SIDES = 8;
// One hanging bulb. tex.x tells glass from fittings and tex.y says how freely each part swings.
export function hangBulb(face, anchor, seed, out) {
  const [x, y, z] = anchor, color = [seed, 0, 0];
  const part = (rings, glass) => {
    for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < SIDES; i++) {
      const at = (n, k) => {
        const angle = k / SIDES * Math.PI * 2, [radius, drop] = rings[n];
        return [x + Math.cos(angle) * radius, y - drop, z + Math.sin(angle) * radius];
      };
      const free = n => [glass, Math.min(1, rings[n][1] / DROP)];
      face([at(r, i), at(r, i + 1), at(r + 1, i + 1), at(r + 1, i)], color, 0, [free(r), free(r), free(r + 1), free(r + 1)], out);
    }
  };
  part([[.045, 0], [.04, .025], [.008, .03], [.007, DROP - .15]], 0);
  part([[.007, DROP - .15], [.03, DROP - .135], [.034, DROP - .06], [.027, DROP - .052]], 0);
  part([[.026, DROP - .055], [.05, DROP - .015], [.06, DROP + .022], [.045, DROP + .058], [.002, DROP + .075]], 1);
  return [x, y - DROP, z];
}
// A small frosted globe fixed to a wall, in the same material as the bulbs but quite still.
export function wallGlobe(face, [x, y, z], radius, out) {
  const RINGS = 6, on = [1, 0];
  const at = (r, i) => {
    const down = r / RINGS * Math.PI, around = i / SIDES * Math.PI * 2;
    return [x + Math.sin(down) * Math.cos(around) * radius, y + Math.cos(down) * radius, z + Math.sin(down) * Math.sin(around) * radius];
  };
  for (let r = 0; r < RINGS; r++) for (let i = 0; i < SIDES; i++) face([at(r, i), at(r, i + 1), at(r + 1, i + 1), at(r + 1, i)], [0, 0, 0], 0, [on, on, on, on], out);
}
// The soft light it gives its own doorway.
export const wallLampLight = `if((architecture||plain)&&street>.001&&wallLamp.w>0.){
 vec3 d=surface-wallLamp.xyz;float dd=dot(d,d);
 if(dd<24.){
  vec3 L=-d*inversesqrt(max(dd,.001));
  float k=street*wallLamp.w*10.5/(dd+.9)*(1.-dd/24.)*(1.-smoothstep(.7,1.2,d.y)),nd=max(dot(nn,L),0.);
  archDirect+=vec3(1.,.80,.52)*k*1.45*(.12+.88*nd);
  if(plain)light+=vec3(1.,.80,.52)*k*.42*(.30+.70*nd);
 }
}`;
// Which bulb is nearest to each quarter metre of either side of the street, as a tiny picture. A wall
// looks up its own bulb here, so every awning lights its shopfront however many lamps are nearer.
export const BULB_BINS = 512;
export function bulbTable(bulbs) {
  const out = new Uint8Array(BULB_BINS * 2 * 4);
  for (const row of [0, 1]) {
    const side = bulbs.filter(bulb => bulb[0] > 0 === (row === 1));
    if (!side.length) continue;
    for (let bin = 0; bin < BULB_BINS; bin++) {
      const z = (bin + .5) / 4;
      const near = side.reduce((best, bulb) => Math.abs(bulb[2] - z) < Math.abs(best[2] - z) ? bulb : best);
      out.set([Math.floor(near[2]), Math.round(near[2] % 1 * 255), Math.round(near[1] * 50), Math.round(near.seed * 127) + (near.dim < 1 ? 128 : 0)], (row * BULB_BINS + bin) * 4);
    }
  }
  return out;
}
// For walls, posts, cloth and plain things standing under the awnings, in place of the bulbs in the street's list of nearest lights.
export const bulbLight = `if((architecture||plain)&&street>.001&&abs(surface.x)>4.5){
 vec4 row=texture2D(bulbMap,vec2(surface.z/128.,surface.x>0.?.75:.25))*255.;
 if(row.b>1.){
  bool low=row.a>127.5;float seed=(row.a-(low?128.:0.))/127.,gust=.5+.5*sin(windTime*.23+seed*5.1);
  vec3 bulb=vec3(sign(surface.x)*BULB_X+(sin(windTime*2.1+seed*9.)*.05+.03)*gust,row.b/50.,row.r+row.g/255.+sin(windTime*1.7+seed*4.)*.035*gust);
  vec3 d=surface-bulb;float dd=dot(d,d);
  if(dd<32.){
   vec3 L=-d*inversesqrt(max(dd,.001));
   // The cathedral's hang almost against its white pillars, which would otherwise burn out.
   float k=street*(low?.4:1.)*10.5/(dd+(church>0?3.4:.55))*(1.-dd/32.)*(mode==3?.46:1.-smoothstep(.45,.85,d.y));
   float nd=max(dot(nn,L),0.);if(mode==3)nd=max(nd,-.42*dot(nn,L));
   archDirect+=vec3(1.,.76,.42)*k*1.45*(.12+.88*nd);
   if(plain)light+=vec3(1.,.76,.42)*k*.42*(.30+.70*nd);
   if(agedRoof||oldMetal||raisedLetter)archSpec+=vec3(1.,.76,.42)*k*pow(max(dot(nn,normalize(L+V)),0.),25.)*nd;
  }
 }
}`;
export const bulbShader = `if(mode==24){
 vec3 toEye=normalize(eye-surface);float facing=abs(dot(normalize(n),toEye));
 float on=min(1.,street*1.2);
 vec3 cold=vec3(.09,.10,.11)+vec3(.22)*pow(1.-facing,3.);
 vec3 hot=mix(vec3(1.,.62,.24),vec3(1.,.97,.86),smoothstep(.15,.75,facing));
 vec3 shown=uv.x>.5?mix(cold,hot,on):vec3(.035,.033,.032)+vec3(.20,.13,.06)*on*smoothstep(.55,1.,uv.y);
 gl_FragColor=vec4(shown*vis,1.);return;
}`;

// The room behind a pane, seen by following the eye's ray in through the glass: so the back wall,
// ceiling bulb and furniture slide against the frame as you pass. uv is the place on the window in
// metres from its middle; c.a is the window's own number, with ten added for a television.
export const roomShader = `if(mode==23){
 bool tv=c.a>9.5;float own=fract(c.a*7.31);
 float side=surface.x>0.?1.:-1.;
 vec3 to=normalize(surface-eye);
 vec3 ray=vec3(max(to.x*side,.02),to.y,to.z),from=vec3(0.,uv.y,uv.x);
 vec3 low=vec3(0.,-1.15,-1.5-own*.5),high=vec3(2.1+own*.8,.95,1.4+own*.6);
 vec3 far=mix(low,high,step(0.,ray));
 vec3 steps=(far-from)/(ray+sign(ray+.00001)*.0001);
 float hit=min(steps.x,min(steps.y,steps.z));
 vec3 at=from+ray*hit;
 vec3 lamp=tv?vec3(high.x-.35,-.35,own*1.2-.6):vec3(high.x*.55,.52,own*.8-.4);
 float flick=tv?.62+.20*sin(windTime*3.1+c.a)+.18*sin(windTime*7.3+c.a*2.):1.;
 vec3 shine=tv?vec3(.42,.62,1.):mix(vec3(1.,.66,.32),vec3(1.,.86,.62),own);
 vec3 away=lamp-at;float near=dot(away,away);
 vec3 wall=mix(vec3(.50,.62,.52),vec3(.80,.60,.44),fract(own*3.7));
 bool back=hit==steps.x;
 if(back){
  // A shelf or cupboard, and a calendar, on the far wall.
  float slot=at.z-(own*1.6-.9);
  if(abs(slot)<.42&&at.y<-.05+own*.35)wall*=vec3(.34,.27,.22)*(.8+.4*step(.03,abs(fract(at.y*2.6)-.5)));
  if(abs(at.z-(.75-own))<.15&&abs(at.y-.28)<.2)wall=vec3(.82,.80,.72);
 }else if(hit==steps.y)wall*=ray.y>0.?vec3(1.15):vec3(.45);
 else wall*=.82;
 vec3 room=wall*shine*flick*(.26+2.5/(1.+near*1.3));
 // The bulb, or the screen, itself.
 vec3 toLamp=lamp-from;float passes=length(cross(toLamp,ray));
 room+=shine*flick*(tv?.5*exp(-passes*passes*14.):1.6*exp(-passes*passes*190.)+.30*exp(-passes*passes*12.));
 // Curtains hang inside the glass and glow with the light behind them.
 float drawn=own<.3?.02:.20+.24*own,edge=abs(uv.x)+.025*sin(uv.y*5.+c.a*3.);
 float cloth=smoothstep(drawn,drawn+.02,edge);
 float folds=.72+.28*sin(uv.x*68.+sin(uv.y*3.+c.a)*1.2);
 vec3 dye=mix(vec3(.86,.42,.26),mix(vec3(.80,.72,.50),vec3(.38,.60,.56),step(.66,own)),step(.33,own));
 vec3 lit=dye*shine*flick*folds*(.55+1.05*exp(-dot(uv-vec2(0.,.25),uv-vec2(0.,.25))*2.2));
 room=mix(room,lit,cloth*.94);
 // Dusty glass, thickest in the corners.
 room=room*(.90+.10*texture2D(weatherMap,uv*1.3+own).g)+vec3(.012,.014,.018);
 gl_FragColor=vec4(room/(1.+.16*room)*vis,1.);return;
}`;
