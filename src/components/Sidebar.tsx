import { Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { SupplierCard } from './SupplierCard';
import { SupplierWithRisk } from '@/types/supplier';
import { useState, useMemo } from 'react';

interface SidebarProps {
  suppliers: SupplierWithRisk[];
  selectedSupplierId: number | null;
  currentlyAnalyzingId: number | null;
  onSupplierSelect: (supplier: SupplierWithRisk) => void;
  uploadProgress: { current: number; total: number } | null;
  analysisProgress: { current: number; total: number } | null;
}

export function Sidebar({ 
  suppliers, 
  selectedSupplierId, 
  currentlyAnalyzingId,
  onSupplierSelect,
  uploadProgress,
  analysisProgress
}: SidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  
  const filteredSuppliers = useMemo(() => {
    if (!searchQuery.trim()) return suppliers;
    
    const query = searchQuery.toLowerCase();
    return suppliers.filter(s => 
      s.supplierName.toLowerCase().includes(query) ||
      s.city.toLowerCase().includes(query) ||
      s.country.toLowerCase().includes(query) ||
      s.category.toLowerCase().includes(query)
    );
  }, [suppliers, searchQuery]);
  
  const stats = useMemo(() => {
    const complete = suppliers.filter(s => s.analysisStatus === 'complete');
    const critical = complete.filter(s => 
      s.riskAnalysis?.risk_level === 'Critical' || s.riskAnalysis?.risk_level === 'High'
    );
    const secure = complete.filter(s => 
      !s.riskAnalysis?.risk_detected || s.riskAnalysis?.risk_level === 'Low'
    );
    
    return { total: suppliers.length, critical: critical.length, secure: secure.length };
  }, [suppliers]);

  return (
    <aside className="w-80 lg:w-96 bg-sidebar border-r border-sidebar-border flex flex-col shrink-0 shadow-sm">
      {/* Header */}
      <div className="p-4 border-b border-sidebar-border">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="https://arguseye.vijaykumarkk.in/"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 bg-sidebar-accent border-sidebar-border"
          />
        </div>
        
        {/* Stats */}
        <div className="flex items-center gap-4 mt-3 text-xs">
          <span className="text-muted-foreground">
            <span className="text-foreground font-medium">{stats.total}</span> suppliers
          </span>
          <span className="text-primary">
            <span className="font-medium">{stats.secure}</span> secure
          </span>
          {stats.critical > 0 && (
            <span className="text-destructive">
              <span className="font-medium">{stats.critical}</span> at risk
            </span>
          )}
        </div>
      </div>
      
      {/* Progress indicators */}
      {(uploadProgress || analysisProgress) && (
        <div className="px-4 py-2 bg-secondary/50 border-b border-sidebar-border">
          {uploadProgress && (
            <div className="flex items-center gap-2 text-xs">
              <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                <div 
                  className="h-full bg-primary transition-all duration-300"
                  style={{ width: `${(uploadProgress.current / uploadProgress.total) * 100}%` }}
                />
              </div>
              <span className="text-muted-foreground shrink-0">
                Locating {uploadProgress.current}/{uploadProgress.total}
              </span>
            </div>
          )}
          {analysisProgress && (
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs">
                <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-accent transition-all duration-300"
                    style={{ width: `${(analysisProgress.current / analysisProgress.total) * 100}%` }}
                  />
                </div>
                <span className="text-muted-foreground shrink-0">
                  {analysisProgress.current}/{analysisProgress.total}
                </span>
              </div>
              {currentlyAnalyzingId && (
                <div className="flex items-center gap-2 text-xs animate-pulse">
                  <div className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
                  <span className="text-amber-500 font-medium truncate">
                    Scanning: {suppliers.find(s => s.id === currentlyAnalyzingId)?.supplierName}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      )}
      
      {/* Supplier List */}
      <ScrollArea className="flex-1">
        <div className="p-3 space-y-2">
          {filteredSuppliers.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground text-sm">
              {searchQuery ? 'No suppliers match your search' : 'No suppliers loaded'}
            </div>
          ) : (
            filteredSuppliers.map(supplier => (
              <SupplierCard
                key={supplier.id}
                supplier={supplier}
                isSelected={selectedSupplierId === supplier.id}
                isAnalyzing={currentlyAnalyzingId === supplier.id}
                onClick={() => onSupplierSelect(supplier)}
              />
            ))
          )}
        </div>
      </ScrollArea>
    </aside>
  );
}
