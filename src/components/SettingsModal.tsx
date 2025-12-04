import React, { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Key, Check, ExternalLink } from 'lucide-react';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  apiKey: string;
  onApiKeyChange: (key: string) => void;
}

export function SettingsModal({ isOpen, onClose, apiKey, onApiKeyChange }: SettingsModalProps) {
  const [inputValue, setInputValue] = useState(apiKey);
  const [saved, setSaved] = useState(false);
  
  // Sync input value when apiKey changes (e.g., loaded from localStorage)
  React.useEffect(() => {
    setInputValue(apiKey);
  }, [apiKey]);
  
  const handleSave = () => {
    onApiKeyChange(inputValue);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Key className="w-5 h-5 text-primary" />
            Settings
          </DialogTitle>
          <DialogDescription>
            Configure your API key for risk analysis
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="apiKey">Google Gemini API Key</Label>
            <Input
              id="apiKey"
              type="password"
              placeholder="Enter your Gemini API key..."
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              className="font-mono text-sm"
            />
            <p className="text-xs text-muted-foreground">
              Your API key is stored locally and never sent to our servers.
            </p>
          </div>
          
          <div className="flex items-center gap-2">
            <Button onClick={handleSave} className="gap-2">
              {saved ? <Check className="w-4 h-4" /> : null}
              {saved ? 'Saved!' : 'Save API Key'}
            </Button>
            
            <Button variant="outline" asChild>
              <a 
                href="https://aistudio.google.com/app/apikey" 
                target="_blank" 
                rel="noopener noreferrer"
                className="gap-2"
              >
                Get API Key
                <ExternalLink className="w-3 h-3" />
              </a>
            </Button>
          </div>
          
          <div className="rounded-lg bg-muted p-3 text-xs text-muted-foreground">
            <p className="font-medium text-foreground mb-1">How it works:</p>
            <ol className="list-decimal list-inside space-y-1">
              <li>SENTINEL fetches news from GDELT for each supplier's region</li>
              <li>Gemini AI analyzes headlines for supply chain risks</li>
              <li>Results are displayed on the map with risk levels</li>
            </ol>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
