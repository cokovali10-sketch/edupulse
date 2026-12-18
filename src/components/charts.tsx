"use client";

import React from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  ComposedChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const C = {
  primary: "#7867FF",
  secondary: "#36C8E8",
  success: "#35C98A",
  warning: "#F5B942",
  danger: "#F87171",
  accent: "#A78BFA",
  muted: "#929DB2",
  grid: "rgba(148,163,184,0.12)",
};

const tooltipStyle: React.CSSProperties = {
  borderRadius: 14,
  border: "1px solid rgba(148,163,184,0.18)",
  background: "rgb(var(--c-elevated) / 0.96)",
  color: "rgb(var(--c-text))",
  boxShadow: "0 20px 50px -20px rgba(0,0,0,.5)",
  fontSize: 12,
};
const labelStyle: React.CSSProperties = { color: "rgb(var(--c-muted))", marginBottom: 4 };

function shortDate(s: string) {
  const parts = String(s).slice(0, 10).split("-");
  return parts.length === 3 ? `${parts[2]}.${parts[1]}` : s;
}

export function ActivityChart({ data }: { data: { date: string; present: number; late: number; absent: number }[] }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
          <defs>
            <linearGradient id="gPresent" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={C.success} stopOpacity={0.45} />
              <stop offset="100%" stopColor={C.success} stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="gLate" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={C.warning} stopOpacity={0.4} />
              <stop offset="100%" stopColor={C.warning} stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="gAbsent" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={C.danger} stopOpacity={0.4} />
              <stop offset="100%" stopColor={C.danger} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={C.grid} vertical={false} />
          <XAxis dataKey="date" tickFormatter={shortDate} tickLine={false} axisLine={false} minTickGap={18} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={44} />
          <Tooltip contentStyle={tooltipStyle} labelStyle={labelStyle} labelFormatter={(v) => `Дата: ${v}`} />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
          <Area type="monotone" dataKey="present" name="Присутствовали" stroke={C.success} strokeWidth={2} fill="url(#gPresent)" />
          <Area type="monotone" dataKey="late" name="Опоздали" stroke={C.warning} strokeWidth={2} fill="url(#gLate)" />
          <Area type="monotone" dataKey="absent" name="Пропустили" stroke={C.danger} strokeWidth={2} fill="url(#gAbsent)" />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

export function LevelDistributionChart({ data }: { data: { level: number; name: string; students: number }[] }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
          <defs>
            <linearGradient id="gLevel" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={C.accent} />
              <stop offset="100%" stopColor={C.primary} stopOpacity={0.55} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke={C.grid} vertical={false} />
          <XAxis dataKey="level" tickLine={false} axisLine={false} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={40} />
          <Tooltip
            contentStyle={tooltipStyle}
            labelStyle={labelStyle}
            cursor={{ fill: "rgba(148,163,184,0.08)" }}
            labelFormatter={(v) => `Уровень ${v}`}
            formatter={(value: unknown, name: unknown, item: unknown) => {
              const payload = (item as { payload?: { name?: string } })?.payload;
              return [String(value), payload?.name || String(name)];
            }}
          />
          <Bar dataKey="students" name="Учеников" fill="url(#gLevel)" radius={[8, 8, 0, 0]} maxBarSize={38} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ReportTrendChart({ data }: { data: { date: string; present: number; late: number; absent: number; excused: number }[] }) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={C.grid} vertical={false} />
          <XAxis dataKey="date" tickFormatter={shortDate} tickLine={false} axisLine={false} minTickGap={20} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={44} />
          <Tooltip contentStyle={tooltipStyle} labelStyle={labelStyle} labelFormatter={(v) => `Дата: ${v}`} />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="present" name="Присутствовали" stackId="a" fill={C.success} radius={[0, 0, 0, 0]} maxBarSize={26} />
          <Bar dataKey="excused" name="Уважительная" stackId="a" fill={C.secondary} maxBarSize={26} />
          <Bar dataKey="late" name="Опоздали" stackId="a" fill={C.warning} maxBarSize={26} />
          <Bar dataKey="absent" name="Пропустили" stackId="a" fill={C.danger} radius={[6, 6, 0, 0]} maxBarSize={26} />
          <Line type="monotone" dataKey="present" name="Тренд присутствий" stroke={C.primary} strokeWidth={2} dot={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

const PIE_COLORS = [C.primary, C.secondary, C.success, C.warning, C.accent, C.danger, "#F472B6"];

export function XpSourceChart({ data }: { data: { source: string; amount: number; label?: string }[] }) {
  const rows = data.map((d) => ({ ...d, name: d.label || d.source }));
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={rows} dataKey="amount" nameKey="name" innerRadius="55%" outerRadius="82%" paddingAngle={3} stroke="none">
            {rows.map((_, i) => (
              <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
            ))}
          </Pie>
          <Tooltip contentStyle={tooltipStyle} labelStyle={labelStyle} formatter={(value: unknown, name: unknown) => [`${value} XP`, String(name)]} />
          <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
