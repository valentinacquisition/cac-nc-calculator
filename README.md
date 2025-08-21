# Calculateur CAC NC – Abonnement e‑commerce

Standalone web app (React + Vite + Recharts) pour calculer CAC NC, LTV (marge), payback et CAC cible.

## Démarrage local
```bash
npm i
npm run dev
```

## Build de production
```bash
npm run build
npm run preview
```

## Déploiement (Vercel – recommandé)
1. Crée un repository GitHub et pousse ce dossier.
2. Va sur vercel.com → Add New Project → Import depuis GitHub → Framework: **Vite** (auto).
3. Build command: `npm run build` | Output dir: `dist/` (auto).
4. Déploie. L'URL obtenue est partageable à tes clients.

### Alternative Netlify
1. `npm run build`
2. Va sur app.netlify.com → Sites → **Drag & drop** le dossier `dist`.

## Personnalisation
- Le fichier principal est `src/App.jsx`.
- Le style basique est dans `src/styles.css`.
