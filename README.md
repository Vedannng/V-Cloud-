# V-Cloud – Cloud-Based Video Streaming Platform

**V-Cloud** is a full-stack cloud-based video streaming application that allows users to create accounts, upload videos, manage their personal video library, explore videos shared by other users, and stream processed videos through an adaptive HLS player.

The platform uses Google Cloud Storage to store uploaded and processed video files, Google Cloud Transcoder API to convert videos into HLS streaming formats, and PostgreSQL to manage users, videos, transcoding jobs, and watch history.

## Features

- **User Authentication:** Register and sign in using an email address and password.
- **Personal Video Library:** View and manage videos uploaded by the signed-in user.
- **Video Upload:** Upload video files directly to Google Cloud Storage using signed upload URLs.
- **Thumbnail Support:** Generate a thumbnail from the video or upload a custom thumbnail.
- **Cloud Transcoding:** Process uploaded videos using Google Cloud Transcoder API.
- **Adaptive Streaming:** Generate HLS output with 360p, 720p, and 1080p video renditions.
- **Video Player:** Stream HLS videos in the browser using HLS.js.
- **Explore Videos:** Browse ready-to-watch videos uploaded by users and search by title or description.
- **Watch History:** Save playback position and resume watching from where you stopped.
- **Upload Status:** Track video processing states such as uploading, processing, ready, and failed.
- **Responsive Interface:** Dark-themed dashboard designed for desktop and smaller screens.

## Technology Stack

| Technology | Purpose |
|---|---|
| React | Frontend user interface |
| Vite | Frontend development server and build tool |
| JavaScript (JSX) | Frontend application logic |
| CSS | Styling and responsive layout |
| Node.js | Backend runtime |
| Express.js | REST API |
| PostgreSQL | Relational database |
| JSON Web Token (JWT) | Authentication and playback tokens |
| bcryptjs | Password hashing |
| Google Cloud Storage | Original video, thumbnail, and processed video storage |
| Google Cloud Transcoder API | Video transcoding to HLS |
| HLS.js | Browser-based HLS playback |
| Docker | Containerization |
| FFprobe | Detecting whether an uploaded video contains an audio stream |

## System Architecture

The diagram below shows the complete V-Cloud flow, from user access and authentication to direct video upload, cloud transcoding, storage, and HLS playback.

```mermaid
flowchart LR
    U["User<br/>(Web Browser)"]

    subgraph APP["Application Layer"]
        FE["Frontend<br/>React.js<br/>Google Cloud Run"]
        AUTH["JWT Authentication<br/>Token Verification"]
        BE["Backend API<br/>Node.js + Express.js<br/>Google Cloud Run"]
        DB[("PostgreSQL Database<br/>Google Cloud SQL")]
    end

    subgraph MEDIA["Video Processing and Storage — Google Cloud"]
        ORIGINAL[("Original Video Storage<br/>Google Cloud Storage")]
        TRANSCODER["Video Transcoding<br/>Google Cloud Transcoder API"]
        PROCESSED[("Processed Video Storage<br/>HLS Playlist + Segments<br/>Google Cloud Storage")]
    end

    U -->|"1. Access web application"| FE
    FE -->|"2. Protected API requests with JWT"| AUTH
    AUTH -->|"Validate token"| BE
    BE -->|"3. Store / retrieve users, videos,<br/>transcoding jobs and watch history"| DB
    DB -.->|"Metadata response"| BE

    BE -->|"4. Generate signed upload URL"| FE
    FE -->|"Upload original video<br/>using signed URL"| ORIGINAL
    ORIGINAL -->|"5. Trigger transcoding job"| TRANSCODER
    TRANSCODER -->|"6. Generate and store HLS output"| PROCESSED

    BE -->|"7. Return video details,<br/>processing status and playback information"| FE
    PROCESSED -->|"8. HLS playlist and video segments"| FE
    FE -->|"HLS playback"| U

    classDef user fill:#eaf3ff,stroke:#4385d1,color:#142b4d,stroke-width:1.5px
    classDef app fill:#eaf3ff,stroke:#4385d1,color:#142b4d,stroke-width:1.5px
    classDef auth fill:#fff0f0,stroke:#dc7777,color:#4a2020,stroke-width:1.5px
    classDef backend fill:#e8f7ed,stroke:#4caa70,color:#173d27,stroke-width:1.5px
    classDef database fill:#fff0f0,stroke:#dc7777,color:#4a2020,stroke-width:1.5px
    classDef original fill:#fff7d9,stroke:#e5bd48,color:#493b0c,stroke-width:1.5px
    classDef transcoder fill:#f2eaff,stroke:#9a70d5,color:#35204e,stroke-width:1.5px
    classDef processed fill:#e7f5ff,stroke:#59a9d8,color:#15364c,stroke-width:1.5px

    class U user
    class FE app
    class AUTH auth
    class BE backend
    class DB database
    class ORIGINAL original
    class TRANSCODER transcoder
    class PROCESSED processed
```

