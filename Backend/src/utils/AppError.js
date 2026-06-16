export class AppError extends Error {
  constructor(status, code, message, details = null) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.isOperational = true;
  }

  toBody() {
    const body = { error: { code: this.code, message: this.message } };
    if (this.details !== null && this.details !== undefined) {
      body.error.details = this.details;
    }
    return body;
  }
}
