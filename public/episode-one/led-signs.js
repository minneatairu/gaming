// The street's scrolling LED boards, after the ones on late-night food trucks: a slim stainless
// case framed by a border of lights that chases round, with wide, bold capitals set back inside.

// Rows of bulbs: one of border right at the edge, two dark, twelve of lettering, and back out again.
export const LED_ROWS = 18, LED_BORDER = 1, LED_TEXT_ROWS = 12;
// The lettering is stored with blank rows round it, which gives a power-of-two height.
export const LED_ATLAS_ROWS = 16, LED_ATLAS_TOP = 1;
const PAD = 2, SPACING = 2, WORD = 8, GAP = 32;

const GLYPHS = {
  A: `....####....
      ....####....
      ...######...
      ...######...
      ..###..###..
      ..###..###..
      .###....###.
      .###....###.
      ############
      ############
      ###......###
      ###......###`,
  B: `###########.
      ############
      ###......###
      ###......###
      ###......###
      ###########.
      ###########.
      ###......###
      ###......###
      ###......###
      ############
      ###########.`,
  C: `.##########.
      ############
      ###......###
      ###......###
      ###.........
      ###.........
      ###.........
      ###.........
      ###......###
      ###......###
      ############
      .##########.`,
  D: `##########..
      ###########.
      ###.....####
      ###......###
      ###......###
      ###......###
      ###......###
      ###......###
      ###......###
      ###.....####
      ###########.
      ##########..`,
  E: `###########
      ###########
      ###........
      ###........
      ###........
      ##########.
      ##########.
      ###........
      ###........
      ###........
      ###########
      ###########`,
  G: `.##########.
      ############
      ###......###
      ###......###
      ###.........
      ###.........
      ###...######
      ###...######
      ###......###
      ###......###
      ############
      .##########.`,
  H: `###......###
      ###......###
      ###......###
      ###......###
      ###......###
      ############
      ############
      ###......###
      ###......###
      ###......###
      ###......###
      ###......###`,
  I: `###
      ###
      ###
      ###
      ###
      ###
      ###
      ###
      ###
      ###
      ###
      ###`,
  K: `###.....####
      ###....####.
      ###...####..
      ###..####...
      ########....
      #######.....
      #######.....
      ########....
      ###..####...
      ###...####..
      ###....####.
      ###.....####`,
  L: `###........
      ###........
      ###........
      ###........
      ###........
      ###........
      ###........
      ###........
      ###........
      ###........
      ###########
      ###########`,
  N: `###......###
      ####.....###
      #####....###
      ######...###
      #######..###
      ###.###..###
      ###..###.###
      ###..#######
      ###...######
      ###....#####
      ###.....####
      ###......###`,
  O: `.##########.
      ############
      ###......###
      ###......###
      ###......###
      ###......###
      ###......###
      ###......###
      ###......###
      ###......###
      ############
      .##########.`,
  P: `###########.
      ############
      ###......###
      ###......###
      ###......###
      ###......###
      ############
      ###########.
      ###.........
      ###.........
      ###.........
      ###.........`,
  Q: `.##########..
      ############.
      ###......###.
      ###......###.
      ###......###.
      ###......###.
      ###......###.
      ###......###.
      ###..###.###.
      ###...######.
      ############.
      .########.###`,
  R: `###########.
      ############
      ###......###
      ###......###
      ###......###
      ############
      ###########.
      ###..####...
      ###...####..
      ###....####.
      ###.....####
      ###......###`,
  S: `.##########.
      ############
      ###......###
      ###.........
      ####........
      ###########.
      .###########
      ........####
      .........###
      ###......###
      ############
      .##########.`,
  T: `#############
      #############
      .....###.....
      .....###.....
      .....###.....
      .....###.....
      .....###.....
      .....###.....
      .....###.....
      .....###.....
      .....###.....
      .....###.....`,
  U: `###......###
      ###......###
      ###......###
      ###......###
      ###......###
      ###......###
      ###......###
      ###......###
      ###......###
      ###......###
      ############
      .##########.`,
  M: `###.........###
      ####.......####
      #####.....#####
      ######...######
      #######.#######
      ###.#######.###
      ###..#####..###
      ###...###...###
      ###....#....###
      ###.........###
      ###.........###
      ###.........###`,
  W: `###.........###
      ###.........###
      ###.........###
      ###....#....###
      ###...###...###
      ###..#####..###
      ###.#######.###
      #######.#######
      ######...######
      #####.....#####
      ####.......####
      ###.........###`,
  Y: `###.......###
      ####.....####
      .####...####.
      ..####.####..
      ...#######...
      ....#####....
      .....###.....
      .....###.....
      .....###.....
      .....###.....
      .....###.....
      .....###.....`,
  0: `..########..
      .##########.
      ####....####
      ###......###
      ###......###
      ###......###
      ###......###
      ###......###
      ###......###
      ####....####
      .##########.
      ..########..`,
  1: `...###
      .#####
      ######
      ######
      ...###
      ...###
      ...###
      ...###
      ...###
      ...###
      ...###
      ...###`,
  '%': `.#####....###
      #######..###.
      ##...##..###.
      ##...##.###..
      #######.###..
      .#####.###...
      ...###.#####.
      ..###.#######
      ..###.##...##
      .###..##...##
      .###..#######
      ###....#####.`,
  ',': `...
      ...
      ...
      ...
      ...
      ...
      ...
      ...
      ###
      ###
      .##
      ##.`,
  '!': `###
      ###
      ###
      ###
      ###
      ###
      ###
      ###
      ...
      ###
      ###
      ###`,
  '.': `...
      ...
      ...
      ...
      ...
      ...
      ...
      ...
      ...
      ###
      ###
      ###`,
};
const FONT = Object.fromEntries(Object.entries(GLYPHS).map(([ch, art]) => [ch, art.split('\n').map(row => row.trim())]));

