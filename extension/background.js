// Checks the Fused store twice a day for new launches and restocks.
importScripts("shared.js");

const ALARM = "fused-check";

chrome.runtime.onInstalled.addListener(async (details) => {
  chrome.alarms.create(ALARM, { periodInMinutes: 12 * 60, delayInMinutes: 1 });
  const { notify } = await chrome.storage.local.get("notify");
  if (notify === undefined) await chrome.storage.local.set({ notify: true });
  await check({ silent: true }); // first run only records the current catalogue
  if (details.reason === "install") {
    chrome.tabs.create({ url: FUSED.url("/") });
  }
});

chrome.runtime.onStartup.addListener(() => {
  chrome.alarms.get(ALARM, (a) => {
    if (!a) chrome.alarms.create(ALARM, { periodInMinutes: 12 * 60 });
  });
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === ALARM) check({ silent: false });
});

chrome.notifications.onClicked.addListener((id) => {
  if (id.startsWith("fused:")) {
    chrome.tabs.create({ url: FUSED.productUrl(id.split(":")[2]) });
    chrome.notifications.clear(id);
  }
});

async function check({ silent }) {
  let products;
  try {
    products = await FUSED.fetchProducts();
  } catch (e) {
    return; // offline or store down; try again next alarm
  }

  const { seen = null, stock = {}, notify = true, newHandles = [] } =
    await chrome.storage.local.get(["seen", "stock", "notify", "newHandles"]);

  const fresh = [];
  const restocked = [];
  const nextStock = {};

  for (const p of products) {
    nextStock[p.handle] = p.available;
    if (seen && !seen.includes(p.handle)) fresh.push(p);
    else if (stock[p.handle] === false && p.available) restocked.push(p);
  }

  const allNew = Array.from(new Set([...newHandles, ...fresh.map(p => p.handle)]));
  await chrome.storage.local.set({
    seen: products.map(p => p.handle),
    stock: nextStock,
    newHandles: allNew,
    cache: { at: Date.now(), products }
  });

  if (allNew.length) {
    chrome.action.setBadgeText({ text: "NEW" });
    chrome.action.setBadgeBackgroundColor({ color: "#83c444" });
  }

  if (silent || !notify) return;

  for (const p of fresh.slice(0, 3)) {
    chrome.notifications.create(`fused:new:${p.handle}`, {
      type: "basic",
      iconUrl: "icons/icon128.png",
      title: "New at Fused",
      message: `${p.title} – ${FUSED.money(p.price)}`
    });
  }
  for (const p of restocked.slice(0, 3)) {
    chrome.notifications.create(`fused:restock:${p.handle}`, {
      type: "basic",
      iconUrl: "icons/icon128.png",
      title: "Back in stock",
      message: `${p.title} is available again.`
    });
  }
}
