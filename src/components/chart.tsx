export function RevenueChart({compact = false}: {compact?: boolean}) {
  return <div className={compact ? "chart-visual compact" : "chart-visual"}>
    <div className="chart-labels"><span>₦1m</span><span>₦750k</span><span>₦500k</span><span>₦250k</span><span>₦0</span></div>
    <div className="chart-plot">
      <svg viewBox="0 0 600 180" preserveAspectRatio="none" role="img" aria-label="Illustrative revenue trend rising over six months">
        <defs><linearGradient id={compact ? "fillMini" : "fillMain"} x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#7060ea" stopOpacity=".26"/><stop offset="100%" stopColor="#7060ea" stopOpacity=".015"/></linearGradient></defs>
        <path d="M0 147 C35 145 42 123 75 127 S115 142 150 109 S200 111 225 98 S255 108 285 90 S325 78 350 86 S390 93 420 58 S465 71 490 49 S530 58 555 31 S583 24 600 15 L600 180 L0 180Z" fill={`url(#${compact ? "fillMini" : "fillMain"})`}/>
        <path d="M0 147 C35 145 42 123 75 127 S115 142 150 109 S200 111 225 98 S255 108 285 90 S325 78 350 86 S390 93 420 58 S465 71 490 49 S530 58 555 31 S583 24 600 15" fill="none" stroke="#6351df" strokeWidth="3" vectorEffect="non-scaling-stroke"/>
      </svg>
      <div className="chart-months">{["Jan","Feb","Mar","Apr","May","Jun"].map(m => <span key={m}>{m}</span>)}</div>
    </div>
  </div>;
}
