"use client";

import { Atom, Grid2X2, Layers3, Sigma, Telescope } from "lucide-react";
import { fields, type Filter } from "@/lib/types";

const filterIcons = { All: Grid2X2, Physics: Atom, Math: Sigma, Astronomy: Telescope, MatSci: Layers3 };

export function CategoryBar({ current, onChange }: { current: Filter; onChange: (field: Filter) => void }) {
  return (
    <div className="category-bar" role="group" aria-label="Filter by discipline">
      {(["All", ...fields] as const).map((field) => {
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
