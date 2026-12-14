// Hand tracking for the AR pages: MediaPipe Hand Landmarker (free, runs on the phone) on the camera image,
// a virtual glove drawn over the real hand, and helpers to know where the hand is in 3D (approximate depth).
// Android: WebXR 'camera-access' (camera texture read back small). iPhone: 8th Wall CameraPixelArray.
import {FilesetResolver, HandLandmarker} from './mano/vision_bundle.mjs';
import * as THREE from 'three';

const BASE = new URL('./mano/', import.meta.url).href;
const PALM = [0, 1, 5, 9, 13, 17];
const FINGERS = [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];

export class Hands {
  constructor(ra, opts = {}) {
    this.ra = ra; this.opts = opts; this.pts = null; this.tgt = null; this.seen = 0; this.flip8 = false; this.state = 'off';
    const cv = this.cv = document.createElement('canvas'); Object.assign(cv.style, {position: 'fixed', inset: '0', width: '100vw', height: '100vh', pointerEvents: 'none', zIndex: 5});
    (document.getElementById('ui') || document.body).prepend(cv);
    this.small = document.createElement('canvas'); this.sctx = this.small.getContext('2d', {willReadFrequently: true});
    this.busy = false; this.lastT = 0; this.glow = 0; this.ready = this.init();
  }
  async init() {
    try {
      const fs = await FilesetResolver.forVisionTasks(BASE + 'wasm');
      const mk = delegate => HandLandmarker.createFromOptions(fs, {baseOptions: {modelAssetPath: BASE + 'hand_landmarker.task', delegate}, runningMode: 'VIDEO', numHands: 1,
        minHandDetectionConfidence: .5, minHandPresenceConfidence: .5, minTrackingConfidence: .5});
      const order = this.opts.delegate === 'GPU' ? ['GPU', 'CPU'] : ['CPU'];   // CPU by default: a second GPU context fights the AR camera on phones
      for (const d of order) { try { this.det = await mk(d); this.delegate = d; break } catch (e) { console.warn('hands ' + d, e) } }
      if (!this.det) throw new Error('no detector'); this.state = 'on'; return true;
    } catch (e) { console.warn('hands', e); this.state = 'error'; return false }
  }
  // ---- Android (WebXR camera-access): call from the XR frame loop ----
  xrFrame(frame, renderer) {
    if (!this.det || this.busy || performance.now() - this.lastT < 100) return;
    const session = frame.session, gl = renderer.getContext();
    const pose = frame.getViewerPose(renderer.xr.getReferenceSpace()); const view = pose && pose.views[0]; this.lost = !pose || pose.emulatedPosition;
    if (!view || !view.camera || typeof XRWebGLBinding === 'undefined') { this.noCam = true; return }
    try {
      this.binding = this.binding || new XRWebGLBinding(session, gl);
      const tex = this.binding.getCameraImage(view.camera); if (!tex) return;
      const W = 256, H = Math.round(256 * view.camera.height / view.camera.width);
      const px = this.readTex(gl, tex, W, H); renderer.resetState();
      const id = new ImageData(W, H); for (let y = 0; y < H; y++) id.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);   // GL rows are bottom-up
      this.detect(id, (x, y) => [x * innerWidth, y * innerHeight]);   // the camera image is aligned with the view (= the screen)
    } catch (e) { console.warn('cam', e); this.noCam = true }
  }
  readTex(gl, tex, W, H) {
    if (!this.prog) {
      const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o };
      const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 p; varying vec2 u; void main(){ u = p*.5+.5; gl_Position = vec4(p,0,1); }'));
      gl.attachShader(p, sh(gl.FRAGMENT_SHADER, 'precision mediump float; varying vec2 u; uniform sampler2D t; void main(){ gl_FragColor = texture2D(t, u); }')); gl.linkProgram(p);
      this.prog = p; this.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    }
    if (!this.fbo || this.fw !== W || this.fh !== H) {
      this.ftex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.ftex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); this.fbo = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.ftex, 0); this.fw = W; this.fh = H; this.px = new Uint8Array(W * H * 4);
    }
    const gl2 = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext; const oldVao = gl2 ? gl.getParameter(gl.VERTEX_ARRAY_BINDING) : null; if (gl2) { this.vao = this.vao || gl.createVertexArray(); gl.bindVertexArray(this.vao) }   // never touch three.js's own VAOs
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.viewport(0, 0, W, H); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.CULL_FACE);
    gl.useProgram(this.prog); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); const loc = gl.getAttribLocation(this.prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(gl.getUniformLocation(this.prog, 't'), 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, this.px); if (gl2) gl.bindVertexArray(oldVao); else gl.disableVertexAttribArray(loc);
    return this.px;
  }
  // ---- iPhone (8th Wall CameraPixelArray) ----
  pixels8(c) {
    if (!this.det || this.busy || performance.now() - this.lastT < 80) return;
    const W = c.cols, H = c.rows, src = c.pixels, rb = c.rowBytes || W * 4; const id = new ImageData(W, H);
    for (let y = 0; y < H; y++) { const sy = this.flip8 ? H - 1 - y : y; id.data.set(src.subarray(sy * rb, sy * rb + W * 4), y * W * 4) }
    // the camera picture covers the screen (centre crop)
    const s = Math.max(innerWidth / W, innerHeight / H), ox = (W * s - innerWidth) / 2, oy = (H * s - innerHeight) / 2;
    this.detect(id, (x, y) => [x * W * s - ox, y * H * s - oy]);
  }
  detect(id, toScreen) {
    this.busy = true; this.lastT = performance.now(); const t = this.lastT;
    setTimeout(() => {   // out of the render loop
      try {
        this.small.width = id.width; this.small.height = id.height; this.sctx.putImageData(id, 0, 0);
        const t0 = performance.now(); const res = this.det.detectForVideo(this.small, t); this.ms = Math.round(performance.now() - t0); this.n = (this.n || 0) + 1;
        const l = res.landmarks && res.landmarks[0];
        if (l) { this.tgt = l.map(p => toScreen(p.x, p.y)); this.seen = performance.now() }
      } catch (e) { console.warn('detect', e) }
      this.busy = false;
    }, 0);
  }
  // ---- per frame: smooth, draw the glove, and give 3D info ----
  get visible() { return !!this.tgt && performance.now() - this.seen < 400 }
  update(dt) {
    const g = this.cv.getContext('2d'), dpr = Math.min(2, devicePixelRatio); if (this.cv.width !== innerWidth * dpr) { this.cv.width = innerWidth * dpr; this.cv.height = innerHeight * dpr }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, innerWidth, innerHeight);
    if (!this.visible) { this.pts = null; return null }
    if (!this.pts) this.pts = this.tgt.map(p => p.slice());
    const k = Math.min(1, dt * 18); this.pts.forEach((p, i) => { p[0] += (this.tgt[i][0] - p[0]) * k; p[1] += (this.tgt[i][1] - p[1]) * k });
    this.draw(g); return this.info();
  }
  draw(g) {   // glove drawn opaque off-screen, then laid over the camera picture half see-through
    const P = this.pts, w = Math.hypot(P[5][0] - P[17][0], P[5][1] - P[17][1]), th = Math.max(10, w * .3), dpr = this.cv.width / innerWidth;
    if (this.opts.style === 'sparkle') {   // almost invisible: only small glowing dots on the fingertips, so the animal is never covered
      const t = performance.now() / 300, col = this.glow > 0 ? '255,140,200' : '255,240,170';
      g.save(); for (const f of FINGERS) { const q = P[f[3]], r = Math.max(4, w * .07) * (1 + .15 * Math.sin(t + f[3]));
        const gr = g.createRadialGradient(q[0], q[1], 0, q[0], q[1], r * 2.2); gr.addColorStop(0, `rgba(255,255,255,.95)`); gr.addColorStop(.35, `rgba(${col},.7)`); gr.addColorStop(1, `rgba(${col},0)`);
        g.fillStyle = gr; g.beginPath(); g.arc(q[0], q[1], r * 2.2, 0, 6.3); g.fill() } g.restore();
      if (this.onDraw) this.onDraw(g, P, w); return;
    }
    const o = this.off = this.off || document.createElement('canvas'); if (o.width !== this.cv.width || o.height !== this.cv.height) { o.width = this.cv.width; o.height = this.cv.height }
    const q = o.getContext('2d'); q.setTransform(dpr, 0, 0, dpr, 0, 0); q.clearRect(0, 0, innerWidth, innerHeight);
    const glow = this.glow, col = glow > 0 ? '#ff8fc4' : '#8ccfff';
    q.lineJoin = q.lineCap = 'round'; q.fillStyle = col; q.strokeStyle = col;
    q.beginPath(); PALM.forEach((i, n) => n ? q.lineTo(P[i][0], P[i][1]) : q.moveTo(P[i][0], P[i][1])); q.closePath(); q.fill(); q.lineWidth = th * 1.1; q.stroke();
    for (const f of FINGERS) { q.lineWidth = f[0] === 1 ? th * 1.05 : th; q.beginPath(); q.moveTo(P[f[0]][0], P[f[0]][1]); for (const i of f.slice(1)) q.lineTo(P[i][0], P[i][1]); q.stroke() }
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = .55; g.shadowColor = glow > 0 ? 'rgba(255,110,180,1)' : 'rgba(110,190,255,1)'; g.shadowBlur = 22 * dpr; g.drawImage(o, 0, 0); g.restore();
    g.save(); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2.5;   // white lines = "magic" look
    for (const f of FINGERS) { g.beginPath(); g.moveTo(P[f[0]][0], P[f[0]][1]); for (const i of f.slice(1)) g.lineTo(P[i][0], P[i][1]); g.stroke() }
    g.fillStyle = 'rgba(255,255,255,.95)'; for (const f of FINGERS) { const t = P[f[3]]; g.beginPath(); g.arc(t[0], t[1], th * .28, 0, 6.3); g.fill() }
    g.restore();
    if (this.onDraw) this.onDraw(g, P, w);
  }
  info() {   // palm centre on screen, approximate distance from the camera (m), and a 3D point there (world coords)
    const P = this.pts, c = [(P[0][0] + P[5][0] + P[9][0] + P[17][0]) / 4, (P[0][1] + P[5][1] + P[9][1] + P[17][1]) / 4];
    const cam = this.ra.camera, fpx = cam.projectionMatrix.elements[5] * innerHeight / 2;
    const a = Math.hypot(P[5][0] - P[17][0], P[5][1] - P[17][1]) / .075, b = Math.hypot(P[0][0] - P[9][0], P[0][1] - P[9][1]) / .09;   // px per metre
    const dist = fpx / Math.max(1, Math.max(a, b));
    const ray = this.ray(c), point = ray.origin.clone().addScaledVector(ray.direction, dist);
    const palm = Math.hypot(P[0][0] - P[9][0], P[0][1] - P[9][1]) || 1; const open = [8, 12, 16, 20].reduce((a, i) => a + Math.hypot(P[i][0] - P[0][0], P[i][1] - P[0][1]), 0) / 4 / palm;
    return {screen: c, dist, ray, point, open, tips: [8, 12].map(i => this.ray(P[i]))};
  }
  ray(s) { const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(s[0] / innerWidth * 2 - 1, -(s[1] / innerHeight) * 2 + 1), this.ra.camera); return rc.ray }
}
