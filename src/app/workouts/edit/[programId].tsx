import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";

import { CenteredMessage } from "@/components/centered-message";
import type { DraftExercise } from "@/components/exercise-row";
import { PlanForm } from "@/components/plan-form";
import { getPlanDetail, modifyPlan } from "@/services/workout";
import type { ExerciseBlock } from "@/services/types";

function toDraft(ex: ExerciseBlock): DraftExercise {
  return {
    name: ex.name,
    tips: ex.tips ?? "",
    sets: String(ex.sets),
    reps: String(ex.reps),
    rest: String(ex.restSecs),
  };
}

/**
 * Plan edit screen: the create form prefilled with the plan, saved via
 * modifyPlan (modify-as-clone). The DB layer is synchronous, so the plan is
 * loaded once before the form mounts. A missing or archived plan shows a
 * message instead of the form.
 */
export default function EditScreen() {
  const { programId } = useLocalSearchParams<{ programId: string }>();
  const planId = Number(programId);
  const [plan] = useState(() => getPlanDetail(planId));

  // Only the active tail of a chain is editable; archived versions are not.
  if (plan === null || plan.archived) return <CenteredMessage text="This plan can't be edited" />;

  return (
    <PlanForm
      initialTitle={plan.title}
      initialExercises={plan.exercises.map(toDraft)}
      saveLabel="Save changes"
      onSubmit={(input) => {
        modifyPlan(planId, input);
        router.back();
      }}
    />
  );
}
