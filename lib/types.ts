export const fields = ["Physics", "Math", "Astronomy", "MatSci"] as const;

export type Field = (typeof fields)[number];
export type Filter = Field | "All";

type SlideType = "hook" | "context" | "idea" | "method" | "theorem" | "evidence" | "result" | "takeaway";

export type Slide<T extends SlideType = SlideType> = {
  type: T;
  heading: string;
  body: string;
  latex?: string;
  sourceLabel: string;
};

export type Slides = readonly [
  Slide<"hook">,
  Slide<"context">,
  Slide<"idea">,
  Slide<"method">,
  Slide<"theorem" | "evidence">,
  Slide<"result">,
  Slide<"takeaway">,
];

export type DemoPaper = {
  id: `demo-${string}`;
  source: "demo-full-text" | "demo-abstract";
  field: Field;
  category: string;
  title: string;
  authors: readonly string[];
  date: string;
  readMinutes: number;
  slides: Slides;
};
