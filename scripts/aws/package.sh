#!/usr/bin/env bash
# 打包要部署的程式碼（依 .gitignore，不含 node_modules、.next、資料庫、.env*）並上傳到 S3
set -euo pipefail
cd "$(dirname "$0")/../.."
export AWS_PROFILE=${AWS_PROFILE:-hackathon} AWS_REGION=${AWS_REGION:-us-east-1} AWS_PAGER=""

ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
BUCKET=anxin-bank-deploy-${ACCOUNT}
OUT=$(mktemp -d)/app.tgz

# 已追蹤＋尚未 commit 的檔案都包進去（不含被 .gitignore 排除的），舊版 demo 的備份不需要
git ls-files -co --exclude-standard | grep -vE '^archive/' | tar -czf "$OUT" -T -
echo "打包完成：$(du -h "$OUT" | cut -f1)"
aws s3 cp "$OUT" "s3://${BUCKET}/app.tgz" --only-show-errors
echo "已上傳到 s3://${BUCKET}/app.tgz"
