// Core interfaces for the Business Performance Studio

export interface PSDLayerData {
  type: string;
  name: string;
  text?: string;
  fontSize?: number;
  fill?: {
    'fill/image/imageFileURI'?: string;
    [key: string]: unknown;
  };
  transform?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  [key: string]: unknown;
}

export interface PSDExtractedData {
  layers: {
    [layerName: string]: PSDLayerData;
  };
  dimensions: {
    width: number;
    height: number;
  };
}

export interface ImageGenerationItem {
  data: PSDExtractedData;
}

export interface ImageGenerationRequest {
  items: ImageGenerationItem[];
  outputPathBase: string;
}

export interface ImageGenerationResult {
  index?: number;
  variationId?: number;
  success: boolean;
  outputPath?: string;
  message?: string;
  error?: string;
  processingTime?: number;
  fileSize?: number;
}

export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  message?: string | undefined;
  error?: string | undefined;
  timestamp: string;
}

export interface BatchGenerationResponse extends ApiResponse {
  data: {
    results: ImageGenerationResult[];
    totalProcessed: number;
    successCount: number;
    failureCount: number;
  };
}

export interface HealthCheckResponse {
  status: 'healthy' | 'unhealthy';
  timestamp: string;
  version: string;
  services: {
    cesdk: boolean;
    fileSystem: boolean;
  };
}

export interface AppConfig {
  port: number;
  env: 'development' | 'production' | 'test';
  upload: {
    maxFileSize: number;
    allowedTypes: string[];
    destination: string;
  };
  output: {
    directory: string;
    maxImages: number;
  };
  security: {
    rateLimitWindow: number;
    rateLimitRequests: number;
  };
  logging: {
    level: string;
    filename: string;
  };
}

// AI-specific interfaces
export interface AIGenerationRequest {
  campaign: 'vendas' | 'awareness' | 'evento';
  audience: 'jovem' | 'executivo' | 'familia';
  tone: 'urgencia' | 'elegancia' | 'divertido';
  variations: number;
}

export interface AIVariationResult extends ImageGenerationResult {
  variationId: number;
  confidenceScore?: number;
  reasoning?: string;
  category?: 'high_performance' | 'medium_performance' | 'experimental';
}

export interface AIBatchResponse extends ApiResponse {
  data: {
    results: AIVariationResult[];
    totalRequested: number;
    totalGenerated: number;
    successCount: number;
    failureCount: number;
    categories: {
      high_performance: number;
      medium_performance: number;
      experimental: number;
    };
  };
}