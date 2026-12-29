// Botol di antara dua sudut: piksel gambar A dan B digeser ke tempatnya masing-masing, lalu disatukan. Dengan membaurkan saja
// tulisannya dobel; dengan sudut terdekat saja gerakan pelan melompat-lompat. Arah gesernya ada di <slug>-<format>-alir.webp,
// satu petak per langkah: merah = 128 + skala * ke kanan, hijau = 128 + skala * ke bawah, dalam piksel kotak.
const TITIK = `#version 300 es
out vec2 uv;
void main() {
  uv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0;
  gl_Position = vec4(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, 0.0, 1.0);
}`;
const WARNA = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D a, b, alir;
uniform float z, campur, skala; // z: letak di antara a dan b. campur: 0 hanya a, 1 hanya b
uniform vec2 kotak, petak;
uniform ivec3 langkah; // petak pertama, petak kedua atau -1, jumlah kolom
in vec2 uv;
out vec4 warna;

vec2 geser(int i) { // dijepit setengah teksel, supaya petak tetangga tidak ikut terbaca
  vec2 t = clamp(uv * petak, vec2(0.5), petak - 0.5) + vec2(i % langkah.z, i / langkah.z) * petak;
  return (texture(alir, t / vec2(textureSize(alir, 0))).rg * 255.0 - 128.0) / skala;
}
vec3 baca(sampler2D g, vec2 di) { // Catmull-Rom, sembilan bacaan; dengan bilinear ketajamannya turun jauh
  vec2 n = vec2(textureSize(g, 0)), p = di * n, c = floor(p - 0.5) + 0.5, f = p - c;
  vec2 w0 = f * (-0.5 + f * (1.0 - 0.5 * f)), w1 = 1.0 + f * f * (-2.5 + 1.5 * f), w2 = f * (0.5 + f * (2.0 - 1.5 * f)), w3 = f * f * (-0.5 + 0.5 * f), w = w1 + w2;
  vec2 k = (c - 1.0) / n, m = (c + w2 / w) / n, l = (c + 2.0) / n;
  return (texture(g, k).rgb * w0.x + texture(g, vec2(m.x, k.y)).rgb * w.x + texture(g, vec2(l.x, k.y)).rgb * w3.x) * w0.y
    + (texture(g, vec2(k.x, m.y)).rgb * w0.x + texture(g, m).rgb * w.x + texture(g, vec2(l.x, m.y)).rgb * w3.x) * w.y
    + (texture(g, vec2(k.x, l.y)).rgb * w0.x + texture(g, vec2(m.x, l.y)).rgb * w.x + texture(g, l).rgb * w3.x) * w3.y;
}
void main() {
  if (z == 0.0) { warna = vec4(baca(a, uv), 1.0); return; }
  vec2 f = geser(langkah.x);
  if (langkah.y >= 0) f += geser(langkah.y);
  f /= kotak;
  vec3 A = campur < 1.0 ? baca(a, uv - z * f) : vec3(0.0), B = campur > 0.0 ? baca(b, uv + (1.0 - z) * f) : vec3(0.0);
  warna = vec4(mix(A, B, campur), 1.0);
}`;

// Satu kanvas WebGL2 untuk semua dunia. null kalau perambannya tidak bisa; pemutarnya lalu memakai sudut terdekat.
export function buatPelukis(kanvas) {
  const gl = kanvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false });
  if (!gl || gl.isContextLost()) return null;
  const program = gl.createProgram();
  for (const [jenis, isi] of [[gl.VERTEX_SHADER, TITIK], [gl.FRAGMENT_SHADER, WARNA]]) {
    const s = gl.createShader(jenis);
    gl.shaderSource(s, isi); gl.compileShader(s); gl.attachShader(program, s);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const u = Object.fromEntries(['a', 'b', 'alir', 'z', 'campur', 'skala', 'kotak', 'petak', 'langkah'].map((n) => [n, gl.getUniformLocation(program, n)]));
  gl.uniform1i(u.b, 1); gl.uniform1i(u.alir, 2);
  const pasang = (slot, t) => { gl.activeTexture(gl.TEXTURE0 + slot); gl.bindTexture(gl.TEXTURE_2D, t); };

  return {
    unggah(bitmap) {
      const t = gl.createTexture();
      pasang(3, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, bitmap);
      for (const [n, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, n, v);
      return t;
    },
    buang: (t) => gl.deleteTexture(t),
    // Menggambar di pojok kiri atas kanvas, seukuran w x h. Selain a, semuanya hanya dipakai di antara dua sudut.
    gambar(w, h, a, b, z, campur, alir, langkah, { kotak: [, , lebar, tinggi], alir: { kolom, petak, skala } = {} }) {
      // Hanya membesar: mengubah ukurannya tiap kali dua dunia tampil bersama akan tersendat.
      if (kanvas.width < w || kanvas.height < h) { kanvas.width = Math.max(kanvas.width, w); kanvas.height = Math.max(kanvas.height, h); }
      gl.viewport(0, kanvas.height - h, w, h);
      pasang(0, a);
      gl.uniform1f(u.z, z);
      if (z) {
        pasang(1, b); pasang(2, alir);
        gl.uniform1f(u.campur, campur); gl.uniform1f(u.skala, skala); gl.uniform2f(u.kotak, lebar, tinggi); gl.uniform2f(u.petak, ...petak); gl.uniform3i(u.langkah, ...langkah, kolom);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
