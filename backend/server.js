require("dotenv").config();
const { execFile } = require("child_process");
const { promisify } = require("util");
const ffprobe = require("ffprobe-static");

const execFileAsync = promisify(execFile);

async function videoHasAudio(videoUrl) {
    const { stdout } = await execFileAsync(ffprobe.path, [
        "-v", "error",
        "-select_streams", "a",
        "-show_entries", "stream=codec_type",
        "-of", "csv=p=0",
        videoUrl
    ]);

    return stdout.trim().length > 0;
}
const express = require("express"), cors = require("cors"), bcrypt = require("bcryptjs"), jwt = require("jsonwebtoken"), crypto = require("crypto");
const { Pool } = require("pg");
const { Storage } = require("@google-cloud/storage");
const { TranscoderServiceClient } = require("@google-cloud/video-transcoder");
const app = express(), PORT = process.env.PORT || 5000;
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const storage = new Storage(), transcoder = new TranscoderServiceClient();
const PROJECT = process.env.GOOGLE_CLOUD_PROJECT, REGION = process.env.GOOGLE_CLOUD_LOCATION || "us-central1";
const ORIGINALS = process.env.GCS_ORIGINALS_BUCKET, OUTPUT = process.env.GCS_PROCESSED_BUCKET;
app.use(cors({ origin: (process.env.FRONTEND_ORIGIN || "http://localhost:5173").split(",").map(x => x.trim()) }));
app.use(express.json({ limit: "1mb" }));
function auth(req, res, next) { try { const t = (req.headers.authorization || "").replace(/^Bearer\s+/i, ""); if (!t) throw 0; req.user = jwt.verify(t, process.env.JWT_SECRET); next() } catch { return res.status(401).json({ error: "Please sign in again." }) } }
function cloudReady(res) { if (!PROJECT || !ORIGINALS || !OUTPUT) { res.status(503).json({ error: "Configure Google Cloud project and bucket names in backend/.env first." }); return false } return true }
function publicVideo(v, thumbnailUrl = "") { return { id: v.id, title: v.title, description: v.description || "", status: v.status, fileSizeBytes: Number(v.file_size_bytes || 0), durationSeconds: v.duration_seconds == null ? null : Number(v.duration_seconds), createdAt: v.created_at, thumbnailUrl } }
async function signedThumbnail(object) { if (!object) return ""; try { const file = storage.bucket(ORIGINALS).file(object); const [exists] = await file.exists(); if (!exists) return ""; const [url] = await file.getSignedUrl({ version: "v4", action: "read", expires: Date.now() + 60 * 60 * 1000 }); return url; } catch (e) { console.warn("Thumbnail URL:", e.message); return ""; } }
app.get("/api/health", (_, res) => res.json({ status: "ok", service: "CloudStream API" }));
async function videoHasAudio(videoUrl) {
    const { stdout } = await execFileAsync(
        ffprobe.path,
        [
            "-v", "error",
            "-select_streams", "a",
            "-show_entries", "stream=codec_type",
            "-of", "csv=p=0",
            videoUrl
        ],
        {
            timeout: 30000,
            maxBuffer: 1024 * 1024
        }
    );

    return stdout.trim().length > 0;
}
app.post("/api/auth/register", async (req, res) => { try { const { name, email, password } = req.body || {}; if (!name?.trim() || !email?.trim() || !password || password.length < 8) return res.status(400).json({ error: "Enter name, email, and a password of at least 8 characters." }); const hash = await bcrypt.hash(password, 12); const q = await pool.query("INSERT INTO users(name,email,password_hash) VALUES($1,$2,$3) RETURNING id,name,email", [name.trim(), email.trim().toLowerCase(), hash]); const user = q.rows[0]; res.status(201).json({ user, token: jwt.sign({ id: user.id, email: user.email }, process.env.JWT_SECRET, { expiresIn: "7d" }) }) } catch (e) { if (e.code === "23505") return res.status(409).json({ error: "Email already registered." }); console.error(e); res.status(500).json({ error: "Registration failed. Check database setup." }) } });
app.post("/api/auth/login", async (req, res) => { try { const q = await pool.query("SELECT id,name,email,password_hash FROM users WHERE email=$1", [(req.body.email || "").trim().toLowerCase()]); const u = q.rows[0]; if (!u || !(await bcrypt.compare(req.body.password || "", u.password_hash))) return res.status(401).json({ error: "Email or password is incorrect." }); const user = { id: u.id, name: u.name, email: u.email }; res.json({ user, token: jwt.sign({ id: u.id, email: u.email }, process.env.JWT_SECRET, { expiresIn: "7d" }) }) } catch (e) { console.error(e); res.status(500).json({ error: "Login failed. Check database setup." }) } });
// Discover ready-to-watch videos from every user, with optional title/description search.
app.get("/api/explore", auth, async (req, res) => {
    try {
        // Refresh the status of transcoding jobs so completed videos become discoverable
        // even when their uploader is not currently viewing My Library.
        const jobs = await pool.query(
            `SELECT tj.id AS tracking_id, tj.cloud_job_id, v.id AS video_id
             FROM transcoding_jobs tj
             JOIN videos v ON v.id = tj.video_id
             WHERE v.status = 'PROCESSING' AND tj.cloud_job_id IS NOT NULL`
        );
        for (const j of jobs.rows) {
            try {
                const [job] = await transcoder.getJob({ name: j.cloud_job_id });
                if (job.state === "SUCCEEDED") {
                    await pool.query("UPDATE videos SET status='READY', updated_at=NOW() WHERE id=$1", [j.video_id]);
                    await pool.query("UPDATE transcoding_jobs SET status='SUCCEEDED', updated_at=NOW() WHERE id=$1", [j.tracking_id]);
                } else if (job.state === "FAILED") {
                    await pool.query("UPDATE videos SET status='FAILED', updated_at=NOW() WHERE id=$1", [j.video_id]);
                    await pool.query("UPDATE transcoding_jobs SET status='FAILED', error_message=$2, updated_at=NOW() WHERE id=$1", [j.tracking_id, job.error?.message || "Transcoding failed"]);
                }
            } catch (jobError) {
                console.warn("Explore status refresh:", jobError.message);
            }
        }

        const search = String(req.query.search || "").trim();
        const result = await pool.query(
            `SELECT v.id, v.title, v.description, v.status, v.file_size_bytes,
                    v.duration_seconds, v.created_at, v.thumbnail_object, u.name AS uploader_name
             FROM videos v
             JOIN users u ON u.id = v.user_id
             WHERE v.status = 'READY'
               AND ($1 = '' OR v.title ILIKE '%' || $1 || '%'
                    OR COALESCE(v.description, '') ILIKE '%' || $1 || '%')
             ORDER BY v.created_at DESC
             LIMIT 100`,
            [search]
        );
        const videos = await Promise.all(result.rows.map(async v => ({
            ...publicVideo(v, await signedThumbnail(v.thumbnail_object)),
            uploaderName: v.uploader_name
        })));
        res.json({ videos });
    } catch (e) {
        console.error("Explore error:", e);
        res.status(500).json({ error: "Could not load explore videos." });
    }
});

