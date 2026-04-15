랜덤 화상 채팅 기능 (rChar)

## 지침
- 구현 중 결정이 필요한 사항은 반드시 사용자에게 질의하고, 임의로 선택하여 처리하지 말 것
- 버전은 최신버전으로 하되 latest 태그 사용 금지
- 패키지 매니저는 pnpm 사용 (npm, yarn 금지)

## 기술 스택
- frontend: Svelte 5 Rune (SvelteKit / Svelte5+Vite 두 프로젝트 병렬 진행)
- backend: NestJS
- ORM: Prisma 7
- DB: MariaDB (Docker Compose)
- 캐시/세션: Redis (Docker Compose)
- 큐잉: BullMQ (지연 발생 구간에 적용)
- STUN/TURN: coturn (Docker Compose로 자체 구축)
- WebRTC: 순수 WebRTC P2P
- 시그널링: NestJS WebSocket Gateway 통합
- 인증: 이메일/비밀번호 (JWT)

## 기능 요구사항

### 매칭
- 1:1 랜덤 매칭 + 다인원 방 입장 모두 지원
- 다인원 방 최대 인원: 4명

### 로그인/인증
- 로그인은 옵션
- 로그인 시 사용자의 모든 활동을 기록
- 비로그인 사용자는 닉네임으로 입장 가능하나 초대장 링크를 직접 받아야 함

### 초대장
- 시간 기반 만료: 1시간

### 통신
- 음성, 영상, 채팅 모두 전달 가능

### 채팅 메시지
- 모든 메시지를 DB에 저장 (로그인/비로그인 무관)
- 세션 중 Redis 캐시 적극 활용
- 지연 발생 구간은 BullMQ를 통한 큐잉 처리

### 관리자
- 개발용 관리자 계정 별도 운영
- 관리자는 유저 정보 탐색 가능한 추가 UI 제공

### 벤치마킹
- MacBook Air M1에서 처리 가능한 최대 인원을 벤치마킹으로 측정
