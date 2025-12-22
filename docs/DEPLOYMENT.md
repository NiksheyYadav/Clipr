# Clipr VPS Deployment Guide

## Quick Deploy (One Command)

SSH into your Hostinger KVM and run:

```bash
curl -sSL https://raw.githubusercontent.com/NiksheyYadav/Clipr/main/deploy.sh | sudo bash
```

Or with custom port:
```bash
curl -sSL https://raw.githubusercontent.com/NiksheyYadav/Clipr/main/deploy.sh | sudo bash -s 8080
```

## What the script does

1. ✅ Updates system packages
2. ✅ Installs Python, FFmpeg, Git
3. ✅ Clones Clipr repository
4. ✅ Creates virtual environment
5. ✅ Installs dependencies
6. ✅ Sets up Gunicorn (production server)
7. ✅ Creates systemd service (auto-restart)
8. ✅ Starts Clipr on port 80

## Manual Deployment

### Step 1: SSH into your VPS
```bash
ssh root@YOUR_VPS_IP
```

### Step 2: Install dependencies
```bash
apt update && apt upgrade -y
apt install python3 python3-pip python3-venv ffmpeg git -y
```

### Step 3: Clone and setup
```bash
git clone https://github.com/NiksheyYadav/Clipr.git /opt/clipr
cd /opt/clipr
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt gunicorn
```

### Step 4: Run
```bash
gunicorn -w 4 -b 0.0.0.0:80 app:app
```

## Add HTTPS (Optional)

```bash
apt install nginx certbot python3-certbot-nginx -y
certbot --nginx -d clipr.yourdomain.com
```

## Useful Commands

| Command | Description |
|---------|-------------|
| `systemctl status clipr` | Check status |
| `systemctl restart clipr` | Restart |
| `systemctl stop clipr` | Stop |
| `journalctl -u clipr -f` | View logs |

## Firewall (if needed)

```bash
ufw allow 80
ufw allow 443
ufw enable
```
