import { useEffect, useRef } from "react";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize(config: { client_id: string; callback: (response: { credential: string }) => void }): void;
          renderButton(element: HTMLElement, options: Record<string, string | number | boolean>): void;
        };
      };
    };
  }
}

export default function GoogleButton({ enabled, onCredential }: { enabled: boolean; onCredential: (credential: string) => void }) {
  const container = useRef<HTMLDivElement>(null);
  const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;

  useEffect(() => {
    if (!enabled || !clientId || !container.current) return;
    let cancelled = false;
    const render = () => {
      if (cancelled || !window.google || !container.current) return;
      window.google.accounts.id.initialize({ client_id: clientId, callback: (response) => onCredential(response.credential) });
      window.google.accounts.id.renderButton(container.current, { theme: "filled_black", size: "large", shape: "rectangular", width: 360, text: "continue_with" });
    };
    if (window.google) { render(); return; }
    const existing = document.querySelector<HTMLScriptElement>("script[data-google-identity]");
    if (existing) { existing.addEventListener("load", render); return () => { cancelled = true; existing.removeEventListener("load", render); }; }
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.dataset.googleIdentity = "true";
    script.addEventListener("load", render);
    document.head.appendChild(script);
    return () => { cancelled = true; script.removeEventListener("load", render); };
  }, [enabled, clientId, onCredential]);

  if (!enabled || !clientId) return null;
  return <div><div ref={container} className="flex justify-center" /><div className="my-5 flex items-center gap-3"><span className="h-px flex-1 bg-white/10" /><span className="text-[10px] text-silver-dim">or continue with email</span><span className="h-px flex-1 bg-white/10" /></div></div>;
}
