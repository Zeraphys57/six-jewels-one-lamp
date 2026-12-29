// A jewel from every side: Blender's pictures, one every two degrees, and between two of them their pixels moved to where they are then (alir.js).
// Without WebGL2, or while a picture is not there yet: the nearest one alone, never two angles mixed.
import { buatPelukis } from './alir.js'

export const lite = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600      // a phone: every second side
const sheet = document.createElement('canvas'), out = document.createElement('canvas'), mask = document.createElement('canvas')
const pen = out.getContext('2d'), saves = !!navigator.connection?.saveData
const LIMIT = matchMedia('(pointer: coarse)').matches ? 64e6 : 150e6, FETCH = 6, UNPACK = Math.min(navigator.hardwareConcurrency || 4, 6), RIM = 0.04
let gl = buatPelukis(sheet), era = 0, memory = 0
const open = new Map(), busy = new Set(), all = []          // unpacked pictures, the one longest unused first
sheet.addEventListener('webglcontextlost', (e) => { e.preventDefault(); drop(); gl = null })
sheet.addEventListener('webglcontextrestored', () => { drop(); gl = buatPelukis(sheet) })
function drop() { for (const x of open.values()) x.free(); open.clear(); busy.clear(); memory = 0; era++; for (const w of all) w.flows() }

export const melt = (degrees) => { const k = Math.min(1, Math.max(0, (Math.abs(((degrees % 360) + 540) % 360 - 180) - 138) / 18)); return k * k * (3 - 2 * k) }      // how much of the open bracelet

