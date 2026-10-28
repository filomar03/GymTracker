import { router } from "expo-router";

import { PlanForm } from "@/components/plan-form";
import { createPlan } from "@/services/workout";

/** Plan creation screen: persists a new chain root via createPlan. */
export default function CreateScreen() {
  return (
    <PlanForm
      saveLabel="Save plan"
      onSubmit={(input) => {
        createPlan(input);
        router.back();
      }}
    />
  );
}
