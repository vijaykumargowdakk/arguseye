import { useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { SupplierWithRisk } from '@/types/supplier';
import { cn } from '@/lib/utils';

// Fix for default marker icons in Leaflet with bundlers
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

function createCustomIcon(color: string, pulse: boolean = false): L.DivIcon {
  return L.divIcon({
    className: 'custom-marker',
    html: `
      <div class="relative">
        ${pulse ? `<div class="absolute inset-0 rounded-full animate-ping" style="background: ${color}; opacity: 0.4;"></div>` : ''}
        <div class="w-4 h-4 rounded-full border-2 border-white shadow-lg" style="background: ${color};"></div>
      </div>
    `,
    iconSize: [16, 16],
    iconAnchor: [8, 8],
    popupAnchor: [0, -8],
  });
}

function getMarkerIcon(supplier: SupplierWithRisk): L.DivIcon {
  if (supplier.analysisStatus === 'analyzing') {
    return createCustomIcon('#f59e0b', true); // Amber/yellow, pulsing
  }
  
  if (supplier.analysisStatus === 'complete' && supplier.riskAnalysis) {
    const { risk_level, risk_detected } = supplier.riskAnalysis;
    
    if (!risk_detected || risk_level === 'Low') {
      return createCustomIcon('#22c55e'); // Green
    }
    
    if (risk_level === 'Critical' || risk_level === 'High') {
      return createCustomIcon('#ef4444', true); // Red, pulsing
    }
    
    return createCustomIcon('#f59e0b'); // Amber for medium
  }
  
  // Default/pending - gray
  return createCustomIcon('#6b7280');
}

interface MapCenterProps {
  center: [number, number];
  zoom?: number;
}

function MapCenter({ center, zoom = 4 }: MapCenterProps) {
  const map = useMap();
  
  useEffect(() => {
    map.flyTo(center, zoom, { duration: 0.5 });
  }, [map, center, zoom]);
  
  return null;
}

interface SupplierMapProps {
  suppliers: SupplierWithRisk[];
  selectedSupplier: SupplierWithRisk | null;
  onMarkerClick: (supplier: SupplierWithRisk) => void;
}

export function SupplierMap({ suppliers, selectedSupplier, onMarkerClick }: SupplierMapProps) {
  const mapRef = useRef<L.Map>(null);
  
  // Calculate center based on selected supplier or default to world view
  const center: [number, number] = selectedSupplier?.lat && selectedSupplier?.lon
    ? [selectedSupplier.lat, selectedSupplier.lon]
    : [30, 0];
  
  const zoom = selectedSupplier ? 6 : 2;
  
  // Filter suppliers with valid coordinates
  const validSuppliers = suppliers.filter(s => s.lat && s.lon);

  return (
    <div className="flex-1 relative">
      <MapContainer
        ref={mapRef}
        center={center}
        zoom={zoom}
        className="w-full h-full"
        zoomControl={true}
        scrollWheelZoom={true}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        
        <MapCenter center={center} zoom={zoom} />
        
        {validSuppliers.map(supplier => (
          <Marker
            key={supplier.id}
            position={[supplier.lat!, supplier.lon!]}
            icon={getMarkerIcon(supplier)}
            eventHandlers={{
              click: () => onMarkerClick(supplier)
            }}
          >
            <Popup>
              <div className="min-w-[200px]">
                <h3 className="font-semibold text-sm mb-1">{supplier.supplierName}</h3>
                <p className="text-xs text-muted-foreground mb-2">
                  {supplier.city}, {supplier.country}
                </p>
                
                <div className="flex items-center gap-2 text-xs mb-2">
                  <span className="text-muted-foreground">{supplier.category}</span>
                  <span className={cn(
                    'font-medium',
                    supplier.criticality === 'Critical' && 'text-destructive',
                    supplier.criticality === 'High' && 'text-accent',
                    supplier.criticality === 'Medium' && 'text-primary',
                    supplier.criticality === 'Low' && 'text-muted-foreground'
                  )}>
                    {supplier.criticality}
                  </span>
                </div>
                
                {supplier.analysisStatus === 'complete' && supplier.riskAnalysis && (
                  <div className="border-t border-border pt-2 mt-2">
                    <div className={cn(
                      'text-xs font-medium mb-1',
                      supplier.riskAnalysis.risk_level === 'Critical' && 'text-destructive',
                      supplier.riskAnalysis.risk_level === 'High' && 'text-destructive',
                      supplier.riskAnalysis.risk_level === 'Medium' && 'text-accent',
                      supplier.riskAnalysis.risk_level === 'Low' && 'text-primary'
                    )}>
                      {supplier.riskAnalysis.risk_detected ? `⚠️ ${supplier.riskAnalysis.risk_level} Risk` : '✓ Secure'}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {supplier.riskAnalysis.summary}
                    </p>
                  </div>
                )}
                
                {supplier.analysisStatus === 'analyzing' && (
                  <div className="text-xs text-accent animate-pulse">
                    Analyzing risks...
                  </div>
                )}
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
      
      {/* Map Legend */}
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
