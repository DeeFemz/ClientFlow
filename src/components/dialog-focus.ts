"use client";
import {useEffect,type RefObject} from "react";
export function useDialogFocus(active:boolean,element:RefObject<HTMLElement|null>) {
  useEffect(()=>{
    const node=element.current;if(!active||!node)return;
    const previous=document.activeElement as HTMLElement|null;
    const focusable=()=>Array.from(node.querySelectorAll<HTMLElement>("a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex='0']")).filter(e=>e.getClientRects().length>0);
    focusable()[0]?.focus();
    const key=(e:KeyboardEvent)=>{
      if(e.key!=="Tab")return;
      const all=focusable();if(!all.length){e.preventDefault();return;}
      if(e.shiftKey&&document.activeElement===all[0]){e.preventDefault();all[all.length-1].focus();}
      else if(!e.shiftKey&&document.activeElement===all[all.length-1]){e.preventDefault();all[0].focus();}
    };
    document.addEventListener("keydown",key);
    return ()=>{document.removeEventListener("keydown",key);if(previous?.isConnected)previous.focus();};
  },[active,element]);
}

