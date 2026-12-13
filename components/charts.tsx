"use client";
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, LabelList
} from "recharts";

const GOLD = "#D6A84F";
const money = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
const short = (v: number) => (v >= 1000 ? `${Math.round(v / 100) / 10}k`.replace(".0k", "k") : String(v));

const tooltipStyle = {
  contentStyle: { background: "#0d0d0d", border: "1px solid rgba(214,168,79,.35)", borderRadius: 12, color: "#fff", fontSize: 12 },
  labelStyle: { color: "#F3D48B", fontWeight: 600 },
  cursor: { stroke: "rgba(214,168,79,.3)" }
};

/** Gráfico de faturamento (linha dourada com área), destacando o último ponto como na referência. */
export function RevenueChart({ data }: { data: { label: string; value: number }[] }) {
  const last = data.length - 1;
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 34, right: 18, left: -6, bottom: 0 }}>
        <defs>
          <linearGradient id="rev-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={GOLD} stopOpacity={0.45} />
            <stop offset="100%" stopColor={GOLD} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="#262626" vertical horizontal strokeDasharray="0" />
        <XAxis dataKey="label" tick={{ fill: "#d4d4d4", fontSize: 13 }} axisLine={false} tickLine={false} dy={8} />
        <YAxis tickFormatter={short} tick={{ fill: "#d4d4d4", fontSize: 12 }} axisLine={false} tickLine={false} width={44} />
        <Tooltip {...tooltipStyle} formatter={(v) => [money(Number(v)), "Faturamento"]} />
        <Area type="linear" dataKey="value" stroke={GOLD} strokeWidth={2.5} fill="url(#rev-fill)"
          dot={{ r: 4, fill: GOLD, stroke: GOLD }} activeDot={{ r: 6, fill: "#F3D48B" }}>
          <LabelList dataKey="value" content={(props: unknown) => {
            const p = props as { x?: number | string; y?: number | string; index?: number; value?: number | string };
            if (p.index !== last || p.x === undefined || p.y === undefined) return null;
            const x = Number(p.x), y = Number(p.y), text = money(Number(p.value || 0));
            const w = text.length * 7.6 + 20;
            return (
              <g>
                <rect x={x - w + 14} y={y - 34} width={w} height={24} rx={8} fill="#E3B85F" />
                <text x={x - w / 2 + 14} y={y - 17} textAnchor="middle" fill="#000" fontSize={13} fontWeight={700}>{text}</text>
              </g>
            );
          }} />
        </Area>
      </AreaChart>
    </ResponsiveContainer>
  );
}

/** Barras simples (relatórios). */
export function BarsChart({ data, currency = false, color = GOLD }: { data: { label: string; value: number }[]; currency?: boolean; color?: string }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={data} margin={{ top: 10, right: 8, left: -6, bottom: 0 }}>
        <defs>
          <linearGradient id="bar-gold" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F3D48B" /><stop offset="100%" stopColor={color} stopOpacity={0.55} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="#222" vertical={false} />
        <XAxis dataKey="label" tick={{ fill: "#a3a3a3", fontSize: 12 }} axisLine={false} tickLine={false} />
        <YAxis tickFormatter={currency ? short : undefined} allowDecimals={false} tick={{ fill: "#a3a3a3", fontSize: 12 }} axisLine={false} tickLine={false} width={44} />
        <Tooltip {...tooltipStyle} cursor={{ fill: "rgba(214,168,79,.06)" }} formatter={(v) => [currency ? money(Number(v)) : String(v), ""]} />
        <Bar dataKey="value" fill="url(#bar-gold)" radius={[6, 6, 0, 0]} maxBarSize={42} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Linha simples (peso, % de gordura etc.). */
export function TrendLine({ data, unit = "" }: { data: { label: string; value: number | null }[]; unit?: string }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={data} margin={{ top: 12, right: 14, left: -10, bottom: 0 }}>
        <CartesianGrid stroke="#222" vertical={false} />
        <XAxis dataKey="label" tick={{ fill: "#a3a3a3", fontSize: 11 }} axisLine={false} tickLine={false} />
        <YAxis domain={["auto", "auto"]} tick={{ fill: "#a3a3a3", fontSize: 11 }} axisLine={false} tickLine={false} width={40} />
        <Tooltip {...tooltipStyle} formatter={(v) => [`${v}${unit}`, ""]} />
        <Line type="monotone" dataKey="value" stroke={GOLD} strokeWidth={2.5} connectNulls dot={{ r: 4, fill: GOLD }} />
      </LineChart>
    </ResponsiveContainer>
  );
}