app.get("/api/videos", auth, async (req, res) => { try { const jobs = await pool.query("SELECT tj.id tracking_id,tj.cloud_job_id,v.id video_id FROM transcoding_jobs tj JOIN videos v ON v.id=tj.video_id WHERE v.user_id=$1 AND v.status='PROCESSING' AND tj.cloud_job_id IS NOT NULL", [req.user.id]); for (const j of jobs.rows) { try { const [job] = await transcoder.getJob({ name: j.cloud_job_id }); if (job.state === "SUCCEEDED") { await pool.query("UPDATE videos SET status='READY',updated_at=NOW() WHERE id=$1", [j.video_id]); await pool.query("UPDATE transcoding_jobs SET status='SUCCEEDED',updated_at=NOW() WHERE id=$1", [j.tracking_id]) } else if (job.state === "FAILED") { await pool.query("UPDATE videos SET status='FAILED',updated_at=NOW() WHERE id=$1", [j.video_id]); await pool.query("UPDATE transcoding_jobs SET status='FAILED',error_message=$2,updated_at=NOW() WHERE id=$1", [j.tracking_id, job.error?.message || "Transcoding failed"]) } } catch (e) { console.warn("Status refresh:", e.message) } } const q = await pool.query("SELECT * FROM videos WHERE user_id=$1 ORDER BY created_at DESC", [req.user.id]); const videos = await Promise.all(q.rows.map(async v => publicVideo(v, await signedThumbnail(v.thumbnail_object)))); res.json({ videos }) } catch (e) { console.error(e); res.status(500).json({ error: "Could not load videos." }) } });
app.post("/api/videos/upload-url", auth, async (req, res) => {
    try {
        if (!cloudReady(res)) return;
        const { title, description = "", fileName, contentType, fileSize, thumbnailContentType = "image/jpeg" } = req.body || {};
        const size = Number(fileSize);
        if (!title?.trim() || !fileName || !contentType?.startsWith("video/")) return res.status(400).json({ error: "Choose a video and enter a title." });
        if (!Number.isFinite(size) || size <= 0 || size > 2 * 1024 ** 3) return res.status(400).json({ error: "Video must be no larger than 2 GB." });
        if (!/^image\/(jpeg|png|webp)$/.test(thumbnailContentType)) return res.status(400).json({ error: "Thumbnail must be a JPG, PNG, or WebP image." });
        const ext = (fileName.match(/\.([a-z0-9]{1,8})$/i) || [, "mp4"])[1].toLowerCase();
        const object = `users/${req.user.id}/${crypto.randomUUID()}.${ext}`;
        const thumbnailObject = `thumbnails/${req.user.id}/${crypto.randomUUID()}.${thumbnailContentType === "image/png" ? "png" : thumbnailContentType === "image/webp" ? "webp" : "jpg"}`;
        const [url] = await storage.bucket(ORIGINALS).file(object).getSignedUrl({ version: "v4", action: "write", expires: Date.now() + 15 * 60 * 1000, contentType });
        const [thumbnailUploadUrl] = await storage.bucket(ORIGINALS).file(thumbnailObject).getSignedUrl({ version: "v4", action: "write", expires: Date.now() + 15 * 60 * 1000, contentType: thumbnailContentType });
        const q = await pool.query("INSERT INTO videos(user_id,title,description,original_object,thumbnail_object,file_size_bytes,status) VALUES($1,$2,$3,$4,$5,$6,'UPLOADING') RETURNING id", [req.user.id, title.trim(), description.slice(0, 2000), object, thumbnailObject, size]);
        res.json({ videoId: q.rows[0].id, uploadUrl: url, contentType, thumbnailUploadUrl, thumbnailContentType });
    } catch (e) {
        console.error(e);
        res.status(500).json({ error: "Could not create upload URL. Check bucket permissions." });
    }
});
app.post("/api/videos/:id/finish-upload", auth, async (req, res) => {
    try {
        if (!cloudReady(res)) return;

        const id = Number(req.params.id);

        const q = await pool.query(
            "SELECT * FROM videos WHERE id=$1 AND user_id=$2",
            [id, req.user.id]
        );

        if (!q.rowCount) {
            return res.status(404).json({ error: "Video not found." });
        }

        const v = q.rows[0];
        const originalFile = storage
            .bucket(ORIGINALS)
            .file(v.original_object);

        const [exists] = await originalFile.exists();

        if (!exists) {
            return res.status(400).json({
                error: "Uploaded file was not found in Cloud Storage."
            });
        }

        // Validate video duration
        const duration = Number(req.body.durationSeconds);

        if (
            !Number.isFinite(duration) ||
            duration <= 0 ||
            duration > 600
        ) {
            await pool.query(
                "UPDATE videos SET status='FAILED', duration_seconds=$1 WHERE id=$2",
                [Number.isFinite(duration) ? duration : null, id]
            );

            return res.status(400).json({
                error: "Video must be 10 minutes or shorter."
            });
        }

        // Create a temporary signed URL so FFprobe can inspect the video
        const [probeUrl] = await originalFile.getSignedUrl({
            version: "v4",
            action: "read",
            expires: Date.now() + 5 * 60 * 1000
        });

        // Detect whether the uploaded video contains audio
        const hasAudio = await videoHasAudio(probeUrl);

        console.log(`Video ${id} has audio: ${hasAudio}`);

        const parent = `projects/${PROJECT}/locations/${REGION}`;

        const outputUri =
            `gs://${OUTPUT}/videos/${req.user.id}/${id}/`;

        const inputUri =
            `gs://${ORIGINALS}/${v.original_object}`;

        // Configure the video streams
        const elementaryStreams = [
            {
                key: "v360",
                videoStream: {
                    h264: {
                        heightPixels: 360,
                        widthPixels: 640,
                        bitrateBps: 550000,
                        frameRate: 30
                    }
                }
            },
            {
                key: "v720",
                videoStream: {
                    h264: {
                        heightPixels: 720,
                        widthPixels: 1280,
                        bitrateBps: 2500000,
                        frameRate: 30
                    }
                }
            },
            {
                key: "v1080",
                videoStream: {
                    h264: {
                        heightPixels: 1080,
                        widthPixels: 1920,
                        bitrateBps: 5000000,
                        frameRate: 30
                    }
                }
            }
        ];

        // Add an audio stream only if the uploaded video has audio
        if (hasAudio) {
            elementaryStreams.push({
                key: "audio",
                audioStream: {
                    codec: "aac",
                    bitrateBps: 128000
                }
            });
        }

        // Configure output streams according to audio availability
        const muxStreams = hasAudio
            ? [
                {
                    key: "sd",
                    container: "ts",
                    elementaryStreams: ["v360", "audio"]
                },
                {
                    key: "hd",
                    container: "ts",
                    elementaryStreams: ["v720", "audio"]
                },
                {
                    key: "fullhd",
                    container: "ts",
                    elementaryStreams: ["v1080", "audio"]
                }

            ]
            : [
                {
                    key: "sd",
                    container: "ts",
                    elementaryStreams: ["v360"]
                },
                {
                    key: "hd",
                    container: "ts",
                    elementaryStreams: ["v720"]
                },
                {
                    key: "fullhd",
                    container: "ts",
                    elementaryStreams: ["v1080"]
                }
            ];

        const config = {
            inputUri,
            outputUri,
            elementaryStreams,
            muxStreams,
            manifests: [
                {
                    fileName: "master.m3u8",
                    type: "HLS",
                    muxStreams: ["sd", "hd", "fullhd"]
                }
            ]
        };
        console.log("Submitting transcoding streams:", {
            elementaryStreams: elementaryStreams.map(stream => stream.key),
            muxStreams: muxStreams.map(stream => ({
                key: stream.key,
                elementaryStreams: stream.elementaryStreams
            })),
            manifestMuxStreams: config.manifests[0].muxStreams
        });

        // Start Google Cloud Transcoder
        const [job] = await transcoder.createJob({
            parent,
            job: {
                inputUri,
                outputUri,
                config
            }
        });

        // Update the video record
        await pool.query(
            `UPDATE videos
       SET status='PROCESSING',
           duration_seconds=$1,
           hls_playlist=$2,
           updated_at=NOW()
       WHERE id=$3`,
            [
                duration,
                `gs://${OUTPUT}/videos/${req.user.id}/${id}/master.m3u8`,
                id
            ]
        );

        // Save the transcoding job
        await pool.query(
            `INSERT INTO transcoding_jobs
       (video_id, cloud_job_id, status)
       VALUES ($1, $2, 'PENDING')`,
            [id, job.name]
        );

        res.json({
            message: "Transcoding started",
            jobId: job.name,
            hasAudio
        });

    } catch (e) {
        console.error("Finish-upload error:", e);

        await pool.query(
            "UPDATE videos SET status='FAILED' WHERE id=$1",
            [Number(req.params.id)]
        ).catch(() => { });

        res.status(500).json({
            error: "Transcoding failed to start. Check the backend terminal for details."
        });
    }
});
// Prepare video playback
app.get("/api/videos/:id/playback", auth, async (req, res) => {
    try {
        const id = Number(req.params.id);

        const q = await pool.query(
            "SELECT id, title, status, hls_playlist FROM videos WHERE id=$1",
            [id]
        );

        if (!q.rowCount) {
            return res.status(404).json({ error: "Video not found." });
        }

        const video = q.rows[0];

        if (video.status !== "READY") {
            return res.status(409).json({ error: "Video is not ready yet." });
        }

        const history = await pool.query(
            "SELECT last_position_seconds FROM watch_history WHERE user_id=$1 AND video_id=$2",
            [req.user.id, id]
        );

        const match = video.hls_playlist.match(/^gs:\/\/([^/]+)\/(.+)$/);

        if (!match) {
            return res.status(500).json({ error: "Invalid playlist path." });
        }

        // Create a temporary token for the video player.
        const playbackToken = jwt.sign(
            { videoId: id, userId: req.user.id, purpose: "video-playback" },
            process.env.JWT_SECRET,
            { expiresIn: "1h" }
        );

        const playlistUrl =
            `${req.protocol}://${req.get("host")}/api/videos/${id}/hls/master.m3u8` +
            `?token=${encodeURIComponent(playbackToken)}`;

        res.json({
            video: { id: video.id, title: video.title },
            playlistUrl,
            lastPositionSeconds: Number(
                history.rows[0]?.last_position_seconds || 0
            )
        });
    } catch (e) {
        console.error("Playback error:", e);
        res.status(500).json({ error: "Could not prepare video playback." });
    }
});


