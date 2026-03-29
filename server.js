/**
 * 99 NIGHTS — Self-Hosted Server
 * ================================
 * Dua fungsi utama:
 *   1. Static file server → menyajikan file HTML game
 *   2. PeerJS signaling server → membantu WebRTC handshake antar pemain
 *
 * Cara kerja multiplayer:
 *   - Host buat room → browser daftar ke PeerServer dengan ID unik
 *   - Guest join → browser cari ID itu di PeerServer
 *   - Setelah handshake, data game mengalir LANGSUNG P2P (tidak lewat server ini)
 *   - Server ini hanya dipakai saat "kenalan" awal saja
 */

const express    = require('express');
const { ExpressPeerServer } = require('peer');
const path       = require('path');
const http       = require('http');

const app  = express();
const PORT = process.env.PORT || 3000;

// ── Static files ─────────────────────────────────────────────────────────────
// Letakkan file HTML game di folder ./public/
app.use(express.static(path.join(__dirname, 'public')));

// ── Health check endpoint (berguna untuk monitoring / load balancer) ──────────
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', game: '99 NIGHTS', ts: Date.now() });
});

// ── Buat HTTP server ──────────────────────────────────────────────────────────
const server = http.createServer(app);

// ── PeerJS Signaling Server ───────────────────────────────────────────────────
const peerServer = ExpressPeerServer(server, {
  // debug: true → log setiap koneksi peer (matikan di produksi jika ramai)
  debug:           process.env.NODE_ENV !== 'production',
  // Izinkan client menemukan peer lain (tidak perlu untuk game ini)
  allow_discovery: false,
  // Batasi jumlah koneksi simultan (opsional, lindungi dari abuse)
  concurrent_limit: parseInt(process.env.MAX_PEERS || '100'),
});

// PeerServer di-mount di /peerjs
// Client akan konek ke: ws://SERVER_IP:3000/peerjs
app.use('/peerjs', peerServer);

// ── Log event PeerServer ──────────────────────────────────────────────────────
peerServer.on('connection', (client) => {
  console.log(`[PEER] New peer connected: ${client.getId()}`);
});
peerServer.on('disconnect', (client) => {
  console.log(`[PEER] Peer disconnected: ${client.getId()}`);
});

// ── Start ─────────────────────────────────────────────────────────────────────
server.listen(PORT, '0.0.0.0', () => {
  console.log('');
  console.log('  ✦ 99 NIGHTS Server ✦');
  console.log('  ─────────────────────────────────────');
  console.log(`  🌐 Game URL   : http://localhost:${PORT}`);
  console.log(`  🔗 PeerServer : http://localhost:${PORT}/peerjs`);
  console.log(`  ❤  Health     : http://localhost:${PORT}/health`);
  console.log('  ─────────────────────────────────────');
  console.log(`  Mode: ${process.env.NODE_ENV || 'development'}`);
  console.log('');
});

// ── Graceful shutdown ─────────────────────────────────────────────────────────
process.on('SIGTERM', () => {
  console.log('Shutting down gracefully...');
  server.close(() => process.exit(0));
});
