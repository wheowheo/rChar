import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

const errorRate = new Rate('errors');
const loginDuration = new Trend('login_duration');

const BASE_URL = 'http://localhost:3000';

export const options = {
  stages: [
    { duration: '10s', target: 50 },
    { duration: '20s', target: 100 },
    { duration: '20s', target: 200 },
    { duration: '20s', target: 300 },
    { duration: '10s', target: 500 },
    { duration: '10s', target: 0 },
  ],
  thresholds: {
    http_req_duration: ['p(95)<500'],
    errors: ['rate<0.1'],
  },
};

export default function () {
  // 회원가입
  const uniqueId = `${__VU}-${__ITER}-${Date.now()}`;
  const registerRes = http.post(
    `${BASE_URL}/auth/register`,
    JSON.stringify({
      email: `bench${uniqueId}@test.com`,
      password: 'bench1234!',
      nickname: `User${uniqueId}`,
    }),
    { headers: { 'Content-Type': 'application/json' } },
  );

  let token = '';
  if (registerRes.status === 201) {
    token = JSON.parse(registerRes.body).accessToken;
  } else {
    // 이미 존재하면 로그인
    const loginStart = Date.now();
    const loginRes = http.post(
      `${BASE_URL}/auth/login`,
      JSON.stringify({
        email: `bench${uniqueId}@test.com`,
        password: 'bench1234!',
      }),
      { headers: { 'Content-Type': 'application/json' } },
    );
    loginDuration.add(Date.now() - loginStart);

    if (loginRes.status === 200) {
      token = JSON.parse(loginRes.body).accessToken;
    }
  }

  if (!token) {
    errorRate.add(1);
    return;
  }

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  // /users/me
  const meRes = http.get(`${BASE_URL}/users/me`, { headers });
  check(meRes, {
    'GET /users/me status 200': (r) => r.status === 200,
  });
  errorRate.add(meRes.status !== 200);

  // 방 목록 조회
  const roomsRes = http.get(`${BASE_URL}/rooms`, { headers });
  check(roomsRes, {
    'GET /rooms status 200': (r) => r.status === 200,
  });

  // 방 생성
  const createRoomRes = http.post(
    `${BASE_URL}/rooms`,
    JSON.stringify({ type: 'MULTI', maxMembers: 4 }),
    { headers },
  );
  check(createRoomRes, {
    'POST /rooms status 201': (r) => r.status === 201,
  });

  sleep(0.5);
}