// Lays a message out as runs of lit bulbs: [x, row, length, letter number], and the width it repeats at.
export function layoutLedText(message) {
  const runs = [];
  let x = 0, letter = 0;
  for (const ch of message.toUpperCase()) {
    if (ch === ' ') { x += WORD; continue; }
    const glyph = FONT[ch];
    if (!glyph) throw Error('No LED glyph for ' + ch);
    glyph.forEach((row, y) => {
      for (const run of row.matchAll(/#+/g)) runs.push([x + run.index, y + PAD, run[0].length, letter]);
    });
    x += glyph[0].length + SPACING;
    letter++;
  }
  return { runs, period: x + GAP };
}

// The board itself. The border is mounted at the front edge, where nothing can cover it. The
// lettering sits a little way behind it, so it shifts as you pass.
export const ledPanelShader = `
 // Bulbs behind smoked glass, inside the case. Near, each is a hot point; far off they merge.
 vec3 Vm=normalize(eye-surface),Nm=normalize(n);
 if(dot(Nm,Vm)<0.)Nm=-Nm;
 float facing=clamp(dot(Nm,Vm),0.,1.);
 vec2 behind=vec2(dot(Vm,vec3(Nm.z,0.,-Nm.x)),Vm.y)/max(facing,.3)*1.15;
 vec2 q=uv*vec2(tickerInfo.x,${LED_ROWS}.);
 vec2 rim=min(q,vec2(tickerInfo.x,${LED_ROWS}.)-q);
 float inward=min(rim.x,rim.y)-${LED_BORDER}.;
 bool border=inward<0.;
 if(!border)q+=behind;
 vec2 cell=floor(q),within=fract(q)-.5;
 float dist=length(within);
 float power=(1.-blackout)*restrike*clamp(street,0.,1.);
 vec3 led=vec3(0.),soft=vec3(0.),bleed=vec3(0.);
 if(border){
  // Runs of electric blue and green, or two pinks, or home's red, orange and pink, long enough to follow round from across the street.
  float chase=mod(cell.x+cell.y-tickerBorder.x,24.);
  float turn=mod(cell.x+cell.y-tickerBorder.x,48.);bool home=tickerBorder.y>1.5;
  led=home?(turn<24.?vec3(1.,.07,.05):turn<36.?vec3(1.,.42,.05):vec3(1.,.14,.56)):tickerBorder.y>.5?(chase<12.?vec3(1.,.24,.66):vec3(1.,.62,.84)):(chase<12.?vec3(.10,.42,1.):vec3(.10,1.,.46));
  soft=mix(led,tickerBorder.y>.5?vec3(.52,.36,.44):vec3(.20,.42,.52),home?0.:.25);led*=1.15;
 }else{
  float along=q.x-${LED_BORDER}.+tickerInfo.z;
  led=texture2D(image,vec2((floor(mod(along,tickerInfo.w))+.5)/tickerInfo.y,(cell.y-${LED_ATLAS_TOP}.+.5)/${LED_ATLAS_ROWS}.)).rgb;
  float down=clamp((q.y-${LED_ATLAS_TOP}.)/${LED_ATLAS_ROWS}.,.04,.96);
  soft=texture2D(image,vec2(mod(along,tickerInfo.w)/tickerInfo.y,down)).rgb;
  // Light caught in the glass round the lettering.
  for(int i=0;i<4;i++){
   vec2 off=i==0?vec2(2.2,.7):i==1?vec2(-2.2,-.7):i==2?vec2(.7,-2.2):vec2(-.7,2.2);
   bleed+=.25*texture2D(image,vec2(mod(along+off.x,tickerInfo.w)/tickerInfo.y,clamp(down+off.y/${LED_ATLAS_ROWS}.,.03,.97))).rgb;
  }
 }
 // No two bulbs match: some are tired, a few are dead, and each panel of them is a shade its own.
 float bulb=fract(sin(dot(cell,vec2(12.9898,78.233)))*43758.5453);
 float health=(.78+.22*bulb)*(.93+.07*sin(floor(cell.x/32.)*2.7+tickerInfo.w))*(bulb>.992?.06:bulb>.98?.45:1.);
 float projected=renderSize.x*focal.x*.5*.022/max(surfaceDepth,.15);
 float resolved=smoothstep(1.8,4.6,projected*max(.2,facing));
 float lit=max(led.r,max(led.g,led.b));
 float core=1.-smoothstep(.26,.45,dist),glow=exp(-dist*dist*5.);
 // White-hot in the middle, with the colour gathering round the rim of each bulb.
 vec3 hotCore=mix(led*mix(vec3(1.),led,.35),vec3(1.,.99,.97),(1.-smoothstep(.02,.27,dist))*.74*smoothstep(.45,.95,lit));
 vec3 near=(hotCore*core*1.75+led*glow*.75)*health+bleed*.42;
 float strong=smoothstep(.55,1.,max(soft.r,max(soft.g,soft.b)));
 vec3 far=mix(soft,vec3(1.),strong*.24)*1.05+soft*soft*.35+bleed*.24;
 vec3 emit=mix(far,near,resolved)*power*(.98+.02*sin(windTime*23.+surface.z*1.7));
 // Black panel, unlit bulbs just showing, the border's step down to the lettering, and dust on the glass.
 float shade=border?1.:.25+.75*smoothstep(0.,1.6,inward);
 float dust=texture2D(weatherMap,surface.zy*.9+surface.xx*.7).g;
 vec3 board=mix(vec3(.007,.008,.010),vec3(.040,.042,.046),(1.-smoothstep(.22,.36,dist))*resolved)*shade;
 board+=vec3(.030,.029,.026)*smoothstep(.42,.85,dust)*(.35+.65*amb);
 vec3 glassRefl=reflectWorld(reflect(-Vm,Nm))*(.025+.30*pow(1.-facing,3.6))*(.65+.35*refl);
 board+=glassRefl;
 gl_FragColor=vec4(min(board+emit*(.35+.65*shade)/(vec3(1.)+emit*.18),vec3(1.))*vis,1.);return;
`;
