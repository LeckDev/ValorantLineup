// Fenêtre cachée : garde le flux de l'écran ouvert pour saisir l'image à l'instant de l'appui
import type { CaptureApi } from '../preload/capture-preload';

declare const captureApi: CaptureApi;

const video = document.querySelector('video')!;
let wanted = 0; // change à chaque demande : un flux arrivé trop tard est refermé

const close = (stream: MediaProvider | null) => (stream as MediaStream | null)?.getTracks().forEach((t) => t.stop());

function stop(): void {
  wanted++;
  close(video.srcObject);
  video.srcObject = null;
}

captureApi.onStop(stop);

captureApi.onStart(async (id, width, height) => {
  stop();
  const me = wanted;
  // Contraintes propres à Chromium, absentes des types standard
  const screen = {
    mandatory: {
      chromeMediaSource: 'desktop',
      chromeMediaSourceId: id,
      minWidth: width,
      maxWidth: width,
      minHeight: height,
      maxHeight: height,
      maxFrameRate: 60,
    },
  } as MediaTrackConstraints;
  const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: screen });
  if (me !== wanted) return close(stream);
  video.srcObject = stream;
});

captureApi.onGrab((kind) => {
  if (!video.videoWidth) return;
  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  canvas.getContext('2d')!.drawImage(video, 0, 0);
  canvas.toBlob(async (blob) => {
    if (blob) captureApi.sendFrame(kind, new Uint8Array(await blob.arrayBuffer()));
  }, 'image/png');
});
