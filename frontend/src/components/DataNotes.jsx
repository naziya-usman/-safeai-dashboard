import { formatCurrency, formatNumber } from '../format';

export default function DataNotes({ cleaning }) {
  const duplicates = cleaning.duplicatesRemoved ?? [];
  const normalized = cleaning.normalizedServiceNames ?? [];
  const merges = cleaning.mergedGroups ?? [];
  const nullP95 = cleaning.nullP95Values ?? [];
  const clamped = cleaning.negativeCostsClamped ?? [];
  const missing = cleaning.missingServiceDays ?? [];
  const skipped = cleaning.skippedRows ?? [];

  return (
    <details className="data-notes">
      <summary>
        <span>Data quality notes</span>
        <span className="data-notes__headline">
          {cleaning.rawRecords} raw rows → {cleaning.cleanRecords} clean rows
        </span>
      </summary>

      <div className="data-notes__body">
        <ul className="data-notes__list">
          <li>
            <strong>{duplicates.length}</strong>{' '}
            {duplicates.length === 1 ? 'exact duplicate' : 'exact duplicates'}{' '}
            removed
          </li>
          <li>
            <strong>{normalized.length}</strong>{' '}
            {normalized.length === 1 ? 'service name' : 'service names'}{' '}
            normalized
          </li>
          <li>
            <strong>{merges.length}</strong>{' '}
            {merges.length === 1 ? 'same-day group' : 'same-day groups'} merged
          </li>
          <li>
            <strong>{nullP95.length}</strong> null p95{' '}
            {nullP95.length === 1 ? 'value' : 'values'} kept as “—”
          </li>
          <li>
            <strong>{clamped.length}</strong> negative{' '}
            {clamped.length === 1 ? 'cost' : 'costs'} clamped to $0
          </li>
          <li>
            <strong>{cleaning.outOfOrderRecords}</strong> out-of-order{' '}
            {cleaning.outOfOrderRecords === 1 ? 'date' : 'dates'} re-sorted
          </li>
          {missing.length > 0 ? (
            <li>
              <strong>{missing.length}</strong> missing{' '}
              {missing.length === 1 ? 'service-day' : 'service-days'} noted,
              not fabricated
            </li>
          ) : null}
          {skipped.length > 0 ? (
            <li>
              <strong>{skipped.length}</strong> invalid{' '}
              {skipped.length === 1 ? 'row' : 'rows'} skipped
            </li>
          ) : null}
        </ul>

        <div className="data-notes__audit">
          <h3>Audit trail</h3>

          {normalized.map((item, index) => (
            <p
              className="audit-row"
              key={`normalized-${item.date}-${item.from}-${index}`}
            >
              <span className="audit-tag audit-tag--blue">Normalized</span>
              {item.from} → {item.to}{' '}
              <span className="audit-muted">({item.date})</span>
            </p>
          ))}

          {duplicates.map((item, index) => (
            <p
              className="audit-row"
              key={`duplicate-${item.date}-${item.service}-${index}`}
            >
              <span className="audit-tag audit-tag--slate">Duplicate</span>
              {item.service} · {item.date} · {item.region}
            </p>
          ))}

          {merges.map((item, index) => (
            <p
              className="audit-row"
              key={`merged-${item.date}-${item.service}-${index}`}
            >
              <span className="audit-tag audit-tag--violet">Merged</span>
              {item.sourceRows} rows · {item.service} · {item.date} ·{' '}
              {formatNumber(item.requests)} req · {formatNumber(item.errors)}{' '}
              err · {item.p95Ms === null ? '—' : `${item.p95Ms} ms`} p95 ·{' '}
              {formatCurrency(item.costUsd)}
            </p>
          ))}

          {clamped.map((item, index) => (
            <p
              className="audit-row"
              key={`clamped-${item.date}-${item.service}-${index}`}
            >
              <span className="audit-tag audit-tag--red">Clamped</span>
              {item.service} · {item.date} · {formatCurrency(item.originalUsd)}{' '}
              → {formatCurrency(item.adjustedUsd)}
            </p>
          ))}

          {nullP95.map((item, index) => (
            <p
              className="audit-row"
              key={`null-p95-${item.date}-${item.service}-${index}`}
            >
              <span className="audit-tag audit-tag--amber">Null p95</span>
              {item.service} · {item.date} · displayed as “—”
            </p>
          ))}

          {missing.map((item, index) => (
            <p
              className="audit-row"
              key={`missing-${item.date}-${item.service}-${index}`}
            >
              <span className="audit-tag audit-tag--amber">Coverage gap</span>
              {item.service} · {item.date} · no source row
            </p>
          ))}

          {skipped.map((item, index) => (
            <p className="audit-row" key={`skipped-${item.index}-${index}`}>
              <span className="audit-tag audit-tag--red">Skipped</span>
              Row {item.index} · {item.reason}
            </p>
          ))}
        </div>
      </div>
    </details>
  );
}
