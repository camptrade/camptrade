// netlify/edge-functions/seo.js
// Hər sorğuda Supabase-dən məlumatı oxuyur və səhifənin HTML-inə əlavə edir:
//   title, description, canonical, Open Graph (WhatsApp önizləməsi), JSON-LD və hazır məzmun.
// Beləliklə Google (və WhatsApp) JavaScript işləmədən də məzmunu görür.
// Səhifələrin özündəki JavaScript əvvəlki kimi işləyir və məzmunu yenidən çəkir.

const SB = "https://iupwahtmnybxrowbkcfs.supabase.co";
const KEY = "sb_publishable_YS0VhU0Pk-nACk29qAxcwA__D872Hzi";
const SITE = "https://camptrade.az";
const MONTHS = ["Yanvar","Fevral","Mart","Aprel","May","İyun","İyul","Avqust","Sentyabr","Oktyabr","Noyabr","Dekabr"];

export const config = {
  path: [
    "/product", "/product.html",
    "/blog-post", "/blog-post.html",
    "/satis", "/satis.html",
    "/kiraye", "/kiraye.html",
    "/blog", "/blog.html",
    "/blog/*",
    "/satis/*", "/kiraye/*",
  ],
};

/* ---------- köməkçi funksiyalar ---------- */
const esc = (s) =>
  String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const stripTags = (h) =>
  String(h || "").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

const cut = (s, n) => (s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, "") + "…");

const absUrl = (u) => {
  u = String(u || "").trim();
  if (!u) return SITE + "/images/logo.jpeg";
  return /^https?:\/\//i.test(u) ? u : SITE + "/" + u.replace(/^\/+/, "");
};

const fmtDate = (d) => {
  const x = new Date(d);
  return isNaN(x.getTime()) ? "" : x.getDate() + " " + MONTHS[x.getMonth()] + " " + x.getFullYear();
};

const jsonLd = (obj) =>
  '<script type="application/ld+json">' + JSON.stringify(obj).replace(/</g, "\\u003c") + "</script>";

async function sb(path) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 4000);
  try {
    const r = await fetch(SB + "/rest/v1/" + path, {
      headers: { apikey: KEY, Authorization: "Bearer " + KEY },
      signal: ctrl.signal,
    });
    if (!r.ok) return null;
    const d = await r.json();
    return Array.isArray(d) ? d : null;
  } catch (e) {
    return null; // Supabase işləməsə səhifə əvvəlki kimi qalır
  } finally {
    clearTimeout(t);
  }
}

function setHead(html, title, desc, url, image, ogType, ld) {
  const tags = [
    '<meta name="description" content="' + esc(desc) + '">',
    '<link rel="canonical" href="' + esc(url) + '">',
    '<meta property="og:site_name" content="CampTrade">',
    '<meta property="og:type" content="' + ogType + '">',
    '<meta property="og:locale" content="az_AZ">',
    '<meta property="og:title" content="' + esc(title) + '">',
    '<meta property="og:description" content="' + esc(desc) + '">',
    '<meta property="og:url" content="' + esc(url) + '">',
    '<meta property="og:image" content="' + esc(image) + '">',
    '<meta name="twitter:card" content="summary_large_image">',
    ld ? (Array.isArray(ld) ? ld.map(jsonLd).join("\n") : jsonLd(ld)) : "",
  ].join("\n");

  return html
    .replace(/<title>[\s\S]*?<\/title>/i, () => "<title>" + esc(title) + "</title>")
    .replace(/<meta\s+name="description"[^>]*>\s*/gi, "")
    .replace(/<link\s+rel="canonical"[^>]*>\s*/gi, "")
    .replace(/<\/head>/i, () => tags + "\n</head>");
}

