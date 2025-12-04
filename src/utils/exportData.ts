import { SupplierWithRisk } from '@/types/supplier';

export function exportToCSV(suppliers: SupplierWithRisk[]): void {
  const headers = [
    'Supplier Name',
    'City',
    'Country',
    'Country Code',
    'Category',
    'Criticality',
    'Analysis Status',
    'Risk Detected',
    'Risk Level',
    'Risk Category',
    'Summary',
    'Action Recommendation',
    'Key Risk Factors',
    'Sources'
  ];

  const rows = suppliers.map(s => [
    s.supplierName,
    s.city,
    s.country,
    s.countryCode,
    s.category,
    s.criticality,
    s.analysisStatus,
    s.riskAnalysis?.risk_detected ? 'Yes' : 'No',
    s.riskAnalysis?.risk_level || 'N/A',
    s.riskAnalysis?.category || 'N/A',
    s.riskAnalysis?.summary || '',
    s.riskAnalysis?.action_recommendation || '',
    s.riskAnalysis?.key_risk_factors?.join('; ') || '',
    s.riskAnalysis?.sources?.map(src => src.title).join('; ') || ''
  ]);

  const csvContent = [
    headers.join(','),
    ...rows.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
  ].join('\n');

  downloadFile(csvContent, 'supplier-risk-analysis.csv', 'text/csv');
}

export function exportToText(suppliers: SupplierWithRisk[]): void {
  const lines = suppliers.map(s => {
    const risk = s.riskAnalysis;
    return [
      `=== ${s.supplierName} ===`,
      `Location: ${s.city}, ${s.country}`,
      `Category: ${s.category} | Criticality: ${s.criticality}`,
      `Status: ${s.analysisStatus}`,
      risk ? [
        `Risk Level: ${risk.risk_level} (${risk.category})`,
        `Summary: ${risk.summary}`,
        `Recommendation: ${risk.action_recommendation}`,
        risk.key_risk_factors?.length ? `Risk Factors: ${risk.key_risk_factors.join(', ')}` : '',
        risk.sources?.length ? `Sources:\n${risk.sources.map(src => `  - ${src.title}`).join('\n')}` : ''
      ].filter(Boolean).join('\n') : 'No analysis available',
      ''
    ].join('\n');
  });

  const textContent = `SUPPLY CHAIN RISK ANALYSIS REPORT\nGenerated: ${new Date().toLocaleString()}\n\n${lines.join('\n')}`;
  downloadFile(textContent, 'supplier-risk-analysis.txt', 'text/plain');
}

function downloadFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
