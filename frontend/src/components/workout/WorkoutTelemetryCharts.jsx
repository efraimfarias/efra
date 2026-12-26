import React, { useEffect, useRef, useState, useMemo } from 'react';
import * as echarts from 'echarts/core';
import { LineChart, BarChart } from 'echarts/charts';
import {
  GridComponent,
  TooltipComponent,
  LegendComponent,
  DataZoomComponent
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import { Map as MapLibreMap, Marker, NavigationControl, setWorkerUrl } from 'maplibre-gl';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Activity, Compass, HeartPulse, Layers, TrendingUp, Zap } from '../GoogleIcon';
import { api } from '../../services/api';
import { useI18n } from '../../i18n/I18nContext';
import { useTheme } from '../../theme/ThemeContext';

echarts.use([
  LineChart,
  BarChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  DataZoomComponent,
  CanvasRenderer
]);

setWorkerUrl(maplibreWorkerUrl);

const OSM_FALLBACK_STYLE = {
  version: 8,
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution: '&copy; OpenStreetMap'
    }
  },
  layers: [
    {
      id: 'osm-tiles',
      type: 'raster',
      source: 'osm',
      minzoom: 0,
      maxzoom: 19
    }
  ]
};

const SATELLITE_STYLE = {
  version: 8,
  sources: {
    esri: {
      type: 'raster',
      tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'],
      tileSize: 256,
      attribution: 'Tiles &copy; Esri'
    }
  },
  layers: [
    {
      id: 'esri-sat',
      type: 'raster',
      source: 'esri',
      minzoom: 0,
      maxzoom: 19
    }
  ]
};

const MAP_STYLES = {
  positron: 'https://tiles.openfreemap.org/styles/positron',
  bright: 'https://tiles.openfreemap.org/styles/bright',
  dark: 'https://tiles.openfreemap.org/styles/dark',
  satellite: SATELLITE_STYLE
};

