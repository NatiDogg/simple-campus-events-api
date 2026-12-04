import { Module } from '@nestjs/common';
import { EventsService } from './events.service';
import { EventsController } from './events.controller';
import { EventPolicy } from './policy/event.policy';
import { UsersModule } from '../users/users.module';
import { MailModule } from '../mail/mail.module';

@Module({
  imports: [UsersModule, MailModule],
  providers: [EventsService, EventPolicy],
  controllers: [EventsController],
})
export class EventsModule {}
