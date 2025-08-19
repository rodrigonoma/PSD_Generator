/**
 * Business Performance Studio by Hypnobox
 * Advanced PSD automation for business performance
 */

class PSDGeneratorApp {
    constructor() {
        this.state = {
            currentStep: 1,
            uploadedFile: null,
            psdLayers: {},
            allImagesData: [],
            currentImageIndex: 0,
            selectedLayerName: null,
            isProcessing: false,
            isAuthenticated: false,
            user: null,
            authConfig: null,
            token: null,
            tenant: null,
            tenantConfig: null,
            reportsCurrentPage: 1,
            reportsFilters: {
                dateFrom: null,
                dateTo: null,
                operation: null
            },
            reportsMetrics: {},
            // Editor instance
            cesdkInstance: null,
            editorWrapper: null,
        };

        this.elements = {};
        
        // Make this instance globally available for CreativeEditor
        window.psdApp = this;
        
        this.init();
    }

    /**
     * Detect tenant from subdomain or use default for development
     */
    detectTenant() {
        const hostname = window.location.hostname;
        
        // Development mode
        if (hostname.includes('localhost') || hostname.includes('127.0.0.1')) {
            // Check if tenant is stored in localStorage for development
            const storedTenant = localStorage.getItem('dev_tenant');
            if (storedTenant) {
                return storedTenant;
            }
            // Default to demo in development
            return 'demo';
        }
        
        // Production mode - extract from subdomain
        const parts = hostname.split('.');
        if (parts.length >= 4) {
            return parts[0]; // First part is the tenant
        }
        
        // Fallback
        return 'demo';
    }

    /**
     * Get headers with tenant information
     */
    getHeaders(includeAuth = false) {
        const headers = {
            'Content-Type': 'application/json',
            'x-tenant': this.state.tenant
        };
        
        if (includeAuth && this.state.token) {
            headers['Authorization'] = `Bearer ${this.state.token}`;
        }
        
        return headers;
    }

    /**
     * Check if user has financial data access (ADMIN only)
     */
    canViewFinancialData() {
        return this.state.user && this.state.user.role === 'ADMIN';
    }

    /**
     * Show element
     */
    showElement(element) {
        if (element) {
            element.style.display = '';
            element.classList.remove('hidden');
        }
    }

    /**
     * Hide element
     */
    hideElement(element) {
        if (element) {
            element.style.display = 'none';
            element.classList.add('hidden');
        }
    }

    /**
     * Initialize the application
     */
    async init() {
        this.cacheElements();
        this.bindEvents();
        
        // Initialize feather icons
        if (typeof feather !== 'undefined') {
            feather.replace();
        }
        
        // Detect tenant first
        this.state.tenant = this.detectTenant();
        console.log('Detected tenant:', this.state.tenant);
        
        // Load tenant configuration
        await this.loadTenantConfig();
        
        // Initialize authentication
        await this.initAuthentication();
    }

    /**
     * Cache DOM elements for better performance
     */
    cacheElements() {
        this.elements.mainContainer = document.querySelector('.main-container');
        this.elements.loadingOverlay = document.getElementById('loading-overlay');
        this.elements.loadingText = document.getElementById('loading-text');
        this.elements.loadingSubtitle = document.getElementById('loading-subtitle');
        this.elements.loginScreen = document.getElementById('login-screen');
        this.elements.loginCloseBtn = document.getElementById('login-close-btn');
        this.elements.loginTitle = document.getElementById('login-title');
        this.elements.loginSubtitle = document.getElementById('login-subtitle');
        this.elements.loginFormContainer = document.getElementById('login-form-container');
        this.elements.loginForm = document.getElementById('login-form');
        this.elements.registerToggle = document.getElementById('register-toggle');
        this.elements.showRegister = document.getElementById('show-register');
        this.elements.registerFormContainer = document.getElementById('register-form-container');
        this.elements.registerForm = document.getElementById('register-form');
        this.elements.showLogin = document.getElementById('show-login');
        this.elements.crmIntegrationInfo = document.getElementById('crm-integration-info');
        this.elements.crmStatus = document.getElementById('crm-status');
        this.elements.toastContainer = document.getElementById('toast-container');
        this.elements.stepIndicators = document.querySelectorAll('.step');
        this.elements.stepContents = document.querySelectorAll('.step-content');
        this.elements.chooseFileBtn = document.getElementById('choose-file-btn');
        this.elements.psdUpload = document.getElementById('psd-upload');
        this.elements.uploadZone = document.getElementById('upload-zone');
        this.elements.filePreview = document.getElementById('file-preview');
        this.elements.analyzePsdBtn = document.getElementById('analyze-psd');
        this.elements.fileName = document.getElementById('file-name');
        this.elements.fileSize = document.getElementById('file-size');
        this.elements.removeFileBtn = document.getElementById('remove-file');
        this.elements.imageQuantity = document.getElementById('image-quantity');
        this.elements.imageSelectorButtons = document.getElementById('image-selector-buttons');
        this.elements.layersCount = document.getElementById('layers-count');
        this.elements.psdLayers = document.getElementById('psd-layers');
        this.elements.proceedToEditBtn = document.getElementById('proceed-to-edit');
        this.elements.selectedLayerProperties = document.getElementById('selected-layer-properties');
        this.elements.generateButton = document.getElementById('generate-button');
        this.elements.aiGenerateBtn = document.getElementById('ai-generate-btn');
        this.elements.resultsContainer = document.getElementById('results-container');
        this.elements.generateMoreBtn = document.getElementById('generate-more');
        this.elements.newPsdBtn = document.getElementById('new-psd');
        this.elements.downloadAllBtn = document.getElementById('download-all');
        // Preview elements
        this.elements.previewBtn = document.getElementById('preview-button');
        this.elements.previewModal = document.getElementById('preview-modal');
        this.elements.previewModalClose = document.getElementById('preview-modal-close');
        this.elements.previewCanvas = document.getElementById('preview-canvas');
        this.elements.previewLoading = document.getElementById('preview-loading');
        this.elements.refreshPreviewBtn = document.getElementById('refresh-preview');
        this.elements.closePreviewBtn = document.getElementById('close-preview');
        // Advanced Editor elements
        this.elements.editorBtn = document.getElementById('editor-button');
        this.elements.editorModal = document.getElementById('editor-modal');
        this.elements.editorModalClose = document.getElementById('editor-modal-close');
        this.elements.editorLoading = document.getElementById('editor-loading');
        this.elements.cesdkContainer = document.getElementById('cesdk-container');
        this.elements.applyChangesBtn = document.getElementById('apply-changes');
        // Reports
        this.elements.reportsSection = document.getElementById('reports-section');
        this.elements.reportsTableContainer = document.getElementById('reports-table-container');
        this.elements.reportsPaginationContainer = document.getElementById('reports-pagination-container');
        this.elements.exportExcelBtn = document.getElementById('export-excel-btn');
        this.elements.exportPdfBtn = document.getElementById('export-pdf-btn');
        this.elements.refreshReportsBtn = document.getElementById('refresh-reports-btn');
        this.elements.logoutBtn = document.getElementById('logout-btn');
        this.elements.reportsBtn = document.getElementById('reports-btn');
        this.elements.processSection = document.getElementById('process-section');
        this.elements.backToMainBtn = document.getElementById('back-to-main-btn');
        
        // Filters
        this.elements.dateFrom = document.getElementById('date-from');
        this.elements.dateTo = document.getElementById('date-to');
        this.elements.operationFilter = document.getElementById('operation-filter');
        this.elements.applyFiltersBtn = document.getElementById('apply-filters-btn');
        this.elements.clearFiltersBtn = document.getElementById('clear-filters-btn');
        
        // Dashboard metrics
        this.elements.totalOperations = document.getElementById('total-operations');
        this.elements.successRate = document.getElementById('success-rate');
        this.elements.totalRevenue = document.getElementById('total-revenue');
        this.elements.totalProfit = document.getElementById('total-profit');
        this.elements.profitMargin = document.getElementById('profit-margin');
        this.elements.totalImages = document.getElementById('total-images');
        this.elements.avgProcessingTime = document.getElementById('avg-processing-time');
        this.elements.periodText = document.getElementById('period-text');
        this.elements.lastUpdatedText = document.getElementById('last-updated-text');
        this.elements.resultsCount = document.getElementById('results-count');
    }

