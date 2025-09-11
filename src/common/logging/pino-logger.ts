import { LoggerModule } from 'nestjs-pino';

export const PinoLoggerModule = LoggerModule.forRoot({
  pinoHttp: {
    transport: {
      target: 'pino-pretty',
      options: {
        colorize: true,
        translateTime: 'SYS:standard',
        singleLine: true,
      },
    },
    autoLogging: true,
    serializers: {
      req: (req) => ({
        id: req.id,
        method: req.method,
        url: req.url,
      }),
      res: (res) => ({
        statusCode: res.statusCode,
      }),
    },
    customProps: (req) => ({
      correlationId: (req as any).correlationId,
      userId: (req as any).userId ?? 'anonymous',
    }),
  },
});
