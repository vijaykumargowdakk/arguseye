import { useRef, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Upload, FileSpreadsheet, AlertCircle } from 'lucide-react';

interface UploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onFileSelect: (file: File) => Promise<void>;
  isLoading: boolean;
}

export function UploadModal({ isOpen, onClose, onFileSelect, isLoading }: UploadModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFile = async (file: File) => {
    if (!file.name.endsWith('.csv')) {
      setError('Please upload a CSV file');
      return;
    }
    
    setError(null);
    try {
      await onFileSelect(file);
      onClose();
    } catch (err) {
      setError('Failed to parse CSV file. Please check the format.');
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    
    if (e.dataTransfer.files?.[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.stopPropagation();
    if (e.target.files?.[0]) {
      handleFile(e.target.files[0]);
    }
  };

  const handleBrowseClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    fileInputRef.current?.click();
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-primary" />
            Upload Supplier Data
          </DialogTitle>
          <DialogDescription>
            Upload a CSV file with your supplier information
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-4 py-4">
          <div
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            className={`
              border-2 border-dashed rounded-lg p-8 text-center transition-colors
              ${dragActive 
                ? 'border-primary bg-primary/10' 
                : 'border-border hover:border-primary/50 hover:bg-muted/50'
              }
              ${isLoading ? 'pointer-events-none opacity-50' : ''}
            `}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv"
              className="hidden"
              onChange={handleInputChange}
              disabled={isLoading}
            />
            
            <Upload className="w-10 h-10 mx-auto mb-3 text-muted-foreground" />
            <p className="text-sm font-medium mb-1">
              {isLoading ? 'Processing...' : 'Drop your CSV file here'}
            </p>
            <p className="text-xs text-muted-foreground mb-3">
              or click the button below to browse
            </p>
            <Button 
              type="button"
              variant="secondary" 
              size="sm"
              onClick={handleBrowseClick}
              disabled={isLoading}
            >
              Browse Files
            </Button>
          </div>
          
          {error && (
            <div className="flex items-center gap-2 text-sm text-destructive">
              <AlertCircle className="w-4 h-4" />
              {error}
            </div>
          )}
          
          <div className="rounded-lg bg-muted p-3 text-xs text-muted-foreground">
            <p className="font-medium text-foreground mb-2">Required CSV Headers:</p>
            <code className="block bg-background p-2 rounded text-[10px] overflow-x-auto">
              Supplier Name, City, Country, Country Code, Category, Criticality
            </code>
            <p className="mt-2">
              Optional: <code className="bg-background px-1 py-0.5 rounded">lat</code> and{' '}
              <code className="bg-background px-1 py-0.5 rounded">lon</code> columns.
              If missing, coordinates will be auto-fetched.
            </p>
          </div>
          
          <Button 
            variant="outline" 
            className="w-full"
            onClick={() => {
              const csv = `Supplier Name,City,Country,Country Code,Category,Criticality
Siltronic AG,Freiberg,Germany,GM,Raw Wafers,High
TSMC,Hsinchu,Taiwan,TW,Foundry,Critical
Samsung Electronics,Xi'an,China,CH,Memory,High`;
              const blob = new Blob([csv], { type: 'text/csv' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = 'sample_suppliers.csv';
              a.click();
            }}
          >
            Download Sample CSV
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
