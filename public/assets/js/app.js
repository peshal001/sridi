// Small browser client for the existing Sridi REST API.
const { API, data, esc, img, money, toast } = window.Sridi;
const app = document.querySelector("#app");
const propertyCard = (p) =>
  `<article class="card"><a href="/pages/property.html?slug=${encodeURIComponent(p.slug || p.id)}"><img src="${esc(img(p))}" alt="${esc(p.title)}"></a><div class="card-body"><span class="pill">${esc(p.category?.name || p.category?.type || "Property")}</span><h3><a href="/pages/property.html?slug=${encodeURIComponent(p.slug || p.id)}">${esc(p.title)}</a></h3><p class="muted">${esc([p.municipality, p.district].filter(Boolean).join(", "))}</p><div class="price">${money(p.priceNpr)}</div></div></article>`;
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
  return `<section class="hero"><div class="hero-inner"><div><span class="pill">Demonstration Platform Â· TU BCA Academic Project</span><h1>Property in Nepal, made clear and direct.</h1><p>Explore houses, apartments, commercial spaces and land listed by sellers across Nepal. Compare options and ask questions directly.</p><div class="actions"><a class="button gold" href="#properties">Explore listings</a><a class="button outline" href="#register?role=SELLER">List your property</a></div></div><form class="search-box" id="hero-search"><h2>Find a property</h2><div class="fields"><div class="field"><label>Location</label><input name="q" placeholder="City, district or area"></div><div class="field"><label>Property type</label><select name="type"><option value="">Any type</option><option>HOUSE</option><option>LAND</option><option>APARTMENT</option><option>COMMERCIAL</option></select></div><div class="field"><label>Maximum budget</label><input name="maxPrice" type="number" placeholder="NPR"></div><div class="field"><label>Listing status</label><select name="status"><option value="">Available listings</option><option>APPROVED</option><option>RESERVED</option><option>SOLD</option></select></div></div><button class="button">Search properties</button></form></div></section><section class="section"><div class="section-head"><div><span class="eyebrow">Handpicked for you</span><h2>Featured properties</h2></div><a class="button outline small" href="#properties">Browse all â†’</a></div><div class="grid">${featured.length ? featured.slice(0, 3).map(propertyCard).join("") : '<div class="empty">Featured listings will appear here.</div>'}</div></section><section class="section"><div class="section-head"><div><span class="eyebrow">Recently listed</span><h2>Explore properties</h2></div></div><div class="grid">${recent.length ? recent.slice(0, 6).map(propertyCard).join("") : '<div class="empty">Listings are unavailable. Check that the API and database are running.</div>'}</div><div class="notice"><strong>Ownership disclaimer:</strong> Administrator review checks listing content only. Buyers should independently verify ownership documents, land title and legal status before making commitments. All listings are demonstration data.</div></section>`;
}
async function detail(slug) {
  const record = await data("/properties/" + encodeURIComponent(slug));
  const p = record.property || record;
  return `<section class="layout"><a class="muted" href="#properties">â† Back to properties</a><div class="property-detail" style="margin-top:20px"><div><img src="${esc(img(p))}" alt="${esc(p.title)}"><div class="facts"><div><small>Location</small>${esc([p.municipality, p.district, p.province].filter(Boolean).join(", "))}</div><div><small>Area</small>${esc(p.areaValue)} ${esc(p.areaUnit)}</div><div><small>Category</small>${esc(p.category?.name || p.category?.type)}</div><div><small>Status</small>${esc(p.status)}</div></div></div><aside class="panel"><span class="pill">${esc(p.status)}</span><h1>${esc(p.title)}</h1><div class="price">${money(p.priceNpr)}</div><p class="muted">${esc(p.address || p.municipality || "Nepal")}</p><p>${esc(p.description)}</p><div class="notice">Please verify all ownership papers and property details independently before paying or signing an agreement.</div><div class="actions"><button class="button" id="inquire">Contact seller</button><button class="button outline" id="compare">Add to compare</button><button class="button outline" id="favorite">Save</button><button class="button outline" id="report">Report listing</button></div></aside></div></section>`;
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
  return `<section class="layout"><span class="eyebrow">Sridi Real Estate</span><h1>${title}</h1><p class="muted">${body}</p>${name==='faq'?'<div class="panel"><h2>Frequently asked questions</h2><p><strong>Are listings verified?</strong> No. Listings are demo content and review is not legal verification.</p><p><strong>How do I contact a seller?</strong> Create a buyer account and send an inquiry from a property page.</p><p><strong>Can sellers edit a listing?</strong> Yes. Sellers can save drafts, upload photos, and submit listings for admin review.</p><p><strong>Can properties be compared?</strong> Yes. Add up to three listings to the comparison view.</p></div>':''}<div class="notice">All content on this platform is demonstration data for a TU BCA academic project.</div></section>`;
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
      const message = prompt("Write your inquiry");
      if (message) {
        const key = decodeURIComponent(
          new URLSearchParams(location.search).get("slug") || "",
        );
        const p = await data("/properties/" + encodeURIComponent(key));
        await data("/inquiries", {
          method: "POST",
          body: JSON.stringify({ propertyId: (p.property || p).id, message }),
        });
        toast("Inquiry sent");
      }
    } catch (error) {
      toast(error.message);
    }
  });
  document.querySelector("#compare")?.addEventListener("click", () => {
    const key = new URLSearchParams(location.search).get("slug") || "";
    const items = JSON.parse(localStorage.getItem("sridi_compare") || "[]");
    if (!items.includes(key) && items.length < 3) items.push(key);
    localStorage.setItem("sridi_compare", JSON.stringify(items));
    toast("Added to compare list");
  });
  document.querySelector("#favorite")?.addEventListener("click", async () => {
    try {
      const key = new URLSearchParams(location.search).get("slug") || "";
      const p = await data("/properties/" + encodeURIComponent(key));
      await data("/favorites/" + (p.property || p).id, { method: "POST" });
      toast("Favorites updated");
    } catch (error) {
      toast(error.message);
    }
  });
  document.querySelector("#report")?.addEventListener("click", async () => {
    try {
      const key = new URLSearchParams(location.search).get("slug") || "";
      const p = await data("/properties/" + encodeURIComponent(key));
      const reason = prompt(
        "Reason: INCORRECT_PRICE, MISLEADING_PHOTOS, DUPLICATE_PROPERTY, SUSPICIOUS_ADVERTISEMENT, INAPPROPRIATE_CONTENT, OTHER",
        "OTHER",
      );
      if (reason)
        await data("/reports", {
          method: "POST",
          body: JSON.stringify({ propertyId: (p.property || p).id, reason }),
        });
      toast("Report submitted");
    } catch (error) {
      toast(error.message);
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
  const menu =
    role === "ADMIN"
      ? [
          "overview",
          "approvals",
          "properties",
          "users",
          "categories",
          "amenities",
          "reports",
          "inquiries",
          "settings",
          "activity",
        ]
      : role === "SELLER"
        ? [
            "overview",
            "properties",
            "inquiries",
            "messages",
            "notifications",
            "settings",
            "reports",
          ]
        : [
            "overview",
            "favorites",
            "inquiries",
            "messages",
            "notifications",
            "settings",
            "reports",
          ];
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
  let html = "";
  const rowsTable = (rows, keys, action) =>
    rows?.length
      ? `<div style="overflow:auto"><table class="data-table"><thead><tr>${keys.map((k) => `<th>${esc(k[0])}</th>`).join("")}<th>Action</th></tr></thead><tbody>${rows.map((x) => `<tr>${keys.map((k) => `<td>${esc(k[1](x) ?? "—")}</td>`).join("")}<td>${action ? action(x) : "—"}</td></tr>`).join("")}</tbody></table></div>`
      : '<div class="empty">No records found.</div>';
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
          `<div class="stat"><strong>${esc(v)}</strong><span>${esc(k)}</span></div>`,
      )
      .join("")}</div>`;
    if (role === "ADMIN")
      html += `<h2>Pending approvals</h2>${cards((await data("/admin/approvals").catch(() => [])).slice(0, 3))}`;
    if (role === "SELLER")
      html += '<button class="button" id="add-property">Add property</button>';
  } else if (section === "properties") {
    const list = await data(
      role === "ADMIN" ? "/admin/properties?limit=48" : "/properties/mine",
    );
    html =
      role === "SELLER"
        ? '<button class="button" id="add-property">Add property</button>'
        : "";
    html += rowsTable(
      list,
      [
        ["Title", (x) => x.title],
        ["Location", (x) => x.district],
        ["Price", (x) => money(x.priceNpr)],
        ["Status", (x) => x.status],
      ],
      (x) =>
        role === "ADMIN"
          ? `<a class="button small" href="#property/${encodeURIComponent(x.slug || x.id)}">View</a> ${x.status === "APPROVED" ? `<button class="button outline small" data-do="feature" data-id="${esc(x.id)}" data-featured="${!!x.isFeatured}">${x.isFeatured ? "Unfeature" : "Feature"}</button>` : ""}`
          : `<button class="button small" data-do="edit-listing" data-id="${esc(x.id)}">Edit</button> <button class="button small" data-do="submit" data-id="${esc(x.id)}">Submit</button> <button class="button outline small" data-do="listing-status" data-id="${esc(x.id)}">Status</button> <button class="button outline small" data-do="delete-listing" data-id="${esc(x.id)}">Delete</button>`,
    );
  } else if (section === "favorites") {
    const list = await data("/favorites");
    html = cards(list.map((x) => x.property || x));
  } else if (section === "inquiries") {
    const list = await data(
      role === "ADMIN" ? "/admin/inquiries" : "/inquiries",
    );
    html = rowsTable(
      list,
      [
        ["Property", (x) => x.property?.title || x.propertyTitle],
        ["Buyer", (x) => x.buyer?.profile?.fullName],
        ["Seller", (x) => x.seller?.profile?.fullName],
        ["Status", (x) => x.status],
        ["Message", (x) => x.message],
      ],
      (x) =>
        x.conversation
          ? `<button class="button small" data-do="open-chat" data-id="${esc(x.conversation.id)}">Open conversation</button> <button class="button outline small" data-do="inquiry-status" data-id="${esc(x.id)}">Change status</button>`
          : "",
    );
  } else if (section === "messages") {
    const list = await data("/conversations");
    html = rowsTable(
      list,
      [
        ["Property", (x) => x.property?.title],
        ["Last message", (x) => x.lastMessage?.body],
        ["Unread", (x) => x.unreadCount],
        ["Status", (x) => x.inquiryStatus],
      ],
      (x) =>
        `<button class="button small" data-do="open-chat" data-id="${esc(x.id)}">Open</button>`,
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
    const list = await data("/admin/approvals");
    html = rowsTable(
      list,
      [
        ["Title", (x) => x.title],
        ["Seller", (x) => x.seller?.fullName],
        ["District", (x) => x.district],
        ["Price", (x) => money(x.priceNpr)],
      ],
      (x) =>
        `<button class="button small" data-do="approve" data-id="${esc(x.id)}">Approve</button> <button class="button outline small" data-do="reject" data-id="${esc(x.id)}">Reject</button>`,
    );
  } else if (section === "users") {
    const list = await data("/admin/users?limit=50");
    html = rowsTable(
      list,
      [
        ["Name", (x) => x.profile?.fullName],
        ["Email", (x) => x.email],
        ["Role", (x) => x.role],
        ["Suspended", (x) => (x.isSuspended ? "Yes" : "No")],
      ],
      (x) =>
        `<button class="button small" data-do="suspend" data-id="${esc(x.id)}" data-suspended="${!!x.isSuspended}">${x.isSuspended ? "Reactivate" : "Suspend"}</button>`,
    );
  } else if (["categories", "amenities"].includes(section)) {
    const endpoint = section;
    const list = await data("/" + endpoint + "?all=true");
    html =
      `<button class="button" data-do="create-catalog" data-kind="${endpoint}">Add ${section === "categories" ? "category" : "amenity"}</button>` +
      rowsTable(
        list,
        [
          ["Name", (x) => x.name],
          ...(section === "categories" ? [["Type", (x) => x.type]] : []),
          ["Active", (x) => (x.isActive ? "Yes" : "No")],
        ],
        (x) =>
          `<button class="button small" data-do="edit-catalog" data-kind="${endpoint}" data-id="${esc(x.id)}">Edit</button> <button class="button outline small" data-do="delete-catalog" data-kind="${endpoint}" data-id="${esc(x.id)}">Delete</button>`,
      );
  } else if (section === "reports") {
    const list = await data(
      role === "ADMIN" ? "/admin/reports" : "/reports/mine",
    );
    html = rowsTable(
      list,
      [
        ["Property", (x) => x.property?.title],
        ["Reason", (x) => x.reason],
        ["Status", (x) => x.status],
        ["Remark", (x) => x.adminRemark],
      ],
      role === "ADMIN"
        ? (x) =>
            `<button class="button small" data-do="review-report" data-id="${esc(x.id)}">Review</button>`
        : null,
    );
  } else if (section === "settings") {
    if (role === "ADMIN") {
      const s = await data("/admin/settings");
      html = `<form class="panel" id="settings-form">${Object.entries(s)
        .map(
          ([k, v]) =>
            `<div class="field"><label>${esc(k)}</label><input name="${esc(k)}" value="${esc(v)}"></div>`,
        )
        .join("")}<button class="button">Save settings</button></form>`;
    } else {
      const r = await data("/auth/profile"),
        user = r.user || r,
        p = user.profile || user;
      html = `<form class="panel" id="profile-form">${["fullName", "phone", "province", "district", "municipality", "wardNumber", "address", "bio"].map((k) => `<div class="field"><label>${k}</label><input name="${k}" value="${esc(p[k] ?? "")}"></div>`).join("")}<button class="button">Save profile</button></form><form class="panel" id="avatar-form"><h2>Profile photo</h2><input type="file" name="avatar" accept="image/jpeg,image/png,image/webp,image/avif" required><button class="button small">Upload photo</button><button type="button" class="button outline small" id="remove-avatar">Remove photo</button></form><form class="panel" id="password-form"><h2>Change password</h2><div class="field"><label>Current password</label><input name="currentPassword" type="password" required></div><div class="field"><label>New password</label><input name="newPassword" type="password" required minlength="8"></div><button class="button">Change password</button></form>`;
    }
  } else if (section === "activity") {
    const list = await data("/admin/activity-logs?limit=50");
    html = rowsTable(list, [
      ["Action", (x) => x.action],
      ["Entity", (x) => x.entityType],
      ["Admin", (x) => x.admin?.email],
      ["When", (x) => new Date(x.createdAt).toLocaleString()],
    ]);
  }
  return `<section class="layout"><span class="eyebrow">${esc(role)} workspace · ${esc(user.email)}</span><h1>${title(section)}</h1><div class="actions">${menu.map((m) => `<a class="button ${m === section ? "" : "outline"} small" href="#dashboard/${m}">${title(m)}</a>`).join("")}</div><div style="margin-top:25px">${html}</div></section>`;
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
      toast("Profile photo removed");
      await render();
      return;
    } else if (button.id === "read-all") {
      await data("/notifications/read-all", { method: "PATCH" });
    } else if (button.id === "add-property") {
      const cats = await data("/categories");
      const opts = cats
        .map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`)
        .join("");
      app.innerHTML = `<section class="layout"><div class="form-card"><h1>New property</h1><form id="new-listing"><div class="field"><label>Title</label><input name="title" required minlength="5"></div><div class="field"><label>Description</label><input name="description" required minlength="20"></div><div class="field"><label>Category</label><select name="categoryId">${opts}</select></div>${["province", "district", "municipality", "address"].map((k) => `<div class="field"><label>${k}</label><input name="${k}" required></div>`).join("")}<div class="field"><label>Price NPR</label><input name="priceNpr" type="number" required></div><div class="field"><label>Area value</label><input name="areaValue" type="number" required></div><div class="field"><label>Area unit</label><select name="areaUnit">${["AANA", "PAISA", "DAAM", "ROPANI", "BIGHA", "KATTHA", "DHUR", "SQFT", "SQM"].map((u) => `<option>${u}</option>`).join("")}</select></div><div class="field"><label>Contact name</label><input name="sellerContactName" required></div><div class="field"><label>Contact phone</label><input name="sellerContactPhone" required></div><div class="field"><label>Photos (up to 10)</label><input name="images" type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple></div><button class="button">Save draft</button></form></div></section>`;
      return;
    } else if (act === "edit-listing") {
      app.innerHTML = await editListingPage(id);
      return;
    } else if (act === "feature") {
      const isFeatured = button.dataset.featured === "true";
      await data(`/admin/properties/${id}/feature`, {
        method: "PATCH",
        body: JSON.stringify({ isFeatured: !isFeatured }),
      });
    } else if (act === "inquiry-status") {
      const status = prompt("Enter OPEN, RESPONDED, or CLOSED");
      if (status)
        await data(`/inquiries/${id}/status`, {
          method: "PATCH",
          body: JSON.stringify({ status }),
        });
    } else if (act === "delete-image") {
      if (confirm("Remove this photo?"))
        await data(`/properties/${id}/images/${button.dataset.image}`, {
          method: "DELETE",
        });
    } else if (act === "reorder-images") {
      const result = await data(`/properties/${id}`);
      const p = result.property || result;
      const current = (p.images || []).map((i) => i.id);
      const order = prompt(
        "Paste image IDs in the new order, separated by commas",
        current.join(","),
      );
      if (order)
        await data(`/properties/${id}/images/order`, {
          method: "PUT",
          body: JSON.stringify({
            imageIds: order.split(",").map((x) => x.trim()),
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
      const status = prompt("Enter RESERVED, SOLD, or DRAFT");
      if (status)
        await data(`/properties/${id}/status`, {
          method: "PATCH",
          body: JSON.stringify({ status }),
        });
    } else if (act === "delete-listing") {
      if (confirm("Delete this property?"))
        await data(`/properties/${id}`, { method: "DELETE" });
    } else if (act === "approve" || act === "reject") {
      const remarks =
        act === "reject" ? prompt("Reason for rejection (required)") : "";
      if (act === "approve" || remarks)
        await data(`/admin/properties/${id}/review`, {
          method: "PATCH",
          body: JSON.stringify({
            status: act === "approve" ? "APPROVED" : "REJECTED",
            remarks,
          }),
        });
    } else if (act === "suspend") {
      const suspended = button.dataset.suspended === "true";
      const reason = suspended ? "" : prompt("Reason for suspension");
      await data(`/admin/users/${id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ isSuspended: !suspended, reason }),
      });
    } else if (act === "read-notification") {
      await data(`/notifications/${id}/read`, { method: "PATCH" });
    } else if (act === "review-report") {
      const status = prompt(
        "Review status: REVIEWED, DISMISSED, or ACTION_TAKEN",
      );
      const adminRemark = prompt("Admin remark (optional)") || "";
      if (status)
        await data(`/admin/reports/${id}`, {
          method: "PATCH",
          body: JSON.stringify({ status, adminRemark }),
        });
    } else if (act === "create-catalog" || act === "edit-catalog") {
      const kind = button.dataset.kind,
        name = prompt("Name");
      if (!name) return;
      const body = { name };
      if (kind === "categories")
        body.type = prompt(
          "Type: HOUSE, LAND, APARTMENT, or COMMERCIAL",
          "HOUSE",
        );
      await data(
        act === "create-catalog" ? `/admin/${kind}` : `/admin/${kind}/${id}`,
        {
          method: act === "create-catalog" ? "POST" : "PATCH",
          body: JSON.stringify(body),
        },
      );
    } else if (act === "delete-catalog") {
      if (confirm("Delete this item?"))
        await data(`/admin/${button.dataset.kind}/${id}`, { method: "DELETE" });
    } else if (act === "open-chat") {
      const conv = await data(`/conversations/${id}/messages`);
      const messages = conv.messages || [];
      const closed = conv.conversation?.inquiry?.status === "CLOSED";
      app.innerHTML = `<section class="layout"><a class="button outline small" href="#dashboard/messages">Back to messages</a><h1>${esc(conv.conversation?.property?.title || "Conversation")}</h1><div class="panel">${closed ? '<div class="notice">This inquiry is closed.</div><button class="button" data-do="reopen-chat" data-id="' + esc(id) + '">Reopen conversation</button>' : ''}${messages.map((m) => `<p><strong>${esc(m.sender?.profile?.fullName || m.sender?.email || "User")}:</strong> ${esc(m.body)}</p>`).join("")}${closed ? '' : '<form id="chat-form"><div class="field"><label>Message</label><input name="body" required maxlength="3000"></div><button class="button">Send</button></form>'}</div></section>`;
      document.querySelector("#chat-form")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        try {
          await data(`/conversations/${id}/messages`, { method: "POST", body: JSON.stringify(Object.fromEntries(new FormData(e.currentTarget))) });
    navigate("#dashboard/messages");
        } catch (error) { toast(error.message); }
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
    await render();
  } catch (error) {
    toast(error.message);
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
        toast("Profile photo uploaded");
        await render();
        return;
      } else if (form.id === "password-form") {
        await data("/auth/change-password", {
          method: "PATCH",
          body: JSON.stringify(Object.fromEntries(new FormData(form))),
        });
        toast("Password changed. Sign in again.");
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
      toast("Saved successfully");
      navigate("#dashboard/properties");
    } catch (error) {
      toast(error.message);
    }
  }
});
async function editListingPage(id) {
  const result = await data("/properties/" + encodeURIComponent(id));
  const p = result.property || result;
  const categories = await data("/categories");
  const amenities = await data("/amenities");
  const fields = [
    "title",
    "description",
    "province",
    "district",
    "municipality",
    "address",
    "wardNumber",
    "landmark",
    "priceNpr",
    "areaValue",
    "sellerContactName",
    "sellerContactPhone",
    "sellerContactEmail",
  ];
  return `<section class="layout"><a class="button outline small" href="#dashboard/properties">Back to my properties</a><h1>Edit property</h1><form class="panel" id="listing-form" data-id="${esc(p.id)}"><div class="fields">${fields.map((k) => `<div class="field"><label>${k}</label><input name="${k}" value="${esc(p[k] ?? "")}"></div>`).join("")}<div class="field"><label>Category</label><select name="categoryId">${categories.map((c) => `<option value="${esc(c.id)}" ${c.id === p.categoryId ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select></div><div class="field"><label>Area unit</label><select name="areaUnit">${["AANA", "PAISA", "DAAM", "ROPANI", "BIGHA", "KATTHA", "DHUR", "SQFT", "SQM"].map((u) => `<option ${u === p.areaUnit ? "selected" : ""}>${u}</option>`).join("")}</select></div><div class="field"><label>New photos</label><input name="images" type="file" multiple accept="image/jpeg,image/png,image/webp,image/avif"></div><div class="field"><label>Amenities</label><select name="amenityIds" multiple>${amenities.map((a) => `<option value="${esc(a.id)}" ${p.amenities?.some((x) => x.id === a.id) ? "selected" : ""}>${esc(a.name)}</option>`).join("")}</select></div></div><label><input type="checkbox" name="negotiable" ${p.negotiable ? "checked" : ""}> Price negotiable</label><label><input type="checkbox" name="roadAccess" ${p.roadAccess ? "checked" : ""}> Road access</label><p><button class="button">Save changes</button></p></form><h2>Current photos</h2><div class="grid">${(p.images || []).map((i) => `<article class="card"><img src="${esc(img({ images: [i] }))}" alt="${esc(i.altText || "Property image")}"><div class="card-body"><button class="button outline small" data-do="delete-image" data-id="${esc(p.id)}" data-image="${esc(i.id)}">Remove image</button></div></article>`).join("")}</div><button class="button outline small" data-do="reorder-images" data-id="${esc(p.id)}">Reorder photos</button></section>`;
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
      toast(notice?.title || "You have a new notification");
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




