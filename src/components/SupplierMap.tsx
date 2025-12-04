import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { SupplierWithRisk } from '@/types/supplier';

// Fix default icons
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

function createIcon(color: string, pulse: boolean = false): L.DivIcon {
  return L.divIcon({
    className: 'custom-marker',
    html: `
      <div style="position: relative; display: flex; align-items: center; justify-content: center;">
        ${pulse ? `<div style="position: absolute; width: 24px; height: 24px; border-radius: 50%; background: ${color}; opacity: 0.4; animation: ping 2s cubic-bezier(0, 0, 0.2, 1) infinite;"></div>` : ''}
        <div style="width: 14px; height: 14px; border-radius: 50%; border: 2px solid white; box-shadow: 0 2px 6px rgba(0,0,0,0.4); background: ${color};"></div>
      </div>
    `,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
    popupAnchor: [0, -12],
  });
}

function getIcon(supplier: SupplierWithRisk): L.DivIcon {
  if (supplier.analysisStatus === 'analyzing') {
    return createIcon('#f59e0b', true);
  }
  
  if (supplier.analysisStatus === 'complete' && supplier.riskAnalysis) {
    const { risk_level, risk_detected } = supplier.riskAnalysis;
    if (!risk_detected || risk_level === 'Low') return createIcon('#22c55e');
    if (risk_level === 'Critical' || risk_level === 'High') return createIcon('#ef4444', true);
    return createIcon('#f59e0b');
  }
  
  return createIcon('#6b7280');
}

interface SupplierMapProps {
  suppliers: SupplierWithRisk[];
  selectedSupplier: SupplierWithRisk | null;
  onMarkerClick: (supplier: SupplierWithRisk) => void;
}

export function SupplierMap({ suppliers, selectedSupplier, onMarkerClick }: SupplierMapProps) {
  const mapRef = useRef<L.Map | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const markersRef = useRef<Map<number, L.Marker>>(new Map());

  // Initialize map
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    mapRef.current = L.map(containerRef.current, {
      center: [30, 0],
      zoom: 2,
      zoomControl: true,
      scrollWheelZoom: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(mapRef.current);

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  // Update markers
  useEffect(() => {
    if (!mapRef.current) return;

    const validSuppliers = suppliers.filter(s => s.lat && s.lon);
    const currentIds = new Set(validSuppliers.map(s => s.id));

    // Remove old markers
    markersRef.current.forEach((marker, id) => {
      if (!currentIds.has(id)) {
        marker.remove();
        markersRef.current.delete(id);
      }
    });

    // Add/update markers
    validSuppliers.forEach(supplier => {
      const existing = markersRef.current.get(supplier.id);
      
      if (existing) {
        existing.setLatLng([supplier.lat!, supplier.lon!]);
        existing.setIcon(getIcon(supplier));
        existing.getPopup()?.setContent(createPopupContent(supplier));
      } else {
        const marker = L.marker([supplier.lat!, supplier.lon!], {
          icon: getIcon(supplier)
        })
          .addTo(mapRef.current!)
          .bindPopup(createPopupContent(supplier))
          .on('click', () => onMarkerClick(supplier));
        
        markersRef.current.set(supplier.id, marker);
      }
    });
  }, [suppliers, onMarkerClick]);

  // Fly to selected supplier
  useEffect(() => {
    if (!mapRef.current) return;
    
    if (selectedSupplier?.lat && selectedSupplier?.lon) {
      mapRef.current.flyTo([selectedSupplier.lat, selectedSupplier.lon], 6, { duration: 0.5 });
      const marker = markersRef.current.get(selectedSupplier.id);
      marker?.openPopup();
    }
  }, [selectedSupplier]);

  return (
    <div className="flex-1 relative">
      <div ref={containerRef} className="w-full h-full" />
      
      {/* Legend */}
      <div className="absolute bottom-4 left-4 bg-card/95 backdrop-blur border border-border rounded-lg p-3 z-[1000]">
        <h4 className="text-xs font-medium mb-2">Risk Level</h4>
        <div className="space-y-1.5 text-xs">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-[#22c55e]" />
            <span className="text-muted-foreground">Secure</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-[#f59e0b]" />
            <span className="text-muted-foreground">Medium</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-[#ef4444]" />
            <span className="text-muted-foreground">High/Critical</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-[#6b7280]" />
            <span className="text-muted-foreground">Pending</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function createPopupContent(supplier: SupplierWithRisk): string {
  const criticalityColor = {
    'Critical': '#ef4444',
    'High': '#f59e0b', 
    'Medium': '#22c55e',
    'Low': '#6b7280'
  }[supplier.criticality] || '#6b7280';

  let riskHtml = '';
  if (supplier.analysisStatus === 'complete' && supplier.riskAnalysis) {
    const riskColor = {
      'Critical': '#ef4444',
      'High': '#ef4444',
      'Medium': '#f59e0b',
      'Low': '#22c55e'
    }[supplier.riskAnalysis.risk_level] || '#22c55e';
    
    riskHtml = `
      <div style="border-top: 1px solid #333; padding-top: 8px; margin-top: 8px;">
        <div style="font-size: 11px; font-weight: 500; color: ${riskColor}; margin-bottom: 4px;">
          ${supplier.riskAnalysis.risk_detected ? `⚠️ ${supplier.riskAnalysis.risk_level} Risk` : '✓ Secure'}
        </div>
        <p style="font-size: 11px; color: #888; margin: 0;">${supplier.riskAnalysis.summary}</p>
      </div>
    `;
  } else if (supplier.analysisStatus === 'analyzing') {
    riskHtml = `<div style="font-size: 11px; color: #f59e0b;">Analyzing risks...</div>`;
  }

  return `
    <div style="min-width: 200px; font-family: system-ui, sans-serif;">
      <h3 style="font-weight: 600; font-size: 13px; margin: 0 0 4px 0; color: #fff;">${supplier.supplierName}</h3>
      <p style="font-size: 11px; color: #888; margin: 0 0 8px 0;">${supplier.city}, ${supplier.country}</p>
      <div style="display: flex; align-items: center; gap: 8px; font-size: 11px;">
        <span style="color: #888;">${supplier.category}</span>
        <span style="font-weight: 500; color: ${criticalityColor};">${supplier.criticality}</span>
      </div>
      ${riskHtml}
    </div>
  `;
}
