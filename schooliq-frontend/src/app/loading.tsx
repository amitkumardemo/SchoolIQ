import { OrbitLoader } from "@/components/ui/OrbitLoader";

export default function GlobalLoading() {
  return (
    <div className="min-h-[70vh] w-full flex items-center justify-center">
      <OrbitLoader size="md" label="loading" />
    </div>
  );
}
