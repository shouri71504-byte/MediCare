const getStartedBtn = document.getElementById("get-started-btn");
const bottomNav = document.getElementById("bottom-nav");
const screens = document.querySelectorAll(".screen");
const navItems = document.querySelectorAll(".nav-item");

function openScreen(screenId) {
  screens.forEach((screen) => {
    screen.classList.toggle("active", screen.id === screenId);
  });

  navItems.forEach((item) => {
    item.classList.toggle("active", item.dataset.target === screenId);
  });

  if (screenId === "welcome-screen") {
    bottomNav.classList.add("hidden");
  } else {
    bottomNav.classList.remove("hidden");
  }

  window.scrollTo(0, 0);
}

getStartedBtn.addEventListener("click", () => {
  openScreen("home-screen");
});

navItems.forEach((item) => {
  item.addEventListener("click", () => {
    openScreen(item.dataset.target);
  });
});
// --- Step 3: Pharmacy Data (Mock DB until Step 6 backend) ---
const pharmacies = [
  {
    id: "ph1",
    name: "Apollo Pharmacy — Civil Lines",
    medicines: [
      { id: "m1", name: "Paracetamol 500mg", pack: "Strip of 15", price: 32 },
      { id: "m2", name: "Cetirizine 10mg", pack: "Strip of 10", price: 24 },
      { id: "m3", name: "ORS Powder", pack: "Sachet 21g", price: 22 },
      { id: "m4", name: "Vitamin C Chewable", pack: "Strip of 15", price: 45 },
    ],
  },
  {
    id: "ph2",
    name: "MedPlus — Station Road",
    medicines: [
      { id: "m5", name: "Paracetamol 650mg", pack: "Strip of 15", price: 35 },
      { id: "m6", name: "Pantoprazole 40mg", pack: "Strip of 15", price: 110 },
      { id: "m7", name: "Cough Syrup (100ml)", pack: "Bottle", price: 95 },
      { id: "m8", name: "Digital Thermometer", pack: "1 Unit", price: 199 },
    ],
  },
  {
    id: "ph3",
    name: "Jan Aushadhi Kendra — Main Chowk",
    medicines: [
      { id: "m9", name: "Paracetamol 500mg", pack: "Strip of 10", price: 12 },
      { id: "m10", name: "Amoxicillin 500mg", pack: "Strip of 10", price: 48 },
      { id: "m11", name: "Antacid Gel (170ml)", pack: "Bottle", price: 42 },
    ],
  },
];

let selectedPharmacy = pharmacies[0];
let cart = {}; // { medId: { name, price, qty } }

const pharmacySelect = document.getElementById("pharmacy-select");
const medSearch = document.getElementById("med-search");
const medicineList = document.getElementById("medicine-list");
const cartBar = document.getElementById("cart-bar");
const cartCount = document.getElementById("cart-count");
const cartTotal = document.getElementById("cart-total");
const placeOrderBtn = document.getElementById("place-order-btn");
const orderToast = document.getElementById("order-toast");

// Populate dropdown
pharmacies.forEach((ph) => {
  const opt = document.createElement("option");
  opt.value = ph.id;
  opt.textContent = ph.name;
  pharmacySelect.appendChild(opt);
});

function showToast(msg) {
  orderToast.textContent = msg;
  orderToast.classList.remove("hidden");
  setTimeout(() => orderToast.classList.add("hidden"), 2600);
}

function renderMedicines() {
  const query = medSearch.value.trim().toLowerCase();
  const meds = selectedPharmacy.medicines.filter((m) =>
    m.name.toLowerCase().includes(query)
  );

  if (meds.length === 0) {
    medicineList.innerHTML = `<div class="placeholder-box">No medicines found for "${query}".</div>`;
    return;
  }

  medicineList.innerHTML = meds
    .map((m) => {
      const qty = cart[m.id]?.qty || 0;
      return `
        <div class="med-card">
          <div class="med-info">
            <h4>${m.name}</h4>
            <p>${m.pack} • <strong>₹${m.price}</strong></p>
          </div>
          ${
            qty === 0
              ? `<button class="add-btn" onclick="updateCart('${m.id}', 1)">+ Add</button>`
              : `<div class="qty-controls">
                  <button class="qty-btn" onclick="updateCart('${m.id}', -1)">−</button>
                  <span>${qty}</span>
                  <button class="qty-btn" onclick="updateCart('${m.id}', 1)">+</button>
                </div>`
          }
        </div>
      `;
    })
    .join("");
}

