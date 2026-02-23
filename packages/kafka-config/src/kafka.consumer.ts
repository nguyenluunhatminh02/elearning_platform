import {
  type Kafka,
  type Consumer,
  type EachMessagePayload,
  type ConsumerSubscribeTopics,
} from 'kafkajs';

/** Callback invoked for every consumed message. */
export type MessageHandler = (
  topic: string,
  partition: number,
  message: {
    key: string | null;
    value: unknown;
    timestamp: string;
    headers: Record<string, string | undefined>;
  },
) => Promise<void>;

export class KafkaConsumerService {
  private consumer: Consumer;
  private connected = false;
  private handlers = new Map<string, MessageHandler>();

  constructor(kafka: Kafka, groupId: string) {
    this.consumer = kafka.consumer({
      groupId,
      sessionTimeout: 30_000,
      heartbeatInterval: 3_000,
      maxBytesPerPartition: 1_048_576, // 1 MB
      retry: { retries: 5 },
    });
  }

  /** Connect the consumer to the Kafka cluster. */
  async connect(): Promise<void> {
    if (this.connected) return;

    try {
      await this.consumer.connect();
      this.connected = true;
      console.log('[KafkaConsumer] Connected successfully');
    } catch (error) {
      console.error('[KafkaConsumer] Failed to connect:', error);
      throw error;
    }
  }

  /** Disconnect the consumer gracefully. */
  async disconnect(): Promise<void> {
    if (!this.connected) return;

    try {
      await this.consumer.disconnect();
      this.connected = false;
      console.log('[KafkaConsumer] Disconnected');
    } catch (error) {
      console.error('[KafkaConsumer] Error during disconnect:', error);
      throw error;
    }
  }

  /**
   * Subscribe to one or more topics.
   *
   * @param topics       - Topic name(s) or regex
   * @param fromBeginning - Whether to read from the beginning of the topic (default false)
   */
  async subscribe(
    topics: string | string[],
    fromBeginning = false,
  ): Promise<void> {
    await this.ensureConnected();

    const topicList = Array.isArray(topics) ? topics : [topics];

    const subscribeConfig: ConsumerSubscribeTopics = {
      topics: topicList,
      fromBeginning,
    };

    try {
      await this.consumer.subscribe(subscribeConfig);
      console.log(`[KafkaConsumer] Subscribed to: ${topicList.join(', ')}`);
    } catch (error) {
      console.error('[KafkaConsumer] Subscribe failed:', error);
      throw error;
    }
  }

  /**
   * Register a handler for a specific topic.
   * Call {@link startConsuming} after all handlers are registered.
   */
  onMessage(topic: string, handler: MessageHandler): void {
    this.handlers.set(topic, handler);
  }

  /**
   * Start consuming messages. Dispatches each message to the handler
   * registered for its topic via {@link onMessage}, or to the optional
   * fallback handler.
   */
  async startConsuming(fallbackHandler?: MessageHandler): Promise<void> {
    await this.ensureConnected();

    await this.consumer.run({
      eachMessage: async (payload: EachMessagePayload) => {
        const { topic, partition, message } = payload;

        const parsedMessage = {
          key: message.key?.toString() ?? null,
          value: this.parseMessageValue(message.value),
          timestamp: message.timestamp,
          headers: this.parseHeaders(message.headers as Record<string, string | Buffer | (string | Buffer)[] | undefined> | undefined),
        };

        const handler = this.handlers.get(topic) ?? fallbackHandler;

        if (!handler) {
          console.warn(
            `[KafkaConsumer] No handler registered for topic "${topic}", skipping message.`,
          );
          return;
        }

        try {
          await handler(topic, partition, parsedMessage);
        } catch (error) {
          console.error(
            `[KafkaConsumer] Error processing message from "${topic}" [partition ${partition}]:`,
            error,
          );
          // In production you may want dead-letter queue logic here.
        }
      },
    });

    console.log('[KafkaConsumer] Consuming messages…');
  }

  // ──────────────────────────────────────────────────────────────────────────

  private async ensureConnected(): Promise<void> {
    if (!this.connected) {
      await this.connect();
    }
  }

  private parseMessageValue(value: Buffer | null): unknown {
    if (!value) return null;
    try {
      return JSON.parse(value.toString());
    } catch {
      return value.toString();
    }
  }

  private parseHeaders(
    headers?: Record<string, string | Buffer | (string | Buffer)[] | undefined>,
  ): Record<string, string | undefined> {
    if (!headers) return {};
    const parsed: Record<string, string | undefined> = {};
    for (const [key, val] of Object.entries(headers)) {
      if (Array.isArray(val)) {
        const first = val[0];
        parsed[key] = first instanceof Buffer ? first.toString() : (first as string);
      } else {
        parsed[key] = val instanceof Buffer ? val.toString() : (val as string | undefined);
      }
    }
    return parsed;
  }
}
