// k6 load test: anonymous read paths (public feed + stats + locations).
// Authenticated endpoints (donor search, request creation) must be load-tested
// on STAGING with real tokens — never against production.
// Run: k6 run -e BASE=https://api.example.com/api/v1 ops/loadtest/anonymous-read.js
import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE = __ENV.BASE || 'http://localhost:4000/api/v1';

export const options = {
  scenarios: {
    reads: {
      executor: 'ramping-arrival-rate',
      startRate: 10,
      timeUnit: '1s',
      preAllocatedVUs: 50,
      maxVUs: 300,
      stages: [
        { target: 50, duration: '1m' },
        { target: 100, duration: '3m' },
        { target: 0, duration: '1m' }
      ]
    }
  },
  thresholds: {
    http_req_duration: ['p(95)<500'],
    http_req_failed: ['rate<0.01']
  }
};

const DISTRICTS = [1, 5, 6, 13, 30, 55];

export default function () {
  const feed = http.get(`${BASE}/public/requests?limit=20&page=1`);
  check(feed, {
    'feed 200': (r) => r.status === 200,
    'envelope success': (r) => {
      try {
        return JSON.parse(r.body).success === true;
      } catch {
        return false;
      }
    },
    'no phone leak': (r) => !/\+8801[3-9]\d{8}/.test(r.body)
  });

  const stats = http.get(`${BASE}/public/stats`);
  check(stats, { 'stats 200': (r) => r.status === 200 });

  const d = DISTRICTS[Math.floor(Math.random() * DISTRICTS.length)];
  const loc = http.get(`${BASE}/locations/districts/${d}/upazilas`);
  check(loc, { 'locations 200': (r) => r.status === 200 });

  sleep(1);
}
