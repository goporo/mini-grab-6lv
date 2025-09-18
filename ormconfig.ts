import { DataSource } from 'typeorm';

export const AppDataSource = new DataSource({
  type: 'postgres',
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  username: process.env.DB_USERNAME || 'minigrab',
  password: process.env.DB_PASSWORD || 'minigrab',
  database: process.env.DB_NAME || 'minigrab',
  entities: ['src/**/*.domain{.ts,.js}'], // Match your current domain files
  migrations: ['src/database/migrations/*{.ts,.js}'],
  synchronize: false, // Always false for CLI operations
  logging: process.env.NODE_ENV !== 'production',
});
