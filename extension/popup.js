// Fused popup: Shop, Skin Quiz, Offers.
let products = [];
let newHandles = [];
let activeType = "All";

const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const open = (url) => chrome.tabs.create({ url });
const img = (src, w) => src ? src + (src.includes("?") ? "&" : "?") + "width=" + w : "icons/icon128.png";

// ---------- links & tabs ----------
document.addEventListener("click", (e) => {
  const a = e.target.closest("[data-path],[data-url]");
  if (!a) return;
  e.preventDefault();
  open(a.dataset.url || FUSED.url(a.dataset.path));
});

document.querySelectorAll(".tabs button").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tabs button, .panel").forEach(el => el.classList.remove("active"));
    btn.classList.add("active");
    $("#" + btn.dataset.tab).classList.add("active");
  });
});

// ---------- data ----------
async function load() {
  const stored = await chrome.storage.local.get(["cache", "newHandles", "notify"]);
  newHandles = stored.newHandles || [];
  $("#notify").checked = stored.notify !== false;

  // Opening the popup counts as having seen the NEW items.
  chrome.action.setBadgeText({ text: "" });

  const fresh = stored.cache && Date.now() - stored.cache.at < 30 * 60 * 1000;
  if (stored.cache) { products = stored.cache.products; renderAll(); }
  if (!fresh) {
    try {
      products = await FUSED.fetchProducts();
      chrome.storage.local.set({ cache: { at: Date.now(), products } });
      renderAll();
    } catch (e) {
      if (!products.length) $("#grid").innerHTML = `<p class="muted">Couldn't reach fused.pk. Check your internet and try again.</p>`;
    }
  }
  setTimeout(() => chrome.storage.local.set({ newHandles: [] }), 1500);
}

function renderAll() {
  renderChips();
  renderGrid();
  renderSale();
  renderQuizStart();
}

// ---------- Shop ----------
function card(p) {
  let badge = "";
  if (!p.available) badge = `<span class="badge out">Sold out</span>`;
  else if (newHandles.includes(p.handle)) badge = `<span class="badge new">NEW</span>`;
  else if (p.compare) badge = `<span class="badge">Save ${Math.round((1 - p.price / p.compare) * 100)}%</span>`;

  const btn = p.available
    ? `<a class="btn" href="#" data-url="${FUSED.addToCartUrl(p.variantId)}">Add to cart</a>`
    : `<a class="btn ghost" href="#" data-url="${FUSED.productUrl(p.handle)}">View</a>`;

  return `<div class="card">
    ${badge}
    <a href="#" data-url="${FUSED.productUrl(p.handle)}"><img src="${esc(img(p.image, 300))}" alt="${esc(p.title)}" loading="lazy"></a>
    <div class="info">
      <a class="title" href="#" data-url="${FUSED.productUrl(p.handle)}">${esc(p.title)}</a>
      <div class="price">${FUSED.money(p.price)}${p.compare ? `<s>${FUSED.money(p.compare)}</s>` : ""}</div>
      ${btn}
    </div>
  </div>`;
}

function renderChips() {
  const counts = {};
  products.forEach(p => counts[p.type] = (counts[p.type] || 0) + 1);
  const types = ["All", ...Object.keys(counts).sort((a, b) => counts[b] - counts[a])];
  $("#chips").innerHTML = types.map(t =>
    `<button class="${t === activeType ? "active" : ""}" data-type="${esc(t)}">${esc(t === "Skincare Kit" ? "Bundles" : t)}</button>`
  ).join("");
  $("#chips").querySelectorAll("button").forEach(b => b.addEventListener("click", () => {
    activeType = b.dataset.type;
    renderChips();
    renderGrid();
  }));
}

