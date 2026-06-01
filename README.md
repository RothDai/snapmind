# SnapMind

Álbum fotográfico inteligente con reconocimiento de objetos por IA.

## Stack
- **Backend**: Node.js + Express
- **Storage**: Cloudinary
- **IA**: Clarifai (detección de objetos/etiquetas)
- **Auth**: Firebase (Google Sign-In)
- **UI**: Vanilla JS, Syne + DM Sans, dark theme

## Inicio rápido

```bash
cp .env.example .env
# Edita .env con tus API keys
npm install
node server.js
```

Abre http://localhost:3000

## Modo Demo
Sin API keys configuradas, la app corre en modo demo con imágenes de muestra y etiquetas simuladas.

## Variables de entorno
Ver `.env.example` para la lista completa de variables requeridas.
