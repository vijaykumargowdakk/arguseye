import { Shield, Upload, Settings, Radio, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface TopBarProps {
  onUploadClick: () => void;
  onSettingsClick: () => void;
  onAnalyzeClick: () => void;
  isAnalyzing: boolean;
  hasApiKey: boolean;
  supplierCount: number;
}

export function TopBar({ 
  onUploadClick, 
  onSettingsClick, 
  onAnalyzeClick, 
  isAnalyzing, 
  hasApiKey,
  supplierCount 
}: TopBarProps) {
  return (
    <header className="h-14 bg-topbar border-b border-topbar-border flex items-center justify-between px-4 shrink-0">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2">
          <div className="w-9 h-9 rounded-lg bg-primary/10 flex items-center justify-center glow-primary">
            <Shield className="w-5 h-5 text-primary" />
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-bold tracking-wide text-gradient-primary">SENTINEL</span>
            <span className="text-[10px] text-muted-foreground -mt-0.5">GlobalFoundries Watchtower</span>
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
        
        <Button 
          variant="default" 
          size="sm" 
          onClick={onAnalyzeClick}
          disabled={!hasApiKey || isAnalyzing}
          className="gap-2"
        >
          <RefreshCw className={`w-4 h-4 ${isAnalyzing ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">{isAnalyzing ? 'Analyzing...' : 'Analyze All'}</span>
        </Button>
        
        <Button 
          variant="ghost" 
          size="icon"
          onClick={onSettingsClick}
          className="w-9 h-9"
        >
          <Settings className="w-4 h-4" />
        </Button>
      </div>
    </header>
  );
}
