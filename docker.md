# VPS installation (Docker)

- if no docker then install it

```sh
sudo apt update
sudo apt install -y ca-certificates curl
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
sudo tee /etc/apt/sources.list.d/docker.sources >/dev/null <<EOF_DOCKER
Types: deb
URIs: https://download.docker.com/linux/ubuntu
Suites: $(. /etc/os-release && echo "${UBUNTU_CODENAME:-$VERSION_CODENAME}")
Components: stable
Architectures: $(dpkg --print-architecture)
Signed-By: /etc/apt/keyrings/docker.asc
EOF_DOCKER
sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo systemctl enable --now docker
sudo docker compose version
```

- Let's start the project installation

```sh
sudo mkdir -p /var/www/lifelog
sudo chown "$(id -u):$(id -g)" /var/www/lifelog

cd /var/www/lifelog
```

- Download the production Compose file

```sh
curl -fL https://raw.githubusercontent.com/mskian/lifelog/main/compose.ghcr.yaml \
  -o compose.yaml
```

- Create the data directory

```sh
sudo install -d -m 700 -o 1000 -g 1000 data
```

- Generate secrets for a fresh installation

```sh
sudo docker run --rm \
  --network none \
  --user "$(id -u):$(id -g)" \
  -v "$PWD:/work" \
  -w /work \
  ghcr.io/mskian/lifelog:latest \
  node /var/www/lifelog/cli/setup.mjs
```

- Edit `.env`

```sh
nano .env
```

- update `.env` permission

```sh
sudo chmod 600 /var/www/lifelog/.env
```

- For Cloudflare Tunnel, configure

```sh
ORIGIN=https://lifelog.example.com
PORT=4827
PROXY_MODE=cloudflare
TZ=Asia/Kolkata
```

> **Use your actual domain and preserve all generated secrets.**

- Start LifeLog

```sh
sudo docker compose pull
sudo docker compose up -d --wait
sudo docker compose ps
```

- After owner registration, remove `SETUP_KEY` from `.env` file and recreate the container

```sh
sudo chown -R 1000:1000 /var/www/lifelog
sudo docker compose up -d --force-recreate --wait
```

- Future VPS updates

```sh
cd /var/www/lifelog

sudo docker compose pull
sudo docker compose up -d --wait
```

- Clean up command after setup or update


```sh
docker builder prune -f
```

### LifeLog CLI

- Run from /var/www/lifelog while the service is running

```sh
# Help
sudo docker compose exec lifelog node cli/index.mjs

# Owner status, total entries and public entries
sudo docker compose exec lifelog node cli/index.mjs status

# Interactive password reset. Signs out every session.
sudo docker compose exec lifelog node cli/index.mjs reset-password
```
### Manage the service

- Pick individual commands as needed

```sh
cd /var/www/lifelog

# Status and image
sudo docker compose ps -a
sudo docker compose images
sudo docker compose config --images

# Recent logs or live logs. Ctrl+C exits live view.
sudo docker compose logs --tail=100 lifelog
sudo docker compose logs -f --tail=50 lifelog

# Memory, CPU, disk and process usage
sudo docker stats --no-stream "$(sudo docker compose ps -q lifelog)"
sudo docker system df
sudo du -sh data
sudo docker compose top

# Health and restart count
sudo docker inspect --format '{{.State.Health.Status}} restarts={{.RestartCount}} oom={{.State.OOMKilled}}' "$(sudo docker compose ps -aq lifelog)"

# Open an Alpine shell. Type exit to leave.
sudo docker compose exec lifelog sh
```

### Backup

- Run before updating. This stops writes, saves the current image reference, archives SQLite, settings and Compose, then restarts the service. Keep the archive encrypted off-site. It contains your secrets.

```sh
(
set -eu
cd /var/www/lifelog
sudo install -d -m 700 /var/backups/lifelog
archive="/var/backups/lifelog/lifelog-$(date +%Y%m%d-%H%M%S).tar.gz"
id=$(sudo docker compose ps -q lifelog)
image=$(sudo docker inspect -f '{{.Image}}' "$id")
sudo docker image inspect -f '{{json .RepoDigests}}' "$image" | sudo tee "$archive.digests"
sudo docker compose stop
trap 'sudo docker compose start' EXIT
sudo tar -czf "$archive" data .env compose.yaml
sudo chmod 600 "$archive"
sudo tar -tzf "$archive" >/dev/null
echo "Verified archive $archive"
)
```

