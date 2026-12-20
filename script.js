/* ============================================================
   SETTINGS: change these before going live
   ============================================================ */
const CONFIG = {
  // Paystack PUBLIC key only (starts with pk_). Never put the secret key (sk_) here.
  // Use pk_test_... while testing, then swap to pk_live_... when the account is approved.
  PAYSTACK_PUBLIC_KEY: "pk_test_6d91ddd0db62c08c60c435e00a245d675990bac7",

  // Flutterwave PUBLIC key (starts with FLWPUBK). Never put the secret key here.
  FLUTTERWAVE_PUBLIC_KEY: "FLWPUBK_TEST-REPLACE_ME",

  // Your Google Apps Script web app URL (ends in /exec). Orders are saved to your Google Sheet
  // and customers are emailed automatically. Paste the URL from Deploy > Manage deployments.
  ORDER_ENDPOINT: "https://script.google.com/macros/s/AKfycbyzbuuL6psSaaAK04pfdxSdgvRi85l8pq3Jvr10A3PS_ioTYRsi-b8_igrUVhNt_MVl/exec",

  // Account customers pay into for bank transfer orders (keep the same as BANK in Code.gs)
  BANK: { name: "Kuda", number: "2022421313", accountName: "Sadiku Oluwatoyin" },

  // WhatsApp number in international format, no plus sign. Confirm it is the seller's real number.
  WHATSAPP: "2349032925654",

  // Prices in naira
  SIZES: [
    { id: "250ml", label: "250ml",    price: 800 },
    { id: "1l",    label: "1 Litre",  price: 2000 },
    { id: "5l",    label: "5 Litres", price: 10000 }
  ],

  // PLACEHOLDER delivery rates and times. Replace with the seller's real figures.
  ZONES: {
    local:     { label: "Ibadan and Oyo State", fee: 1500, eta: "1 to 2 days" },
    southwest: { label: "South-West",           fee: 2500, eta: "2 to 3 days" },
    rest:      { label: "Rest of Nigeria",      fee: 4000, eta: "3 to 5 days" }
  }
};

const STATES = ["Abia","Adamawa","Akwa Ibom","Anambra","Bauchi","Bayelsa","Benue","Borno","Cross River","Delta","Ebonyi","Edo","Ekiti","Enugu","FCT Abuja","Gombe","Imo","Jigawa","Kaduna","Kano","Katsina","Kebbi","Kogi","Kwara","Lagos","Nasarawa","Niger","Ogun","Ondo","Osun","Oyo","Plateau","Rivers","Sokoto","Taraba","Yobe","Zamfara"];
const zoneFor = (s) => s === "Oyo" ? "local" : ["Lagos","Ogun","Osun","Ondo","Ekiti"].includes(s) ? "southwest" : "rest";

/* ============================================================ */
const $ = (id) => document.getElementById(id);
const naira = (n) => "₦" + Number(n).toLocaleString("en-NG");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const FIELDS = ["name", "phone", "email", "address", "city", "state"];

let cart = {};            // { sizeId: quantity }
CONFIG.SIZES.forEach((s) => (cart[s.id] = 0));

/* ---------- Saved details (localStorage may be unavailable) ---------- */
function save() {
  try {
    const f = {};
    FIELDS.forEach((id) => (f[id] = $(id).value));
    localStorage.setItem("sonovex-order", JSON.stringify({ cart, f, g: document.querySelector('input[name="gateway"]:checked').value }));
  } catch (e) {}
}
function restore() {
  try {
    const d = JSON.parse(localStorage.getItem("sonovex-order") || "null");
    if (!d) return;
    Object.keys(cart).forEach((k) => { if (d.cart && Number.isInteger(d.cart[k])) cart[k] = Math.max(0, Math.min(99, d.cart[k])); });
    FIELDS.forEach((id) => { if (d.f && typeof d.f[id] === "string") $(id).value = d.f[id]; });
    const g = document.querySelector(`input[name="gateway"][value="${d.g}"]`);
    if (g) g.checked = true;
  } catch (e) {}
}
function clearSaved() { try { localStorage.removeItem("sonovex-order"); } catch (e) {} }

