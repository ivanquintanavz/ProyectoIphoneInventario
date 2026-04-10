document.addEventListener('DOMContentLoaded', () => {
    // --- Referencias UI ---
    const navLinks = document.querySelectorAll('.nav-links li');
    const sections = document.querySelectorAll('.page-section');
    
    // Formulario Ingreso
    const deviceForm = document.getElementById('device-form');
    const photoInput = document.getElementById('photo');
    const photoPreview = document.getElementById('photo-preview');
    const baseCostInput = document.getElementById('base-cost');
    const extraCostInput = document.getElementById('extra-cost');
    const sellPriceInput = document.getElementById('sell-price');
    const calculatedProfit = document.getElementById('calculated-profit');
    
    // Contenedores
    const inventoryGrid = document.getElementById('inventory-grid');
    const searchInventory = document.getElementById('search-inventory');
    const salesGrid = document.getElementById('sales-grid');
    
    // Modal Factura
    const invoiceModal = document.getElementById('invoice-modal');
    const closeModal = document.querySelector('.close-modal');
    const btnPrintInvoice = document.getElementById('btn-print-invoice');
    const btnConfirmSale = document.getElementById('btn-confirm-sale');

    // Estado local
    let currentPhotoData = null;
    let selectedDeviceToSell = null;
    let modelPieChartInstance = null;
    let batteryBarChartInstance = null;

    // Cargar Bases de Datos Local (LocalStorage)
    let devices = JSON.parse(localStorage.getItem('iventory_devices')) || [];
    let sales = JSON.parse(localStorage.getItem('iventory_sales')) || [];

    // --- Navegación SPA ---
    navLinks.forEach(link => {
        link.addEventListener('click', () => {
            // Ocultar activo actual
            navLinks.forEach(l => l.classList.remove('active'));
            sections.forEach(s => s.classList.remove('active'));
            
            // Activar nuevo
            link.classList.add('active');
            const target = link.dataset.target;
            document.getElementById(target).classList.add('active');

            // Renderizar datos de la sección correspondiente
            if(target === 'dashboard') updateDashboard();
            if(target === 'inventory') renderInventory();
            if(target === 'sales') renderSales();
        });
    });

    // Carga inicial
    updateDashboard();

    // --- Subida de Foto Dinámica (Base64) ---
    photoInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (ev) => {
                currentPhotoData = ev.target.result;
                photoPreview.style.backgroundImage = `url(${currentPhotoData})`;
                photoPreview.style.display = 'block';
            };
            reader.readAsDataURL(file);
        }
    });

    // --- Calculadora de Ganancias en Tiempo Real ---
    const calculateProfit = () => {
        const base = parseFloat(baseCostInput.value) || 0;
        const extra = parseFloat(extraCostInput.value) || 0;
        const sell = parseFloat(sellPriceInput.value) || 0;
        const profit = sell - (base + extra);
        
        calculatedProfit.textContent = `$${profit.toFixed(2)}`;
        
        // Estilo dinámico
        calculatedProfit.classList.remove('success', 'danger');
        if (profit > 0) calculatedProfit.classList.add('success');
        else if (profit < 0) calculatedProfit.classList.add('danger');
    };

    baseCostInput.addEventListener('input', calculateProfit);
    extraCostInput.addEventListener('input', calculateProfit);
    sellPriceInput.addEventListener('input', calculateProfit);

    // --- Registrar Dispositivo ---
    deviceForm.addEventListener('submit', (e) => {
        e.preventDefault();
        
        const baseCost = parseFloat(baseCostInput.value) || 0;
        const extraCost = parseFloat(extraCostInput.value) || 0;
        const sellPrice = parseFloat(sellPriceInput.value) || 0;

        const newDevice = {
            id: 'IPH-' + Date.now().toString(),
            model: document.getElementById('model').value,
            serial: document.getElementById('serial').value,
            battery: document.getElementById('battery').value,
            truetone: document.getElementById('truetone').checked,
            faceid: document.getElementById('faceid').checked,
            hardware: document.getElementById('hardware-ok').checked,
            description: document.getElementById('description').value,
            photo: currentPhotoData,
            baseCost: baseCost,
            extraCost: extraCost,
            totalCost: baseCost + extraCost,
            sellPrice: sellPrice,
            profit: sellPrice - (baseCost + extraCost),
            dateAdded: new Date().toISOString(),
            status: 'available' // Estados: available, sold
        };

        devices.push(newDevice);
        saveData();
        
        // Limpieza de formulario
        deviceForm.reset();
        photoPreview.style.display = 'none';
        currentPhotoData = null;
        calculateProfit();
        
        alert('Dispositivo registrado exitosamente en el inventario.');
    });

    // --- Renderizar Inventario ---
    function renderInventory(filterText = '') {
        inventoryGrid.innerHTML = '';
        const availableDevices = devices.filter(d => d.status === 'available');
        
        // Filtrado por buscador
        const filtered = availableDevices.filter(d => 
            d.model.toLowerCase().includes(filterText.toLowerCase()) || 
            d.serial.toLowerCase().includes(filterText.toLowerCase())
        );

        if (filtered.length === 0) {
            inventoryGrid.innerHTML = '<p class="text-muted" style="grid-column: 1/-1; text-align: center; padding: 2rem;">No hay dispositivos disponibles con esos criterios.</p>';
            return;
        }

        filtered.forEach(device => {
            const card = document.createElement('div');
            card.className = 'device-card glass';
            const photoHtml = device.photo 
                ? `<div class="device-photo" style="background-image: url(${device.photo})"></div>` 
                : `<div class="device-photo-placeholder"><i class="fa-solid fa-mobile-screen-button"></i></div>`;
            
            card.innerHTML = `
                ${photoHtml}
                <div class="device-info">
                    <h3>${device.model}</h3>
                    <p class="text-muted"><i class="fa-solid fa-barcode"></i> ${device.serial}</p>
                    <div class="device-tags">
                        <span class="tag"><i class="fa-solid fa-battery-three-quarters"></i> ${device.battery}%</span>
                        ${device.truetone ? '<span class="tag success">True Tone</span>' : ''}
                        ${device.faceid ? '<span class="tag success">Face ID</span>' : ''}
                        ${device.hardware ? '<span class="tag success">HW OK</span>' : ''}
                    </div>
                    <div class="device-finances">
                        <p><span>Costo Inversión:</span> <strong>$${device.totalCost.toFixed(2)}</strong></p>
                        <p><span>Precio Lista:</span> <strong>$${device.sellPrice.toFixed(2)}</strong></p>
                        <p class="profit"><span>Profit Esperado:</span> <strong>$${device.profit.toFixed(2)}</strong></p>
                    </div>
                    <div class="card-actions">
                        <button class="btn-primary w-100 btn-sell" data-id="${device.id}"><i class="fa-solid fa-file-invoice-dollar"></i> Vender / Facturar</button>
                        <button class="btn-danger w-100 btn-delete" data-id="${device.id}"><i class="fa-solid fa-trash-can"></i> Eliminar</button>
                    </div>
                </div>
            `;
            inventoryGrid.appendChild(card);
        });

        // Eventos en tarjetas
        document.querySelectorAll('.btn-sell').forEach(btn => {
            btn.addEventListener('click', (e) => {
                // Recuperar ID correctamente incluso si clican el icono
                const id = e.target.closest('button').dataset.id;
                openInvoiceModal(id);
            });
        });

        document.querySelectorAll('.btn-delete').forEach(btn => {
            btn.addEventListener('click', (e) => {
                if(confirm('¿Estás seguro de que deseas eliminar este dispositivo permanentemente?')) {
                    const id = e.target.closest('button').dataset.id;
                    devices = devices.filter(d => d.id !== id);
                    saveData();
                    renderInventory(searchInventory.value); // Re-renderizar
                }
            });
        });
    }

    searchInventory.addEventListener('input', (e) => {
        renderInventory(e.target.value);
    });

    // --- Modal Factura & Proceso de Venta ---
    function openInvoiceModal(deviceId) {
        selectedDeviceToSell = devices.find(d => d.id === deviceId);
        
        const now = new Date();
        const dateStr = now.toLocaleDateString();
        const invNum = 'FAC-' + now.getTime().toString().slice(-6);

        document.getElementById('invoice-date').textContent = dateStr;
        document.getElementById('invoice-number').textContent = invNum;
        
        document.getElementById('invoice-model').textContent = selectedDeviceToSell.model;
        document.getElementById('invoice-serial').textContent = selectedDeviceToSell.serial;
        document.getElementById('invoice-price').textContent = '$' + selectedDeviceToSell.sellPrice.toFixed(2);
        
        // Reset inputs
        document.getElementById('invoice-customer-name').value = '';
        document.getElementById('invoice-customer-id').value = '';
        document.getElementById('invoice-customer-phone').value = '';

        invoiceModal.style.display = 'flex';
    }

    closeModal.addEventListener('click', () => {
        invoiceModal.style.display = 'none';
        selectedDeviceToSell = null;
    });

    btnPrintInvoice.addEventListener('click', () => {
        if(!document.getElementById('invoice-customer-name').value) {
            alert('Por favor agrega al menos el Nombre del Cliente antes de imprimir.');
            return;
        }
        window.print();
    });

    btnConfirmSale.addEventListener('click', () => {
        if(!selectedDeviceToSell) return;
        
        const customerName = document.getElementById('invoice-customer-name').value || 'Cliente General';
        const customerId = document.getElementById('invoice-customer-id').value || 'N/A';
        const customerPhone = document.getElementById('invoice-customer-phone').value || 'N/A';
        
        // Transferencia
        selectedDeviceToSell.status = 'sold';
        selectedDeviceToSell.dateSold = new Date().toISOString();
        selectedDeviceToSell.invoiceNumber = document.getElementById('invoice-number').textContent;
        selectedDeviceToSell.customer = {
            name: customerName,
            id: customerId,
            phone: customerPhone
        };
        
        sales.push(selectedDeviceToSell);
        saveData();
        
        invoiceModal.style.display = 'none';
        alert('¡Venta registrada con éxito!');
        
        // Actualizar vista
        renderInventory();
    });

    // --- Renderizar Ventas ---
    function renderSales() {
        salesGrid.innerHTML = '';
        if (sales.length === 0) {
            salesGrid.innerHTML = '<p class="text-muted" style="grid-column: 1/-1; text-align: center; padding: 2rem;">Aún no tienes registros de ventas.</p>';
            return;
        }

        const sortedSales = [...sales].sort((a,b) => new Date(b.dateSold) - new Date(a.dateSold));

        sortedSales.forEach(sale => {
            const date = new Date(sale.dateSold).toLocaleDateString();
            const el = document.createElement('div');
            el.className = 'sale-card glass device-card';
            
            const photoHtml = sale.photo 
                ? `<div class="device-photo" style="background-image: url(${sale.photo}); height: 120px;"></div>` 
                : `<div class="device-photo-placeholder" style="height: 120px; font-size: 3rem;"><i class="fa-solid fa-mobile-screen-button"></i></div>`;
            
            el.innerHTML = `
                ${photoHtml}
                <div class="device-info">
                    <div style="display:flex; justify-content:space-between; align-items:flex-start; margin-bottom: 10px;">
                        <h3>${sale.model}</h3>
                        <span class="tag" style="background:var(--primary-color); border:none; color:white;">${date}</span>
                    </div>
                    <p class="text-muted" style="font-size: 0.85rem; margin-bottom: 1rem;"><i class="fa-solid fa-barcode"></i> ${sale.serial}</p>
                    
                    <div style="background:rgba(255,255,255,0.03); padding:10px; border-radius:8px; margin-bottom:15px;">
                        <p style="font-size: 0.9rem; margin-bottom: 4px;"><strong><i class="fa-solid fa-user"></i> Cliente:</strong> ${sale.customer.name}</p>
                        <p style="font-size: 0.9rem; margin-bottom: 4px;"><strong><i class="fa-solid fa-file-invoice"></i> Nº:</strong> ${sale.invoiceNumber}</p>
                    </div>

                    <div class="device-finances" style="margin-top: auto; margin-bottom: 0;">
                        <p>Precio Venta: <strong>$${sale.sellPrice.toFixed(2)}</strong></p>
                        <p class="profit" style="border-top:none;">Ganancia Neta: <strong style="color:var(--success);">$${sale.profit.toFixed(2)}</strong></p>
                    </div>
                </div>
            `;
            salesGrid.appendChild(el);
        });
    }

    // --- Dashboard Analíticas y Gráficas ---
    function updateDashboard() {
        const availableDevices = devices.filter(d => d.status === 'available');
        
        const totalStock = availableDevices.length;
        const totalInvested = availableDevices.reduce((sum, d) => sum + d.totalCost, 0);
        const totalProfitProjected = availableDevices.reduce((sum, d) => sum + d.profit, 0);

        document.getElementById('total-stock').textContent = totalStock;
        document.getElementById('total-investment').textContent = '$' + totalInvested.toFixed(2);
        document.getElementById('total-profit-projected').textContent = '$' + totalProfitProjected.toFixed(2);

        renderCharts(availableDevices);
    }

    function renderCharts(available) {
        // Asegurar estilos en Charts
        Chart.defaults.color = '#cbd5e1';
        Chart.defaults.borderColor = 'rgba(255,255,255,0.05)';
        Chart.defaults.font.family = "'Outfit', sans-serif";

        // 1. Gráfica Circular de Tipos de Modelo
        const modelCounts = {};
        // 2. Gráfica de Barras para Salud de Batería
        const batteryRanges = {'100%': 0, '90-99%': 0, '80-89%': 0, '<80% Riesgo': 0};

        available.forEach(d => {
            // Extraer el modelo base para simplificar (e.j "iPhone 13") si quieres, por ahora el nombre completo
            const m = d.model || 'No Definido';
            modelCounts[m] = (modelCounts[m] || 0) + 1;

            const bat = parseInt(d.battery);
            if(bat === 100) batteryRanges['100%']++;
            else if(bat >= 90) batteryRanges['90-99%']++;
            else if(bat >= 80) batteryRanges['80-89%']++;
            else batteryRanges['<80% Riesgo']++;
        });

        // Configurar Dona Models
        const pieCtx = document.getElementById('modelPieChart').getContext('2d');
        if(modelPieChartInstance) modelPieChartInstance.destroy();
        
        modelPieChartInstance = new Chart(pieCtx, {
            type: 'doughnut',
            data: {
                labels: Object.keys(modelCounts).length > 0 ? Object.keys(modelCounts) : ['Sin Stock'],
                datasets: [{
                    data: Object.keys(modelCounts).length > 0 ? Object.values(modelCounts) : [1],
                    backgroundColor: [
                        '#3b82f6', '#8b5cf6', '#ec4899', '#10b981', '#f59e0b', '#0f172a'
                    ],
                    borderWidth: 2,
                    borderColor: 'rgba(255,255,255,0.1)'
                }]
            },
            options: {
                responsive: true,
                cutout: '65%',
                plugins: {
                    legend: { position: 'bottom' }
                }
            }
        });

        // Configurar Barras Bateria
        const barCtx = document.getElementById('batteryBarChart').getContext('2d');
        if(batteryBarChartInstance) batteryBarChartInstance.destroy();

        batteryBarChartInstance = new Chart(barCtx, {
            type: 'bar',
            data: {
                labels: Object.keys(batteryRanges),
                datasets: [{
                    label: 'Cant. de Equipos',
                    data: Object.values(batteryRanges),
                    backgroundColor: [
                        '#10b981', // 100
                        '#3b82f6', // 90-99
                        '#f59e0b', // 80-89
                        '#ef4444'  // < 80
                    ],
                    borderRadius: 8
                }]
            },
            options: {
                responsive: true,
                scales: {
                    y: { beginAtZero: true, ticks: { stepSize: 1 } }
                },
                plugins: {
                    legend: { display: false }
                }
            }
        });
    }

    // --- Persistencia ---
    function saveData() {
        localStorage.setItem('iventory_devices', JSON.stringify(devices));
        localStorage.setItem('iventory_sales', JSON.stringify(sales));
    }

    // --- Registro Service Worker PWA ---
    if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('./sw.js')
            .then(reg => console.log('Service Worker Registrado Exitosamente', reg.scope))
            .catch(err => console.error('Fallo en el registro del SW', err));
        });
    }
});
