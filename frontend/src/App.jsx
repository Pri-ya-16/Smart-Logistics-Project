
import { useEffect, useState } from "react";
import axios from "axios";

import {
  LayoutDashboard,
  Package,
  ChartColumn,
  BrainCircuit,
  Activity,
  Lightbulb,
  Truck,
  Upload,
  FileSpreadsheet,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
} from "lucide-react";

import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from "recharts";

import "./App.css";

const API =
  import.meta.env.VITE_API_BASE_URL ||
  "http://127.0.0.1:8000/api";
  

// These are the exact 33 input features used by your trained model.
const FEATURE_COLUMNS = [
  "Type",
  "Category Id",
  "Category Name",
  "Customer City",
  "Customer Country",
  "Customer Segment",
  "Customer State",
  "Department Id",
  "Department Name",
  "Market",
  "Order City",
  "Order Country",
  "Order Region",
  "Order State",
  "Order Item Cardprod Id",
  "Product Card Id",
  "Product Category Id",
  "Product Name",
  "Shipping Mode",
  "Days for shipment (scheduled)",
  "Latitude",
  "Longitude",
  "Order Item Discount",
  "Order Item Discount Rate",
  "Order Item Product Price",
  "Order Item Quantity",
  "Sales",
  "Product Price",
  "order_year",
  "order_month",
  "order_day",
  "order_dayofweek",
  "order_hour",
];

const NUMERICAL_COLUMNS = [
  "Days for shipment (scheduled)",
  "Latitude",
  "Longitude",
  "Order Item Discount",
  "Order Item Discount Rate",
  "Order Item Product Price",
  "Order Item Quantity",
  "Sales",
  "Product Price",
  "order_year",
  "order_month",
  "order_day",
  "order_dayofweek",
  "order_hour",
];

const menuItems = [
  { name: "Overview", icon: LayoutDashboard },
  { name: "Logistics Dashboard", icon: Truck },
  { name: "Delivery Analytics", icon: ChartColumn },
  { name: "Late Delivery Prediction", icon: BrainCircuit },
  { name: "ML Model Performance", icon: Activity },
  { name: "Business Insights", icon: Lightbulb },
];

// CSV parser that supports quoted values and commas inside quoted fields.
function parseCSVLine(line) {
  const values = [];
  let current = "";
  let insideQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];

    if (char === '"') {
      if (insideQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        insideQuotes = !insideQuotes;
      }
    } else if (char === "," && !insideQuotes) {
      values.push(current);
      current = "";
    } else {
      current += char;
    }
  }

  values.push(current);
  return values;
}

// Converts a one-record CSV file into the JSON format expected by Django.
async function readPredictionCSV(file) {
  const content = await file.text();

  const lines = content
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .filter((line) => line.trim() !== "");

  if (lines.length !== 2) {
    throw new Error(
      "Please upload a CSV containing exactly one data record, plus its header row."
    );
  }

  const headers = parseCSVLine(lines[0]).map((value) => value.trim());
  const values = parseCSVLine(lines[1]);

  const missingColumns = FEATURE_COLUMNS.filter(
    (column) => !headers.includes(column)
  );

  if (missingColumns.length > 0) {
    throw new Error(
      `Your CSV is missing these required columns: ${missingColumns.join(", ")}`
    );
  }

  if (headers.length !== values.length) {
    throw new Error("The CSV header and data row have different column counts.");
  }

  const record = {};

  FEATURE_COLUMNS.forEach((column) => {
    const index = headers.indexOf(column);
    const rawValue = values[index]?.trim();

    if (rawValue === undefined || rawValue === "") {
      throw new Error(`The value for "${column}" is empty.`);
    }

    if (NUMERICAL_COLUMNS.includes(column)) {
      const numberValue = Number(rawValue);

      if (!Number.isFinite(numberValue)) {
        throw new Error(`"${column}" must contain a valid number.`);
      }

      record[column] = numberValue;
    } else {
      record[column] = rawValue;
    }
  });

  return record;
}

