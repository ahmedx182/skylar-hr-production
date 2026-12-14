import { describe, expect, it } from "vitest";
import { resolveScenarioId, scenarioById, scenarioIds, situationScenario, type ScenarioId } from "@/features/briefing/situation-plan";

const cases: [ScenarioId, string][] = [
  ["hiring", "Joe is going to be my first hire ever. Walk me thru what I need to do to get started."],
  ["hiring", "I'm hiring a bookkeeper next month"],
  ["hiring", "Need to onboard a new employee"],
  ["hiring", "How do I interview candidates without getting into trouble?"],
  ["hiring", "I want to hire a contractor, do I need a 1099 or W-4?"],
  ["hiring", "Is she an employee or contractor?"],
  ["hiring", "We just hired a designer, what paperwork is due?"],
  ["hiring", "I need to write a job description and post the job"],
  ["hiring", "What does an offer letter need to include?"],
  ["hiring", "Can I run a background check on an applicant?"],
  ["hiring", "I'm taking on my first employee next month"],
  ["hiring", "Rehiring someone who left last year"],
  ["hiring", "Do I need to add him to payroll before his start date?"],
  ["timeOff", "He asked for time off I'm not sure he's owed"],
  ["timeOff", "She wants two days off for a holiday"],
  ["pay", "She asked for a raise"],
  ["resignation", "He just resigned and his last day is Friday"],
  ["resignation", "She gave two weeks notice"],
  ["highAlert", "She says her manager is harassing her"],
  ["highAlert", "I want to fire him for filing a complaint"],
  ["highAlert", "He's asked for medical leave"],
  ["performance", "He's been late repeatedly - five times this month."],
  ["performance", "I need to have a hard performance conversation"],
  ["performance", "He keeps starting work late"],
  ["performance", "He was hired last year and still misses deadlines"],
  ["performance", "He is a contractor who keeps missing deadlines"],
  ["performance", "She starts on time but leaves early"],
  ["performance", "He was hired last year and keeps missing deadlines"],
];

describe("situationScenario", () => {
  it.each(cases)("%s: %s", (id, text) => {
    expect(situationScenario(text).id).toBe(id);
  });
});

describe("resolveScenarioId", () => {
  it("lets high-risk rules win over the model", async () => {
    expect(await resolveScenarioId("She says her manager is harassing her", async () => "hiring")).toBe("highAlert");
  });

  it("uses the model's pick when the rules see no risk", async () => {
    expect(await resolveScenarioId("Someone is joining my team on Monday", async () => "hiring")).toBe("hiring");
  });

  it("falls back to the keyword rules when the model fails", async () => {
    expect(await resolveScenarioId("I'm hiring a bookkeeper", async () => null)).toBe("hiring");
    expect(await resolveScenarioId("He keeps missing deadlines", async () => null)).toBe("performance");
  });
});

describe("saved note length", () => {
  // The note schema allows 1000 characters; the rest is the manager's own situation text.
  it.each(scenarioIds)("%s leaves room for the situation text", (id) => {
    const s = scenarioById(id)!;
    const fixed = [`Situation: `, `${s.contextLabel}: ${[...s.answers].sort((x, y) => y.length - x.length)[0]}`, `Recommended next step: ${s.plan.nextStep}`, ...s.plan.noteLines].join("\n\n");
    expect(fixed.length).toBeLessThanOrEqual(800);
  });
});
