window.P3D={"veranda":{"a":0.04,"z":0.32,"f":0.35,"wind":0.0018,"fx":[{"k":"pollen","n":26}]},"garden":{"a":0.03,"z":0.3,"f":0.25,"wind":0.0026,"cloud":0.12,"fx":[{"k":"pollen","n":34}]},"house":{"a":0.035,"z":0.26,"wind":0.002,"cloud":0.14},"pergola":{"a":0.04,"z":0.3,"wind":0.0018},"dining":{"a":0.04,"z":0.24},"living":{"a":0.04,"z":0.24},"vliving":{"a":0.04,"z":0.24},"vkitchen":{"a":0.04,"z":0.24},"bedroom":{"a":0.04,"z":0.22},"ruin1":{"a":0.04,"z":0.28,"cloud":0.1},"ruin2":{"a":0.04,"z":0.28},"ruin3":{"a":0.03,"z":0.2},"laid":{"a":0.04,"z":0.26,"wind":0.0016}};
/* Photo scenes: a real photograph plus its depth, drawn live with WebGL. The camera moves through it as you scroll.
   The <img> stays in the page underneath: it is the still picture for reduced motion, data saving and no WebGL. Original code. */
(() => {
  const CFG = window.P3D || {}, calm = matchMedia('(prefers-reduced-motion: reduce)'), con = navigator.connection || {};
  // after the page has loaded, fetch the remaining photos so nobody scrolls into an empty box
  if (!con.saveData) addEventListener('load', () => setTimeout(() => document.querySelectorAll('img[loading=lazy]').forEach((m, i) => setTimeout(() => { m.loading = 'eager'; }, i * 60)), 500));
  if (calm.matches || con.saveData || !window.WebGL2RenderingContext) return;
  const base = u => decodeURIComponent((u || '').split('/').pop().replace(/\.\w+$/, '').replace(/-\d{3,4}$/, ''));
  const fine = matchMedia('(pointer: fine)').matches, ptr = { x: 0, y: 0, tx: 0, ty: 0 }, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const KIND = { embers: 0, bees: 1, pollen: 2, steam: 3, sparks: 4, glow: 5 };
  const LIB = `#version 300 es
precision highp float; uniform vec4 crop; uniform vec3 cam; uniform vec2 ctr; uniform float foc, zoom, time; uniform sampler2D D;
vec2 at(vec2 p, float z){ float s = z - foc; p = ctr + (p - ctr) * zoom; return ctr + (p - ctr) * (1. - cam.z * s) + cam.xy * s; }
float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + 1.), f.x), f.y); }`;
  const V = `#version 300 es
in vec2 a; out vec2 v; void main(){ v = vec2(a.x, 1. - a.y); gl_Position = vec4(a * 2. - 1., 0, 1); }`;
  const F = LIB + `
in vec2 v; out vec4 o; uniform sampler2D P; uniform vec4 alive, sea; uniform vec2 px; uniform float cloud;
float dep(vec2 u){ return texture(D, u).r; }
void main(){
  vec2 p = crop.xy + v * crop.zw, u; float z = 1., pz = 1., pd = 1., d = 1.; const float N = 34.;
  for (float i = 0.; i <= N; i++) { z = 1. - i / N; u = at(p, z); d = dep(u); if (d >= z) break; pz = z; pd = d; }
  for (int i = 0; i < 4; i++) { float m = (z + pz) * .5, e = dep(at(p, m)); if (e >= m) { z = m; d = e; } else { pz = m; pd = e; } }
  u = at(p, z); z = dep(u);
  vec4 c = texture(P, u); vec3 q = c.a > .01 ? c.rgb / c.a : vec3(0);
  if (alive.x > 0.) { // leaves and flowers move, more when they are close
    float g = max(smoothstep(.0, .12, q.g - max(q.r, q.b) * .96), smoothstep(.02, .14, min(q.r, q.b) - q.g)), w = noise(u * vec2(5., 3.) + vec2(-time * .5, time * .12)) - .35;
    vec2 k = vec2(sin(time * 1.7 + u.x * 40. + u.y * 17.) * .35 + w * 1.6, sin(time * 2.3 + u.x * 31.) * .22) * alive.x * g * (.25 + z);
    c = texture(P, u + k); q = c.a > .01 ? c.rgb / c.a : vec3(0); q *= 1. + g * w * .16; }
  if (sea.w > 0.) { // water inside its band of the photo, only where it is blue
    float b = smoothstep(.02, .16, max(q.b, q.g) - q.r) * smoothstep(sea.x, sea.x + .03, u.y) * smoothstep(sea.y, sea.y - .03, u.y) * smoothstep(sea.z, sea.z + .05, u.x), y = (u.y - sea.x) / (sea.y - sea.x);
    vec2 s = vec2(noise(u * vec2(26., 60.) + time * vec2(.5, .8)) - .5, noise(u * vec2(20., 46.) - time * vec2(.4, .7)) - .5) * sea.w * b * (.3 + y);
    c = texture(P, u + s); q = c.rgb; float gl = noise(u * vec2(150., 300.) + time * vec2(.7, 1.3)) * noise(u * vec2(90., 210.) - time * vec2(1.1, .6)); q += b * smoothstep(.52, .78, gl) * .5; }
  if (alive.y > 0.) { // fire light
    float h = smoothstep(.25, .8, q.r) * smoothstep(.1, .45, q.r - q.b), n = noise(vec2(time * 3.1, u.x * 3.)) * .6 + noise(vec2(time * 7.7, u.y * 5.)) * .4; q *= 1. + h * alive.y * (n - .42) * 1.6; }
  if (alive.z > 0.) { // lamps at night shimmer a little
    float l = smoothstep(.86, 1., max(q.r, q.g)); q *= 1. + l * alive.z * (noise(u * vec2(46., 34.) + vec2(time * .6, time * 1.3)) - .5) * .7; }
  if (cloud > 0.) { float n = noise(u * vec2(1.7, 2.3) + vec2(time * .05, time * .02)) * .65 + noise(u * 5. + vec2(time * .07, 0.)) * .35; q *= 1. + cloud * (smoothstep(.3, .7, n) - .62); }
  o = vec4(clamp(q, 0., 1.) * c.a, c.a);
}`;
  const PV = LIB + `
in vec4 s; out vec4 k; out float zz; uniform vec4 area; uniform float kind, H;
void main(){
  float t = time, life = 1., r = 1.; vec2 u = mix(area.xy, area.zw, s.xy); float z = mix(.25, .98, s.z);
  if (kind < .5) { float a = fract(t * (.07 + .1 * s.w) + s.x * 7.); u.y -= a * .42; u.x += sin(a * 9. + s.w * 40.) * .03; life = sin(a * 3.14); r = .0055 * (.4 + s.w); }
  else if (kind < 1.5) { float w = .35 + s.w * .5; u += vec2(sin(t * w + s.x * 50.) * .16 + sin(t * 2.3 * w + s.y * 20.) * .05, cos(t * w * 1.3 + s.w * 30.) * .09 + sin(t * 9. + s.x * 99.) * .004); z = clamp(z + sin(t * w * .7 + s.w * 60.) * .25, .2, 1.); r = .015; }
  else if (kind < 2.5) { u += vec2(fract(s.x + t * .008 * (1. + s.w)) - s.x, sin(t * .3 + s.w * 30.) * .03 - fract(t * .01 + s.w) * .05); life = .35 + .4 * sin(t * .9 + s.w * 40.); r = .0042 * (.5 + s.w); }
  else if (kind < 3.5) { float a = fract(t * (.05 + .04 * s.w) + s.x * 5.); u.y -= a * .34; u.x += sin(a * 5. + s.w * 20. + t * .2) * .05 * a; life = sin(a * 3.14) * .5; r = .07 + .13 * a; z = .97; }
  else if (kind < 4.5) { float a = fract(t * (.7 + .9 * s.w) + s.x * 9.), g = (s.y - .5) * 5.; vec2 d = vec2(cos(g), -abs(sin(g)) * .8) * (.1 + .3 * s.z); u = area.xy + d * a + vec2(0, .34 * a * a); life = (1. - a) * (.6 + .4 * sin(t * 40. + s.w * 50.)); r = .0042 * (.5 + s.w); z = .99; }
  else { u += vec2(sin(t * .4 + s.w * 50.), cos(t * .33 + s.x * 50.)) * .03; life = .5 + .5 * sin(t * 1.4 + s.w * 60.); r = .007; }
  float q = z - foc; vec2 p = ctr + (u - cam.xy * q - ctr) / (1. - cam.z * q); p = ctr + (p - ctr) / zoom; vec2 v = (p - crop.xy) / crop.zw;
  gl_Position = vec4(v.x * 2. - 1., 1. - v.y * 2., 0, 1); gl_PointSize = max(1.5, r * H * (.45 + z * .9) / crop.w * 2.); k = vec4(life, s.w, t, s.x); zz = z;
}`;
  const PF = LIB + `
in vec4 k; in float zz; out vec4 o; uniform float kind; uniform vec2 px;
void main(){
  vec2 v = vec2(gl_FragCoord.x / px.x, 1. - gl_FragCoord.y / px.y), u = at(crop.xy + v * crop.zw, zz); if (zz < .96 && texture(D, u).r > zz + .03) discard;
  vec2 c = gl_PointCoord * 2. - 1.; float d = length(c), a = smoothstep(1., 0., d);
  if (kind < .5) o = vec4(1., .42 + .3 * a, .1, 0.) * a * a * k.x * 1.2;
  else if (kind < 1.5) { float g = k.w * 6.3 + sin(k.z * .6 + k.w * 40.), s = sin(g) * .5, co = cos(s), si = sin(s); c = mat2(co, -si, si, co) * c; float b = smoothstep(.42, .3, length(c * vec2(1., 1.9))), w = smoothstep(.5, .1, length((c - vec2(.05, -.38 - .1 * sin(k.z * 60.))) * vec2(1.2, 1.3))) * .38;
    vec3 y = mix(vec3(.16, .09, .03), vec3(.88, .58, .12), step(.0, sin(c.x * 15. + 1.))); o = vec4(mix(vec3(.95) * w, y, b), max(b, w)); }
  else if (kind < 2.5) o = vec4(1., .96, .82, .5) * a * a * max(k.x, 0.) * .8;
  else if (kind < 3.5) { float n = noise(c * 2.2 + k.zz * .25 + k.y * 30.); o = vec4(1., .98, .95, .6) * a * a * n * k.x * .22; }
  else if (kind < 4.5) o = vec4(1., .82, .5, 0.) * a * k.x * 1.5;
  else o = vec4(1., .8, .42, 0.) * a * a * max(k.x, 0.) * .8;
}`;
  const items = []; let running = false, last = 0, slow = 0, quality = 1;
  const prog = (gl, v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); gl.attachShader(p, h); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { const e = gl.getProgramInfoLog(p) || ''; const l = gl.getAttachedShaders(p).map(s => gl.getShaderInfoLog(s)).join(' '); throw Error('p3d ' + e + l); }
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
  const tex = (gl, unit, src, mip) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    for (const k of ['S', 'T']) gl.texParameteri(gl.TEXTURE_2D, gl['TEXTURE_WRAP_' + k], gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); if (mip) gl.generateMipmap(gl.TEXTURE_2D); };
  class Scene {
    constructor(img) { this.img = img; this.on = false; img.addEventListener('load', () => { if (this.gl && this.src !== img.currentSrc) { this.drop(); this.near && this.make(); } }); }
    async make() {
      if (this.gl || this.busy) return; this.busy = true;
      try {
        const m = this.img; if (!m.complete || !m.naturalWidth) { m.loading = 'eager'; await new Promise((y, n) => { m.addEventListener('load', y, { once: true }); m.addEventListener('error', n, { once: true }); }); }
        const src = m.currentSrc, name = base(src), o = this.o = CFG[name]; if (!o) return;
        const dimg = new Image(); dimg.src = new URL('p3d/' + name + '.webp', src).href; await Promise.all([dimg.decode(), m.decode()]); if (!this.near) return;
        const cv = document.createElement('canvas'), gl = cv.getContext('webgl2', { alpha: true, antialias: false, powerPreference: 'high-performance', depth: false }); if (!gl) return;
        cv.setAttribute('aria-hidden', 'true'); cv.className = 'p3d'; const cs = getComputedStyle(m), host = m.closest('picture') || m;
        cv.style.cssText = `position:absolute;margin:0;padding:0;max-width:none;pointer-events:none;opacity:0;transition:opacity .5s;border-radius:${cs.borderRadius};clip-path:${cs.clipPath};z-index:${o.top ?? cs.zIndex};filter:${cs.filter};mix-blend-mode:${cs.mixBlendMode}`;
        if (getComputedStyle(host.parentElement).position === 'static') host.parentElement.style.position = 'relative'; host.after(cv);
        this.cv = cv; this.src = src; this.fit = cs.objectFit; this.pos = cs.objectPosition.split(' ').map(x => parseFloat(x) / 100); this.moved = cs.transform !== 'none' || o.follow;
        gl.activeTexture(gl.TEXTURE0); tex(gl, 0, m, true); tex(gl, 1, dimg, false); this.A = prog(gl, V, F); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); this.q = b; this.fx = [];
        for (const e of o.fx || []) { const n = Math.round(e.n * (fine ? 1 : .6)), a = new Float32Array(n * 4).map(Math.random), g = gl.createBuffer(); this.B ||= prog(gl, PV, PF); gl.bindBuffer(gl.ARRAY_BUFFER, g); gl.bufferData(gl.ARRAY_BUFFER, a, gl.STATIC_DRAW); this.fx.push({ n, g, k: KIND[e.k], r: e.r || [0, 0, 1, 1] }); }
        cv.addEventListener('webglcontextlost', () => this.drop()); this.gl = gl; this.sec = o.track && document.querySelector(o.track); this.place(); this.ro = new ResizeObserver(() => this.place()); this.ro.observe(m);
        this.draw(performance.now()); cv.style.opacity = 1; if (o.alpha) setTimeout(() => { if (this.cv === cv) m.style.opacity = 0; }, 520); start();
      } catch (e) { if (/p3d/.test(e.message)) console.error(e.message); this.drop(); } finally { this.busy = false; }
    }
    place() { const m = this.img, c = this.cv; if (!c || !m.offsetWidth) return; this.w = m.offsetWidth; this.h = m.offsetHeight; c.style.left = m.offsetLeft + 'px'; c.style.top = m.offsetTop + 'px'; c.style.width = this.w + 'px'; c.style.height = this.h + 'px'; this.size(); }
    size() { const r = Math.min(devicePixelRatio || 1, 1.75) * quality, k = Math.min(1, Math.sqrt(2.2e6 / (this.w * this.h * r * r))); this.cv.width = Math.max(2, this.w * r * k); this.cv.height = Math.max(2, this.h * r * k);
      const ia = this.img.naturalWidth / this.img.naturalHeight, ba = this.w / this.h; let w = 1, h = 1; if (this.fit === 'cover') ia > ba ? w = ba / ia : h = ia / ba; this.crop = [(1 - w) * (this.pos[0] ?? .5), (1 - h) * (this.pos[1] ?? .5), w, h]; }
    draw(now) {
      const { gl, o, cv } = this; if (!gl) return; const t = now / 1000, r = (this.sec || cv).getBoundingClientRect(), vh = innerHeight;
      const p = this.sec ? clamp(-r.top / Math.max(1, r.height - vh), 0, 1) : clamp((vh / 2 - r.top - r.height / 2) / (vh * .75), -1, 1);
      if (this.moved) cv.style.transform = getComputedStyle(this.img).transform;
      const a = (o.a ?? .035) * .72, z = (o.z ?? .22) * .72, f = o.f ?? .35, s = this.crop, mx = (Math.sin(t * .42) * .55 + ptr.x * .75), my = (Math.cos(t * .31) * .4 + ptr.y * .6), dz = z * (p + .12 * Math.sin(t * .23));
      const u = { crop: s, cam: [a * mx * s[2], a * .55 * my * s[3], dz], ctr: [s[0] + s[2] / 2, s[1] + s[3] * (o.cy ?? .5)], foc: f, zoom: o.m ?? 1 / (1 + Math.max(z * f * 1.1, z * (1 - f) * .3) + 2.2 * a * Math.max(f, 1 - f)), time: t % 900 };
      const set = P => { gl.useProgram(P.p); gl.uniform4fv(P.u.crop, u.crop); gl.uniform3fv(P.u.cam, u.cam); gl.uniform2fv(P.u.ctr, u.ctr); gl.uniform1f(P.u.foc, u.foc); gl.uniform1f(P.u.zoom, u.zoom); gl.uniform1f(P.u.time, u.time); gl.uniform1i(P.u.D, 1); if (P.u.px) gl.uniform2f(P.u.px, cv.width, cv.height); };
      gl.viewport(0, 0, cv.width, cv.height); gl.disable(gl.BLEND); set(this.A); const A = this.A.u; gl.uniform1i(A.P, 0); gl.uniform4f(A.alive, o.wind || 0, o.fire || 0, o.lamps || 0, 0); gl.uniform4fv(A.sea, o.sea || [0, 0, 0, 0]); gl.uniform1f(A.cloud, o.cloud || 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.q); const i = gl.getAttribLocation(this.A.p, 'a'); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (this.fx.length) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); set(this.B); const j = gl.getAttribLocation(this.B.p, 's'); gl.uniform1f(this.B.u.H, cv.height); for (const e of this.fx) { gl.uniform4fv(this.B.u.area, e.r); gl.uniform1f(this.B.u.kind, e.k); gl.bindBuffer(gl.ARRAY_BUFFER, e.g); gl.enableVertexAttribArray(j); gl.vertexAttribPointer(j, 4, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.POINTS, 0, e.n); } }
    }
    drop() { this.ro?.disconnect(); if (this.cv) { this.img.style.opacity = ''; this.cv.remove(); } const g = this.gl; this.gl = this.cv = this.B = null; g?.getExtension('WEBGL_lose_context')?.loseContext(); }
  }
  const loop = now => { const live = items.filter(s => s.gl && s.seen); if (!live.length || document.hidden) { running = false; return; }
    ptr.x += (ptr.tx - ptr.x) * .06; ptr.y += (ptr.ty - ptr.y) * .06; live.forEach(s => s.draw(now));
    // slower phones get a smaller canvas, never a stutter
    const dt = now - last; last = now; if (dt < 200) { slow = slow * .95 + (dt > 21 ? .05 : 0); if (slow > .6 && quality > .5) { quality *= .8; slow = 0; live.forEach(s => s.size()); } } requestAnimationFrame(loop); };
  const start = () => { if (!running) { running = true; last = performance.now(); requestAnimationFrame(loop); } };
  if (fine) addEventListener('pointermove', e => { ptr.tx = e.clientX / innerWidth * 2 - 1; ptr.ty = e.clientY / innerHeight * 2 - 1; }, { passive: true });
  document.addEventListener('visibilitychange', start);
  const near = new IntersectionObserver(es => es.forEach(e => { const s = items.find(x => x.img === e.target); s.near = e.isIntersecting; s.near ? s.make() : s.drop(); }), { rootMargin: '40% 0px' });
  const seen = new IntersectionObserver(es => es.forEach(e => { const s = items.find(x => x.img === e.target); s.seen = e.isIntersecting; if (s.seen) start(); }), { rootMargin: '5% 0px' });
  for (const img of document.images) { if (!CFG[base(img.getAttribute('src'))] || img.hasAttribute('data-flat')) continue; items.push(new Scene(img)); near.observe(img); seen.observe(img); }
  calm.addEventListener('change', () => { if (calm.matches) { items.forEach(s => s.drop()); near.disconnect(); } });
})();
