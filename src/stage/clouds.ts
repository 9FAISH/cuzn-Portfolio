import * as THREE from 'three'
import { C } from '../palette'

/**
 * One continuous sky, not a set of cloud pictures. Every pixel sends a ray through a single field of
 * water vapour: a rolling sea of cloud the visitor glides over, sinks into and falls out of, and a
 * lower bank that the desk floats in. The wind moves the whole field together.
 *
 *   noise   two small tiling 3D textures, made on the graphics card at start-up (nothing to download)
 *   march   low resolution, a slightly different sample position every frame
 *   settle  frames gather into a picture four times as detailed, following the camera and the wind
 *   compose drawn over the scene, passing in front of or behind the ribbon correctly
 */
const QUAD = 'out vec2 uv0; void main(){ uv0 = position.xy*.5+.5; gl_Position = vec4(position.xy,0.,1.); }'

/** units a second, along x and z */
const WIND = [0.42, 0.16]

const NOISE = /* glsl */ `
precision highp float; precision highp int;
in vec2 uv0; out vec4 o; uniform float uZ; uniform int uKind;
vec3 h3(ivec3 p){ uvec3 q = uvec3(p)*uvec3(1597334673u,3812015801u,2798796415u); uint n = q.x^q.y^q.z; uvec3 r = n*uvec3(1597334673u,3812015801u,2798796415u); r ^= r>>16; r *= 2246822519u; r ^= r>>13; return vec3(r)/4294967295.; }
ivec3 wrap(ivec3 p, int n){ return ((p % n) + n) % n; }
float worley(vec3 p, int n){ p *= float(n); ivec3 i = ivec3(floor(p)); vec3 f = fract(p); float d = 1.;
  for(int x=-1;x<2;x++) for(int y=-1;y<2;y++) for(int z=-1;z<2;z++){ ivec3 k = ivec3(x,y,z); vec3 q = vec3(k) + h3(wrap(i+k,n)) - f; d = min(d, dot(q,q)); } return 1. - sqrt(d); }
float perlin(vec3 p, int n){ p *= float(n); ivec3 i = ivec3(floor(p)); vec3 f = fract(p), u = f*f*f*(f*(f*6.-15.)+10.); float s = 0.;
  for(int k=0;k<8;k++){ ivec3 c = ivec3(k&1,(k>>1)&1,k>>2); vec3 g = h3(wrap(i+c,n)+77)*2.-1., w = mix(1.-u,u,vec3(c)); s += dot(g, f-vec3(c))*w.x*w.y*w.z; } return s; }
void main(){ vec3 p = vec3(uv0, uZ); float v;
  if(uKind==0){
    float pf = perlin(p,4)*1.0 + perlin(p,8)*.5 + perlin(p,16)*.25; pf = clamp(pf*.62+.5,0.,1.);
    float w = worley(p,4)*.58 + worley(p,8)*.28 + worley(p,16)*.14;
    v = clamp(mix(w, 1., pf) - (1.-w)*(1.-pf)*.35, 0., 1.);           // rounded heads carried on a drifting base
    v = clamp((v-.42)/.56, 0., 1.);
  } else v = worley(p,3)*.55 + worley(p,6)*.30 + worley(p,12)*.15;
  o = vec4(v,0.,0.,1.); }`