/* ---------- Products (mixed-size cart) ---------- */
function renderProducts() {
  $("sizes").innerHTML = CONFIG.SIZES.map((s) => `
    <div class="prod ${cart[s.id] ? "has" : ""}">
      <div><strong>${s.label}</strong><span>${naira(s.price)} each</span></div>
      <div class="step">
        <button type="button" data-id="${s.id}" data-d="-1" aria-label="Remove one ${s.label}" ${cart[s.id] ? "" : "disabled"}>−</button>
        <output aria-live="polite">${cart[s.id]}</output>
        <button type="button" data-id="${s.id}" data-d="1" aria-label="Add one ${s.label}">+</button>
      </div>
    </div>`).join("");
}
$("sizes").addEventListener("click", (e) => {
  const b = e.target.closest("button[data-id]");
  if (!b) return;
  cart[b.dataset.id] = Math.max(0, Math.min(99, cart[b.dataset.id] + Number(b.dataset.d)));
  renderProducts(); updateSummary(); save();
});

/* ---------- Totals and summary ---------- */
function totals() {
  const items = CONFIG.SIZES.filter((s) => cart[s.id] > 0).map((s) => ({ ...s, qty: cart[s.id] }));
  const subtotal = items.reduce((n, i) => n + i.price * i.qty, 0);
  const state = $("state").value;
  const zone = state ? CONFIG.ZONES[zoneFor(state)] : null;
  const delivery = zone && items.length ? zone.fee : 0;
  return { items, subtotal, zone, delivery, total: subtotal + delivery };
}
const productText = (t) => t.items.map((i) => `Sonovex ${i.label} × ${i.qty}`).join(", ");

function updateSummary() {
  const t = totals();
  let html = t.items.length
    ? t.items.map((i) => `<div><dt>${i.label} × ${i.qty}</dt><dd>${naira(i.price * i.qty)}</dd></div>`).join("")
    : `<div><dt class="empty">Add a size to begin.</dt></div>`;
  if (t.items.length) {
    html += t.zone
      ? `<div><dt>Delivery (${t.zone.label})</dt><dd>${naira(t.delivery)}</dd></div><div class="eta"><dt>Estimated arrival: ${t.zone.eta}</dt></div>`
      : `<div><dt>Delivery</dt><dd>Select a state</dd></div>`;
    html += `<div class="total"><dt>Total</dt><dd>${naira(t.total)}</dd></div>`;
  }
  $("sumList").innerHTML = html;
  $("barTotal").textContent = t.items.length ? `Total ${naira(t.total)}` : "From ₦800";
}

/* ---------- Validation ---------- */
function validate() {
  if (!totals().items.length) { showError("Please add at least one size to your order."); return false; }
  let firstBad = null;
  FIELDS.forEach((id) => {
    const el = $(id), v = el.value.trim();
    let ok = v.length > 0;
    if (id === "email") ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
    if (id === "phone") ok = v.replace(/[\s()-]/g, "").length >= 10;
    el.classList.toggle("invalid", !ok);
    if (!ok && !firstBad) firstBad = el;
  });
  if (firstBad) { showError("Please complete the highlighted fields with valid details."); firstBad.focus(); return false; }
  $("formError").hidden = true;
  return true;
}
function showError(msg) { $("formError").textContent = msg; $("formError").hidden = false; }

/* ---------- Orders (saved to Google Sheet, customer emailed by the Apps Script) ---------- */
const makeRef = () => "SNX-" + Date.now() + "-" + Math.floor(Math.random() * 1000);

function customerInfo(t) {
  return {
    name: $("name").value.trim(), phone: $("phone").value.trim(), email: $("email").value.trim(),
    product: productText(t),
    address: `${$("address").value.trim()}, ${$("city").value.trim()}, ${$("state").value}`
  };
}

// text/plain keeps this a "simple" request, which Google Apps Script accepts from any website
async function postJSON(payload) {
  const res = await fetch(CONFIG.ORDER_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!data.ok) throw new Error(data.error || "Request failed");
  return data;
}

// method is one of: "paystack", "flutterwave", "transfer", "cash"
function sendOrder(method, ref, t) {
  const c = customerInfo(t);
  return postJSON({
    type: "order", method, reference: ref,
    name: c.name, phone: c.phone, email: c.email, address: c.address, product: c.product,
    delivery: `${t.zone.label}, ${naira(t.delivery)}, ${t.zone.eta}`,
    total_amount: t.total
  });
}
// After an online payment succeeds. The customer has already paid, so a failure here is never shown to them.
function notifyPaidOrder(gateway, ref, t) {
  if (CONFIG.ORDER_ENDPOINT.includes("REPLACE_ME")) return;
  sendOrder(gateway, ref, t).catch(() => {});
}

