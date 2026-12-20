import { Monitor, Moon, Sun } from "lucide-react";
import { type ThemeMode, useTheme } from "../../context/ThemeProvider";
import { Button } from "../ui/Button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/DropdownMenu";

const THEME_LABELS: Record<ThemeMode, string> = {
  light: "Light",
  dark: "Dark",
  system: "System",
};

export function ThemeToggle() {
  const { mode, resolvedTheme, setMode } = useTheme();

  const ActiveIcon = mode === "system" ? Monitor : resolvedTheme === "dark" ? Moon : Sun;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          aria-label={`Theme: ${THEME_LABELS[mode]}`}
          className="min-h-10 gap-2 px-2.5 text-ink-muted hover:text-ink"
        >
          <ActiveIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline text-xs font-medium">{THEME_LABELS[mode]}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuLabel>Appearance</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup
          value={mode}
          onValueChange={(value) => {
            if (value === "light" || value === "dark" || value === "system") {
              setMode(value);
            }
          }}
        >
          <DropdownMenuRadioItem value="light">
            <Sun className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
            <span>Light</span>
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="dark">
            <Moon className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
            <span>Dark</span>
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="system">
            <Monitor className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
            <span>System</span>
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
