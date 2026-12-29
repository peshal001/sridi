/**
 * End-to-end smoke test against running dev servers (non-destructive to seeded data):
 *   Backend  http://localhost:8000/api/v1
 *   Frontend http://localhost:3000
 * Usage: npm run test:smoke  (or: node scripts/smoke-test.mjs)
 * Optional env overrides: SRIDI_API_URL, SRIDI_WEB_URL
 */
const API = process.env.SRIDI_API_URL ?? 'http://localhost:8000/api/v1';
const WEB = process.env.SRIDI_WEB_URL ?? 'http://localhost:3000';

let passed = 0;
let failed = 0;

function check(name, condition, detail = '') {
  if (condition) {
    passed += 1;
    console.log(`  PASS  ${name}`);
  } else {
    failed += 1;
    console.error(`  FAIL  ${name}${detail ? ` -- ${detail}` : ''}`);
  }
}

async function login(email, password) {
  const res = await fetch(`${API}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const cookies = res.headers.getSetCookie?.() ?? [];
  const cookieHeader = cookies.map((c) => c.split(';')[0]).join('; ');
  const json = await res.json().catch(() => ({}));
  return { status: res.status, cookie: cookieHeader, json };
}

async function apiGet(path, cookie) {
  const res = await fetch(`${API}${path}`, { headers: cookie ? { Cookie: cookie } : {} });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

async function apiPost(path, body, cookie) {
  const res = await fetch(`${API}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

async function main() {
  console.log('1. Backend health');
  const health = await apiGet('/health');
  check(
    'GET /health returns ok and sridi-api service',
    health.status === 200 && health.json.data?.status === 'ok' && health.json.data?.service === 'sridi-api',
  );

  console.log('\n2. Public frontend pages render with Sridi branding');
  const publicPages = [
    '/', '/properties', '/houses', '/lands', '/search', '/about', '/contact',
    '/faq', '/privacy-policy', '/terms', '/login', '/register', '/forgot-password', '/non-existent-page-xyz',
  ];
  for (const route of publicPages) {
    try {
      const res = await fetch(`${WEB}${route}`);
      const html = await res.text();
      const expectedStatus = route === '/non-existent-page-xyz' ? 404 : 200;
      // Check visible rendered markup/metadata, excluding <script> bundles & dev RSC payloads
      // (Next dev embeds absolute disk paths like ...\Sridhi-Real-Estate\src\... in debug data).
      const visibleHtml = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
      const hasBrand = visibleHtml.includes('SRIDI') || visibleHtml.includes('Sridi');
      const hasLegacyBrand = /Da[- ]?Java|dahava|Bechchha|\bsridhi\b/i.test(visibleHtml);
      check(`${route} -> ${expectedStatus}, Sridi branded`, res.status === expectedStatus && hasBrand && !hasLegacyBrand, `status=${res.status}`);
    } catch (err) {
      check(`${route} fetch`, false, err.message);
    }
  }

  console.log('\n3. Public properties API, catalog and public settings');
  const list = await apiGet('/properties?limit=5');
  check('GET /properties returns public listings', list.status === 200 && Array.isArray(list.json.data) && list.json.data.length > 0);
  const firstSlug = list.json.data?.[0]?.slug;
  const firstId = list.json.data?.[0]?.id;
  const firstStatus = list.json.data?.[0]?.status;
  check('Public list contains only APPROVED/RESERVED/SOLD', Array.isArray(list.json.data) && list.json.data.every((p) => ['APPROVED', 'RESERVED', 'SOLD'].includes(p.status)));
  if (firstSlug) {
    const detail = await apiGet(`/properties/${firstSlug}`);
    check(`Anonymous detail /properties/${firstSlug} (${firstStatus}) returns 200`, detail.status === 200 && detail.json.data?.property?.id === firstId);
  }
  const categories = await apiGet('/categories');
  const amenities = await apiGet('/amenities');
  check('Categories and amenities load (active only for public)', categories.status === 200 && amenities.status === 200 && categories.json.data.length > 0 && categories.json.data.every((c) => c.isActive !== false));
  const pubSettings = await apiGet('/settings/public');
  check(
    'GET /settings/public exposes safe Sridi settings',
    pubSettings.status === 200 &&
      typeof pubSettings.json.data?.siteName === 'string' &&
      pubSettings.json.data.siteName.includes('Sridi') &&
      typeof pubSettings.json.data?.disclaimer === 'string',
  );

  console.log('\n3b. Search, advanced filters and province/district cascade');
  const landMismatch = await apiGet('/properties?type=LAND&category=house&limit=12');
  check('type=LAND + category=house combines with AND (0 land results bypassing type)', landMismatch.status === 200 && landMismatch.json.meta?.total === 0);
  const lowerLand = await apiGet('/properties?type=land&limit=48');
  check('Case-insensitive type=land returns only LAND categories', lowerLand.status === 200 && lowerLand.json.data.length > 0 && lowerLand.json.data.every((p) => p.category?.type === 'LAND'));
  const soldOnly = await apiGet('/properties?status=SOLD&limit=48');
  check('status=SOLD returns only SOLD listings', soldOnly.status === 200 && soldOnly.json.data.length > 0 && soldOnly.json.data.every((p) => p.status === 'SOLD'));
  check('status=DRAFT is rejected publicly with 422', (await apiGet('/properties?status=DRAFT')).status === 422);
  check('minPrice > maxPrice rejected with 422', (await apiGet('/properties?minPrice=9000000&maxPrice=100000')).status === 422);
  check('minArea > maxArea rejected with 422', (await apiGet('/properties?minArea=5000&maxArea=100')).status === 422);
  const popular = await apiGet('/properties?sort=popular&limit=12');
  const viewCounts = (popular.json.data ?? []).map((p) => Number(p.viewCount));
  check('sort=popular orders by viewCount descending', popular.status === 200 && viewCounts.length > 0 && viewCounts.every((v, i) => i === 0 || viewCounts[i - 1] >= v));
  const agriLand = await apiGet('/properties?landUse=AGRICULTURAL&roadType=GRAVEL&limit=12');
  check('landUse=AGRICULTURAL & roadType=GRAVEL filters landDetail', agriLand.status === 200 && agriLand.json.data.length > 0 && agriLand.json.data.every((p) => p.landDetail?.landUseCategory === 'AGRICULTURAL' && p.landDetail?.roadType === 'GRAVEL'));
  const multiAmenity = await apiGet('/properties?amenities=parking,electricity&limit=48');
  check('amenities=parking,electricity requires all selected amenities', multiAmenity.status === 200 && multiAmenity.json.data.length > 0 && multiAmenity.json.data.every((p) => ['parking', 'electricity'].every((s) => p.amenities.some((a) => a.slug === s))));
  if (list.json.data?.[0]?.publishedAt) {
    const probe = list.json.data[0];
    const nptDate = new Date(new Date(probe.publishedAt).getTime() + (5 * 60 + 45) * 60000).toISOString().slice(0, 10);
    const nptStartMs = new Date(`${nptDate}T00:00:00+05:45`).getTime();
    const afterNpt = await apiGet(`/properties?limit=48&listedAfter=${nptDate}`);
    check('listedAfter uses Nepal midnight (+05:45) not UTC midnight', afterNpt.status === 200 && afterNpt.json.data.some((p) => p.id === probe.id) && afterNpt.json.data.every((p) => new Date(p.publishedAt).getTime() >= nptStartMs));
  } else {
    check('listedAfter uses Nepal midnight (+05:45) not UTC midnight', false, 'No probe listing');
  }
  const locGandaki = await apiGet('/properties/locations?province=Gandaki');
  const allLoc = await apiGet('/properties/locations');
  const districtCount = Object.values(allLoc.json.data?.districtsByProvince ?? {}).flat().length;
  check('/properties/locations exposes 7 provinces, 77 districts and province-scoped municipalities',
    locGandaki.status === 200 && allLoc.json.data?.provinces?.length === 7 && districtCount === 77 &&
    locGandaki.json.data.municipalities.includes('Pokhara Metropolitan City') &&
    !locGandaki.json.data.municipalities.includes('Kathmandu Metropolitan City'));
  check('District alias query (Nawalparasi West) succeeds with 200', (await apiGet('/properties?district=Nawalparasi%20West')).status === 200);

  console.log('\n4. Role logins and protected endpoints');
  const admin = await login('admin@sridi.example', 'Admin@123');
  check('Admin login', admin.status === 200 && admin.cookie.includes('sridi_access'), JSON.stringify(admin.json));
  const seller = await login('seller@sridi.example', 'Seller@123');
  check('Seller login', seller.status === 200 && seller.cookie.includes('sridi_access'));
  const buyer = await login('buyer@sridi.example', 'Buyer@123');
  check('Buyer login', buyer.status === 200 && buyer.cookie.includes('sridi_access'));

  const adminEndpoints = [
    '/admin/stats', '/admin/users', '/admin/properties', '/admin/approvals',
    '/admin/reports', '/admin/inquiries', '/admin/activity-logs', '/admin/settings',
  ];
  for (const ep of adminEndpoints) {
    const res = await apiGet(ep, admin.cookie);
    check(`Admin ${ep}`, res.status === 200);
  }
  const adminAllCats = await apiGet('/categories?all=true', admin.cookie);
  check('Admin /categories?all=true returns full list including inactive', adminAllCats.status === 200 && Array.isArray(adminAllCats.json.data) && adminAllCats.json.data.length >= categories.json.data.length);

  const sellerEndpoints = ['/properties/mine', '/properties/seller/stats', '/inquiries?as=seller', '/conversations', '/notifications'];
  for (const ep of sellerEndpoints) {
    const res = await apiGet(ep, seller.cookie);
    check(`Seller ${ep}`, res.status === 200);
  }

  const buyerEndpoints = ['/buyer/stats', '/favorites', '/inquiries?as=buyer', '/conversations', '/notifications'];
  for (const ep of buyerEndpoints) {
    const res = await apiGet(ep, buyer.cookie);
    check(`Buyer ${ep}`, res.status === 200);
  }

  console.log('\n5. Cross-role access denied (RBAC) and inquiry role guard');
  check('Buyer blocked from /admin/stats', (await apiGet('/admin/stats', buyer.cookie)).status === 403);
  check('Seller blocked from /admin/stats', (await apiGet('/admin/stats', seller.cookie)).status === 403);
  check('Anonymous blocked from /favorites', (await apiGet('/favorites')).status === 401);
  check(
    'Seller blocked from POST /inquiries (BUYER only)',
    firstId ? (await apiPost('/inquiries', { propertyId: firstId, message: 'Smoke RBAC check message' }, seller.cookie)).status === 403 : false,
  );

  console.log('\n6. Dashboard routes render HTML shell on Next.js');
  const dashboardRoutes = [
    '/dashboard/admin', '/dashboard/admin/approvals', '/dashboard/admin/reports', '/dashboard/admin/categories',
    '/dashboard/seller', '/dashboard/seller/properties', '/dashboard/seller/messages', '/dashboard/seller/settings',
    '/dashboard/buyer', '/dashboard/buyer/favorites', '/dashboard/buyer/messages', '/dashboard/buyer/settings',
  ];
  for (const route of dashboardRoutes) {
    const res = await fetch(`${WEB}${route}`);
    check(`${route} returns 200`, res.status === 200, `status=${res.status}`);
  }

  console.log(`\nResult: ${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