    /**
     * Bind event listeners
     */
    bindEvents() {
        // ... (existing bindEvents code before menu events) ...
        // Menu events
        this.elements.reportsBtn?.addEventListener('click', (e) => this.handleReports(e));
        this.elements.logoutBtn?.addEventListener('click', (e) => this.handleLogout(e));
        this.elements.backToMainBtn?.addEventListener('click', (e) => this.handleBackToMain(e));
        this.elements.refreshReportsBtn?.addEventListener('click', (e) => this.handleRefreshReports(e));
        this.elements.exportExcelBtn?.addEventListener('click', (e) => this.handleExportExcel(e));
        this.elements.exportPdfBtn?.addEventListener('click', (e) => this.handleExportPDF(e));
        
        // Filter events
        this.elements.applyFiltersBtn?.addEventListener('click', (e) => this.handleApplyFilters(e));
        this.elements.clearFiltersBtn?.addEventListener('click', (e) => this.handleClearFilters(e));
        this.elements.dateFrom?.addEventListener('change', () => this.validateDateRange());
        this.elements.dateTo?.addEventListener('change', () => this.validateDateRange());

        // Login/Register events
        this.elements.loginForm?.addEventListener('submit', (e) => this.handleLogin(e));
        this.elements.registerForm?.addEventListener('submit', (e) => this.handleRegister(e));
        this.elements.loginCloseBtn?.addEventListener('click', () => this.hideLoginScreen());
        this.elements.showRegister?.addEventListener('click', (e) => this.showRegisterForm(e));
        this.elements.showLogin?.addEventListener('click', (e) => this.showLoginForm(e));

        // File upload events
        this.elements.chooseFileBtn?.addEventListener('click', () => this.elements.psdUpload.click());
        this.elements.psdUpload?.addEventListener('change', (e) => this.handleFileSelect(e));
        this.elements.uploadZone?.addEventListener('dragover', (e) => this.handleDragOver(e));
        this.elements.uploadZone?.addEventListener('dragleave', (e) => this.handleDragLeave(e));
        this.elements.uploadZone?.addEventListener('drop', (e) => this.handleFileDrop(e));
        this.elements.removeFileBtn?.addEventListener('click', () => this.removeFile());
        this.elements.analyzePsdBtn?.addEventListener('click', () => this.analyzePsd());
        this.elements.proceedToEditBtn?.addEventListener('click', () => this.proceedToEdit());
        this.elements.generateButton?.addEventListener('click', () => this.generateImages());
        // Add AI Generation button listener
        this.elements.aiGenerateBtn?.addEventListener('click', () => this.showAIConfiguration());
        this.elements.generateMoreBtn?.addEventListener('click', () => this.showStep(3));
        this.elements.newPsdBtn?.addEventListener('click', () => this.startNewProject());
        this.elements.downloadAllBtn?.addEventListener('click', () => this.downloadAllImages());
        // Preview event listeners
        this.elements.previewBtn?.addEventListener('click', () => this.openPreview());
        this.elements.previewModalClose?.addEventListener('click', () => this.closePreview());
        this.elements.refreshPreviewBtn?.addEventListener('click', () => this.refreshPreview());
        this.elements.closePreviewBtn?.addEventListener('click', () => this.closePreview());
        // Advanced Editor event listeners
        this.elements.editorBtn?.addEventListener('click', () => this.openAdvancedEditor());
        this.elements.editorModalClose?.addEventListener('click', () => this.closeAdvancedEditor());
        this.elements.applyChangesBtn?.addEventListener('click', () => this.applyEditorChanges());
        // Close modal when clicking outside
        this.elements.previewModal?.addEventListener('click', (e) => {
            if (e.target === this.elements.previewModal) {
                this.closePreview();
            }
        });
        this.elements.editorModal?.addEventListener('click', (e) => {
            if (e.target === this.elements.editorModal) {
                this.closeAdvancedEditor();
            }
        });

        // Quantity change events
        document.querySelectorAll('.quantity-btn').forEach(button => {
            button.addEventListener('click', (e) => this.handleQuantityChange(e));
        });
        this.elements.imageQuantity?.addEventListener('change', () => this.updateImageEditors());

        // Reports events

        // ... (rest of bindEvents code) ...
    }

    /**
     * Handle reports button click
     */
    handleReports(e) {
        e.preventDefault();
        this.elements.processSection.classList.add('hidden');
        this.elements.reportsSection.classList.remove('hidden');
        
        // Initialize filters with default dates (last 30 days)
        this.initializeReportsFilters();
        
        // Load reports data
        this.loadReportsData();
    }

    /**
     * Handle logout button click
     */
    async handleLogout(e) {
        e.preventDefault();
        
        try {
            // Call logout API
            await this.makeAuthenticatedRequest('/api/auth/logout', {
                method: 'POST'
            });
        } catch (error) {
            console.error('Logout API failed:', error);
            // Continue with local logout even if API fails
        }
        
        // Clear local state
        this.state.isAuthenticated = false;
        this.state.user = null;
        this.state.token = null;
        localStorage.removeItem('auth_token');
        
        // Hide main content and show login
        this.elements.mainContainer.classList.add('hidden');
        this.elements.reportsSection.classList.add('hidden');
        this.elements.processSection.classList.remove('hidden');
        
        this.showToast('Logout realizado com sucesso!', 'success');
        this.showLoginScreen();
    }

    /**
     * Handle back to main button click
     */
    handleBackToMain(e) {
        e.preventDefault();
        this.elements.reportsSection.classList.add('hidden');
        this.elements.processSection.classList.remove('hidden');
    }

    /**
     * Initialize reports filters with default values
     */
    initializeReportsFilters() {
        const today = new Date();
        const thirtyDaysAgo = new Date(today.getTime() - (30 * 24 * 60 * 60 * 1000));
        
        // Set default date range (last 30 days)
        this.elements.dateFrom.value = thirtyDaysAgo.toISOString().split('T')[0];
        this.elements.dateTo.value = today.toISOString().split('T')[0];
        this.elements.operationFilter.value = '';
        
        // Update state
        this.state.reportsFilters = {
            dateFrom: this.elements.dateFrom.value,
            dateTo: this.elements.dateTo.value,
            operation: this.elements.operationFilter.value
        };

        this.updatePeriodText();
    }

    /**
     * Handle refresh reports button click
     */
    handleRefreshReports(e) {
        e.preventDefault();
        this.loadReportsData();
        this.showToast('Relatório atualizado!', 'success');
    }

    /**
     * Handle export to Excel button click
     */
    async handleExportExcel(e) {
        e.preventDefault();
        await this.exportReport('excel');
    }

    /**
     * Handle export to PDF button click
     */
    async handleExportPDF(e) {
        e.preventDefault();
        await this.exportReport('pdf');
    }

