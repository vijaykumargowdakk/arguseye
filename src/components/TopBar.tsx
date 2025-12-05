import { Eye, Upload, Radio, RefreshCw, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ThemeToggle } from './ThemeToggle';

interface TopBarProps {
  onUploadClick: () => void;
  onAnalyzeClick: () => void;
  onExportCSV: () => void;
  onExportText: () => void;
  isAnalyzing: boolean;
  supplierCount: number;
}

export function TopBar({ 
  onUploadClick, 
  onAnalyzeClick,
  onExportCSV,
  onExportText,
  isAnalyzing, 
  supplierCount 
}: TopBarProps) {
  return (
    <header className="h-14 bg-topbar border-b border-topbar-border flex items-center justify-between px-4 shrink-0">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center glow-primary">
            <Eye className="w-5 h-5 text-primary" />
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-bold tracking-wide text-gradient-primary">ARGUS EYE</span>
            <span className="text-[10px] text-muted-foreground -mt-0.5">Supply Chain Risk Monitor</span>
          </div>
        </div>
        
        <div className="hidden sm:flex items-center gap-2 ml-6 text-xs text-muted-foreground">
          <Radio className="w-3 h-3 text-primary animate-pulse" />
          <span>{supplierCount} suppliers tracked</span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button 
          variant="outline" 
          size="sm" 
          onClick={onUploadClick}
          className="gap-2"
        >
          <Upload className="w-4 h-4" />
          <span className="hidden sm:inline">Upload CSV</span>
        </Button>
        
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button 
              variant="outline" 
              size="sm"
              className="gap-2"
              disabled={supplierCount === 0}
            >
              <Download className="w-4 h-4" />
              <span className="hidden sm:inline">Export</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="z-[9999] bg-popover">
            <DropdownMenuItem onClick={onExportCSV}>
              Export as CSV
            </DropdownMenuItem>
            <DropdownMenuItem onClick={onExportText}>
              Export as Text
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        
        <Button 
          variant="default" 
          size="sm" 
          onClick={onAnalyzeClick}
          disabled={isAnalyzing}
          className="gap-2"
        >
          <RefreshCw className={`w-4 h-4 ${isAnalyzing ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">{isAnalyzing ? 'Analyzing...' : 'Analyze All'}</span>
        </Button>
        
        <ThemeToggle />
      </div>
    </header>
  );
}
