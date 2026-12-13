"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import Icon from "./icons";
import type { BriefAttachment } from "./workspace-store";
import styles from "./brief-detail.module.css";
import { useAccountPlan } from "../../../features/plans/hooks";

import { readAttachmentFile } from "../../../features/planning/lib/attachment-files";

const MAX_BYTES = 1_048_576;
const MAX_TOTAL = 2_800_000;
const supportedImage = /^image\/(png|jpeg|webp|gif)$/;
const supportedAudio = /^audio\/(webm|ogg|wav|mpeg|mp4|x-wav)(;codecs=[^;,]+)?$/;

function asDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("This file could not be read."));
    reader.readAsDataURL(file);
  });
}

export function BriefAttachments({ files, onChange, onError, onBusyChange }: { files: BriefAttachment[]; onChange: (files: BriefAttachment[]) => void; onError: (error: string) => void; onBusyChange: (busy: boolean) => void }) {
  const account = useAccountPlan();
  const imageInput = useRef<HTMLInputElement>(null);
  const audioInput = useRef<HTMLInputElement>(null);
  const documentInput = useRef<HTMLInputElement>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const limit = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mounted = useRef(false);
  const latestFiles = useRef(files);
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => { latestFiles.current = files; }, [files]);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (timer.current) clearInterval(timer.current);
      if (limit.current) clearTimeout(limit.current);
      if (recorder.current) { recorder.current.onstop = null; if (recorder.current.state !== "inactive") recorder.current.stop(); }
      stream.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  function commit(incoming: BriefAttachment[]) {
    const next = [...latestFiles.current, ...incoming];
    if (next.length > 4) { onError("Add up to 4 attachments to a detail."); return; }
    if (next.reduce((sum, file) => sum + (file.storagePath ? 0 : file.dataUrl.length), 0) > MAX_TOTAL) { onError("These attachments are too large together. Remove a file or use smaller images."); return; }
    latestFiles.current = next;
    onError(""); onChange(next);
  }

  async function upload(event: ChangeEvent<HTMLInputElement>, kind: "image" | "audio" | "document") {
    if (!account.allow(kind === "image" ? "briefImages" : "files")) { event.target.value = ""; return; }
    const selected = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!selected.length) return;
    if (selected.length + latestFiles.current.length > 4) { onError("Add up to 4 attachments to a detail."); return; }
    if (kind !== "document" && selected.some((file) => !(kind === "image" ? supportedImage : supportedAudio).test(file.type))) { onError(kind === "image" ? "Choose PNG, JPG, WebP, or GIF images." : "Choose a WebM, MP3, MP4, OGG, or WAV audio file."); return; }
    if (selected.some((file) => file.size > MAX_BYTES)) { onError("Choose files smaller than 1 MB each."); return; }
    setBusy(true); onBusyChange(true);
    try {
      const incoming = await Promise.all(selected.map(readAttachmentFile));
      if (mounted.current) commit(incoming);
    } catch { if (mounted.current) onError("A file could not be read. Please try again."); }
    finally { if (mounted.current) { setBusy(false); onBusyChange(false); } }
  }

  async function startRecording() {
    if (!account.allow("files")) return;
    if (latestFiles.current.length >= 4) { onError("Remove an attachment before recording another voice note."); return; }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") { onError("Voice recording is unavailable in this browser. You can upload an audio file instead."); return; }
    setBusy(true); onBusyChange(true); onError("");
    let recordingStarted = false;
    try {
      const audioStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mounted.current) { audioStream.getTracks().forEach((track) => track.stop()); return; }
      stream.current = audioStream;
      const mimeType = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg"].find((type) => MediaRecorder.isTypeSupported(type));
      const activeRecorder = new MediaRecorder(audioStream, { ...(mimeType ? { mimeType } : {}), audioBitsPerSecond: 32000 });
      recorder.current = activeRecorder;
      const chunks: Blob[] = [];
      activeRecorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      activeRecorder.onstop = async () => {
        if (timer.current) clearInterval(timer.current);
        if (limit.current) clearTimeout(limit.current);
        audioStream.getTracks().forEach((track) => track.stop());
        try {
          const type = activeRecorder.mimeType || mimeType || "audio/webm";
          const audio = new Blob(chunks, { type });
          if (!audio.size) { if (mounted.current) onError("No audio was captured. Please try again."); return; }
          if (audio.size > MAX_BYTES || !supportedAudio.test(type)) { if (mounted.current) onError("This recording could not be attached. Try a shorter recording or upload an audio file."); return; }
          const dataUrl = await asDataUrl(audio);
          if (mounted.current) commit([{ id: crypto.randomUUID(), kind: "audio", name: "Voice note", mimeType: type, dataUrl }]);
        } catch { if (mounted.current) onError("The voice note could not be attached. Please try again."); }
        finally { if (mounted.current) { setRecording(false); setBusy(false); onBusyChange(false); } }
      };
      activeRecorder.start(); recordingStarted = true; setSeconds(0); setRecording(true);
      timer.current = setInterval(() => setSeconds((value) => value + 1), 1000);
      limit.current = setTimeout(() => { if (activeRecorder.state === "recording") activeRecorder.stop(); }, 60_000);
    } catch {
      stream.current?.getTracks().forEach((track) => track.stop());
      if (mounted.current) onError("Could not access a microphone. Check browser permission or upload an audio file.");
    } finally {
      if (!recordingStarted && mounted.current) { setBusy(false); onBusyChange(false); }
    }
  }

  return <section className={styles.attachmentSection} aria-label="Attachments">
    <div className={styles.attachmentHeading}><span>Files, images &amp; voice notes</span><small>{files.length}/4 attachments</small></div>
    <div className={styles.attachmentTools}>
      <button type="button" disabled={busy || files.length >= 4} onClick={() => { if (account.allow("briefImages")) imageInput.current?.click(); }}><Icon name="image" size={17} />Add images</button>
      <button type="button" disabled={busy && !recording} onClick={() => { if (recording) { if (recorder.current?.state === "recording") recorder.current.stop(); } else void startRecording(); }}><Icon name={recording ? "stop" : "mic"} size={17} />{recording ? `Stop recording · ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}` : "Record voice note"}</button>
      <button type="button" disabled={busy || files.length >= 4} onClick={() => { if (account.allow("files")) audioInput.current?.click(); }}><Icon name="attachment" size={17} />Upload audio</button>
      <button type="button" disabled={busy || files.length >= 4} onClick={() => { if (account.allow("files")) documentInput.current?.click(); }}><Icon name="attachment" size={17} />Add documents</button>
    </div>
    <input ref={documentInput} type="file" accept=".pdf,.docx,.txt,.md,.csv,.json" multiple hidden aria-label="Attach documents" onChange={(event) => void upload(event, "document")} />
    <input ref={imageInput} type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple hidden aria-label="Attach images" onChange={(event) => void upload(event, "image")} />
    <input ref={audioInput} type="file" accept="audio/webm,audio/ogg,audio/wav,audio/mpeg,audio/mp4,audio/x-wav" multiple hidden aria-label="Attach audio" onChange={(event) => void upload(event, "audio")} />
    <p className={styles.attachmentHint}>{recording ? "Recording... Stop when you’re finished. Maximum 60 seconds." : "Up to 4 files, 1 MB each. Attachments upload to your private workspace when you save this detail."}</p>
    <BriefAttachmentPreview files={files} onRemove={busy ? undefined : (id) => onChange(files.filter((file) => file.id !== id))} />
  </section>;
}

