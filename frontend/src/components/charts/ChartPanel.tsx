"use client";

import { useEffect, useRef } from "react";
import { createChart, ColorType, CrosshairMode, IChartApi, ISeriesApi, UTCTimestamp } from "lightweight-charts";

import type { StockDataPoint } from "@/hooks/useStockData";

interface ChartProps {
  data: StockDataPoint[];
  intraday?: boolean;
  showSMA?: boolean;
  showVolume?: boolean;
}

export function ChartPanel({ data, intraday = false, showSMA = true, showVolume = true }: ChartProps) {
  const chartContainerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<IChartApi | null>(null);
  const candlestickSeriesRef = useRef<ISeriesApi<"Candlestick"> | null>(null);
  const volumeSeriesRef = useRef<ISeriesApi<"Histogram"> | null>(null);
  const smaSeriesRef = useRef<ISeriesApi<"Line"> | null>(null);

  useEffect(() => {
    if (!chartContainerRef.current) return;

    // Create chart
    const chart = createChart(chartContainerRef.current, {
      layout: {
        background: { type: ColorType.Solid, color: "transparent" },
        textColor: "#8B9DC3",
      },
      grid: {
        vertLines: { color: "rgba(32, 45, 69, 0.3)" },
        horzLines: { color: "rgba(32, 45, 69, 0.3)" },
      },
      crosshair: {
        mode: CrosshairMode.Normal,
      },
      rightPriceScale: {
        borderColor: "rgba(32, 45, 69, 0.5)",
      },
      timeScale: {
        borderColor: "rgba(32, 45, 69, 0.5)",
        timeVisible: intraday,
        secondsVisible: false,
      },
      autoSize: true,
    });

    chartRef.current = chart;

    // Add Candlestick Series
    const candlestickSeries = chart.addCandlestickSeries({
      upColor: "#10b981", // green
      downColor: "#f43f5e", // red
      borderVisible: false,
      wickUpColor: "#10b981",
      wickDownColor: "#f43f5e",
    });
    candlestickSeriesRef.current = candlestickSeries;

    // Add Volume Series
    const volumeSeries = chart.addHistogramSeries({
      color: "#26a69a",
      priceFormat: {
        type: "volume",
      },
      priceScaleId: "", // Set as an overlay
    });
    
    // Scale volume overlay to bottom 20%
    chart.priceScale("").applyOptions({
      scaleMargins: {
        top: 0.8,
        bottom: 0,
      },
    });
    volumeSeriesRef.current = volumeSeries;

    // Add SMA Series
    const smaSeries = chart.addLineSeries({
      color: "#f59e0b", // amber
      lineWidth: 2,
      lineStyle: 2, // Dotted (LineStyle.Dotted = 2, wait, 3 is Dashed? Lightweight charts has LineStyle.Dotted? Wait, we can just use integer 2 or 3)
      crosshairMarkerVisible: false,
    });
    smaSeriesRef.current = smaSeries;

    // We can't use enums directly if we didn't import them, but we imported `CrosshairMode` and `ColorType`. 
    // LineStyle.Dashed is 3, Dotted is 2. Let's use 2.

    return () => {
      fitted.current = false;
      chart.remove();
    };
  }, [intraday]);

  const fitted = useRef(false);
  useEffect(() => {
    if (!data.length) return;
    // Lightweight Charts renders timestamps as UTC. Shift the display axis to IST.
    const points = data.map((bar,i) => ({
      ...bar,
      time: intraday ? (Date.parse(bar.Date)/1000 + 19800) as UTCTimestamp : bar.Date,
      average: intraday && i >= 19
        ? data.slice(i-19,i+1).reduce((sum,b) => sum+b.Close,0)/20
        : bar.MA_20
    }));
    candlestickSeriesRef.current?.setData(points.map(b => ({
      time:b.time, open:b.Open, high:b.High, low:b.Low, close:b.Close
    })));
    volumeSeriesRef.current?.setData(points.map(b => ({
      time:b.time, value:b.Volume, color:b.Close >= b.Open ? "#10b98170" : "#f43f5e70"
    })));
    smaSeriesRef.current?.setData(points.flatMap(b =>
      b.average != null && Number.isFinite(b.average) ? [{time:b.time,value:b.average}] : []));
    if (!fitted.current) {
      chartRef.current?.timeScale().fitContent();
      fitted.current = true;
    }
  }, [data, intraday]);

  useEffect(() => {
    smaSeriesRef.current?.applyOptions({visible:showSMA});
    volumeSeriesRef.current?.applyOptions({visible:showVolume});
  }, [showSMA, showVolume, intraday]);

  return (
    <div className="glass-panel p-1 w-full h-[450px]">
      <div ref={chartContainerRef} className="w-full h-full" />
    </div>
  );
}