    /**
     * Export report in specified format
     */
    async exportReport(format) {
        try {
            // Get current filter values
            const dateFrom = this.elements.dateFrom.value;
            const dateTo = this.elements.dateTo.value;
            const operation = this.elements.operationFilter.value;

            // Build query parameters
            const params = new URLSearchParams();
            params.append('format', format);
            if (dateFrom) params.append('dateFrom', dateFrom);
            if (dateTo) params.append('dateTo', dateTo);
            if (operation) params.append('operation', operation);

            // Show loading state
            const button = format === 'excel' ? this.elements.exportExcelBtn : this.elements.exportPdfBtn;
            const originalText = button.innerHTML;
            button.innerHTML = '<i data-feather="download"></i> Exportando...';
            button.disabled = true;

            // Make request to export endpoint
            const response = await this.makeAuthenticatedRequest(`/api/v2/reports/usage/export?${params.toString()}`, {
                method: 'GET'
            });

            if (!response.ok) {
                throw new Error(`Erro ${response.status}: ${response.statusText}`);
            }

            // Get the blob and create download link
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            
            // Set filename based on format
            const date = new Date().toISOString().split('T')[0];
            const extension = format === 'excel' ? 'xlsx' : 'pdf';
            link.download = `relatorio_uso_${date}.${extension}`;
            
            // Trigger download
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);

            this.showToast(`Relatório ${format.toUpperCase()} exportado com sucesso!`, 'success');

        } catch (error) {
            console.error(`Error exporting ${format}:`, error);
            this.showToast(`Erro ao exportar relatório em ${format.toUpperCase()}`, 'error');
        } finally {
            // Restore button state
            const button = format === 'excel' ? this.elements.exportExcelBtn : this.elements.exportPdfBtn;
            const icon = format === 'excel' ? 'file-text' : 'file';
            button.innerHTML = `<i data-feather="${icon}"></i> ${format === 'excel' ? 'Excel' : 'PDF'}`;
            button.disabled = false;
            
            // Replace feather icons
            if (typeof feather !== 'undefined') {
                feather.replace();
            }
        }
    }

    /**
     * Handle apply filters button click
     */
    handleApplyFilters(e) {
        e.preventDefault();
        
        if (!this.validateDateRange()) {
            return;
        }

        // Update filters state
        this.state.reportsFilters = {
            dateFrom: this.elements.dateFrom.value,
            dateTo: this.elements.dateTo.value,
            operation: this.elements.operationFilter.value
        };

        this.updatePeriodText();
        this.state.reportsCurrentPage = 1; // Reset to first page
        this.loadReportsData();
    }

    /**
     * Handle clear filters button click
     */
    handleClearFilters(e) {
        e.preventDefault();
        this.initializeReportsFilters();
        this.loadReportsData();
    }

    /**
     * Validate date range
     */
    validateDateRange() {
        const dateFrom = new Date(this.elements.dateFrom.value);
        const dateTo = new Date(this.elements.dateTo.value);

        if (dateFrom > dateTo) {
            this.showToast('A data inicial não pode ser maior que a data final', 'error');
            return false;
        }

        const daysDiff = Math.ceil((dateTo - dateFrom) / (1000 * 60 * 60 * 24));
        if (daysDiff > 365) {
            this.showToast('O período máximo é de 365 dias', 'warning');
            return false;
        }

        return true;
    }

    /**
     * Update period text display
     */
    updatePeriodText() {
        const dateFrom = new Date(this.state.reportsFilters.dateFrom);
        const dateTo = new Date(this.state.reportsFilters.dateTo);
        
        const fromStr = dateFrom.toLocaleDateString('pt-BR');
        const toStr = dateTo.toLocaleDateString('pt-BR');
        
        this.elements.periodText.textContent = `Período: ${fromStr} - ${toStr}`;
    }

    /**
     * Load reports data (metrics + table)
     */
    async loadReportsData() {
        try {
            // Load metrics and table data in parallel
            await Promise.all([
                this.loadReportsMetrics(),
                this.renderReportsTable(this.state.reportsCurrentPage)
            ]);
            
            // Update last updated time
            this.elements.lastUpdatedText.textContent = `Atualizado: ${new Date().toLocaleTimeString('pt-BR')}`;
        } catch (error) {
            console.error('Error loading reports data:', error);
            this.showToast('Erro ao carregar dados dos relatórios', 'error');
        }
    }

    /**
     * Load reports metrics for dashboard
     */
    async loadReportsMetrics() {
        try {
            const params = new URLSearchParams({
                dateFrom: this.state.reportsFilters.dateFrom || '',
                dateTo: this.state.reportsFilters.dateTo || '',
                operation: this.state.reportsFilters.operation || ''
            });

            const response = await this.makeAuthenticatedRequest(`/api/v2/reports/metrics?${params}`);
            const result = await response.json();

            if (result.success) {
                this.state.reportsMetrics = result.data;
                this.updateMetricsDisplay();
            } else {
                throw new Error(result.message || 'Erro ao carregar métricas');
            }
        } catch (error) {
            console.error('Error loading metrics:', error);
            this.resetMetricsDisplay();
        }
    }

    /**
     * Update metrics display
     */
    updateMetricsDisplay() {
        const metrics = this.state.reportsMetrics;
        const canViewFinancial = this.canViewFinancialData();
        
        this.elements.totalOperations.textContent = this.formatNumber(metrics.totalOperations || 0);
        this.elements.successRate.textContent = `${(metrics.successRate || 0).toFixed(1)}%`;
        this.elements.totalImages.textContent = this.formatNumber(metrics.totalImages || 0);
        this.elements.avgProcessingTime.textContent = `${(metrics.avgProcessingTime || 0).toFixed(1)}s`;
        
        // Show financial data only for ADMINs
        if (canViewFinancial) {
            this.elements.totalRevenue.textContent = `R$${(metrics.totalCustomerCost || 0).toFixed(2)}`;
            this.elements.totalProfit.textContent = `R$${(metrics.totalProfit || 0).toFixed(2)}`;
            this.elements.profitMargin.textContent = `${(metrics.profitMargin || 0).toFixed(1)}%`;
            
            // Show financial metric cards
            this.showElement(this.elements.totalRevenue.closest('.metric-card'));
            this.showElement(this.elements.totalProfit.closest('.metric-card'));
            this.showElement(this.elements.profitMargin.closest('.metric-card'));
        } else {
            // Hide financial metric cards for non-admin users
            this.hideElement(this.elements.totalRevenue.closest('.metric-card'));
            this.hideElement(this.elements.totalProfit.closest('.metric-card'));
            this.hideElement(this.elements.profitMargin.closest('.metric-card'));
        }
    }

    /**
     * Reset metrics display
     */
    resetMetricsDisplay() {
        this.elements.totalOperations.textContent = '-';
        this.elements.successRate.textContent = '-';
        this.elements.totalRevenue.textContent = '-';
        this.elements.totalProfit.textContent = '-';
        this.elements.profitMargin.textContent = '-';
        this.elements.totalImages.textContent = '-';
        this.elements.avgProcessingTime.textContent = '-';
    }

    /**
     * Format number for display
     */
    formatNumber(num) {
        return new Intl.NumberFormat('pt-BR').format(num);
    }

    /**
     * Render reports table
     */
    async renderReportsTable(page = 1) {
        this.state.reportsCurrentPage = page;
        this.showLoading('Carregando relatório...');
        
        try {
            // Build query parameters with filters
            const params = new URLSearchParams({
                page: page.toString(),
                pageSize: '15',
                dateFrom: this.state.reportsFilters.dateFrom || '',
                dateTo: this.state.reportsFilters.dateTo || '',
                operation: this.state.reportsFilters.operation || ''
            });

            const response = await this.makeAuthenticatedRequest(`/api/v2/reports/usage?${params}`);
            const result = await response.json();

            if (!result.success) {
                throw new Error(result.message || 'Falha ao carregar dados do relatório');
            }

            const { data, ...paginationInfo } = result.data;
            const tableContainer = this.elements.reportsTableContainer;

            // Update results count
            this.elements.resultsCount.textContent = `${paginationInfo.total} resultados encontrados`;

            if (data.length === 0) {
                tableContainer.innerHTML = `
                    <div class="empty-state">
                        <i data-feather="inbox" style="font-size: 3rem; margin-bottom: 1rem;"></i>
                        <p>Nenhum dado encontrado para os filtros selecionados.</p>
                        <button onclick="app.handleClearFilters(event)" class="btn btn-secondary">
                            Limpar Filtros
                        </button>
                    </div>
                `;
                this.elements.reportsPaginationContainer.innerHTML = '';
                return;
            }

            const table = document.createElement('table');
            table.className = 'reports-table';

            const thead = table.createTHead();
            const headerRow = thead.insertRow();
            // Check if we have any batch operations to show quantity column
            const hasBatchOperations = data.some(row => row.operation === 'generateImagesBatch');
            
            // Define headers based on user permissions
            const baseHeaders = [
                { key: 'user', label: 'Usuário' },
                { key: 'operation', label: 'Operação' },
                { key: 'timestamp', label: 'Data/Hora' },
                { key: 'processing_time', label: 'Tempo (s)' }
            ];

            const financialHeaders = this.canViewFinancialData() ? [
                { key: 'customerCost', label: 'Receita (R$)' },
                { key: 'profit', label: 'Lucro (R$)' },
                { key: 'profitMargin', label: 'Margem (%)' }
            ] : [];

            const quantityHeaders = hasBatchOperations ? [{ key: 'quantity', label: 'Quantidade' }] : [];
            
            const statusHeaders = [{ key: 'status', label: 'Status' }];

            const headers = [...baseHeaders, ...financialHeaders, ...quantityHeaders, ...statusHeaders];
            
            headers.forEach(header => {
                const th = document.createElement('th');
                th.textContent = header.label;
                th.className = `th-${header.key}`;
                headerRow.appendChild(th);
            });

            const tbody = table.createTBody();
            data.forEach(row => {
                const tr = tbody.insertRow();
                const operationName = this.getOperationDisplayName(row.operation);
                const processingTime = row.processing_time ? `${(row.processing_time / 1000).toFixed(2)}s` : '-';
                const customerCost = row.customerCost ? `R$${Number(row.customerCost).toFixed(2)}` : '-';
                const profit = row.profit ? `R$${Number(row.profit).toFixed(2)}` : '-';
                const profitMargin = row.profitMargin ? `${Number(row.profitMargin).toFixed(1)}%` : '-';
                const quantity = row.quantity ? this.formatNumber(row.quantity) : '-';
                
                // Build the row HTML dynamically
                let rowHTML = `
                    <td class="td-user">
                        <div class="user-info">
                            <i data-feather="user" class="user-icon"></i>
                            <span>${row.user}</span>
                        </div>
                    </td>
                    <td class="td-operation">
                        <span class="operation-badge operation-${row.operation.toLowerCase()}">
                            ${operationName}
                        </span>
                    </td>
                    <td class="td-timestamp">${new Date(row.timestamp).toLocaleString('pt-BR')}</td>
                    <td class="td-processing-time">${processingTime}</td>
                `;

                // Add financial columns only for ADMINs
                if (this.canViewFinancialData()) {
                    rowHTML += `
                        <td class="td-cost">${customerCost}</td>
                        <td class="td-profit ${Number(row.profit) >= 0 ? 'profit-positive' : 'profit-negative'}">${profit}</td>
                        <td class="td-margin ${Number(row.profitMargin) >= 0 ? 'margin-positive' : 'margin-negative'}">${profitMargin}</td>
                    `;
                }

                // Add quantity column only if we have batch operations
                if (hasBatchOperations) {
                    rowHTML += `
                        <td class="td-quantity">
                            ${row.operation === 'generateImagesBatch' ? 
                                `<span class="quantity-badge">${quantity} imgs</span>` : 
                                '<span class="quantity-na">-</span>'
                            }
                        </td>
                    `;
                }

                rowHTML += `
                    <td class="td-status">
                        <span class="status-badge ${row.status.toLowerCase() === 'success' ? 'success' : 'failed'}">
                            <i data-feather="${row.status.toLowerCase() === 'success' ? 'check-circle' : 'x-circle'}" class="status-icon"></i>
                            ${row.status === 'success' ? 'Sucesso' : 'Falhou'}
                        </span>
                    </td>
                `;

                tr.innerHTML = rowHTML;
            });

            tableContainer.innerHTML = '';
            tableContainer.appendChild(table);
            this.renderPaginationControls(paginationInfo);

        } catch (error) {
            this.showToast(error.message, 'error');
            this.elements.reportsTableContainer.innerHTML = `
                <div class="empty-state error-state">
                    <i data-feather="alert-triangle" style="font-size: 3rem; margin-bottom: 1rem; color: #ff6b6b;"></i>
                    <p>Erro ao carregar relatório.</p>
                    <button onclick="app.handleRefreshReports(event)" class="btn btn-primary">
                        <i data-feather="refresh-cw"></i>
                        Tentar Novamente
                    </button>
                </div>
            `;
            this.elements.resultsCount.textContent = 'Erro ao carregar dados';
        } finally {
            this.hideLoading();
            if (typeof feather !== 'undefined') {
                feather.replace();
            }
        }
    }

    /**
     * Get display name for operation
     */
    getOperationDisplayName(operation) {
        const names = {
            'extractPSDData': 'Extração PSD',
            'generateImagesBatch': 'Geração em Lote',
            'generateSingleImage': 'Geração Individual'
        };
        return names[operation] || operation;
    }

    /**
     * Render pagination controls
     */
    renderPaginationControls({ total, page, pageSize, totalPages }) {
        const paginationContainer = this.elements.reportsPaginationContainer;
        paginationContainer.innerHTML = '';

        if (totalPages <= 1) return;

        const prevBtn = document.createElement('button');
        prevBtn.textContent = 'Anterior';
        prevBtn.className = 'pagination-btn';
        prevBtn.disabled = page === 1;
        prevBtn.addEventListener('click', () => this.renderReportsTable(page - 1));

        const nextBtn = document.createElement('button');
        nextBtn.textContent = 'Próximo';
        nextBtn.className = 'pagination-btn';
        nextBtn.disabled = page === totalPages;
        nextBtn.addEventListener('click', () => this.renderReportsTable(page + 1));

        const pageInfo = document.createElement('span');
        pageInfo.className = 'pagination-info';
        pageInfo.textContent = `Página ${page} de ${totalPages}`;

        paginationContainer.appendChild(prevBtn);
        paginationContainer.appendChild(pageInfo);
        paginationContainer.appendChild(nextBtn);
    }

    /**
     * Handle export button click
     */
    handleExport(e, format) {
        e.preventDefault();
        const url = `/api/v2/reports/usage/export?format=${format}`;
        window.open(url, '_blank');
    }

    // ... (rest of the class methods) ...

    /**
     * Load tenant configuration
     */
    async loadTenantConfig() {
        try {
            const response = await fetch('/config', {
                method: 'GET',
                headers: this.getHeaders()
            });
            const result = await response.json();
            
            if (result.success) {
                this.state.tenantConfig = result.data.tenant;
                console.log('Tenant config loaded:', this.state.tenantConfig);
                
                // Apply tenant branding
                this.applyTenantBranding();
            } else {
                console.error('Failed to load tenant config:', result.message);
            }
        } catch (error) {
            console.error('Error loading tenant config:', error);
        }
    }

    /**
     * Apply tenant-specific branding
     */
    applyTenantBranding() {
        if (!this.state.tenantConfig) return;
        
        const config = this.state.tenantConfig;
        
        // Update page title
        document.title = config.displayName;
        
        // Apply primary color as CSS variable
        document.documentElement.style.setProperty('--primary-color', config.primaryColor);
        
        // Update logo if exists
        const logoElement = document.querySelector('.logo img');
        if (logoElement && config.logo) {
            logoElement.src = config.logo;
            logoElement.alt = config.name;
        }
        
        // Add tenant class to body for theme-specific styling
        document.body.className = document.body.className.replace(/theme-\w+/, '');
        document.body.classList.add(`theme-${config.theme}`);
        
        console.log(`Applied ${config.name} branding with ${config.theme} theme`);
    }

    /**
     * Initialize authentication system
     */
    async initAuthentication() {
        this.elements.mainContainer.classList.add('hidden');
        try {
            // Get auth configuration
            await this.loadAuthConfig();
            
            // Check for existing token or CRM token
            await this.checkAuthentication();
        } catch (error) {
            console.error('Error initializing authentication:', error);
            this.showLoginScreen();
        }
    }

    /**
     * Load authentication configuration from server
     */
    async loadAuthConfig() {
        try {
            const response = await fetch('/api/auth/config', {
                method: 'GET',
                headers: this.getHeaders()
            });
            const result = await response.json();
            
            if (result.success) {
                this.state.authConfig = result.data;
                console.log('Auth config loaded:', this.state.authConfig);
            } else {
                throw new Error('Failed to load auth config');
            }
        } catch (error) {
            console.error('Failed to load auth config:', error);
            // Default to standalone mode
            this.state.authConfig = {
                authMode: 'standalone',
                enableLocalAuth: true,
                enableCrmAuth: false
            };
        }
    }

    /**
     * Clear invalid tokens from localStorage
     */
    clearAuthStorage() {
        localStorage.removeItem('auth_token');
        this.state.token = null;
        this.state.user = null;
        this.state.isAuthenticated = false;
        console.log('Authentication storage cleared');
    }

    /**
     * Check current authentication status
     */
    async checkAuthentication() {
        // 1. Check for CRM token in URL params (caso de integração CRM)
        const urlParams = new URLSearchParams(window.location.search);
        const crmToken = urlParams.get('token') || urlParams.get('auth_token');
        
        if (crmToken) {
            console.log('Found CRM token in URL');
            await this.validateCrmToken(crmToken);
            return;
        }

        // 2. Check for local token in localStorage
        const localToken = localStorage.getItem('auth_token');
        if (localToken) {
            console.log('Found local token');
            await this.validateLocalToken(localToken);
            return;
        }

        // 3. Check if we're in CRM-only mode
        if (this.state.authConfig?.authMode === 'crm' && !this.state.authConfig?.enableLocalAuth) {
            this.showCrmIntegrationInfo();
            return;
        }

        // 4. No authentication found - show login
        this.showLoginScreen();
    }

    /**
     * Validate CRM token
     */
    async validateCrmToken(token) {
        try {
            const headers = {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json',
                'x-tenant': this.state.tenant
            };
            
            const response = await fetch('/api/auth/verify', {
                method: 'GET',
                headers: headers
            });

            const result = await response.json();

            if (result.success) {
                this.state.isAuthenticated = true;
                this.state.user = result.data.user;
                this.state.token = token;
                
                // Store token locally for future requests
                localStorage.setItem('auth_token', token);
                
                this.showToast(`Bem-vindo, ${this.state.user.username || this.state.user.email}!`, 'success');
                this.hideLoginScreen();
                this.elements.mainContainer.classList.remove('hidden');
                this.showStep(1);
            } else {
                throw new Error(result.message || 'Token CRM inválido');
            }
        } catch (error) {
            console.error('CRM token validation failed:', error);
            this.showToast('Token do CRM inválido. Faça login novamente.', 'error');
            
            // Remove invalid token and show login
            localStorage.removeItem('auth_token');
            this.showLoginScreen();
        }
    }

    /**
     * Validate local token
     */
    async validateLocalToken(token) {
        try {
            const headers = {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json',
                'x-tenant': this.state.tenant
            };
            
            const response = await fetch('/api/auth/verify', {
                method: 'GET',
                headers: headers
            });

            const result = await response.json();

            if (result.success) {
                this.state.isAuthenticated = true;
                this.state.user = result.data.user;
                this.state.token = token;
                
                this.showToast(`Bem-vindo de volta, ${this.state.user.username || this.state.user.email}!`, 'success');
                this.hideLoginScreen();
                this.elements.mainContainer.classList.remove('hidden');
                this.showStep(1);
            } else {
                throw new Error(result.message || 'Token inválido');
            }
        } catch (error) {
            console.error('Local token validation failed:', error);
            
            // Clear invalid authentication data
            this.clearAuthStorage();
            this.showLoginScreen();
        }
    }

    /**
     * Show login screen
     */
    showLoginScreen() {
        this.elements.mainContainer.classList.add('hidden');
        this.elements.loginScreen.classList.remove('hidden');
        document.body.classList.add('modal-open');
        
        // Configure login screen based on auth mode
        if (this.state.authConfig?.authMode === 'hybrid') {
            this.elements.loginTitle.textContent = 'PSD Generator - Login';
            this.elements.loginSubtitle.textContent = 'Acesso via CRM ou conta local';
        } else if (this.state.authConfig?.authMode === 'crm') {
            this.showCrmIntegrationInfo();
            return;
        } else {
            this.elements.loginTitle.textContent = 'PSD Generator';
            this.elements.loginSubtitle.textContent = 'Faça login para continuar';
        }

        this.showLoginForm();
    }

    /**
     * Hide login screen
     */
    hideLoginScreen() {
        this.elements.loginScreen.classList.add('hidden');
        document.body.classList.remove('modal-open');
    }

    /**
     * Show CRM integration info
     */
    showCrmIntegrationInfo() {
        this.elements.loginFormContainer.classList.add('hidden');
        this.elements.registerFormContainer.classList.add('hidden');
        this.elements.crmIntegrationInfo.classList.remove('hidden');
        
        // Update CRM status
        const statusIndicator = this.elements.crmStatus.querySelector('.status-indicator');
        const statusText = this.elements.crmStatus.querySelector('.status-text');
        
        statusIndicator.style.backgroundColor = '#ff6b6b';
        statusText.textContent = 'Token CRM não encontrado';
        
        this.showToast('Este módulo deve ser acessado através do CRM.', 'warning');
    }

    /**
     * Show login form
     */
    showLoginForm(e) {
        if (e) e.preventDefault();
        
        this.elements.loginFormContainer.classList.remove('hidden');
        this.elements.registerFormContainer.classList.add('hidden');
        this.elements.crmIntegrationInfo.classList.add('hidden');
    }

    /**
     * Show register form
     */
    showRegisterForm(e) {
        if (e) e.preventDefault();
        
        this.elements.loginFormContainer.classList.add('hidden');
        this.elements.registerFormContainer.classList.remove('hidden');
        this.elements.crmIntegrationInfo.classList.add('hidden');
    }

    /**
     * Handle login form submission
     */
    async handleLogin(e) {
        e.preventDefault();
        
        const formData = new FormData(this.elements.loginForm);
        const loginData = {
            email: formData.get('email'),
            password: formData.get('password')
        };

        if (!loginData.email || !loginData.password) {
            this.showToast('Preencha todos os campos', 'error');
            return;
        }

        const loginBtn = this.elements.loginForm.querySelector('#login-btn');
        const originalText = loginBtn.innerHTML;
        loginBtn.innerHTML = '<span>Entrando...</span>';
        loginBtn.disabled = true;

        try {
            const response = await fetch('/api/auth/login', {
                method: 'POST',
                headers: this.getHeaders(),
                body: JSON.stringify(loginData)
            });

            const result = await response.json();

            if (result.success) {
                this.state.isAuthenticated = true;
                this.state.user = result.data.user;
                this.state.token = result.data.token;
                
                // Store token
                localStorage.setItem('auth_token', this.state.token);
                
                this.showToast(`Bem-vindo, ${this.state.user.username || this.state.user.email}!`, 'success');
                this.hideLoginScreen();
                this.elements.mainContainer.classList.remove('hidden');
                this.showStep(1);
            } else {
                throw new Error(result.message || 'Erro no login');
            }
        } catch (error) {
            console.error('Login failed:', error);
            this.showToast(error.message || 'Erro ao fazer login. Verifique suas credenciais.', 'error');
        } finally {
            loginBtn.innerHTML = originalText;
            loginBtn.disabled = false;
        }
    }

    /**
     * Handle register form submission
     */
    async handleRegister(e) {
        e.preventDefault();
        
        const formData = new FormData(this.elements.registerForm);
        const registerData = {
            email: formData.get('email'),
            username: formData.get('username'),
            password: formData.get('password'),
            firstName: formData.get('firstName'),
            lastName: formData.get('lastName'),
            company: formData.get('company')
        };

        if (!registerData.email || !registerData.username || !registerData.password) {
            this.showToast('Preencha os campos obrigatórios', 'error');
            return;
        }

        if (registerData.password.length < 6) {
            this.showToast('A senha deve ter pelo menos 6 caracteres', 'error');
            return;
        }

        const registerBtn = this.elements.registerForm.querySelector('#register-btn');
        const originalText = registerBtn.innerHTML;
        registerBtn.innerHTML = '<span>Criando conta...</span>';
        registerBtn.disabled = true;

        try {
            const response = await fetch('/api/auth/register', {
                method: 'POST',
                headers: this.getHeaders(),
                body: JSON.stringify(registerData)
            });

            const result = await response.json();

            if (result.success) {
                this.state.isAuthenticated = true;
                this.state.user = result.data.user;
                this.state.token = result.data.token;
                
                // Store token
                localStorage.setItem('auth_token', this.state.token);
                
                this.showToast(`Conta criada com sucesso! Bem-vindo, ${this.state.user.username}!`, 'success');
                this.hideLoginScreen();
                this.showStep(1);
            } else {
                throw new Error(result.message || 'Erro no registro');
            }
        } catch (error) {
            console.error('Register failed:', error);
            this.showToast(error.message || 'Erro ao criar conta. Tente novamente.', 'error');
        } finally {
            registerBtn.innerHTML = originalText;
            registerBtn.disabled = false;
        }
    }

    /**
     * Get authorization headers for API requests
     */
    getAuthHeaders() {
        const headers = {
            'Content-Type': 'application/json',
            'x-tenant': this.state.tenant
        };
        
        if (this.state.token) {
            headers['Authorization'] = `Bearer ${this.state.token}`;
        }
        
        return headers;
    }

    /**
     * Make authenticated API request
     */
    async makeAuthenticatedRequest(url, options = {}) {
        if (!this.state.isAuthenticated) {
            throw new Error('Usuário não autenticado');
        }

        const defaultOptions = {
            method: 'GET',
            headers: this.getAuthHeaders()
        };

        const requestOptions = { ...defaultOptions, ...options };
        
        // For FormData, don't set Content-Type header but keep others
        if (options.body instanceof FormData) {
            delete requestOptions.headers['Content-Type'];
            requestOptions.headers['Authorization'] = `Bearer ${this.state.token}`;
            requestOptions.headers['x-tenant'] = this.state.tenant;
        }

        try {
            const response = await fetch(url, requestOptions);
            
            // Check if token is invalid
            if (response.status === 401) {
                this.handleAuthError();
                throw new Error('Token inválido');
            }
            
            return response;
        } catch (error) {
            if (error.message.includes('Token inválido')) {
                throw error;
            }
            throw new Error('Erro de conexão');
        }
    }

    /**
     * Handle authentication errors
     */
    handleAuthError() {
        this.state.isAuthenticated = false;
        this.state.user = null;
        this.state.token = null;
        localStorage.removeItem('auth_token');
        
        this.elements.mainContainer.classList.add('hidden');
        this.showToast('Sessão expirada. Faça login novamente.', 'warning');
        this.showLoginScreen();
    }

    /**
     * Show specific step in the wizard
     */
    showStep(stepNumber) {
        this.state.currentStep = stepNumber;

        // Update step indicators
        this.elements.stepIndicators.forEach((step, index) => {
            const stepNum = index + 1;
            step.classList.remove('active', 'completed');
            
            if (stepNum === stepNumber) {
                step.classList.add('active');
            } else if (stepNum < stepNumber) {
                step.classList.add('completed');
            }
        });

        // Update step content
        this.elements.stepContents.forEach((content, index) => {
            const stepNum = index + 1;
            content.classList.remove('active');
            
            if (stepNum === stepNumber) {
                content.classList.add('active');
            }
        });

        // Smooth scroll to top
        window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    /**
     * Handle drag over event
     */
    handleDragOver(e) {
        e.preventDefault();
        this.elements.uploadZone.classList.add('drag-over');
    }

    /**
     * Handle drag leave event
     */
    handleDragLeave(e) {
        e.preventDefault();
        this.elements.uploadZone.classList.remove('drag-over');
    }

    /**
     * Handle file drop event
     */
    handleFileDrop(e) {
        e.preventDefault();
        this.elements.uploadZone.classList.remove('drag-over');
        
        const files = e.dataTransfer.files;
        if (files.length > 0) {
            this.processFile(files[0]);
        }
    }

    /**
     * Handle file select event
     */
    handleFileSelect(e) {
        const files = e.target.files;
        if (files.length > 0) {
            this.processFile(files[0]);
        }
    }

    /**
     * Process uploaded file
     */
    processFile(file) {
        if (!file.name.toLowerCase().endsWith('.psd')) {
            this.showToast('Por favor, selecione um arquivo PSD válido.', 'error');
            return;
        }

        if (file.size > 50 * 1024 * 1024) { // 50MB
            this.showToast('Arquivo muito grande. Máximo 50MB permitido.', 'error');
            return;
        }

        this.state.uploadedFile = file;
        this.showFilePreview(file);
        this.showToast('Arquivo carregado com sucesso!', 'success');
    }

    /**
     * Show file preview
     */
    showFilePreview(file) {
        this.elements.fileName.textContent = file.name;
        this.elements.fileSize.textContent = this.formatFileSize(file.size);
        
        this.elements.uploadZone.classList.add('hidden');
        this.elements.filePreview.classList.remove('hidden');
    }

    /**
     * Remove uploaded file
     */
    removeFile() {
        this.state.uploadedFile = null;
        this.elements.psdUpload.value = '';
        this.elements.uploadZone.classList.remove('hidden');
        this.elements.filePreview.classList.add('hidden');
        this.showToast('Arquivo removido.', 'info');
    }

    /**
     * Start a new project - clears all data and goes to step 1
     */
    startNewProject() {
        // Clear all state
        this.state.uploadedFile = null;
        this.state.psdLayers = {};
        this.state.allImagesData = [];
        this.state.currentImageIndex = 0;
        this.state.selectedLayerName = null;
        this.state.lastGeneratedResults = null;
        this.state.cesdkInstance = null;
        this.state.editorWrapper = null;
        
        // Reset form elements
        this.elements.psdUpload.value = '';
        this.elements.uploadZone.classList.remove('hidden');
        this.elements.filePreview.classList.add('hidden');
        this.elements.imageQuantity.value = '1';
        
        // Clear containers
        this.elements.psdLayers.innerHTML = '';
        this.elements.selectedLayerProperties.innerHTML = '';
        this.elements.resultsContainer.innerHTML = '';
        
        // Go to step 1
        this.showStep(1);
        this.showToast('Novo projeto iniciado. Faça upload de um PSD.', 'info');
    }

    /**
     * Open preview modal
     */
    async openPreview() {
        if (!this.state.uploadedFile || this.state.allImagesData.length === 0) {
            this.showToast('Configure primeiro as propriedades das imagens.', 'error');
            return;
        }

        // Show modal
        this.elements.previewModal.classList.add('show');
        this.elements.previewLoading.style.display = 'flex';
        this.elements.previewCanvas.style.display = 'none';
        document.body.style.overflow = 'hidden';

        // Generate preview
        await this.generatePreview();
    }

    /**
     * Close preview modal
     */
    closePreview() {
        this.elements.previewModal.classList.remove('show');
        document.body.style.overflow = '';
    }

    /**
     * Refresh preview with current properties
     */
    async refreshPreview() {
        this.elements.previewLoading.style.display = 'flex';
        this.elements.previewCanvas.style.display = 'none';
        await this.generatePreview();
    }

    /**
     * Generate preview image using current modifications
     */
    async generatePreview() {
        try {
            const currentImageData = this.state.allImagesData[this.state.currentImageIndex];
            
            console.log('Generating preview with data:', currentImageData);

            const formData = new FormData();
            formData.append('psd-file', this.state.uploadedFile);
            formData.append('items', JSON.stringify([{ data: currentImageData }]));
            formData.append('outputPathBase', 'preview_');

            const response = await this.makeAuthenticatedRequest('/api/v2/generate-images-batch', {
                method: 'POST',
                body: formData
            });

            const result = await response.json();

            if (result.success && result.data?.results?.[0]?.success) {
                const previewImageUrl = result.data.results[0].outputPath + '?t=' + Date.now();
                
                // Load image into canvas
                const img = new Image();
                img.onload = () => {
                    const canvas = this.elements.previewCanvas;
                    const ctx = canvas.getContext('2d');
                    
                    // Set canvas size to match image
                    canvas.width = img.width;
                    canvas.height = img.height;
                    
                    // Draw image
                    ctx.drawImage(img, 0, 0);
                    
                    // Show canvas and hide loading
                    this.elements.previewLoading.style.display = 'none';
                    this.elements.previewCanvas.style.display = 'block';
                };
                
                img.onerror = () => {
                    this.showToast('Erro ao carregar preview.', 'error');
                    this.elements.previewLoading.style.display = 'none';
                };
                
                img.src = previewImageUrl;
                
            } else {
                throw new Error(result.message || 'Erro ao gerar preview');
            }
        } catch (error) {
            console.error('Erro ao gerar preview:', error);
            this.showToast('Erro ao gerar preview. Tente novamente.', 'error');
            this.elements.previewLoading.style.display = 'none';
        }
    }

    /**
     * Open advanced CreativeEditor modal
     */
    async openAdvancedEditor() {
        if (!this.state.uploadedFile || this.state.allImagesData.length === 0) {
            this.showToast('Configure primeiro as propriedades das imagens.', 'error');
            return;
        }

        console.log('Opening Advanced Editor using ES6 modules...');

        // Show modal
        this.elements.editorModal.classList.add('show');
        this.elements.editorLoading.style.display = 'flex';
        this.elements.cesdkContainer.style.display = 'none';
        document.body.style.overflow = 'hidden';

        try {
            // Initialize CreativeEditor if not already initialized
            if (!this.state.cesdkInstance) {
                await this.initializeCreativeEditor();
            }

            // Load current PSD with modifications
            await this.loadPSDIntoEditor();

            // Show editor and hide loading
            this.elements.editorLoading.style.display = 'none';
            this.elements.cesdkContainer.style.display = 'block';

        } catch (error) {
            console.error('Error opening advanced editor:', error);
            this.showToast('Erro ao abrir editor avançado.', 'error');
            this.closeAdvancedEditor();
        }
    }

    /**
     * Initialize CreativeEditor SDK using ES6 modules
     */
    async initializeCreativeEditor() {
        try {
            // Import CreativeEditor module
            const { CreativeEditor, createConfig, createConfigure } = await import('./lib/CreativeEditor.js');
            
            // Create config (similar to useConfig hook)
            const config = createConfig(() => ({
                license: 'GoLCfXI3NJKzx27wMBOCHQSdQEj6Z5lpzq7ubQGrk6u-e6ymEsPzZ4tso5Dxe4vx',
                userId: this.state.user?.id || 'anonymous',
                baseURL: 'https://cdn.img.ly/packages/imgly/cesdk-js/1.57.1/assets',
                // Include asset sources in config
                assetSources: {
                    'ly.img.google-fonts': true,
                    'ly.img.typeface': true
                },
                locale: 'en',
                theme: 'light',
                role: 'Creator',
                // Force browser compatibility
                logger: (level, message) => {
                    if (message.includes('browser') || message.includes('version')) {
                        console.log('CE.SDK Browser Check:', level, message);
                    }
                },
                // Override browser detection
                presets: {
                    // Skip browser compatibility warnings
                    skipBrowserCheck: true
                },
                ui: {
                    elements: {
                        panels: { 
                            settings: true 
                        },
                        navigation: {
                            action: {
                                export: {
                                    show: true,
                                    format: ['image/png']
                                }
                            }
                        }
                    }
                },
                callbacks: {
                    onUpload: 'local',
                    onExport: 'download'
                }
            }));

            // Create configure function (similar to useConfigure hook)
            const configure = createConfigure(async (instance) => {
                try {
                    // Add asset sources first
                    await instance.addDefaultAssetSources();
                    await instance.addDemoAssetSources({ sceneMode: 'Design' });
                    
                    // Font sources will be added later when loading PSD
                    console.log('Font sources will be configured during PSD loading');
                    
                    console.log('CreativeEditor configured successfully');
                } catch (error) {
                    console.error('Error in configure function:', error);
                }
            });

            console.log('Initializing CreativeEditor with ES6 modules...');

            // Create and initialize CreativeEditor
            const editor = new CreativeEditor(this.elements.cesdkContainer, config, configure);
            this.state.cesdkInstance = await editor.init();
            
            // Store editor reference for PSD loading
            this.state.editorWrapper = editor;

            console.log('CreativeEditor initialized successfully using ES6 modules');

        } catch (error) {
            console.error('Error initializing CreativeEditor with ES6 modules:', error);
            throw error;
        }
    }

    /**
     * Load PSD into the editor with current modifications
     */
    async loadPSDIntoEditor() {
        try {
            if (!this.state.uploadedFile) {
                throw new Error('No PSD file uploaded');
            }

            if (!this.state.editorWrapper) {
                throw new Error('Editor wrapper not available');
            }

            console.log('Loading PSD into editor:', this.state.uploadedFile.name);

            // Convert File to ArrayBuffer for CE.SDK
            const arrayBuffer = await this.state.uploadedFile.arrayBuffer();
            
            // Try the dedicated PSD loading method first
            try {
                await this.state.editorWrapper.loadPSD(arrayBuffer);
            } catch (psdError) {
                if (psdError.message === 'PSD_FONT_ERROR') {
                    console.log('PSD Parser failed due to fonts, trying backend fallback...');
                    
                    // Get current modifications to apply them in the backend
                    const currentImageData = this.state.allImagesData && this.state.allImagesData.length > 0 
                        ? this.state.allImagesData[this.state.currentImageIndex] 
                        : {};
                    
                    // Use backend fallback
                    await this.state.editorWrapper.loadPSDViaBackend(this.state.uploadedFile, currentImageData);
                    
                    console.log('Backend fallback successful');
                } else {
                    throw psdError; // Re-throw other errors
                }
            }
            
            console.log('PSD loaded successfully into editor');
            
            // Apply current modifications if any
            await this.applyCurrentModificationsToEditor();
            
            this.showToast('PSD carregado no editor! Agora você pode fazer edições avançadas.', 'success');
            
        } catch (error) {
            console.error('Error loading PSD into editor:', error);
            
            // Fallback to creating a design scene
            console.log('Falling back to design scene...');
            await this.state.cesdkInstance.createDesignScene();
            this.showToast('Editor carregado (modo básico). PSD não pôde ser importado diretamente.', 'warning');
        }
    }

    /**
     * Apply current modifications to the editor
     */
    async applyCurrentModificationsToEditor() {
        try {
            if (!this.state.allImagesData || this.state.allImagesData.length === 0) {
                console.log('No modifications to apply');
                return;
            }

            const currentImageData = this.state.allImagesData[this.state.currentImageIndex];
            console.log('Applying modifications to editor:', currentImageData);

            // Get the correct instance reference
            const editorInstance = this.state.editorWrapper.instance;
            if (!editorInstance) {
                console.log('Editor instance not available');
                return;
            }

            // Get engine and block API
            const engine = editorInstance.engine || editorInstance;
            const blockAPI = engine.block;
            
            if (!blockAPI || !blockAPI.findAll) {
                console.log('Block API not available or findAll not supported');
                return;
            }

            // Find all text blocks in the scene
            const allBlocks = blockAPI.findAll();
            
            for (const blockId of allBlocks) {
                const blockType = blockAPI.getType(blockId);
                
                if (blockType.includes('text')) {
                    const blockName = blockAPI.getName(blockId);
                    console.log(`Found text block: ${blockName}`);
                    
                    // Apply modifications if they exist for this block
                    if (currentImageData[blockName]) {
                        const modifications = currentImageData[blockName];
                        
                        // Apply text content changes
                        if (modifications['text/text'] !== undefined) {
                            blockAPI.setString(blockId, 'text/text', modifications['text/text']);
                            console.log(`Applied text change to ${blockName}: ${modifications['text/text']}`);
                        }
                        
                        // Apply color changes
                        if (modifications.fill && typeof modifications.fill === 'object' && 'r' in modifications.fill) {
                            const fillBlock = blockAPI.getFill(blockId);
                            if (fillBlock) {
                                const colorValue = {
                                    r: modifications.fill.r,
                                    g: modifications.fill.g,
                                    b: modifications.fill.b,
                                    a: modifications.fill.a || 1.0
                                };
                                blockAPI.setColor(fillBlock, 'fill/color/value', colorValue);
                                console.log(`Applied color change to ${blockName}:`, colorValue);
                            }
                        }
                    }
                }
            }
            
            console.log('Modifications applied to editor successfully');
            
        } catch (error) {
            console.error('Error applying modifications to editor:', error);
        }
    }

    /**
     * Close advanced editor modal
     */
    closeAdvancedEditor() {
        this.elements.editorModal.classList.remove('show');
        document.body.style.overflow = '';
    }

    /**
     * Apply changes from editor back to the application
     */
    async applyEditorChanges() {
        if (!this.state.cesdkInstance) {
            this.showToast('Editor não está carregado.', 'error');
            return;
        }

        try {
            // TODO: Extract changes from editor and apply to current image data
            this.showToast('Mudanças aplicadas! (Funcionalidade em desenvolvimento)', 'info');
            this.closeAdvancedEditor();
            
        } catch (error) {
            console.error('Error applying editor changes:', error);
            this.showToast('Erro ao aplicar mudanças.', 'error');
        }
    }

    /**
     * Analyze PSD file
     */
    async analyzePsd() {
        if (!this.state.uploadedFile) {
            this.showToast('Nenhum arquivo selecionado.', 'error');
            return;
        }

        this.showLoading('Analisando arquivo PSD...', 'Extraindo camadas e propriedades');

        try {
            const formData = new FormData();
            formData.append('psd-file', this.state.uploadedFile);

            const response = await this.makeAuthenticatedRequest('/api/v2/extract-psd-data', {
                method: 'POST',
                body: formData
            });

            const result = await response.json();

            if (result.success) {
                this.state.psdLayers = result.data;
                this.updateImageEditors();
                this.showStep(2);
                this.showToast('PSD analisado com sucesso!', 'success');
            } else {
                throw new Error(result.message || 'Erro ao analisar PSD');
            }
        } catch (error) {
            console.error('Erro ao analisar PSD:', error);
            this.showToast('Erro ao analisar o arquivo PSD. Tente novamente.', 'error');
        } finally {
            this.hideLoading();
        }
    }

    /**
     * Handle quantity change buttons
     */
    handleQuantityChange(e) {
        const action = e.currentTarget.dataset.action;
        const currentValue = parseInt(this.elements.imageQuantity.value, 10);
        
        if (action === 'increase' && currentValue < 50) {
            this.elements.imageQuantity.value = currentValue + 1;
        } else if (action === 'decrease' && currentValue > 1) {
            this.elements.imageQuantity.value = currentValue - 1;
        }

        this.updateImageEditors();
        
        // Add micro-interaction
        e.currentTarget.style.transform = 'scale(0.95)';
        setTimeout(() => {
            e.currentTarget.style.transform = '';
        }, 100);
    }

    /**
     * Update image editors based on quantity
     */
    updateImageEditors() {
        const quantity = parseInt(this.elements.imageQuantity.value, 10);

        // Initialize allImagesData if quantity changed
        if (this.state.allImagesData.length !== quantity) {
            const newAllImagesData = [];
            for (let i = 0; i < quantity; i++) {
                if (this.state.allImagesData[i]) {
                    newAllImagesData.push(this.state.allImagesData[i]);
                } else {
                    // Initialize with deep copy of original PSD data
                    const initialData = {};
                    for (const layerName in this.state.psdLayers) {
                        initialData[layerName] = JSON.parse(JSON.stringify(this.state.psdLayers[layerName]));
                    }
                    newAllImagesData.push(initialData);
                }
            }
            this.state.allImagesData = newAllImagesData;
        }

        this.renderImageSelectorButtons(quantity);
        this.displayPsdLayers();

        // Ensure current image index is valid
        if (this.state.currentImageIndex >= quantity) {
            this.state.currentImageIndex = 0;
        }

        // Update properties if layer is selected
        if (this.state.selectedLayerName) {
            this.displaySelectedLayerProperties(this.state.selectedLayerName);
        }
    }

    /**
     * Display PSD layers
     */
    displayPsdLayers() {
        const layerCount = Object.keys(this.state.psdLayers).length;
        this.elements.layersCount.textContent = `${layerCount} camadas`;

        if (layerCount === 0) {
            this.elements.psdLayers.innerHTML = `
                <div class="empty-state">
                    <span style="font-size: 2rem;">👁️</span>
                    <p>Nenhuma camada encontrada</p>
                </div>
            `;
            return;
        }

        this.elements.psdLayers.innerHTML = '';
        
        for (const layerName in this.state.psdLayers) {
            const layerElement = document.createElement('div');
            layerElement.className = 'psd-layer-item';
            layerElement.textContent = layerName;
            layerElement.dataset.layerName = layerName;
            
            layerElement.addEventListener('click', () => {
                this.selectLayer(layerName);
            });
            
            this.elements.psdLayers.appendChild(layerElement);
        }
    }

    /**
     * Select a layer
     */
    selectLayer(layerName) {
        // Remove selection from all layers
        document.querySelectorAll('.psd-layer-item').forEach(item => {
            item.classList.remove('selected');
        });

        // Add selection to clicked layer
        const layerElement = document.querySelector(`[data-layer-name="${layerName}"]`);
        if (layerElement) {
            layerElement.classList.add('selected');
        }

        this.state.selectedLayerName = layerName;
        this.displaySelectedLayerProperties(layerName);
    }

    /**
     * Render image selector buttons
     */
    renderImageSelectorButtons(quantity) {
        this.elements.imageSelectorButtons.innerHTML = '';
        
        for (let i = 0; i < quantity; i++) {
            const button = document.createElement('button');
            button.className = 'image-tab';
            button.textContent = i + 1;
            
            if (i === this.state.currentImageIndex) {
                button.classList.add('active');
            }
            
            button.addEventListener('click', () => this.switchImage(i));
            this.elements.imageSelectorButtons.appendChild(button);
        }
    }

    /**
     * Switch to a different image
     */
    switchImage(index) {
        this.state.currentImageIndex = index;

        // Update button states
        document.querySelectorAll('.image-tab').forEach((btn, idx) => {
            btn.classList.toggle('active', idx === index);
        });

        // Re-render properties for selected layer
        if (this.state.selectedLayerName) {
            this.displaySelectedLayerProperties(this.state.selectedLayerName);
        }
    }

    /**
     * Display properties for selected layer
     */
    displaySelectedLayerProperties(layerName) {
        const currentImageData = this.state.allImagesData[this.state.currentImageIndex];
        const layerData = currentImageData[layerName];

        if (!layerData) {
            this.elements.selectedLayerProperties.innerHTML = `
                <div class="empty-state">
                    <span style="font-size: 1.5rem;">⚠️</span>
                    <h4>Propriedades não encontradas</h4>
                    <p>Nenhuma propriedade encontrada para "${layerName}"</p>
                </div>
            `;
            return;
        }

        this.elements.selectedLayerProperties.innerHTML = `
            <h3>Propriedades de "${layerName}"</h3>
        `;

        // Create property inputs based on layer data
        for (const propName in layerData) {
            if (propName === 'type' || propName === 'name') continue;

            const propValue = layerData[propName];
            this.createPropertyInput(propName, propValue, layerName);
        }
    }

    /**
     * Create property input based on value type
     */
    createPropertyInput(propName, propValue, layerName) {
        const group = document.createElement('div');
        group.className = 'property-group';

        if (typeof propValue === 'object' && propValue !== null) {
            if (this.isColorObject(propValue)) {
                this.createColorInput(group, layerName, propName, propValue);
            } else if (this.isPositionObject(propValue)) {
                this.createPositionInput(group, layerName, propName, propValue);
            } else if (propName === 'fill' && propValue['fill/image/imageFileURI']) {
                this.createInputField(group, layerName, 'uri', propValue['fill/image/imageFileURI'], 'text');
            } else {
                // Complex object - show as readonly JSON
                group.innerHTML = `
                    <label>${propName}:</label>
                    <div class="readonly-value">${JSON.stringify(propValue, null, 2)}</div>
                `;
            }
        } else {
            // Simple property
            const inputType = typeof propValue === 'boolean' ? 'checkbox' : 'text';
            this.createInputField(group, layerName, propName, propValue, inputType);
        }

        this.elements.selectedLayerProperties.appendChild(group);
    }

    /**
     * Check if object is a color object
     */
    isColorObject(obj) {
        return obj && typeof obj === 'object' && 'r' in obj && 'g' in obj && 'b' in obj && 'a' in obj;
    }

    /**
     * Check if object is a position object
     */
    isPositionObject(obj) {
        return obj && typeof obj === 'object' && 'x' in obj && 'y' in obj && 'width' in obj && 'height' in obj;
    }

    /**
     * Create color input group
     */
    createColorInput(parent, layerName, propName, rgba) {
        parent.innerHTML = `
            <label>${propName} (RGBA):</label>
            <div class="color-input-group"></div>
        `;

        const colorGroup = parent.querySelector('.color-input-group');
        const components = ['r', 'g', 'b', 'a'];

        components.forEach(component => {
            const input = document.createElement('input');
            input.type = 'number';
            input.min = '0';
            input.max = '1';
            input.step = '0.01';
            input.value = rgba[component];
            input.placeholder = component.toUpperCase();

            input.addEventListener('input', (e) => {
                const currentLayerData = this.state.allImagesData[this.state.currentImageIndex][layerName];
                if (!currentLayerData[propName]) {
                    currentLayerData[propName] = { r: 0, g: 0, b: 0, a: 1 };
                }
                currentLayerData[propName][component] = parseFloat(e.target.value);
            });

            colorGroup.appendChild(input);
        });
    }

    /**
     * Create position input group
     */
    createPositionInput(parent, layerName, propName, position) {
        parent.innerHTML = `
            <label>${propName} (x, y, width, height):</label>
            <div class="position-input-group"></div>
        `;

        const positionGroup = parent.querySelector('.position-input-group');
        const components = ['x', 'y', 'width', 'height'];

        components.forEach(component => {
            const input = document.createElement('input');
            input.type = 'number';
            input.value = position[component];
            input.placeholder = component.toUpperCase();

            input.addEventListener('input', (e) => {
                const currentLayerData = this.state.allImagesData[this.state.currentImageIndex][layerName];
                if (!currentLayerData[propName]) {
                    currentLayerData[propName] = { x: 0, y: 0, width: 0, height: 0 };
                }
                currentLayerData[propName][component] = parseFloat(e.target.value);
            });

            positionGroup.appendChild(input);
        });
    }

    /**
     * Create simple input field
     */
    createInputField(parent, layerName, propName, value, type = 'text') {
        const label = document.createElement('label');
        label.textContent = propName;

        const input = document.createElement('input');
        input.type = type;

        if (type === 'checkbox') {
            input.checked = value;
        } else {
            input.value = value;
        }

        input.addEventListener('input', (e) => {
            const currentLayerData = this.state.allImagesData[this.state.currentImageIndex][layerName];
            if (type === 'checkbox') {
                currentLayerData[propName] = e.target.checked;
            } else {
                currentLayerData[propName] = isNaN(Number(e.target.value)) ? e.target.value : Number(e.target.value);
            }
        });

        parent.appendChild(label);
        parent.appendChild(input);
    }

    /**
     * Proceed to edit step
     */
    proceedToEdit() {
        if (Object.keys(this.state.psdLayers).length === 0) {
            this.showToast('Nenhuma camada encontrada no PSD.', 'error');
            return;
        }

        this.showStep(3);
        this.displayPsdLayers();
    }

    /**
     * Generate images
     */
    async generateImages() {
        if (!this.state.uploadedFile || this.state.allImagesData.length === 0) {
            this.showToast('Configure primeiro as propriedades das imagens.', 'error');
            return;
        }

        this.showLoading('Gerando imagens...', 'Isso pode levar alguns segundos dependendo da complexidade');

        try {
            console.log('Estado atual:', {
                uploadedFile: !!this.state.uploadedFile,
                allImagesData: this.state.allImagesData
            });
            console.log('Dados que serão enviados:', this.state.allImagesData);
            const items = this.state.allImagesData.map(imageData => ({ data: imageData }));
            console.log('Items formatados:', items);

            const formData = new FormData();
            formData.append('psd-file', this.state.uploadedFile);
            formData.append('items', JSON.stringify(items));
            formData.append('outputPathBase', 'image_');
            
            console.log('FormData que será enviado:', {
                'psd-file': this.state.uploadedFile?.name,
                'items': JSON.stringify(items, null, 2),
                'outputPathBase': 'image_'
            });

            const response = await this.makeAuthenticatedRequest('/api/v2/generate-images-batch', {
                method: 'POST',
                body: formData
            });

            const result = await response.json();
            console.log('Resposta do servidor:', result);

            if (result.success) {
                console.log('result.data.results:', result.data?.results);
                if (result.data?.results && Array.isArray(result.data.results)) {
                    this.state.lastGeneratedResults = result.data.results;
                    this.displayResults(result.data.results);
                    this.showStep(4);
                    this.showToast(`Performance alcançada! ${result.data.results.length} designs criados`, 'success');
                } else {
                    throw new Error('Resposta inválida do servidor: results não é um array');
                }
            } else {
                throw new Error(result.message || 'Erro ao gerar imagens');
            }
        } catch (error) {
            console.error('Erro ao gerar imagens:', error);
            this.showToast('Erro ao gerar imagens. Tente novamente.', 'error');
        } finally {
            this.hideLoading();
        }
    }

    /**
     * Display generation results
     */
    displayResults(results) {
        this.elements.resultsContainer.innerHTML = '';

        results.forEach((result, index) => {
            const resultItem = document.createElement('div');
            resultItem.className = 'result-item';

            if (result.success) {
                resultItem.innerHTML = `
                    <img src="${result.outputPath}?t=${new Date().getTime()}" 
                         alt="Imagem ${index + 1}" 
                         onerror="this.style.display='none'; this.nextElementSibling.style.display='block';">
                    <div style="display:none; padding: 2rem; background: #f0f0f0; border-radius: 8px; color: #666;">
                        Erro ao carregar imagem
                    </div>
                    <a href="${result.outputPath}" download="image_${index}.png">
                        <span style="margin-right: 0.5rem;">⬇️</span>
                        Download Imagem ${index + 1}
                    </a>
                `;
            } else {
                resultItem.className += ' error';
                resultItem.innerHTML = `
                    <p>Erro na Imagem ${index + 1}: ${result.message || result.error || 'Erro desconhecido'}</p>
                `;
            }

            this.elements.resultsContainer.appendChild(resultItem);
        });
    }

    /**
     * Download all generated images as a ZIP file or individually
     */
    async downloadAllImages() {
        if (!this.state.lastGeneratedResults || this.state.lastGeneratedResults.length === 0) {
            this.showToast('Nenhuma imagem para baixar', 'error');
            return;
        }

        try {
            await this.downloadIndividually();
        } catch (error) {
            console.error('Erro ao baixar imagens:', error);
            this.showToast('Erro ao baixar imagens', 'error');
        } finally {
            this.hideLoading();
        }
    }

    /**
     * Download images individually
     */
    async downloadIndividually() {
        this.showLoading('Iniciando downloads...', 'Baixando imagens individualmente');

        let downloadCount = 0;
        for (let i = 0; i < this.state.lastGeneratedResults.length; i++) {
            const result = this.state.lastGeneratedResults[i];
            if (result.success) {
                try {
                    const a = document.createElement('a');
                    a.href = result.outputPath;
                    a.download = `image_${i + 1}.png`;
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                    downloadCount++;
                    
                    // Small delay between downloads
                    await new Promise(resolve => setTimeout(resolve, 500));
                } catch (error) {
                    console.warn(`Erro ao baixar imagem ${i + 1}:`, error);
                }
            }
        }

        this.showToast(`${downloadCount} downloads iniciados!`, 'success');
    }

    /**
     * Handle keyboard navigation
     */
    handleKeyboardNavigation(e) {
        if (e.key === 'Escape' && !this.elements.loginScreen.classList.contains('hidden')) {
            this.hideLoginScreen();
        }

        if (e.key === 'Escape' && this.state.isProcessing) {
            // Cancel current operation if possible
        }
    }

    /**
     * Show loading overlay
     */
    showLoading(text = 'Carregando...', subtitle = '') {
        this.state.isProcessing = true;
        this.elements.loadingText.textContent = text;
        this.elements.loadingSubtitle.textContent = subtitle;
        this.elements.loadingOverlay.classList.remove('hidden');
        document.body.style.overflow = 'hidden';
    }

    /**
     * Hide loading overlay
     */
    hideLoading() {
        this.state.isProcessing = false;
        this.elements.loadingOverlay.classList.add('hidden');
        document.body.style.overflow = '';
    }

    /**
     * Show toast notification
     */
    showToast(message, type = 'info', duration = null) {
        // Auto-adjust duration based on type
        if (duration === null) {
            const durations = {
                success: 3000,
                error: 4000,
                warning: 3500,
                info: 2000
            };
            duration = durations[type] || 2500;
        }

        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        
        const icon = this.getToastIcon(type);
        const iconSymbol = type === 'success' ? '✓' : type === 'error' ? '✗' : 'ℹ';
        
        toast.innerHTML = `
            <div style="display: flex; align-items: center; gap: 0.5rem;">
                <span style="width: 1rem; height: 1rem; display: flex; align-items: center; justify-content: center; font-weight: bold;">${iconSymbol}</span>
                <span>${message}</span>
            </div>
        `;

        this.elements.toastContainer.appendChild(toast);

        // Auto remove after duration
        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateX(100%)';
            setTimeout(() => {
                if (toast.parentNode) {
                    toast.parentNode.removeChild(toast);
                }
            }, 300);
        }, duration);

        // Click to dismiss
        toast.addEventListener('click', () => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateX(100%)';
            setTimeout(() => {
                if (toast.parentNode) {
                    toast.parentNode.removeChild(toast);
                }
            }, 300);
        });
    }

    /**
     * Get icon for toast type
     */
    getToastIcon(type) {
        const icons = {
            success: 'check-circle',
            error: 'x-circle',
            warning: 'alert-triangle',
            info: 'info'
        };
        return icons[type] || 'info';
    }

    /**
     * Format file size for display
     */
    formatFileSize(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    }

    /* ========================================================================
       AI-Powered Generation Methods
       ======================================================================== */

    /**
     * Initialize AI components
     */
    initAIComponents() {
        try {
            // Initialize AI components if not already done
            if (!window.aiConfigModal) {
                console.log('Inicializando AIConfigModal...');
                // Try safe version first if regular version fails
                if (typeof AIConfigModal !== 'undefined') {
                    window.aiConfigModal = new AIConfigModal();
                } else if (typeof AIConfigModalSafe !== 'undefined') {
                    window.aiConfigModal = new AIConfigModalSafe();
                    console.log('Usando versão segura do AIConfigModal');
                }
            }
            if (!window.processingFeedback) {
                console.log('Inicializando ProcessingFeedback...');
                window.processingFeedback = new ProcessingFeedback();
            }
            if (!window.resultsGallery) {
                console.log('Inicializando ResultsGallery...');
                window.resultsGallery = new ResultsGallery();
            }
            console.log('✅ Componentes AI inicializados com sucesso');
        } catch (error) {
            console.error('❌ Erro ao inicializar componentes AI:', error);
            throw error;
        }
    }

    /**
     * Show AI Configuration Modal
     */
    showAIConfiguration() {
        if (!this.state.uploadedFile) {
            this.showToast('Por favor, faça upload de um arquivo PSD primeiro.', 'error');
            return;
        }

        // Check if required classes are available
        if (typeof AIConfigModal === 'undefined' && typeof AIConfigModalSafe === 'undefined') {
            this.showToast('Componentes AI não carregados. Recarregue a página.', 'error');
            console.error('AIConfigModal não está definido');
            return;
        }

        try {
            this.initAIComponents();
            
            window.aiConfigModal.show((config) => {
                this.handleAIGeneration(config);
            });
        } catch (error) {
            console.error('Erro ao mostrar configuração AI:', error);
            this.showToast('Erro ao abrir configuração AI. Verifique o console.', 'error');
        }
    }

    /**
     * Handle AI-powered generation
     */
    async handleAIGeneration(config) {
        console.log('Iniciando geração com IA:', config);
        
        this.initAIComponents();
        
        // Show processing feedback
        window.processingFeedback.show({
            variations: config.variations,
            campaign: config.campaign,
            audience: config.audience,
            tone: config.tone
        });

        // Set cancel callback
        window.processingFeedback.setOnCancel(() => {
            this.showToast('Processamento cancelado pelo usuário', 'warning');
        });

        try {
            // Step 1: Start PSD analysis
            window.processingFeedback.startStep(1);
            await this.delay(1000); // Simulate processing time
            
            // Step 2: AI Strategy generation
            window.processingFeedback.completeStep(1);
            window.processingFeedback.startStep(2);
            await this.delay(2000); // Simulate AI processing
            
            // Step 3: Start rendering
            window.processingFeedback.completeStep(2);
            window.processingFeedback.startStep(3);
            
            // Make actual API call
            const results = await this.callAIGenerationAPI(config);
            
            // Simulate progress updates during rendering
            for (let i = 1; i <= config.variations; i++) {
                window.processingFeedback.updateProgress(i, config.variations, `Variação ${i}`);
                await this.delay(200); // Small delay for visual feedback
            }
            
            // Step 4: Finalizing
            window.processingFeedback.completeStep(3);
            window.processingFeedback.startStep(4);
            await this.delay(1000);
            
            // Complete processing
            window.processingFeedback.completeStep(4);
            window.processingFeedback.complete();
            
            // Show results
            await this.delay(500);
            window.resultsGallery.show(results);
            
            this.showToast(`🎉 IA gerou ${results.length} variações otimizadas!`, 'success');
            
        } catch (error) {
            console.error('Erro na geração com IA:', error);
            window.processingFeedback.errorStep(window.processingFeedback.currentStep, error.message);
            
            setTimeout(() => {
                window.processingFeedback.hide();
                this.showToast('Erro na geração com IA. Tente novamente.', 'error');
            }, 2000);
        }
    }

    /**
     * Call AI Generation API
     */
    async callAIGenerationAPI(config) {
        const formData = new FormData();
        formData.append('psd-file', this.state.uploadedFile);
        formData.append('campaign', config.campaign);
        formData.append('audience', config.audience);
        formData.append('tone', config.tone);
        formData.append('variations', config.variations.toString());
        formData.append('outputPathBase', 'ai_variation_');

        const response = await this.makeAuthenticatedRequest('/api/v2/ai-generate-variations', {
            method: 'POST',
            body: formData
        });

        const result = await response.json();

        if (!result.success) {
            throw new Error(result.message || 'Erro na geração com IA');
        }

        if (!result.data?.results || !Array.isArray(result.data.results)) {
            throw new Error('Resposta inválida da API');
        }

        return result.data.results;
    }

    /**
     * Utility delay function
     */
    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.app = new PSDGeneratorApp();
});