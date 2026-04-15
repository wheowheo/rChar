# rChar - 랜덤 화상 채팅 구현 계획

## 프로젝트 구조

```
rChar/
├── backend/                    # NestJS 서버
│   ├── src/
│   │   ├── auth/              # 인증 모듈 (이메일/비밀번호, JWT)
│   │   ├── user/              # 사용자 관리 모듈
│   │   ├── chat/              # 채팅 모듈 (메시지 CRUD)
│   │   ├── room/              # 방 관리 모듈 (1:1 랜덤 + 다인원)
│   │   ├── signaling/         # WebRTC 시그널링 (WebSocket Gateway)
│   │   ├── invite/            # 초대장 링크 모듈
│   │   ├── admin/             # 관리자 모듈
│   │   ├── queue/             # BullMQ 큐잉 모듈
│   │   └── common/            # Guard, Interceptor, Filter 등
│   ├── prisma/
│   │   └── schema.prisma      # Prisma 6 스키마
│   ├── Dockerfile
│   └── package.json
├── frontend-sveltekit/         # SvelteKit 프로젝트
│   ├── src/
│   │   ├── routes/
│   │   ├── lib/
│   │   │   ├── components/    # 공통 컴포넌트
│   │   │   ├── stores/        # Svelte 5 Rune 상태관리
│   │   │   ├── webrtc/        # WebRTC 클라이언트 로직
│   │   │   └── api/           # API 클라이언트
│   │   └── app.html
│   ├── Dockerfile
│   └── package.json
├── frontend-vite/              # Svelte 5 + Vite SPA 프로젝트
│   ├── src/
│   │   ├── pages/
│   │   ├── components/
│   │   ├── stores/            # Svelte 5 Rune 상태관리
│   │   ├── webrtc/            # WebRTC 클라이언트 로직
│   │   ├── api/               # API 클라이언트
│   │   └── App.svelte
│   ├── Dockerfile
│   └── package.json
├── docker-compose.yml          # MariaDB, Redis, coturn, backend, frontend(s)
├── CLAUDE.md
└── PLAN.md
```

## Phase 1: 인프라 및 기초 설정

### 1-1. Docker Compose 구성
- MariaDB (특정 버전 명시)
- Redis (특정 버전 명시)
- coturn (STUN/TURN 서버, 특정 버전 명시)
- 볼륨 및 네트워크 설정

### 1-2. NestJS 백엔드 초기화
- NestJS 프로젝트 생성
- Prisma 6 설치 및 MariaDB 연결
- Redis 연결 (`@nestjs/cache-manager` + `ioredis`)
- BullMQ 설정 (`@nestjs/bullmq`)
- 환경변수 관리 (`@nestjs/config`)

### 1-3. Prisma 스키마 설계
```prisma
model User {
  id            String    @id @default(uuid())
  email         String    @unique
  passwordHash  String
  nickname      String
  role          Role      @default(USER)
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt
  sessions      Session[]
  messages      Message[]
  activities    Activity[]
}

model Session {
  id          String   @id @default(uuid())
  userId      String?
  nickname    String
  isGuest     Boolean  @default(false)
  token       String   @unique
  createdAt   DateTime @default(now())
  expiresAt   DateTime
  user        User?    @relation(fields: [userId], references: [id])
}

model Room {
  id          String    @id @default(uuid())
  type        RoomType  // RANDOM_1V1, MULTI
  maxMembers  Int       @default(2)
  status      RoomStatus
  createdAt   DateTime  @default(now())
  closedAt    DateTime?
  members     RoomMember[]
  messages    Message[]
}

model RoomMember {
  id        String   @id @default(uuid())
  roomId    String
  sessionId String
  joinedAt  DateTime @default(now())
  leftAt    DateTime?
  room      Room     @relation(fields: [roomId], references: [id])
}

model Message {
  id        String   @id @default(uuid())
  roomId    String
  userId    String?
  nickname  String
  content   String   @db.Text
  type      MessageType  // TEXT, SYSTEM
  createdAt DateTime @default(now())
  room      Room     @relation(fields: [roomId], references: [id])
  user      User?    @relation(fields: [userId], references: [id])
}

model Invite {
  id        String   @id @default(uuid())
  code      String   @unique
  createdBy String
  roomId    String?
  expiresAt DateTime   // 생성 후 1시간
  usedAt    DateTime?
  createdAt DateTime @default(now())
}

model Activity {
  id        String   @id @default(uuid())
  userId    String
  action    String
  metadata  Json?
  createdAt DateTime @default(now())
  user      User     @relation(fields: [userId], references: [id])
}

enum Role {
  USER
  ADMIN
}

enum RoomType {
  RANDOM_1V1
  MULTI
}

enum RoomStatus {
  WAITING
  ACTIVE
  CLOSED
}

enum MessageType {
  TEXT
  SYSTEM
}
```

### 1-4. 프론트엔드 초기화
- SvelteKit 프로젝트 생성 (`frontend-sveltekit/`)
- Svelte 5 + Vite SPA 프로젝트 생성 (`frontend-vite/`)
- 공통으로 사용할 WebRTC 로직 및 API 클라이언트 구조 설계

## Phase 2: 인증 시스템

### 2-1. 회원가입/로그인 API
- POST `/auth/register` (이메일, 비밀번호, 닉네임)
- POST `/auth/login` (이메일, 비밀번호 → JWT 발급)
- POST `/auth/guest` (닉네임 + 초대코드 → 게스트 세션 발급)
- 비밀번호 해싱: bcrypt
- JWT Access Token + Refresh Token (Redis 저장)

### 2-2. Guard 및 미들웨어
- JwtAuthGuard: 로그인 사용자 인증
- OptionalAuthGuard: 로그인/비로그인 모두 허용
- AdminGuard: 관리자 전용
- 세션 관리: Redis에 저장

