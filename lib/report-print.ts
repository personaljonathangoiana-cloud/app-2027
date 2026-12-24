import type { Report } from "@/lib/workout-report";

const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
const n = (v: number | null | undefined, d = 1) => (v === null || v === undefined ? "—" : v.toLocaleString("pt-BR", { maximumFractionDigits: d }));
const TZ = "America/Sao_Paulo";

export function reportDate(iso: string) { return new Date(iso).toLocaleDateString("pt-BR", { timeZone: TZ }); }
export function reportTime(iso: string) { return new Date(iso).toLocaleTimeString("pt-BR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }); }

export function plannedLines(l: Report["exercises"][number]): string[] {
  const p = l.planned; if (!p) return [];
  const a = [p.sets != null ? `${p.sets} séries` : null, p.reps ? (l.isTime ? p.reps : `${p.reps} repetições`) : null].filter(Boolean).join(" • ");
  const b = [p.load ? `Carga: ${p.load}` : null, p.rest ? `Descanso: ${p.rest}s` : null].filter(Boolean).join(" • ");
  const c = [p.onSec != null || p.offSec != null ? `ON/OFF: ${p.onSec ?? "—"}s / ${p.offSec ?? "—"}s` : null, p.isoSec != null ? `Isometria: ${p.isoSec}s` : null].filter(Boolean).join(" • ");
  return [a, b, p.hz ? `HTZ: ${p.hz}` : "", c].filter(Boolean);
}
export function doneLines(l: Report["exercises"][number]): string[] {
  const a = [l.sets != null ? `${l.sets} séries` : null, l.reps != null ? (l.isTime ? `${l.reps} segundos` : `${l.reps} repetições`) : null].filter(Boolean).join(" • ");
  const b = l.loadKg != null ? `Carga: ${n(l.loadKg)} kg` : "";
  const c = [l.onSec != null || l.offSec != null ? `ON/OFF: ${l.onSec ?? "—"}s / ${l.offSec ?? "—"}s` : null, l.isoSec != null ? `Isometria: ${l.isoSec}s` : null].filter(Boolean).join(" • ");
  return [a, b, l.hr != null ? `HTZ: ${l.hr} Hz` : "", c].filter(Boolean);
}

/** Abre uma página A4 preto e dourado com o relatório e chama a impressão (o usuário escolhe "Salvar como PDF"). */
export function downloadReportPdf(r: Report): boolean {
  const c = r.current;
  const prevTxt = r.prev ? `Comparado ao treino de ${reportDate(r.prev.date)}` : "Sem treino anterior desta ficha para comparar";
  const dv = (cur: number | null, base: number | null, unit: string, pct: boolean) => {
    if (cur === null || base === null) return "";
    const abs = Math.round((cur - base) * 10) / 10;
    const txt = pct && base !== 0 ? `${abs > 0 ? "+" : ""}${n(Math.round(((cur - base) / base) * 1000) / 10)}%` : `${abs > 0 ? "+" : ""}${n(abs)}${unit}`;
    return `<span class="${abs > 0 ? "up" : abs < 0 ? "down" : ""}">${txt}</span>`;
  };
  const rows = r.exercises.map(l => `
    <div class="ex"><div class="nm">${esc(l.name)}</div>
      <div class="col"><b>Prescrito (Ficha Mensal)</b>${plannedLines(l).map(x => `<div>${esc(x)}</div>`).join("") || "<div>—</div>"}</div>
      <div class="col ok"><b>Realizado (Hoje)</b>${doneLines(l).map(x => `<div>${esc(x)}</div>`).join("") || "<div>—</div>"}</div>
      ${l.notes ? `<div class="obs">Obs.: ${esc(l.notes)}</div>` : ""}</div>`).join("");
  const comp = r.prev ? `<div class="cmp"><div>Volume total ${dv(c.volume, r.prev.metrics.volume, "", true) || "—"}</div><div>Séries ${dv(c.sets, r.prev.metrics.sets, "", false) || "—"}</div><div>Repetições ${dv(c.reps, r.prev.metrics.reps, "", false) || "—"}</div></div>` : "";
  const mm = r.month?.metrics ?? null;
  const compMonth = mm ? `<div class="sub" style="margin-top:8px">Comparado à média do mês (${r.month!.sessions} ${r.month!.sessions === 1 ? "treino" : "treinos"})</div><div class="cmp"><div>Volume total ${dv(c.volume, mm.volume, "", true) || "—"}</div><div>Séries ${dv(c.sets, mm.sets, "", false) || "—"}</div><div>Repetições ${dv(c.reps, mm.reps, "", false) || "—"}</div></div>` : "";
  const sc = r.score;
  const scoreHtml = sc ? `<h2>Pontuação JG</h2><div class="prog"><div style="display:flex;align-items:baseline;gap:14px;flex-wrap:wrap"><b style="font-size:34px;color:#F3D48B">${n(sc.total, 0)}</b><span>pontos neste treino</span>${sc.prev ? `<span>vs último treino ${dv(sc.total, sc.prev.total, "", true) || "—"}</span>` : ""}</div>
${sc.lines.map(l => `<div style="display:flex;justify-content:space-between;gap:10px;margin-top:4px;font-size:11.5px"><span>${esc(l.name)}${l.bonus ? ' <span class="up">+10% evolução</span>' : ""}</span><b>${n(l.points, 0)}</b></div>`).join("")}
<div class="cmp" style="margin-top:8px"><div>Total em 30 dias <b>${n(sc.month.total, 0)}</b></div><div>Média por treino <b>${n(sc.month.avg, 0)}</b></div><div>Melhor treino <b>${n(sc.month.best, 0)}</b></div></div></div>` : "";
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Relatório de treino - ${esc(r.studentName)} - ${esc(reportDate(r.date))}</title>
<style>
@page{size:A4;margin:10mm}*{box-sizing:border-box}html,body{background:#070707;color:#f2ece0;margin:0;font-family:Inter,Segoe UI,Arial,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.w{padding:6px 4px}h1{color:#F3D48B;font-size:22px;margin:0}.sub{color:#b9ae98;font-size:12px;margin-top:2px}
.top{display:flex;justify-content:space-between;gap:12px;border:1px solid #D6A84F66;border-radius:14px;padding:14px;margin-bottom:10px}
.top .id{text-align:right;font-size:12px;color:#d9cfb9}.top .id b{color:#fff;font-size:14px;display:block}
.stats{display:flex;border:1px solid #D6A84F66;border-radius:14px;margin-bottom:12px}.stats div{flex:1;padding:10px;text-align:center;border-right:1px solid #D6A84F33;font-size:11px;color:#b9ae98}.stats div:last-child{border:0}.stats b{display:block;color:#fff;font-size:17px;margin-top:2px}
h2{color:#D6A84F;font-size:15px;margin:14px 0 6px}
.ex{display:grid;grid-template-columns:1.1fr 1.3fr 1.3fr;gap:10px;border:1px solid #D6A84F44;border-radius:12px;padding:10px;margin-bottom:6px;font-size:11.5px;page-break-inside:avoid}
.nm{font-weight:700;font-size:13px;color:#fff;align-self:center}.col b{display:block;font-size:10.5px;color:#b9ae98;margin-bottom:2px}.col.ok b{color:#7be495}.obs{grid-column:1/-1;color:#b9ae98;font-style:italic}
.prog{border:1px solid #D6A84F66;border-radius:14px;padding:12px;font-size:12px;page-break-inside:avoid}.cmp{display:flex;gap:22px;margin-top:6px}.up{color:#7be495;font-weight:700}.down{color:#ff8a8a;font-weight:700}
.foot{margin-top:12px;text-align:center;font-size:10px;color:#8a8070}
</style></head><body><div class="w">
<div class="top"><div><h1>Treino realizado com sucesso!</h1><div class="sub">JG PERFORMANCE · Relatório de treino</div></div>
<div class="id"><b>${esc(r.studentName)}</b>${esc(r.planName)}<br>${esc(reportDate(r.date))} às ${esc(reportTime(r.date))}</div></div>
<div class="stats"><div>Duração total<b>${c.duration != null ? c.duration + " min" : "—"}</b></div><div>Exercícios realizados<b>${c.exercises} de ${r.plannedCount}</b></div><div>Total de séries<b>${n(c.sets, 0)}</b></div><div>Total de repetições<b>${n(c.reps, 0)}</b></div><div>Volume total<b>${c.volume != null ? n(c.volume, 0) + " kg" : "—"}</b></div></div>
<h2>Detalhamento dos Exercícios (${r.exercises.length})</h2>${rows}
<h2>Seu Progresso</h2><div class="prog">${esc(prevTxt)}${comp}${compMonth}</div>
${scoreHtml}
<div class="foot">Gerado em ${esc(reportDate(new Date().toISOString()))} · JG PERFORMANCE</div></div></body></html>`;

  const w = window.open("", "_blank");
  if (!w) return false;
  w.document.open(); w.document.write(html); w.document.close();
  let printed = false;
  const go = () => { if (printed) return; printed = true; try { w.focus(); w.print(); } catch { /* ignora */ } };
  w.onload = go;
  window.setTimeout(go, 900);
  return true;
}
