#!/bin/bash

# ╔═══════════════════════════════════════════════════╗
# ║           CLIPR - VPS Deployment Script           ║
# ║          Grab any video. Instantly.               ║
# ╠═══════════════════════════════════════════════════╣
# ║  Run: curl -sSL URL | bash                        ║
# ║  Or:  bash deploy.sh                              ║
# ╚═══════════════════════════════════════════════════╝

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
CYAN='\033[0;36m'
NC='\033[0m'

print_step() {
    echo -e "${CYAN}▶ $1${NC}"
}

print_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

print_error() {
    echo -e "${RED}❌ $1${NC}"
}

# Header
echo ""
echo -e "${CYAN}╔═══════════════════════════════════════════════════╗${NC}"
echo -e "${CYAN}║           ${GREEN}CLIPR - Deployment Script${CYAN}              ║${NC}"
echo -e "${CYAN}║          Grab any video. Instantly.               ║${NC}"
echo -e "${CYAN}╚═══════════════════════════════════════════════════╝${NC}"
echo ""

# Check if running as root
if [ "$EUID" -ne 0 ]; then
    print_error "Please run as root (sudo bash deploy.sh)"
    exit 1
fi

# Variables
APP_DIR="/opt/clipr"
REPO_URL="https://github.com/NiksheyYadav/Clipr.git"
PORT=${1:-80}

print_step "Updating system packages..."
apt update && apt upgrade -y

print_step "Installing dependencies..."
apt install -y python3 python3-pip python3-venv ffmpeg git curl

print_step "Cloning Clipr repository..."
if [ -d "$APP_DIR" ]; then
    print_warning "Directory exists, pulling latest..."
    cd $APP_DIR
    git pull
else
    git clone $REPO_URL $APP_DIR
    cd $APP_DIR
fi

print_step "Creating Python virtual environment..."
python3 -m venv venv
source venv/bin/activate

print_step "Installing Python dependencies..."
pip install --upgrade pip
pip install -r requirements.txt
pip install gunicorn

print_step "Creating systemd service..."
cat > /etc/systemd/system/clipr.service << EOF
[Unit]
Description=Clipr YouTube Downloader
After=network.target

[Service]
Type=simple
User=root
WorkingDirectory=$APP_DIR
Environment="PATH=$APP_DIR/venv/bin"
ExecStart=$APP_DIR/venv/bin/gunicorn --workers 4 --bind 0.0.0.0:$PORT app:app
Restart=always
RestartSec=10

[Install]
WantedBy=multi-user.target
EOF

print_step "Creating downloads directory..."
mkdir -p $APP_DIR/downloads
chmod 755 $APP_DIR/downloads

print_step "Enabling and starting Clipr service..."
systemctl daemon-reload
systemctl enable clipr
systemctl restart clipr

# Wait for service to start
sleep 3

# Check status
if systemctl is-active --quiet clipr; then
    print_success "Clipr is running!"
else
    print_error "Service failed to start. Checking logs..."
    journalctl -u clipr -n 20
    exit 1
fi

# Get IP
IP=$(curl -s ifconfig.me 2>/dev/null || hostname -I | awk '{print $1}')

# Done
echo ""
echo -e "${GREEN}╔═══════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║              DEPLOYMENT COMPLETE! 🎉              ║${NC}"
echo -e "${GREEN}╠═══════════════════════════════════════════════════╣${NC}"
echo -e "${GREEN}║  🌐 Access: http://$IP:$PORT${NC}"
echo -e "${GREEN}║  📁 App directory: $APP_DIR${NC}"
echo -e "${GREEN}║  📋 Logs: journalctl -u clipr -f${NC}"
echo -e "${GREEN}╚═══════════════════════════════════════════════════╝${NC}"
echo ""
echo -e "${CYAN}Useful commands:${NC}"
echo "  systemctl status clipr    # Check status"
echo "  systemctl restart clipr   # Restart service"
echo "  systemctl stop clipr      # Stop service"
echo "  journalctl -u clipr -f    # View live logs"
echo ""
