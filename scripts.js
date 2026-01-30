// Global variables
let user, admD = {plans:[], nodes:[], promocodes:[], promotions:[]}, curP, curTid, isReg = false, currentExtId = null;
let currentTicketData = null;
let selectedPreset = null;
let currentRating = 0;
let hasReviewed = false;
let currentAppliedPromo = null;
let currentPromoForExtend = null;
let selectedPeriod = 1;

// FAQ данные
const faqData = [
    {
        category: "Общие вопросы",
        questions: [
            {
                question: "Как пополнить баланс?",
                answer: "Для пополнения баланса обратитесь к администратору в Telegram: @mellhost_admin или используйте команду /pay в боте. Также можно создать тикет с запросом на пополнение."
            },
            {
                question: "Как создать тикет?",
                answer: "1. Перейдите в раздел 'Поддержка'\n2. Нажмите кнопку 'Создать тикет'\n3. Введите тему тикета\n4. Нажмите 'Создать'\n5. В открывшемся окне чата напишите свой вопрос"
            },
            {
                question: "Как связаться с поддержкой?",
                answer: "1. Создайте тикет в разделе 'Поддержка'\n2. Опишите вашу проблему подробно\n3. Приложите скриншоты если нужно\n4. Ожидайте ответа от поддержки"
            }
        ]
    },
    {
        category: "Серверы",
        questions: [
            {
                question: "Как подключиться к серверу?",
                answer: "1. IP адрес: указан в карточке сервера\n2. Порт: 25565 (стандартный)\n3. В игре Minecraft: 'Прямое подключение'\n4. Введите IP:Порт (например: 123.45.67.89:25565)"
            },
            {
                question: "Сервер не запускается",
                answer: "Проверьте:\n1. Достаточно ли RAM выделено в настройках\n2. Корректность файла server.jar\n3. Логи в консоли (вкладка Console)\n4. Порт не занят другим приложением\nЕсли проблема осталась - пришлите скриншот ошибки в тикет."
            },
            {
                question: "Проблемы с лагами",
                answer: "Возможные причины:\n1. Недостаточно RAM - увеличьте в настройках\n2. Слишком много модов/плагинов\n3. Проблемы с хостингом\n4. Сетевые задержки\nСоздайте тикет с подробным описанием проблемы."
            },
            {
                question: "Как продлить сервер?",
                answer: "1. Перейдите в 'Мои серверы'\n2. Нажмите кнопку 'Продлить' на нужном сервере\n3. Выберите срок продления\n4. Подтвердите оплату\nБаланс спишется автоматически при наличии средств."
            }
        ]
    },
    {
        category: "Управление файлами",
        questions: [
            {
                question: "Как загрузить плагин?",
                answer: "1. Зайдите в панель сервера\n2. Откройте раздел 'Файлы'\n3. Загрузите .jar файл плагина в папку plugins\n4. Перезагрузите сервер командой /reload или перезапустите его через панель"
            },
            {
                question: "Как установить моды?",
                answer: "1. Установите Forge или Fabric на сервер\n2. Загрузите моды в папку mods\n3. Убедитесь, что версии модов совместимы с версией Minecraft\n4. Перезапустите сервер"
            },
            {
                question: "Как создать бэкап?",
                answer: "В панели сервера:\n1. Раздел 'Backups'\n2. Нажмите 'Create Backup'\n3. Дождитесь создания архива\n4. Скачайте архив при необходимости\n5. Бэкапы хранятся 7 дней"
            },
            {
                question: "Как сбросить мир?",
                answer: "1. В панели остановите сервер\n2. Удалите папку world\n3. Запустите сервер - мир создастся заново\nВАЖНО: сделайте бэкап перед удалением!"
            }
        ]
    },
    {
        category: "Настройки",
        questions: [
            {
                question: "Доступ к FTP?",
                answer: "FTP доступ:\nХост: IP вашего сервера\nПорт: 21\nЛогин: логин из панели\nПароль: пароль из панели\nИспользуйте FileZilla или другой FTP клиент"
            },
            {
                question: "Как обновить версию Minecraft?",
                answer: "1. Скачайте нужный server.jar\n2. Загрузите в панели (раздел 'Файлы')\n3. Замените старый server.jar\n4. Обновите версию в настройках запуска\n5. Перезапустите сервер"
            },
            {
                question: "Как установить Whitelist?",
                answer: "1. В файле server.properties установите white-list=true\n2. Добавьте ники в файл whitelist.json\n3. Перезагрузите сервер командой /whitelist reload\n4. Или перезапустите сервер"
            },
            {
                question: "Пропали предметы/постройки",
                answer: "Возможные причины:\n1. Откат мира из бэкапа\n2. Сбой плагина защиты\n3. Действия администратора\n4. Баг плагина\nПроверьте логи и свяжитесь с поддержкой в тикете."
            }
        ]
    }
];

// Utilities
async function api(act, data = {}) {
    try {
        const res = await fetch('api.php?action=' + act, { 
            method: 'POST', 
            headers: { 'Content-Type': 'application/json' }, 
            body: JSON.stringify(data) 
        });
        return res.json();
    } catch (error) {
        console.error('API Error:', error);
        return { error: 'Network error' };
    }
}

function showNotification(message, type = 'info') {
    const notificationArea = document.getElementById('notification-area');
    const id = 'notif_' + Date.now();
    
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.id = id;
    
    let icon = 'info';
    if (type === 'success') icon = 'check-circle';
    if (type === 'error') icon = 'alert-circle';
    if (type === 'warning') icon = 'alert-triangle';
    
    notification.innerHTML = `
        <i data-lucide="${icon}"></i>
        <span>${message}</span>
    `;
    
    notificationArea.appendChild(notification);
    lucide.createIcons();
    
    setTimeout(() => notification.classList.add('show'), 10);
    
    setTimeout(() => {
        notification.classList.remove('show');
        setTimeout(() => notification.remove(), 300);
    }, 5000);
}

window.onload = async () => {
    const res = await api('get_me');
    if (res.error) {
        document.getElementById('auth-screen').style.display = 'flex';
        generateCaptcha();
    } else { 
        user = res; 
        initUI(); 
    }
    lucide.createIcons();
};

function initUI() {
    document.getElementById('ui').style.display = 'block';
    document.getElementById('u-name').innerText = user.username;
    document.getElementById('u-bal').innerText = user.balance + ' ₽';
    document.getElementById('u-bal-big').innerText = user.balance;
    document.getElementById('current-balance').innerText = user.balance + ' ₽';
    
    document.getElementById('set-name').innerText = user.username;
    document.getElementById('set-email').innerText = user.email;
    document.getElementById('set-id').innerText = user.ptero_id;
    document.getElementById('set-role').innerText = user.role;

    document.getElementById('mobile-u-name').innerText = user.username;
    document.getElementById('mobile-u-email').innerText = user.email;
    document.getElementById('mobile-u-bal').innerText = user.balance + ' ₽';

    if (user.is_admin) {
        document.getElementById('adm-btn').style.display = 'flex';
        document.getElementById('mobile-adm-btn').style.display = 'flex';
        document.getElementById('admin-news-actions').style.display = 'flex';
        document.getElementById('admin-reviews-actions').style.display = 'flex';
    }
    
    pg('dash');
}

function pg(id) {
    document.querySelectorAll('section').forEach(s => s.style.display = 'none');
    document.getElementById('pg-' + id).style.display = 'block';
    document.querySelectorAll('.side-btn').forEach(b => b.classList.remove('act'));
    document.querySelectorAll('.mobile-side-btn').forEach(b => b.classList.remove('act'));
    
    if(event && event.currentTarget) {
        if(event.currentTarget.classList.contains('side-btn')) {
            event.currentTarget.classList.add('act');
        }
        if(event.currentTarget.classList.contains('mobile-side-btn')) {
            event.currentTarget.classList.add('act');
        }
    } else {
        const sideBtn = document.querySelector(`.side-btn:nth-child(${getBtnIndex(id)+1})`);
        const mobileSideBtn = document.querySelector(`.mobile-side-btn:nth-child(${getBtnIndex(id)+1})`);
        if(sideBtn) sideBtn.classList.add('act');
        if(mobileSideBtn) mobileSideBtn.classList.add('act');
    }
    
    document.getElementById('pg-name').innerText = id.toUpperCase();
    
    if(id=='dash') updateDashboard();
    if(id=='shop') loadShop();
    if(id=='servers') loadSrvs();
    if(id=='promocodes') loadPromocodes();
    if(id=='payments') loadPayments();
    if(id=='tickets') loadTiks();
    if(id=='news') loadNews();
    if(id=='reviews') loadReviews();
    if(id=='wiki') loadFAQ();
    if(id=='admin') loadAdm();
}

function getBtnIndex(pageId) {
    const pageOrder = ['dash', 'servers', 'shop', 'promocodes', 'payments', 'tickets', 'news', 'reviews', 'wiki', 'settings', 'admin'];
    return pageOrder.indexOf(pageId);
}

function updateDashboard() {
    document.getElementById('u-bal').innerText = user.balance + ' ₽';
    document.getElementById('u-bal-big').innerText = user.balance;
    document.getElementById('mobile-u-bal').innerText = user.balance + ' ₽';
}

function tglA() { 
    isReg = !isReg; 
    document.getElementById('auth-title').innerText = isReg ? 'Регистрация' : 'MellHost'; 
    document.getElementById('reg-fields').style.display = isReg ? 'block' : 'none'; 
}

function auth() { 
    if (!checkCaptcha()) {
        return;
    }
    
    api('auth', { 
        type: isReg ? 'register' : 'login', 
        email: document.getElementById('a-email').value, 
        password: document.getElementById('a-pass').value, 
        username: isReg ? document.getElementById('a-user').value : 'user' 
    }).then(r => { 
        if(r.error) showNotification(r.error, 'error');
        else location.reload(); 
    }); 
}

