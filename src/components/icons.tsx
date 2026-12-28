import type { SVGProps } from "react";

const paths: Record<string, React.ReactNode> = {
  star: <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z"/>,
  help: <><circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.7 2.7 0 1 1 4 2.4c-1.5.8-1.5 1.5-1.5 2.6M12 17h.01"/></>,
  message: <path d="M4 5h16v12H9l-5 4z"/>,
  refresh: <><path d="M20 8a8 8 0 0 0-14-2L3 9m0-5v5h5M4 16a8 8 0 0 0 14 2l3-3m0 5v-5h-5"/></>,
  bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 20h4"/></>,
  grid: <><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></>,
  users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/></>,
  folder: <path d="M3 7a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>,
  file: <><path d="M6 3h8l5 5v13H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM14 3v6h5M8 13h7M8 17h7"/></>,
  wallet: <><rect x="3" y="5" width="18" height="15" rx="3"/><path d="M3 9V6a2 2 0 0 1 2-2h12M21 12h-5a2 2 0 0 0 0 4h5"/></>,
  check: <><rect x="3" y="3" width="18" height="18" rx="4"/><path d="m8 12 3 3 5-6"/></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4M17 3v4M3 10h18"/></>,
  chart: <><path d="M4 20h17M7 16v-5M12 16V5M17 16V8"/></>,
  settings: <><path d="m9 3-.6 2.2-2 .9-2-.9-2 3.5 1.8 1.5v2.5L2.4 14l2 3.5 2.1-.8 2 .9L9 20h4l.7-2.4 2-.9 2 .8 2-3.5-1.8-1.3v-2.5l1.8-1.5-2-3.5-2 .9-2-.9L13 3z"/><circle cx="11" cy="11.5" r="3"/></>,
  arrow: <><path d="M4 12h15m-6-6 6 6-6 6"/></>,
  chevron: <path d="m6 9 6 6 6-6"/>,
  plus: <path d="M12 5v14M5 12h14"/>,
  clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  menu: <path d="M4 6h16M4 12h16M4 18h16"/>,
  close: <path d="m6 6 12 12M18 6 6 18"/>,
  trend: <><path d="m3 17 6-6 4 4 8-10M15 5h6v6"/></>,
  spark: <><path d="m12 2 2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z"/></>,
  search: <><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></>,
  receipt: <><path d="M5 3h14v18l-3-2-4 2-4-2-3 2zM8 8h8M8 12h8"/></>,
};

export function Icon({name, size = 20, ...props}: SVGProps<SVGSVGElement> & {name: string; size?: number}) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>{paths[name] || paths.grid}</svg>;
}

export function Brand() {
  return <span className="brand"><span className="brand-mark" aria-hidden="true"><svg viewBox="0 0 32 32" fill="none"><path d="M8 20V12a4 4 0 0 1 4-4h8M12 24h8a4 4 0 0 0 4-4v-8" stroke="white" strokeWidth="3.5" strokeLinecap="round"/><path d="m12 17 5-5m-2 8 5-5" stroke="#a9f1d8" strokeWidth="3.5" strokeLinecap="round"/></svg></span><span>ClientFlow<span className="brand-dot">.</span></span></span>;
}
