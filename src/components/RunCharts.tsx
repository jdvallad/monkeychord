import React from 'react';
import { HelpCircle } from 'lucide-react';
import { Midi } from 'tonal';
import { TempoRunSummary } from '../core/types';

interface RunChartProps {
  run: TempoRunSummary;
  matchWindowMs: number;
}

export const RunTimelineChart: React.FC<RunChartProps> = ({
  run,
  matchWindowMs,
}) => {
  const details = run.eventDetails;
  if (details.length === 0) return null;

  const width = 760;
  const height = 180;
  const padL = 48;
  const padR = 16;
  const padT = 16;
  const padB = 28;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const xForIdx = (i: number) =>
    details.length === 1
      ? padL + innerW / 2
      : padL + (i / (details.length - 1)) * innerW;

  if (run.mode === 'wait') {
    const latencies = details.map((d) => d.latencyMs ?? 0);
    const maxLat = Math.max(800, ...latencies, run.medianLatencyMs * 1.4);
    const yForMs = (ms: number) =>
      padT + innerH - Math.min(1, Math.max(0, ms / maxLat)) * innerH;

    const linePts = details
      .map((d, i) => `${xForIdx(i).toFixed(1)},${yForMs(d.latencyMs ?? 0).toFixed(1)}`)
      .join(' ');
    const medY = yForMs(run.medianLatencyMs);

    return (
      <div className="w-full">
        <div className="mb-1 flex items-center justify-between text-xs text-[#7b8090]">
          <span className="inline-flex items-center gap-1.5">
            <span>Per-Event Reaction Time (ms) &amp; Misses</span>
            <span
              title="Time from each chord appearing (or previous solve) until all target pitches were decoded cleanly. Green dots hit with 0 wrong keys; red dots show wrong-key misses."
              className="inline-flex cursor-help text-[#6b7280] hover:text-[#e2e4e9]"
            >
              <HelpCircle className="h-3.5 w-3.5" />
            </span>
          </span>
          <span className="font-mono text-[#e2b714]">
            median {Math.round(run.medianLatencyMs)} ms
          </span>
        </div>
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full rounded-xl border border-[#2f3441] bg-[#171920]"
        >
          {/* Horizontal grid lines */}
          {[0.25, 0.5, 0.75, 1].map((frac) => {
            const val = Math.round(maxLat * frac);
            const y = yForMs(val);
            return (
              <g key={frac}>
                <line
                  x1={padL}
                  y1={y}
                  x2={width - padR}
                  y2={y}
                  stroke="#272b36"
                  strokeDasharray="3 3"
                />
                <text
                  x={padL - 6}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-[#6b7280] text-[10px] font-mono"
                >
                  {val}
                </text>
              </g>
            );
          })}

          {/* Median baseline */}
          <line
            x1={padL}
            y1={medY}
            x2={width - padR}
            y2={medY}
            stroke="#e2b714"
            strokeOpacity={0.55}
            strokeDasharray="5 4"
          />

          {/* Latency polyline */}
          <polyline
            fill="none"
            stroke="#e2b714"
            strokeWidth={2}
            strokeLinejoin="round"
            points={linePts}
          />

          {/* Points + miss markers */}
          {details.map((d, i) => {
            const x = xForIdx(i);
            const y = yForMs(d.latencyMs ?? 0);
            const hasMiss = (d.misses ?? 0) > 0;
            const names = d.pitches
              .map((m) => Midi.midiToNoteName(m, { sharps: true }))
              .join('+');
            return (
              <g key={i}>
                <circle
                  cx={x}
                  cy={y}
                  r={hasMiss ? 4.5 : 3}
                  fill={hasMiss ? '#f87171' : '#4ade80'}
                  stroke="#171920"
                  strokeWidth={1.2}
                >
                  <title>{`#${i + 1} ${names}: ${d.latencyMs ?? 0}ms${hasMiss ? ` (${d.misses} miss)` : ''}`}</title>
                </circle>
                {hasMiss && (
                  <text
                    x={x}
                    y={Math.max(12, y - 7)}
                    textAnchor="middle"
                    className="fill-[#f87171] text-[10px] font-bold"
                  >
                    ×{d.misses}
                  </text>
                )}
              </g>
            );
          })}

          <text
            x={padL}
            y={height - 8}
            className="fill-[#6b7280] text-[10px] font-mono"
          >
            event 1
          </text>
          <text
            x={width - padR}
            y={height - 8}
            textAnchor="end"
            className="fill-[#6b7280] text-[10px] font-mono"
          >
            event {details.length}
          </text>
        </svg>
      </div>
    );
  }

  // Tempo Mode: Timing error Δt chart (-matchWindowMs .. +matchWindowMs)
  const isTraining = run.trainingMode === true;
  const deadzone = isTraining ? 55 : 35;
  const lim = isTraining
    ? Math.max(195, matchWindowMs)
    : Math.max(150, matchWindowMs);
  const yForDelta = (dt: number) => {
    const clamped = Math.max(-lim, Math.min(lim, dt));
    return padT + innerH / 2 - (clamped / lim) * (innerH / 2);
  };
  const zeroY = yForDelta(0);
  const deadTop = yForDelta(deadzone);
  const deadBot = yForDelta(-deadzone);

  return (
    <div className="w-full">
      <div className="mb-1 flex items-center justify-between text-xs text-[#7b8090]">
        <span className="inline-flex items-center gap-1.5">
          <span>Timing Offset Δt (ms) — Early (−) / Late (+)</span>
          <span
            title="Each point plots how many milliseconds early (−) or late (+) you struck an event relative to the metronome grid. Points inside the green deadzone earn full timing credit; × marks missed events."
            className="inline-flex cursor-help text-[#6b7280] hover:text-[#e2e4e9]"
          >
            <HelpCircle className="h-3.5 w-3.5" />
          </span>
        </span>
        <span className="font-mono text-[#4ade80]">
          ±{deadzone}ms deadzone · ±{lim}ms window
        </span>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full rounded-xl border border-[#2f3441] bg-[#171920]"
      >
        {/* Deadzone shaded band */}
        <rect
          x={padL}
          y={deadTop}
          width={innerW}
          height={Math.max(2, deadBot - deadTop)}
          fill="#4ade80"
          fillOpacity={0.1}
        />

        {/* Zero line & window bounds */}
        <line
          x1={padL}
          y1={zeroY}
          x2={width - padR}
          y2={zeroY}
          stroke="#4b5563"
          strokeWidth={1}
        />
        <line
          x1={padL}
          y1={yForDelta(lim)}
          x2={width - padR}
          y2={yForDelta(lim)}
          stroke="#2c313d"
          strokeDasharray="3 3"
        />
        <line
          x1={padL}
          y1={yForDelta(-lim)}
          x2={width - padR}
          y2={yForDelta(-lim)}
          stroke="#2c313d"
          strokeDasharray="3 3"
        />

        <text
          x={padL - 6}
          y={yForDelta(lim) + 4}
          textAnchor="end"
          className="fill-[#6b7280] text-[10px] font-mono"
        >
          +{lim}
        </text>
        <text
          x={padL - 6}
          y={zeroY + 3}
          textAnchor="end"
          className="fill-[#9ca3af] text-[10px] font-mono"
        >
          0
        </text>
        <text
          x={padL - 6}
          y={yForDelta(-lim) + 3}
          textAnchor="end"
          className="fill-[#6b7280] text-[10px] font-mono"
        >
          −{lim}
        </text>

        {details.map((d, i) => {
          const x = xForIdx(i);
          const hasMiss = (d.missedCount ?? 0) > 0;
          const dt = d.meanDeltaMs;
          const names = d.pitches
            .map((m) => Midi.midiToNoteName(m, { sharps: true }))
            .join('+');

          if (dt === null || dt === undefined) {
            return (
              <text
                key={i}
                x={x}
                y={zeroY + 4}
                textAnchor="middle"
                className="fill-[#f87171] text-[13px] font-bold"
              >
                <title>{`#${i + 1} ${names}: MISSED`}</title>×
              </text>
            );
          }

          const y = yForDelta(dt);
          const absDt = Math.abs(dt);
          const color = hasMiss
            ? '#fb923c'
            : absDt <= deadzone
              ? '#4ade80'
              : '#e2b714';

          return (
            <g key={i}>
              <line
                x1={x}
                y1={zeroY}
                x2={x}
                y2={y}
                stroke={color}
                strokeOpacity={0.45}
                strokeWidth={2}
              />
              <circle cx={x} cy={y} r={3.5} fill={color}>
                <title>{`#${i + 1} ${names}: ${dt > 0 ? '+' : ''}${Math.round(dt)}ms`}</title>
              </circle>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