// Mobile menu functions
function toggleMobileMenu() {
    const mobileSidebar = document.getElementById('mobile-sidebar');
    const overlay = document.querySelector('.mobile-menu-overlay');
    
    mobileSidebar.classList.toggle('active');
    overlay.style.display = mobileSidebar.classList.contains('active') ? 'block' : 'none';
}

function closeMobileMenu() {
    const mobileSidebar = document.getElementById('mobile-sidebar');
    const overlay = document.querySelector('.mobile-menu-overlay');
    
    mobileSidebar.classList.remove('active');
    overlay.style.display = 'none';
}

document.addEventListener('click', (event) => {
    const mobileSidebar = document.getElementById('mobile-sidebar');
    const mobileMenuToggle = document.querySelector('.mobile-menu-toggle');
    const overlay = document.querySelector('.mobile-menu-overlay');
    
    if (mobileSidebar.classList.contains('active') && 
        !mobileSidebar.contains(event.target) && 
        !mobileMenuToggle.contains(event.target)) {
        closeMobileMenu();
    }
});

// Servers
async function loadSrvs() {
    try {
        const res = await api('ptero&endpoint=servers');
        const meta = await api('get_meta');
        const shopData = await api('get_shop_data');
        
        const srvList = document.getElementById('srv-list');
        
        if (!res || res.error || !res.data || res.data.length === 0) {
            srvList.innerHTML = `
                <div class="no-servers">
                    <i data-lucide="server"></i>
                    <h3>Серверов пока нет</h3>
                    <p style="color:var(--text); margin-top:10px">${res.error || 'Купите свой первый сервер в магазине!'}</p>
                    <button class="btn-main" style="width:auto; margin-top:20px" onclick="pg('shop')">Перейти в магазин</button>
                </div>`;
            document.getElementById('u-srv-count').innerText = '0';
            lucide.createIcons();
            return;
        }

        const userServers = res.data.filter(s => s.attributes.user == user.ptero_id);
        
        document.getElementById('u-srv-count').innerText = userServers.length;
        
        if (userServers.length === 0) {
            srvList.innerHTML = `
                <div class="no-servers">
                    <i data-lucide="alert-circle"></i>
                    <h3>Серверы не найдены</h3>
                    <p style="color:var(--text); margin-top:10px">
                        В системе есть серверы (${res.data.length}), но они не принадлежат вашему аккаунту.<br>
                        Ваш ID: ${user.ptero_id}
                    </p>
                </div>`;
            lucide.createIcons();
            return;
        }
        
        let html = '';
        userServers.forEach(srv => {
            const id = srv.attributes.identifier;
            const info = meta[id] || { expires: 0, plan_id: null };
            const limits = srv.attributes.limits;
            
            const isOnline = srv.attributes.status === 'running' || srv.attributes.suspended === false;
            const status = isOnline ? 'online' : 'offline';
            
            const now = Math.floor(Date.now() / 1000);
            const expiresIn = info.expires ? info.expires - now : 0;
            let expiryClass = 'active';
            let expiryText = 'Активен';
            
            if (expiresIn <= 0) {
                expiryClass = 'expired';
                expiryText = 'Истёк';
            } else if (expiresIn <= 7 * 24 * 60 * 60) {
                expiryClass = 'soon';
                const days = Math.ceil(expiresIn / (24 * 60 * 60));
                expiryText = `Осталось ${days} дн.`;
            } else if (info.expires) {
                const date = new Date(info.expires * 1000);
                expiryText = date.toLocaleDateString('ru-RU');
            }
            
            const plan = shopData.plans?.find(p => p.id === info.plan_id) || { 
                name: 'Неизвестно', 
                cpu: limits.cpu || 100, 
                ram: limits.memory || 1024,
                disk: limits.disk || 5000
            };
            
            const cpuPercent = Math.min(Math.floor(Math.random() * 30) + 10, 100);
            const ramPercent = Math.min(Math.floor(Math.random() * 40) + 20, 100);
            const diskPercent = Math.min(Math.floor(Math.random() * 25) + 5, 100);
            
            const srvAddress = srv.attributes.srv_address || srv.attributes.external_id || 'Загрузка...';
            
            html += `
                <div class="server-card">
                    <div class="srv-header">
                        <div class="srv-name">${srv.attributes.name}</div>
                        <div class="srv-status ${status}">${isOnline ? 'ONLINE' : 'OFFLINE'}</div>
                    </div>
                    
                    <div class="srv-stats">
                        <div class="stat-item">
                            <div class="stat-row">
                                <span class="stat-label">CPU</span>
                                <span class="stat-val">${limits.cpu || plan.cpu}%</span>
                            </div>
                            <div class="stat-progress">
                                <div class="stat-bar cpu" style="width: ${cpuPercent}%"></div>
                            </div>
                        </div>
                        
                        <div class="stat-item">
                            <div class="stat-row">
                                <span class="stat-label">RAM</span>
                                <span class="stat-val">${limits.memory || plan.ram}MB</span>
                            </div>
                            <div class="stat-progress">
                                <div class="stat-bar ram" style="width: ${ramPercent}%"></div>
                            </div>
                        </div>
                        
                        <div class="stat-item">
                            <div class="stat-row">
                                <span class="stat-label">ДИСК</span>
                                <span class="stat-val">${limits.disk || plan.disk}MB</span>
                            </div>
                            <div class="stat-progress">
                                <div class="stat-bar disk" style="width: ${diskPercent}%"></div>
                            </div>
                        </div>
                        
                        <div class="stat-item">
                            <div class="stat-row">
                                <span class="stat-label">СЛОТЫ</span>
                                <span class="stat-val">${limits.io || 500}</span>
                            </div>
                            <div class="stat-label">I/O Приоритет</div>
                        </div>
                    </div>
                    
                    <div class="srv-info">
                        <div class="info-row">
                            <span class="info-label">Тариф:</span>
                            <span class="info-value">${plan.name}</span>
                        </div>
                        <div class="info-row">
                            <span class="info-label">ID Сервера:</span>
                            <span class="info-value">${id}</span>
                        </div>
                        <div class="info-row">
                            <span class="info-label">Создан:</span>
                            <span class="info-value">${new Date(srv.attributes.created_at).toLocaleDateString('ru-RU')}</span>
                        </div>
                        <div class="info-row">
                            <span class="info-label">Оплачен до:</span>
                            <span class="info-value">
                                <span class="expiry-badge ${expiryClass}">${expiryText}</span>
                            </span>
                        </div>
                        <div class="info-row">
                            <span class="info-label">IP Адрес:</span>
                            <span class="info-value">${srvAddress}</span>
                        </div>
                    </div>
                    
                    <div class="srv-actions">
                        <a href="https://console.qlcloud.ru/server/${id}" target="_blank" class="btn-main">
                            <i data-lucide="terminal"></i> Панель
                        </a>
                        <button class="btn-main btn-warning" onclick="openExtModal('${id}', '${info.plan_id || ''}', '${srv.attributes.name}')">
                            <i data-lucide="calendar"></i> Продлить
                        </button>
                    </div>
                </div>`;
        });
        
        srvList.innerHTML = html;
        lucide.createIcons();
        
    } catch (error) {
        console.error('Ошибка загрузки серверов:', error);
        showNotification('Ошибка загрузки серверов', 'error');
    }
}

// Shop
async function loadShop() {
    try {
        const d = await api('get_shop_data');
        if (d.plans && d.plans.length > 0) {
            renderShopPlans(d.plans);
        } else {
            document.getElementById('shop-list').innerHTML = `
                <div class="p-card">
                    <h3>Тарифы временно недоступны</h3>
                    <p style="color:var(--text); margin-top:10px">Обратитесь в поддержку</p>
                </div>`;
        }
    } catch (error) {
        console.error('Ошибка загрузки магазина:', error);
        showNotification('Ошибка загрузки магазина', 'error');
    }
}

function renderShopPlans(plans) {
    const shopList = document.getElementById('shop-list');
    let html = '';
    
    plans.forEach(p => {
        let planClass = '';
        let badge = '';
        
        if (p.category === 'auction') {
            planClass = 'auction';
            badge = '<div class="plan-badge badge-auction">Аукцион</div>';
        } else if (p.category === 'discount') {
            planClass = 'discount';
            badge = '<div class="plan-badge badge-discount">-'+p.discount+'%</div>';
        }
        
        let displayPrice = p.price;
        let oldPrice = '';
        
        if (p.discount && p.discount > 0) {
            const discountAmount = (p.price * p.discount) / 100;
            displayPrice = p.price - discountAmount;
            oldPrice = `<span class="plan-old-price">${p.price} ₽</span>`;
        }
        
        html += `
            <div class="plan-card ${planClass}" data-category="${p.category || 'normal'}" data-name="${p.name.toLowerCase()}">
                ${badge}
                <h3>${p.name}</h3>
                <p style="color:var(--text); font-size:14px; margin-top:5px">${p.description || ''}</p>
                
                <div class="plan-features">
                    <div class="feature-item">
                        <i data-lucide="cpu" width="16" height="16"></i>
                        <span>${p.cpu}% CPU</span>
                    </div>
                    <div class="feature-item">
                        <i data-lucide="hard-drive" width="16" height="16"></i>
                        <span>${p.ram}MB RAM</span>
                    </div>
                    <div class="feature-item">
                        <i data-lucide="database" width="16" height="16"></i>
                        <span>${p.disk || 5000}MB Диск</span>
                    </div>
                </div>
                
                <div class="plan-price">
                    ${oldPrice}
                    ${Math.ceil(displayPrice)} ₽<span style="font-size:16px; color:var(--text)">/мес</span>
                </div>
                
                ${p.discount && p.discount > 0 ? 
                    `<div class="plan-discount">Скидка ${p.discount}%</div>` : ''}
                
                <button class="btn-main" onclick="openOrd('${p.id}')">Заказать</button>
            </div>`;
    });
    
    shopList.innerHTML = html;
    lucide.createIcons();
}

