import { cn } from "@/lib/utils";

interface BrandLogoProps {
  size?: "sm" | "md" | "lg";
  showLabel?: boolean;
  className?: string;
}

export function BrandLogo({
  size = "md",
  showLabel = false,
  className,
}: BrandLogoProps) {
  const sizeClass =
    size === "lg" ? "h-12 w-12" : size === "sm" ? "h-8 w-8" : "h-10 w-10";

  return (
    <div className={cn("inline-flex items-center gap-2.5", className)}>
      <div
        className={cn(
          "flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/15 bg-black p-1 shadow-sm",
          sizeClass
        )}
      >
        <img
          src="/logo.png"
          alt="Portal Logo"
          className="h-full w-full object-contain"
        />
      </div>
      {showLabel && (
        <div className="text-left leading-tight">
          <p className="text-sm font-semibold tracking-tight text-foreground">
            NIIT Exam
          </p>
          <p className="text-[11px] text-muted-foreground">Assessment</p>
        </div>
      )}
    </div>
  );
}
