import { Module } from "@nestjs/common";
import { InProcessEventTransport } from "@momken/events";
import { AuthModule } from "../auth/auth.module";
import { OUTBOX_EVENT_TRANSPORT } from "./outbox.constants";
import { InboxService } from "./inbox.service";
import { OutboxWorkerService } from "./outbox-worker.service";
import { OutboxWriter } from "./outbox-writer.service";

@Module({
  imports: [AuthModule],
  providers: [
    InProcessEventTransport,
    { provide: OUTBOX_EVENT_TRANSPORT, useExisting: InProcessEventTransport },
    OutboxWriter,
    OutboxWorkerService,
    InboxService,
  ],
  exports: [InProcessEventTransport, OutboxWriter, OutboxWorkerService, InboxService],
})
export class OutboxModule {}
