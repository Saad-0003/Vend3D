import http from 'k6/http';
import { check, sleep } from 'k6';

// Run: k6 run tests/k6/smoke.js
// Use a staging base URL — never the production Supabase project.
export const options = {
  vus: 50,
  duration: '1m',
  thresholds: {
    http_req_duration: ['p(95)<1000'],
    http_req_failed: ['rate<0.01'],
  },
};

const BASE = __ENV.BASE_URL || 'http://localhost:3000';

function smoke() {
  const catalog = http.get(`${BASE}/products`);
  check(catalog, { 'catalog 200': (r) => r.status === 200 });

  const detail = http.get(`${BASE}/products/heavyweight-boxy-tee`);
  check(detail, { 'detail 200': (r) => r.status === 200 });

  sleep(1);
}

export default smoke;
