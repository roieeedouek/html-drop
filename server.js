require('dotenv').config();
const express = require('express');
const multer = require('multer');
const axios = require('axios');
const path = require('path');

const app = express();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

app.use(express.static('public'));

function slugify(name) {
  return name
    .toLowerCase()
    .replace(/\.html?$/, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

app.post('/upload', upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

  const { GITHUB_TOKEN, GITHUB_OWNER, GITHUB_REPO, GITHUB_BRANCH = 'main', PAGES_BASE_URL } = process.env;
  if (!GITHUB_TOKEN || !GITHUB_OWNER || !GITHUB_REPO) {
    return res.status(500).json({ error: 'Server not configured — check .env file' });
  }

  const rawName = req.body.name?.trim() || path.basename(req.file.originalname);
  const slug = slugify(rawName) || 'page';
  const filePath = `${slug}.html`;
  const content = req.file.buffer.toString('base64');

  const apiBase = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${filePath}`;
  const headers = {
    Authorization: `token ${GITHUB_TOKEN}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };

  let sha;
  try {
    const existing = await axios.get(apiBase, { headers });
    sha = existing.data.sha;
  } catch (_) { /* new file */ }

  try {
    await axios.put(apiBase, {
      message: `deploy ${filePath} via html-drop`,
      content,
      branch: GITHUB_BRANCH,
      ...(sha ? { sha } : {}),
    }, { headers });
  } catch (err) {
    const msg = err.response?.data?.message || err.message;
    return res.status(500).json({ error: `GitHub API error: ${msg}` });
  }

  const base = PAGES_BASE_URL || `https://${GITHUB_OWNER}.github.io/${GITHUB_REPO}`;
  res.json({ url: `${base}/${filePath}`, slug });
});

app.get('/config-check', (_req, res) => {
  const { GITHUB_TOKEN, GITHUB_OWNER, GITHUB_REPO } = process.env;
  res.json({ configured: !!(GITHUB_TOKEN && GITHUB_OWNER && GITHUB_REPO) });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`html-drop → http://localhost:${PORT}`));