export function turning(path, { frame, step, sides, tile, columns, scale }, wanted) {
  const n = 360 / step, every = lite ? 2 : 1, wrap = (k) => ((k % n) + n) % n, have = new Map(), left = new Map(), flow = {}
  const info = { kotak: [0, 0, tile[0] * 16, tile[1] * 16], alir: { kolom: columns, petak: tile, skala: scale } }
  let level = -1, running = 0, failed = 0, here = 0, last = 0
  for (const kind of ['turn', 'open']) for (const d of sides[kind]) if (d % (every * step) === 0) left.set(`${kind}-${String(d).padStart(3, '0')}`, [d, kind === 'open' ? (d % 12 ? d % 4 ? 2 : 1 : 0) : d % 24 ? d % 8 ? 2 : 1 : 0])
  const key = (kind, k) => `${kind}-${String(wrap(k) * step).padStart(3, '0')}`, id = (name) => `${path} ${name}`
  const away = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180)
  const get = async (name) => { const r = await fetch(`aset/${path}/putar${lite && !name.endsWith('alir') ? '-hp' : ''}/${name}.webp`); if (!r.ok) throw r.status; return r.blob() }
  const self = {
    flows() { for (const k in flow) delete flow[k]; if (level >= 0) load() },
    want(l) { if (saves && l < 2) return; if (l > level) { level = l; load() } },        // 0: a few sides, 1: every eighth degree, 2: all
    get some() { return have.size > 0 },
    paint,
  }
  all.push(self)
  function load() {
    if (gl) for (const kind of ['turn', 'open']) if (sides[kind].length && !(kind in flow) && level > 0) {
      const now = era
      flow[kind] = null                                    // numbers and not colours: nothing may adapt them to the screen
      get(`${kind}-alir`).then((b) => createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }))
        .then((b) => { if (now === era && gl) flow[kind] = gl.unggah(b); b.close(); wanted() }, () => setTimeout(() => { delete flow[kind]; load() }, 3000))
    }
    while (running < FETCH) {
      let best = null, value = Infinity
      for (const [name, [d, l]] of left) { const v = l * 1000 + away(d, here); if (l <= level && v < value) { best = name; value = v } }
      if (!best) return
      const entry = left.get(best)
      left.delete(best); running++
      get(best).then((b) => have.set(best, b), () => { failed++; setTimeout(() => { left.set(best, entry); load() }, Math.min(500 * 2 ** (failed / FETCH), 1e4)) })
        .finally(() => { running--; load(); wanted() })
    }
  }
  function unpack(name) {
    const k = id(name), x = open.get(k), now = era
    if (x) { open.delete(k); open.set(k, x); return }
    if (!have.has(name) || busy.has(k) || busy.size >= UNPACK) return
    busy.add(k)
    createImageBitmap(have.get(name)).then((b) => {
      if (now !== era) return b.close()
      let texture = gl ? null : b
      const x = { size: b.width * b.height * 4, w: b.width, h: b.height, ready: () => { if (!texture) { texture = gl.unggah(b); b.close() } return texture }, free: () => { if (gl && texture) gl.buang(texture); else b.close() } }
      open.set(k, x); memory += x.size
      for (const [old, y] of open) { if (memory <= LIMIT || y === x) break; memory -= y.size; y.free(); open.delete(old) }
    }, () => {}).finally(() => { if (now === era) busy.delete(k); wanted() })
  }
  // One picture of a kind at an angle, into the hidden canvas. Returns the angle it really shows, or null.
  function one(kind, degrees, speed, dt, alpha, w, h) {
    const pos = degrees / step, k0 = Math.floor(pos + 1e-4), passed = Math.abs(speed) * dt / step, jump = passed > 1 ? 2 : every, way = speed < 0 ? -1 : 1
    const near = (ok) => { const c = Math.round(pos), s = pos < c ? -1 : 1; for (let k = 0; k <= n / 2; k++) for (const j of [c + s * k, c - s * k]) if (ok(key(kind, j))) return j; return null }
    const pair = (ok) => { const a = [k0, k0 - 1].find((k) => ok(key(kind, k))), b = [k0 + 1, k0 + 2].find((k) => ok(key(kind, k))); return a !== undefined && b !== undefined && b - a <= 2 ? [a, b] : null }
    const inside = pos - k0 > 1e-4, has = (k) => have.has(k), is = (k) => open.has(id(k))
    if (passed <= 1) { if (inside) for (const k of pair(has) ?? []) unpack(key(kind, k)); const k = near(has); if (k !== null) unpack(key(kind, k)) }
    const start = Math.round((pos + (passed > 1 ? speed * 0.025 / step : 0)) / jump) * jump, many = speed ? Math.min(3 + Math.ceil(passed * 0.12 / dt / jump), 9) : 2
    for (let k = 0; k < many; k++) { const name = key(kind, start + way * (k + (passed <= 1)) * jump); if (has(name)) unpack(name) }
    let a = near(is), b = a, z = 0, mix = 0
    if (a === null) return null
    if (inside && gl && flow[kind]) {
      const two = passed <= jump && pair(is)
      if (two) { [a, b] = two; z = mix = (pos - a) / (b - a) }
      else if (Math.abs(a - pos) <= 2) {                    // one is ready: move that one alone to this angle
        mix = a > pos ? 1 : 0
        if (mix) a = b - Math.ceil(b - pos); else b = a + Math.ceil(pos - a)
        if ([a, b - 1].every((k) => sides[kind].includes(wrap(k) * step))) z = (pos - a) / (b - a); else { a = b = mix ? b : a; mix = 0 }
      }
    }
    const A = mix < 1 ? open.get(id(key(kind, a))) : null, B = mix > 0 ? open.get(id(key(kind, b))) : null, x = A ?? B
    pen.globalAlpha = alpha
    if (gl) {
      gl.gambar(w, h, A?.ready(), B?.ready(), z, mix, flow[kind], [wrap(a), b - a > 1 ? wrap(a + 1) : -1], info)
      pen.drawImage(sheet, 0, 0, w, h, 0, 0, w, h)
    } else pen.drawImage(x.ready(), 0, 0, w, h)
    pen.globalAlpha = 1
    return ((a + z * (b - a)) * step % 360 + 360) % 360
  }
  function rim(w, h) {
    mask.width = w; mask.height = h
    const m = mask.getContext('2d'), e = Math.min(w, h) * RIM
    m.fillRect(0, 0, w, h); m.globalCompositeOperation = 'destination-in'
    for (const [a, b, c, d, l] of [[0, 0, w, 0, w], [w, 0, 0, 0, w], [0, 0, 0, h, h]]) {      // not at the foot: there the picture ends with the screen
      const g = m.createLinearGradient(a, b, c, d); g.addColorStop(0, '#0000'); g.addColorStop(e / l, '#000'); g.addColorStop(1, '#000'); m.fillStyle = g; m.fillRect(0, 0, w, h)
    }
  }
  // The jewel at an angle onto the page. Returns the angle that is shown, or null when there is no picture yet.
  function paint(c, at, zoom, degrees, speed, dt, alpha) {
    here = degrees
    if (!have.size) return null
    const big = Math.min(1, 1500 / ((frame[2] - frame[0]) * zoom)), w = Math.round((frame[2] - frame[0]) * zoom * big), h = Math.round((frame[3] - frame[1]) * zoom * big), o = sides.open.length ? melt(degrees) : 0
    if (out.width !== w || out.height !== h) { out.width = w; out.height = h; rim(w, h); last = 0 }
    pen.globalCompositeOperation = 'source-over'
    let seen = o < 1 ? one('turn', degrees, speed, dt, 1, w, h) : null
    if (o > 0) { const s = one('open', degrees, speed, dt, seen === null ? 1 : o, w, h); if (s !== null && (seen === null || o > 0.5)) seen = s }
    if (seen === null) return null
    pen.globalCompositeOperation = 'destination-in'; pen.drawImage(mask, 0, 0)
    c.globalAlpha = alpha
    c.drawImage(out, at[0] + frame[0] * zoom, at[1] - frame[3] * zoom, (frame[2] - frame[0]) * zoom, (frame[3] - frame[1]) * zoom)
    c.globalAlpha = 1
    return seen
  }
  return self
}
