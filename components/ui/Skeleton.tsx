export function Skeleton({
  className = "",
  style,
}: {
  className?: string;
  style?: React.CSSProperties;
}) {
  return <div className={`animate-pulse rounded bg-gray-200 ${className}`} style={style} />;
}

export function MessageListSkeleton() {
  return (
    <div className="flex flex-1 flex-col gap-4 overflow-hidden p-4">
      {[80, 55, 70, 40, 65].map((width, i) => (
        <div key={i} className="flex gap-3">
          <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
          <div className="flex flex-1 flex-col gap-2 pt-1">
            <Skeleton className="h-3 w-24" />
            <Skeleton className={`h-3`} style={{ width: `${width}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ChannelListSkeleton() {
  return (
    <nav className="flex w-60 shrink-0 flex-col gap-4 overflow-y-auto border-r bg-gray-50 p-3">
      <Skeleton className="h-9 w-full" />
      <div className="flex flex-col gap-2">
        <Skeleton className="h-3 w-24" />
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-6 w-full" />
        ))}
      </div>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-3 w-28" />
        {[1, 2].map((i) => (
          <Skeleton key={i} className="h-6 w-full" />
        ))}
      </div>
    </nav>
  );
}

export function MemberSidebarSkeleton() {
  return (
    <aside className="w-60 shrink-0 overflow-y-auto border-l bg-gray-50 p-3">
      <Skeleton className="mb-2 h-3 w-16" />
      {[1, 2, 3].map((i) => (
        <div key={i} className="mb-2 flex items-center gap-2">
          <Skeleton className="h-8 w-8 rounded-full" />
          <Skeleton className="h-3 w-20" />
        </div>
      ))}
    </aside>
  );
}
