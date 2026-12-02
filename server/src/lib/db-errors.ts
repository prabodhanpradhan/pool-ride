/** True when a PostgreSQL unique constraint was violated (SQLSTATE 23505). Drizzle may wrap the driver error. */
export function isUniqueViolation(error: unknown): boolean {
  const code = (error as { code?: string } | null)?.code;
  const causeCode = (error as { cause?: { code?: string } } | null)?.cause?.code;
  return code === '23505' || causeCode === '23505';
}