function renderGrid() {
  const q = $("#search").value.trim().toLowerCase();
  const words = q.split(/\s+/).filter(Boolean);
  let list = products.filter(p => activeType === "All" || p.type === activeType);
  if (words.length) {
    list = list.filter(p => {
      const hay = `${p.title} ${p.type} ${p.tags.join(" ")}`.toLowerCase();
      return words.every(w => hay.includes(w));
    });
  }
  // New first, then in stock, then the rest.
  list.sort((a, b) =>
    (newHandles.includes(b.handle) - newHandles.includes(a.handle)) || (b.available - a.available));
  $("#grid").innerHTML = list.length
    ? list.map(card).join("")
    : `<p class="muted">No products match "${esc(q)}". <a href="#" data-url="${FUSED.url("/search?q=" + encodeURIComponent(q))}">Search on fused.pk</a></p>`;
}

$("#search").addEventListener("input", renderGrid);

// ---------- Offers ----------
function renderSale() {
  const list = products.filter(p => p.compare && p.available)
    .sort((a, b) => (b.compare - b.price) - (a.compare - a.price));
  $("#sale").innerHTML = list.length
    ? list.map(card).join("")
    : `<p class="muted">No deals running right now. Turn on alerts below to hear about the next one.</p>`;
}

$("#notify").addEventListener("change", (e) => chrome.storage.local.set({ notify: e.target.checked }));

// ---------- Skin Quiz ----------
const QUIZ = [
  {
    key: "type",
    title: "What's your skin type?",
    options: [
      ["oily", "Oily", "Shiny by midday, visible pores"],
      ["dry", "Dry", "Feels tight, flaky patches"],
      ["combination", "Combination", "Oily T-zone, dry cheeks"],
      ["sensitive", "Sensitive", "Gets red or stings easily"]
    ]
  },
  {
    key: "concern",
    title: "What do you want to fix first?",
    options: [
      ["acne", "Acne & breakouts", "Pimples, blackheads, clogged pores"],
      ["pigment", "Dark spots & pigmentation", "Acne marks, melasma, uneven tone"],
      ["dull", "Dull, tired skin", "Want a brighter glow"],
      ["barrier", "Dryness & irritation", "Damaged or easily irritated skin"],
      ["aging", "Fine lines", "First signs of ageing"]
    ]
  },
  {
    key: "spf",
    title: "Do you wear sunscreen every day?",
    options: [
      ["no", "Not yet", "Or only sometimes"],
      ["yes", "Yes, every day", "Already part of my routine"]
    ]
  }
];

// Routines use product handles from fused.pk. Missing handles are skipped.
const CLEANSER = {
  oily: "the-anti-acne-facewash-2-salicylic-acid",
  combination: "the-anti-acne-facewash-2-salicylic-acid",
  dry: "hydrating-facewash-ceramides",
  sensitive: "hydrating-facewash-ceramides"
};
const TREAT = {
  acne: ["the-acne-serum-with-2-salicylic-acid-and-1-hyaluronic-acid"],
  pigment: ["pigment-corrector-serum", "vitamin-c-serum"],
  dull: ["vitamin-c-serum"],
  barrier: ["the-barrier-repair-serum-with-ceramides-and-oatmeal", "the-barrier-relief-creamy-toner-spray"],
  aging: ["night-cream", "vitamin-c-serum"]
};
const MOISTURISE = { default: "superfruit-moisturizer", aging: "night-cream", barrier: "night-cream" };
const PROTECT = "screen-uv60-with-aloe-vera";
const KIT = { acne: "acne-escape-kit", barrier: "barrier-repair-bundle" };
const COLLECTION = {
  acne: "salicylic-acid-skincare", pigment: "discoloration", dull: "brightening",
  barrier: "barrier", aging: "aging-skin"
};

let answers = {};

function renderQuizStart() {
  if (Object.keys(answers).length) return;
  $("#quizBody").innerHTML = `
    <div class="q-step">30-second skin quiz</div>
    <h2 class="q-title">Find your Fused routine</h2>
    <p class="muted">Answer 3 quick questions and we'll build a simple routine for your skin.</p>
    <div class="actions"><button class="btn" id="quizGo">Start quiz</button></div>`;
  $("#quizGo").addEventListener("click", () => askQuestion(0));
}

