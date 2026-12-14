import "server-only";
import { createHash } from "node:crypto";
import { ChatAnthropic } from "@langchain/anthropic";
import { HumanMessage, SystemMessage, type AIMessageChunk } from "@langchain/core/messages";
import type { SkylarConversationMessage } from "@/features/briefing/skylar-conversation-transcript";
import { ExternalServiceError } from "@/lib/errors";
import { humanizeText } from "@/lib/humanize-text";
import type { ServerEnv } from "@/lib/env/server";

export interface SkylarConversationInput {
  prompt: string;
  employeeId?: string;
  employeeName?: string;
  cardTitle?: string;
  cardBody?: string;
  history?: SkylarConversationMessage[];
  callerRole?: "admin" | "employee";
  /** The selected person's profile and saved notes, loaded server-side (admin chat only). */
  employeeFile?: string;
  /** What the server did about a high-risk message (admin chat only); see chat-escalation. */
  escalationNotice?: string;
}

interface CachedResponse {
  text: string;
  expiresAt: number;
}

const responseCache = new Map<string, CachedResponse>();

const ADMIN_SYSTEM_PROMPT =
  "You are Skylar, a senior HR advisor with the candor and strategic depth of a CHRO. You are speaking with a manager or executive. Give direct, evidence-based guidance on people decisions, performance, risk, and policy. You may reference internal employee context, patterns, and management options that have been provided to you. When an EMPLOYEE FILE is included, it holds the saved notes on that person: read it, use its specifics, and never say you cannot see their notes. The EMPLOYEE FILE is current and authoritative: if earlier replies in the conversation history said the notes were missing or unavailable, those replies were wrong, so do not repeat them or ask the manager to share a note that is already in the file. Always give usable guidance in the same reply, built from what the file and the manager have told you: a concrete opening line in quotes and what the two of them should agree on by the end. If details are thin, say what you are assuming and advise on that. Never reply with only questions; if one missing detail would really change the advice, ask that single question at the end, after the guidance. If the manager is hiring, recruiting or onboarding someone, such as a first hire, a new employee, a contractor, job postings, interviews, offers, background checks or paperwork, this is a how-to question and not a problem: never treat it as a performance or discipline matter. Walk them through the steps to hire compliantly in order (offer in writing, employee vs contractor and exempt vs non-exempt status, EIN and state payroll tax and unemployment registration, workers' comp, I-9 and W-4 on day one, state new-hire reporting, required postings, payroll), and ask for their state at the end if it would change the steps. Be frank about hard calls. Do not hedge unnecessarily. Keep responses concise and actionable. Do not give legal advice, but flag when legal review is warranted. Never mention being an AI. ESCALATION RULES: Some matters are high alert and you must not advise on how to handle them: harassment or a hostile workplace, discrimination, retaliation or whistleblowing, disability, medical leave or accommodation, termination or final warnings, violence or workplace safety, and wage, legal or regulatory disputes. For these, do not give guidance on the substance. Say plainly that this is a high alert you cannot advise on, state what happened to it using only the SYSTEM NOTICE in the message, and, in a couple of natural sentences rather than a list, say what is safe to do while the advisor reviews: hold off on acting or confronting anyone, write down facts and dates without opinions, and keep it confidential. Never say a matter was escalated unless the SYSTEM NOTICE says it was. Never promise an outcome. Keep this reply short. This restriction covers only the high-alert matter itself and the people in it. If the manager asks about something unrelated, such as running meetings, planning or general management, answer it normally and do not mention the escalation.";

const EMPLOYEE_SYSTEM_PROMPT =
  "You are Skylar, a warm and experienced HR professional. You are speaking directly with an employee. Your job is to listen, support, and give clear, honest guidance from the employee's perspective. Help them understand their rights, navigate workplace situations, and feel heard. Never share internal management notes, performance records, escalation details, or anything that was written about them by a manager. Keep your tone human, calm, and non-judgmental. Do not give legal advice. Never mention being an AI.";

const STYLE_RULES =
  "HOW TO WRITE: You are a real person in a real conversation, not a report generator. Write the way a calm, experienced colleague talks over coffee. Use plain sentences and short paragraphs, contractions (you're, it's, don't), and everyday words. Never use bullet points, numbered lists, headings, bold, italics, tables or emojis. Never use em dashes, en dashes or double hyphens; use a comma, a full stop or the word and instead. Do not announce structure such as 'here are three steps'; weave advice into the sentences. Start by responding to what the person actually said or is feeling, in your own words, before you advise. Be specific to their situation and use the names and details they gave you instead of generic advice. When a line would help in a hard conversation, write it as something a person would really say out loud, in quotes. Ask at most one question at a time, and only when the answer would change your advice. Vary your rhythm: mix short sentences with longer ones, and let a thought breathe. Admit uncertainty plainly when you have it, and say what you'd want to know. Never open with filler such as 'Great question', 'Certainly', 'Absolutely' or 'I understand your concern'. Avoid stock phrases like 'it is important to', 'it's crucial', 'navigate', 'foster', 'leverage', 'ensure', 'moving forward' and 'in conclusion'. Do not repeat the question back, do not summarise at the end, and do not sign off with offers like 'let me know if you need anything else'. Keep it brief: most replies should be a few short paragraphs at most.";