/* ---------- hazır məzmun şablonları (səhifənin JS şablonlarının surəti) ---------- */
function blogBody(b) {
  const cover = b.sekil
    ? '<img class="hero-img" src="' + esc(b.sekil) + '" alt="' + esc(b.baslig) + '">'
    : '<div class="hero-ph">📰</div>';
  return (
    '<section class="hero">' + cover +
    '<div class="hero-top"></div><div class="hero-shade"></div>' +
    '<a href="blog.html" class="back-btn">← Bloga Qayıt</a>' +
    '<div class="hero-text"><span class="tag">' + esc(b.kateqoriya) + "</span><h1>" + esc(b.baslig) + "</h1>" +
    '<div class="meta"><span>📅 ' + fmtDate(b.created_at) + "</span></div></div></section>" +
    '<div class="band"><div class="grid"><article class="article"><div class="body">' + (b.metn || "") +
    '</div></article><aside class="side"></aside></div></div>'
  );
}

function productBody(p) {
  const imgs = String(p.sekiller || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!imgs.length) imgs.push("images/logo.jpeg");
  const isRent = p.kateqoriya === "kiraye";
  const sub = p.alt_kateqoriya || "Digər";
  const num = String(p.whatsapp || "").replace(/\D/g, "");
  const thumbs = imgs.length > 1
    ? '<div class="thumbs">' + imgs.map((s, i) => '<img src="' + esc(s) + '" alt="' + esc(p.ad) + " " + (i + 1) + '" class="' + (i ? "" : "on") + '">').join("") + "</div>"
    : "";
  return (
    '<div class="crumb"><a href="index.html">Ana Səhifə</a> / <a href="' + (isRent ? "kiraye.html" : "satis.html") + '">' +
    (isRent ? "Kirayə" : "Satılıq") + "</a> / " + esc(sub) + "</div>" +
    '<div class="layout"><div class="gal"><div class="main"><img id="big" src="' + esc(imgs[0]) + '" alt="' + esc(p.ad) + '"></div>' + thumbs + "</div>" +
    '<div class="info"><h1>' + esc(p.ad) + "</h1>" +
    '<div class="badges"><span class="b">' + (isRent ? "Kirayə" : "Satılıq") + " / " + esc(sub) + "</span>" +
    (p.veziyyet && !isRent ? '<span class="b o">' + esc(p.veziyyet) + "</span>" : "") + '<span class="b g">✔ Mövcuddur</span></div>' +
        '<div class="price"><small>' + (isRent ? "Gündəlik kirayə qiyməti" : "Qiymət") + "</small><b>" + esc(p.qiymet) + " ₼" + (isRent ? " / gün" : "") + "</b></div>" +
    '<div class="desc-t">📋 Məhsul haqqında</div><div class="desc">' + esc(p.melumat) + "</div>" +
    '<div class="acts"><a class="btn2 wa" target="_blank" href="https://wa.me/' + num + '">💬 WhatsApp</a>' +
    '<a class="btn2" href="tel:+' + num + '">📞 Zəng et</a></div></div></div>'
  );
}

function productCards(list) {
  return list.map((p) => {
    const img = String(p.sekiller || "").split(",")[0].trim() || "images/logo.jpeg";
    return (
      '<a class="card" href="' + (p.slug ? "/" + p.kateqoriya + "/" + encodeURIComponent(p.slug) : "product.html?id=" + encodeURIComponent(p.id)) + '">' +
      '<div class="im"><img src="' + esc(img) + '" alt="' + esc(p.ad) + '" loading="lazy"><span class="tag">' + esc(p.alt_kateqoriya || "Digər") + "</span></div>" +
      '<div class="in"><h3>' + esc(p.ad) + '</h3><div class="pr">' + esc(p.qiymet) + ' AZN' + (p.kateqoriya === "kiraye" ? ' <small style="font-size:13px;color:#888;font-weight:600">/ gün</small>' : "") + '</div><div class="cd">' + esc(p.veziyyet || "") + "</div></div></a>"
    );
  }).join("");
}

