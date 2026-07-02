import React, { useEffect, useState, useRef } from "react";
import Papa from "papaparse";
// @ts-ignore
import CanvasJSReact from "@canvasjs/react-charts";

const CanvasJSChart = CanvasJSReact.CanvasJSChart;

function App() {
  const [data, setData] = useState<any[]>([]);
  const [category, setCategory] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const [messages, setMessages] = useState([
    { sender: "ai", text: "Halo! Saya AI Business Assistant Anda. Dasbor sudah siap, silakan gunakan filter atau tanyakan analisis data ke saya." }
  ]);
  const [inputChat, setInputChat] = useState("");
  const chatEndRef = useRef<HTMLDivElement>(null);

  // 1. LOAD CSV DENGAN TRANSFORMASI HEADER
  useEffect(() => {
    Papa.parse("/superstore.csv", {
      download: true,
      header: true,
      transformHeader: (header) => header.trim(),
      complete: (result) => {
        // Memfilter baris kosong jika ada
        const cleanData = result.data.filter((row: any) => row["Order Date"] || row["order date"] || row.OrderDate);
        setData(cleanData);
      },
    });
  }, []);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Fungsi pembersihan angka
  const cleanNum = (val: any) => {
    if (!val) return 0;
    if (typeof val === 'number') return val;
    return Number(String(val).replace(/[^0-9.-]+/g, "")) || 0;
  };

  // Helper untuk parsing tanggal yang fleksibel dan aman (Mengatasi masalah layar blank hitam saat filter digunakan)
  const parseDate = (dateStr: string) => {
    if (!dateStr) return new Date(0);
    
    // Jika formatnya sudah YYYY-MM-DD (seperti dari input type="date")
    if (String(dateStr).includes('-')) {
      return new Date(dateStr);
    }

    const parts = String(dateStr).split('/');
    if (parts.length === 3) {
      const part1 = parseInt(parts[0], 10);
      const part2 = parseInt(parts[1], 10);
      const part3 = parseInt(parts[2], 10);
      
      // Jika angka pertama > 12, kemungkinan besar formatnya DD/MM/YYYY (Indo/Eropa)
      if (part1 > 12) {
        return new Date(part3, part2 - 1, part1);
      } else {
        // Format: MM/DD/YYYY (Default US Superstore)
        return new Date(part3, part1 - 1, part2);
      }
    }
    
    const parsed = new Date(dateStr);
    return isNaN(parsed.getTime()) ? new Date(0) : parsed;
  };

  // =========================================================================
  // 2. LOGIKA FILTER REAL-TIME
  // =========================================================================
  const filtered = data.filter((d) => {
    const itemCat = String(
      d.Category ?? d.category ?? ""
    ).trim().toLowerCase();
  
    const selectedCategory = String(category)
      .trim()
      .toLowerCase();
  
    const matchCategory =
      !selectedCategory ||
      itemCat === selectedCategory;
  
    let matchDate = true;
  
    const itemDate =
      d["Order Date"] ||
      d["order date"] ||
      d.OrderDate;
  
    if (itemDate) {
      const orderTime = parseDate(itemDate).getTime();
  
      if (
        startDate &&
        orderTime < new Date(startDate).getTime()
      ) {
        matchDate = false;
      }
  
      if (
        endDate &&
        orderTime > new Date(endDate).getTime()
      ) {
        matchDate = false;
      }
    }
  
    return matchCategory && matchDate;
  });

  // =========================================================================
  // 3. HITUNG KPI DARI HASIL FILTER
  // =========================================================================
  const totalSales = filtered.reduce((sum, d) => {
    const val = d.Sales !== undefined ? d.Sales : (d.sales || 0);
    return sum + cleanNum(val);
  }, 0);

  const totalProfit = filtered.reduce((sum, d) => {
    const val = d.Profit !== undefined ? d.Profit : (d.profit || 0);
    return sum + cleanNum(val);
  }, 0);

  const totalOrders = filtered.length;

  // Grouping data untuk Chart per Kategori
  const categoryMap: any = {};
  filtered.forEach((d) => {
    const cat = d.Category || d.category;
    const val = d.Sales !== undefined ? d.Sales : d.sales;
    if (cat) {
      categoryMap[cat] = (categoryMap[cat] || 0) + cleanNum(val);
    }
  });

  const categoryDataPoints = Object.keys(categoryMap).map((key) => ({
    label: key,
    y: categoryMap[key],
  }));

  // Grouping data untuk Line Chart (Menggunakan urutan tanggal yang benar)
  const dateMap: any = {};
  filtered.forEach((d) => {
    const date = d["Order Date"] || d["order date"] || d.OrderDate;
    const val = d.Sales !== undefined ? d.Sales : d.sales;
    if (date) {
      dateMap[date] = (dateMap[date] || 0) + cleanNum(val);
    }
  });

  // Urutkan line data berdasarkan objek Date asli agar tren garis mengalir lurus dari kiri ke kanan
  const lineDataPoints = Object.keys(dateMap)
    .sort((a, b) => parseDate(a).getTime() - parseDate(b).getTime())
    .map(date => ({ label: date, y: dateMap[date] }));

  // CONFIG CHART (Aman dan Responsif)
  const lineOptions = { 
    animationEnabled: true, 
    theme: "dark2", 
    title: { text: "Tren Penjualan (Line Chart)" }, 
    axisY: { title: "Sales ($)", prefix: "$" }, 
    data: [{ type: "line", dataPoints: lineDataPoints }] 
  };
  
  const barOptions = { 
    animationEnabled: true, 
    theme: "dark2", 
    title: { text: "Penjualan per Kategori (Bar Chart)" }, 
    axisY: { title: "Sales ($)", prefix: "$" }, 
    data: [{ type: "column", dataPoints: categoryDataPoints }] 
  };
  
  const pieOptions = { 
    animationEnabled: true, 
    theme: "dark2", 
    title: { text: "Distribusi Pasar (Pie Chart)" }, 
    data: [{ type: "pie", indexLabel: "{label}: #percent%", yValueFormatString: "$#,##0.00", dataPoints: categoryDataPoints }] 
  };

  // =========================================================================
  // 4. LOGIKA INTEGRASI API AI (SELURUH DATA AGREGASI TERBACA OLEH AI)
  // =========================================================================
  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputChat.trim()) return;

    const userText = inputChat.trim();
    const currentMessages = [...messages, { sender: "user", text: userText }];
    setMessages(currentMessages);
    setInputChat("");

    const messagesWithLoading = [...currentMessages, { sender: "ai", text: "🤖 Sedang menganalisis data melalui API AI..." }];
    setMessages(messagesWithLoading);

    try {
      // 1. Hitung Nilai Ekstrem (Puncak & Lembah) dari SELURUH rentang data terfilter
      let highestPeak = { date: "-", value: 0 };
      let lowestTrough = { date: "-", value: Infinity };

      lineDataPoints.forEach((point: any) => {
        if (point.y > highestPeak.value) {
          highestPeak = { date: point.label, value: point.y };
        }
        if (point.y < lowestTrough.value) {
          lowestTrough = { date: point.label, value: point.y };
        }
      });
      
      if (lowestTrough.value === Infinity) lowestTrough = { date: "-", value: 0 };

      // 2. Hitung Distribusi Pasar Lengkap
      const totalCategorySales = categoryDataPoints.reduce((sum: number, pt: any) => sum + pt.y, 0);
      const pieChartDistribution = categoryDataPoints.map((pt: any) => ({
        label: pt.label,
        salesValue: pt.y,
        marketSharePercentage: totalCategorySales > 0 ? ((pt.y / totalCategorySales) * 100).toFixed(1) + "%" : "0%"
      }));

      // 3. Menyiapkan ringkasan performa pelanggan teratas untuk AI
      const customerMap: any = {};
      filtered.forEach((d: any) => {
        const cust = d["Customer Name"] || d["customer name"] || "Unknown";
        const val = cleanNum(d.Sales || d.sales);
        customerMap[cust] = (customerMap[cust] || 0) + val;
      });
      const topCustomers = Object.keys(customerMap)
        .map(name => ({ name, totalSales: customerMap[name] }))
        .sort((a, b) => b.totalSales - a.totalSales)
        .slice(0, 5);

      // 4. KIRIM DATA KE BACKEND
      const response = await fetch("http://127.0.0.1:5000/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: userText,
          dashboardData: {
            totalSales,
            totalProfit,
            totalOrders,
          
            highestSalesPeak: highestPeak,
            lowestSalesTrough: lowestTrough,
          
            lineChartData: lineDataPoints,
            barChartSalesPerCategory: categoryDataPoints,
            pieChartMarketDistribution: pieChartDistribution,
          
            topPerformingCustomers: topCustomers,
          
            totalRowsAnalyzed: filtered.length,
          
            filters: {
              category: category || "Semua",
              startDate: startDate || "Semua",
              endDate: endDate || "Semua"
            },
          
            transactions: filtered.slice(0, 50).map((item: any) => ({
              orderDate:
                item["Order Date"] ||
                item["order date"] ||
                item.OrderDate,
          
              customer:
                item["Customer Name"] ||
                item["customer name"],
          
              category:
                item.Category ||
                item.category,
          
              sales: cleanNum(
                item.Sales ??
                item.sales
              ),
          
              profit: cleanNum(
                item.Profit ??
                item.profit
              )
            }))
          }
        })
      });

      const resData = await response.json();
      const aiResponseText = resData.response || resData.answer || resData.reply;

      if (aiResponseText) {
        setMessages([...currentMessages, { sender: "ai", text: aiResponseText }]);
      } else {
        setMessages([...currentMessages, { sender: "ai", text: "⚠️ Server backend mengirim respon kosong." }]);
      }
    } catch (error) {
      console.error("Gagal fetch API:", error);
      setMessages([...currentMessages, { sender: "ai", text: "❌ Gagal terhubung ke backend AI. Pastikan server backend kamu sudah dijalankan di port 5000." }]);
    }
  };

  // =========================================================================
  // 5. TAMPILAN DASHBOARD
  // =========================================================================
  return (
    <div style={{ padding: 40, fontFamily: "sans-serif", backgroundColor: "#111827", color: "#f3f4f6", minHeight: "100vh" }}>
      <h1 style={{ textAlign: "center", marginBottom: 30, display: "flex", justifyContent: "center", alignItems: "center", gap: "10px" }}>
        <span style={{fontSize: "40px"}}>📊</span> Superstore Analytics Dashboard
      </h1>

      {/* FILTER CONTROLS */}
      <div style={{ display: "flex", gap: 20, marginBottom: 30, justifyContent: "center" }}>
        <select value={category} onChange={(e) => setCategory(e.target.value)} style={{ padding: "10px", borderRadius: "5px", backgroundColor: "#374151", color: "white", border: "1px solid #4b5563", cursor: "pointer" }}>
          <option value="">Semua Kategori</option>
          <option value="Furniture">Mebel (Furniture)</option>
          <option value="Technology">Teknologi (Technology)</option>
          <option value="Office Supplies">Perlengkapan Kantor (Office Supplies)</option>
        </select>
        <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} style={{ padding: "10px", borderRadius: "5px", backgroundColor: "#374151", color: "white", border: "1px solid #4b5563" }} />
        <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} style={{ padding: "10px", borderRadius: "5px", backgroundColor: "#374151", color: "white", border: "1px solid #4b5563" }} />
      </div>

      {/* SCORECARDS / KPI SUMMARY */}
      <div translate="no" style={{ display: "flex", gap: 20, marginBottom: 40, justifyContent: "center" }}>
        <div style={{ padding: "25px", border: "1px solid #374151", borderRadius: "12px", backgroundColor: "#1f2937", minWidth: "220px", textAlign: "center" }}>
          <div style={{ fontSize: "14px", color: "#9ca3af", marginBottom: "8px" }}>Total Penjualan</div>
          <div style={{ fontSize: "28px", fontWeight: "bold" }}>{"$" + totalSales.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
        </div>
        <div style={{ padding: "25px", border: "1px solid #374151", borderRadius: "12px", backgroundColor: "#1f2937", minWidth: "220px", textAlign: "center" }}>
          <div style={{ fontSize: "14px", color: "#9ca3af", marginBottom: "8px" }}>Total Keuntungan</div>
          <div style={{ fontSize: "28px", fontWeight: "bold", color: totalProfit >= 0 ? "#10b981" : "#ef4444" }}>
            {totalProfit < 0 ? "-" : ""}{"$" + Math.abs(totalProfit).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        </div>
        <div style={{ padding: "25px", border: "1px solid #374151", borderRadius: "12px", backgroundColor: "#1f2937", minWidth: "220px", textAlign: "center" }}>
          <div style={{ fontSize: "14px", color: "#9ca3af", marginBottom: "8px" }}>Jumlah Pesanan</div>
          <div style={{ fontSize: "28px", fontWeight: "bold" }}>{totalOrders.toLocaleString('en-US')}</div>
        </div>
      </div>

      {/* VISUALIZATIONS */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 30, marginBottom: 50 }}>
        <div style={{ gridColumn: "span 2", backgroundColor: "#1f2937", padding: "15px", borderRadius: "12px" }}>
          <CanvasJSChart options={lineOptions} />
        </div>
        <div style={{ backgroundColor: "#1f2937", padding: "15px", borderRadius: "12px" }}>
          <CanvasJSChart options={barOptions} />
        </div>
        <div style={{ backgroundColor: "#1f2937", padding: "15px", borderRadius: "12px" }}>
          <CanvasJSChart options={pieOptions} />
        </div>
      </div>

      {/* DATA TABLE */}
      <div style={{ marginBottom: 50, backgroundColor: "#1f2937", padding: "20px", borderRadius: "12px" }}>
        <h2 style={{ textAlign: "center", marginBottom: 20 }}>Rincian Transaksi (Data Table)</h2>
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", color: "white" }}>
            <thead>
              <tr style={{ backgroundColor: "#111827", textAlign: "left" }}>
                <th style={{ padding: "15px", borderBottom: "2px solid #374151" }}>Customer Name</th>
                <th style={{ padding: "15px", borderBottom: "2px solid #374151" }}>Category</th>
                <th style={{ padding: "15px", borderBottom: "2px solid #374151" }}>Sales</th>
                <th style={{ padding: "15px", borderBottom: "2px solid #374151" }}>Profit</th>
              </tr>
            </thead>
            <tbody>
              {filtered.slice(0, 30).map((d: any, i: number) => {
                const sVal = cleanNum(d.Sales || d.sales);
                const pVal = cleanNum(d.Profit || d.profit);
                return (
                  <tr key={i} style={{ borderBottom: "1px solid #374151" }}>
                    <td style={{ padding: "12px" }}>{d["Customer Name"] || d["customer name"] || "-"}</td>
                    <td style={{ padding: "12px" }}>{d.Category || d.category}</td>
                    <td style={{ padding: "12px" }}>${sVal.toFixed(2)}</td>
                    <td style={{ padding: "12px", color: pVal >= 0 ? "#10b981" : "#ef4444" }}>
                      {pVal < 0 ? "-" : ""}${Math.abs(pVal).toFixed(2)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* AI CHAT PANEL */}
      <div style={{ maxWidth: "800px", margin: "0 auto", backgroundColor: "#1f2937", borderRadius: "15px", overflow: "hidden", border: "1px solid #374151", boxShadow: "0 10px 25px rgba(0,0,0,0.3)" }}>
        <div style={{ backgroundColor: "#111827", padding: "15px", fontWeight: "bold", borderBottom: "1px solid #374151" }}>🤖 AI Business Assistant</div>
        <div style={{ height: "320px", overflowY: "auto", padding: "20px", display: "flex", flexDirection: "column", gap: "15px" }}>
          {messages.map((msg, index) => (
            <div key={index} style={{ alignSelf: msg.sender === "user" ? "flex-end" : "flex-start", maxWidth: "80%" }}>
              <div style={{ backgroundColor: msg.sender === "user" ? "#3b82f6" : "#374151", padding: "12px 18px", borderRadius: "18px", fontSize: "14px", whiteSpace: "pre-wrap", lineHeight: "1.6" }}>{msg.text}</div>
            </div>
          ))}
          <div ref={chatEndRef} />
        </div>
        <form onSubmit={handleSendMessage} style={{ padding: "15px", display: "flex", gap: "10px", backgroundColor: "#111827" }}>
          <input type="text" value={inputChat} onChange={(e) => setInputChat(e.target.value)} placeholder="Contoh: Kapan nilai tertinggi dan terendah terjadi?" style={{ flex: 1, padding: "12px", borderRadius: "8px", border: "none", backgroundColor: "#374151", color: "white" }} />
          <button type="submit" style={{ padding: "10px 25px", backgroundColor: "#3b82f6", color: "white", border: "none", borderRadius: "8px", fontWeight: "bold", cursor: "pointer" }}>Kirim</button>
        </form>
      </div>
    </div>
  );
}

export default App;