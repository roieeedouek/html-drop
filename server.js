require('dotenv').config();
const express = require('express');
const multer = require('multer');
const axios = require('axios');
const path = require('path');

const app = express();
app.use(express.json());
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

app.use(express.static('public'));

function slugify(name) {
  return name
    .toLowerCase()
    .replace(/\.html?$/, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function ghConfig() {
  const { GITHUB_TOKEN, GITHUB_OWNER, GITHUB_REPO, GITHUB_BRANCH = 'main', PAGES_BASE_URL } = process.env;
  const base = (PAGES_BASE_URL || `https://${GITHUB_OWNER}.github.io/${GITHUB_REPO}`).replace(/\/+$/, '');
  const headers = {
    Authorization: `token ${GITHUB_TOKEN}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  const apiRoot = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents`;
  return { GITHUB_TOKEN, GITHUB_OWNER, GITHUB_REPO, GITHUB_BRANCH, base, headers, apiRoot };
}

function checkConfig(res) {
  const { GITHUB_TOKEN, GITHUB_OWNER, GITHUB_REPO } = process.env;
  if (!GITHUB_TOKEN || !GITHUB_OWNER || !GITHUB_REPO) {
    res.status(500).json({ error: 'Server not configured — check .env file' });
    return false;
  }
  return true;
}

// Upload & deploy
app.post('/upload', upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
  if (!checkConfig(res)) return;

  const { headers, apiRoot, GITHUB_BRANCH, base } = ghConfig();
  const rawName = req.body.name?.trim() || path.basename(req.file.originalname);
  const slug = slugify(rawName) || 'page';
  const filePath = `${slug}.html`;
  const content = req.file.buffer.toString('base64');
  const apiUrl = `${apiRoot}/${filePath}`;

  let sha;
  try {
    const existing = await axios.get(apiUrl, { headers });
    sha = existing.data.sha;
  } catch (_) { /* new file */ }

  try {
    await axios.put(apiUrl, {
      message: `deploy ${filePath} via html-drop`,
      content,
      branch: GITHUB_BRANCH,
      ...(sha ? { sha } : {}),
    }, { headers });
  } catch (err) {
    const msg = err.response?.data?.message || err.message;
    return res.status(500).json({ error: `GitHub API error: ${msg}` });
  }

  res.json({ url: `${base}/${filePath}`, slug });
});

// List deployed pages
app.get('/pages', async (_req, res) => {
  if (!checkConfig(res)) return;
  const { headers, apiRoot, GITHUB_BRANCH, base } = ghConfig();

  try {
    const response = await axios.get(apiRoot, { headers, params: { ref: GITHUB_BRANCH } });
    const pages = response.data
      .filter(f => f.type === 'file' && /\.html?$/.test(f.name))
      .map(f => ({ name: f.name, sha: f.sha, url: `${base}/${f.name}` }));
    res.json(pages);
  } catch (err) {
    if (err.response?.status === 404) return res.json([]); // empty repo
    res.status(500).json({ error: err.response?.data?.message || err.message });
  }
});

// Delete a page
app.delete('/pages/:filename', async (req, res) => {
  if (!checkConfig(res)) return;
  const { headers, apiRoot, GITHUB_BRANCH } = ghConfig();
  const filename = req.params.filename;
  const apiUrl = `${apiRoot}/${filename}`;

  try {
    const info = await axios.get(apiUrl, { headers });
    await axios.delete(apiUrl, {
      data: { message: `delete ${filename} via html-drop`, sha: info.data.sha, branch: GITHUB_BRANCH },
      headers,
    });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.response?.data?.message || err.message });
  }
});

// Rename a page (copy content to new name, delete old)
app.post('/pages/:filename/rename', async (req, res) => {
  if (!checkConfig(res)) return;
  const { headers, apiRoot, GITHUB_BRANCH, base } = ghConfig();
  const oldName = req.params.filename;
  const newSlug = slugify(req.body.newName || '');
  if (!newSlug) return res.status(400).json({ error: 'Invalid new name' });
  const newName = `${newSlug}.html`;
  if (newName === oldName) return res.status(400).json({ error: 'Name is the same' });

  try {
    // Fetch old file
    const oldInfo = await axios.get(`${apiRoot}/${oldName}`, { headers });
    const { content, sha: oldSha } = oldInfo.data;

    // Check if target already exists
    let newSha;
    try {
      const existing = await axios.get(`${apiRoot}/${newName}`, { headers });
      newSha = existing.data.sha;
    } catch (_) { /* doesn't exist yet, good */ }

    // Create/update new file
    await axios.put(`${apiRoot}/${newName}`, {
      message: `rename ${oldName} → ${newName} via html-drop`,
      content,
      branch: GITHUB_BRANCH,
      ...(newSha ? { sha: newSha } : {}),
    }, { headers });

    // Delete old file
    await axios.delete(`${apiRoot}/${oldName}`, {
      data: { message: `delete ${oldName} (renamed) via html-drop`, sha: oldSha, branch: GITHUB_BRANCH },
      headers,
    });

    res.json({ url: `${base}/${newName}`, name: newName });
  } catch (err) {
    res.status(500).json({ error: err.response?.data?.message || err.message });
  }
});

app.get('/config-check', (_req, res) => {
  const { GITHUB_TOKEN, GITHUB_OWNER, GITHUB_REPO } = process.env;
  res.json({ configured: !!(GITHUB_TOKEN && GITHUB_OWNER && GITHUB_REPO) });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`html-drop → http://localhost:${PORT}`));