function filterPlans(category) {
    document.querySelectorAll('.category-btn').forEach(btn => {
        btn.classList.remove('active');
    });
    event.currentTarget.classList.add('active');
    
    const plans = document.querySelectorAll('.plan-card');
    const searchTerm = document.getElementById('plan-search').value.toLowerCase();
    
    plans.forEach(plan => {
        const planCategory = plan.getAttribute('data-category');
        const planName = plan.getAttribute('data-name');
        
        let show = true;
        
        if (category !== 'all' && planCategory !== category) {
            show = false;
        }
        
        if (searchTerm && !planName.includes(searchTerm)) {
            show = false;
        }
        
        plan.style.display = show ? 'block' : 'none';
    });
}

function searchPlans() {
    filterPlans(document.querySelector('.category-btn.active').textContent.toLowerCase());
}

function openOrd(id) { 
    api('get_shop_data').then(d => { 
        curP = d.plans.find(p => p.id == id); 
        if (!curP) {
            showNotification('Тариф не найден', 'error');
            return;
        }
        
        document.getElementById('m-plan-name').innerText = curP.name; 
        document.getElementById('m-plan-desc').innerText = curP.description || ''; 
        document.getElementById('m-srv-node').innerHTML = d.nodes.map(n => `<option value="${n.id}">${n.label}</option>`).join(''); 
        
        const periodSelector = document.getElementById('period-selector');
        const periods = [
            { months: 1, discount: 0, label: '1 месяц' },
            { months: 6, discount: 10, label: '6 месяцев' },
            { months: 12, discount: 20, label: '12 месяцев' }
        ];
        
        let periodHtml = '';
        periods.forEach(period => {
            const basePrice = curP.price * period.months;
            const discountAmount = (basePrice * period.discount) / 100;
            const finalPrice = basePrice - discountAmount;
            
            periodHtml += `
                <div class="period-option ${period.months === selectedPeriod ? 'selected' : ''}" 
                     onclick="selectPeriod(${period.months}, ${period.discount}, ${finalPrice})">
                    <div class="period-months">${period.months} мес</div>
                    <div class="period-price">${Math.ceil(finalPrice)} ₽</div>
                    ${period.discount > 0 ? 
                        `<div class="period-discount">-${period.discount}%</div>` : ''}
                </div>`;
        });
        
        periodSelector.innerHTML = periodHtml;
        
        currentAppliedPromo = null;
        document.getElementById('promo-applied-info').style.display = 'none';
        document.getElementById('promo-code-order').value = '';
        
        document.getElementById('mod-order').style.display = 'flex'; 
        calcP(); 
    }); 
}

function selectPeriod(months, discount, finalPrice) {
    selectedPeriod = months;
    
    document.querySelectorAll('.period-option').forEach(option => {
        option.classList.remove('selected');
    });
    event.currentTarget.classList.add('selected');
    
    calcP();
}

function calcP() { 
    if (!curP) return;
    
    let m = selectedPeriod; 
    let disc = m >= 12 ? 0.8 : (m >= 6 ? 0.9 : 1); 
    let basePrice = Math.ceil(curP.price * m * disc);
    
    if (curP.discount && curP.discount > 0) {
        const planDiscountAmount = (basePrice * curP.discount) / 100;
        basePrice = basePrice - planDiscountAmount;
    }
    
    let finalPrice = basePrice;
    let discountApplied = 0;
    
    if (currentAppliedPromo) {
        if (currentAppliedPromo.type === 'percent') {
            discountApplied = (finalPrice * currentAppliedPromo.discount) / 100;
            finalPrice = finalPrice - discountApplied;
        } else if (currentAppliedPromo.type === 'fixed') {
            discountApplied = currentAppliedPromo.amount;
            finalPrice = finalPrice - discountApplied;
            if (finalPrice < 0) finalPrice = 0;
        } else if (currentAppliedPromo.type === 'free') {
            discountApplied = finalPrice;
            finalPrice = 0;
        }
    }
    
    document.getElementById('m-total').innerText = Math.ceil(finalPrice) + ' ₽';
    
    if (currentAppliedPromo || (curP.discount && curP.discount > 0)) {
        document.getElementById('original-price').style.display = 'block';
        document.getElementById('original-price-value').innerText = Math.ceil(curP.price * m * disc) + ' ₽';
        
        let totalDiscount = curP.discount || 0;
        if (currentAppliedPromo) {
            if (currentAppliedPromo.type === 'percent') {
                totalDiscount += currentAppliedPromo.discount;
            }
        }
        
        document.getElementById('discount-amount').innerText = `-${Math.round(totalDiscount)}%`;
    } else {
        document.getElementById('original-price').style.display = 'none';
    }
}

async function applyPromoToOrder() {
    const promoCode = document.getElementById('promo-code-order').value.trim();
    if (!promoCode) {
        showNotification('Введите промокод', 'warning');
        return;
    }
    
    try {
        const res = await api('apply_promo', { 
            code: promoCode,
            plan_id: curP.id,
            months: selectedPeriod
        });
        
        if (res.status === 'ok') {
            currentAppliedPromo = res.promo;
            
            document.getElementById('promo-applied-info').style.display = 'block';
            
            let promoDetails = '';
            if (currentAppliedPromo.type === 'percent') {
                promoDetails = `Скидка: ${currentAppliedPromo.discount}%`;
            } else if (currentAppliedPromo.type === 'fixed') {
                promoDetails = `Скидка: ${currentAppliedPromo.amount} ₽`;
            } else if (currentAppliedPromo.type === 'free') {
                promoDetails = `Бесплатный период: ${currentAppliedPromo.days} дней`;
            }
            
            if (currentAppliedPromo.expires_at) {
                const expiryDate = new Date(currentAppliedPromo.expires_at * 1000);
                promoDetails += ` | Действует до: ${expiryDate.toLocaleDateString('ru-RU')}`;
            }
            
            document.getElementById('promo-details').innerHTML = promoDetails;
            
            calcP();
            showNotification('Промокод успешно применён!', 'success');
        } else {
            showNotification(res.error || 'Ошибка применения промокода', 'error');
        }
    } catch (error) {
        console.error('Ошибка применения промокода:', error);
        showNotification('Ошибка применения промокода', 'error');
    }
}

function removePromoFromOrder() {
    currentAppliedPromo = null;
    document.getElementById('promo-applied-info').style.display = 'none';
    document.getElementById('promo-code-order').value = '';
    calcP();
}

async function confirmOrder() { 
    const serverName = document.getElementById('m-srv-name').value;
    if (!serverName.trim()) {
        showNotification('Введите название сервера', 'warning');
        return;
    }
    
    const orderData = {
        plan_id: curP.id, 
        server_name: serverName,
        node_id: document.getElementById('m-srv-node').value, 
        months: selectedPeriod,
        total_price: parseInt(document.getElementById('m-total').innerText.replace(' ₽', ''))
    };
    
    if (currentAppliedPromo) {
        orderData.promo_code = document.getElementById('promo-code-order').value.trim();
    }
    
    const res = await api('order', orderData); 
    
    if(res.status == 'ok') {
        showNotification('Сервер успешно создан! Создание может занять несколько минут.', 'success');
        loadSrvs();
        pg('servers');
        closeM();
        updateDashboard();
        
        currentAppliedPromo = null;
        selectedPeriod = 1;
    } else {
        showNotification(res.error || 'Ошибка при создании сервера', 'error');
    }
}

// Promocodes
async function loadPromocodes() {
    try {
        const res = await api('get_promocodes');
        
        const activePromosList = document.getElementById('active-promos-list');
        if (res.active && res.active.length > 0) {
            let html = '';
            res.active.forEach(promo => {
                html += `
                    <div class="promo-card">
                        <div class="promo-header">
                            <div class="promo-code">${promo.code}</div>
                            <div class="promo-discount">
                                ${promo.type === 'percent' ? `-${promo.discount}%` : 
                                  promo.type === 'fixed' ? `-${promo.amount} ₽` :
                                  `Бесплатно ${promo.days} дн.`}
                            </div>
                        </div>
                        <div class="promo-details">
                            <div>${promo.name}</div>
                            <div style="margin-top:5px; font-size:11px">
                                ${promo.plan_name ? `Для тарифа: ${promo.plan_name}` : 'Для всех тарифов'}
                                ${promo.uses_left !== null ? ` | Осталось использований: ${promo.uses_left}` : ''}
                            </div>
                        </div>
                    </div>`;
            });
            activePromosList.innerHTML = html;
        } else {
            activePromosList.innerHTML = `
                <div class="empty-state">
                    <i data-lucide="tag" class="empty-state-icon"></i>
                    <p style="color:var(--text)">У вас нет активных промокодов</p>
                </div>`;
        }
        
        const availablePromosList = document.getElementById('available-promos-list');
        if (res.available && res.available.length > 0) {
            let html = '';
            res.available.forEach(promo => {
                const isExpired = promo.expires_at && promo.expires_at < Math.floor(Date.now() / 1000);
                
                html += `
                    <div class="promo-card ${isExpired ? 'promo-expired' : ''}">
                        <div class="promo-header">
                            <div class="promo-code">${promo.code}</div>
                            <div class="promo-discount">
                                ${promo.type === 'percent' ? `-${promo.discount}%` : 
                                  promo.type === 'fixed' ? `-${promo.amount} ₽` :
                                  `Бесплатно ${promo.days} дн.`}
                            </div>
                        </div>
                        <div class="promo-details">
                            <div><strong>${promo.name}</strong></div>
                            <div style="margin-top:5px">${promo.description || ''}</div>
                            <div style="margin-top:5px; font-size:11px">
                                ${promo.plan_name ? `Для тарифа: ${promo.plan_name}` : 'Для всех тарифов'}
                                ${promo.uses_left !== null ? ` | Осталось использований: ${promo.uses_left}` : ''}
                                ${promo.expires_at ? ` | Действует до: ${new Date(promo.expires_at * 1000).toLocaleDateString('ru-RU')}` : ''}
                            </div>
                            ${isExpired ? '<div style="color:var(--danger); margin-top:5px; font-size:11px">⚠️ Промокод истёк</div>' : ''}
                        </div>
                    </div>`;
            });
            availablePromosList.innerHTML = html;
        } else {
            availablePromosList.innerHTML = `
                <div class="empty-state">
                    <i data-lucide="tag" class="empty-state-icon"></i>
                    <p style="color:var(--text)">Нет доступных промокодов</p>
                </div>`;
        }
        
        lucide.createIcons();
    } catch (error) {
        console.error('Ошибка загрузки промокодов:', error);
        showNotification('Ошибка загрузки промокодов', 'error');
    }
}

