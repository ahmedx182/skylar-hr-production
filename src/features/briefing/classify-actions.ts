"use server";

import { resolveScenarioId, type ScenarioId } from "@/features/briefing/situation-plan";
import { requireSession } from "@/server/auth/require-session";
import { classifySituation } from "@/server/ai/situation-classifier";

export async function classifySituationAction(text: string): Promise<ScenarioId> {
  await requireSession();
  return resolveScenarioId(text.slice(0, 2000), classifySituation);
}
