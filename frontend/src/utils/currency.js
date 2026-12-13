const takaFormatter = new Intl.NumberFormat("en-BD", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatTaka(value) {
  return `৳${takaFormatter.format(Number(value ?? 0))}`;
}
