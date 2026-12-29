// The studio of the film, live: a real page on steel cables over a wet floor, taken apart while you scroll.
// Everything it shows is also said in the text beside it, so nobody needs it.

import {
  AdditiveBlending,
  BackSide,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  type ColorRepresentation,
  CubicBezierCurve3,
  CylinderGeometry,
  type Curve,
  DirectionalLight,
  DoubleSide,
  Group,
  HalfFloatType,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NoToneMapping,
  type Object3D,
  OrthographicCamera,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Points,
  QuadraticBezierCurve3,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import facts from './sheets/facts.json';

const W = 1280;
const H = facts.height;
/** One pixel of the page in metres. The page is 1.6 m wide and hangs half a metre above the floor. */
const K = 1.6 / W;
const TOP = 0.46 + H * K;
const X = (x: number) => (x - W / 2) * K;
const Y = (y: number) => TOP - y * K;
const TINT = { aesthetic: '#4f9dff', flow: '#ffad33', access: '#ff5545', persona: '#3ddc84' };

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (k: number) => k * k * k * (k * (k * 6 - 15) + 10);
const ramp = (x: number, a: number, b: number) => ease(clamp((x - a) / (b - a)));

// ---- where the camera is and what is switched on. w: how many pixels of the page fit across the free part of the window.
const REST = { x: 640, y: H / 2, w: 1900, yaw: 0, pitch: 2, z: 0, apart: 0, blue: 0, links: 0, xray: 0, path: 0, ring: 0, light: 1 };
type Look = typeof REST;
const LOOKS: Record<string, Partial<Look>> = {
  hero: { yaw: -37, pitch: 7, w: 2250, y: 640, z: 0.42, apart: 0.7 },
  film: { yaw: -8, pitch: 4, w: 5200, y: 700, light: 0.25 },
  layers: { yaw: -46, pitch: 9, w: 2500, y: 590, z: 0.62, apart: 1 },
  aesthetic: { yaw: 14, pitch: 2, w: 1500, x: 480, y: 420, blue: 1 },
  flow: { yaw: -24, pitch: 3, w: 2500, x: 960, y: 640, z: 0.2, links: 1 },
  accessibility: { yaw: 16, pitch: 2, w: 1900, y: 560, xray: 1 },
  persona: { yaw: -15, pitch: 4, w: 1950, y: 590, path: 1 },
  compare: { yaw: 9, pitch: 1, w: 1080, x: 390, y: 320, ring: 1 },
  end: { yaw: 24, pitch: 5, w: 3600, y: 760, light: 0.6 },
};
const look = (name: string): Look => ({ ...REST, ...LOOKS[name] });

// ---- shaders, the ones of the film
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const FLAT = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const SDF = 'float box(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}';
const u = <T>(value: T) => ({ value });

interface SheetUniforms {
  map: { value: Texture };
  op: { value: number };
  light: { value: number };
  win: { value: Vector4 };
  inA: { value: number };
  outA: { value: number };
}
/** A picture as large as the page, with a window in it: `inA` inside the window, `outA` outside. */
function sheet(map: Texture): Mesh<PlaneGeometry, ShaderMaterial> & { u: SheetUniforms } {
  const uniforms = { map: u(map), op: u(0), light: u(1), win: u(new Vector4(0, 0, 1, 1)), inA: u(1), outA: u(1) };
  const m = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    vertexShader: VS,
    fragmentShader: `uniform sampler2D map;uniform float op,light,inA,outA;uniform vec4 win;varying vec2 u;${SDF}
    void main(){vec2 p=vec2(u.x*${W}.,(1.-u.y)*${H}.);float k=1.-smoothstep(-5.,5.,box(p-win.xy,win.zw,8.));vec4 c=texture2D(map,u);gl_FragColor=vec4(pow(c.rgb,vec3(.96))*light,c.a*op*mix(outA,inA,k));}`,
  });
  const mesh = Object.assign(new Mesh(new PlaneGeometry(W * K, H * K), m), { u: uniforms });
  mesh.position.set(0, Y(H / 2), 0);
  return mesh;
}
interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
/** A line of light around a place on the page. */
function outline(colour: string) {
  const uniforms = { size: u(new Vector2(1, 1)), op: u(0), wide: u(3), round: u(10), tint: u(new Color(colour)) };
  const mesh = new Mesh(
    new PlaneGeometry(1, 1),
    new ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      side: DoubleSide,
      vertexShader: VS,
      fragmentShader: `uniform vec2 size;uniform float op,wide,round;uniform vec3 tint;varying vec2 u;${SDF}
      void main(){vec2 p=(u-.5)*(size+60.);float d=abs(box(p,size*.5,min(round,min(size.x,size.y)*.5)));float a=1.-smoothstep(wide*.5-.7,wide*.5+.7,d);gl_FragColor=vec4(tint*1.1,(a+exp(-d*d/90.)*.25*(1.-a))*op);}`,
    }),
  );
  const put = (r: Box, op: number, pad = 7, round = 10, z = 0.01) => {
    mesh.visible = op > 0.003;
    uniforms.size.value.set(r.w + pad * 2, r.h + pad * 2);
    uniforms.op.value = op;
    uniforms.round.value = round;
    mesh.scale.set((r.w + pad * 2 + 60) * K, (r.h + pad * 2 + 60) * K, 1);
    mesh.position.set(X(r.x + r.w / 2), Y(r.y + r.h / 2), z);
  };
  return { mesh, put };
}
/** Threads that are drawn as far as `grow` says. */
function strands(parts: { curve: Curve<Vector3>; from: number; to: number; seg: number }[], radius: number, colour: string, glow: number) {
  const list = parts.map(({ curve, from, to, seg }) => {
    const g = new TubeGeometry(curve, seg, radius, 6);
    const at = g.getAttribute('uv');
    const along = new Float32Array(at.count);
    for (let i = 0; i < at.count; i++) along[i] = mix(from, to, at.getX(i));
    g.setAttribute('along', new BufferAttribute(along, 1));
    return g;
  });
  const uniforms = { grow: u(0), op: u(0), glow: u(glow), tint: u(new Color(colour)) };
  const mesh = new Mesh(
    mergeGeometries(list),
    new ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader:
        'attribute float along;varying float a;varying vec3 n;void main(){a=along;n=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'uniform float grow,op,glow;uniform vec3 tint;varying float a;varying vec3 n;void main(){if(a>grow)discard;float tip=smoothstep(grow-.04,grow,a)*step(grow,.999);gl_FragColor=vec4(tint*(glow*(.45+.55*max(0.,n.z))+tip*2.),op);}',
    }),
  );
  mesh.frustumCulled = false;
  return { mesh, u: uniforms };
}
/** Words in the studio, drawn on a canvas. */
function label(words: string, h: number, ink: string, font: string) {
  const c = document.createElement('canvas');
  const x = c.getContext('2d')!;
  x.font = `80px ${font}`;
  c.width = Math.ceil(x.measureText(words).width) + 8;
  c.height = 112;
  x.font = `80px ${font}`;
  x.fillStyle = ink;
  x.textBaseline = 'middle';
  x.fillText(words, 4, 58);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  const w = (h * c.width) / c.height;
  const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
  m.geometry.translate(w / 2, 0, 0);
  return m;
}
const metal = (color: ColorRepresentation, roughness = 0.34) => new MeshStandardMaterial({ color, roughness, metalness: 0.85 });
const lamp = (color: string, power: number) => new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power) });
const block = (w: number, h: number, d: number, m: Material, r = 0.008) =>
  new Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), m);
