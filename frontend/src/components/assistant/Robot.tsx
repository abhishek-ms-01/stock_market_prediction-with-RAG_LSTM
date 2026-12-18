import { useId } from "react";

// Each instance has its own gradients so the avatar can appear beside the launcher.
export default function Robot({className = ""}:{className?:string}) {
  const id = useId().replace(/:/g,"");
  return <svg aria-hidden="true" viewBox="0 0 96 104" className={className} fill="none">
    <defs>
      <linearGradient id={id+"shell"} x1="0" y1="0" x2=".4" y2="1">
        <stop stopColor="#ffffff"/><stop offset=".52" stopColor="#d5f7ff"/><stop offset="1" stopColor="#72a7f1"/>
      </linearGradient>
      <linearGradient id={id+"visor"} x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#203d64"/><stop offset="1" stopColor="#030d22"/>
      </linearGradient>
    </defs>
    <ellipse cx="48" cy="98" rx="19" ry="2.5" fill="#00f2fe" opacity=".32"/>
    <g className="pip-float">
      <path d="M48 23V10" stroke="#9bddff" strokeWidth="4"/>
      <circle cx="48" cy="9" r="8" fill="#00f2fe" opacity=".22"/>
      <circle cx="48" cy="9" r="4" fill="#4efff7"/>
      <g fill={`url(#${id}shell)`} stroke="#163863" strokeWidth="2">
        <path d="M29 63Q23 89 48 91Q73 89 67 63Z"/>
        <rect x="12" y="66" width="13" height="21" rx="7" transform="rotate(24 18 76)"/>
        <g className="pip-hand"><rect x="73" y="56" width="13" height="23" rx="7" transform="rotate(31 80 67)"/></g>
        <rect x="6" y="34" width="84" height="23" rx="10" fill="#439dec"/>
        <rect x="12" y="17" width="72" height="51" rx="22"/>
      </g>
      <rect x="18" y="24" width="60" height="37" rx="16" fill={`url(#${id}visor)`}/>
      <path d="M26 33Q32 27 47 28" stroke="#fff" opacity=".23" strokeWidth="2.5" strokeLinecap="round"/>
      <g className="pip-eyes" fill="#48fff9">
        <rect x="31" y="35" width="8" height="13" rx="4"/>
        <rect x="57" y="35" width="8" height="13" rx="4"/>
      </g>
      <path d="M43 50Q48 56 53 50" stroke="#93fffa" strokeWidth="2.5" strokeLinecap="round"/>
      <path d="M38 81L45 75L50 79L58 72" stroke="#164b87" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"/>
    </g>
  </svg>;
}
