export class AppError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}
export function databaseError(error: { code?: string; message: string }): never {
  const code = error.message;
  if (code.includes('NOT_FOUND') || error.code === 'PGRST116')
    throw new AppError(404, 'NOT_FOUND', 'Record not found in your workspace.');
  if (code.includes('FORBIDDEN'))
    throw new AppError(403, 'FORBIDDEN', 'You do not have permission for this operation.');
  if (
    /POLICY_|APPROVAL_|INVALID_STATE|VERSION_CONFLICT|ALREADY_DECIDED/.test(code) ||
    error.code === '23505'
  )
    throw new AppError(
      409,
      'OPERATION_CONFLICT',
      'The operation is no longer eligible, needs review, or has already been processed. Refresh its details.',
    );
  throw new AppError(
    503,
    'DATABASE_UNAVAILABLE',
    'The data service could not complete this request.',
  );
}