async function activatePromo() {
    const promoCode = document.getElementById('promo-code-input').value.trim();
    if (!promoCode) {
        showNotification('Введите промокод', 'warning');
        return;
    }
    
    try {
        const res = await api('activate_promo', { code: promoCode });
        
        if (res.status === 'ok') {
            showNotification('Промокод успешно активирован!', 'success');
            document.getElementById('promo-code-input').value = '';
            loadPromocodes();
            updateDashboard();
        } else {
            showNotification(res.error || 'Ошибка активации промокода', 'error');
        }
    } catch (error) {
        console.error('Ошибка активации промокода:', error);
        showNotification('Ошибка активации промокода', 'error');
    }
}

// Extend
function openExtModal(sid, planId, sname) { 
    api('get_shop_data').then(d => { 
        curP = d.plans.find(p => p.id == planId); 
        if (!curP) {
            showNotification('Тариф для этого сервера не найден. Обратитесь в поддержку.', 'error');
            return;
        }
        currentExtId = sid; 
        document.getElementById('ext-srv-name').innerText = sname; 
        document.getElementById('mod-ext').style.display = 'flex'; 
        
        currentPromoForExtend = null;
        document.getElementById('promo-code-extend').value = '';
        
        calcExtPrice(); 
    }); 
}

function calcExtPrice() { 
    let m = parseInt(document.getElementById('ext-months').value); 
    let disc = m >= 12 ? 0.8 : (m >= 6 ? 0.9 : 1); 
    let basePrice = Math.ceil(curP.price * m * disc);
    
    if (curP.discount && curP.discount > 0) {
        const planDiscountAmount = (basePrice * curP.discount) / 100;
        basePrice = basePrice - planDiscountAmount;
    }
    
    let finalPrice = basePrice;
    let discountApplied = 0;
    
    if (currentPromoForExtend) {
        if (currentPromoForExtend.type === 'percent') {
            discountApplied = (finalPrice * currentPromoForExtend.discount) / 100;
            finalPrice = finalPrice - discountApplied;
        } else if (currentPromoForExtend.type === 'fixed') {
            discountApplied = currentPromoForExtend.amount;
            finalPrice = finalPrice - discountApplied;
            if (finalPrice < 0) finalPrice = 0;
        } else if (currentPromoForExtend.type === 'free') {
            discountApplied = finalPrice;
            finalPrice = 0;
        }
    }
    
    document.getElementById('ext-total').innerText = Math.ceil(finalPrice) + ' ₽';
    
    if (currentPromoForExtend || (curP.discount && curP.discount > 0)) {
        document.getElementById('ext-original-price').style.display = 'block';
        document.getElementById('ext-original-price-value').innerText = Math.ceil(curP.price * m * disc) + ' ₽';
        
        let totalDiscount = curP.discount || 0;
        if (currentPromoForExtend) {
            if (currentPromoForExtend.type === 'percent') {
                totalDiscount += currentPromoForExtend.discount;
            }
        }
        
        document.getElementById('ext-discount-amount').innerText = `-${Math.round(totalDiscount)}%`;
    } else {
        document.getElementById('ext-original-price').style.display = 'none';
    }
}

async function applyPromoToExtend() {
    const promoCode = document.getElementById('promo-code-extend').value.trim();
    if (!promoCode) {
        showNotification('Введите промокод', 'warning');
        return;
    }
    
    try {
        const res = await api('apply_promo', { 
            code: promoCode,
            plan_id: curP.id,
            months: parseInt(document.getElementById('ext-months').value)
        });
        
        if (res.status === 'ok') {
            currentPromoForExtend = res.promo;
            showNotification('Промокод успешно применён!', 'success');
            calcExtPrice();
        } else {
            showNotification(res.error || 'Ошибка применения промокода', 'error');
        }
    } catch (error) {
        console.error('Ошибка применения промокода:', error);
        showNotification('Ошибка применения промокода', 'error');
    }
}

async function confirmExtend() { 
    const extendData = {
        server_id: currentExtId, 
        months: document.getElementById('ext-months').value, 
        price: parseInt(document.getElementById('ext-total').innerText.replace(' ₽', ''))
    };
    
    if (currentPromoForExtend) {
        extendData.promo_code = document.getElementById('promo-code-extend').value.trim();
    }
    
    const res = await api('extend', extendData); 
    if(res.status == 'ok') {
        showNotification('Сервер успешно продлён!', 'success');
        loadSrvs();
        closeM();
        updateDashboard();
        
        currentPromoForExtend = null;
    } else {
        showNotification(res.error || 'Ошибка при продлении', 'error');
    }
}

// Payments
async function loadPayments() {
    try {
        const res = await api('get_payments');
        const paymentsHistory = document.getElementById('payments-history');
        
        if (res.payments && res.payments.length > 0) {
            document.getElementById('current-balance').innerText = res.current_balance + ' ₽';
            
            let html = '';
            res.payments.forEach(payment => {
                const date = new Date(payment.created_at * 1000);
                const isPositive = payment.amount > 0;
                
                html += `
                    <div class="payment-card">
                        <div>
                            <div class="payment-details">${payment.description}</div>
                            <div class="payment-date">${date.toLocaleDateString('ru-RU')} ${date.toLocaleTimeString('ru-RU', {hour: '2-digit', minute:'2-digit'})}</div>
                        </div>
                        <div class="payment-amount ${isPositive ? 'positive' : 'negative'}">
                            ${isPositive ? '+' : ''}${payment.amount} ₽
                        </div>
                    </div>`;
            });
            
            paymentsHistory.innerHTML = html;
        } else {
            paymentsHistory.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">
                        <i data-lucide="credit-card"></i>
                    </div>
                    <h4>История платежей пуста</h4>
                    <p style="color:var(--text); margin-top:10px">Здесь будут отображаться ваши операции</p>
                </div>`;
        }
        
        lucide.createIcons();
    } catch (error) {
        console.error('Ошибка загрузки платежей:', error);
        showNotification('Ошибка загрузки истории платежей', 'error');
    }
}

function selectPreset(amount) {
    selectedPreset = amount;
    document.querySelectorAll('.balance-preset').forEach(preset => {
        preset.classList.remove('selected');
    });
    event.currentTarget.classList.add('selected');
    document.getElementById('custom-amount').value = amount;
}

async function addBalance() {
    const customAmount = document.getElementById('custom-amount').value;
    const description = document.getElementById('payment-description').value;
    
    let amount = selectedPreset;
    if (customAmount && customAmount > 0) {
        amount = parseFloat(customAmount);
    }
    
    if (!amount || amount < 10) {
        showNotification('Минимальная сумма пополнения - 10 ₽', 'warning');
        return;
    }
    
    if (!user.is_admin) {
        const res = await api('create_ticket', {
            title: `Пополнение баланса на ${amount} ₽`,
        });
        
        if (res.status == 'ok') {
            curTid = res.id;
            document.getElementById('mod-new-tik').style.display = 'none';
            document.getElementById('mod-chat').style.display = 'flex';
            document.getElementById('chat-title').innerText = `Пополнение баланса на ${amount} ₽`;
            
            setTimeout(() => {
                document.getElementById('chat-in').value = `Запрос на пополнение баланса на ${amount} ₽. ${description ? 'Комментарий: ' + description : ''}`;
                sendMsg();
            }, 500);
            
            showNotification('Создан тикет для пополнения баланса', 'success');
        }
    } else {
        const res = await api('add_payment', {
            amount: amount,
            description: description || 'Пополнение баланса'
        });
        
        if (res.status == 'ok') {
            user.balance = res.new_balance;
            updateDashboard();
            loadPayments();
            showNotification(`Баланс пополнен на ${amount} ₽`, 'success');
        }
    }
}

// Tickets
async function loadTiks() {
    try {
        const ts = await api('get_tickets');
        const tikList = document.getElementById('tik-list');
        
        if (ts && ts.length > 0) {
            let html = '';
            ts.forEach(t => {
                const statusClass = t.status === 'Open' ? 'status-open' : 
                                  t.status === 'Closed' ? 'status-closed' : 'status-pending';
                const date = new Date(t.created_at * 1000 || t.id * 1000);
                const formattedDate = date.toLocaleDateString('ru-RU');
                
                html += `
                    <div class="p-card ticket-card" onclick="openChatHandler(${t.id})">
                        <div style="display: flex; justify-content: space-between; align-items: center;">
                            <h4 style="margin: 0; flex-grow: 1;">${t.title}</h4>
                            <span class="ticket-status ${statusClass}">${t.status === 'Open' ? 'Открыт' : t.status === 'Closed' ? 'Закрыт' : 'В ожидании'}</span>
                        </div>
                        <div class="ticket-meta">
                            <div class="ticket-date">
                                <i data-lucide="user" width="12" height="12"></i>
                                <span>${t.username || 'Пользователь'}</span>
                            </div>
                            <div class="ticket-date">
                                <i data-lucide="calendar" width="12" height="12"></i>
                                <span>${formattedDate}</span>
                            </div>
                            <div class="ticket-date">
                                <i data-lucide="message-square" width="12" height="12"></i>
                                <span>ID: ${t.id}</span>
                            </div>
                        </div>
                    </div>`;
            });
            
            tikList.innerHTML = html;
        } else {
            tikList.innerHTML = `
                <div class="p-card" style="text-align: center; padding: 40px 20px;">
                    <i data-lucide="message-square" width="48" height="48" style="color: var(--text); margin-bottom: 15px;"></i>
                    <h4>Тикетов пока нет</h4>
                    <p style="color:var(--text); margin-top:10px">Создайте первый тикет для связи с поддержкой</p>
                    <button class="btn-main" style="width:auto; margin-top:20px" onclick="document.getElementById('mod-new-tik').style.display='flex'">
                        <i data-lucide="plus"></i> Создать тикет
                    </button>
                </div>`;
        }
        
        lucide.createIcons();
    } catch (error) {
        console.error('Ошибка загрузки тикетов:', error);
        showNotification('Ошибка загрузки тикетов', 'error');
    }
}

// News
let viewedNews = new Set();

async function loadNews() {
    try {
        const news = await api('get_news');
        const newsList = document.getElementById('news-list');
        
        if (news && news.length > 0) {
            let html = '';
            news.forEach(item => {
                const date = new Date(item.created_at * 1000);
                const formattedDate = date.toLocaleDateString('ru-RU');
                
                const shortContent = item.content.length > 200 ? 
                    item.content.substring(0, 200) + '...' : item.content;
                
                html += `
                    <div class="p-card news-card" id="news-${item.id}">
                        <div class="news-title">
                            ${item.pinned ? '<i data-lucide="pin" style="color:var(--warning)"></i>' : ''}
                            ${item.title}
                        </div>
                        <div class="news-content">
                            ${shortContent.replace(/\n/g, '<br>')}
                        </div>
                        ${item.content.length > 200 ? '<div class="read-more" onclick="expandNews(\'' + item.id + '\')">Читать полностью</div>' : ''}
                        <div class="news-meta">
                            <div>
                                <span>${item.author}</span>
                                <span style="margin: 0 10px;">•</span>
                                <span>${formattedDate}</span>
                            </div>
                            <div class="news-views">
                                <i data-lucide="eye" width="12" height="12"></i>
                                <span>${item.views || 0}</span>
                            </div>
                        </div>
                        ${user.is_admin ? `
                            <div style="margin-top:15px; display:flex; gap:10px">
                                <button class="btn-main btn-warning" style="width:auto; padding:5px 10px; font-size:11px" onclick="togglePinNews('${item.id}')">
                                    <i data-lucide="pin" width="12" height="12"></i>
                                    ${item.pinned ? 'Открепить' : 'Закрепить'}
                                </button>
                                <button class="btn-main btn-red" style="width:auto; padding:5px 10px; font-size:11px" onclick="deleteNews('${item.id}')">
                                    <i data-lucide="trash-2" width="12" height="12"></i>
                                    Удалить
                                </button>
                            </div>
                        ` : ''}
                    </div>`;
            });
            
            newsList.innerHTML = html;
            
            if (news.length > 0 && !viewedNews.has(news[0].id)) {
                viewedNews.add(news[0].id);
                api('get_news', { view_id: news[0].id });
            }
        } else {
            newsList.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">
                        <i data-lucide="newspaper"></i>
                    </div>
                    <h4>Новостей пока нет</h4>
                    <p style="color:var(--text); margin-top:10px">Здесь будут появляться новости и обновления</p>
                </div>`;
        }
        
        lucide.createIcons();
    } catch (error) {
        console.error('Ошибка загрузки новостей:', error);
        showNotification('Ошибка загрузки новостей', 'error');
    }
}

