// Small browser client for the existing Sridi REST API.
const { API, data, esc, img, money, toast } = window.Sridi;
const app = document.querySelector("#app");
const propertyCard = (p) =>
  `<article class="card"><a href="/pages/property.html?slug=${encodeURIComponent(p.slug || p.id)}"><img src="${esc(img(p))}" alt="${esc(p.title)}"></a><div class="card-body"><span class="pill">${esc(p.category?.name || p.category?.type || "Property")}</span><h3><a href="/pages/property.html?slug=${encodeURIComponent(p.slug || p.id)}">${esc(p.title)}</a></h3><p class="muted">${esc([p.municipality, p.district].filter(Boolean).join(", "))}</p><div class="price">${money(p.priceNpr)}</div></div></article>`;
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
const fieldLabel = (name) => name.replace(/([A-Z])/g, " $1").replace(/[_-]/g, " ").replace(/^./, (letter) => letter.toUpperCase());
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
  const [featured, recent] = await Promise.all([
    data("/properties/featured").catch(() => []),
    data("/properties/recent").catch(() => []),
  ]);
  return `<section class="hero"><div class="hero-inner"><div><span class="pill">Demonstration platform - TU BCA academic project</span><h1>Property in Nepal, made clear and direct.</h1><p>Explore houses, apartments, commercial spaces and land listed by sellers across Nepal. Compare options and ask questions directly.</p><div class="actions"><a class="button gold" href="#properties">Explore listings</a><a class="button outline" href="#register?role=SELLER">List your property</a></div></div><form class="search-box" id="hero-search"><h2>Find a property</h2><div class="fields"><div class="field"><label>Location</label><input name="q" placeholder="City, district or area"></div><div class="field"><label>Property type</label><select name="type"><option value="">Any type</option><option>HOUSE</option><option>LAND</option><option>APARTMENT</option><option>COMMERCIAL</option></select></div><div class="field"><label>Maximum budget</label><input name="maxPrice" type="number" placeholder="NPR"></div><div class="field"><label>Listing status</label><select name="status"><option value="">Available listings</option><option>APPROVED</option><option>RESERVED</option><option>SOLD</option></select></div></div><button class="button">Search properties</button></form></div></section><section class="section"><div class="section-head"><div><span class="eyebrow">Handpicked for you</span><h2>Featured properties</h2></div><a class="button outline small" href="#properties">Browse all properties</a></div><div class="grid">${featured.length ? featured.slice(0, 3).map(propertyCard).join("") : '<div class="empty">Featured listings will appear here.</div>'}</div></section><section class="section"><div class="section-head"><div><span class="eyebrow">Recently listed</span><h2>Explore properties</h2></div></div><div class="grid">${recent.length ? recent.slice(0, 6).map(propertyCard).join("") : '<div class="empty">Listings are unavailable. Check that the API and database are running.</div>'}</div><div class="notice"><strong>Ownership disclaimer:</strong> Administrator review checks listing content only. Buyers should independently verify ownership documents, land title and legal status before making commitments. All listings are demonstration data.</div></section>`;
}
async function detail(slug) {
  const record = await data("/properties/" + encodeURIComponent(slug));
  const p = record.property || record;
  return `<section class="layout"><a class="muted" href="#properties">Back to properties</a><div class="property-detail" style="margin-top:20px"><div><img src="${esc(img(p))}" alt="${esc(p.title)}"><div class="facts"><div><small>Location</small>${esc([p.municipality, p.district, p.province].filter(Boolean).join(", "))}</div><div><small>Area</small>${esc(p.areaValue)} ${esc(p.areaUnit)}</div><div><small>Category</small>${esc(p.category?.name || p.category?.type)}</div><div><small>Status</small>${esc(p.status)}</div></div></div><aside class="panel"><span class="pill">${esc(p.status)}</span><h1>${esc(p.title)}</h1><div class="price">${money(p.priceNpr)}</div><p class="muted">${esc(p.address || p.municipality || "Nepal")}</p><p>${esc(p.description)}</p><div class="notice">Please verify all ownership papers and property details independently before paying or signing an agreement.</div><div class="actions"><button class="button" id="inquire">Contact seller</button><button class="button outline" id="compare">Add to compare</button><button class="button outline" id="favorite">Save</button><button class="button outline" id="report">Report listing</button></div></aside></div></section>`;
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
  return `<section class="layout"><div class="form-card"><h1>${title}</h1><p class="muted">${register ? "Join Sridi to explore or list properties." : forgot ? "We will provide reset instructions for your email." : reset ? "Enter the reset token and new password." : "Sign in to continue to your dashboard."}</p><form id="auth-form">${register ? '<div class="field"><label>Full name</label><input name="fullName" required></div>' : ""}${!reset ? '<div class="field"><label>Email</label><input name="email" type="email" required></div>' : ""}${reset ? `<div class="field"><label>Reset token</label><input name="token" required value="${esc(params.get("token") || "")}"></div>` : ""}${!forgot ? `<div class="field"><label>Password</label><input name="password" type="password" required minlength="8"></div>` : ""}${register ? '<div class="field"><label>Account type</label><select name="role"><option value="BUYER">Buyer</option><option value="SELLER">Seller</option></select></div>' : ""}<button class="button">${register ? "Create account" : forgot ? "Send reset instructions" : reset ? "Save new password" : "Log in"}</button><p class="error" id="auth-error"></p></form>${kind === "login" ? '<p><a href="#forgot-password">Forgot password?</a></p>' : ""}<p class="muted"><a href="#${register ? "login" : "register"}">${register ? "Log in" : "Create account"}</a></p></div></section>`;
}
async function otherPage(name) {
  const copy = {
    about: [
      "About Sridi",
      "A demonstration real estate marketplace for exploring homes, land and commercial properties across Nepal.",
    ],
    faq: [
      "Frequently asked questions",
      "Listings and users are demonstration data. Listing approval does not verify ownership. Buyers should confirm documents with the appropriate offices.",
    ],
    contact: [
      "Contact",
      "For this academic demonstration, contact details are managed by the platform administrator.",
    ],
    terms: [
      "Terms and conditions",
      "Use this demonstration platform responsibly. All listing information is illustrative. Buyers must verify property ownership, land title, boundaries, approvals, and legal status independently before making a commitment.",
    ],
    "privacy-policy": [
      "Privacy policy",
      "Sridi stores account and listing information in its demonstration database so users can manage listings, favorites, inquiries, reports, and messages. Do not enter sensitive personal or financial information into this academic demo.",
    ],
  };
  const [title, body] = copy[name] || copy.about;
  const content = name === "about" ? `<div class="info-grid"><article class="info-card"><span class="shortcut-icon">⌕</span><h2>Explore clearly</h2><p>Browse listings and narrow results by location, type, price, area, and other available details.</p></article><article class="info-card"><span class="shortcut-icon">⇄</span><h2>Compare options</h2><p>Keep up to three properties together while you review their listed details.</p></article><article class="info-card"><span class="shortcut-icon">✉</span><h2>Talk directly</h2><p>Signed-in buyers can send inquiries and continue conversations with sellers.</p></article></div>` : name === "faq" ? `<div class="faq-list"><details><summary>Are listings legally verified?</summary><p>No. Administrator review checks platform content and does not confirm ownership or legal status. Verify all documents independently.</p></details><details><summary>How can I contact a seller?</summary><p>Create a buyer account, open a property listing, and send an inquiry. You can follow the conversation from your workspace.</p></details><details><summary>How do sellers manage a listing?</summary><p>Sellers can save a draft, update listing details and photos, and submit the property for administrator review.</p></details><details><summary>Can I compare properties?</summary><p>Yes. Save properties to the comparison list and open Compare to review up to three listings side by side.</p></details><details><summary>What happens when I save a property?</summary><p>It appears in Saved properties in your buyer workspace so you can return to it later.</p></details></div>` : name === "contact" ? `<div class="info-grid"><article class="info-card"><span class="shortcut-icon">⌂</span><h2>Marketplace help</h2><p>For account access or platform questions, contact the administrator managing this demonstration.</p></article><article class="info-card"><span class="shortcut-icon">⚑</span><h2>Report a listing</h2><p>Open the property page and use Report listing to flag incorrect or concerning listing content.</p></article><article class="info-card"><span class="shortcut-icon">✉</span><h2>Property questions</h2><p>Buyers can ask sellers about a listing through the inquiry and messaging tools.</p></article></div>` : `<div class="panel"><h2>${name === "terms" ? "Using the marketplace" : "Information stored by Sridi"}</h2><p>${name === "terms" ? "Use your account respectfully. Keep listing information accurate, respond to inquiries appropriately, and review property information before making decisions." : "Account details support sign-in and profile management. Listing, favorite, inquiry, message, and report records support the marketplace features."}</p><p>${name === "terms" ? "Administrator approval is a platform moderation step and is not a promise about a property's ownership, condition, boundaries, or legal status." : "Avoid adding sensitive personal or financial information to this academic demonstration platform."}</p></div>`;
  return `<section class="layout info-page"><span class="eyebrow">Sridi Real Estate</span><h1>${title}</h1><p class="muted info-lead">${body}</p>${content}<div class="notice">All content on this platform is demonstration data for a TU BCA academic project.</div></section>`;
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
      const roleSelect = document.querySelector('#auth-form [name="role"]');
      if (["BUYER", "SELLER"].includes(params.get("role")))
        roleSelect.value = params.get("role");
    }
    bind(route);
  } catch (error) {
    app.innerHTML = `<section class="layout"><div class="empty">${esc(error.message)}<p><a class="button small" href="#properties">Browse properties</a></p></div></section>`;
  }
}
function bind(route) {
  document.querySelector("#hero-search")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const p = new URLSearchParams(new FormData(e.currentTarget));
    [...p].forEach(([k, v]) => {
      if (!v) p.delete(k);
    });
    navigate("#properties?" + p);
  });
  document.querySelector("#filters")?.addEventListener("submit", (e) => {
    e.preventDefault();
    const p = new URLSearchParams(new FormData(e.currentTarget));
    [...p].forEach(([k, v]) => {
      if (!v) p.delete(k);
    });
    navigate("#properties?" + p);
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
      const me = await data("/auth/me"),
        user = me.user || me;
      if (user.role !== "BUYER") {
        toast("Sign in with a buyer account to contact the seller.");
        return;
      }
      const form = await showDialog({ title: "Contact the seller", message: "Share a clear question about this property.", fields: [{ name: "message", label: "Your message", type: "textarea", required: true, placeholder: "Ask about availability, features, or next steps" }], confirmText: "Send inquiry" });
      if (form?.message?.trim()) {
        const key = decodeURIComponent(
          new URLSearchParams(location.search).get("slug") || "",
        );
        const p = await data("/properties/" + encodeURIComponent(key));
        await data("/inquiries", {
          method: "POST",
          body: JSON.stringify({ propertyId: (p.property || p).id, message: form.message.trim() }),
        });
        toast("Your inquiry was sent to the seller.", "success");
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
      toast("Property saved to your favorites.", "success");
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
    overview: role === "ADMIN" ? "A clear view of marketplace activity and the work that needs attention." : role === "SELLER" ? "Keep your listings current, follow inquiries, and see how your properties are doing." : "Pick up where you left off: saved homes, seller replies, and new places to explore.",
    approvals: "Review submitted listings and make a decision for the marketplace.",
    properties: role === "ADMIN" ? "Review listing status and manage featured properties." : "Update listing details, photos, and status from one place.",
    favorites: "Your saved properties are gathered here for easy comparison.",
    inquiries: "Follow questions and conversations about properties.",
    messages: "Open a conversation to continue discussing a property.",
    notifications: "Updates about your activity and listings appear here.",
    settings: "Keep your account details and preferences up to date.",
  };
  let html = "";
  const rowsTable = (rows, keys, action) =>
    rows?.length
      ? `<div class="table-wrap" role="region" aria-label="Records table" tabindex="0"><table class="data-table"><thead><tr>${keys.map((k) => `<th scope="col">${esc(k[0])}</th>`).join("")}<th scope="col">Action</th></tr></thead><tbody>${rows.map((x) => `<tr data-admin-row data-admin-filter="${esc(x.status || x.role || (x.isActive === undefined ? "" : x.isActive ? "ACTIVE" : "INACTIVE"))}">${keys.map((k) => `<td>${esc(k[1](x) ?? "—")}</td>`).join("")}<td>${action ? action(x) : "—"}</td></tr>`).join("")}</tbody></table></div>`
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
    html = `<div class="stats">${Object.entries(s)
      .filter(([, v]) => typeof v === "number")
      .slice(0, 12)
      .map(
        ([k, v]) =>
          `<div class="stat"><strong>${esc(v)}</strong><span>${esc(k.replace(/([A-Z])/g, " $1").replace(/[_-]/g, " ").replace(/^./, (letter) => letter.toUpperCase()))}</span></div>`,
      )
      .join("")}</div>`;
    if (role === "ADMIN") {
      const pending = (await data("/admin/approvals").catch(() => [])).slice(0, 3);
      const logs = (s.recentLogs || []).slice(0, 5);
      html += `<div class="dashboard-section-head"><div><h2>Needs your review</h2><p>Submitted properties waiting for an administrator decision.</p></div><a class="button outline small" href="/pages/dashboard.html?section=approvals">Open approval queue</a></div>${pending.length ? cards(pending) : '<div class="empty">The approval queue is clear. New submissions will show here.</div>'}<div class="admin-overview-grid"><section class="admin-overview-panel"><div class="admin-overview-heading"><div><span class="eyebrow">Recent changes</span><h2>Administrator activity</h2></div><a href="/pages/dashboard.html?section=activity">View all</a></div>${logs.length ? `<ul class="admin-activity-list">${logs.map((log) => `<li><span class="activity-dot"></span><div><strong>${esc(fieldLabel(log.action || "Platform update"))}</strong><small>${esc(log.admin?.profile?.fullName || log.admin?.email || "Administrator")} · ${log.createdAt ? esc(new Date(log.createdAt).toLocaleString()) : "Recently"}</small></div></li>`).join("")}</ul>` : '<div class="empty compact">No administrator activity has been recorded yet.</div>'}</section><section class="admin-overview-panel"><div class="admin-overview-heading"><div><span class="eyebrow">Quick access</span><h2>Platform management</h2></div></div><div class="admin-quick-links"><a href="/pages/dashboard.html?section=users"><span>Users</span><small>Review accounts and access</small></a><a href="/pages/dashboard.html?section=reports"><span>Reports</span><small>Follow up on listing reports</small></a><a href="/pages/dashboard.html?section=categories"><span>Categories and amenities</span><small>Manage listing options</small></a></div></section></div>`;
    } else if (role === "SELLER") {
      html += `<div class="dashboard-section-head"><div><h2>Seller shortcuts</h2><p>Keep your listings moving and respond to interested buyers.</p></div></div><div class="dashboard-shortcuts"><button class="dashboard-shortcut" id="add-property"><span class="shortcut-icon">＋</span><strong>Create a listing</strong><span>Add property details and photos</span></button><a class="dashboard-shortcut" href="/pages/dashboard.html?section=properties"><span class="shortcut-icon">⌂</span><strong>Manage properties</strong><span>Edit drafts and check listing status</span></a><a class="dashboard-shortcut" href="/pages/dashboard.html?section=inquiries"><span class="shortcut-icon">✉</span><strong>Review inquiries</strong><span>Follow up with interested buyers</span></a></div>`;
    } else {
      html += `<div class="dashboard-section-head"><div><h2>Your next steps</h2><p>Save places you like, compare details, and contact sellers when you are ready.</p></div><a class="button" href="/pages/properties.html">Explore properties</a></div><div class="dashboard-shortcuts"><a class="dashboard-shortcut" href="/pages/dashboard.html?section=favorites"><span class="shortcut-icon">♡</span><strong>Open saved properties</strong><span>Return to listings you bookmarked</span></a><a class="dashboard-shortcut" href="/pages/dashboard.html?section=messages"><span class="shortcut-icon">✉</span><strong>Check conversations</strong><span>See replies and continue a discussion</span></a><a class="dashboard-shortcut" href="/pages/compare.html"><span class="shortcut-icon">⇄</span><strong>Compare options</strong><span>Review saved properties side by side</span></a></div>`;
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
        ["Price", (x) => money(x.priceNpr)],
        ["Status", (x) => x.status],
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
      ],
      (x) =>
        x.conversation
          ? `<button class="button small" data-do="open-chat" data-id="${esc(x.conversation.id)}">Open conversation</button> <button class="button outline small" data-do="inquiry-status" data-id="${esc(x.id)}">Change status</button>`
          : "",
      { label: "Buyer inquiries", note: "Review buyer questions and open the conversation or update its status.", filters: ["OPEN", "RESPONDED", "CLOSED"], pageMeta: inquiryResponse.meta, pageSection: "inquiries" },
    ) : rowsTable(list, [["Property", (x) => x.property?.title || x.propertyTitle], ["Buyer", (x) => x.buyer?.profile?.fullName], ["Seller", (x) => x.seller?.profile?.fullName], ["Status", (x) => x.status], ["Message", (x) => x.message]], (x) => x.conversation ? `<button class="button small" data-do="open-chat" data-id="${esc(x.conversation.id)}">Open conversation</button> <button class="button outline small" data-do="inquiry-status" data-id="${esc(x.id)}">Change status</button>` : "");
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
        ["Joined", (x) => x.createdAt ? new Date(x.createdAt).toLocaleDateString() : "—"],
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
          `<button class="button small" data-do="edit-catalog" data-kind="${endpoint}" data-id="${esc(x.id)}" data-name="${esc(x.name)}" data-category-type="${esc(x.type || "HOUSE")}">Edit</button> <button class="button outline danger small" data-do="delete-catalog" data-kind="${endpoint}" data-id="${esc(x.id)}">Delete</button>`,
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
  return `<section class="dashboard-shell"><aside class="dashboard-sidebar"><a class="dashboard-brand" href="/" aria-label="Sridi home"><span class="brand-mark">S</span><span>Sridi<span class="dashboard-brand-sub">REAL ESTATE</span></span></a><div class="dashboard-user"><span class="dashboard-avatar">${esc(displayName.trim().charAt(0).toUpperCase())}</span><span><strong>${esc(displayName)}</strong><small>${esc(role.toLowerCase())} account</small></span></div><nav class="dashboard-nav" aria-label="Workspace navigation">${nav}</nav><a class="dashboard-sidebar-home" href="/">← Back to marketplace</a></aside><div class="dashboard-main"><header class="dashboard-top"><div><span class="eyebrow">${esc(role)} workspace</span><h1>${title(section)}</h1><p>${esc(descriptions[section] || "Manage your Sridi workspace.")}</p></div><a class="button outline small dashboard-market-link" href="/pages/properties.html">Browse marketplace ↗</a></header><div class="dashboard-content">${section === "overview" ? `<div class="dashboard-welcome"><span>Welcome back</span><strong>${esc(displayName.split(" ")[0])}</strong><small>Here is what is happening in your workspace.</small></div>` : ""}${html}</div></div></section>`;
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
      const form = await showDialog({ title: `${act === "create-catalog" ? "Add" : "Edit"} ${kind === "categories" ? "category" : "amenity"}`, fields: [{ name: "name", label: "Name", value: button.dataset.name || "", required: true }, ...(kind === "categories" ? [{ name: "type", label: "Property type", type: "select", required: true, value: button.dataset.categoryType || "HOUSE", options: ["HOUSE", "LAND", "APARTMENT", "COMMERCIAL"].map((value) => ({ value, label: value.charAt(0) + value.slice(1).toLowerCase() })) }] : [])], confirmText: act === "create-catalog" ? "Add item" : "Save changes" });
      if (!form?.name?.trim()) return;
      const body = { name: form.name.trim(), ...(kind === "categories" ? { type: form.type } : {}) };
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
  params.set("limit", "48");
  const [result, categories, locations] = await Promise.all([
    data("/properties?" + params.toString()).catch(() => []),
    data("/categories").catch(() => []),
    data("/properties/locations").catch(() => ({ provinces: [] })),
  ]);
  const rows = Array.isArray(result) ? result : result.items || [];
  const selected = (key, value) =>
    params.get(key) === value ? "selected" : "";
  return `<section class="layout"><span class="eyebrow">Demonstration catalogue</span><h1>${route === "houses" ? "Houses" : route === "lands" ? "Land" : "All properties"}</h1><p class="muted">Search and filter approved, reserved and sold properties across Nepal.</p><form class="filters" id="filters"><input name="q" placeholder="Search title, place, or description" value="${esc(params.get("q") || "")}"><select name="type"><option value="">All types</option>${["HOUSE", "LAND", "APARTMENT", "COMMERCIAL"].map((x) => `<option ${selected("type", x)}>${x}</option>`).join("")}</select><select name="province"><option value="">All provinces</option>${(locations.provinces || []).map((x) => `<option ${selected("province", x)}>${esc(x)}</option>`).join("")}</select><input name="district" placeholder="District" value="${esc(params.get("district") || "")}"><input name="municipality" placeholder="Municipality" value="${esc(params.get("municipality") || "")}"><input name="minPrice" type="number" placeholder="Min price NPR" value="${esc(params.get("minPrice") || "")}"><input name="maxPrice" type="number" placeholder="Max price NPR" value="${esc(params.get("maxPrice") || "")}"><input name="minArea" type="number" placeholder="Min area sqft" value="${esc(params.get("minArea") || "")}"><input name="maxArea" type="number" placeholder="Max area sqft" value="${esc(params.get("maxArea") || "")}"><input name="bedrooms" type="number" placeholder="At least bedrooms" value="${esc(params.get("bedrooms") || "")}"><select name="status"><option value="">Any status</option>${["APPROVED", "RESERVED", "SOLD"].map((x) => `<option ${selected("status", x)}>${x}</option>`).join("")}</select><select name="sort"><option value="newest">Newest</option><option value="price_asc" ${selected("sort", "price_asc")}>Price low to high</option><option value="price_desc" ${selected("sort", "price_desc")}>Price high to low</option><option value="area_desc" ${selected("sort", "area_desc")}>Largest area</option><option value="popular" ${selected("sort", "popular")}>Most viewed</option></select><button class="button">Apply filters</button></form><div class="grid">${rows.length ? rows.map(propertyCard).join("") : '<div class="empty">No properties match these filters.</div>'}</div><div class="notice">Categories available: ${categories.map((c) => esc(c.name)).join(" · ")}</div></section>`;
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




