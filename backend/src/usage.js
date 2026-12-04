const fs = require('node:fs');
const path = require('node:path');

const DEFAULT_DATA_PATH = path.resolve(
  __dirname,
  '../../service-usage/service-usage.json'
);

const round = (value, digits = 2) => {
  if (!Number.isFinite(value)) return null;
  const factor = 10 ** digits;
  return Math.round((value + Number.EPSILON) * factor) / factor;
};

const toNumber = (value) => {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const normalizeName = (value) =>
  typeof value === 'string' ? value.trim().toLowerCase() : '';

const isDateString = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
};

function summarize(records) {
  const dates = records.map((record) => record.date).sort();
  const services = new Map();

  let totalRequests = 0;
  let totalErrors = 0;
  let totalCostUsd = 0;

  for (const record of records) {
    totalRequests += record.requests;
    totalErrors += record.errors;
    totalCostUsd += record.costUsd;

    const entry = services.get(record.service) ?? {
      service: record.service,
      requests: 0,
      errors: 0,
      costUsd: 0,
      p95Total: 0,
      p95Count: 0,
      records: 0,
    };

    entry.requests += record.requests;
    entry.errors += record.errors;
    entry.costUsd += record.costUsd;
    entry.records += 1;

    if (record.p95Ms !== null) {
      entry.p95Total += record.p95Ms;
      entry.p95Count += 1;
    }

    services.set(record.service, entry);
  }

  const serviceSummaries = [...services.values()]
    .map((entry) => ({
      service: entry.service,
      records: entry.records,
      requests: entry.requests,
      errors: entry.errors,
      errorRatePct:
        entry.requests > 0 ? round((entry.errors / entry.requests) * 100) : 0,
      avgP95Ms:
        entry.p95Count > 0
          ? round(entry.p95Total / entry.p95Count, 1)
          : null,
      costUsd: round(entry.costUsd),
    }))
    .sort((a, b) => a.service.localeCompare(b.service));

  const attention =
    [...serviceSummaries].sort((a, b) => {
      const byErrorRate = b.errorRatePct - a.errorRatePct;
      if (byErrorRate !== 0) return byErrorRate;
      return (b.avgP95Ms ?? 0) - (a.avgP95Ms ?? 0);
    })[0] ?? null;

  return {
    dateRange: {
      start: dates[0] ?? null,
      end: dates[dates.length - 1] ?? null,
    },
    dayCount: new Set(dates).size,
    serviceCount: serviceSummaries.length,
    recordCount: records.length,
    totalRequests,
    totalErrors,
    overallErrorRatePct:
      totalRequests > 0 ? round((totalErrors / totalRequests) * 100) : 0,
    totalCostUsd: round(totalCostUsd),
    attentionService: attention
      ? {
          service: attention.service,
          requests: attention.requests,
          errors: attention.errors,
          errorRatePct: attention.errorRatePct,
          avgP95Ms: attention.avgP95Ms,
          reason: `Highest error rate (${attention.errorRatePct.toFixed(2)}%)`,
        }
      : null,
    services: serviceSummaries,
  };
}

