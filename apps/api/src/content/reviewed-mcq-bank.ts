import type { QuizOption } from "@godai/gran";

export type McqDraft = {
  position: number;
  prompt: string;
  options: QuizOption[];
};

/** Expert-reviewed Weeks 1–10 banks (S8-13 / S9-10). Four options, one correct. */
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
  3: [
    {
      position: 1,
      prompt: "Harvesting immature avocados usually results in:",
      options: [
        { label: "A", text: "Better prices", isCorrect: false },
        { label: "B", text: "Reduced quality", isCorrect: true },
        { label: "C", text: "Faster growth", isCorrect: false },
        { label: "D", text: "Longer shelf life", isCorrect: false },
      ],
    },
    {
      position: 2,
      prompt: "When should avocados be harvested for best quality?",
      options: [
        { label: "A", text: "Only when mature", isCorrect: true },
        { label: "B", text: "As soon as they appear on the tree", isCorrect: false },
        { label: "C", text: "Only on market day regardless of maturity", isCorrect: false },
        { label: "D", text: "Whenever crates need filling", isCorrect: false },
      ],
    },
    {
      position: 3,
      prompt: "Why does gentle handling during harvest matter?",
      options: [
        { label: "A", text: "It has no effect on buyer accept rates", isCorrect: false },
        { label: "B", text: "Cuts and bruises increase rejects and losses", isCorrect: true },
        { label: "C", text: "Bruised fruit always earns a premium", isCorrect: false },
        { label: "D", text: "Only exporters care about bruises", isCorrect: false },
      ],
    },
    {
      position: 4,
      prompt: "What should farmers check before picking fruit?",
      options: [
        { label: "A", text: "Maturity signs and harvest season guidance", isCorrect: true },
        { label: "B", text: "Only the weather forecast", isCorrect: false },
        { label: "C", text: "Only the broker's phone battery", isCorrect: false },
        { label: "D", text: "Whether neighboring farms already sold", isCorrect: false },
      ],
    },
    {
      position: 5,
      prompt: "What is a practical harvest goal on a GRAN farm?",
      options: [
        { label: "A", text: "Pick everything immature to sell first", isCorrect: false },
        {
          label: "B",
          text: "Harvest mature fruit carefully to protect quality and shelf life",
          isCorrect: true,
        },
        { label: "C", text: "Drop fruit to the ground to save time", isCorrect: false },
        { label: "D", text: "Ignore season windows completely", isCorrect: false },
      ],
    },
  ],
  4: [
    {
      position: 1,
      prompt: "Grade A and Grade B avocados should be:",
      options: [
        { label: "A", text: "Mixed", isCorrect: false },
        { label: "B", text: "Stored together", isCorrect: false },
        { label: "C", text: "Separated", isCorrect: true },
        { label: "D", text: "Sold only as one mixed grade", isCorrect: false },
      ],
    },
    {
      position: 2,
      prompt: "Why sort and grade before selling?",
      options: [
        { label: "A", text: "Buyers pay more for consistent quality lots", isCorrect: true },
        { label: "B", text: "Sorting always lowers prices", isCorrect: false },
        { label: "C", text: "Grading is only for export factories", isCorrect: false },
        { label: "D", text: "Mixed damaged fruit looks better in crates", isCorrect: false },
      ],
    },
    {
      position: 3,
      prompt: "What should happen to cut, bruised, or diseased fruit?",
      options: [
        { label: "A", text: "Hide it under good fruit", isCorrect: false },
        { label: "B", text: "Remove it from the marketable lot", isCorrect: true },
        { label: "C", text: "Always sell it as Grade A", isCorrect: false },
        { label: "D", text: "Use it to fill every crate", isCorrect: false },
      ],
    },
    {
      position: 4,
      prompt: "Good post-harvest handling mainly helps to:",
      options: [
        { label: "A", text: "Reduce losses and protect shelf life", isCorrect: true },
        { label: "B", text: "Make fruit ripen overnight for export", isCorrect: false },
        { label: "C", text: "Replace the need for maturity checks", isCorrect: false },
        { label: "D", text: "Eliminate all pests permanently", isCorrect: false },
      ],
    },
    {
      position: 5,
      prompt: "Which practice supports better grading outcomes?",
      options: [
        { label: "A", text: "Throw fruit into crates from a height", isCorrect: false },
        { label: "B", text: "Handle gently and keep grades separate", isCorrect: true },
        { label: "C", text: "Wash with any chemical immediately", isCorrect: false },
        { label: "D", text: "Leave fruit in hot sun all day", isCorrect: false },
      ],
    },
  ],
  5: [
    {
      position: 1,
      prompt: "Spraying should be done:",
      options: [
        { label: "A", text: "Daily", isCorrect: false },
        { label: "B", text: "Only when necessary", isCorrect: true },
        { label: "C", text: "During harvest", isCorrect: false },
        { label: "D", text: "Only after buyers reject fruit", isCorrect: false },
      ],
    },
    {
      position: 2,
      prompt: "Why scout the orchard for pests and disease?",
      options: [
        { label: "A", text: "Early detection reduces crop loss and spray waste", isCorrect: true },
        { label: "B", text: "Scouting never changes spray decisions", isCorrect: false },
        { label: "C", text: "Only large estates need scouting", isCorrect: false },
        { label: "D", text: "Buyers ban all scouting visits", isCorrect: false },
      ],
    },
    {
      position: 3,
      prompt: "What is a sound crop-health practice?",
      options: [
        { label: "A", text: "Ignore unusual leaf or fruit symptoms", isCorrect: false },
        {
          label: "B",
          text: "Monitor trees regularly and act on confirmed problems",
          isCorrect: true,
        },
        { label: "C", text: "Spray every chemical available each week", isCorrect: false },
        { label: "D", text: "Wait until the whole orchard is destroyed", isCorrect: false },
      ],
    },
    {
      position: 4,
      prompt: "How does crop health link to market access?",
      options: [
        {
          label: "A",
          text: "Healthy fruit faces fewer rejects and builds buyer trust",
          isCorrect: true,
        },
        { label: "B", text: "Buyers never notice pest damage", isCorrect: false },
        { label: "C", text: "Diseased fruit always gets premium prices", isCorrect: false },
        { label: "D", text: "Crop health only matters after export", isCorrect: false },
      ],
    },
    {
      position: 5,
      prompt: "Which approach fits responsible pest management?",
      options: [
        { label: "A", text: "Spray first, identify later", isCorrect: false },
        {
          label: "B",
          text: "Identify the problem, then choose a necessary, approved response",
          isCorrect: true,
        },
        { label: "C", text: "Use double dose of every product", isCorrect: false },
        { label: "D", text: "Never remove infected plant parts", isCorrect: false },
      ],
    },
  ],
  6: [
    {
      position: 1,
      prompt: "Before harvesting after spraying, farmers should observe:",
      options: [
        { label: "A", text: "Waiting period", isCorrect: true },
        { label: "B", text: "Rainfall only", isCorrect: false },
        { label: "C", text: "Market day only", isCorrect: false },
        { label: "D", text: "Neighbor harvest timing only", isCorrect: false },
      ],
    },
    {
      position: 2,
      prompt: "Why wear protective gear when spraying?",
      options: [
        { label: "A", text: "To protect the sprayer's health and safety", isCorrect: true },
        { label: "B", text: "Protective gear is only for show", isCorrect: false },
        { label: "C", text: "It increases chemical strength", isCorrect: false },
        { label: "D", text: "Buyers require no PPE ever", isCorrect: false },
      ],
    },
    {
      position: 3,
      prompt: "Safe spraying means:",
      options: [
        {
          label: "A",
          text: "Using approved products at the correct rate and timing",
          isCorrect: true,
        },
        { label: "B", text: "Mixing leftover chemicals without labels", isCorrect: false },
        { label: "C", text: "Spraying into wind toward homes and water", isCorrect: false },
        { label: "D", text: "Harvesting the same morning you spray", isCorrect: false },
      ],
    },
    {
      position: 4,
      prompt: "What should be recorded after each spray?",
      options: [
        { label: "A", text: "Product, date, rate, and target problem", isCorrect: true },
        { label: "B", text: "Only the weather emoji", isCorrect: false },
        { label: "C", text: "Nothing — memory is enough", isCorrect: false },
        { label: "D", text: "Only the cost of fuel", isCorrect: false },
      ],
    },
    {
      position: 5,
      prompt: "Ignoring the pre-harvest interval after spraying can:",
      options: [
        { label: "A", text: "Improve taste immediately", isCorrect: false },
        {
          label: "B",
          text: "Risk rejects and unsafe residue levels for buyers",
          isCorrect: true,
        },
        { label: "C", text: "Never affect market access", isCorrect: false },
        { label: "D", text: "Guarantee higher farm-gate prices", isCorrect: false },
      ],
    },
  ],
  7: [
    {
      position: 1,
      prompt: "Which record is important?",
      options: [
        { label: "A", text: "Spray date only", isCorrect: false },
        { label: "B", text: "Harvest date only", isCorrect: false },
        { label: "C", text: "Both spray and harvest dates", isCorrect: true },
        { label: "D", text: "Neither — records slow the farm", isCorrect: false },
      ],
    },
    {
      position: 2,
      prompt: "Why keep farm records for avocado sales?",
      options: [
        { label: "A", text: "Traceability and learning what buyers accept", isCorrect: true },
        { label: "B", text: "Records never help pricing decisions", isCorrect: false },
        { label: "C", text: "Only exporters need any paperwork", isCorrect: false },
        { label: "D", text: "To hide rejects from brokers", isCorrect: false },
      ],
    },
    {
      position: 3,
      prompt: "A useful weekly record set includes:",
      options: [
        {
          label: "A",
          text: "Volumes harvested, grades, prices, sprays, and buyer feedback",
          isCorrect: true,
        },
        { label: "B", text: "Only family birthdays", isCorrect: false },
        { label: "C", text: "Only radio news headlines", isCorrect: false },
        { label: "D", text: "Only the number of crates without grades", isCorrect: false },
      ],
    },
    {
      position: 4,
      prompt: "Traceability helps when:",
      options: [
        {
          label: "A",
          text: "A buyer asks where a lot came from and how it was handled",
          isCorrect: true,
        },
        { label: "B", text: "You want to mix farms without labels", isCorrect: false },
        { label: "C", text: "You refuse all quality questions", isCorrect: false },
        { label: "D", text: "You never plan to sell again", isCorrect: false },
      ],
    },
    {
      position: 5,
      prompt: "Good record keeping supports farm business by:",
      options: [
        {
          label: "A",
          text: "Showing costs, incomes, and quality trends over time",
          isCorrect: true,
        },
        { label: "B", text: "Replacing the need to harvest mature fruit", isCorrect: false },
        { label: "C", text: "Guaranteeing rain next season", isCorrect: false },
        { label: "D", text: "Removing all buyer standards", isCorrect: false },
      ],
    },
  ],
  8: [
    {
      position: 1,
      prompt: "Better quality avocados usually receive:",
      options: [
        { label: "A", text: "Higher prices", isCorrect: true },
        { label: "B", text: "Lower prices", isCorrect: false },
        { label: "C", text: "No difference", isCorrect: false },
        { label: "D", text: "Automatic free transport only", isCorrect: false },
      ],
    },
    {
      position: 2,
      prompt: "What improves market access for smallholders?",
      options: [
        {
          label: "A",
          text: "Consistent quality, reliable volumes, and trusted relationships",
          isCorrect: true,
        },
        { label: "B", text: "Selling damaged fruit quietly", isCorrect: false },
        { label: "C", text: "Never talking to aggregators", isCorrect: false },
        { label: "D", text: "Ignoring season windows", isCorrect: false },
      ],
    },
    {
      position: 3,
      prompt: "Before accepting a price, farmers should:",
      options: [
        { label: "A", text: "Understand grade, weight basis, and any deductions", isCorrect: true },
        { label: "B", text: "Agree without asking questions", isCorrect: false },
        { label: "C", text: "Always take the first offer silently", isCorrect: false },
        { label: "D", text: "Mix grades to confuse the buyer", isCorrect: false },
      ],
    },
    {
      position: 4,
      prompt: "Why compare prices across buyers carefully?",
      options: [
        {
          label: "A",
          text: "Net returns depend on price, rejects, and weighing practices",
          isCorrect: true,
        },
        { label: "B", text: "The highest quoted price is always the best deal", isCorrect: false },
        { label: "C", text: "Price never changes with quality", isCorrect: false },
        { label: "D", text: "Only exporters care about net returns", isCorrect: false },
      ],
    },
    {
      position: 5,
      prompt: "A practical pricing strategy is to:",
      options: [
        {
          label: "A",
          text: "Deliver sorted, graded lots that match buyer demand",
          isCorrect: true,
        },
        { label: "B", text: "Flood the market with unsorted fruit", isCorrect: false },
        { label: "C", text: "Refuse all feedback on rejects", isCorrect: false },
        { label: "D", text: "Harvest immature fruit to beat others", isCorrect: false },
      ],
    },
  ],
  9: [
    {
      position: 1,
      prompt: "Selling by kilograms is more:",
      options: [
        { label: "A", text: "Transparent", isCorrect: true },
        { label: "B", text: "Confusing", isCorrect: false },
        { label: "C", text: "Risky", isCorrect: false },
        { label: "D", text: "Illegal for avocados", isCorrect: false },
      ],
    },
    {
      position: 2,
      prompt: "Why watch weighing carefully at sale?",
      options: [
        { label: "A", text: "Fair weighing protects farmer income and trust", isCorrect: true },
        { label: "B", text: "Weight never affects payment", isCorrect: false },
        { label: "C", text: "Only buyers need to see the scale", isCorrect: false },
        { label: "D", text: "Transparency reduces prices always", isCorrect: false },
      ],
    },
    {
      position: 3,
      prompt: "Clear communication with buyers should cover:",
      options: [
        {
          label: "A",
          text: "Grades, volumes, timing, price basis, and reject reasons",
          isCorrect: true,
        },
        { label: "B", text: "Only greetings with no numbers", isCorrect: false },
        { label: "C", text: "Secrets about mixed damaged fruit", isCorrect: false },
        { label: "D", text: "Never discussing quality issues", isCorrect: false },
      ],
    },
    {
      position: 4,
      prompt: "Transparency in the value chain helps:",
      options: [
        { label: "A", text: "Build long-term trust and fewer disputes", isCorrect: true },
        { label: "B", text: "Hide losses from aggregators", isCorrect: false },
        { label: "C", text: "Eliminate the need for quality fruit", isCorrect: false },
        { label: "D", text: "Guarantee rain and high yields", isCorrect: false },
      ],
    },
    {
      position: 5,
      prompt: "If a buyer rejects fruit, a good response is to:",
      options: [
        {
          label: "A",
          text: "Ask why, record the reason, and improve harvest or handling",
          isCorrect: true,
        },
        { label: "B", text: "Argue without learning", isCorrect: false },
        { label: "C", text: "Send the same defects next week", isCorrect: false },
        { label: "D", text: "Stop all record keeping", isCorrect: false },
      ],
    },
  ],
  10: [
    {
      position: 1,
      prompt: "Good farmers should:",
      options: [
        { label: "A", text: "Spend all earnings", isCorrect: false },
        { label: "B", text: "Save and reinvest", isCorrect: true },
        { label: "C", text: "Ignore records", isCorrect: false },
        { label: "D", text: "Never plan for inputs", isCorrect: false },
      ],
    },
    {
      position: 2,
      prompt: "Why track farm costs and income?",
      options: [
        { label: "A", text: "To know if the avocado enterprise is profitable", isCorrect: true },
        { label: "B", text: "Money tracking never helps decisions", isCorrect: false },
        { label: "C", text: "Only banks need farm numbers", isCorrect: false },
        { label: "D", text: "To avoid paying for labor forever", isCorrect: false },
      ],
    },
    {
      position: 3,
      prompt: "A simple farm business habit is to:",
      options: [
        {
          label: "A",
          text: "Plan inputs, record sales, and review profit after each season",
          isCorrect: true,
        },
        { label: "B", text: "Guess prices without notes", isCorrect: false },
        { label: "C", text: "Spend harvest cash before counting crates", isCorrect: false },
        { label: "D", text: "Ignore all buyer payment delays", isCorrect: false },
      ],
    },
    {
      position: 4,
      prompt: "Reinvesting part of avocado income can help:",
      options: [
        {
          label: "A",
          text: "Fund tools, inputs, and quality improvements for the next season",
          isCorrect: true,
        },
        { label: "B", text: "Guarantee no pests forever", isCorrect: false },
        { label: "C", text: "Replace the need for mature harvest", isCorrect: false },
        { label: "D", text: "Remove all market standards", isCorrect: false },
      ],
    },
    {
      position: 5,
      prompt: "Financial management and quality farming together aim to:",
      options: [
        {
          label: "A",
          text: "Sell better, lose less, and grow a sustainable avocado business",
          isCorrect: true,
        },
        { label: "B", text: "Maximize volume of immature fruit", isCorrect: false },
        { label: "C", text: "Avoid all buyer relationships", isCorrect: false },
        { label: "D", text: "Stop recording spray and harvest dates", isCorrect: false },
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
