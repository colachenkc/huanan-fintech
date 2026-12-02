#!/usr/bin/env bash
# 更新已部署的程式：打包上傳 → 請主機重新 build 並重啟（透過 SSM，不需要 SSH）
#   scripts/aws/deploy.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
export AWS_PROFILE=${AWS_PROFILE:-hackathon} AWS_REGION=${AWS_REGION:-us-east-1} AWS_PAGER=""

scripts/aws/package.sh

INSTANCE=$(aws ec2 describe-instances --filters Name=tag:Name,Values=anxin-bank Name=instance-state-name,Values=running \
  --query 'Reservations[0].Instances[0].InstanceId' --output text)
[ "$INSTANCE" = "None" ] && { echo "找不到執行中的主機，請先跑 scripts/aws/setup.sh"; exit 1; }

CMD=$(aws ssm send-command --instance-ids "$INSTANCE" --document-name AWS-RunShellScript \
  --parameters 'commands=["/usr/local/bin/anxin-deploy"]' --timeout-seconds 900 \
  --query Command.CommandId --output text)
echo "主機正在 build（約 2–4 分鐘）…"
while true; do
  STATUS=$(aws ssm get-command-invocation --command-id "$CMD" --instance-id "$INSTANCE" --query Status --output text 2>/dev/null || echo Pending)
  case "$STATUS" in Pending|InProgress|Delayed) sleep 10 ;; *) break ;; esac
done
aws ssm get-command-invocation --command-id "$CMD" --instance-id "$INSTANCE" --query StandardOutputContent --output text | tail -5
if [ "$STATUS" != "Success" ]; then
  echo "❌ 部署失敗（${STATUS}）："
  aws ssm get-command-invocation --command-id "$CMD" --instance-id "$INSTANCE" --query StandardErrorContent --output text | tail -30
  exit 1
fi
IP=$(aws ec2 describe-instances --instance-ids "$INSTANCE" --query 'Reservations[0].Instances[0].PublicIpAddress' --output text)
echo "✅ 已更新：http://${IP}"
