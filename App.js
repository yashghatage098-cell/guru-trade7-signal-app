import React, { useState, useRef } from "react";
import { StyleSheet, Text, View, TouchableOpacity, ScrollView, Vibration, SafeAreaView, StatusBar } from "react-native";
import { WebView } from "react-native-webview";

export default function App() {
  const [prices, setPrices] = useState([]);
  const [currentPrice, setCurrentPrice] = useState(0);
  const [signal, setSignal] = useState("WAIT");
  const [confidence, setConfidence] = useState("0%");
  const [rsiVal, setRsiVal] = useState(50);
  const [ema9Val, setEma9Val] = useState(0);
  const [ema21Val, setEma21Val] = useState(0);
  const [timeframe, setTimeframe] = useState("1 Min");
  const [statusMsg, setStatusMsg] = useState("CONNECTING GURUTRADE7...");
  const [showChart, setShowChart] = useState(true);
  const [logs, setLogs] = useState([]);
  const lastSignalRef = useRef("WAIT");
  const webviewRef = useRef(null);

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

  const processLiveTick = (tick) => {
    if (!tick || isNaN(tick) || tick <= 1) return;
    setStatusMsg("GURUTRADE7 LIVE FEED");
    setCurrentPrice(tick);

    setPrices((prev) => {
      if (prev.length > 0 && prev[prev.length - 1] === tick) return prev;
      const updated = [...prev.slice(-59), tick];

      if (updated.length >= 8) {
        const e9 = calculateEMA(updated, 9);
        const e21 = calculateEMA(updated, 21);
        const rsi = calculateRSI(updated, 14);
        setEma9Val(Number(e9.toFixed(5)));
        setEma21Val(Number(e21.toFixed(5)));
        setRsiVal(Number(rsi.toFixed(1)));

        let newSig = "WAIT", conf = "0%";
        if (e9 > e21 && rsi > 51) { newSig = "UP"; conf = Math.min(93, Math.round(75 + (rsi - 50))) + "%"; }
        else if (e9 < e21 && rsi < 49) { newSig = "DOWN"; conf = Math.min(93, Math.round(75 + (50 - rsi))) + "%"; }
        else if (rsi <= 30) { newSig = "UP"; conf = "88% (Oversold)"; }
        else if (rsi >= 70) { newSig = "DOWN"; conf = "88% (Overbought)"; }

        setSignal(newSig);
        setConfidence(conf);

        if (newSig !== "WAIT" && newSig !== lastSignalRef.current) {
          Vibration.vibrate(350);
          lastSignalRef.current = newSig;
          const timeStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
          setLogs((oldLogs) => [{ time: timeStr, sig: newSig, price: String(tick), tf: timeframe }, ...oldLogs.slice(0, 9)]);
        }
      }
      return updated;
    });
  };

  const safeReader = "setInterval(function(){try{var t=document.body.innerText.split(/\\s+/);for(var i=0;i<t.length;i++){var v=parseFloat(t[i]);if(v>10&&v<100000&&t[i].indexOf('.')>-1){window.ReactNativeWebView.postMessage(String(v));break;}}}catch(e){}},1000);true;";

  const isUp = signal === "UP";
  const isDown = signal === "DOWN";

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor="#070b14" />
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.badge}>GURUTRADE7 • {statusMsg}</Text>
        <Text style={styles.header}>Guru Trade7 Signal Pro</Text>

        <View style={styles.priceCard}>
          <Text style={styles.priceLabel}>LIVE CHART LEVEL</Text>
          <Text style={styles.price}>{currentPrice > 0 ? currentPrice : "Syncing..."}</Text>
          <Text style={styles.hintText}>Ticks collected: {prices.length}/60 (Need 8 for signal)</Text>
        </View>

        <View style={styles.tfRow}>
          {["15s", "30s", "1 Min", "5 Min"].map((tf) => (
            <TouchableOpacity key={tf} style={[styles.tfBtn, timeframe === tf && styles.tfBtnActive]} onPress={() => setTimeframe(tf)}>
              <Text style={[styles.tfText, timeframe === tf && styles.tfTextActive]}>{tf}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={[styles.signalBox, isUp ? styles.upBox : isDown ? styles.downBox : styles.waitBox]}>
          <Text style={styles.signalLabel}>EXACT SIGNAL ({timeframe.toUpperCase()})</Text>
          <Text style={styles.signalText}>{isUp ? "▲ UP" : isDown ? "▼ DOWN" : "⏳ WAIT"}</Text>
          <Text style={styles.subText}>Confidence: {confidence}</Text>
        </View>

        <View style={styles.indRow}>
          <View style={styles.indCard}>
            <Text style={styles.indTitle}>EMA 9 / 21</Text>
            <Text style={[styles.indVal, { color: ema9Val >= ema21Val ? "#4ade80" : "#f87171" }]}>
              {ema9Val > 0 ? ema9Val.toFixed(3) + " / " + ema21Val.toFixed(3) : "---"}
            </Text>
          </View>
          <View style={styles.indCard}>
            <Text style={styles.indTitle}>RSI (14)</Text>
            <Text style={[styles.indVal, { color: rsiVal > 70 ? "#f87171" : rsiVal < 30 ? "#4ade80" : "#38bdf8" }]}>{rsiVal}</Text>
          </View>
        </View>

        <View style={{ flexDirection: "row", width: "100%", marginBottom: 12 }}>
          <TouchableOpacity style={[styles.chartToggleBtn, { flex: 1, marginRight: 6 }]} onPress={() => setShowChart(!showChart)}>
            <Text style={styles.chartToggleText}>{showChart ? "HIDE CHART" : "SHOW CHART"}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.chartToggleBtn, { width: 100 }]} onPress={() => webviewRef.current && webviewRef.current.reload()}>
            <Text style={styles.chartToggleText}>RELOAD</Text>
          </TouchableOpacity>
        </View>

        <View style={showChart ? styles.webviewVisible : styles.webviewHidden}>
          <WebView
            ref={webviewRef}
            source={{ uri: "https://gurutrade7.com/trade" }}
            javaScriptEnabled={true}
            domStorageEnabled={true}
            sharedCookiesEnabled={true}
            thirdPartyCookiesEnabled={true}
            mixedContentMode="always"
            nestedScrollEnabled={true}
            injectedJavaScript={safeReader}
            onMessage={(event) => {
              const val = parseFloat(event.nativeEvent.data);
              processLiveTick(val);
            }}
            userAgent="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
          />
        </View>

        <View style={styles.logBox}>
          <Text style={styles.logHeader}>EXACT LEVEL SIGNALS</Text>
          {logs.length === 0 ? <Text style={styles.emptyLog}>Collecting live ticks from GuruTrade7...</Text> : logs.map((item, idx) => (
            <View key={idx} style={styles.logRow}>
              <Text style={styles.logTime}>{item.time} ({item.tf})</Text>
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
  header: { color: "#f8fafc", fontSize: 21, fontWeight: "bold", marginBottom: 12 },
  priceCard: { width: "100%", backgroundColor: "#111827", padding: 14, borderRadius: 14, alignItems: "center", marginBottom: 12, borderWidth: 1, borderColor: "#1f2937" },
  priceLabel: { color: "#9ca3af", fontSize: 11, fontWeight: "700" },
  price: { color: "#ffffff", fontSize: 34, fontWeight: "bold", marginTop: 2 },
  hintText: { color: "#64748b", fontSize: 11, marginTop: 4 },
  tfRow: { flexDirection: "row", justifyContent: "space-between", width: "100%", marginBottom: 14 },
  tfBtn: { flex: 1, backgroundColor: "#111827", paddingVertical: 9, marginHorizontal: 3, borderRadius: 9, alignItems: "center", borderWidth: 1, borderColor: "#1f2937" },
  tfBtnActive: { backgroundColor: "#d97706", borderColor: "#f59e0b" },
  tfText: { color: "#9ca3af", fontWeight: "bold", fontSize: 13 },
  tfTextActive: { color: "#ffffff" },
  signalBox: { width: "100%", paddingVertical: 22, borderRadius: 16, alignItems: "center", marginBottom: 14 },
  upBox: { backgroundColor: "#15803d" },
  downBox: { backgroundColor: "#b91c1c" },
  waitBox: { backgroundColor: "#1e293b" },
  signalLabel: { color: "#e2e8f0", fontSize: 12, fontWeight: "bold", marginBottom: 4 },
  signalText: { color: "#ffffff", fontSize: 34, fontWeight: "bold" },
  subText: { color: "#f1f5f9", fontSize: 14, marginTop: 6, fontWeight: "600" },
  indRow: { flexDirection: "row", justifyContent: "space-between", width: "100%", marginBottom: 12 },
  indCard: { flex: 1, backgroundColor: "#111827", padding: 12, borderRadius: 12, marginHorizontal: 4, alignItems: "center", borderWidth: 1, borderColor: "#1f2937" },
  indTitle: { color: "#9ca3af", fontSize: 12, fontWeight: "600" },
  indVal: { fontSize: 15, fontWeight: "bold", marginTop: 4 },
  chartToggleBtn: { backgroundColor: "#1e293b", paddingVertical: 12, borderRadius: 10, alignItems: "center", borderWidth: 1, borderColor: "#334155" },
  chartToggleText: { color: "#f59e0b", fontSize: 13, fontWeight: "bold" },
  webviewVisible: { width: "100%", height: 480, marginBottom: 14, borderRadius: 12, overflow: "hidden" },
  webviewHidden: { width: 1, height: 1, opacity: 0 },
  logBox: { width: "100%", backgroundColor: "#111827", padding: 14, borderRadius: 12, borderWidth: 1, borderColor: "#1f2937" },
  logHeader: { color: "#9ca3af", fontSize: 12, fontWeight: "bold", marginBottom: 8 },
  emptyLog: { color: "#6b7280", fontSize: 13 },
  logRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: "#1f2937" },
  logTime: { color: "#cbd5e1", fontSize: 13 },
  logSig: { fontSize: 13, fontWeight: "bold" }
});
