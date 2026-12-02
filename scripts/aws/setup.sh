#!/usr/bin/env bash
# 一次性建立 AWS 資源並啟動 EC2（重複執行是安全的，已存在的資源會沿用）
#   SITE_PASSWORD=隊友登入用的密碼 scripts/aws/setup.sh
# 需要先設定 aws profile（預設 hackathon）
set -euo pipefail
cd "$(dirname "$0")/../.."
export AWS_PROFILE=${AWS_PROFILE:-hackathon} AWS_REGION=${AWS_REGION:-us-east-1} AWS_PAGER=""
: "${SITE_PASSWORD:?請先設定 SITE_PASSWORD，例如 SITE_PASSWORD=xxxx scripts/aws/setup.sh}"
MODEL=${BEDROCK_MODEL:-us.anthropic.claude-sonnet-5-5}
INSTANCE_TYPE=${INSTANCE_TYPE:-t3.small}
NAME=anxin-bank
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
BUCKET=${NAME}-deploy-${ACCOUNT}
ROLE=${NAME}-ec2

echo "▶ 1/5 S3 bucket：${BUCKET}"
if ! aws s3api head-bucket --bucket "$BUCKET" 2>/dev/null; then
  aws s3api create-bucket --bucket "$BUCKET" >/dev/null
  aws s3api put-public-access-block --bucket "$BUCKET" \
    --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
fi

echo "▶ 2/5 IAM 角色：${ROLE}（讓主機呼叫 Bedrock、讀取部署檔、接受 SSM 指令）"
if ! aws iam get-role --role-name "$ROLE" >/dev/null 2>&1; then
  aws iam create-role --role-name "$ROLE" >/dev/null --assume-role-policy-document \
    '{"Version":"2012-10-17","Statement":[{"Effect":"Allow","Principal":{"Service":"ec2.amazonaws.com"},"Action":"sts:AssumeRole"}]}'
  aws iam attach-role-policy --role-name "$ROLE" --policy-arn arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore
fi
aws iam put-role-policy --role-name "$ROLE" --policy-name app --policy-document "{
  \"Version\": \"2012-10-17\",
  \"Statement\": [
    {\"Effect\": \"Allow\", \"Action\": [\"bedrock:InvokeModel\", \"bedrock:InvokeModelWithResponseStream\"], \"Resource\": \"*\"},
    {\"Effect\": \"Allow\", \"Action\": \"s3:GetObject\", \"Resource\": \"arn:aws:s3:::${BUCKET}/*\"}
  ]
}"
if ! aws iam get-instance-profile --instance-profile-name "$ROLE" >/dev/null 2>&1; then
  aws iam create-instance-profile --instance-profile-name "$ROLE" >/dev/null
  aws iam add-role-to-instance-profile --instance-profile-name "$ROLE" --role-name "$ROLE"
  echo "  等待 IAM 生效…"; sleep 15
fi

echo "▶ 3/5 防火牆（security group）：開放 HTTP 80"
VPC=$(aws ec2 describe-vpcs --filters Name=is-default,Values=true --query 'Vpcs[0].VpcId' --output text)
SG=$(aws ec2 describe-security-groups --filters Name=group-name,Values=${NAME}-web Name=vpc-id,Values="$VPC" --query 'SecurityGroups[0].GroupId' --output text)
if [ "$SG" = "None" ]; then
  SG=$(aws ec2 create-security-group --group-name ${NAME}-web --description "anxin bank demo web" --vpc-id "$VPC" --query GroupId --output text)
  aws ec2 authorize-security-group-ingress --group-id "$SG" --protocol tcp --port 80 --cidr 0.0.0.0/0 >/dev/null
fi

echo "▶ 4/5 打包並上傳程式碼"
scripts/aws/package.sh

echo "▶ 5/5 EC2 主機"
EXISTING=$(aws ec2 describe-instances --filters Name=tag:Name,Values=$NAME Name=instance-state-name,Values=pending,running \
  --query 'Reservations[0].Instances[0].InstanceId' --output text)
if [ "$EXISTING" != "None" ]; then
  echo "  主機已存在（${EXISTING}），改用 scripts/aws/deploy.sh 更新程式"
  INSTANCE=$EXISTING
else
  AMI=$(aws ssm get-parameter --name /aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-x86_64 --query Parameter.Value --output text)
  USER_DATA=$(mktemp)
  # 密碼不能含 | 或 &（sed 分隔字元）
  sed -e "s|__BUCKET__|${BUCKET}|g" -e "s|__MODEL__|${MODEL}|g" -e "s|__REGION__|${AWS_REGION}|g" \
      -e "s|__SITE_PASSWORD__|${SITE_PASSWORD}|g" scripts/aws/user-data.sh > "$USER_DATA"
  INSTANCE=$(aws ec2 run-instances --image-id "$AMI" --instance-type "$INSTANCE_TYPE" \
    --iam-instance-profile Name="$ROLE" --security-group-ids "$SG" \
    --user-data "file://${USER_DATA}" \
    --metadata-options HttpTokens=required \
    --block-device-mappings 'DeviceName=/dev/xvda,Ebs={VolumeSize=20,VolumeType=gp3}' \
    --tag-specifications "ResourceType=instance,Tags=[{Key=Name,Value=${NAME}}]" \
    --query 'Instances[0].InstanceId' --output text)
  rm -f "$USER_DATA"
  echo "  已建立 ${INSTANCE}，等待開機…"
  aws ec2 wait instance-running --instance-ids "$INSTANCE"
fi

IP=$(aws ec2 describe-instances --instance-ids "$INSTANCE" --query 'Reservations[0].Instances[0].PublicIpAddress' --output text)
echo
echo "✅ 主機 ${INSTANCE}：http://${IP}"
echo "   第一次開機要安裝 Node 並 build，約 5–8 分鐘後才能連線。"
