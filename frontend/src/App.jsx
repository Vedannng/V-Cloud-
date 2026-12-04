import React, { useEffect, useMemo, useRef, useState } from "react"; import Hls from "hls.js"; import { Activity, ArrowRight, Check, Clapperboard, Cloud, CloudUpload, Film, HardDrive, LayoutDashboard, LoaderCircle, LogOut, Play, Plus, RefreshCw, Search, ShieldCheck, Sparkles, Upload, Video, X, Zap } from "lucide-react";
const API = (import.meta.env.VITE_API_URL || "http://localhost:5000").replace(/\/$/, ""), MAX = 2 * 1024 ** 3;
const size = n => n >= 1024 ** 3 ? (n / 1024 ** 3).toFixed(2) + " GB" : (n / 1024 ** 2).toFixed(1) + " MB";
const time = n => { if (!Number.isFinite(n)) return "—"; n = Math.max(0, Math.floor(n)); return Math.floor(n / 60) + ":" + String(n % 60).padStart(2, "0") };
async function call(path, token, options = {}) { const r = await fetch(API + path, { ...options, headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}), ...(options.headers || {}) } }); const d = await r.json().catch(() => ({})); if (!r.ok) throw Error(d.error || "Request failed"); return d }
function Logo() { return <div className="logo"><span><Play size={16} fill="currentColor" /></span><strong>V-Cloud</strong></div> }
function Auth({ done }) { const [mode, M] = useState("login"), [name, N] = useState(""), [email, E] = useState(""), [password, P] = useState(""), [busy, B] = useState(false), [error, Err] = useState(""); async function submit(e) { e.preventDefault(); B(true); Err(""); try { done(await call("/api/auth/" + (mode === "login" ? "login" : "register"), null, { method: "POST", body: JSON.stringify({ name, email, password }) })) } catch (x) { Err(x.message) } finally { B(false) } } return <div className="auth"><section className="auth-art"><div className="auth-brand"><Logo /><small>YOUR PERSONAL VIDEO CLOUD</small></div><div className="pitch"><div className="eyebrow"><Sparkles size={14} /> A NEW WAY TO WATCH</div><h1>Your videos.<br /><em>Beautifully delivered.</em></h1><p>One home for the moments you want to keep. Upload once, stream anywhere.</p><div className="selling"><div><Cloud /><span><b>Cloud powered</b><small>Secure storage & smart transcoding</small></span></div><div><Zap /><span><b>Adaptive streaming</b><small>Smooth playback with HLS</small></span></div><div><RefreshCw /><span><b>Always pick up where you left off</b><small>Your watch progress is remembered</small></span></div></div></div><div className="bottom-caption">BUILT FOR YOUR NEXT WATCH.</div><div className="orb orb-a" /><div className="orb orb-b" /></section><section className="auth-form"><div className="auth-box"><Logo /><h2>{mode === "login" ? "Welcome back" : "Create your account"}</h2><p>{mode === "login" ? "Sign in to continue to your library." : "Start building your personal video library."}</p><form onSubmit={submit}>{mode === "register" && <label>Full name<input value={name} onChange={e => N(e.target.value)} placeholder="Alex Morgan" required /></label>}<label>Email address<input type="email" value={email} onChange={e => E(e.target.value)} placeholder="you@example.com" required /></label><label>Password<input type="password" value={password} onChange={e => P(e.target.value)} placeholder="At least 8 characters" minLength="8" required /></label>{error && <div className="error">{error}</div>}<button className="primary wide" disabled={busy}>{busy ? <LoaderCircle className="spin" /> : null}{mode === "login" ? "Sign in" : "Create account"}<ArrowRight size={16} /></button></form><div className="switch">{mode === "login" ? "New to V-Cloud?" : "Already have an account?"}<button onClick={() => { M(mode === "login" ? "register" : "login"); Err("") }}>{mode === "login" ? "Create account" : "Sign in"}</button></div><div className="secure"><ShieldCheck size={14} /> Your password is securely hashed.</div></div></section></div> }
function Sidebar({ page, setPage, user, logout }) {
    return <aside className="sidebar">
        <Logo />
        <div className="label">WORKSPACE</div>
        <button type="button" className={page === "overview" ? "nav active" : "nav"} onClick={() => setPage("overview")}>
            <LayoutDashboard />Overview
        </button>
        <button type="button" className={page === "explore" ? "nav active" : "nav"} onClick={() => setPage("explore")}>
            <Search />Explore videos
        </button>
        <button type="button" className={page === "library" ? "nav active" : "nav"} onClick={() => setPage("library")}>
            <Film />My library
        </button>
        <button type="button" className={page === "upload" ? "nav active" : "nav"} onClick={() => setPage("upload")}>
            <CloudUpload />Upload video<Plus className="nav-plus" />
        </button>
        <div className="side-bottom">
            <div className="storage"><small><i /> CLOUD STORAGE</small><b>Your cloud, your library.</b><p>Videos stored and processed with Google Cloud.</p><div className="bar"><span /></div><footer><span>2 GB max</span><span>10 min max</span></footer></div>
            <div className="user-row"><span className="avatar">{(user.name || "U")[0].toUpperCase()}</span><span className="user-meta"><b>{user.name}</b><small>{user.email}</small></span><button className="icon-btn" onClick={logout} title="Sign out"><LogOut size={17} /></button></div>
        </div>
    </aside>
}
function Tile({ v, play }) { return <article className="tile"><button className={"thumbnail " + (v.status === "READY" ? "ready" : "")} disabled={v.status !== "READY"} onClick={() => play(v)}>{v.thumbnailUrl ? <img src={v.thumbnailUrl} alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} /> : <><div className="mesh" /><div className="glow" /></>}<span className="tile-icon" style={{ position: "relative", zIndex: 1 }}>{v.status === "READY" ? <Play fill="currentColor" /> : v.status === "PROCESSING" ? <LoaderCircle className="spin" /> : <Film />}</span><span className={"pill " + v.status.toLowerCase()}>{v.status === "READY" ? "Ready" : v.status === "PROCESSING" ? "Processing" : v.status === "FAILED" ? "Failed" : "Uploading"}</span><span className="duration">{v.durationSeconds ? time(v.durationSeconds) : "VIDEO"}</span></button><div className="tile-name">{v.title}</div><div className="tile-sub">{v.uploaderName ? `By ${v.uploaderName} · ` : ""}{v.durationSeconds ? time(v.durationSeconds) + " · " : ""}{new Date(v.createdAt).toLocaleDateString()}</div></article> }
async function makeAutoThumbnail(file) {
    return new Promise((resolve) => {
        const url = URL.createObjectURL(file);
        const video = document.createElement("video");
        video.preload = "metadata"; video.muted = true; video.playsInline = true;
        const finish = (blob) => { URL.revokeObjectURL(url); video.removeAttribute("src"); video.load(); resolve(blob || null); };
        video.onerror = () => finish(null);
        video.onloadedmetadata = () => { video.currentTime = Math.min(1, Math.max(0, (video.duration || 1) / 2)); };
        video.onseeked = () => { try { const canvas = document.createElement("canvas"); canvas.width = 640; canvas.height = 360; const ctx = canvas.getContext("2d"); const scale = Math.max(canvas.width / video.videoWidth, canvas.height / video.videoHeight); const w = video.videoWidth * scale, h = video.videoHeight * scale; ctx.drawImage(video, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h); canvas.toBlob(blob => finish(blob), "image/jpeg", 0.86); } catch { finish(null); } };
        video.src = url;
    });
}
function UploadPage({ token, refresh, go }) {
    const [file, F] = useState(null), [title, T] = useState(""), [desc, D] = useState(""), [duration, Dur] = useState(null), [busy, B] = useState(false), [progress, Prog] = useState(0), [error, Err] = useState(""), [message, Msg] = useState(""), [thumbnail, TH] = useState(null), [manualThumb, MT] = useState(false); const ref = useRef(), thumbRef = useRef(); async function choose(f) { Err(""); Msg(""); if (!f) return; if (f.size > MAX) { F(null); TH(null); Err("This file exceeds the 2 GB limit."); return } if (!f.type.startsWith("video/")) { F(null); TH(null); Err("Please select a video file."); return } F(f); TH(null); MT(false); const generated = await makeAutoThumbnail(f); TH(generated); if (!title) T(f.name.replace(/\.[^.]+$/, "")); const url = URL.createObjectURL(f), v = document.createElement("video"); v.preload = "metadata"; v.onloadedmetadata = () => { Dur(v.duration); URL.revokeObjectURL(url) }; v.onerror = () => URL.revokeObjectURL(url); v.src = url } async function submit() { B(true); Err(""); Msg(""); try { if (!Number.isFinite(duration) || duration <= 0) throw Error("Could not read video duration. Try another format."); if (duration > 600) throw Error("Videos must be 10 minutes or shorter."); const d = await call("/api/videos/upload-url", token, { method: "POST", body: JSON.stringify({ title, description: desc, fileName: file.name, contentType: file.type, fileSize: file.size, thumbnailContentType: thumbnail?.type || "image/jpeg" }) }); await new Promise((resolve, reject) => { const x = new XMLHttpRequest(); x.open("PUT", d.uploadUrl); x.setRequestHeader("Content-Type", file.type); x.upload.onprogress = e => e.lengthComputable && Prog(Math.round(e.loaded / e.total * 100)); x.onload = () => x.status >= 200 && x.status < 300 ? resolve() : reject(Error("Cloud upload failed. Check bucket CORS and permissions.")); x.onerror = () => reject(Error("Upload network error.")); x.send(file) }); if (thumbnail) { const thumbResponse = await fetch(d.thumbnailUploadUrl, { method: "PUT", headers: { "Content-Type": thumbnail.type || "image/jpeg" }, body: thumbnail }); if (!thumbResponse.ok) throw Error("Video uploaded, but thumbnail upload failed. Please try again."); } Msg("Upload complete. Starting cloud processing…"); await call(`/api/videos/${d.videoId}/finish-upload`, token, { method: "POST", body: JSON.stringify({ durationSeconds: duration }) }); Msg("Video accepted! HLS processing has started."); setTimeout(() => { refresh(); go("library") }, 1000) } catch (e) { Err(e.message) } finally { B(false) } } return <div className="content narrow"><div className="heading"><div className="eyebrow"><CloudUpload size={14} /> ADD TO YOUR LIBRARY</div><h1>Upload a video</h1><p>Send your video to the cloud. We'll prepare it for smooth streaming.</p></div><div className="upload-card"><button className="dropzone" onClick={() => ref.current?.click()} onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); choose(e.dataTransfer.files?.[0]) }}><input ref={ref} type="file" accept="video/*" hidden onChange={e => choose(e.target.files?.[0])} /><span className="upload-symbol"><CloudUpload size={27} /></span>{file ? <><b>{file.name}</b><span>{size(file.size)} · {duration ? time(duration) : "Reading duration…"}</span><small>Click to change file</small></> : <><b>Drop your video here</b><span>or <em>browse files</em> from your device</span><small>MP4, MOV, WebM and other supported formats</small></>}</button><div className="limits"><span><Check /> Up to 2 GB</span><span><Check /> Up to 10 minutes</span><span><Check /> HLS output</span></div><form className="upload-form" onSubmit={e => { e.preventDefault(); submit() }}><label>Video title<input value={title} onChange={e => T(e.target.value)} placeholder="Give your video a name" required maxLength="255" /></label><label>Description <small>OPTIONAL</small><textarea value={desc} onChange={e => D(e.target.value)} placeholder="What's this video about?" rows="3" /></label><div className="thumb-picker"><b>Video thumbnail</b><p>{manualThumb ? "Using your selected image." : "An image is generated automatically from your video. Choose your own image to override it."}</p>{thumbnail && <img src={URL.createObjectURL(thumbnail)} alt="Thumbnail preview" style={{ display: "block", width: 220, maxWidth: "100%", aspectRatio: "16 / 9", objectFit: "cover", borderRadius: 10, marginBottom: 10 }} />}<input ref={thumbRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e => { const f = e.target.files?.[0]; if (!f) return; if (f.size > 5 * 1024 * 1024) { Err("Thumbnail image must be 5 MB or smaller."); return; } TH(f); MT(true); Err(""); }} /><button type="button" className="secondary" onClick={() => thumbRef.current?.click()}>Choose thumbnail image</button>{manualThumb && <button type="button" className="link-btn" onClick={async () => { MT(false); TH(file ? await makeAutoThumbnail(file) : null); if (thumbRef.current) thumbRef.current.value = ""; }}>Use automatic thumbnail</button>}</div>{busy && (
        <div
            className="progress"
            role="progressbar"
            aria-label="Video upload progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={progress}
        >
            <div>
                <span>
                    {progress >= 100
                        ? "Upload complete — starting processing…"
                        : "Uploading video to Google Cloud…"}
                </span>
                <b>{progress}%</b>
            </div>

            <i>
                <span style={{ width: `${progress}%` }} />
            </i>
        </div>
    )}{error && <div className="error">{error}</div>}{message && <div className="success"><Check size={16} />{message}</div>}<button className="primary wide" disabled={!file || !title.trim() || busy}>{busy ? <LoaderCircle className="spin" /> : <Upload size={16} />} Upload and process <ArrowRight size={16} /></button></form><p className="fine"><ShieldCheck size={14} /> Video bytes upload directly to Google Cloud Storage, not through the app server.</p></div></div>
}
function Player({ v, token, close }) {
    const ref = useRef(null);
    const playerFrameRef = useRef(null);
    const hlsRef = useRef(null);
    const [src, setSrc] = useState("");
    const [resume, setResume] = useState(0);
    const [error, setError] = useState("");
    const [debug, setDebug] = useState("Preparing video...");
    const [qualities, setQualities] = useState([]);
    const [quality, setQuality] = useState("auto");
    const [isPlaying, setIsPlaying] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(Number(v.durationSeconds) > 0 ? Number(v.durationSeconds) : 0);
    useEffect(() => {
        if (Number(v.durationSeconds) > 0) setDuration(Number(v.durationSeconds));
    }, [v.durationSeconds]);
    const [volume, setVolume] = useState(1);

    function togglePlayback() {
        const video = ref.current;
        if (!video) return;
        const limit = Number(v.durationSeconds);
        if (video.paused) {
            // If the video has ended, restart from the beginning rather than
            // attempting to resume beyond the HLS stream's actual end.
            if ((limit > 0 && video.currentTime >= limit - 0.15) || video.ended) {
                video.currentTime = 0;
                setCurrentTime(0);
                setDebug("Replaying video...");
            }
            video.play().catch(() => { });
        } else {
            video.pause();
        }
    }
    function seekVideo(value) {
        const video = ref.current;
        if (video && Number.isFinite(video.duration)) video.currentTime = Number(value);
    }
    function changeVolume(value) {
        const next = Number(value);
        setVolume(next);
        if (ref.current) ref.current.volume = next;
    }

    async function toggleFullscreen() {
        const frame = playerFrameRef.current;
        if (!frame) return;
        try {
            if (document.fullscreenElement === frame) await document.exitFullscreen();
            else await frame.requestFullscreen();
        } catch (err) {
            console.error("Fullscreen could not be opened:", err);
        }
    }

    function changeQuality(value) {
        setQuality(value);
        setIsLoading(true);
        const hls = hlsRef.current;
        if (hls) {
            hls.currentLevel = value === "auto" ? -1 : Number(value);
        }
    }

    useEffect(() => {
        let cancelled = false;

        setError("");
        setIsLoading(true);
        setDebug("Getting playback URL...");

        call(`/api/videos/${v.id}/playback`, token)
            .then((data) => {
                if (cancelled) return;
                setSrc(data.playlistUrl);
                setResume(data.lastPositionSeconds || 0);
                setDebug("Playback URL received. Loading stream...");
            })
            .catch((err) => {
                if (!cancelled) {
                    setError(err.message);
                    setIsLoading(false);
                    setDebug("Could not get playback URL.");
                }
            });

        return () => { cancelled = true; };
    }, [v.id, token]);

    useEffect(() => {
        const video = ref.current;
        if (!video || !src) return;

        let hls;
        let destroyed = false;
        setQualities([]);
        setQuality("auto");

        const showError = (message) => {
            if (!destroyed) {
                console.error("V-Cloud playback:", message);
                setError(message);
                setIsLoading(false);
                setDebug("Playback failed.");
            }
        };

        const onLoadStart = () => setIsLoading(true);
        const onWaiting = () => setIsLoading(true);
        const onCanPlay = () => setIsLoading(false);
        const onSeeking = () => setIsLoading(true);
        const onSeeked = () => setIsLoading(false);
        const onMetadata = () => {
            const knownDuration = Number(v.durationSeconds);
            const actualDuration = Number.isFinite(video.duration) ? video.duration : 0;
            if (resume > 0 && resume < (knownDuration > 0 ? knownDuration : actualDuration)) {
                video.currentTime = resume;
            }
            // HLS can report an increasing/incorrect duration as segments load.
            // Prefer the original uploaded duration saved in PostgreSQL.
            setDuration(knownDuration > 0 ? knownDuration : actualDuration);
            setDebug("Video loaded. Press Play to start.");
        };
        const onPlaying = () => {
            setIsLoading(false);
            setError("");
            setIsPlaying(true);
            setDebug("Video is playing.");
        };
        const onVideoError = () => {
            setIsLoading(false);
            const mediaError = video.error;
            if (mediaError) {
                showError(`Browser video error ${mediaError.code}: ${mediaError.message || "Unable to decode video."}`);
            }
        };

        const onPause = () => setIsPlaying(false);
        const knownDurationForPlayback = Number(v.durationSeconds);
        const stopAtKnownDuration = () => {
            const limit = knownDurationForPlayback > 0 ? knownDurationForPlayback : 0;
            if (limit > 0 && video.currentTime >= limit) {
                // HLS playlists can run longer than the original uploaded file.
                // Stop at the original duration instead of letting playback drift past it.
                video.pause();
                try {
                    if (Math.abs(video.currentTime - limit) > 0.15) video.currentTime = limit;
                } catch (_) { }
                setCurrentTime(limit);
                setDuration(limit);
                setIsPlaying(false);
                setDebug("Video ended. Press Replay to watch again.");
                return true;
            }
            return false;
        };
        const onTimeUpdate = () => {
            if (!stopAtKnownDuration()) setCurrentTime(video.currentTime || 0);
        };
        const onEnded = () => {
            const limit = knownDurationForPlayback > 0 ? knownDurationForPlayback : (Number.isFinite(video.duration) ? video.duration : video.currentTime);
            setCurrentTime(limit || 0);
            setIsPlaying(false);
            setDebug("Video ended. Press Replay to watch again.");
        };
        const onDurationChange = () => {
            const knownDuration = Number(v.durationSeconds);
            if (!(knownDuration > 0) && Number.isFinite(video.duration) && video.duration > 0) {
                setDuration(video.duration);
            }
        };
        video.addEventListener("loadstart", onLoadStart);
        video.addEventListener("waiting", onWaiting);
        video.addEventListener("canplay", onCanPlay);
        video.addEventListener("seeking", onSeeking);
        video.addEventListener("seeked", onSeeked);
        video.addEventListener("loadedmetadata", onMetadata);
        video.addEventListener("playing", onPlaying);
        video.addEventListener("pause", onPause);
        video.addEventListener("timeupdate", onTimeUpdate);
        video.addEventListener("ended", onEnded);
        video.addEventListener("durationchange", onDurationChange);
        video.addEventListener("error", onVideoError);

        // hls.js supports a manual quality selector in Chrome, Edge and Firefox.
        if (Hls.isSupported()) {
            hls = new Hls({
                debug: false,
                enableWorker: true,
                lowLatencyMode: false,
                startLevel: -1,
                capLevelToPlayerSize: false,
                // Keep startup buffering modest; allow a larger buffer if needed.
                maxBufferLength: 12,
                maxMaxBufferLength: 30,
                maxBufferSize: 60 * 1000 * 1000,
                backBufferLength: 30
            });
            hlsRef.current = hls;

            hls.on(Hls.Events.MEDIA_ATTACHED, () => {
                if (!destroyed) setDebug("Video attached. Loading playlist...");
            });

            hls.on(Hls.Events.MANIFEST_PARSED, (_event, data) => {
                if (destroyed) return;
                const levels = (data.levels || hls.levels || []).map((level, index) => ({
                    index,
                    height: level.height || 0,
                    label: level.height ? `${level.height}p` : `Quality ${index + 1}`
                }));
                setQualities(levels);
                setDebug("Playlist loaded. Choose a quality or leave Auto enabled.");
            });

            hls.on(Hls.Events.ERROR, (_event, data) => {
                console.error("HLS.js error:", data);
                if (!data.fatal || destroyed) return;
                if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
                    setDebug("Network error. Retrying stream...");
                    hls.startLoad();
                } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
                    setDebug("Recovering from media error...");
                    hls.recoverMediaError();
                } else {
                    showError(`HLS playback failed: ${data.details || data.type || "Unknown error"}`);
                    hls.destroy();
                    hlsRef.current = null;
                }
            });

            hls.loadSource(src);
            hls.attachMedia(video);
        } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
            video.src = src;
            setDebug("Using native HLS playback. Manual quality selection may not be available in this browser.");
        } else {
            showError("This browser supports neither hls.js nor native HLS playback.");
        }

        return () => {
            destroyed = true;
            video.removeEventListener("loadstart", onLoadStart);
            video.removeEventListener("waiting", onWaiting);
            video.removeEventListener("canplay", onCanPlay);
            video.removeEventListener("seeking", onSeeking);
            video.removeEventListener("seeked", onSeeked);
            video.removeEventListener("loadedmetadata", onMetadata);
            video.removeEventListener("playing", onPlaying);
            video.removeEventListener("pause", onPause);
            video.removeEventListener("timeupdate", onTimeUpdate);
            video.removeEventListener("ended", onEnded);
            video.removeEventListener("durationchange", onDurationChange);
            video.removeEventListener("error", onVideoError);
            if (hls) hls.destroy();
            if (hlsRef.current === hls) hlsRef.current = null;
            video.removeAttribute("src");
            video.load();
        };
    }, [src, resume]);

    useEffect(() => {
        const video = ref.current;
        if (!video) return;
        const saveProgress = () => {
            if (Number.isFinite(video.currentTime)) {
                call(`/api/videos/${v.id}/progress`, token, {
                    method: "PUT",
                    body: JSON.stringify({ lastPositionSeconds: video.currentTime })
                }).catch(() => { });
            }
        };
        const timer = setInterval(saveProgress, 10000);
        video.addEventListener("pause", saveProgress);
        return () => {
            clearInterval(timer);
            video.removeEventListener("pause", saveProgress);
        };
    }, [v.id, token]);

    useEffect(() => {
        const frame = playerFrameRef.current;
        if (!frame) return;
        const updateFullscreenStyle = () => {
            const isFullscreen = document.fullscreenElement === frame;
            frame.style.width = isFullscreen ? "100vw" : "100%";
            frame.style.height = isFullscreen ? "100vh" : "auto";
            const video = ref.current;
            if (video) {
                video.style.width = "100%";
                video.style.height = isFullscreen ? "100vh" : "auto";
                video.style.maxHeight = isFullscreen ? "100vh" : "65vh";
                video.style.objectFit = "contain";
            }
        };
        document.addEventListener("fullscreenchange", updateFullscreenStyle);
        return () => document.removeEventListener("fullscreenchange", updateFullscreenStyle);
    }, []);

    return (
        <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}>
            <div className="player-modal">
                <header>
                    <div><small>NOW PLAYING</small><h2>{v.title}</h2></div>
                    <button className="icon-btn" onClick={close}><X /></button>
                </header>

                {error && <div className="player-error"><p>{error}</p><small>Check the browser Console for details.</small></div>}
                {!error && <p className="player-status">{debug}</p>}

                <div ref={playerFrameRef} style={{ position: "relative", background: "#000", lineHeight: 0, minHeight: 320, display: "flex", alignItems: "center", justifyContent: "center" }} className="vcloud-player-frame">
                    <style>{`
                        @keyframes vcloud-loading-spin { to { transform: rotate(360deg); } }
                        @keyframes vcloud-loading-pulse { 0%,100% { opacity:.65; } 50% { opacity:1; } }
                    `}</style>
                    {isLoading && !error && (
                        <div role="status" aria-live="polite" aria-label="Loading video" style={{ position: "absolute", inset: 0, zIndex: 5, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14, background: "rgba(0,0,0,.48)", color: "#fff", pointerEvents: "none" }}>
                            <span style={{ display: "block", width: 52, height: 52, border: "4px solid rgba(255,255,255,.25)", borderTopColor: "#ff334f", borderRadius: "50%", animation: "vcloud-loading-spin .8s linear infinite", boxSizing: "border-box" }} />
                            <span style={{ fontSize: 14, fontWeight: 600, letterSpacing: ".04em", animation: "vcloud-loading-pulse 1.4s ease-in-out infinite" }}>Loading video…</span>
                        </div>
                    )}
                    <video
                        ref={ref}
                        playsInline
                        autoPlay
                        preload="auto"
                        onClick={togglePlayback}
                        style={{ display: "block", width: "100%", maxHeight: "65vh", background: "#000", cursor: "pointer" }}
                    />
                    <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, zIndex: 6, padding: "10px 14px 8px", color: "#fff", background: "linear-gradient(transparent, rgba(0,0,0,.88))", lineHeight: 1.2 }}>
                        <input
                            aria-label="Seek video"
                            type="range"
                            min="0"
                            max={duration || 0}
                            step="0.1"
                            value={Math.min(currentTime, duration || 0)}
                            onChange={(e) => seekVideo(e.target.value)}
                            style={{ display: "block", width: "100%", height: 4, margin: "0 0 10px", accentColor: "#fff", cursor: "pointer" }}
                        />
                        <div style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 30 }}>
                            <button type="button" onClick={togglePlayback} title={isPlaying ? "Pause" : (currentTime >= (duration || Infinity) ? "Replay" : "Play")} aria-label={isPlaying ? "Pause video" : (currentTime >= (duration || Infinity) ? "Replay video" : "Play video")} style={{ border: 0, background: "transparent", color: "#fff", fontSize: 19, cursor: "pointer", padding: 2, width: 28 }}>
                                {isPlaying ? "Ⅱ" : (currentTime >= (duration || Infinity) ? "↻" : "▶")}
                            </button>
                            <span style={{ fontSize: 12, whiteSpace: "nowrap" }}>{time(currentTime)} / {time(duration)}</span>
                            <div style={{ flex: 1 }} />
                            <span title="Volume" aria-hidden="true" style={{ fontSize: 18 }}>🔊</span>
                            <input aria-label="Volume" type="range" min="0" max="1" step="0.05" value={volume} onChange={(e) => changeVolume(e.target.value)} style={{ width: 64, accentColor: "#fff", cursor: "pointer" }} />
                            <label title="Choose video quality" style={{ display: "flex", alignItems: "center", gap: 4, padding: "5px 7px", borderRadius: 5, background: "rgba(30,28,36,.96)", border: "1px solid rgba(255,255,255,.25)", fontSize: 12, whiteSpace: "nowrap" }}>
                                <span aria-hidden="true">⚙</span>
                                <select value={quality} onChange={(e) => changeQuality(e.target.value)} disabled={!qualities.length} aria-label="Video quality" style={{ width: 72, background: "transparent", color: "#fff", border: 0, outline: 0, fontSize: 12, cursor: qualities.length ? "pointer" : "not-allowed" }}>
                                    <option style={{ color: "#111" }} value="auto">Auto</option>
                                    {qualities.map((q) => <option style={{ color: "#111" }} key={q.index} value={String(q.index)}>{q.label}</option>)}
                                </select>
                            </label>
                            <button type="button" onClick={toggleFullscreen} title="Fullscreen" aria-label="Fullscreen video" style={{ border: 0, borderRadius: 5, padding: "5px 8px", color: "#fff", background: "rgba(30,28,36,.96)", cursor: "pointer", fontSize: 19, lineHeight: 1 }}>⛶</button>
                        </div>
                    </div>
                </div>

                <section style={{ padding: "18px 20px", color: "#f4f1ff", background: "#17151d", borderTop: "1px solid rgba(255,255,255,.08)" }}>
                    <h3 style={{ margin: "0 0 8px", fontSize: 16, fontWeight: 700 }}>About this video</h3>
                    <p style={{ margin: 0, color: "#b8b2c8", fontSize: 14, lineHeight: 1.65, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
                        {typeof v.description === "string" && v.description.trim() ? v.description : "No description provided for this video."}
                    </p>
                </section>

                <footer>
                    <span><ShieldCheck /> HLS adaptive streaming</span>
                    <span>Progress saves automatically</span>
                </footer>
            </div>
        </div>
    );
}
function ExplorePage({ exploreSearch, ES, refreshExplore, exploreVideos, exploreError, exploreLoading, P }) {
    return <div className="heading-row">
        <div className="eyebrow"><Search size={14} /> DISCOVER SOMETHING TO WATCH</div>
        <h1>Explore videos</h1>
        <p>Browse videos shared by everyone in V-Cloud.</p>
        <div className="toolbar">
            <div className="search"><Search /><input type="search" value={exploreSearch} onChange={e => ES(e.target.value)} onKeyDown={e => { if (e.key === "Enter") refreshExplore(exploreSearch); }} placeholder="Search video titles and descriptions…" aria-label="Search all videos" /></div>
            <button className="primary" onClick={() => refreshExplore(exploreSearch)}><Search size={16} /> Search</button>
            <button className="secondary" onClick={() => { ES(""); refreshExplore(""); }}><RefreshCw /> Reset</button>
        </div>
        <div className="section-head"><div><h2>Ready to watch</h2><p>{exploreVideos.length} {exploreVideos.length === 1 ? "video" : "videos"} found</p></div><button className="secondary" onClick={() => refreshExplore(exploreSearch)}><RefreshCw /> Refresh</button></div>
        {exploreError && <div className="error">{exploreError}</div>}
        {exploreLoading ? <div className="empty"><LoaderCircle className="spin" /> Loading Explore…</div> : exploreVideos.length ? <div className="grid">{exploreVideos.map(v => <Tile key={v.id} v={v} play={P} />)}</div> : <div className="empty empty-card"><span><Film /></span><h3>{exploreSearch ? "No matching videos" : "No videos to explore yet"}</h3><p>{exploreSearch ? "Try another title or description." : "When users finish uploading and processing videos, they will appear here."}</p></div>}
    </div>;
}

