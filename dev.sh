#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
LOG_DIR="$ROOT_DIR/.dev-logs"
PID_DIR="$ROOT_DIR/.dev-pids"

mkdir -p "$LOG_DIR" "$PID_DIR"

# ── 색상 ──
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[0;33m'
CYAN='\033[0;36m'
NC='\033[0m'

# ── 서비스 정의 (bash 3.2 호환) ──
ALL_SERVICES="backend frontend-sveltekit frontend-vite"

get_dir() {
  case "$1" in
    backend)             echo "$ROOT_DIR/backend" ;;
    frontend-sveltekit)  echo "$ROOT_DIR/frontend-sveltekit" ;;
    frontend-vite)       echo "$ROOT_DIR/frontend-vite" ;;
    *) echo ""; return 1 ;;
  esac
}

get_cmd() {
  case "$1" in
    backend)             echo "pnpm run start:dev" ;;
    frontend-sveltekit)  echo "pnpm run dev" ;;
    frontend-vite)       echo "pnpm run dev" ;;
  esac
}

get_port() {
  case "$1" in
    backend)             echo "3000" ;;
    frontend-sveltekit)  echo "5173" ;;
    frontend-vite)       echo "5174" ;;
  esac
}

# ── 유틸 ──
pid_file()  { echo "$PID_DIR/$1.pid"; }
log_file()  { echo "$LOG_DIR/$1.log"; }

is_running() {
  local pf
  pf="$(pid_file "$1")"
  [ -f "$pf" ] && kill -0 "$(cat "$pf")" 2>/dev/null
}

# ── Docker Compose (MariaDB, Redis, coturn) ──
check_port_conflict() {
  local port="$1" service="$2"
  local owner
  owner="$(docker ps --format '{{.Names}}' --filter "publish=$port" 2>/dev/null || true)"
  if [ -n "$owner" ]; then
    # rchar 컨테이너가 아닌 다른 컨테이너가 포트를 점유하고 있으면 경고
    case "$owner" in
      rchar-*) ;;
      *)
        printf "${RED}[infra]${NC} 포트 %s 이(가) 다른 컨테이너 '%s'에 의해 점유됨\n" "$port" "$owner"
        printf "${YELLOW}[infra]${NC} 해결: docker stop %s\n" "$owner"
        exit 1
        ;;
    esac
  fi
}

start_infra() {
  # 필수 포트 충돌 검사
  check_port_conflict 3306 "MariaDB"
  check_port_conflict 6379 "Redis"

  printf "${CYAN}[infra]${NC} Docker Compose 시작...\n"
  docker compose -f "$ROOT_DIR/docker-compose.yml" up -d mariadb redis coturn
  printf "${GREEN}[infra]${NC} MariaDB / Redis / coturn 실행 중\n"
}

stop_infra() {
  printf "${CYAN}[infra]${NC} Docker Compose 중지...\n"
  docker compose -f "$ROOT_DIR/docker-compose.yml" stop mariadb redis coturn
  printf "${YELLOW}[infra]${NC} MariaDB / Redis / coturn 중지됨\n"
}

# ── 서비스 제어 ──
start_service() {
  local name="$1"

  if is_running "$name"; then
    printf "${YELLOW}[%s]${NC} 이미 실행 중 (PID %s)\n" "$name" "$(cat "$(pid_file "$name")")"
    return 0
  fi

  local dir cmd log
  dir="$(get_dir "$name")"
  cmd="$(get_cmd "$name")"
  log="$(log_file "$name")"

  printf "${CYAN}[%s]${NC} 시작 중... (로그: %s)\n" "$name" "$log"

  cd "$dir"
  $cmd < /dev/null > "$log" 2>&1 &
  local pid=$!
  disown "$pid" 2>/dev/null
  echo "$pid" > "$(pid_file "$name")"
  cd "$ROOT_DIR"

  printf "${GREEN}[%s]${NC} 시작됨 (PID %s, 포트 %s)\n" "$name" "$pid" "$(get_port "$name")"
}

stop_service() {
  local name="$1"
  local pf
  pf="$(pid_file "$name")"

  if ! is_running "$name"; then
    printf "${YELLOW}[%s]${NC} 실행 중이 아님\n" "$name"
    # 포트 점유 프로세스가 있으면 정리
    local port orphan
    port="$(get_port "$name")"
    orphan="$(lsof -ti:"$port" 2>/dev/null || true)"
    if [ -n "$orphan" ]; then
      printf "${YELLOW}[%s]${NC} 포트 %s 점유 프로세스 정리 (PID %s)\n" "$name" "$port" "$orphan"
      kill $orphan 2>/dev/null || true
    fi
    rm -f "$pf"
    return 0
  fi

  local pid
  pid="$(cat "$pf")"
  printf "${CYAN}[%s]${NC} 중지 중 (PID %s)...\n" "$name" "$pid"

  # 자식 프로세스 포함 종료
  pkill -P "$pid" 2>/dev/null || true
  kill "$pid" 2>/dev/null || true

  # 최대 5초 대기
  local i=0
  while kill -0 "$pid" 2>/dev/null && [ "$i" -lt 10 ]; do
    sleep 0.5
    i=$((i + 1))
  done

  # 아직 살아있으면 강제 종료
  if kill -0 "$pid" 2>/dev/null; then
    kill -9 "$pid" 2>/dev/null || true
  fi

  rm -f "$pf"
  printf "${GREEN}[%s]${NC} 중지됨\n" "$name"
}