const MARCH = /* glsl */ `
precision highp float; precision highp sampler3D;
in vec2 uv0; layout(location=0) out vec4 oAll; layout(location=1) out vec4 oFront; layout(location=2) out vec4 oDepth;
uniform sampler3D uShape, uDetail; uniform sampler2D uThread; uniform mat4 uCam; uniform vec2 uTan, uJit, uPx; uniform float uTime, uSeed, uMist, uPart;
const vec3 SUN = normalize(vec3(-.50,.52,-.70));
const float FAR = 420.;

float field(vec3 p, float t, bool fine){
  vec3 wind = vec3(uTime*WINDX, 0., uTime*WINDZ);
  float d;
  if(p.y > 12.){                                                       // the sea of cloud
    vec3 q = p - wind;
    float w = texture(uShape, vec3(q.xz/390. + .13, .37)).r, w2 = texture(uShape, vec3(q.zx/151. + .41, .71)).r;
    float swell = clamp(w*.72 + w2*.42, 0., 1.);
    float away = smoothstep(30., 130., length(p.xz - vec2(0.,34.)));
    float top = mix(31., 43.5, smoothstep(.30,.78,swell)) + away*smoothstep(.50,.84,swell)*30.;
    float h = clamp((p.y-21.5)/(top-21.5), 0., 1.);
    if(p.y > top) return 0.;
    float prof = smoothstep(0.,.14,h)*(1.-smoothstep(.35,1.,h)*.62)*mix(.80,1.04,smoothstep(.28,.62,swell));
    float over = 1.-smoothstep(16.,46.,length(p.xz - vec2(0.,6.)));        // above the desk the base is torn open: you fall out between the pieces
    prof *= mix(1., smoothstep(0.,.52,h)*.97, over);
    float s = texture(uShape, q*vec3(1.,1.18,1.)/47.).r*.72 + mix(texture(uShape, q.zyx/21.3 + .37).r, .5, smoothstep(60.,150.,t))*.28; // small heads melt together far away, or they would sparkle
    d = s - (1. - prof*.80) - uPart*over*.9;                             // and it thins away as you arrive
  } else {                                                             // the bank the desk floats in
    if(uMist < .01) return 0.;
    vec3 q = p - wind*.55;
    float e = length(p.xz*vec2(1./23.,1./17.5) + vec2(0.,.05));
    float top = mix(-3., 5.1, smoothstep(.46,.84,e));
    float h = (top - p.y)/3.6;
    if(h < 0.) return 0.;
    float s = texture(uShape, q*vec3(1.,1.15,1.)/33.).r*.7 + texture(uShape, q.zyx/15.1 + .2).r*.3;
    d = (s - (1.02 - .90*smoothstep(0.,1.,h)))*uMist*smoothstep(.52,.70,e);
  }
  if(d <= 0.) return 0.;
  if(!fine) return clamp((d-.05)*6., 0., 1.);
  {
    float lod = 1. - smoothstep(38., 105., t);                          // far heads need no crumbs
    vec3 q = p - wind*1.25 + vec3(0.,-uTime*.10,0.);
    float n1 = 1.-smoothstep(30.,95.,t), n2 = 1.-smoothstep(9.,38.,t);                 // finer billows the closer you are
    float k = texture(uDetail, q/11.3).r*.52 + mix(.5, texture(uDetail, q.yzx/4.7).r, n1)*.30 + mix(.5, texture(uDetail, q.zxy/1.9).r, n2)*.18; k = clamp((k-.30)*1.9, 0., 1.);
    d -= mix(.5, 1.-k, mix(.15,1.,lod))*.40*mix(.55,1.,lod)*(1.-smoothstep(.10,.50,d));
  }
  return clamp(d*mix(11., 3.2, smoothstep(30.,130.,t)), 0., 1.);
}
float hg(float c, float g){ float k = 1.+g*g-2.*g*c; return (1.-g*g)/(k*sqrt(k)); }

void main(){
  vec2 ndc = (uv0 + uJit)*2.-1.;
  vec3 v = vec3(ndc*uTan, -1.), dir = normalize((uCam*vec4(v,0.)).xyz), org = uCam[3].xyz; float vz = 1./length(v);
  // how far away is the ribbon here? look a little around too, so its edges never fringe
  float rb = 1e5; for(int i=0;i<13;i++){ float a = float(i)*2.4, r = i==0 ? 0. : 1.3+.22*float(i); float z = texture(uThread, uv0 + vec2(cos(a),sin(a))*r*uPx).r; if(z < 390.){ rb = z/vz; break; } }
  float dither = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056,.00583715))) + uSeed);

  // the two layers, nearest first
  vec4 span[2]; vec2 A = vec2(21.4, 72.), B = vec2(-15., 5.2);
  for(int i=0;i<2;i++){ vec2 s = i==0 ? A : B; float y = abs(dir.y) < 1e-4 ? 1e-4 : dir.y; vec2 t = (s - org.y)/y; if(t.x > t.y) t = t.yx; span[i] = vec4(max(t.x,.3), min(t.y,FAR), 0., 0.); }
  if(org.y < 12.) { vec4 z = span[0]; span[0] = span[1]; span[1] = z; }
  // the desk is solid
  float ground = 1e5; if(dir.y < 0.){ float t = -org.y/dir.y; vec2 g = org.xz + dir.xz*t; if(length(g*vec2(1./24.,1./19.) + vec2(0.,.05)) < .80) ground = t; }

  float c = dot(dir, SUN), phase = mix(hg(c,.62), hg(c,-.18), .55), glow = pow(max(c,0.),5.);
  vec3 col = vec3(0.), fcol = vec3(0.); float T = 1., fT = 1., zsum = 0., zw = 0.; bool passed = false;
  for(int k=0;k<2;k++){
    if(k == (org.y < 12. ? 1 : 0) && org.y < 21. && dir.y < 0.) continue;
    float a = span[k].x, b = min(span[k].y, ground); if(b <= a || T < .02) continue;
    // long strides through clear air, short ones inside a cloud; both grow with distance
    float t = a + dither*(FINE + GROW*a), leap = 0.; int clear = 3;
    for(int i=0;i<STEPS;i++){
      if(t >= b) break;
      if(!passed && t > rb){ passed = true; fcol = col; fT = T; }
      float dt = FINE + GROW*t; vec3 p = org + dir*t; float d = field(p, t, true);
      if(d <= .002){ clear++; leap = clear > 3 ? dt*1.6 : 0.; t += dt + leap; continue; }
      if(leap > 0.){ t -= leap; leap = 0.; clear = 1; continue; }         // a stride went past the edge: go back and take it slowly
      clear = 0;
      d *= smoothstep(.4, 5., t);                                       // the lens is never pressed against a cloud
      float od = 0., s = .9, q = 0.; for(int m=0;m<LIGHT;m++){ q += s; od += field(p + SUN*q, t + 60., false)*s; s *= 1.75; }
      float tau = od*.62;
      float lit = .62*exp(-tau) + .27*exp(-tau*.28) + .11*exp(-tau*.06);
      float powder = 1.-exp(-(d*2.5+tau*1.4)), sunny = lit*mix(.70+.30*powder, 1., .35+.65*max(c,0.))*(.82+.30*phase);
      float hi = p.y > 12. ? smoothstep(20.,41.,p.y) : smoothstep(-8.,4.,p.y), open = exp(-d*1.6);
      vec3 shade = mix(vec3(.850,.700,.765), vec3(.625,.735,.890), clamp(hi*.95+open*.15,0.,1.));
      vec3 light = mix(vec3(1.,.985,.968), vec3(1.,.925,.865), glow);
      vec3 e = mix(shade, light, smoothstep(-.06, .80, sunny));
      e = mix(e, vec3(.990,.970,.972), .80*exp(-t/16.));                 // light scattered all around you inside the cloud
      float air = 1.-exp(-max(t-50.,0.)/290.);
      e = mix(e, mix(vec3(.905,.900,.945), vec3(1.,.935,.905), glow), air*.80);
      float al = 1.-exp(-d*dt*2.1); al *= 1.-smoothstep(FAR*.55, FAR, t);
      col += T*al*e; zsum += T*al*t; zw += T*al; T *= 1.-al;
      if(T < .02) break;
      t += dt;
    }
  }
  if(!passed){ fcol = col; fT = T; }
  float A0 = 1.-T; if(T < .02){ col /= A0; A0 = 1.; if(!passed){ fcol = col; fT = 0.; } }
  oAll = vec4(col, A0); oFront = passed ? vec4(fcol, 1.-fT) : oAll; oDepth = vec4(zw > .001 ? zsum/zw : 120.);
}`

