 "use client";
import {createContext,useContext,useEffect,useState,type ReactNode} from "react";

type Theme = "light"|"dark"|"system";
const ThemeContext=createContext<{theme:Theme;setTheme:(v:Theme)=>void}>({theme:"system",setTheme:()=>{}});
const valid=(v:string|null):Theme=>v==="light"||v==="dark"||v==="system"?v:"dark";
export const themeBootstrap="try{var t=localStorage.getItem('clientflow-theme')||'system';var d=t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches);document.documentElement.dataset.theme=d?'dark':'light';document.documentElement.style.colorScheme=d?'dark':'light'}catch(e){}";
function apply(theme:Theme) {
  const dark=theme==="dark"||(theme==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme=dark?"dark":"light";
  document.documentElement.style.colorScheme=dark?"dark":"light";
}
export function ThemeProvider({children}:{children:ReactNode}) {
  const [theme,update]=useState<Theme>("dark");
  useEffect(()=>{
    const sync=()=>{const t=valid(localStorage.getItem("clientflow-theme"));update(t);apply(t);};
    const media=window.matchMedia("(prefers-color-scheme: dark)");
    sync();media.addEventListener("change",sync);window.addEventListener("storage",sync);
    return ()=>{media.removeEventListener("change",sync);window.removeEventListener("storage",sync);};
  },[]);
  const setTheme=(t:Theme)=>{update(t);localStorage.setItem("clientflow-theme",t);apply(t);};
  return <ThemeContext.Provider value={{theme,setTheme}}>{children}</ThemeContext.Provider>;
}
export function ThemeSelect() {
  const {theme,setTheme}=useContext(ThemeContext);
  return <select className="theme-select" aria-label="Appearance" value={theme} onChange={e=>setTheme(e.target.value as Theme)}>
    <option value="system">System</option><option value="light">Light</option><option value="dark">Dark</option>
  </select>;
}

