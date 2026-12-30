"use client";
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Camera, CameraOff, Loader2, RefreshCw, Save, Upload } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { findBlobs, hsvToHex, sampleMarker, snapToMarkers, stickerTargets, STICKER_GUIDE, type Marker } from "@/lib/posture-markers";
import { BONES, KEY_POINTS, KINDS, LM, STATUS_COLOR, buildAnalysis, computeMetrics, isSide, isSquat, type Pt, type PostureKind } from "@/lib/posture";

// A leitura dos pontos do corpo roda no aparelho do personal (nenhuma imagem sai daqui para análise).
// Só o leitor (código e modelo) é baixado de CDNs públicos.
const VISION = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";
const MODEL = "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task";

type Pose = { detect: (c: HTMLCanvasElement) => { landmarks?: { x: number; y: number; visibility?: number }[][] } };
let posePromise: Promise<Pose> | null = null;
function getPose(): Promise<Pose> {
  if (!posePromise) {
    posePromise = (async () => {
      const url = `${VISION}/vision_bundle.mjs`;
      const mod = await import(/* webpackIgnore: true */ url);
      const files = await mod.FilesetResolver.forVisionTasks(`${VISION}/wasm`);
      const make = (delegate: "GPU" | "CPU") => mod.PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: "IMAGE", numPoses: 1 });
      try { return (await make("GPU")) as Pose; } catch { return (await make("CPU")) as Pose; }
    })();
    posePromise.catch(() => { posePromise = null; });
  }
  return posePromise;
}

async function detect(canvas: HTMLCanvasElement): Promise<Pt[] | null> {
  const pose = await getPose();
  const l = pose.detect(canvas)?.landmarks?.[0];
  if (!l || l.length < 29) return null;
  return l.map(p => ({ x: p.x, y: p.y, v: p.visibility }));
}

const MAX_SIDE = 1280;
const inputCls = "input w-full";

type Best = { canvas: HTMLCanvasElement; lm: Pt[]; y: number };

type Props = {
  action: (fd: FormData) => Promise<void>;
  students: { id: string; full_name: string }[];
  defaultStudent: string;
  adminId: string;
  today: string;
  marker: Marker | null;
  saveMarker: (m: Marker | null) => Promise<void>;
};

