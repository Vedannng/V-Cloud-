# CloudStream
Full-stack starter for a cloud video-streaming college project.

## Included
- Responsive React/Vite dashboard with polished dark UI
- Express API, JWT login/registration, PostgreSQL schema
- Direct signed uploads to Google Cloud Storage
- Google Cloud Transcoder API job submission/status refresh
- HLS.js playback and PostgreSQL watch-history resume
- Dockerfiles for Cloud Run deployment

## Before running
Requires Node.js 20+, PostgreSQL, a Google Cloud project, and Google Cloud CLI for local ADC.
Create database `cloudstream` and run `backend/schema.sql`.
Copy `backend/.env.example` to `backend/.env` and fill in values.
Copy `frontend/.env.example` to `frontend/.env.local`.

Backend:
```bash
cd backend
npm install
npm run dev
```
Frontend in a second terminal:
```bash
cd frontend
npm install
npm run dev
```
Open the Vite URL shown (usually http://localhost:5173).

For local Google Cloud credentials run `gcloud auth application-default login`.
Enable `storage.googleapis.com` and `transcoder.googleapis.com`. Create private original and processed buckets in the configured region. Grant the backend runtime identity least-privilege access to both buckets and permission to create/read Transcoder jobs.

## Deployment
Deploy backend and frontend separately to Cloud Run. Set backend environment variables in Cloud Run / Secret Manager, attach a dedicated service account, and ensure PostgreSQL is reachable from Cloud Run. Build frontend with `VITE_API_URL` set to the deployed API URL. Example:
`gcloud run deploy cloudstream-api --source . --region YOUR_REGION`
Run this from `backend/`; repeat from `frontend/` with the frontend Dockerfile and `--build-arg VITE_API_URL=https://YOUR_API_URL`.

## Important limitations to address before production
- Browser duration validation is preliminary only; duration must be verified server-side before transcoding for a production system.
- Signed access to only the HLS master playlist is not enough for private HLS because child playlists/segments also need access. For a classroom demo, configure suitable bucket access/CORS intentionally; do not expose sensitive videos publicly.
- Configure exact CORS origins in production, never commit `.env`, and don't share service-account keys.
- Google Cloud charges can occur. Credits and budget alerts do not guarantee a hard spending cap.