function askQuestion(i) {
  const q = QUIZ[i];
  $("#quizBody").innerHTML = `
    <div class="q-step">Question ${i + 1} of ${QUIZ.length}</div>
    <h2 class="q-title">${q.title}</h2>
    <div class="options">
      ${q.options.map(([v, label, hint]) => `<button data-v="${v}">${label}<small>${hint}</small></button>`).join("")}
    </div>`;
  $("#quizBody").querySelectorAll(".options button").forEach(b => b.addEventListener("click", () => {
    answers[q.key] = b.dataset.v;
    i + 1 < QUIZ.length ? askQuestion(i + 1) : showRoutine();
  }));
}

function showRoutine() {
  const byHandle = Object.fromEntries(products.map(p => [p.handle, p]));
  const pick = (h) => byHandle[h] && byHandle[h].available ? byHandle[h] : null;
  const { type, concern, spf } = answers;

  const steps = [];
  const add = (label, handle) => { const p = pick(handle); if (p && !steps.some(s => s.p === p)) steps.push({ label, p }); };
  add("Step 1 · Cleanse", CLEANSER[type]);
  (TREAT[concern] || []).forEach((h, i) => add(i ? "Extra · Treat" : "Step 2 · Treat", h));
  add("Step 3 · Moisturise", MOISTURISE[concern] || MOISTURISE.default);
  add(spf === "no" ? "Step 4 · Protect (most important)" : "Step 4 · Protect (AM)", PROTECT);

  const kit = pick(KIT[concern]);
  const total = steps.reduce((s, x) => s + x.p.price, 0);
  const typeName = QUIZ[0].options.find(o => o[0] === type)[1];
  const concernName = QUIZ[1].options.find(o => o[0] === concern)[1];

  $("#quizBody").innerHTML = `
    <div class="q-step">Your routine</div>
    <h2 class="q-title">${typeName} skin · ${concernName}</h2>
    <div class="routine">
      ${steps.map(({ label, p }) => `
        <div class="step-row">
          <img src="${esc(img(p.image, 150))}" alt="">
          <div>
            <div class="label">${label}</div>
            <a class="title" href="#" data-url="${FUSED.productUrl(p.handle)}">${esc(p.title)}</a>
            <div class="row-foot">
              <span class="price">${FUSED.money(p.price)}</span>
              <a class="btn" href="#" data-url="${FUSED.addToCartUrl(p.variantId)}">Add</a>
            </div>
          </div>
        </div>`).join("")}
    </div>
    ${kit ? `<p class="note">💚 Save with the <a href="#" data-url="${FUSED.productUrl(kit.handle)}"><b>${esc(kit.title)}</b></a> – ${FUSED.money(kit.price)}${kit.compare ? ` (was ${FUSED.money(kit.compare)})` : ""}.</p>` : ""}
    <p class="note">Full routine: <b>${FUSED.money(total)}</b>${total >= 3000 ? " · qualifies for FREE delivery" : ` · add ${FUSED.money(3000 - total)} more for FREE delivery`}.</p>
    <div class="actions">
      <a class="btn" href="#" data-url="${FUSED.url("/cart/" + steps.map(s => s.p.variantId + ":1").join(","))}">Buy full routine</a>
      <a class="btn ghost" href="#" data-url="${FUSED.url("/collections/" + COLLECTION[concern])}">See all</a>
    </div>
    <p class="note">General guidance, not medical advice. Patch test new products, and see a dermatologist for severe acne or skin conditions.</p>
    <div class="actions"><button class="btn ghost" id="quizAgain">Retake quiz</button></div>`;
  $("#quizAgain").addEventListener("click", () => { answers = {}; askQuestion(0); });
}

load();
