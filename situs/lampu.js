// One lamp in a dark room: the visitor carries it. The pictures are Blender's; the shader only decides how much light each spot gets, and lets every facet flash
// when the lamp stands where Blender found that it lights this facet (kilau.webp: where, warna.webp: how, both from alat/cahaya.py). Between two pieces the light shrinks into a stone, travels as a spark and opens at the next one.
import { turning } from './putar.js'

const small = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600 ? '-hp' : ''
const $ = (s, o = document) => o.querySelector(s), $$ = (s, o = document) => [...o.querySelectorAll(s)]
const calm = matchMedia('(prefers-reduced-motion: reduce)')
// heart: the stone the light goes into. body: the piece in its picture, left top right bottom. crop: the part that has flashes (cahaya.py). fade: where a chain runs out of the picture. All 0..1 of the picture.
const PIECES = {
  meridian: { heart: [.458, .593], body: [.36, .56, .57, .80], crop: [.34, .54, .62, .84] },
  carissa: { heart: [.507, .546], body: [.10, .26, .92, .69], crop: [0, 0, 1, .70], fade: .22 },
  promise: { heart: [.41, .245], body: [.16, .13, .66, .61], crop: [.12, .10, .70, .64] },
  serpenti: { heart: [.382, .762], body: [.12, .06, .88, .83], crop: [.08, .03, .92, .87] },
  emerald: { heart: [.505, .751], body: [.14, .02, .86, .86], crop: [.10, 0, .92, .89] },
  knot: { heart: [.325, .415], body: [.28, .25, .72, .87], crop: [.23, .24, .76, .89] },
}
// wide: width of the picture (1 = height of the screen), and where the heart stands on the screen. On a phone the piece fills the room above its text
const SCENES = [
  { id: 'open', piece: 'meridian', wide: [1.45, .66, .40] },
  { id: 'meridian', piece: 'meridian', wide: [2.25, .30, .30] },
  { id: 'carissa', piece: 'carissa', wide: [1.3, .5, .62] },
  { id: 'promise', piece: 'promise', wide: [1.22, .665, .31] },
  { id: 'serpenti', piece: 'serpenti', wide: [.92, .435, .895] },
  { id: 'emerald', piece: 'emerald', wide: [1.05, .33, .80] },
  { id: 'knot', piece: 'knot', wide: [1.18, .565, .30] },
  { id: 'all' },
]
const names = Object.keys(PIECES), sections = SCENES.map((s) => document.getElementById(s.id)), texts = $$('.frame > div, #all h2')