function Dashboard({ token, user, logout }) {
    const [page, Page] = useState("overview");
    const [videos, V] = useState([]);
    const [exploreVideos, EV] = useState([]);
    const [loading, L] = useState(true);
    const [exploreLoading, EL] = useState(false);
    const [error, E] = useState("");
    const [exploreError, EE] = useState("");
    const [search, S] = useState("");
    const [exploreSearch, ES] = useState("");
    const exploreRequestId = useRef(0);
    const [playing, P] = useState(null);

    async function refresh() {
        L(true); E("");
        try { V((await call("/api/videos", token)).videos || []); }
        catch (e) { E(e.message); }
        finally { L(false); }
    }

    async function refreshExplore(searchText = exploreSearch) {
        const requestId = ++exploreRequestId.current;
        EL(true);
        EE("");
        try {
            const query = new URLSearchParams();
            const term = String(searchText || "").trim();
            if (term) query.set("search", term);
            const suffix = query.toString() ? `?${query.toString()}` : "";
            const result = await call(`/api/explore${suffix}`, token);
            // Ignore older responses if the user has already typed a newer query.
            if (requestId === exploreRequestId.current) EV(Array.isArray(result.videos) ? result.videos : []);
        } catch (e) {
            if (requestId === exploreRequestId.current) EE(e.message);
        } finally {
            if (requestId === exploreRequestId.current) EL(false);
        }
    }

    useEffect(() => { refresh(); }, []);
    // Search automatically as the user types, with a short debounce to avoid
    // sending a request for every keystroke. Enter and the Search button still work.
    useEffect(() => {
        if (page !== "explore") return;
        const timer = setTimeout(() => refreshExplore(exploreSearch), 300);
        return () => clearTimeout(timer);
    }, [page, exploreSearch]);

    const ready = videos.filter(v => v.status === "READY").length;
    const processing = videos.filter(v => ["PROCESSING", "UPLOADING"].includes(v.status)).length;
    const filtered = useMemo(() => videos.filter(v => v.title.toLowerCase().includes(search.toLowerCase())), [videos, search]);



    return <div className="app">
        <Sidebar page={page} setPage={Page} user={user} logout={logout} />
        <main className="main">
            <header className="topbar"><div>Workspace <i>/</i> <b>{page === "overview" ? "Overview" : page === "library" ? "My library" : page === "explore" ? "Explore videos" : "Upload video"}</b></div><span className="cloud-online"><i /> Cloud workspace</span></header>
            {page === "upload" ? <UploadPage token={token} refresh={refresh} go={Page} /> : page === "explore" ? <div className="content"><ExplorePage exploreSearch={exploreSearch} ES={ES} refreshExplore={refreshExplore} exploreVideos={exploreVideos} exploreError={exploreError} exploreLoading={exploreLoading} P={P} /></div> : <div className="content">
                {page === "overview" ? <>
                    <section className="hero"><div className="eyebrow"><Sparkles size={14} /> YOUR VIDEO WORKSPACE</div><h1>Every story has<br />a place <em>here.</em></h1><p>Your personal cloud library. Upload, process, and stream your videos from anywhere.</p><button className="white-btn" onClick={() => Page("upload")}><Plus size={16} /> Upload a video <ArrowRight size={16} /></button><div className="hero-visual"><div className="ring ring1" /><div className="ring ring2" /><div className="hero-clapper"><Clapperboard size={55} /><span><Play size={13} fill="currentColor" /></span></div><small className="float top"><Activity /> Adaptive streaming</small><small className="float bottom"><Cloud /> Google Cloud</small></div></section>
                    <div className="section-head"><div><h2>Your workspace</h2><p>A quick look at your video library.</p></div><button className="secondary" onClick={refresh}><RefreshCw /> Refresh</button></div>
                    <div className="stats"><div><span className="stat-icon purple"><Film /></span><b>{videos.length}</b><strong>Total videos</strong><small>In your library</small></div><div><span className="stat-icon green"><Check /></span><b>{ready}</b><strong>Ready to watch</strong><small>Processed for streaming</small></div><div><span className="stat-icon orange"><Activity /></span><b>{processing}</b><strong>In progress</strong><small>Cloud processing</small></div><div><span className="stat-icon blue"><HardDrive /></span><b>{size(videos.reduce((a, v) => a + (v.fileSizeBytes || 0), 0))}</b><strong>Uploaded data</strong><small>Original file sizes</small></div></div>
                    <div className="section-head recent"><div><h2>Recently added</h2><p>Your latest uploads and their status.</p></div><button className="link-btn" onClick={() => Page("library")}>View library <ArrowRight /></button></div>
                    {error && <div className="error">{error}</div>}{loading ? <div className="empty"><LoaderCircle className="spin" /> Loading your library…</div> : videos.length ? <div className="grid">{videos.slice(0, 4).map(v => <Tile key={v.id} v={v} play={P} />)}</div> : <div className="empty empty-card"><span><Film /></span><h3>Your next favorite starts here</h3><p>Upload a video to start building your library.</p><button className="primary" onClick={() => Page("upload")}><CloudUpload /> Upload your first video</button></div>}
                </> : <>
                    <div className="heading-row"><div className="eyebrow"><Film size={14} /> YOUR COLLECTION</div><h1>My library</h1><p>All your uploads, together in one place.</p><button className="primary" onClick={() => Page("upload")}><Plus /> Upload video</button></div>
                    <div className="toolbar"><div className="search"><Search /><input value={search} onChange={e => S(e.target.value)} placeholder="Search your videos…" /></div><button className="secondary" onClick={refresh}><RefreshCw /> Refresh</button><small>{filtered.length} videos</small></div>
                    {error && <div className="error">{error}</div>}{loading ? <div className="empty"><LoaderCircle className="spin" /> Loading your library…</div> : filtered.length ? <div className="grid">{filtered.map(v => <Tile key={v.id} v={v} play={P} />)}</div> : <div className="empty empty-card"><span><Film /></span><h3>{search ? "No matching videos" : "Your library is waiting"}</h3><p>{search ? "Try a different search term." : "Upload your first video to see it here."}</p><button className="primary" onClick={() => Page("upload")}><CloudUpload /> Upload video</button></div>}
                </>}
            </div>}
            <footer className="app-footer"><span>© 2026 V-Cloud</span><span><i /> Built for smooth streaming</span></footer>
        </main>
        {playing && <Player v={playing} token={token} close={() => P(null)} />}
    </div>;
}
export default function App() { const [sess, Set] = useState(() => { try { return JSON.parse(localStorage.getItem("cloudstream-session") || "null") } catch { return null } }); function done(d) { localStorage.setItem("cloudstream-session", JSON.stringify(d)); Set(d) } function logout() { localStorage.removeItem("cloudstream-session"); Set(null) } return sess?.token ? <Dashboard token={sess.token} user={sess.user} logout={logout} /> : <Auth done={done} /> }