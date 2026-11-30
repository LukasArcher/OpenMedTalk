export function parseNumberInput(value: string): number {
  const normalized = value
    .trim()
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٫,]/g, '.');
  if (!/^-?\d+(?:\.\d+)?$/.test(normalized)) throw Error('Invalid number input');
  const number = Number(normalized);
  if (!Number.isFinite(number)) throw Error('Invalid number input');
  return number;
}