function expandNews(id) {
    const newsElement = document.getElementById('news-' + id);
    const contentElement = newsElement.querySelector('.news-content');
    const readMoreElement = newsElement.querySelector('.read-more');
    
    if (contentElement.classList.contains('expanded')) {
        contentElement.classList.remove('expanded');
        readMoreElement.textContent = 'Читать полностью';
    } else {
        api('get_news').then(news => {
            const fullNews = news.find(item => item.id == id);
            if (fullNews) {
                contentElement.innerHTML = fullNews.content.replace(/\n/g, '<br>');
                contentElement.classList.add('expanded');
                readMoreElement.textContent = 'Свернуть';
            }
        });
    }
}

function showCreateNewsModal() {
    document.getElementById('mod-create-news').style.display = 'flex';
}

async function createNews() {
    const title = document.getElementById('news-title').value;
    const content = document.getElementById('news-content').value;
    const pinned = document.getElementById('news-pinned').checked;
    
    if (!title || !content) {
        showNotification('Заполните все поля', 'warning');
        return;
    }
    
    const res = await api('create_news', {
        title: title,
        content: content,
        pinned: pinned
    });
    
    if (res.status == 'ok') {
        showNotification('Новость успешно создана', 'success');
        closeM();
        loadNews();
    } else {
        showNotification(res.error || 'Ошибка создания новости', 'error');
    }
}

async function togglePinNews(id) {
    const res = await api('pin_news', { id: id });
    if (res.status == 'ok') {
        showNotification('Статус новости обновлен', 'success');
        loadNews();
    }
}

async function pinAllNews(unpin = false) {
    const res = await api('pin_news', { unpin_all: true });
    if (res.status == 'ok') {
        showNotification('Все новости откреплены', 'success');
        loadNews();
    }
}

async function deleteNews(id) {
    showConfirmModal('Удалить новость?', 'Новость будет удалена безвозвратно.', () => {
        api('delete_news', { id: id }).then(res => {
            if (res.status == 'ok') {
                showNotification('Новость удалена', 'success');
                loadNews();
            }
        });
    });
}

