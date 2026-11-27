export function PageHeader({
  title, subtitle, children,
}: {
  title: string;
  subtitle: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--app-border)] px-4 py-3 md:px-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        <p className="mt-0.5 text-[11px] text-muted">{subtitle}</p>
      </div>
      {children && <div className="flex items-center gap-1.5">{children}</div>}
    </div>
  );
}
