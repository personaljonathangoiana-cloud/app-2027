"use client";
import dynamic from "next/dynamic";

// Os gráficos (recharts) são carregados só quando a tela precisa deles, para a página abrir mais rápido.
const Vazio = () => <div className="h-full w-full" aria-hidden="true" />;

export const RevenueChart = dynamic(() => import("@/components/charts").then(m => m.RevenueChart), { loading: Vazio });
export const BarsChart = dynamic(() => import("@/components/charts").then(m => m.BarsChart), { loading: Vazio });
export const TrendLine = dynamic(() => import("@/components/charts").then(m => m.TrendLine), { loading: Vazio });
