#!/bin/bash
# EC2 第一次開機時執行（root）：安裝 Node、建立服務、拉程式碼並啟動
# __BUCKET__、__MODEL__、__SITE_PASSWORD__、__REGION__ 由 setup.sh 代入
set -euxo pipefail

# 2GB swap：t3.small 只有 2GB 記憶體，next build 需要多一點
if [ ! -f /swapfile ]; then
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
  echo '/swapfile swap swap defaults 0 0' >> /etc/fstab
fi

# Node.js 24 LTS（內建 node:sqlite）
NODE_TAR=$(curl -fsSL https://nodejs.org/dist/latest-v24.x/SHASUMS256.txt | grep -oE 'node-v[0-9.]+-linux-x64\.tar\.xz' | head -1)
curl -fsSL "https://nodejs.org/dist/latest-v24.x/${NODE_TAR}" | tar -xJ -C /usr/local --strip-components=1
node --version

mkdir -p /var/lib/anxin
chown ec2-user:ec2-user /var/lib/anxin

# 執行環境設定（只有 root 可讀）
cat > /etc/anxin.env <<'EOF'
NODE_ENV=production
PORT=80
TZ=Asia/Taipei
LLM_PROVIDER=bedrock
BEDROCK_MODEL=__MODEL__
AWS_REGION=__REGION__
SITE_PASSWORD=__SITE_PASSWORD__
BANK_DB_PATH=/var/lib/anxin/bank.db
DEPLOY_BUCKET=__BUCKET__
EOF
chmod 600 /etc/anxin.env

# 部署指令：從 S3 拉最新程式 → 安裝 → build → 換版 → 重啟
cat > /usr/local/bin/anxin-deploy <<'EOF'
#!/bin/bash
set -euo pipefail
BUCKET=$(grep '^DEPLOY_BUCKET=' /etc/anxin.env | cut -d= -f2)
NEW=/opt/anxin.new
OLD=/opt/anxin.old
aws s3 cp "s3://${BUCKET}/app.tgz" /tmp/app.tgz --only-show-errors
rm -rf "$NEW" && mkdir -p "$NEW"
tar -xzf /tmp/app.tgz -C "$NEW"
cd "$NEW"
npm ci --no-audit --no-fund --loglevel=error
NEXT_TELEMETRY_DISABLED=1 npm run build
chown -R ec2-user:ec2-user "$NEW"
systemctl stop anxin || true
rm -rf "$OLD"
if [ -d /opt/anxin ]; then mv /opt/anxin "$OLD"; fi
mv "$NEW" /opt/anxin
systemctl start anxin
sleep 3
systemctl is-active anxin
echo "部署完成：$(date -Is)"
EOF
chmod 755 /usr/local/bin/anxin-deploy

# systemd 服務（以 ec2-user 執行，允許綁定 80 port）
cat > /etc/systemd/system/anxin.service <<'EOF'
[Unit]
Description=Anxin Bank demo (Next.js)
After=network-online.target

[Service]
User=ec2-user
WorkingDirectory=/opt/anxin
EnvironmentFile=/etc/anxin.env
Environment=NEXT_TELEMETRY_DISABLED=1
ExecStart=/usr/local/bin/node node_modules/next/dist/bin/next start
AmbientCapabilities=CAP_NET_BIND_SERVICE
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
EOF
systemctl daemon-reload
systemctl enable anxin

/usr/local/bin/anxin-deploy