function updateCart(medId, delta) {
  const med = selectedPharmacy.medicines.find((m) => m.id === medId);
  if (!med) return;

  const currentQty = cart[medId]?.qty || 0;
  const newQty = currentQty + delta;

  if (newQty <= 0) {
    delete cart[medId];
  } else {
    cart[medId] = { name: med.name, price: med.price, qty: newQty };
  }

  renderMedicines();
  renderCartBar();
}

function renderCartBar() {
  const items = Object.values(cart);
  const totalQty = items.reduce((sum, i) => sum + i.qty, 0);
  const totalPrice = items.reduce((sum, i) => sum + i.price * i.qty, 0);

  if (totalQty === 0) {
    cartBar.classList.add("hidden");
  } else {
    cartBar.classList.remove("hidden");
    cartCount.textContent = `${totalQty} item${totalQty > 1 ? "s" : ""}`;
    cartTotal.textContent = `₹${totalPrice}`;
  }
}

pharmacySelect.addEventListener("change", () => {
  selectedPharmacy = pharmacies.find((p) => p.id === pharmacySelect.value);
  cart = {}; // Reset cart when switching pharmacy
  renderMedicines();
  renderCartBar();
});

medSearch.addEventListener("input", renderMedicines);

placeOrderBtn.addEventListener("click", async () => {
  const items = Object.values(cart);
  if (items.length === 0) return;

  const total = items.reduce((sum, i) => sum + i.price * i.qty, 0);

  const res = await fetch("/api/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      pharmacy: selectedPharmacy.name,
      items,
      total,
    }),
  });

  if (!res.ok) {
    showToast("Could not place order. Try again.");
    return;
  }

  cart = {};
  renderMedicines();
  renderCartBar();
  showToast(`Order placed at ${selectedPharmacy.name}!`);
});

// Initial render
renderMedicines();
// --- Step 4: Doctor Consultancy Data (Mock DB until Step 6 backend) ---
const consultancyData = [
  {
    disease: "Fever / Cold / General",
    hospitals: [
      {
        id: "h1",
        name: "City Care Hospital",
        doctors: [
          {
            id: "d1",
            name: "Dr. Rajesh Kulkarni",
            spec: "General Physician",
            fee: 300,
            currentToken: 6,
            slots: ["10:00 AM", "10:30 AM", "11:00 AM", "04:00 PM", "04:30 PM", "05:00 PM"],
          },
          {
            id: "d2",
            name: "Dr. Sneha Deshmukh",
            spec: "Internal Medicine",
            fee: 400,
            currentToken: 4,
            slots: ["11:15 AM", "11:45 AM", "12:15 PM", "05:30 PM", "06:00 PM"],
          },
        ],
      },
      {
        id: "h2",
        name: "Sahyadri Multispeciality",
        doctors: [
          {
            id: "d3",
            name: "Dr. Amit Patil",
            spec: "Family Physician",
            fee: 350,
            currentToken: 8,
            slots: ["09:30 AM", "10:15 AM", "11:00 AM", "06:00 PM"],
          },
        ],
      },
    ],
  },
  {
    disease: "Chest Pain / Heart Checkup",
    hospitals: [
      {
        id: "h3",
        name: "Heart & Care Institute",
        doctors: [
          {
            id: "d4",
            name: "Dr. Vikram Joshi",
            spec: "Cardiologist",
            fee: 700,
            currentToken: 3,
            slots: ["10:00 AM", "11:00 AM", "02:00 PM", "04:00 PM"],
          },
        ],
      },
    ],
  },
  {
    disease: "Skin Rash / Allergy",
    hospitals: [
      {
        id: "h4",
        name: "Glow Derma Clinic",
        doctors: [
          {
            id: "d5",
            name: "Dr. Priya Nair",
            spec: "Dermatologist",
            fee: 500,
            currentToken: 5,
            slots: ["10:30 AM", "12:00 PM", "03:30 PM", "05:00 PM"],
          },
        ],
      },
    ],
  },
];

