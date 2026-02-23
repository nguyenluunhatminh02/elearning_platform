import {
  type Kafka,
  type Producer,
  type ProducerRecord,
  type RecordMetadata,
  CompressionTypes,
} from 'kafkajs';

export class KafkaProducerService {
  private producer: Producer;
  private connected = false;

  constructor(kafka: Kafka) {
    this.producer = kafka.producer({
      allowAutoTopicCreation: true,
      idempotent: true,
    });
  }

  /** Connect the producer to the Kafka cluster. */
  async connect(): Promise<void> {
    if (this.connected) return;

    try {
      await this.producer.connect();
      this.connected = true;
      console.log('[KafkaProducer] Connected successfully');
    } catch (error) {
      console.error('[KafkaProducer] Failed to connect:', error);
      throw error;
    }
  }

  /** Disconnect the producer gracefully. */
  async disconnect(): Promise<void> {
    if (!this.connected) return;

    try {
      await this.producer.disconnect();
      this.connected = false;
      console.log('[KafkaProducer] Disconnected');
    } catch (error) {
      console.error('[KafkaProducer] Error during disconnect:', error);
      throw error;
    }
  }

  /**
   * Publish a single message to a topic.
   *
   * @param topic  - Kafka topic name
   * @param message - The value to send (will be JSON-stringified)
   * @param key    - Optional partition key
   * @returns Metadata about the produced record(s)
   */
  async publish<T = unknown>(
    topic: string,
    message: T,
    key?: string,
  ): Promise<RecordMetadata[]> {
    await this.ensureConnected();

    const record: ProducerRecord = {
      topic,
      compression: CompressionTypes.GZIP,
      messages: [
        {
          key: key ?? null,
          value: JSON.stringify(message),
          timestamp: Date.now().toString(),
        },
      ],
    };

    try {
      const metadata = await this.producer.send(record);
      return metadata;
    } catch (error) {
      console.error(`[KafkaProducer] Failed to publish to "${topic}":`, error);
      throw error;
    }
  }

  /**
   * Publish multiple messages to a topic in a single batch.
   */
  async publishBatch<T = unknown>(
    topic: string,
    messages: { value: T; key?: string }[],
  ): Promise<RecordMetadata[]> {
    await this.ensureConnected();

    const record: ProducerRecord = {
      topic,
      compression: CompressionTypes.GZIP,
      messages: messages.map((m) => ({
        key: m.key ?? null,
        value: JSON.stringify(m.value),
        timestamp: Date.now().toString(),
      })),
    };

    try {
      return await this.producer.send(record);
    } catch (error) {
      console.error(`[KafkaProducer] Batch publish to "${topic}" failed:`, error);
      throw error;
    }
  }

  // ──────────────────────────────────────────────────────────────────────────

  private async ensureConnected(): Promise<void> {
    if (!this.connected) {
      await this.connect();
    }
  }
}
