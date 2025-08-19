# 🚀 Deploy para Produção - Business Performance Studio

Guia completo para deploy em produção usando **Bitbucket Pipelines** e **IIS**.

## 📋 Pré-requisitos

### Servidor Windows/IIS:
- **Windows Server 2019+** ou **Windows 10/11 Pro**
- **IIS 10+** habilitado
- **Node.js 18+** instalado
- **PM2** para gerenciamento de processos
- **MySQL 8.0+** configurado
- **Acesso SSH/RDP** ao servidor

### Bitbucket:
- **Repositório** configurado
- **Pipelines** habilitados
- **Variables** de ambiente configuradas

---

## 🏗️ Estrutura de Deploy

```
📦 Produção
├── 🌐 IIS (Reverse Proxy)
│   ├── Port 80/443 (HTTPS)
│   └── Redireciona para Node.js
├── 🟢 Node.js App
│   ├── Port 3000 (Backend + Frontend)
│   └── Gerenciado por PM2
└── 🗄️ MySQL Database
    └── Multi-tenant databases
```

---

## ⚙️ 1. Configuração do Servidor

### 1.1 Instalar Node.js e PM2

```powershell
# Download Node.js 18+ LTS
# https://nodejs.org/

# Instalar PM2 globalmente
npm install -g pm2
npm install -g pm2-windows-service

# Configurar PM2 como serviço Windows
pm2-service-install
```

### 1.2 Configurar MySQL

```sql
-- Criar databases dos tenants
CREATE DATABASE hb_construpar_bp;
CREATE DATABASE hb_bp8_bp;
CREATE DATABASE hb_demo_bp;

-- Criar usuário de produção
CREATE USER 'hypnobox_prod'@'localhost' IDENTIFIED BY 'SUA_SENHA_FORTE_AQUI';
GRANT ALL PRIVILEGES ON hb_*_bp.* TO 'hypnobox_prod'@'localhost';
FLUSH PRIVILEGES;
```

### 1.3 Configurar IIS

**Habilitar IIS:**
```powershell
# Executar como Administrador
Enable-WindowsOptionalFeature -Online -FeatureName IIS-WebServerRole, IIS-WebServer, IIS-CommonHttpFeatures, IIS-HttpErrors, IIS-HttpLogging, IIS-RequestFiltering, IIS-StaticContent, IIS-DefaultDocument
```

**Instalar URL Rewrite Module:**
- Download: https://www.iis.net/downloads/microsoft/url-rewrite
- Instalar no servidor

**Instalar Application Request Routing (ARR):**
- Download: https://www.iis.net/downloads/microsoft/application-request-routing
- Instalar no servidor

---

## 🔧 2. Configuração do Bitbucket Pipelines

### 2.1 Criar `bitbucket-pipelines.yml`

```yaml
# bitbucket-pipelines.yml
image: node:18

definitions:
  steps:
    - step: &build-and-test
        name: Build and Test
        caches:
          - node
        script:
          - npm ci
          - npm run build
          - npm run test
        artifacts:
          - dist/**
          - node_modules/**
          - package*.json
          - prisma/**
          - public/**
          
    - step: &deploy-production
        name: Deploy to Production
        deployment: production
        script:
          # Criar pacote de deploy
          - mkdir deploy-package
          - cp -r dist deploy-package/
          - cp -r node_modules deploy-package/
          - cp -r public deploy-package/
          - cp -r prisma deploy-package/
          - cp package*.json deploy-package/
          - cp ecosystem.config.js deploy-package/
          - cp .env.production deploy-package/.env
          
          # Upload via SCP/SFTP para o servidor
          - pipe: atlassian/scp-deploy:1.8.0
            variables:
              USER: $PROD_USER
              SERVER: $PROD_SERVER
              REMOTE_PATH: $PROD_PATH
              LOCAL_PATH: 'deploy-package/*'
              
          # Executar comandos no servidor
          - pipe: atlassian/ssh-run:0.7.0
            variables:
              SSH_USER: $PROD_USER
              SERVER: $PROD_SERVER
              COMMAND: |
                cd $PROD_PATH
                npm run db:migrate
                pm2 reload ecosystem.config.js --env production
                pm2 save

pipelines:
  branches:
    main:
      - step: *build-and-test
      - step: *deploy-production
        
  pull-requests:
    '**':
      - step: *build-and-test
```

### 2.2 Configurar Variables no Bitbucket

**Repository Settings → Pipelines → Repository variables:**

