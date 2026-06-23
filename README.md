# html-drop

A minimal self-hosted tool to drag-and-drop HTML pages directly to GitHub Pages — no CLI, no build step, no fuss.

Drop a file → give it a name → it's live on the internet in ~30 seconds.

## How it works

1. You run this app locally (or on a server)
2. Drag any `.html` file onto the UI
3. The backend pushes it to a GitHub repository via the GitHub API
4. GitHub Pages serves it automatically at your configured URL

## Setup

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
