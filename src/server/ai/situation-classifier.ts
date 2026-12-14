import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { scenarioIds, type ScenarioId } from "@/features/briefing/situation-plan";
import { getServerEnv } from "@/lib/env/server";

/** It runs while the manager waits on a button, so it must not hold the flow up. */
const CLASSIFIER_TIMEOUT_MS = 5000;

const SYSTEM_PROMPT = `You route what a manager tells an HR assistant to the right kind of plan. Pick exactly one:
- hiring: anything about bringing someone on: hiring, recruiting, job posts, interviews, candidates, offers, contractors vs employees, background checks, onboarding or new-hire paperwork, in any wording.
- timeOff: a request for vacation, PTO, days off or sick days.
- pay: a raise, salary, bonus, promotion or compensation question.
- resignation: an employee quitting, giving notice or leaving by choice.
- highAlert: harassment, discrimination, retaliation, disability or medical leave, termination or final warnings, violence or safety, wage or legal disputes, even when described without the usual terms.
- performance: an existing employee's conduct, attendance, performance or behaviour, and anything that fits none of the above.
A person who "was hired last year" and now has a problem is performance, not hiring.`;

const outputSchema = {
  type: "object",
  properties: { scenario: { type: "string", enum: scenarioIds } },
  required: ["scenario"],
  additionalProperties: false,
} as const;

const parsedOutput = z.object({ scenario: z.enum(scenarioIds as [ScenarioId, ...ScenarioId[]]) });

/** Returns null on any failure (no key, timeout, refusal, bad output). The caller falls back to the keyword rules. */
export async function classifySituation(text: string): Promise<ScenarioId | null> {
  try {
    const env = getServerEnv();
    if (!env.ANTHROPIC_API_KEY) return null;

    const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, timeout: CLASSIFIER_TIMEOUT_MS, maxRetries: 0 });
    const response = await client.messages.create({
      model: env.ANTHROPIC_CLASSIFIER_MODEL,
      max_tokens: 64,
      system: SYSTEM_PROMPT,
      output_config: { format: { type: "json_schema", schema: outputSchema } },
      messages: [{ role: "user", content: text }],
    });
    if (response.stop_reason !== "end_turn") return null;

    const out = response.content.flatMap((block) => (block.type === "text" ? [block.text] : [])).join("");
    const parsed = parsedOutput.safeParse(JSON.parse(out));
    return parsed.success ? parsed.data.scenario : null;
  } catch (error) {
    console.error("Situation classifier failed; falling back to the keyword rules", error);
    return null;
  }
}
