# 🚀 Setup Local - Business Performance Studio

## 📋 Pré-requisitos

Antes de começar, certifique-se de ter instalado:

- **Node.js 18+** ([Download aqui](https://nodejs.org/))
- **npm** (vem com Node.js) ou **yarn**
- **Git** ([Download aqui](https://git-scm.com/))

## 🛠️ Configuração do Ambiente

### 1. **Preparar o Projeto**

```bash
# Navegue até o diretório do projeto
cd C:\imgly_novo

# Instale as dependências
npm install
```

### 2. **Configurar Variáveis de Ambiente**

```bash
# Copie o arquivo de exemplo
cp .env.example .env
```

**Edite o arquivo `.env` com suas configurações:**

```env
# Server Configuration
PORT=3000
NODE_ENV=development

# CE.SDK Configuration (IMPORTANTE: Configure suas chaves)
CESDK_LICENSE=your-cesdk-license-key
CESDK_USER_ID=your-user-id

# File Upload Configuration
MAX_FILE_SIZE=52428800
ALLOWED_FILE_TYPES=.psd
UPLOAD_DIR=uploads

# Output Configuration
OUTPUT_DIR=output
MAX_IMAGES=50

# Security Configuration
RATE_LIMIT_WINDOW=900000
RATE_LIMIT_REQUESTS=100
ALLOWED_ORIGINS=http://localhost:4200,http://localhost:3000

# Logging Configuration
LOG_LEVEL=info
LOG_FILE=business-performance-studio.log
```

### 3. **Criar Diretórios Necessários**

```bash
# Criar diretórios que serão usados pela aplicação
mkdir -p uploads output logs
```

## ⚡ Executando o Projeto

### **Modo Desenvolvimento (Recomendado)**

```bash
# Instalar dependências de desenvolvimento
npm install

# Executar em modo desenvolvimento com hot reload
npm run dev
```

### **Modo Produção**

```bash
# Build do projeto TypeScript
npm run build

# Executar versão de produção
npm start
```

## 🧪 Executando Testes

```bash
# Executar todos os testes
npm test

# Executar testes com coverage
npm run test:coverage

# Executar testes em modo watch
npm run test:watch

# Verificar qualidade do código
npm run lint
```

## 🌐 Acessando a Aplicação

Após executar `npm run dev`, a aplicação estará disponível em:

- **Frontend**: http://localhost:3000
- **API**: http://localhost:3000/api/v2
- **Health Check**: http://localhost:3000/health
- **Documentação**: http://localhost:3000/docs (quando implementada)

## 📁 Estrutura de Arquivos Atual

```
C:\imgly_novo\
├── src/                    # Código TypeScript
│   ├── controllers/        # Controllers da API
│   ├── services/          # Lógica de negócio
│   ├── models/            # Interfaces TypeScript
│   ├── middleware/        # Middleware customizado
│   ├── validators/        # Validação de dados
│   ├── config/            # Configurações
│   ├── utils/             # Utilitários
│   ├── routes/            # Definição de rotas
│   ├── tests/             # Testes unitários e integração
│   └── server.ts          # Servidor principal
├── dist/                  # Código compilado (gerado)
├── public/                # Frontend atual (HTML/CSS/JS)
├── fonts/                 # Fontes Bebas Neue
├── uploads/               # Arquivos enviados
├── output/                # Imagens geradas
├── logs/                  # Logs da aplicação
├── package.json           # Dependências e scripts
├── tsconfig.json          # Configuração TypeScript
└── .env                   # Variáveis de ambiente
```

## 🔧 Scripts Disponíveis

| Script | Comando | Descrição |
|--------|---------|-----------|
| Desenvolvimento | `npm run dev` | Executa com hot reload |
| Build | `npm run build` | Compila TypeScript |
| Produção | `npm start` | Executa versão compilada |
| Testes | `npm test` | Executa todos os testes |
| Coverage | `npm run test:coverage` | Testes com cobertura |
| Lint | `npm run lint` | Verifica qualidade do código |
| Fix Lint | `npm run lint:fix` | Corrige problemas automaticamente |

## 🎯 Testando a API

### **1. Health Check**
```bash
curl http://localhost:3000/health
```

### **2. Upload e Extração de PSD**
```bash
curl -X POST \
  http://localhost:3000/api/v2/extract-psd-data \
  -F "psd-file=@caminho/para/seu/arquivo.psd"
```

### **3. Geração de Imagens**
```bash
curl -X POST \
  http://localhost:3000/api/v2/generate-images-batch \
  -F "psd-file=@caminho/para/seu/arquivo.psd" \
  -F 'items=[{"data":{"TextLayer1":{"text":"Novo Texto","fontSize":24}}}]' \
  -F "outputPathBase=teste_"
```

## 🐛 Solução de Problemas

### **Erro: "Cannot find module '@cesdk/node'"**
```bash
# Reinstale as dependências
npm install --force
```

### **Erro: "Permission denied" (Windows)**
```bash
# Execute como administrador ou use:
npm install --no-optional
```

### **Porta 3000 já em uso**
```bash
# Altere a porta no arquivo .env
PORT=3001
```

### **Problemas com fontes**
```bash
# Verifique se as fontes estão na pasta fonts/
ls fonts/
```

## 📊 Logs e Monitoramento

- **Logs de aplicação**: `logs/business-performance-studio.log`
- **Logs de erro**: `logs/error.log`
- **Console**: Logs em tempo real no terminal

## 🚀 Próximos Passos

1. **Configure suas chaves CE.SDK** no arquivo `.env`
2. **Teste com um arquivo PSD real**
3. **Execute os testes** para garantir que tudo funciona
4. **Explore a API** através dos endpoints

## 💡 Dicas Importantes

- **Backup**: Sempre faça backup dos arquivos antes de modificar
- **CE.SDK License**: Sem a licença válida, o processamento PSD falhará
- **Memória**: Para PSDs grandes, monitore o uso de memória
- **Logs**: Sempre verifique os logs em caso de erro

---

**🎉 Pronto!** Seu Business Performance Studio está rodando localmente. Para suporte, consulte os logs ou a documentação técnica.