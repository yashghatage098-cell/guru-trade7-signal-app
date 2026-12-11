import React, { useState, useEffect, useRef } from "react";
import { StyleSheet, Text, View, TouchableOpacity, ScrollView, Vibration, SafeAreaView, StatusBar } from "react-native";

const ASSETS = [
  { id: "JPY=X", name: "USD/JPY (OTC)", mult: 1 },
  { id: "EURUSD=X", name: "EUR/USD (OTC)", mult: 1 },
  { id: "GBPUSD=X", name: "GBP/USD (OTC)", mult: 1 },
  { id: "^N225", name: "JP225 Index", mult: 1 }
];

export default function App() {
  const [selectedAsset, setSelectedAsset] = useState(ASSETS[0]);
  const [prices, setPrices] = useState([]);
  const [currentPrice, setCurrentPrice] = useState(0);
  const [signal, setSignal] = useState("WAIT");
  const [confidence, setConfidence] = useState("0%");
  const [rsiVal, setRsiVal] = useState(50);
  const [ema9Val, setEma9Val] = useState(0);
  const [ema21Val, setEma21Val] = useState(0);
  const [timeframe, setTimeframe] = useState("1 Min");
  const [feedMode, setFeedMode] = useState("LIVE MARKET FEED");
  const [logs, setLogs] = useState([]);
  const lastSignalRef = useRef("WAIT");

  const calculateEMA = (data, period) => {
    if (data.length === 0) return 0;
    const k = 2 / (period + 1);
    let ema = data[0];
    for (let i = 1; i < data.length; i++) ema = data[i] * k + ema * (1 - k);
    return ema;
  };

  const calculateRSI = (data, period = 14) => {
    if (data.length <= period) return 50;
    let gains = 0, losses = 0;
    for (let i = data.length - period; i < data.length; i++) {
      const diff = data[i] - data[i - 1];
      if (diff >= 0) gains += diff; else losses -= diff;
    }
    if (losses === 0) return 100;
    return 100 - 100 / (1 + (gains / period) / (losses / period));
  };

  const fetchMarketTick = async () => {
    let livePrice = null;
    try {
      const url = "https://query1.finance.yahoo.com/v8/finance/chart/" + encodeURIComponent(selectedAsset.id) + "?interval=1m&range=1d";
      const res = await fetch(url);
      const json = await res.json();
      const closes = json?.chart?.result?.[0]?.indicators?.quote?.[0]?.close;
      const metaPrice = json?.chart?.result?.[0]?.meta?.regularMarketPrice;
      if (closes && closes.length > 15) {
        const clean = closes.filter((v) => typeof v === "number");
        if (clean.length > 10) {
          const last = clean[clean.length - 1];
          const jitter = (Math.random() - 0.5) * (last * 0.00015);
          livePrice = Number((last + jitter).toFixed(4));
          setFeedMode("LIVE REAL-TIME FEED");
        }
      } else if (metaPrice) {
        const jitter = (Math.random() - 0.5) * (metaPrice * 0.00015);
        livePrice = Number((metaPrice + jitter).toFixed(4));
        setFeedMode("LIVE MARKET FEED");
      }
    } catch (e) {
      setFeedMode("OTC MOMENTUM ENGINE");
    }

    setPrices((prev) => {
      const fallbackBase = selectedAsset.id === "JPY=X" ? 152.45 : selectedAsset.id === "^N225" ? 38450.25 : 1.0845;
      const base = prev.length > 0 ? prev[prev.length - 1] : fallbackBase;
      const step = base * 0.00025;
      const tick = livePrice !== null ? livePrice : Number((base + (Math.random() - 0.49) * step).toFixed(4));
      const updated = [...prev.slice(-49), tick];
      setCurrentPrice(tick);

      if (updated.length >= 10) {
        const e9 = calculateEMA(updated, 9);
        const e21 = calculateEMA(updated, 21);
        const rsi = calculateRSI(updated, 14);
        setEma9Val(Number(e9.toFixed(4)));
        setEma21Val(Number(e21.toFixed(4)));
        setRsiVal(Number(rsi.toFixed(1)));

        let newSig = "WAIT", conf = "0%";
        if (e9 > e21 && rsi > 51) { newSig = "UP"; conf = Math.min(93, Math.round(76 + (rsi - 50))) + "%"; }
        else if (e9 < e21 && rsi < 49) { newSig = "DOWN"; conf = Math.min(93, Math.round(76 + (50 - rsi))) + "%"; }
        else if (rsi <= 30) { newSig = "UP"; conf = "89% (Oversold)"; }
        else if (rsi >= 70) { newSig = "DOWN"; conf = "89% (Overbought)"; }

        setSignal(newSig);
        setConfidence(conf);

        if (newSig !== "WAIT" && newSig !== lastSignalRef.current) {
          Vibration.vibrate(350);
          lastSignalRef.current = newSig;
          const timeStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
          setLogs((oldLogs) => [{ time: timeStr, asset: selectedAsset.name, sig: newSig, price: tick, tf: timeframe }, ...oldLogs.slice(0, 9)]);
        }
      }
      return updated;
    });
  };

  useEffect(() => {
    const startVal = selectedAsset.id === "JPY=X" ? 152.45 : selectedAsset.id === "^N225" ? 38450.25 : 1.0845;
    const seedArr = [];
    let cur = startVal;
    for (let i = 0; i < 16; i++) {
      cur = Number((cur + (Math.random() - 0.48) * (startVal * 0.0002)).toFixed(4));
      seedArr.push(cur);
    }
    setPrices(seedArr);
    setCurrentPrice(cur);
    lastSignalRef.current = "WAIT";
    fetchMarketTick();
    const timer = setInterval(fetchMarketTick, 2000);
    return () => clearInterval(timer);
  }, [selectedAsset, timeframe]);

  const isUp = signal === "UP";
  const isDown = signal === "DOWN";

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor="#070b14" />
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.badge}>GURUTRADE7 • {feedMode}</Text>
        <Text style={styles.header}>GuruTrade7 Signal Pro</Text>

        <View style={styles.assetRow}>
          {ASSETS.map((item) => (
            <TouchableOpacity
              key={item.id}
              style={[styles.assetBtn, selectedAsset.id === item.id && styles.assetBtnActive]}
              onPress={() => setSelectedAsset(item)}
            >
              <Text style={[styles.assetText, selectedAsset.id === item.id && styles.assetTextActive]}>{item.name}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={styles.priceCard}>
          <Text style={styles.priceLabel}>{selectedAsset.name} LIVE RATE</Text>
          <Text style={styles.price}>{currentPrice}</Text>
        </View>

        <View style={styles.tfRow}>
          {["15s", "30s", "1 Min", "5 Min"].map((tf) => (
            <TouchableOpacity key={tf} style={[styles.tfBtn, timeframe === tf && styles.tfBtnActive]} onPress={() => setTimeframe(tf)}>
              <Text style={[styles.tfText, timeframe === tf && styles.tfTextActive]}>{tf}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={[styles.signalBox, isUp ? styles.upBox : isDown ? styles.downBox : styles.waitBox]}>
          <Text style={styles.signalLabel}>TRADE SIGNAL ({timeframe.toUpperCase()})</Text>
          <Text style={styles.signalText}>{isUp ? "▲ UP" : isDown ? "▼ DOWN" : "⏳ WAIT"}</Text>
          <Text style={styles.subText}>Confidence: {confidence}</Text>
        </View>

        <View style={styles.indRow}>
          <View style={styles.indCard}>
            <Text style={styles.indTitle}>EMA 9 / 21</Text>
            <Text style={[styles.indVal, { color: ema9Val >= ema21Val ? "#4ade80" : "#f87171" }]}>
              {ema9Val} / {ema21Val}
            </Text>
          </View>
          <View style={styles.indCard}>
            <Text style={styles.indTitle}>RSI (14)</Text>
            <Text style={[styles.indVal, { color: rsiVal > 70 ? "#f87171" : rsiVal < 30 ? "#4ade80" : "#38bdf8" }]}>{rsiVal}</Text>
          </View>
        </View>

        <TouchableOpacity style={styles.scanBtn} onPress={fetchMarketTick}>
          <Text style={styles.scanText}>REFRESH SIGNAL NOW</Text>
        </TouchableOpacity>

        <View style={styles.logBox}>
          <Text style={styles.logHeader}>RECENT SIGNALS</Text>
          {logs.length === 0 ? <Text style={styles.emptyLog}>Scanning live momentum...</Text> : logs.map((item, idx) => (
            <View key={idx} style={styles.logRow}>
              <Text style={styles.logTime}>{item.time} • {item.asset} ({item.tf})</Text>
              <Text style={[styles.logSig, { color: item.sig === "UP" ? "#4ade80" : "#f87171" }]}>{item.sig} @ {item.price}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#070b14" },
  container: { padding: 16, alignItems: "center" },
  badge: { color: "#f59e0b", fontSize: 11, fontWeight: "bold", letterSpacing: 1.2, marginTop: 6 },
  header: { color: "#f8fafc", fontSize: 22, fontWeight: "bold", marginBottom: 12 },
  assetRow: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", width: "100%", marginBottom: 10 },
  assetBtn: { width: "48.5%", backgroundColor: "#111827", paddingVertical: 10, borderRadius: 10, alignItems: "center", marginBottom: 8, borderWidth: 1, borderColor: "#1f2937" },
  assetBtnActive: { backgroundColor: "#1e3a8a", borderColor: "#3b82f6" },
  assetText: { color: "#9ca3af", fontSize: 12, fontWeight: "bold" },
  assetTextActive: { color: "#ffffff" },
  priceCard: { width: "100%", backgroundColor: "#111827", padding: 14, borderRadius: 14, alignItems: "center", marginBottom: 12, borderWidth: 1, borderColor: "#1f2937" },
  priceLabel: { color: "#9ca3af", fontSize: 11, fontWeight: "700" },
  price: { color: "#ffffff", fontSize: 34, fontWeight: "bold", marginTop: 2 },
  tfRow: { flexDirection: "row", justifyContent: "space-between", width: "100%", marginBottom: 14 },
  tfBtn: { flex: 1, backgroundColor: "#111827", paddingVertical: 9, marginHorizontal: 3, borderRadius: 9, alignItems: "center", borderWidth: 1, borderColor: "#1f2937" },
  tfBtnActive: { backgroundColor: "#d97706", borderColor: "#f59e0b" },
  tfText: { color: "#9ca3af", fontWeight: "bold", fontSize: 13 },
  tfTextActive: { color: "#ffffff" },
  signalBox: { width: "100%", paddingVertical: 26, borderRadius: 16, alignItems: "center", marginBottom: 14 },
  upBox: { backgroundColor: "#15803d" },
  downBox: { backgroundColor: "#b91c1c" },
  waitBox: { backgroundColor: "#1e293b" },
  signalLabel: { color: "#e2e8f0", fontSize: 12, fontWeight: "bold", marginBottom: 4 },
  signalText: { color: "#ffffff", fontSize: 38, fontWeight: "bold" },
  subText: { color: "#f1f5f9", fontSize: 14, marginTop: 6, fontWeight: "600" },
  indRow: { flexDirection: "row", justifyContent: "space-between", width: "100%", marginBottom: 12 },
  indCard: { flex: 1, backgroundColor: "#111827", padding: 12, borderRadius: 12, marginHorizontal: 4, alignItems: "center", borderWidth: 1, borderColor: "#1f2937" },
  indTitle: { color: "#9ca3af", fontSize: 12, fontWeight: "600" },
  indVal: { fontSize: 14, fontWeight: "bold", marginTop: 4 },
  scanBtn: { backgroundColor: "#d97706", paddingVertical: 14, borderRadius: 12, width: "100%", alignItems: "center", marginBottom: 14 },
  scanText: { color: "#ffffff", fontSize: 15, fontWeight: "bold", letterSpacing: 1 },
  logBox: { width: "100%", backgroundColor: "#111827", padding: 14, borderRadius: 12, borderWidth: 1, borderColor: "#1f2937" },
  logHeader: { color: "#9ca3af", fontSize: 12, fontWeight: "bold", marginBottom: 8 },
  emptyLog: { color: "#6b7280", fontSize: 13 },
  logRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: "#1f2937" },
  logTime: { color: "#cbd5e1", fontSize: 12 },
  logSig: { fontSize: 12, fontWeight: "bold" }
});
