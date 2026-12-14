import { classifyLedgerRisk } from "./risk-classification";

export type ScenarioId = "highAlert" | "hiring" | "timeOff" | "pay" | "resignation" | "performance";

export type Scenario = {
  id: ScenarioId;
  question: (name: string) => string;
  questionBody: string;
  answers: string[];
  contextLabel: string;
  plan: { title: string; body: string; nextStep: string; noteLines: string[] };
  steps: [string, string][];
  timeline: [string, string][];
};

const scenarios: Record<ScenarioId, Scenario> = {
  highAlert: {
    id: "highAlert",
    question: () => "Who else knows about this?",
    questionBody: "This is a high-alert topic, so Skylar will not suggest how to handle it. This only helps keep the record accurate.",
    answers: ["Only me", "A few people", "It's widely known"],
    contextLabel: "Who knows",
    plan: {
      title: "Pause, write down the facts, and bring in an advisor.",
      body: "Don't confront anyone or act yet. Write down what happened with dates and no opinions, keep it confidential, and have an HR advisor review before anything else happens.",
      nextStep: "Hold off acting, write down facts and dates, and raise it in the Skylar chat so an advisor can pick it up.",
      noteLines: ["High alert: do not act on this until an HR advisor has reviewed it."],
    },
    steps: [
      ["Hold off", "Don't confront or act"],
      ["Write it down", "Facts and dates only"],
      ["Advisor", "Raise it in the chat"],
    ],
    timeline: [
      ["Now", "Facts and dates written down, kept confidential"],
      ["Next", "Raise it in the Skylar chat so an advisor can review"],
      ["Anytime", "Add your team when you are ready"],
    ],
  },
  hiring: {
    id: "hiring",
    question: (name) => `Has ${name} been made an offer yet?`,
    questionBody: "Where the offer stands decides what you need to do first.",
    answers: ["No offer yet", "Verbal offer only", "Offer is in writing"],
    contextLabel: "Offer status",
    plan: {
      title: "Hire them the compliant way, in this order.",
      body: "Recruit fairly, get the offer in writing, confirm they're an employee and not a contractor, then collect the paperwork and register before day one.",
      nextStep: "Put the offer in writing, then collect the I-9 and W-4 on or before day one.",
      noteLines: [
        "Recruiting: write the job description, ask every candidate the same job-related questions, stay away from age, family, health, religion and similar topics, and run background checks only with written consent.",
        "Contractor or employee: the real working relationship decides it (who controls the how, when and where of the work), not what you call it, and misclassifying has penalties. Use a 1099 only for someone truly independent.",
        "Before day one: confirm employee vs contractor and exempt vs non-exempt status, get an EIN and register for state payroll tax and unemployment insurance, and put workers' comp in place.",
        "Day one: I-9 section 1 and W-4 completed by the employee, then verify I-9 documents within 3 business days of their start.",
        "Within 20 days: report the hire to your state's new-hire registry, post required workplace notices, and set up payroll. Check your state's rules, since they vary.",
      ],
    },
    steps: [
      ["Recruiting", "Fair questions, consented checks"],
      ["Before day one", "Offer, status, registration"],
      ["Day one", "I-9 and W-4"],
      ["Within 20 days", "New-hire report, payroll"],
    ],
    timeline: [
      ["Day one", "Collect the I-9 and W-4"],
      ["20 days", "Check the new-hire report is filed"],
      ["Anytime", "Add your team when you are ready"],
    ],
  },
  timeOff: {
    id: "timeOff",
    question: (name) => `Has ${name} had an answer yet?`,
    questionBody: "Whether they've been told yes, no or maybe changes what you say next.",
    answers: ["Not yet", "Told verbally", "Answered in writing"],
    contextLabel: "Request status",
    plan: {
      title: "Check what they're owed before you answer.",
      body: "Look at your written time-off policy and your state's rules, including paid sick leave, before saying yes or no. Then answer in writing, the same way you would for anyone else.",
      nextStep: "Check the policy and state rules, then reply in writing.",
      noteLines: [
        "Check: your written policy, how much they have accrued, and your state or city paid sick leave rules. Rules vary by location.",
        "Reply in writing, and keep the answer consistent with how similar requests were handled for others.",
      ],
    },
    steps: [
      ["Check what's owed", "Policy and state rules"],
      ["Answer", "In writing, same as others"],
      ["Record", "Request and reply on file"],
    ],
    timeline: [
      ["This week", "Reply to the request in writing"],
      ["Anytime", "Add your time-off policy to documents"],
      ["Anytime", "Add your team when you are ready"],
    ],
  },
  pay: {
    id: "pay",
    question: (name) => `Has pay been discussed with ${name} yet?`,
    questionBody: "What has already been said sets the starting point for the conversation.",
    answers: ["Not yet", "Informally", "A number was mentioned"],
    contextLabel: "Pay discussed",
    plan: {
      title: "Decide on the facts, then put it in writing.",
      body: "Tie the decision to the role and the evidence of their work, compare it with what others in similar roles are paid, and confirm the outcome in writing.",
      nextStep: "Gather the evidence and peer pay, decide, then confirm in writing.",
      noteLines: [
        "Before you decide: their scope and results, what others in similar roles are paid, and your budget.",
        "After you decide: tell them in a short conversation and confirm the outcome in writing.",
      ],
    },
    steps: [
      ["Gather the facts", "Results and peer pay"],
      ["Decide", "Within budget"],
      ["Confirm", "Conversation, then in writing"],
    ],
    timeline: [
      ["This week", "Decision made and noted on the record"],
      ["After", "Outcome confirmed in writing"],
      ["Anytime", "Add your team when you are ready"],
    ],
  },
  resignation: {
    id: "resignation",
    question: (name) => `Has ${name} given notice in writing?`,
    questionBody: "A written notice with a last day makes the next steps clear.",
    answers: ["Verbally only", "Yes, in writing", "No last day agreed"],
    contextLabel: "Notice status",
    plan: {
      title: "Accept it in writing and plan the handover.",
      body: "Confirm the last day in writing, plan the handover, and check the final pay rules for your state before their last day.",
      nextStep: "Confirm the last day in writing and plan the handover.",
      noteLines: [
        "Confirm in writing: their last day, and that you accept the resignation.",
        "Plan: handover of their work, return of equipment, and removal of system access on the last day.",
        "Final pay and unused leave: deadlines and payout rules vary by state, so check yours before the last day.",
      ],
    },
    steps: [
      ["Confirm", "Last day, in writing"],
      ["Handover", "Work, equipment, access"],
      ["Final pay", "Check your state's rules"],
    ],
    timeline: [
      ["This week", "Last day confirmed in writing"],
      ["Last day", "Equipment returned, access removed"],
      ["Anytime", "Add your team when you are ready"],
    ],
  },
  performance: {
    id: "performance",
    question: (name) => `Has anyone talked to ${name} about it yet?`,
    questionBody: "Five in a month is a pattern, not an incident. Whether it has already been raised changes the first conversation.",
    answers: ["No, not yet", "Informally - a quick word", "Yes, and it's written down"],
    contextLabel: "Clarifying context",
    plan: {
      title: "Address it directly this week, and start a paper trail.",
      body: "The first conversation should stay calm and specific: name the pattern, ask what is getting in the way, and agree what changes next.",
      nextStep: "Follow up after the conversation and keep the note on the employee record.",
      noteLines: ["Follow-up: ask how the conversation went and prepare a written-warning template if the pattern continues."],
    },
    steps: [
      ["Recommended approach", "3 min"],
      ["Conversation script", "Say / don't"],
      ["Documentation", "2 templates"],
    ],
    timeline: [
      ["1 week", "Skylar asks how the conversation went"],
      ["2 weeks", "Written-warning template ready if needed"],
      ["Anytime", "Add your team when you are ready"],
    ],
  },
};

