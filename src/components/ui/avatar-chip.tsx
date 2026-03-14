import * as Avatar from "@radix-ui/react-avatar";
import { UserCircle2 } from "lucide-react";
import { cn } from "../../lib/cn";

export function AvatarChip({
  src,
  label,
  size = "md",
}: {
  src?: string | null;
  label: string;
  size?: "sm" | "md" | "lg";
}) {
  const dimension = size === "sm" ? "h-10 w-10" : size === "lg" ? "h-20 w-20" : "h-14 w-14";
  const fallbackClass = size === "lg" ? "text-3xl" : "text-xl";

  return (
    <Avatar.Root
      className={cn(
        "inline-flex items-center justify-center overflow-hidden rounded-full border border-white/10 bg-white/5 shadow-soft",
        dimension,
      )}
    >
      {src ? <Avatar.Image src={src} alt={label} className="h-full w-full object-cover" /> : null}
      <Avatar.Fallback className={cn("flex h-full w-full items-center justify-center text-forge-300", fallbackClass)}>
        <UserCircle2 />
      </Avatar.Fallback>
    </Avatar.Root>
  );
}