# ── infra 헬스체크 ──
wait_infra() {
  # MariaDB 헬스체크
  printf "${CYAN}[infra]${NC} MariaDB 준비 대기 중...\n"
  local retries=0
  until docker compose -f "$ROOT_DIR/docker-compose.yml" exec -T mariadb healthcheck.sh --connect --innodb_initialized 2>/dev/null; do
    retries=$((retries + 1))
    if [ "$retries" -gt 30 ]; then
      printf "${RED}[infra]${NC} MariaDB 헬스체크 타임아웃\n"
      exit 1
    fi
    sleep 1
  done
  printf "${GREEN}[infra]${NC} MariaDB 준비 완료\n"

  # Redis 헬스체크
  printf "${CYAN}[infra]${NC} Redis 준비 대기 중...\n"
  retries=0
  until docker compose -f "$ROOT_DIR/docker-compose.yml" exec -T redis redis-cli -a "${REDIS_PASSWORD:-rchar_redis_password}" ping 2>/dev/null | grep -q PONG; do
    retries=$((retries + 1))
    if [ "$retries" -gt 30 ]; then
      printf "${RED}[infra]${NC} Redis 헬스체크 타임아웃\n"
      exit 1
    fi
    sleep 1
  done
  printf "${GREEN}[infra]${NC} Redis 준비 완료\n"
}

# ── 명령 핸들러 ──
do_start() {
  local targets="$*"
  if [ -z "$targets" ]; then
    targets="$ALL_SERVICES"
  fi

  start_infra
  wait_infra

  for svc in $targets; do
    start_service "$svc"
  done

  echo ""
  do_status
}

do_stop() {
  local targets="$*"
  if [ -z "$targets" ]; then
    targets="$ALL_SERVICES"
  fi

  for svc in $targets; do
    stop_service "$svc"
  done

  # 모든 서비스가 중지되면 infra도 중지
  local any_running=false
  for svc in $ALL_SERVICES; do
    if is_running "$svc"; then
      any_running=true
      break
    fi
  done

  if [ "$any_running" = false ]; then
    stop_infra
  fi
}

do_restart() {
  local targets="$*"
  if [ -z "$targets" ]; then
    targets="$ALL_SERVICES"
  fi

  for svc in $targets; do
    stop_service "$svc"
  done

  # 전체 재시작이면 infra도 재시작
  if [ "$targets" = "$ALL_SERVICES" ]; then
    start_infra
    wait_infra
  fi

  for svc in $targets; do
    start_service "$svc"
  done

  echo ""
  do_status
}

do_status() {
  printf "${CYAN}── 서비스 상태 ──${NC}\n"
  for svc in $ALL_SERVICES; do
    local port
    port="$(get_port "$svc")"
    if is_running "$svc"; then
      local pid
      pid="$(cat "$(pid_file "$svc")")"
      printf "  ${GREEN}●${NC} %-22s PID=%-8s 포트=%s\n" "$svc" "$pid" "$port"
    else
      printf "  ${RED}●${NC} %-22s 중지됨       포트=%s\n" "$svc" "$port"
    fi
  done

  printf "\n${CYAN}── 인프라 (Docker) ──${NC}\n"
  for c in rchar-mariadb rchar-redis rchar-coturn; do
    local status
    status="$(docker inspect -f '{{.State.Status}}' "$c" 2>/dev/null || echo "not found")"
    if [ "$status" = "running" ]; then
      printf "  ${GREEN}●${NC} %-22s %s\n" "$c" "$status"
    else
      printf "  ${RED}●${NC} %-22s %s\n" "$c" "$status"
    fi
  done
}

do_logs() {
  local name="${1:-}"
  if [ -z "$name" ]; then
    echo "사용법: $0 logs <서비스명>"
    echo "서비스: $ALL_SERVICES"
    exit 1
  fi
  local log
  log="$(log_file "$name")"
  if [ -f "$log" ]; then
    tail -f "$log"
  else
    printf "${RED}[%s]${NC} 로그 파일이 없습니다: %s\n" "$name" "$log"
    exit 1
  fi
}

# ── 사용법 ──
usage() {
  cat <<EOF
사용법: $0 <명령> [서비스...]

명령:
  start   [서비스...]   서비스 시작 (기본: 전체)
  stop    [서비스...]   서비스 중지 (기본: 전체)
  restart [서비스...]   서비스 재시작 (기본: 전체)
  status                상태 확인
  logs    <서비스>      로그 실시간 확인

서비스: backend, frontend-sveltekit, frontend-vite

예시:
  $0 start                          # 전체 시작
  $0 start backend                  # 백엔드만 시작
  $0 restart frontend-vite          # Vite 프론트만 재시작
  $0 stop backend frontend-vite     # 백엔드 + Vite 프론트 중지
  $0 logs backend                   # 백엔드 로그 확인
EOF
  exit 1
}

# ── 메인 ──
COMMAND="${1:-}"
shift || true

case "$COMMAND" in
  start)   do_start "$@" ;;
  stop)    do_stop "$@" ;;
  restart) do_restart "$@" ;;
  status)  do_status ;;
  logs)    do_logs "$@" ;;
  *)       usage ;;
esac
