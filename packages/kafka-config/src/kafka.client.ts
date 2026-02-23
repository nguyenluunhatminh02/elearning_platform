import { Kafka, logLevel as KafkaLogLevel, type KafkaConfig } from 'kafkajs';

export interface KafkaClientOptions {
  clientId: string;
  brokers: string[];
  /** Optional log level – defaults to ERROR */
  logLevel?: KafkaLogLevel;
  /** Extra KafkaJS config overrides */
  extra?: Partial<KafkaConfig>;
}

/**
 * Factory that creates a singleton {@link Kafka} instance per `clientId`,
 * ensuring only one connection is established for each microservice.
 */
export class KafkaClientFactory {
  private static instances = new Map<string, Kafka>();

  /**
   * Get (or create) a Kafka client for the given options.
   */
  static create(options: KafkaClientOptions): Kafka {
    const { clientId, brokers, logLevel, extra } = options;

    const existing = KafkaClientFactory.instances.get(clientId);
    if (existing) {
      return existing;
    }

    const kafka = new Kafka({
      clientId,
      brokers,
      logLevel: logLevel ?? KafkaLogLevel.ERROR,
      retry: {
        initialRetryTime: 300,
        retries: 10,
      },
      ...extra,
    });

    KafkaClientFactory.instances.set(clientId, kafka);
    return kafka;
  }

  /**
   * Remove a previously cached client (useful for tests / graceful shutdown).
   */
  static remove(clientId: string): boolean {
    return KafkaClientFactory.instances.delete(clientId);
  }

  /** Clear all cached instances. */
  static clear(): void {
    KafkaClientFactory.instances.clear();
  }
}
