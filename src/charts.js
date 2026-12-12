import Chart from "chart.js/auto";
import { compact, full } from "./format.js";

const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

function base() {
  Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
  Chart.defaults.font.size = 12;
  Chart.defaults.color = css("--ink-2");
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 500 },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: css("--surface"),
        titleColor: css("--ink"),
        bodyColor: css("--ink"),
        borderColor: css("--line"),
        borderWidth: 1,
        padding: 10,
        cornerRadius: 10,
        displayColors: true,
        boxWidth: 8,
        boxHeight: 8,
        boxPadding: 4,
        usePointStyle: true,
        callbacks: { label: (c) => ` ${full(c.parsed.y ?? c.parsed.x)}회` },
      },
    },
  };
}

// Single series: no legend; area is a 10% wash; crosshair on hover.
export function drawDaily(canvas, labels, values) {
  const line = css("--series-1");
  const crosshair = {
    id: "crosshair",
    afterDatasetsDraw(chart) {
      const a = chart.tooltip?.getActiveElements?.();
      if (!a?.length) return;
      const { ctx, chartArea } = chart;
      const x = a[0].element.x;
      ctx.save();
      ctx.strokeStyle = css("--axis");
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, chartArea.top);
      ctx.lineTo(x, chartArea.bottom);
      ctx.stroke();
      ctx.restore();
    },
  };
  const endLabel = {
    id: "endLabel",
    afterDatasetsDraw(chart) {
      const p = chart.getDatasetMeta(0).data.at(-1);
      const { ctx } = chart;
      ctx.save();
      ctx.font = `600 12px ${Chart.defaults.font.family}`;
      ctx.fillStyle = css("--ink");
      ctx.textAlign = "right";
      ctx.fillText(compact(values.at(-1)), p.x - 8, p.y - 12);
      ctx.restore();
    },
  };
  return new Chart(canvas, {
    type: "line",
    data: { labels, datasets: [{ data: values, borderColor: line, backgroundColor: css("--series-1-wash"), fill: "origin", borderWidth: 2, tension: 0.35, pointRadius: (c) => (c.dataIndex === values.length - 1 ? 4 : 0), pointHoverRadius: 5, pointBackgroundColor: line, pointBorderColor: css("--surface"), pointBorderWidth: 2, borderCapStyle: "round", borderJoinStyle: "round" }] },
    options: {
      ...base(),
      layout: { padding: { top: 24, right: 8 } },
      interaction: { mode: "index", intersect: false },
      scales: {
        x: { grid: { display: false }, border: { color: css("--axis") }, ticks: { color: css("--ink-2") } },
        y: { beginAtZero: true, grid: { color: css("--line") }, border: { display: false }, ticks: { color: css("--ink-2"), maxTicksLimit: 5, callback: (v) => compact(v) } },
      },
    },
    plugins: [crosshair, endLabel],
  });
}

// Horizontal bars, one series, <=24px, 4px rounded data end, value at the tip.
export function drawCategories(canvas, labels, values) {
  const tip = {
    id: "tip",
    afterDatasetsDraw(chart) {
      const { ctx } = chart;
      ctx.save();
      ctx.font = `600 12px ${Chart.defaults.font.family}`;
      ctx.fillStyle = css("--ink");
      ctx.textBaseline = "middle";
      chart.getDatasetMeta(0).data.forEach((bar, i) => ctx.fillText(compact(values[i]), bar.x + 6, bar.y));
      ctx.restore();
    },
  };
  return new Chart(canvas, {
    type: "bar",
    data: { labels, datasets: [{ data: values, backgroundColor: css("--series-1"), hoverBackgroundColor: css("--series-1"), borderRadius: { topRight: 4, bottomRight: 4 }, borderSkipped: "start", maxBarThickness: 20, categoryPercentage: 0.8, barPercentage: 0.9 }] },
    options: {
      ...base(),
      indexAxis: "y",
      layout: { padding: { right: 48 } },
      plugins: { ...base().plugins, tooltip: { ...base().plugins.tooltip, callbacks: { label: (c) => ` ${full(c.parsed.x)}회` } } },
      scales: {
        x: { beginAtZero: true, grid: { color: css("--line") }, border: { display: false }, ticks: { maxTicksLimit: 4, callback: (v) => compact(v) } },
        y: { grid: { display: false }, border: { color: css("--axis") }, ticks: { color: css("--ink") } },
      },
    },
    plugins: [tip],
  });
}
