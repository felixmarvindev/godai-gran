import type { QuizOption } from "@godai/gran";

export type McqDraft = {
  position: number;
  prompt: string;
  options: QuizOption[];
};

/** Expert-reviewed Weeks 1–2 banks (S8-13). Four options, one correct. */
export const REVIEWED_MCQ_BANK: Record<number, McqDraft[]> = {
  1: [
    {
      position: 1,
      prompt: "Who earns from the avocado value chain?",
      options: [
        { label: "A", text: "Farmers only", isCorrect: false },
        { label: "B", text: "Buyers only", isCorrect: false },
        { label: "C", text: "Everyone in the chain", isCorrect: true },
        { label: "D", text: "Exporters only", isCorrect: false },
      ],
    },
    {
      position: 2,
      prompt: "Which actors are part of the avocado value chain?",
      options: [
        { label: "A", text: "Only farm workers", isCorrect: false },
        {
          label: "B",
          text: "Farmers, brokers, aggregators, exporters and processors",
          isCorrect: true,
        },
        { label: "C", text: "Only county offices", isCorrect: false },
        { label: "D", text: "Only seed suppliers", isCorrect: false },
      ],
    },
    {
      position: 3,
      prompt: "What happens when quality fails at any stage of the value chain?",
      options: [
        { label: "A", text: "Only the farmer loses money", isCorrect: false },
        { label: "B", text: "Only exporters lose money", isCorrect: false },
        { label: "C", text: "Everyone in the chain can lose money", isCorrect: true },
        { label: "D", text: "Prices always stay the same", isCorrect: false },
      ],
    },
    {
      position: 4,
      prompt: "Where does avocado quality begin for better buyer prices?",
      options: [
        { label: "A", text: "At the export warehouse only", isCorrect: false },
        { label: "B", text: "On the farm", isCorrect: true },
        { label: "C", text: "At the supermarket shelf", isCorrect: false },
        { label: "D", text: "Only after grading overseas", isCorrect: false },
      ],
    },
    {
      position: 5,
      prompt: "What is a practical goal of GRAN avocado training?",
      options: [
        {
          label: "A",
          text: "Sell better, lose less, and build trust with buyers",
          isCorrect: true,
        },
        { label: "B", text: "Harvest as early as possible every week", isCorrect: false },
        { label: "C", text: "Skip record-keeping to save time", isCorrect: false },
        { label: "D", text: "Ignore broker feedback on rejects", isCorrect: false },
      ],
    },
  ],
  2: [
    {
      position: 1,
      prompt: "Which avocado is most likely to be rejected by buyers?",
      options: [
        { label: "A", text: "Mature and well sized", isCorrect: false },
        { label: "B", text: "Bruised or cut", isCorrect: true },
        { label: "C", text: "Properly sorted", isCorrect: false },
        { label: "D", text: "Free from pests", isCorrect: false },
      ],
    },
    {
      position: 2,
      prompt: "What best describes a quality avocado for market?",
      options: [
        {
          label: "A",
          text: "Mature, well-sized, free from pests, disease, cuts and bruises",
          isCorrect: true,
        },
        { label: "B", text: "Any fruit picked early to beat the season", isCorrect: false },
        { label: "C", text: "Soft fruit only", isCorrect: false },
        { label: "D", text: "Fruit mixed with damaged ones to fill crates", isCorrect: false },
      ],
    },
    {
      position: 3,
      prompt: "When do many avocado losses occur?",
      options: [
        { label: "A", text: "Only after export", isCorrect: false },
        {
          label: "B",
          text: "Before fruits reach buyers, from poor harvest and handling",
          isCorrect: true,
        },
        { label: "C", text: "Only in overseas retail", isCorrect: false },
        { label: "D", text: "Never if volume is high", isCorrect: false },
      ],
    },
    {
      position: 4,
      prompt: "Why do markets care about safe and responsible farming?",
      options: [
        { label: "A", text: "It has no effect on sales", isCorrect: false },
        {
          label: "B",
          text: "Good practices improve market access and buyer trust",
          isCorrect: true,
        },
        { label: "C", text: "Only large estates need safe practices", isCorrect: false },
        { label: "D", text: "Buyers never check quality", isCorrect: false },
      ],
    },
    {
      position: 5,
      prompt: "Why should farmers follow approved HCDA harvest seasons?",
      options: [
        {
          label: "A",
          text: "Harvesting outside approved seasons may reduce market opportunities",
          isCorrect: true,
        },
        { label: "B", text: "HCDA seasons only apply to maize", isCorrect: false },
        { label: "C", text: "Season rules never affect prices", isCorrect: false },
        { label: "D", text: "Export buyers ignore season windows", isCorrect: false },
      ],
    },
  ],
};

export function optionsForDb(options: QuizOption[]) {
  return options.map((o) => ({
    label: o.label,
    text: o.text,
    is_correct: o.isCorrect,
  }));
}
