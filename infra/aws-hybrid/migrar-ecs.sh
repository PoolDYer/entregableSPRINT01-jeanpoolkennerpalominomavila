#!/usr/bin/env bash
set -euo pipefail
: "${ECS_CLUSTER:?}" "${ECS_TASK:?}" "${ECS_NETWORK:?}"

respuesta=$(aws ecs run-task --cluster "$ECS_CLUSTER" --task-definition "$ECS_TASK" \
  --launch-type FARGATE --network-configuration "$ECS_NETWORK" --output json)
tarea=$(jq -er 'select(.failures | length == 0) | .tasks[0].taskArn' <<< "$respuesta")
aws ecs wait tasks-stopped --cluster "$ECS_CLUSTER" --tasks "$tarea"
codigo=$(aws ecs describe-tasks --cluster "$ECS_CLUSTER" --tasks "$tarea" \
  --query 'tasks[0].containers[?name==`migrations`].exitCode | [0]' --output text)
if [[ "$codigo" != 0 ]]; then
  motivo=$(aws ecs describe-tasks --cluster "$ECS_CLUSTER" --tasks "$tarea" \
    --query 'tasks[0].stoppedReason' --output text)
  printf 'Falló la tarea de migración %s (salida %s): %s\n' "$tarea" "$codigo" "$motivo" >&2
  exit 1
fi
