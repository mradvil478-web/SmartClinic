import { Skeleton } from "@/components/Skeleton";

export default function Loading() {
  return (
    <main
      aria-label="Chargement de SmartClinic"
      aria-busy="true"
      className="flex h-[100dvh] w-full flex-col overflow-hidden p-3 sm:p-4 lg:p-5"
    >
      <span role="status" className="sr-only">Chargement de SmartClinic…</span>
      <section className="app-window flex min-h-0 flex-1 flex-col overflow-hidden rounded-[13px] bg-white p-[15px] sm:p-[20px]">
        <header className="flex items-center gap-[12px] border-b border-[#edf0f4] pb-[14px]">
          <Skeleton className="h-[30px] w-[125px]" />
          <div className="hidden flex-1 gap-[7px] md:flex">
            <Skeleton className="h-[30px] w-[105px]" />
            <Skeleton className="h-[30px] w-[82px]" />
            <Skeleton className="h-[30px] w-[96px]" />
            <Skeleton className="h-[30px] w-[92px]" />
          </div>
          <Skeleton variant="circle" className="ml-auto size-[32px]" />
        </header>
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-[12px] pt-[15px] lg:grid-cols-[280px_minmax(0,1fr)]">
          <div className="flex flex-col gap-[10px]">
            <Skeleton variant="panel" className="h-[190px] w-full" />
            <Skeleton variant="panel" className="h-[165px] w-full" />
            <Skeleton variant="panel" className="h-[125px] w-full" />
          </div>
          <Skeleton variant="panel" className="hidden h-full w-full lg:block" />
        </div>
      </section>
    </main>
  );
}