```bash
# Servidor de produção
PROD_SERVER=seu-servidor.com
PROD_USER=seu-usuario
PROD_PATH=/var/www/business-performance-studio

# Database
DATABASE_URL=mysql://hypnobox_prod:SUA_SENHA@localhost:3306/business_performance_studio
JWT_SECRET=seu-jwt-super-secreto-producao-2024

# CE.SDK
CESDK_LICENSE=sua-licenca-cesdk-producao
CESDK_USER_ID=seu-user-id-producao

# Outros
NODE_ENV=production
ALLOWED_ORIGINS=https://seu-dominio.com
```

---

## 📝 3. Arquivos de Configuração

### 3.1 Criar `.env.production`

```env
# .env.production
NODE_ENV=production
PORT=3000

# Database
DATABASE_URL=mysql://hypnobox_prod:SUA_SENHA@localhost:3306/business_performance_studio

# JWT
JWT_SECRET=seu-jwt-super-secreto-producao-2024
JWT_EXPIRES_IN=7d

# CE.SDK
CESDK_LICENSE=sua-licenca-cesdk-producao
CESDK_USER_ID=seu-user-id-producao

# Security
ALLOWED_ORIGINS=https://seu-dominio.com
RATE_LIMIT_WINDOW=900000
RATE_LIMIT_REQUESTS=100

# Files
UPLOAD_DIR=uploads
OUTPUT_DIR=output
MAX_FILE_SIZE=52428800
MAX_IMAGES=50

# Logging
LOG_LEVEL=info
LOG_FILE=business-performance-studio.log

# Auth
AUTH_MODE=standalone
ENABLE_LOCAL_AUTH=true
ENABLE_CRM_AUTH=false
```

### 3.2 Criar `ecosystem.config.js`

```javascript
// ecosystem.config.js
module.exports = {
  apps: [{
    name: 'business-performance-studio',
    script: 'dist/server.js',
    instances: 'max',
    exec_mode: 'cluster',
    env: {
      NODE_ENV: 'development',
      PORT: 3000
    },
    env_production: {
      NODE_ENV: 'production',
      PORT: 3000
    },
    error_file: 'logs/err.log',
    out_file: 'logs/out.log',
    log_file: 'logs/combined.log',
    time: true,
    max_memory_restart: '1G',
    node_args: '--max-old-space-size=1024'
  }]
};
```

### 3.3 Configurar IIS - `web.config`

```xml
<!-- web.config na pasta do site IIS -->
<?xml version="1.0" encoding="utf-8"?>
<configuration>
  <system.webServer>
    <rewrite>
      <rules>
        <!-- Regra para redirecionar para Node.js -->
        <rule name="NodeJS" stopProcessing="true">
          <match url=".*" />
          <conditions>
            <add input="{REQUEST_FILENAME}" matchType="IsFile" negate="true" />
          </conditions>
          <action type="Rewrite" url="http://localhost:3000/{R:0}" />
        </rule>
      </rules>
    </rewrite>
    
    <!-- Headers de segurança -->
    <httpProtocol>
      <customHeaders>
        <add name="X-Frame-Options" value="DENY" />
        <add name="X-Content-Type-Options" value="nosniff" />
        <add name="X-XSS-Protection" value="1; mode=block" />
        <add name="Strict-Transport-Security" value="max-age=31536000; includeSubDomains" />
      </customHeaders>
    </httpProtocol>
    
    <!-- Compressão -->
    <urlCompression doStaticCompression="true" doDynamicCompression="true" />
    
    <!-- Cache para assets estáticos -->
    <staticContent>
      <clientCache cacheControlMode="UseMaxAge" cacheControlMaxAge="30.00:00:00" />
    </staticContent>
  </system.webServer>
</configuration>
```

---

## 🚀 4. Processo de Deploy

### 4.1 Deploy Automático via Bitbucket

```bash
# 1. Fazer push para branch main
git add .
git commit -m "feat: deploy para produção"
git push origin main

# 2. Bitbucket Pipelines automaticamente:
#    - Faz build do projeto
#    - Executa testes
#    - Faz deploy para o servidor
#    - Reinicia PM2
```

### 4.2 Deploy Manual (Emergência)

```bash
# No servidor de produção
cd /var/www/business-performance-studio

# Backup da versão atual
cp -r dist dist.backup.$(date +%Y%m%d_%H%M%S)

# Pull das mudanças
git pull origin main

# Build
npm run build

# Migrate database se necessário
npm run db:migrate

# Restart aplicação
pm2 reload ecosystem.config.js --env production
pm2 save
```

