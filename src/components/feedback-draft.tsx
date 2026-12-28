"use client";
import {useState} from "react";
export function FeedbackDraft(){
  const [draft,setDraft]=useState("");
  function download(){
    const url=URL.createObjectURL(new Blob([draft],{type:"text/plain"}));
    const link=document.createElement("a");link.href=url;link.download="clientflow-feedback.txt";link.click();URL.revokeObjectURL(url);
  }
  return <section id="feedback"><h2>Feedback</h2><p>Prepare a feedback note to share through your preferred support channel.</p>
    <div className="settings-form"><label>Your feedback<textarea value={draft} onChange={e=>setDraft(e.target.value)} maxLength={5000}/></label>
      <button className="button secondary" disabled={!draft.trim()} onClick={download}>Download feedback note</button></div>
  </section>;
}