### 2-3. 프론트엔드 인증 UI
- 로그인/회원가입 페이지
- 게스트 입장 페이지 (닉네임 + 초대코드 입력)
- JWT 토큰 관리 (localStorage 또는 cookie)

## Phase 3: 방 관리 및 매칭

### 3-1. 1:1 랜덤 매칭
- 매칭 대기열: Redis Sorted Set 활용
- 매칭 로직: 대기열에서 2명 pop → 방 생성 → WebSocket으로 양쪽에 알림
- 스킵 기능: 현재 상대 연결 해제 → 재매칭

### 3-2. 다인원 방
- 방 생성 API: POST `/rooms` (최대 4명)
- 방 참여 API: POST `/rooms/:id/join`
- 방 목록/상태 조회
- 방 인원 초과 시 입장 거부

### 3-3. 초대장 시스템
- 초대 링크 생성: POST `/invites` → 고유 코드 생성
- 만료 정책: 생성 후 1시간
- 초대 링크 검증: GET `/invites/:code/verify`
- 게스트 입장 시 초대코드 필수 검증

## Phase 4: WebRTC 시그널링 및 미디어

### 4-1. 시그널링 서버 (NestJS WebSocket Gateway)
- Socket.IO 기반 WebSocket Gateway
- 이벤트:
  - `join-room`: 방 입장
  - `offer`: SDP Offer 전달
  - `answer`: SDP Answer 전달
  - `ice-candidate`: ICE Candidate 교환
  - `leave-room`: 방 퇴장
  - `media-toggle`: 오디오/비디오 on/off 알림

### 4-2. 클라이언트 WebRTC 로직
- RTCPeerConnection 관리 (P2P Mesh)
- 미디어 스트림 획득 (getUserMedia)
- 1:1: 단일 PeerConnection
- 다인원: Mesh (각 참여자와 PeerConnection, 최대 4명이므로 3개 연결)
- ICE 서버 설정: coturn STUN/TURN 주소

### 4-3. coturn 설정
- Docker Compose에 coturn 컨테이너 추가
- STUN + TURN 서비스 모두 활성화
- 인증 설정 (static 또는 REST API 기반)

## Phase 5: 채팅 시스템

### 5-1. 실시간 텍스트 채팅
- WebSocket을 통한 실시간 메시지 전달
- 메시지 이벤트: `send-message`, `receive-message`
- 메시지 저장: 모든 메시지를 DB에 저장 (로그인/비로그인 무관)

### 5-2. Redis 캐시 활용
- 활성 방의 최근 메시지를 Redis에 캐시
- 새 참여자 입장 시 Redis에서 최근 메시지 로드 (DB 조회 절감)

### 5-3. BullMQ 큐잉
- 메시지 DB 저장을 BullMQ로 비동기 처리
- 실시간 전달은 WebSocket으로 즉시, DB 저장은 큐에서 처리
- 활동 기록(Activity) 저장도 큐잉 처리

## Phase 6: 관리자 기능

### 6-1. 관리자 계정
- 시드 데이터로 초기 관리자 계정 생성
- AdminGuard로 관리자 전용 API 보호

### 6-2. 관리자 API
- GET `/admin/users` - 사용자 목록 조회 (검색, 필터링, 페이지네이션)
- GET `/admin/users/:id` - 사용자 상세 정보 및 활동 기록
- GET `/admin/rooms` - 방 목록 및 상태 조회
- GET `/admin/messages` - 메시지 로그 조회
- PATCH `/admin/users/:id` - 사용자 정보 수정 (차단 등)

### 6-3. 관리자 UI
- 사용자 관리 대시보드
- 활동 로그 뷰어
- 실시간 방 모니터링
- 시스템 통계 (동시 접속자, 매칭 수 등)

## Phase 7: 프론트엔드 구현

### 7-1. 공통 페이지/컴포넌트
- 랜딩 페이지 (로그인/회원가입/게스트 입장)
- 로비 페이지 (매칭 시작, 방 목록)
- 화상 채팅 페이지 (비디오, 오디오, 텍스트 채팅)
- 미디어 컨트롤 (카메라/마이크 on/off, 화면 전환)
- 관리자 대시보드

### 7-2. SvelteKit 버전 (`frontend-sveltekit/`)
- SSR/CSR 하이브리드 렌더링
- SvelteKit 라우팅 활용
- 서버 사이드 인증 처리

### 7-3. Svelte 5 + Vite 버전 (`frontend-vite/`)
- SPA 라우팅 (svelte-spa-router 또는 직접 구현)
- 클라이언트 사이드 전용
- 순수 Svelte 5 Rune 활용

## Phase 8: 벤치마킹

### 8-1. 벤치마킹 계획
- MacBook Air M1 환경에서 테스트
- 측정 항목:
  - 동시 WebSocket 연결 수
  - 동시 WebRTC P2P 세션 수
  - CPU/메모리 사용량
  - 응답 지연 시간
- 도구: k6, artillery 또는 커스텀 스크립트
- 결과에 따라 최대 인원 제한 설정

## 구현 순서

1. **Phase 1** → 인프라 (Docker Compose, NestJS, Prisma, 프론트엔드 초기화)
2. **Phase 2** → 인증 (로그인/회원가입/게스트)
3. **Phase 3** → 방 관리 및 매칭 (1:1 랜덤 + 다인원)
4. **Phase 4** → WebRTC 시그널링 및 미디어 연결
5. **Phase 5** → 채팅 시스템 (실시간 + 저장 + 큐잉)
6. **Phase 6** → 관리자 기능
7. **Phase 7** → 프론트엔드 UI 완성
8. **Phase 8** → 벤치마킹 및 최적화
