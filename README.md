# Module 04 — Docker & Containerization

**Student:** Ayush Gupta  
**Internship:** Codomax Digital Solutions  
**Module dates:** 06 November 2026 – 10 November 2026  
**Level:** High

## Project: Dockerized Task Board

This project turns a small task-list web application into a containerized service. The Node.js application stores tasks in a JSON file on a named Docker volume. An Nginx container acts as a reverse proxy. Docker Compose connects the services using a private bridge network and exposes the website on the local machine.

> **Honest progress note:** The source code and Docker configuration are prepared in this repository. The practical module is complete only after you run the Docker commands on your own machine, verify the application, test persistence, and add your own screenshots/results. Do not mark tests as passed before you perform them.

## Module objectives mapped to this project

1. **Containers vs VMs, Docker architecture, images, containers, and Dockerfile optimization:** see `docs/01-containers-vs-vms.md` and `docs/05-dockerfile-optimization.md`.
2. **Docker commands, networking, volumes, persistent data, environment variables, and Compose:** see `docs/02-docker-commands.md`, `docs/03-networking-volumes-env.md`, and `compose.yaml`.
3. **Containerize a web application:** source code → Dockerfile → image → container → Docker Compose → running application. Follow `docs/04-compose-runbook.md`.

## Architecture

```mermaid
flowchart LR
    Browser[Browser on host\n127.0.0.1:8080] -->|HTTP| Proxy[Nginx reverse proxy\ncontainer]
    Proxy -->|private bridge network| App[Node.js Task Board\ncontainer]
    App -->|read/write| Volume[(Named volume\ntask_data)]
    Proxy --- FrontNet[Frontend bridge network]
    App --- BackNet[Internal backend network]
```

- **Nginx** is the only service published to the host, bound to `127.0.0.1` by default.
- **App** is not published directly; Nginx reaches it using the Compose service name `app`.
- **Named volume** `task_data` keeps task data when containers are replaced.
- **Environment variables** configure the application name, mode, port and data-file path.
- The app container runs as a non-root user, drops Linux capabilities, and uses a read-only root filesystem with a writable data volume and temporary filesystem.

## Requirements

- Windows 10/11 with WSL 2 enabled and Docker Desktop, or another supported Docker Engine installation.
- Docker Engine and Docker Compose v2 (`docker compose` command).
- A browser.

Check that Docker is ready:

```bash
docker --version
docker compose version
docker info
```

## Run the project

1. Extract this repository to a local folder.
2. Copy `.env.example` to `.env` (the defaults are suitable for a local demo).
3. From the project root, run:

```bash
docker compose config
docker compose up --build -d
docker compose ps
```

4. Open **http://127.0.0.1:8080** in your browser.
5. Add a task, refresh the page, then test persistence by running:

```bash
docker compose down
docker compose up -d
docker compose ps
```

The task should still be present because `docker compose down` does not remove the named volume. **Do not use `docker compose down -v` while you want to keep the saved tasks**; `-v` removes the Compose-managed named volumes.

Useful commands:

```bash
docker compose logs -f
docker compose logs -f app
docker compose exec app sh
docker image ls
docker volume ls
docker network ls
docker compose down
```

See `docs/04-compose-runbook.md` for detailed steps, validation and troubleshooting.

## Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `APP_NAME` | `Codomax Docker Task Board` | Name shown in the browser UI/API |
| `APP_ENV` | `development` | Environment label returned by the health endpoint |
| `HOST_PORT` | `8080` | Host port used by Nginx |
| `HOST_BIND_IP` | `127.0.0.1` | Host interface Nginx binds to |

`PORT` and `DATA_FILE` are set inside the app container by `compose.yaml`. Do not commit `.env` files containing real credentials. This project needs no API keys or external service credentials for its local demo.

## Evidence to add

Add your own screenshots and actual command output to `evidence/`. Suggested evidence is listed in `evidence/README.md`. Do not upload secrets or private keys.

## Deliverables for Codomax

- **GitHub repository:** create a public repository named `codomax-module-04-docker-containerization` and upload the contents of this folder.
- **Live application:** for this Docker module, demonstrate the running app locally at `http://127.0.0.1:8080`. If Codomax specifically requires a public website URL, deploy to a Docker-compatible host only after checking its pricing and availability; a localhost URL is not publicly accessible.
- **LinkedIn post:** use `LINKEDIN-POST-DRAFT.md` after completing the practical tasks and add the public GitHub URL. Only include a public live URL if you actually deploy one.

## Learning outcomes

At the end, write your own brief reflection on images vs containers, Dockerfile layers, Compose services/networking, and how the named volume preserves task data. Base your reflection on the tests you actually completed.
