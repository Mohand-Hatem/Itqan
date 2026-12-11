import { Global, Module } from "@nestjs/common";
import { FcmService } from "./fcm.service.js";
import { NotificationsController } from "./notifications.controller.js";
import { NotificationsService } from "./notifications.service.js";
import { PushTokensController } from "./push-tokens.controller.js";
import { PushTokensService } from "./push-tokens.service.js";
import { SseController } from "./sse.controller.js";
import { SseService } from "./sse.service.js";

@Global()
@Module({
  controllers: [NotificationsController, PushTokensController, SseController],
  providers: [NotificationsService, SseService, FcmService, PushTokensService],
  exports: [NotificationsService, SseService, FcmService, PushTokensService],
})
export class NotificationsModule {}