// Covers the hiring lifecycle: recruiting, offers, contractors, paperwork, onboarding. "was hired last year" stays a performance case.
const HIRING = new RegExp(
  [
    String.raw`\b(first|new|next) (hire|employee|team member|starter|staff member)\b`,
    String.raw`\b(hire|hiring|recruit(ing|ment)?|onboard(ing)?|re-?hire|rehiring)\b`,
    String.raw`\b(just|recently|newly|we|i|we've|i've) hired\b`,
    String.raw`\b(will|going to|about to|want to|need to) be hired\b`,
    String.raw`\b(job|employment) (offer|contract|posting|description|ad|advert)\b`,
    String.raw`\b(offer letter|make an offer|extend an offer|start date|new starter)\b`,
    String.raw`\b(candidates?|applicants?|job applications?|interview(ing)? (a |an |some )?(candidates?|applicants?))\b`,
    String.raw`\b(background|reference) checks?\b`,
    String.raw`\b(i-?9|w-?4|1099|new[- ]hire (paperwork|report))\b`,
    String.raw`\b(employee (or|vs\.?|versus) (an? )?(independent )?contractor|contractor (or|vs\.?|versus) (an? )?employee|hire (a |an )?(freelancer|contractor))\b`,
    String.raw`\b(bring|take) (him|her|them|someone|somebody|a person|on a person) on\b`,
    String.raw`\badd (him|her|them|someone|somebody) to (the )?payroll\b`,
  ].join("|"),
  "i",
);

// shortcut: keyword matching, not intent detection; upgrade to the AI agent if phrasing outgrows these lists.
const matchers: [ScenarioId, RegExp][] = [
  ["hiring", HIRING],
  ["timeOff", /\b(time off|pto|vacation|days? off|sick days?|holiday)\b/i],
  ["pay", /\b(raise|pay rise|salary|promotion|bonus|compensation|pay cut)\b/i],
  ["resignation", /\b(resign(s|ed|ation)?|quit(s|ting)?|(two|2) weeks'? notice|handed in (his|her|their) notice|last day)\b/i],
];

/** High-alert topics win over every other scenario, so none of them get a how-to plan. */
export function situationScenario(text: string): Scenario {
  if (classifyLedgerRisk(text).isHighRisk) return scenarios.highAlert;
  const match = matchers.find(([, pattern]) => pattern.test(text));
  return scenarios[match ? match[0] : "performance"];
}

export const scenarioIds = Object.keys(scenarios) as ScenarioId[];

export function scenarioById(id: string | null | undefined): Scenario | null {
  return scenarios[id as ScenarioId] ?? null;
}

/** High-risk rules always win; otherwise the model decides, and the keyword matchers are the fallback when it can't. */
export async function resolveScenarioId(
  text: string,
  classify: (text: string) => Promise<ScenarioId | null>,
): Promise<ScenarioId> {
  if (classifyLedgerRisk(text).isHighRisk) return "highAlert";
  return (await classify(text)) ?? situationScenario(text).id;
}
