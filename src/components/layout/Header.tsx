"use client";

import { Bell, Camera, CirclePlus, Code2, Landmark, List, Moon, Sun, Zap } from "lucide-react";
import { useCaucionesDialog } from "@/components/cauciones/CaucionesDialog";
import { SymbolSelector } from "@/components/chart/SymbolSelector";
import { TimeframeSelector } from "@/components/chart/TimeframeSelector";
import { IndicatorMenu } from "@/components/chart/IndicatorMenu";
import { ScaleModeMenu } from "@/components/chart/ScaleModeMenu";
import { Separator } from "@/components/ui/separator";
import { useChartStore } from "@/lib/store/chart-store";
import { useAlertsStore } from "@/lib/store/alerts-store";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface HeaderProps {
  onToggleWatchlist: () => void;
}

export function Header({ onToggleWatchlist }: HeaderProps) {
  const requestScreenshot = useChartStore((s) => s.requestScreenshot);
  const theme = useChartStore((s) => s.theme);
  const toggleTheme = useChartStore((s) => s.toggleTheme);
  const setAlertsOpen = useAlertsStore((s) => s.setDialogOpen);
  const pendingAlerts = useAlertsStore((s) => s.alerts.filter((a) => !a.triggeredAt).length);

  return (
    <header className="flex h-14 items-center justify-between gap-2 border-b border-tv-border bg-tv-panel px-3">
      <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div className="flex shrink-0 items-center gap-2 pr-2">
          <div className="flex h-8 w-8 items-center justify-center rounded bg-tv-blue/20">
            <Zap className="h-5 w-5 text-tv-blue" />
          </div>
          <span className="hidden text-base font-semibold text-tv-text sm:inline">
            TradingView <span className="text-tv-text-muted">Gratis</span>
          </span>
        </div>
        <Separator orientation="vertical" className="h-7 shrink-0 bg-tv-border" />
        <SymbolSelector />
        <Separator orientation="vertical" className="h-7 shrink-0 bg-tv-border" />
        <TimeframeSelector />
        <Separator orientation="vertical" className="mx-1 h-7 shrink-0 bg-tv-border" />
        <IndicatorMenu />
        <button
          onClick={() => useChartStore.getState().openCompareDialog()}
          title="Comparar con otro símbolo (líneas en % de cambio)"
          className="flex shrink-0 items-center gap-1.5 rounded px-2.5 py-1.5 text-sm text-tv-text hover:bg-tv-panel-hover"
        >
          <CirclePlus className="h-4 w-4" />
          <span>Comparar</span>
        </button>
        <ScaleModeMenu />
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <Tooltip>
          <TooltipTrigger
            onClick={onToggleWatchlist}
            aria-label="Watchlist"
            className="flex h-9 w-9 items-center justify-center rounded text-tv-text-muted transition-colors hover:bg-tv-panel-hover hover:text-tv-text md:hidden"
          >
            <List className="h-5 w-5" />
          </TooltipTrigger>
          <TooltipContent side="bottom" className="text-xs">
            Watchlist
          </TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger
            onClick={() => useCaucionesDialog.getState().setOpen(true)}
            aria-label="Cauciones"
            className="flex h-9 w-9 items-center justify-center rounded text-tv-text-muted transition-colors hover:bg-tv-panel-hover hover:text-tv-text"
          >
            <Landmark className="h-5 w-5" />
          </TooltipTrigger>
          <TooltipContent side="bottom" className="text-xs">
            Cauciones
          </TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger
            onClick={() => setAlertsOpen(true)}
            aria-label="Alertas de precio"
            className="relative flex h-9 w-9 items-center justify-center rounded text-tv-text-muted transition-colors hover:bg-tv-panel-hover hover:text-tv-text"
          >
            <Bell className="h-5 w-5" />
            {pendingAlerts > 0 && (
              <span className="absolute top-1 right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-tv-blue text-[9px] font-semibold text-white">
                {pendingAlerts}
              </span>
            )}
          </TooltipTrigger>
          <TooltipContent side="bottom" className="text-xs">
            Alertas de precio
          </TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Cambiar a tema claro" : "Cambiar a tema oscuro"}
            className="flex h-9 w-9 items-center justify-center rounded text-tv-text-muted transition-colors hover:bg-tv-panel-hover hover:text-tv-text"
          >
            {theme === "dark" ? (
              <Sun className="h-5 w-5" />
            ) : (
              <Moon className="h-5 w-5" />
            )}
          </TooltipTrigger>
          <TooltipContent side="bottom" className="text-xs">
            {theme === "dark" ? "Tema claro" : "Tema oscuro"}
          </TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger
            onClick={requestScreenshot}
            aria-label="Capturar imagen"
            className="flex h-9 w-9 items-center justify-center rounded text-tv-text-muted transition-colors hover:bg-tv-panel-hover hover:text-tv-text"
          >
            <Camera className="h-5 w-5" />
          </TooltipTrigger>
          <TooltipContent side="bottom" className="text-xs">
            Capturar imagen
          </TooltipContent>
        </Tooltip>
        <a
          href="https://github.com"
          target="_blank"
          rel="noopener noreferrer"
          className="hidden items-center gap-1.5 rounded px-2.5 py-1.5 text-sm text-tv-text-muted hover:bg-tv-panel-hover hover:text-tv-text lg:flex"
        >
          <Code2 className="h-4 w-4" />
          <span>Source</span>
        </a>
      </div>
    </header>
  );
}
