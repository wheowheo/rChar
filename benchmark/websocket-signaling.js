import http from 'k6/http';
import { check, sleep } from 'k6';
import ws from 'k6/ws';
import { Rate, Counter } from 'k6/metrics';

const wsErrors = new Rate('ws_errors');
const wsConnections = new Counter('ws_connections');

const BASE_URL = 'http://localhost:3000';
const WS_URL = 'ws://localhost:3000';

export const options = {
  stages: [
    { duration: '10s', target: 50 },
    { duration: '20s', target: 100 },
    { duration: '20s', target: 200 },
    { duration: '10s', target: 300 },
    { duration: '10s', target: 0 },
  ],
  thresholds: {
    ws_errors: ['rate<0.2'],
  },
};

export default function () {
  const uniqueId = `${__VU}-${__ITER}-${Date.now()}`;

  // 사용자 등록 및 토큰 획득
  const registerRes = http.post(
    `${BASE_URL}/auth/register`,
    JSON.stringify({
      email: `wsbench${uniqueId}@test.com`,
      password: 'bench1234!',
      nickname: `WS${uniqueId}`,
    }),
    { headers: { 'Content-Type': 'application/json' } },
  );

  let token = '';
  if (registerRes.status === 201) {
    token = JSON.parse(registerRes.body).accessToken;
  }

  if (!token) {
    wsErrors.add(1);
    return;
  }

  // Socket.IO는 HTTP long-polling으로 핸드셰이크 후 WebSocket 업그레이드
  // k6의 ws 모듈은 순수 WebSocket만 지원하므로 HTTP polling으로 시뮬레이션
  const signalingPollRes = http.get(
    `${BASE_URL}/signaling/socket.io/?EIO=4&transport=polling`,
    {
      headers: { Authorization: `Bearer ${token}` },
    },
  );

  const chatPollRes = http.get(
    `${BASE_URL}/chat/socket.io/?EIO=4&transport=polling`,
    {
      headers: { Authorization: `Bearer ${token}` },
    },
  );

  wsConnections.add(1);

  check(signalingPollRes, {
    'signaling polling accessible': (r) => r.status === 200,
  });

  check(chatPollRes, {
    'chat polling accessible': (r) => r.status === 200,
  });

  wsErrors.add(signalingPollRes.status !== 200 ? 1 : 0);

  sleep(1);
}