function showSuccess(ref, mode, amount) {
  const copy = {
    paid: { title: "Payment received. Thank you!", msg: `Your order reference is ${ref}. A confirmation has been sent to your email, and we will contact you about delivery.` },
    transfer: { title: "Order placed. Now complete your transfer", msg: `Send ${naira(amount)} to the account below and use ${ref} as the payment reference. We have emailed you these details, and we will email you again as soon as your payment is confirmed.` },
    cash: { title: "Order placed. Pay on delivery", msg: `Your order reference is ${ref}. A copy has been emailed to you. Please keep ${naira(amount)} in cash ready when it arrives. We will call you to confirm delivery.` }
  }[mode || "paid"];
  $("orderForm").closest(".order-layout").hidden = true;
  $("successTitle").textContent = copy.title;
  $("successMsg").textContent = copy.msg;
  $("bankBox").hidden = mode !== "transfer";
  if (mode === "transfer") {
    $("bankName").textContent = CONFIG.BANK.name; $("bankNumber").textContent = CONFIG.BANK.number;
    $("bankAccName").textContent = CONFIG.BANK.accountName; $("bankAmount").textContent = naira(amount); $("bankRef").textContent = ref;
  }
  clearSaved();
  $("success").hidden = false;
  $("success").focus();
}

function payWithPaystack(t, ref) {
  if (typeof PaystackPop === "undefined") return showError("Paystack could not load. Check your internet connection and try again.");
  if (CONFIG.PAYSTACK_PUBLIC_KEY.includes("REPLACE_ME")) return showError("Paystack is not set up yet. Add the public key in script.js.");
  const c = customerInfo(t);
  $("payBtn").disabled = true;
  PaystackPop.setup({
    key: CONFIG.PAYSTACK_PUBLIC_KEY, email: c.email, amount: t.total * 100, currency: "NGN", ref: ref,
    metadata: { custom_fields: [
      { display_name: "Customer", variable_name: "customer", value: c.name },
      { display_name: "Phone", variable_name: "phone", value: c.phone },
      { display_name: "Product", variable_name: "product", value: c.product },
      { display_name: "Address", variable_name: "address", value: c.address }
    ] },
    callback: function (response) {
      $("payBtn").disabled = false;
      notifyPaidOrder("paystack", response.reference, t);
      showSuccess(response.reference);
    },
    onClose: function () { $("payBtn").disabled = false; }
  }).openIframe();
}

function payWithFlutterwave(t, ref) {
  if (typeof FlutterwaveCheckout === "undefined") return showError("Flutterwave could not load. Check your internet connection or choose Paystack.");
  if (CONFIG.FLUTTERWAVE_PUBLIC_KEY.includes("REPLACE_ME")) return showError("Flutterwave is not set up yet. Add the public key in script.js.");
  const c = customerInfo(t);
  $("payBtn").disabled = true;
  FlutterwaveCheckout({
    public_key: CONFIG.FLUTTERWAVE_PUBLIC_KEY, tx_ref: ref, amount: t.total, currency: "NGN",
    payment_options: "card,banktransfer,ussd",
    customer: { email: c.email, phone_number: c.phone, name: c.name },
    meta: { product: c.product, address: c.address },
    customizations: { title: "Sonovex Ultrasound Gel", description: c.product, logo: new URL("images/sonovex logo.jfif", window.location.href).href },
    callback: function (data) {
      $("payBtn").disabled = false;
      if (data.status === "successful" || data.status === "completed") {
        notifyPaidOrder("flutterwave", data.tx_ref || ref, t);
        showSuccess(data.tx_ref || ref);
      } else {
        showError("The payment was not completed. You have not been charged. Please try again.");
      }
    },
    onclose: function () { $("payBtn").disabled = false; }
  });
}

async function placeManualOrder(method, t, ref) {
  if (CONFIG.ORDER_ENDPOINT.includes("REPLACE_ME")) return showError("Orders are not set up yet. Add the Google Apps Script link in script.js.");
  $("payBtn").disabled = true;
  try {
    await sendOrder(method, ref, t);
    showSuccess(ref, method, t.total);
  } catch (err) {
    showError(String(err.message).startsWith("Too many") ? err.message : "We could not send your order. Check your connection and try again.");
  } finally {
    $("payBtn").disabled = false;
  }
}

function updatePayLabel() {
  const g = document.querySelector('input[name="gateway"]:checked').value;
  $("payBtn").textContent = g === "transfer" || g === "cash" ? "Place order" : "Pay securely";
}

$("orderForm").addEventListener("submit", (e) => {
  e.preventDefault();
  if (!validate()) return;
  const t = totals(), ref = makeRef();
  const g = document.querySelector('input[name="gateway"]:checked').value;
  if (g === "flutterwave") payWithFlutterwave(t, ref);
  else if (g === "transfer" || g === "cash") placeManualOrder(g, t, ref);
  else payWithPaystack(t, ref);
});