function blogCards(list) {
  return list.map((b) => {
    const img = b.sekil
      ? '<div class="blog-img"><img src="' + esc(b.sekil) + '" alt="' + esc(b.baslig) + '"></div>'
      : '<div class="blog-img">📰</div>';
    return (
      '<div class="blog-card">' + img + '<div class="blog-info"><span class="blog-tag">' + esc(b.kateqoriya) + "</span>" +
      "<h3>" + esc(b.baslig) + '</h3><div class="blog-meta"><span>📅 ' + fmtDate(b.created_at) + "</span><span>⏱️ " + esc(b.oxuma_muddeti) + "</span></div>" +
      '<a href="' + (b.slug ? "/blog/" + encodeURIComponent(b.slug) : "blog-post.html?id=" + encodeURIComponent(b.id)) + '" class="read-more">Davam et →</a></div></div>'
    );
  }).join("");
}

/* ---------- əsas hissə ---------- */
export default async (request, context) => {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\.html$/, "").replace(/\/+$/, "");
  const slugMatch = path.match(/^\/blog\/([^\/]+)$/);
  let slug = "";
  if (slugMatch) {
    try { slug = decodeURIComponent(slugMatch[1]); } catch (e) { slug = slugMatch[1]; }
  }
  const prodMatch = path.match(/^\/(satis|kiraye)\/([^\/]+)$/);
  const prodCat = prodMatch ? prodMatch[1] : "";
  let prodSlug = "";
  if (prodMatch) {
    try { prodSlug = decodeURIComponent(prodMatch[2]); } catch (e) { prodSlug = prodMatch[2]; }
  }
  const response = slugMatch ? await context.rewrite("/blog-post.html")
    : prodMatch ? await context.rewrite("/product.html")
    : await context.next();
  const type = response.headers.get("content-type") || "";
  if (response.status !== 200 || !type.includes("text/html")) return response;
 
  const id = url.searchParams.get("id");
  const filtered = url.searchParams.has("g") || url.searchParams.has("c");
  const original = await response.text();
  let html = original;
  let status = 200;

  try {
    if ((path === "/blog-post" && id) || slug) {
      const d = await sb(slug ? "blogs?slug=eq." + encodeURIComponent(slug) : "blogs?id=eq." + encodeURIComponent(id));
      if (d && !d.length) {
        status = 404;
      } else if (d && d[0]) {
        const b = d[0];
        if (!slug && b.slug) return Response.redirect(SITE + "/blog/" + encodeURIComponent(b.slug), 301);
        const canon = b.slug ? SITE + "/blog/" + encodeURIComponent(b.slug) : SITE + "/blog-post.html?id=" + encodeURIComponent(b.id);
        const desc = cut(stripTags(b.metn) || b.baslig + " - CampTrade blogu", 155);
        const ld = {
          "@context": "https://schema.org",
          "@type": "BlogPosting",
          headline: b.baslig,
          description: desc,
          image: [absUrl(b.sekil)],
          datePublished: b.created_at,
          mainEntityOfPage: canon,
          author: { "@type": "Organization", name: "CampTrade" },
          publisher: { "@type": "Organization", name: "CampTrade", logo: { "@type": "ImageObject", url: SITE + "/images/logo.jpeg" } },
        };
        html = setHead(html, b.baslig + " — CampTrade Blog", desc, canon, absUrl(b.sekil), "article", ld);
        html = html.replace(
          /<div id="postContent">[\s\S]*?Yazı yüklənir\.\.\.<\/p>\s*<\/div>\s*<\/div>/,
          () => '<div id="postContent">' + blogBody(b) + "</div>"
        );
      }
      } else if ((path === "/product" && id) || prodSlug) {
      const d = await sb(prodSlug ? "products?kateqoriya=eq." + prodCat + "&slug=eq." + encodeURIComponent(prodSlug) : "products?id=eq." + encodeURIComponent(id));
      if (d && !d.length) {
        status = 404;
      } else if (d && d[0]) {
        const p = d[0];
        if (!prodSlug && p.slug) return Response.redirect(SITE + "/" + p.kateqoriya + "/" + encodeURIComponent(p.slug), 301);
        const isRent = p.kateqoriya === "kiraye";
        const label = isRent ? "Kirayə" : "Satılıq";
        const canon = p.slug ? SITE + "/" + p.kateqoriya + "/" + encodeURIComponent(p.slug) : SITE + "/product.html?id=" + encodeURIComponent(p.id);
        const first = String(p.sekiller || "").split(",")[0];
        const priceTxt = p.qiymet + (isRent ? " AZN/gün" : " AZN");
        const title = isRent ? p.ad + " – Kirayə, " + priceTxt + " | CampTrade" : p.ad + " – " + label + " | CampTrade";
        const desc = cut(p.ad + " – " + label.toLowerCase() + ", " + priceTxt + ". " + stripTags(p.melumat), 155);
        const price = String(p.qiymet || "").replace(/[^\d.,]/g, "").replace(",", ".");
        const imgs = String(p.sekiller || "").split(",").map((s) => absUrl(s)).filter(Boolean);
        const ld = {
          "@context": "https://schema.org",
          "@type": "Product",
          name: p.ad,
          description: (isRent ? "Gündəlik kirayə: " + priceTxt + ". " : "") + (stripTags(p.melumat) || p.ad),
          image: imgs.length ? imgs : [absUrl("")],
          category: p.alt_kateqoriya || undefined,
          sku: String(p.id),
        };
        if (price) {
          ld.offers = {
            "@type": "Offer",
            url: canon,
            priceCurrency: "AZN",
            priceValidUntil: new Date(Date.now() + 365 * 86400000).toISOString().slice(0, 10),
            availability: "https://schema.org/InStock",
          };
          if (isRent) {
            ld.offers.priceSpecification = {
              "@type": "UnitPriceSpecification",
              price: price,
              priceCurrency: "AZN",
              unitCode: "DAY",
              unitText: "gün",
            };
          } else {
            ld.offers.price = price;
            ld.offers.itemCondition = "https://schema.org/" + (p.veziyyet === "Yeni" ? "NewCondition" : "UsedCondition");
          }
        }
        const crumbs = {
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Ana Səhifə", item: SITE + "/" },
            { "@type": "ListItem", position: 2, name: label, item: SITE + "/" + p.kateqoriya },
            { "@type": "ListItem", position: 3, name: p.ad, item: canon },
          ],
        };
        html = setHead(html, title, desc, canon, absUrl(first), "product", [ld, crumbs]);
        html = html.replace(
          /<div class="wrap" id="root">\s*<div class="state">[^<]*<\/div>\s*<\/div>/,
          () => '<div class="wrap" id="root">' + productBody(p) + "</div>"
        );
      }
    } else if ((path === "/satis" || path === "/kiraye") && !filtered) {
      const cat = path.slice(1);
      const d = await sb("products?kateqoriya=eq." + cat + "&order=created_at.desc&limit=12");
      if (d && d.length) {
        html = html.replace(
          /(<div class="grid" id="grid">)\s*<div class="msg"[^>]*>[^<]*<\/div>\s*(<\/div>)/,
          (m, a, c) => a + productCards(d) + c
        );
      }
    } else if (path === "/blog" && !filtered) {
      const d = await sb("blogs?order=created_at.desc&limit=100");
      if (d && d.length) {
        html = html
          .replace(/<div class="loading" id="loading"[^>]*>[^<]*<\/div>/, () => '<div class="loading" id="loading" style="display:none"></div>')
          .replace(/<div class="blog-grid" id="blogGrid"[^>]*>\s*<\/div>/, () => '<div class="blog-grid" id="blogGrid">' + blogCards(d) + "</div>");
      }
    }
  } catch (e) {
    html = original; // nəsə səhv getsə, səhifə dəyişməz qalır
    status = 200;
  }

  if ((slug || prodSlug) && !html.includes("<base ")) html = html.replace(/<head>/i, '<head><base href="/">');
 
  const headers = new Headers(response.headers);
  headers.delete("content-length");
  return new Response(html, { status, headers });
};