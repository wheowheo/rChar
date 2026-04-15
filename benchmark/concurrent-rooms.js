import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';

const errorRate = new Rate('errors');
const roomCreateDuration = new Trend('room_create_duration');
const roomJoinDuration = new Trend('room_join_duration');
const activeRooms = new Counter('active_rooms_created');

const BASE_URL = 'http://localhost:3000';

export const options = {
  scenarios: {
    room_stress: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '10s', target: 20 },
        { duration: '20s', target: 50 },
        { duration: '20s', target: 100 },
        { duration: '20s', target: 150 },
        { duration: '20s', target: 200 },
        { duration: '10s', target: 0 },
      ],
    },
  },
  thresholds: {
    http_req_duration: ['p(95)<1000'],
    errors: ['rate<0.2'],
  },
};

export default function () {
  const uniqueId = `${__VU}-${__ITER}-${Date.now()}`;

  // 등록
  const registerRes = http.post(
    `${BASE_URL}/auth/register`,
    JSON.stringify({
      email: `room${uniqueId}@test.com`,
      password: 'bench1234!',
      nickname: `R${uniqueId.slice(-8)}`,
    }),
    { headers: { 'Content-Type': 'application/json' } },
  );

  let token = '';
  if (registerRes.status === 201) {
    token = JSON.parse(registerRes.body).accessToken;
  }

  if (!token) {
    errorRate.add(1);
    return;
  }

  const headers = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
  };

  // 방 생성
  const createStart = Date.now();
  const createRes = http.post(
    `${BASE_URL}/rooms`,
    JSON.stringify({ type: 'MULTI', maxMembers: 4 }),
    { headers },
  );
  roomCreateDuration.add(Date.now() - createStart);

  if (createRes.status !== 201) {
    errorRate.add(1);
    return;
  }

  const roomId = JSON.parse(createRes.body).id;
  activeRooms.add(1);

  // 방 참여
  const joinStart = Date.now();
  const joinRes = http.post(`${BASE_URL}/rooms/${roomId}/join`, null, { headers });
  roomJoinDuration.add(Date.now() - joinStart);

  check(joinRes, {
    'room join success': (r) => r.status === 200 || r.status === 201,
  });

  // 채팅 기록 조회
  const chatRes = http.get(`${BASE_URL}/chat/${roomId}/messages`, { headers });
  check(chatRes, {
    'chat messages 200': (r) => r.status === 200,
  });

  // 랜덤 매칭 시도
  const matchRes = http.post(`${BASE_URL}/rooms/match/random`, null, { headers });
  check(matchRes, {
    'match request ok': (r) => r.status === 200 || r.status === 201,
  });

  // 초대 생성
  const inviteRes = http.post(
    `${BASE_URL}/invites`,
    JSON.stringify({}),
    { headers },
  );
  check(inviteRes, {
    'invite create ok': (r) => r.status === 201,
  });

  sleep(0.3);
}
