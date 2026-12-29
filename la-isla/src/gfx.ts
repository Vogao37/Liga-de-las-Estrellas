/** Motor gráfico adaptado de Gaviota (three r128 → módulos): cielo, nubes, niebla, lluvia, agua y materiales. */
import * as THREE from 'three';

const V3 = (x: number, y: number, z: number) => ({ value: new THREE.Vector3(x, y, z) });
/** Uniformes compartidos por todos los materiales: el clima y la hora se cambian una sola vez. */
export const SU = {
  uSunDir: V3(0, 1, 0), uSunT: V3(1, 1, 1), uSunHi: V3(1, 1, 1), uNightC: V3(.002, .004, .01), uMoonDir: V3(0, -1, 0), uAmb: V3(1, 1, 1),
  uTime: { value: 0 }, uVista: { value: 480 }, uDay: { value: 1 }, uCov: { value: .45 }, uWet: { value: 0 }, uHaze: { value: 1 }, uLit: { value: 0 },
  uWind: { value: new THREE.Vector2(.004, .002) }, uNoise: { value: null as THREE.Texture | null }, uNrm: { value: null as THREE.Texture | null },
  uMat: { value: null as THREE.DataArrayTexture | null },
};
/** Capas de tex/materiales.webp. En la GPU: R luz · GB relieve · A altura. */
export const MAT = { ladrillo: 0, silleria: 1, estuco: 2, hormigon: 3, cubierta: 4, losas: 5, asfalto: 6, hierba: 7, teja: 8, adoquin: 9, corteza: 10 };

export const COMUN = /* glsl */`
#ifndef COMUN_ISLA
#define COMUN_ISLA
uniform vec3 uSunDir,uSunT,uSunHi,uNightC,uAmb,uMoonDir;
uniform float uVista,uTime,uDay,uCov,uWet,uHaze,uLit;
uniform vec2 uWind;uniform sampler2D uNoise;
float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 skyCol(vec3 d){
  float h=max(d.y,0.),mu=dot(d,uSunDir);vec3 b=vec3(.055,.128,.31);float od=1./(h+.045);
  vec3 ins=1.-exp(-b*od*.92);float low=exp(-h*5.);
  vec3 sl=mix(uSunHi,uSunT,clamp(low*(.55+.45*mu),0.,1.));
  vec3 c=sl*ins*(.62+.3*mu*mu);
  float g=.76,hg=(1.-g*g)/pow(max(1.+g*g-2.*g*mu,.02),1.5);
  c+=uSunT*hg*.035*uHaze*(1.-exp(-od*.35));
  c=mix(c,vec3(dot(c,vec3(.3,.5,.2)))*vec3(.95,1.,1.06),clamp((uCov-.55)*2.6,0.,.92));
  return c+uNightC*(.35+4.6*exp(-h*8.));
}
float cloudN(vec2 p){vec2 w=uWind*uTime;
  return texture2D(uNoise,(p+w)*.055).r*.56+texture2D(uNoise,(p+w*1.4)*.171).g*.27+texture2D(uNoise,(p+w*1.9)*.47).b*.12+texture2D(uNoise,(p+w*2.6)*1.31).a*.05;}
float cloudD(vec2 p){return smoothstep(.98-uCov,.98-uCov+.26,cloudN(p));}
#endif
`;
/* La niebla toma el color del cielo. En three actual se aplica antes del mapa de tonos, por eso va en opaque_fragment. */
const NIEBLA = /* glsl */`
#ifdef USE_FOG
{ float fD=length(vFogP);vec3 fd=vFogP/max(fD,.001);float fk=vFogP.y/fogFar;
  float fi=exp(-max(cameraPosition.y,0.)/fogFar)*(abs(fk)<.01?1.:(1.-exp(-fk))/fk);float fF=1.-exp(-fD*fogNear*fi);
  fF=max(fF,smoothstep(.72,1.,fD/uVista));
  gl_FragColor.rgb=mix(gl_FragColor.rgb,skyCol(normalize(vec3(fd.x,max(fd.y,.012),fd.z))),clamp(fF,0.,1.)); }
#endif
`;
const C = THREE.ShaderChunk as Record<string, string>;
C.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogP;\n#endif';
C.fog_vertex = '#ifdef USE_FOG\n vFogP=(vec4(mvPosition.xyz,0.)*viewMatrix).xyz;\n#endif';
C.fog_pars_fragment = '#ifdef USE_FOG\n uniform vec3 fogColor;uniform float fogNear;uniform float fogFar;varying vec3 vFogP;\n#endif\n' + COMUN;
C.fog_fragment = '';
C.opaque_fragment += '\n' + NIEBLA;

