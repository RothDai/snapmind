require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Config endpoint — inyecta variables de entorno al frontend
app.get('/api/config', (req, res) => {
  res.json({
    cloudinaryCloudName:    process.env.CLOUDINARY_CLOUD_NAME || '',
    cloudinaryUploadPreset: process.env.CLOUDINARY_UPLOAD_PRESET || '',
    imaggaApiKey:           process.env.IMAGGA_API_KEY || '',
    imaggaApiSecret:        process.env.IMAGGA_API_SECRET || '',
    firebaseApiKey:         process.env.FIREBASE_API_KEY || '',
    firebaseAuthDomain:     process.env.FIREBASE_AUTH_DOMAIN || '',
    firebaseProjectId:      process.env.FIREBASE_PROJECT_ID || '',
    firebaseStorageBucket:  process.env.FIREBASE_STORAGE_BUCKET || '',
    firebaseMessagingSenderId: process.env.FIREBASE_MESSAGING_SENDER_ID || '',
    firebaseAppId:          process.env.FIREBASE_APP_ID || '',
    demoMode: !process.env.CLOUDINARY_CLOUD_NAME,
  });
});

// Proxy para Imagga (evita CORS desde el browser)
app.post('/api/analyze', async (req, res) => {
  const { imageUrl } = req.body;
  if (!imageUrl) return res.status(400).json({ error: 'imageUrl requerida' });

  const key    = process.env.IMAGGA_API_KEY;
  const secret = process.env.IMAGGA_API_SECRET;
  if (!key) return res.json({ tags: [] });

  try {
    const fetch = (await import('node-fetch')).default;
    const encoded = encodeURIComponent(imageUrl);
    const response = await fetch(
      `https://api.imagga.com/v2/tags?image_url=${encoded}&limit=10`,
      {
        headers: {
          Authorization: 'Basic ' + Buffer.from(`${key}:${secret}`).toString('base64'),
        },
      }
    );
    const data = await response.json();
    const tags = (data?.result?.tags || [])
      .filter(t => t.confidence > 25)
      .map(t => t.tag.en.toLowerCase());
    res.json({ tags });
  } catch (err) {
    console.error('Imagga error:', err.message);
    res.json({ tags: [] });
  }
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', version: '1.0.0' });
});

// Servir frontend
app.use(express.static(path.join(__dirname, 'public')));
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`\n  SnapMind corriendo en http://localhost:${PORT}`);
  console.log(`  Modo demo: ${!process.env.CLOUDINARY_CLOUD_NAME ? 'ON' : 'OFF'}\n`);
});
