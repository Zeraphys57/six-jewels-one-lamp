# Six jewels, one lamp

A sample page with six pieces of jewellery in a dark room. Your pointer or your finger is the lamp: carry it past a piece and its stones and metal flash where they would. Each piece can be turned by hand, and three of them have a film.

Plain HTML, CSS and JavaScript, no build step. To open it on your computer you need Node: `node alat/server.mjs`, then http://127.0.0.1:4175

- The pieces are 3D models rendered in Blender. For every pixel Blender recorded where a lamp has to stand to make it flash, and a WebGL2 shader plays that back (`situs/lampu.js`).
- Each piece was rendered from 180 sides (`situs/putar.js`); a second shader makes the angles in between from the motion of the pixels (`situs/alir.js`).
- Phones get smaller pictures and a layout of their own. Without WebGL2 the page shows still pictures.
- The typeface is TikTok Sans (SIL Open Font License, `situs/aset/huruf/OFL.txt`).

Sample site by Bryan Jacquellino. Meridian is an original design. The other five are studies of existing pieces, made from public photographs. Not affiliated with Bvlgari, Graff, Tiffany & Co. or Sotheby's; their names and designs belong to them.
