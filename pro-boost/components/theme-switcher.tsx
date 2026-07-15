"use client"

import { useState, useEffect } from "react"
import { useTheme } from "next-themes"
import { Sun, Moon, Monitor } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"
import { useLocale } from "@/hooks/use-locale"

interface ThemeSwitcherProps {
  layout?: "icon" | "inline"
}

export function ThemeSwitcher({ layout = "icon" }: ThemeSwitcherProps) {
  const { t } = useLocale()
  const themes = [
    { value: "light", label: t.theme.light, Icon: Sun },
    { value: "dark", label: t.theme.dark, Icon: Moon },
    { value: "system", label: t.theme.auto, Icon: Monitor },
  ] as const

  const [mounted, setMounted] = useState(false)
  const { theme, setTheme } = useTheme()

  useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted) {
    if (layout === "inline") {
      return <div className="flex gap-1 w-full h-11" />
    }
    return (
      <Button variant="outline" size="icon">
        <Sun className="h-[1.2rem] w-[1.2rem]" />
        <span className="sr-only">{t.theme.toggle}</span>
      </Button>
    )
  }

  if (layout === "inline") {
    return (
      <div className="flex gap-1 w-full bg-muted rounded-lg p-1">
        {themes.map(({ value, label, Icon }) => (
          <Button
            key={value}
            variant="ghost"
            onClick={() => setTheme(value)}
            className={cn(
              "flex-1 min-w-0 overflow-hidden rounded-md py-2 text-xs text-muted-foreground h-auto",
              theme === value && "bg-background shadow-sm text-foreground"
            )}
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span>{label}</span>
          </Button>
        ))}
      </div>
    )
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon">
          {theme === "light" && <Sun className="h-[1.2rem] w-[1.2rem]" />}
          {theme === "dark" && <Moon className="h-[1.2rem] w-[1.2rem]" />}
          {theme === "system" && <Monitor className="h-[1.2rem] w-[1.2rem]" />}
          <span className="sr-only">{t.theme.toggle}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {themes.map(({ value, label, Icon }) => (
          <DropdownMenuItem key={value} onClick={() => setTheme(value)}>
            <Icon className="mr-2 h-4 w-4" />
            <span>{label}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
