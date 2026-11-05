import { useState } from "react";

import { attempt, showDialog } from "@/components/dialog";
import { showToast } from "@/components/toast";
import type { ReplayChanges, SessionReplay } from "@/services/types";
import { dateProblem, diff, toDraft, type Draft } from "@/utils/replay-draft";

/** What the Replay view and the screen's app bar share while a session is edited. */
export interface ReplayEdit {
  /** The local draft, or null when not editing. */
  draft: Draft | null;
  editing: boolean;
  setDraft: React.Dispatch<React.SetStateAction<Draft | null>>;
  /** Start editing: copy the session into a draft. */
  start: () => void;
  /** Drop the draft. */
  cancel: () => void;
  /** Validate the draft and report the changes; stays in edit mode on a problem. */
  save: () => void;
}

/**
 * The edit state of a session's Replay: a local draft that Save validates and
 * reports through `onSave` (which may throw, the message is shown) and Cancel
 * drops. Lives above the view so the app bar can hold Edit, Save and Cancel.
 */
export function useReplayEdit(replay: SessionReplay, onSave: (changes: ReplayChanges) => void): ReplayEdit {
  const [draft, setDraft] = useState<Draft | null>(null);

  const save = () => {
    if (!draft) return;
    const result = diff(replay, draft);
    if (typeof result === "string") {
      showDialog("Invalid value", result);
      return;
    }
    const problem = dateProblem(replay, draft);
    if (problem !== null) {
      showToast(problem);
      return;
    }
    if (attempt("Could not save session", () => onSave(result))) setDraft(null);
  };

  return {
    draft,
    editing: draft !== null,
    setDraft,
    start: () => setDraft(toDraft(replay)),
    cancel: () => setDraft(null),
    save,
  };
}