const SETTLE = /* glsl */ `
precision highp float; in vec2 uv0; layout(location=0) out vec4 oAll; layout(location=1) out vec4 oFront;
uniform sampler2D uAll, uFront, uDepth, uThread, uOldAll, uOldFront; uniform mat4 uCam, uPrev; uniform vec2 uTan, uPx, uJit; uniform vec3 uBlow; uniform float uKeep, uStill;
// every frame looks through slightly different points; each point adds its detail to the larger picture kept here
vec4 merge(sampler2D now, sampler2D old, vec2 near, vec2 at, float conf, float keep, float far){
  vec4 c = texture(now, near), m = c, m2 = c*c;
  for(int x=-1;x<2;x++) for(int y=-1;y<2;y++) if(x!=0||y!=0){ vec4 s = texture(now, near+vec2(x,y)*uPx); m += s; m2 += s*s; }
  m /= 9.; vec4 sd = sqrt(max(m2/9.-m*m, 0.))*mix(1.5, 3.2, uStill) + mix(.008, .03, uStill); 
  vec4 h = texture(old, at)-m, o = abs(h)/sd; h = m + h/max(1., max(max(o.r,o.g),max(o.b,o.a))); // pulled in as a whole: colour and cover must stay a pair, or edges go dark
  c = mix(texture(now, uv0-uJit), c, keep*(1.-far*.7)*uStill); c = mix(c, m, mix(mix(.5, SOFT, uStill), .75, far));
  return mix(c, h, keep*(1.-(1.-keep)*(conf*1.7-.7))); }
void main(){
  vec2 near = (floor((uv0-uJit)/uPx)+.5)*uPx, off = (uv0-uJit-near)/uPx; float conf = exp(-3.2*dot(off,off));
  vec2 e = uPx*1.5; float z = (texture(uDepth,uv0+e).r + texture(uDepth,uv0-e).r + texture(uDepth,uv0+vec2(e.x,-e.y)).r + texture(uDepth,uv0+vec2(-e.x,e.y)).r)*.25;
  vec3 w = (uCam*vec4(normalize(vec3((uv0*2.-1.)*uTan,-1.))*z,1.)).xyz; w -= uBlow*(w.y > 12. ? 1. : .55); // the cloud was a little upwind a moment ago
  vec4 q = uPrev*vec4(w,1.); vec2 at = q.xy/q.w*.5+.5;
  float keep = q.w > 0. && all(greaterThan(at,vec2(0.))) && all(lessThan(at,vec2(1.))) ? uKeep : 0.;
  float far = smoothstep(45.,110.,z);
  oAll = merge(uAll,uOldAll,near,at,conf,keep,far);
  vec2 r = uPx*2.5; float ribbon = min(min(texture(uThread,uv0).r, min(texture(uThread,uv0+r).r, texture(uThread,uv0-r).r)), min(texture(uThread,uv0+vec2(r.x,-r.y)).r, texture(uThread,uv0+vec2(-r.x,r.y)).r));
  oFront = ribbon < 390. ? merge(uFront,uOldFront,near,at,conf,keep,far) : oAll; }`

