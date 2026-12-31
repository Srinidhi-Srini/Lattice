"use client";

import { Atom, ChartNoAxesCombined, CircleDollarSign, Cpu, Dna, Grid2X2, Layers3, Sigma, Telescope, Zap } from "lucide-react";
import { demoFields, fields, type Filter } from "@/lib/types";

const filterIcons = {
  All: Grid2X2, Physics: Atom, Math: Sigma, Astronomy: Telescope, MatSci: Layers3,
  "Computer Science": Cpu, Economics: CircleDollarSign, "Electrical Engineering": Zap,
  "Quantitative Biology": Dna, "Quantitative Finance": CircleDollarSign, Statistics: ChartNoAxesCombined,
};

export function CategoryBar({ current, onChange, live = false }: { current: Filter; onChange: (field: Filter) => void; live?: boolean }) {
  const options = ["All", ...(live ? fields : demoFields)] as const;
  return (
    <div className="category-bar" role="group" aria-label="Filter by discipline">
      {options.map((field) => {
        const Icon = filterIcons[field];
        return (
          <button key={field} type="button" onClick={() => onChange(field)} aria-pressed={current === field}>
            <Icon size={15} strokeWidth={1.8} aria-hidden />
            {field}
          </button>
        );
      })}
    </div>
  );
}

export function FieldBadge({ field }: { field: Exclude<Filter, "All"> }) {
  const Icon = filterIcons[field];
  return <span className="field-badge"><Icon size={14} strokeWidth={1.8} aria-hidden />{field}</span>;
}
