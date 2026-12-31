// Small browser client for the existing Sridi REST API.
const { API, data, esc, img, money, toast } = window.Sridi;
const app = document.querySelector("#app");
const propertyCard = (p) =>
  `<article class="card property-card"><a class="property-card-image" href="/pages/property.html?slug=${encodeURIComponent(p.slug || p.id)}"><img src="${esc(img(p))}" alt="${esc(p.title)}">${p.isFeatured ? '<span class="property-featured">Featured</span>' : ""}</a><div class="card-body"><span class="pill">${esc(p.category?.name || p.category?.type || "Property")}</span><h3><a href="/pages/property.html?slug=${encodeURIComponent(p.slug || p.id)}">${esc(p.title)}</a></h3><p class="property-card-location">${esc([p.municipality, p.district].filter(Boolean).join(", "))}</p><div class="property-card-bottom"><div class="price">${money(p.priceNpr)}</div><span>${esc(p.areaValue)} ${esc(p.areaUnit || "")}</span></div></div></article>`;
function showDialog({ title, message = "", fields = [], confirmText = "Save", danger = false } = {}) {
  return new Promise((resolve) => {
    const dialog = document.createElement("dialog");
    dialog.className = "app-dialog";
    dialog.innerHTML = `<form class="dialog-card"><button class="dialog-close" type="button" aria-label="Close">×</button><span class="eyebrow">Sridi workspace</span><h2>${esc(title)}</h2>${message ? `<p class="muted">${esc(message)}</p>` : ""}<div class="dialog-fields">${fields.map((field) => `<div class="field"><label for="dialog-${esc(field.name)}">${esc(field.label)}</label>${field.type === "select" ? `<select id="dialog-${esc(field.name)}" name="${esc(field.name)}" ${field.required ? "required" : ""}>${(field.options || []).map((option) => `<option value="${esc(option.value)}" ${option.value === field.value ? "selected" : ""}>${esc(option.label)}</option>`).join("")}</select>` : field.type === "textarea" ? `<textarea id="dialog-${esc(field.name)}" name="${esc(field.name)}" ${field.required ? "required" : ""} placeholder="${esc(field.placeholder || "")}">${esc(field.value || "")}</textarea>` : `<input id="dialog-${esc(field.name)}" name="${esc(field.name)}" type="${esc(field.type || "text")}" value="${esc(field.value || "")}" placeholder="${esc(field.placeholder || "")}" ${field.required ? "required" : ""}>`}</div>`).join("")}</div><div class="dialog-actions"><button class="button outline" type="button" data-dialog-cancel>Cancel</button><button class="button ${danger ? "danger" : ""}" type="submit">${esc(confirmText)}</button></div></form>`;
    const finish = (value) => { dialog.close(); dialog.remove(); resolve(value); };
    dialog.addEventListener("cancel", (event) => { event.preventDefault(); finish(null); });
    dialog.querySelector(".dialog-close").addEventListener("click", () => finish(null));
    dialog.querySelector("[data-dialog-cancel]").addEventListener("click", () => finish(null));
    dialog.querySelector("form").addEventListener("submit", (event) => { event.preventDefault(); finish(Object.fromEntries(new FormData(event.currentTarget))); });
    dialog.addEventListener("click", (event) => { if (event.target === dialog) finish(null); });
    document.body.append(dialog);
    dialog.showModal();
    dialog.querySelector("input,select,textarea,button[type=submit]")?.focus();
  });
}
const fieldLabel = (name) => String(name ?? "").replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").trim().toLowerCase().replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
function showDashboardPanel(title, description, content) {
  const heading = app.querySelector(".dashboard-top");
  const area = app.querySelector(".dashboard-content");
  if (!heading || !area) return false;
  heading.innerHTML = `<div><span class="eyebrow">Workspace</span><h1>${esc(title)}</h1><p>${esc(description)}</p></div>`;
  area.innerHTML = content;
  return true;
}
function navigate(hash) {
  const value = hash.replace(/^#/, "");
  const [pathPart, queryPart = ""] = value.split("?");
  const [route, ...parts] = pathPart.split("/");
  let page = route || "home";
  const params = new URLSearchParams(queryPart);
  if (route === "property") {
    page = "property";
    params.set("slug", parts.join("/"));
  } else if (route === "dashboard") {
    page = "dashboard";
    params.set("section", parts[0] || "overview");
  } else if (route === "home") {
    page = "index";
  }
  const knownPages = new Set([
    "index", "properties", "search", "houses", "lands", "property",
    "about", "faq", "contact", "terms", "privacy-policy", "login",
    "register", "forgot-password", "reset-password", "dashboard", "compare",
  ]);
  if (!knownPages.has(page)) page = "index";
  const query = params.toString();
  const pagePath = page === "index" ? "/" : `/pages/${page}.html`;
  window.location.href = `${pagePath}${query ? `?${query}` : ""}`;
}
async function home() {
  const [featured, recent, categories] = await Promise.all([
    data("/properties/featured").catch(() => []),
    data("/properties/recent").catch(() => []),
    data("/categories").catch(() => []),
  ]);
  const categoryTiles = categories.slice(0, 4).map((category) => `<a class="category-tile" href="/pages/properties.html?type=${encodeURIComponent(category.type)}"><span class="category-icon">${category.type === "HOUSE" ? "⌂" : category.type === "LAND" ? "▱" : category.type === "APARTMENT" ? "▥" : "▦"}</span><span><strong>${esc(category.name)}</strong><small>Explore ${esc(category.name.toLowerCase())} listings</small></span><b aria-hidden="true">→</b></a>`).join("");
  return `<section class="hero"><div class="hero-inner"><div class="hero-copy"><span class="eyebrow hero-eyebrow">Find a place that fits your next chapter</span><h1>Explore property across Nepal with confidence.</h1><p>Compare homes, apartments, land, and commercial spaces. Compare details, request seller contact through administrator review, and message sellers after approval.</p><div class="actions"><a class="button gold" href="/pages/properties.html">Explore properties</a><a class="button hero-secondary" href="/pages/register.html?role=SELLER">List your property</a></div><div class="hero-proof"><span>Search by location</span><span>Compare options</span><span>Admin-reviewed contact</span></div></div><form class="search-box home-search" id="hero-search"><span class="eyebrow">Start your search</span><h2>What are you looking for?</h2><div class="field"><label for="home-location">Location or keyword</label><input id="home-location" name="q" placeholder="District, city, or neighborhood"></div><div class="fields"><div class="field"><label for="home-type">Property type</label><select id="home-type" name="type"><option value="">Any type</option><option value="HOUSE">House</option><option value="LAND">Land</option><option value="APARTMENT">Apartment</option><option value="COMMERCIAL">Commercial</option></select></div><div class="field"><label for="home-budget">Maximum budget (NPR)</label><input id="home-budget" name="maxPrice" type="number" min="0" step="100000" placeholder="Any budget"></div></div><button class="button" type="submit">Search properties</button><a class="home-advanced-link" href="/pages/search.html">Open all search filters</a></form></div></section><section class="home-trust-strip"><div><strong>Clear listing details</strong><span>Compare location, price, and features</span></div><div><strong>Buyer and seller workspaces</strong><span>Keep your activity organized</span></div><div><strong>Reviewed contact requests</strong><span>Ask through an administrator-reviewed inquiry</span></div></section><section class="section home-section"><div class="section-head"><div><span class="eyebrow">Browse your way</span><h2>Explore by property type</h2><p>Start with the kind of property you have in mind.</p></div><a class="text-link" href="/pages/properties.html">See all properties →</a></div><div class="category-grid">${categoryTiles || '<a class="category-tile" href="/pages/properties.html?type=HOUSE"><strong>Houses</strong><span>Explore house listings</span></a><a class="category-tile" href="/pages/properties.html?type=LAND"><strong>Land</strong><span>Explore land listings</span></a><a class="category-tile" href="/pages/properties.html?type=APARTMENT"><strong>Apartments</strong><span>Explore apartment listings</span></a><a class="category-tile" href="/pages/properties.html?type=COMMERCIAL"><strong>Commercial</strong><span>Explore commercial listings</span></a>'}</div></section><section class="home-featured-band"><div class="section"><div class="section-head"><div><span class="eyebrow">A closer look</span><h2>Featured properties</h2><p>Selected listings with useful details to help you compare.</p></div><a class="button outline small" href="/pages/properties.html?featured=true">View featured listings</a></div><div class="grid">${featured.length ? featured.slice(0, 3).map(propertyCard).join("") : '<div class="empty">Featured listings will appear here when they are available.</div>'}</div></div></section><section class="section home-section"><div class="section-head"><div><span class="eyebrow">Recently published</span><h2>New places to explore</h2><p>Browse the latest approved listings on Sridi.</p></div><a class="text-link" href="/pages/properties.html?sort=newest">Browse recent listings →</a></div><div class="grid">${recent.length ? recent.slice(0, 6).map(propertyCard).join("") : '<div class="empty">Listings are unavailable. Check that the API and database are running.</div>'}</div></section><section class="home-how"><div class="section"><div class="section-head"><div><span class="eyebrow">Simple steps</span><h2>From exploring to asking</h2></div></div><div class="how-grid"><article><span>01</span><h3>Find properties</h3><p>Use location, type, price, area, and feature filters to narrow your options.</p></article><article><span>02</span><h3>Compare the details</h3><p>Save listings and put up to three properties side by side for a closer look.</p></article><article><span>03</span><h3>Request seller contact</h3><p>An administrator reviews your inquiry before the seller receives it and messaging opens.</p></article></div></div></section><section class="section home-disclaimer"><div class="notice"><strong>Before making a commitment:</strong> Listing review checks platform content only. It does not verify ownership, boundaries, legal status, or property condition. Confirm these details with the appropriate professionals and offices.</div></section>`;
}
async function detail(slug) {
  const record = await data("/properties/" + encodeURIComponent(slug));
  const p = record.property || record;
  const images = p.images?.length ? p.images : [{ url: img(p), altText: p.title }];
  const house = p.houseDetail;
  const land = p.landDetail;
  const location = [p.address, p.municipality, p.district, p.province].filter(Boolean).join(", ");
  const specItems = p.category?.type === "LAND"
    ? [["Land shape", land?.landShape], ["Land use", land?.landUseCategory], ["Road type", land?.roadType], ["Road width", p.roadWidth ? `${p.roadWidth} ft` : null]]
    : [["Bedrooms", house?.bedrooms], ["Bathrooms", house?.bathrooms], ["Floors", house?.floors], ["Parking spaces", house?.parkingSpaces], ["Built-up area", house?.builtUpAreaSqft ? `${house.builtUpAreaSqft} sq. ft.` : null], ["Furnishing", house?.furnishingStatus ? fieldLabel(house.furnishingStatus) : null]];
  const facts = [["Property type", p.category?.name || fieldLabel(p.category?.type)], ["Land area", `${p.areaValue} ${p.areaUnit}`], ["Area in sq. ft.", `${Number(p.areaSqft || 0).toLocaleString()} sq. ft.`], ["Road access", p.roadAccess ? "Available" : "Not specified"], ...specItems].filter(([, value]) => value !== undefined && value !== null && value !== "");
  const inquiryStatus = record.inquiryStatus;
  const sellerContactAvailable = Boolean(record.sellerContactUnlocked && (p.sellerContactPhone || p.sellerContactEmail));
  const sellerName = sellerContactAvailable ? (p.sellerContactName || p.seller?.fullName || "Property seller").replace(/\s*\(DEMO\)\s*/gi, "").trim() : "Seller details";
  const inquiryButton = record.isOwnListing ? '<span class="contact-approval-note">This is your listing.</span>' : record.isAdminView ? '<span class="contact-approval-note">Administrator listing view.</span>' : `<button class="button" id="inquire" ${["PENDING_REVIEW", "CLOSED"].includes(inquiryStatus) ? "disabled" : ""}>${inquiryStatus === "PENDING_REVIEW" ? "Awaiting admin approval" : inquiryStatus === "REJECTED" ? "Resubmit contact request" : inquiryStatus === "CLOSED" ? "Conversation closed" : inquiryStatus ? "Continue conversation" : "Request seller contact"}</button>`;
  const inquiryNote = inquiryStatus === "PENDING_REVIEW" ? "Your request is waiting for administrator review. Seller contact details and messaging unlock after approval." : inquiryStatus === "REJECTED" ? `Your request was not approved. ${record.inquiryAdminRemark ? esc(record.inquiryAdminRemark) : "You can update it and resubmit for review."}` : inquiryStatus === "CLOSED" ? "This approved conversation is closed. Open it from your buyer workspace if you need to reopen it." : inquiryStatus ? "Your request was approved. You can now contact the seller and message them from your workspace." : "Seller contact details are shared after an administrator approves your request.";
  return `<section class="property-page"><nav class="property-breadcrumb" aria-label="Breadcrumb"><a href="/">Home</a><span>/</span><a href="/pages/properties.html">Properties</a><span>/</span><span>${esc(p.category?.name || "Property details")}</span></nav><div class="property-detail-heading"><div><span class="eyebrow">${esc(p.category?.name || "Property listing")}</span><h1>${esc(p.title)}</h1><p class="property-address">${esc(location)}</p></div><span class="status-badge status-${String(p.status).toLowerCase()}">${esc(fieldLabel(String(p.status).toLowerCase()))}</span></div><div class="property-detail-layout"><div class="property-gallery"><div class="property-main-image"><img id="primary-photo" src="${esc(img({ images }))}" alt="${esc(images[0]?.altText || p.title)}"><span class="gallery-count">${images.length} photo${images.length === 1 ? "" : "s"}</span></div>${images.length > 1 ? `<div class="property-thumbnails" aria-label="Property photos">${images.map((image, index) => `<button type="button" class="property-thumbnail ${index === 0 ? "is-selected" : ""}" data-gallery-image="${esc(img({ images: [image] }))}" data-gallery-alt="${esc(image.altText || p.title)}" aria-label="View photo ${index + 1}"><img src="${esc(img({ images: [image] }))}" alt=""></button>`).join("")}</div>` : ""}<section class="property-content-card"><span class="eyebrow">About this property</span><h2>Property overview</h2><p class="property-description">${esc(p.description || "The seller has not added a description yet.")}</p><div class="property-detail-facts">${facts.map(([label, value]) => `<div><span>${esc(label)}</span><strong>${esc(value)}</strong></div>`).join("")}</div></section>${p.amenities?.length ? `<section class="property-content-card"><span class="eyebrow">Property features</span><h2>Amenities</h2><div class="amenity-list">${p.amenities.map((amenity) => `<span><i aria-hidden="true">✓</i>${esc(amenity.name)}</span>`).join("")}</div></section>` : ""}<section class="property-content-card property-verification"><span class="eyebrow">Review before you decide</span><h2>Verify the details independently</h2><p>Platform review checks listing content only. It does not confirm ownership, boundaries, title, legal status, permits, or property condition. Review documents with the appropriate professionals and offices before making a commitment.</p></section></div><aside class="property-contact-column"><section class="property-contact-card"><span class="eyebrow">Asking price</span><div class="property-detail-price">${money(p.priceNpr)}</div>${p.negotiable ? '<span class="pill">Price is negotiable</span>' : ""}<div class="property-contact-actions">${inquiryButton}<button class="button outline" id="favorite" aria-pressed="${!!record.isFavorite}">${record.isFavorite ? "Saved to favorites" : "Save property"}</button><button class="button outline" id="compare">Add to compare</button><button class="text-button" id="report">Report listing</button></div>${!record.isOwnListing && !record.isAdminView ? `<p class="contact-approval-note">${inquiryNote}</p>` : ""}<h2 class="seller-info-heading">Seller information</h2><div class="seller-contact"><span class="seller-avatar">${esc(sellerContactAvailable ? sellerName.trim().charAt(0).toUpperCase() : "S")}</span><div><strong>${esc(sellerName)}</strong>${sellerContactAvailable ? `<small>${esc(p.seller?.district || p.district || "Nepal")}</small>` : `<small>Shared after administrator approval</small>`}</div></div>${sellerContactAvailable && p.sellerContactPhone ? `<a class="seller-contact-link" href="tel:${esc(p.sellerContactPhone)}">Call seller: ${esc(p.sellerContactPhone)}</a>` : ""}${sellerContactAvailable && p.sellerContactEmail ? `<a class="seller-contact-link" href="mailto:${esc(p.sellerContactEmail)}">Email seller</a>` : ""}</section><section class="property-contact-card property-listing-meta"><h2>Listing details</h2><div><span>Published</span><strong>${p.publishedAt ? esc(new Date(p.publishedAt).toLocaleDateString()) : "Recently"}</strong></div><div><span>Views</span><strong>${esc(p.viewCount || 0)}</strong></div><div><span>Inquiries</span><strong>${esc(p.stats?.inquiries || 0)}</strong></div><div><span>Listing reference</span><strong>${esc(p.id)}</strong></div></section></aside></div>${record.related?.length ? `<section class="related-properties"><div class="section-head"><div><span class="eyebrow">Keep exploring</span><h2>Similar properties</h2></div><a class="text-link" href="/pages/properties.html">Browse all properties →</a></div><div class="grid">${record.related.map(propertyCard).join("")}</div></section>` : ""}</section>`;
}
async function authPage(kind) {
  const register = kind === "register",
    forgot = kind === "forgot-password",
    reset = kind === "reset-password";
  const title = register
    ? "Create your account"
    : forgot
      ? "Reset your password"
      : reset
        ? "Choose a new password"
        : "Welcome back";
  const params = new URLSearchParams(location.search);
  const login = kind === "login";
  const loginAccounts = [
    { name: "Dipika Dahal", role: "Administrator", email: "admin@sridi.example", password: "Admin@123" },
    { name: "Ramesh Shrestha", role: "Seller", email: "seller@sridi.example", password: "Seller@123" },
    { name: "Anish Karki", role: "Buyer", email: "buyer@sridi.example", password: "Buyer@123" },
  ];
  const summary = register
    ? "Create a buyer account to explore and save listings, or a seller account to publish property details."
    : login
      ? "Sign in to manage your listings, conversations, saved properties, and account settings."
      : forgot
        ? "Enter the email address connected to your account and we will provide reset instructions."
        : "Use the reset token from your reset link to choose a new password.";
  const formTitle = reset ? "Choose a new password" : forgot ? "Reset your password" : title;
  return `<section class="auth-page"><div class="auth-layout"><aside class="auth-intro"><a class="auth-brand" href="/"><span class="brand-mark">S</span><span>Sridi</span></a><span class="eyebrow">Property in Nepal</span><h1>${register ? "Start your next property journey." : login ? "Welcome back to Sridi." : "Keep your account secure."}</h1><p>${register ? "Create an account to compare homes, save places you like, or share a property with buyers." : login ? "Your property activity and conversations are ready when you are." : "Follow the steps below to get back into your account."}</p><ul class="auth-benefits">${(register ? ["Save and compare properties", "Request seller contact after administrator review", "Manage listings and buyer inquiries"] : login ? ["Keep saved properties in one place", "Follow messages and inquiries", "Manage your property workspace"] : ["Reset access using your email", "Choose a new password", "Return to your workspace"] ).map((item) => `<li><span>✓</span>${item}</li>`).join("")}</ul><div class="auth-intro-note"><strong>Sridi is a TU BCA academic project.</strong><span>Confirm property details and ownership through the appropriate official sources.</span></div></aside><div class="auth-card-wrap"><div class="auth-card"><span class="eyebrow">${register ? "Create an account" : login ? "Sign in" : "Account recovery"}</span><h2>${formTitle}</h2><p class="muted">${summary}</p><form id="auth-form" class="auth-form">${register ? '<div class="field"><label for="auth-name">Full name</label><input id="auth-name" name="fullName" autocomplete="name" required minlength="2" placeholder="Your full name"></div>' : ""}${!reset ? `<div class="field"><label for="auth-email">Email address</label><input id="auth-email" name="email" type="email" autocomplete="email" required placeholder="you@example.com"></div>` : ""}${reset ? `<div class="field"><label for="auth-token">Reset token</label><input id="auth-token" name="token" required value="${esc(params.get("token") || "")}" autocomplete="one-time-code"></div>` : ""}${!forgot ? `<div class="field"><label for="auth-password">${reset ? "New password" : "Password"}</label><div class="password-field"><input id="auth-password" name="password" type="password" autocomplete="${reset ? "new-password" : login ? "current-password" : "new-password"}" required minlength="8" placeholder="At least 8 characters"><button type="button" class="password-toggle" data-password-toggle aria-label="Show password">Show</button></div></div>` : ""}${register ? `<fieldset class="role-picker"><legend>How will you use Sridi?</legend><label><input type="radio" name="role" value="BUYER" checked><span><strong>Buyer</strong><small>Explore, save, and compare properties</small></span></label><label><input type="radio" name="role" value="SELLER"><span><strong>Seller</strong><small>List properties and respond to buyers</small></span></label></fieldset>` : ""}<button class="button auth-submit" type="submit">${register ? "Create my account" : forgot ? "Send reset instructions" : reset ? "Save new password" : "Log in"}</button><p class="error" id="auth-error" aria-live="polite"></p></form>${login ? `<a class="auth-text-link" href="/pages/forgot-password.html">Forgot your password?</a><div class="quick-account-access"><div><strong>Quick account access</strong><span>Choose an account to fill the login form.</span></div><div class="quick-account-list">${loginAccounts.map((account) => `<button type="button" class="quick-account" data-account-email="${account.email}" data-account-password="${account.password}"><span>${esc(account.name)}</span><small>${esc(account.role)} · ${esc(account.email)}</small></button>`).join("")}</div><p>Account passwords: Admin@123, Seller@123, and Buyer@123.</p></div>` : ""}<p class="auth-switch">${register ? "Already have an account?" : forgot || reset ? "Remembered your password?" : "New to Sridi?"} <a href="/pages/${register ? "login" : "register"}.html">${register ? "Log in" : forgot || reset ? "Return to log in" : "Create an account"}</a></p></div></div></div></section>`;
}
async function otherPage(name) {
  const copy = {
    about: ["About Sridi", "A property discovery and communication platform created for a TU BCA academic project."],
    faq: ["Frequently asked questions", "Guidance on searching, accounts, seller listings, communication, and property verification."],
    contact: ["Contact Sridi", "Find the platform contact details and the right place to ask property or account questions."],
    terms: ["Terms of use", "Guidance for using this academic property platform and understanding the limits of its listing review."],
    "privacy-policy": ["Privacy information", "A summary of the account and marketplace data used by Sridi's platform features."],
  };
  const [title, body] = copy[name] || copy.about;
  let content = "";
  if (name === "about") {
    content = `<div class="info-page-hero"><span class="eyebrow">A clearer way to explore</span><h2>Property search, comparison, and seller conversations in one place.</h2><p>Sridi brings property listings and practical discovery tools together for buyers and sellers across Nepal. The platform helps people can search by location and property details, compare options, and manage questions from a personal workspace.</p><a class="button" href="/pages/properties.html">Explore the catalogue</a></div><div class="info-grid"><article class="info-card"><span class="shortcut-icon">⌕</span><h2>Search with detail</h2><p>Filter properties by location, type, price, land area, features, and amenities.</p></article><article class="info-card"><span class="shortcut-icon">⇄</span><h2>Compare options</h2><p>Keep up to three listings together while you compare the information sellers provide.</p></article><article class="info-card"><span class="shortcut-icon">✉</span><h2>Keep conversations organized</h2><p>Buyer contact requests go through administrator review. After approval, buyers and sellers can continue in workspace messages.</p></article></div><section class="info-process"><span class="eyebrow">How it works</span><div class="how-grid"><article><span>01</span><h3>Explore</h3><p>Browse the catalogue or use advanced filters to find relevant listings.</p></article><article><span>02</span><h3>Review</h3><p>Read the listing details, save a property, or compare it with other options.</p></article><article><span>03</span><h3>Connect</h3><p>Sign in as a buyer to send an inquiry and continue the conversation.</p></article></div></section><div class="notice"><strong>Platform note:</strong> Sridi is an academic project. Listing review is a platform moderation step and does not verify ownership, legal status, boundaries, or property condition.</div>`;
  } else if (name === "faq") {
    const questions = [
      ["Are the property listings legally verified?", "No. Administrator review checks listing content for the platform. It does not confirm ownership, title, boundaries, permits, legal status, or property condition. Verify documents with the appropriate offices and professionals."],
      ["How do I search for a property?", "Open Properties or Advanced search. Filter by location, type, category, price, area, bedrooms, bathrooms, road access, parking, amenities, and other available details."],
      ["How do I ask a seller a question?", "Sign in with a buyer account and submit a contact request from a listing. An administrator reviews it first. After approval, the seller receives the inquiry and messaging opens."],
      ["How do sellers add a property?", "Create a seller account, open the seller workspace, and choose Create a listing. Sellers can save a draft, add photos, update details, and submit it for admin review."],
      ["What does a pending listing mean?", "The seller has submitted the listing and it is waiting for administrator review. A pending listing is not shown as an approved public listing."],
      ["Can I save and compare properties?", "Yes. Save a listing to your buyer workspace. Add up to three listings to the comparison list and review them side by side."],
      ["What happens when I report a listing?", "The report is sent to the platform administrator for review. The report status and any administrator note can be seen in your workspace."],
      ["Which login accounts are available?", "Use the account buttons on the login page to fill an administrator, seller, or buyer account, then choose Log in."],
      ["How do I reset my password?", "Choose Forgot your password on the login page and follow the reset instructions provided by this account setup."],
      ["Are listings real offers?", "Some listings are sample entries. Administrator review does not verify ownership or property title. Do not use them as a basis for a transaction."],
    ];
    content = `<div class="faq-page-tools"><span>${questions.length} answers</span><a class="button outline small" href="/pages/contact.html">Contact the platform</a></div><div class="faq-list">${questions.map(([question, answer]) => `<details><summary>${question}</summary><p>${answer}</p></details>`).join("")}</div><div class="notice"><strong>Important:</strong> Listing approval is not legal verification. Independently confirm all documents, property details, and seller information.</div>`;
  } else if (name === "contact") {
    const contact = await data("/settings/public").catch(() => ({}));
    content = `<div class="contact-grid"><section class="contact-card"><span class="shortcut-icon">✉</span><h2>Platform support</h2><p>For account access or website questions, contact the administrator managing this academic project.</p>${contact.contactEmail ? `<a href="mailto:${esc(contact.contactEmail)}">${esc(contact.contactEmail)}</a>` : ""}${contact.contactPhone ? `<a href="tel:${esc(contact.contactPhone)}">${esc(contact.contactPhone)}</a>` : ""}</section><section class="contact-card"><span class="shortcut-icon">⌂</span><h2>Office details</h2><p>${esc(contact.officeAddress || "Contact details are managed by the platform administrator.")}</p>${contact.supportHours || contact.officeHours ? `<small>Hours: ${esc(contact.supportHours || contact.officeHours)}</small>` : ""}</section><section class="contact-card"><span class="shortcut-icon">⚑</span><h2>Report a listing</h2><p>Open a property page and choose Report listing. An administrator can review the report from the admin workspace.</p><a href="/pages/properties.html">Browse property listings</a></section></div><div class="contact-next-step"><div><span class="eyebrow">Property question?</span><h2>Ask the seller from a listing page.</h2><p>Submit a contact request from a property page. The administrator reviews it before the seller receives it and messaging opens.</p></div><a class="button" href="/pages/login.html">Buyer log in</a></div>`;
  } else if (name === "terms") {
    content = `<div class="policy-content"><section><h2>Using the platform</h2><p>Use Sridi respectfully and provide accurate account and listing information. The platform is an academic project, and its accounts, interactions, and listings may include sample information.</p></section><section><h2>Listing information</h2><p>Sellers are responsible for the accuracy of information and images they submit. Administrator review moderates content for the platform and does not verify property ownership, legal status, boundaries, permits, or condition.</p></section><section><h2>Independent checks</h2><p>Before making a property decision, verify the title, ownership, boundaries, access, approvals, taxes, and other relevant information through appropriate professionals and official offices.</p></section><section><h2>Platform availability</h2><p>Features and sample information may change as the academic project is updated. Do not rely on the platform as a transaction, escrow, legal, or financial service.</p></section></div>`;
  } else {
    content = `<div class="policy-content"><section><h2>Information used by the platform</h2><p>Account information supports sign-in and profile management. Listing details and photos support the property catalogue. Favorites, inquiries, messages, reports, and notifications support the related workspace features.</p></section><section><h2>Information you provide</h2><p>Only provide information needed for this platform. Do not enter passwords from other services, payment card details, bank information, or sensitive identity documents.</p></section><section><h2>Messages and reports</h2><p>Messages and reports are stored so the relevant participants and platform administrators can use the features and review activity.</p></section><section><h2>Example data</h2><p>Sridi includes example accounts and listings. Review property information independently and do not treat sample listings as verified offers.</p></section></div>`;
  }
  return `<section class="layout info-page"><span class="eyebrow">Sridi Real Estate</span><h1>${title}</h1><p class="muted info-lead">${body}</p>${content}</section>`;
}
async function render() {
  await header();
  const route = app.dataset.page || "home";
  const params = new URLSearchParams(location.search);
  app.innerHTML = '<div class="loading">Loading…</div>';
  try {
    if (route === "index" || route === "home") app.innerHTML = await home();
    else if (["properties", "search", "houses", "lands"].includes(route))
      app.innerHTML = await properties();
    else if (route === "property") app.innerHTML = await detail(params.get("slug") || "");
    else if (
      ["login", "register", "forgot-password", "reset-password"].includes(route)
    )
      app.innerHTML = await authPage(route);
    else if (route === "dashboard")
      app.innerHTML = await dashboardView(params.get("section") || "overview");
    else if (route === "compare") app.innerHTML = await comparePage();
    else app.innerHTML = await otherPage(route);
    if (route === "register" && params.get("role")) {
      const roleValue = params.get("role");
      if (["BUYER", "SELLER"].includes(roleValue)) {
        const roleInput = [...document.querySelectorAll('#auth-form input[name="role"]')].find((input) => input.value === roleValue);
        if (roleInput) roleInput.checked = true;
      }
    }
    bind(route);
  } catch (error) {
    app.innerHTML = `<section class="layout"><div class="empty">${esc(error.message)}<p><a class="button small" href="#properties">Browse properties</a></p></div></section>`;
  }
}
function bind(route) {
  document.querySelectorAll("[data-account-email]").forEach((button) => {
    button.addEventListener("click", () => {
      const email = document.querySelector('#auth-form [name="email"]');
      const password = document.querySelector('#auth-form [name="password"]');
      if (!email || !password) return;
      email.value = button.dataset.accountEmail;
      password.value = button.dataset.accountPassword;
      password.type = "password";
      document.querySelector("[data-password-toggle]").textContent = "Show";
      email.dispatchEvent(new Event("input", { bubbles: true }));
      password.dispatchEvent(new Event("input", { bubbles: true }));
      document.querySelector("#auth-error").textContent = "";
      toast("Login details filled in. Select Log in to continue.", "success");
      password.focus();
    });
  });
  document.querySelector("[data-password-toggle]")?.addEventListener("click", (event) => {
    const input = document.querySelector("#auth-password");
    if (!input) return;
    input.type = input.type === "password" ? "text" : "password";
    event.currentTarget.textContent = input.type === "password" ? "Show" : "Hide";
    event.currentTarget.setAttribute("aria-label", input.type === "password" ? "Show password" : "Hide password");
  });
  const queryFromForm = (form) => {
    const query = new URLSearchParams();
    for (const [key, rawValue] of new FormData(form)) {
      const value = String(rawValue).trim();
      if (!value) continue;
      if (key === "amenities") query.append(key, value);
      else query.set(key, value);
    }
    return query;
  };
  document.querySelector("#hero-search")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const p = queryFromForm(e.currentTarget);
    navigate("#properties?" + p);
  });
  document.querySelector("#filters")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const p = queryFromForm(e.currentTarget);
    navigate("#properties?" + p);
  });
  document.querySelectorAll("[data-gallery-image]").forEach((thumbnail) => {
    thumbnail.addEventListener("click", () => {
      const image = document.querySelector("#primary-photo");
      if (!image) return;
      image.src = thumbnail.dataset.galleryImage;
      image.alt = thumbnail.dataset.galleryAlt || "Property photo";
      document.querySelectorAll("[data-gallery-image]").forEach((item) => item.classList.toggle("is-selected", item === thumbnail));
    });
  });
  document
    .querySelector("#auth-form")
    ?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const form = Object.fromEntries(new FormData(e.currentTarget));
      try {
        const endpoint =
          route === "forgot-password"
            ? "forgot-password"
            : route === "reset-password"
              ? "reset-password"
              : route;
        const result = await data("/auth/" + endpoint, {
          method: "POST",
          body: JSON.stringify(form),
        });
        if (route === "forgot-password" && result.devResetUrl) {
          document.querySelector("#auth-error").innerHTML =
            'Reset link: <a href="' +
            result.devResetUrl +
            '">Open password reset</a>';
          return;
        }
        if (route === "reset-password") navigate("#login");
        else navigate("#dashboard");
        render();
      } catch (error) {
        document.querySelector("#auth-error").textContent = error.message;
      }
    });
  document.querySelector("#inquire")?.addEventListener("click", async () => {
    try {
      const me = await data("/auth/me").catch(() => null);
      if (!me) {
        toast("Log in with a buyer account to request seller contact.");
        navigate("#login");
        return;
      }
      const user = me.user || me;
      if (user.role !== "BUYER") {
        toast("Only buyer accounts can request seller contact.");
        return;
      }
      const isApproved = inquiryStatus && !["PENDING_REVIEW", "REJECTED", "CLOSED"].includes(inquiryStatus);
      const form = await showDialog({ title: isApproved ? "Continue seller conversation" : inquiryStatus === "REJECTED" ? "Update contact request" : "Request seller contact", message: isApproved ? "This request is approved. Your message will be added to the seller conversation." : "Your message will go to the Sridi administrator for review. The seller will receive it and be able to reply after approval.", fields: [{ name: "message", label: "Your message", type: "textarea", required: true, placeholder: "Ask about availability, features, or next steps" }], confirmText: isApproved ? "Send message" : inquiryStatus === "REJECTED" ? "Resubmit for review" : "Submit for review" });
      if (form?.message?.trim()) {
        const key = decodeURIComponent(
          new URLSearchParams(location.search).get("slug") || "",
        );
        const p = await data("/properties/" + encodeURIComponent(key));
        const result = await data("/inquiries", {
          method: "POST",
          body: JSON.stringify({ propertyId: (p.property || p).id, message: form.message.trim() }),
        });
        toast(result?.message || "Your contact request was submitted for admin approval.", "success");
        await render();
      }
    } catch (error) {
      toast(error.message, "error");
    }
  });
  document.querySelector("#compare")?.addEventListener("click", () => {
    const key = new URLSearchParams(location.search).get("slug") || "";
    const items = JSON.parse(localStorage.getItem("sridi_compare") || "[]");
    if (items.includes(key)) { toast("This property is already in your comparison list."); return; }
    if (items.length >= 3) { toast("Your comparison list is full. Remove a property before adding another.", "error"); return; }
    items.push(key);
    localStorage.setItem("sridi_compare", JSON.stringify(items));
    toast("Property added to your comparison list.", "success");
  });
  document.querySelector("#favorite")?.addEventListener("click", async () => {
    try {
      const key = new URLSearchParams(location.search).get("slug") || "";
      const p = await data("/properties/" + encodeURIComponent(key));
      await data("/favorites/" + (p.property || p).id, { method: "POST" });
      const favorite = document.querySelector("#favorite");
      const wasSaved = favorite?.getAttribute("aria-pressed") === "true";
      if (favorite) {
        favorite.setAttribute("aria-pressed", String(!wasSaved));
        favorite.textContent = wasSaved ? "Save property" : "Saved to favorites";
      }
      toast(wasSaved ? "Property removed from your favorites." : "Property saved to your favorites.", "success");
    } catch (error) {
      toast(error.message, "error");
    }
  });
  document.querySelector("#report")?.addEventListener("click", async () => {
    try {
      const key = new URLSearchParams(location.search).get("slug") || "";
      const p = await data("/properties/" + encodeURIComponent(key));
      const form = await showDialog({ title: "Report this listing", message: "Choose the reason that best describes the issue.", fields: [{ name: "reason", label: "Report reason", type: "select", value: "OTHER", required: true, options: ["INCORRECT_PRICE", "MISLEADING_PHOTOS", "DUPLICATE_PROPERTY", "SUSPICIOUS_ADVERTISEMENT", "INAPPROPRIATE_CONTENT", "OTHER"].map((value) => ({ value, label: value.replaceAll("_", " ").toLowerCase().replace(/^./, (letter) => letter.toUpperCase()) })) }], confirmText: "Submit report" });
      if (form?.reason)
        await data("/reports", {
          method: "POST",
          body: JSON.stringify({ propertyId: (p.property || p).id, reason: form.reason }),
        });
      if (form?.reason) toast("Your report was submitted for review.", "success");
    } catch (error) {
      toast(error.message, "error");
    }
  });
}
async function comparePage() {
  const ids = JSON.parse(localStorage.getItem("sridi_compare") || "[]");
  const results = await Promise.all(
    ids.map((id) =>
      data("/properties/" + encodeURIComponent(id))
        .then((x) => x.property || x)
        .catch(() => null),
    ),
  );
  const list = results.filter(Boolean);
  if (!list.length)
    return '<section class="layout"><h1>Compare properties</h1><div class="empty">Add up to three listings to compare them.</div></section>';
  const details = [
    ["Price", (p) => money(p.priceNpr)],
    [
      "Location",
      (p) => [p.municipality, p.district].filter(Boolean).join(", "),
    ],
    ["Area", (p) => `${p.areaValue} ${p.areaUnit}`],
    ["Type", (p) => p.category?.name],
    ["Bedrooms", (p) => p.houseDetail?.bedrooms],
    ["Bathrooms", (p) => p.houseDetail?.bathrooms],
    ["Road access", (p) => (p.roadAccess ? "Yes" : "No")],
    ["Status", (p) => p.status],
  ];
  return `<section class="layout"><h1>Compare properties</h1><p class="muted">Compare up to three listings side by side.</p><div style="overflow:auto"><table class="data-table"><thead><tr><th>Details</th>${list.map((p) => `<th><img src="${esc(img(p))}" alt="" style="width:150px;height:100px;object-fit:cover"><br>${esc(p.title)}<br><button class="button outline small" data-do="remove-compare" data-id="${esc(p.slug || p.id)}">Remove</button></th>`).join("")}</tr></thead><tbody>${details.map(([label, get]) => `<tr><th>${label}</th>${list.map((p) => `<td>${esc(get(p) ?? "—")}</td>`).join("")}</tr>`).join("")}</tbody></table></div></section>`;
}
async function dashboardView(section) {
  const auth = await data("/auth/me"),
    user = auth.user || auth,
    role = user.role;
  const tablePage = Math.max(1, Number(new URLSearchParams(location.search).get("tablePage") || 1));
  const groups = role === "ADMIN" ? [
    { label: "Workspace", items: ["overview", "approvals", "properties"] },
    { label: "People & content", items: ["users", "categories", "amenities"] },
    { label: "Platform", items: ["inquiries", "reports", "activity", "settings"] },
  ] : role === "SELLER" ? [
    { label: "Manage", items: ["overview", "properties", "inquiries"] },
    { label: "Stay connected", items: ["messages", "notifications"] },
    { label: "Account", items: ["reports", "settings"] },
  ] : [
    { label: "Discover", items: ["overview", "favorites", "inquiries"] },
    { label: "Stay connected", items: ["messages", "notifications"] },
    { label: "Account", items: ["reports", "settings"] },
  ];
  const menu = groups.flatMap((group) => group.items);
  const title = (s) =>
    ({
      overview: "Overview",
      approvals: "Approval queue",
      properties: "Properties",
      users: "Users",
      categories: "Categories",
      amenities: "Amenities",
      reports: "Reports",
      inquiries: "Inquiries",
      messages: "Messages",
      notifications: "Notifications",
      settings: "Account settings",
      activity: "Activity log",
      favorites: "Saved properties",
    })[s] || s;
  const descriptions = {
    overview: role === "ADMIN" ? "Monitor the marketplace, review submitted listings, and keep account activity moving." : role === "SELLER" ? "Track listing progress, respond to buyers, and keep your property information up to date." : "Return to saved properties, follow seller replies, and continue exploring the marketplace.",
    approvals: "Check each listing’s details and photos, then approve it or return it to the seller with a clear reason.",
    properties: role === "ADMIN" ? "Search marketplace listings, review their status, and choose which approved properties to feature." : "Manage drafts and live listings, update photos and details, and submit eligible changes for review.",
    favorites: "Your saved properties stay together here. Open a listing to review its details or compare your options.",
    inquiries: role === "SELLER" ? "Review buyer questions about your listings and keep each conversation moving with a timely response." : role === "ADMIN" ? "Review marketplace inquiries and open their conversations when follow up is needed." : "See the questions you have sent and check whether each seller has responded.",
    messages: "Open a conversation to read the full discussion and send the next message.",
    notifications: "Keep up with account, listing, inquiry, and message updates from the marketplace.",
    settings: role === "ADMIN" ? "Manage marketplace configuration and review the settings used across the platform." : "Update your contact details, profile photo, and password so your account stays current.",
    reports: role === "ADMIN" ? "Review reports submitted about marketplace listings and record the outcome of each review." : "Check the status and administrator notes for reports you have submitted.",
    activity: "Review recent administrator actions and moderation changes recorded by the platform.",
  };
  let html = "";
  const rowsTable = (rows, keys, action) =>
    rows?.length
      ? `<div class="table-wrap" role="region" aria-label="Records table" tabindex="0"><table class="data-table"><thead><tr>${keys.map((k, index) => `<th scope="col"><button class="table-sort" type="button" data-admin-sort="${index}" aria-label="Sort by ${esc(k[0])}">${esc(k[0])}<span aria-hidden="true">↕</span></button></th>`).join("")}<th scope="col">Action</th></tr></thead><tbody>${rows.map((x) => `<tr data-admin-row data-admin-filter="${esc(x.status || x.role || (x.isSuspended ? "SUSPENDED" : x.isActive === undefined ? "" : x.isActive ? "ACTIVE" : "INACTIVE"))}">${keys.map((k) => { const value = k[1](x) ?? "—"; return `<td>${/status|availability|role/i.test(k[0]) && value !== "—" ? `<span class="status-badge status-${String(value).toLowerCase().replace(/[^a-z0-9]+/g, "-")}">${esc(fieldLabel(String(value).toLowerCase()))}</span>` : esc(value)}</td>`; }).join("")}<td>${action ? action(x) : "—"}</td></tr>`).join("")}</tbody></table></div>`
      : '<div class="empty">No records found.</div>';
  const adminTable = (rows, keys, action, { label, note, filterName = "status", filters = [], pageMeta, pageSection = section } = {}) => `<section class="admin-table-panel"><header class="admin-table-heading"><div><span class="eyebrow">${esc(label || "Records")}</span><h2>${esc(label || "Records")}</h2><p>${esc(note || "Search, review, and manage platform records.")}</p></div><span class="admin-result-count" data-admin-count>${esc(rows?.length || 0)} records</span></header><div class="admin-table-tools"><label class="admin-search"><span>Search records</span><input type="search" data-admin-search placeholder="Search by name, title, email, or details"></label>${filters.length ? `<label class="admin-filter"><span>Filter by ${esc(filterName)}</span><select data-admin-filter-select><option value="ALL">All ${esc(filterName.toLowerCase())}</option>${filters.map((value) => `<option value="${esc(value)}">${esc(fieldLabel(value))}</option>`).join("")}</select></label>` : ""}</div>${adminTableRows(rows, keys, action)}${pageMeta && pageMeta.totalPages > 1 ? `<footer class="admin-pagination"><span>Page ${esc(pageMeta.page)} of ${esc(pageMeta.totalPages)} · ${esc(pageMeta.total)} total records</span><div>${pageMeta.hasPrev ? `<a class="button outline small" href="/pages/dashboard.html?section=${encodeURIComponent(pageSection)}&tablePage=${pageMeta.page - 1}">Previous</a>` : ""}${pageMeta.hasNext ? `<a class="button small" href="/pages/dashboard.html?section=${encodeURIComponent(pageSection)}&tablePage=${pageMeta.page + 1}">Next</a>` : ""}</div></footer>` : ""}</section>`;
  const adminTableRows = (rows, keys, action) => rows?.length ? rowsTable(rows, keys, action) : '<div class="empty">No records found.</div>';
  const cards = (rows) =>
    rows?.length
      ? `<div class="grid">${rows.map(propertyCard).join("")}</div>`
      : '<div class="empty">No properties found.</div>';
  if (section === "overview") {
    const s = await data(
      role === "ADMIN"
        ? "/admin/stats"
        : role === "SELLER"
          ? "/properties/seller/stats"
          : "/buyer/stats",
    );
      const statLinks = role === "ADMIN"
        ? { totalUsers: "users", buyers: "users", sellers: "users", totalListings: "properties", pending: "approvals", totalInquiries: "inquiries", pendingContactRequests: "inquiries", openReports: "reports" }
        : role === "SELLER"
          ? { DRAFT: "properties", PENDING: "properties", APPROVED: "properties", REJECTED: "properties", RESERVED: "properties", SOLD: "properties", inquiries: "inquiries", openInquiries: "inquiries", unreadMessages: "messages", unreadNotifications: "notifications" }
          : { favorites: "favorites", inquiries: "inquiries", pendingInquiries: "inquiries", openInquiries: "inquiries", unreadMessages: "messages", unreadNotifications: "notifications" };
      const statLabels = {
        totalUsers: "Registered users", totalListings: "All listings", pending: "Listings awaiting review", totalInquiries: "Buyer inquiries", pendingContactRequests: "Contact requests to review", openReports: "Open reports",
        DRAFT: "Draft listings", PENDING: "Under review", APPROVED: "Approved listings", REJECTED: "Needs updates", RESERVED: "Reserved listings", SOLD: "Sold listings", total: "All listings", totalViews: "Listing views", openInquiries: "Active inquiries", unreadMessages: "Unread messages", unreadNotifications: "New notifications",
        favorites: "Saved properties", inquiries: "Your inquiries", pendingInquiries: "Waiting for admin review",
      };
    html = `<div class="stats">${Object.entries(s)
      .filter(([, v]) => typeof v === "number")
      .slice(0, 12)
      .map(
        ([k, v]) => {
          const label = statLabels[k] || fieldLabel(k);
          const href = statLinks[k];
          return href ? `<a class="stat stat-link" href="/pages/dashboard.html?section=${href}"><strong>${esc(v)}</strong><span>${esc(label)}</span><small>View ${esc(label.toLowerCase())} →</small></a>` : `<div class="stat"><strong>${esc(v)}</strong><span>${esc(label)}</span></div>`;
        },
      )
      .join("")}</div>`;
    if (role === "ADMIN") {
      const pending = (await data("/admin/approvals").catch(() => [])).slice(0, 3);
      const logs = (s.recentLogs || []).slice(0, 5);
      html += `<div class="dashboard-section-head"><div><h2>Needs your review</h2><p>Submitted properties waiting for an administrator decision.</p></div><a class="button outline small" href="/pages/dashboard.html?section=approvals">Open approval queue</a></div>${pending.length ? cards(pending) : '<div class="empty">The approval queue is clear. New submissions will show here.</div>'}<div class="admin-overview-grid"><section class="admin-overview-panel"><div class="admin-overview-heading"><div><span class="eyebrow">Recent changes</span><h2>Administrator activity</h2></div><a href="/pages/dashboard.html?section=activity">View all</a></div>${logs.length ? `<ul class="admin-activity-list">${logs.map((log) => `<li><span class="activity-dot"></span><div><strong>${esc(fieldLabel(log.action || "Platform update"))}</strong><small>${esc(log.admin?.profile?.fullName || log.admin?.email || "Administrator")} · ${log.createdAt ? esc(new Date(log.createdAt).toLocaleString()) : "Recently"}</small></div></li>`).join("")}</ul>` : '<div class="empty compact">No administrator activity has been recorded yet.</div>'}</section><section class="admin-overview-panel"><div class="admin-overview-heading"><div><span class="eyebrow">Quick access</span><h2>Platform management</h2></div></div><div class="admin-quick-links"><a href="/pages/dashboard.html?section=users"><span>Users</span><small>Review accounts and access</small></a><a href="/pages/dashboard.html?section=reports"><span>Reports</span><small>Follow up on listing reports</small></a><a href="/pages/dashboard.html?section=categories"><span>Categories and amenities</span><small>Manage listing options</small></a></div></section></div>`;
    } else if (role === "SELLER") {
      html += `<div class="dashboard-section-head"><div><h2>Seller shortcuts</h2><p>Keep your listings moving and respond to interested buyers.</p></div></div><div class="dashboard-shortcuts"><button class="dashboard-shortcut" id="add-property"><span class="shortcut-icon">＋</span><strong>Create a listing</strong><span>Add property details and photos</span></button><a class="dashboard-shortcut" href="/pages/dashboard.html?section=properties"><span class="shortcut-icon">⌂</span><strong>Manage properties</strong><span>Edit drafts and check listing status</span></a><a class="dashboard-shortcut" href="/pages/dashboard.html?section=inquiries"><span class="shortcut-icon">✉</span><strong>Review inquiries</strong><span>Follow up with interested buyers</span></a></div>`;
      const ownProperties = await data("/properties/mine").catch(() => []);
      const recent = ownProperties.slice(0, 4);
      html += `<div class="workspace-overview-grid"><section class="workspace-panel"><div class="workspace-panel-heading"><div><span class="eyebrow">Your portfolio</span><h2>Recent listings</h2><p>Check which properties are live and which need your attention.</p></div><a href="/pages/dashboard.html?section=properties">Manage all</a></div>${recent.length ? `<div class="workspace-list">${recent.map((property) => `<a class="workspace-list-item" href="/pages/dashboard.html?section=properties"><img src="${esc(img(property))}" alt=""><span><strong>${esc(property.title)}</strong><small>${esc([property.municipality, property.district].filter(Boolean).join(", ") || "Location not added")}</small></span><span class="status-badge status-${String(property.status || "draft").toLowerCase()}">${esc(fieldLabel(property.status || "Draft"))}</span></a>`).join("")}</div>` : '<div class="workspace-empty"><strong>Your first listing starts here.</strong><span>Add property details and photos to reach buyers.</span><a class="text-link" href="/pages/dashboard.html?section=properties">Open property management →</a></div>'}</section><section class="workspace-panel workspace-guide"><span class="eyebrow">Seller checklist</span><h2>Help buyers make a confident shortlist</h2><ul><li>Use a clear title and accurate location.</li><li>Add current photos and complete property details.</li><li>Reply to buyer questions from your inquiries.</li></ul><a class="text-link" href="/pages/dashboard.html?section=settings">Review your seller profile →</a></section></div>`;
    } else {
      html += `<div class="dashboard-section-head"><div><h2>Your next steps</h2><p>Save and compare properties, then request seller contact when you are ready.</p></div><a class="button" href="/pages/properties.html">Explore properties</a></div><div class="dashboard-shortcuts"><a class="dashboard-shortcut" href="/pages/dashboard.html?section=favorites"><span class="shortcut-icon">♡</span><strong>Open saved properties</strong><span>Return to listings you bookmarked</span></a><a class="dashboard-shortcut" href="/pages/dashboard.html?section=messages"><span class="shortcut-icon">✉</span><strong>Check conversations</strong><span>See replies and continue a discussion</span></a><a class="dashboard-shortcut" href="/pages/compare.html"><span class="shortcut-icon">⇄</span><strong>Compare options</strong><span>Review saved properties side by side</span></a></div>`;
      const saved = await data("/favorites").catch(() => []);
      const recentSaved = saved.slice(0, 3).map((item) => item.property || item);
      html += `<div class="workspace-overview-grid"><section class="workspace-panel"><div class="workspace-panel-heading"><div><span class="eyebrow">Your shortlist</span><h2>Recently saved</h2><p>Return to a property you want to review or compare.</p></div><a href="/pages/dashboard.html?section=favorites">View saved</a></div>${recentSaved.length ? `<div class="grid workspace-property-grid">${recentSaved.map(propertyCard).join("")}</div>` : '<div class="workspace-empty"><strong>No saved properties yet.</strong><span>Save a listing to keep it in your shortlist and compare it later.</span><a class="button small" href="/pages/properties.html">Explore listings</a></div>'}</section><section class="workspace-panel workspace-guide"><span class="eyebrow">Buyer guide</span><h2>Compare the details that matter</h2><ul><li>Check the location, area, access, and asking price.</li><li>Request seller contact from the property page and wait for administrator approval.</li><li>Verify ownership and legal details independently.</li></ul><a class="text-link" href="/pages/faq.html">Read common questions →</a></section></div>`;
    }
  } else if (section === "properties") {
    const propertyResponse = role === "ADMIN"
      ? await data(`/admin/properties?page=${tablePage}&limit=48`, { includeMeta: true })
      : await data("/properties/mine");
    const list = role === "ADMIN" ? propertyResponse.data : propertyResponse;
    html =
      role === "SELLER"
        ? '<button class="button" id="add-property">Add property</button>'
        : "";
    html += role === "ADMIN" ? adminTable(
      list,
      [
        ["Title", (x) => x.title],
        ["Seller", (x) => x.seller?.fullName || x.seller?.profile?.fullName || x.seller?.email],
        ["Location", (x) => [x.municipality, x.district].filter(Boolean).join(", ")],
        ["Category", (x) => x.category?.name || x.category?.type],
        ["Price", (x) => money(x.priceNpr)],
        ["Status", (x) => x.status],
        ["Featured", (x) => x.isFeatured ? "Yes" : "No"],
      ],
      (x) =>
        `<a class="button small" href="/pages/property.html?slug=${encodeURIComponent(x.slug || x.id)}">View listing</a> ${x.status === "APPROVED" ? `<button class="button outline small" data-do="feature" data-id="${esc(x.id)}" data-featured="${!!x.isFeatured}">${x.isFeatured ? "Remove featured" : "Feature listing"}</button>` : ""}`,
      { label: "All property listings", note: "Search titles, locations, sellers, and listing status.", filters: ["DRAFT", "PENDING", "APPROVED", "REJECTED", "RESERVED", "SOLD"], pageMeta: propertyResponse.meta, pageSection: "properties" },
    ) : rowsTable(
      list,
      [["Title", (x) => x.title], ["Location", (x) => x.district], ["Price", (x) => money(x.priceNpr)], ["Status", (x) => x.status]],
      (x) => `<button class="button small" data-do="edit-listing" data-id="${esc(x.id)}">Edit</button> <button class="button small" data-do="submit" data-id="${esc(x.id)}">Submit for review</button> <button class="button outline small" data-do="listing-status" data-id="${esc(x.id)}">Update status</button> <button class="button outline danger small" data-do="delete-listing" data-id="${esc(x.id)}">Delete</button>`,
    );
  } else if (section === "favorites") {
    const list = await data("/favorites");
    html = cards(list.map((x) => x.property || x));
  } else if (section === "inquiries") {
    const inquiryResponse = role === "ADMIN"
      ? await data(`/admin/inquiries?page=${tablePage}&limit=25`, { includeMeta: true })
      : await data("/inquiries");
    const list = role === "ADMIN" ? inquiryResponse.data : inquiryResponse;
    html = role === "ADMIN" ? adminTable(
      list,
      [
        ["Property", (x) => x.property?.title || x.propertyTitle],
        ["Buyer", (x) => x.buyer?.profile?.fullName || x.buyer?.email],
        ["Seller", (x) => x.seller?.profile?.fullName || x.seller?.email],
        ["Status", (x) => x.status],
        ["Message", (x) => x.message?.length > 100 ? `${x.message.slice(0, 100)}...` : x.message],
        ["Received", (x) => x.createdAt ? new Date(x.createdAt).toLocaleDateString() : "—"],
      ],
      (x) => x.status === "PENDING_REVIEW"
        ? `<button class="button small" data-do="approve-inquiry" data-id="${esc(x.id)}">Approve contact</button> <button class="button outline danger small" data-do="reject-inquiry" data-id="${esc(x.id)}">Reject</button>`
        : x.conversation
          ? `<button class="button small" data-do="open-chat" data-id="${esc(x.conversation.id)}">Open conversation</button> <button class="button outline small" data-do="inquiry-status" data-id="${esc(x.id)}">Change status</button>`
          : "—",
      { label: "Buyer contact requests", note: "New requests stay private until an administrator approves them. Approval opens a buyer and seller conversation.", filters: ["PENDING_REVIEW", "OPEN", "RESPONDED", "CLOSED", "REJECTED"], pageMeta: inquiryResponse.meta, pageSection: "inquiries" },
    ) : rowsTable(list, [["Property", (x) => x.property?.title || x.propertyTitle], ["Status", (x) => x.status], ["Message", (x) => x.message], ["Admin note", (x) => x.adminRemark || "—"]], (x) => x.conversation ? `<button class="button small" data-do="open-chat" data-id="${esc(x.conversation.id)}">Open conversation</button> <button class="button outline small" data-do="inquiry-status" data-id="${esc(x.id)}">Change status</button>` : x.status === "PENDING_REVIEW" ? '<span class="contact-review-state">Waiting for admin review</span>' : `<a class="button outline small" href="/pages/property.html?slug=${encodeURIComponent(x.property?.slug || x.property?.id || "")}">Resubmit request</a>`);
  } else if (section === "messages") {
    const list = await data("/conversations");
    html = rowsTable(
      list,
      [["Property", (x) => x.property?.title], ["Last message", (x) => x.lastMessage?.body], ["Unread", (x) => x.unreadCount], ["Status", (x) => x.inquiryStatus]],
      (x) => `<button class="button small" data-do="open-chat" data-id="${esc(x.id)}">Open conversation</button>`,
    );
  } else if (section === "notifications") {
    const n = await data("/notifications");
    html =
      `<button class="button small" id="read-all">Mark all read · ${esc(n.unread)}</button>` +
      rowsTable(
        n.items,
        [
          ["Notification", (x) => x.title],
          ["Details", (x) => x.body],
          ["Read", (x) => (x.isRead ? "Yes" : "No")],
        ],
        (x) =>
          `<button class="button small" data-do="read-notification" data-id="${esc(x.id)}">Mark read</button>`,
      );
  } else if (section === "approvals") {
    const approvalResponse = await data(`/admin/approvals?page=${tablePage}&limit=25`, { includeMeta: true });
    const list = approvalResponse.data;
    html = adminTable(
      list,
      [
        ["Property", (x) => x.title],
        ["Seller", (x) => x.seller?.fullName || x.seller?.profile?.fullName || x.seller?.email],
        ["Location", (x) => [x.municipality, x.district, x.province].filter(Boolean).join(", ")],
        ["Photos", (x) => x.images?.length || 0],
        ["Category", (x) => x.category?.name || x.category?.type],
        ["Price", (x) => money(x.priceNpr)],
        ["Submitted", (x) => x.createdAt ? new Date(x.createdAt).toLocaleDateString() : "—"],
      ],
      (x) =>
        `<a class="button outline small" href="/pages/property.html?slug=${encodeURIComponent(x.slug || x.id)}">Review listing</a> <button class="button small" data-do="approve" data-id="${esc(x.id)}">Approve</button> <button class="button outline danger small" data-do="reject" data-id="${esc(x.id)}">Reject</button>`,
      { label: "Pending approvals", note: "Review the listing and photos before approving or returning it to the seller.", pageMeta: approvalResponse.meta, pageSection: "approvals" },
    );
  } else if (section === "users") {
    const userResponse = await data(`/admin/users?page=${tablePage}&limit=50`, { includeMeta: true });
    const list = userResponse.data;
    html = role === "ADMIN" ? adminTable(
      list,
      [
        ["Name", (x) => x.profile?.fullName],
        ["Email", (x) => x.email],
        ["Role", (x) => x.role],
        ["Listings", (x) => x._count?.properties || 0],
        ["Buyer inquiries", (x) => x._count?.buyerInquiries || 0],
        ["Joined", (x) => x.createdAt ? new Date(x.createdAt).toLocaleDateString() : "—"],
        ["Last sign-in", (x) => x.lastLoginAt ? new Date(x.lastLoginAt).toLocaleDateString() : "Never"],
        ["Account status", (x) => (x.isSuspended ? "Suspended" : x.isActive ? "Active" : "Inactive")],
      ],
      (x) =>
        `<button class="button small" data-do="suspend" data-id="${esc(x.id)}" data-suspended="${!!x.isSuspended}">${x.isSuspended ? "Reactivate" : "Suspend"}</button>`,
      { label: "Platform users", note: "Search accounts, check roles and activity, and suspend or reactivate access.", filterName: "role", filters: ["ADMIN", "SELLER", "BUYER"], pageMeta: userResponse.meta, pageSection: "users" },
    ) : rowsTable(list, [["Name", (x) => x.profile?.fullName], ["Email", (x) => x.email], ["Role", (x) => x.role], ["Account status", (x) => x.isSuspended ? "Suspended" : "Active"]], (x) => `<button class="button small" data-do="suspend" data-id="${esc(x.id)}" data-suspended="${!!x.isSuspended}">${x.isSuspended ? "Reactivate" : "Suspend"}</button>`);
  } else if (["categories", "amenities"].includes(section)) {
    const endpoint = section;
    const list = await data("/" + endpoint + "?all=true");
    html = `<div class="admin-page-actions"><p>Control which ${section === "categories" ? "property types" : "amenity options"} are available to sellers.</p><button class="button" data-do="create-catalog" data-kind="${endpoint}">Add ${section === "categories" ? "category" : "amenity"}</button></div>` +
      adminTable(
        list,
        [
          ["Name", (x) => x.name],
          ...(section === "categories" ? [["Property type", (x) => fieldLabel(x.type || "")], ["Description", (x) => x.description || "—"], ["Sort order", (x) => x.sortOrder ?? 0]] : [["Description", (x) => x.description || "—"]]),
          ["Availability", (x) => (x.isActive ? "Active" : "Inactive")],
        ],
        (x) =>
          `<button class="button small" data-do="edit-catalog" data-kind="${endpoint}" data-id="${esc(x.id)}" data-name="${esc(x.name)}" data-description="${esc(x.description || "")}" data-icon="${esc(x.icon || "")}" data-sort-order="${esc(x.sortOrder ?? 0)}" data-active="${!!x.isActive}" data-category-type="${esc(x.type || "HOUSE")}">Edit</button> <button class="button outline danger small" data-do="delete-catalog" data-kind="${endpoint}" data-id="${esc(x.id)}">Delete</button>`,
        { label: section === "categories" ? "Property categories" : "Property amenities", note: "Search the catalog and edit or remove options. Referenced categories cannot be deleted.", filterName: "availability", filters: ["ACTIVE", "INACTIVE"] },
      );
  } else if (section === "reports") {
    const reportResponse = role === "ADMIN"
      ? await data(`/admin/reports?page=${tablePage}&limit=25`, { includeMeta: true })
      : await data("/reports/mine");
    const list = role === "ADMIN" ? reportResponse.data : reportResponse;
    html = role === "ADMIN" ? adminTable(
      list,
      [
        ["Property", (x) => x.property?.title],
        ["Reported by", (x) => x.reporter?.profile?.fullName || x.reporter?.email],
        ["Reason", (x) => fieldLabel(x.reason || "")],
        ["Status", (x) => x.status],
        ["Admin note", (x) => x.adminRemark || "—"],
        ["Reviewed by", (x) => x.reviewedBy?.email || "—"],
        ["Reported", (x) => x.createdAt ? new Date(x.createdAt).toLocaleDateString() : "—"],
      ],
      (x) => `<button class="button small" data-do="review-report" data-id="${esc(x.id)}">Review report</button>`,
      { label: "Listing reports", note: "Review reports, record an outcome, and leave a note for the reporter.", filters: ["PENDING", "REVIEWED", "DISMISSED", "ACTION_TAKEN"], pageMeta: reportResponse.meta, pageSection: "reports" },
    ) : rowsTable(list, [["Property", (x) => x.property?.title], ["Reason", (x) => fieldLabel(x.reason || "")], ["Status", (x) => x.status], ["Remark", (x) => x.adminRemark]], null);
  } else if (section === "settings") {
    if (role === "ADMIN") {
      const s = await data("/admin/settings");
      html = `<form class="panel dashboard-form" id="settings-form"><div class="form-section"><h2>Marketplace settings</h2><p>Update the current platform configuration values.</p><div class="fields">${Object.entries(s)
        .map(
          ([k, v]) =>
            `<div class="field"><label for="setting-${esc(k)}">${esc(fieldLabel(k))}</label><input id="setting-${esc(k)}" name="${esc(k)}" value="${esc(v)}"></div>`,
        )
        .join("")}</div></div><div class="form-actions"><button class="button" type="submit">Save settings</button></div></form>`;
    } else {
      const r = await data("/auth/profile"),
        user = r.user || r,
        p = user.profile || user;
      html = `<form class="panel dashboard-form" id="profile-form"><div class="form-section"><h2>Profile information</h2><p>Keep your contact and location details current.</p><div class="fields">${["fullName", "phone", "province", "district", "municipality", "wardNumber", "address", "bio"].map((k) => `<div class="field ${k === "bio" || k === "address" ? "field-wide" : ""}"><label for="profile-${k}">${esc(fieldLabel(k))}</label>${k === "bio" ? `<textarea id="profile-${k}" name="${k}">${esc(p[k] ?? "")}</textarea>` : `<input id="profile-${k}" name="${k}" value="${esc(p[k] ?? "")}" ${k === "phone" ? 'type="tel"' : ""}>`}</div>`).join("")}</div><div class="form-actions"><button class="button" type="submit">Save profile</button></div></div></form><form class="panel dashboard-form" id="avatar-form"><div class="form-section"><h2>Profile photo</h2><p>Use a JPG, PNG, WebP, or AVIF image.</p><div class="field"><label for="avatar-file">Choose photo</label><input id="avatar-file" type="file" name="avatar" accept="image/jpeg,image/png,image/webp,image/avif" required></div><div class="form-actions"><button class="button" type="submit">Upload photo</button><button type="button" class="button outline" id="remove-avatar">Remove photo</button></div></div></form><form class="panel dashboard-form" id="password-form"><div class="form-section"><h2>Change password</h2><p>Choose a new password with at least eight characters.</p><div class="fields"><div class="field"><label for="current-password">Current password</label><input id="current-password" name="currentPassword" type="password" autocomplete="current-password" required></div><div class="field"><label for="new-password">New password</label><input id="new-password" name="newPassword" type="password" autocomplete="new-password" required minlength="8"></div></div><div class="form-actions"><button class="button" type="submit">Change password</button></div></div></form>`;
    }
  } else if (section === "activity") {
    const activityResponse = role === "ADMIN" ? await data(`/admin/activity-logs?page=${tablePage}&limit=50`, { includeMeta: true }) : { data: await data("/admin/activity-logs?limit=50"), meta: null };
    const list = activityResponse.data;
    html = role === "ADMIN" ? adminTable(list, [
      ["Action", (x) => x.action],
      ["Entity", (x) => x.entityType],
      ["Record", (x) => x.metadata?.title || x.entityId],
      ["Administrator", (x) => x.admin?.profile?.fullName || x.admin?.email],
      ["Date and time", (x) => new Date(x.createdAt).toLocaleString()],
    ], null, { label: "Administrator activity", note: "Recent administrative changes and moderation decisions.", pageMeta: activityResponse.meta, pageSection: "activity" }) : rowsTable(list, [["Action", (x) => x.action], ["Entity", (x) => x.entityType], ["Admin", (x) => x.admin?.email], ["When", (x) => new Date(x.createdAt).toLocaleString()]]);
  }
  const displayName = user.profile?.fullName || user.fullName || user.email;
  const icon = { overview: "⌂", approvals: "✓", properties: "▤", users: "♙", categories: "▦", amenities: "✦", reports: "⚑", inquiries: "✉", messages: "☏", notifications: "◉", settings: "⚙", activity: "◷", favorites: "♡" };
  const nav = groups.map((group) => `<div class="dashboard-nav-group"><span class="dashboard-nav-label">${esc(group.label)}</span>${group.items.map((item) => `<a class="dashboard-nav-link ${item === section ? "is-active" : ""}" href="/pages/dashboard.html?section=${item}" ${item === section ? 'aria-current="page"' : ""}><span class="dashboard-nav-icon" aria-hidden="true">${icon[item]}</span><span>${title(item)}</span></a>`).join("")}</div>`).join("");
  const sectionIntro = section === "overview" ? "" : `<section class="workspace-section-intro"><span class="workspace-section-icon" aria-hidden="true">${icon[section] || "•"}</span><div><span class="eyebrow">${esc(role)} workspace</span><h2>${esc(title(section))}</h2><p>${esc(descriptions[section] || "Manage this part of your Sridi workspace.")}</p></div></section>`;
  return `<section class="dashboard-shell dashboard-${esc(role.toLowerCase())}"><aside class="dashboard-sidebar"><a class="dashboard-brand" href="/" aria-label="Sridi home"><span class="brand-mark">S</span><span>Sridi<span class="dashboard-brand-sub">REAL ESTATE</span></span></a><div class="dashboard-user"><span class="dashboard-avatar">${esc(displayName.trim().charAt(0).toUpperCase())}</span><span><strong>${esc(displayName)}</strong><small>${esc(role.toLowerCase())} workspace</small></span></div><nav class="dashboard-nav" aria-label="Workspace navigation">${nav}</nav><a class="dashboard-sidebar-home" href="/">← Back to marketplace</a></aside><div class="dashboard-main"><header class="dashboard-top"><div><span class="eyebrow">${esc(role)} workspace</span><h1>${title(section)}</h1><p>${esc(descriptions[section] || "Manage your Sridi workspace.")}</p></div><a class="button outline small dashboard-market-link" href="/pages/properties.html">Browse marketplace ↗</a></header><div class="dashboard-content">${section === "overview" ? `<div class="dashboard-welcome"><span>Welcome back,</span><strong>${esc(displayName.split(" ")[0])}</strong><small>${role === "ADMIN" ? "Here is the current marketplace picture and what needs attention." : role === "SELLER" ? "Here is your listing and buyer activity at a glance." : "Your shortlist and conversations are ready when you are."}</small></div>` : sectionIntro}${html}</div></div></section>`;
}
app.addEventListener("click", async (event) => {
  const button = event.target.closest(
    "[data-do],#add-property,#read-all,#remove-avatar",
  );
  if (!button) return;
  const id = button.dataset.id,
    act = button.dataset.do;
  try {
    if (button.id === "remove-avatar") {
      await data("/auth/profile/avatar", { method: "DELETE" });
      toast("Profile photo removed.", "success");
      await render();
      return;
    } else if (button.id === "read-all") {
      await data("/notifications/read-all", { method: "PATCH" });
    } else if (button.id === "add-property") {
      const cats = await data("/categories");
      const opts = cats
        .map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`)
        .join("");
      showDashboardPanel("Create a property listing", "Add the key details buyers need to understand your property.", `<form class="panel dashboard-form" id="new-listing"><div class="form-section"><h2>Property details</h2><p>Start with a clear title, description, and property type.</p><div class="fields"><div class="field"><label for="listing-title">Listing title</label><input id="listing-title" name="title" required minlength="5" placeholder="Example: Sunny two-bedroom home near the park"></div><div class="field"><label for="listing-category">Property type</label><select id="listing-category" name="categoryId" required>${opts}</select></div><div class="field field-wide"><label for="listing-description">Description</label><textarea id="listing-description" name="description" required minlength="20" placeholder="Describe the property, its condition, and useful nearby features."></textarea></div></div></div><div class="form-section"><h2>Location</h2><p>Enter the location details buyers can use to find the property.</p><div class="fields">${[["province", "Province"], ["district", "District"], ["municipality", "Municipality"], ["address", "Street address or area"]].map(([key, label]) => `<div class="field"><label for="listing-${key}">${label}</label><input id="listing-${key}" name="${key}" required></div>`).join("")}</div></div><div class="form-section"><h2>Price and area</h2><div class="fields"><div class="field"><label for="listing-price">Price (NPR)</label><input id="listing-price" name="priceNpr" type="number" min="1" required></div><div class="field"><label for="listing-area">Area</label><input id="listing-area" name="areaValue" type="number" min="0.01" step="any" required></div><div class="field"><label for="listing-unit">Area unit</label><select id="listing-unit" name="areaUnit">${["AANA", "PAISA", "DAAM", "ROPANI", "BIGHA", "KATTHA", "DHUR", "SQFT", "SQM"].map((u) => `<option>${u}</option>`).join("")}</select></div></div></div><div class="form-section"><h2>Seller contact</h2><div class="fields"><div class="field"><label for="seller-name">Contact name</label><input id="seller-name" name="sellerContactName" required></div><div class="field"><label for="seller-phone">Phone number</label><input id="seller-phone" name="sellerContactPhone" required></div></div></div><div class="form-section"><h2>Property photos</h2><p>Choose up to 10 JPG, PNG, WebP, or AVIF images.</p><div class="field"><label for="listing-photos">Photos</label><input id="listing-photos" name="images" type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple></div></div><div class="form-actions"><a class="button outline" href="/pages/dashboard.html?section=properties">Cancel</a><button class="button" type="submit">Save as draft</button></div></form>`);
      return;
    } else if (act === "edit-listing") {
      showDashboardPanel("Edit property", "Update listing details and keep the property information accurate.", await editListingPage(id));
      return;
    } else if (act === "feature") {
      const isFeatured = button.dataset.featured === "true";
      await data(`/admin/properties/${id}/feature`, {
        method: "PATCH",
        body: JSON.stringify({ isFeatured: !isFeatured }),
      });
    } else if (act === "inquiry-status") {
      const form = await showDialog({ title: "Update inquiry", message: "Choose the current follow-up status.", fields: [{ name: "status", label: "Inquiry status", type: "select", required: true, options: ["OPEN", "RESPONDED", "CLOSED"].map((value) => ({ value, label: value.charAt(0) + value.slice(1).toLowerCase() })) }] });
      if (!form?.status) return;
      await data(`/inquiries/${id}/status`, {
          method: "PATCH",
          body: JSON.stringify({ status: form.status }),
        });
    } else if (act === "approve-inquiry" || act === "reject-inquiry") {
      const form = act === "reject-inquiry"
        ? await showDialog({ title: "Reject contact request", message: "Explain briefly why the request cannot be approved. The buyer will see this note and can resubmit.", fields: [{ name: "adminRemark", label: "Reason for rejection", type: "textarea", required: true, placeholder: "Add a clear reason for the buyer" }], confirmText: "Reject request", danger: true })
        : await showDialog({ title: "Approve contact request?", message: "The buyer’s first message will be shared with the seller, and both accounts can continue in messages. Seller contact details will unlock for this buyer.", confirmText: "Approve and connect" });
      if (!form) return;
      await data(`/admin/inquiries/${id}/review`, { method: "PATCH", body: JSON.stringify({ status: act === "approve-inquiry" ? "OPEN" : "REJECTED", adminRemark: form.adminRemark || "" }) });
    } else if (act === "delete-image") {
      if (!await showDialog({ title: "Remove this photo?", message: "This photo will be removed from the property listing.", confirmText: "Remove photo", danger: true })) return;
      await data(`/properties/${id}/images/${button.dataset.image}`, {
          method: "DELETE",
        });
    } else if (act === "reorder-images") {
      const result = await data(`/properties/${id}`);
      const p = result.property || result;
      const current = (p.images || []).map((i) => i.id);
      const form = await showDialog({ title: "Reorder property photos", message: "List the photo IDs in the order you want, separated by commas.", fields: [{ name: "order", label: "Photo ID order", value: current.join(","), required: true }] });
      if (!form?.order) return;
      await data(`/properties/${id}/images/order`, {
          method: "PUT",
          body: JSON.stringify({
            imageIds: form.order.split(",").map((x) => x.trim()),
          }),
        });
    } else if (act === "remove-compare") {
      const items = JSON.parse(
        localStorage.getItem("sridi_compare") || "[]",
      ).filter((x) => x !== id);
      localStorage.setItem("sridi_compare", JSON.stringify(items));
      await render();
      return;
    } else if (act === "submit") {
      await data(`/properties/${id}/submit`, { method: "POST" });
    } else if (act === "listing-status") {
      const form = await showDialog({ title: "Update property status", fields: [{ name: "status", label: "Listing status", type: "select", required: true, options: ["DRAFT", "RESERVED", "SOLD"].map((value) => ({ value, label: value.charAt(0) + value.slice(1).toLowerCase() })) }] });
      if (!form?.status) return;
      await data(`/properties/${id}/status`, {
          method: "PATCH",
          body: JSON.stringify({ status: form.status }),
        });
    } else if (act === "delete-listing") {
      if (!await showDialog({ title: "Delete this property?", message: "This action will permanently remove the listing and its property details.", confirmText: "Delete property", danger: true })) return;
      await data(`/properties/${id}`, { method: "DELETE" });
    } else if (act === "approve" || act === "reject") {
      const form = act === "reject" ? await showDialog({ title: "Reject this listing", message: "Give the seller a clear reason so they know what to update.", fields: [{ name: "remarks", label: "Reason for rejection", type: "textarea", required: true }], confirmText: "Reject listing", danger: true }) : await showDialog({ title: "Approve this listing?", message: "The listing will be approved and become available in the marketplace.", confirmText: "Approve listing" });
      if (!form) return;
      await data(`/admin/properties/${id}/review`, {
          method: "PATCH",
          body: JSON.stringify({
            status: act === "approve" ? "APPROVED" : "REJECTED",
            remarks: form.remarks || "",
          }),
        });
    } else if (act === "suspend") {
      const suspended = button.dataset.suspended === "true";
      const form = suspended ? {} : await showDialog({ title: "Suspend this account?", message: "Add a short reason for the account owner and admin record.", fields: [{ name: "reason", label: "Reason", type: "textarea", required: true }], confirmText: "Suspend account", danger: true });
      if (!form) return;
      await data(`/admin/users/${id}/status`, { method: "PATCH", body: JSON.stringify({ isSuspended: !suspended, reason: form.reason || "" }) });
    } else if (act === "read-notification") {
      await data(`/notifications/${id}/read`, { method: "PATCH" });
    } else if (act === "review-report") {
      const form = await showDialog({ title: "Review user report", fields: [{ name: "status", label: "Review outcome", type: "select", required: true, options: [{ value: "REVIEWED", label: "Reviewed" }, { value: "DISMISSED", label: "Dismissed" }, { value: "ACTION_TAKEN", label: "Action taken" }] }, { name: "adminRemark", label: "Admin note", type: "textarea", placeholder: "Optional note about the review" }] });
      if (!form?.status) return;
      await data(`/admin/reports/${id}`, {
          method: "PATCH",
          body: JSON.stringify({ status: form.status, adminRemark: form.adminRemark || "" }),
        });
    } else if (act === "create-catalog" || act === "edit-catalog") {
      const kind = button.dataset.kind;
      const activeValue = button.dataset.active === "false" ? "false" : "true";
      const form = await showDialog({ title: `${act === "create-catalog" ? "Add" : "Edit"} ${kind === "categories" ? "category" : "amenity"}`, message: "These options are shown to sellers when they create a property listing.", fields: [{ name: "name", label: "Name", value: button.dataset.name || "", required: true }, { name: "description", label: "Description", type: "textarea", value: button.dataset.description || "", placeholder: "Add a short description" }, ...(kind === "categories" ? [{ name: "type", label: "Property type", type: "select", required: true, value: button.dataset.categoryType || "HOUSE", options: ["HOUSE", "LAND", "APARTMENT", "COMMERCIAL"].map((value) => ({ value, label: value.charAt(0) + value.slice(1).toLowerCase() })) }, { name: "icon", label: "Icon name", value: button.dataset.icon || "", placeholder: "Optional icon identifier" }, { name: "sortOrder", label: "Display order", type: "number", value: button.dataset.sortOrder || "0" }] : []), { name: "isActive", label: "Availability", type: "select", value: activeValue, options: [{ value: "true", label: "Active and available" }, { value: "false", label: "Inactive" }] }], confirmText: act === "create-catalog" ? "Add item" : "Save changes" });
      if (!form?.name?.trim()) return;
      const body = { name: form.name.trim(), description: form.description || "", isActive: form.isActive === "true", ...(kind === "categories" ? { type: form.type, icon: form.icon || "", sortOrder: Number(form.sortOrder || 0) } : {}) };
      await data(
        act === "create-catalog" ? `/admin/${kind}` : `/admin/${kind}/${id}`,
        {
          method: act === "create-catalog" ? "POST" : "PATCH",
          body: JSON.stringify(body),
        },
      );
    } else if (act === "delete-catalog") {
      if (!await showDialog({ title: "Delete this item?", message: "This item will be removed from the platform catalog.", confirmText: "Delete item", danger: true })) return;
      await data(`/admin/${button.dataset.kind}/${id}`, { method: "DELETE" });
    } else if (act === "open-chat") {
      const conv = await data(`/conversations/${id}/messages`);
      const messages = conv.messages || [];
      const closed = conv.conversation?.inquiry?.status === "CLOSED";
      showDashboardPanel("Conversation", conv.conversation?.property?.title || "Messages about your property", `<a class="button outline small chat-back" href="/pages/dashboard.html?section=messages">Back to messages</a>${closed ? '<div class="notice">This conversation is closed. Reopen it to send another message.</div><button class="button" data-do="reopen-chat" data-id="' + esc(id) + '">Reopen conversation</button>' : ''}<section class="chat-thread" aria-label="Conversation messages">${messages.length ? messages.map((m) => `<article class="chat-message"><strong>${esc(m.sender?.profile?.fullName || m.sender?.email || "User")}</strong><p>${esc(m.body)}</p><small>${m.createdAt ? esc(new Date(m.createdAt).toLocaleString()) : ""}</small></article>`).join("") : '<div class="empty">No messages yet. Start the conversation below.</div>'}</section>${closed ? '' : '<form class="panel chat-compose" id="chat-form"><div class="field"><label for="chat-message">Your message</label><textarea id="chat-message" name="body" required maxlength="3000" placeholder="Write a clear message..."></textarea></div><button class="button" type="submit">Send message</button></form>'}`);
      document.querySelector("#chat-form")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        try {
          await data(`/conversations/${id}/messages`, { method: "POST", body: JSON.stringify(Object.fromEntries(new FormData(form))) });
          toast("Message sent.", "success");
          const result = await data(`/conversations/${id}/messages`);
          const thread = app.querySelector(".chat-thread");
          thread.innerHTML = (result.messages || []).map((m) => `<article class="chat-message"><strong>${esc(m.sender?.profile?.fullName || m.sender?.email || "User")}</strong><p>${esc(m.body)}</p><small>${m.createdAt ? esc(new Date(m.createdAt).toLocaleString()) : ""}</small></article>`).join("");
          form.reset();
        } catch (error) { toast(error.message, "error"); }
      });
      await data(`/conversations/${id}/read`, { method: "POST" });
      window.sridiSocket?.emit("conversation:join", id);
      return;
    } else if (act === "reopen-chat") {
      const conv = await data(`/conversations/${id}/messages`);
      const inquiryId = conv.conversation?.inquiry?.id;
      if (inquiryId) {
        await data(`/inquiries/${inquiryId}/status`, {
          method: "PATCH",
          body: JSON.stringify({ status: "OPEN" }),
        });
      }
    }
    const completedMessages = {
      "read-all": "All notifications marked as read.",
      feature: button.dataset.featured === "true" ? "Property removed from featured listings." : "Property added to featured listings.",
      submit: "Property submitted for administrator review.",
      "read-notification": "Notification marked as read.",
      "reopen-chat": "Conversation reopened.",
      "inquiry-status": "Inquiry status updated.",
      "approve-inquiry": "Contact request approved. Buyer and seller can now communicate.",
      "reject-inquiry": "Contact request rejected and buyer notified.",
      "delete-image": "Property photo removed.",
      "reorder-images": "Property photo order updated.",
      "listing-status": "Property status updated.",
      "delete-listing": "Property deleted.",
      approve: "Property approved.",
      reject: "Listing returned to the seller with your reason.",
      suspend: button.dataset.suspended === "true" ? "Account reactivated." : "Account suspended.",
      "review-report": "Report review saved.",
      "delete-catalog": "Catalog item deleted.",
      "create-catalog": "Catalog item added.",
      "edit-catalog": "Catalog item updated.",
    };
    if (completedMessages[act] || button.id === "read-all") toast(completedMessages[act || button.id] || completedMessages[button.id], "success");
    await render();
  } catch (error) {
      toast(error.message, "error");
  }
});
app.addEventListener("submit", async (event) => {
  const form = event.target;
  if (
    [
      "new-listing",
      "listing-form",
      "settings-form",
      "profile-form",
      "avatar-form",
      "password-form",
    ].includes(form.id)
  ) {
    event.preventDefault();
    const submitButton = form.querySelector('button[type="submit"],button:not([type])');
    const buttonLabel = submitButton?.textContent;
    if (submitButton) { submitButton.disabled = true; submitButton.textContent = "Saving..."; }
    try {
      if (form.id === "new-listing" || form.id === "listing-form") {
        const payload = new FormData(form);
        const photos = payload.getAll("images").filter((x) => x.size);
        payload.delete("images");
        for (const photo of photos) payload.append("images", photo);
        if (form.id === "listing-form") {
          const selected = [...form.elements.amenityIds.selectedOptions].map(
            (option) => option.value,
          );
          payload.set("amenityIds", JSON.stringify(selected));
          payload.set(
            "negotiable",
            form.elements.negotiable.checked ? "true" : "false",
          );
          payload.set(
            "roadAccess",
            form.elements.roadAccess.checked ? "true" : "false",
          );
        }
        const edit = form.id === "listing-form",
          target = edit ? `/properties/${form.dataset.id}` : "/properties";
        await data(target, { method: edit ? "PATCH" : "POST", body: payload });
      } else if (form.id === "avatar-form") {
        const payload = new FormData(form);
        await data("/auth/profile/avatar", { method: "POST", body: payload });
        toast("Profile photo uploaded.", "success");
        await render();
        return;
      } else if (form.id === "password-form") {
        await data("/auth/change-password", {
          method: "PATCH",
          body: JSON.stringify(Object.fromEntries(new FormData(form))),
        });
        toast("Password changed. Sign in again with your new password.", "success");
        navigate("#login");
        return;
      } else if (form.id === "settings-form") {
        const settings = Object.fromEntries(new FormData(form));
        await data("/admin/settings", {
          method: "PATCH",
          body: JSON.stringify({ settings }),
        });
      } else {
        await data("/auth/profile", {
          method: "PATCH",
          body: JSON.stringify(Object.fromEntries(new FormData(form))),
        });
      }
      toast("Changes saved successfully.", "success");
      navigate(form.id === "profile-form" || form.id === "settings-form" ? "#dashboard/settings" : "#dashboard/properties");
    } catch (error) {
      if (submitButton) { submitButton.disabled = false; submitButton.textContent = buttonLabel; }
      toast(error.message, "error");
    }
  }
});
function filterAdminTable(panel) {
  if (!panel) return;
  const query = panel.querySelector("[data-admin-search]")?.value.trim().toLocaleLowerCase() || "";
  const filter = panel.querySelector("[data-admin-filter-select]")?.value || "ALL";
  const rows = [...panel.querySelectorAll("[data-admin-row]")];
  let visible = 0;
  rows.forEach((row) => {
    const matchesText = !query || row.textContent.toLocaleLowerCase().includes(query);
    const matchesFilter = filter === "ALL" || row.dataset.adminFilter === filter;
    row.hidden = !(matchesText && matchesFilter);
    if (!row.hidden) visible += 1;
  });
  const counter = panel.querySelector("[data-admin-count]");
  if (counter) counter.textContent = `${visible} of ${rows.length} records`;
  let empty = panel.querySelector("[data-admin-filter-empty]");
  if (!visible && rows.length) {
    if (!empty) {
      empty = document.createElement("p");
      empty.className = "admin-filter-empty";
      empty.dataset.adminFilterEmpty = "true";
      empty.textContent = "No records match these filters. Clear your search or choose another filter.";
      panel.append(empty);
    }
  } else empty?.remove();
}
app.addEventListener("input", (event) => {
  if (event.target.matches("[data-admin-search]")) filterAdminTable(event.target.closest(".admin-table-panel"));
});
app.addEventListener("change", (event) => {
  if (event.target.matches("[data-admin-filter-select]")) filterAdminTable(event.target.closest(".admin-table-panel"));
});
app.addEventListener("click", (event) => {
  const button = event.target.closest("[data-admin-sort]");
  if (!button) return;
  const table = button.closest("table");
  const body = table?.tBodies[0];
  if (!body) return;
  const column = Number(button.dataset.adminSort);
  const direction = button.dataset.sortDirection === "asc" ? "desc" : "asc";
  const rows = [...body.rows];
  rows.sort((left, right) => {
    const a = left.cells[column]?.textContent.trim() || "";
    const b = right.cells[column]?.textContent.trim() || "";
    return a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }) * (direction === "asc" ? 1 : -1);
  });
  button.dataset.sortDirection = direction;
  button.querySelector("span").textContent = direction === "asc" ? "↑" : "↓";
  rows.forEach((row) => body.append(row));
});
async function editListingPage(id) {
  const result = await data("/properties/" + encodeURIComponent(id));
  const p = result.property || result;
  const categories = await data("/categories");
  const amenities = await data("/amenities");
  const input = (key, type = "text", required = false) => `<div class="field"><label for="edit-${key}">${esc(fieldLabel(key))}</label><input id="edit-${key}" name="${key}" type="${type}" value="${esc(p[key] ?? "")}" ${required ? "required" : ""}></div>`;
  return `<form class="panel dashboard-form" id="listing-form" data-id="${esc(p.id)}"><div class="form-section"><h2>Property details</h2><p>Keep the listing title and description clear for buyers.</p><div class="fields">${input("title", "text", true)}<div class="field"><label for="edit-category">Property type</label><select id="edit-category" name="categoryId" required>${categories.map((c) => `<option value="${esc(c.id)}" ${c.id === p.categoryId ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select></div><div class="field field-wide"><label for="edit-description">Description</label><textarea id="edit-description" name="description" required>${esc(p.description || "")}</textarea></div></div></div><div class="form-section"><h2>Location</h2><div class="fields">${["province", "district", "municipality", "address", "wardNumber", "landmark"].map((key) => input(key, "text", ["province", "district", "municipality"].includes(key))).join("")}</div></div><div class="form-section"><h2>Price, area, and access</h2><div class="fields">${input("priceNpr", "number", true)}${input("areaValue", "number", true)}<div class="field"><label for="edit-areaUnit">Area unit</label><select id="edit-areaUnit" name="areaUnit">${["AANA", "PAISA", "DAAM", "ROPANI", "BIGHA", "KATTHA", "DHUR", "SQFT", "SQM"].map((u) => `<option ${u === p.areaUnit ? "selected" : ""}>${u}</option>`).join("")}</select></div>${input("sellerContactName")}${input("sellerContactPhone", "tel")}${input("sellerContactEmail", "email")}</div><div class="check-row"><label><input type="checkbox" name="negotiable" ${p.negotiable ? "checked" : ""}> Price is negotiable</label><label><input type="checkbox" name="roadAccess" ${p.roadAccess ? "checked" : ""}> Road access available</label></div></div><div class="form-section"><h2>Amenities and photos</h2><div class="fields"><div class="field"><label for="edit-amenities">Amenities</label><select id="edit-amenities" name="amenityIds" multiple>${amenities.map((a) => `<option value="${esc(a.id)}" ${p.amenities?.some((x) => x.id === a.id) ? "selected" : ""}>${esc(a.name)}</option>`).join("")}</select><small class="field-help">Hold Ctrl (Windows) or Command (Mac) to select more than one.</small></div><div class="field"><label for="edit-images">Add photos</label><input id="edit-images" name="images" type="file" multiple accept="image/jpeg,image/png,image/webp,image/avif"><small class="field-help">Up to 10 image files.</small></div></div></div><div class="form-actions"><a class="button outline" href="/pages/dashboard.html?section=properties">Cancel</a><button class="button" type="submit">Save changes</button></div></form><section class="form-section"><h2>Current photos</h2><div class="grid">${(p.images || []).map((i) => `<article class="card"><img src="${esc(img({ images: [i] }))}" alt="${esc(i.altText || "Property image")}"><div class="card-body"><button class="button outline small" data-do="delete-image" data-id="${esc(p.id)}" data-image="${esc(i.id)}">Remove photo</button></div></article>`).join("") || '<div class="empty">No photos have been added yet.</div>'}</div><button class="button outline small" data-do="reorder-images" data-id="${esc(p.id)}">Reorder photos</button></section>`;
}
async function header() {
  let user = null;
  try {
    const response = await data("/auth/me");
    user = response.user || response;
  } catch {}
  document.querySelector("#main-nav").innerHTML =
    '<a href="/pages/properties.html">Properties</a><a href="/pages/search.html">Advanced search</a><a href="/pages/about.html">About</a><a href="/pages/faq.html">FAQ</a><a href="/pages/compare.html">Compare</a>';
  document.querySelector("#account").innerHTML = user
    ? `<a href="/pages/dashboard.html">${esc(user.role)} workspace</a><button class="button small" id="logout">Log out</button>`
    : '<a href="/pages/login.html">Log in</a><a class="button small" href="/pages/register.html">Create account</a>';
  const footer = document.querySelector("body > footer");
  if (footer) footer.innerHTML = `<div class="site-footer-main"><div class="footer-about"><a class="footer-brand" href="/" aria-label="Sridi home"><span class="brand-mark">S</span><span>Sridi</span></a><p>Explore homes, land, apartments, and commercial properties across Nepal.</p><span class="footer-note-label">Academic property platform</span></div><div class="footer-column"><h2>Explore</h2><a href="/pages/properties.html">All properties</a><a href="/pages/houses.html">Houses</a><a href="/pages/lands.html">Land</a><a href="/pages/search.html">Advanced search</a><a href="/pages/compare.html">Compare</a></div><div class="footer-column"><h2>Sridi</h2><a href="/pages/about.html">About</a><a href="/pages/faq.html">Frequently asked questions</a><a href="/pages/contact.html">Contact</a><a href="/pages/terms.html">Terms</a><a href="/pages/privacy-policy.html">Privacy</a></div><div class="footer-column"><h2>Your account</h2>${user ? `<a href="/pages/dashboard.html">Open your ${esc(user.role.toLowerCase())} workspace</a><button class="footer-logout" id="footer-logout">Log out</button>` : '<a href="/pages/login.html">Log in</a><a href="/pages/register.html?role=BUYER">Create a buyer account</a><a href="/pages/register.html?role=SELLER">Create a seller account</a>'}</div></div><div class="site-footer-bottom"><span>© ${new Date().getFullYear()} Sridi Real Estate · TU BCA academic project</span><span>Verify property ownership and legal details independently.</span></div>`;
  document.querySelector("#footer-logout")?.addEventListener("click", async () => {
    try { await data("/auth/logout", { method: "POST" }); } finally { navigate("#home"); }
  });
  document.querySelector("#logout")?.addEventListener("click", async () => {
    try {
      await data("/auth/logout", { method: "POST" });
    } finally {
      navigate("#home");
    }
  });
}
async function properties() {
  const route = app.dataset.page || "properties";
  const params = new URLSearchParams(location.search);
  if (route === "houses") params.set("type", "HOUSE");
  if (route === "lands") params.set("type", "LAND");
  params.set("limit", "24");
  const [result, categories, locations, amenities] = await Promise.all([
    data("/properties?" + params.toString(), { includeMeta: true }).catch(() => ({ data: [], meta: null })),
    data("/categories").catch(() => []),
    data("/properties/locations").catch(() => ({ provinces: [] })),
    data("/amenities").catch(() => []),
  ]);
  const rows = result.data || [];
  const selected = (key, value) => params.get(key) === String(value) ? "selected" : "";
  const selectedMany = new Set(params.getAll("amenities"));
  const provinceDistricts = locations.districtsByProvince || {};
  const districtList = params.get("province")
    ? (provinceDistricts[params.get("province")] || [])
    : [...new Set(Object.values(provinceDistricts).flat())].sort((a, b) => a.localeCompare(b));
  const option = (value, label, key) => `<option value="${esc(value)}" ${selected(key, value)}>${esc(label)}</option>`;
  const title = route === "houses" ? "Houses" : route === "lands" ? "Land" : route === "search" ? "Search properties" : "Explore properties";
  const filtersApplied = [...new Set([...params.keys()])].filter((key) => params.get(key) && !["page", "limit", "sort"].includes(key)).length;
  const pageHref = (page) => { const next = new URLSearchParams(params); next.set("page", String(page)); return `?${next.toString()}`; };
  const pagination = result.meta?.totalPages > 1 ? `<nav class="listing-pagination" aria-label="Property result pages"><span>Page ${esc(result.meta.page)} of ${esc(result.meta.totalPages)} · ${esc(result.meta.total)} listings</span><div>${result.meta.hasPrev ? `<a class="button outline small" href="${pageHref(result.meta.page - 1)}">Previous</a>` : ""}${result.meta.hasNext ? `<a class="button small" href="${pageHref(result.meta.page + 1)}">Next</a>` : ""}</div></nav>` : "";
  return `<section class="catalogue-page"><div class="catalogue-heading"><div><span class="eyebrow">Property catalogue</span><h1>${title}</h1><p>Search houses, land, apartments, and commercial listings across Nepal.</p></div><span class="catalogue-result-total">${esc(result.meta?.total ?? rows.length)} listings</span></div><form class="property-search-form" id="filters"><div class="search-primary"><label for="catalogue-q">Search by location or keyword</label><div class="search-primary-row"><input id="catalogue-q" name="q" type="search" value="${esc(params.get("q") || "")}" placeholder="Try Kathmandu, Pokhara, house, or neighborhood"><button class="button" type="submit">Search</button></div></div><div class="filter-summary"><strong>${filtersApplied ? `${filtersApplied} filter${filtersApplied === 1 ? "" : "s"} applied` : "Refine your results"}</strong><a href="/pages/${route === "search" ? "search" : route === "houses" ? "houses" : route === "lands" ? "lands" : "properties"}.html">Clear all filters</a></div><div class="search-filter-grid"><div class="field"><label for="filter-type">Property type</label><select id="filter-type" name="type"><option value="">Any type</option>${["HOUSE", "LAND", "APARTMENT", "COMMERCIAL"].map((value) => option(value, fieldLabel(value), "type")).join("")}</select></div><div class="field"><label for="filter-category">Category</label><select id="filter-category" name="category"><option value="">All categories</option>${categories.map((category) => option(category.slug, category.name, "category")).join("")}</select></div><div class="field"><label for="filter-province">Province</label><select id="filter-province" name="province"><option value="">All provinces</option>${(locations.provinces || []).map((province) => option(province, province, "province")).join("")}</select></div><div class="field"><label for="filter-district">District</label><select id="filter-district" name="district"><option value="">All districts</option>${districtList.map((district) => option(district, district, "district")).join("")}</select></div><div class="field"><label for="filter-municipality">Municipality or city</label><input id="filter-municipality" name="municipality" list="municipality-options" value="${esc(params.get("municipality") || "")}" placeholder="Any municipality"><datalist id="municipality-options">${(locations.municipalities || []).map((municipality) => `<option value="${esc(municipality)}">`).join("")}</datalist></div><div class="field"><label for="filter-status">Availability</label><select id="filter-status" name="status"><option value="">Any status</option>${["APPROVED", "RESERVED", "SOLD"].map((value) => option(value, fieldLabel(value), "status")).join("")}</select></div><div class="field"><label for="filter-min-price">Minimum price (NPR)</label><input id="filter-min-price" name="minPrice" type="number" min="0" step="100000" value="${esc(params.get("minPrice") || "")}" placeholder="No minimum"></div><div class="field"><label for="filter-max-price">Maximum price (NPR)</label><input id="filter-max-price" name="maxPrice" type="number" min="0" step="100000" value="${esc(params.get("maxPrice") || "")}" placeholder="No maximum"></div></div><details class="advanced-filter-panel" ${route === "search" || filtersApplied ? "open" : ""}><summary>More filters <span>Bedrooms, bathrooms, land features, amenities, and listing date</span></summary><div class="search-filter-grid"><div class="field"><label for="filter-min-area">Minimum area (sq. ft.)</label><input id="filter-min-area" name="minArea" type="number" min="0" step="any" value="${esc(params.get("minArea") || "")}" placeholder="No minimum"></div><div class="field"><label for="filter-max-area">Maximum area (sq. ft.)</label><input id="filter-max-area" name="maxArea" type="number" min="0" step="any" value="${esc(params.get("maxArea") || "")}" placeholder="No maximum"></div><div class="field"><label for="filter-bedrooms">Bedrooms</label><input id="filter-bedrooms" name="bedrooms" type="number" min="0" max="50" value="${esc(params.get("bedrooms") || "")}" placeholder="Any"></div><div class="field"><label for="filter-bathrooms">Bathrooms</label><input id="filter-bathrooms" name="bathrooms" type="number" min="0" max="50" value="${esc(params.get("bathrooms") || "")}" placeholder="Any"></div><div class="field"><label for="filter-parking">Parking</label><select id="filter-parking" name="parking"><option value="">Any</option>${option("true", "Parking available", "parking")}${option("false", "No parking", "parking")}</select></div><div class="field"><label for="filter-road-access">Road access</label><select id="filter-road-access" name="roadAccess"><option value="">Any</option>${option("true", "Available", "roadAccess")}${option("false", "Not available", "roadAccess")}</select></div><div class="field"><label for="filter-furnishing">Furnishing</label><select id="filter-furnishing" name="furnishing"><option value="">Any</option>${["UNFURNISHED", "SEMI_FURNISHED", "FURNISHED"].map((value) => option(value, fieldLabel(value), "furnishing")).join("")}</select></div><div class="field"><label for="filter-land-use">Land use</label><select id="filter-land-use" name="landUse"><option value="">Any use</option>${["RESIDENTIAL", "COMMERCIAL", "AGRICULTURAL", "MIXED_USE", "INDUSTRIAL"].map((value) => option(value, fieldLabel(value), "landUse")).join("")}</select></div><div class="field"><label for="filter-road-type">Road type</label><select id="filter-road-type" name="roadType"><option value="">Any road</option>${["BLACKTOP", "GRAVEL", "EARTH", "CONCRETE"].map((value) => option(value, fieldLabel(value), "roadType")).join("")}</select></div><div class="field"><label for="filter-listed-after">Listed after</label><input id="filter-listed-after" name="listedAfter" type="date" value="${esc(params.get("listedAfter") || "")}"></div><div class="field"><label for="filter-featured">Featured listings</label><select id="filter-featured" name="featured"><option value="">All listings</option>${option("true", "Featured only", "featured")}</select></div><div class="field field-wide"><label for="filter-amenities">Required amenities</label><select id="filter-amenities" name="amenities" multiple size="5">${amenities.map((amenity) => `<option value="${esc(amenity.slug)}" ${selectedMany.has(amenity.slug) ? "selected" : ""}>${esc(amenity.name)}</option>`).join("")}</select><small class="field-help">Hold Ctrl (Windows) or Command (Mac) to select more than one. Every selected amenity must be present.</small></div></div></details><div class="filter-form-footer"><label for="filter-sort">Sort results</label><select id="filter-sort" name="sort"><option value="newest" ${selected("sort", "newest")}>Newest first</option><option value="oldest" ${selected("sort", "oldest")}>Oldest first</option><option value="price_asc" ${selected("sort", "price_asc")}>Price: low to high</option><option value="price_desc" ${selected("sort", "price_desc")}>Price: high to low</option><option value="area_asc" ${selected("sort", "area_asc")}>Area: smallest first</option><option value="area_desc" ${selected("sort", "area_desc")}>Area: largest first</option><option value="popular" ${selected("sort", "popular")}>Most viewed</option></select><button class="button" type="submit">Apply filters</button></div></form><div class="catalogue-results-head"><div><span class="eyebrow">Matching listings</span><h2>${esc(result.meta?.total ?? rows.length)} properties found</h2></div><span>Page ${esc(result.meta?.page || 1)} of ${esc(result.meta?.totalPages || 1)}</span></div><div class="grid property-results-grid">${rows.length ? rows.map(propertyCard).join("") : '<div class="empty">No properties match these filters. Try widening your price, area, or location range.</div>'}</div>${pagination}<div class="catalogue-note"><strong>Before you decide:</strong> Listing review checks platform content only and does not verify ownership, boundaries, legal status, or property condition. Confirm these details independently.</div></section>`;
}
render();

if (window.io) {
  window.sridiSocket = window.io(location.origin, { withCredentials: true });
  window.sridiSocket.on("notification:new", (notice) => {
    if (notice?.type !== "SYNC")
      toast(notice?.title || "You have a new notification.", "info");
    if (app.dataset.page === "dashboard" && new URLSearchParams(location.search).get("section") === "notifications") render();
  });
  window.sridiSocket.on("message:new", (message) => {
    if (app.dataset.page === "dashboard" && new URLSearchParams(location.search).get("section") === "messages") render();
    else
      toast(
        `New message from ${message.sender?.profile?.fullName || "a user"}`,
      );
  });
  window.sridiSocket.on("conversation:update", () => {
    if (app.dataset.page === "dashboard") render();
  });
}

document.addEventListener("click", (event) => {
  const link = event.target.closest('a[href^="#"]');
  if (!link) return;
  event.preventDefault();
  navigate(link.getAttribute("href"));
});