const rod = (r: number, h: number, m: Material) => new Mesh(new CylinderGeometry(r, r, h, 24), m);
const at = <T extends Object3D>(o: T, x: number, y: number, z: number, rx = 0) => {
  o.position.set(x, y, z);
  o.rotation.x = rx;
  return o;
};

async function build() {
  const root = new Group();
  const loader = new TextureLoader();
  const NAMES = ['ground', 'pictures', 'words', 'links', 'names'] as const;
  const maps = await Promise.all(
    ['whole', 'blue', ...NAMES].map(async (n) => {
      const t = await loader.loadAsync(`sheets/${n}.webp`);
      t.colorSpace = SRGBColorSpace;
      t.anisotropy = 16;
      return t;
    }),
  );
  await Promise.all(['80px "Routed Gothic Wide"', '80px "Atkinson Hyperlegible Mono Variable"'].map((f) => document.fonts.load(f)));
  const [whole, blue, ...layers] = maps.map(sheet) as [ReturnType<typeof sheet>, ReturnType<typeof sheet>, ...ReturnType<typeof sheet>[]];
  const [body, steel, dark] = [metal('#262b33', 0.38), metal('#b4bcc6', 0.26), metal('#0c0e11', 0.5)];
  const mid = Y(H / 2);
  const tall = H * K;

  root.add(at(block(1.64, tall + 0.04, 0.03, dark, 0.006), 0, mid, -0.03));
  [whole, blue, ...layers].forEach((m, i) => {
    m.renderOrder = 10 + i;
    root.add(m);
  });
  // Every sheet hangs in a clear plate with a bright edge.
  const plates = [TINT.persona, TINT.aesthetic, '#e8f0ff', TINT.flow, TINT.access].map((tint, n) => {
    const g = new Group();
    const colour = n === 0 ? '#cfe2ff' : tint;
    const glass = new MeshBasicMaterial({ color: '#8fb4e0', transparent: true, opacity: 0, depthWrite: false, side: DoubleSide });
    const edge = new MeshBasicMaterial({ color: new Color(colour).multiplyScalar(1.15), transparent: true, opacity: 0, depthWrite: false });
    g.add(at(new Mesh(new PlaneGeometry(1.6, tall), glass), 0, mid, 0));
    for (const s of [-1, 1]) {
      g.add(
        at(new Mesh(new BoxGeometry(0.005, tall, 0.012), edge), s * 0.8, mid, 0),
        at(new Mesh(new BoxGeometry(1.6, 0.005, 0.012), edge), 0, mid + (s * tall) / 2, 0),
      );
      g.add(at(rod(0.0022, 2.4, edge as unknown as Material), s * 0.62, TOP + 1.2, 0));
    }
    root.add(g);
    return (z: number, k: number) => {
      g.position.z = z;
      g.visible = k > 0.003;
      glass.opacity = 0.035 * k;
      edge.opacity = 0.9 * k;
    };
  });
  for (const s of [-1, 1]) {
    root.add(at(rod(0.006, 2.6, steel), s * 0.62, TOP + 1.3, -0.03), at(block(0.1, 0.07, 0.05, steel), s * 0.62, TOP + 0.02, -0.03));
    root.add(at(rod(0.02, 4.7, steel), s * 1.06, 2.35, -0.09), at(rod(0.085, 0.05, body), s * 1.06, 0.025, -0.09));
  }

  // Aesthetic: a measuring bar that leaves blue light behind.
  const bar = new Group();
  bar.add(at(block(2.26, 0.085, 0.075, body), 0, 0.06, 0.1), at(block(1.72, 0.012, 0.02, lamp(TINT.aesthetic, 3), 0.004), 0, 0.011, 0.1));
  for (const s of [-1, 1]) bar.add(at(block(0.13, 0.17, 0.2, body, 0.02), s * 1.06, 0.06, 0));
  const ticks = Array.from({ length: 65 }, (_, i) =>
    new BoxGeometry(0.0022, i % 8 ? 0.014 : 0.028, 0.001).translate(-0.8 + i * 0.025, 0.045 + (i % 8 ? 0 : 0.007), 0.1385),
  );
  bar.add(
    new Mesh(mergeGeometries(ticks), new MeshBasicMaterial({ color: '#dfe6ee' })),
    at(label('AESTHETIC', 0.036, '#dfe6ee', '"Routed Gothic Wide"'), -0.79, 0.084, 0.1395),
  );
  root.add(bar);

  // Flow: a thread from every "Read more" to the address behind it.
  const more = facts.links.filter((l) => l.text === 'Read more');
  const [TX, TZ] = [1.35, 0.55];
  const ends = more.map((l, i) => {
    const y = Y(430 + i * 210);
    const words = label(l.to, 0.1, '#ffcf87', '"Atkinson Hyperlegible Mono Variable"');
    root.add(at(words, TX + 0.05, y, TZ));
    words.renderOrder = 31;
    const dot = at(new Mesh(new SphereGeometry(0.016, 20, 14), lamp(TINT.flow, 1.6)), TX, y, TZ);
    root.add(dot);
    return { words, dot, y };
  });
  const threads = strands(
    more.map((l, i) => {
      const a = new Vector3(X(l.x + l.w), Y(l.y + l.h / 2), 0.02);
      const b = new Vector3(TX, ends[i]!.y, TZ);
      return {
        curve: new CubicBezierCurve3(a, a.clone().add(new Vector3(0.2, 0, 0.5)), b.clone().add(new Vector3(-0.6, 0, 0.1)), b),
        from: i * 0.2,
        to: i * 0.2 + 0.6,
        seg: 48,
      };
    }),
    0.0042,
    TINT.flow,
    1,
  );
  threads.mesh.renderOrder = 30;
  root.add(threads.mesh);
  const froms = more.map(() => outline(TINT.flow));

  // Accessibility: a frame that switches the picture off.
  const frame = new Group();
  for (const s of [-1, 1]) {
    frame.add(at(block(1.94, 0.06, 0.06, body), 0, s * 0.29, 0), at(block(0.06, 0.52, 0.06, body), s * 0.94, 0, 0));
    frame.add(
      at(block(1.82, 0.008, 0.014, lamp(TINT.access, 3), 0.003), 0, s * 0.256, 0.02),
      at(block(0.008, 0.51, 0.014, lamp(TINT.access, 3), 0.003), s * 0.906, 0, 0.02),
    );
  }
  frame.add(at(label('ACCESSIBILITY', 0.036, '#dfe6ee', '"Routed Gothic Wide"'), -0.86, 0.29, 0.0315));
  root.add(frame);

  // Persona: a ring that goes the way of the Tab key.
  const mids = facts.stops.map((s) => new Vector3(X(s.x + s.w / 2), Y(s.y + s.h / 2), 0.02));
  const path = strands(
    mids.slice(1).map((b, i) => {
      const a = mids[i]!;
      const m = a.clone().lerp(b, 0.5);
      m.z += 0.05 + a.distanceTo(b) * 0.32;
      return { curve: new QuadraticBezierCurve3(a, m, b), from: i / (mids.length - 1), to: (i + 1) / (mids.length - 1), seg: 20 };
    }),
    0.0042,
    '#3ddc84',
    1,
  );
  path.mesh.renderOrder = 30;
  root.add(path.mesh);
  const ring = new Group();
  ring.add(
    new Mesh(new TorusGeometry(0.17, 0.016, 20, 90), body),
    new Mesh(new TorusGeometry(0.152, 0.0045, 10, 90), lamp(TINT.persona, 2.6)),
    at(block(0.05, 0.05, 0.045, body, 0.01), 0.19, 0, 0),
  );
  root.add(ring);
  const here = outline('#3ddc84');
  const marks = [outline('#ff5545'), outline('#3ddc84')] as const;
  for (const o of [...froms, here, ...marks]) {
    o.mesh.renderOrder = 40;
    root.add(o.mesh);
  }
  return { root, whole, blue, layers, plates, bar, threads, ends, froms, frame, path, ring, here, marks, mids };
}

