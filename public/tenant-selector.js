/**
 * Tenant Selector for Development
 * Allows switching between tenants in development mode
 */

class TenantSelector {
    constructor() {
        this.init();
    }

    init() {
        // Only show in development
        if (!this.isDevelopment()) {
            return;
        }

        this.createTenantSelector();
        this.loadAvailableTenants();
    }

    isDevelopment() {
        return window.location.hostname.includes('localhost') || 
               window.location.hostname.includes('127.0.0.1');
    }

    createTenantSelector() {
        // Create selector HTML
        const selectorHTML = `
            <div id="tenant-selector" style="
                position: fixed;
                top: 10px;
                right: 10px;
                background: rgba(0,0,0,0.8);
                color: white;
                padding: 10px;
                border-radius: 8px;
                z-index: 10000;
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                font-size: 12px;
                box-shadow: 0 4px 12px rgba(0,0,0,0.3);
                cursor: move;
                user-select: none;
            ">
                <div style="margin-bottom: 5px; font-weight: bold;" id="tenant-label">🏢 Tenant (Dev)</div>
                <select id="tenant-select" style="
                    background: #333;
                    color: white;
                    border: 1px solid #555;
                    border-radius: 4px;
                    padding: 4px 8px;
                    font-size: 11px;
                    width: 120px;
                ">
                    <option value="">Carregando...</option>
                </select>
                <button id="tenant-apply" style="
                    background: #007bff;
                    color: white;
                    border: none;
                    border-radius: 4px;
                    padding: 4px 8px;
                    margin-left: 5px;
                    font-size: 11px;
                    cursor: pointer;
                ">OK</button>
            </div>
        `;

        // Insert into DOM
        document.body.insertAdjacentHTML('beforeend', selectorHTML);

        // Bind events
        document.getElementById('tenant-apply').addEventListener('click', () => {
            this.applyTenant();
        });

        // Make the tenant selector draggable
        this.makeDraggable();

        // Remove the auto-save on change - let the user click OK to confirm
        // document.getElementById('tenant-select').addEventListener('change', (e) => {
        //     const selectedTenant = e.target.value;
        //     if (selectedTenant) {
        //         localStorage.setItem('dev_tenant', selectedTenant);
        //     }
        // });
    }

    async loadAvailableTenants() {
        try {
            const response = await fetch('/api/tenants');
            const result = await response.json();

            if (result.success) {
                const select = document.getElementById('tenant-select');
                const label = document.getElementById('tenant-label');
                const currentTenant = localStorage.getItem('dev_tenant') || 'demo';

                select.innerHTML = '';
                
                let currentTenantName = 'demo';
                result.data.forEach(tenant => {
                    const option = document.createElement('option');
                    option.value = tenant.empresa;
                    option.textContent = tenant.name; // Apenas o nome, sem (empresa)
                    option.selected = tenant.empresa === currentTenant;
                    if (tenant.empresa === currentTenant) {
                        currentTenantName = tenant.name;
                    }
                    select.appendChild(option);
                });

                // Update label to show current tenant
                label.textContent = `🏢 Tenant: ${currentTenantName}`;

                // Set current tenant in localStorage
                localStorage.setItem('dev_tenant', currentTenant);
            }
        } catch (error) {
            console.error('Error loading tenants:', error);
        }
    }

    applyTenant() {
        const selectedTenant = document.getElementById('tenant-select').value;
        if (selectedTenant) {
            const currentTenant = localStorage.getItem('dev_tenant') || 'demo';
            
            console.log('Selected tenant:', selectedTenant);
            console.log('Current tenant:', currentTenant);
            
            if (currentTenant === selectedTenant) {
                alert(`Já está conectado no tenant "${selectedTenant}".`);
                return;
            }
            
            // Now save the selected tenant
            localStorage.setItem('dev_tenant', selectedTenant);
            
            // Clear any cached data to ensure fresh load
            localStorage.removeItem('auth_token');
            localStorage.removeItem('user_data');
            
            // Show confirmation and reload with force
            const confirmation = confirm(`Trocar para tenant "${selectedTenant}"? A página será recarregada e você precisará fazer login novamente.`);
            if (confirmation) {
                // Force reload by adding timestamp
                window.location.href = window.location.pathname + '?_tenant=' + selectedTenant + '&_t=' + Date.now();
            }
        }
    }

    makeDraggable() {
        const selector = document.getElementById('tenant-selector');
        let isDragging = false;
        let startX, startY, startLeft, startTop;

        selector.addEventListener('mousedown', dragStart);
        document.addEventListener('mousemove', drag);
        document.addEventListener('mouseup', dragEnd);

        // Touch events for mobile
        selector.addEventListener('touchstart', dragStart);
        document.addEventListener('touchmove', drag);
        document.addEventListener('touchend', dragEnd);

        function dragStart(e) {
            // Don't drag if clicking on select or button
            if (e.target.tagName === 'SELECT' || e.target.tagName === 'BUTTON' || e.target.tagName === 'OPTION') {
                return;
            }

            if (e.target === selector || e.target.id === 'tenant-label') {
                isDragging = true;
                
                // Get current position
                const rect = selector.getBoundingClientRect();
                startLeft = rect.left;
                startTop = rect.top;

                if (e.type === 'touchstart') {
                    startX = e.touches[0].clientX;
                    startY = e.touches[0].clientY;
                } else {
                    startX = e.clientX;
                    startY = e.clientY;
                }
            }
        }

        function drag(e) {
            if (isDragging) {
                e.preventDefault();

                let clientX, clientY;
                if (e.type === 'touchmove') {
                    clientX = e.touches[0].clientX;
                    clientY = e.touches[0].clientY;
                } else {
                    clientX = e.clientX;
                    clientY = e.clientY;
                }

                // Calculate new position
                let newLeft = startLeft + (clientX - startX);
                let newTop = startTop + (clientY - startY);

                // Keep within viewport bounds
                const selectorWidth = selector.offsetWidth;
                const selectorHeight = selector.offsetHeight;
                
                newLeft = Math.max(0, Math.min(newLeft, window.innerWidth - selectorWidth));
                newTop = Math.max(0, Math.min(newTop, window.innerHeight - selectorHeight));

                // Apply new position
                selector.style.left = newLeft + 'px';
                selector.style.top = newTop + 'px';
                selector.style.right = 'auto'; // Remove right positioning
            }
        }

        function dragEnd(e) {
            isDragging = false;
        }
    }
}

// Initialize tenant selector when DOM is loaded
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        new TenantSelector();
    });
} else {
    new TenantSelector();
}