function cleanUsage(rawRows) {
  if (!Array.isArray(rawRows)) {
    throw new Error('Usage data must be a JSON array.');
  }

  const cleaning = {
    rawRecords: rawRows.length,
    cleanRecords: 0,
    skippedRows: [],
    duplicatesRemoved: [],
    normalizedServiceNames: [],
    nullP95Values: [],
    negativeCostsClamped: [],
    mergedGroups: [],
    outOfOrderRecords: 0,
    missingServiceDays: [],
  };

  const seen = new Set();
  const candidates = [];

  rawRows.forEach((row, index) => {
    if (!row || typeof row !== 'object' || Array.isArray(row)) {
      cleaning.skippedRows.push({
        index,
        reason: 'Row is not an object',
      });
      return;
    }

    const date = typeof row.date === 'string' ? row.date.trim() : '';
    const service = normalizeName(row.service);
    const region = normalizeName(row.region);

    if (!isDateString(date) || !service || !region) {
      cleaning.skippedRows.push({
        index,
        reason: 'Missing or invalid date, service, or region',
      });
      return;
    }

    if (typeof row.service === 'string' && row.service !== service) {
      cleaning.normalizedServiceNames.push({
        date,
        from: row.service,
        to: service,
      });
    }

    const requests = Math.max(0, Math.trunc(toNumber(row.requests) ?? 0));
    const errors = Math.max(0, Math.trunc(toNumber(row.errors) ?? 0));

    let p95Ms = toNumber(row.p95_ms);
    if (p95Ms === null || p95Ms < 0) {
      p95Ms = null;
      cleaning.nullP95Values.push({ date, service });
    }

    let costUsd = toNumber(row.cost_usd) ?? 0;
    if (costUsd < 0) {
      cleaning.negativeCostsClamped.push({
        date,
        service,
        originalUsd: round(costUsd),
        adjustedUsd: 0,
      });
      costUsd = 0;
    }

    const record = {
      date,
      service,
      region,
      requests,
      errors,
      p95Ms,
      costUsd: round(costUsd),
    };

    const exactKey = JSON.stringify([
      record.date,
      record.service,
      record.region,
      record.requests,
      record.errors,
      record.p95Ms,
      record.costUsd,
    ]);

    if (seen.has(exactKey)) {
      cleaning.duplicatesRemoved.push({
        date: record.date,
        service: record.service,
        region: record.region,
      });
      return;
    }

    seen.add(exactKey);
    candidates.push(record);
  });

  const grouped = new Map();

  for (const record of candidates) {
    const key = `${record.date}|${record.service}|${record.region}`;
    const group = grouped.get(key);
    if (group) {
      group.push(record);
    } else {
      grouped.set(key, [record]);
    }
  }

  const merged = [];

  for (const group of grouped.values()) {
    if (group.length === 1) {
      merged.push(group[0]);
      continue;
    }

    const requests = group.reduce((sum, item) => sum + item.requests, 0);
    const errors = group.reduce((sum, item) => sum + item.errors, 0);
    const costUsd = round(
      group.reduce((sum, item) => sum + item.costUsd, 0)
    );
    const p95Values = group
      .map((item) => item.p95Ms)
      .filter((value) => value !== null);
    const p95Ms = p95Values.length > 0 ? Math.max(...p95Values) : null;

    const record = {
      date: group[0].date,
      service: group[0].service,
      region: group[0].region,
      requests,
      errors,
      p95Ms,
      costUsd,
    };

    merged.push(record);
    cleaning.mergedGroups.push({
      date: record.date,
      service: record.service,
      region: record.region,
      sourceRows: group.length,
      requests,
      errors,
      p95Ms,
      costUsd,
    });
  }

  for (let index = 1; index < merged.length; index += 1) {
    if (merged[index].date < merged[index - 1].date) {
      cleaning.outOfOrderRecords += 1;
    }
  }

  merged.sort(
    (a, b) =>
      a.date.localeCompare(b.date) || a.service.localeCompare(b.service)
  );

  const records = merged.map((record) => ({
    ...record,
    errorRatePct:
      record.requests > 0
        ? round((record.errors / record.requests) * 100)
        : 0,
  }));

  cleaning.cleanRecords = records.length;

  const dates = [...new Set(records.map((record) => record.date))].sort();
  const services = [...new Set(records.map((record) => record.service))].sort();
  const present = new Set(
    records.map((record) => `${record.date}|${record.service}`)
  );

  for (const service of services) {
    for (const date of dates) {
      if (!present.has(`${date}|${service}`)) {
        cleaning.missingServiceDays.push({ date, service });
      }
    }
  }

  return {
    records,
    cleaning,
    summary: summarize(records),
  };
}

function loadUsageData(filePath = DEFAULT_DATA_PATH) {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Usage data file not found: ${filePath}`);
  }

  let rawData;
  try {
    rawData = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch (error) {
    throw new Error(
      `Could not parse usage data at ${filePath}: ${error.message}`
    );
  }

  return cleanUsage(rawData);
}

module.exports = {
  cleanUsage,
  loadUsageData,
  DEFAULT_DATA_PATH,
};
