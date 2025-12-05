import { AlertTriangle, Shield, ExternalLink, Bot, Zap, FileSearch, ChevronDown, ChevronUp } from 'lucide-react';
import { SupplierWithRisk } from '@/types/supplier';
import { Badge } from '@/components/ui/badge';
import { useState } from 'react';

interface RiskPopupProps {
  supplier: SupplierWithRisk;
}

export function RiskPopup({ supplier }: RiskPopupProps) {
  const { riskAnalysis, analysisStatus, newsHeadlines } = supplier;
  const [showRawHeadlines, setShowRawHeadlines] = useState(false);
  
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
    <div className="min-w-[350px] max-w-[420px] p-4 space-y-3">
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

          {/* Evidence Chain - Scanned Articles Count */}
          <div className="bg-secondary/50 rounded-lg p-3">
            <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground mb-2">
              <FileSearch className="w-3.5 h-3.5" />
              Evidence Chain
            </div>
            <p className="text-xs text-muted-foreground mb-2">
              Analyzed <span className="font-semibold text-foreground">{riskAnalysis.scanned_article_count || newsHeadlines?.length || 0}</span> articles for this region
            </p>
            
            {/* Relevant Articles with Reasons */}
            {riskAnalysis.relevant_articles && riskAnalysis.relevant_articles.length > 0 && (
              <div className="space-y-2 mt-2">
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium">
                  Articles Detected:
                </p>
                {riskAnalysis.relevant_articles.slice(0, 3).map((article, i) => (
                  <div key={i} className="bg-background/50 rounded p-2 text-xs">
                    <p className="font-medium text-foreground truncate">{article.title}</p>
                    <p className="text-muted-foreground mt-0.5 text-[10px]">↳ {article.reason}</p>
                  </div>
                ))}
              </div>
            )}

            {/* Raw Headlines Toggle */}
            {newsHeadlines && newsHeadlines.length > 0 && (
              <div className="mt-3">
                <button
                  onClick={() => setShowRawHeadlines(!showRawHeadlines)}
                  className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-primary font-medium hover:text-primary/80 transition-colors"
                >
                  {showRawHeadlines ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                  View All Raw Headlines ({newsHeadlines.length})
                </button>
                
                {showRawHeadlines && (
                  <div className="mt-2 max-h-32 overflow-y-auto space-y-1 bg-background/50 rounded p-2">
                    {newsHeadlines.map((headline, i) => (
                      <p key={i} className="text-[10px] text-muted-foreground truncate">
                        [{i}] {headline}
                      </p>
                    ))}
                  </div>
                )}
              </div>
            )}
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
  const { riskAnalysis, analysisStatus, newsHeadlines } = supplier;
  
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
    const scannedCount = riskAnalysis.scanned_article_count || newsHeadlines?.length || 0;
    
    const factorsHtml = riskAnalysis.key_risk_factors?.length 
      ? `<div style="margin-top: 8px; display: flex; flex-wrap: wrap; gap: 4px;">
          ${riskAnalysis.key_risk_factors.slice(0, 4).map(f => 
            `<span style="font-size: 10px; background: var(--popup-tag-bg, rgba(0,0,0,0.1)); padding: 2px 6px; border-radius: 9999px;">#${f}</span>`
          ).join('')}
         </div>`
      : '';
    
    // Evidence section
    const relevantArticlesHtml = riskAnalysis.relevant_articles?.length
      ? `<div style="margin-top: 8px; padding: 8px; background: var(--popup-section-bg, rgba(0,0,0,0.05)); border-radius: 6px;">
          <p style="font-size: 9px; text-transform: uppercase; letter-spacing: 0.05em; color: var(--popup-muted); margin-bottom: 6px;">📊 Evidence Chain</p>
          <p style="font-size: 11px; color: var(--popup-muted); margin-bottom: 8px;">Analyzed <strong style="color: var(--popup-text);">${scannedCount}</strong> articles</p>
          ${riskAnalysis.relevant_articles.slice(0, 2).map(a => 
            `<div style="margin-bottom: 6px; padding: 6px; background: var(--popup-article-bg, rgba(0,0,0,0.1)); border-radius: 4px;">
              <p style="font-size: 11px; color: var(--popup-text); margin: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${a.title}</p>
              <p style="font-size: 10px; color: var(--popup-muted); margin: 2px 0 0 0;">↳ ${a.reason}</p>
            </div>`
          ).join('')}
         </div>`
      : `<p style="font-size: 11px; color: var(--popup-muted); margin-top: 8px;">📊 Analyzed ${scannedCount} articles for this region</p>`;
    
    const sourcesHtml = riskAnalysis.sources?.length
      ? `<div style="margin-top: 10px; padding-top: 10px; border-top: 1px solid var(--popup-border);">
          <p style="font-size: 9px; text-transform: uppercase; letter-spacing: 0.05em; color: var(--popup-muted); margin-bottom: 6px;">Source Intel</p>
          ${riskAnalysis.sources.slice(0, 2).map(s => 
            `<a href="${s.url}" target="_blank" rel="noopener noreferrer" style="display: block; font-size: 11px; color: #3b82f6; text-decoration: none; margin-bottom: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">↗ ${s.title}</a>`
          ).join('')}
         </div>`
      : (riskAnalysis.risk_level === 'Low' ? '<div style="font-size: 11px; color: #22c55e; margin-top: 8px;">✓ No active threats detected</div>' : '');
    
    riskHtml = `
      <div style="border-top: 1px solid var(--popup-border); padding-top: 10px; margin-top: 10px;">
        <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 6px;">
          <span style="font-size: 12px; font-weight: 600; color: ${riskColor};">
            ${riskAnalysis.risk_detected ? '⚠️ ' + riskAnalysis.risk_level + ' Risk' : '✓ Secure'}
          </span>
          ${riskAnalysis.category !== 'None' ? `<span style="font-size: 10px; color: var(--popup-muted);">(${riskAnalysis.category})</span>` : ''}
        </div>
        <p style="font-size: 12px; color: var(--popup-secondary); margin: 0 0 8px 0;">${riskAnalysis.summary}</p>
        ${relevantArticlesHtml}
        <div style="background: rgba(34, 197, 94, 0.1); border: 1px solid rgba(34, 197, 94, 0.2); border-radius: 6px; padding: 8px; margin-top: 8px;">
          <p style="font-size: 10px; color: #22c55e; margin: 0 0 4px 0; font-weight: 500;">Recommendation</p>
          <p style="font-size: 11px; color: var(--popup-text); margin: 0;">${riskAnalysis.action_recommendation}</p>
        </div>
        ${factorsHtml}
        ${sourcesHtml}
      </div>
    `;
  } else if (analysisStatus === 'analyzing') {
    riskHtml = `<div style="font-size: 11px; color: #f59e0b; margin-top: 8px;">⏳ Analyzing risks...</div>`;
  } else {
    riskHtml = `<div style="font-size: 11px; color: var(--popup-muted); margin-top: 8px;">Click "Analyze All" to assess risks</div>`;
  }

  return `
    <div style="min-width: 280px; max-width: 380px; font-family: system-ui, sans-serif;">
      <h3 style="font-weight: 600; font-size: 14px; margin: 0 0 4px 0; color: var(--popup-text);">${supplier.supplierName}</h3>
      <p style="font-size: 12px; color: var(--popup-muted); margin: 0 0 8px 0;">${supplier.city}, ${supplier.country}</p>
      <div style="display: flex; align-items: center; gap: 10px; font-size: 12px;">
        <span style="color: var(--popup-muted);">${supplier.category}</span>
        <span style="font-weight: 500; color: ${criticalityColor[supplier.criticality] || '#6b7280'};">${supplier.criticality}</span>
      </div>
      ${riskHtml}
    </div>
  `;
}