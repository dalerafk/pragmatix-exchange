import { useEffect, useRef } from "react";
import { createChart, CandlestickSeries } from "lightweight-charts";

import styles from "../../../styles/Exchange.module.css";

const ExchangeChart = ({ candles }) => {
  const chartContainerRef = useRef(null);
  const chartRef = useRef(null);
  const candleSeriesRef = useRef(null);

  useEffect(() => {
    if (!chartContainerRef.current) return;

    const chart = createChart(chartContainerRef.current, {
      width: chartContainerRef.current.clientWidth,
      height: 560,
      layout: {
        background: { color: "rgb(30, 32, 37)" },
        textColor: "#bababa",
      },
      grid: {
        vertLines: { color: "rgb(50, 53, 61)" },
        horzLines: { color: "rgb(50, 53, 61)" },
      },
      rightPriceScale: {
        borderColor: "rgb(50, 53, 61)",
      },
      timeScale: {
        borderColor: "rgb(50, 53, 61)",
        timeVisible: true,
        secondsVisible: false,
      },
      crosshair: {
        mode: 1,
      },
    });

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: "#5cba87",
      downColor: "#eb6158",
      borderUpColor: "#5cba87",
      borderDownColor: "#eb6158",
      wickUpColor: "#5cba87",
      wickDownColor: "#eb6158",
    });

    chartRef.current = chart;
    candleSeriesRef.current = candleSeries;

    const handleResize = () => {
      if (!chartContainerRef.current) return;

      chart.applyOptions({
        width: chartContainerRef.current.clientWidth,
      });
    };

    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      chart.remove();
    };
  }, []);

  useEffect(() => {
    if (!candleSeriesRef.current) return;

    if (Array.isArray(candles) && candles.length > 0) {
      candleSeriesRef.current.setData(candles);
      chartRef.current?.timeScale().fitContent();
    }
  }, [candles]);

  return <div className={styles.liveChart} ref={chartContainerRef} />;
};

export default ExchangeChart;
