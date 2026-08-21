import { useState } from "react";
import InputForm from "./components/InputForm";
import MarketCard from "./components/MarketCard";
import Results from "./components/Results";
import { MARKETS } from "./data/markets";
async function runSimulation(product, marketList) {
  const response = await fetch("http://127.0.0.1:8000/simulate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      product_name: product.name,
      product_description: product.description || "",
      category: product.category || "General",
      price: product.price,
      currency: product.currency || "USD",
      target_audience: product.targetAudience || "",
      regions: marketList.map((m) => m.region),
    }),
  });

  if (!response.ok) {
    throw new Error("Simulation request failed");
  }

  return response.json();
}
import "./index.css";

const STEPS = [
  { key: "input", num: "01", label: "Enter product" },
  { key: "markets", num: "02", label: "Select markets" },
  { key: "simulating", num: "03", label: "AI simulation" },
  { key: "results", num: "04", label: "Results" },
];

export default function App() {
  const [step, setStep] = useState("input");
  const [product, setProduct] = useState(null);
  const [selectedCodes, setSelectedCodes] = useState([]);
  const [results, setResults] = useState(null);

  const stepIndex = STEPS.findIndex((s) => s.key === step);

  const toggleMarket = (market) => {
    setSelectedCodes((codes) =>
      codes.includes(market.code)
        ? codes.filter((c) => c !== market.code)
        : [...codes, market.code],
    );
  };

  const handleProductSubmit = (values) => {
    setProduct(values);
    setStep("markets");
  };

  const handleRunSimulation = async () => {
    const chosen = MARKETS.filter((m) => selectedCodes.includes(m.code));
    setStep("simulating");
    // NOTE: runSimulation is a local mock — swap for the real AI
    // Simulation API call once Member 3's endpoint is live.
    const aiData = await runSimulation(product, chosen);

    const aiResults = aiData.results || [];

    const markets = chosen.map((market) => {
      const marketPersonas = aiResults.filter(
        (persona) => persona.region === market.region,
      );

      const personas = marketPersonas.map((p, index) => ({
        id: `${market.code}-${index}`,
        name: p.persona?.name || `AI Persona ${index + 1}`,
        region: p.region,
        age: "AI simulated",
        income: "AI simulated",
        avatarColor: "#4ee1d6",
        interestLevel: Number(p.scores?.purchase_intent || 0),
        priceSensitivity: 100 - Number(p.scores?.price_fit || 0),
        purchaseLikelihood: Number(p.scores?.purchase_intent || 0),
        objections: p.persona?.feedback ? [p.persona.feedback] : [],
        quote: p.persona?.reaction || "",
      }));

      const demandScore = marketPersonas.length
        ? Math.round(
            marketPersonas.reduce(
              (sum, p) => sum + Number(p.scores?.demand || 0),
              0,
            ) / marketPersonas.length,
          )
        : 0;

      const priceFitScore = marketPersonas.length
        ? Math.round(
            marketPersonas.reduce(
              (sum, p) => sum + Number(p.scores?.price_fit || 0),
              0,
            ) / marketPersonas.length,
          )
        : 0;

      const successScore = marketPersonas.length
        ? Math.round(
            marketPersonas.reduce(
              (sum, p) => sum + Number(p.scores?.success || 0),
              0,
            ) / marketPersonas.length,
          )
        : 0;

      const bestPersona = [...marketPersonas].sort(
        (a, b) =>
          Number(b.scores?.purchase_intent || 0) -
          Number(a.scores?.purchase_intent || 0),
      )[0];

      return {
        ...market,
        demandScore,
        priceFitScore,
        successScore,
        personas,
        bestSegment: bestPersona
          ? bestPersona.persona?.name || "AI Persona"
          : "No persona generated",
      };
    });

    const overallScore = Number(aiData.summary?.average_success_score || 0);

    const feedback =
      aiData.summary?.overall_feedback ||
      "AI-generated market feedback based on the simulated customer responses.";

    const data = {
      overallScore,
      markets,
      feedback,
    };

    setResults(data);
    setStep("results");
  };

  const handleRestart = () => {
    setProduct(null);
    setSelectedCodes([]);
    setResults(null);
    setStep("input");
  };

  return (
    <div className="mercury-app">
      <header className="mercury-header">
        <div className="mercury-logo">
          <span className="mark" />
          <h1>MERCURY</h1>
          <span>AI MARKET SIMULATION</span>
        </div>
      </header>

      <main className="mercury-main">
        <div className="mercury-shell">
          <div className="step-rail">
            {STEPS.map((s, i) => (
              <div
                key={s.key}
                className={`step-rail-item ${
                  i === stepIndex ? "active" : i < stepIndex ? "done" : ""
                }`}
              >
                <span className="step-rail-num mono">{s.num}</span>
                <span className="step-rail-label">{s.label}</span>
              </div>
            ))}
          </div>

          {step === "input" && (
            <InputForm initialValue={product} onSubmit={handleProductSubmit} />
          )}

          {step === "markets" && (
            <div className="panel">
              <h2 style={{ fontSize: 16, marginBottom: 4 }}>
                Choose countries or regions to test
              </h2>
              <p
                className="hint"
                style={{ color: "var(--text-dim)", fontSize: 13 }}
              >
                Select as many as you like — Mercury will simulate{" "}
                {product?.name || "your product"} in each one.
              </p>

              <div className="market-grid">
                {MARKETS.map((m) => (
                  <MarketCard
                    key={m.code}
                    market={m}
                    selected={selectedCodes.includes(m.code)}
                    onToggle={toggleMarket}
                  />
                ))}
              </div>

              <div className="actions-row">
                <button
                  className="btn btn-ghost"
                  onClick={() => setStep("input")}
                >
                  ← Back
                </button>
                <button
                  className="btn btn-primary"
                  disabled={selectedCodes.length === 0}
                  onClick={handleRunSimulation}
                >
                  Run simulation ({selectedCodes.length}) →
                </button>
              </div>
            </div>
          )}

          {step === "simulating" && (
            <div className="simulating">
              <div className="pulse-ring" />
              <p className="msg">
                Generating regional personas and simulating responses…
              </p>
            </div>
          )}

          {step === "results" && results && (
            <Results
              product={product}
              results={results}
              onRestart={handleRestart}
              onEditMarkets={() => setStep("markets")}
            />
          )}
        </div>
      </main>
    </div>
  );
}
