import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { randomUUID } from 'crypto';

@Injectable()
export class LoggerMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    const requestId = randomUUID();
    (req as any).id = requestId;
    res.setHeader('X-Request-Id', requestId);

    const time = new Date().toLocaleTimeString('en-GB');
    console.log(`[${time}] [${requestId.slice(0, 8)}] ${req.method} ${req.originalUrl}`);
    next();
  }
}