(() => {
  const API = (localStorage.getItem("sridi_api_url") || `${location.origin}/api/v1`).replace(/\/$/, "");

  const money = (value) => `NPR ${Number(value || 0).toLocaleString("en-IN")}`;

  const esc = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (character) => {
      const entities = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      };
      return entities[character];
    });

  const img = (property) => {
    const image =
      property?.images?.find((item) => item.isPrimary) || property?.images?.[0];
  if (!image?.url) return "/assets/images/property-1.jpg";
    return image.url.startsWith("http")
      ? image.url
      : API.replace("/api/v1", "") + image.url;
  };

  async function data(path, options = {}) {
    const includeMeta = Boolean(options.includeMeta);
    const requestOptions = { ...options };
    delete requestOptions.includeMeta;
    const headers =
      requestOptions.body instanceof FormData
        ? { ...(requestOptions.headers || {}) }
        : { "Content-Type": "application/json", ...(requestOptions.headers || {}) };
    const request = { credentials: "include", ...requestOptions, headers };
    let response = await fetch(API + path, request);

    if (
      response.status === 401 &&
      !path.startsWith("/auth/refresh") &&
      !path.startsWith("/auth/login") &&
      !path.startsWith("/auth/register") &&
      !path.startsWith("/auth/logout")
    ) {
      const refresh = await fetch(API + "/auth/refresh", {
        method: "POST",
        credentials: "include",
      }).catch(() => null);
      if (refresh?.ok) response = await fetch(API + path, request);
    }

    const body = await response
      .json()
      .catch(() => ({ message: "The server returned an unreadable response." }));
    if (!response.ok) throw new Error(body.message || "The request failed.");
    return includeMeta ? { data: body.data, meta: body.meta || null } : body.data;
  }

  function toast(message, type = "info") {
    let region = document.querySelector("#toast-region");
    if (!region) {
      region = document.createElement("div");
      region.id = "toast-region";
      region.className = "toast-region";
      region.setAttribute("aria-live", "polite");
      region.setAttribute("aria-relevant", "additions text");
      document.body.append(region);
    }
    const element = document.createElement("div");
    element.className = `toast toast-${type}`;
    element.setAttribute("role", type === "error" ? "alert" : "status");
    const text = document.createElement("span");
    text.textContent = String(message || "Something went wrong. Please try again.");
    const close = document.createElement("button");
    close.className = "toast-close";
    close.type = "button";
    close.setAttribute("aria-label", "Dismiss message");
    close.textContent = "×";
    close.addEventListener("click", () => { clearTimeout(timer); element.remove(); });
    element.append(text, close);
    region.append(element);
    const timer = setTimeout(() => element.remove(), type === "error" ? 6500 : 4200);
  }

  window.Sridi = { API, data, esc, img, money, toast };
})();
