#!/usr/bin/env bash
# Checks a starter that `docker compose up` already started. Uses no provider credentials.
set -euo pipefail
service=$1

try() { for _ in $(seq 45); do "$@" >/dev/null 2>&1 && return 0; sleep 1; done; echo "Timed out: $*"; return 1; }
logs_have() { docker compose logs "$service" 2>&1 | grep -q "$1"; }
status() { curl -s -o /dev/null -w '%{http_code}' "$@"; }
expect() { [ "$1" = "$2" ] || { echo "$3: expected $2, got $1"; exit 1; }; }

case $service in
  livekit)
    # No LiveKit server here, so a worker that is up reports that it cannot connect yet.
    try logs_have 'registering worker\|starting worker'
    ;;
  pipecat)
    try curl -sf http://127.0.0.1:7860/status
    curl -sf http://127.0.0.1:7860/status | grep webrtc
    address=$(hostname -I | awk '{print $1}')
    if curl -s --max-time 3 "http://$address:7860/status"; then echo 'The bot must listen on localhost only'; exit 1; fi
    ;;
  twilio)
    try curl -sf http://127.0.0.1:8080/health
    expect "$(status -d CallSid=CA1 http://127.0.0.1:8080/voice)" 403 'unsigned webhook'
    good=$(printf 'https://calls.example.com/voiceCallSidCA1' | openssl dgst -sha1 -hmac offline-test -binary | base64)
    expect "$(status -H "X-Twilio-Signature: $good" -d CallSid=CA1 http://127.0.0.1:8080/voice)" 200 'signed webhook'
    expect "$(status -H "X-Twilio-Signature: $good" -d CallSid=CA2 http://127.0.0.1:8080/voice)" 403 'tampered webhook'
    ;;
  *) echo "Unknown service: $service"; exit 1 ;;
esac

container=$(docker compose ps -q "$service")
expect "$(docker inspect -f '{{.State.Running}} {{.RestartCount}}' "$container")" 'true 0' 'container state'
[ "$(docker compose exec -T "$service" id -u)" != 0 ] || { echo 'Container runs as root'; exit 1; }
echo "$service is running"