const diseaseSelect = document.getElementById("disease-select");
const hospitalSelect = document.getElementById("hospital-select");
const doctorList = document.getElementById("doctor-list");
const slotSection = document.getElementById("slot-section");
const slotGrid = document.getElementById("slot-grid");
const slotHeading = document.getElementById("slot-heading");
const patientNameInput = document.getElementById("patient-name");
const bookTokenBtn = document.getElementById("book-token-btn");

let selectedDoctor = null;
let selectedSlot = null;

// Populate disease dropdown
consultancyData.forEach((entry, idx) => {
  const opt = document.createElement("option");
  opt.value = idx;
  opt.textContent = entry.disease;
  diseaseSelect.appendChild(opt);
});

function loadHospitals() {
  const entry = consultancyData[diseaseSelect.value];
  hospitalSelect.innerHTML = "";
  entry.hospitals.forEach((h) => {
    const opt = document.createElement("option");
    opt.value = h.id;
    opt.textContent = h.name;
    hospitalSelect.appendChild(opt);
  });
  loadDoctors();
}

function loadDoctors() {
  const entry = consultancyData[diseaseSelect.value];
  const hospital = entry.hospitals.find((h) => h.id === hospitalSelect.value);
  selectedDoctor = null;
  selectedSlot = null;
  slotSection.classList.add("hidden");

  doctorList.innerHTML = hospital.doctors
    .map(
      (doc) => `
      <div class="doc-card" id="doc-${doc.id}" onclick="selectDoctor('${doc.id}')">
        <div class="doc-info">
          <h4>${doc.name}</h4>
          <p>${doc.spec} • Live Token: #${doc.currentToken}</p>
        </div>
        <span class="doc-fee">₹${doc.fee}</span>
      </div>
    `
    )
    .join("");
}

function selectDoctor(docId) {
  const entry = consultancyData[diseaseSelect.value];
  const hospital = entry.hospitals.find((h) => h.id === hospitalSelect.value);
  selectedDoctor = hospital.doctors.find((d) => d.id === docId);
  selectedSlot = null;

  document.querySelectorAll(".doc-card").forEach((card) => {
    card.classList.toggle("selected", card.id === `doc-${docId}`);
  });

  slotHeading.textContent = `4. Pick Time Slot for ${selectedDoctor.name}`;
  slotGrid.innerHTML = selectedDoctor.slots
    .map(
      (slot) => `
      <button type="button" class="slot-pill" onclick="selectSlot(this, '${slot}')">
        ${slot}
      </button>
    `
    )
    .join("");

  slotSection.classList.remove("hidden");
}

function selectSlot(btn, slot) {
  selectedSlot = slot;
  document.querySelectorAll(".slot-pill").forEach((p) => p.classList.remove("selected"));
  btn.classList.add("selected");
}

diseaseSelect.addEventListener("change", loadHospitals);
hospitalSelect.addEventListener("change", loadDoctors);

bookTokenBtn.addEventListener("click", async () => {
  const patientName = patientNameInput.value.trim();
  if (!selectedDoctor || !selectedSlot) {
    showToast("Please select a doctor and time slot.");
    return;
  }
  if (!patientName) {
    showToast("Please enter the patient's name.");
    return;
  }

  const entry = consultancyData[diseaseSelect.value];
  const hospital = entry.hospitals.find((h) => h.id === hospitalSelect.value);

  const res = await fetch("/api/tokens", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      patientName,
      disease: entry.disease,
      hospital: hospital.name,
      doctor: selectedDoctor.name,
      slot: selectedSlot,
      fee: selectedDoctor.fee,
      currentToken: selectedDoctor.currentToken,
    }),
  });

  if (!res.ok) {
    showToast("Could not book token. Try again.");
    return;
  }

  const saved = await res.json();
  patientNameInput.value = "";
  showToast(`Token #${saved.token_number} booked for ${selectedSlot}!`);
  openScreen("tokens-screen");
});

