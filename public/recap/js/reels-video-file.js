const READ_TIMEOUT = 10_000;
const MAX_SIDE = 1440;
const FRAME_POSITIONS = [0.15, 0.5, 0.85];

function waitForMedia(video, event, start) {
  return new Promise((resolve, reject) => {
    const clear = () => {
      clearTimeout(timer);
      video.removeEventListener(event, success);
      video.removeEventListener("error", failure);
    };
    const success = () => { clear(); resolve(); };
    const failure = () => {
      clear();
      reject(new Error("동영상을 읽지 못했어요. MP4, MOV 또는 WebM 파일을 골라 주세요."));
    };
    const timer = setTimeout(failure, READ_TIMEOUT);
    video.addEventListener(event, success, { once: true });
    video.addEventListener("error", failure, { once: true });
    try { start?.(); } catch { failure(); }
  });
}

export async function videoFrameFiles(file, room) {
  if (!file.size || (!file.type.startsWith("video/") && !/\.(mp4|mov|m4v|webm)$/i.test(file.name))) {
    throw new Error("MP4, MOV 또는 WebM 동영상 파일을 골라 주세요.");
  }
  if (room <= 0) return [];

  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.preload = "auto";
  video.muted = true;
  video.playsInline = true;
  const canvas = document.createElement("canvas");
  try {
    await waitForMedia(video, "loadedmetadata", () => { video.src = url; });
    if (!Number.isFinite(video.duration) || video.duration <= 0 || !video.videoWidth || !video.videoHeight) {
      throw new Error("장면이 들어 있는 동영상 파일을 골라 주세요.");
    }

    const scale = Math.min(1, MAX_SIDE / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("이 브라우저에서 동영상 장면을 읽지 못했어요.");

    const positions = room === 1 ? [0.5] : room === 2 ? [0.2, 0.8] : FRAME_POSITIONS;
    const frames = [];
    for (const position of positions) {
      const time = video.duration * position;
      if (Math.abs(video.currentTime - time) >= 0.001) {
        await waitForMedia(video, "seeked", () => { video.currentTime = time; });
      }
      if (video.readyState < 2) await waitForMedia(video, "canplay");
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.88));
      if (!blob) throw new Error("동영상 장면을 저장하지 못했어요.");
      frames.push(new File([blob], `video-frame-${frames.length + 1}.jpg`, { type: "image/jpeg" }));
    }
    return frames;
  } finally {
    canvas.width = canvas.height = 0;
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}
