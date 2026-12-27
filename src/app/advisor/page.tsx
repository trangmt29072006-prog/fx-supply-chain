import * as React from "react";
import { LoadingState } from "@/components/ui/States";
import { FxAdvisorView } from "@/components/advisor/FxAdvisorView";

export default function AdvisorPage() {
  return (
    <React.Suspense fallback={<LoadingState variant="page" />}>
      <FxAdvisorView />
    </React.Suspense>
  );
}