function StatCard({ title, value, description, icon: Icon }) {
  return (
    <div className="stat-card">
      <div className="stat-card-top">
        <div>
          <p className="stat-title">{title}</p>
          <h2>{value ?? "—"}</h2>
          <p className="stat-description">{description}</p>
        </div>

        <div className="stat-icon">
          <Icon size={23} />
        </div>
      </div>
    </div>
  );
}

function SectionHeading({ title, subtitle }) {
  return (
    <div className="section-heading">
      <div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
    </div>
  );
}

function App() {
  const [activePage, setActivePage] = useState("Overview");

  const [dashboard, setDashboard] = useState(null);
  const [analytics, setAnalytics] = useState(null);

  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState("");

  const [selectedFile, setSelectedFile] = useState(null);
  const [predictionLoading, setPredictionLoading] = useState(false);
  const [predictionError, setPredictionError] = useState("");
  const [predictionResult, setPredictionResult] = useState(null);

  // Load dashboard and analytics data from Django.
  async function fetchDashboardData() {
    try {
      setLoading(true);
      setApiError("");

      const [dashboardResponse, analyticsResponse] = await Promise.all([
        axios.get(`${API}/dashboard/`),
        axios.get(`${API}/analytics/`),
      ]);

      setDashboard(dashboardResponse.data);
      setAnalytics(analyticsResponse.data);
    } catch (error) {
      console.error("Dashboard API error:", error);

      setApiError(
        "Unable to connect to the Django backend. Make sure your backend server is running."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchDashboardData();
  }, []);

  // Prepare chart data.
  const shippingRows = analytics?.shipping_mode_analysis ?? [];
  const hourlyRows = analytics?.hourly_analysis ?? [];

  const shippingDashboardRows = shippingRows.map((item) => ({
    ...item,
    on_time_orders: item.total_orders - item.late_deliveries,
  }));

  const highestLateMode =
    shippingRows.length > 0
      ? shippingRows.reduce((a, b) =>
          a.late_percentage > b.late_percentage ? a : b
        )
      : null;

  const lowestLateMode =
    shippingRows.length > 0
      ? shippingRows.reduce((a, b) =>
          a.late_percentage < b.late_percentage ? a : b
        )
      : null;

  const highestLateHour =
    hourlyRows.length > 0
      ? hourlyRows.reduce((a, b) =>
          a.late_percentage > b.late_percentage ? a : b
        )
      : null;

  // Select a CSV file.
  function handleFileChange(event) {
    const file = event.target.files?.[0];

    setSelectedFile(file || null);
    setPredictionError("");
    setPredictionResult(null);

    if (file && !file.name.toLowerCase().endsWith(".csv")) {
      setSelectedFile(null);
      setPredictionError("Please select a CSV file.");
      event.target.value = "";
    }
  }

  // Send the selected record to the Django prediction API.
  async function handlePrediction(event) {
    event.preventDefault();

    if (!selectedFile) {
      setPredictionError("Please select a CSV file first.");
      return;
    }

    try {
      setPredictionLoading(true);
      setPredictionError("");
      setPredictionResult(null);

      const record = await readPredictionCSV(selectedFile);

      const response = await axios.post(`${API}/predict/`, record, {
        headers: {
          "Content-Type": "application/json",
        },
      });

      setPredictionResult(response.data);
    } catch (error) {
      console.error("Prediction error:", error);

      if (error.response?.data) {
        const data = error.response.data;

        setPredictionError(
          typeof data === "string"
            ? data
            : JSON.stringify(data, null, 2)
        );
      } else {
        setPredictionError(
          error.message ||
            "Prediction failed. Check the CSV file and Django backend."
        );
      }
    } finally {
      setPredictionLoading(false);
    }
  }

  function resetPrediction() {
    setSelectedFile(null);
    setPredictionError("");
    setPredictionResult(null);

    const fileInput = document.getElementById("prediction-csv");
    if (fileInput) {
      fileInput.value = "";
    }
  }

  const isLate = predictionResult?.prediction === 1;

  return (
    <div className="app-layout">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">
            <Truck size={25} />
          </div>

          <div>
            <h2>Smart Logistics</h2>
            <span>Analytics Platform</span>
          </div>
        </div>

        <div className="sidebar-label">MAIN MENU</div>

        <nav className="sidebar-nav">
          {menuItems.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.name}
                className={`nav-item ${
                  activePage === item.name ? "active" : ""
                }`}
                onClick={() => setActivePage(item.name)}
              >
                <Icon size={19} />
                <span>{item.name}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-status">
            <span className="status-dot"></span>
            Logistics Analytics
          </div>
          <p>Smart Logistics Project</p>
        </div>
      </aside>

      {/* Main Content */}
      <main className="main-content">
        <header className="topbar">
          <div>
            <p className="topbar-label">SMART LOGISTICS PROJECT</p>
            <h2>{activePage}</h2>
          </div>

          <button
            className="refresh-button"
            onClick={fetchDashboardData}
            disabled={loading}
          >
            <RefreshCw size={16} />
            Refresh Data
          </button>
        </header>

        <div className="page-content">
          {apiError && (
            <div className="error-banner">
              <AlertCircle size={19} />
              <span>{apiError}</span>
            </div>
          )}

          {loading && (
            <div className="loading-message">
              Loading logistics data...
            </div>
          )}

          {/* OVERVIEW */}
          {!loading && activePage === "Overview" && (
            <>
              <SectionHeading
                title="Overview"
                subtitle="A summary of your logistics and delivery performance."
              />

              <div className="stats-grid">
                <StatCard
                  title="Total Records"
                  value={dashboard?.total_records?.toLocaleString("en-IN")}
                  description="Dataset records"
                  icon={FileSpreadsheet}
                />

                <StatCard
                  title="Total Orders"
                  value={dashboard?.total_orders?.toLocaleString("en-IN")}
                  description="Unique orders"
                  icon={Package}
                />

                <StatCard
                  title="Late Deliveries"
                  value={dashboard?.late_deliveries?.toLocaleString("en-IN")}
                  description="Orders classified as late"
                  icon={Truck}
                />

                <StatCard
                  title="Late Delivery Rate"
                  value={
                    dashboard
                      ? `${dashboard.late_delivery_percentage}%`
                      : "—"
                  }
                  description="Percentage of total orders"
                  icon={Activity}
                />
              </div>

              <div className="content-card">
                <div className="card-heading">
                  <div>
                    <h3>Late Delivery Rate by Shipping Mode</h3>
                    <p>Historical late-delivery percentage for each mode.</p>
                  </div>
                </div>

                <div className="chart-container">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={shippingRows}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="Shipping Mode" />
                      <YAxis unit="%" />
                      <Tooltip />
                      <Bar
                        dataKey="late_percentage"
                        name="Late delivery rate"
                        fill="#3978e8"
                        radius={[6, 6, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </>
          )}

          {/* LOGISTICS DASHBOARD */}
          {!loading && activePage === "Logistics Dashboard" && (
            <>
              <SectionHeading
                title="Logistics Dashboard"
                subtitle="Explore order volume and delivery status across shipping modes."
              />

              <div className="stats-grid">
                <StatCard
                  title="Total Orders"
                  value={dashboard?.total_orders?.toLocaleString("en-IN")}
                  description="Unique orders"
                  icon={Package}
                />

                <StatCard
                  title="On-Time Deliveries"
                  value={dashboard?.on_time_deliveries?.toLocaleString("en-IN")}
                  description="Orders classified as on time"
                  icon={CheckCircle2}
                />

                <StatCard
                  title="Late Deliveries"
                  value={dashboard?.late_deliveries?.toLocaleString("en-IN")}
                  description="Orders classified as late"
                  icon={Truck}
                />

                <StatCard
                  title="On-Time Rate"
                  value={
                    dashboard
                      ? `${dashboard.on_time_delivery_percentage}%`
                      : "—"
                  }
                  description="Percentage of total orders"
                  icon={Activity}
                />
              </div>

              <div className="charts-grid">
                <div className="content-card">
                  <div className="card-heading">
                    <div>
                      <h3>Order Volume by Shipping Mode</h3>
                      <p>Number of unique orders.</p>
                    </div>
                  </div>

                  <div className="chart-container">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={shippingDashboardRows}>
                        <CartesianGrid
                          strokeDasharray="3 3"
                          vertical={false}
                        />
                        <XAxis dataKey="Shipping Mode" />
                        <YAxis />
                        <Tooltip />
                        <Bar
                          dataKey="total_orders"
                          name="Total orders"
                          fill="#3978e8"
                          radius={[6, 6, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="content-card">
                  <div className="card-heading">
                    <div>
                      <h3>Late vs On-Time Orders</h3>
                      <p>Delivery classification by shipping mode.</p>
                    </div>
                  </div>

                  <div className="chart-container">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={shippingDashboardRows}>
                        <CartesianGrid
                          strokeDasharray="3 3"
                          vertical={false}
                        />
                        <XAxis dataKey="Shipping Mode" />
                        <YAxis />
                        <Tooltip />
                        <Legend />
                        <Bar
                          dataKey="late_deliveries"
                          name="Late"
                          fill="#e35d6a"
                        />
                        <Bar
                          dataKey="on_time_orders"
                          name="On time"
                          fill="#36a477"
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              <div className="content-card">
                <div className="card-heading">
                  <div>
                    <h3>Shipping Mode Summary</h3>
                    <p>Order counts and historical late-delivery rates.</p>
                  </div>
                </div>

                <div className="table-wrapper">
                  <table>
                    <thead>
                      <tr>
                        <th>Shipping Mode</th>
                        <th>Total Orders</th>
                        <th>Late Deliveries</th>
                        <th>On-Time Orders</th>
                        <th>Late Rate</th>
                      </tr>
                    </thead>
                    <tbody>
                      {shippingDashboardRows.map((item) => (
                        <tr key={item["Shipping Mode"]}>
                          <td>{item["Shipping Mode"]}</td>
                          <td>{item.total_orders.toLocaleString("en-IN")}</td>
                          <td>
                            {item.late_deliveries.toLocaleString("en-IN")}
                          </td>
                          <td>
                            {item.on_time_orders.toLocaleString("en-IN")}
                          </td>
                          <td>{item.late_percentage}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {/* DELIVERY ANALYTICS */}
          {!loading && activePage === "Delivery Analytics" && (
            <>
              <SectionHeading
                title="Delivery Analytics"
                subtitle="Understand historical delivery patterns by shipping mode and order time."
              />

              <div className="stats-grid">
                <StatCard
                  title="Highest Late Rate"
                  value={
                    highestLateMode
                      ? `${highestLateMode.late_percentage}%`
                      : "—"
                  }
                  description={
                    highestLateMode
                      ? highestLateMode["Shipping Mode"]
                      : "Shipping mode"
                  }
                  icon={Activity}
                />

                <StatCard
                  title="Lowest Late Rate"
                  value={
                    lowestLateMode
                      ? `${lowestLateMode.late_percentage}%`
                      : "—"
                  }
                  description={
                    lowestLateMode
                      ? lowestLateMode["Shipping Mode"]
                      : "Shipping mode"
                  }
                  icon={CheckCircle2}
                />

                <StatCard
                  title="Highest-Risk Order Hour"
                  value={
                    highestLateHour
                      ? `${String(highestLateHour.order_hour).padStart(2, "0")}:00`
                      : "—"
                  }
                  description={
                    highestLateHour
                      ? `${highestLateHour.late_percentage}% historical late rate`
                      : "Order hour"
                  }
                  icon={Activity}
                />

                <StatCard
                  title="Shipping Modes"
                  value={shippingRows.length}
                  description="Modes in the dataset"
                  icon={Truck}
                />
              </div>

              <div className="charts-grid">
                <div className="content-card">
                  <div className="card-heading">
                    <div>
                      <h3>Late Delivery by Shipping Mode</h3>
                      <p>Historical late-delivery percentage.</p>
                    </div>
                  </div>

                  <div className="chart-container">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={shippingRows}>
                        <CartesianGrid
                          strokeDasharray="3 3"
                          vertical={false}
                        />
                        <XAxis dataKey="Shipping Mode" />
                        <YAxis unit="%" />
                        <Tooltip />
                        <Bar
                          dataKey="late_percentage"
                          name="Late rate"
                          fill="#3978e8"
                          radius={[6, 6, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="content-card">
                  <div className="card-heading">
                    <div>
                      <h3>Late Delivery by Order Hour</h3>
                      <p>Historical late-delivery rate for each hour.</p>
                    </div>
                  </div>

                  <div className="chart-container">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={hourlyRows}>
                        <CartesianGrid
                          strokeDasharray="3 3"
                          vertical={false}
                        />
                        <XAxis
                          dataKey="order_hour"
                          tickFormatter={(value) =>
                            `${String(value).padStart(2, "0")}:00`
                          }
                        />
                        <YAxis unit="%" />
                        <Tooltip
                          labelFormatter={(value) =>
                            `Order hour: ${String(value).padStart(2, "0")}:00`
                          }
                        />
                        <Line
                          type="monotone"
                          dataKey="late_percentage"
                          name="Late rate"
                          stroke="#3978e8"
                          strokeWidth={3}
                          dot={{ r: 3 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              <div className="content-card">
                <div className="card-heading">
                  <div>
                    <h3>Shipping Mode Analysis</h3>
                    <p>Detailed historical delivery statistics.</p>
                  </div>
                </div>

                <div className="table-wrapper">
                  <table>
                    <thead>
                      <tr>
                        <th>Shipping Mode</th>
                        <th>Total Orders</th>
                        <th>Late Deliveries</th>
                        <th>Late Percentage</th>
                      </tr>
                    </thead>
                    <tbody>
                      {shippingRows.map((item) => (
                        <tr key={item["Shipping Mode"]}>
                          <td>{item["Shipping Mode"]}</td>
                          <td>{item.total_orders.toLocaleString("en-IN")}</td>
                          <td>
                            {item.late_deliveries.toLocaleString("en-IN")}
                          </td>
                          <td>{item.late_percentage}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <p className="note-text">
                These charts describe historical patterns. They do not prove
                that shipping mode or order hour causes delivery delays.
              </p>
            </>
          )}

          {/* LATE DELIVERY PREDICTION */}
          {activePage === "Late Delivery Prediction" && (
            <>
              <SectionHeading
                title="Late Delivery Prediction"
                subtitle="Use your trained machine learning model to estimate late-delivery risk for an order."
              />

              <div className="prediction-info-grid">
                <div className="prediction-info-card">
                  <div className="prediction-info-icon">
                    <BrainCircuit size={22} />
                  </div>
                  <div>
                    <h3>Machine Learning Model</h3>
                    <p>Gradient Boosting pipeline</p>
                  </div>
                </div>

                <div className="prediction-info-card">
                  <div className="prediction-info-icon">
                    <FileSpreadsheet size={22} />
                  </div>
                  <div>
                    <h3>Input Features</h3>
                    <p>33 model features required</p>
                  </div>
                </div>

                <div className="prediction-info-card">
                  <div className="prediction-info-icon">
                    <Activity size={22} />
                  </div>
                  <div>
                    <h3>Prediction Type</h3>
                    <p>Late-delivery risk classification</p>
                  </div>
                </div>
              </div>

              <div className="prediction-layout">
                <div className="content-card prediction-upload-card">
                  <div className="card-heading">
                    <div>
                      <h3>Upload Order Data</h3>
                      <p>
                        Upload a CSV file containing one order-item record.
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handlePrediction}>
                    <label
                      htmlFor="prediction-csv"
                      className="upload-area"
                    >
                      <div className="upload-icon">
                        <Upload size={30} />
                      </div>

                      <h3>Select CSV File</h3>
                      <p>
                        Choose a CSV file with the 33 required model features.
                      </p>

                      <span className="upload-browse">
                        Browse CSV file
                      </span>

                      <input
                        id="prediction-csv"
                        type="file"
                        accept=".csv,text/csv"
                        onChange={handleFileChange}
                      />
                    </label>

                    {selectedFile && (
                      <div className="selected-file">
                        <FileSpreadsheet size={20} />
                        <div>
                          <strong>{selectedFile.name}</strong>
                          <span>
                            {(selectedFile.size / 1024).toFixed(2)} KB
                          </span>
                        </div>
                        <CheckCircle2 size={19} className="success-icon" />
                      </div>
                    )}

                    <div className="prediction-warning">
                      <AlertCircle size={18} />
                      <p>
                        Your CSV must contain exactly one data row and all 33
                        feature columns. Do not include the target column
                        Late_delivery_risk.
                      </p>
                    </div>

                    {predictionError && (
                      <div className="prediction-error">
                        <AlertCircle size={18} />
                        <span>{predictionError}</span>
                      </div>
                    )}

                    <div className="prediction-actions">
                      <button
                        type="submit"
                        className="primary-button"
                        disabled={predictionLoading || !selectedFile}
                      >
                        {predictionLoading ? (
                          <>
                            <RefreshCw size={17} className="spin-icon" />
                            Predicting...
                          </>
                        ) : (
                          <>
                            <BrainCircuit size={18} />
                            Predict Delivery Risk
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        className="secondary-button"
                        onClick={resetPrediction}
                      >
                        Reset
                      </button>
                    </div>
                  </form>
                </div>

                <div className="content-card prediction-result-card">
                  <div className="card-heading">
                    <div>
                      <h3>Prediction Result</h3>
                      <p>Your model output will appear here.</p>
                    </div>
                  </div>

                  {!predictionResult && (
                    <div className="empty-result">
                      <div className="empty-result-icon">
                        <BrainCircuit size={38} />
                      </div>
                      <h3>Waiting for prediction</h3>
                      <p>
                        Upload your order CSV and click the prediction button
                        to view the result.
                      </p>
                    </div>
                  )}

                  {predictionResult && (
                    <div className="result-content">
                      <div
                        className={`result-status ${
                          isLate ? "late-result" : "ontime-result"
                        }`}
                      >
                        {isLate ? (
                          <AlertCircle size={31} />
                        ) : (
                          <CheckCircle2 size={31} />
                        )}

                        <div>
                          <span>Prediction</span>
                          <h2>
                            {predictionResult.result ||
                              (isLate
                                ? "Late Delivery Risk"
                                : "Low Late Delivery Risk")}
                          </h2>
                        </div>
                      </div>

                      <div className="probability-section">
                        <div className="probability-heading">
                          <span>Late Delivery Probability</span>
                          <strong>
                            {Number(
                              predictionResult.late_delivery_probability
                            ).toFixed(2)}
                            %
                          </strong>
                        </div>

                        <div className="probability-track">
                          <div
                            className={`probability-fill ${
                              isLate ? "late-fill" : "ontime-fill"
                            }`}
                            style={{
                              width: `${Math.min(
                                100,
                                Math.max(
                                  0,
                                  Number(
                                    predictionResult.late_delivery_probability
                                  )
                                )
                              )}%`,
                            }}
                          ></div>
                        </div>
                      </div>

                      <div className="result-detail">
                        <span>Model classification</span>
                        <strong>
                          {predictionResult.prediction === 1
                            ? "Late (1)"
                            : "Not late (0)"}
                        </strong>
                      </div>

                      <p className="result-disclaimer">
                        This is a machine learning estimate based on the
                        supplied input features. It is not a guarantee of the
                        actual delivery outcome.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className="content-card feature-info-card">
                <div className="card-heading">
                  <div>
                    <h3>Required Model Input Features</h3>
                    <p>
                      The CSV header must use these exact column names.
                    </p>
                  </div>
                </div>

                <div className="feature-list">
                  {FEATURE_COLUMNS.map((feature, index) => (
                    <span key={feature} className="feature-chip">
                      {index + 1}. {feature}
                    </span>
                  ))}
                </div>
              </div>
            </>
          )}

          {/* ML MODEL PERFORMANCE */}
          {activePage === "ML Model Performance" && (
            <>
              <SectionHeading
                title="ML Model Performance"
                subtitle="Performance summary of the trained classification models."
              />

              <div className="content-card">
                <div className="card-heading">
                  <div>
                    <h3>Model Comparison</h3>
                    <p>Evaluation results from your test dataset.</p>
                  </div>
                </div>

                <div className="table-wrapper">
                  <table>
                    <thead>
                      <tr>
                        <th>Model</th>
                        <th>Accuracy</th>
                        <th>ROC-AUC</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>Logistic Regression</td>
                        <td>69.70%</td>
                        <td>0.7486</td>
                      </tr>
                      <tr>
                        <td>Decision Tree</td>
                        <td>71.47%</td>
                        <td>0.7631</td>
                      </tr>
                      <tr>
                        <td>Random Forest</td>
                        <td>70.69%</td>
                        <td>0.7531</td>
                      </tr>
                      <tr>
                        <td>
                          <strong>Gradient Boosting</strong>
                        </td>
                        <td>
                          <strong>71.65%</strong>
                        </td>
                        <td>
                          <strong>0.7703</strong>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <p className="note-text">
                  Gradient Boosting achieved the highest accuracy and ROC-AUC
                  among these tested models. The difference from the Decision
                  Tree model is relatively small.
                </p>
              </div>
            </>
          )}

          {/* BUSINESS INSIGHTS */}
          {activePage === "Business Insights" && (
            <>
              <SectionHeading
                title="Business Insights"
                subtitle="Important observations from the historical logistics dataset."
              />

              <div className="insights-grid">
                <div className="insight-card">
                  <span className="insight-number">01</span>
                  <h3>First Class Shipping</h3>
                  <p>
                    First Class has the highest historical late-delivery rate
                    among the shipping modes in this dataset.
                  </p>
                  <strong>
                    {shippingRows.find(
                      (item) => item["Shipping Mode"] === "First Class"
                    )?.late_percentage ?? "—"}
                    {shippingRows.length > 0 ? "%" : ""}
                  </strong>
                  <span className="insight-caption">
                    Historical late-delivery rate
                  </span>
                </div>

                <div className="insight-card">
                  <span className="insight-number">02</span>
                  <h3>Standard Class Shipping</h3>
                  <p>
                    Standard Class has the lowest historical late-delivery
                    rate among the shipping modes in this dataset.
                  </p>
                  <strong>
                    {shippingRows.find(
                      (item) => item["Shipping Mode"] === "Standard Class"
                    )?.late_percentage ?? "—"}
                    {shippingRows.length > 0 ? "%" : ""}
                  </strong>
                  <span className="insight-caption">
                    Historical late-delivery rate
                  </span>
                </div>

                <div className="insight-card">
                  <span className="insight-number">03</span>
                  <h3>Order Time Pattern</h3>
                  <p>
                    The highest historical late-delivery rate by order hour
                    occurs at:
                  </p>
                  <strong>
                    {highestLateHour
                      ? `${String(highestLateHour.order_hour).padStart(2, "0")}:00`
                      : "—"}
                  </strong>
                  <span className="insight-caption">
                    {highestLateHour
                      ? `${highestLateHour.late_percentage}% late-delivery rate`
                      : "Order hour"}
                  </span>
                </div>
              </div>

              <div className="content-card">
                <h3>Business Recommendations</h3>
                <ul className="recommendation-list">
                  <li>
                    Investigate why First Class orders show a high historical
                    late-delivery rate.
                  </li>
                  <li>
                    Review delivery planning and scheduling for different
                    shipping modes.
                  </li>
                  <li>
                    Use the machine learning prediction system to identify
                    orders that may need attention.
                  </li>
                  <li>
                    Monitor delivery performance regularly using the
                    analytics dashboard.
                  </li>
                </ul>
              </div>

              <p className="note-text">
                These are observations and possible actions based on
                historical associations. They should not be interpreted as
                proof of causation.
              </p>
            </>
          )}

          <footer className="footer">
            Smart Logistics Analytics and Late Delivery Prediction System
          </footer>
        </div>
      </main>
    </div>
  );
}

export default App;
