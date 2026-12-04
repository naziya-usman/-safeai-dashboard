export default function ServiceFilter({ services, value, onChange }) {
  return (
    <div className="service-filter">
      <label htmlFor="service-filter">Filter by service</label>
      <select
        id="service-filter"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="all">All services</option>
        {services.map((service) => (
          <option key={service.service} value={service.service}>
            {service.service}
          </option>
        ))}
      </select>
    </div>
  );
}