// Reviews
async function loadReviews() {
    try {
        const data = await api('get_reviews');
        const reviewsList = document.getElementById('reviews-list');
        
        document.getElementById('avg-rating').textContent = data.stats.average_rating;
        document.getElementById('total-reviews').textContent = data.stats.total + ' отзывов';
        
        let ratingBarsHtml = '';
        for (let i = 5; i >= 1; i--) {
            const count = data.stats.ratings[i] || 0;
            const percentage = data.stats.total > 0 ? (count / data.stats.total) * 100 : 0;
            
            ratingBarsHtml += `
                <div class="rating-bar">
                    <div class="rating-bar-label">${i} ★</div>
                    <div class="rating-bar-fill">
                        <div class="rating-bar-progress" style="width: ${percentage}%"></div>
                    </div>
                    <div class="rating-bar-count">${count}</div>
                </div>`;
        }
        document.getElementById('rating-bars').innerHTML = ratingBarsHtml;
        
        hasReviewed = data.reviews.some(review => review.user_email == user.email);
        if (hasReviewed) {
            document.getElementById('review-form').style.display = 'none';
            document.getElementById('review-already').style.display = 'block';
        }
        
        if (data.reviews && data.reviews.length > 0) {
            let html = '<h3 style="margin-bottom:20px">Последние отзывы</h3>';
            
            data.reviews.forEach(review => {
                const date = new Date(review.created_at * 1000);
                const formattedDate = date.toLocaleDateString('ru-RU');
                
                let starsHtml = '';
                for (let i = 1; i <= 5; i++) {
                    if (i <= review.rating) {
                        starsHtml += '<i data-lucide="star" class="star"></i>';
                    } else {
                        starsHtml += '<i data-lucide="star" class="star empty"></i>';
                    }
                }
                
                html += `
                    <div class="review-card" id="review-${review.id}">
                        <div class="review-header">
                            <div class="review-user">
                                <div class="review-avatar">
                                    ${review.username.charAt(0).toUpperCase()}
                                </div>
                                <div class="review-user-info">
                                    <h4>${review.username}</h4>
                                    <p>${formattedDate}</p>
                                </div>
                            </div>
                            <div class="review-stars">
                                ${starsHtml}
                            </div>
                        </div>
                        <div class="review-text">
                            ${review.text.replace(/\n/g, '<br>')}
                        </div>
                        <div class="review-footer">
                            <div class="review-helpful">
                                <button class="helpful-btn" onclick="rateHelpful('${review.id}')">
                                    <i data-lucide="thumbs-up"></i>
                                    Полезно (${review.helpful || 0})
                                </button>
                            </div>
                            <div>
                                ${review.verified ? `
                                    <div class="review-verified">
                                        <i data-lucide="shield-check"></i>
                                        Проверено
                                    </div>
                                ` : ''}
                                ${user.is_admin ? `
                                    <div style="margin-top:10px; display:flex; gap:5px">
                                        <button class="btn-main btn-green" style="width:auto; padding:3px 8px; font-size:10px" onclick="verifyReview('${review.id}')">
                                            <i data-lucide="shield-check" width="10" height="10"></i>
                                            ${review.verified ? 'Снять' : 'Проверить'}
                                        </button>
                                        <button class="btn-main btn-red" style="width:auto; padding:3px 8px; font-size:10px" onclick="deleteReview('${review.id}')">
                                            <i data-lucide="trash-2" width="10" height="10"></i>
                                            Удалить
                                        </button>
                                    </div>
                                ` : ''}
                            </div>
                        </div>
                    </div>`;
            });
            
            reviewsList.innerHTML = html;
        } else {
            reviewsList.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">
                        <i data-lucide="star"></i>
                    </div>
                    <h4>Отзывов пока нет</h4>
                    <p style="color:var(--text); margin-top:10px">Будьте первым, кто оставит отзыв!</p>
                </div>`;
        }
        
        lucide.createIcons();
    } catch (error) {
        console.error('Ошибка загрузки отзывов:', error);
        showNotification('Ошибка загрузки отзывов', 'error');
    }
}

function setRating(rating) {
    currentRating = rating;
    const stars = document.querySelectorAll('.review-stars .star');
    stars.forEach((star, index) => {
        if (index < rating) {
            star.classList.remove('empty');
            star.setAttribute('fill', 'currentColor');
        } else {
            star.classList.add('empty');
            star.removeAttribute('fill');
        }
    });
    lucide.createIcons();
}

async function submitReview() {
    if (currentRating === 0) {
        showNotification('Поставьте оценку от 1 до 5 звезд', 'warning');
        return;
    }
    
    const text = document.getElementById('review-text').value;
    if (!text || text.length < 10) {
        showNotification('Отзыв должен содержать минимум 10 символов', 'warning');
        return;
    }
    
    const res = await api('create_review', {
        rating: currentRating,
        text: text
    });
    
    if (res.status == 'ok') {
        showNotification('Отзыв успешно отправлен на модерацию', 'success');
        document.getElementById('review-text').value = '';
        setRating(0);
        loadReviews();
    } else {
        showNotification(res.error || 'Ошибка отправки отзыва', 'error');
    }
}

async function rateHelpful(id) {
    const res = await api('rate_helpful', { id: id });
    if (res.status == 'ok') {
        showNotification('Спасибо за вашу оценку!', 'success');
        
        const btn = document.querySelector(`#review-${id} .helpful-btn`);
        if (btn) {
            btn.innerHTML = `<i data-lucide="thumbs-up"></i> Полезно (${res.new_count})`;
            btn.classList.add('active');
            btn.onclick = null;
        }
    } else {
        showNotification(res.error || 'Вы уже оценили этот отзыв', 'warning');
    }
}

async function verifyReview(id) {
    const res = await api('verify_review', { id: id });
    if (res.status == 'ok') {
        showNotification('Статус отзыва обновлен', 'success');
        loadReviews();
    }
}

async function deleteReview(id) {
    showConfirmModal('Удалить отзыв?', 'Отзыв будет удален безвозвратно.', () => {
        api('delete_review', { id: id }).then(res => {
            if (res.status == 'ok') {
                showNotification('Отзыв удален', 'success');
                loadReviews();
            }
        });
    });
}

async function showVerifyAllModal() {
    showConfirmModal('Проверить все отзывы?', 'Все непроверенные отзывы будут отмечены как проверенные.', async () => {
        showNotification('Функция в разработке', 'info');
    });
}

async function deleteAllReviews() {
    showConfirmModal('Удалить все отзывы?', 'Все отзывы будут удалены безвозвратно. Это действие нельзя отменить.', async () => {
        if (user.is_admin) {
            showNotification('Функция в разработке', 'info');
        }
    });
}

// FAQ
function loadFAQ() {
    const faqContainer = document.getElementById('faq-container');
    let html = '';
    
    faqData.forEach(category => {
        html += `
            <div class="faq-category">
                <h3><i data-lucide="folder"></i> ${category.category}</h3>
            </div>`;
        
        category.questions.forEach((item, index) => {
            html += `
                <div class="faq-item" onclick="toggleFAQ(this)">
                    <div class="faq-question">
                        ${item.question}
                        <i data-lucide="chevron-down" class="faq-icon"></i>
                    </div>
                    <div class="faq-answer">
                        ${item.answer.replace(/\n/g, '<br>')}
                    </div>
                </div>`;
        });
    });
    
    faqContainer.innerHTML = html;
    lucide.createIcons();
}

function toggleFAQ(element) {
    document.querySelectorAll('.faq-item').forEach(item => {
        if (item !== element) {
            item.classList.remove('active');
        }
    });
    
    element.classList.toggle('active');
    lucide.createIcons();
}

// Chat
async function openChatHandler(tid) {
    curTid = tid;
    
    try {
        const ts = await api('get_tickets');
        currentTicketData = ts.find(t => t.id == tid);
        
        if (!currentTicketData) {
            showNotification('Тикет не найден', 'error');
            return;
        }
        
        document.getElementById('chat-title').innerText = currentTicketData.title;
        document.getElementById('chat-author').innerText = 'От: ' + (currentTicketData.username || 'Пользователь');
        
        const date = new Date(currentTicketData.created_at * 1000 || currentTicketData.id * 1000);
        document.getElementById('chat-date').innerText = 'Создан: ' + date.toLocaleDateString('ru-RU');
        
        const statusElem = document.getElementById('chat-status');
        statusElem.textContent = currentTicketData.status === 'Open' ? 'Открыт' : 
                                currentTicketData.status === 'Closed' ? 'Закрыт' : 'В ожидании';
        statusElem.className = 'ticket-status ' + 
            (currentTicketData.status === 'Open' ? 'status-open' : 
             currentTicketData.status === 'Closed' ? 'status-closed' : 'status-pending');
        
        const closeBtn = document.getElementById('btn-close-tik');
        if (currentTicketData.status === 'Closed') {
            closeBtn.innerHTML = '<i data-lucide="unlock"></i> Открыть';
            closeBtn.onclick = () => reopenTik(tid);
        } else {
            closeBtn.innerHTML = '<i data-lucide="lock"></i> Закрыть';
            closeBtn.onclick = () => closeTik(tid);
        }
        
        document.getElementById('mod-chat').style.display = 'flex';
        loadMsgs();
        lucide.createIcons();
        
    } catch (error) {
        console.error('Ошибка открытия чата:', error);
        showNotification('Ошибка открытия чата', 'error');
    }
}

function addEmoji(emoji) {
    const input = document.getElementById('chat-in');
    input.value += emoji;
    input.focus();
}

async function loadMsgs() { 
    if(!curTid) return; 
    
    try {
        const ms = await api('get_msgs', {tid: curTid}); 
        const chatBox = document.getElementById('chat-box');
        
        if (ms && ms.length > 0) {
            let html = '';
            let lastUser = null;
            let lastTime = null;
            
            ms.forEach((m, index) => {
                const isMe = m.user === user.username;
                const isNew = index === ms.length - 1;
                const msgClass = isMe ? 'me' : 
                                m.role === 'support' ? 'support' : 
                                m.role === 'admin' || m.role === 'owner' || m.role === 'curator' ? 'admin' : '';
                
                const badgeClass = isMe ? 'badge-user' : 
                                  m.role === 'support' ? 'badge-support' : 
                                  m.role === 'admin' || m.role === 'owner' || m.role === 'curator' ? 'badge-admin' : 'badge-user';
                
                const badgeText = isMe ? 'Вы' : 
                                 m.role === 'support' ? 'Поддержка' : 
                                 m.role === 'admin' ? 'Админ' : 
                                 m.role === 'owner' ? 'Владелец' : 
                                 m.role === 'curator' ? 'Куратор' : 'Пользователь';
                
                const showHeader = lastUser !== m.user || 
                                  (lastTime && (m.timestamp - lastTime > 300));
                
                html += `
                    <div class="msg ${msgClass} ${isNew ? 'new' : ''}" style="${showHeader ? '' : 'margin-top: 5px;'}">
                        ${showHeader ? `
                            <div class="msg-user">
                                <span>${m.user}</span>
                                <span class="user-badge ${badgeClass}">${badgeText}</span>
                            </div>
                        ` : ''}
                        <div>${m.text.replace(/\n/g, '<br>')}</div>
                        <div class="msg-time">${m.time}</div>
                    </div>`;
                
                lastUser = m.user;
                lastTime = m.timestamp;
            });
            
            chatBox.innerHTML = html;
        } else {
            chatBox.innerHTML = `
                <div style="text-align: center; padding: 40px 20px; color: var(--text);">
                    <i data-lucide="message-square" width="48" height="48"></i>
                    <p style="margin-top: 15px;">Сообщений пока нет</p>
                    <p style="font-size: 12px; margin-top: 5px;">Начните общение с поддержкой</p>
                </div>`;
        }
        
        chatBox.scrollTop = chatBox.scrollHeight;
        lucide.createIcons();
        
    } catch (error) {
        console.error('Ошибка загрузки сообщений:', error);
        chatBox.innerHTML = `
            <div style="text-align: center; padding: 40px 20px; color: var(--danger);">
                <i data-lucide="alert-circle" width="48" height="48"></i>
                <p style="margin-top: 15px;">Ошибка загрузки сообщений</p>
                <p style="font-size: 12px; margin-top: 5px;">${error.message}</p>
            </div>`;
    }
}

async function sendMsg() { 
    const t = document.getElementById('chat-in').value.trim(); 
    if(!t) return; 
    
    try {
        await api('send_msg', {tid: curTid, text: t}); 
        document.getElementById('chat-in').value = ''; 
        loadMsgs();
    } catch (error) {
        console.error('Ошибка отправки сообщения:', error);
        showNotification('Ошибка отправки сообщения', 'error');
    }
}

async function createTik() { 
    const title = document.getElementById('t-title').value.trim();
    if (!title) {
        showNotification('Введите тему тикета', 'warning');
        return;
    }
    
    try {
        await api('create_ticket', {title: title}); 
        closeM(); 
        loadTiks();
        showNotification('Тикет успешно создан', 'success');
    } catch (error) {
        console.error('Ошибка создания тикета:', error);
        showNotification('Ошибка создания тикета', 'error');
    }
}

async function closeTik(tid) { 
    showConfirmModal('Закрыть тикет?', 'После закрытия ответы будут недоступны.', async () => {
        try {
            await api('close_ticket', {tid: tid}); 
            closeM(); 
            loadTiks();
            showNotification('Тикет закрыт', 'success');
        } catch (error) {
            console.error('Ошибка закрытия тикета:', error);
            showNotification('Ошибка закрытия тикета', 'error');
        }
    });
}

async function reopenTik(tid) { 
    showConfirmModal('Открыть тикет заново?', 'Тикет будет открыт для новых сообщений.', async () => {
        try {
            await api('close_ticket', {tid: tid}); 
            closeM(); 
            loadTiks();
            showNotification('Тикет открыт', 'success');
        } catch (error) {
            console.error('Ошибка открытия тикета:', error);
            showNotification('Ошибка открытия тикета', 'error');
        }
    });
}

// Admin
async function loadAdm() {
    if (!user.is_admin) return;
    const d = await api('admin_data'); 
    admD = d;
    renderAdm();
}

function renderAdm() {
    if (!admD.plans) admD.plans = [];
    if (!admD.nodes) admD.nodes = [];
    if (!admD.promocodes) admD.promocodes = [];
    if (!admD.promotions) admD.promotions = [];
    if (!admD.users) admD.users = {};
    
    const admPlansList = document.getElementById('adm-plans-list');
    if (admD.plans.length > 0) {
        let plansHtml = '';
        
        admD.plans.forEach((p, i) => {
            plansHtml += `
                <div class="admin-form-row">
                    <div class="form-group-title">
                        <i data-lucide="package"></i> Тариф #${i+1}
                    </div>
                    
                    <div class="admin-form-group">
                        <label>Категория</label>
                        <select oninput="admD.plans[${i}].category=this.value">
                            <option value="normal" ${(p.category||'normal')=='normal'?'selected':''}>Обычный</option>
                            <option value="auction" ${(p.category||'normal')=='auction'?'selected':''}>Аукционный</option>
                            <option value="discount" ${(p.category||'normal')=='discount'?'selected':''}>Со скидкой</option>
                        </select>
                    </div>
                    
                    <div class="admin-form-group">
                        <label>ID тарифа</label>
                        <input value="${p.id || ''}" oninput="admD.plans[${i}].id=this.value" placeholder="ID (например: plan1)">
                    </div>
                    
                    <div class="admin-form-group">
                        <label>Название тарифа</label>
                        <input value="${p.name || 'Тариф'}" oninput="admD.plans[${i}].name=this.value" placeholder="Название">
                    </div>
                    
                    <div class="admin-form-group wide-input">
                        <label>Описание тарифа</label>
                        <input value="${p.description || ''}" oninput="admD.plans[${i}].description=this.value" placeholder="Краткое описание">
                    </div>
                    
                    <div class="admin-form-group">
                        <label>Цена (₽/мес)</label>
                        <input type="number" value="${p.price || 100}" oninput="admD.plans[${i}].price=parseFloat(this.value)" placeholder="Цена">
                    </div>
                    
                    <div class="admin-form-group">
                        <label>Скидка (%)</label>
                        <input type="number" value="${p.discount || 0}" oninput="admD.plans[${i}].discount=parseInt(this.value)" placeholder="Скидка" min="0" max="100">
                    </div>
                    
                    <div class="admin-form-group">
                        <label>CPU (%)</label>
                        <input type="number" value="${p.cpu || 100}" oninput="admD.plans[${i}].cpu=parseInt(this.value)" placeholder="CPU">
                    </div>
                    
                    <div class="admin-form-group">
                        <label>RAM (MB)</label>
                        <input type="number" value="${p.ram || 1024}" oninput="admD.plans[${i}].ram=parseInt(this.value)" placeholder="RAM">
                    </div>
                    
                    <div class="admin-form-group">
                        <label>Диск (MB)</label>
                        <input type="number" value="${p.disk || 5000}" oninput="admD.plans[${i}].disk=parseInt(this.value)" placeholder="Диск">
                    </div>
                    
                    <button class="admin-delete-btn" onclick="admD.plans.splice(${i},1);renderAdm()">
                        <i data-lucide="trash-2" width="16" height="16"></i>
                    </button>
                </div>`;
        });
        
        admPlansList.innerHTML = plansHtml;
    } else {
        admPlansList.innerHTML = `
            <div class="admin-empty-state">
                <i data-lucide="package"></i>
                <p>Нет тарифов. Добавьте первый.</p>
            </div>`;
    }
    
    const admNodesList = document.getElementById('adm-nodes-list');
    if (admD.nodes.length > 0) {
        let nodesHtml = '';
        
        admD.nodes.forEach((n, i) => {
            nodesHtml += `
                <div class="admin-form-row admin-node-row">
                    <div class="form-group-title">
                        <i data-lucide="map-pin"></i> Локация #${i+1}
                    </div>
                    
                    <div class="admin-form-group">
                        <label>ID локации</label>
                        <input value="${n.id || ''}" oninput="admD.nodes[${i}].id=this.value" placeholder="ID (например: node1)">
                    </div>
                    
                    <div class="admin-form-group wide-input">
                        <label>Название локации</label>
                        <input value="${n.label || 'Локация'}" oninput="admD.nodes[${i}].label=this.value" placeholder="Название">
                    </div>
                    
                    <div class="admin-form-group">
                        <label>ID панели</label>
                        <input type="number" value="${n.loc_id || 1}" oninput="admD.nodes[${i}].loc_id=parseInt(this.value)" placeholder="ID панели">
                    </div>
                    
                    <button class="admin-delete-btn" onclick="admD.nodes.splice(${i},1);renderAdm()">
                        <i data-lucide="trash-2" width="16" height="16"></i>
                    </button>
                </div>`;
        });
        
        admNodesList.innerHTML = nodesHtml;
    } else {
        admNodesList.innerHTML = `
            <div class="admin-empty-state">
                <i data-lucide="map-pin"></i>
                <p>Нет локаций. Добавьте первую.</p>
            </div>`;
    }
    
    const admPromocodesList = document.getElementById('adm-promocodes-list');
    if (admD.promocodes && admD.promocodes.length > 0) {
        let promosHtml = '';
        
        admD.promocodes.forEach((promo, i) => {
            promosHtml += `
                <div class="admin-form-row">
                    <div class="form-group-title">
                        <i data-lucide="tag"></i> Промокод #${i+1}
                    </div>
                    
                    <div class="admin-form-group">
                        <label>Код промокода</label>
                        <input value="${promo.code || ''}" oninput="admD.promocodes[${i}].code=this.value" placeholder="Код">
                    </div>
                    
                    <div class="admin-form-group">
                        <label>Название</label>
                        <input value="${promo.name || ''}" oninput="admD.promocodes[${i}].name=this.value" placeholder="Название">
                    </div>
                    
                    <div class="admin-form-group">
                        <label>Тип скидки</label>
                        <select oninput="admD.promocodes[${i}].type=this.value">
                            <option value="percent" ${promo.type=='percent'?'selected':''}>Процентная</option>
                            <option value="fixed" ${promo.type=='fixed'?'selected':''}>Фиксированная</option>
                            <option value="free" ${promo.type=='free'?'selected':''}>Бесплатный период</option>
                        </select>
                    </div>
                    
                    ${promo.type === 'percent' ? `
                        <div class="admin-form-group">
                            <label>Скидка (%)</label>
                            <input type="number" value="${promo.value || 0}" oninput="admD.promocodes[${i}].value=parseInt(this.value)" placeholder="%" min="1" max="100">
                        </div>
                    ` : promo.type === 'fixed' ? `
                        <div class="admin-form-group">
                            <label>Скидка (₽)</label>
                            <input type="number" value="${promo.value || 0}" oninput="admD.promocodes[${i}].value=parseInt(this.value)" placeholder="₽" min="1">
                        </div>
                    ` : `
                        <div class="admin-form-group">
                            <label>Дней бесплатно</label>
                            <input type="number" value="${promo.days || 0}" oninput="admD.promocodes[${i}].days=parseInt(this.value)" placeholder="дней" min="1">
                        </div>
                    `}
                    
                    <div class="admin-form-group">
                        <label>Статус</label>
                        <select oninput="admD.promocodes[${i}].active=this.value=='true'">
                            <option value="true" ${promo.active?'selected':''}>Активен</option>
                            <option value="false" ${!promo.active?'selected':''}>Неактивен</option>
                        </select>
                    </div>
                    
                    <button class="admin-delete-btn" onclick="admD.promocodes.splice(${i},1);renderAdm()">
                        <i data-lucide="trash-2" width="16" height="16"></i>
                    </button>
                </div>`;
        });
        
        admPromocodesList.innerHTML = promosHtml;
    } else {
        admPromocodesList.innerHTML = `
            <div class="admin-empty-state">
                <i data-lucide="tag"></i>
                <p>Нет промокодов. Добавьте первый.</p>
            </div>`;
    }
    
    const admPromotionsList = document.getElementById('adm-promotions-list');
    if (admD.promotions && admD.promotions.length > 0) {
        let promotionsHtml = '';
        
        admD.promotions.forEach((promo, i) => {
            promotionsHtml += `
                <div class="admin-form-row">
                    <div class="form-group-title">
                        <i data-lucide="zap"></i> Акция #${i+1}
                    </div>
                    
                    <div class="admin-form-group">
                        <label>Тариф</label>
                        <select oninput="admD.promotions[${i}].plan_id=this.value">
                            <option value="">Выберите тариф</option>
                            ${admD.plans.map(p => `<option value="${p.id}" ${promo.plan_id==p.id?'selected':''}>${p.name}</option>`).join('')}
                        </select>
                    </div>
                    
                    <div class="admin-form-group">
                        <label>Скидка (%)</label>
                        <input type="number" value="${promo.discount_percent || 0}" oninput="admD.promotions[${i}].discount_percent=parseInt(this.value)" placeholder="Скидка%" min="1" max="100">
                    </div>
                    
                    <div class="admin-form-group">
                        <label>Статус</label>
                        <select oninput="admD.promotions[${i}].active=this.value=='true'">
                            <option value="true" ${promo.active?'selected':''}>Активна</option>
                            <option value="false" ${!promo.active?'selected':''}>Неактивна</option>
                        </select>
                    </div>
                    
                    <button class="admin-delete-btn" onclick="admD.promotions.splice(${i},1);renderAdm()">
                        <i data-lucide="trash-2" width="16" height="16"></i>
                    </button>
                </div>`;
        });
        
        admPromotionsList.innerHTML = promotionsHtml;
    } else {
        admPromotionsList.innerHTML = `
            <div class="admin-empty-state">
                <i data-lucide="zap"></i>
                <p>Нет акционных предложений. Добавьте первое.</p>
            </div>`;
    }
    
    const admUsersTable = document.getElementById('adm-users-table');
    let uhtml = '';
    
    if (admD.users && Object.keys(admD.users).length > 0) {
        uhtml += '<tbody>';
        for(let e in admD.users) {
            let u = admD.users[e];
            uhtml += `
                <tr>
                    <td>${e}</td>
                    <td>${u.username || 'Пользователь'}</td>
                    <td>${u.balance || 0}₽</td>
                    <td>
                        <select onchange="api('admin_edit_user',{email:'${e}',mode:'role',val:this.value})">
                            <option value="user" ${(u.role||'user')=='user'?'selected':''}>Юзер</option>
                            <option value="support" ${(u.role||'user')=='support'?'selected':''}>Саппорт</option>
                            <option value="curator" ${(u.role||'user')=='curator'?'selected':''}>Куратор</option>
                            <option value="owner" ${(u.role||'user')=='owner'?'selected':''}>Владелец</option>
                        </select>
                    </td>
                    <td>
                        <button class="btn-main btn-green user-action-btn" onclick="addBalPrompt('${e}')">
                            <i data-lucide="plus-circle"></i> Баланс
                        </button>
                        <button class="btn-main btn-red user-action-btn" onclick="api('admin_edit_user',{email:'${e}',mode:'ban'}).then(() => loadAdm())">
                            <i data-lucide="${u.banned ? 'unlock' : 'lock'}"></i> ${u.banned ? 'Разбан' : 'Бан'}
                        </button>
                    </td>
                </tr>`;
        }
        uhtml += '</tbody>';
    } else {
        uhtml = `
            <tbody>
                <tr>
                    <td colspan="5" style="text-align:center; padding:40px; color:var(--text)">
                        <i data-lucide="users" style="font-size:48px; margin-bottom:15px; display:block"></i>
                        <p>Нет данных о пользователях</p>
                    </td>
                </tr>
            </tbody>`;
    }
    
    admUsersTable.innerHTML = `
        <thead>
            <tr>
                <th>Email</th>
                <th>Имя</th>
                <th>Баланс</th>
                <th>Роль</th>
                <th>Действия</th>
            </tr>
        </thead>
        ${uhtml}`;
    
    lucide.createIcons();
}

function addNode() { 
    const maxId = admD.nodes.length > 0 ? Math.max(...admD.nodes.map(n => parseInt(n.id) || 0)) : 0;
    admD.nodes.push({
        id: (maxId + 1).toString(), 
        label: 'Новая локация', 
        loc_id: 1
    }); 
    renderAdm(); 
}

function addPlan() { 
    const maxId = admD.plans.length > 0 ? Math.max(...admD.plans.map(p => parseInt(p.id) || 0)) : 0;
    admD.plans.push({
        id: (maxId + 1).toString(), 
        category: 'normal',
        name: 'Новый тариф', 
        description: 'Описание нового тарифа',
        price: 100, 
        discount: 0,
        cpu: 100, 
        ram: 1024, 
        disk: 5000
    }); 
    renderAdm(); 
}

function addPromotion() {
    document.getElementById('mod-create-promotion').style.display = 'flex';
    
    const planSelect = document.getElementById('promotion-plan-id');
    planSelect.innerHTML = '<option value="">Выберите тариф</option>';
    admD.plans.forEach(plan => {
        planSelect.innerHTML += `<option value="${plan.id}">${plan.name}</option>`;
    });
}

async function createPromotion() {
    const planId = document.getElementById('promotion-plan-id').value;
    const discount = document.getElementById('promotion-discount').value;
    const expires = document.getElementById('promotion-expires').value;
    
    if (!planId || !discount) {
        showNotification('Заполните обязательные поля', 'warning');
        return;
    }
    
    const expiresAt = expires ? new Date(expires).getTime() / 1000 : null;
    
    if (!admD.promotions) admD.promotions = [];
    admD.promotions.push({
        plan_id: planId,
        discount_percent: parseInt(discount),
        active: true,
        expires_at: expiresAt,
        created_at: Math.floor(Date.now() / 1000)
    });
    
    renderAdm();
    closeM();
    showNotification('Акционное предложение создано', 'success');
}

function addPromocode() {
    document.getElementById('mod-create-promo').style.display = 'flex';
    
    const planSelect = document.getElementById('promo-plan-id');
    planSelect.innerHTML = '<option value="">Выберите тариф</option>';
    admD.plans.forEach(plan => {
        planSelect.innerHTML += `<option value="${plan.id}">${plan.name}</option>`;
    });
}

function togglePromoFields() {
    const type = document.getElementById('promo-type').value;
    
    document.getElementById('promo-percent-fields').style.display = type === 'percent' ? 'block' : 'none';
    document.getElementById('promo-fixed-fields').style.display = type === 'fixed' ? 'block' : 'none';
    document.getElementById('promo-free-fields').style.display = type === 'free' ? 'block' : 'none';
}

function togglePlanSpecific() {
    const planSelect = document.getElementById('promo-plan').value;
    document.getElementById('promo-plan-id').style.display = planSelect === 'specific' ? 'block' : 'none';
}

function toggleExpiryDate() {
    const expires = document.getElementById('promo-expires').checked;
    document.getElementById('promo-expiry-date').style.display = expires ? 'block' : 'none';
}

async function createPromocode() {
    const code = document.getElementById('promo-code').value.trim();
    const name = document.getElementById('promo-name').value.trim();
    const type = document.getElementById('promo-type').value;
    const planSelect = document.getElementById('promo-plan').value;
    const planId = planSelect === 'specific' ? document.getElementById('promo-plan-id').value : null;
    const uses = parseInt(document.getElementById('promo-uses').value) || 0;
    const expires = document.getElementById('promo-expires').checked;
    const expiryDate = expires ? new Date(document.getElementById('promo-expiry-date').value).getTime() / 1000 : null;
    
    let promoData = {
        code: code,
        name: name,
        type: type,
        value: 0,
        days: 0,
        plan_id: planId,
        uses: uses,
        expires_at: expiryDate
    };
    
    if (type === 'percent') {
        promoData.value = parseInt(document.getElementById('promo-discount').value) || 0;
    } else if (type === 'fixed') {
        promoData.value = parseInt(document.getElementById('promo-fixed-amount').value) || 0;
    } else if (type === 'free') {
        promoData.days = parseInt(document.getElementById('promo-free-days').value) || 0;
    }
    
    if (!code || !name) {
        showNotification('Заполните код и название промокода', 'warning');
        return;
    }
    
    const res = await api('create_promo', promoData);
    if (res.status === 'ok') {
        showNotification('Промокод успешно создан', 'success');
        closeM();
        loadAdm();
    } else {
        showNotification(res.error || 'Ошибка создания промокода', 'error');
    }
}

async function saveAdm() { 
    await api('admin_update', {
        plans: admD.plans, 
        nodes: admD.nodes, 
        promocodes: admD.promocodes,
        promotions: admD.promotions
    }); 
    showNotification('Данные сохранены!', 'success');
}

async function addBalPrompt(e) { 
    let v = prompt("Сумма пополнения (можно отрицательную для списания):"); 
    if(v !== null && !isNaN(v)) { 
        await api('admin_edit_user', {email:e, mode:'balance', val:parseFloat(v)}).then(() => loadAdm()); 
        showNotification('Баланс обновлен', 'success');
    } else if(v !== null) {
        showNotification('Введите число!', 'warning');
    }
}

// Utils
function showConfirmModal(title, message, callback) {
    document.getElementById('confirm-title').textContent = title;
    document.getElementById('confirm-message').textContent = message;
    
    const confirmBtn = document.getElementById('confirm-action-btn');
    confirmBtn.onclick = () => {
        callback();
        closeM();
    };
    
    document.getElementById('mod-confirm-delete').style.display = 'flex';
}

function closeM() { 
    document.querySelectorAll('.modal').forEach(m => m.style.display = 'none'); 
    curTid = null; 
    currentExtId = null;
    currentTicketData = null;
    selectedPreset = null;
    currentAppliedPromo = null;
    currentPromoForExtend = null;
    selectedPeriod = 1;
    
    document.getElementById('custom-amount').value = '';
    document.getElementById('payment-description').value = '';
    document.getElementById('news-title').value = '';
    document.getElementById('news-content').value = '';
    document.getElementById('news-pinned').checked = false;
    document.getElementById('promo-code').value = '';
    document.getElementById('promo-name').value = '';
    document.getElementById('promo-discount').value = '';
    document.getElementById('promo-fixed-amount').value = '';
    document.getElementById('promo-free-days').value = '';
    document.getElementById('promo-uses').value = '0';
    document.getElementById('promo-expires').checked = false;
    document.getElementById('promo-expiry-date').style.display = 'none';
    
    document.querySelectorAll('.balance-preset').forEach(p => p.classList.remove('selected'));
}

function logout() { 
    fetch('api.php?action=logout').then(() => location.reload()); 
}

// Captcha
function generateCaptcha() {
    const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    let captcha = '';
    
    for (let i = 0; i < 5; i++) {
        const randomIndex = Math.floor(Math.random() * chars.length);
        captcha += chars[randomIndex];
    }
    
    const captchaElement = document.getElementById('captcha-text');
    captchaElement.innerText = captcha;
    captchaElement.style.transform = `rotate(${Math.random() * 20 - 10}deg)`;
    captchaElement.style.textShadow = `${Math.random() * 4 - 2}px ${Math.random() * 4 - 2}px 0 #333`;
    
    sessionStorage.setItem('captcha', captcha);
}

function checkCaptcha() {
    const userInput = document.getElementById('captcha-input').value.trim().toUpperCase();
    const correctCaptcha = sessionStorage.getItem('captcha');
    
    if (!correctCaptcha) {
        showNotification('Сначала сгенерируйте капчу', 'warning');
        return false;
    }
    
    if (userInput === correctCaptcha) {
        return true;
    } else {
        showNotification('Неверная капча. Попробуйте снова.', 'error');
        generateCaptcha();
        document.getElementById('captcha-input').value = '';
        return false;
    }
}

// Auto-refresh
setInterval(() => {
    if (curTid) loadMsgs();
}, 3000);

setInterval(loadSrvs, 30000);
setInterval(updateDashboard, 60000);