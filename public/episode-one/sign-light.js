// The light the LED signs throw on the street. Each sign is a glowing strip whose colour is worked
// out from the letters showing at that moment, patch by patch along its length.

const mix = (a, b, t) => a + (b - a) * t;
// What the border gives off: blue and green together, the clinic's pinks, or home's red, orange and pink.
const BORDERS = [[.16, .74, 1], [1, .44, .76], [1, .17, .16]], BORDER = BORDERS[0];
/** Which of the three a sign has. */
export const borderOf = spec => spec?.home ? 2 : spec?.pink ? 1 : 0;

// Running totals of the lettering's colour, so the average of any stretch is one subtraction.
export function letterTotals(runs, period, colorOf) {
  const totals = Array.from({ length: period + 1 }, () => [0, 0, 0, 0]);
  for (const [x, , length, letter] of runs) {
    const color = colorOf(letter);
    for (let i = x; i < x + length; i++) { for (let k = 0; k < 3; k++) totals[i + 1][k] += color[k]; totals[i + 1][3]++; }
  }
  for (let i = 1; i <= period; i++) for (let k = 0; k < 4; k++) totals[i][k] += totals[i - 1][k];
  return totals;
}
function stretch(totals, from, count) {
  const period = totals.length - 1, laps = Math.floor(count / period), end = from + count % period;
  return [0, 1, 2, 3].map(k => laps * totals[period][k] + (end <= period
    ? totals[end][k] - totals[from][k]
    : totals[period][k] - totals[from][k] + totals[end - period][k]));
}
// The colour and strength of light from `count` columns of lettering, border included.
export function signGlow(totals, from, count, border = BORDER) {
  const [r, g, b, lit] = stretch(totals, from, Math.max(1, count));
  const fill = Math.min(1, lit / count / 5), color = lit ? [r / lit, g / lit, b / lit] : border;
  const mixed = color.map((value, k) => mix(border[k], value, .35 + .6 * fill));
  // Averaging greys the colours, so put back what the eye would pick out.
  const grey = (mixed[0] + mixed[1] + mixed[2]) / 3;
  const rich = mixed.map(value => Math.max(.02, grey + (value - grey) * 2.1));
  const top = Math.max(...rich);
  return [...rich.map(value => value / top), .5 + .5 * fill];
}

// Eight patches of colour along each sign, a row to a sign, as a picture small enough to send every frame.
export const SIGNS = 6, PATCHES = 8, ROWS = 8;
export function createSignLight(signs, offsetOf) {
  const lit = signs.slice(0, SIGNS), ends = new Float32Array(SIGNS * 4);
  const levels = new Float32Array(PATCHES * ROWS * 4), map = new Uint8Array(levels.length);
  lit.forEach((sign, i) => {
    ends.set([sign.front, (sign.bottom + sign.top) / 2, ...sign.ends], i * 4);
    sign.glow = [1, 1, 1];
  });
  let started = false;
  return {
    ends, map,
    update(seconds, delta) {
      const ease = delta > 0 && started ? 1 - Math.exp(-delta * 7) : 1;
      started = true;
      lit.forEach((sign, i) => {
        const wide = Math.floor(sign.cols / PATCHES), from = offsetOf(sign, seconds);
        sign.glow = [0, 0, 0];
        for (let patch = 0; patch < PATCHES; patch++) {
          // Each patch reaches a little into its neighbours, as light does.
          const now = signGlow(sign.totals, (from + Math.floor((patch - .5) * wide) + sign.period) % sign.period, wide * 2, BORDERS[borderOf(sign.spec)]);
          for (let k = 0; k < 4; k++) {
            const at = (i * PATCHES + patch) * 4 + k;
            levels[at] = mix(levels[at], now[k], ease);
            map[at] = Math.round(Math.min(1, levels[at]) * 255);
            if (k < 3) sign.glow[k] += levels[at] / PATCHES;
          }
        }
      });
    },
  };
}

export const signUniforms = `uniform vec4 signEnds[${SIGNS}];uniform sampler2D signMap;
// What a sign sends to a place: the letters right beside it up close, the whole board from afar.
vec4 signSent(float sign,float along,float dist){return texture2D(signMap,vec2(mix(along,.5,smoothstep(1.,7.,dist)*.7),(sign+.5)/${ROWS}.));}
// The colour of whichever sign is nearest, at a place along it.
vec3 signTint(vec3 at){
 float best=1e5,row=0.,along=.5;
 for(int i=0;i<${SIGNS};i++){
  vec4 e=signEnds[i];float away=abs(at.x-e.x)+abs(at.z-.5*(e.z+e.w));
  if(away<best){best=away;row=float(i);along=clamp((at.z-e.z)/(e.w-e.z),0.,1.);}
 }
 return signSent(row,along,0.).rgb;
}
`;
// Every sign lights whatever is near it, along its whole length: brightest in front and just below.
// The road has pools of its own (mode 6 is the ground), and wires (mode 8) are too thin to take it.
export const signLight = `if(street>.001&&mode!=8&&mode!=6)for(int i=0;i<${SIGNS};i++){
 vec4 e=signEnds[i];
 float along=clamp((surface.z-e.z)/(e.w-e.z),0.,1.);
 vec3 d=surface-vec3(e.x-sign(e.x)*.10,e.y,mix(e.z,e.w,along));float dd=dot(d,d);
 if(dd>49.)continue;
 vec4 sent=signSent(float(i),along,sqrt(dd));
 float inv=inversesqrt(max(dd,.001)),ahead=-sign(e.x)*d.x*inv,fade=1.-dd/49.;
 float k=min(street,1.)*sent.a*clamp(abs(e.w-e.z)*.28,.3,1.)*13./(dd+1.2)*fade*fade*(.42+.58*smoothstep(-.55,.45,ahead));
 // The cathedral's hangs right against its red porch, which must stay red.
 if(church>0)k*=.45;
 vec3 L=-d*inv,B=normalize(L+V),tc=sent.rgb;
 float nd=max(dot(nn,L),0.),nh=max(dot(nn,B),0.);
 light+=tc*k*.40;
 if(architecture||cargo){
  if(mode==3)nd=max(nd,-.42*dot(nn,L));
  archDirect+=tc*k*1.5*(.10+.90*nd);
  if(agedRoof||oldMetal||raisedLetter)archSpec+=tc*k*pow(nh,20.)*nd;
 }
 if(paint||canvas){paintDirect+=tc*k*1.7*(.12+.88*nd);enamelSpec+=tc*k*nd*pow(nh,24.)*.8;}
 if(glass||metal||mode==4)spec+=tc*k*2.*pow(nh,30.)*nd;
}`;
