const ffprobe = require("ffprobe-static");
const { execFile } = require("child_process");

const videoPath = `${process.env.TEMP}\\cloudstream-segment.ts`;

execFile(
    ffprobe.path,
    [
        "-v", "error",
        "-show_entries",
        "stream=codec_type,codec_name,profile,width,height,pix_fmt",
        "-of", "json",
        videoPath
    ],
    (error, stdout, stderr) => {
        if (error) {
            console.error("FFprobe failed:", stderr || error.message);
            return;
        }

        console.log("Video stream details:");
        console.log(stdout);
    }
);