const COPY = 'precision highp float; in vec2 uv0; layout(location=0) out vec4 a; layout(location=1) out vec4 b; uniform sampler2D uA, uB; void main(){ a = texture(uA,uv0); b = texture(uB,uv0); }'

const COMPOSE = /* glsl */ `
precision highp float; in vec2 uv0; out vec4 o; uniform sampler2D uAll, uFront, uThread; uniform float uFade; uniform vec2 uPx;
void main(){ bool r = texelFetch(uThread, ivec2(gl_FragCoord.xy), 0).r < 390.; o = (r ? texture(uFront,uv0) : texture(uAll,uv0))*uFade;
  o.rgb += (fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))-.5)/255.*o.a; }`

const SKY = /* glsl */ `
varying vec3 vDir; uniform vec3 uTop,uMid,uLow,uSun;
void main(){
  vec3 d = normalize(vDir); float h = d.y;
  vec3 c = mix(uMid, uTop, smoothstep(.02,.60,h));
  c = mix(c, uLow, smoothstep(.16,-.04,h));
  float s = max(dot(d, normalize(vec3(-.50,.40,-1.))),0.);
  c = mix(c, uSun, pow(s,6.)*.46 + pow(s,60.)*.42);
  gl_FragColor = vec4(c,1.);
  #include <colorspace_fragment>
}`

