// Gambar kecil tiap area untuk peta dunia. Digambar ke kanvas tersembunyi, lalu diubah menjadi huruf. Titik (0, 0) = tengah alas, lebar ±400.
const poly = (g, f, ...p) => { g.fillStyle = f; g.beginPath(); p.forEach((q) => g.lineTo(...q)); g.closePath(); g.fill(); };
const rect = (g, x, y, w, h, f) => { g.fillStyle = f; g.fillRect(x, y, w, h); };
const pie = (g, x, y, r, f, a = 0, b = 7) => { g.fillStyle = f; g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, a, b); g.fill(); };
const block = (g, x, y, w, h, a, b, d = 0.28) => { rect(g, x, y, w, h, a); rect(g, x + w * (1 - d), y, w * d, h, b); };
const TAU = Math.PI * 2;
export const MARKS = {
  nave(g) {
    poly(g, '#3b342e', [-170, 0], [170, 0], [140, -26], [-140, -26]);
    block(g, -120, -210, 240, 190, '#8d8072', '#5a5048', 0.12); block(g, -150, -270, 44, 250, '#a09282', '#5a5048'); block(g, 106, -190, 44, 170, '#a09282', '#5a5048');
    g.save(); g.globalCompositeOperation = 'destination-out'; poly(g, '#000', [70, -214], [124, -214], [124, -150], [104, -178], [88, -172]); g.restore();
    for (const q of [-78, 58]) block(g, q, -238, 20, 218, '#a89a88', '#5f554b');
    pie(g, 0, -128, 70, '#4d443c'); const glass = ['#f0b050', '#2f5fe0', '#e9dcc0', '#d23a28', '#f0b050', '#2f5fe0'];
    [[64, 12], [42, 8], [21, 5]].forEach(([r, n], k) => { for (let i = 0; i < n; i++) if (k || i < n - 1) pie(g, 0, -128, r, glass[(i * (k + 1) + k) % 6], (i / n) * TAU + 0.03, ((i + 1) / n) * TAU - 0.03); });
    rect(g, -20, -50, 40, 34, '#17120f');
  },
  rainhold(g) {
    poly(g, '#24485a', [-215, 26], [-90, 0], [150, 0], [215, 28], [110, 56], [-120, 54]);
    block(g, -150, -90, 300, 96, '#5e6f74', '#39474c', 0.05); for (let i = 0; i < 15; i += 2) rect(g, -150 + i * 20, -102, 20, 14, '#6d8086');
    for (const [q, h, w] of [[-172, 170, 52], [120, 150, 52], [-52, 210, 38], [18, 190, 38]]) block(g, q, -h, w, h + 6, '#7b8e94', '#3d4c52', 0.35);
    g.fillStyle = '#ffa040'; g.beginPath(); g.moveTo(-18, 6); g.lineTo(-18, -38); g.quadraticCurveTo(2, -76, 22, -38); g.lineTo(22, 6); g.fill();
    for (const [a, b] of [[-152, -130], [136, -115], [-42, -170], [28, -150], [-100, -55], [80, -55]]) rect(g, a, b, 14, 18, '#ffb050');
  },
  reach(g) {
    for (const [a, h, w, t] of [[-130, 130, 40, -0.12], [-72, 200, 46, 0.07], [128, 150, 44, 0.16]]) { g.save(); g.translate(a, 0); g.rotate(t); block(g, -w / 2, -h, w, h + 20, '#c79a5e', '#7a5733', 0.36); rect(g, -w / 2 - 5, -h, w + 10, 12, '#dcb478'); g.restore(); }
    g.save(); g.translate(28, 0); g.rotate(-0.1); poly(g, '#d9ae72', [-52, 20], [-56, -70], [-38, -112], [0, -126], [36, -112], [52, -70], [50, 20]); poly(g, '#8d653c', [8, -126], [36, -112], [52, -70], [50, 20], [16, 20], [20, -40]);
    poly(g, '#3b2818', [-42, -70], [-12, -64], [-14, -48], [-38, -50]); poly(g, '#2b1c10', [14, -64], [38, -70], [36, -50], [16, -48]); rect(g, -24, -14, 42, 9, '#4a3320'); poly(g, '#efc88c', [-62, -84], [-40, -130], [0, -146], [40, -130], [58, -84], [36, -108], [0, -118], [-38, -108]); g.restore();
    poly(g, '#b98a50', [-215, 34], [-150, -14], [-70, 12], [10, -10], [100, 8], [170, -18], [215, 34], [60, 50]); poly(g, '#8c6236', [-150, -14], [-70, 12], [-120, 36], [-180, 30]); poly(g, '#8c6236', [10, -10], [100, 8], [50, 38], [-20, 26]);
  },
  span(g) {
    poly(g, '#74839a', [-205, 20], [-190, -108], [-110, -98], [-78, 20]); poly(g, '#66748b', [78, 20], [106, -98], [190, -112], [205, 20]);
    block(g, -198, -136, 148, 32, '#cdd6e4', '#8492aa', 0.05); block(g, 58, -136, 142, 32, '#cdd6e4', '#8492aa', 0.05); poly(g, '#8492aa', [-110, -106], [-50, -106], [-96, -46]); poly(g, '#8492aa', [110, -106], [62, -106], [100, -46]);
    rect(g, -28, -88, 28, 16, '#aebbd0'); rect(g, 14, -48, 24, 16, '#aebbd0'); for (const a of [-178, -124, 122, 172]) rect(g, a, -164, 13, 32, '#eef4fb');
  },
  ember(g) {
    poly(g, '#4a2f28', [-205, 16], [-165, -26], [168, -26], [205, 16]);
    g.save(); g.beginPath(); g.rect(-165, -200, 330, 180); g.clip(); g.translate(0, -34); for (let i = 0; i < 12; i++) { g.rotate(TAU / 12); rect(g, -13, -130, 26, 30, '#b98068'); }
    pie(g, 0, 0, 110, '#b98068'); g.globalCompositeOperation = 'destination-out'; pie(g, 0, 0, 74, '#000'); g.globalCompositeOperation = 'source-over'; for (let i = 0; i < 6; i++) { g.rotate(TAU / 6); rect(g, -8, -82, 16, 82, '#d09a78'); } pie(g, 0, 0, 26, '#d09a78'); g.restore();
    g.strokeStyle = '#ff8a2c'; g.lineWidth = 9; for (const p of [[[-170, 4], [-110, -12], [-56, 8], [10, -8]], [[36, 8], [88, -12], [128, 4], [180, -8]]]) { g.beginPath(); p.forEach((q) => g.lineTo(...q)); g.stroke(); }
  },
};
