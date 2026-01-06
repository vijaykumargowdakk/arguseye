import { useState, useCallback } from 'react';
import { TopBar } from '@/components/TopBar';
import { Sidebar } from '@/components/Sidebar';
import { SupplierMap } from '@/components/SupplierMap';
import { UploadModal } from '@/components/UploadModal';
import { useSuppliers } from '@/hooks/useSuppliers';
import { useRiskAnalysis } from '@/hooks/useRiskAnalysis';
import { useApiKey } from '@/hooks/useApiKey';
import { SupplierWithRisk } from '@/types/supplier';
import { useToast } from '@/hooks/use-toast';
import { exportToCSV, exportToText } from '@/utils/exportData';
export default function Index() {
  const { toast } = useToast();
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [selectedSupplier, setSelectedSupplier] = useState<SupplierWithRisk | null>(null);
  
  const { apiKey } = useApiKey();
  const { 
    suppliers, 
    isLoading: isUploading, 
    uploadProgress, 
    parseCSV,
    updateSupplierRisk,
    setSupplierAnalyzing,
    setSupplierError
  } = useSuppliers();
  
  const { isAnalyzing, analysisProgress, currentlyAnalyzingId, analyzeAllSuppliers } = useRiskAnalysis();

  const handleSupplierSelect = useCallback((supplier: SupplierWithRisk) => {
    setSelectedSupplier(prev => prev?.id === supplier.id ? null : supplier);
  }, []);

  const handleAnalyzeAll = useCallback(async () => {
    toast({
      title: 'Starting Analysis',
      description: `Analyzing ${suppliers.length} suppliers for supply chain risks...`,
    });

    await analyzeAllSuppliers(
      suppliers,
      apiKey,
      setSupplierAnalyzing,
      updateSupplierRisk,
      setSupplierError
    );

    const riskCount = suppliers.filter(s => 
      s.riskAnalysis?.risk_detected && 
      (s.riskAnalysis.risk_level === 'High' || s.riskAnalysis.risk_level === 'Critical')
    ).length;

    toast({
      title: 'Analysis Complete',
      description: riskCount > 0 
        ? `Found ${riskCount} suppliers with elevated risk levels.`
        : 'No significant risks detected across your supply chain.',
    });
  }, [apiKey, suppliers, analyzeAllSuppliers, setSupplierAnalyzing, updateSupplierRisk, setSupplierError, toast]);

  const handleFileUpload = useCallback(async (file: File) => {
    await parseCSV(file);
    toast({
      title: 'Upload Complete',
      description: 'Supplier data has been loaded successfully.',
    });
  }, [parseCSV, toast]);

  return (
    <div className="h-screen flex flex-col bg-background overflow-hidden">
      <TopBar
        onUploadClick={() => setIsUploadOpen(true)}
        onAnalyzeClick={handleAnalyzeAll}
        onExportCSV={() => exportToCSV(suppliers)}
        onExportText={() => exportToText(suppliers)}
        isAnalyzing={isAnalyzing}
        supplierCount={suppliers.length}
      />
      
      <div className="flex-1 flex overflow-hidden">
        <Sidebar
          suppliers={suppliers}
          selectedSupplierId={selectedSupplier?.id ?? null}
          currentlyAnalyzingId={currentlyAnalyzingId}
          onSupplierSelect={handleSupplierSelect}
          uploadProgress={uploadProgress}
          analysisProgress={analysisProgress}
        />
        
        <SupplierMap
          suppliers={suppliers}
          selectedSupplier={selectedSupplier}
          currentlyAnalyzingId={currentlyAnalyzingId}
          onMarkerClick={handleSupplierSelect}
        />
      </div>
      
      <UploadModal
        isOpen={isUploadOpen}
        onClose={() => setIsUploadOpen(false)}
        onFileSelect={handleFileUpload}
        isLoading={isUploading}
      />
    </div>
  );
}
