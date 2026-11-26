import { Chart as C, CategoryScale, LinearScale, BarElement, LineElement, PointElement, Tooltip, Legend } from 'chart.js';
import { Bar, Line } from 'react-chartjs-2';
C.register(CategoryScale, LinearScale, BarElement, LineElement, PointElement, Tooltip, Legend);
const colors = ['#14532d', '#f5b301', '#16a34a', '#92400e', '#0f766e', '#7c3aed'];
const opts = (sets, horizontal) => ({ maintainAspectRatio: false, indexAxis: horizontal ? 'y' : 'x', plugins: { legend: { display: sets.length > 1 } } });
export const BarC = ({ labels, sets, horizontal, height = 280 }) => (
  <div style={{ height }}><Bar data={{ labels, datasets: sets.map((s, i) => ({ label: s.label, data: s.data, backgroundColor: s.colors || colors[i % colors.length] })) }} options={opts(sets, horizontal)} /></div>);
export const LineC = ({ labels, sets, height = 280 }) => (
  <div style={{ height }}><Line data={{ labels, datasets: sets.map((s, i) => ({ label: s.label, data: s.data, borderColor: colors[i % colors.length], backgroundColor: colors[i % colors.length], tension: 0.25, spanGaps: true })) }} options={opts(sets)} /></div>);
