"use client";

import React from "react";

// Deterministic crisp barcode SVG generator (works 100% offline for printed shelf & product labels)
export function BarcodeSvg({
  value,
  height = 44,
  className = "",
}: {
  value: string;
  height?: number;
  className?: string;
}) {
  const clean = (value || "8901001000000").toUpperCase();
  const bars: Array<{ x: number; w: number }> = [];
  let cursor = 6;

  // Start guard
  bars.push({ x: cursor, w: 2 }); cursor += 4;
  bars.push({ x: cursor, w: 1 }); cursor += 3;
  bars.push({ x: cursor, w: 2 }); cursor += 4;

  for (let i = 0; i < clean.length; i++) {
    const code = clean.charCodeAt(i);
    for (let bit = 0; bit < 4; bit++) {
      const thick = ((code >> bit) & 1) === 1;
      const w = thick ? 2.5 : 1.2;
      bars.push({ x: cursor, w });
      cursor += w + (((code >> (bit + 2)) & 1) === 1 ? 2.2 : 1.3);
    }
  }

  // Stop guard
  bars.push({ x: cursor, w: 2 }); cursor += 3.5;
  bars.push({ x: cursor, w: 1 }); cursor += 2.5;
  bars.push({ x: cursor, w: 2.5 }); cursor += 8;

  return (
    <svg
      viewBox={`0 0 ${cursor} ${height + 16}`}
      className={className}
      role="img"
      aria-label={`Barcode ${clean}`}
    >
      <rect x={0} y={0} width={cursor} height={height + 16} fill="#FFFFFF" />
      {bars.map((b, idx) => (
        <rect key={idx} x={b.x} y={2} width={b.w} height={height} fill="#112329" />
      ))}
      <text
        x={cursor / 2}
        y={height + 13}
        textAnchor="middle"
        fontSize="10"
        fontFamily="monospace"
        fill="#112329"
        letterSpacing="1.2"
      >
        {clean}
      </text>
    </svg>
  );
}
