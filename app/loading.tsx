import { LogoMark } from "@/components/logo";

export default function Loading() {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3">
      <span className="animate-pulse opacity-80">
        <LogoMark size={44} />
      </span>
      <p className="loading-text text-xs font-medium">Opening Msu Store…</p>
    </div>
  );
}
