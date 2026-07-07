# Schedulefile Backend

Express.js API for the Security Schedule & Metrics app.

## Deployment Steps

### 1. Push to GitHub

```bash
cd C:\Users\mshak\schedulefile-backend
git init
git add .
git commit -m "Initial backend setup"
git branch -M main
git remote add origin https://github.com/mshakeys/schedulefile-backend.git
git push -u origin main
```

### 2. Deploy on Render

1. Go to https://render.com and log in
2. Click "New +" → "Web Service"
3. Select "Deploy an existing GitHub repository"
4. Search for "schedulefile-backend" and connect
5. Render will auto-detect `render.yaml`
6. Under "Environment Variables", set `APP_PASSWORD` to `Vacation1`
7. Click "Create Web Service"

Render will automatically provision PostgreSQL and deploy the API.

**Your backend URL will be:** `https://schedulefile-backend-XXXX.onrender.com`

### 3. Deploy Frontend on Netlify

1. Use the modified `index.html` from this backend repo
2. Go to https://netlify.com and log in
3. Click "Add new site" → "Deploy manually"
4. Drag & drop the `index.html` file
5. Netlify will assign a URL like `schedulefile-XXXX.netlify.app`

### 4. Configure DNS on Namecheap

1. Go to Namecheap dashboard → your domain `schedulefile.com`
2. Go to "Advanced DNS"
3. Add a CNAME record:
   - **Type:** CNAME
   - **Host:** @ (or leave blank for root)
   - **Value:** your-netlify-site.netlify.app
   - **TTL:** 30 min (automatic)
4. Click "Save Changes"
5. Wait 5-10 minutes for DNS to propagate

Now `schedulefile.com` points to your Netlify frontend.

### 5. Update Frontend API URL

In the frontend `index.html`, change:

```javascript
const API_URL = window.location.origin.includes('localhost')
  ? 'http://localhost:3001'
  : 'https://schedulefile-backend-XXXX.onrender.com';  // ← Update this
```

Replace `schedulefile-backend-XXXX` with your actual Render URL.

## API Endpoints

All endpoints require `x-app-password` header.

- `GET /api/state` — Get full app state
- `POST /api/week` — Save week's schedule & metrics
- `DELETE /api/week/:weekKey` — Delete a week
- `POST /api/employees` — Save employee list
- `POST /api/print-pages` — Save print page layout
- `POST /api/settings` — Save app settings
- `GET /health` — Health check
