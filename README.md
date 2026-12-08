# Fused Skincare – Chrome Extension (v1.0.0)

A shopping extension for fused.pk customers. Everything stays in Fused colours.

## What it does
- **Shop tab:** all fused.pk products, live from the store, with search, category chips (Serum, Sunscreen, Bundles…), price, sale badge, sold-out badge and **Add to cart**.
- **Skin Quiz tab:** 3 questions (skin type, main concern, daily sunscreen). Builds a Cleanse → Treat → Moisturise → Protect routine from real Fused products, shows the matching bundle, the total and the free-delivery gap, and has a **Buy full routine** button that puts the whole routine in the cart.
- **Offers tab:** delivery info (Rs 150, FREE over Rs 3,000, COD, 3 working days), every bundle and deal currently discounted, and a switch for alerts.
- **Alerts:** checks the store every 12 hours. It shows a **NEW** badge on the icon and a desktop notification when a new product launches or a sold-out product comes back.
- Every link carries `utm_source=chrome_extension`, so extension sales show up in GA4 and Shopify.

## Try it on your own Chrome (2 minutes)
1. Open `chrome://extensions` in Chrome.
2. Turn on **Developer mode** (top right).
3. Click **Load unpacked** and select the `extension` folder from this repo.
4. Pin the green **F** icon from the puzzle-piece menu.

## Publish on the Chrome Web Store (so customers can install it)
1. Create a Chrome Web Store developer account at https://chrome.google.com/webstore/devconsole (one-time USD 5 fee, paid by you).
2. Click **New item** and upload a zip of the files inside `extension/` (manifest.json must be at the top level of the zip).
3. Store listing: use the description in `store-listing.md`, the 128px icon, and at least one 1280×800 screenshot of the popup.
4. Privacy tab: paste the policy URL (put `privacy-policy.md` on a fused.pk page first, e.g. /pages/extension-privacy). Single purpose: "Shopping for Fused Skincare products". Permission reasons are listed in `store-listing.md`.
5. Submit for review. Google usually takes a few days.

## Changing things later
- Quiz products: the `CLEANSER`, `TREAT`, `MOISTURISE`, `PROTECT` and `KIT` lists in `extension/popup.js` use product handles. If a handle is renamed or sold out, that step is simply skipped.
- Delivery text: `extension/popup.html`, Offers section.
- After any change, raise `"version"` in `manifest.json` before uploading a new zip.
- The icon is a simple "F" mark. Swap the PNGs in `extension/icons/` for the official logo (16, 32, 48, 128 px) if you want.
