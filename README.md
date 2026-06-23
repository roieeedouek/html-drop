# html-drop

A minimal self-hosted tool to drag-and-drop HTML pages directly to GitHub Pages — no CLI, no build step, no fuss.

Drop a file → give it a name → it's live on the internet in ~30 seconds.

## How it works

1. You run this app locally (or on a server)
2. Drag any `.html` file onto the UI
3. The backend pushes it to a GitHub repository via the GitHub API
4. GitHub Pages serves it automatically at your configured URL

## Run with Docker (quickest)

The official image is published to GitHub Container Registry:

```bash
docker run -p 3000:3000 \
  -e GITHUB_TOKEN=ghp_yourTokenHere \
  -e GITHUB_OWNER=your-github-username \
  -e GITHUB_REPO=pages \
  -e GITHUB_BRANCH=main \
  -e PAGES_BASE_URL=https://your-github-username.github.io/pages \
  ghcr.io/roieeedouek/html-drop:latest
```

Open **http://localhost:3000** — that's it.

Or with a `.env` file:

```bash
docker run -p 3000:3000 --env-file .env ghcr.io/roieeedouek/html-drop:latest
```

Or with Docker Compose — create a `compose.yml`:

```yaml
services:
  html-drop:
    image: ghcr.io/roieeedouek/html-drop:latest
    ports:
      - "3000:3000"
    env_file: .env
    restart: unless-stopped
```

```bash
docker compose up -d
```

---

## Setup (run from source)

### 1. Create a target GitHub repo

Create a repo (e.g. `pages`) and enable GitHub Pages:  
**Settings → Pages → Source: Deploy from branch → `main` / root**

### 2. Get a GitHub token

Go to **github.com/settings/tokens** → Generate new token (classic)  
Scopes needed: `repo`

### 3. Configure

```bash
cp .env.example .env
```

Edit `.env`:

```env
GITHUB_TOKEN=ghp_yourTokenHere
GITHUB_OWNER=your-github-username
GITHUB_REPO=pages
GITHUB_BRANCH=main
PAGES_BASE_URL=https://your-github-username.github.io/pages
PORT=3000
```

### 4. Install & run

```bash
npm install
npm start
```

Open **http://localhost:3000**

## Usage

1. Drag an `.html` file onto the drop zone (or click to browse)
2. The page name auto-fills from the filename — edit it if you want a different URL slug
3. Click **Deploy to GitHub Pages**
4. Copy the live link that appears — it'll be active within ~30 seconds

## Updating a page

Just drop a new file with the same name. The app detects the existing file and updates it in place (GitHub API requires the SHA for updates — this is handled automatically).

## Project structure

```
html-drop/
├── Dockerfile
├── server.js          # Express server + GitHub API integration
├── public/
│   └── index.html     # Drag-and-drop UI (single file, no build)
├── .env.example       # Config template
└── package.json
```

## Tech

- **Backend:** Node.js + Express + multer
- **GitHub integration:** GitHub Contents API (`PUT /repos/{owner}/{repo}/contents/{path}`)
- **Frontend:** Vanilla HTML/CSS/JS — no framework, no bundler
