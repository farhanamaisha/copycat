import {
  ArgumentsHost,
  BadRequestException,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';
import { HttpExceptionFilter } from './http-exception.filter';

describe('HttpExceptionFilter', () => {
  let filter: HttpExceptionFilter;
  let response: {
    status: jest.Mock;
    json: jest.Mock;
  };
  let host: ArgumentsHost;
  let loggerError: jest.SpyInstance;

  beforeEach(() => {
    filter = new HttpExceptionFilter();
    response = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    host = {
      switchToHttp: () => ({
        getRequest: () => ({ url: '/test' }),
        getResponse: () => response as unknown as Response,
      }),
    } as unknown as ArgumentsHost;
    loggerError = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('logs only safe stack frames and keeps unexpected 500 responses generic', () => {
    const exception = new Error('password=hunter2 token=private-token');
    exception.stack = [
      'Error: password=hunter2 token=private-token',
      '    at private-token-handler (C:\\app\\handler.js:10:5)',
    ].join('\n');

    filter.catch(exception, host);

    expect(loggerError).toHaveBeenCalledWith(
      'Unhandled server error (Error)',
      '    at C:\\app\\handler.js:10:5',
    );
    expect(JSON.stringify(loggerError.mock.calls)).not.toContain('hunter2');
    expect(JSON.stringify(loggerError.mock.calls)).not.toContain(
      'private-token',
    );
    expect(response.status).toHaveBeenCalledWith(500);
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Internal server error',
      }),
    );
  });

  it('keeps 5xx HttpException responses generic', () => {
    filter.catch(
      new InternalServerErrorException('Sensitive internal detail'),
      host,
    );

    expect(response.status).toHaveBeenCalledWith(500);
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        message: 'Internal server error',
      }),
    );
  });

  it('preserves 4xx responses without logging them', () => {
    const exception = new BadRequestException('Invalid input');

    filter.catch(exception, host);

    expect(loggerError).not.toHaveBeenCalled();
    expect(response.status).toHaveBeenCalledWith(400);
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        message: exception.getResponse(),
      }),
    );
  });
});