const target = (count: number) => { const t = new THREE.WebGLRenderTarget(4, 4, { count, type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }); return t }

export class Clouds {
  group = new THREE.Group()
  private sky: THREE.Mesh
  private thread = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })
  private threadScene = new THREE.Scene()
  private passScene = new THREE.Scene(); private passCam = new THREE.Camera(); private quad: THREE.Mesh
  private marched = target(3); /** the picture on show: finer than what one frame can march */ private kept = [target(2), target(2)]; private flip = 0; private then = 0; private seen = new THREE.Vector3()
  private march: THREE.ShaderMaterial; private settle: THREE.ShaderMaterial; private copy: THREE.ShaderMaterial; private compose: THREE.ShaderMaterial; private sheet: THREE.Mesh
  private shape?: THREE.WebGL3DRenderTarget; private detail?: THREE.WebGL3DRenderTarget
  private prev = new THREE.Matrix4(); private frame = 0; private age = 0
  private budget: number; private res = new THREE.Vector2()

  /** the clock starts when the sky is first seen, so it opens exactly like the still picture shown while it loads */
  private born = -1

  constructor(private small: boolean, pixels: number) {
    const col = (h: string) => new THREE.Color(h), u = (v: unknown) => ({ value: v })
    this.budget = pixels
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uTop: u(col('#6FAFD4')), uMid: u(col(C.sky)), uLow: u(col('#F8E2E3')), uSun: u(col('#FFF3E6')) },
      vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: SKY,
    }))
    this.sky.renderOrder = -10; this.group.add(this.sky)
    const pass = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, defines = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: QUAD, fragmentShader, uniforms, defines, depthTest: false, depthWrite: false })
    const cam = u(new THREE.Matrix4()), tan = u(new THREE.Vector2()), px = u(new THREE.Vector2()), jit = u(new THREE.Vector2())
    this.march = pass(MARCH, { uShape: u(null), uDetail: u(null), uThread: u(this.thread.texture), uCam: cam, uTan: tan, uJit: jit, uPx: px, uTime: u(0), uSeed: u(0), uMist: u(1), uPart: u(0) }, { STEPS: small ? 110 : 150, FINE: small ? '.42' : '.36', GROW: small ? '.025' : '.018', LIGHT: small ? 4 : 5, WINDX: WIND[0].toFixed(3), WINDZ: WIND[1].toFixed(3) })
    this.settle = pass(SETTLE, { uAll: u(this.marched.textures[0]), uFront: u(this.marched.textures[1]), uDepth: u(this.marched.textures[2]), uThread: u(this.thread.texture), uBlow: u(new THREE.Vector3()), uStill: u(1), uJit: jit, uOldAll: u(null), uOldFront: u(null), uCam: cam, uPrev: u(this.prev), uTan: tan, uPx: px, uKeep: u(0) }, { SOFT: small ? '.16' : '.12' })
    this.copy = pass(COPY, { uA: u(null), uB: u(null) })
    this.compose = pass(COMPOSE, { uAll: u(null), uFront: u(null), uThread: u(this.thread.texture), uFade: u(1), uPx: px })
    Object.assign(this.compose, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation })
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
    this.quad = new THREE.Mesh(g, this.march); this.quad.frustumCulled = false; this.passScene.add(this.quad)
    this.sheet = new THREE.Mesh(g, this.compose); this.sheet.frustumCulled = false; this.sheet.renderOrder = 100; this.group.add(this.sheet)
  }

  /** the ribbon's distance from the lens, so it can thread through the vapour */
  setThread(m: THREE.Mesh) {
    const t = new THREE.Mesh(m.geometry, new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'varying float d; void main(){ vec4 v = modelViewMatrix*vec4(position,1.); d = -v.z; gl_Position = projectionMatrix*v; }', fragmentShader: 'varying float d; void main(){ gl_FragColor = vec4(d,0.,0.,1.); }' }))
    t.frustumCulled = false; this.threadScene.add(t); this.threadScene.background = new THREE.Color().setRGB(400, 0, 0, THREE.LinearSRGBColorSpace)
  }

  private draw(r: THREE.WebGLRenderer, m: THREE.Material, to: THREE.WebGLRenderTarget | null, layer = 0) { this.quad.material = m; r.setRenderTarget(to, layer); r.render(this.passScene, this.passCam) }

  private makeNoise(r: THREE.WebGLRenderer) {
    const m = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: QUAD, fragmentShader: NOISE, uniforms: { uZ: { value: 0 }, uKind: { value: 0 } }, depthTest: false, depthWrite: false })
    const cube = (n: number, kind: number) => {
      const t = new THREE.WebGL3DRenderTarget(n, n, n, { format: THREE.RedFormat, type: THREE.UnsignedByteType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping })
      t.texture.wrapR = THREE.RepeatWrapping; m.uniforms.uKind.value = kind
      for (let i = 0; i < n; i++) { m.uniforms.uZ.value = (i + 0.5) / n; this.draw(r, m, t, i) }
      return t
    }
    this.shape = cube(this.small ? 96 : 128, 0); this.detail = cube(this.small ? 32 : 48, 1); m.dispose()
    this.march.uniforms.uShape.value = this.shape.texture; this.march.uniforms.uDetail.value = this.detail.texture
  }

  /** shaders compile in the background before the page is shown */
  async prepare(r: THREE.WebGLRenderer) {
    for (const m of [this.march, this.settle, this.copy]) { this.quad.material = m; await r.compileAsync(this.passScene, this.passCam).catch(() => {}) }
    if (!this.shape) this.makeNoise(r)
  }

  /**
   * Time the real thing once, before anyone sees it, and settle on a picture size this graphics chip can
   * draw comfortably. Better than starting too big and shrinking in front of the visitor.
   */
  measure(r: THREE.WebGLRenderer, cam: THREE.PerspectiveCamera) {
    const gl = r.getContext() as WebGL2RenderingContext, px = new Float32Array(4)
    const cost = () => { this.before(r, cam, false); r.setRenderTarget(this.marched); gl.readBuffer(gl.COLOR_ATTACHMENT0); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.FLOAT, px); r.setRenderTarget(null) } // reading one pixel back waits for the chip to finish
    this.frame = 1; cost()
    const t = performance.now(); cost(); cost(); cost(); const ms = (performance.now() - t) / 3
    if (ms > 11) this.budget = Math.max(60_000, (this.budget * 11) / ms)
    this.frame = 0; this.age = 0
    return ms
  }

  /** a slower device draws a softer sky, never a stuttering one; false once there is nothing left to give */
  ease() { if (this.budget < 60_000) return false; this.budget *= 0.7; return true }
  unease() { this.budget /= 0.7 }
  restart() { this.born = -1 }
  /** another view is about to be drawn unseen: remember this one */
  freeze() { return [this.born, this.age, this.then] as const }
  thaw([born, age, then]: readonly [number, number, number]) { this.born = born; this.age = age; this.then = then }
  get size() { return [this.marched.width, this.marched.height, this.kept[0].width, this.kept[0].height] }

  /** change the picture size and carry what has been gathered so far across, so nothing flickers */
  private refit(r: THREE.WebGLRenderer, w: number, h: number, W: number, H: number) {
    const old = this.kept[this.flip], same = Math.abs(old.width / old.height - W / H) < 0.02
    this.marched.setSize(w, h); if (old.width === W && old.height === H) return
    if (!same || !this.age) { this.kept.forEach((t) => t.setSize(W, H)); this.age = 0; return }
    const next = [target(2), target(2)]; next.forEach((t) => t.setSize(W, H))
    this.copy.uniforms.uA.value = old.textures[0]; this.copy.uniforms.uB.value = old.textures[1]; this.draw(r, this.copy, next[this.flip])
    this.kept.forEach((t) => t.dispose()); this.kept = next
  }

  update(time: number, cam: THREE.Vector3, mist: number, part: number) {
    this.march.uniforms.uPart.value = part; if (this.born < 0) this.born = time; time = Math.max(0, time - this.born)
    this.sky.position.copy(cam); this.march.uniforms.uTime.value = time; this.march.uniforms.uMist.value = mist
    this.sheet.visible = part < 1 || mist > 0.01; this.compose.uniforms.uFade.value = part < 1 ? 1 : Math.min(1, mist * 4) // once the desk fills the view there is no sky to pay for
  }

  before(r: THREE.WebGLRenderer, cam: THREE.PerspectiveCamera, still: boolean) {
    if (!this.sheet.visible) { this.age = 0; return }
    const shadows = r.shadowMap.needsUpdate; r.shadowMap.needsUpdate = false
    if (!this.shape) this.makeNoise(r)
    r.getDrawingBufferSize(this.res); const { x: W, y: H } = this.res, k = Math.min(1, Math.sqrt(this.budget / (W * H))), w = Math.max(2, Math.round(W * k)), h = Math.max(2, Math.round(H * k))
    if (this.thread.width !== W || this.thread.height !== H) this.thread.setSize(W, H)
    const big = Math.min(W / w, 2), kw = Math.round(w * big), kh = Math.round(h * big)
    if (this.marched.width !== w || this.marched.height !== h || this.kept[0].width !== kw || this.kept[0].height !== kh) this.refit(r, w, h, kw, kh)
    r.setRenderTarget(this.thread); r.render(this.threadScene, cam)
    const m = this.march.uniforms, s = this.settle.uniforms, t = Math.tan((cam.fov * Math.PI) / 360)
    m.uCam.value.copy(cam.matrixWorld); m.uTan.value.set(t * cam.aspect, t); m.uPx.value.set(1 / w, 1 / h)
    const time = m.uTime.value as number, dt = Math.min(Math.max(time - this.then, 0), 0.2); this.then = time
    s.uBlow.value.set(WIND[0] * dt, 0, WIND[1] * dt)
    s.uStill.value = 1 - Math.min(1, this.seen.distanceTo(cam.position) * 5); this.seen.copy(cam.position)
    // the first picture, and a still one, is averaged on the spot
    for (let n = still || !this.frame ? 14 : 1, i = 0; i < n; i++) {
      this.frame++; const f = this.frame % 1024, hal = (b: number) => { let v = 0, q = 1, a = (f % 16) + 1; while (a) { q /= b; v += q * (a % b); a = Math.floor(a / b) } return v - 0.5 }
      m.uSeed.value = (f * 0.61803399) % 1; m.uJit.value.set(hal(2) / w, hal(3) / h)
      this.draw(r, this.march, this.marched)
      const old = this.kept[this.flip], now = this.kept[1 - this.flip]
      s.uOldAll.value = old.textures[0]; s.uOldFront.value = old.textures[1]; s.uKeep.value = Math.min(0.88 + 0.06 * s.uStill.value, this.age / (this.age + 1)); this.age++
      if (i) { this.prev.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); s.uBlow.value.set(0, 0, 0) }
      this.draw(r, this.settle, now); this.flip = 1 - this.flip
    }
    this.prev.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
    const out = this.kept[this.flip]; this.compose.uniforms.uAll.value = out.textures[0]; this.compose.uniforms.uFront.value = out.textures[1]
    r.setRenderTarget(null); r.shadowMap.needsUpdate = shadows
  }
}
