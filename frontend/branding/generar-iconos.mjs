// Genera los íconos de la PWA y los logos a partir de la imagen de la mascota.
// Quita el fondo blanco (relleno desde los bordes, así no borra los brillos de los ojos),
// recorta el dibujo y compone cada PNG sobre el fondo rosa de la marca.
//
// Requiere Chrome con depuración remota en el puerto 9333:
//   "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --remote-debugging-port=9333
// Uso (desde frontend/):
//   node branding/generar-iconos.mjs branding/cerdito-original.jpeg /tmp/iconos
// Después copia icon-*, maskable-*, apple-touch-icon y favicon-32 a public/icons/,
// y logo.png y cerdito.png a public/brand/.
const [, , src, out] = process.argv; const fs = await import('node:fs');
const b64 = fs.readFileSync(src).toString('base64');
const tgt = await (await fetch('http://127.0.0.1:9333/json/new?about:blank', { method: 'PUT' })).json();
const ws = new WebSocket(tgt.webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const pend = new Map(); const logs = [];
ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } if (d.method === 'Runtime.exceptionThrown') logs.push(JSON.stringify(d.params.exceptionDetails).slice(0, 400)); };
const send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (e) => { const r = await send('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 500)); return r.result.result.value; };
await send('Runtime.enable'); await send('Page.enable');
const res = await ev(`(async () => {
  const img = new Image(); img.src = 'data:image/jpeg;base64,${b64}'; await img.decode();
  const W = img.width, H = img.height;
  const c = new OffscreenCanvas(W, H); const x = c.getContext('2d'); x.drawImage(img, 0, 0);
  const d = x.getImageData(0, 0, W, H); const p = d.data;
  const claro = (i) => p[i] > 228 && p[i + 1] > 228 && p[i + 2] > 228;
  // Relleno desde los bordes: solo el blanco conectado al exterior se vuelve transparente.
  const vis = new Uint8Array(W * H); const pila = [];
  for (let i = 0; i < W; i++) pila.push(i, (H - 1) * W + i);
  for (let j = 0; j < H; j++) pila.push(j * W, j * W + W - 1);
  while (pila.length) {
    const k = pila.pop(); if (vis[k]) continue; if (!claro(k * 4)) continue;
    vis[k] = 1; p[k * 4 + 3] = 0;
    const px = k % W, py = (k / W) | 0;
    if (px > 0) pila.push(k - 1); if (px < W - 1) pila.push(k + 1); if (py > 0) pila.push(k - W); if (py < H - 1) pila.push(k + W);
  }
  // Borde suave: píxeles claros vecinos del fondo quedan semitransparentes según su luminosidad.
  for (let k = 0; k < W * H; k++) {
    if (vis[k]) continue; const px = k % W, py = (k / W) | 0;
    const vecino = (px > 0 && vis[k - 1]) || (px < W - 1 && vis[k + 1]) || (py > 0 && vis[k - W]) || (py < H - 1 && vis[k + W]);
    if (!vecino) continue; const i = k * 4; const l = (p[i] + p[i + 1] + p[i + 2]) / 3;
    if (l > 190) p[i + 3] = Math.round(255 * (255 - l) / 65);
  }
  x.putImageData(d, 0, 0);
  // Caja del dibujo.
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let k = 0; k < W * H; k++) if (p[k * 4 + 3] > 40) { const px = k % W, py = (k / W) | 0; if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py; }
  window.__pig = c; window.__box = { x0, y0, x1, y1 };
  return { W, H, x0, y0, x1, y1 };
})()`);
console.log('caja del dibujo:', JSON.stringify(res));
// Compone un PNG: fondo (o transparente), esquina redondeada y el recorte escalado a 'escala' del lado.
const compone = async (nombre, size, { fondo, radio = 0, escala, recorte }) => {
  const dataUrl = await ev(`(async () => {
    const { x0, y0, x1, y1 } = window.__box; const r = ${JSON.stringify(recorte ?? null)} ?? { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
    const S = ${size}; const c = new OffscreenCanvas(S, S); const x = c.getContext('2d');
    x.imageSmoothingQuality = 'high';
    ${fondo ? `x.beginPath(); x.roundRect(0, 0, S, S, ${radio} * S); x.clip();
      const g = x.createLinearGradient(0, 0, S, S); g.addColorStop(0, '${fondo[0]}'); g.addColorStop(1, '${fondo[1]}'); x.fillStyle = g; x.fillRect(0, 0, S, S);` : ''}
    const k = ${escala} * S / Math.max(r.w, r.h); const w = r.w * k, h = r.h * k;
    x.drawImage(window.__pig, r.x, r.y, r.w, r.h, (S - w) / 2, (S - h) / 2, w, h);
    const blob = await c.convertToBlob({ type: 'image/png' });
    const buf = new Uint8Array(await blob.arrayBuffer()); let s = ''; for (const b of buf) s += String.fromCharCode(b); return btoa(s);
  })()`);
  fs.writeFileSync(`${out}/${nombre}`, Buffer.from(dataUrl, 'base64')); console.log('ok', nombre);
};
const ROSA = ['#fdf2f8', '#fbcfe8']; // pink-50 → pink-200
const cabeza = { x: 300, y: 172, w: 424, h: 424 };
await compone('icon-192.png', 192, { fondo: ROSA, radio: 0.22, escala: 0.84 });
await compone('icon-512.png', 512, { fondo: ROSA, radio: 0.22, escala: 0.84 });
await compone('maskable-192.png', 192, { fondo: ROSA, escala: 0.66 });
await compone('maskable-512.png', 512, { fondo: ROSA, escala: 0.66 });
await compone('apple-touch-icon.png', 180, { fondo: ROSA, escala: 0.74 });
await compone('favicon-32.png', 32, { fondo: ROSA, radio: 0.22, escala: 0.96, recorte: cabeza });
await compone('logo.png', 96, { fondo: ROSA, radio: 0.26, escala: 0.9, recorte: cabeza });
await compone('cerdito.png', 512, { escala: 1 });
console.log('errores:', logs.length ? logs : 'ninguno'); ws.close();
