// script.js (module)
const seatmapEl = document.getElementById('seatmap');
const selectedCountEl = document.getElementById('selectedCount');
const bookBtn = document.getElementById('bookBtn');
const nameInput = document.getElementById('name');
const bookingResult = document.getElementById('bookingResult');
const bookingInfo = document.getElementById('bookingInfo');
const qrImg = document.getElementById('qrImg');
const printBtn = document.getElementById('printBtn');
const eventSelect = document.getElementById('event');

let seats = [];
let selected = new Set();
let rows = 0, cols = 0;

// load seats from API
async function loadSeats() {
  try {
    const res = await fetch('/api/seats');
    const data = await res.json();
    rows = data.rows;
    cols = data.cols;
    seats = data.seats;
    renderSeatMap(rows, cols, seats);
  } catch (err) {
    console.error('Failed to load seats', err);
  }
}

function renderSeatMap(r, c, seatsArr) {
  seatmapEl.style.gridTemplateColumns = `repeat(${c}, minmax(44px, 1fr))`;
  seatmapEl.innerHTML = '';

  for (const row of seatsArr) {
    for (const seat of row) {
      const btn = document.createElement('button');
      btn.className = 'seat ' + (seat.status === 'available' ? 'available' : 'reserved');
      btn.textContent = seat.id;
      btn.setAttribute('data-id', seat.id);
      btn.setAttribute('role', 'gridcell');
      btn.tabIndex = seat.status === 'available' ? 0 : -1;

      if (seat.status === 'available') {
        btn.addEventListener('click', () => toggleSelect(seat.id, btn));
        btn.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleSelect(seat.id, btn); }
        });
      }

      seatmapEl.appendChild(btn);
    }
  }
}

function toggleSelect(id, el) {
  if (selected.has(id)) {
    selected.delete(id);
    el.classList.remove('selected');
  } else {
    selected.add(id);
    el.classList.add('selected');
  }
  updateSelectionUI();
}

function updateSelectionUI() {
  selectedCountEl.textContent = selected.size;
  bookBtn.disabled = selected.size === 0;
}

bookBtn.addEventListener('click', async () => {
  const name = nameInput.value.trim();
  if (!name) {
    alert('Please enter your name.');
    nameInput.focus();
    return;
  }

  const seatsArr = Array.from(selected);
  if (seatsArr.length === 0) {
    alert('Select at least one seat.');
    return;
  }

  const body = { name, seats: seatsArr, event: eventSelect.value };

  try {
    const res = await fetch('/api/book', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });

    if (!res.ok) {
      const err = await res.json();
      alert(err.error || 'Booking failed');
      // reload seat map to reflect possible changes
      await loadSeats();
      return;
    }

    const data = await res.json();
    showBooking(data);
    // clear selection
    selected.clear();
    updateSelectionUI();
    // reload seat map (to show reserved seats)
    await loadSeats();
  } catch (err) {
    console.error(err);
    alert('Network error while booking');
  }
});

function showBooking({ booking, qr }) {
  bookingResult.hidden = false;
  bookingInfo.innerHTML = `
    <strong>${booking.name}</strong>
    <div>Booking ID: ${booking.id}</div>
    <div>Event: ${booking.event}</div>
    <div>Seats: ${booking.seats.join(', ')}</div>
    <div>${new Date(booking.timestamp).toLocaleString()}</div>
  `;
  qrImg.src = qr;
}

printBtn.addEventListener('click', () => window.print());

// initial load
loadSeats();
