import {
  formatCurrency,
  formatNumber,
  formatShortDate,
} from '../format';

function errorRateClass(rate) {
  if (rate >= 1) return 'badge badge--danger';
  if (rate >= 0.5) return 'badge badge--warn';
  return 'badge badge--ok';
}

export default function UsageTable({ records }) {
  if (records.length === 0) {
    return <p className="empty-state">No records match this filter.</p>;
  }

  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">Service</th>
            <th scope="col">Region</th>
            <th scope="col" className="cell-number">
              Requests
            </th>
            <th scope="col" className="cell-number">
              Errors
            </th>
            <th scope="col">Error rate</th>
            <th scope="col" className="cell-number">
              p95 latency
            </th>
            <th scope="col" className="cell-number">
              Cost
            </th>
          </tr>
        </thead>
        <tbody>
          {records.map((record) => (
            <tr key={`${record.date}-${record.service}-${record.region}`}>
              <td className="cell-date" title={record.date}>
                {formatShortDate(record.date)}
              </td>
              <td>
                <span className="service-name">{record.service}</span>
              </td>
              <td className="region">{record.region}</td>
              <td className="cell-number">{formatNumber(record.requests)}</td>
              <td className="cell-number">{formatNumber(record.errors)}</td>
              <td>
                <span className={errorRateClass(record.errorRatePct)}>
                  {record.errorRatePct.toFixed(2)}%
                </span>
              </td>
              <td className="cell-number">
                {record.p95Ms === null
                  ? '—'
                  : `${formatNumber(record.p95Ms)} ms`}
              </td>
              <td className="cell-number">{formatCurrency(record.costUsd)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