export async function open(canvas: HTMLCanvasElement, calm: MediaQueryList): Promise<void> {
  const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false });
  renderer.toneMapping = NoToneMapping;
  renderer.autoClear = false;
  const B = await build();
  const scene = new Scene();
  scene.add(B.root);
  const camera = new PerspectiveCamera(30, 1, 0.05, 80);
  const key = new DirectionalLight('#dbe6ff', 2);
  key.position.set(-2, 8, 6);
  const rims = [-1, 1].map((s) => {
    const l = new DirectionalLight('#9fc0ff', 2.6);
    l.position.set(s * 8, 4, -5);
    return l;
  });
  const page = new PointLight('#fff', 1.6, 0, 2);
  page.position.set(0, Y(H / 2), 0.7);
  scene.add(key, ...rims, page);
  const haze = new Mesh(
    new SphereGeometry(50, 32, 20),
    new ShaderMaterial({
      side: BackSide,
      depthWrite: false,
      vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:
        'varying vec3 p;void main(){float d=distance(p,normalize(vec3(0.,.10,-1.)));gl_FragColor=vec4(vec3(.020,.029,.046)*exp(-d*d*2.2)+vec3(.0030,.0038,.0056),1.);}',
    }),
  );
  haze.renderOrder = -10;
  scene.add(haze);
  // Dust in the light of the page.
  const N = 260;
  const spots = new Float32Array(N * 3).map((_, i) => (i % 3 === 1 ? Math.random() * 3.2 : (Math.random() - 0.5) * (i % 3 ? 5 : 6)));
  const cloud = new BufferGeometry().setAttribute('position', new BufferAttribute(spots, 3));
  const dustU = { t: u(0), size: u(1), k: u(1) };
  const dust = new Points(
    cloud,
    new ShaderMaterial({
      uniforms: dustU,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      vertexShader:
        'uniform float t,size;varying float a;void main(){vec3 p=position;p.y=mod(p.y+t*.018*(1.+fract(p.x*7.)),3.2);p.x+=.09*sin(t*.21+p.z*5.);vec4 m=modelViewMatrix*vec4(p,1.);a=exp(-dot(p.xz,p.xz)*.22)*(.4+.6*fract(p.z*13.));gl_PointSize=size*(1.2+1.8*fract(p.x*31.))/-m.z;gl_Position=projectionMatrix*m;}',
      fragmentShader:
        'uniform float k;varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(.55,.68,.9)*a*k*.42*smoothstep(.5,.1,d),1.);}',
    }),
  );
  dust.frustumCulled = false;
  scene.add(dust);

  // The floor is wet: it shows the studio upside down, sharper where the page is near it.
  const floorU = { mirror: u<Texture | null>(null), res: u(new Vector2(1, 1)) };
  const floor = new Mesh(
    new PlaneGeometry(80, 80),
    new ShaderMaterial({
      uniforms: floorU,
      transparent: true,
      vertexShader: 'varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
      fragmentShader: `uniform sampler2D mirror;uniform vec2 res;varying vec3 p;float h(vec2 c){return fract(sin(dot(c,vec2(12.9898,78.233)))*43758.5453);}
      void main(){vec2 s=gl_FragCoord.xy/res;float far=length(p-cameraPosition),spread=.030/max(far,.5)*(1.+2.6*smoothstep(0.,2.4,abs(p.z)));float turn=h(gl_FragCoord.xy)*6.283;vec3 c=vec3(0.);
      for(int i=0;i<14;i++){float f=float(i),r=sqrt((f+.5)/14.);vec2 o=vec2(cos(f*2.4+turn),sin(f*2.4+turn)*2.6)*r*spread;c+=min(texture2D(mirror,s+o).rgb,vec3(2.));}
      vec3 v=normalize(cameraPosition-p);float f=.10+.5*pow(1.-max(v.y,0.),4.);float edge=1.-smoothstep(5.,24.,length(p.xz));gl_FragColor=vec4(c/14.*f+vec3(.0030,.0038,.0056),edge);}`,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.renderOrder = -5;
  scene.add(floor);

  // ---- from light to picture: what is very bright glows, then a film curve, a darker edge and a little grain
  const quad = new Mesh(new PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const wall = new Scene();
  wall.add(quad);
  const flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const pass = (m: ShaderMaterial, to: WebGLRenderTarget | null) => {
    quad.material = m as never;
    renderer.setRenderTarget(to);
    renderer.render(wall, flat);
  };
  const target = (samples = 0, depth = false) => new WebGLRenderTarget(4, 4, { type: HalfFloatType, depthBuffer: depth, samples });
  const [main, mirror, glow1, glow2] = [target(4, true), target(0, true), target(), target()] as const;
  const blurU = { t: u<Texture | null>(null), d: u(new Vector2()), cut: u(0) };
  const blur = new ShaderMaterial({
    uniforms: blurU,
    vertexShader: FLAT,
    depthTest: false,
    fragmentShader:
      'uniform sampler2D t;uniform vec2 d;uniform float cut;varying vec2 u;void main(){vec3 s=vec3(0.);float w=0.;for(int i=-9;i<=9;i++){float k=exp(-float(i*i)/28.);s+=max(texture2D(t,u+d*float(i)).rgb-cut,0.)*k;w+=k;}gl_FragColor=vec4(s/w,1.);}',
  });
  const showU = { t: u<Texture | null>(main.texture), b: u<Texture | null>(glow2.texture), seed: u(0), aspect: u(1.6), side: u(new Vector2()) };
  const show = new ShaderMaterial({
    uniforms: showU,
    vertexShader: FLAT,
    depthTest: false,
    fragmentShader: `uniform sampler2D t,b;uniform float seed,aspect;uniform vec2 side;varying vec2 u;vec3 s(vec3 c){return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}vec3 film(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
    float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+seed)*43758.5453);}
    void main(){vec3 c=texture2D(t,u).rgb+texture2D(b,u).rgb*.55;vec2 q=(u-.5)*vec2(aspect,1.);c*=1.-.25*smoothstep(.35,1.05,length(q));c=s(film(c*.95));c*=mix(1.,.1+.9*smoothstep(.3,.54,u.x),side.x)*mix(1.,.12+.88*smoothstep(.3,.55,u.y),side.y);c+=(h(gl_FragCoord.xy)-.5)*.012;gl_FragColor=vec4(c,1.);}`,
  });

  // ---- size
  let sharp = Math.min(devicePixelRatio, 1.75);
  const size = () => {
    const [w, h] = [innerWidth, innerHeight];
    renderer.setPixelRatio(sharp);
    renderer.setSize(w, h, false);
    const [pw, ph] = [Math.max(4, Math.round(w * sharp)), Math.max(4, Math.round(h * sharp))];
    main.setSize(pw, ph);
    mirror.setSize(pw >> 1, ph >> 1);
    glow1.setSize(pw >> 2, ph >> 2);
    glow2.setSize(pw >> 2, ph >> 2);
    floorU.res.value.set(pw, ph);
    dustU.size.value = 5.5 * sharp;
    showU.aspect.value = w / h;
    camera.aspect = w / h;
  };
  size();

  // ---- what stands where at one moment
  const [eye, aim, right, up] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(0, 1, 0)];
  const pointer = [0, 0];
  const tilt = [0, 0];
  function place(l: Look, near: number, t: number, middle: boolean): void {
    const wide = middle || innerWidth > 1000;
    // Wide windows: the page stands to the right of the words. Tall ones: above them.
    const fov = wide ? 32 : 34;
    camera.fov = wide
      ? (2 * Math.atan(Math.tan((fov * Math.PI) / 360) / camera.aspect) * 180) / Math.PI
      : (2 * Math.atan(Math.tan((fov * Math.PI) / 360) / Math.min(camera.aspect, 1.25)) * 180) / Math.PI;
    const across = Math.tan((camera.fov * Math.PI) / 360) * camera.aspect;
    const w = Math.max(l.w, wide ? 0 : 1500 * l.ring) * K * (middle ? 1.24 : wide ? 1.5 : 0.98);
    const dist = Math.max(w / 2 / across, (l.w * 0.62 * K) / 2 / Math.tan((camera.fov * Math.PI) / 360));
    const [yaw, pitch] = [((l.yaw + tilt[0]! + Math.sin(t * 0.4) * 0.5) * Math.PI) / 180, ((l.pitch + tilt[1]!) * Math.PI) / 180];
    aim.set(X(l.x), Y(l.y), l.z);
    right.set(Math.cos(yaw), 0, -Math.sin(yaw));
    aim.addScaledVector(right, wide && !middle ? -0.2 * across * 2 * dist : 0);
    aim.y -= wide
      ? 0
      : (l.light === 1 && !l.blue && !l.links && !l.xray && !l.path && !l.ring ? 0.17 : 0.25 + 0.05 * l.ring) *
        2 *
        dist *
        Math.tan((camera.fov * Math.PI) / 360);
    eye
      .set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch))
      .multiplyScalar(dist)
      .add(aim);
    eye.y = Math.max(0.15, eye.y);
    camera.position.copy(eye);
    camera.up.copy(up);
    camera.lookAt(aim);
    camera.updateProjectionMatrix();

    const split = clamp(l.apart * 6);
    const lit = 1.35 * l.light;
    B.whole.u.op.value = 1 - split;
    B.whole.u.light.value = lit * (1 - 0.35 * l.links);
    B.whole.u.inA.value = 1;
    B.layers.forEach((s, i) => {
      const z = 0.003 + i * 0.001 + i * 0.31 * l.apart;
      s.position.z = z;
      s.u.op.value = split;
      s.u.light.value = [1.5, 1.05, 1.15, 1.35, 1.25][i]! * l.light;
      s.u.inA.value = s.u.outA.value = 1;
      B.plates[i]!(z, i ? split : Math.max(split, 0.6 * l.light));
    });
    if (l.links > 0) B.layers[3]!.u.op.value = Math.max(split, l.links * 0.9);
    // Aesthetic
    const down = mix(-90, 560, ramp(near, 0.02, 0.6));
    B.bar.visible = l.blue > 0.01;
    B.bar.position.set(0, Y(down) + (1 - l.blue) * 0.9, 0);
    B.blue.position.z = 0.002;
    B.blue.u.op.value = l.blue;
    B.blue.u.light.value = 1.35;
    B.blue.u.win.value.set(W / 2, down - 2000, W, 2000);
    B.blue.u.outA.value = 0;
    // Flow
    const grow = ramp(near, 0.05, 0.75);
    B.threads.u.op.value = l.links;
    B.threads.u.grow.value = grow;
    B.threads.mesh.visible = l.links > 0.003;
    const more = facts.links.filter((x) => x.text === 'Read more');
    B.froms.forEach((o, i) => {
      o.put(more[i]!, l.links * ramp(near, i * 0.12, i * 0.12 + 0.12));
    });
    B.ends.forEach(({ words, dot }, i) => {
      const k = l.links * clamp((grow - (i * 0.2 + 0.57)) * 20);
      words.visible = dot.visible = k > 0.003;
      (words.material as MeshBasicMaterial).opacity = k;
      dot.scale.setScalar(Math.max(k, 0.001));
    });
    // Accessibility: the frame comes down, and where it has been only the names are left.
    const pass = mix(-260, H + 330, ramp(near, 0, 0.8));
    const off = pass - 60;
    B.frame.visible = l.xray > 0.01 && pass < H + 320;
    B.frame.position.set(0, Y(pass - 200) + (1 - l.xray) * 0.9, 0.13);
    if (l.xray > 0.003) {
      const names = B.layers[4]!.u;
      names.op.value = Math.max(split, l.xray);
      names.win.value.set(W / 2, off - 2000, W, 2000);
      names.outA.value = split;
      B.whole.u.win.value.set(W / 2, off - 2000, W, 2000);
      B.whole.u.inA.value = 1 - l.xray;
    }
    // Persona
    const walk = ramp(near, 0.02, 0.85) * (B.mids.length - 1);
    const n = Math.min(B.mids.length - 1, Math.floor(walk + 0.001));
    const part = ease(clamp((walk - n) * 1.5));
    B.path.mesh.visible = l.path > 0.003;
    B.path.u.op.value = l.path;
    B.path.u.grow.value = (n + part) / (B.mids.length - 1);
    const [a, b] = [B.mids[n]!, B.mids[Math.min(n + 1, B.mids.length - 1)]!];
    B.ring.visible = l.path > 0.01;
    B.ring.position.lerpVectors(a, b, part);
    B.ring.position.z = 0.1 + Math.sin(Math.PI * part) * a.distanceTo(b) * 0.2 + (1 - l.path) * 0.8;
    B.ring.scale.setScalar(Math.max(l.path, 0.01));
    B.here.put(facts.stops[part > 0.5 ? Math.min(n + 1, B.mids.length - 1) : n]!, l.path * 0.9, 5);
    // Two of them, about the same words
    const grey = { x: 72, y: 287, w: 530, h: 62 };
    B.marks[0].put(grey, l.ring * ramp(near, 0, 0.2), 8, 12, 0.012);
    B.marks[1].put(grey, l.ring * ramp(near, 0.3, 0.5), 20, 20, 0.014);
    page.intensity = 1.8 * l.light * (1 - split * 0.5) * (1 - l.xray * 0.7);
    page.color.set(l.blue > 0.4 ? '#9cc4ff' : '#ffffff');
  }

  // ---- the way through it, from the places of the sections
  const hero = document.querySelector<HTMLElement>('.hero')!;
  const film = document.querySelector<HTMLElement>('.film')!;
  const beats = Array.from(document.querySelectorAll<HTMLElement>('.beat'));
  const after = document.querySelector<HTMLElement>('#wall')!;
  /** Scenes with the scroll positions between which they stand still. */
  function plan() {
    const top = (e: HTMLElement) => e.getBoundingClientRect().top + scrollY;
    const v = innerHeight;
    const list = [
      { l: look('hero'), a: 0, b: v * 0.12 },
      { l: look('film'), a: top(film) - v * 0.3, b: top(film) + film.offsetHeight - v * 0.75 },
      ...beats.map((e) => ({ l: look(e.dataset.look!), a: top(e) - v * 0.12, b: Math.max(top(e), top(e) + e.offsetHeight - v * 0.95) })),
    ];
    list.push({ l: look('end'), a: top(after) - v * 0.35, b: top(after) + v });
    void hero;
    return list;
  }
  let scenes = plan();
  function moment(y: number): [Look, number] {
    let i = 0;
    while (i < scenes.length - 1 && y >= scenes[i + 1]!.a) i++;
    const [s, n] = [scenes[i]!, scenes[i + 1]];
    const near = clamp((y - s.a) / Math.max(1, s.b - s.a));
    // The page comes apart while you scroll, not before.
    const whole = n && n === scenes[2];
    if (!n || y <= s.b) return [i === 2 ? { ...s.l, apart: s.l.apart * ramp(near, 0, 0.6) } : s.l, near];
    const k = ramp(y, s.b, n.a);
    const l = { ...s.l };
    for (const key of Object.keys(l) as (keyof Look)[]) l[key] = mix(s.l[key], n.l[key], k);
    if (whole) l.apart = 0;
    // One instrument leaves before the next one comes.
    for (const key of ['blue', 'links', 'xray', 'path', 'ring'] as const) l[key] = s.l[key] * (1 - clamp(k * 2.6)) + n.l[key] * clamp(k * 2.6 - 1.6);
    return [l, k > 0.5 ? 0 : 1];
  }

  let [y, last, slow, born] = [scrollY, performance.now(), 0, performance.now()];
  function frame(now: number, still?: { l: Look; near: number }): void {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    y += (scrollY - y) * (1 - Math.exp(-dt * 7));
    let [l, near] = still ? [still.l, still.near] : moment(y);
    if (!still) {
      // It comes apart once by itself.
      const g = ramp((now - born) / 1000, 0.6, 3.1);
      if (g < 1 && y < innerHeight * 0.5) l = { ...l, apart: l.apart * g, yaw: mix(-12, l.yaw, g), light: l.light * clamp((now - born) / 900) };
      for (const i of [0, 1]) tilt[i]! += (pointer[i]! - tilt[i]!) * (1 - Math.exp(-dt * 4));
    }
    place(l, near, still ? 0 : now / 1000, Boolean(still));
    showU.side.value.set(still || innerWidth <= 1000 ? 0 : 1, still || innerWidth > 1000 ? 0 : 1);
    dustU.t.value = now / 1000;
    dustU.k.value = l.light;
    // The studio upside down, small
    floor.visible = dust.visible = false;
    haze.visible = false;
    B.root.scale.y = -1;
    renderer.setClearColor(0, 1);
    renderer.setRenderTarget(mirror);
    renderer.clear();
    renderer.render(scene, camera);
    B.root.scale.y = 1;
    floor.visible = dust.visible = haze.visible = true;
    floorU.mirror.value = mirror.texture;
    renderer.setRenderTarget(main);
    renderer.clear();
    renderer.render(scene, camera);
    blurU.t.value = main.texture;
    blurU.cut.value = 1.42;
    blurU.d.value.set(1.6 / glow1.width, 0);
    pass(blur, glow1);
    blurU.t.value = glow1.texture;
    blurU.cut.value = 0;
    blurU.d.value.set(0, 1.6 / glow1.height);
    pass(blur, glow2);
    showU.seed.value = (now % 977) * 0.13;
    pass(show, null);
  }

  document.documentElement.classList.add('live');
  canvas.hidden = false;
  scenes = plan();
  const measure = () => {
    size();
    scenes = plan();
  };
  addEventListener('resize', measure);
  new ResizeObserver(() => {
    scenes = plan();
  }).observe(document.body);
  addEventListener('pointermove', (e) => {
    pointer[0] = (e.clientX / innerWidth - 0.5) * 6;
    pointer[1] = (0.5 - e.clientY / innerHeight) * 2.5;
  });
  const end = () => scenes.at(-1)!.a + innerHeight * 0.4;
  const movie = film.querySelector('video')!;
  /** The film gets the graphics card to itself while it plays. */
  const showing = () => {
    const r = movie.getBoundingClientRect();
    return !movie.paused && r.bottom > innerHeight * 0.3 && r.top < innerHeight * 0.7;
  };
  let tired = false;
  const loop = (now: number) => {
    if (tired || calm.matches || renderer.getContext().isContextLost()) {
      canvas.hidden = true;
      document.documentElement.classList.remove('live');
      return;
    }
    if (scrollY < end() && canvas.clientWidth > 0 && !showing()) {
      const dt = now - last;
      frame(now);
      // Too much for this graphics card: fewer pixels. If that does not help, the pictures take over.
      // A frame that takes a fifth of a second counts for many. A long pause is only a tab that was away.
      slow = dt > 34 && dt < 3000 ? slow + (dt > 200 ? 12 : 1) : Math.max(0, slow - 1);
      if (slow > 45) {
        slow = 0;
        if (sharp > 0.8) {
          sharp = Math.max(0.75, sharp * 0.72);
          measure();
        } else tired = true;
      }
    } else last = now;
    requestAnimationFrame(loop);
  };
  born = last = performance.now();
  requestAnimationFrame(loop);
  // For scripts/site-stills.mjs, which photographs it.
  Object.assign(canvas, { still: (name: string, near: number) => frame(performance.now(), { l: look(name), near }) });
}
