import { memo } from "react";
import { Activity, Layers } from "lucide-react";
import { icons } from "../lib/journal";

export const BrandMark = memo(function BrandMark() {
  return (
    <span className="brand-lockup">
      <span className="brand-emblem" aria-hidden="true">
        <Activity size={20} strokeWidth={2.4} />
      </span>
      <span className="brand-word">LifeLog</span>
    </span>
  );
});

export const KindIcon = memo(function KindIcon({ index }: { index: number }) {
  const Icon = icons[index] || Layers;
  return <Icon className="kind-glyph" />;
});
