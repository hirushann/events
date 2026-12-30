import { NotFoundCard } from "@/components/not-found-card";

// Shown when a host page calls notFound(), e.g. an event that was deleted or that this account can't open.
export default function AppNotFound() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center bg-background p-6">
      <NotFoundCard />
    </div>
  );
}