export interface Parche {
  clave: string; normal?: boolean; uniformes?: Record<string, THREE.IUniform>;
  varsV?: string; varsF?: string; vert?: string; color?: string; luz?: string; cambiaV?: [string, string][]; cambiaF?: [string, string][];
}
/** Añade a un material de three los uniformes comunes y los trozos de shader indicados. */
export function parche<M extends THREE.Material>(m: M, o: Parche): M {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, SU, o.uniformes ?? {});
    let v = 'varying vec3 vWP;\n' + (o.normal ? 'varying vec3 vWN;\n' : '') + COMUN + (o.varsV ?? '') + s.vertexShader, f = s.fragmentShader;
    v = v.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (o.vert ?? ''));
    v = v.replace('#include <project_vertex>', `#include <project_vertex>
      {vec4 gw=vec4(transformed,1.);
      #ifdef USE_INSTANCING
      gw=instanceMatrix*gw;
      #endif
      vWP=(modelMatrix*gw).xyz;}
      ${o.normal ? `{vec3 gn=objectNormal;
      #ifdef USE_INSTANCING
      gn=mat3(instanceMatrix)*gn;
      #endif
      vWN=normalize(mat3(modelMatrix)*gn+vec3(0.,1e-5,0.));}` : ''}`);
    f = 'varying vec3 vWP;\n' + (o.normal ? 'varying vec3 vWN;\n' : '') + COMUN + (o.varsF ?? '') + f;
    f = f.replace('#include <color_fragment>', '#include <color_fragment>\n' + (o.color ?? ''));
    if (o.luz) f = f.replace('#include <opaque_fragment>', o.luz + '\n#include <opaque_fragment>');
    for (const [a, b] of o.cambiaV ?? []) v = v.replace(a, b);
    for (const [a, b] of o.cambiaF ?? []) f = f.replace(a, b);
    s.vertexShader = v; s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'isla-' + o.clave; return m;
}

/** Ruido de valor (4 canales) y su mapa de normales, para nubes, agua y manchas. */
function ruido() {
  const N = 256, d = new Uint8Array(N * N * 4); let s = 7; const az = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let c = 0; c < 4; c++) {
    const H = new Float32Array(N * N); let amp = 1;
    for (let P = c === 3 ? 32 : 4; P <= 128; P *= 2) {
      const L = new Float32Array(P * P); for (let i = 0; i < L.length; i++) L[i] = az();
      for (let y = 0; y < N; y++) {
        const fy = y / N * P, y0 = fy | 0, ty = fy - y0, sy = ty * ty * (3 - 2 * ty), y1 = (y0 + 1) % P;
        for (let x = 0; x < N; x++) {
          const fx = x / N * P, x0 = fx | 0, tx = fx - x0, sx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % P;
          const a = L[y0 * P + x0], b = L[y0 * P + x1], q = L[y1 * P + x0], e = L[y1 * P + x1];
          H[y * N + x] += amp * (a + (b - a) * sx + (q - a) * sy + (a - b - q + e) * sx * sy);
        }
      }
      amp *= .52;
    }
    let mn = 9, mx = -9; for (const v of H) { if (v < mn) mn = v; if (v > mx) mx = v; }
    for (let i = 0; i < H.length; i++) d[i * 4 + c] = (H[i] - mn) / (mx - mn) * 255;
  }
  const n = new Uint8Array(N * N * 4), h = (x: number, y: number) => { const i = ((y + N) % N * N + (x + N) % N) * 4; return d[i] * .7 + d[i + 1] * .5 + d[i + 3] * .25; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4, dx = (h(x + 1, y) - h(x - 1, y)) * .09, dy = (h(x, y + 1) - h(x, y - 1)) * .09, l = 1 / Math.hypot(dx, dy, 1);
    n[i] = 128 - dx * l * 127; n[i + 1] = 128 - dy * l * 127; n[i + 2] = 128 + l * 127; n[i + 3] = d[i + 3];
  }
  const tex = (q: Uint8Array<ArrayBuffer>) => { const t = new THREE.DataTexture(q, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; };
  return [tex(d), tex(n)];
}

