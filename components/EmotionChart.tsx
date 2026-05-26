'use client';
import ReactECharts from 'echarts-for-react';

export function EmotionChart(props: {
  monthly: Array<{ ym: string; nourish: number; drain: number; neutral: number; important: number }>;
}) {
  const xs = props.monthly.map((m) => m.ym);
  const opt = {
    grid: { left: 40, right: 20, top: 30, bottom: 30 },
    legend: { top: 0 },
    xAxis: { type: 'category', data: xs },
    yAxis: { type: 'value' },
    series: [
      { name: '🌱 滋养', type: 'bar', stack: 'x', itemStyle: { color: '#4ade80' },
        data: props.monthly.map((m) => m.nourish) },
      { name: '💧 消耗', type: 'bar', stack: 'x', itemStyle: { color: '#60a5fa' },
        data: props.monthly.map((m) => m.drain) },
      { name: '➡️ 中性', type: 'bar', stack: 'x', itemStyle: { color: '#d1d5db' },
        data: props.monthly.map((m) => m.neutral) },
      { name: '⭐ 重要', type: 'bar', stack: 'x', itemStyle: { color: '#fbbf24' },
        data: props.monthly.map((m) => m.important) },
    ],
  };
  return <ReactECharts option={opt} style={{ height: 220 }} />;
}
