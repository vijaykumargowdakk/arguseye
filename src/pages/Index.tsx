import { useState, useCallback } from 'react';
import { TopBar } from '@/components/TopBar';
import { Sidebar } from '@/components/Sidebar';
import { SupplierMap } from '@/components/SupplierMap';
import { SettingsModal } from '@/components/SettingsModal';
import { UploadModal } from '@/components/UploadModal';
import { useSuppliers } from '@/hooks/useSuppliers';
import { useRiskAnalysis } from '@/hooks/useRiskAnalysis';
import { useApiKey } from '@/hooks/useApiKey';
import { SupplierWithRisk } from '@/types/supplier';
import { useToast } from '@/hooks/use-toast';
import { Helmet } from 'react-helmet-async';

export default function Index() {
  const { toast } = useToast();
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [selectedSupplier, setSelectedSupplier] = useState<SupplierWithRisk | null>(null);
  
  const { apiKey, setApiKey, hasApiKey } = useApiKey();
  const { 
    suppliers, 
    isLoading: isUploading, 
    uploadProgress, 
    parseCSV,
    updateSupplierRisk,
    setSupplierAnalyzing,
    setSupplierError
  } = useSuppliers();
  
  const { isAnalyzing, analysisProgress, analyzeAllSuppliers } = useRiskAnalysis();

  const handleSupplierSelect = useCallback((supplier: SupplierWithRisk) => {
    setSelectedSupplier(prev => prev?.id === supplier.id ? null : supplier);
  }, []);

  const handleAnalyzeAll = useCallback(async () => {
    if (!hasApiKey) {
      setIsSettingsOpen(true);
      toast({
        title: 'API Key Required',
        description: 'Please enter your Gemini API key to analyze suppliers.',
        variant: 'destructive'
      });
      return;
    }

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
  }, [hasApiKey, apiKey, suppliers, analyzeAllSuppliers, setSupplierAnalyzing, updateSupplierRisk, setSupplierError, toast]);

  const handleFileUpload = useCallback(async (file: File) => {
    await parseCSV(file);
    toast({
      title: 'Upload Complete',
      description: 'Supplier data has been loaded successfully.',
    });
  }, [parseCSV, toast]);

  return (
    <>
      <Helmet>
        <title>SENTINEL - Supply Chain Risk Dashboard | GlobalFoundries</title>
        <meta name="description" content="Real-time supply chain risk monitoring and analysis for the semiconductor industry. Track supplier risks with AI-powered intelligence." />
      </Helmet>
      
      <div className="h-screen flex flex-col bg-background overflow-hidden">
        <TopBar
          onUploadClick={() => setIsUploadOpen(true)}
          onSettingsClick={() => setIsSettingsOpen(true)}
          onAnalyzeClick={handleAnalyzeAll}
          isAnalyzing={isAnalyzing}
          hasApiKey={hasApiKey}
          supplierCount={suppliers.length}
        />
        
        <div className="flex-1 flex overflow-hidden">
          <Sidebar
            suppliers={suppliers}
            selectedSupplierId={selectedSupplier?.id ?? null}
            onSupplierSelect={handleSupplierSelect}
            uploadProgress={uploadProgress}
            analysisProgress={analysisProgress}
          />
          
          <SupplierMap
            suppliers={suppliers}
            selectedSupplier={selectedSupplier}
            onMarkerClick={handleSupplierSelect}
          />
        </div>
        
        <SettingsModal
          isOpen={isSettingsOpen}
          onClose={() => setIsSettingsOpen(false)}
          apiKey={apiKey}
          onApiKeyChange={setApiKey}
        />
        
        <UploadModal
          isOpen={isUploadOpen}
          onClose={() => setIsUploadOpen(false)}
          onFileSelect={handleFileUpload}
          isLoading={isUploading}
        />
      </div>
    </>
  );
}