const canvas = $('#room'), gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false })
const VERTEX = `#version 300 es
uniform vec4 box; uniform vec2 size; out vec2 p;
void main() { p = box.xy + vec2(gl_VertexID & 1, gl_VertexID >> 1) * box.zw; gl_Position = vec4(p.x / size.x * 2. - 1., 1. - p.y / size.y * 2., 0, 1); }`
const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D picture, place, tint; uniform vec4 box, view, crop; uniform vec3 lamp; uniform float power, rest, spark, fade; uniform vec2 heart;
in vec2 p; out vec4 colour;
const vec4 REACH = vec4(-.6, -.5, 1.6, 1.7);               // cahaya.py: what 0..1 in kilau.webp means, in widths of the picture
vec4 flash(vec2 uv, vec2 at) {                             // the light that the jewel throws back at this spot, and how much of this spot is jewel; at: the lamp, in widths of the picture
  vec2 q = (uv - crop.xy) / (crop.zw - crop.xy); vec4 sum = vec4(0);
  if (min(q.x, q.y) <= 0. || max(q.x, q.y) >= 1.) return sum;
  for (int k = 0; k < 2; k++) {
    vec2 h = vec2((q.x + float(k)) * .5, q.y); vec3 f = texture(place, h).rgb, c = texture(tint, h).rgb; vec2 away = at - mix(REACH.xy, REACH.zw, f.rg);
    sum.rgb += c * c * exp(-dot(away, away) * vec3(105., 120., 137.));      // red reaches a little further than blue: its fire
    sum.a += k == 0 ? f.b : 0.;
  }
  return sum;
}
float noise(vec2 q) { return fract(sin(dot(q, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  if (spark > 0.) {                                       // the light on its way: a glint with four thin rays, its rim in colours
    vec2 q = (p - heart) / box.z * 2.; float d = length(q);
    vec3 s = vec3(1.5, 1., .7) * 7e-5, core = s / (d * d + s) + .16 * exp(-d * vec3(15., 17., 20.));
    float rays = .0016 / (abs(q.y) + .0016) * exp(-abs(q.x) * 11.) + .0016 / (abs(q.x) + .0016) * exp(-abs(q.y) * 15.);
    colour = vec4(spark * (core + rays * vec3(1., .96, .9)) * smoothstep(1., .3, d), 1); return;
  }
  vec2 uv = (p - box.xy) / box.zw, e = min(uv, 1. - uv), v = min(p - view.xy, view.xy + view.zw - p) / view.zw;
  vec2 at = (lamp.xy - box.xy) / box.z, s = vec2(dFdx(uv.x), dFdy(uv.y)) * .25;      // four spots in each pixel, or a small picture shows whichever facet it happens to hit
  vec4 f = (flash(uv + s, at) + flash(uv - s, at) + flash(uv + vec2(s.x, -s.y), at) + flash(uv + vec2(-s.x, s.y), at)) * .25;
  float close = smoothstep(0., fade, e.x) * smoothstep(0., .04, e.y), broad = smoothstep(0., .34, e.x) * smoothstep(0., .28, e.y);
  float edge = mix(broad, close, f.a) * mix(smoothstep(0., .4, v.x), smoothstep(0., .05, v.x), f.a) * smoothstep(0., .12, v.y);      // the set ends softly in the dark, the jewel does not
  vec3 seen = pow(texture(picture, uv).rgb, vec3(2.2));
  vec2 away = p - lamp.xy; float d = length(away) / lamp.z, near = pow(1. / (1. + d * d), 1.7), far = pow(1. / (1. + d * d * .16), 1.7);
  vec3 light = seen * (rest + power * near) * (1. - .35 * f.a) + f.rgb * power * (1.6 * near + 1.1 * far);
  colour = vec4(pow(min(light * edge, 1.), vec3(1. / 2.2)) + (noise(p) - .5) / 255., 1);
}`
function program() {
  const g = gl.createProgram()
  for (const [kind, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) { const s = gl.createShader(kind); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(g, s) }
  gl.linkProgram(g)
  if (!gl.getProgramParameter(g, gl.LINK_STATUS)) { console.error(gl.getProgramInfoLog(g)); return null }
  gl.useProgram(g); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE)
  const u = Object.fromEntries(['box', 'size', 'picture', 'place', 'tint', 'crop', 'fade', 'view', 'lamp', 'power', 'rest', 'spark', 'heart'].map((n) => [n, gl.getUniformLocation(g, n)]))
  gl.uniform1i(u.place, 1); gl.uniform1i(u.tint, 2)
  return u
}
let u = gl && program()
document.documentElement.classList.toggle('lit', !!u)
document.documentElement.classList.add('move')

const load = (url, numbers) => fetch(url).then((r) => { if (!r.ok) throw r.status; return r.blob() }).then((b) => createImageBitmap(b, numbers ? { colorSpaceConversion: 'none', premultiplyAlpha: 'none' } : {}))
function texture(bitmap, sharp) {
  const t = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bitmap)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, sharp ? gl.NEAREST : gl.LINEAR)
  if (sharp) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); else { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR) }
  bitmap.close()
  return t
}
function fetchPiece(name) {
  const p = PIECES[name]
  if (!u || p.wanted) return
  p.wanted = true
  Promise.all([load(`aset/${name}/adegan${small}.webp`), load(`aset/${name}/kilau${small}.webp`, true), load(`aset/${name}/warna${small}.webp`)])
    .then(([a, b, c]) => { p.picture = texture(a); p.place = texture(b, true); p.tint = texture(c, true); p.since = performance.now() }, () => setTimeout(() => { p.wanted = false; fetchPiece(name) }, 3000))
}

// ---- where everything is ----
let W = 1, H = 1, dpr = 1, wide = true, room = 1
function measure() {
  const r = canvas.getBoundingClientRect()
  W = r.width; H = innerHeight; room = r.height; dpr = Math.min(devicePixelRatio || 1, 2, 2560 / Math.max(W, 1)); wide = W > 1000 && W > H
  SCENES.forEach((s, i) => { s.free = sections[i].querySelector('.frame > div')?.offsetTop ?? H })
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(room * dpr)
}
function place(scene) {                                    // the picture of a scene on the screen: left, top, width, height
  const [a, b] = PIECES[scene.piece].heart
  if (!wide) {
    const [l, t, r, d] = PIECES[scene.piece].body, top = 62, free = Math.max(H * .3, scene.free - top - 14), w = Math.min(W * (scene.id === 'open' ? .5 : .9) / (r - l), free / (d - t) / 1.25)
    return [W / 2 - (l + r) / 2 * w, top + free / 2 - (t + d) / 2 * w * 1.25, w, w * 1.25]
  }
  const [size, x, y] = scene.wide, w = size * Math.min(H, W * .6), h = w * 1.25
  return [x * W - a * w, y * H - b * h, w, h]
}
function shelf(i) {                                        // one of the six in the last picture, and the strip of the screen that is its own; it scrolls with its label
  const { top, height: A } = sections.at(-1).getBoundingClientRect()
  const [a, b, c, d] = PIECES[names[i]].body, cell = wide ? [i * W / 6, top + A * .23, W / 6, A * .62] : [i % 2 * W / 2, top + 118 + (A - 118) / 3 * (i >> 1), W / 2, (A - 118) / 3 - 34]
  const w = Math.min(cell[2] * (wide ? .8 : .74) / (c - a), cell[3] / (d - b) / 1.25), h = w * 1.25
  return { box: [cell[0] + cell[2] / 2 - (a + c) / 2 * w, cell[1] + cell[3] / 2 - (b + d) / 2 * h, w, h], view: wide ? [cell[0] - W * .02, top, cell[2] + W * .04, A] : [cell[0] - 8, cell[1] - 20, cell[2] + 16, cell[3] + 40] }
}
const heartOf = (scene) => { if (!scene.piece) return [W / 2, H * .5]; const [x, y, w, h] = place(scene), [a, b] = PIECES[scene.piece].heart; return [x + a * w, y + b * h] }

// ---- the lamp ----
const lamp = { x: 0, y: 0, to: null, at: -1e9, idle: 1 }
addEventListener('pointermove', (e) => { lamp.to = [e.clientX, e.clientY]; lamp.at = performance.now(); wake() }, { passive: true })
addEventListener('touchmove', (e) => { const t = e.touches[0]; lamp.to = [t.clientX, t.clientY]; lamp.at = performance.now(); wake() }, { passive: true })
let moved = 0                                              // when the page was last scrolled
addEventListener('scroll', () => { moved = performance.now(); wake() }, { passive: true })

const ease = (k) => k * k * (3 - 2 * k), clamp = (k) => Math.min(1, Math.max(0, k)), mix = (a, b, k) => a + (b - a) * k
let jump = null                                            // a click in the menu: { from, to, u }
function whereAmI() {                                      // the scene, the next one, and how far the change is (0..1)
  if (jump) return [jump.from, jump.to, clamp(jump.u)]
  const y = scrollY, tops = sections.map((s) => s.offsetTop)
  let i = 0
  while (i < tops.length - 1 && y >= tops[i + 1]) i++
  if (i === tops.length - 1) return [i, i, 0]
  return [i, i + 1, clamp(((y - tops[i]) / (tops[i + 1] - tops[i]) - .2) / .62)]
}
function go(to) {
  const [a, b, k] = whereAmI(), from = k > .5 ? b : a
  close()
  if (calm.matches || !u || from === to) { scrollTo({ top: sections[to].offsetTop, behavior: 'instant' }); return }
  jump = { from, to, u: 0 }
  if (SCENES[to].piece) fetchPiece(SCENES[to].piece); else names.forEach(fetchPiece)
  wake()
}
for (const a of $$('a[href^="#"]')) a.addEventListener('click', (e) => { const to = SCENES.findIndex((s) => '#' + s.id === a.hash); if (to >= 0) { e.preventDefault(); go(to); sections[to].querySelector('h1, h2').parentElement.querySelector('button, a')?.focus({ preventScroll: true }) } })

// ---- every side ----
const table = $('#table'), pen = table.getContext('2d'), rad = Math.PI / 180
const open = { i: -1, k: 0, to: 0, angle: 0, own: 0, speed: 0, glide: null, side: null }
let held = null
const ROUND = { frame: [-360, -360, 360, 360], step: 2, sides: { turn: Array.from({ length: 180 }, (_, k) => k * 2), open: [] }, tile: [68, 68], columns: 16, scale: 4 }      // what bahan.py prints
function seat() {                                          // where the table stands: over the piece it belongs to
  const s = SCENES[open.i]
  if (!s?.piece) return
  const [x, y, w, h] = place(s), [a, b, c, d] = PIECES[s.piece].body, split = wide && $('.split', sections[open.i])
  let L = 0, R = W                                         // between two columns of text it stays between them
  if (split) { const t = document.createRange(); t.selectNodeContents($('h2', split)); L = t.getBoundingClientRect().right; R = split.lastElementChild.getBoundingClientRect().left }
  const size = wide ? Math.min(H * .98, W * .62, split ? (R - L) * 1.06 : W) : Math.min(W * 1.02, (H - 158) / .88)      // the jewel fills .87 to .94 of its picture; on a phone it gets all between menu and buttons
  const cx = !wide ? W / 2 : split ? (L + R) / 2 : Math.min(W - size * .42, Math.max(size * .42, x + (a + c) / 2 * w)), cy = wide ? H * .53 : 62 + (H - 158) / 2
  Object.assign(table.style, { left: `${cx - size / 2}px`, top: `${cy - size / 2}px`, width: `${size}px`, height: `${size}px` })
  const px = Math.round(size * Math.min(devicePixelRatio || 1, 2))
  if (table.width !== px) table.width = table.height = px
}
function show(i) {
  const p = PIECES[SCENES[i].piece]
  if (!p.side) p.side = turning(SCENES[i].piece, ROUND, () => wake())
  p.side.want(2)
  Object.assign(open, { i, to: 1, side: p.side, own: 0, speed: 0, glide: { from: calm.matches ? 0 : -150, to: 0, speed: 0, long: 2.2, t: 0 } })
  for (const s of sections) s.classList.toggle('turned', s === sections[i])
  seat(); table.classList.add('on'); table.tabIndex = 0
  const b = $('.turn', sections[i]); b.textContent = 'Back to the lamp'
  wake()
}
function close() { if (open.i < 0 || !open.to) return; open.to = 0; sections[open.i].classList.remove('turned'); table.tabIndex = -1; $('.turn', sections[open.i]).textContent = 'See it from every side'; wake() }
for (const b of $$('.turn')) {
  const i = SCENES.findIndex((s) => s.id === b.closest('section').id)
  b.addEventListener('click', () => { if (open.i === i && open.to) close(); else show(i) })
  b.addEventListener('pointerenter', () => { const n = SCENES[i].piece; PIECES[n].side ??= turning(n, ROUND, () => wake()); PIECES[n].side.want(1) })
}
addEventListener('keydown', (e) => { if (e.key === 'Escape') close() })
table.addEventListener('pointerdown', (e) => { if (!open.to) return; table.setPointerCapture(e.pointerId); held = { id: e.pointerId, last: e.clientX, trail: [[e.timeStamp, e.clientX]] }; if (open.glide) { open.own = open.angle; open.glide = null } table.classList.add('held') })
table.addEventListener('pointermove', (e) => {
  if (e.pointerId !== held?.id) return
  open.own += (e.clientX - held.last) * 200 / table.clientWidth; held.last = e.clientX
  held.trail.push([e.timeStamp, e.clientX]); while (held.trail.length > 2 && e.timeStamp - held.trail[0][0] > 90) held.trail.shift()
  wake()
})
for (const k of ['pointerup', 'pointercancel']) table.addEventListener(k, (e) => {
  if (e.pointerId !== held?.id) return
  const [[a, x], [b, y]] = [held.trail[0], held.trail.at(-1)], speed = b > a && e.timeStamp - b < 60 ? (y - x) / (b - a) * 1000 * 200 / table.clientWidth : 0
  held = null; table.classList.remove('held'); release(speed, Math.round((open.own + speed / 3.2) / 2) * 2)
})
table.addEventListener('keydown', (e) => { const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (k) { e.preventDefault(); release(0, Math.round((open.glide?.to ?? open.own) / 2) * 2 + k * 30) } })
function release(speed, to) {                              // where it stops is decided now, and one curve leads there without a snap at the end
  const same = Math.abs(speed) > 2 && speed * (to - open.own) > 0, long = same ? Math.max(.35, Math.min(Math.abs(4 * (to - open.own) / speed), 1.6)) : .7
  open.glide = { from: open.own, to, speed: same ? Math.min(Math.abs(speed), Math.abs(4 * (to - open.own) / long)) * Math.sign(speed) : 0, long, t: 0 }; wake()
}
function turn(dt) {
  const g = open.glide, was = open.angle
  if (g) {
    const u = calm.matches ? 1 : Math.min((g.t += dt) / g.long, 1), far = g.to - g.from, v = g.speed * g.long
    open.own = g.from + v * u + (3 * far - 2 * v) * u * u + (v - 2 * far) * u * u * u
    if (u === 1) { open.own = g.to; open.glide = null }
  }
  open.angle += (open.own - open.angle) * (held ? 1 - Math.exp(-dt * 60) : 1)
  if (Math.abs(open.own - open.angle) < .02) open.angle = open.own
  open.speed = dt ? (open.angle - was) / dt : 0
  open.k = calm.matches ? open.to : clamp(open.k + (open.to ? dt / .7 : -dt / .5))
  table.style.opacity = ease(clamp(open.k * 1.6 - .6))
  if (!open.k && !open.to) { table.classList.remove('on'); open.i = -1; return }
  const size = table.width, way = ((open.angle % 360) + 360) % 360
  pen.clearRect(0, 0, size, size)
  open.side.paint(pen, [size / 2, size / 2], size / 720, way, Math.abs(open.speed) > 900 ? 0 : open.speed, dt, 1)
  table.setAttribute('aria-valuenow', Math.round(way) % 360)
}

// ---- one frame ----
function quad(box, view, light, reach, power, rest, piece) {
  const age = clamp((performance.now() - piece.since) / 900)
  gl.uniform4f(u.box, ...box.map((v) => v * dpr)); gl.uniform4f(u.view, ...view.map((v) => v * dpr))
  gl.uniform3f(u.lamp, light[0] * dpr, light[1] * dpr, reach * dpr); gl.uniform1f(u.power, power * age); gl.uniform1f(u.rest, rest * age); gl.uniform1f(u.spark, 0)
  gl.uniform4f(u.crop, ...piece.crop); gl.uniform1f(u.fade, piece.fade ?? .05)
  gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, piece.tint); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, piece.place); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, piece.picture)
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
}
function star([x, y], power) {
  const r = Math.min(W, H) * .5
  gl.uniform4f(u.box, (x - r) * dpr, (y - r) * dpr, 2 * r * dpr, 2 * r * dpr); gl.uniform2f(u.heart, x * dpr, y * dpr); gl.uniform1f(u.spark, power)
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
}
function draw(scene, shrink, power, box) {                 // shrink 0: the lamp is in the visitor's hand; 1: it has gone into the stone
  const base = wide ? Math.min(W, H * 1.7) : W * 1.25
  if (scene.piece) {
    const p = PIECES[scene.piece]
    fetchPiece(scene.piece)
    if (!p.picture) return
    const [x, y, w, h] = box ?? place(scene), heart = [x + p.heart[0] * w, y + p.heart[1] * h], k = ease(shrink)
    quad([x, y, w, h], [-1e5, -1e5, 2e5, 2e5], [mix(lamp.x, heart[0], k), mix(lamp.y, heart[1], k)], base * mix(.30, .012, 1 - (1 - k) ** 2), power * mix(1.15, 1.6, k), .012 * power * (1 - k), p)
  } else for (let i = 0; i < names.length; i++) {
    const p = PIECES[names[i]]
    fetchPiece(names[i])
    if (!p.picture) continue
    const { box, view } = shelf(i), k = ease(shrink)
    quad(box, view, [mix(lamp.x, W / 2, k), mix(lamp.y, H / 2, k)], base * mix(.26, .02, k), power * (1 - k) * 1.2, .06 * power * (1 - k), p)
  }
}
let last = 0, waiting = 0, active = -1
function wake() { if (!waiting) waiting = requestAnimationFrame(frame) }
function frame(now) {
  waiting = 0
  // a phone that nobody touches: the lamp wanders on with half the pictures, for its battery
  if (small && now - last < 30 && now - lamp.at > 4400 && now - moved > 400 && !jump && !held && !open.glide && open.k === open.to) return wake()
  const dt = Math.min((now - last) / 1000, .05); last = now
  if (jump) {
    const was = jump.u; jump.u += dt / 1.25
    if (was < .5 && jump.u >= .5) scrollTo({ top: sections[jump.to].offsetTop, behavior: 'instant' })
    if (jump.u >= 1) jump = null
  }
  const [a, b, k] = whereAmI(), scene = SCENES[k > .5 ? b : a], home = heartOf(scene)
  // nobody holds the lamp: it wanders round the stone by itself
  const quiet = calm.matches ? 1 : clamp((now - lamp.at - 2600) / 1800), size = Math.min(W, H)
  const drift = calm.matches ? home : [home[0] + Math.cos(now / 2100) * size * .24, home[1] + Math.sin(now / 1500) * size * .13 - size * .04]
  const to = lamp.to ? [mix(lamp.to[0], drift[0], ease(quiet)), mix(lamp.to[1], drift[1], ease(quiet))] : drift, follow = calm.matches ? 1 : 1 - Math.exp(-dt * 7)
  if (!lamp.set) { [lamp.x, lamp.y] = to; lamp.set = true }
  lamp.x += (to[0] - lamp.x) * follow; lamp.y += (to[1] - lamp.y) * follow
  if (open.i >= 0 || open.to) { if (open.to && open.i !== (k > .5 ? b : a) || open.to && k > .12 && k < .88) close(); turn(dt) }
  if (u) {
    gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(u.size, canvas.width, canvas.height)
    gl.clearColor(5 / 255, 5 / 255, 5 / 255, 1); gl.clear(gl.COLOR_BUFFER_BIT)
    const dark = 1 - ease(clamp(open.k * 1.6))
    if (!dark) {                                           // the turning piece covers the room
    } else if (k > 0 && SCENES[a].piece && SCENES[a].piece === SCENES[b].piece) {                       // the same piece: only closer
      const e = ease(k), p = place(SCENES[a]), q = place(SCENES[b]), z = (q[2] / p[2]) ** e, w = p[2] * z, [x0, y0] = heartOf(SCENES[a]), [x1, y1] = heartOf(SCENES[b]), h = PIECES[SCENES[a].piece].heart
      draw(SCENES[a], 0, dark, [mix(x0, x1, e) - h[0] * w, mix(y0, y1, e) - h[1] * w * 1.25, w, w * 1.25])
    } else {
      if (k < .5) draw(SCENES[a], clamp(k / .42), dark * (1 - clamp((k - .42) / .08))); else draw(SCENES[b], clamp((1 - k) / .42), 1 - clamp((.58 - k) / .08))
      const bright = Math.exp(-(((k - .5) / .17) ** 2))
      if (k > .05 && k < .95) { const [x0, y0] = heartOf(SCENES[a]), [x1, y1] = heartOf(SCENES[b]), e = ease(clamp((k - .3) / .4)); star([mix(x0, x1, e), mix(y0, y1, e) - Math.sin(e * Math.PI) * H * .06], bright) }
    }
  }
  const on = k > .5 ? b : a
  if (on !== active) { active = on; for (const l of $$('nav a')) if (l.hash === '#' + SCENES[on].id) { l.setAttribute('aria-current', 'true'); l.parentElement.scrollTo({ left: l.offsetLeft - (l.parentElement.clientWidth - l.offsetWidth) / 2, behavior: calm.matches ? 'instant' : 'smooth' }) } else l.removeAttribute('aria-current'); const next = SCENES[on + 1]; if (next?.piece) fetchPiece(next.piece); else names.forEach(fetchPiece) }
  for (const t of texts) {                                 // gone as soon as it leaves its place: never under the menu, never over the piece
    const i = sections.indexOf(t.closest('section')), { top } = (t.closest('.frame') ?? t).getBoundingClientRect()
    t.classList.toggle('in', !(jump && i === jump.from) && (SCENES[i].piece ? top < H * .35 && top > -40 : top < H * .84 && top > 58))
  }
  const loading = Object.values(PIECES).some((p) => p.wanted && (!p.picture || now - p.since < 1000))
  if (!document.hidden && (!calm.matches || jump || loading || open.k !== open.to || open.glide || held)) wake()
}
addEventListener('resize', () => { measure(); seat(); wake() }); document.addEventListener('visibilitychange', () => { last = performance.now(); wake() })
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); u = null; document.documentElement.classList.remove('lit') })
canvas.addEventListener('webglcontextrestored', () => { u = program(); document.documentElement.classList.toggle('lit', !!u); for (const p of Object.values(PIECES)) p.wanted = p.picture = p.place = p.tint = null; wake() })

const film = $('dialog'), video = $('video', film)
for (const b of $$('.film')) b.addEventListener('click', () => {
  const n = SCENES.find((s) => s.id === b.closest('section').id).piece
  if (!video.src.includes(`/${n}/`)) { video.poster = `aset/${n}/adegan-hp.webp`; video.src = `aset/${n}/film.mp4` }
  film.showModal(); video.play().catch(() => {})
})
film.addEventListener('close', () => video.pause()); film.addEventListener('click', (e) => { if (e.target === film) film.close() })
measure(); wake()
document.fonts.ready.then(() => { measure(); wake() })
