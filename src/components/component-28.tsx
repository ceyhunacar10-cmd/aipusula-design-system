"use client";

import { useState, useRef, useEffect, memo, useCallback } from "react";
import { toast } from "react-hot-toast";

const COPY_FEEDBACK_DURATION = 2000;

const logger = {
  error: (err: unknown) => console.error("[CopyButton Error]:", err),
};

const CopyIcon = memo(() => (
  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M8 5H6a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
  </svg>
));
CopyIcon.displayName = "CopyIcon";

const CheckIcon = memo(() => (
  <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
  </svg>
));
CheckIcon.displayName = "CheckIcon";

const fallbackCopy = (text: string): boolean => {
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  textarea.setSelectionRange(0, textarea.value.length);
  try {
    const success = document.execCommand("copy");
    if (!success) throw new Error("Fallback copy failed");
    return true;
  } catch {
    return false;
  } finally {
    document.body.removeChild(textarea);
  }
};

interface CopyButtonProps {
  text: string;
  className?: string; // Dışarıdan stil/görünürlük kontrolü için
}

export const CopyButton = memo(({ text, className }: CopyButtonProps) => {
  const [copied, setCopied] = useState(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleCopy = useCallback(async () => {
    try {
      try {
        if (typeof window !== "undefined" && window.isSecureContext && navigator.clipboard) {
          await navigator.clipboard.writeText(text);
        } else {
          throw new Error("Modern Clipboard API unavailable");
        }
      } catch {
        const success = fallbackCopy(text);
        if (!success) throw new Error("Copy failed");
      }

      setCopied(true);
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      timeoutRef.current = setTimeout(() => {
        setCopied(false);
      }, COPY_FEEDBACK_DURATION);
    } catch (err) {
      logger.error(err);
      toast.error("Kopyalama başarısız");
    }
  }, [text]);

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  return (
    <button
      type="button"
      onClick={handleCopy}
      disabled={copied}
      aria-disabled={copied}
      title={copied ? "Kopyalandı" : "Kodu kopyala"}
      aria-label={copied ? "Kopyalandı" : "Kodu kopyala"}
      className={`absolute right-2 top-2 z-10 flex items-center gap-2 rounded-md bg-neutral-800 px-3 py-1.5 text-xs font-medium text-white transition-all duration-200 ease-in-out hover:bg-neutral-700 disabled:cursor-not-allowed disabled:opacity-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 dark:bg-neutral-200 dark:text-neutral-900 dark:hover:bg-neutral-300 ${className || ""}`}
    >
      {copied ? <CheckIcon /> : <CopyIcon />}
      <span aria-live="polite">
        {copied ? "Kopyalandı" : "Kopyala"}
      </span>
    </button>
  );
});

CopyButton.displayName = "CopyButton";