// Initial load
loadHospitals();
// --- Step 5: Live Token Queue & Orders ---
const AVG_MINS_PER_TOKEN = 8;

const queueAlert = document.getElementById("queue-alert");
const tokensList = document.getElementById("tokens-list");
const ordersList = document.getElementById("orders-list");

async function renderTokensAndOrders() {
  const [tRes, oRes] = await Promise.all([
    fetch("/api/tokens"),
    fetch("/api/orders"),
  ]);
  const tokens = tRes.ok ? await tRes.json() : [];
  const orders = oRes.ok ? await oRes.json() : [];

  let nearAlertText = "";

  if (tokens.length === 0) {
    tokensList.innerHTML = `<div class="placeholder-box">No OPD tokens booked yet. Go to Consult to book one.</div>`;
  } else {
    tokensList.innerHTML = tokens
      .map((t) => {
        const ahead = Math.max(0, t.token_number - t.current_token);
        const estMins = ahead * AVG_MINS_PER_TOKEN;

        let status = "Waiting";
        let pillClass = "";
        if (ahead === 0) {
          status = "Your Turn / Done";
          pillClass = "done";
        } else if (ahead <= 2) {
          status = "Turn Coming Soon";
          pillClass = "near";
          nearAlertText = `Heads up: Token #${t.token_number} (${t.doctor}) has only ${ahead} token${ahead > 1 ? "s" : ""} ahead (~${estMins} min).`;
        }

        return `
          <div class="token-card">
            <div class="token-top">
              <span class="token-num">Token #${t.token_number}</span>
              <span class="status-pill ${pillClass}">${status}</span>
            </div>
            <div class="token-meta">
              <strong>${t.patient_name}</strong> • ${t.hospital}<br />
              ${t.doctor} • Slot: <strong>${t.slot}</strong> • Live: #${t.current_token}
            </div>
            <div class="queue-bar">
              <span>${ahead === 0 ? "Consultation reached" : `${ahead} ahead • ~${estMins} min wait`}</span>
              ${
                ahead > 0
                  ? `<button class="sim-btn" onclick="advanceQueue(${t.id})">Simulate Next Token</button>`
                  : ""
              }
            </div>
          </div>
        `;
      })
      .join("");
  }

  if (nearAlertText) {
    queueAlert.textContent = nearAlertText;
    queueAlert.classList.remove("hidden");
  } else {
    queueAlert.classList.add("hidden");
  }

  if (orders.length === 0) {
    ordersList.innerHTML = `<div class="placeholder-box">No pharmacy orders placed yet.</div>`;
  } else {
    ordersList.innerHTML = orders
      .map((o) => {
        const summary = o.items.map((i) => `${i.name} ×${i.qty}`).join(", ");
        return `
          <div class="order-card">
            <div class="token-top">
              <strong>${o.order_code}</strong>
              <span class="status-pill">${o.status}</span>
            </div>
            <div class="token-meta">${o.pharmacy} • ${o.created_at}</div>
            <div class="order-items">${summary} — <strong>₹${o.total}</strong></div>
          </div>
        `;
      })
      .join("");
  }
}

async function advanceQueue(tokenId) {
  await fetch(`/api/tokens/${tokenId}/advance`, { method: "POST" });
  renderTokensAndOrders();
}

// Re-render whenever switching to the Tokens screen
const _origOpenScreen = openScreen;
openScreen = function (screenId) {
  _origOpenScreen(screenId);
  if (screenId === "tokens-screen") {
    renderTokensAndOrders();
  }
};