// Shared helpers for the popup and the background worker.
const FUSED = {
  base: "https://www.fused.pk",
  utm: "utm_source=chrome_extension&utm_medium=extension&utm_campaign=fused_extension",

  url(path) {
    const sep = path.includes("?") ? "&" : "?";
    return `${this.base}${path}${sep}${this.utm}`;
  },

  productUrl(handle) {
    return this.url(`/products/${handle}`);
  },

  addToCartUrl(variantId) {
    return this.url(`/cart/add?id=${variantId}&quantity=1`);
  },

  async fetchProducts() {
    const res = await fetch(`${this.base}/products.json?limit=250`, { cache: "no-store" });
    if (!res.ok) throw new Error(`Store returned ${res.status}`);
    const data = await res.json();
    return data.products.map(FUSED.simplify);
  },

  simplify(p) {
    const variants = p.variants || [];
    const firstAvailable = variants.find(v => v.available) || variants[0] || {};
    const price = Number(firstAvailable.price || 0);
    const compare = Number(firstAvailable.compare_at_price || 0);
    return {
      id: p.id,
      handle: p.handle,
      title: p.title,
      type: p.product_type || "Other",
      tags: p.tags || [],
      image: (p.images && p.images[0] && p.images[0].src) || "",
      variantId: firstAvailable.id,
      price,
      compare: compare > price ? compare : 0,
      available: variants.some(v => v.available),
      published: p.published_at || p.created_at || ""
    };
  },

  money(n) {
    return "Rs " + Math.round(n).toLocaleString("en-PK");
  }
};

if (typeof self !== "undefined") self.FUSED = FUSED;