// Serve HLS playlists and video segments from private Cloud Storage.
app.get("/api/videos/:id/hls/:file", async (req, res) => {
    try {
        const id = Number(req.params.id);
        const file = req.params.file;

        // Only allow HLS playlists and MPEG-TS segments.
        if (!/^[a-zA-Z0-9_-]+\.(m3u8|ts)$/.test(file)) {
            return res.status(400).send("Invalid HLS filename.");
        }

        // Verify the temporary playback token.
        const token = req.query.token;

        if (!token) {
            return res.status(401).send("Playback token required.");
        }

        let claims;

        try {
            claims = jwt.verify(token, process.env.JWT_SECRET);
        } catch {
            return res.status(401).send("Playback token is invalid or expired.");
        }

        if (
            claims.purpose !== "video-playback" ||
            Number(claims.videoId) !== id
        ) {
            return res.status(403).send("Playback access denied.");
        }

        // Confirm the video belongs to the user and is ready.
        const q = await pool.query(
            "SELECT id, status, hls_playlist FROM videos WHERE id=$1",
            [id]
        );

        if (!q.rowCount || q.rows[0].status !== "READY") {
            return res.status(404).send("Video is unavailable.");
        }

        const match = q.rows[0].hls_playlist.match(/^gs:\/\/([^/]+)\/(.+)$/);

        if (!match) {
            return res.status(500).send("Invalid playlist path.");
        }

        const bucketName = match[1];
        const masterObject = match[2];
        const outputDirectory = masterObject.substring(
            0,
            masterObject.lastIndexOf("/") + 1
        );

        const object = storage.bucket(bucketName).file(outputDirectory + file);

        if (file.endsWith(".m3u8")) {
            // Read the playlist from the private bucket.
            const [contents] = await object.download();
            let playlist = contents.toString("utf8");

            // Add the temporary token to every child playlist and segment URL.
            playlist = playlist.replace(
                /^([^#\r\n]+)$/gm,
                (line) => {
                    const uri = line.trim();

                    if (!uri || /^https?:\/\//i.test(uri) || uri.startsWith("data:")) {
                        return line;
                    }

                    const filename = uri.split("/").pop().split("?")[0];

                    if (!/^[a-zA-Z0-9_-]+\.(m3u8|ts)$/.test(filename)) {
                        return line;
                    }

                    return `/api/videos/${id}/hls/${filename}?token=${encodeURIComponent(token)}`;
                }
            );

            res.set("Content-Type", "application/vnd.apple.mpegurl");
            res.set("Cache-Control", "no-store");
            return res.send(playlist);
        }

        // Stream the video segment from private Cloud Storage.
        res.set("Content-Type", "video/mp2t");
        res.set("Cache-Control", "no-store");

        object.createReadStream()
            .on("error", (err) => {
                console.error("HLS segment error:", err);
                if (!res.headersSent) {
                    res.status(404).send("Video segment not found.");
                } else {
                    res.destroy(err);
                }
            })
            .pipe(res);

    } catch (e) {
        console.error("HLS playback error:", e);
        if (!res.headersSent) {
            res.status(500).send("Could not load video.");
        }
    }
});
app.put("/api/videos/:id/progress", auth, async (req, res) => { try { const id = Number(req.params.id), pos = Number(req.body.lastPositionSeconds); if (!Number.isFinite(pos) || pos < 0) return res.status(400).json({ error: "Invalid playback position." }); const q = await pool.query("SELECT id FROM videos WHERE id=$1 AND user_id=$2 AND status='READY'", [id, req.user.id]); if (!q.rowCount) return res.status(404).json({ error: "Video not found." }); await pool.query("INSERT INTO watch_history(user_id,video_id,last_position_seconds) VALUES($1,$2,$3) ON CONFLICT(user_id,video_id) DO UPDATE SET last_position_seconds=EXCLUDED.last_position_seconds,updated_at=NOW()", [req.user.id, id, pos]); res.json({ saved: true }) } catch (e) { console.error(e); res.status(500).json({ error: "Could not save playback progress." }) } });
app.listen(PORT, () => console.log(`CloudStream API running on port ${PORT}`));