export default function PostureCapture({ action, students, defaultStudent, adminId, today, marker: initialMarker, saveMarker }: Props) {
  const [studentId, setStudentId] = useState(defaultStudent);
  const [date, setDate] = useState(today);
  const [kind, setKind] = useState<PostureKind>("frente");
  const [consent, setConsent] = useState(false);
  const [lm, setLm] = useState<Pt[] | null>(null);
  const [size, setSize] = useState({ w: 4, h: 3 });
  const [hasFrame, setHasFrame] = useState(false);
  const [live, setLive] = useState(false);
  const [tracking, setTracking] = useState(false);
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [busy, setBusy] = useState("");
  const cancelRef = useRef(false);
  const [modelState, setModelState] = useState<"loading" | "ok" | "erro">("loading");
  const [err, setErr] = useState("");
  const [analysis, setAnalysis] = useState("");
  const [edited, setEdited] = useState(false);
  const [saving, startSave] = useTransition();
  const [marker, setMarker] = useState<Marker | null>(initialMarker);
  const [pick, setPick] = useState(false);
  const [found, setFound] = useState<{ n: number; total: number } | null>(null);
  const markerRef = useRef<Marker | null>(initialMarker);
  const kindRef = useRef<PostureKind>("frente");
  markerRef.current = marker;
  kindRef.current = kind;

  const viewRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef<HTMLCanvasElement | null>(null);
  const bestRef = useRef<Best | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const liveRef = useRef(false);
  const trackingRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dragRef = useRef<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const metrics = useMemo(() => (lm ? computeMetrics(kind, lm, size.w, size.h) : []), [kind, lm, size]);

  useEffect(() => { getPose().then(() => setModelState("ok")).catch(() => setModelState("erro")); }, []);

  useEffect(() => {
    if (!edited) setAnalysis(lm ? buildAnalysis(kind, metrics) : "");
  }, [kind, metrics, lm, edited]);

  async function read(c: HTMLCanvasElement): Promise<Pt[] | null> {
    const pts = await detect(c);
    const m = markerRef.current;
    if (!pts || !m) { setFound(null); return pts; }
    const r = snapToMarkers(pts, findBlobs(c, m), c.width, c.height, stickerTargets(kindRef.current, pts));
    setFound({ n: r.found, total: r.total });
    return r.lm;
  }

  function frameCanvas() {
    if (!frameRef.current) frameRef.current = document.createElement("canvas");
    return frameRef.current;
  }
  function sizeFrame(sw: number, sh: number) {
    const sc = Math.min(1, MAX_SIDE / Math.max(sw, sh));
    const w = Math.max(2, Math.round(sw * sc)), h = Math.max(2, Math.round(sh * sc));
    const c = frameCanvas();
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    setSize(s => (s.w === w && s.h === h ? s : { w, h }));
    return c;
  }

  // ---------- desenho ----------
  const draw = useCallback(() => {
    const c = viewRef.current, fr = frameRef.current;
    if (!c || !fr || !hasFrame) return;
    if (c.width !== fr.width || c.height !== fr.height) { c.width = fr.width; c.height = fr.height; }
    const ctx = c.getContext("2d"); if (!ctx) return;
    ctx.drawImage(fr, 0, 0);
    if (!lm) return;
    const W = c.width, H = c.height, lw = Math.max(2, W / 380), r = Math.max(5, W / 120);
    const P = (i: number) => ({ x: lm[i].x * W, y: lm[i].y * H });
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(255,255,255,.55)"; ctx.lineWidth = lw;
    for (const [a, b] of BONES) { const A = P(a), B = P(b); ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke(); }
    const gold = "#F3D48B";
    const side = isSide(kind);
    // linha de prumo
    const ax = (P(LM.anL).x + P(LM.anR).x) / 2;
    ctx.save(); ctx.setLineDash([lw * 3, lw * 3]); ctx.strokeStyle = "#D6A84F"; ctx.lineWidth = lw * .8;
    ctx.beginPath(); ctx.moveTo(ax, 0); ctx.lineTo(ax, H); ctx.stroke(); ctx.restore();
    if (!side) {
      ctx.strokeStyle = gold; ctx.lineWidth = lw * 1.4;
      for (const [a, b] of [[LM.shL, LM.shR], [LM.hipL, LM.hipR]] as const) { const A = P(a), B = P(b); ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke(); }
    }
    for (const i of KEY_POINTS) {
      const p = P(i); ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fillStyle = "#E3B85F"; ctx.fill(); ctx.lineWidth = lw * .7; ctx.strokeStyle = "#000"; ctx.stroke();
      if (lm[i].s) { ctx.beginPath(); ctx.arc(p.x, p.y, r + lw * 2, 0, Math.PI * 2); ctx.strokeStyle = "#fff"; ctx.lineWidth = lw * .9; ctx.stroke(); }
    }
  }, [lm, kind, hasFrame]);
  useEffect(() => { draw(); }, [draw, size]);

  // ---------- câmera ao vivo ----------
  function stopCamera() {
    liveRef.current = false; trackingRef.current = false;
    if (timerRef.current) clearTimeout(timerRef.current);
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    setLive(false); setTracking(false);
  }
  useEffect(() => () => { liveRef.current = false; if (timerRef.current) clearTimeout(timerRef.current); streamRef.current?.getTracks().forEach(t => t.stop()); }, []);

  function considerBest(pts: Pt[]) {
    const ids = [LM.hipL, LM.hipR, LM.knL, LM.knR, LM.anL, LM.anR];
    if (ids.some(i => (pts[i].v ?? 1) < 0.5)) return;
    const y = (pts[LM.hipL].y + pts[LM.hipR].y) / 2;
    if (!bestRef.current || y > bestRef.current.y) {
      const copy = document.createElement("canvas"); const fr = frameCanvas();
      copy.width = fr.width; copy.height = fr.height; copy.getContext("2d")?.drawImage(fr, 0, 0);
      bestRef.current = { canvas: copy, lm: pts, y };
    }
  }

  async function startCamera(mode = facingMode) {
    setErr(""); stopCamera();
    if (!navigator.mediaDevices?.getUserMedia) { setErr("Este navegador não liberou a câmera. Use \"Enviar foto ou vídeo\"."); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: mode, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      streamRef.current = stream;
      const v = videoRef.current!; v.srcObject = stream; await v.play();
      liveRef.current = true; setLive(true); setHasFrame(true); bestRef.current = null; setEdited(false);
      const loop = async () => {
        if (!liveRef.current) return;
        const vid = videoRef.current!;
        if (vid.readyState >= 2 && vid.videoWidth) {
          const c = sizeFrame(vid.videoWidth, vid.videoHeight);
          c.getContext("2d")?.drawImage(vid, 0, 0, c.width, c.height);
          try {
            const pts = await read(c);
            if (liveRef.current) { setLm(pts); if (pts && trackingRef.current) considerBest(pts); }
          } catch { /* próximo quadro */ }
        }
        if (liveRef.current) timerRef.current = setTimeout(loop, 90);
      };
      loop();
    } catch {
      setErr("Não consegui abrir a câmera. Libere a permissão do navegador ou use \"Enviar foto ou vídeo\".");
    }
  }

  function capture() {
    // congela o quadro atual
    const pts = lm;
    stopCamera();
    if (!pts) setErr("Não encontrei o corpo no quadro. Tente de novo com o corpo inteiro na imagem.");
    setEdited(false);
  }
  function startTracking() { bestRef.current = null; trackingRef.current = true; setTracking(true); }
  function stopTracking() {
    const best = bestRef.current as Best | null;
    stopCamera();
    if (best) {
      const c = sizeFrame(best.canvas.width, best.canvas.height);
      c.getContext("2d")?.drawImage(best.canvas, 0, 0, c.width, c.height);
      setLm(best.lm); setEdited(false);
    } else setErr("Não vi o agachamento completo (quadril, joelhos e tornozelos). Tente de novo com o corpo inteiro na imagem.");
  }

  // ---------- arquivo ----------
  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]; e.target.value = "";
    if (!file) return;
    setErr(""); stopCamera(); setEdited(false);
    try {
      if (file.type.startsWith("video/")) await scanVideo(file);
      else if (file.type.startsWith("image/")) await scanImage(file);
      else setErr("Envie uma foto ou um vídeo.");
    } catch { setErr("Não consegui ler esse arquivo. Tente outro."); }
    setBusy("");
  }
  async function scanImage(file: File) {
    setBusy("Lendo a foto...");
    let bmp: ImageBitmap;
    try { bmp = await createImageBitmap(file, { imageOrientation: "from-image" }); } catch { bmp = await createImageBitmap(file); }
    const c = sizeFrame(bmp.width, bmp.height);
    c.getContext("2d")?.drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close();
    setHasFrame(true);
    const pts = await read(c);
    setLm(pts);
    if (!pts) setErr("Não encontrei o corpo inteiro nessa foto. Tente outra com o aluno de corpo inteiro.");
  }
  async function scanVideo(file: File) {
    const url = URL.createObjectURL(file);
    try {
      const v = document.createElement("video");
      v.muted = true; v.playsInline = true; v.preload = "auto"; v.src = url;
      await new Promise<void>((ok, bad) => { v.onloadeddata = () => ok(); v.onerror = () => bad(new Error("video")); });
      const dur = Math.min(v.duration || 0, 60);
      if (!dur) throw new Error("video");
      const step = Math.max(0.1, dur / 150);
      bestRef.current = null;
      let last = null as Pt[] | null;
      cancelRef.current = false;
      for (let t = 0, n = 0; t < dur; t += step, n++) {
        if (cancelRef.current) break;
        setBusy(`Analisando o vídeo... ${Math.round((t / dur) * 100)}%`);
        await new Promise<void>(ok => { const done = () => { v.removeEventListener("seeked", done); ok(); }; v.addEventListener("seeked", done); v.currentTime = t; setTimeout(done, 3000); });
        const c = sizeFrame(v.videoWidth, v.videoHeight);
        c.getContext("2d")?.drawImage(v, 0, 0, c.width, c.height);
        const pts = await read(c);
        if (pts) { last = pts; considerBest(pts); }
      }
      if (cancelRef.current) { cancelRef.current = false; setErr("Análise cancelada."); return; }
      const best = bestRef.current as Best | null;
      if (best) {
        const c = sizeFrame(best.canvas.width, best.canvas.height);
        c.getContext("2d")?.drawImage(best.canvas, 0, 0, c.width, c.height);
        setHasFrame(true); setLm(best.lm);
      } else if (last) { setHasFrame(true); setLm(last); }
      else setErr("Não encontrei o aluno no vídeo. Tente com o corpo inteiro no enquadramento.");
    } finally { URL.revokeObjectURL(url); }
  }

  // ---------- arrastar pontos ----------
  function pos(e: React.PointerEvent<HTMLCanvasElement>) {
    const c = viewRef.current!, r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width), y: ((e.clientY - r.top) / r.height), scale: c.width / r.width };
  }
  async function pickColor(x: number, y: number) {
    setPick(false);
    const fr = frameRef.current; if (!fr) return;
    const m = sampleMarker(fr, x, y);
    if (!m) return setErr("Não consegui ler a cor aí. Toque bem no meio do adesivo.");
    setMarker(m); markerRef.current = m;
    saveMarker(m).catch(() => setErr("Não consegui guardar a cor do adesivo."));
    setBusy("Procurando os adesivos...");
    try { const pts = await read(fr); if (pts) { setLm(pts); setEdited(false); } } finally { setBusy(""); }
  }
  async function clearMarker() {
    setMarker(null); markerRef.current = null; setFound(null); setPick(false);
    saveMarker(null).catch(() => {});
    const fr = frameRef.current;
    if (fr && !live && lm) { const pts = await detect(fr); if (pts) { setLm(pts); setEdited(false); } }
  }

  function onDown(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!lm || live) return;
    const p = pos(e); const c = viewRef.current!;
    if (pick) { pickColor(p.x, p.y); return; }
    let best = -1, bd = Infinity;
    for (const i of KEY_POINTS) {
      const d = Math.hypot((lm[i].x - p.x) * c.width, (lm[i].y - p.y) * c.height);
      if (d < bd) { bd = d; best = i; }
    }
    if (best >= 0 && bd <= 34 * p.scale) { dragRef.current = best; c.setPointerCapture(e.pointerId); }
  }
  function onMove(e: React.PointerEvent<HTMLCanvasElement>) {
    const i = dragRef.current; if (i === null || !lm) return;
    const p = pos(e);
    const x = Math.min(1, Math.max(0, p.x)), y = Math.min(1, Math.max(0, p.y));
    setLm(prev => (prev ? prev.map((q, k) => (k === i ? { ...q, x, y } : q)) : prev));
  }
  function onUp() { dragRef.current = null; }

  // ---------- salvar ----------
  async function save() {
    setErr("");
    if (!studentId) return setErr("Escolha o aluno.");
    if (!lm || !viewRef.current || !metrics.length) return setErr("Faça a leitura de uma imagem antes de salvar.");
    if (!consent) return setErr("Marque que o aluno autorizou o registro da imagem.");
    draw();
    const blob = await new Promise<Blob | null>(r => viewRef.current!.toBlob(r, "image/jpeg", 0.88));
    if (!blob) return setErr("Não consegui preparar a imagem.");
    setBusy("Salvando...");
    const path = `${adminId}/${studentId}/postural/${crypto.randomUUID()}.jpg`;
    const { error } = await createClient().storage.from("student-progress").upload(path, blob, { contentType: "image/jpeg" });
    setBusy("");
    if (error) return setErr("Erro ao enviar a imagem: " + error.message);
    const fd = new FormData();
    fd.set("student_id", studentId); fd.set("assessed_at", date); fd.set("kind", kind); fd.set("consent", "on");
    fd.set("image_path", path);
    fd.set("landmarks", JSON.stringify(lm.map(p => ({ x: +p.x.toFixed(4), y: +p.y.toFixed(4), v: p.v == null ? undefined : +p.v.toFixed(2), s: p.s ? true : undefined }))));
    fd.set("metrics", JSON.stringify(metrics));
    fd.set("analysis", analysis);
    startSave(async () => { await action(fd); });
  }

  const kindInfo = KINDS.find(k => k.key === kind)!;
  const squat = isSquat(kind);

  return (
    <div className="space-y-4">
      <div className="card space-y-4 p-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm"><span className="mb-1 block text-xs text-neutral-400">Aluno</span>
            <select className={inputCls} value={studentId} onChange={e => setStudentId(e.target.value)}>
              <option value="">Selecione</option>
              {students.map(s => <option key={s.id} value={s.id}>{s.full_name}</option>)}
            </select></label>
          <label className="block text-sm"><span className="mb-1 block text-xs text-neutral-400">Data</span>
            <input type="date" className={inputCls} value={date} onChange={e => setDate(e.target.value)} /></label>
        </div>

        <div>
          <div className="flex flex-wrap gap-2">
            {KINDS.map(k => (
              <button key={k.key} type="button" onClick={() => { setKind(k.key); setEdited(false); }}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${kind === k.key ? "bg-gold text-black" : "border border-neutral-700 text-neutral-300 hover:border-gold/50"}`}>{k.label}</button>
            ))}
          </div>
          <p className="mt-2 text-xs text-neutral-400">{kindInfo.hint}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          {!live
            ? <button type="button" className="btn-gold" onClick={() => startCamera()} disabled={modelState === "erro" || !!busy}><Camera size={16} /> Câmera ao vivo</button>
            : <button type="button" className="btn-ghost" onClick={stopCamera}><CameraOff size={16} /> Desligar câmera</button>}
          <button type="button" className="btn-outline" onClick={() => fileRef.current?.click()} disabled={!!busy || modelState === "erro"}><Upload size={16} /> Enviar foto ou vídeo</button>
          {live && <button type="button" className="btn-ghost" onClick={() => { const m = facingMode === "environment" ? "user" : "environment"; setFacingMode(m); startCamera(m); }}><RefreshCw size={16} /> Trocar câmera</button>}
          <input ref={fileRef} type="file" accept="image/*,video/*" className="hidden" onChange={onFile} />
        </div>
        {modelState === "loading" && <p className="flex items-center gap-2 text-xs text-neutral-400"><Loader2 size={13} className="animate-spin" /> Preparando o leitor do corpo (na primeira vez demora um pouco)...</p>}
        {modelState === "erro" && <p className="text-xs text-red-300">Não consegui carregar o leitor do corpo. Verifique a internet e recarregue a página.</p>}
        {busy && <p className="flex flex-wrap items-center gap-2 text-sm text-gold-soft"><Loader2 size={15} className="animate-spin" /> {busy}{busy.startsWith("Analisando") && <button type="button" className="btn-ghost btn-sm" onClick={() => { cancelRef.current = true; }}>Cancelar</button>}</p>}
        {err && <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">{err}</p>}
      </div>

      <div className="card space-y-2 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold text-gold-light">Adesivos de referência</p>
          {marker
            ? <span className="inline-flex items-center gap-2 text-xs text-neutral-300"><span className="inline-block h-4 w-4 rounded-full border border-neutral-600" style={{ background: hsvToHex(marker.h, Math.max(marker.s, 0.05), Math.max(marker.v, 0.2)) }} /> Cor definida</span>
            : <span className="text-xs text-neutral-500">Cor ainda não definida: usando só a leitura automática.</span>}
        </div>
        <ul className="list-disc space-y-0.5 pl-5 text-xs text-neutral-300">{STICKER_GUIDE[kind].map(t => <li key={t}>{t}</li>)}</ul>
        <p className="text-[11px] text-neutral-500">Use sempre a mesma cor e os mesmos pontos em todas as avaliações do aluno, e o mesmo enquadramento (celular parado, 2 a 3 metros, altura do quadril). Assim as fotos e os movimentos se comparam.</p>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className={pick ? "btn-gold btn-sm" : "btn-outline btn-sm"} disabled={!hasFrame || live || !lm} onClick={() => setPick(p => !p)}>
            {pick ? "Toque no adesivo na imagem..." : marker ? "Trocar a cor (tocar num adesivo)" : "Definir a cor (tocar num adesivo)"}
          </button>
          {marker && <button type="button" className="btn-ghost btn-sm" onClick={clearMarker}>Remover cor</button>}
          {marker && found && !live && <span className="text-xs text-neutral-300">{found.n} de {found.total} adesivos encontrados</span>}
        </div>
        {!hasFrame && <p className="text-[11px] text-neutral-500">Para definir a cor, primeiro envie ou capture uma foto de um aluno com o adesivo.</p>}
      </div>

      <video ref={videoRef} playsInline muted className="pointer-events-none absolute h-px w-px opacity-0" />

      {hasFrame && (
        <div className="card p-3">
          <canvas ref={viewRef} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
            className="mx-auto block rounded-xl bg-black"
            style={{ width: `min(100%, ${((72 * size.w) / size.h).toFixed(2)}vh)`, aspectRatio: `${size.w}/${size.h}`, touchAction: "none", cursor: live ? "default" : "grab" }} />
          {live && (
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              {!squat && <button type="button" className="btn-gold" onClick={capture} disabled={!lm}><Camera size={16} /> Capturar foto</button>}
              {squat && !tracking && <button type="button" className="btn-gold" onClick={startTracking}>Iniciar agachamento</button>}
              {squat && tracking && <button type="button" className="btn-gold" onClick={stopTracking}>Parar e analisar</button>}
              <span className="text-xs text-neutral-400">{lm ? "Corpo encontrado." : "Enquadre o corpo inteiro."}</span>
            </div>
          )}
          {!live && lm && <p className="mt-2 text-center text-xs text-neutral-500">Se algum ponto estiver fora do lugar, arraste ele. As medidas se recalculam na hora.</p>}
        </div>
      )}

      {!live && lm && metrics.length > 0 && (
        <>
          <div className="grid gap-2 sm:grid-cols-2">
            {metrics.map(m => (
              <div key={m.key} className="rounded-xl border border-neutral-800 bg-[#121212] px-3 py-2">
                <p className="text-[11px] text-neutral-400">{m.label}</p>
                <p className="text-[15px] text-neutral-100">{m.display} <span className="text-[11px]" style={{ color: STATUS_COLOR[m.status] }}>{m.note}</span></p>
              </div>
            ))}
          </div>

          <div className="card space-y-3 p-5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-gold-light">Análise (automática, você pode editar)</p>
              {edited && <button type="button" className="btn-ghost btn-sm" onClick={() => setEdited(false)}>Gerar de novo</button>}
            </div>
            <textarea className="input min-h-[150px]" value={analysis} maxLength={4000} onChange={e => { setAnalysis(e.target.value); setEdited(true); }} />
            <p className="text-[11px] text-neutral-500">Ferramenta de apoio, não substitui avaliação profissional. A câmera distorce um pouco: celular parado, na altura do quadril, a 2 ou 3 metros do aluno.</p>
            <label className="flex items-start gap-2 text-sm text-neutral-300">
              <input type="checkbox" className="mt-1" checked={consent} onChange={e => setConsent(e.target.checked)} />
              <span>O aluno autorizou o registro da imagem para a avaliação postural.</span>
            </label>
            <button type="button" className="btn-gold" onClick={save} disabled={saving || !!busy}>
              {saving || busy ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />} Salvar avaliação
            </button>
          </div>
        </>
      )}
    </div>
  );
}