---

## 🗄️ 5. Configuração de Database

### 5.1 Executar Migrations

```bash
# No servidor de produção
cd /var/www/business-performance-studio

# Executar migrations para cada tenant
npx prisma migrate deploy --schema=prisma/schema.prisma
```

### 5.2 Criar Usuários Admin dos Tenants

```bash
# Executar script de criação de usuários
node scripts/create-admin-users.js
```

---

## 🔒 6. Configurações de Segurança

### 6.1 Firewall Windows

```powershell
# Permitir apenas portas necessárias
New-NetFirewallRule -DisplayName "Node.js App" -Direction Inbound -Protocol TCP -LocalPort 3000
New-NetFirewallRule -DisplayName "HTTP" -Direction Inbound -Protocol TCP -LocalPort 80
New-NetFirewallRule -DisplayName "HTTPS" -Direction Inbound -Protocol TCP -LocalPort 443
```

### 6.2 SSL/TLS (Certificado)

**Opção 1: Let's Encrypt (Gratuito)**
- Use o Certbot para Windows
- Configure renovação automática

**Opção 2: Certificado Comercial**
- Instale via IIS Manager
- Configure binding HTTPS

### 6.3 Backup Automático

```powershell
# Script PowerShell para backup diário
# Executar via Task Scheduler

$backupPath = "C:\Backups\business-performance-studio"
$appPath = "C:\inetpub\wwwroot\business-performance-studio"

# Backup aplicação
Copy-Item -Path $appPath -Destination "$backupPath\app_$(Get-Date -Format 'yyyyMMdd')" -Recurse

# Backup database
mysqldump --all-databases > "$backupPath\db_$(Get-Date -Format 'yyyyMMdd').sql"
```

---

## 📊 7. Monitoramento

### 7.1 PM2 Monitoring

```bash
# Ver status da aplicação
pm2 status

# Ver logs em tempo real
pm2 logs business-performance-studio

# Ver métricas
pm2 monit
```

### 7.2 Health Checks

```bash
# Configurar health check endpoint
curl http://localhost:3000/health

# Resposta esperada:
# {"status": "ok", "timestamp": "2024-01-15T10:30:00.000Z"}
```

---

## 🔄 8. Rollback

### Em caso de problemas:

```bash
# 1. Parar aplicação atual
pm2 stop business-performance-studio

# 2. Restaurar backup
mv dist dist.failed
mv dist.backup.YYYYMMDD_HHMMSS dist

# 3. Restaurar database se necessário
mysql < backup_database.sql

# 4. Reiniciar aplicação
pm2 start ecosystem.config.js --env production
```

---

## ✅ 9. Checklist de Deploy

### Pré-Deploy:
- [ ] Variáveis de ambiente configuradas no Bitbucket
- [ ] Servidor configurado (IIS, Node.js, PM2, MySQL)
- [ ] SSL/TLS configurado
- [ ] Backup atual criado
- [ ] Testes passando

### Durante Deploy:
- [ ] Build executado com sucesso
- [ ] Migrations aplicadas
- [ ] PM2 reiniciado
- [ ] Health check passou

### Pós-Deploy:
- [ ] Site acessível via HTTPS
- [ ] Login funcionando
- [ ] Upload de PSD funcionando
- [ ] Geração de relatórios funcionando
- [ ] Multi-tenant funcionando
- [ ] Logs sem erros

---

## 🆘 10. Troubleshooting

### Problemas Comuns:

**1. Aplicação não inicia:**
```bash
pm2 logs business-performance-studio
# Verificar logs de erro
```

**2. Erro de conexão database:**
```bash
# Verificar string de conexão no .env
# Testar conexão MySQL
mysql -u hypnobox_prod -p -h localhost
```

**3. IIS não redireciona:**
```bash
# Verificar se URL Rewrite está instalado
# Verificar web.config
# Verificar se aplicação Node.js está rodando na porta 3000
```

**4. Erro de permissões:**
```bash
# Verificar permissões das pastas uploads/ e output/
chmod 755 uploads output
```

### Logs Importantes:
- **PM2**: `~/.pm2/logs/`
- **IIS**: `C:\inetpub\logs\LogFiles\`
- **Aplicação**: `logs/business-performance-studio.log`

---

## 📞 Suporte

Para problemas críticos:
1. Verificar logs da aplicação
2. Verificar status PM2
3. Verificar conectividade database
4. Executar rollback se necessário

**Contato**: [Seu email de suporte]

---

**✅ Deploy concluído com sucesso!** 🎉