# 🚀 Production Deployment & Operations Guide

This guide describes how to deploy and operate the **Hotel Management System (HMS)** in a production hotel environment.

---

## 1. System Architecture

```
[ Clients / Tablets / PCs ]
             │ (HTTPS / 443)
             ▼
   [ Nginx Reverse Proxy ]
             │ (HTTP / 3000)
             ▼
   [ Node.js Application (PM2 Cluster) ]
             │
             ├──> [ Transactional ACID Storage Engine / WAL DB ]
             └──> [ Daily Automatic JSON/SQL Backups ]
```

---

## 2. Linux Production Setup (Ubuntu / Debian / CentOS)

### Step 1: Install Node.js
```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs
```

### Step 2: Clone and Setup Application
```bash
cd /var/www
git clone <repository-url> hotel-management-system
cd hotel-management-system
npm install --omit=dev
```

### Step 3: Configure Environment Variables
Copy `.env.example` to `.env` and configure strong secrets:
```bash
cp .env.example .env
nano .env
```
Ensure you change:
* `JWT_SECRET`: Generate a 64-character random string.
* `HOTEL_NAME`, `HOTEL_CURRENCY`, `HOTEL_TAX_RATE`.
* `PORT`: Usually 3000 behind reverse proxy.

### Step 4: Run with PM2 Process Manager
Install PM2 globally for process monitoring and automatic restarts:
```bash
sudo npm install -g pm2
pm2 start src/server.js --name "grand-peak-hms"
pm2 save
pm2 startup
```

---

## 3. Nginx Reverse Proxy & SSL Configuration

Configure an Nginx server block at `/etc/nginx/sites-available/hms.conf`:
```nginx
server {
    listen 80;
    server_name hotel.yourdomain.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name hotel.yourdomain.com;

    ssl_certificate /etc/letsencrypt/live/hotel.yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/hotel.yourdomain.com/privkey.pem;

    client_max_body_size 10M;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```
Enable the site and reload Nginx:
```bash
sudo ln -s /etc/nginx/sites-available/hms.conf /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

---

## 4. Docker Deployment

### Dockerfile
Create a `Dockerfile` in the root directory:
```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .
EXPOSE 3000
ENV NODE_ENV=production
CMD ["node", "src/server.js"]
```

### Docker Compose
Create `docker-compose.yml`:
```yaml
version: '3.8'

services:
  hotel-system:
    build: .
    restart: always
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - PORT=3000
      - JWT_SECRET=change_this_to_a_secure_random_key_in_production
      - HOTEL_NAME=Grand Peak Hotel & Suites
      - HOTEL_CURRENCY=UGX
      - HOTEL_TAX_RATE=18.0
    volumes:
      - ./data:/app/data
```
Run container:
```bash
docker compose up -d
```

---

## 5. Automated Data Backup Strategy

The transactional database files reside in `./data/database.json`. Setup a simple cron job to create daily timestamped backups:
```bash
# Add to crontab -e
0 2 * * * cp /var/www/hotel-management-system/data/database.json /var/backups/hms/db_backup_$(date +\%Y\%m\%d).json
```
For enterprise PostgreSQL deployment, execute `schema.sql` into your Postgres instance (`psql -d hotel_db -f schema.sql`).
