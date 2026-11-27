/* ============================================================
   SETTINGS: change these before going live
   ============================================================ */
const CONFIG = {
  // Paystack PUBLIC key only (starts with pk_). Never put the secret key (sk_) here.
  // Use pk_test_... while testing, then swap to pk_live_... when the account is approved.
  PAYSTACK_PUBLIC_KEY: "pk_test_6d91ddd0db62c08c60c435e00a245d675990bac7",

  // Flutterwave PUBLIC key (starts with FLWPUBK). Never put the secret key here.
  FLUTTERWAVE_PUBLIC_KEY: "FLWPUBK_TEST-REPLACE_ME",

  // Where orders are emailed to the seller for bank transfer and pay on delivery.
  // 1) Make a free form at formspree.io  2) Paste its URL here, e.g. https://formspree.io/f/abcdwxyz
  ORDER_ENDPOINT: "https://formspree.io/f/maeokvly",

  // Account customers pay into for bank transfer orders
  BANK: { name: "Opay", number: "7035226262", accountName: "Uzochukwu Ijezie Daniel" },

  // Delivery fee in naira. Leave at 0 to hide the delivery line.
  DELIVERY_FEE: 0,

  // Prices in naira
  SIZES: [
    { id: "250ml", label: "250ml", price: 800 },
    { id: "1l",    label: "1 Litre", price: 2000 },
    { id: "5l",    label: "5 Litres", price: 10000 }
  ]
};

/* ============================================================ */

const $ = (id) => document.getElementById(id);
const naira = (n) => "₦" + Number(n).toLocaleString("en-NG");

let selectedSize = CONFIG.SIZES[0];

/* ---------- Gallery ---------- */
document.querySelectorAll(".thumb").forEach((btn) => {
  btn.addEventListener("click", () => {
    $("stageImage").src = btn.dataset.src;
    $("stageImage").alt = btn.dataset.alt;
    document.querySelectorAll(".thumb").forEach((b) => b.classList.remove("is-active"));
    btn.classList.add("is-active");
  });
});

/* ---------- Size options ---------- */
function renderSizes() {
  $("sizes").innerHTML = CONFIG.SIZES.map((s, i) => `
    <div class="size">
      <input type="radio" name="size" id="size-${s.id}" value="${s.id}" ${i === 0 ? "checked" : ""}>
      <label for="size-${s.id}"><strong>${s.label}</strong><span>${naira(s.price)}</span></label>
    </div>`).join("");

  document.querySelectorAll('input[name="size"]').forEach((radio) => {
    radio.addEventListener("change", () => {
      selectedSize = CONFIG.SIZES.find((s) => s.id === radio.value);
      updateSummary();
    });
  });
}

/* ---------- Quantity ---------- */
function getQty() {
  const q = parseInt($("qty").value, 10);
  return Number.isFinite(q) && q > 0 ? Math.min(q, 100) : 1;
}
$("qtyMinus").addEventListener("click", () => { $("qty").value = Math.max(1, getQty() - 1); updateSummary(); });
$("qtyPlus").addEventListener("click", () => { $("qty").value = Math.min(100, getQty() + 1); updateSummary(); });
$("qty").addEventListener("input", updateSummary);
$("qty").addEventListener("blur", () => { $("qty").value = getQty(); updateSummary(); });

/* ---------- Summary ---------- */
function totals() {
  const qty = getQty();
  const subtotal = selectedSize.price * qty;
  const delivery = CONFIG.DELIVERY_FEE;
  return { qty, subtotal, delivery, total: subtotal + delivery };
}

function updateSummary() {
  const t = totals();
  $("sumItem").textContent = `Sonovex ${selectedSize.label} × ${t.qty}`;
  $("sumSubtotal").textContent = naira(t.subtotal);
  $("deliveryRow").hidden = t.delivery <= 0;
  $("sumDelivery").textContent = naira(t.delivery);
  $("sumTotal").textContent = naira(t.total);
}

/* ---------- Validation ---------- */
function validate() {
  const fields = ["name", "phone", "email", "address", "city", "state"];
  let firstBad = null;
  fields.forEach((id) => {
    const el = $(id);
    const value = el.value.trim();
    let ok = value.length > 0;
    if (id === "email") ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
    if (id === "phone") ok = value.replace(/[\s()-]/g, "").length >= 10;
    el.classList.toggle("invalid", !ok);
    if (!ok && !firstBad) firstBad = el;
  });
  if (firstBad) {
    $("formError").textContent = "Please complete the highlighted fields with valid details.";
    $("formError").hidden = false;
    firstBad.focus();
    return false;
  }
  $("formError").hidden = true;
  return true;
}

/* ---------- Payment ---------- */
function makeRef() {
  return "SNX-" + Date.now() + "-" + Math.floor(Math.random() * 1000);
}

function showSuccess(ref, mode, amount) {
  const copy = {
    paid: {
      title: "Payment received. Thank you!",
      msg: `Your order reference is ${ref}. A receipt has been sent to your email, and we will contact you about delivery.`
    },
    transfer: {
      title: "Order placed. Now complete your transfer",
      msg: `Send ${naira(amount)} to the account below and use ${ref} as the payment reference. We will confirm your order once the money arrives.`
    },
    cash: {
      title: "Order placed. Pay on delivery",
      msg: `Your order reference is ${ref}. Please keep ${naira(amount)} in cash ready when it arrives. We will call you to confirm delivery.`
    }
  }[mode || "paid"];

  $("orderForm").closest(".order-layout").hidden = true;
  $("successTitle").textContent = copy.title;
  $("successMsg").textContent = copy.msg;
  $("bankBox").hidden = mode !== "transfer";
  if (mode === "transfer") {
    $("bankName").textContent = CONFIG.BANK.name;
    $("bankNumber").textContent = CONFIG.BANK.number;
    $("bankAccName").textContent = CONFIG.BANK.accountName;
    $("bankAmount").textContent = naira(amount);
    $("bankRef").textContent = ref;
  }
  $("success").hidden = false;
  $("success").focus();
}

