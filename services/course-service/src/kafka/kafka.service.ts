import {
  Injectable,
  OnModuleInit,
  OnModuleDestroy,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  Kafka,
  Producer,
  Consumer,
  Partitioners,
  CompressionTypes,
  EachMessagePayload,
} from 'kafkajs';

export interface KafkaMessageHandler {
  (payload: { topic: string; partition: number; message: Record<string, unknown> }): Promise<void>;
}

@Injectable()
export class KafkaService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(KafkaService.name);
  private kafka: Kafka;
  private producer: Producer;
  private consumer: Consumer;
  private producerConnected = false;
  private consumerConnected = false;
  private readonly handlers = new Map<string, KafkaMessageHandler>();

  constructor(private readonly configService: ConfigService) {
    const brokers = this.configService
      .get<string>('KAFKA_BROKERS', 'localhost:9092')
      .split(',')
      .map((b) => b.trim());

    this.kafka = new Kafka({
      clientId: 'course-service',
      brokers,
      retry: {
        initialRetryTime: 300,
        retries: 10,
      },
    });

    this.producer = this.kafka.producer({
      createPartitioner: Partitioners.DefaultPartitioner,
      allowAutoTopicCreation: true,
      idempotent: true,
    });

    this.consumer = this.kafka.consumer({
      groupId: 'course-service-group',
      sessionTimeout: 30000,
      heartbeatInterval: 3000,
    });
  }

  async onModuleInit(): Promise<void> {
    // Connect producer
    try {
      await this.producer.connect();
      this.producerConnected = true;
      this.logger.log('Kafka producer connected');
    } catch (error) {
      this.logger.error('Failed to connect Kafka producer', error);
    }

    // Connect consumer
    try {
      await this.consumer.connect();
      this.consumerConnected = true;
      this.logger.log('Kafka consumer connected');
    } catch (error) {
      this.logger.error('Failed to connect Kafka consumer', error);
    }
  }

  async onModuleDestroy(): Promise<void> {
    try {
      await this.producer.disconnect();
      this.producerConnected = false;
      this.logger.log('Kafka producer disconnected');
    } catch (error) {
      this.logger.error('Error disconnecting Kafka producer', error);
    }

    try {
      await this.consumer.disconnect();
      this.consumerConnected = false;
      this.logger.log('Kafka consumer disconnected');
    } catch (error) {
      this.logger.error('Error disconnecting Kafka consumer', error);
    }
  }

  async publish<T = unknown>(
    topic: string,
    message: T,
    key?: string,
  ): Promise<void> {
    if (!this.producerConnected) {
      this.logger.warn('Kafka producer not connected, attempting reconnect...');
      try {
        await this.producer.connect();
        this.producerConnected = true;
      } catch (error) {
        this.logger.error('Kafka reconnect failed, message not sent', error);
        return;
      }
    }

    try {
      await this.producer.send({
        topic,
        compression: CompressionTypes.GZIP,
        messages: [
          {
            key: key ?? null,
            value: JSON.stringify(message),
            timestamp: Date.now().toString(),
          },
        ],
      });
      this.logger.debug(`Published message to topic "${topic}"`);
    } catch (error) {
      this.logger.error(`Failed to publish to topic "${topic}"`, error);
    }
  }

  async subscribe(
    topics: string[],
    handler: KafkaMessageHandler,
  ): Promise<void> {
    if (!this.consumerConnected) {
      this.logger.warn('Kafka consumer not connected, cannot subscribe');
      return;
    }

    for (const topic of topics) {
      this.handlers.set(topic, handler);
      await this.consumer.subscribe({ topic, fromBeginning: false });
      this.logger.log(`Subscribed to topic "${topic}"`);
    }

    await this.consumer.run({
      eachMessage: async ({ topic, partition, message }: EachMessagePayload) => {
        const topicHandler = this.handlers.get(topic);
        if (!topicHandler) {
          this.logger.warn(`No handler registered for topic "${topic}"`);
          return;
        }

        try {
          const value = message.value?.toString();
          if (!value) {
            this.logger.warn(`Empty message received on topic "${topic}"`);
            return;
          }

          const parsedMessage = JSON.parse(value);
          await topicHandler({ topic, partition, message: parsedMessage });
          this.logger.debug(
            `Processed message from topic "${topic}" partition ${partition}`,
          );
        } catch (error) {
          this.logger.error(
            `Error processing message from topic "${topic}"`,
            error,
          );
        }
      },
    });
  }
}
