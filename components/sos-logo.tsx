import { Building2 } from "lucide-react"
import { cn } from "@/lib/utils"

interface SOSLogoProps {
  variant?: "full" | "icon"
  size?: "sm" | "md" | "lg"
  className?: string
}

export function SOSLogo({ variant = "full", size = "md", className }: SOSLogoProps) {
  const sizeClasses = {
    sm: "w-8 h-8",
    md: "w-12 h-12",
    lg: "w-16 h-16",
  }

  const textSizeClasses = {
    sm: "text-xl",
    md: "text-2xl",
    lg: "text-3xl",
  }

  if (variant === "icon") {
    return (
      <div
        className={cn(
          "rounded-lg bg-white/10 backdrop-blur-sm p-2 flex items-center justify-center",
          className
        )}
      >
        <Building2 className={cn("text-white", sizeClasses[size])} />
      </div>
    )
  }

  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div className="rounded-lg bg-white/10 backdrop-blur-sm p-2 flex items-center justify-center">
        <Building2 className={cn("text-white", sizeClasses[size])} />
      </div>
      <div>
        <h1 className={cn("font-bold text-white leading-none", textSizeClasses[size])}>
          ShareOfficeSpace
        </h1>
        <p className="text-xs text-blue-100 mt-1">Office Sharing Platform</p>
      </div>
    </div>
  )
}
