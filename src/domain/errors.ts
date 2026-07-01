// Domain throws these; the HTTP error handler maps them to status codes.
export class DomainError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: unknown;

  constructor(code: string, status: number, message: string, details?: unknown) {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export class NotFoundError extends DomainError {
  constructor(message: string, details?: unknown) {
    super('not_found', 404, message, details);
  }
}

export class UnavailableItemError extends DomainError {
  constructor(message: string, details?: unknown) {
    super('item_unavailable', 422, message, details);
  }
}

export class IllegalTransitionError extends DomainError {
  constructor(message: string, details?: unknown) {
    super('illegal_status_transition', 409, message, details);
  }
}

export class ValidationError extends DomainError {
  constructor(message: string, details?: unknown) {
    super('validation_error', 400, message, details);
  }
}
