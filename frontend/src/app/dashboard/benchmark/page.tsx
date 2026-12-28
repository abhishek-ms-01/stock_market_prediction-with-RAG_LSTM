"use client";

import { useState } from "react";
import { Download, ExternalLink } from "lucide-react";
import report from "../../../../data/benchmark.json";

const { results, periods, symbol, alwaysUp } = report;
const best = results.reduce((a, b) => b.Accuracy > a.Accuracy ? b : a);
const pct = (n: number) => (n * 100).toFixed(2) + "%";
const metrics = ["Accuracy", "Precision", "Recall", "F1-Score", "ROC-AUC"] as const;
type Metric = typeof metrics[number];
const descriptions: Record<Metric, string> = {
  Accuracy: "Share of all test dates classified correctly.",
  Precision: "Share of predicted rises that actually occurred.",
  Recall: "Share of actual rises the model identified.",
  "F1-Score": "Harmonic mean of precision and recall for rising prices.",
  "ROC-AUC": "How well scores rank rising days above other days. Random ranking averages 0.5."
};
const shortNames = ["Technical", "Sentiment", "Events", "Hybrid RAG"];
const panel = "rounded-2xl border border-border bg-surface p-5";

export default function BenchmarkPage() {
  const [selected, setSelected] = useState(results.indexOf(best));
  const [metric, setMetric] = useState<Metric>("Accuracy");
  const model = results[selected];
  const [[tn, fp], [fn, tp]] = model["Confusion Matrix"];
  const upDays = Math.round(alwaysUp * periods.test.count);
  return (
    <div className="space-y-5 max-w-7xl mx-auto pb-12 tabular-nums">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs text-primary font-semibold tracking-widest">{symbol} · DAILY CLOSE · 2023</p>
          <h1 className="text-3xl font-bold tracking-tight mt-2">Model benchmark</h1>
          <p className="text-secondary text-sm mt-1">Can five trading days predict whether the next close will be higher?</p>
        </div>
        <div className="flex gap-3 text-sm">
          <a className="flex items-center gap-2 text-secondary hover:text-primary" href="/system_architecture_diagram_light.png" target="_blank" rel="noreferrer">
            Architecture <ExternalLink size={14}/>
          </a>
          <a className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 hover:border-primary" href="/daily_test_predictions.csv" download>
            <Download size={15}/> Test predictions
          </a>
        </div>
      </header>

      <div className="grid md:grid-cols-3 gap-3">
        <div className={panel}>
          <p className="text-secondary text-sm">Highest test accuracy</p>
          <p className="text-3xl font-bold text-primary my-2">{pct(best.Accuracy)}</p>
          <p className="text-sm">{best["Model Variant"]} · {best.Correct}/{periods.test.count}</p>
        </div>
        <div className={panel}>
          <p className="text-secondary text-sm">Always UP baseline</p>
          <p className="text-3xl font-bold my-2">{pct(alwaysUp)}</p>
          <p className="text-sm">The price rose on {upDays} of {periods.test.count} test dates.</p>
        </div>
        <div className={panel}>
          <p className="text-secondary text-sm">Difference from baseline</p>
          <p className="text-3xl font-bold my-2">{best.Correct - upDays >= 0 ? "+" : ""}{best.Correct - upDays} correct</p>
          <p className="text-sm">One stock over a short test period. Results may vary on new data.</p>
        </div>
      </div>

      <section className={panel}>
        <h2 className="font-semibold text-lg">Direction accuracy by model</h2>
        <p className="text-secondary text-sm mt-1">Select a model to inspect its test predictions below. All four use the same dates.</p>
        <div className="overflow-x-auto my-4">
          <table className="w-full text-sm text-right whitespace-nowrap">
            <thead className="text-secondary">
              <tr>{["Model", "Inputs", "Old score¹", "Training", "Validation", "Test", "Correct"].map(label =>
                <th key={label} className="font-medium first:text-left p-3">{label}</th>)}</tr>
            </thead>
            <tbody>{results.map((row,i) =>
              <tr key={row["Model Variant"]} onClick={() => setSelected(i)}
                className={"border-t border-border cursor-pointer " + (selected===i ? "bg-primary/10" : "hover:bg-surface-raised")}>
                <th scope="row" className="text-left font-medium">
                  <button className={"p-3 " + (selected===i ? "text-primary" : "")} aria-pressed={selected===i}>
                    {row["Model Variant"]}
                  </button>
                </th>
                <td className="p-3">{row["Features Count"]}</td>
                <td className="p-3 text-secondary line-through">{pct(row.Previous)}</td>
                <td className="p-3">{pct(row.Training)}</td>
                <td className="p-3">{pct(row.Validation)}</td>
                <td className="p-3 font-bold">{pct(row.Accuracy)}</td>
                <td className="p-3">{row.Correct}/{periods.test.count}</td>
              </tr>)}</tbody>
          </table>
        </div>
        <p className="text-sm text-secondary leading-relaxed">
          <span className="text-amber-300">¹ Archived scores are unreliable.</span> The old momentum input included future price direction.
          The old run also shuffled overlapping windows and scaled the full dataset. Its reported hybrid score disagrees with its confusion matrix.
          The corrected test uses later dates and rebuilt news features, so the two columns are not directly comparable.
        </p>
      </section>

      <div className="grid lg:grid-cols-2 gap-4">
        <section className={panel}>
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-semibold">Test metrics</h2>
            <select aria-label="Test metric" className="text-sm rounded-lg border border-border bg-surface px-3 py-2"
              value={metric} onChange={e => setMetric(e.target.value as Metric)}>
              {metrics.map(key => <option key={key}>{key}</option>)}
            </select>
          </div>
          <p className="text-sm text-secondary mt-3">{descriptions[metric]}</p>
          {results.map((row, i) => <button key={row["Model Variant"]} onClick={() => setSelected(i)}
              aria-pressed={selected===i} className="block w-full text-sm mt-4">
            <span className="flex justify-between mb-1">
              <span>{shortNames[i]}</span>
              <span>{metric==="ROC-AUC" ? row[metric].toFixed(4) : pct(row[metric])}</span>
            </span>
            <span className="block bg-surface-raised rounded h-2">
              <span className={"block rounded h-full " + (selected===i ? "bg-primary" : "bg-primary/50")}
                style={{width:pct(row[metric])}}/>
            </span>
          </button>)}
        </section>
        <section className={panel}>
          <h2 className="font-semibold">{model["Model Variant"]}</h2>
          <p className="text-sm text-secondary mt-1">Confusion matrix · Selected epoch {model["Best epoch"]}</p>
          <table className="text-center w-full text-sm mt-4">
            <thead className="text-secondary"><tr><th/><th className="pb-2">Predicted flat/down</th><th className="pb-2">Predicted up</th></tr></thead>
            <tbody>{[[tn, fp],[fn, tp]].map((row, i) =>
              <tr key={i}><th className="font-medium text-left pr-2">{i ? "Actual up" : "Actual flat/down"}</th>
                {row.map((count,j) => <td key={j} className={"p-4 border border-border text-xl font-semibold " +
                  (i===j ? "bg-emerald-500/10 text-emerald-400" : "bg-rose-500/10 text-rose-400")}>{count}</td>)}
              </tr>)}</tbody>
          </table>
          <p className="mt-4 text-sm text-secondary">
            {fp+tp===periods.test.count ? "This model predicted UP every time, matching the always-UP baseline." :
              "It caught " + tp + " of " + (tp+fn) + " rises and correctly identified " + tn + " of " + (tn+fp) + " flat or falling days."}
          </p>
        </section>
      </div>

      <section className={panel}>
        <h2 className="font-semibold">Chronological split by target date</h2>
        <div className="grid sm:grid-cols-3 gap-3 my-4">
          {Object.entries(periods).map(([name, period]) =>
            <div className="border-l-2 border-primary pl-3" key={name}>
              <p className="capitalize font-semibold">{name} · {period.count}</p>
              <p className="text-sm text-secondary">{period.start} – {period.end}</p>
            </div>)}
        </div>
        <p className="text-sm text-secondary leading-relaxed">
          Five skipped forecasts separate each period to prevent overlap. Only training prices set the scaling range.
          Validation loss selects the epoch. The final test covers the next {periods.test.count} target dates after the gap.
          Momentum uses the latest completed return. The news variants use dated Google News headlines from the preceding seven calendar days.
          { " " }{report.newsDays} test windows had headlines at the forecast date. Retrospective search may miss or revise reports.
          This daily experiment is separate from intraday History.
        </p>
      </section>
    </div>
  );
}
