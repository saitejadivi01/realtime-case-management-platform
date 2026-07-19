import { Kafka, type Producer } from "kafkajs";
import type { CaseUpdateEvent } from "../domain/case.js";

export interface AuditPublisher {
  connect(): Promise<void>;
  publish(event: CaseUpdateEvent): Promise<void>;
  close(): Promise<void>;
}

export class NoopAuditPublisher implements AuditPublisher {
  async connect(): Promise<void> {}
  async publish(_event: CaseUpdateEvent): Promise<void> {}
  async close(): Promise<void> {}
}

export class KafkaAuditPublisher implements AuditPublisher {
  private readonly producer: Producer;

  constructor(
    brokers: string[],
    clientId: string,
    private readonly topic: string,
  ) {
    this.producer = new Kafka({ clientId, brokers }).producer({
      allowAutoTopicCreation: true,
    });
  }

  async connect(): Promise<void> {
    await this.producer.connect();
  }

  async publish(event: CaseUpdateEvent): Promise<void> {
    await this.producer.send({
      topic: this.topic,
      messages: [
        {
          key: event.case.id,
          value: JSON.stringify(event),
          headers: { correlationId: event.correlationId },
        },
      ],
    });
  }

  async close(): Promise<void> {
    await this.producer.disconnect();
  }
}
