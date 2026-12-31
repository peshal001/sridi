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
    const headers =
      options.body instanceof FormData
        ? { ...(options.headers || {}) }
        : { "Content-Type": "application/json", ...(options.headers || {}) };
    const request = { credentials: "include", ...options, headers };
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
    return body.data;
  }

  function toast(message) {
    const element = document.createElement("div");
    element.className = "toast";
    element.textContent = message;
    document.body.append(element);
    setTimeout(() => element.remove(), 3200);
  }

  window.Sridi = { API, data, esc, img, money, toast };
})();
