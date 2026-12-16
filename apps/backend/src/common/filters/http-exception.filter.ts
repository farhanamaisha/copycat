import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();

    const request = ctx.getRequest<Request>();
    const response = ctx.getResponse<Response>();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const message =
      status < 500 && exception instanceof HttpException
        ? exception.getResponse()
        : 'Internal server error';

    if (status >= 500) {
      this.logServerError(exception);
    }

    response.status(status).json({
      success: false,
      statusCode: status,
      path: request.url,
      timestamp: new Date().toISOString(),
      message,
    });
  }

  private logServerError(exception: unknown): void {
    if (!(exception instanceof Error)) {
      this.logger.error(`Unhandled server error (${typeof exception})`);
      return;
    }

    const errorName = /^[A-Za-z][A-Za-z0-9_.]*$/.test(exception.name)
      ? exception.name
      : 'Error';
    const stackTrace = exception.stack
      ?.split(/\r?\n/)
      .slice(1)
      .map((line) => {
        const location =
          line.match(/\((.+):(\d+):(\d+)\)$/) ??
          line.match(/^\s+at\s+(.+):(\d+):(\d+)$/);
        if (!location) return undefined;

        const filePath = location[1]
          .replace(/[?#].*$/, '')
          .replace(/\/\/[^/@]+@/, '//[REDACTED]@');
        return `    at ${filePath}:${location[2]}:${location[3]}`;
      })
      .filter((line): line is string => Boolean(line))
      .join('\n');

    if (stackTrace) {
      this.logger.error(`Unhandled server error (${errorName})`, stackTrace);
    } else {
      this.logger.error(`Unhandled server error (${errorName})`);
    }
  }
}
