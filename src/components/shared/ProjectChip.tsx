import type { ProjectColor } from "@/types/task";

type ProjectChipProps = {
  name: string;
  color?: ProjectColor;
  hours?: string;
  selected?: boolean;
  onClick?: () => void;
  disabled?: boolean;
};

export function ProjectChip({
  name,
  color = "blue",
  hours,
  selected = false,
  onClick,
  disabled = false,
}: ProjectChipProps) {
  const isCustomColor = color.startsWith("#");
  const presetClasses = {
    blue: "border-blue-200 bg-blue-50 text-blue-700",
    orange: "border-orange-200 bg-orange-50 text-orange-700",
  };
  const presetDots = {
    blue: "bg-blue-600",
    orange: "bg-orange-600",
  };

  const isPreset = color in presetClasses;
  const chipClasses = isPreset ? presetClasses[color as keyof typeof presetClasses] : "border text-slate-700";
  const dotClasses = isPreset ? presetDots[color as keyof typeof presetDots] : "";

  const style = !isPreset && isCustomColor ? { borderColor: color, backgroundColor: `${color}1A`, color } : undefined;
  const dotStyle = !isPreset && isCustomColor ? { backgroundColor: color } : undefined;

  const className = `inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all duration-200 ${chipClasses} ${
    selected 
      ? "ring-2 ring-brand ring-offset-1 border-brand shadow-md scale-105 opacity-100" 
      : "opacity-40 grayscale hover:opacity-80 hover:grayscale-0"
  } ${onClick ? "cursor-pointer" : ""} ${
    disabled ? "cursor-not-allowed opacity-50" : ""
  }`;
  
  const content = (
    <>
      <span className={`h-2 w-2 rounded-full ${dotClasses}`} style={dotStyle} aria-hidden="true" />
      <span>{name}</span>
      {hours ? <span className="font-medium opacity-75">· {hours}</span> : null}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        className={className}
        style={style}
        onClick={onClick}
        disabled={disabled}
        aria-pressed={selected}
      >
        {content}
      </button>
    );
  }

  return <span className={className} style={style}>{content}</span>;
}