export async function imagen(url: string) {
  const r = await fetch(url); if (!r.ok) throw new Error('No se pudo descargar ' + url);
  return createImageBitmap(await r.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
}
export async function textura(url: string) {
  const t = new THREE.Texture(await imagen(url)); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; return t;
}
/** Prepara el ruido y los materiales (relieve calculado a partir de la altura). */
export async function prepararGfx() {
  [SU.uNoise.value, SU.uNrm.value] = ruido();
  const im = await imagen('tex/materiales.webp'), N = 512, K = Math.round(im.width / N), lz = document.createElement('canvas'); lz.width = im.width; lz.height = im.height;
  const x = lz.getContext('2d', { willReadFrequently: true })!; x.translate(0, im.height); x.scale(1, -1); x.drawImage(im, 0, 0);
  const o = new Uint8Array(N * N * 4 * K);
  for (let k = 0; k < K; k++) {
    const a = x.getImageData(k * N, 0, N, N).data, h = x.getImageData(k * N, N, N, N).data, b = k * N * N * 4;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const q = (j * N + i) * 4, d = b + ((N - 1 - j) * N + i) * 4, nx = (h[(j * N + (i + N - 1) % N) * 4] - h[(j * N + (i + 1) % N) * 4]) * .016, ny = (h[((j + 1) % N * N + i) * 4] - h[((j + N - 1) % N * N + i) * 4]) * .016, z = 1 / Math.hypot(nx, ny, 1);
      o[d] = a[q]; o[d + 1] = 128 + nx * z * 127; o[d + 2] = 128 + ny * z * 127; o[d + 3] = h[q];
    }
  }
  const t = new THREE.DataArrayTexture(o, N, N, K); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = 6; t.needsUpdate = true; SU.uMat.value = t; im.close();
}