function showError(msg) {
  $("formError").textContent = msg;
  $("formError").hidden = false;
}

function customerInfo(t) {
  return {
    name: $("name").value.trim(),
    phone: $("phone").value.trim(),
    email: $("email").value.trim(),
    product: `Sonovex ${selectedSize.label} × ${t.qty}`,
    address: `${$("address").value.trim()}, ${$("city").value.trim()}, ${$("state").value.trim()}`
  };
}

function payWithPaystack(t, ref) {
  if (typeof PaystackPop === "undefined") return showError("Paystack could not load. Check your internet connection or choose Flutterwave.");
  if (CONFIG.PAYSTACK_PUBLIC_KEY.includes("REPLACE_ME")) return showError("Paystack is not set up yet. Add the public key in script.js.");

  const c = customerInfo(t);
  $("payBtn").disabled = true;
  PaystackPop.setup({
    key: CONFIG.PAYSTACK_PUBLIC_KEY,
    email: c.email,
    amount: t.total * 100, // Paystack uses kobo
    currency: "NGN",
    ref: ref,
    metadata: {
      custom_fields: [
        { display_name: "Customer", variable_name: "customer", value: c.name },
        { display_name: "Phone", variable_name: "phone", value: c.phone },
        { display_name: "Product", variable_name: "product", value: c.product },
        { display_name: "Address", variable_name: "address", value: c.address }
      ]
    },
    callback: function (response) {
      $("payBtn").disabled = false;
      notifyPaidOrder("Paystack", response.reference, t);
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
    public_key: CONFIG.FLUTTERWAVE_PUBLIC_KEY,
    tx_ref: ref,
    amount: t.total, // Flutterwave uses naira, not kobo
    currency: "NGN",
    payment_options: "card,banktransfer,ussd",
    customer: { email: c.email, phone_number: c.phone, name: c.name },
    meta: { product: c.product, address: c.address },
    customizations: {
      title: "Sonovex Ultrasound Gel",
      description: c.product,
      logo: new URL("images/logo.jpg", window.location.href).href
    },
    callback: function (data) {
      $("payBtn").disabled = false;
      if (data.status === "successful" || data.status === "completed") {
        notifyPaidOrder("Flutterwave", data.tx_ref || ref, t);
        showSuccess(data.tx_ref || ref);
      } else {
        showError("The payment was not completed. You have not been charged. Please try again.");
      }
    },
    onclose: function () { $("payBtn").disabled = false; }
  });
}

function sendOrder(methodLabel, ref, t) {
  const c = customerInfo(t);
  return fetch(CONFIG.ORDER_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Accept": "application/json" },
    body: JSON.stringify({
      _subject: `New Sonovex order ${ref} (${methodLabel})`,
      reference: ref,
      payment_method: methodLabel,
      product: c.product,
      total: naira(t.total),
      name: c.name,
      phone: c.phone,
      email: c.email,
      address: c.address
    })
  });
}

// Email the seller after an online payment succeeds. The customer has already paid,
// so a failure here is ignored and never shown to them (the gateway dashboard still has the order).
function notifyPaidOrder(gatewayName, ref, t) {
  if (CONFIG.ORDER_ENDPOINT.includes("REPLACE_ME")) return;
  sendOrder(`Paid online via ${gatewayName}`, ref, t).catch(() => {});
}

async function placeManualOrder(method, t, ref) {
  if (CONFIG.ORDER_ENDPOINT.includes("REPLACE_ME")) {
    return showError("Order emails are not set up yet. Add the Formspree link in script.js.");
  }
  $("payBtn").disabled = true;
  try {
    const res = await sendOrder(
      method === "transfer" ? "Bank transfer (awaiting payment)" : "Pay on delivery (cash)",
      ref, t
    );
    if (!res.ok) throw new Error("bad response");
    showSuccess(ref, method, t.total);
  } catch (err) {
    showError("We could not send your order. Check your connection and try again.");
  } finally {
    $("payBtn").disabled = false;
  }
}

function updatePayLabel() {
  const g = document.querySelector('input[name="gateway"]:checked').value;
  $("payBtn").textContent = g === "transfer" || g === "cash" ? "Place order" : "Pay securely";
}
document.querySelectorAll('input[name="gateway"]').forEach((r) => r.addEventListener("change", updatePayLabel));

$("orderForm").addEventListener("submit", (e) => {
  e.preventDefault();
  if (!validate()) return;

  const t = totals();
  const ref = makeRef();
  const gateway = document.querySelector('input[name="gateway"]:checked').value;
  if (gateway === "flutterwave") payWithFlutterwave(t, ref);
  else if (gateway === "transfer" || gateway === "cash") placeManualOrder(gateway, t, ref);
  else payWithPaystack(t, ref);
});

$("newOrder").addEventListener("click", () => {
  $("success").hidden = true;
  $("orderForm").closest(".order-layout").hidden = false;
  $("orderForm").reset();
  selectedSize = CONFIG.SIZES[0];
  renderSizes();
  updateSummary();
  updatePayLabel();
});

/* ---------- Init ---------- */
$("year").textContent = new Date().getFullYear();
renderSizes();
updateSummary();
