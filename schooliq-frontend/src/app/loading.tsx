import { GooeyLoader } from "@/components/ui/GooeyLoader";

export default function GlobalLoading() {
  return (
    <div className="min-h-[70vh] w-full flex items-center justify-center">
      <GooeyLoader size="lg" label="Loading page..." />
    </div>
  );
}