const FIN = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
export function cielo() {
  const u = { uFlash: { value: 0 }, ...SU };
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: COMUN + /* glsl */`varying vec3 vD;uniform float uFlash;
    void main(){vec3 d=normalize(vD);vec3 c=skyCol(d);float mu=dot(d,uSunDir);
      float nt=(1.-uDay)*(1.-smoothstep(.45,.75,uCov));
      if(nt>.01&&d.y>0.){vec2 g=vec2(atan(d.z,d.x)*60.,d.y*70.),i=floor(g);float s=step(.985,hs(i));vec2 q=fract(g)-.5-(vec2(hs(i+3.),hs(i+9.))-.5)*.6;c+=vec3(.9,.95,1.)*s*smoothstep(.10,.0,length(q))*nt*(.3+.7*hs(i+5.))*smoothstep(0.,.25,d.y)*.5;}
      if(mu>.99)c+=uSunT*smoothstep(.99982,.99992,mu)*60.*step(0.,uSunDir.y+.02)*(1.-smoothstep(.55,.8,uCov));
      float ml=dot(d,uMoonDir);if(ml>.9995)c+=vec3(1.,.97,.9)*smoothstep(.99985,.9999,ml)*(1.-uDay)*(.7+.5*texture2D(uNoise,d.xz*9.).r)*(1.-smoothstep(.55,.8,uCov));
      c+=vec3(.5,.55,.7)*pow(max(ml,0.),900.)*.1*(1.-uDay);
      if(d.y>.005){vec2 p=d.xz/(d.y+.13)*2.1+cameraPosition.xz*.0006;float D=cloudD(p),hz=smoothstep(.005,.12,d.y);
        if(D>.001){vec2 ld=normalize(uSunDir.xz+vec2(1e-4))*.22;float n0=cloudN(p),sh=clamp((cloudN(p+ld)-n0)*3.2+.45+(n0-.55)*1.3,0.,1.);
          vec3 lt=uSunT*uDay*(1.05+1.6*pow(max(mu,0.),10.)*(1.-D*.6)),am=uAmb*1.05+uNightC*5.;
          vec3 cc=mix(lt+am*.55,am*.62,sh);cc=mix(cc,cc*vec3(.62,.66,.74),clamp((uCov-.55)*2.,0.,1.));cc+=vec3(.7,.8,1.)*uFlash*2.5;c=mix(c,mix(c,cc,.94),D*hz);}
        vec2 q=d.xz/(d.y+.3)*3.4+uWind*uTime*2.2;float ci=pow(texture2D(uNoise,q*vec2(.05,.17)).g,3.)*texture2D(uNoise,q*.021).r;c+=(uSunT*uDay*.5+uAmb*.2)*ci*.55*hz*(1.-D);}
      c+=uFlash*vec3(.25,.3,.42);gl_FragColor=vec4(max(c,0.),1.);${FIN}}`,
  }));
  m.renderOrder = -10; m.frustumCulled = false; return { malla: m, flash: u.uFlash };
}
export function lluvia() {
  const N = 1500, p = new Float32Array(N * 6), e = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) { const a = Math.random(), b = Math.random(), c = Math.random(); p.set([a, b, c, a, b, c], i * 6); e[i * 2 + 1] = 1; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('e', new THREE.BufferAttribute(e, 1));
  const k = { value: 0 }, m = new THREE.LineSegments(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: SU.uTime, uAmb: SU.uAmb, k },
    vertexShader: 'attribute float e;uniform float uTime;varying float a;void main(){vec3 B=vec3(34.,24.,34.),w=vec3(4.,-26.,2.);vec3 q=position*B+w*uTime;q=mod(q-cameraPosition,B)-B*.5+cameraPosition;q-=w*.024*e;a=(1.-e)*.5+.12;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}',
    fragmentShader: `uniform float k;uniform vec3 uAmb;varying float a;void main(){gl_FragColor=vec4(uAmb*1.1+.1,a*k*.6);${FIN}}`,
  }));
  m.frustumCulled = false; m.visible = false; m.renderOrder = 30; return { malla: m, k };
}
/** Agua: olas en el sombreador, reflejo del cielo según el ángulo, brillo del sol y espuma. */
export function agua() {
  const O = [[.90, .436, 9, .022], [.50, .866, 5.5, .014], [.995, -.1, 3.4, .008]].map(([a, b, l, h]) => { const k = 6.2832 / l; return [a * k, b * k, Math.sqrt(9.8 * k) * .6, h]; }), F = (v: number) => v.toFixed(5);
  const olas = 'vec3 olas(vec2 p,float t){vec3 r=vec3(0.);float a,c;' + O.map(q => `a=${F(q[0])}*p.x+${F(q[1])}*p.y-${F(q[2])}*t;c=cos(a)*${F(q[3])};r+=vec3(sin(a)*${F(q[3])},c*${F(q[0])},c*${F(q[1])});`).join('') + 'return r;}\n';
  return new THREE.ShaderMaterial({
    fog: true, uniforms: { fogColor: { value: new THREE.Color() }, fogNear: { value: 1 }, fogFar: { value: 1 }, uDeep: { value: new THREE.Color(0x0f4a55) }, uShal: { value: new THREE.Color(0x3f9a92) }, ...SU },
    vertexShader: 'varying vec3 vWP;varying float vOr;attribute float orilla;\n#include <common>\n#include <fog_pars_vertex>\nvoid main(){vOr=orilla;vec4 wp=modelMatrix*vec4(position,1.);vWP=wp.xyz;vec4 mvPosition=viewMatrix*wp;gl_Position=projectionMatrix*mvPosition;\n#include <fog_vertex>\n}',
    fragmentShader: 'varying vec3 vWP;varying float vOr;uniform sampler2D uNrm;uniform vec3 uDeep,uShal;\n#include <common>\n#include <fog_pars_fragment>\n' + olas + /* glsl */`
    void main(){vec2 p=vWP.xz;float d=distance(vWP,cameraPosition);vec3 V=(vWP-cameraPosition)/d;float t=uTime;vec2 w1=vec2(.9,.35)*t,w2=vec2(-.5,.8)*t;
      vec2 n=(texture2D(uNrm,(p+w1*.5)*.09).xy+texture2D(uNrm,(p+w2*.4)*.041).xy-1.004);float fn=1.-smoothstep(120.,700.,d);
      n=n*mix(.35,1.,fn)+(texture2D(uNrm,(p+w1*.4)*.33).xy-.502)*.7*(1.-smoothstep(20.,120.,d));vec3 ol=olas(p,t);
      vec3 N=normalize(vec3(n.x*.34-ol.y,1.,n.y*.34-ol.z)),R=reflect(V,N);R.y=abs(R.y)+.004;R=normalize(R);
      float F=(.02+.98*pow(1.-clamp(-dot(V,N),0.,1.),5.))*.86;vec3 refl=skyCol(R);float cl=cloudD(R.xz/(R.y+.13)*2.1+cameraPosition.xz*.0006);
      refl=mix(refl,uSunT*.75*uDay+uAmb*.35,cl*.45*smoothstep(.02,.3,R.y));
      float dep=.35+.65*texture2D(uNoise,p*.006).r;vec3 li=uSunT*max(uSunDir.y,0.)*1.5*uDay+uAmb*.8;
      float cau=pow(texture2D(uNoise,p*.09+w1*.03).a*texture2D(uNoise,p*.075-w2*.03).a*2.6,2.2)*(1.-dep)*(1.-smoothstep(30.,160.,d));
      vec3 body=mix(uShal,uDeep,dep)*li*(.9+.25*n.x*n.y)+uShal*li*cau*.55;vec3 c=mix(body,refl,F);
      float gl=pow(texture2D(uNoise,p*.21+w1*.05).a,3.)*3.;c+=uSunT*pow(max(dot(R,uSunDir),0.),420.)*mix(9.,26.*gl,fn)*uDay*(1.-uCov*.8);
      c+=vec3(1.,.7,.4)*uLit*.05*gl*fn;
      float fo=texture2D(uNoise,p*.3+w1*.02).a*.6+texture2D(uNoise,p*.8-w2*.03).a*.5;c=mix(c,vec3(.86,.9,.92)*(uSunT*max(uSunDir.y,.05)*1.3*uDay+uAmb*.9),vOr*smoothstep(.5,.8,fo+.12*sin(t*.8+p.x*.2))*.7);
      if(uWet>.3){vec2 g=p*2.2,i=floor(g);float h=hs(i),ph=fract(t*1.3+h);float r=length(fract(g)-.5);c+=uAmb*.25*smoothstep(.06,0.,abs(r-ph*.45))*(1.-ph)*uWet*(1.-smoothstep(8.,30.,d));}
      gl_FragColor=vec4(c,1.);${NIEBLA}${FIN}}`,
  });
}

/** Material de sombra que respeta los recortes (hojas, rejas, piel animada). */
export function profundidad(varsV: string, vert: string, varsF = '', corte = '', uniformes: Record<string, THREE.IUniform> = {}) {
  const m = new THREE.MeshDepthMaterial();
  m.onBeforeCompile = s => { Object.assign(s.uniforms, uniformes, { uTime: SU.uTime }); s.vertexShader = 'uniform float uTime;\n' + varsV + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + vert); s.fragmentShader = varsF + s.fragmentShader.replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n' + corte); };
  m.customProgramCacheKey = () => 'prof' + varsV.length + '_' + vert.length + '_' + corte.length; return m;
}
