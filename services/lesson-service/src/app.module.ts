import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { KafkaModule } from './kafka/kafka.module';
import { LessonsModule } from './lessons/lessons.module';
import { QuizzesModule } from './quizzes/quizzes.module';

@Module({
  imports: [
    // Configuration
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env.local'],
    }),

    // Database
    PrismaModule,

    // Kafka
    KafkaModule,

    // Feature modules
    LessonsModule,
    QuizzesModule,
  ],
})
export class AppModule {}
