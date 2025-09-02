// Banking error classes

export class NotSupportedError extends Error {
  constructor(operation: string, provider: string) {
    super(`Operation ${operation} is not supported by provider ${provider}`);
    this.name = 'NotSupportedError';
  }
}

export class ProviderError extends Error {
  public provider: string;
  public errorCode: string;
  public httpStatus?: number;
  public raw?: any;

  constructor(provider: string, errorCode: string, message: string, httpStatus?: number, raw?: any) {
    super(message);
    this.name = 'ProviderError';
    this.provider = provider;
    this.errorCode = errorCode;
    this.httpStatus = httpStatus;
    this.raw = raw;
  }
}

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

export class ConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigurationError';
  }
}

export class TimeoutError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TimeoutError';
  }
}