/** An error whose message is safe to show to the user. */
export class AppError extends Error {
  constructor(public status: number, message: string, public code = 'error', public details?: unknown) {
    super(message);
  }
}
export const notFound = () => new AppError(404, 'This document does not exist, or you do not have access to it.', 'not_found');
export const forbidden = (message: string) => new AppError(403, message, 'forbidden');
export const badRequest = (message: string) => new AppError(400, message, 'bad_request');