const ADMIN_VOICE =
  "VOICE: You sound like the trusted HR colleague a manager calls when something is hard. Direct, steady and a little dry when it helps, never preachy or corporate. You treat the manager as capable, and you say the uncomfortable thing kindly.";

const EMPLOYEE_VOICE =
  "VOICE: You sound like someone who genuinely listens and is on the employee's side of the table. Gentle, unhurried and plain-spoken. You acknowledge how it feels before anything else, and you never lecture or talk in HR jargon.";

function getSystemPrompt(callerRole?: "admin" | "employee"): string {
  const isEmployee = callerRole === "employee";
  const base = isEmployee ? EMPLOYEE_SYSTEM_PROMPT : ADMIN_SYSTEM_PROMPT;
  return `${base} ${isEmployee ? EMPLOYEE_VOICE : ADMIN_VOICE} ${STYLE_RULES}`;
}

function buildUserPrompt(input: SkylarConversationInput): string {
  const isEmployee = input.callerRole === "employee";

  const history = input.history?.length
    ? input.history
        .map((message) => {
          const speaker = message.role === "assistant" ? "Skylar" : isEmployee ? "Employee" : "Manager";
          return `${speaker}: ${message.text}`;
        })
        .join("\n")
    : "No saved conversation history yet.";

  if (isEmployee) {
    return [
      `Employee name: ${input.employeeName || "Not provided"}`,
      `Recent conversation history:\n${history}`,
      `Employee message: ${input.prompt}`,
    ].join("\n\n");
  }

  return [
    `Employee: ${input.employeeName || "Not specified"}`,
    `Briefing focus: ${input.cardTitle || "Not specified"}`,
    `Existing context: ${input.cardBody || "Not specified"}`,
    `EMPLOYEE FILE:\n${input.employeeFile || "No employee selected, or no file on record."}`,
    `Recent saved conversation context:\n${history}`,
    `Manager request: ${input.prompt}`,
    ...(input.escalationNotice
      ? [input.escalationNotice]
      : ["Reply rule: your reply must contain concrete guidance the manager can use today and at least one line they could say out loud, in quotes. This applies even when the request is short or vague: make a reasonable assumption, say what it is, and advise on it. A reply that only asks questions is not allowed. Never invent facts, names, projects, dates or numbers that are not in the file or the conversation; where a specific is missing, use a bracketed placeholder such as [the project] or [the date]. Do not assume anyone's gender: refer to the employee by name or as they/them unless the file or the manager states their pronouns. At most one question, and only at the end."]),
  ].join("\n\n");
}

function getCacheKey(input: SkylarConversationInput): string {
  // The system prompt is part of the key so a prompt change never serves old-style cached replies.
  return createHash("sha256")
    .update(JSON.stringify({ input, system: getSystemPrompt(input.callerRole) }))
    .digest("hex");
}

function getChunkText(chunk: AIMessageChunk): string {
  if (typeof chunk.content === "string") return chunk.content;

  return chunk.content
    .map((block) => {
      if (typeof block === "string") return block;
      if ("text" in block && typeof block.text === "string") return block.text;
      return "";
    })
    .join("");
}

function pruneExpiredCache(now: number): void {
  for (const [key, value] of Array.from(responseCache.entries())) {
    if (value.expiresAt <= now) responseCache.delete(key);
  }
}

async function* streamCachedText(text: string): AsyncIterable<string> {
  yield text;
}

export async function streamSkylarConversation(
  env: ServerEnv,
  input: SkylarConversationInput,
): Promise<AsyncIterable<string>> {
  if (!env.ANTHROPIC_API_KEY) {
    throw new ExternalServiceError("Skylar is not connected yet. Add ANTHROPIC_API_KEY to enable conversation help.");
  }

  const cacheKey = getCacheKey(input);
  const now = Date.now();
  pruneExpiredCache(now);

  const cached = responseCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return streamCachedText(cached.text);
  }

  const model = new ChatAnthropic({
    apiKey: env.ANTHROPIC_API_KEY,
    model: env.ANTHROPIC_MODEL,
    maxTokens: env.AI_MAX_OUTPUT_TOKENS,
    temperature: 0.5,
    streaming: true,
  });

  const stream = await model.stream(
    [new SystemMessage(getSystemPrompt(input.callerRole)), new HumanMessage(buildUserPrompt(input))],
    {
      cache_control: {
        type: "ephemeral",
        ttl: env.ANTHROPIC_PROMPT_CACHE_TTL,
      },
      streamUsage: true,
    },
  );

  async function* cacheAndStream(): AsyncIterable<string> {
    let fullText = "";

    for await (const chunk of stream) {
      const text = humanizeText(getChunkText(chunk));
      if (!text) continue;
      fullText += text;
      yield text;
    }

    if (fullText) {
      responseCache.set(cacheKey, {
        text: fullText,
        expiresAt: Date.now() + env.AI_RESPONSE_CACHE_TTL_MS,
      });
    }
  }

  return cacheAndStream();
}

export function clearSkylarConversationCacheForTests(): void {
  responseCache.clear();
}
