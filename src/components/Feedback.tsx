import { AlertTriangle, LoaderCircle, RefreshCw } from "lucide-react";

export function PageLoader({ label = "Loading your world" }: { label?: string }) {
  return <div className="flex min-h-[55vh] flex-col items-center justify-center gap-4 pt-24 text-silver-dim"><LoaderCircle className="animate-spin text-electric-blue" size={28} /><p className="text-xs">{label}...</p></div>;
}

export function ErrorState({ message, retry }: { message: string; retry?: () => void }) {
  return (
    <div className="mx-auto flex min-h-[50vh] max-w-lg flex-col items-center justify-center px-4 pt-24 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full border border-electric-red/30 bg-electric-red/10"><AlertTriangle size={21} className="text-electric-red" /></div>
      <h2 className="mt-4 font-display text-xl font-bold text-white">Something interrupted the signal</h2>
      <p className="mt-2 text-sm text-silver-dim">{message}</p>
      {retry && <button onClick={retry} className="btn-ghost mt-5"><RefreshCw size={14} /> Try again</button>}
    </div>
  );
}

export function EmptyState({ title, message, action }: { title: string; message: string; action?: React.ReactNode }) {
  return (
    <div className="glass rounded-2xl px-6 py-14 text-center">
      <h3 className="font-display text-lg font-bold text-white">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-sm text-silver-dim">{message}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}
