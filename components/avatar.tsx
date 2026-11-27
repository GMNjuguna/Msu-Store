import { initials } from "@/lib/format";

export function Avatar({
  name, photoUrl, size = "sm", online = false,
}: {
  name: string;
  photoUrl?: string | null;
  size?: "xs" | "sm" | "md" | "lg";
  online?: boolean;
}) {
  const sizes = {
    xs: "h-6 w-6 text-[10px]",
    sm: "h-8 w-8 text-xs",
    md: "h-10 w-10 text-sm",
    lg: "h-14 w-14 text-lg",
  };
  return (
    <span className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-[var(--app-border)] bg-[var(--app-surface-2)] font-semibold ${sizes[size]}`}>
      {photoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={photoUrl} alt={name} className="h-full w-full object-cover" />
      ) : (
        <span className="text-muted">{initials(name)}</span>
      )}
      {online && <span className="absolute bottom-0 right-0 h-2 w-2 rounded-full border border-[var(--app-surface)] bg-[var(--online)]" />}
    </span>
  );
}
