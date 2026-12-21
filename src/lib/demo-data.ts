export interface DemoPassage {
  id: string;
  page: number;
  label: string;
  text: string;
}

export interface DemoQuestion {
  id: string;
  prompt: string;
  citedPassageId: string | null;
  page: number | null;
  similarityScore: number | null;
  refused: boolean;
  answer: string;
}

export const DEMO_DOCUMENT = {
  title: "2025 Q4 Operating Brief",
  subtitle: "Northwind Regional Freight · Internal Memo · 4 Pages",
  passages: [
    {
      id: "p1",
      page: 1,
      label: "§ 1 · Fleet Electrification",
      text: "Regional delivery vans completed 1.42 million miles in Q4, with 38% of routes now served by battery-electric vehicles. Cold-weather range dropped by 14% in December across northern depots, prompting a temporary shift back to hybrid vans on routes exceeding 110 miles.",
    },
    {
      id: "p2",
      page: 2,
      label: "§ 2 · Warehouse Turnaround",
      text: "Average cross-dock turnaround improved from 47 minutes to 34 minutes after deploying barcode-first sorting lanes at the Columbus hub. Overtime hours fell 19% quarter-over-quarter, saving $184,000 in direct labor.",
    },
    {
      id: "p3",
      page: 3,
      label: "§ 3 · Carrier SLAs & Penalties",
      text: "On-time arrival across tier-one retail accounts reached 96.4%, clearing the 95.0% contractual floor. Two weather-related delays in mid-November triggered $12,500 in SLA credits, down from $41,000 in Q3.",
    },
    {
      id: "p4",
      page: 4,
      label: "§ 4 · Q1 Capital Allocation",
      text: "Management approved $620,000 for depot Level-3 fast chargers in Q1, contingent on utility interconnection permits in Toledo and Erie. No headcount expansion is planned for dispatch operations until Q2.",
    },
  ] satisfies DemoPassage[],
};

export const DEMO_QUESTIONS: DemoQuestion[] = [
  {
    id: "q1",
    prompt: "How much did SLA credits cost in Q4?",
    citedPassageId: "p3",
    page: 3,
    similarityScore: 0.92,
    refused: false,
    answer:
      "SLA credits totaled $12,500 in Q4 due to two mid-November weather delays, a reduction from $41,000 in Q3.",
  },
  {
    id: "q2",
    prompt: "Why were hybrid vans used on longer routes in December?",
    citedPassageId: "p1",
    page: 1,
    similarityScore: 0.89,
    refused: false,
    answer:
      "Cold weather reduced electric van range by 14% in December at northern depots, so routes over 110 miles were temporarily shifted back to hybrid vans.",
  },
  {
    id: "q3",
    prompt: "What was the Columbus hub turnaround improvement?",
    citedPassageId: "p2",
    page: 2,
    similarityScore: 0.91,
    refused: false,
    answer:
      "Cross-dock turnaround at the Columbus hub improved from 47 minutes to 34 minutes after barcode-first sorting lanes were deployed, reducing overtime by 19% ($184,000).",
  },
  {
    id: "q4",
    prompt: "What was Northwind's net profit margin in Q4?",
    citedPassageId: null,
    page: null,
    similarityScore: 0.31,
    refused: true,
    answer:
      "I can't answer this from the uploaded brief. None of the four passages report total revenue, operating expenses, or net profit margin.",
  },
];
