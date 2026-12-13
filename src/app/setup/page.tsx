import { Suspense } from "react";
import { Loader2 } from "lucide-react";
import { SetupWizard } from "@/components/setup/setup-wizard";

export default function SetupPage() {
  return (
    <Suspense
      fallback={
        <div className="grid min-h-screen place-items-center bg-background">
          <Loader2 className="size-5 animate-spin text-gold-deep dark:text-gold" />
        </div>
      }
    >
      <SetupWizard />
    </Suspense>
  );
}
