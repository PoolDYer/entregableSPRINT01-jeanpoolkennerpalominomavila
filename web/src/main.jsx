import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.jsx';

const base = (import.meta.env.VITE_API_URL ?? 'http://localhost:3400') + '/api/v1';
const portal = import.meta.env.VITE_PUBLIC_URL ?? 'http://localhost:3200';
const gis = {
  url: import.meta.env.VITE_GIS_TILE_URL ?? '',
  apiKey: import.meta.env.VITE_GIS_API_KEY ?? '',
  atribucion: import.meta.env.VITE_GIS_ATRIBUCION ?? '© OpenStreetMap contributors',
  routingUrl: import.meta.env.VITE_GIS_ROUTING_URL ?? 'https://router.project-osrm.org/route/v1/driving',
};

createRoot(document.getElementById('raiz')).render(<App base={base} portal={portal} gis={gis} />);
