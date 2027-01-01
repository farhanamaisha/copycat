import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';

@Controller()
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get()
  getHello() {
    return {
      message: 'Copy Cat API is running 🚀',
    };
  }

  @Get('stats')
  getPublicStats() {
    return this.appService.getPublicStats();
  }
}
