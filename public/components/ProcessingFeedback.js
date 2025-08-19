/**
 * Processing Feedback Component
 * Provides real-time feedback during AI-powered image generation
 */

class ProcessingFeedback {
    constructor() {
        this.modal = null;
        this.isVisible = false;
        this.currentStep = 0;
        this.totalSteps = 4;
        this.startTime = null;
        this.estimatedTime = null;
        this.processingData = null;
        
        this.init();
    }

    init() {
        this.createModal();
        this.bindEvents();
    }

    createModal() {
        const modalHTML = `
            <div class="processing-modal hidden" id="processing-modal">
                <div class="processing-overlay"></div>
                <div class="processing-content">
                    <div class="processing-header">
                        <div class="processing-logo">
                            <i data-feather="zap"></i>
                        </div>
                        <h2>IA Gerando Variações</h2>
                        <p>A inteligência artificial está otimizando suas imagens...</p>
                    </div>

                    <!-- Progress Overview -->
                    <div class="processing-progress">
                        <div class="progress-bar-container">
                            <div class="progress-bar" id="main-progress-bar">
                                <div class="progress-fill" id="main-progress-fill"></div>
                            </div>
                            <div class="progress-percentage" id="main-progress-percentage">0%</div>
                        </div>
                        
                        <div class="processing-stats">
                            <div class="stat-item">
                                <span class="stat-label">Tempo decorrido:</span>
                                <span class="stat-value" id="elapsed-time">00:00</span>
                            </div>
                            <div class="stat-item">
                                <span class="stat-label">Tempo estimado:</span>
                                <span class="stat-value" id="estimated-time">Calculando...</span>
                            </div>
                            <div class="stat-item">
                                <span class="stat-label">Variações:</span>
                                <span class="stat-value" id="variations-count">0/15</span>
                            </div>
                        </div>
                    </div>

                    <!-- Processing Steps -->
                    <div class="processing-steps">
                        <div class="step" data-step="1">
                            <div class="step-icon">
                                <i data-feather="file-text"></i>
                                <div class="step-spinner hidden"></div>
                            </div>
                            <div class="step-content">
                                <h4>Analisando PSD</h4>
                                <p>Extraindo camadas e elementos visuais</p>
                                <div class="step-details hidden" id="step-1-details">
                                    <span class="detail-text">Processando arquivo...</span>
                                </div>
                            </div>
                            <div class="step-status" id="step-1-status">
                                <i data-feather="clock"></i>
                            </div>
                        </div>

                        <div class="step" data-step="2">
                            <div class="step-icon">
                                <i data-feather="brain"></i>
                                <div class="step-spinner hidden"></div>
                            </div>
                            <div class="step-content">
                                <h4>Estratégia IA</h4>
                                <p>Gerando variações otimizadas</p>
                                <div class="step-details hidden" id="step-2-details">
                                    <span class="detail-text">Analisando intenção do usuário...</span>
                                </div>
                            </div>
                            <div class="step-status" id="step-2-status">
                                <i data-feather="clock"></i>
                            </div>
                        </div>

                        <div class="step" data-step="3">
                            <div class="step-icon">
                                <i data-feather="image"></i>
                                <div class="step-spinner hidden"></div>
                            </div>
                            <div class="step-content">
                                <h4>Renderizando</h4>
                                <p>Criando imagens finais</p>
                                <div class="step-details hidden" id="step-3-details">
                                    <div class="render-progress">
                                        <div class="render-queue">
                                            <span class="queue-text">Fila: </span>
                                            <span class="queue-count" id="render-queue-count">15</span>
                                        </div>
                                        <div class="render-current">
                                            <span class="current-text">Processando: </span>
                                            <span class="current-item" id="current-render-item">Variação 1</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div class="step-status" id="step-3-status">
                                <i data-feather="clock"></i>
                            </div>
                        </div>

                        <div class="step" data-step="4">
                            <div class="step-icon">
                                <i data-feather="check-circle"></i>
                                <div class="step-spinner hidden"></div>
                            </div>
                            <div class="step-content">
                                <h4>Finalizando</h4>
                                <p>Preparando resultados</p>
                                <div class="step-details hidden" id="step-4-details">
                                    <span class="detail-text">Organizando galeria...</span>
                                </div>
                            </div>
                            <div class="step-status" id="step-4-status">
                                <i data-feather="clock"></i>
                            </div>
                        </div>
                    </div>

                    <!-- AI Insights Preview -->
                    <div class="processing-insights hidden" id="processing-insights">
                        <h3>💡 Insights da IA</h3>
                        <div class="insights-list" id="insights-list">
                            <!-- Populated dynamically -->
                        </div>
                    </div>

                    <!-- Cancel Button -->
                    <div class="processing-actions">
                        <button type="button" class="processing-cancel-btn hidden" id="processing-cancel-btn">
                            <i data-feather="x"></i>
                            Cancelar Processamento
                        </button>
                    </div>
                </div>
            </div>
        `;

        document.body.insertAdjacentHTML('beforeend', modalHTML);
        this.modal = document.getElementById('processing-modal');
        
        // Initialize feather icons
        setTimeout(() => {
            if (window.feather && window.feather.replace) {
                feather.replace();
            }
        }, 100);
    }