export function BriefAttachmentPreview({ files, onRemove }: { files: BriefAttachment[]; onRemove?: (id: string) => void }) {
  const account = useAccountPlan();
  if (!files.length) return null;
  return <div className={styles.attachmentGrid}>{files.map((file) => {
    const allowed = account.data?.files === true || (file.kind === "image" && account.data?.briefImages === true);
    if (!allowed || !file.dataUrl) return <figure className={styles.attachmentCard} key={file.id}>
      <figcaption>{file.name}</figcaption>
      <button type="button" className={styles.secondary} onClick={() => account.allow(file.kind === "image" ? "briefImages" : "files")}><Icon name="lock" size={15} />{file.kind === "image" ? "Image preview unavailable" : "Audio and documents require a paid plan"}</button>
      {onRemove && <button type="button" onClick={() => onRemove(file.id)} aria-label={`Remove attachment ${file.name}`}>Remove</button>}
    </figure>;
    return <figure className={styles.attachmentCard} key={file.id}>
    {file.kind === "image" ? <Image src={file.dataUrl} alt={file.name} width={480} height={300} unoptimized className={styles.attachmentImage} /> : file.kind === "document" ? <a href={file.dataUrl} target="_blank" rel="noreferrer">Open {file.name}</a> : <audio src={file.dataUrl} controls preload="metadata" aria-label={file.name}>Your browser does not support audio playback.</audio>}
    <figcaption><span>{file.name}</span><a href={file.dataUrl} download={file.kind === "audio" && file.name === "Voice note" ? (file.mimeType.includes("mp4") ? "voice-note.m4a" : file.mimeType.includes("ogg") ? "voice-note.ogg" : "voice-note.webm") : file.name} aria-label={`Download ${file.name}`}><Icon name="download" size={15} /></a>{onRemove && <button type="button" onClick={() => onRemove(file.id)} aria-label={`Remove attachment ${file.name}`}><Icon name="close" size={15} /></button>}</figcaption>
  </figure>; })}</div>;
}
