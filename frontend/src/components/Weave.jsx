// oramara/frontend/src/components/Weave.jsx
// Two lines, gold and green, woven over and under each other like strands of kelp.
// With "from" set, the colour above flows down into the weave, so it joins a coloured band to the section below.

export default function Weave({ from, background = '#ffffff' }) {
  // Two sine waves half a wave apart cross at every node, so they read as one woven cord
  const width = 1440;
  const mid = 46;
  const amp = 14;
  const waves = 6;
  const line = (phase) => {
    let d = '';
    for (let x = 0; x <= width; x += 10) {
      const y = mid + amp * Math.sin((x / width) * waves * 2 * Math.PI + phase);
      d += `${x === 0 ? 'M' : 'L'}${x},${y.toFixed(1)} `;
    }
    return d.trim();
  };
  const gold = line(0);
  const green = line(Math.PI);

  return (
    <div className="weave" style={{ background }} aria-hidden="true">
      <svg viewBox={`0 0 ${width} 92`} preserveAspectRatio="none">
        {from && <path d={`${gold} L${width},0 L0,0 Z`} fill={from} />}
        <path d={green} fill="none" stroke="#2f7a5f" strokeWidth="3" vectorEffect="non-scaling-stroke" />
        <path d={gold} fill="none" stroke="#d9b25a" strokeWidth="3" vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
}