    bindEvents() {
        // Cancel button
        const cancelBtn = document.getElementById('processing-cancel-btn');
        cancelBtn?.addEventListener('click', () => this.handleCancel());

        // Prevent modal close during processing
        const overlay = this.modal.querySelector('.processing-overlay');
        overlay?.addEventListener('click', (e) => {
            e.preventDefault();
            // Optionally show warning about canceling
        });

        // ESC key handling
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape' && this.isVisible) {
                // Optionally show cancel confirmation
                e.preventDefault();
            }
        });
    }

    show(processingConfig) {
        this.processingData = processingConfig;
        this.startTime = Date.now();
        this.currentStep = 0;
        this.estimatedTime = this.calculateEstimatedTime(processingConfig.variations);
        
        // Update UI with processing data
        this.updateVariationsCount(0, processingConfig.variations);
        this.updateEstimatedTime();
        
        // Show modal
        this.modal.classList.remove('hidden');
        this.isVisible = true;
        document.body.style.overflow = 'hidden';
        
        // Start elapsed time counter
        this.startElapsedTimeCounter();
        
        // Begin processing steps
        this.startStep(1);
    }

    hide() {
        this.modal.classList.add('hidden');
        this.isVisible = false;
        document.body.style.overflow = '';
        
        // Stop counters
        if (this.elapsedTimeInterval) {
            clearInterval(this.elapsedTimeInterval);
        }
    }

    startStep(stepNumber) {
        this.currentStep = stepNumber;
        
        // Update previous steps to completed
        for (let i = 1; i < stepNumber; i++) {
            this.setStepStatus(i, 'completed');
        }
        
        // Set current step to processing
        this.setStepStatus(stepNumber, 'processing');
        
        // Update main progress
        this.updateMainProgress();
        
        // Step-specific actions
        this.handleStepActions(stepNumber);
    }

    setStepStatus(stepNumber, status) {
        const step = this.modal.querySelector(`[data-step="${stepNumber}"]`);
        const statusIcon = document.getElementById(`step-${stepNumber}-status`);
        const spinner = step.querySelector('.step-spinner');
        const details = document.getElementById(`step-${stepNumber}-details`);
        
        // Remove all status classes
        step.classList.remove('pending', 'processing', 'completed', 'error');
        
        // Add new status
        step.classList.add(status);
        
        switch (status) {
            case 'processing':
                statusIcon.innerHTML = '';
                spinner.classList.remove('hidden');
                details.classList.remove('hidden');
                break;
                
            case 'completed':
                spinner.classList.add('hidden');
                statusIcon.innerHTML = '<i data-feather="check" class="text-success"></i>';
                setTimeout(() => details.classList.add('hidden'), 1000);
                break;
                
            case 'error':
                spinner.classList.add('hidden');
                statusIcon.innerHTML = '<i data-feather="x" class="text-error"></i>';
                break;
                
            default: // pending
                spinner.classList.add('hidden');
                statusIcon.innerHTML = '<i data-feather="clock"></i>';
                details.classList.add('hidden');
        }
        
        // Refresh feather icons
        setTimeout(() => {
            if (window.feather && window.feather.replace) {
                feather.replace();
            }
        }, 50);
    }

    handleStepActions(stepNumber) {
        switch (stepNumber) {
            case 1:
                this.updateStepDetails(1, 'Extraindo camadas PSD...');
                break;
                
            case 2:
                this.updateStepDetails(2, 'Aplicando estratégia de marketing...');
                this.showAIInsights();
                break;
                
            case 3:
                this.updateStepDetails(3, 'Iniciando renderização...');
                this.showRenderProgress();
                break;
                
            case 4:
                this.updateStepDetails(4, 'Preparando galeria de resultados...');
                break;
        }
    }

    updateStepDetails(stepNumber, text) {
        const detailsElement = document.getElementById(`step-${stepNumber}-details`);
        const textElement = detailsElement.querySelector('.detail-text');
        if (textElement) {
            textElement.textContent = text;
        }
    }

    showAIInsights() {
        const insights = [
            '🎯 Otimizando cores para máximo impacto',
            '📝 Ajustando copy para audiência selecionada',
            '⚡ Aplicando princípios de urgência visual',
            '🧠 Gerando variações baseadas em psicologia do consumidor'
        ];
        
        const insightsContainer = document.getElementById('processing-insights');
        const insightsList = document.getElementById('insights-list');
        
        insightsList.innerHTML = '';
        
        // Add insights with animation delay
        insights.forEach((insight, index) => {
            setTimeout(() => {
                const insightElement = document.createElement('div');
                insightElement.className = 'insight-item';
                insightElement.textContent = insight;
                insightsList.appendChild(insightElement);
                
                // Animate in
                setTimeout(() => insightElement.classList.add('visible'), 50);
            }, index * 800);
        });
        
        insightsContainer.classList.remove('hidden');
    }

    showRenderProgress() {
        const details = document.getElementById('step-3-details');
        details.classList.remove('hidden');
    }

    updateRenderProgress(completed, total, currentItem) {
        const queueCount = document.getElementById('render-queue-count');
        const currentRenderItem = document.getElementById('current-render-item');
        
        if (queueCount) {
            queueCount.textContent = total - completed;
        }
        
        if (currentRenderItem && currentItem) {
            currentRenderItem.textContent = currentItem;
        }
        
        // Update variations count
        this.updateVariationsCount(completed, total);
    }

    updateMainProgress() {
        const progressPercentage = Math.round((this.currentStep / this.totalSteps) * 100);
        const progressFill = document.getElementById('main-progress-fill');
        const progressText = document.getElementById('main-progress-percentage');
        
        if (progressFill) {
            progressFill.style.width = `${progressPercentage}%`;
        }
        
        if (progressText) {
            progressText.textContent = `${progressPercentage}%`;
        }
    }

    updateVariationsCount(completed, total) {
        const variationsElement = document.getElementById('variations-count');
        if (variationsElement) {
            variationsElement.textContent = `${completed}/${total}`;
        }
    }

    calculateEstimatedTime(variations) {
        // Base time estimates (in seconds)
        const baseTime = 15; // Base processing time
        const timePerVariation = 2; // Seconds per variation
        
        return baseTime + (variations * timePerVariation);
    }

    updateEstimatedTime() {
        const estimatedElement = document.getElementById('estimated-time');
        if (estimatedElement && this.estimatedTime) {
            const minutes = Math.floor(this.estimatedTime / 60);
            const seconds = this.estimatedTime % 60;
            estimatedElement.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
        }
    }

    startElapsedTimeCounter() {
        this.elapsedTimeInterval = setInterval(() => {
            const elapsed = Math.floor((Date.now() - this.startTime) / 1000);
            const minutes = Math.floor(elapsed / 60);
            const seconds = elapsed % 60;
            
            const elapsedElement = document.getElementById('elapsed-time');
            if (elapsedElement) {
                elapsedElement.textContent = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
            }
        }, 1000);
    }

    handleCancel() {
        if (confirm('Tem certeza que deseja cancelar o processamento?')) {
            // Emit cancel event
            this.onCancelCallback && this.onCancelCallback();
            this.hide();
        }
    }

    // Public methods for external control
    completeStep(stepNumber) {
        this.setStepStatus(stepNumber, 'completed');
        
        if (stepNumber < this.totalSteps) {
            setTimeout(() => {
                this.startStep(stepNumber + 1);
            }, 500);
        }
    }

    errorStep(stepNumber, errorMessage) {
        this.setStepStatus(stepNumber, 'error');
        this.updateStepDetails(stepNumber, `Erro: ${errorMessage}`);
    }

    updateProgress(completed, total, currentItem = null) {
        if (this.currentStep === 3) {
            this.updateRenderProgress(completed, total, currentItem);
        }
        
        // Update main progress based on render progress
        const stepProgress = (completed / total) * 25; // 25% for render step
        const baseProgress = ((this.currentStep - 1) / this.totalSteps) * 100;
        const totalProgress = Math.min(baseProgress + stepProgress, 100);
        
        const progressFill = document.getElementById('main-progress-fill');
        const progressText = document.getElementById('main-progress-percentage');
        
        if (progressFill) {
            progressFill.style.width = `${totalProgress}%`;
        }
        
        if (progressText) {
            progressText.textContent = `${Math.round(totalProgress)}%`;
        }
    }

    setOnCancel(callback) {
        this.onCancelCallback = callback;
    }

    complete() {
        this.setStepStatus(4, 'completed');
        this.updateMainProgress();
        
        setTimeout(() => {
            this.hide();
        }, 1500);
    }
}

// Export for use in main application
window.ProcessingFeedback = ProcessingFeedback;