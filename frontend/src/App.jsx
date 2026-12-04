import { useEffect, useMemo, useState } from 'react';
import { fetchUsage } from './api';
import {
  formatCompact,
  formatCurrency,
  formatNumber,
} from './format';
import MetricCard from './components/MetricCard';
import ServiceFilter from './components/ServiceFilter';
import UsageTable from './components/UsageTable';
import DataNotes from './components/DataNotes';

export default function App() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [service, setService] = useState('all');
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;

    setLoading(true);
    setError(null);

    fetchUsage()
      .then((payload) => {
        if (!cancelled) setData(payload);
      })
      .catch((requestError) => {
        if (!cancelled) setError(requestError.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reloadToken]);

  const records = data?.records ?? [];

  const filteredRecords = useMemo(() => {
    const matching =
      service === 'all'
        ? records
        : records.filter((record) => record.service === service);

    return [...matching].sort(
      (a, b) =>
        b.date.localeCompare(a.date) || a.service.localeCompare(b.service)
    );
  }, [records, service]);

  const selectedSummary = useMemo(() => {
    if (!data || service === 'all') return null;
    return (
      data.summary.services.find((item) => item.service === service) ?? null
    );
  }, [data, service]);

  if (loading) {
    return (
      <main className="page">
        <div className="panel state-panel">
          <div className="spinner" aria-hidden="true" />
          <p>Loading usage data…</p>
        </div>
      </main>
    );
  }

  if (error || !data) {
    return (
      <main className="page">
        <div className="panel state-panel">
          <h1>Could not load the dashboard</h1>
          <p className="error-text">{error ?? 'Unknown error'}</p>
          <button type="button" onClick={() => setReloadToken((value) => value + 1)}>
            Try again
          </button>
        </div>
      </main>
    );
  }

  const { summary, cleaning } = data;
  const attention = summary.attentionService;
  const attentionDetail = attention
    ? `${attention.errorRatePct.toFixed(2)}% error rate · ${
        attention.avgP95Ms === null
          ? '—'
          : `${formatNumber(attention.avgP95Ms)} ms`
      } avg p95`
    : 'No service data available';

  const filterSummary = selectedSummary
    ? `${formatNumber(selectedSummary.requests)} requests · ${selectedSummary.errorRatePct.toFixed(
        2
      )}% error rate · ${formatCurrency(selectedSummary.costUsd)} cost`
    : `${summary.serviceCount} services · ${formatCurrency(
        summary.totalCostUsd
      )} total cost · ${summary.dayCount}-day window`;

  return (
    <main className="page">
      <header className="page-header">
        <div>
          <p className="eyebrow">SafeAI · Operations review</p>
          <h1>Service usage dashboard</h1>
          <p className="page-subtitle">
            A 30-day view of traffic, reliability, latency, and spend across all
            eight services.
          </p>
        </div>
        <span className="window-chip">
          {summary.dateRange.start} → {summary.dateRange.end}
        </span>
      </header>

      <section className="metrics" aria-label="Key metrics">
        <MetricCard
          label="Total requests"
          value={formatCompact(summary.totalRequests)}
          detail={`${formatNumber(summary.totalRequests)} requests · ${
            summary.dayCount
          }-day window`}
        />
        <MetricCard
          label="Overall error rate"
          value={`${summary.overallErrorRatePct.toFixed(2)}%`}
          detail={`${formatNumber(summary.totalErrors)} errors across ${
            summary.serviceCount
          } services`}
          tone={summary.overallErrorRatePct >= 1 ? 'warn' : 'default'}
        />
        <MetricCard
          label="Needs attention"
          value={attention ? attention.service : '—'}
          detail={attentionDetail}
          tone="warn"
        />
      </section>

      <div className="controls">
        <ServiceFilter
          services={summary.services}
          value={service}
          onChange={setService}
        />
        <p className="controls__summary">{filterSummary}</p>
      </div>

      <section className="panel table-panel">
        <div className="panel-header">
          <div>
            <h2>Usage records</h2>
            <p>Daily requests, errors, p95 latency, and cost by region.</p>
          </div>
          <span className="record-count">
            {formatNumber(filteredRecords.length)} rows
          </span>
        </div>
        <UsageTable records={filteredRecords} />
      </section>

      <DataNotes cleaning={cleaning} />

      <footer className="page-footer">
        Source: service-usage/service-usage.json · cleaned and summarized when
        the API starts.
      </footer>
    </main>
  );
}