function formatDurationSec(sec) {
  if (sec == null || sec <= 0) return '0s';
  const s = Math.round(sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  return `${m}m ${String(rem).padStart(2, '0')}s`;
}

function formatPaceMinPerKm(speedMps) {
  if (!speedMps || speedMps <= 0.25) return null;
  const secPerKm = 1000 / speedMps;
  if (secPerKm > 1800) return null;
  const totalSec = Math.round(secPerKm);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${String(sec).padStart(2, '0')}`;
}

function isCyclingModality(modality) {
  if (!modality) return false;
  const u = modality.toUpperCase();
  return u.includes('RIDE') || u.includes('CICLISMO') || u.includes('BIKE');
}

function isSwimmingModality(modality) {
  if (!modality) return false;
  const u = modality.toUpperCase();
  return u.includes('SWIM') || u.includes('NATACAO');
}

export default function WorkoutTelemetryCharts({ workoutId, modality, syncSource, onZonesLoaded }) {
  const { L } = useI18n();
  const { isDark } = useTheme();
  const [telemetry, setTelemetry] = useState(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [mapTheme, setMapTheme] = useState(() => (isDark ? 'dark' : 'positron'));
  const [activeMetrics, setActiveMetrics] = useState({
    hr: true,
    paceOrSpeed: true,
    alt: true,
    cad: false,
    pwr: false
  });

  const mainChartRef = useRef(null);
  const lapsChartRef = useRef(null);
  const mainChartInstance = useRef(null);
  const lapsChartInstance = useRef(null);

  const mapContainerRef = useRef(null);
  const mapInstance = useRef(null);
  const hoverMarkerRef = useRef(null);

  const isCycling = useMemo(() => isCyclingModality(modality), [modality]);
  const isSwim = useMemo(() => isSwimmingModality(modality), [modality]);

  useEffect(() => {
    if (!workoutId) return;
    let active = true;
    setLoading(true);
    setLoadError('');

    api.getWorkoutTelemetry(workoutId)
      .then((data) => {
        if (!active) return;
        setTelemetry(data);
        if (Array.isArray(data?.zones) && data.zones.length > 0) {
          onZonesLoaded?.(data.zones);
        }
        const hasPower = Array.isArray(data?.series) && data.series.some((p) => p.pwr != null && p.pwr > 0);
        if (hasPower) {
          setActiveMetrics((prev) => ({ ...prev, pwr: true }));
        }
      })
      .catch((err) => {
        if (!active) return;
        if (syncSource?.startsWith('Garmin#')) {
          setLoadError(err?.response?.data?.message || L('Telemetria detalhada (.FIT) indisponível neste treino.', 'Detailed telemetry (.FIT) unavailable for this workout.', 'Telemetría detallada (.FIT) no disponible en este entrenamiento.'));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [workoutId, syncSource]);

  const series = useMemo(() => (Array.isArray(telemetry?.series) ? telemetry.series : []), [telemetry]);
  const laps = useMemo(() => (Array.isArray(telemetry?.laps) ? telemetry.laps : []), [telemetry]);
  const gpsCoords = useMemo(
    () => series.filter((p) => typeof p.lat === 'number' && typeof p.lng === 'number'),
    [series]
  );

  // Initialize & update MapLibre GL JS (OpenFreeMap + OSM fallback + Satellite)
  useEffect(() => {
    if (!telemetry?.available || gpsCoords.length < 2 || !mapContainerRef.current) return;

    const coordinates = gpsCoords.map((p) => [p.lng, p.lat]);
    const lngs = coordinates.map((c) => c[0]);
    const lats = coordinates.map((c) => c[1]);
    const bounds = [
      [Math.min(...lngs), Math.min(...lats)],
      [Math.max(...lngs), Math.max(...lats)]
    ];

    if (mapInstance.current) {
      mapInstance.current.remove();
      mapInstance.current = null;
      hoverMarkerRef.current = null;
    }

    let fallbackApplied = false;
    const map = new MapLibreMap({
      container: mapContainerRef.current,
      style: MAP_STYLES[mapTheme] || MAP_STYLES.positron,
      center: coordinates[0],
      zoom: 13,
      attributionControl: true
    });

    map.addControl(new NavigationControl({ showCompass: false }), 'top-right');

    const renderRoute = () => {
      if (!map.isStyleLoaded() && !fallbackApplied) return;
      if (!map.getSource('efra-route')) {
        map.addSource('efra-route', {
          type: 'geojson',
          data: {
            type: 'Feature',
            geometry: {
              type: 'LineString',
              coordinates
            }
          }
        });

        map.addLayer({
          id: 'efra-route-glow',
          type: 'line',
          source: 'efra-route',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-color': '#F97316',
            'line-width': 8,
            'line-opacity': 0.24
          }
        });

        map.addLayer({
          id: 'efra-route-line',
          type: 'line',
          source: 'efra-route',
          layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: {
            'line-color': '#F97316',
            'line-width': 3.5,
            'line-opacity': 0.96
          }
        });
      }

      map.fitBounds(bounds, { padding: 36, duration: 0, maxZoom: 16 });
    };

    map.on('style.load', renderRoute);
    map.on('load', renderRoute);
    map.on('error', (ev) => {
      if (!fallbackApplied && typeof (MAP_STYLES[mapTheme] || MAP_STYLES.positron) === 'string') {
        const msg = String(ev?.error?.message || '');
        if (msg.includes('style') || msg.includes('Failed to fetch') || !map.getSource('efra-route')) {
          fallbackApplied = true;
          map.setStyle(OSM_FALLBACK_STYLE);
        }
      }
    });

    const styleTimeout = setTimeout(() => {
      if (!fallbackApplied && !map.getSource('efra-route') && typeof (MAP_STYLES[mapTheme] || MAP_STYLES.positron) === 'string') {
        fallbackApplied = true;
        map.setStyle(OSM_FALLBACK_STYLE);
      }
    }, 4500);

    const startEl = document.createElement('div');
    startEl.className = 'w-5 h-5 rounded-full bg-emerald-500 border-2 border-white shadow-md flex items-center justify-center text-[9px] font-bold text-white';
    startEl.textContent = 'I';
    new Marker({ element: startEl }).setLngLat(coordinates[0]).addTo(map);

    const endEl = document.createElement('div');
    endEl.className = 'w-5 h-5 rounded-full bg-[#111827] border-2 border-white shadow-md flex items-center justify-center text-[9px] font-bold text-white';
    endEl.textContent = 'F';
    new Marker({ element: endEl }).setLngLat(coordinates[coordinates.length - 1]).addTo(map);

    const hoverEl = document.createElement('div');
    hoverEl.className = 'w-4 h-4 rounded-full bg-[#06B6D4] border-2 border-white shadow-lg ring-4 ring-cyan-400/35 pointer-events-none';
    hoverEl.style.display = 'none';
    hoverMarkerRef.current = new Marker({ element: hoverEl })
      .setLngLat(coordinates[0])
      .addTo(map);

    mapInstance.current = map;

    const ro = new ResizeObserver(() => {
      map.resize();
    });
    ro.observe(mapContainerRef.current);

    return () => {
      clearTimeout(styleTimeout);
      ro.disconnect();
      map.remove();
      mapInstance.current = null;
      hoverMarkerRef.current = null;
    };
  }, [telemetry?.available, gpsCoords, mapTheme]);

  // Initialize & update main synchronized ECharts telemetry curve
  useEffect(() => {
    if (!telemetry?.available || series.length === 0 || !mainChartRef.current) return;

    const chart = echarts.init(mainChartRef.current);
    mainChartInstance.current = chart;

    const hasDistance = series.some((p) => p.d != null && p.d > 0);
    const xLabels = series.map((p) =>
      hasDistance && p.d != null ? `${p.d.toFixed(2)} km` : formatDurationSec(p.t)
    );

    const hrData = series.map((p) => (p.hr != null ? p.hr : null));
    const altData = series.map((p) => (p.alt != null ? p.alt : null));
    const cadData = series.map((p) => (p.cad != null ? p.cad : null));
    const pwrData = series.map((p) => (p.pwr != null ? p.pwr : null));
    const paceOrSpeedData = series.map((p) => {
      if (p.spd == null || p.spd <= 0.2) return null;
      if (isCycling) return Number((p.spd * 3.6).toFixed(1));
      if (isSwim) {
        const sec100 = 100 / p.spd;
        return sec100 <= 600 ? Number((sec100 / 60).toFixed(2)) : null;
      }
      const minKm = 1000 / p.spd / 60;
      return minKm <= 20 ? Number(minKm.toFixed(2)) : null;
    });

    const hasAlt = altData.some((v) => v != null);
    const hasCad = cadData.some((v) => v != null);
    const hasPwr = pwrData.some((v) => v != null);

    const activeSeries = [];
    const yAxes = [
      {
        type: 'value',
        name: L('FC', 'HR', 'FC'),
        position: 'left',
        nameTextStyle: { color: isDark ? '#94A3B8' : '#64748B', fontSize: 10 },
        axisLabel: { color: '#F43F5E', fontSize: 10, formatter: '{value}' },
        splitLine: { lineStyle: { color: isDark ? '#1E293B' : '#F1F5F9' } }
      },
      {
        type: 'value',
        name: isCycling ? 'km/h' : isSwim ? 'min/100m' : 'min/km',
        position: 'right',
        inverse: !isCycling,
        nameTextStyle: { color: isDark ? '#94A3B8' : '#64748B', fontSize: 10 },
        axisLabel: {
          color: isDark ? '#22D3EE' : '#0891B2',
          fontSize: 10,
          formatter: (val) => {
            if (isCycling) return `${val}`;
            const sec = Math.round(val * 60);
            return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
          }
        },
        splitLine: { show: false }
      },
      {
        type: 'value',
        name: 'Elev (m)',
        show: false,
        scale: true
      },
      {
        type: 'value',
        name: 'Cad/W',
        show: false,
        scale: true
      }
    ];

    if (activeMetrics.alt && hasAlt) {
      activeSeries.push({
        name: L('Altimetria (m)', 'Elevation (m)', 'Altimetría (m)'),
        type: 'line',
        yAxisIndex: 2,
        data: altData,
        smooth: true,
        showSymbol: false,
        lineStyle: { width: 1.5, color: '#10B981' },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: 'rgba(16, 185, 129, 0.28)' },
            { offset: 1, color: 'rgba(16, 185, 129, 0.02)' }
          ])
        }
      });
    }

    if (activeMetrics.paceOrSpeed) {
      activeSeries.push({
        name: isCycling ? L('Velocidade (km/h)', 'Speed (km/h)', 'Velocidad (km/h)') : isSwim ? L('Ritmo (/100m)', 'Pace (/100m)', 'Ritmo (/100m)') : L('Pace (min/km)', 'Pace (min/km)', 'Ritmo (min/km)'),
        type: 'line',
        yAxisIndex: 1,
        data: paceOrSpeedData,
        smooth: 0.25,
        showSymbol: false,
        lineStyle: { width: 2, color: '#06B6D4' }
      });
    }

    if (activeMetrics.hr) {
      activeSeries.push({
        name: L('FC (bpm)', 'HR (bpm)', 'FC (bpm)'),
        type: 'line',
        yAxisIndex: 0,
        data: hrData,
        smooth: 0.2,
        showSymbol: false,
        lineStyle: { width: 2.2, color: '#F43F5E' }
      });
    }

    if (activeMetrics.cad && hasCad) {
      activeSeries.push({
        name: isCycling ? L('Cadência (rpm)', 'Cadence (rpm)', 'Cadencia (rpm)') : L('Cadência (spm)', 'Cadence (spm)', 'Cadencia (spm)'),
        type: 'line',
        yAxisIndex: 3,
        data: cadData,
        smooth: true,
        showSymbol: false,
        lineStyle: { width: 1.5, type: 'dashed', color: '#F59E0B' }
      });
    }

    if (activeMetrics.pwr && hasPwr) {
      activeSeries.push({
        name: L('Potência (W)', 'Power (W)', 'Potencia (W)'),
        type: 'line',
        yAxisIndex: 3,
        data: pwrData,
        smooth: 0.2,
        showSymbol: false,
        lineStyle: { width: 1.8, color: '#8B5CF6' }
      });
    }

    chart.setOption({
      animationDuration: 350,
      grid: { left: 42, right: 48, top: 28, bottom: 56 },
      tooltip: {
        trigger: 'axis',
        backgroundColor: 'rgba(15, 23, 42, 0.94)',
        borderColor: '#334155',
        textStyle: { color: '#F8FAFC', fontSize: 11, fontFamily: 'IBM Plex Mono, monospace' },
        formatter: (params) => {
          if (!params || params.length === 0) return '';
          const idx = params[0].dataIndex;
          const pt = series[idx];
          const lines = [
            `<div style="font-weight:700;margin-bottom:4px;color:#F97316">${xLabels[idx]} • ${formatDurationSec(pt?.t)}</div>`
          ];
          if (pt?.hr != null) lines.push(`${L('FC', 'HR', 'FC')}: <b>${pt.hr} bpm</b>`);
          if (pt?.spd != null && pt.spd > 0.2) {
            if (isCycling) lines.push(`${L('Vel', 'Spd', 'Vel')}: <b>${(pt.spd * 3.6).toFixed(1)} km/h</b>`);
            else {
              const pStr = formatPaceMinPerKm(pt.spd);
              if (pStr) lines.push(`${L('Pace', 'Pace', 'Ritmo')}: <b>${pStr} /km</b>`);
            }
          }
          if (pt?.alt != null) lines.push(`${L('Elevação', 'Elevation', 'Elevación')}: <b>${pt.alt} m</b>`);
          if (pt?.cad != null) lines.push(`${L('Cadência', 'Cadence', 'Cadencia')}: <b>${pt.cad}</b>`);
          if (pt?.pwr != null) lines.push(`${L('Potência', 'Power', 'Potencia')}: <b>${pt.pwr} W</b>`);
          if (pt?.temp != null) lines.push(`Temp: <b>${pt.temp} °C</b>`);
          return lines.join('<br/>');
        }
      },
      axisPointer: {
        link: [{ xAxisIndex: 'all' }]
      },
      xAxis: {
        type: 'category',
        data: xLabels,
        boundaryGap: false,
        axisLabel: { color: isDark ? '#94A3B8' : '#64748B', fontSize: 10 },
        axisLine: { lineStyle: { color: isDark ? '#334155' : '#CBD5E1' } }
      },
      yAxis: yAxes,
      dataZoom: [
        { type: 'inside', xAxisIndex: 0 },
        {
          type: 'slider',
          xAxisIndex: 0,
          height: 20,
          bottom: 10,
          borderColor: isDark ? '#334155' : '#E2E8F0',
          backgroundColor: isDark ? 'rgba(15, 23, 42, 0.6)' : undefined,
          textStyle: { color: isDark ? '#94A3B8' : '#64748B' },
          fillerColor: 'rgba(249, 115, 22, 0.16)',
          handleStyle: { color: '#F97316' }
        }
      ],
      series: activeSeries
    });

    // Sync chart pointer with live GPS marker
    chart.on('updateAxisPointer', (event) => {
      const idx = event?.axesInfo?.[0]?.value;
      if (idx == null || !hoverMarkerRef.current) return;
      const pt = series[idx];
      const markerEl = hoverMarkerRef.current.getElement();
      if (pt && typeof pt.lat === 'number' && typeof pt.lng === 'number') {
        hoverMarkerRef.current.setLngLat([pt.lng, pt.lat]);
        if (markerEl) markerEl.style.display = 'block';
      } else if (markerEl) {
        markerEl.style.display = 'none';
      }
    });

    const handleResize = () => chart.resize();
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      chart.dispose();
      mainChartInstance.current = null;
    };
  }, [telemetry?.available, series, activeMetrics, isCycling, isSwim, isDark]);

  // Initialize Laps ECharts bar comparison
  useEffect(() => {
    if (!telemetry?.available || laps.length === 0 || !lapsChartRef.current) return;

    const chart = echarts.init(lapsChartRef.current);
    lapsChartInstance.current = chart;

    const labels = laps.map((l) => `${L('Volta', 'Lap', 'Vuelta')} ${l.lap}`);
    const hrBars = laps.map((l) => l.avgHr ?? null);
    const speedOrPaceBars = laps.map((l) => {
      if (!l.avgSpeedMps || l.avgSpeedMps <= 0.2) return null;
      return isCycling ? Number((l.avgSpeedMps * 3.6).toFixed(1)) : Number((1000 / l.avgSpeedMps / 60).toFixed(2));
    });

    chart.setOption({
      animationDuration: 300,
      grid: { left: 40, right: 44, top: 28, bottom: 28 },
      tooltip: {
        trigger: 'axis',
        backgroundColor: 'rgba(15, 23, 42, 0.94)',
        textStyle: { color: '#F8FAFC', fontSize: 11, fontFamily: 'IBM Plex Mono, monospace' },
        formatter: (params) => {
          const i = params?.[0]?.dataIndex ?? 0;
          const l = laps[i];
          if (!l) return '';
          const paceStr = l.avgSpeedMps
            ? (isCycling ? `${(l.avgSpeedMps * 3.6).toFixed(1)} km/h` : `${formatPaceMinPerKm(l.avgSpeedMps)} /km`)
            : '—';
          return [
            `<b>${L('Volta', 'Lap', 'Vuelta')} ${l.lap}</b> (${l.distanceKm} km / ${formatDurationSec(l.durationSec)})`,
            `${L('Ritmo/Vel', 'Pace/Spd', 'Ritmo/Vel')}: <b>${paceStr}</b>`,
            l.avgHr ? `${L('FC Méd/Máx', 'Avg/Max HR', 'FC Med/Máx')}: <b>${l.avgHr} / ${l.maxHr || l.avgHr} bpm</b>` : null,
            l.ascentM != null ? `${L('Subida', 'Ascent', 'Ascenso')}: <b>+${l.ascentM} m</b>` : null
          ].filter(Boolean).join('<br/>');
        }
      },
      legend: {
        top: 0,
        textStyle: { fontSize: 10, color: isDark ? '#CBD5E1' : '#475569' }
      },
      xAxis: {
        type: 'category',
        data: labels,
        axisLabel: { fontSize: 10, color: isDark ? '#94A3B8' : '#64748B' }
      },
      yAxis: [
        {
          type: 'value',
          name: isCycling ? 'km/h' : 'min/km',
          inverse: !isCycling,
          nameTextStyle: { color: isDark ? '#94A3B8' : '#64748B', fontSize: 10 },
          axisLabel: {
            fontSize: 10,
            color: isDark ? '#22D3EE' : '#0891B2',
            formatter: (v) => {
              if (isCycling) return `${v}`;
              const sec = Math.round(v * 60);
              return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
            }
          },
          splitLine: { lineStyle: { color: isDark ? '#1E293B' : '#F1F5F9' } }
        },
        {
          type: 'value',
          name: L('FC', 'HR', 'FC'),
          nameTextStyle: { color: isDark ? '#94A3B8' : '#64748B', fontSize: 10 },
          axisLabel: { fontSize: 10, color: '#F43F5E' },
          splitLine: { show: false }
        }
      ],
      series: [
        {
          name: isCycling ? L('Velocidade (km/h)', 'Speed (km/h)', 'Velocidad (km/h)') : L('Pace Médio (min/km)', 'Avg Pace (min/km)', 'Ritmo Medio (min/km)'),
          type: 'bar',
          yAxisIndex: 0,
          barMaxWidth: 28,
          itemStyle: { color: '#06B6D4', borderRadius: [5, 5, 0, 0] },
          data: speedOrPaceBars
        },
        {
          name: L('FC Média (bpm)', 'Avg HR (bpm)', 'FC Media (bpm)'),
          type: 'line',
          yAxisIndex: 1,
          smooth: true,
          symbolSize: 6,
          itemStyle: { color: '#F43F5E' },
          lineStyle: { width: 2.2, color: '#F43F5E' },
          data: hrBars
        }
      ]
    });

    const handleResize = () => chart.resize();
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      chart.dispose();
      lapsChartInstance.current = null;
    };
  }, [telemetry?.available, laps, isCycling, isDark]);

  if (loading) {
    return (
      <div className="kinetic-card p-5 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl space-y-3 animate-pulse">
        <div className="h-4 w-52 bg-slate-200 dark:bg-slate-800 rounded"></div>
        <div className="h-56 w-full bg-slate-100 dark:bg-slate-800/60 rounded-xl"></div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="p-4 bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-600 dark:text-slate-300 font-['IBM_Plex_Mono']">
        {loadError}
      </div>
    );
  }

  if (!telemetry?.available || (series.length === 0 && laps.length === 0)) {
    return null;
  }

  const hasCad = series.some((p) => p.cad != null);
  const hasPwr = series.some((p) => p.pwr != null);
  const hasAlt = series.some((p) => p.alt != null);

  return (
    <div className="space-y-4">
      <div className="kinetic-card p-5 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl space-y-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div>
            <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-[#06B6D4] uppercase flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5" />
              {L('GARMIN FIT TELEMETRIA', 'GARMIN FIT TELEMETRY', 'TELEMETRÍA GARMIN FIT')} • {telemetry.rawPointCount || series.length} {L('PONTOS GRAVADOS', 'RECORDED POINTS', 'PUNTOS GRABADOS')}
            </span>
            <h3 className="text-base sm:text-lg font-bold font-['Outfit'] text-[#111827] dark:text-white mt-0.5">
              {L('Mapa da Rota & Gráficos Interativos (ECharts)', 'Route Map & Interactive Charts (ECharts)', 'Mapa de Ruta y Gráficos Interactivos (ECharts)')}
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-['IBM_Plex_Mono'] font-bold">
            <button
              type="button"
              onClick={() => setActiveMetrics((m) => ({ ...m, hr: !m.hr }))}
              className={`px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                activeMetrics.hr ? 'bg-rose-50 dark:bg-rose-950/60 border-rose-300 dark:border-rose-700 text-rose-700 dark:text-rose-300' : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400 dark:text-slate-500'
              }`}
            >
              {L('FC', 'HR', 'FC')}
            </button>
            <button
              type="button"
              onClick={() => setActiveMetrics((m) => ({ ...m, paceOrSpeed: !m.paceOrSpeed }))}
              className={`px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                activeMetrics.paceOrSpeed ? 'bg-cyan-50 dark:bg-cyan-950/60 border-cyan-300 dark:border-cyan-700 text-cyan-700 dark:text-cyan-300' : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400 dark:text-slate-500'
              }`}
            >
              {isCycling ? L('Velocidade', 'Speed', 'Velocidad') : L('Pace', 'Pace', 'Ritmo')}
            </button>
            {hasAlt && (
              <button
                type="button"
                onClick={() => setActiveMetrics((m) => ({ ...m, alt: !m.alt }))}
                className={`px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                  activeMetrics.alt ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300' : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400 dark:text-slate-500'
                }`}
              >
                {L('Altimetria', 'Elevation', 'Altimetría')}
              </button>
            )}
            {hasCad && (
              <button
                type="button"
                onClick={() => setActiveMetrics((m) => ({ ...m, cad: !m.cad }))}
                className={`px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                  activeMetrics.cad ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300' : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400 dark:text-slate-500'
                }`}
              >
                {L('Cadência', 'Cadence', 'Cadencia')}
              </button>
            )}
            {hasPwr && (
              <button
                type="button"
                onClick={() => setActiveMetrics((m) => ({ ...m, pwr: !m.pwr }))}
                className={`px-2.5 py-1 rounded-lg border transition cursor-pointer ${
                  activeMetrics.pwr ? 'bg-violet-50 dark:bg-violet-950/60 border-violet-300 dark:border-violet-700 text-violet-700 dark:text-violet-300' : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-400 dark:text-slate-500'
                }`}
              >
                {L('Potência', 'Power', 'Potencia')}
              </button>
            )}
          </div>
        </div>

        <div className={`grid grid-cols-1 ${gpsCoords.length >= 2 ? 'lg:grid-cols-12' : ''} gap-4`}>
          {/* GPS Map (OpenFreeMap + MapLibre GL) */}
          {gpsCoords.length >= 2 && (
            <div className="lg:col-span-5 flex flex-col gap-2">
              <div className="flex items-center justify-between text-[11px] font-['IBM_Plex_Mono'] text-slate-500 dark:text-slate-400">
                <span className="font-bold flex items-center gap-1.5">
                  <Compass className="w-3.5 h-3.5 text-[#F97316]" />
                  {L('Percurso GPS (MapLibre)', 'GPS Route (MapLibre)', 'Recorrido GPS (MapLibre)')}
                </span>
                <div className="flex items-center gap-1">
                  {[
                    { id: 'positron', label: L('Claro', 'Light', 'Claro') },
                    { id: 'bright', label: L('Mapa', 'Map', 'Mapa') },
                    { id: 'dark', label: L('Escuro', 'Dark', 'Oscuro') },
                    { id: 'satellite', label: L('Satélite', 'Satellite', 'Satélite') }
                  ].map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setMapTheme(st.id)}
                      className={`px-2 py-0.5 rounded border cursor-pointer transition ${
                        mapTheme === st.id
                          ? 'bg-[#111827] dark:bg-[#F97316] text-white border-[#111827] dark:border-[#F97316]'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                      }`}
                    >
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>
              <div
                ref={mapContainerRef}
                className="w-full h-[270px] sm:h-[310px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 relative"
              />
            </div>
          )}

          {/* Main ECharts Telemetry Graph */}
          <div className={gpsCoords.length >= 2 ? 'lg:col-span-7' : 'w-full'}>
            <div className="flex items-center justify-between text-[11px] font-['IBM_Plex_Mono'] text-slate-500 dark:text-slate-400 mb-1.5">
              <span className="font-bold flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-[#06B6D4]" />
                {L('Curvas Sincronizadas (arraste ou dê zoom na barra abaixo)', 'Synced Curves (drag or zoom on the slider below)', 'Curvas Sincronizadas (arrastra o haz zoom abajo)')}
              </span>
              {gpsCoords.length >= 2 && (
                <span className="hidden sm:inline text-slate-400 dark:text-slate-500">{L('Passe o mouse para rastrear no mapa', 'Hover to track on map', 'Pasa el cursor para seguir en el mapa')}</span>
              )}
            </div>
            <div ref={mainChartRef} className="w-full h-[270px] sm:h-[310px]" />
          </div>
        </div>
      </div>

      {/* Laps / Splits Section */}
      {laps.length > 0 && (
        <div className="kinetic-card p-5 bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl space-y-4 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
            <div>
              <span className="text-[10px] font-['IBM_Plex_Mono'] font-bold text-slate-500 dark:text-slate-400 uppercase flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-[#F97316]" />
                {L(`PARCIAIS DO RELÓGIO (${laps.length} VOLTAS)`, `WATCH SPLITS (${laps.length} LAPS)`, `PARCIALES DEL RELOJ (${laps.length} VUELTAS)`)}
              </span>
              <h3 className="text-base font-bold font-['Outfit'] text-[#111827] dark:text-white">
                {L('Análise Volta a Volta (Splits)', 'Lap-by-Lap Splits Analysis', 'Análisis Vuelta a Vuelta (Splits)')}
              </h3>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <div className="lg:col-span-6">
              <div ref={lapsChartRef} className="w-full h-[230px]" />
            </div>

            <div className="lg:col-span-6">
              {/* Mobile Stacked Laps Cards (< 640px, sem tabela horizontal) */}
              <div className="sm:hidden space-y-2 max-h-[260px] overflow-y-auto pr-0.5">
                {laps.map((l) => {
                  const paceOrSpd = l.avgSpeedMps
                    ? (isCycling ? `${(l.avgSpeedMps * 3.6).toFixed(1)} km/h` : `${formatPaceMinPerKm(l.avgSpeedMps)} /km`)
                    : '—';
                  return (
                    <div
                      key={l.lap}
                      className="p-3 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-[#1E293B] flex items-center justify-between gap-3 text-xs font-['IBM_Plex_Mono']"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-7 h-7 rounded-lg bg-[#111827] dark:bg-slate-800 text-white font-bold flex items-center justify-center shrink-0">
                          #{l.lap}
                        </span>
                        <div>
                          <div className="font-bold text-slate-800 dark:text-slate-100">{l.distanceKm} km</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">{formatDurationSec(l.durationSec)}</div>
                        </div>
                      </div>
                      <div className="text-right space-y-0.5 shrink-0">
                        <div className="font-bold text-[#0891B2] dark:text-[#22D3EE]">{paceOrSpd}</div>
                        <div className="flex items-center justify-end gap-2 text-[11px]">
                          {l.avgHr && (
                            <span className="inline-flex items-center gap-0.5 text-rose-600 dark:text-rose-400 font-bold">
                              <HeartPulse className="w-3 h-3" />
                              {l.avgHr}
                            </span>
                          )}
                          {l.ascentM != null && <span className="text-emerald-700 dark:text-emerald-400 font-semibold">+{l.ascentM}m</span>}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop / Tablet Laps Table */}
              <div className="hidden sm:block max-h-[230px] overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                <table className="w-full text-left text-[11px] font-['IBM_Plex_Mono']">
                  <thead className="bg-slate-50 dark:bg-[#1E293B] text-slate-500 dark:text-slate-400 uppercase sticky top-0 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="py-2 px-2.5">{L('Volta', 'Lap', 'Vuelta')}</th>
                      <th className="py-2 px-2.5">Dist</th>
                      <th className="py-2 px-2.5">{L('Tempo', 'Time', 'Tiempo')}</th>
                      <th className="py-2 px-2.5">{isCycling ? L('Vel', 'Spd', 'Vel') : L('Pace', 'Pace', 'Ritmo')}</th>
                      <th className="py-2 px-2.5">{L('FC', 'HR', 'FC')}</th>
                      <th className="py-2 px-2.5">{L('Elev+', 'Elev+', 'Elev+')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {laps.map((l) => {
                      const paceOrSpd = l.avgSpeedMps
                        ? (isCycling ? `${(l.avgSpeedMps * 3.6).toFixed(1)} km/h` : `${formatPaceMinPerKm(l.avgSpeedMps)} /km`)
                        : '—';
                      return (
                        <tr key={l.lap} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50">
                          <td className="py-1.5 px-2.5 font-bold text-slate-700 dark:text-slate-200">#{l.lap}</td>
                          <td className="py-1.5 px-2.5 text-slate-700 dark:text-slate-300">{l.distanceKm} km</td>
                          <td className="py-1.5 px-2.5 text-slate-600 dark:text-slate-400">{formatDurationSec(l.durationSec)}</td>
                          <td className="py-1.5 px-2.5 font-bold text-[#0891B2] dark:text-[#22D3EE]">{paceOrSpd}</td>
                          <td className="py-1.5 px-2.5 text-rose-600 dark:text-rose-400 font-bold">
                            {l.avgHr ? (
                              <span className="inline-flex items-center gap-1">
                                <HeartPulse className="w-3 h-3" />
                                {l.avgHr}
                              </span>
                            ) : '—'}
                          </td>
                          <td className="py-1.5 px-2.5 text-emerald-700 dark:text-emerald-400">{l.ascentM != null ? `+${l.ascentM}m` : '—'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
