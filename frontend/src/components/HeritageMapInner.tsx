'use client';

import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

interface MapProps {
  geoJsonData: any;
  onMarkerSelect?: (props: any) => void;
}

export const HeritageMapInner: React.FC<MapProps> = ({ geoJsonData, onMarkerSelect }) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      // Centered on At-Turaif District, Diriyah (24.7335, 46.5750)
      const map = L.map(mapContainerRef.current, {
        center: [24.7338, 46.5748],
        zoom: 17,
        minZoom: 14,
        maxZoom: 19,
      });

      // CartoDB Positron / OSM tiles suitable for institutional heritage mapping
      L.tileLayer('https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; <a href="https://carto.com/">CARTO</a> | At-Turaif UNESCO #1329',
        subdomains: 'abcd',
        maxZoom: 19,
      }).addTo(map);

      mapInstanceRef.current = map;
      layerGroupRef.current = L.layerGroup().addTo(map);
    }

    const map = mapInstanceRef.current;
    const layerGroup = layerGroupRef.current;
    if (!map || !layerGroup) return;

    layerGroup.clearLayers();

    if (geoJsonData && geoJsonData.features) {
      geoJsonData.features.forEach((feature: any) => {
        const coords = feature.geometry.coordinates; // [lng, lat]
        const lat = coords[1];
        const lng = coords[0];
        const props = feature.properties;

        if (props.entity_type === 'building') {
          // Monument icon marker
          const buildingIcon = L.divIcon({
            className: 'custom-building-marker',
            html: `
              <div style="background-color: #1B4332; color: #FAF7F2; border: 2px solid #C69214; border-radius: 50%; width: 30px; height: 30px; display: flex; align-items: center; justify-content: center; font-size: 13px; font-weight: bold; box-shadow: 0 2px 6px rgba(0,0,0,0.35);">
                🏛️
              </div>
            `,
            iconSize: [30, 30],
            iconAnchor: [15, 15],
          });

          const marker = L.marker([lat, lng], { icon: buildingIcon });
          marker.bindPopup(`
            <div style="font-family: sans-serif; font-size: 12px; line-height: 1.4; min-width: 180px;">
              <b style="color: #1B4332; font-size: 13px;">${props.name_en}</b><br/>
              <span style="color: #8C533C; font-weight: bold;">${props.name_ar}</span><br/>
              <span style="color: #6C757D; font-size: 10px;">Code: ${props.code}</span><br/>
              <span style="display: inline-block; margin-top: 4px; padding: 2px 6px; border-radius: 4px; background: #FAF7F2; border: 1px solid #D4A373; font-size: 10px; font-weight: bold;">
                Condition: ${props.condition}
              </span>
            </div>
          `);
          marker.on('click', () => onMarkerSelect?.(props));
          layerGroup.addLayer(marker);
        } else if (props.entity_type === 'damage_record') {
          // Damage pinpoint circle marker with legend color
          const markerColor = props.color || '#E63946';
          const circle = L.circleMarker([lat, lng], {
            radius: 8,
            fillColor: markerColor,
            color: '#FFFFFF',
            weight: 2,
            opacity: 1,
            fillOpacity: 0.9,
          });

          circle.bindPopup(`
            <div style="font-family: sans-serif; font-size: 12px; line-height: 1.4; min-width: 200px;">
              <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 4px;">
                <span style="width: 10px; height: 10px; border-radius: 50%; background: ${markerColor}; display: inline-block;"></span>
                <b style="color: #1B4332;">${props.damage_class}</b>
              </div>
              <span style="color: #6C757D; font-size: 10px;">${props.building_name} (${props.inspection_code})</span><br/>
              <b>Severity:</b> <span style="color: ${markerColor};">${props.severity}</span><br/>
              <b>Affected Area:</b> ${props.affected_area_percentage}%<br/>
              <div style="margin-top: 6px; pt: 4px; border-top: 1px solid #eee;">
                <a href="/analysis?id=${props.inspection_id}" style="color: #1B4332; font-weight: bold; text-decoration: underline; font-size: 11px;">
                  Open AI Damage Analysis &rarr;
                </a>
              </div>
            </div>
          `);
          circle.on('click', () => onMarkerSelect?.(props));
          layerGroup.addLayer(circle);
        }
      });
    }
  }, [geoJsonData, onMarkerSelect]);

  return <div ref={mapContainerRef} className="w-full h-full min-h-[550px] rounded-xl" />;
};