### Architecture Workflow

1. **User Access:** The user opens the V-Cloud web application in a browser.
2. **JWT Authentication:** Protected API requests include a JWT. The backend verifies the token before granting access.
3. **Metadata Management:** The backend stores and retrieves user, video, transcoding-job, and watch-history information in PostgreSQL on Google Cloud SQL.
4. **Original Video Upload:** The backend provides a signed upload URL, allowing the browser to upload the original video directly to Google Cloud Storage.
5. **Transcoding Job:** The upload triggers a job through Google Cloud Transcoder API.
6. **HLS Output Storage:** The Transcoder API generates HLS output, including playlists and video segments, which are stored in Google Cloud Storage.
7. **API Response:** The backend sends video details and processing status to the frontend.
8. **Video Streaming:** The frontend streams the HLS video from Google Cloud Storage using the browser's HLS playback support.

## Video Processing Workflow

1. **Sign In:** The user registers or signs in to V-Cloud.
2. **Select Video:** The user chooses a video, enters a title and optional description, and selects or generates a thumbnail.
3. **Request Upload URL:** The frontend requests a temporary signed upload URL from the backend.
4. **Upload to Cloud Storage:** The browser uploads the video directly to Google Cloud Storage.
5. **Validate and Process:** The backend verifies the uploaded file, checks its duration, detects whether it contains audio, and submits a job to Google Cloud Transcoder API.
6. **Generate HLS Output:** The video is transcoded into adaptive HLS renditions at 360p, 720p, and 1080p.
7. **Update Status:** The application checks the transcoding job and updates the video's status.
8. **Stream Video:** Once processing is complete, users can play the video through the HLS.js player.
9. **Save Watch Progress:** Playback position is stored in PostgreSQL so the user can resume later.

## Project Structure

```text
V-Cloud/
├── backend/
│   ├── server.js
│   ├── schema.sql
│   ├── package.json
│   ├── Dockerfile
│   ├── .env.example
│   └── ...
│
├── frontend/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── styles.css
│   ├── index.html
│   ├── package.json
│   ├── .env.example
│   └── ...
│
├── package.json
├── package-lock.json
└── README.md
```

## Database

V-Cloud uses PostgreSQL. The database schema defines the following main tables:

| Table | Description |
|---|---|
| `users` | Stores registered user details and password hashes |
| `videos` | Stores video metadata, ownership, storage paths, duration, and processing status |
| `transcoding_jobs` | Tracks Google Cloud Transcoder jobs and their statuses |
| `watch_history` | Stores each user's last playback position for a video |

## ⚙️ Local Development Setup

### Prerequisites

- Node.js 20 or later
- npm
- PostgreSQL
- A Google Cloud project
- Google Cloud CLI
- Google Cloud Storage buckets for original and processed videos
- Google Cloud Transcoder API enabled

### 1. Clone the repository

```bash
git clone https://github.com/YOUR-USERNAME/YOUR-REPOSITORY.git
cd V-Cloud
```

Replace the repository URL and folder name with your actual GitHub repository details.

### 2. Set up the database

Create a PostgreSQL database (for example, `cloudstream`) and run the schema:

```bash
createdb cloudstream
psql -d cloudstream -f backend/schema.sql
```

If you use a different database name or connection setup, update the backend environment configuration accordingly.

### 3. Configure the backend

Create a backend environment file from the example:

```bash
cd backend
cp .env.example .env
```

Set the required values in `backend/.env`:

```env
PORT=5000
DATABASE_URL=postgres://postgres:YOUR_PASSWORD@localhost:5432/cloudstream
JWT_SECRET=replace-with-a-long-random-secret
FRONTEND_ORIGIN=http://localhost:5173
GOOGLE_CLOUD_PROJECT=your-project-id
GOOGLE_CLOUD_LOCATION=us-central1
GCS_ORIGINALS_BUCKET=your-unique-originals-bucket
GCS_PROCESSED_BUCKET=your-unique-processed-bucket
```

Use your own database credentials, project ID, region, and bucket names. Do not commit `.env` files or service-account private keys.

Install backend dependencies and start the API:

```bash
npm install
npm run dev
```

The backend runs on port `5000` by default.

### 4. Configure Google Cloud

- Enable the **Cloud Storage API** and **Transcoder API** in your Google Cloud project.
- Create separate buckets for original uploads and processed video output.
- Set the bucket names in the backend environment variables.
- Configure the backend's Google Cloud identity with the required permissions to upload/read objects and create/read Transcoder jobs.
- For local development, authenticate using Application Default Credentials:

```bash
gcloud auth application-default login
```

Use least-privilege IAM permissions and keep buckets private unless you have deliberately designed a public-access use case.

### 5. Configure the frontend

Open a second terminal:

```bash
cd frontend
cp .env.example .env.local
```

Set the API URL in `frontend/.env.local`:

```env
VITE_API_URL=http://localhost:5000
```

Install dependencies and start the frontend:

```bash
npm install
npm run dev
```

Open the local URL printed by Vite, usually:

```text
http://localhost:5173
```

## Deployment

The backend and frontend can be deployed separately using their Dockerfiles and Google Cloud Run.

For deployment:

1. Deploy the backend with its required environment variables and secrets.
2. Attach a dedicated Google Cloud service account with the necessary Storage and Transcoder permissions.
3. Ensure the PostgreSQL database is reachable from the backend service.
4. Configure `FRONTEND_ORIGIN` with the deployed frontend URL.
5. Deploy the frontend with `VITE_API_URL` set to the deployed backend API URL.
6. Configure production CORS, storage access, and secrets securely.

Example backend deployment command (run from the `backend/` directory):

```bash
gcloud run deploy v-cloud-api --source . --region YOUR_REGION
```

Configure the frontend deployment separately using the frontend Dockerfile and the deployed API URL.

## Security Notes

- Never commit `.env` files, database passwords, JWT secrets, or service-account JSON keys.
- Store production secrets in a managed secret store such as Google Cloud Secret Manager.
- Keep original and processed storage buckets private and grant only the permissions the application needs.
- Use HTTPS and configure exact production CORS origins.
- Use temporary signed URLs or authenticated playback access rather than exposing private video files.
- Review upload validation, file-size limits, and video-duration validation before production use.

## Project Considerations

- Video uploads are limited by the application to **2 GB** and **10 minutes**.
- Transcoding and video storage use Google Cloud services and may incur charges.
- Configure bucket CORS and access permissions correctly for browser-based uploads and playback.
- Production deployments should independently validate uploaded media and enforce resource limits.

## Future Enhancements

- Add user profile editing and account management.
- Add video categories, tags, and advanced search.
- Add likes, comments, and playlists.
- Add analytics for video views and watch time.
- Add stronger moderation and upload review tools.
- Improve mobile and tablet viewing experience.

## Project Information

- **Project Name:** V-Cloud
- **Project Type:** Cloud-Based Video Streaming Platform
- **Frontend:** React + Vite
- **Backend:** Node.js + Express.js
- **Database:** PostgreSQL
- **Cloud Platform:** Google Cloud Platform

---

If you find this project interesting, consider giving the repository a star!
