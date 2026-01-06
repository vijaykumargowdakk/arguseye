import { CheckCircle2, AlertTriangle, XCircle, Loader2, MapPin, Building2 } from 'lucide-react';
import { SupplierWithRisk } from '@/types/supplier';
import { cn } from '@/lib/utils';

interface SupplierCardProps {
  supplier: SupplierWithRisk;
  isSelected: boolean;
  isAnalyzing?: boolean;
  onClick: () => void;
}

function getRiskStyles(supplier: SupplierWithRisk) {
  if (supplier.analysisStatus === 'analyzing') {
    return {
      icon: Loader2,
      iconClass: 'text-accent animate-spin',
      badgeClass: 'bg-accent/20 text-accent border-accent/30',
      label: 'Analyzing...',
      cardGlow: ''
    };
  }
  
  if (supplier.analysisStatus === 'error') {
    return {
      icon: XCircle,
      iconClass: 'text-destructive',
      badgeClass: 'bg-destructive/20 text-destructive border-destructive/30',
      label: 'Error',
      cardGlow: ''
    };
  }
  
  if (supplier.analysisStatus === 'complete' && supplier.riskAnalysis) {
    const { risk_level, risk_detected } = supplier.riskAnalysis;
    
    if (!risk_detected || risk_level === 'Low') {
      return {
        icon: CheckCircle2,
        iconClass: 'text-primary',
        badgeClass: 'bg-primary/20 text-primary border-primary/30',
        label: 'Secure',
        cardGlow: ''
      };
    }
    
    if (risk_level === 'Critical' || risk_level === 'High') {
      return {
        icon: XCircle,
        iconClass: 'text-destructive risk-pulse-critical',
        badgeClass: 'bg-destructive/20 text-destructive border-destructive/30',
        label: risk_level,
        cardGlow: 'glow-critical'
      };
    }
    
    return {
      icon: AlertTriangle,
      iconClass: 'text-accent',
      badgeClass: 'bg-accent/20 text-accent border-accent/30',
      label: risk_level,
      cardGlow: 'glow-accent'
    };
  }
  
  // Pending state
  return {
    icon: CheckCircle2,
    iconClass: 'text-muted-foreground',
    badgeClass: 'bg-muted text-muted-foreground border-border',
    label: 'Pending',
    cardGlow: ''
  };
}

function getCriticalityColor(criticality: string) {
  switch (criticality) {
    case 'Critical':
      return 'text-destructive';
    case 'High':
      return 'text-accent';
    case 'Medium':
      return 'text-primary';
    default:
      return 'text-muted-foreground';
  }
}

export function SupplierCard({ supplier, isSelected, isAnalyzing, onClick }: SupplierCardProps) {
  const styles = getRiskStyles(supplier);
  const StatusIcon = styles.icon;
  
  return (
    <div
      onClick={onClick}
      className={cn(
        'p-3 rounded-lg border cursor-pointer transition-all duration-200',
        'hover:bg-secondary/50 shadow-sm',
        isSelected 
          ? 'bg-secondary border-primary/50 ring-1 ring-primary/30' 
          : 'bg-card border-border',
        isAnalyzing && 'ring-2 ring-amber-500/50 border-amber-500 bg-amber-500/5 animate-pulse',
        styles.cardGlow
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <StatusIcon className={cn('w-4 h-4 shrink-0', styles.iconClass)} />
            <h3 className="font-medium text-sm truncate">{supplier.supplierName}</h3>
          </div>
          
          <div className="mt-1.5 flex items-center gap-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <MapPin className="w-3 h-3" />
              {supplier.city}, {supplier.country}
            </span>
          </div>
          
          <div className="mt-2 flex items-center gap-2">
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              <Building2 className="w-3 h-3" />
              {supplier.category}
            </span>
            <span className={cn('text-xs font-medium', getCriticalityColor(supplier.criticality))}>
              • {supplier.criticality}
            </span>
          </div>
        </div>
        
        <span className={cn(
          'text-[10px] px-2 py-0.5 rounded-full border shrink-0',
          styles.badgeClass
        )}>
          {styles.label}
        </span>
      </div>
      
      {supplier.analysisStatus === 'complete' && supplier.riskAnalysis?.summary && (
        <p className="mt-2 text-xs text-muted-foreground line-clamp-2 border-t border-border/50 pt-2">
          {supplier.riskAnalysis.summary}
        </p>
      )}
    </div>
  );
}
