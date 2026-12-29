"use client";

import { createContext, useContext, type ReactNode } from "react";
import { Square, Volume2 } from "lucide-react";
import { prepareSpeechText, speak, stopSpeaking, useSpeakState } from "@/lib/speak";
import { captureSpeech } from "@/lib/voice-capture";

const ReadAloudRateContext = createContext<number | undefined>(undefined);

export function ReadAloudRateProvider({
  rate,
  children,
}: {
  rate?: number;
  children: ReactNode;
}) {
  return <ReadAloudRateContext.Provider value={rate}>{children}</ReadAloudRateContext.Provider>;
}

export default function ReadAloudBtn({
  text,
  speechKey,
  size = "sm",
  label,
  className = "",
  kind = "prompt",
  rate,
  parts,
}: {
  text: string;
  speechKey?: string;
  size?: "sm" | "md";
  label?: string;
  className?: string;
  kind?: "prompt" | "option";
  rate?: number;
  /** Read a long passage as separate sentences so each can use its own recording. */
  parts?: string[];
}) {
  const inheritedRate = useContext(ReadAloudRateContext);
  const speechRate = rate ?? inheritedRate;
  const px = label
    ? size === "md" ? "px-3 py-2" : "px-2.5 py-1.5"
    : size === "md" ? "p-2" : "p-1.5";
  const icon = size === "md" ? "h-4 w-4" : "h-3.5 w-3.5";
  const { currentText, isSpeaking } = useSpeakState();
  const normalizedText = prepareSpeechText(text);
  const isCurrentSpeech = isSpeaking && currentText === normalizedText;
  for (const piece of parts?.length ? parts : [text]) captureSpeech(prepareSpeechText(piece), kind);

  const activate = () => {
    if (isCurrentSpeech) {
      stopSpeaking();
      return;
    }
    void speak(text, speechKey, "manual", { rate: speechRate, parts });
  };
  const shared = {
    "data-read-aloud-button": "true",
    "data-read-aloud-kind": kind,
    "aria-label": isCurrentSpeech ? "Stop read aloud" : "Read aloud",
    title: isCurrentSpeech ? "Stop read aloud" : "Read aloud",
    className: `inline-flex items-center justify-center gap-2 rounded-full border border-border bg-card text-muted-foreground hover:text-primary hover:border-primary/40 transition ${px} ${className}`,
  };
  const content = (
    <>
      {isCurrentSpeech ? <Square className={icon} fill="currentColor" /> : <Volume2 className={icon} />}
      {label ? <span className="text-xs font-black">{isCurrentSpeech ? "Stop" : label}</span> : null}
    </>
  );
  // Answer options are themselves buttons, so the option speaker must not be a
  // nested <button> (invalid HTML and a hydration error). It keeps button behaviour.
  if (kind === "option")
    return (
      <span
        {...shared}
        role="button"
        tabIndex={0}
        onClick={(e) => { e.stopPropagation(); activate(); }}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); activate(); } }}
      >
        {content}
      </span>
    );
  return (
    <button type="button" {...shared} onClick={(e) => { e.stopPropagation(); activate(); }}>
      {content}
    </button>
  );
}
