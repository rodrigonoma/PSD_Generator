# Business Performance Studio by Hypnobox

Enterprise-grade PSD automation system designed to accelerate business performance through intelligent design automation.

## 🚀 Features

- **Professional PSD Processing**: Extract and manipulate PSD layers with precision
- **Batch Image Generation**: Generate multiple variations from a single template
- **Enterprise Architecture**: TypeScript, layered architecture, comprehensive testing
- **Production Ready**: Logging, monitoring, error handling, rate limiting
- **Modern Frontend**: Angular 17+ with state management and reactive forms
- **API Documentation**: Swagger/OpenAPI integration
- **Health Monitoring**: Built-in health checks and observability

## 🏗️ Architecture

### Backend (Node.js + TypeScript)
```
src/
├── controllers/     # Request handlers
├── services/       # Business logic
├── models/         # TypeScript interfaces
├── middleware/     # Custom middleware
├── validators/     # Request validation
├── config/         # Configuration management
├── utils/          # Shared utilities
└── tests/          # Comprehensive test suite
```

### Frontend (Angular 17+)
```
frontend/
├── src/app/
│   ├── core/       # Singleton services, guards
│   ├── shared/     # Reusable components
│   ├── features/   # Feature modules
│   └── models/     # TypeScript interfaces
```

## 🛠️ Installation

### Quick Start

**📖 Para instruções detalhadas de setup local, consulte: [SETUP.md](./SETUP.md)**

### Prerequisites
- Node.js 18+
- npm or yarn
- IMG.LY CE.SDK license

### Quick Setup

1. **Install dependencies**
```bash
npm install
```

2. **Environment configuration**
```bash
cp .env.example .env
# Edit .env with your configuration
```

3. **Run development server**
```bash
npm run dev
```

4. **Access the application**
- Frontend: http://localhost:3000
- API: http://localhost:3000/api/v2
- Health: http://localhost:3000/health

### Frontend Setup (Angular)

1. **Install Angular CLI**
```bash
npm install -g @angular/cli@17
```

2. **Create Angular project**
```bash
ng new business-performance-studio-frontend --routing --style=scss
cd business-performance-studio-frontend
```

3. **Install dependencies**
```bash
ng add @angular/material
ng add @ngrx/store
ng add @ngrx/effects
```

## 📚 API Documentation

### Health Endpoints
- `GET /health` - System health status
- `GET /health/liveness` - Liveness probe
- `GET /health/readiness` - Readiness probe

### PSD Processing
- `POST /api/v2/extract-psd-data` - Extract PSD layer data
- `POST /api/v2/generate-images-batch` - Generate multiple images

### Legacy Endpoints (v1)
- `POST /extract-psd-data` - Legacy PSD extraction
- `POST /generate-images-batch` - Legacy batch generation
- `POST /generate-image` - Single image generation

## 🧪 Testing

### Run all tests
```bash
npm test
```

### Run with coverage
```bash
npm run test:coverage
```

### Watch mode
```bash
npm run test:watch
```

### Test Structure
- **Unit Tests**: Services, controllers, utilities
- **Integration Tests**: API endpoints, middleware
- **E2E Tests**: Complete user workflows

## 🔧 Configuration

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `PORT` | Server port | `3000` |
| `NODE_ENV` | Environment | `development` |
| `CESDK_LICENSE` | CE.SDK license key | Required |
| `MAX_FILE_SIZE` | Max upload size (bytes) | `52428800` (50MB) |
| `MAX_IMAGES` | Max images per batch | `50` |
| `RATE_LIMIT_REQUESTS` | Rate limit per window | `100` |
| `LOG_LEVEL` | Logging level | `info` |

## 🚦 Development

### Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run lint` - Run ESLint
- `npm run lint:fix` - Fix ESLint errors
- `npm test` - Run tests
- `npm run test:coverage` - Run tests with coverage

### Code Quality

- **TypeScript**: Strict type checking enabled
- **ESLint**: Comprehensive linting rules
- **Jest**: Testing framework with coverage
- **Prettier**: Code formatting (recommended)

## 📊 Monitoring

### Health Checks
The application provides multiple health check endpoints:

- **Health**: Overall system status
- **Liveness**: Process health (K8s compatible)
- **Readiness**: Service readiness (K8s compatible)

### Logging
Structured JSON logging with Winston:
- File-based logging with rotation
- Console output in development
- Configurable log levels
- Request/response logging

## 🔒 Security

- **Rate Limiting**: Configurable request limits
- **CORS**: Controlled cross-origin access
- **Helmet**: Security headers
- **File Validation**: Strict upload validation
- **Input Validation**: Joi schema validation

## 🚀 Production Deployment

### Build for Production
```bash
npm run build
NODE_ENV=production npm start
```

### Performance Considerations
- **Compression**: Gzip enabled
- **Static Assets**: Efficient serving
- **Memory Management**: Proper cleanup
- **Process Management**: PM2 recommended

## 📝 API Examples

### Extract PSD Data
```javascript
const formData = new FormData();
formData.append('psd-file', psdFile);

const response = await fetch('/api/v2/extract-psd-data', {
  method: 'POST',
  body: formData
});

const { data } = await response.json();
```

### Generate Images Batch
```javascript
const payload = {
  items: [
    {
      data: {
        "TextLayer1": {
          text: "Custom Text 1",
          fontSize: 24
        }
      }
    }
  ],
  outputPathBase: "campaign_"
};

const formData = new FormData();
formData.append('psd-file', psdFile);
formData.append('items', JSON.stringify(payload.items));
formData.append('outputPathBase', payload.outputPathBase);

const response = await fetch('/api/v2/generate-images-batch', {
  method: 'POST',
  body: formData
});
```

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for new functionality
5. Ensure all tests pass
6. Submit a pull request

## 📄 License

MIT License - see LICENSE file for details.

## 🆘 Support

- **Documentation**: Check the `/docs` folder
- **Issues**: Submit via GitHub Issues
- **Email**: support@hypnobox.com.br

---

**Business Performance Studio** - Accelerating business success through intelligent design automation.

© 2024 Hypnobox. All rights reserved.