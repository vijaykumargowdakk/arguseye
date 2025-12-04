import { AlertTriangle, Shield, ExternalLink, Bot, Zap } from 'lucide-react';
import { SupplierWithRisk } from '@/types/supplier';
import { Badge } from '@/components/ui/badge';

interface RiskPopupProps {
  supplier: SupplierWithRisk;
}

export function RiskPopup({ supplier }: RiskPopupProps) {
  const { riskAnalysis, analysisStatus } = supplier;
  
  const getRiskBadgeStyle = () => {
    if (!riskAnalysis) return 'bg-muted text-muted-foreground';
    
    switch (riskAnalysis.risk_level) {
      case 'Critical':
        return 'bg-risk-critical text-destructive-foreground';
      case 'High':
        return 'bg-risk-high text-accent-foreground';
      case 'Medium':
        return 'bg-risk-medium text-accent-foreground';
      case 'Low':
        return 'bg-risk-low text-primary-foreground';
      default:
        return 'bg-muted text-muted-foreground';
    }
  };

  const getCriticalityColor = () => {
    switch (supplier.criticality) {
      case 'Critical': return 'text-risk-critical';
      case 'High': return 'text-risk-high';
      case 'Medium': return 'text-risk-medium';
      case 'Low': return 'text-muted-foreground';
      default: return 'text-muted-foreground';
    }
  };

  return (
    <div className="min-w-[350px] max-w-[400px] p-4 space-y-3">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold text-foreground truncate">{supplier.supplierName}</h3>
          <p className="text-xs text-muted-foreground">{supplier.city}, {supplier.country}</p>
          <div className="flex items-center gap-2 mt-1 text-xs">
            <span className="text-muted-foreground">{supplier.category}</span>
            <span className={`font-medium ${getCriticalityColor()}`}>{supplier.criticality}</span>
          </div>
        </div>
        
        {analysisStatus === 'complete' && riskAnalysis && (
          <Badge className={`${getRiskBadgeStyle()} shrink-0 gap-1`}>
            {(riskAnalysis.risk_level === 'Critical' || riskAnalysis.risk_level === 'High') && (
              <AlertTriangle className="w-3 h-3" />
            )}
            {riskAnalysis.risk_level === 'Low' && (
              <Shield className="w-3 h-3" />
            )}
            {riskAnalysis.risk_level}
          </Badge>
        )}
        
        {analysisStatus === 'analyzing' && (
          <Badge className="bg-risk-analyzing text-accent-foreground animate-pulse">
            Analyzing...
          </Badge>
        )}
        
        {analysisStatus === 'pending' && (
          <Badge variant="outline">Pending</Badge>
        )}
      </div>

      {/* Analysis Content */}
      {analysisStatus === 'complete' && riskAnalysis && (
        <div className="space-y-3 border-t border-border pt-3">
          {/* AI Analysis Summary */}
          <div className="bg-muted/50 rounded-lg p-3">
            <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground mb-1.5">
              <Bot className="w-3.5 h-3.5" />
              AI Analysis
            </div>
            <p className="text-sm text-foreground">{riskAnalysis.summary}</p>
          </div>

          {/* Key Risk Factors */}
          {riskAnalysis.key_risk_factors && riskAnalysis.key_risk_factors.length > 0 && (
            <div>
              <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground mb-1.5">
                <Zap className="w-3.5 h-3.5" />
                Key Factors
              </div>
              <div className="flex flex-wrap gap-1">
                {riskAnalysis.key_risk_factors.map((factor, i) => (
                  <span 
                    key={i}
                    className="text-xs bg-secondary px-2 py-0.5 rounded-full text-secondary-foreground"
                  >
                    #{factor}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Recommendation */}
          <div className="bg-primary/10 border border-primary/20 rounded-lg p-3">
            <div className="flex items-center gap-1.5 text-xs font-medium text-primary mb-1.5">
              <Shield className="w-3.5 h-3.5" />
              Recommendation
            </div>
            <p className="text-sm text-foreground">{riskAnalysis.action_recommendation}</p>
          </div>

          {/* Source Intel */}
          {riskAnalysis.sources && riskAnalysis.sources.length > 0 ? (
            <div>
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-2">
                Source Intel
              </p>
              <div className="space-y-1.5">
                {riskAnalysis.sources.slice(0, 3).map((source, i) => (
                  <a
                    key={i}
                    href={source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-start gap-2 text-xs group hover:bg-muted/50 rounded p-1.5 -mx-1.5 transition-colors"
                  >
                    <ExternalLink className="w-3 h-3 mt-0.5 shrink-0 text-muted-foreground group-hover:text-primary" />
                    <div className="flex-1 min-w-0">
                      <p className="text-foreground truncate group-hover:text-primary transition-colors">
                        {source.title}
                      </p>
                      <p className="text-muted-foreground text-[10px]">
                        {source.source_name}
                      </p>
                    </div>
                  </a>
                ))}
              </div>
            </div>
          ) : (
            riskAnalysis.risk_level === 'Low' && (
              <div className="flex items-center gap-2 text-xs text-risk-secure">
                <Shield className="w-4 h-4" />
                <span>No active threats detected in local news.</span>
              </div>
            )
          )}
        </div>
      )}

      {analysisStatus === 'analyzing' && (
        <div className="text-sm text-muted-foreground animate-pulse">
          Fetching news and analyzing risks...
        </div>
      )}

      {analysisStatus === 'pending' && (
        <div className="text-sm text-muted-foreground">
          Click "Analyze All" to run risk analysis for this supplier.
        </div>
      )}
    </div>
  );
}

export function createPopupContent(supplier: SupplierWithRisk): string {
  const { riskAnalysis, analysisStatus } = supplier;
  
  const criticalityColor: Record<string, string> = {
    'Critical': '#ef4444',
    'High': '#f59e0b',
    'Medium': '#22c55e',
    'Low': '#6b7280'
  };

  const riskColors: Record<string, string> = {
    'Critical': '#ef4444',
    'High': '#ef4444',
    'Medium': '#f59e0b',
    'Low': '#22c55e'
  };

  let riskHtml = '';
  
  if (analysisStatus === 'complete' && riskAnalysis) {
    const riskColor = riskColors[riskAnalysis.risk_level] || '#22c55e';
    const factorsHtml = riskAnalysis.key_risk_factors?.length 
      ? `<div style="margin-top: 8px; display: flex; flex-wrap: wrap; gap: 4px;">
          ${riskAnalysis.key_risk_factors.slice(0, 4).map(f => 
            `<span style="font-size: 10px; background: rgba(255,255,255,0.1); padding: 2px 6px; border-radius: 9999px;">#${f}</span>`
          ).join('')}
         </div>`
      : '';
    
    const sourcesHtml = riskAnalysis.sources?.length
      ? `<div style="margin-top: 10px; padding-top: 10px; border-top: 1px solid #333;">
          <p style="font-size: 9px; text-transform: uppercase; letter-spacing: 0.05em; color: #666; margin-bottom: 6px;">Source Intel</p>
          ${riskAnalysis.sources.slice(0, 2).map(s => 
            `<a href="${s.url}" target="_blank" rel="noopener noreferrer" style="display: block; font-size: 11px; color: #3b82f6; text-decoration: none; margin-bottom: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">↗ ${s.title}</a>`
          ).join('')}
         </div>`
      : (riskAnalysis.risk_level === 'Low' ? '<div style="font-size: 11px; color: #22c55e; margin-top: 8px;">✓ No active threats detected</div>' : '');
    
    riskHtml = `
      <div style="border-top: 1px solid #333; padding-top: 10px; margin-top: 10px;">
        <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 6px;">
          <span style="font-size: 12px; font-weight: 600; color: ${riskColor};">
            ${riskAnalysis.risk_detected ? '⚠️ ' + riskAnalysis.risk_level + ' Risk' : '✓ Secure'}
          </span>
          ${riskAnalysis.category !== 'None' ? `<span style="font-size: 10px; color: #888;">(${riskAnalysis.category})</span>` : ''}
        </div>
        <p style="font-size: 12px; color: #ccc; margin: 0 0 8px 0;">${riskAnalysis.summary}</p>
        <div style="background: rgba(34, 197, 94, 0.1); border: 1px solid rgba(34, 197, 94, 0.2); border-radius: 6px; padding: 8px; margin-top: 8px;">
          <p style="font-size: 10px; color: #22c55e; margin: 0 0 4px 0; font-weight: 500;">Recommendation</p>
          <p style="font-size: 11px; color: #fff; margin: 0;">${riskAnalysis.action_recommendation}</p>
        </div>
        ${factorsHtml}
        ${sourcesHtml}
      </div>
    `;
  } else if (analysisStatus === 'analyzing') {
    riskHtml = `<div style="font-size: 11px; color: #f59e0b; margin-top: 8px;">⏳ Analyzing risks...</div>`;
  } else {
    riskHtml = `<div style="font-size: 11px; color: #666; margin-top: 8px;">Click "Analyze All" to assess risks</div>`;
  }

  return `
    <div style="min-width: 280px; max-width: 350px; font-family: system-ui, sans-serif;">
      <h3 style="font-weight: 600; font-size: 14px; margin: 0 0 4px 0; color: #fff;">${supplier.supplierName}</h3>
      <p style="font-size: 12px; color: #888; margin: 0 0 8px 0;">${supplier.city}, ${supplier.country}</p>
      <div style="display: flex; align-items: center; gap: 10px; font-size: 12px;">
        <span style="color: #888;">${supplier.category}</span>
        <span style="font-weight: 500; color: ${criticalityColor[supplier.criticality] || '#6b7280'};">${supplier.criticality}</span>
      </div>
      ${riskHtml}
    </div>
  `;
}