$("newOrder").addEventListener("click", () => {
  $("success").hidden = true;
  $("orderForm").closest(".order-layout").hidden = false;
  $("orderForm").reset();
  CONFIG.SIZES.forEach((s) => (cart[s.id] = 0));
  renderProducts(); updateSummary(); updatePayLabel();
});

/* ---------- Bulk enquiry ---------- */
$("bulkForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const msg = $("bulkMsg"), vals = ["bName", "bPhone", "bOrg"].map((id) => $(id).value.trim());
  msg.hidden = false;
  if (vals.some((v) => !v)) { msg.textContent = "Please fill in your name, phone number and organisation."; return; }
  if (CONFIG.ORDER_ENDPOINT.includes("REPLACE_ME")) { msg.textContent = "Enquiries are not set up yet. Add the Google Apps Script link in script.js."; return; }
  $("bulkBtn").disabled = true;
  try {
    await postJSON({ type: "bulk", name: vals[0], phone: vals[1], organisation: vals[2], monthly_use: $("bVolume").value });
    msg.textContent = "Thank you. We will contact you with a bulk quote.";
    $("bulkForm").reset();
  } catch (err) {
    msg.textContent = "We could not send your request. Please try again.";
  } finally {
    $("bulkBtn").disabled = false;
  }
});

/* ---------- Gallery, label zoom ---------- */
document.querySelectorAll(".thumb").forEach((btn) => btn.addEventListener("click", () => {
  $("stageImage").src = btn.dataset.src; $("stageImage").alt = btn.dataset.alt;
  document.querySelectorAll(".thumb").forEach((b) => b.classList.remove("is-active"));
  btn.classList.add("is-active");
}));
$("stageImage").addEventListener("click", () => {
  $("lbImg").src = $("stageImage").src; $("lbImg").alt = $("stageImage").alt;
  $("lightbox").showModal();
});
$("lbClose").addEventListener("click", () => $("lightbox").close());
$("lightbox").addEventListener("click", (e) => { if (e.target === $("lightbox")) $("lightbox").close(); });

/* ---------- Motion: living waves, tilt, scroll reveal ---------- */
if (!reduceMotion) {
  const hero = document.querySelector(".hero"), waves = document.querySelector(".waves"), card = document.querySelector(".stage-card");
  hero.addEventListener("pointermove", (e) => {
    const r = hero.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    waves.style.setProperty("--mx", x * 40 + "px");
    waves.style.setProperty("--my", y * 40 + "px");
    card.style.setProperty("--ry", x * 8 + "deg");
    card.style.setProperty("--rx", -y * 8 + "deg");
  });
  hero.addEventListener("pointerleave", () => {
    ["--mx", "--my", "--rx", "--ry"].forEach((p) => waves.style.removeProperty(p) || card.style.removeProperty(p));
  });
}
const revealEls = document.querySelectorAll(".why-grid article, .trust li, .details-grid > div, .bulk > *, .order h2, .why h2, .details h2");
if ("IntersectionObserver" in window && !reduceMotion) {
  const io = new IntersectionObserver((entries) => entries.forEach((en) => {
    if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
  }), { threshold: 0.15 });
  revealEls.forEach((el, i) => { el.classList.add("reveal"); el.style.transitionDelay = (i % 4) * 80 + "ms"; io.observe(el); });
  // sticky mobile bar hides while the order form is on screen
  new IntersectionObserver((en) => $("mobileBar").classList.toggle("hide", en[0].isIntersecting), { threshold: 0.05 }).observe($("order"));
} else {
  new IntersectionObserver((en) => $("mobileBar").classList.toggle("hide", en[0].isIntersecting), { threshold: 0.05 }).observe($("order"));
}

/* ---------- Init ---------- */
$("state").innerHTML = '<option value="">Select your state</option>' + STATES.map((s) => `<option>${s}</option>`).join("");
$("waBtn").href = `https://wa.me/${CONFIG.WHATSAPP}?text=${encodeURIComponent("Hello, I have a question about Sonovex Ultrasound Gel.")}`;
$("year").textContent = new Date().getFullYear();
restore();
document.querySelectorAll('input[name="gateway"]').forEach((r) => r.addEventListener("change", () => { updatePayLabel(); save(); }));
FIELDS.forEach((id) => { $(id).addEventListener("input", save); $(id).addEventListener("change", () => { updateSummary(); save(); }); });
renderProducts(); updateSummary(); updatePayLabel();
