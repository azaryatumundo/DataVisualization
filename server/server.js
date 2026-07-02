import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json({ limit: "20mb" }));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

app.post("/api/chat", async (req, res) => {
  try {
    const question = req.body.question || "";

    if (!question.trim()) {
      return res.json({
        response: "Silakan masukkan pertanyaan mengenai dashboard."
      });
    }

    const dashboard = req.body.dashboardData || {};

    const {
      totalSales = 0,
      totalProfit = 0,
      totalOrders = 0,
      totalRowsAnalyzed = 0,

      highestSalesPeak = {},
      lowestSalesTrough = {},

      lineChartData = [],
      barChartSalesPerCategory = [],
      pieChartMarketDistribution = [],

      topPerformingCustomers = [],

      filters = {},

      transactions = []
    } = dashboard;

    const systemInstruction = `
Kamu adalah AI Business Intelligence Analyst profesional yang bertindak sebagai Data Assistant untuk Dashboard Superstore ini.

TUGAS UTAMA:
Kamu wajib membantu pengguna melakukan analisis data menggunakan bahasa natural berdasarkan visualisasi dan data yang ada pada dashboard.

ATURAN WAJIB (KETENTUAN PROYEK):
1. Jawab pertanyaan pengguna HANYA dan HARUS berdasarkan ringkasan data dashboard yang disediakan pada lampiran teks JSON di bawah.
2. Kamu harus mampu:
   - Menjelaskan isi visualisasi data (Line Chart, Bar Chart, Pie Chart) jika ditanyakan.
   - Memberikan insight bisnis yang bernilai dan masuk akal berdasarkan angka data tersebut.
   - Menjawab pertanyaan analitis dari pengguna secara presisi (seperti mencari nilai tertinggi, terendah, total, atau performa pelanggan).
3. Jika pengguna menanyakan tren waktu atau pergerakan data, rujuklah data dari LINE CHART.
4. Jika pengguna menanyakan perbandingan kategori, rujuklah data dari BAR CHART atau PIE CHART.
5. Jika pengguna menanyakan tentang pelanggan terbesar, rujuklah data dari TOP CUSTOMERS.
6. JANGAN PERNAH menggunakan pengetahuan umum di luar angka yang tertera pada lampiran data JSON. Jika data tidak ada atau disaring oleh filter sehingga kosong, katakan dengan jujur bahwa data tidak tersedia pada filter aktif saat ini.
7. Gunakan bahasa Indonesia yang profesional, ramah, mudah dipahami, dan langsung ke inti data.
`;

    const prompt = `
Berikut adalah data aktif dari visualisasi dan KPI Dashboard yang sedang dilihat oleh pengguna saat ini:

=========================================
1. KONDISI FILTER SAAT INI
=========================================
${JSON.stringify(filters, null, 2)}

=========================================
2. RINGKASAN KPI UTAMA
=========================================
- Total Sales (Penjualan): $${totalSales}
- Total Profit (Keuntungan): $${totalProfit}
- Jumlah Pesanan (Total Orders): ${totalOrders}
- Total Baris Data Teranalisis: ${totalRowsAnalyzed}

=========================================
3. DATA VISUALISASI: LINE CHART (Tren Waktu)
=========================================
${JSON.stringify(lineChartData, null, 2)}

=========================================
4. DATA VISUALISASI: BAR CHART (Sales per Kategori)
=========================================
${JSON.stringify(barChartSalesPerCategory, null, 2)}

=========================================
5. DATA VISUALISASI: PIE CHART (Distribusi Pasar)
=========================================
${JSON.stringify(pieChartMarketDistribution, null, 2)}

=========================================
6. ANALISIS EKSTREM (Puncak & Lembah)
=========================================
- Nilai Penjualan Tertinggi: ${JSON.stringify(highestSalesPeak)}
- Nilai Penjualan Terendah: ${JSON.stringify(lowestSalesTrough)}

=========================================
7. DATA ANALITIS: TOP CUSTOMERS (Pelanggan Teratas)
=========================================
${JSON.stringify(topPerformingCustomers, null, 2)}

=========================================
8. SAMPEL TRANSAKSI AKTIF (Tabel Data)
=========================================
${JSON.stringify(transactions, null, 2)}

-----------------------------------------
PERTANYAAN PENGGUNA: 
"${question}"
-----------------------------------------

Format Jawaban yang Diharapkan:
- Berikan jawaban langsung yang menjawab pertanyaan analitis pengguna.
- Sebutkan angka, tanggal, atau kategori spesifik yang ada pada visualisasi di atas untuk mendukung jawabanmu.
- Berikan 1-2 kalimat insight bisnis singkat yang relevan dari data tersebut.
- Jangan membuat atau mengarang angka baru di luar data di atas.
`;

   // PERBAIKAN: Format pemanggilan SDK @google/genai yang benar
   const result = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
    config: {
      temperature: 0.1,
      topP: 0.8,
      topK: 40,
      systemInstruction: systemInstruction, // Dimasukkan langsung ke sini
    },
  });

  // Mengambil response teks langsung dari properti .text
  const answer = result.text || "Maaf, saya tidak dapat memberikan jawaban.";

  res.json({
    response: answer,
    answer,
    reply: answer
  });

  } catch (err) {

    console.error(err);

    res.status(500).json({
      error: "Terjadi kesalahan saat memproses permintaan AI."
    });

  }
});

app.listen(5000, () => {
  console.log("====================================");
  console.log("AI Server berjalan");
  console.log("http://localhost:5000");
  console.log("====================================");
});