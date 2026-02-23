import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { KafkaModule } from './kafka/kafka.module';
import { CoursesModule } from './courses/courses.module';
import { CategoriesModule } from './categories/categories.module';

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
    CoursesModule,
    CategoriesModule,
  ],
})
export class AppModule {}
