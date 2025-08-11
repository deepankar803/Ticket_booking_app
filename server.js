// server.js
const express = require('express');
const path = require('path');
const QRCode = require('qrcode');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));


const ROWS = 10;
const COLS = 10;
const ROW_NAMES = 'ABCDEFGHIJKLMNOPQRST'.slice(0, ROWS).split(''); // A..O

// Seat map in-memory
// seat = { id: 'A1', row: 0, col: 0, status: 'available' | 'reserved' }
let seatMap = [];

function initSeatMap() {
  seatMap = [];
  for (let r = 0; r < ROWS; r++) {
    const row = [];
    for (let c = 0; c < COLS; c++) {
      row.push({
        id: `${ROW_NAMES[r]}${c + 1}`,
        row: r,
        col: c,
        status: Math.random() < 0.08 ? 'reserved' : 'available' // some pre-booked
      });
    }
    seatMap.push(row);
  }
}
initSeatMap();

// GET /api/seats
app.get('/api/seats', (req, res) => {
  res.json({ rows: ROWS, cols: COLS, seats: seatMap });
});

// POST /api/book  body: { name: string, seats: ['A1','B2'], event?: string }
// returns { booking: {...}, qr: dataUrl }
app.post('/api/book', async (req, res) => {
  const { name = 'Guest', seats: requestedSeats, event = 'Event' } = req.body || {};

  if (!Array.isArray(requestedSeats) || requestedSeats.length === 0) {
    return res.status(400).json({ error: 'No seats provided' });
  }

  // Validate seats exist and are available
  const conflicts = [];
  for (const id of requestedSeats) {
    let found = false;
    for (const row of seatMap) {
      for (const seat of row) {
        if (seat.id === id) {
          found = true;
          if (seat.status !== 'available') conflicts.push({ id, reason: seat.status });
        }
      }
    }
    if (!found) conflicts.push({ id, reason: 'invalid' });
  }

  if (conflicts.length) {
    return res.status(409).json({ error: 'Some seats unavailable or invalid', conflicts });
  }

  // Reserve seats
  for (const id of requestedSeats) {
    for (const row of seatMap) {
      for (const seat of row) {
        if (seat.id === id) seat.status = 'reserved';
      }
    }
  }

  const booking = {
    id: `BK-${Date.now()}`,
    name,
    event,
    seats: requestedSeats,
    timestamp: new Date().toISOString()
  };

  try {
    const qrDataUrl = await QRCode.toDataURL(JSON.stringify(booking));
    return res.json({ booking, qr: qrDataUrl });
  } catch (err) {
    console.error('QR gen error', err);
    return res.status(500).json({ error: 'Failed to generate QR' });
  }
});

// Helper to reset seat map (optional debug)
app.post('/api/reset', (req, res) => {
  initSeatMap();
  res.json({ ok: true });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server started at http://localhost:${PORT}`));
